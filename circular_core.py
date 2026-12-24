import json, re, html, os, tempfile, io
from datetime import datetime
import requests
import xml.etree.ElementTree as ET
from urllib.parse import urljoin
import db

HERE = os.path.dirname(os.path.abspath(__file__))
FEED = "https://www.rbi.org.in/notifications_rss.xml"
STORE = os.path.join(HERE, "circulars.json")
CORPUS_STATUS_FILE = os.path.join(HERE, "corpus_status.json")
WATCHER_STATUS_FILE = os.path.join(HERE, "watcher_status.json")
BANK_TYPES = (r"(Local Area Banks|Payments Banks|Small Finance Banks|Commercial Banks|"
              r"Regional Rural Banks|Urban Co-operative Banks|Rural Co-operative Banks)")


def atomic_write_json(path: str, data: dict, indent: int = 2):
    """Writes JSON atomically via temp file + fsync + os.replace."""
    target_dir = os.path.dirname(os.path.abspath(path)) or "."
    fd, tmp_path = tempfile.mkstemp(prefix=".status_", suffix=".tmp", dir=target_dir)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=indent)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_path, path)
    except Exception:
        if os.path.exists(tmp_path):
            try:
                os.unlink(tmp_path)
            except OSError:
                pass
        raise


def update_corpus_status(source: str, new_circulars: int = 0, new_summaries: int = 0, new_bridge_posts: int = 0):
    """Records actual corpus freshness separately from automated watcher status."""
    now = datetime.now()
    payload = {
        "last_updated": now.isoformat(timespec="seconds"),
        "last_updated_formatted": now.strftime("%d %b %Y, %H:%M:%S"),
        "last_source": source,
        "last_new_circulars": int(new_circulars),
        "last_new_summaries": int(new_summaries),
        "last_new_bridge_posts": int(new_bridge_posts),
    }
    if db.is_enabled():
        db.save_status("corpus", payload)
    else:
        atomic_write_json(CORPUS_STATUS_FILE, payload)
    return payload


def extract_page_content(url):
    """
    Fallback extractor for RBI circulars where the RSS description is empty or < 300 chars.
    Fetches the notification web page, extracts clean content, reference number, and PDF links.
    """
    try:
        headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
        r = requests.get(url, timeout=30, headers=headers)
        if r.status_code != 200:
            return "", "", []
        html_text = r.text

        # 1. Discover PDF links
        all_hrefs = re.findall(r'href=["\']([^"\']+)["\']', html_text, re.I)
        pdf_links = []
        for h in all_hrefs:
            if ".pdf" in h.lower():
                full = urljoin(url, h)
                if "accessibility" not in full.lower() and "utkarsh" not in full.lower():
                    if full not in pdf_links:
                        pdf_links.append(full)

        # 2. Extract notification container
        content = ""
        m = re.search(r'<div[^>]*id=["\']doublescroll["\'][^>]*>([\s\S]*?)</div>\s*</div>', html_text, re.I)
        if m:
            content = m.group(1)
        else:
            m = re.search(r'<div[^>]*id=["\']NotificationUser["\'][^>]*>([\s\S]*?)(?:<div[^>]*class=["\']footer|<div[^>]*id=["\']footer|$)', html_text, re.I)
            if m:
                content = m.group(1)
            else:
                tables = re.findall(r'<table[^>]*class=["\']?tablebg["\']?[^>]*>([\s\S]*?)</table>', html_text, re.I)
                if tables:
                    content = max(tables, key=len)
                else:
                    content = html_text

        clean = re.sub(r'<script.*?</script>', '', content, flags=re.DOTALL | re.IGNORECASE)
        clean = re.sub(r'<style.*?</style>', '', clean, flags=re.DOTALL | re.IGNORECASE)
        clean = re.sub(r'<[^>]+>', ' ', clean)
        clean = html.unescape(re.sub(r'\s+', ' ', clean)).strip()

        ref_match = re.search(r"RBI/(?:[A-Za-z0-9_-]+/)?\d{4}-\d{2}/\d+", clean)
        ref = ref_match.group(0) if ref_match else ""

        return clean, ref, pdf_links
    except Exception as e:
        print(f"[Core] Error extracting from webpage {url}: {e}")
        return "", "", []


def fetch_items():
    r = requests.get(FEED, timeout=30, headers={"User-Agent": "Mozilla/5.0"})
    r.raise_for_status()
    root = ET.fromstring(r.content)
    items = []
    for it in root.iter("item"):
        link = it.findtext("link", "").strip()
        m = re.search(r"Id=(\d+)", link)
        if not m:
            continue
        title = it.findtext("title", "").strip()
        body = it.findtext("description", "")
        text = re.sub(r"<[^>]+>", " ", body)
        text = html.unescape(re.sub(r"\s+", " ", text)).strip()
        date = it.findtext("pubDate", "")
        ref = re.search(r"RBI/(?:[A-Za-z0-9_-]+/)?\d{4}-\d{2}/\d+", text)
        ref_str = ref.group(0) if ref else ""
        pdf_links = []

        # Webpage fallback when RSS text is too short or empty
        if len(text) < 300 and link:
            page_text, page_ref, pdfs = extract_page_content(link)
            if len(page_text) >= 300:
                text = page_text
                if not ref_str and page_ref:
                    ref_str = page_ref
                pdf_links = pdfs

        items.append({
            "id": m.group(1),
            "title": title,
            "link": link,
            "date": date,
            "ref": ref_str,
            "text": text,
            "text_len": len(text),
            "pdf_links": pdf_links,
            "pdf_url": pdf_links[0] if pdf_links else "",
            # same subject, different bank type -> same group
            "group": re.sub(BANK_TYPES, "", title) + "|" + date,
            "kind": "withdrawal" if re.search(r"withdraw", title, re.I) else "normal",
        })
    return items


def load_store():
    if db.is_enabled():
        return db.load_circulars()
    if os.path.exists(STORE):
        with open(STORE, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}

def save_store(store):
    if db.is_enabled():
        db.save_circulars(store)
        return
    with open(STORE, "w", encoding="utf-8") as f:
        json.dump(store, f, ensure_ascii=False)


def extract_pdf_text(pdf_url: str, page_url: str = "") -> str:
    """Download an official RBI PDF (using page session cookies + Referer) and extract text via pypdf."""
    try:
        from pypdf import PdfReader
        session = requests.Session()
        session.headers.update({
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
            )
        })
        if page_url:
            session.get(page_url, timeout=30)
        r = session.get(
            pdf_url,
            headers={"Referer": page_url or "https://www.rbi.org.in/"},
            timeout=45,
        )
        if r.status_code != 200 or not r.content.startswith(b"%PDF"):
            print(f"[Core] PDF download did not return valid PDF for {pdf_url} (status={r.status_code}, type={r.headers.get('Content-Type')})")
            return ""
        reader = PdfReader(io.BytesIO(r.content))
        pages = [(p.extract_text() or "") for p in reader.pages]
        text = "\n".join(pages)
        return re.sub(r"[ \t]+", " ", text).strip()
    except Exception as e:
        print(f"[Core] Error extracting PDF {pdf_url}: {e}")
        return ""


def enrich_short_records():
    """Find any stored circulars with text_len < 300 and fetch their full webpage or PDF content."""
    store = load_store()
    updated = False
    for cid, item in store.items():
        if item.get("text_len", 0) < 300 and item.get("link"):
            print(f"[Core] Enriching short record ID {cid}: {item['title'][:50]}...")
            page_text, page_ref, pdfs = extract_page_content(item["link"])
            if len(page_text) < 300 and pdfs:
                pdf_text = extract_pdf_text(pdfs[0], page_url=item["link"])
                if len(pdf_text) >= 300:
                    page_text = pdf_text
                    if not page_ref:
                        ref_match = re.search(r"RBI/(?:[A-Za-z0-9_-]+/)?\d{4}-\d{2}/\d+", pdf_text)
                        if ref_match:
                            page_ref = ref_match.group(0)
            if len(page_text) >= 300:
                item["text"] = page_text
                item["text_len"] = len(page_text)
                if not item.get("ref") and page_ref:
                    item["ref"] = page_ref
                item["pdf_links"] = pdfs
                item["pdf_url"] = pdfs[0] if pdfs else ""
                updated = True
                print(f"  -> Enriched ID {cid}: {len(page_text)} chars, ref: {item.get('ref')}, {len(pdfs)} PDFs")
    if updated:
        save_store(store)
        print("[Core] Saved updated circulars store with enriched records.")
    return updated


def refresh():
    """Fetch the feed, store anything new, enrich short records, and return the new items."""
    enrich_short_records()
    store = load_store()
    new = [i for i in fetch_items() if i["id"] not in store]
    for i in new:
        store[i["id"]] = i
    if new:
        save_store(store)
        update_corpus_status(source="ingestion", new_circulars=len(new))
    return new


def main():
    enrich_short_records()
    store = load_store()
    new = [i for i in fetch_items() if i["id"] not in store]
    print(f"{len(new)} new item(s)\n")

    groups = {}
    for i in new:
        groups.setdefault(i["group"], []).append(i)

    for members in groups.values():
        first = members[0]
        banks = sorted({b for m in members for b in re.findall(BANK_TYPES, m["title"])})
        label = f"[{first['kind']}]"
        if len(members) > 1:
            label += f" GROUP of {len(members)}: {', '.join(banks)}"
        print(label, "|", first["date"], "|", first["text_len"], "chars")
        print("   ", first["title"][:90])
        print("   ", first["link"], "\n")

    for i in new:
        store[i["id"]] = i
    with open(STORE, "w", encoding="utf-8") as f:
        json.dump(store, f, ensure_ascii=False)
    print("Saved. Total stored:", len(store))


if __name__ == "__main__":
    main()
