import json
revs = json.load(open("reviews.json", encoding="utf-8"))
sums = json.load(open("summaries.json", encoding="utf-8"))
print("reviews:", len(revs), "summaries:", len(sums))
print("reviews with no summary:", [k for k in revs if k not in sums])
print("summaries with no review:", [k for k in sums if k not in revs])