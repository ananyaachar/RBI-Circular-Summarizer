# 🏦 RBI Circular Intelligence Platform

### AI-Powered Regulatory Intelligence for the Banking Sector

An AI-powered **RegTech platform** that automates the collection, chunked analysis, structured summarization, quotation grounding, and distribution of **Reserve Bank of India (RBI)** regulatory circulars and notifications.

Built with **Python (Flask)**, **Gemini 3.1 Flash-Lite**, **Pydantic**, **React + Vite + Tailwind CSS**, and **Cosmitude Bridge**.

---

## ✨ Features

### 1. Automated Ingestion & Monitoring
- Polls the official [RBI RSS feed](https://www.rbi.org.in/notifications_rss.xml) on a configurable 120-second loop via `watcher_service.py`.
- Falls back to full webpage extraction when RSS descriptions are empty or shorter than 300 characters (`circular_core.py`).
- Deduplicates and groups companion circulars issued across bank categories.
- Tracks automated watcher health separately from actual corpus freshness using atomic JSON writes.
- Supervised by `run_platform.py` with exponential-backoff restarts and graceful shutdown.

### 2. AI-Powered Structured Extraction
- Uses **Gemini 3.1 Flash-Lite** with **Pydantic** JSON schemas and `temperature=0`.
- Processes lengthy circulars (> 14,000 characters) using overlap-aware multi-chunk extraction.
- Extracts:
  - Document classification
  - Plain-language summaries
  - Affected entities and bank categories
  - Effective dates and amended/superseded circulars
  - Actionable compliance requirements with supporting quotations
- Assigns directive strength deterministically: `MUST`, `SHOULD`, `MAY`, `ADVISED`, `STATED`.

### 3. Source Quotation Grounding
- Verifies extracted action quotes and evidence quotes against original circular text.
- Handles PDF/HTML formatting differences, footnote digits and ellipsis-separated sentences.
- Flags unmatched quotes and checks extracted numbers and codes against source text.

> **Note:** Quotation grounding verifies whether a quote appears in the source document. It does not guarantee full semantic accuracy of an AI-generated summary. The original RBI circular remains the authoritative legal record.

### 4. Platform Views & Capabilities
- **Public Website:** Landing page, About and Contact pages.
- **Overview Dashboard:** Modular widgets, Priority Circulars, Action Breakdown, Regulatory Velocity, Corpus Scope, Activity, Deadlines and Quick Ask RBI.
- **Circular Explorer & AI Summaries:** Search, filters, Cards/Table views, AI summaries, key highlights, affected entities, compliance requirements, citation copy and raw text.
- **Ask RBI Assistant:** Grounded Q&A over indexed circulars with citations and response modes.
- **Compliance Tracker:** Effective dates, compliance timelines, urgency filters and CSV export.
- **Circular Comparison:** Highlights clause differences across companion bank-type circulars.
- **Regulatory Alerts:** Prioritized `MUST` mandates and statutory cutoffs.
- **Role-Aware Settings:** Different settings and permissions for regular users and administrators.

### 5. Authentication & Role-Based Access Control
- Session-based authentication using Werkzeug `scrypt` salted password hashes.
- Persistent Flask secret key and configurable session expiry.
- Backend and frontend role enforcement (`admin` and `user`).
- Per-IP rate limiting on login and registration.
- Atomic user data writes.
- Internal service token for Bridge agent communication.

### 6. Cosmitude Bridge Integration
- Automated forum publishing to `#RBICirculars` with duplicate prevention.
- Error handling and pause handling.
- Inbound Q&A agent prototype designed to receive queries, call Ask RBI and send private responses.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Backend | Python 3.12, Flask, Requests, Pydantic, Werkzeug |
| AI / Extraction | Google GenAI SDK, Gemini 3.1 Flash-Lite |
| Frontend | React, Vite, Tailwind CSS, Lucide Icons |
| Storage | Local JSON stores |
| Integration | Cosmitude Bridge REST APIs |

---

## 🏗️ Project Structure

```text
rbi_circulars/
├── run_platform.py
├── circular_web.py
├── circular_core.py
├── summarizer.py
├── run_summaries.py
├── watcher_service.py
├── bridge_post.py
├── bridge_agent.py
└── frontend/
    ├── public/
    └── src/
        ├── components/
        ├── context/
        ├── pages/
        └── services/
```

---

## 🚀 Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/ananyaachar/RBI-Circular-Summarizer.git
cd RBI-Circular-Summarizer
```

### 2. Configure environment variables

Create a `.env` file in the project root. Never commit this file to Git.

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

### 3. Install dependencies and build frontend

```bash
pip install flask python-dotenv requests pydantic google-genai werkzeug

cd frontend
npm install
npm run build
cd ..
```

### 4. Run the platform

```bash
python run_platform.py
```

Open **http://127.0.0.1:5001/** in your browser.

---

## 📡 API Overview

| Endpoint | Method | Access | Purpose |
|---|---|---|---|
| `/api/auth/register` | POST | Public | Register a regular user |
| `/api/auth/login` | POST | Public | Authenticate and start session |
| `/api/auth/logout` | POST | Public | Clear session |
| `/api/auth/me` | GET | Public | Check current session |
| `/api/stats` | GET | Login required | Corpus metrics and freshness |
| `/api/circulars` | GET | Login required | Grouped circulars |
| `/api/circular/<cid>` | GET | Login required | Circular metadata and source text |
| `/api/summary/<cid>` | GET | Login required | Structured AI summary |
| `/api/deadlines` | GET | Login required | Compliance deadlines |
| `/api/diffs` | GET | Login required | Multi-bank differences |
| `/api/ask-rbi` | POST | Login or internal token | Grounded Q&A |
| `/api/export-deadlines-csv` | GET | Admin | Compliance CSV export |
| `/api/watcher-status` | GET | Admin | Watcher diagnostics |
| `/api/bridge-agent-status` | GET | Admin | Bridge agent status |
| `/api/refresh` | POST | Admin | Manual RSS refresh |
| `/api/bridge-retry` | POST | Admin | Retry Bridge publishing |

---

## 📊 Project Snapshot

**Metrics verified: 23 December 2026**

| Metric | Value |
|---|---:|
| Raw circulars collected | 59 |
| Unique summary groups | 47 |
| Summaries generated | 47 |
| Bridge posts published | 47 / 47 |
| Total extracted actions | 430 |
| MUST directives | 320 |
| SHOULD directives | 22 |
| MAY / ADVISED directives | 26 |
| STATED directives | 62 |
| Action quote grounding checks passed | 417 / 430 |

---

## 🔐 Security & Data Notes

- Sensitive environment variables and credentials must remain outside Git.
- Runtime data and local user stores should be excluded from public repositories.
- Production deployment requires HTTPS, secure session cookies and a production WSGI server.
- PostgreSQL migration is part of the future roadmap.
- Further quotation grounding review is required for the 13 unmatched quotes in the 22 December 2026 batch.
- Contact form backend integration remains a future improvement.

---

## ⚠️ Disclaimer

RBI Circular Intelligence is an independently developed RegTech platform and is **not affiliated with or endorsed by the Reserve Bank of India**.

AI-generated summaries and extracted requirements are for informational purposes only and do not constitute legal or compliance advice. Always verify directives against the original circular published on [rbi.org.in](https://www.rbi.org.in).
