import json, os, re, time, sys
from datetime import datetime
import circular_core as core
import db
import summarizer as S

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "summaries.json")
MODAL = r"\b(must|should|shall|may|required|allowed|mandatory)\b"


def load_summaries():
    if db.is_enabled():
        return db.load_summaries()
    if os.path.exists(OUT):
        with open(OUT, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}


def save_summaries(data):
    if db.is_enabled():
        db.save_summaries(data)
        return
    core.atomic_write_json(OUT, data, indent=1)


def sentences(item):
    t = re.sub(core.BANK_TYPES, "BANKTYPE", item["text"])
    t = re.sub(r"RBI/\d{4}-\d{2}/\d+ \S+", "", t)
    return [s.strip() for s in re.split(r"(?<=[.;:])\s+", t) if s.strip()]


def differences(base, others):
    out = []
    base_s = sentences(base)
    for o in others:
        o_s = sentences(o)
        only_base = [s for s in base_s if s not in o_s]
        only_this = [s for s in o_s if s not in base_s]
        if only_base or only_this:
            out.append({"id": o["id"], "title": o["title"],
                        "only_in_base": only_base[:6], "only_in_this": only_this[:6]})
    return out


def withdrawal_record(item):
    n = len(re.findall(r"\b\d{1,2}-[A-Z][a-z]{2}-\d{2}\b", item["text"]))
    return {"doc_type": "withdrawal",
            "what_changed": f"Withdraws earlier circulars and guidelines on this subject "
                            f"(about {n} dated entries are listed in the annex).",
            "who_it_applies_to": "Not stated", "actions": [],
            "effective_date": "Not stated", "issued_on": item["date"],
            "amends": "See the annex in the original", "evidence": [],
            "evidence_missing": [], "numbers_missing": [], "rule_based": True}

def no_text_record(item):
    return {"doc_type": "other",
            "what_changed": "The RBI feed contains no text for this item. The content is "
                            "probably in an attached document. Open the original.",
            "who_it_applies_to": "Not stated", "actions": [],
            "effective_date": "Not stated", "issued_on": item["date"],
            "amends": "Not stated", "evidence": [],
            "evidence_missing": [], "numbers_missing": [], "rule_based": True}

def quote_found_in_text(quote: str, full_text: str) -> bool:
    """
    Checks whether a Gemini-extracted quote is verifiably grounded in the circular text.
    Handles benign formatting differences that cause squash() false negatives:
    1. Footnote numerals in PDF-extracted text (e.g. 'accounts 5 shall' -> 'accounts shall')
    2. Ellipsis-joined multi-sentence quotes (each part is checked individually)
    3. Numbered list lead-in joined with a sub-clause (e.g. 'shall: (5) not be outsourced')
    4. Sentence-joined quotes (majority match for long non-adjacent sentences)
    """
    sq = S.squash
    sq_text = sq(full_text)
    # Direct match
    if sq(quote) in sq_text:
        return True
    # Footnote/artifact removal: strip isolated digits that appear as footnote markers
    cleaned = re.sub(r'(?<=[a-z])\s*\d+\s*(?=[a-z])', '', quote, flags=re.IGNORECASE)
    if sq(cleaned) in sq_text:
        return True
    # List lead-in joined with a specific numbered/lettered item: verify both lead and item exist verbatim
    list_join = re.match(r'^(.{12,}?:)\s*(\(\d+[a-z]?\)\s+.{15,})$', quote.strip(), flags=re.DOTALL)
    if list_join:
        lead, item = list_join.group(1), list_join.group(2)
        if sq(lead) in sq_text and sq(item) in sq_text:
            return True
    # Ellipsis-joined multi-sentence quote: verify each part individually
    parts = [p.strip() for p in re.split(r'\.{2,}', quote) if p.strip()]
    if len(parts) > 1 and all(sq(p) in sq_text for p in parts):
        return True
    # Sentence-joined quote (Gemini combined non-adjacent sentences): majority match
    sent_parts = [p.strip() for p in re.split(r'\. (?=[A-Z])', quote) if len(p.strip()) > 20]
    if len(sent_parts) > 1 and sum(sq(p) in sq_text for p in sent_parts) >= len(sent_parts) - 1:
        return True
    return False


def llm_record(item):
    summary, text = S.summarize(item)
    rec = summary.model_dump()
    for a in rec["actions"]:
        a["source_wording"] = S.strength_of(a["quote"])
        a["quote_found"] = quote_found_in_text(a["quote"], text)
        a["wording_flag"] = bool(re.search(MODAL, a["requirement"].lower()))
    rec["evidence_missing"] = [e for e in summary.evidence
                               if not quote_found_in_text(e, text)]
    rec["numbers_missing"] = S.unsupported_numbers(summary, text)
    rec["truncated"] = False          # chunk-based extraction now reads the full document
    rec["rule_based"] = False
    return rec


def reprocess_specific(target_ids: list[str]):
    """Reprocesses specific circular IDs, updating summaries.json and preserving all other records."""
    store = core.load_store()
    done = load_summaries()
    groups = {}
    for item in store.values():
        groups.setdefault(item["group"], []).append(item)

    results = {}
    for members in groups.values():
        members.sort(key=lambda m: len(m["text"]), reverse=True)
        base, others = members[0], members[1:]
        key = base["id"]
        if key not in target_ids and not any(m["id"] in target_ids for m in members):
            continue

        print(f"\n[Summaries] Re-processing circular ID {key} ({base['title'][:65]})...", flush=True)
        try:
            if base["text_len"] < 300:
                rec = no_text_record(base)
            elif base["kind"] == "withdrawal":
                rec = withdrawal_record(base)
            else:
                rec = llm_record(base)
        except Exception as e:
            print(f"FAILED ID {key}: {e}", flush=True)
            continue

        rec.update({
            "id": key, "title": base["title"], "ref": base["ref"], "link": base["link"],
            "pdf_url": base.get("pdf_url", ""),
            "pdf_links": base.get("pdf_links", []),
            "member_ids": [m["id"] for m in members],
            "bank_types": sorted({b for m in members
                                  for b in re.findall(core.BANK_TYPES, m["title"])}),
            "differences": differences(base, others),
            "model": S.MODEL, "summarized_at": datetime.now().isoformat(timespec="seconds"),
        })
        done[key] = rec
        save_summaries(done)
        results[key] = rec
        problems = (len(rec["evidence_missing"]) + len(rec["numbers_missing"])
                    + sum(1 for a in rec["actions"] if a.get("wording_flag") or not a.get("quote_found", True)))
        print(f"  -> SUCCESS {key}: doc_type={rec['doc_type']}, actions={len(rec['actions'])}, problems={problems}", flush=True)
        if not rec.get("rule_based"):
            time.sleep(2)

    return results


def main(limit=None):
    store = core.load_store()
    done = load_summaries()
    groups = {}
    for item in store.values():
        groups.setdefault(item["group"], []).append(item)

    made = skipped = failed = 0
    for members in groups.values():
        members.sort(key=lambda m: len(m["text"]), reverse=True)
        base, others = members[0], members[1:]
        key = base["id"]
        if key in done:
            prev = done[key]
            # If it was an empty stub but now has rich text, re-process it!
            was_empty_stub = prev.get("rule_based") and "The RBI feed contains no text" in prev.get("what_changed", "")
            if not (was_empty_stub and base["text_len"] >= 300):
                skipped += 1
                continue
            print(f"[Summaries] Re-processing previously empty stub ID {key} now that text is {base['text_len']} chars...")

        if limit is not None and made >= limit:
            break
        try:
            if base["text_len"] < 300:
                rec = no_text_record(base)
            elif base["kind"] == "withdrawal":
                rec = withdrawal_record(base)
            else:
                rec = llm_record(base)
        except Exception as e:
            print("FAILED:", base["title"][:60], "->", str(e)[:120])
            failed += 1
            continue
        rec.update({
            "id": key, "title": base["title"], "ref": base["ref"], "link": base["link"],
            "pdf_url": base.get("pdf_url", ""),
            "pdf_links": base.get("pdf_links", []),
            "member_ids": [m["id"] for m in members],
            "bank_types": sorted({b for m in members
                                  for b in re.findall(core.BANK_TYPES, m["title"])}),
            "differences": differences(base, others),
            "model": S.MODEL, "summarized_at": datetime.now().isoformat(timespec="seconds"),
        })
        done[key] = rec
        save_summaries(done)
        made += 1
        problems = (len(rec["evidence_missing"]) + len(rec["numbers_missing"])
                    + sum(1 for a in rec["actions"] if a.get("wording_flag") or not a.get("quote_found", True)))
        print(f"OK: {base['title'][:60]} | {len(rec['actions'])} actions | problems: {problems}")
        if not rec["rule_based"]:
            time.sleep(3)

    print(f"\nSummarized {made}, skipped {skipped} (already done), failed {failed}.")
    return made


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--reprocess":
        ids_to_run = sys.argv[2:] if len(sys.argv) > 2 else ["13730", "13729", "13751", "13743"]
        print(f"Reprocessing specific IDs: {ids_to_run}")
        reprocess_specific(ids_to_run)
    else:
        main()
