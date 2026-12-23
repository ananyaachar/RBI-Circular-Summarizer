import json, os

path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "summaries.json")
data = json.load(open(path, encoding="utf-8"))

for rec in data.values():
    issues = []
    if rec.get("evidence_missing"):
        issues.append(("evidence quote not found", rec["evidence_missing"]))
    if rec.get("numbers_missing"):
        issues.append(("number or code not in source", rec["numbers_missing"]))
    for a in rec.get("actions", []):
        if a.get("wording_flag"):
            issues.append(("wording uses must/should/may", a["requirement"]))
        if a.get("quote_found") is False:
            issues.append(("quote not found", a["quote"]))
    if issues:
        print("\n", rec["title"][:80])
        for kind, detail in issues:
            print("   -", kind, ":", detail)