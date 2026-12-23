import json, os

path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "summaries.json")
data = json.load(open(path, encoding="utf-8"))

for rec in data.values():
    if "Acquisition and Holding" in rec["title"]:
        print("GROUP:", rec["title"][:70], "| bank types:", rec["bank_types"])
        for d in rec["differences"]:
            print("\n  vs Id", d["id"])
            for s in d["only_in_base"][:3]:
                print("    only in base:", s[:200])
            for s in d["only_in_this"][:3]:
                print("    only in this:", s[:200])
    if rec["doc_type"] == "withdrawal":
        print("\nWITHDRAWAL:", rec["what_changed"])