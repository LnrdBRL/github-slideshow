// Well-known passages (tools/passages.txt) -> docs/data/en/passages.json, with every reference checked against
// the English text and a meaning vector for each passage's names (same model as the verse search).
// Usage: NODE_PATH=<dir with @xenova/transformers> node tools/build_passages.mjs
import fs from "fs";
import { createRequire } from "module";
const require = createRequire(process.env.NODE_PATH + "/");
const { pipeline, env } = await import(require.resolve("@xenova/transformers"));
env.localModelPath = new URL("../docs/models/", import.meta.url).pathname; env.allowRemoteModels = false;
const all = JSON.parse(fs.readFileSync("docs/data/en/all.json", "utf8"));
const has = new Set(all.map(r => `${r[0]}.${r[1]}.${r[2]}`));
const books = Object.fromEntries([...JSON.parse(fs.readFileSync("docs/data/he/books.json")), ...JSON.parse(fs.readFileSync("docs/data/books.json"))].map(b => [b[0], b[1]]));
const errors = [], out = [];
for (const line of fs.readFileSync("tools/passages.txt", "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [t, a, r] = line.split("|").map(x => x.trim());
  const refs = r.split(",").map(x => x.trim()).map(x => {
    const m = x.match(/^(\w+)\.(\d+)\.(\d+)(?:-(?:(\d+)\.)?(\d+))?$/);
    if (!m) { errors.push(`${t}: bad reference ${x}`); return null; }
    const [, b, c, v, c2, v2] = m, start = `${b}.${c}.${v}`, end = v2 ? `${b}.${c2 || c}.${v2}` : start;
    if (!books[b]) errors.push(`${t}: unknown book ${b}`);
    if (!has.has(start)) errors.push(`${t}: ${start} does not exist`);
    if (!has.has(end)) errors.push(`${t}: ${end} does not exist`);
    if (+(c2 || c) < +c || (+(c2 || c) === +c && v2 && +v2 < +v)) errors.push(`${t}: range runs backwards ${x}`);
    const label = `${books[b]} ${c}:${v}` + (v2 ? (c2 && c2 !== c ? `–${c2}:${v2}` : `–${v2}`) : "");
    return [start, end, label];
  }).filter(Boolean);
  out.push({ t, a, r: refs });
}
if (errors.length) { console.log(errors.join("\n")); process.exit(1); }
const embed = await pipeline("feature-extraction", "Xenova/bge-small-en-v1.5", { quantized: true });
for (const p of out) {
  const v = (await embed(`${p.t}. ${p.a}`, { pooling: "cls", normalize: true })).data;
  p.v = Buffer.from(Int8Array.from(v, x => Math.max(-127, Math.min(127, Math.round(x * 300)))).buffer).toString("base64");
}
fs.writeFileSync("docs/data/en/passages.json", JSON.stringify(out));
console.log("passages", out.length, "all references checked");
