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
SESSION_LIFETIME_HOURS
