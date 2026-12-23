import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
revs = json.load(open(os.path.join(HERE, "reviews.json"), encoding="utf-8"))
sums = json.load(open(os.path.join(HERE, "summaries.json"), encoding="utf-8"))

for k, v in revs.items():
    s = sums.get(k, {})
    flag = "RULE " if s.get("rule_based") else "     "
    print(flag, v["rating"].ljust(8), ", ".join(v.get("tags", [])).ljust(28),
          s.get("title", "")[:45], "|", v.get("note", "")[:50])