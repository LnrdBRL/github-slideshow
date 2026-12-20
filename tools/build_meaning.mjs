// Pre-compute a meaning vector for every verse (BSB wording, KJV where the BSB has none) with the
// same model the browser uses (bge-small-en-v1.5, quantized). Output: docs/data/en/meaning.bin (int8, 384 per verse,
// in the order of docs/data/en/all.json) and meaning.json (scale).
// Usage: NODE_PATH=<dir with @xenova/transformers> node tools/build_meaning.mjs
import fs from "fs";
import { createRequire } from "module";
const require = createRequire(process.env.NODE_PATH + "/");
const { pipeline, env } = await import(require.resolve("@xenova/transformers"));
env.localModelPath = new URL("../docs/models/", import.meta.url).pathname;
env.allowRemoteModels = false;
const embed = await pipeline("feature-extraction", "Xenova/bge-small-en-v1.5", { quantized: true });
const all = JSON.parse(fs.readFileSync("docs/data/en/all.json", "utf8"));
const N = all.length, D = 384, out = new Int8Array(N * D), B = 32;
const t0 = Date.now();
for (let i = 0; i < N; i += B) {
  const texts = all.slice(i, i + B).map(r => r[3] || r[4]);
  const t = await embed(texts, { pooling: "cls", normalize: true });
  const v = t.data;
  for (let k = 0; k < texts.length * D; k++) out[i * D + k] = Math.max(-127, Math.min(127, Math.round(v[k] * 300)));
  if (i % 3200 === 0) console.log(i, "/", N, Math.round((Date.now() - t0) / 1000) + "s");
}
fs.writeFileSync("docs/data/en/meaning.bin", Buffer.from(out.buffer));
fs.writeFileSync("docs/data/en/meaning.json", JSON.stringify({ n: N, dim: D, scale: 300, model: "Xenova/bge-small-en-v1.5", pooling: "cls",
  query_prefix: "Represent this sentence for searching relevant passages: " }));
console.log("done", N, Math.round((Date.now() - t0) / 1000) + "s");
