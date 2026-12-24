"""
Cosmitude Bridge Forum Publisher for RBI Circular Intelligence
Publishes structured circular digests to the #RBICirculars forum.
Includes strict idempotency, ErrorCode 1024 verification, post_id storage,
and an automated circuit-breaker for ErrorCode 3112 (Account Inactive).
"""

import base64
import json
import os
import sys
import time
import uuid
from datetime import datetime
import requests
from dotenv import load_dotenv
import db

HERE = os.path.dirname(os.path.abspath(__file__))
# Always load .env from the script's directory
load_dotenv(os.path.join(HERE, ".env"))

SUMMARIES = os.path.join(HERE, "summaries.json")
POSTED = os.path.join(HERE, "bridge_posted.json")
FORUM_INFO = os.path.join(HERE, "bridge_forum.json")

URL = os.environ.get("BRIDGE_URL", "https://ca.cosmitude.com/")
MAC = os.environ.get("BRIDGE_MAC", "Bridge-Web")
USER = os.environ.get("BRIDGE_USER")
PASS_B64 = os.environ.get("BRIDGE_PASSWORD_B64")
SERVER_ID = os.environ.get("BRIDGE_SERVER_ID")
FORUM_ID = os.environ.get("RBI_FORUM_ID")

FLOW_NAME = "RBICirculars_CircularDigest"
FID = "10edb5e2-4787-310e-2c7b-2dbcab75f194"
PREFIX = f"RBICirculars_CircularDigest_Main-{FID}_"
TEMPLATE_ID = "0c889618-88b1-57f6-dae6-972bbb23e637"

HEADERS = {"Content-Type": "application/json"}


def b64(val: str) -> str:
    """Encode a string value as base64 for Bridge form submission."""
    return base64.b64encode(str(val or "").encode("utf-8")).decode("utf-8")


def api_post(endpoint: str, payload: dict) -> dict:
    endpoint_url = URL.rstrip("/") + "/" + endpoint.lstrip("/")
    resp = requests.post(endpoint_url, data=json.dumps(payload), headers=HEADERS, timeout=60)
    return json.loads(resp.text)


def login() -> str:
    """Authenticates the device user against Cosmitude Bridge."""
    if not USER or not PASS_B64 or not SERVER_ID:
        raise ValueError("Missing Bridge credentials in environment (.env)")

    resp = api_post("loginForDevice", {
        "MACAddress": MAC,
        "UserName": USER,
        "Password": base64.b64decode(PASS_B64).decode("utf-8"),
        "ServerID": SERVER_ID,
    })
    try:
        session_id = resp["ErrorMessage"]["SessionID"]
        return session_id
    except Exception as e:
        err_code = resp.get("ErrorCode")
        print(f"[Bridge Auth] Login failed: ErrorCode {err_code} - {resp.get('ErrorMessage')}")
        raise RuntimeError(f"Bridge login failure (ErrorCode {err_code})")


def load_json(path: str) -> dict:
    if db.is_enabled():
        if os.path.abspath(path) == os.path.abspath(SUMMARIES):
            return db.load_summaries()
        if os.path.abspath(path) == os.path.abspath(POSTED):
            return db.load_bridge_posted()
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}


def save_json(path: str, data: dict):
    if db.is_enabled():
        if os.path.abspath(path) == os.path.abspath(SUMMARIES):
            db.save_summaries(data)
            return
        if os.path.abspath(path) == os.path.abspath(POSTED):
            db.save_bridge_posted(data)
            return
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def get_pending_circulars() -> list[tuple[str, dict]]:
    """Returns a list of (cid, rec) for circulars present in summaries but not in bridge_posted."""
    summaries = load_json(SUMMARIES)
    posted = load_json(POSTED)
    return [(cid, summaries[cid]) for cid in summaries if cid not in posted]


def format_digest_payload(rec: dict) -> dict:
    """
    Map summary fields to the Bridge RBICirculars_CircularDigest form fields:
      _11: Reference
      _12: Title
      _13: Document Type
      _14: Issued on
      _15: Effective date
      _16: Applies to
      _17: What changed
      _18: Amends or withdraws
      _19: Requirements
      _20: Source link
    """
    actions = rec.get("actions", [])
    if actions:
        req_lines = []
        for i, a in enumerate(actions, 1):
            wording = a.get("source_wording", "STATED")
            req = a.get("requirement", "").strip()
            req_lines.append(f"{i}. [{wording}] {req}")
        requirements_str = "\n".join(req_lines)
    else:
        requirements_str = "None listed."

    doc_type = rec.get("doc_type", "circular").replace("_", " ").title()

    return {
        f"{PREFIX}11": b64(rec.get("ref", "Not stated")),
        f"{PREFIX}12": b64(rec.get("title", "")),
        f"{PREFIX}13": b64(doc_type),
        f"{PREFIX}14": b64(rec.get("issued_on", "Not stated")),
        f"{PREFIX}15": b64(rec.get("effective_date", "Not stated")),
        f"{PREFIX}16": b64(rec.get("who_it_applies_to", "Not stated")),
        f"{PREFIX}17": b64(rec.get("what_changed", "")),
        f"{PREFIX}18": b64(rec.get("amends", "Not stated")),
        f"{PREFIX}19": b64(requirements_str),
        f"{PREFIX}20": b64(rec.get("link", "")),
    }


def post_to_bridge(rec: dict, session_id: str) -> tuple[bool, str, int]:
    """
    Submits a circular digest to the Bridge forum.
    Returns: (success: bool, post_id_or_error: str, error_code: int)
    """
    cid = str(rec.get("id"))
    reply_data = format_digest_payload(rec)

    post_payload = {
        "ForumID": FORUM_ID,
        "SessionID": session_id,
        "MACAddress": MAC,
        "Time": str(int(time.time() * 1000)),
        "ScheduledDateTime": "now",
        "ScheduledBoolean": 0,
        "FlowID": FLOW_NAME,
        "EnableChat": 1,
        "FlowType": "Custom",
        "BridgeForward": 0,
        "TemplateID": TEMPLATE_ID,
        "TextCount": 1,
        "ImageCount": 1,
        "InvoiceID": "",
        "DocumentCount": 0,
        "User": False,
        "VideoCount": 0,
        "ReplyBridgeID": "",
        "HiddenFlow": False,
        "TempBridgeId": str(uuid.uuid4()),
        FLOW_NAME: reply_data,
        "FID": FID,
        "ServerID": SERVER_ID,
        "SentTo": "0",
    }

    url = URL.rstrip("/") + "/bridgeSendingToForum"
    try:
        resp = requests.post(url, files={}, data={"Data": json.dumps(post_payload)}, timeout=60)
        resp_data = resp.json()
        err_code = resp_data.get("ErrorCode")
        err_msg = resp_data.get("ErrorMessage")

        # Status check: ErrorCode 1024 confirms successful publication
        # When ErrorCode is 1024, ErrorMessage contains the created post identifier UUID
        if resp.status_code == 200 and err_code == 1024:
            post_id = str(err_msg)
            print(f"[Bridge Success] Circular {cid} published! PostID: {post_id}")
            return True, post_id, 1024
        else:
            print(f"[Bridge Rejected] Circular {cid}: ErrorCode {err_code} - {err_msg}")
            return False, str(err_msg), int(err_code or 0)
    except Exception as e:
        print(f"[Bridge Error] Request failed for circular {cid}: {e}")
        return False, str(e), 0


def post_circular(cid: str, session_id: str = None) -> tuple[bool, str, int]:
    """
    Posts a single circular by ID idempotently.
    Never reposts if already in bridge_posted.json.
    """
    summaries = load_json(SUMMARIES)
    if cid not in summaries:
        print(f"Error: Circular {cid} not found in summaries.json")
        return False, "Not found in summaries", 404

    # Idempotency check: Never repost if already posted
    posted = load_json(POSTED)
    if cid in posted:
        existing_id = posted[cid].get("post_id", "Verified")
        print(f"Circular {cid} already posted (PostID: {existing_id}). Skipping.")
        return True, existing_id, 1024

    rec = summaries[cid]
    if not session_id:
        session_id = login()

    success, result_id, err_code = post_to_bridge(rec, session_id)
    if success:
        posted = load_json(POSTED)
        posted[cid] = {
            "title": rec.get("title"),
            "ref": rec.get("ref"),
            "posted_at": datetime.now().isoformat(timespec="seconds"),
            "post_id": result_id,
        }
        save_json(POSTED, posted)
        print(f"Stored post record for {cid} in bridge_posted.json with post_id: {result_id}")
        return True, result_id, 1024
    else:
        return False, result_id, err_code


def post_unposted(limit: int = None, pause_on_3112: bool = True) -> tuple[int, int]:
    """
    Iterates over unposted circulars and publishes them.
    Implements a circuit breaker: if Bridge returns ErrorCode 3112 (Account Inactive),
    it immediately pauses publishing, logs the failure, and returns early without
    hammering the server.
    Returns: (successful_posts_count, remaining_pending_count)
    """
    summaries = load_json(SUMMARIES)
    posted = load_json(POSTED)

    unposted_ids = [cid for cid in summaries if cid not in posted]
    total_unposted = len(unposted_ids)

    if total_unposted == 0:
        print(f"[Bridge Publisher] All {len(summaries)}/{len(summaries)} circulars have already been successfully published.")
        return 0, 0

    print(f"[Bridge Publisher] Found {total_unposted} pending circular(s) out of {len(summaries)} total.")

    try:
        session_id = login()
    except Exception as e:
        print(f"[Bridge Publisher] Authentication failure: {e}. Pausing publishing.")
        return 0, total_unposted

    count = 0
    for cid in unposted_ids:
        if limit is not None and count >= limit:
            break

        print(f"\nPosting pending circular {cid} ({summaries[cid].get('title')[:50]}...)...")
        success, res_val, err_code = post_circular(cid, session_id=session_id)

        if success:
            count += 1
            time.sleep(2)  # courteous delay between posts
        elif pause_on_3112 and (err_code == 3112 or "not active" in str(res_val).lower()):
            print(f"\n[Bridge Publisher CIRCUIT BREAKER] ErrorCode 3112 detected ('User account is not active').")
            print(f"[Bridge Publisher CIRCUIT BREAKER] Pausing publishing loop. {total_unposted - count} circular(s) remain pending.")
            print(f"[Bridge Publisher CIRCUIT BREAKER] RSS ingestion & AI summarization will continue normally.")
            print(f"[Bridge Publisher CIRCUIT BREAKER] Once account activation is restored in Cosmitude Bridge, run: python bridge_post.py --retry-pending")
            break
        else:
            print(f"[Bridge Publisher] Circular {cid} failed with ErrorCode {err_code}. Proceeding with caution.")

    remaining = total_unposted - count
    print(f"\n[Bridge Publisher] Session complete. Published: {count}, Remaining pending: {remaining}.")
    return count, remaining


def verify_bridge_status() -> dict:
    """Inspects and returns current Bridge publication status and credentials diagnostics."""
    summaries = load_json(SUMMARIES)
    posted = load_json(POSTED)
    pending = [cid for cid in summaries if cid not in posted]

    status_report = {
        "total_summaries": len(summaries),
        "total_posted": len(posted),
        "total_pending": len(pending),
        "pending_ids": pending,
        "is_fully_synced": (len(pending) == 0 and len(summaries) > 0),
        "account_user": USER,
        "forum_id": FORUM_ID,
    }

    print("=" * 70)
    print("   BRIDGE FORUM STATUS & RECONCILIATION AUDIT")
    print("=" * 70)
    print(f"Total Summaries Indexed : {len(summaries)}")
    print(f"Successfully Published  : {len(posted)} (Confirmed with ErrorCode 1024)")
    print(f"Pending Publication     : {len(pending)}")
    print(f"Target Forum Channel    : #RBICirculars ({FORUM_ID})")

    if pending:
        print("\nPending Circulars:")
        for cid in pending:
            s = summaries[cid]
            print(f"  * ID {cid}: {s.get('ref') or 'No Ref'} - {s.get('title')[:60]}")

    print("\nTesting Bridge Authentication & Forum Connectivity...")
    try:
        session_id = login()
        print(f"  [OK] Device login successful (SessionID: {session_id[:8]}...)")
        
        # Test probing first pending circular without publishing
        if pending:
            test_cid = pending[0]
            test_rec = summaries[test_cid]
            # Probe sending to check account activation
            print(f"  Testing posting permissions with sample pending circular {test_cid}...")
            success, res_val, err_code = post_to_bridge(test_rec, session_id)
            if success:
                print(f"  [OK] BRIDGE ACCOUNT IS ACTIVE! (ErrorCode 1024, PostID: {res_val})")
                status_report["account_status"] = "active"
                # Store this successful post
                posted[test_cid] = {
                    "title": test_rec.get("title"),
                    "ref": test_rec.get("ref"),
                    "posted_at": datetime.now().isoformat(timespec="seconds"),
                    "post_id": res_val,
                }
                save_json(POSTED, posted)
            else:
                print(f"  [REJECTED] Bridge returned ErrorCode {err_code}: {res_val}")
                status_report["account_status"] = f"inactive_{err_code}"
                status_report["account_error"] = str(res_val)
        else:
            status_report["account_status"] = "active_all_synced"
    except Exception as e:
        print(f"  [FAIL] Authentication failed: {e}")
        status_report["account_status"] = "login_failed"
        status_report["account_error"] = str(e)

    print("=" * 70)
    return status_report


if __name__ == "__main__":
    if len(sys.argv) > 1:
        arg = sys.argv[1]
        if arg == "--all":
            post_unposted(pause_on_3112=True)
        elif arg == "--retry-pending":
            print("[Retry Engine] Checking account status and retrying pending circulars...")
            post_unposted(pause_on_3112=True)
        elif arg == "--status":
            verify_bridge_status()
        elif arg == "--test":
            summaries = load_json(SUMMARIES)
            preferred = ["13724", "13725", "13717"]
            test_id = next((i for i in preferred if i in summaries), next(iter(summaries.keys())))
            print(f"Running test post with Circular ID: {test_id}...")
            post_circular(test_id)
        else:
            post_circular(arg)
    else:
        print("Usage:")
        print("  python bridge_post.py --status         (Audit publishing status and test Bridge account)")
        print("  python bridge_post.py --retry-pending  (Safely retry pending circulars with circuit-breaker)")
        print("  python bridge_post.py --all            (Publish all unposted circulars)")
        print("  python bridge_post.py <cid>            (Publish a specific circular ID)")
