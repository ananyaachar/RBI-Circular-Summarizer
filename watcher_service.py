import json
import os
import signal
import sys
import threading
import time
from datetime import datetime, date
import requests
from dotenv import load_dotenv

import circular_core as core
import db
import run_summaries as R
import bridge_post

load_dotenv()

HERE = os.path.dirname(os.path.abspath(__file__))
STATUS_FILE = core.WATCHER_STATUS_FILE

# Polling interval in seconds (default: 120 seconds / 2 minutes)
POLL_INTERVAL = max(5, int(os.environ.get("POLL_INTERVAL_SECONDS", "120")))
DAILY_LIMIT = int(os.environ.get("DAILY_SUMMARY_LIMIT", "50"))

_stop_event = threading.Event()


def _handle_shutdown(signum, frame):
    sig_name = signal.Signals(signum).name if hasattr(signal, "Signals") else str(signum)
    print(f"\n[Watcher] Received {sig_name}. Stopping gracefully...", flush=True)
    _stop_event.set()


def update_status(status_data: dict):
    try:
        if db.is_enabled():
            db.save_status("watcher", status_data)
        else:
            core.atomic_write_json(STATUS_FILE, status_data)
    except Exception as e:
        print(f"[Watcher] Failed to write status: {e}", flush=True)


def get_status() -> dict:
    if db.is_enabled():
        try:
            data = db.load_status("watcher")
            if data:
                return data
        except Exception:
            pass
    elif os.path.exists(STATUS_FILE):
        try:
            with open(STATUS_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return {"status": "starting", "total_runs": 0}


def run_pipeline_cycle(run_count: int, today_processed: int) -> tuple[int, int, int]:
    """
    Executes one complete pipeline pass:
    1. Fetch RBI RSS feed -> Ingest to circulars.json
    2. If new circulars, run Gemini extraction + quote verification -> summaries.json
    3. If new summaries, auto-post to Cosmitude Bridge forum -> bridge_posted.json
    Returns (new_circulars, new_summaries, new_bridge_posts)
    """
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    print(f"\n[Watcher {now_str}] Checking RBI RSS feed ({core.FEED})...", flush=True)

    # 1. Fetch & Dedupe
    new_items = core.refresh()
    new_circ_count = len(new_items)
    print(f"[Watcher] Ingestion result: {new_circ_count} new circular(s) detected.", flush=True)

    new_sum_count = 0
    new_post_count = 0

    # 2. Summarize (if new items found and not shutting down)
    if new_circ_count > 0 and not _stop_event.is_set():
        room = max(0, DAILY_LIMIT - today_processed)
        if room > 0:
            print(f"[Watcher] Triggering Gemini extraction for {new_circ_count} item(s)...", flush=True)
            new_sum_count = R.main(limit=room) or 0
        else:
            print(f"[Watcher] Daily summary limit reached ({DAILY_LIMIT}). Will summarize next day.", flush=True)

    # 3. Auto-deliver to Bridge (safely handles ErrorCode 3112 without infinite spam)
    remaining_pending = 0
    if not _stop_event.is_set():
        try:
            new_post_count, remaining_pending = bridge_post.post_unposted(pause_on_3112=True)
            if new_post_count > 0:
                print(f"[Watcher] Published {new_post_count} new digest card(s) to Cosmitude Bridge forum!", flush=True)
            elif remaining_pending > 0:
                print(f"[Watcher] Bridge publishing paused: {remaining_pending} pending circulars awaiting account activation (ErrorCode 3112).", flush=True)
        except Exception as e:
            print(f"[Watcher Warning] Bridge auto-post encountered error: {e}", flush=True)

    return new_circ_count, new_sum_count, new_post_count


def start_watcher(single_run: bool = False):
    _stop_event.clear()
    signal.signal(signal.SIGINT, _handle_shutdown)
    if hasattr(signal, "SIGTERM"):
        signal.signal(signal.SIGTERM, _handle_shutdown)

    print("=" * 70)
    print("   RBI CIRCULAR INTELLIGENCE: REAL-TIME WATCHER SERVICE")
    print(f"   Polling Interval : {POLL_INTERVAL} seconds")
    print(f"   Daily Limit      : {DAILY_LIMIT} summaries")
    print(f"   Target Bridge    : {bridge_post.FLOW_NAME} in forum {bridge_post.FORUM_ID}")
    print("=" * 70, flush=True)

    prev_status = get_status()
    run_count = 0
    current_day = date.today()
    today_processed = 0
    last_good_check_iso = prev_status.get("last_checked")
    last_good_check_fmt = prev_status.get("last_checked_formatted")

    update_status({
        **prev_status,
        "status": "starting",
        "pid": os.getpid(),
        "interval_seconds": POLL_INTERVAL,
        "started_at": datetime.now().isoformat(timespec="seconds"),
        "last_message": "Watcher starting up...",
    })

    final_status = "stopped"
    while not _stop_event.is_set():
        run_count += 1
        start_time = time.time()

        if date.today() != current_day:
            current_day = date.today()
            today_processed = 0

        try:
            new_circ, new_sum, new_posts = run_pipeline_cycle(run_count, today_processed)
            today_processed += new_sum

            now = datetime.now()
            last_good_check_iso = now.isoformat(timespec="seconds")
            last_good_check_fmt = now.strftime("%d %b %Y, %H:%M:%S")

            # Update separate corpus freshness only when new data/posts were ingested
            if new_circ > 0 or new_sum > 0 or new_posts > 0:
                core.update_corpus_status(
                    source="watcher",
                    new_circulars=new_circ,
                    new_summaries=new_sum,
                    new_bridge_posts=new_posts,
                )

            posted_data = bridge_post.load_json(bridge_post.POSTED)
            summaries_data = bridge_post.load_json(bridge_post.SUMMARIES)
            is_synced = len(posted_data) >= len(summaries_data) and len(summaries_data) > 0
            pending_cnt = max(0, len(summaries_data) - len(posted_data))

            update_status({
                "status": "online",
                "pid": os.getpid(),
                "last_checked": last_good_check_iso,
                "last_checked_formatted": last_good_check_fmt,
                "total_runs": run_count,
                "interval_seconds": POLL_INTERVAL,
                "new_circulars_last_run": new_circ,
                "new_summaries_last_run": new_sum,
                "new_bridge_posts_last_run": new_posts,
                "today_summaries_processed": today_processed,
                "bridge_synced": is_synced,
                "bridge_published_count": len(posted_data),
                "bridge_pending_count": pending_cnt,
                "bridge_account_status": "active_synced" if is_synced else "inactive_3112",
                "last_message": f"Cycle {run_count} completed. {new_circ} new circular(s), {new_sum} summarized, {len(posted_data)}/{len(summaries_data)} posted to Bridge."
            })

        except requests.exceptions.RequestException as re_err:
            print(f"[Watcher Network Warning] Could not reach RBI or Bridge: {re_err}", flush=True)
            now = datetime.now()
            update_status({
                "status": "network_retry",
                "pid": os.getpid(),
                "last_checked": last_good_check_iso,
                "last_checked_formatted": last_good_check_fmt,
                "last_attempt": now.isoformat(timespec="seconds"),
                "error": str(re_err)[:150],
                "total_runs": run_count,
                "interval_seconds": POLL_INTERVAL,
                "last_message": f"Cycle {run_count} hit network error; retrying shortly.",
            })
        except Exception as e:
            print(f"[Watcher Error] Unexpected failure in cycle {run_count}: {e}", flush=True)
            now = datetime.now()
            update_status({
                "status": "error",
                "pid": os.getpid(),
                "last_checked": last_good_check_iso,
                "last_checked_formatted": last_good_check_fmt,
                "last_attempt": now.isoformat(timespec="seconds"),
                "error": str(e)[:150],
                "total_runs": run_count,
                "interval_seconds": POLL_INTERVAL,
                "last_message": f"Cycle {run_count} failed; retrying shortly.",
            })

        if single_run or _stop_event.is_set():
            if single_run:
                print("[Watcher] Single-run execution complete. Exiting.", flush=True)
            break

        # Interruptible sleep until next interval
        elapsed = time.time() - start_time
        sleep_time = max(1, POLL_INTERVAL - int(elapsed)) if POLL_INTERVAL < 20 else max(10, POLL_INTERVAL - int(elapsed))
        print(f"[Watcher] Sleeping for {sleep_time}s until next check...", flush=True)
        if _stop_event.wait(sleep_time):
            break

    # Persist clean stopped status on exit
    end_state = get_status()
    update_status({
        **end_state,
        "status": final_status,
        "stopped_at": datetime.now().isoformat(timespec="seconds"),
        "last_message": f"Watcher stopped cleanly after {run_count} cycle(s).",
    })
    print(f"[Watcher] Clean shutdown complete ({run_count} cycle(s)).", flush=True)


if __name__ == "__main__":
    is_once = "--once" in sys.argv
    start_watcher(single_run=is_once)
