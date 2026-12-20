/* =========================================================
   MEANING SEARCH — a small AI model (bge-small-en-v1.5, MIT licence) runs in the browser.
   Every verse's meaning vector was computed ahead of time (tools/build_meaning.mjs, same model);
   a search embeds the query and finds the closest verses. All files are served from this site
   and cached by the browser, so after the first time it works instantly, even offline.
   ========================================================= */
const MEAN={T:null,pipe:null,vec:null,meta:null,loading:null,ready:false,status:""};
function meaningPreload(onMsg){
  if(MEAN.loading)return MEAN.loading;
  const say=m=>{MEAN.status=m;if(onMsg)onMsg(m);};
  MEAN.loading=(async()=>{
    say("Loading the AI search (one-time download, about 55 MB)…");
    const [T,meta,buf]=await Promise.all([
      import("./vendor/transformers.min.js"),
      getJSON("data/en/meaning.json"),
      fetch("data/en/meaning.bin").then(r=>{if(!r.ok)throw new Error("meaning.bin "+r.status);return r.arrayBuffer();})]);
    T.env.allowRemoteModels=false;T.env.localModelPath="models/";T.env.useBrowserCache=true;
    T.env.backends.onnx.wasm.wasmPaths=new URL("vendor/",location.href).href;T.env.backends.onnx.wasm.numThreads=1;
    MEAN.T=T;MEAN.meta=meta;MEAN.vec=new Int8Array(buf);
    MEAN.pipe=await T.pipeline("feature-extraction",meta.model,{quantized:true});
    if(!EN.all)EN.all=await getJSON("data/en/all.json");
    MEAN.ready=true;say("AI search ready");
  })().catch(e=>{MEAN.loading=null;throw e;});
  return MEAN.loading;
}
async function meaningSearch(q,limit=25,onMsg){
  await meaningPreload(onMsg);
  const M=MEAN,D=M.meta.dim,N=M.meta.n;
  const t=await M.pipe(M.meta.query_prefix+q,{pooling:"cls",normalize:true}),qv=t.data;
  M.lastQ=qv;
  const sc=new Float32Array(N),V=M.vec;
  for(let d=0,o=0;d<N;d++,o+=D){let s=0;for(let k=0;k<D;k++)s+=qv[k]*V[o+k];sc[d]=s;}
  // keep the best few without sorting everything
  const top=[];let min=-1e9;
  for(let d=0;d<N;d++){const s=sc[d];if(top.length<limit||s>min){top.push([s,d]);if(top.length>limit){top.sort((a,b)=>b[0]-a[0]);top.length=limit;}min=top.length<limit?-1e9:top[top.length-1][0];}}
  top.sort((a,b)=>b[0]-a[0]);
  return top.map(([s,d])=>{const r=EN.all[d];return {ref:`${r[0]}.${r[1]}.${r[2]}`,bsb:r[3],kjv:r[4],score:s/M.meta.scale};});
}
