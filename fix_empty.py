import circular_core as core
import run_summaries as R

data = R.load_summaries()
store = core.load_store()
fixed = 0
keep = ("id", "title", "ref", "link", "member_ids", "bank_types",
        "differences", "model", "summarized_at")
for key, rec in list(data.items()):
    item = store.get(key)
    if item and item["text_len"] < 300 and not rec.get("rule_based"):
        new = R.no_text_record(item)
        new.update({k: rec[k] for k in keep if k in rec})
        data[key] = new
        fixed += 1
        print("Replaced:", item["title"][:70])
R.save_summaries(data)
print("Fixed", fixed)