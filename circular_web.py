import hmac, json, os, re, secrets, tempfile, threading, time
from collections import defaultdict, deque
from email.utils import parsedate_to_datetime
from datetime import datetime, timedelta
from functools import wraps
from dotenv import load_dotenv
from flask import Flask, jsonify, request, send_from_directory, session
from werkzeug.security import generate_password_hash, check_password_hash
import circular_core as core
import run_summaries as R
import bridge_post

HERE = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(HERE, ".env"))

app = Flask(__name__)
# Persistent secret key loaded from .env (fallback only warns and rotates per restart)
_secret_key = os.environ.get("FLASK_SECRET_KEY", "").strip()
if not _secret_key:
    print("[Auth Warning] FLASK_SECRET_KEY is not set; using an ephemeral key.")
    _secret_key = secrets.token_hex(32)
app.secret_key = _secret_key
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["SESSION_COOKIE_SECURE"] = os.environ.get("SESSION_COOKIE_SECURE", "").lower() in ("1", "true", "yes")
app.config["PERMANENT_SESSION_LIFETIME"] = timedelta(hours=int(os.environ.get("SESSION_LIFETIME_HOURS", "12")))

INTERNAL_API_TOKEN = os.environ.get("INTERNAL_API_TOKEN", "").strip()

FRONTEND_DIST = os.path.join(HERE, "frontend", "dist")
SUMMARIES = os.path.join(HERE, "summaries.json")
POSTED = os.path.join(HERE, "bridge_posted.json")
STORE = os.path.join(HERE, "circulars.json")
USERS = os.path.join(HERE, "users.json")

# ─── Lightweight Thread-Safe Rate Limiter ─────────────────────────────────────

_RATE_LOCK = threading.Lock()
_RATE_BUCKETS = defaultdict(deque)
LOGIN_MAX_ATTEMPTS = 10
LOGIN_WINDOW_SECONDS = 60
REGISTER_MAX_ATTEMPTS = 5
REGISTER_WINDOW_SECONDS = 60


def _client_ip() -> str:
    return request.remote_addr or "unknown"


def _rate_limited(bucket_name: str, max_attempts: int, window_seconds: int) -> int:
    """Returns retry_after seconds (>0) if limit is exceeded, else 0."""
    now = time.monotonic()
    key = (bucket_name, _client_ip())
    with _RATE_LOCK:
        dq = _RATE_BUCKETS[key]
        while dq and now - dq[0] >= window_seconds:
            dq.popleft()
        if len(dq) >= max_attempts:
            return max(1, int(window_seconds - (now - dq[0])) + 1)
        dq.append(now)
    return 0


def _clear_rate_limit(bucket_name: str):
    key = (bucket_name, _client_ip())
    with _RATE_LOCK:
        _RATE_BUCKETS.pop(key, None)


# ─── User Store Helpers ───────────────────────────────────────────────────────

def load_users() -> dict:
    if os.path.exists(USERS):
        with open(USERS, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}


def save_users(users: dict):
    """Writes users.json atomically via temp file + fsync + os.replace."""
    users_dir = os.path.dirname(USERS) or "."
    fd, tmp_path = tempfile.mkstemp(prefix=".users_", suffix=".tmp", dir=users_dir)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(users, f, ensure_ascii=False, indent=2)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_path, USERS)
    except Exception:
        if os.path.exists(tmp_path):
            try:
                os.unlink(tmp_path)
            except OSError:
                pass
        raise


def _has_valid_internal_token() -> bool:
    if not INTERNAL_API_TOKEN:
        return False
    provided = request.headers.get("X-Internal-Token", "")
    if not provided:
        return False
    return hmac.compare_digest(provided, INTERNAL_API_TOKEN)


def _get_live_role(username: str) -> str:
    users = load_users()
    user = users.get(username)
    if not user:
        return ""
    return user.get("role", "user")


def login_required(f):
    """Decorator: returns 401 JSON if no active session or user no longer exists."""
    @wraps(f)
    def decorated(*args, **kwargs):
        username = session.get("username")
        if not username:
            return jsonify({"error": "Authentication required"}), 401
        role = _get_live_role(username)
        if not role:
            session.clear()
            return jsonify({"error": "Authentication required"}), 401
        session["role"] = role
        return f(*args, **kwargs)
    return decorated


def admin_required(f):
    """Decorator: returns 401 if unauthenticated, 403 if not admin."""
    @wraps(f)
    def decorated(*args, **kwargs):
        username = session.get("username")
        if not username:
            return jsonify({"error": "Authentication required"}), 401
        role = _get_live_role(username)
        if not role:
            session.clear()
            return jsonify({"error": "Authentication required"}), 401
        session["role"] = role
        if role != "admin":
            return jsonify({"error": "Admin privileges required"}), 403
        return f(*args, **kwargs)
    return decorated


def login_or_internal_required(f):
    """Decorator: allows either an authenticated user session or a valid X-Internal-Token."""
    @wraps(f)
    def decorated(*args, **kwargs):
        if _has_valid_internal_token():
            return f(*args, **kwargs)
        username = session.get("username")
        if not username:
            return jsonify({"error": "Authentication required"}), 401
        role = _get_live_role(username)
        if not role:
            session.clear()
            return jsonify({"error": "Authentication required"}), 401
        session["role"] = role
        return f(*args, **kwargs)
    return decorated


# ─── Auth API Routes ──────────────────────────────────────────────────────────

@app.route("/api/auth/register", methods=["POST"])
def auth_register():
    retry_after = _rate_limited("register", REGISTER_MAX_ATTEMPTS, REGISTER_WINDOW_SECONDS)
    if retry_after > 0:
        resp = jsonify({"error": "Too many registration attempts. Please try again later.", "retry_after": retry_after})
        resp.headers["Retry-After"] = str(retry_after)
        return resp, 429

    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip().lower()
    password = data.get("password") or ""
    name     = (data.get("name") or "").strip()

    if not username or not password or not name:
        return jsonify({"error": "Name, username and password are required"}), 400
    if len(username) < 3 or len(username) > 64:
        return jsonify({"error": "Username must be between 3 and 64 characters"}), 400
    if len(password) < 6 or len(password) > 128:
        return jsonify({"error": "Password must be between 6 and 128 characters"}), 400
    if not re.match(r'^[a-z0-9_.-]+$', username):
        return jsonify({"error": "Username may only contain letters, numbers, _ . -"}), 400

    users = load_users()
    if username in users:
        return jsonify({"error": "Username already taken"}), 409

    users[username] = {
        "username": username,
        "name": name,
        "role": "user",
        "password_hash": generate_password_hash(password),
        "created_at": datetime.now().isoformat(timespec="seconds"),
    }
    save_users(users)

    session.clear()
    session.permanent = True
    session["username"] = username
    session["name"]     = name
    session["role"]     = "user"
    return jsonify({"username": username, "name": name, "role": "user"}), 201


@app.route("/api/auth/login", methods=["POST"])
def auth_login():
    retry_after = _rate_limited("login", LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_SECONDS)
    if retry_after > 0:
        resp = jsonify({"error": "Too many login attempts. Please try again later.", "retry_after": retry_after})
        resp.headers["Retry-After"] = str(retry_after)
        return resp, 429

    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip().lower()
    password = data.get("password") or ""

    if not username or not password:
        return jsonify({"error": "Username and password are required"}), 400
    if len(password) > 128 or len(username) > 64:
        return jsonify({"error": "Invalid username or password"}), 401

    users = load_users()
    user  = users.get(username)
    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "Invalid username or password"}), 401

    _clear_rate_limit("login")
    role = user.get("role", "user")
    session.clear()
    session.permanent = True
    session["username"] = username
    session["name"]     = user.get("name", username)
    session["role"]     = role
    return jsonify({"username": username, "name": user.get("name", username), "role": role}), 200


@app.route("/api/auth/logout", methods=["POST"])
def auth_logout():
    session.clear()
    return jsonify({"ok": True}), 200


@app.route("/api/auth/me")
def auth_me():
    username = session.get("username")
    if not username:
        return jsonify({"authenticated": False}), 200
    role = _get_live_role(username)
    if not role:
        session.clear()
        return jsonify({"authenticated": False}), 200
    session["role"] = role
    return jsonify({
        "authenticated": True,
        "username": username,
        "name":     session.get("name", username),
        "role":     role,
    }), 200


def load_json(path):
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}


def parse_date(s):
    try:
        return parsedate_to_datetime(s)
    except Exception:
        return None


def find_summary(cid):
    sums = load_json(SUMMARIES)
    for rec in sums.values():
        if cid == rec.get("id") or cid in rec.get("member_ids", []):
            return rec
    return None


def build_enriched_groups():
    store = core.load_store()
    summaries = load_json(SUMMARIES)
    posted = load_json(POSTED)
    
    covered = set()
    for rec in summaries.values():
        covered.update(rec.get("member_ids", []))
        
    groups = {}
    for item in store.values():
        groups.setdefault(item["group"], []).append(item)
        
    out = []
    for members in groups.values():
        members.sort(key=lambda m: m["id"])
        first = members[0]
        banks = sorted({b for m in members for b in re.findall(core.BANK_TYPES, m["title"])})
        title = first["title"]
        if len(members) > 1:
            title = re.sub(r"\(" + core.BANK_TYPES + r" -",
                           "(" + str(len(members)) + " bank types -", title)
                           
        d = parse_date(first["date"])
        sum_rec = find_summary(first["id"])
        
        # Action metrics
        actions = sum_rec.get("actions", []) if sum_rec else []
        must_count = sum(1 for a in actions if a.get("source_wording") == "MUST")
        should_count = sum(1 for a in actions if a.get("source_wording") == "SHOULD")
        may_count = sum(1 for a in actions if a.get("source_wording") in ("MAY", "ADVISED"))
        
        is_posted = first["id"] in posted or (sum_rec and sum_rec.get("id") in posted)
        posted_info = posted.get(first["id"]) or (posted.get(sum_rec.get("id")) if sum_rec else None)
        
        doc_type = sum_rec.get("doc_type", first["kind"]) if sum_rec else first["kind"]
        
        out.append({
            "id": first["id"],
            "title": title,
            "raw_title": first["title"],
            "date": d.strftime("%d %b %Y, %H:%M") if d else first["date"],
            "raw_date": first["date"],
            "sort": d.timestamp() if d else 0,
            "kind": first["kind"],
            "doc_type": doc_type,
            "chars": max(m["text_len"] for m in members),
            "count": len(members),
            "banks": banks,
            "member_banks": {m["id"]: (re.findall(core.BANK_TYPES, m["title"]) or [""])[0]
                             for m in members},
            "ref": first["ref"] or (sum_rec.get("ref") if sum_rec else "Ref Pending"),
            "has_summary": first["id"] in covered or (sum_rec is not None),
            "summary_preview": sum_rec.get("what_changed") if sum_rec else None,
            "applies_to": sum_rec.get("who_it_applies_to") if sum_rec else None,
            "effective_date": sum_rec.get("effective_date") if sum_rec else None,
            "actions_count": len(actions),
            "must_count": must_count,
            "should_count": should_count,
            "may_count": may_count,
            "has_differences": bool(sum_rec and sum_rec.get("differences")),
            "differences_count": len(sum_rec.get("differences", [])) if sum_rec else 0,
            "is_posted_bridge": bool(is_posted),
            "bridge_posted_at": posted_info.get("posted_at") if posted_info else None,
            "pdf_url": first.get("pdf_url") or (sum_rec.get("pdf_url") if sum_rec else ""),
            "pdf_links": first.get("pdf_links", []) or (sum_rec.get("pdf_links", []) if sum_rec else []),
            "links": [{"id": m["id"], "link": m["link"]} for m in members],
        })
        
    out.sort(key=lambda g: g["sort"], reverse=True)
    return out


def _latest_corpus_timestamp(summaries: dict, posted: dict, watcher_raw: dict) -> tuple[str | None, str, str]:
    """Determines actual corpus freshness from corpus_status.json or latest stored record."""
    corpus_file = core.CORPUS_STATUS_FILE
    if os.path.exists(corpus_file):
        try:
            with open(corpus_file, "r", encoding="utf-8") as f:
                c = json.load(f)
            if c.get("last_updated"):
                return (
                    c.get("last_updated"),
                    c.get("last_updated_formatted") or c.get("last_updated"),
                    c.get("last_source") or "corpus",
                )
        except Exception:
            pass

    candidates = []
    for s in summaries.values():
        ts = s.get("summarized_at")
        if ts:
            candidates.append((ts, "summary"))
    for p in posted.values():
        ts = p.get("posted_at")
        if ts:
            candidates.append((ts, "bridge_post"))
    if watcher_raw.get("last_checked"):
        candidates.append((watcher_raw["last_checked"], "watcher"))

    if not candidates:
        return None, "Unavailable", "none"

    latest_iso, src = max(candidates, key=lambda x: x[0])
    try:
        fmt = datetime.fromisoformat(latest_iso).strftime("%d %b %Y, %H:%M:%S")
    except ValueError:
        fmt = latest_iso
    return latest_iso, fmt, src


def _read_data_freshness(summaries: dict | None = None, posted: dict | None = None) -> dict:
    """
    Returns safe, non-admin watcher freshness and separate corpus freshness metadata
    without exposing internal watcher diagnostics (pid, total_runs, errors).
    """
    status_file = core.WATCHER_STATUS_FILE
    raw = {}
    if os.path.exists(status_file):
        try:
            with open(status_file, "r", encoding="utf-8") as f:
                raw = json.load(f)
        except Exception:
            raw = {}

    if summaries is None:
        summaries = load_json(SUMMARIES)
    if posted is None:
        posted = load_json(POSTED)

    corpus_iso, corpus_fmt, corpus_source = _latest_corpus_timestamp(summaries, posted, raw)

    interval = raw.get("interval_seconds")
    try:
        interval_val = int(interval) if interval is not None else 120
    except (TypeError, ValueError):
        interval_val = 120

    last_iso = raw.get("last_checked")
    last_fmt = raw.get("last_checked_formatted") or ("Not yet checked" if not raw else "Unavailable")
    raw_status = str(raw.get("status") or "").lower()

    data_status = "standby"
    if raw_status == "stopped":
        data_status = "standby"
    elif last_iso:
        try:
            checked_dt = datetime.fromisoformat(last_iso)
            age_seconds = (datetime.now() - checked_dt).total_seconds()
            stale_threshold = max(300, interval_val * 2.5)
            if raw_status == "online" and age_seconds <= stale_threshold:
                data_status = "live"
            else:
                data_status = "stale"
        except ValueError:
            data_status = "stale"
    elif raw_status in ("error", "network_retry"):
        data_status = "stale"

    return {
        "data_status": data_status,
        "data_last_checked": last_fmt,
        "data_last_checked_iso": last_iso,
        "corpus_last_updated": corpus_fmt,
        "corpus_last_updated_iso": corpus_iso,
        "corpus_last_source": corpus_source,
        "poll_interval_seconds": interval_val,
    }


@app.route("/api/stats")
@login_required
def api_stats():
    store = core.load_store()
    summaries = load_json(SUMMARIES)
    posted = load_json(POSTED)

    total_actions = sum(len(s.get("actions", [])) for s in summaries.values())
    must_actions = sum(
        sum(1 for a in s.get("actions", []) if a.get("source_wording") == "MUST")
        for s in summaries.values()
    )
    should_actions = sum(
        sum(1 for a in s.get("actions", []) if a.get("source_wording") == "SHOULD")
        for s in summaries.values()
    )
    may_actions = sum(
        sum(1 for a in s.get("actions", []) if a.get("source_wording") in ("MAY", "ADVISED"))
        for s in summaries.values()
    )
    other_actions = max(0, total_actions - must_actions - should_actions - may_actions)

    bank_set = set()
    for item in store.values():
        for b in re.findall(core.BANK_TYPES, item.get("title", "")):
            bank_set.add(b)

    freshness = _read_data_freshness(summaries=summaries, posted=posted)

    return jsonify({
        "total_circulars": len(store),
        "total_groups": len(set(i.get("group") for i in store.values())),
        "total_summaries": len(summaries),
        "total_posted_bridge": len(posted),
        "pending_posted_bridge": max(0, len(summaries) - len(posted)),
        "bridge_account_status": "active_synced" if (len(posted) >= len(summaries) and len(summaries) > 0) else "inactive_3112",
        "bridge_account_message": "ErrorCode 3112: User account is not active on Cosmitude Bridge" if (len(posted) < len(summaries)) else "All circulars synced with ErrorCode 1024",
        "total_actions": total_actions,
        "must_actions": must_actions,
        "should_actions": should_actions,
        "may_actions": may_actions,
        "other_actions": other_actions,
        "banks_tracked": sorted(list(bank_set)),
        "last_sync": datetime.now().strftime("%d %b %Y, %H:%M:%S"),
        **freshness,
    })


@app.route("/api/watcher-status")
@admin_required
def api_watcher_status():
    status_file = os.path.join(HERE, "watcher_status.json")
    if os.path.exists(status_file):
        try:
            with open(status_file, "r", encoding="utf-8") as f:
                return jsonify(json.load(f))
        except Exception:
            pass
    return jsonify({"status": "standby", "last_checked_formatted": "Standby • Ready"})


@app.route("/api/bridge-agent-status")
@admin_required
def api_bridge_agent_status():
    status_file = os.path.join(HERE, "bridge_agent_status.json")
    if os.path.exists(status_file):
        try:
            with open(status_file, "r", encoding="utf-8") as f:
                return jsonify(json.load(f))
        except Exception:
            pass
    return jsonify({
        "agent_name": "AskRBI_BridgeAgent",
        "status": "standby",
        "last_sync_formatted": "Standby • Ready",
        "inquiries_handled": 0
    })


@app.route("/api/deadlines")
@login_required
def api_deadlines():
    summaries = load_json(SUMMARIES)
    deadlines = []
    for cid, s in summaries.items():
        eff = s.get("effective_date", "Not stated")
        actions = s.get("actions", [])
        has_eff = eff and eff != "Not stated"
        
        urgency = "Standard"
        if "immediate" in eff.lower():
            urgency = "Immediate Effect"
        elif any(char.isdigit() for char in eff):
            urgency = "Statutory Cutoff"
            
        if has_eff:
            deadlines.append({
                "id": cid,
                "title": s.get("title", ""),
                "ref": s.get("ref", "RBI/2026-27"),
                "doc_type": s.get("doc_type", "circular"),
                "deadline_type": "Effective Date",
                "date_string": eff,
                "applies_to": s.get("who_it_applies_to", "All Regulated Entities"),
                "urgency": urgency,
                "summary": s.get("what_changed", ""),
                "action_count": len(actions),
                "link": s.get("link", "")
            })
            
        for a in actions:
            req = a.get("requirement", "")
            q = a.get("quote", "")
            time_matches = re.findall(r"\b(?:before|by|within|on or before|w\.e\.f\.|effective from)\s+[A-Za-z0-9\s,-]{2,35}", q, re.I)
            if not time_matches:
                time_matches = re.findall(r"\b(?:quarterly|daily|annually|monthly)\b", q, re.I)
            if time_matches and not has_eff:
                deadlines.append({
                    "id": cid,
                    "title": s.get("title", ""),
                    "ref": s.get("ref", "RBI/2026-27"),
                    "doc_type": s.get("doc_type", "circular"),
                    "deadline_type": "Action Timeline",
                    "date_string": time_matches[0].strip(),
                    "applies_to": s.get("who_it_applies_to", "All Regulated Entities"),
                    "urgency": "Compliance Mandate",
                    "summary": req,
                    "action_count": 1,
                    "link": s.get("link", "")
                })
                break
                
    return jsonify(deadlines)


@app.route("/api/export-deadlines-csv")
@admin_required
def api_export_deadlines_csv():
    import io, csv
    from flask import Response
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Reference", "Title", "Doc Type", "Deadline / Cutoff", "Urgency", "Applies To", "Summary", "Source Link"])
    
    deadlines = api_deadlines().get_json()
    for d in deadlines:
        writer.writerow([
            d.get("ref", ""),
            d.get("title", ""),
            d.get("doc_type", ""),
            d.get("date_string", ""),
            d.get("urgency", ""),
            d.get("applies_to", ""),
            d.get("summary", ""),
            d.get("link", "")
        ])
        
    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment;filename=RBI_Compliance_Deadlines.csv"}
    )


@app.route("/api/diffs")
@login_required
def api_diffs():
    summaries = load_json(SUMMARIES)
    diff_sets = []
    for cid, s in summaries.items():
        diffs = s.get("differences", [])
        if diffs:
            diff_sets.append({
                "id": cid,
                "title": s.get("title", ""),
                "ref": s.get("ref", ""),
                "bank_types": s.get("bank_types", []),
                "differences": diffs,
                "what_changed": s.get("what_changed", ""),
                "link": s.get("link", "")
            })
    return jsonify(diff_sets)


@app.route("/api/ask-rbi", methods=["POST"])
@login_or_internal_required
def api_ask_rbi():
    body = request.get_json(silent=True) or {}
    query = body.get("query", "").strip()
    if not query:
        return jsonify({"error": "Empty query"}), 400
        
    summaries = load_json(SUMMARIES)
    
    q_tokens = [w.lower() for w in re.findall(r"\w+", query) if len(w) > 2]
    scored = []
    for cid, s in summaries.items():
        score = 0
        search_blob = f"{s.get('title', '')} {s.get('what_changed', '')} {s.get('who_it_applies_to', '')} {' '.join(a.get('requirement', '') for a in s.get('actions', []))}".lower()
        for tok in q_tokens:
            if tok in search_blob:
                score += 1
                if tok in s.get("title", "").lower():
                    score += 2
        if score > 0:
            scored.append((score, s))
            
    scored.sort(key=lambda x: x[0], reverse=True)
    top_matches = [s for _, s in scored[:3]]
    
    configured_model = os.environ.get("GEMINI_MODEL", "gemini-3.1-flash-lite")
    gemini_key = os.environ.get("GEMINI_API_KEY")
    response_mode = "no_match"
    response_model = "Corpus Search"

    if gemini_key and top_matches:
        try:
            from google import genai
            client = genai.Client(api_key=gemini_key)
            context = "\n\n".join([
                f"Circular: {m.get('title')} (Ref: {m.get('ref')}, Id: {m.get('id')})\n"
                f"What Changed: {m.get('what_changed')}\n"
                f"Applies To: {m.get('who_it_applies_to')}\n"
                f"Actions: {'; '.join(a.get('requirement') + ' [Quote: ' + a.get('quote') + ']' for a in m.get('actions', []))}"
                for m in top_matches
            ])
            resp = client.models.generate_content(
                model=configured_model,
                contents=f"User Question: {query}\n\nRelevant RBI Circular Facts:\n{context}\n\nProvide a concise, professional regulatory answer (2-3 paragraphs) based STRICTLY on the facts above. Mention the circular references. If facts are missing, state so clearly."
            )
            answer_text = resp.text
            response_mode = "gemini"
            response_model = configured_model
        except Exception as e:
            print(f"[Ask RBI Fallback] Gemini call failed, using extractive fallback: {type(e).__name__}")
            top = top_matches[0]
            answer_text = f"Based on RBI Circular **{top.get('title')}** ({top.get('ref')}):\n\n{top.get('what_changed')}\n\n**Applies to:** {top.get('who_it_applies_to')}\n\n**Key Directive:** {top.get('actions')[0].get('requirement') if top.get('actions') else 'Refer to original source'}"
            response_mode = "extractive_fallback"
            response_model = "Extractive Fallback"
    elif top_matches:
        top = top_matches[0]
        answer_text = f"According to RBI Circular **{top.get('title')}** (Ref: {top.get('ref')}):\n\n{top.get('what_changed')}\n\n**Institutions Covered:** {top.get('who_it_applies_to')}"
        response_mode = "extractive_fallback"
        response_model = "Extractive Fallback"
    else:
        answer_text = f"I searched the active RBI regulatory corpus for '{query}', but found no matching circular or directive with those terms. Please check your query or consult the official RBI website."

    citations = [
        {
            "id": m.get("id"),
            "title": m.get("title"),
            "ref": m.get("ref"),
            "what_changed": m.get("what_changed"),
            "quote": m.get("actions", [{}])[0].get("quote", "") if m.get("actions") else "",
            "link": m.get("link")
        }
        for m in top_matches
    ]

    return jsonify({
        "query": query,
        "answer": answer_text,
        "citations": citations,
        "matches_count": len(top_matches),
        "response_mode": response_mode,
        "response_model": response_model,
    })


@app.route("/api/circulars")
@login_required
def api_circulars():
    return jsonify(build_enriched_groups())


@app.route("/api/circular/<cid>")
@login_required
def api_circular(cid):
    item = core.load_store().get(cid)
    if not item:
        return jsonify({"error": "not found"}), 404
    return jsonify({
        "id": item["id"],
        "title": item["title"],
        "ref": item["ref"],
        "link": item["link"],
        "date": item["date"],
        "chars": item["text_len"],
        "pdf_url": item.get("pdf_url", ""),
        "pdf_links": item.get("pdf_links", []),
        "text": item["text"][:25000]
    })


@app.route("/api/summary/<cid>")
@login_required
def api_summary(cid):
    rec = find_summary(cid)
    if not rec:
        return jsonify({"error": "no summary"}), 404
    rec = dict(rec)
    d = parse_date(rec.get("issued_on", ""))
    if d:
        rec["issued_on_formatted"] = d.strftime("%B %d, %Y")
    posted = load_json(POSTED)
    rec["posted_bridge"] = cid in posted or rec.get("id") in posted
    return jsonify(rec)


@app.route("/api/refresh", methods=["POST"])
@admin_required
def api_refresh():
    try:
        new_items = core.refresh()
        new_circ_count = len(new_items)
        new_sum_count = 0
        new_post_count = 0
        
        # If there are new items, summarize them
        if new_circ_count > 0:
            new_sum_count = R.main() or 0
            # Post any unposted to Bridge
            try:
                posted_before = len(load_json(POSTED))
                bridge_post.post_unposted()
                posted_after = len(load_json(POSTED))
                new_post_count = max(0, posted_after - posted_before)
            except Exception as e:
                print(f"Bridge auto-post warning: {e}")
                
        # Update corpus freshness WITHOUT modifying watcher_status.json
        corpus_meta = core.update_corpus_status(
            source="manual_refresh",
            new_circulars=new_circ_count,
            new_summaries=new_sum_count,
            new_bridge_posts=new_post_count,
        )

        return jsonify({
            "success": True,
            "new_circulars": new_circ_count,
            "new_summaries": new_sum_count,
            "new_bridge_posts": new_post_count,
            "corpus_last_updated": corpus_meta["last_updated_formatted"],
            "timestamp": datetime.now().strftime("%H:%M:%S")
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/bridge-retry", methods=["POST"])
@admin_required
def api_bridge_retry():
    try:
        new_posts, remaining = bridge_post.post_unposted(pause_on_3112=True)
        posted_data = load_json(POSTED)
        summaries_data = load_json(SUMMARIES)
        return jsonify({
            "success": True,
            "published_in_run": new_posts,
            "total_published": len(posted_data),
            "remaining_pending": remaining,
            "is_fully_synced": (len(posted_data) >= len(summaries_data) and len(summaries_data) > 0),
            "account_status": "active_synced" if (len(posted_data) >= len(summaries_data)) else "inactive_3112"
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500



PAGE = """<!doctype html>
<html lang="en" class="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>RBI Circular Intelligence | Compliance Platform</title>
  <!-- Tailwind CSS -->
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          colors: {
            brand: { 50:'#eef6ff', 100:'#d9ebff', 500:'#2563eb', 600:'#1d4ed8', 700:'#1e40af', 900:'#0f172a' },
            slate: { 850:'#151e2e', 900:'#0b1120', 950:'#060911' }
          }
        }
      }
    }
  </script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Plus Jakarta Sans', sans-serif; }
    code, pre { font-family: 'JetBrains Mono', monospace; }
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: #0b1120; }
    ::-webkit-scrollbar-thumb { background: #27354f; border-radius: 4px; }
    ::-webkit-scrollbar-thumb:hover { background: #3b82f6; }
    .glass-card { background: rgba(21, 30, 46, 0.7); backdrop-filter: blur(12px); border: 1px solid rgba(255, 255, 255, 0.07); }
    .glass-modal { background: rgba(11, 17, 32, 0.88); backdrop-filter: blur(16px); }
  </style>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen flex flex-col selection:bg-blue-600 selection:text-white">

  <!-- TOP APP BAR -->
  <header class="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-900/90 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between">
    <div class="flex items-center gap-3">
      <div class="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-400 p-0.5 shadow-lg shadow-blue-500/20 flex items-center justify-center">
        <div class="w-full h-full bg-slate-900 rounded-[10px] flex items-center justify-center">
          <svg class="w-5 h-5 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/>
          </svg>
        </div>
      </div>
      <div>
        <div class="flex items-center gap-2">
          <h1 class="text-base sm:text-lg font-bold tracking-tight text-white flex items-center gap-2">
            RBI Circular Intelligence
            <span class="px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider rounded-md bg-blue-500/10 text-blue-400 border border-blue-500/20">Enterprise</span>
          </h1>
        </div>
        <p class="text-xs text-slate-400 hidden sm:block">Automated Regulatory Ingestion, AI Extraction & Bridge Delivery</p>
      </div>
    </div>

    <!-- Live Status Indicators -->
    <div class="flex items-center gap-3 sm:gap-6">
      <div class="hidden md:flex items-center gap-4 text-xs">
        <div class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
          <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span id="watcherBadge" class="font-medium">Watcher: Checking...</span>
        </div>
        <div class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400">
          <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z"/></svg>
          <span id="bridgeBadge" class="font-medium">Bridge: Syncing...</span>
        </div>
      </div>

      <button id="refreshBtn" onclick="triggerRefresh()" class="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs sm:text-sm font-semibold transition-all shadow-md shadow-blue-600/30">
        <svg id="refreshIcon" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
        </svg>
        <span id="refreshText">Check Feed Now</span>
      </button>
    </div>
  </header>

  <!-- MAIN CONTAINER -->
  <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 space-y-6">

    <!-- METRICS HERO CARDS -->
    <section class="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div class="glass-card rounded-2xl p-4 sm:p-5 relative overflow-hidden group hover:border-slate-700 transition-all">
        <div class="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Circulars</div>
        <div class="text-2xl sm:text-3xl font-extrabold text-white mt-2 flex items-baseline gap-2">
          <span id="statCirculars">--</span>
          <span class="text-xs font-normal text-slate-500" id="statGroups">(-- topics)</span>
        </div>
        <div class="mt-2 text-xs text-emerald-400 flex items-center gap-1">
          <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
          Ingested from RBI RSS
        </div>
      </div>

      <div class="glass-card rounded-2xl p-4 sm:p-5 relative overflow-hidden group hover:border-slate-700 transition-all">
        <div class="text-xs font-semibold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
          <span class="w-2 h-2 rounded-full bg-rose-500"></span> Mandatory Directives
        </div>
        <div class="text-2xl sm:text-3xl font-extrabold text-white mt-2 flex items-baseline gap-2">
          <span id="statMust">--</span>
          <span class="text-xs font-normal text-rose-300/80">MUST actions</span>
        </div>
        <div class="mt-2 text-xs text-slate-400">Strict statutory compliance</div>
      </div>

      <div class="glass-card rounded-2xl p-4 sm:p-5 relative overflow-hidden group hover:border-slate-700 transition-all">
        <div class="text-xs font-semibold uppercase tracking-wider text-slate-400">Institutions Tracked</div>
        <div class="text-2xl sm:text-3xl font-extrabold text-white mt-2 flex items-baseline gap-2">
          <span id="statBanks">--</span>
          <span class="text-xs font-normal text-slate-500">Categories</span>
        </div>
        <div class="mt-2 text-xs text-blue-400">Commercial, SFBs, Payments, LABs</div>
      </div>

      <div class="glass-card rounded-2xl p-4 sm:p-5 relative overflow-hidden group hover:border-slate-700 transition-all">
        <div class="text-xs font-semibold uppercase tracking-wider text-cyan-400">Cosmitude Bridge</div>
        <div class="text-2xl sm:text-3xl font-extrabold text-white mt-2 flex items-baseline gap-2">
          <span id="statPosted">--</span>
          <span class="text-xs font-normal text-cyan-300/80">Delivered</span>
        </div>
        <div class="mt-2 text-xs text-emerald-400">Live in #RBICirculars</div>
      </div>
    </section>

    <!-- SEARCH & FILTER BAR -->
    <section class="glass-card rounded-2xl p-4 space-y-3">
      <div class="flex flex-col md:flex-row gap-3">
        <!-- Search Input -->
        <div class="relative flex-1">
          <svg class="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
          </svg>
          <input id="searchInput" oninput="applyFilters()" type="text" placeholder="Search by title, reference (e.g. RBI/2026-27), or keyword (Repo, CRR, CIMS)..."
            class="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/90 border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors">
        </div>

        <!-- Doc Type Filter -->
        <select id="docTypeFilter" onchange="applyFilters()" class="px-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-slate-700/80 text-sm text-slate-200 focus:outline-none focus:border-blue-500 transition-colors">
          <option value="">All Document Types</option>
          <option value="amendment">Amendments</option>
          <option value="new_direction">New Directions / Master Directions</option>
          <option value="master_circular">Master Circulars</option>
          <option value="withdrawal">Withdrawals</option>
          <option value="other">Policy Rate / General</option>
        </select>

        <!-- Must Action Only Toggle -->
        <button id="mustFilterBtn" onclick="toggleMustOnly()" class="px-3.5 py-2.5 rounded-xl border border-slate-700/80 bg-slate-900/90 text-sm font-medium text-slate-300 hover:text-white flex items-center gap-2 transition-all">
          <span class="w-2.5 h-2.5 rounded-full bg-slate-600" id="mustDot"></span>
          <span>Mandatory Only</span>
        </button>
      </div>

      <!-- Bank Category Pills -->
      <div class="flex items-center gap-2 overflow-x-auto pb-1 pt-1 text-xs">
        <span class="text-slate-400 font-semibold uppercase tracking-wider whitespace-nowrap mr-1">Bank Type:</span>
        <button onclick="setBankFilter('')" class="bank-pill active px-3 py-1.5 rounded-lg border font-medium transition-all" data-bank="">All Banks</button>
        <button onclick="setBankFilter('Commercial Banks')" class="bank-pill px-3 py-1.5 rounded-lg border font-medium transition-all" data-bank="Commercial Banks">Commercial Banks</button>
        <button onclick="setBankFilter('Small Finance Banks')" class="bank-pill px-3 py-1.5 rounded-lg border font-medium transition-all" data-bank="Small Finance Banks">Small Finance Banks</button>
        <button onclick="setBankFilter('Payments Banks')" class="bank-pill px-3 py-1.5 rounded-lg border font-medium transition-all" data-bank="Payments Banks">Payments Banks</button>
        <button onclick="setBankFilter('Local Area Banks')" class="bank-pill px-3 py-1.5 rounded-lg border font-medium transition-all" data-bank="Local Area Banks">Local Area Banks</button>
        <button onclick="setBankFilter('Primary Dealers')" class="bank-pill px-3 py-1.5 rounded-lg border font-medium transition-all" data-bank="Primary Dealers">Primary Dealers</button>
      </div>
    </section>

    <!-- FEED SECTION HEADER -->
    <div class="flex items-center justify-between text-sm px-1">
      <div class="text-slate-400">
        Showing <span id="showingCount" class="font-bold text-white">0</span> circular topics
      </div>
      <div class="text-xs text-slate-500 flex items-center gap-1.5">
        <span class="w-2 h-2 rounded-full bg-blue-500"></span> Live Synced with Cosmitude Bridge
      </div>
    </div>

    <!-- CIRCULARS LIST GRID -->
    <section id="circularsList" class="space-y-3.5">
      <!-- Injected by JavaScript -->
      <div class="text-center py-12 text-slate-500">Loading circular intelligence...</div>
    </section>

  </main>

  <!-- COMPLIANCE BRIEF MODAL -->
  <div id="briefModal" class="fixed inset-0 z-50 glass-modal flex items-center justify-center p-3 sm:p-6 hidden">
    <div class="glass-card bg-slate-900 border border-slate-700/80 w-full max-w-4xl max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
      
      <!-- Modal Header -->
      <div class="px-6 py-4 border-b border-slate-800 flex items-start justify-between bg-slate-850">
        <div class="space-y-1 pr-6">
          <div class="flex items-center gap-2 flex-wrap">
            <span id="modalDocType" class="px-2.5 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider bg-blue-500/10 text-blue-400 border border-blue-500/20">--</span>
            <span id="modalRef" class="px-2.5 py-0.5 rounded-md text-xs font-mono font-medium text-slate-300 bg-slate-800 border border-slate-700">--</span>
            <span id="modalDate" class="text-xs text-slate-400">--</span>
          </div>
          <h2 id="modalTitle" class="text-base sm:text-lg font-bold text-white leading-snug">--</h2>
        </div>
        <button onclick="closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
      </div>

      <!-- Modal Body -->
      <div class="flex-1 overflow-y-auto p-6 space-y-6">
        
        <!-- Summary Box -->
        <div class="space-y-3">
          <div class="text-xs font-bold uppercase tracking-wider text-blue-400">1. Regulatory Summary</div>
          <div class="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60 space-y-3 text-sm">
            <div>
              <span class="text-xs font-semibold text-slate-400 uppercase tracking-wide block mb-1">What Changed:</span>
              <p id="modalWhatChanged" class="text-slate-200 leading-relaxed font-medium">--</p>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-700/40 text-xs">
              <div>
                <span class="font-semibold text-slate-400 block mb-0.5">Applies to:</span>
                <span id="modalAppliesTo" class="text-slate-200">--</span>
              </div>
              <div>
                <span class="font-semibold text-slate-400 block mb-0.5">Effective Date:</span>
                <span id="modalEffectiveDate" class="text-emerald-400 font-semibold">--</span>
              </div>
            </div>
            <div class="pt-2 border-t border-slate-700/40 text-xs" id="modalAmendsBlock">
              <span class="font-semibold text-slate-400 block mb-0.5">Amends or Withdraws:</span>
              <span id="modalAmends" class="text-slate-300">--</span>
            </div>
          </div>
        </div>

        <!-- Requirements Checklist Matrix -->
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <div class="text-xs font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
              <span>2. Mandatory Requirements & Conditions</span>
              <span id="modalActionCount" class="px-2 py-0.5 rounded-full text-[10px] bg-rose-500/10 text-rose-400 border border-rose-500/20">0</span>
            </div>
            <span class="text-[11px] text-slate-400">Classified by legal strength & verified against raw text</span>
          </div>

          <div id="modalActionsList" class="space-y-2.5">
            <!-- Injected by JS -->
          </div>
        </div>

        <!-- Multi-Bank Differences (If applicable) -->
        <div id="modalDiffSection" class="space-y-3 hidden">
          <div class="text-xs font-bold uppercase tracking-wider text-amber-400">3. Clause Differences Across Bank Types</div>
          <div id="modalDiffContent" class="space-y-2">
            <!-- Injected by JS -->
          </div>
        </div>

        <!-- Raw Text Preview & Direct Links -->
        <div class="space-y-3 pt-2">
          <div class="text-xs font-bold uppercase tracking-wider text-slate-400">4. Source Verification & Original Links</div>
          <div class="flex items-center gap-2 flex-wrap" id="modalLinks">
            <!-- Link buttons -->
          </div>
          <details class="group rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs">
            <summary class="cursor-pointer font-medium text-slate-400 group-open:text-blue-400 flex items-center justify-between">
              <span>View Raw Circular Text (Full Extract)</span>
              <span class="text-slate-500 group-open:rotate-180 transition-transform">▼</span>
            </summary>
            <pre id="modalRawText" class="mt-3 p-3 rounded-lg bg-slate-950 text-slate-300 overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-60"></pre>
          </details>
        </div>

      </div>

      <!-- Modal Footer -->
      <div class="px-6 py-3.5 border-t border-slate-800 bg-slate-850 flex items-center justify-between text-xs text-slate-400">
        <div class="flex items-center gap-2" id="modalBridgeStatus">
          <!-- Bridge status pill -->
        </div>
        <button onclick="closeModal()" class="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium transition-colors">
          Close Brief
        </button>
      </div>

    </div>
  </div>

  <script>
    let allGroups = [];
    let activeBank = '';
    let mustOnly = false;

    async function loadStats() {
      try {
        const res = await fetch('/api/stats');
        const s = await res.json();
        document.getElementById('statCirculars').textContent = s.total_circulars;
        document.getElementById('statGroups').textContent = `(${s.total_groups} topics)`;
        document.getElementById('statMust').textContent = s.must_actions;
        document.getElementById('statBanks').textContent = s.banks_tracked.length;
        document.getElementById('statPosted').textContent = `${s.total_posted_bridge} / ${s.total_summaries}`;
        document.getElementById('bridgeBadge').textContent = `Bridge: ${s.total_posted_bridge} Delivered`;
      } catch (e) {
        console.error("Stats load failed", e);
      }
    }

    async function loadWatcherStatus() {
      try {
        const res = await fetch('/api/watcher-status');
        const w = await res.json();
        const badge = document.getElementById('watcherBadge');
        if (w.status === 'online') {
          const timeStr = w.last_checked_formatted ? w.last_checked_formatted.split(',')[1].trim() : 'Live';
          badge.textContent = `Watcher: Polling (${timeStr})`;
        } else {
          badge.textContent = 'Watcher: Standby';
        }
      } catch (e) {
        document.getElementById('watcherBadge').textContent = 'Watcher: Standby';
      }
    }

    async function loadCirculars() {
      try {
        const res = await fetch('/api/circulars');
        allGroups = await res.json();
        applyFilters();
      } catch (e) {
        document.getElementById('circularsList').innerHTML = `<div class="p-8 text-center text-rose-400">Failed to load circulars: ${e}</div>`;
      }
    }

    function setBankFilter(bank) {
      activeBank = bank;
      document.querySelectorAll('.bank-pill').forEach(btn => {
        if (btn.getAttribute('data-bank') === bank) {
          btn.className = "bank-pill active px-3 py-1.5 rounded-lg border font-medium transition-all bg-blue-600 text-white border-blue-500";
        } else {
          btn.className = "bank-pill px-3 py-1.5 rounded-lg border font-medium transition-all bg-slate-900 border-slate-800 text-slate-400 hover:text-white";
        }
      });
      applyFilters();
    }

    function toggleMustOnly() {
      mustOnly = !mustOnly;
      const dot = document.getElementById('mustDot');
      const btn = document.getElementById('mustFilterBtn');
      if (mustOnly) {
        dot.className = "w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse";
        btn.className = "px-3.5 py-2.5 rounded-xl border border-rose-500/50 bg-rose-500/10 text-sm font-semibold text-rose-300 flex items-center gap-2 transition-all";
      } else {
        dot.className = "w-2.5 h-2.5 rounded-full bg-slate-600";
        btn.className = "px-3.5 py-2.5 rounded-xl border border-slate-700/80 bg-slate-900/90 text-sm font-medium text-slate-300 hover:text-white flex items-center gap-2 transition-all";
      }
      applyFilters();
    }

    function applyFilters() {
      const q = document.getElementById('searchInput').value.toLowerCase().trim();
      const docType = document.getElementById('docTypeFilter').value;

      const filtered = allGroups.filter(g => {
        // Query match
        const matchQ = !q || g.title.toLowerCase().includes(q) || (g.ref && g.ref.toLowerCase().includes(q)) || (g.summary_preview && g.summary_preview.toLowerCase().includes(q));
        // Bank match
        const matchBank = !activeBank || (g.banks && g.banks.includes(activeBank)) || g.title.includes(activeBank);
        // Doc type match
        const matchDoc = !docType || g.doc_type === docType || (docType === 'new_direction' && g.doc_type.includes('direction'));
        // Must only match
        const matchMust = !mustOnly || g.must_count > 0;

        return matchQ && matchBank && matchDoc && matchMust;
      });

      document.getElementById('showingCount').textContent = filtered.length;
      renderList(filtered);
    }

    function getDocTypeBadge(type) {
      const t = (type || 'Circular').replace(/_/g, ' ');
      if (t.includes('direction') || t.includes('master')) {
        return `<span class="px-2.5 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">${t}</span>`;
      }
      if (t.includes('amendment')) {
        return `<span class="px-2.5 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">${t}</span>`;
      }
      if (t.includes('withdrawal')) {
        return `<span class="px-2.5 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/20">${t}</span>`;
      }
      return `<span class="px-2.5 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider bg-blue-500/10 text-blue-400 border border-blue-500/20">${t}</span>`;
    }

    function renderList(items) {
      const container = document.getElementById('circularsList');
      if (!items.length) {
        container.innerHTML = `
          <div class="glass-card rounded-2xl p-12 text-center text-slate-400 space-y-2">
            <p class="text-base font-semibold text-white">No circulars match your filters</p>
            <p class="text-xs text-slate-500">Try clearing the search query or switching bank categories.</p>
          </div>
        `;
        return;
      }

      container.innerHTML = items.map(g => {
        const banksHtml = g.banks && g.banks.length
          ? g.banks.map(b => `<span class="px-2 py-0.5 text-[11px] rounded bg-slate-800 text-slate-300 border border-slate-700/60">${b}</span>`).join(' ')
          : '';

        const mustBadge = g.must_count > 0
          ? `<span class="px-2.5 py-0.5 rounded-md text-xs font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center gap-1.5"><span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>${g.must_count} MUST Directives</span>`
          : '';

        const diffBadge = g.has_differences
          ? `<span class="px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">Multi-Bank Differences (${g.differences_count})</span>`
          : '';

        const bridgePill = g.is_posted_bridge
          ? `<span class="px-2 py-0.5 text-[11px] rounded font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>Posted to Bridge</span>`
          : `<span class="px-2 py-0.5 text-[11px] rounded font-medium bg-slate-800 text-slate-400">Not in Bridge</span>`;

        return `
          <div class="glass-card rounded-2xl p-5 hover:border-slate-600 transition-all cursor-pointer group space-y-3" onclick="openCircularBrief('${g.id}')">
            <!-- Top Row: Badges & Dates -->
            <div class="flex items-center justify-between flex-wrap gap-2">
              <div class="flex items-center gap-2 flex-wrap">
                ${getDocTypeBadge(g.doc_type)}
                <span class="px-2 py-0.5 text-xs font-mono font-medium rounded bg-slate-800 text-slate-300 border border-slate-700/60">${g.ref || 'No Ref'}</span>
                ${bridgePill}
              </div>
              <div class="text-xs text-slate-400 font-medium">${g.date}</div>
            </div>

            <!-- Title & Preview -->
            <div class="space-y-1.5">
              <h3 class="text-base sm:text-lg font-bold text-white group-hover:text-blue-400 transition-colors leading-snug">
                ${g.title}
              </h3>
              <p class="text-sm text-slate-300/90 line-clamp-2 leading-relaxed">
                ${g.summary_preview || 'No structured summary generated yet. Click to view circular text and generate.'}
              </p>
            </div>

            <!-- Bank pills & Requirements Footnote -->
            <div class="flex items-center justify-between flex-wrap gap-3 pt-2 border-t border-slate-800/80 text-xs">
              <div class="flex items-center gap-1.5 flex-wrap">
                ${banksHtml}
                ${mustBadge}
                ${diffBadge}
              </div>
              <div class="flex items-center gap-1 text-blue-400 font-semibold group-hover:translate-x-1 transition-transform">
                <span>View Full Brief</span>
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    async function openCircularBrief(cid) {
      const modal = document.getElementById('briefModal');
      modal.classList.remove('hidden');

      // Set loading placeholders
      document.getElementById('modalTitle').textContent = 'Loading circular brief...';
      document.getElementById('modalWhatChanged').textContent = 'Fetching summary and verified quotes...';
      document.getElementById('modalActionsList').innerHTML = '<div class="text-slate-500 text-xs py-4">Extracting requirements...</div>';
      document.getElementById('modalDiffSection').classList.add('hidden');

      try {
        const [cRes, sRes] = await Promise.all([
          fetch(`/api/circular/${cid}`),
          fetch(`/api/summary/${cid}`)
        ]);

        const cData = await cRes.json();
        const sData = sRes.ok ? await sRes.json() : null;

        // Render Header
        document.getElementById('modalTitle').textContent = cData.title;
        document.getElementById('modalRef').textContent = cData.ref || 'Reference not specified';
        document.getElementById('modalDate').textContent = cData.date;
        document.getElementById('modalRawText').textContent = cData.text;

        if (sData) {
          document.getElementById('modalDocType').innerHTML = getDocTypeBadge(sData.doc_type);
          document.getElementById('modalWhatChanged').textContent = sData.what_changed || 'Not stated';
          document.getElementById('modalAppliesTo').textContent = sData.who_it_applies_to || 'Not stated';
          document.getElementById('modalEffectiveDate').textContent = sData.effective_date || 'Not stated';
          document.getElementById('modalAmends').textContent = sData.amends || 'Not stated';

          // Render Actions
          const actions = sData.actions || [];
          document.getElementById('modalActionCount').textContent = actions.length;

          if (actions.length > 0) {
            document.getElementById('modalActionsList').innerHTML = actions.map(a => {
              const wording = a.source_wording || 'STATED';
              let badgeColor = 'bg-slate-700 text-slate-300 border-slate-600';
              if (wording === 'MUST') badgeColor = 'bg-rose-500/20 text-rose-400 border-rose-500/30';
              else if (wording === 'SHOULD') badgeColor = 'bg-amber-500/20 text-amber-400 border-amber-500/30';
              else if (wording === 'MAY') badgeColor = 'bg-blue-500/20 text-blue-400 border-blue-500/30';
              else if (wording === 'ADVISED') badgeColor = 'bg-purple-500/20 text-purple-400 border-purple-500/30';

              const quoteCheck = a.quote_found !== false
                ? `<span class="text-[10px] text-emerald-400 font-medium flex items-center gap-1">✓ Verbatim quote verified in source</span>`
                : `<span class="text-[10px] text-amber-400 font-medium">⚠️ Quote altered or not verbatim</span>`;

              return `
                <div class="p-3.5 rounded-xl bg-slate-800/80 border border-slate-700/80 space-y-2 text-xs">
                  <div class="flex items-start justify-between gap-2">
                    <div class="flex items-center gap-2">
                      <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${badgeColor}">[${wording}]</span>
                      <span class="font-semibold text-slate-100 text-sm">${a.requirement}</span>
                    </div>
                    ${quoteCheck}
                  </div>
                  <div class="p-2.5 rounded-lg bg-slate-900 border-l-2 border-blue-500 text-slate-300 font-mono text-[11px] leading-relaxed">
                    "${a.quote}"
                  </div>
                </div>
              `;
            }).join('');
          } else {
            document.getElementById('modalActionsList').innerHTML = `<div class="p-4 rounded-xl bg-slate-800/40 text-slate-400 text-xs text-center">No explicit actionable conditions listed in this notice.</div>`;
          }

          // Differences tab
          if (sData.differences && sData.differences.length > 0) {
            document.getElementById('modalDiffSection').classList.remove('hidden');
            document.getElementById('modalDiffContent').innerHTML = sData.differences.map(d => `
              <div class="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60 space-y-2 text-xs">
                <div class="font-bold text-amber-300">${d.title}</div>
                <div class="space-y-1">
                  ${(d.only_in_base || []).map(t => `<div class="p-1.5 rounded bg-rose-950/40 border border-rose-800/50 text-rose-300"><strong>Only in Base:</strong> ${t}</div>`).join('')}
                  ${(d.only_in_this || []).map(t => `<div class="p-1.5 rounded bg-emerald-950/40 border border-emerald-800/50 text-emerald-300"><strong>Only in this bank type:</strong> ${t}</div>`).join('')}
                </div>
              </div>
            `).join('');
          }

          // Bridge status in footer
          if (sData.posted_bridge) {
            document.getElementById('modalBridgeStatus').innerHTML = `
              <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span class="text-emerald-400 font-medium">Published in Cosmitude Bridge forum (#RBICirculars)</span>
            `;
          } else {
            document.getElementById('modalBridgeStatus').innerHTML = `
              <span class="w-2 h-2 rounded-full bg-slate-500"></span>
              <span class="text-slate-400">Not yet posted to Bridge</span>
            `;
          }

        } else {
          document.getElementById('modalWhatChanged').textContent = 'No AI summary generated for this record yet.';
          document.getElementById('modalActionsList').innerHTML = '<div class="text-slate-500 text-xs py-2">Run summarizer pipeline to populate.</div>';
        }

        // Links
        const linksBox = document.getElementById('modalLinks');
        linksBox.innerHTML = `
          <a href="${cData.link}" target="_blank" class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs flex items-center gap-1.5 transition-colors">
            <span>Open RBI Official Page (Id ${cData.id})</span>
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg>
          </a>
        `;

      } catch (err) {
        document.getElementById('modalTitle').textContent = 'Error loading details';
        document.getElementById('modalWhatChanged').textContent = String(err);
      }
    }

    function closeModal() {
      document.getElementById('briefModal').classList.add('hidden');
    }

    async function triggerRefresh() {
      const btn = document.getElementById('refreshBtn');
      const icon = document.getElementById('refreshIcon');
      const text = document.getElementById('refreshText');

      icon.classList.add('animate-spin');
      text.textContent = 'Checking RBI RSS...';
      btn.disabled = true;

      try {
        const res = await fetch('/api/refresh', { method: 'POST' });
        const d = await res.json();
        if (d.success) {
          text.textContent = d.new_circulars > 0 ? `+${d.new_circulars} New Items!` : 'All Caught Up';
          await Promise.all([loadStats(), loadCirculars()]);
        } else {
          text.textContent = 'Sync Error';
        }
      } catch (e) {
        text.textContent = 'Check Failed';
      } finally {
        setTimeout(() => {
          icon.classList.remove('animate-spin');
          text.textContent = 'Check Feed Now';
          btn.disabled = false;
        }, 2500);
      }
    }

    // Initial boot
    loadStats();
    loadWatcherStatus();
    loadCirculars();

    // Periodic telemetry update
    setInterval(loadWatcherStatus, 10000);
    setInterval(loadStats, 30000);

    // Close modal on Escape
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeModal();
    });
  </script>

</body>
</html>
"""

@app.route("/legacy")
def legacy_home():
    return PAGE


@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_frontend(path):
    if path.startswith("api/"):
        return jsonify({"error": "API route not found"}), 404

    target = os.path.join(FRONTEND_DIST, path)
    if path and os.path.exists(target) and os.path.isfile(target):
        return send_from_directory(FRONTEND_DIST, path)

    if os.path.exists(os.path.join(FRONTEND_DIST, "index.html")):
        return send_from_directory(FRONTEND_DIST, "index.html")

    return PAGE


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001, debug=False)
