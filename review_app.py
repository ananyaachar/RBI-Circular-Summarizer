import json, os
from flask import Flask, jsonify, request
import circular_core as core
import db

app = Flask(__name__)
HERE = os.path.dirname(os.path.abspath(__file__))
SUMMARIES = os.path.join(HERE, "summaries.json")
REVIEWS = os.path.join(HERE, "reviews.json")


def load(path):
    if db.is_enabled():
        ap = os.path.abspath(path)
        if ap == os.path.abspath(SUMMARIES):
            return db.load_summaries()
        if ap == os.path.abspath(REVIEWS):
            return db.load_reviews()
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}


def save(path, data):
    if db.is_enabled():
        ap = os.path.abspath(path)
        if ap == os.path.abspath(SUMMARIES):
            db.save_summaries(data)
            return
        if ap == os.path.abspath(REVIEWS):
            db.save_reviews(data)
            return
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)


@app.route("/api/items")
def items():
    sums, revs = load(SUMMARIES), load(REVIEWS)
    out = [{"id": k, "title": s["title"], "rule_based": s.get("rule_based", False),
            "rating": revs.get(k, {}).get("rating", ""), "when": s.get("summarized_at", "")}
           for k, s in sums.items()]
    out.sort(key=lambda x: x["when"], reverse=True)
    return jsonify(out)


@app.route("/api/item/<cid>")
def item(cid):
    s = load(SUMMARIES).get(cid)
    src = core.load_store().get(cid)
    if not s or not src:
        return jsonify({"error": "not found"}), 404
    return jsonify({"summary": s, "text": src["text"][:20000],
                    "full_length": len(src["text"]), "review": load(REVIEWS).get(cid, {})})


@app.route("/api/review", methods=["POST"])
def review():
    b = request.get_json(force=True) or {}
    cid = str(b.get("id", ""))
    if cid not in load(SUMMARIES) or b.get("rating") not in ("correct", "minor", "wrong"):
        return jsonify({"error": "invalid"}), 400
    revs = load(REVIEWS)
    revs[cid] = {"rating": b["rating"],
                 "tags": [str(t)[:30] for t in b.get("tags", [])][:8],
                 "note": str(b.get("note", ""))[:500]}
    save(REVIEWS, revs)
    return jsonify({"ok": True})


@app.route("/api/stats")
def stats():
    sums, revs = load(SUMMARIES), load(REVIEWS)
    llm = {k for k, s in sums.items() if not s.get("rule_based")}
    r = [v for k, v in revs.items() if k in llm]
    counts = {x: sum(1 for v in r if v["rating"] == x) for x in ("correct", "minor", "wrong")}
    tags = {}
    for v in r:
        for t in v.get("tags", []):
            tags[t] = tags.get(t, 0) + 1
    return jsonify({"total": len(llm), "reviewed": len(r), "counts": counts, "tags": tags})


PAGE = """<!doctype html>
<html><head><meta charset="utf-8"><title>Review summaries</title>
<style>
 body{font-family:Arial,sans-serif;background:#1a1d21;color:#e6e6e6;margin:0}
 header{padding:14px 24px;border-bottom:1px solid #2d3238;display:flex;justify-content:space-between;align-items:center}
 h1{margin:0;font-size:20px}
 main{display:flex;gap:16px;padding:16px 24px}
 .list{width:270px;flex:none;max-height:86vh;overflow:auto}
 .item{padding:9px 10px;border-radius:8px;cursor:pointer;font-size:13px;margin-bottom:4px;background:#23272d}
 .item:hover{background:#2a2f36}
 .dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;background:#555}
 .dot.correct{background:#7ddc8f}.dot.minor{background:#f5c26b}.dot.wrong{background:#f08080}
 .cols{flex:1;display:flex;gap:16px;min-width:0}
 .col{flex:1;background:#23272d;border-radius:10px;padding:14px;max-height:86vh;overflow:auto;min-width:0}
 .label{color:#8d96a0;font-size:12px;margin-top:12px}
 .quote{color:#9aa5b1;font-size:12px;border-left:2px solid #444;padding-left:8px;margin-top:4px}
 .action{margin:8px 0;padding:8px;background:#1d2024;border-radius:8px;font-size:14px}
 pre{white-space:pre-wrap;font-family:inherit;font-size:13px;line-height:1.5}
 button,textarea{background:#2a2f36;color:#e6e6e6;border:1px solid #343a41;border-radius:8px;padding:9px 12px;font-size:14px}
 button{cursor:pointer;margin-right:6px}
 button.chosen{outline:2px solid #7db8f0}
 .legend{font-size:12px;color:#9aa5b1;margin:8px 0}
</style></head>
<body>
<header><h1>Review summaries</h1><div id="stats" style="font-size:14px"></div></header>
<main>
 <div class="list" id="list"></div>
 <div class="cols">
  <div class="col" id="src"><span class="legend">Pick a circular on the left.</span></div>
  <div class="col" id="sum"></div>
 </div>
</main>
<script>
let current = null, rating = '';
const TAGS = ['missed detail', 'wrong strength', 'invented claim', 'wrong date or number', 'wrong who', 'other'];
function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined && text !== null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
async function loadList() {
  const items = await (await fetch('/api/items')).json();
  const box = document.getElementById('list'); box.innerHTML = '';
  items.forEach(i => {
    const d = el('div', null, 'item');
    d.appendChild(el('span', '', 'dot ' + (i.rating || '')));
    d.appendChild(document.createTextNode(i.title.slice(0, 70) + (i.rule_based ? ' (rule)' : '')));
    d.onclick = () => openItem(i.id);
    box.appendChild(d);
  });
  const s = await (await fetch('/api/stats')).json();
  const c = s.counts;
  document.getElementById('stats').textContent = 'Reviewed ' + s.reviewed + ' of ' + s.total +
    ' | correct ' + c.correct + ', minor ' + c.minor + ', wrong ' + c.wrong +
    (s.reviewed ? ' | fully correct: ' + Math.round(100 * c.correct / s.reviewed) + '%' : '');
  window._items = items;
}
function mark() {
  ['correct', 'minor', 'wrong'].forEach(k => {
    const b = document.getElementById('b_' + k);
    if (b) b.className = (k === rating ? 'chosen' : '');
  });
}
async function openItem(id) {
  const data = await (await fetch('/api/item/' + id)).json();
  current = id; rating = (data.review && data.review.rating) || '';
  const src = document.getElementById('src'); src.innerHTML = '';
  src.appendChild(el('div', 'SOURCE TEXT (' + data.full_length.toLocaleString() + ' chars' +
    (data.full_length > 20000 ? ', first 20,000 shown' : '') + ')', 'label'));
  src.appendChild(el('pre', data.text));
  const s = data.summary, sm = document.getElementById('sum'); sm.innerHTML = '';
  sm.appendChild(el('h3', s.title));
  [['What changed', s.what_changed], ['Applies to', s.who_it_applies_to], ['Issued on', s.issued_on],
   ['Effective date', s.effective_date], ['Amends or withdraws', s.amends]].forEach(([l, v]) => {
    sm.appendChild(el('div', l, 'label')); sm.appendChild(el('div', v || 'Not stated'));
  });
  sm.appendChild(el('div', 'Requirements (' + s.actions.length + ')', 'label'));
  s.actions.forEach(a => {
    const b = el('div', null, 'action');
    b.appendChild(el('div', '[' + a.source_wording + '] ' + a.requirement));
    b.appendChild(el('div', a.quote, 'quote'));
    sm.appendChild(b);
  });
  sm.appendChild(el('div', 'YOUR VERDICT', 'label'));
  sm.appendChild(el('div', 'Correct: every claim is in the source and nothing important is missing. ' +
    'Minor issue: claims are supported, but something notable is missing or loosely worded. ' +
    'Wrong: a claim is unsupported, or a date, number, party or must/should is wrong.', 'legend'));
  const bar = el('div');
  [['correct', 'Correct'], ['minor', 'Minor issue'], ['wrong', 'Wrong']].forEach(([k, t]) => {
    const b = el('button', t); b.id = 'b_' + k; b.onclick = () => { rating = k; mark(); };
    bar.appendChild(b);
  });
  sm.appendChild(bar);
  const tagBox = el('div', '', 'legend');
  const saved = (data.review && data.review.tags) || [];
  TAGS.forEach(t => {
    const l = el('label'); const c = document.createElement('input');
    c.type = 'checkbox'; c.value = t; c.checked = saved.includes(t);
    l.appendChild(c); l.appendChild(document.createTextNode(' ' + t + '   '));
    tagBox.appendChild(l);
  });
  sm.appendChild(tagBox);
  const note = el('textarea'); note.id = 'note'; note.rows = 3; note.style.width = '100%';
  note.placeholder = 'Optional note: what was wrong or missing?';
  note.value = (data.review && data.review.note) || '';
  sm.appendChild(note);
  const save = el('button', 'Save and next'); save.onclick = saveReview; sm.appendChild(save);
  const err = el('span', '', 'legend'); err.id = 'err'; sm.appendChild(err);
  mark();
}
async function saveReview() {
  if (!rating) { document.getElementById('err').textContent = 'Choose a verdict first.'; return; }
  const tags = [...document.querySelectorAll('#sum input[type=checkbox]:checked')].map(c => c.value);
  const note = document.getElementById('note').value;
  await fetch('/api/review', {method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({id: current, rating: rating, tags: tags, note: note})});
  await loadList();
  const next = window._items.find(i => !i.rating && !i.rule_based && i.id !== current);
  if (next) openItem(next.id);
}
loadList();
</script>
</body></html>"""


@app.route("/")
def home():
    return PAGE


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5002, debug=False)