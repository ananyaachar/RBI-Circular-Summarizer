"""Idempotent migration script: local JSON stores -> Neon PostgreSQL.

Reads existing JSON files WITHOUT modifying or deleting them, creates tables
using the direct (unpooled) connection, upserts all records, and prints a
row-count verification summary.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import db

HERE = Path(__file__).resolve().parent


def _load_json(filename: str) -> Any:
    path = HERE / filename
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def migrate() -> None:
    print("[Migrate] Initializing PostgreSQL schema via direct connection...")
    db.init_schema()

    json_counts: dict[str, int] = {}

    circulars = _load_json("circulars.json")
    if isinstance(circulars, dict):
        db.save_circulars(circulars)
        json_counts["circulars"] = len(circulars)
        print(f"[Migrate] circulars: upserted {len(circulars)} records")

    summaries = _load_json("summaries.json")
    if isinstance(summaries, dict):
        db.save_summaries(summaries)
        json_counts["summaries"] = len(summaries)
        print(f"[Migrate] summaries: upserted {len(summaries)} records")

    posted = _load_json("bridge_posted.json")
    if isinstance(posted, dict):
        db.save_bridge_posted(posted)
        json_counts["bridge_posted"] = len(posted)
        print(f"[Migrate] bridge_posted: upserted {len(posted)} records")

    users = _load_json("users.json")
    if isinstance(users, dict):
        db.save_users(users)
        json_counts["users"] = len(users)
        print(f"[Migrate] users: upserted {len(users)} records")

    reviews = _load_json("reviews.json")
    if isinstance(reviews, dict):
        db.save_reviews(reviews)
        json_counts["reviews"] = len(reviews)
        print(f"[Migrate] reviews: upserted {len(reviews)} records")

    status_map = {
        "watcher": "watcher_status.json",
        "corpus": "corpus_status.json",
        "bridge_agent": "bridge_agent_status.json",
    }
    status_loaded = 0
    for svc_name, filename in status_map.items():
        data = _load_json(filename)
        if isinstance(data, dict):
            db.save_status(svc_name, data)
            status_loaded += 1
            print(f"[Migrate] service_status[{svc_name}]: upserted")
    json_counts["service_status"] = status_loaded

    inquiries = _load_json("contact_inquiries.json")
    if isinstance(inquiries, list) and inquiries:
        existing_db = db.load_contact_inquiries()
        if not existing_db:
            for item in inquiries:
                if isinstance(item, dict):
                    db.add_contact_inquiry(item)
            print(f"[Migrate] contact_inquiries: inserted {len(inquiries)} records")
        else:
            print(f"[Migrate] contact_inquiries: skipped ({len(existing_db)} already in DB)")
        json_counts["contact_inquiries"] = len(inquiries)
    else:
        json_counts["contact_inquiries"] = 0

    print("\n[Migrate] Verification (JSON vs PostgreSQL):")
    pg_counts = db.table_counts()
    all_ok = True
    for table, pg_n in pg_counts.items():
        j_n = json_counts.get(table, 0)
        ok = pg_n >= j_n
        status = "OK" if ok else "MISMATCH"
        if not ok:
            all_ok = False
        print(f"  {table:20s} JSON={j_n:4d}  PG={pg_n:4d}  [{status}]")

    if not all_ok:
        raise SystemExit("[Migrate] Verification FAILED: row count mismatch detected.")
    print("\n[Migrate] Migration and verification completed successfully.")
    print("[Migrate] Original JSON files were preserved as backups.")


if __name__ == "__main__":
    migrate()
