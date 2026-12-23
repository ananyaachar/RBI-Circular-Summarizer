import re, difflib
import circular_core as core

store = core.load_store()
members = [i for i in store.values() if "Acquisition and Holding of Shares" in i["title"]]
members.sort(key=lambda m: m["id"])


def sentences(item):
    t = re.sub(core.BANK_TYPES, "BANKTYPE", item["text"])
    t = re.sub(r"RBI/\d{4}-\d{2}/\d+ \S+", "", t)
    return [s.strip() for s in re.split(r"(?<=[.;:])\s+", t) if s.strip()]


base = members[0]
for other in members[1:]:
    print("\n=== Id", base["id"], "vs Id", other["id"])
    for line in difflib.unified_diff(sentences(base), sentences(other), lineterm="", n=0):
        if line[0] in "+-" and not line.startswith(("+++", "---")):
            print(line[:220])