"""Build docs/data/en/* (BSB + KJV, English verse numbering) and word->verse indexes.

Usage: python3 tools/build_en.py <BSB.json> <KJV.json> <VerseMap.xml> <docs dir>
Sources: Berean Standard Bible (public domain), King James Version 1769 (public domain), both via
scrollmapper/bible_databases; VerseMap.xml (WLC <-> KJV versification) from Open Scriptures.
Outputs:
  en/<book>.json   {chapter: {verse: [bsb, kjv]}}   (book codes as in data/books.json and data/he/books.json)
  en/all.json      [[book, chapter, verse, bsb, kjv], ...]   for searching
  en/otmap.json    {"wlc2kjv": {"Ps.3.2": ["Ps.3.1"]}, "kjv2wlc": {"Ps.3.1": "Ps.3.2"}}
  wordidx.json, he/wordidx.json   {"verses": ["Jn.1.1", ...], "idx": {lemmaIndex: "base36 deltas"}}
"""
import sys, os, json, re, collections, xml.etree.ElementTree as ET

bsb_p, kjv_p, vmap_p, docs = sys.argv[1:5]
he_books = json.load(open(os.path.join(docs, "data/he/books.json")))
gr_books = json.load(open(os.path.join(docs, "data/books.json")))
codes = [b[0] for b in he_books] + [b[0] for b in gr_books]
chapters = [b[2] for b in he_books] + [b[2] for b in gr_books]
bsb, kjv = json.load(open(bsb_p))["books"], json.load(open(kjv_p))["books"]
assert len(bsb) == len(kjv) == len(codes) == 66
clean = lambda t: re.sub(r"\s+", " ", t or "").strip()

out = os.path.join(docs, "data", "en"); os.makedirs(out, exist_ok=True)
dump = lambda o, p: json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
allv, mism = [], []
for i, code in enumerate(codes):
    kb = {c["chapter"]: {v["verse"]: clean(v["text"]) for v in c["verses"]} for c in kjv[i]["chapters"]}
    bb = {c["chapter"]: {v["verse"]: clean(v["text"]) for v in c["verses"]} for c in bsb[i]["chapters"]}
    if len(kb) != chapters[i]: mism.append((code, len(kb), chapters[i]))
    book = {}
    for c in sorted(kb):
        book[c] = {}
        for v in sorted(set(kb[c]) | set(bb.get(c, {}))):
            pair = [bb.get(c, {}).get(v, ""), kb[c].get(v, "")]
            book[c][v] = pair; allv.append([code, c, v] + pair)
    dump(book, os.path.join(out, code + ".json"))
dump(allv, os.path.join(out, "all.json"))

# Hebrew (WLC) <-> English (KJV) verse numbering
ns = "{http://www.APTBibleTools.com/namespace}"
w2k, k2w = collections.defaultdict(list), {}
for v in ET.parse(vmap_p).getroot().iter(ns + "verse"):
    w, k = v.get("wlc").split("!")[0], v.get("kjv").split("!")[0]
    if k not in w2k[w]: w2k[w].append(k)
    k2w.setdefault(k, w)
dump({"wlc2kjv": w2k, "kjv2wlc": k2w}, os.path.join(out, "otmap.json"))

# word -> verse indexes (verse ids in each text's own numbering)
def b36(n):
    s = ""; n = int(n)
    while True:
        n, r = divmod(n, 36); s = "0123456789abcdefghijklmnopqrstuvwxyz"[r] + s
        if n == 0: return s
def index(books, folder, lemma_of):
    verses, idx = [], collections.defaultdict(list)
    for b in books:
        data = json.load(open(os.path.join(folder, b[0] + ".json")))
        for c, vs in data.items():
            for v, ws in vs.items():
                vid = len(verses); verses.append(f"{b[0]}.{c}.{v}")
                for li in {l for w in ws for l in lemma_of(w)}: idx[li].append(vid)
    enc = {str(li): ",".join(b36(x - (ids[j - 1] if j else 0)) for j, x in enumerate(ids)) for li, ids in idx.items()}
    return {"verses": verses, "idx": enc}
dump(index(gr_books, os.path.join(docs, "data"), lambda w: [w[1]]), os.path.join(docs, "data", "wordidx.json"))
dump(index(he_books, os.path.join(docs, "data", "he"), lambda w: [x for x in w[1] if x >= 0]), os.path.join(docs, "data", "he", "wordidx.json"))
print("english verses", len(allv), "chapter mismatches", mism, "wlc->kjv entries", len(w2k))
