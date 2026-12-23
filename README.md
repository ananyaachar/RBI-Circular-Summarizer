Here is a complete, accurate `README.md` ready to copy and paste directly into GitHub:

````markdown
# RBI Circular Intelligence Platform

An AI-powered **RegTech** platform that automates the collection, chunked analysis, structured summarization, quotation grounding, and distribution of **Reserve Bank of India (RBI)** regulatory circulars and notifications.

Built with **Python (Flask)**, **Gemini 3.1 Flash-Lite**, **Pydantic**, **React + Vite + Tailwind CSS**, and **Cosmitude Bridge**.

---

## Features

### Automated Ingestion & Monitoring
- Polls the official RBI RSS feed (`https://www.rbi.org.in/notifications_rss.xml`) on a configurable 120-second loop via `watcher_service.py`.
- Falls back to full webpage extraction when RSS descriptions are empty or shorter than 300 characters (`circular_core.py`).
- Deduplicates and groups companion circulars issued across bank categories (Commercial Banks, Small Finance Banks, Payments Banks, Local Area Banks, Regional Rural Banks, Co-operative Banks).
- Tracks **automated watcher health** (`watcher_status.json`) separately from **actual corpus freshness** (`corpus_status.json`), using atomic JSON writes (`tempfile` + `fsync` + `os.replace`).
- Supervised by `run_platform.py` with exponential-backoff restarts and graceful `SIGINT`/`SIGTERM` shutdown.

### AI-Powered Structured Extraction
- Uses **Gemini 3.1 Flash-Lite** with **Pydantic** JSON schemas and `temperature=0` (`summarizer.py`, `run_summaries.py`).
- Processes lengthy circulars (> 14,000 characters) using overlap-aware multi-chunk extraction so requirements in later clauses and annexures are preserved.
- Extracts:
  - Document classification (`new_direction`, `amendment`, `master_direction`, `master_circular`, `withdrawal`, `draft`, `clarification`, `other`)
  - Plain-language summary (`what_changed`)
  - Affected entities (`who_it_applies_to`) and bank categories
  - Effective dates and amended/superseded circulars
  - Actionable compliance requirements with supporting verbatim quotations
- Assigns normative directive strength deterministically from source wording (`MUST`, `SHOULD`, `MAY`, `ADVISED`, `STATED`).

### Source Quotation Grounding
- Verifies extracted action quotes and evidence quotes against the original circular text (`quote_found_in_text()`), handling PDF/HTML formatting differences such as footnote digits and ellipsis-separated sentences.
- Flags unmatched quotes and checks extracted numbers/codes against source text.

> **Important:** Quotation grounding verifies whether a quote appears in the source document. It does not guarantee full semantic accuracy of an AI-generated summary. Always treat the original circular on `rbi.org.in` as the authoritative legal record.

### Platform Views & Capabilities
- **Public Website:** Landing page with animated opening intro and bento workflow overview, About, and Contact pages.
- **Overview Dashboard:** Modular bento widgets with rolling counters, stacked Priority Circulars deck, Action Breakdown donut chart, Regulatory Velocity sparkline (`1M` / `3M` / `6M` / `ALL`), Corpus Scope grid, 35-day Activity dot matrix, Deadlines queue, and embedded **Quick Ask RBI** panel.
- **Circular Explorer & AI Summaries (Unified):** Search, filter by document type, bank category, and directive strength (`MUST` / `SHOULD` / `MAY`), switch between Cards and Table views, and open full circular briefs containing AI summary, key highlights, affected entities, filterable compliance requirements, multi-bank differences, citation copy, and raw text.
- **Ask RBI Assistant:** Grounded Q&A over indexed circulars via `/api/ask-rbi`, returning citations and transparently reporting response mode (`gemini`, `extractive_fallback`, or `no_match`).
- **Compliance Tracker:** Tracks effective dates and recurring compliance timelines with urgency filters and CSV export.
- **Circular Comparison:** Highlights clause differences across companion bank-type circulars.
- **Regulatory Alerts:** Prioritized `MUST` mandates and statutory cutoffs with browser-local audit bookmarking.
- **Settings (Role-Aware):**
  - **Regular users:** Workspace Appearance (Light/Dark blurred-glass theme toggle) and browser-local Personal Preferences.
  - **Admins:** Institutional Profile, Anti-Hallucination Guardrails, Cosmitude Bridge Gateway, Compliance Audit CSV Export, and **System Monitoring** (moved inside Settings as an admin-only section).

### Authentication & Role-Based Access Control
- Session-based authentication using Werkzeug `scrypt` salted password hashes.
- Persistent `FLASK_SECRET_KEY` loaded from `.env` with `HttpOnly`, `SameSite=Lax`, configurable `SESSION_COOKIE_SECURE`, and session lifetime expiry.
- Role enforcement (`admin` vs. `user`) on both backend Flask decorators (`@login_required`, `@admin_required`, `@login_or_internal_required`) and frontend route guards.
- Per-IP in-memory rate limiting on `/api/auth/login` and `/api/auth/register`.
- Atomic `users.json` writes.
- Internal service token (`X-Internal-Token`) for local `bridge_agent.py` calls to `/api/ask-rbi`.

### Cosmitude Bridge Integration
- Automated forum publishing to `#RBICirculars` with duplicate prevention (`bridge_post.py`, `bridge_posted.json`) and `ErrorCode 3112` pause handling.
- Inbound Q&A agent prototype (`bridge_agent.py`) designed to listen on `syncUserData`, call `/api/ask-rbi`, and reply privately via `bridgeSendingToForum`.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Backend** | Python 3.12, Flask, Requests, XML ElementTree, Regex, Pydantic, Werkzeug |
| **AI / Extraction** | Google GenAI SDK (`gemini-3.1-flash-lite`) |
| **Frontend** | React, Vite, Tailwind CSS, Lucide Icons, Manrope & JetBrains Mono fonts |
| **Storage** | Local JSON stores (`circulars.json`, `summaries.json`, `bridge_posted.json`, `users.json`, etc.) |
| **Integration** | Cosmitude Bridge REST APIs |

---

## Project Structure

```text
rbi_circulars/
├── run_platform.py          # Unified runner & process supervisor (Web + Watcher + Bridge Agent)
├── circular_web.py          # Flask backend, REST APIs, auth/RBAC, SPA serving
├── circular_core.py         # RSS collector, webpage fallback, grouping, atomic status helpers
├── summarizer.py            # Gemini 3.1 Flash-Lite + Pydantic schemas + chunked extraction
├── run_summaries.py         # Batch summarizer, diff calculation, quotation grounding checks
├── watcher_service.py       # 120s autonomous RSS watcher daemon with graceful shutdown
├── bridge_post.py           # Automated Cosmitude Bridge forum publisher
├── bridge_agent.py          # Inbound Bridge Q&A agent (whisper responses via Ask RBI)
├── frontend/                # React + Vite + Tailwind CSS frontend
│   ├── public/favicon.svg   # Simplified lavender tab icon
│   └── src/
│       ├── components/      # AppLayout, Navbar, Footer, BrandLogo, ThemeToggle, dashboard widgets
│       ├── context/         # AuthContext, ThemeContext
│       ├── pages/           # Landing, About, Contact, Login, SignUp, Dashboard, Explorer,
│       │                    # CircularDetail, AskRBI, Deadlines, Comparison, Alerts,
│       │                    # Settings, Monitoring (admin-only)
│       └── services/api.js  # API client with credentials & 401 session-expiry handling
└── summaries.json / reviews.json / bridge_posted.json
```

---

## Local Setup

### 1. Clone the repository
```bash
git clone https://github.com/ananyaachar/RBI-Circular-Summarizer.git
cd RBI-Circular-Summarizer
```

### 2. Configure environment variables
Create a `.env` file in the project root (never commit `.env` to Git):

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.1-flash-lite

FLASK_SECRET_KEY=your_persistent_random_secret_hex
INTERNAL_API_TOKEN=your_random_internal_service_token
SESSION_COOKIE_SECURE=false
SESSION_LIFETIME_HOURS=12

POLL_INTERVAL_SECONDS=120
DAILY_SUMMARY_LIMIT=50

# Cosmitude Bridge (optional)
BRIDGE_URL=https://ca.cosmitude.com/
BRIDGE_MAC=Bridge-Web
BRIDGE_USER=your_bridge_user
BRIDGE_PASSWORD_B64=your_base64_password
BRIDGE_SERVER_ID=your_server_id
RBI_FORUM_ID=your_forum_id
```

### 3. Install dependencies & build frontend
```bash
pip install flask python-dotenv requests pydantic google-genai werkzeug

cd frontend
npm install
npm run build
cd ..
```

### 4. Run the platform
Start the full supervised stack (Flask server + RSS watcher + Bridge agent):
```bash
python run_platform.py
```

Or run only the Flask web server:
```bash
python circular_web.py
```

Open **`http://127.0.0.1:5001/`** in your browser.

---

## API Overview

| Endpoint | Method | Access | Purpose |
|---|---|---|---|
| `/api/auth/register` | `POST` | Public (rate-limited) | Register a regular user (`role: "user"`) |
| `/api/auth/login` | `POST` | Public (rate-limited) | Authenticate and start session |
| `/api/auth/logout` | `POST` | Public | Clear session |
| `/api/auth/me` | `GET` | Public | Check current session and live role |
| `/api/stats` | `GET` | `@login_required` | Corpus metrics, action breakdown, watcher & corpus freshness |
| `/api/circulars` | `GET` | `@login_required` | Grouped circulars enriched with AI summary metadata |
| `/api/circular/<cid>` | `GET` | `@login_required` | Circular metadata and source text |
| `/api/summary/<cid>` | `GET` | `@login_required` | Full structured AI summary, directives, highlights, diffs |
| `/api/deadlines` | `GET` | `@login_required` | Effective dates and action timelines |
| `/api/diffs` | `GET` | `@login_required` | Multi-bank clause differences |
| `/api/ask-rbi` | `POST` | `@login_or_internal_required` | Grounded Q&A with citations & `response_mode` |
| `/api/export-deadlines-csv` | `GET` | `@admin_required` | Download compliance deadlines CSV |
| `/api/watcher-status` | `GET` | `@admin_required` | Detailed RSS watcher diagnostics |
| `/api/bridge-agent-status` | `GET` | `@admin_required` | Bridge inbound agent telemetry |
| `/api/refresh` | `POST` | `@admin_required` | Trigger manual RSS fetch, summarize & Bridge post |
| `/api/bridge-retry` | `POST` | `@admin_required` | Retry unposted Bridge items |

---

## Snapshot Metrics (Verified 23 Dec 2026)

| Metric | Value |
|---|---:|
| Raw circulars collected | 59 |
| Unique summary groups | 47 |
| Summaries generated | 47 |
| Bridge posts published | 47 / 47 |
| Total extracted actions | 430 |
| `MUST` directives | 320 |
| `SHOULD` directives | 22 |
| `MAY` / `ADVISED` directives | 26 |
| `STATED` directives | 62 |
| Action quote grounding checks passed | 417 / 430 |

---

## Security & Data Notes
- **Excluded from Git (`.gitignore`):** `.env`, `users.json`, `circulars.json`, `bridge_forum.json`, `watcher_status.json`, `corpus_status.json`, `bridge_agent_status.json`, logs, `frontend/node_modules/`, and `frontend/dist/`.
- **Known Limitations / Roadmap:**
  - Migrate local JSON stores to **PostgreSQL** (or SQLite) for multi-worker concurrency, server-side user preferences/bookmarks, and audit logs.
  - Enable `SESSION_COOKIE_SECURE=true` and a production WSGI server (Waitress/Gunicorn) behind HTTPS.
  - Expand quotation grounding review for the 13 unmatched quotes in the 22 Dec 2026 batch and add PDF-link discovery when RSS descriptions are ≥ 300 characters.
  - Replace regex-based deadline extraction with structured deadline fields in the Pydantic schema.
  - Wire the Contact form to a real backend endpoint.

---

## Disclaimer

RBI Circular Intelligence is an independently developed RegTech platform and is **not** affiliated with or endorsed by the Reserve Bank of India. AI-generated summaries and extracted requirements are for informational purposes only and do not constitute legal or compliance advice. Always verify directives against the original circular published on [rbi.org.in](https://www.rbi.org.in).
````
