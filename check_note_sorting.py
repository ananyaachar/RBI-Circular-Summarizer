import json, os, re

path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "summaries.json")
data = json.load(open(path, encoding="utf-8"))

for rec in data.values():
    if "Note Sorting" in rec["title"]:
        text = " ".join(a["requirement"] + " " + a["quote"] for a in rec["actions"]).lower()
        print("Requirements in summary:", len(rec["actions"]))
        missing = 0
        for kw in ["graffiti", "crumple", "decolour", "repair", "mutilated", "calibrat", "bis", "quarterly"]:
            found = bool(re.search(r"\b" + kw, text))
            missing += 0 if found else 1
            print(kw.ljust(12), "FOUND" if found else "missing")
        print("\nMissing:", missing)