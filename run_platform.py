"""
RBI CIRCULAR INTELLIGENCE PLATFORM — MASTER UNIFIED RUNNER
Launches and supervises the Flask Web Server, Autonomous Watcher Service,
and Bridge Inbound Agent with graceful restart backoff and clean shutdown.
"""

import os
import sys
import time
import signal
import subprocess
import threading

HERE = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIST = os.path.join(HERE, "frontend", "dist")

MAX_RESTARTS = 5
RESTART_BACKOFF_SECONDS = [2, 4, 8, 16, 30]
HEALTHY_RESET_SECONDS = 300

_stop_event = threading.Event()


def _handle_stop(signum, frame):
    sig_name = signal.Signals(signum).name if hasattr(signal, "Signals") else str(signum)
    print(f"\n[Shutdown] Received {sig_name}. Stopping all services cleanly...", flush=True)
    _stop_event.set()


def ensure_frontend_built():
    if not os.path.exists(os.path.join(FRONTEND_DIST, "index.html")):
        print("[Bootstrap] Frontend build not found in frontend/dist. Building now...", flush=True)
        npm_cmd = "npm.cmd" if os.name == "nt" else "npm"
        frontend_dir = os.path.join(HERE, "frontend")
        try:
            subprocess.run([npm_cmd, "run", "build"], cwd=frontend_dir, check=True)
            print("[Bootstrap] Frontend built successfully.", flush=True)
        except Exception as e:
            print(f"[Bootstrap] Warning: Could not run npm build: {e}", flush=True)


def _spawn(script_name: str, env: dict | None = None) -> subprocess.Popen:
    return subprocess.Popen(
        [sys.executable, os.path.join(HERE, script_name)],
        cwd=HERE,
        env=env,
    )


def _stop_process(proc: subprocess.Popen | None, name: str, timeout: float = 8.0):
    if proc and proc.poll() is None:
        print(f"[Shutdown] Terminating {name} (PID {proc.pid})...", flush=True)
        try:
            proc.terminate()
            proc.wait(timeout=timeout)
        except subprocess.TimeoutExpired:
            print(f"[Shutdown] Force-killing {name} (PID {proc.pid})...", flush=True)
            proc.kill()
            proc.wait(timeout=3)


def main():
    _stop_event.clear()
    signal.signal(signal.SIGINT, _handle_stop)
    if hasattr(signal, "SIGTERM"):
        signal.signal(signal.SIGTERM, _handle_stop)

    print(r"""
================================================================================
   ____  ____  ____    ____ _                     _             
  |  _ \| __ )|  _ \  / ___(_)_ __ ___ _   _  ___| | __ _ _ __  
  | |_) |  _ \| |_) || |   | | '__/ __| | | |/ __| |/ _` | '__| 
  |  _ <| |_) |  _ < | |___| | | | (__| |_| | (__| | (_| | |    
  |_| \_\____/|_| \_\ \____|_|_|  \___|\__,_|\___|_|\__,_|_|    
                                                                
         RBI CIRCULAR INTELLIGENCE & COMPLIANCE PLATFORM        
           Enterprise FinTech / RegTech Multi-Page Suite         
================================================================================
""", flush=True)
    ensure_frontend_built()

    env = os.environ.copy()
    env.setdefault("POLL_INTERVAL_SECONDS", "120")

    services = [
        {"name": "Web Server", "script": "circular_web.py", "fatal": True},
        {"name": "Watcher Daemon", "script": "watcher_service.py", "fatal": False},
        {"name": "Bridge Agent", "script": "bridge_agent.py", "fatal": False},
    ]

    for svc in services:
        print(f"[Start] Starting {svc['name']} ({svc['script']})...", flush=True)
        svc["proc"] = _spawn(svc["script"], env=env)
        svc["started_at"] = time.monotonic()
        svc["restarts"] = 0

    print("""
--------------------------------------------------------------------------------
  Platform Public Website:     http://127.0.0.1:5001/
  Application Dashboard:       http://127.0.0.1:5001/app/dashboard
  Ask RBI AI Assistant:        http://127.0.0.1:5001/app/ask-rbi
  Multi-Bank Comparison:       http://127.0.0.1:5001/app/comparison
  Compliance Deadlines:        http://127.0.0.1:5001/app/deadlines
  System Monitoring (Admin):   http://127.0.0.1:5001/app/settings?section=monitoring
--------------------------------------------------------------------------------
  Press Ctrl + C anytime to safely stop all services.
--------------------------------------------------------------------------------
""", flush=True)

    try:
        while not _stop_event.is_set():
            if _stop_event.wait(1.0):
                break

            for svc in services:
                proc = svc["proc"]
                rc = proc.poll()
                if rc is None:
                    continue

                uptime = time.monotonic() - svc["started_at"]
                if uptime >= HEALTHY_RESET_SECONDS:
                    svc["restarts"] = 0

                print(f"[Supervisor] {svc['name']} exited with code {rc} (uptime {uptime:.1f}s).", flush=True)
                if svc["fatal"]:
                    print(f"[Supervisor] Critical service {svc['name']} exited; shutting down platform.", flush=True)
                    _stop_event.set()
                    break

                if svc["restarts"] >= MAX_RESTARTS:
                    print(f"[Supervisor] {svc['name']} exceeded {MAX_RESTARTS} restarts; leaving stopped.", flush=True)
                    continue

                delay = RESTART_BACKOFF_SECONDS[min(svc["restarts"], len(RESTART_BACKOFF_SECONDS) - 1)]
                svc["restarts"] += 1
                print(f"[Supervisor] Restarting {svc['name']} in {delay}s (attempt {svc['restarts']}/{MAX_RESTARTS})...", flush=True)
                if _stop_event.wait(delay):
                    break

                svc["proc"] = _spawn(svc["script"], env=env)
                svc["started_at"] = time.monotonic()
    except KeyboardInterrupt:
        print("\n[Shutdown] KeyboardInterrupt received. Stopping services...", flush=True)
    finally:
        for svc in reversed(services):
            _stop_process(svc.get("proc"), svc["name"])
        print("[Shutdown] All services stopped cleanly.", flush=True)


if __name__ == "__main__":
    main()
