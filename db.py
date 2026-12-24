"""PostgreSQL (Neon) data layer for the RBI Circular Intelligence Platform.

Uses pooled DATABASE_URL for runtime queries and direct DATABASE_URL_UNPOOLED
for schema migrations, preserving the exact dict/list shapes previously stored
in local JSON files.
"""

from __future__ import annotations

import atexit
import os
import threading
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

from dotenv import load_dotenv

HERE = Path(__file__).resolve().parent
load_dotenv(HERE / ".env")

try:
    import psycopg
    from psycopg.rows import dict_row
    from psycopg.types.json import Jsonb
except ImportError:  # pragma: no cover - allows fallback if driver isn't installed
    psycopg = None  # type: ignore[assignment]
    dict_row = None  # type: ignore[assignment]
    Jsonb = None  # type: ignore[assignment]

try:
    from psycopg_pool import ConnectionPool
except ImportError:  # pragma: no cover
    ConnectionPool = None  # type: ignore[assignment]

_POOL_LOCK = threading.Lock()
_POOL: "ConnectionPool | None" = None

# Lightweight process-local TTL cache to avoid repeated remote Neon round-trips
# on hot read endpoints (/api/auth/me, @login_required, /api/stats, /api/circulars).
_CACHE_LOCK = threading.Lock()
_CACHE: dict[str, tuple[float, Any]] = {}
_CACHE_TTL_SECONDS = float(os.environ.get("DB_CACHE_TTL_SECONDS", "15"))


def _cache_get(key: str) -> Any:
    if _CACHE_TTL_SECONDS <= 0:
        return None
    now = time.monotonic()
    with _CACHE_LOCK:
        entry = _CACHE.get(key)
        if entry is not None and now - entry[0] < _CACHE_TTL_SECONDS:
            return entry[1]
    return None


def _cache_set(key: str, value: Any) -> Any:
    if _CACHE_TTL_SECONDS > 0:
        with _CACHE_LOCK:
            _CACHE[key] = (time.monotonic(), value)
    return value


def _cache_invalidate(*keys: str) -> None:
    with _CACHE_LOCK:
        if not keys:
            _CACHE.clear()
        else:
            for k in keys:
                _CACHE.pop(k, None)


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS circulars (
    id TEXT PRIMARY KEY,
    ref TEXT,
    title TEXT,
    date TEXT,
    link TEXT,
    group_id TEXT,
    kind TEXT,
    text_len INTEGER,
    data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_circulars_group_id ON circulars (group_id);
CREATE INDEX IF NOT EXISTS idx_circulars_date ON circulars (date);

CREATE TABLE IF NOT EXISTS summaries (
    id TEXT PRIMARY KEY,
    ref TEXT,
    title TEXT,
    doc_type TEXT,
    issued_on TEXT,
    effective_date TEXT,
    model TEXT,
    summarized_at TEXT,
    data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_summaries_doc_type ON summaries (doc_type);
CREATE INDEX IF NOT EXISTS idx_summaries_issued_on ON summaries (issued_on);

CREATE TABLE IF NOT EXISTS bridge_posted (
    id TEXT PRIMARY KEY,
    ref TEXT,
    title TEXT,
    posted_at TEXT,
    data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
    username TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT,
    data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY,
    rating TEXT NOT NULL,
    tags JSONB NOT NULL DEFAULT '[]'::jsonb,
    note TEXT,
    data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS service_status (
    service_name TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contact_inquiries (
    id BIGSERIAL PRIMARY KEY,
    data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
"""


def get_database_url(*, direct: bool = False) -> str:
    """Return the configured Neon Postgres URL (direct for DDL/migrations)."""
    if direct:
        return (os.environ.get("DATABASE_URL_UNPOOLED") or os.environ.get("DATABASE_URL") or "").strip()
    return (os.environ.get("DATABASE_URL") or os.environ.get("DATABASE_URL_UNPOOLED") or "").strip()


def is_enabled() -> bool:
    """True when psycopg is available and DATABASE_URL is configured."""
    return psycopg is not None and bool(get_database_url())


def _get_pool() -> "ConnectionPool | None":
    """Lazily initialize a shared ConnectionPool for pooled runtime queries."""
    global _POOL
    if ConnectionPool is None or psycopg is None:
        return None
    if _POOL is not None:
        return _POOL
    url = get_database_url(direct=False)
    if not url:
        return None
    with _POOL_LOCK:
        if _POOL is None:
            _POOL = ConnectionPool(
                conninfo=url,
                min_size=1,
                max_size=6,
                max_idle=240,
                check=ConnectionPool.check_connection,
                kwargs={"row_factory": dict_row, "connect_timeout": 15},
                open=True,
            )
    return _POOL


def close_pool() -> None:
    """Close the shared connection pool cleanly on process exit."""
    global _POOL
    with _POOL_LOCK:
        if _POOL is not None:
            _POOL.close()
            _POOL = None


atexit.register(close_pool)


@contextmanager
def connect(*, direct: bool = False) -> Iterator["psycopg.Connection[Any]"]:
    """Borrow a pooled Postgres connection, or open a direct one for DDL/migrations."""
    if psycopg is None:
        raise RuntimeError("psycopg is not installed. Run: pip install 'psycopg[binary]'")
    if not direct:
        pool = _get_pool()
        if pool is not None:
            with pool.connection() as conn:
                yield conn
            return
    url = get_database_url(direct=direct)
    if not url:
        raise RuntimeError("DATABASE_URL is not configured in the environment or .env")
    with psycopg.connect(url, row_factory=dict_row, connect_timeout=15) as conn:
        yield conn


def init_schema() -> None:
    """Create all platform tables and indexes idempotently using the direct connection."""
    with connect(direct=True) as conn:
        with conn.cursor() as cur:
            cur.execute(SCHEMA_SQL)
        conn.commit()


# ---------------------------------------------------------------------------
# Circulars
# ---------------------------------------------------------------------------

def load_circulars() -> dict[str, dict[str, Any]]:
    cached = _cache_get("circulars")
    if cached is not None:
        return cached
    with connect() as conn:
        rows = conn.execute("SELECT id, data FROM circulars").fetchall()
    return _cache_set("circulars", {str(r["id"]): dict(r["data"]) for r in rows})


def save_circulars(circulars: dict[str, dict[str, Any]]) -> None:
    """Upsert all circulars in a single transaction (never deletes missing rows)."""
    if not circulars:
        return
    with connect() as conn:
        with conn.cursor() as cur:
            for cid, item in circulars.items():
                rec = dict(item)
                cid_str = str(rec.get("id") or cid)
                cur.execute(
                    """
                    INSERT INTO circulars (id, ref, title, date, link, group_id, kind, text_len, data, updated_at)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, now())
                    ON CONFLICT (id) DO UPDATE SET
                        ref = EXCLUDED.ref,
                        title = EXCLUDED.title,
                        date = EXCLUDED.date,
                        link = EXCLUDED.link,
                        group_id = EXCLUDED.group_id,
                        kind = EXCLUDED.kind,
                        text_len = EXCLUDED.text_len,
                        data = EXCLUDED.data,
                        updated_at = now()
                    """,
                    (
                        cid_str,
                        rec.get("ref"),
                        rec.get("title"),
                        rec.get("date"),
                        rec.get("link"),
                        rec.get("group"),
                        rec.get("kind"),
                        rec.get("text_len"),
                        Jsonb(rec),
                    ),
                )
        conn.commit()
    _cache_invalidate("circulars")


# ---------------------------------------------------------------------------
# Summaries
# ---------------------------------------------------------------------------

def load_summaries() -> dict[str, dict[str, Any]]:
    cached = _cache_get("summaries")
    if cached is not None:
        return cached
    with connect() as conn:
        rows = conn.execute("SELECT id, data FROM summaries").fetchall()
    return _cache_set("summaries", {str(r["id"]): dict(r["data"]) for r in rows})


def save_summaries(summaries: dict[str, dict[str, Any]]) -> None:
    """Upsert all summaries in a single transaction (never deletes missing rows)."""
    if not summaries:
        return
    with connect() as conn:
        with conn.cursor() as cur:
            for sid, item in summaries.items():
                rec = dict(item)
                sid_str = str(rec.get("id") or sid)
                cur.execute(
                    """
                    INSERT INTO summaries (
                        id, ref, title, doc_type, issued_on, effective_date,
                        model, summarized_at, data, updated_at
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, now())
                    ON CONFLICT (id) DO UPDATE SET
                        ref = EXCLUDED.ref,
                        title = EXCLUDED.title,
                        doc_type = EXCLUDED.doc_type,
                        issued_on = EXCLUDED.issued_on,
                        effective_date = EXCLUDED.effective_date,
                        model = EXCLUDED.model,
                        summarized_at = EXCLUDED.summarized_at,
                        data = EXCLUDED.data,
                        updated_at = now()
                    """,
                    (
                        sid_str,
                        rec.get("ref"),
                        rec.get("title"),
                        rec.get("doc_type"),
                        rec.get("issued_on"),
                        rec.get("effective_date"),
                        rec.get("model"),
                        rec.get("summarized_at"),
                        Jsonb(rec),
                    ),
                )
        conn.commit()
    _cache_invalidate("summaries")


# ---------------------------------------------------------------------------
# Bridge Posted
# ---------------------------------------------------------------------------

def load_bridge_posted() -> dict[str, dict[str, Any]]:
    cached = _cache_get("bridge_posted")
    if cached is not None:
        return cached
    with connect() as conn:
        rows = conn.execute("SELECT id, data FROM bridge_posted").fetchall()
    return _cache_set("bridge_posted", {str(r["id"]): dict(r["data"]) for r in rows})


def save_bridge_posted(posted: dict[str, dict[str, Any]]) -> None:
    """Upsert all Bridge publication records in a single transaction."""
    if not posted:
        return
    with connect() as conn:
        with conn.cursor() as cur:
            for pid, item in posted.items():
                rec = dict(item) if isinstance(item, dict) else {"value": item}
                pid_str = str(pid)
                cur.execute(
                    """
                    INSERT INTO bridge_posted (id, ref, title, posted_at, data, updated_at)
                    VALUES (%s, %s, %s, %s, %s, now())
                    ON CONFLICT (id) DO UPDATE SET
                        ref = EXCLUDED.ref,
                        title = EXCLUDED.title,
                        posted_at = EXCLUDED.posted_at,
                        data = EXCLUDED.data,
                        updated_at = now()
                    """,
                    (
                        pid_str,
                        rec.get("ref"),
                        rec.get("title"),
                        rec.get("posted_at"),
                        Jsonb(rec),
                    ),
                )
        conn.commit()
    _cache_invalidate("bridge_posted")


# ---------------------------------------------------------------------------
# Users
# ---------------------------------------------------------------------------

def load_users() -> dict[str, dict[str, Any]]:
    cached = _cache_get("users")
    if cached is not None:
        return cached
    with connect() as conn:
        rows = conn.execute("SELECT username, data FROM users").fetchall()
    return _cache_set("users", {str(r["username"]): dict(r["data"]) for r in rows})


def save_users(users: dict[str, dict[str, Any]]) -> None:
    """Upsert all user records in a single transaction."""
    if not users:
        return
    with connect() as conn:
        with conn.cursor() as cur:
            for uname, item in users.items():
                rec = dict(item)
                key = str(rec.get("username") or uname)
                cur.execute(
                    """
                    INSERT INTO users (username, name, role, password_hash, created_at, data, updated_at)
                    VALUES (%s, %s, %s, %s, %s, %s, now())
                    ON CONFLICT (username) DO UPDATE SET
                        name = EXCLUDED.name,
                        role = EXCLUDED.role,
                        password_hash = EXCLUDED.password_hash,
                        created_at = EXCLUDED.created_at,
                        data = EXCLUDED.data,
                        updated_at = now()
                    """,
                    (
                        key,
                        rec.get("name") or key,
                        rec.get("role") or "user",
                        rec.get("password_hash") or "",
                        rec.get("created_at"),
                        Jsonb(rec),
                    ),
                )
        conn.commit()
    _cache_invalidate("users")


# ---------------------------------------------------------------------------
# Reviews
# ---------------------------------------------------------------------------

def load_reviews() -> dict[str, dict[str, Any]]:
    with connect() as conn:
        rows = conn.execute("SELECT id, data FROM reviews").fetchall()
    return {str(r["id"]): dict(r["data"]) for r in rows}


def save_review(cid: str, record: dict[str, Any]) -> None:
    rec = dict(record)
    with connect() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO reviews (id, rating, tags, note, data, updated_at)
                VALUES (%s, %s, %s, %s, %s, now())
                ON CONFLICT (id) DO UPDATE SET
                    rating = EXCLUDED.rating,
                    tags = EXCLUDED.tags,
                    note = EXCLUDED.note,
                    data = EXCLUDED.data,
                    updated_at = now()
                """,
                (
                    str(cid),
                    rec.get("rating") or "",
                    Jsonb(rec.get("tags") or []),
                    rec.get("note") or "",
                    Jsonb(rec),
                ),
            )
        conn.commit()


def save_reviews(reviews: dict[str, dict[str, Any]]) -> None:
    if not reviews:
        return
    with connect() as conn:
        with conn.cursor() as cur:
            for cid, item in reviews.items():
                rec = dict(item)
                cur.execute(
                    """
                    INSERT INTO reviews (id, rating, tags, note, data, updated_at)
                    VALUES (%s, %s, %s, %s, %s, now())
                    ON CONFLICT (id) DO UPDATE SET
                        rating = EXCLUDED.rating,
                        tags = EXCLUDED.tags,
                        note = EXCLUDED.note,
                        data = EXCLUDED.data,
                        updated_at = now()
                    """,
                    (
                        str(cid),
                        rec.get("rating") or "",
                        Jsonb(rec.get("tags") or []),
                        rec.get("note") or "",
                        Jsonb(rec),
                    ),
                )
        conn.commit()


# ---------------------------------------------------------------------------
# Service status (watcher, corpus, bridge_agent)
# ---------------------------------------------------------------------------

def load_status(service_name: str) -> dict[str, Any]:
    cache_key = f"status:{service_name}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached
    with connect() as conn:
        row = conn.execute(
            "SELECT data FROM service_status WHERE service_name = %s",
            (service_name,),
        ).fetchone()
    return _cache_set(cache_key, dict(row["data"]) if row else {})


def save_status(service_name: str, payload: dict[str, Any]) -> None:
    with connect() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO service_status (service_name, data, updated_at)
                VALUES (%s, %s, now())
                ON CONFLICT (service_name) DO UPDATE SET
                    data = EXCLUDED.data,
                    updated_at = now()
                """,
                (service_name, Jsonb(dict(payload))),
            )
        conn.commit()
    _cache_invalidate(f"status:{service_name}")


# ---------------------------------------------------------------------------
# Contact inquiries
# ---------------------------------------------------------------------------

def load_contact_inquiries() -> list[dict[str, Any]]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT id, data, created_at FROM contact_inquiries ORDER BY id DESC"
        ).fetchall()
    out: list[dict[str, Any]] = []
    for r in rows:
        item = dict(r["data"])
        item.setdefault("db_id", r["id"])
        out.append(item)
    return out


def add_contact_inquiry(record: dict[str, Any]) -> None:
    with connect() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO contact_inquiries (data) VALUES (%s)",
                (Jsonb(dict(record)),),
            )
        conn.commit()


# ---------------------------------------------------------------------------
# Diagnostics
# ---------------------------------------------------------------------------

def table_counts() -> dict[str, int]:
    tables = [
        "circulars",
        "summaries",
        "bridge_posted",
        "users",
        "reviews",
        "service_status",
        "contact_inquiries",
    ]
    counts: dict[str, int] = {}
    with connect() as conn:
        for t in tables:
            row = conn.execute(f"SELECT count(*) AS n FROM {t}").fetchone()
            counts[t] = int(row["n"]) if row else 0
    return counts
