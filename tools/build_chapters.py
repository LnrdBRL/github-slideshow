"""Per-chapter word counts for the "What can I read now?" suggestions.

Usage: python3 tools/build_chapters.py <docs dir>
Writes data/chapters.json and data/he/chapters.json:
  [[book, chapter, total word parts, "lemmaIndex:count,lemmaIndex:count,..."], ...]
(Greek: one lemma per word. Hebrew: every part counts, so וְ 'and' and הַ 'the' are included.)
"""
import sys, os, json, collections
docs = sys.argv[1]
def build(folder, lemmas_of):
    books = json.load(open(os.path.join(folder, "books.json")))
    out = []
    for b in books:
        data = json.load(open(os.path.join(folder, b[0] + ".json")))
        for c, vs in data.items():
            cnt = collections.Counter(l for ws in vs.values() for w in ws for l in lemmas_of(w))
            out.append([b[0], int(c), sum(cnt.values()), ",".join(f"{k}:{v}" for k, v in cnt.most_common())])
    json.dump(out, open(os.path.join(folder, "chapters.json"), "w"), separators=(",", ":"))
    return len(out)
print("greek chapters", build(os.path.join(docs, "data"), lambda w: [w[1]]))
print("hebrew chapters", build(os.path.join(docs, "data", "he"), lambda w: [x for x in w[1] if x >= 0]))
