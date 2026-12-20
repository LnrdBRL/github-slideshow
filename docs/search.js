/* =========================================================
   SEARCH — find verses by English wording (BSB + KJV, approximate),
   by meaning (small AI model in the browser, see meaning.js),
   or by a Greek / Hebrew word (every form of it).
   Also: English text (BSB or KJV) under the verses in the Read tab.
   ========================================================= */
const EN={all:null,book:{},map:null,idx:null,loading:null};
const GR_BOOKS_DIR="data/",HE_BOOKS_DIR="data/he/";
let searchQuery="",searchRes=null,searchBusy=false,searchMeaning=null;

/* ---------- English text loading ---------- */
async function enBook(code){if(!EN.book[code])EN.book[code]=await getJSON("data/en/"+code+".json");return EN.book[code];}
async function enMap(){if(!EN.map)EN.map=await getJSON("data/en/otmap.json");return EN.map;}
/* English verse(s) for a verse in the reader's own numbering (WLC for Hebrew, SBLGNT for Greek) */
async function enVerses(code,c,v,heb){
  let refs=[`${code}.${c}.${v}`];
  if(heb){const m=await enMap(),own=refs[0];
    if(m.wlc2kjv[own])refs=m.wlc2kjv[own];
    else if(m.kjv2wlc[own]&&m.kjv2wlc[own]!==own)return [{title:true}]; // a Hebrew verse (e.g. a psalm title) that English Bibles fold into another verse
  }
  const out=[];for(const r of refs){const [b,cc,vv]=r.split(".");const bk=await enBook(b);const e=bk[cc]&&bk[cc][vv];if(e)out.push({ref:r,bsb:e[0],kjv:e[1]});}
  return out;
}
const enPick=e=>S.english==="kjv"?e.kjv:(e.bsb||e.kjv);
const enMissing=e=>S.english!=="kjv"&&!e.bsb?` <span class="muted">(The BSB puts this verse in a footnote: it is missing from the earliest manuscripts. KJV wording shown.)</span>`:"";
function enLabel(){return S.english==="kjv"?"English: KJV":S.english==="bsb"?"English: BSB":"English";}
function enCycle(){S.english=!S.english?"bsb":S.english==="bsb"?"kjv":"";save();}

/* fill the English line under each verse in the reader */
async function fillEnglish(container,code,c,heb){
  for(const p of [...container.querySelectorAll("p.en[data-v]")]){
    let es=[];try{es=await enVerses(code,c,p.dataset.v,heb);}catch(e){}
    const own=`${code}.${c}.${p.dataset.v}`;
    if(es[0]&&es[0].title){p.innerHTML=`<span class="small">(In English Bibles this is part of the next verse${/^Ps\b/.test(code)?": the psalm's title":""}.)</span>`;continue;}
    p.innerHTML=es.length?es.map(e=>(e.ref!==own?`<span class="muted small">(English ${e.ref.split(".").slice(1).join(":")}) </span>`:"")+esc(enPick(e))+enMissing(e)).join(" ")
      :`<span class="small">${heb?"(Part of the psalm title or the previous verse in English Bibles.)":"—"}</span>`;
  }
}

/* ---------- book names and references ---------- */
let BOOKNAMES=null;
async function bookNames(){
  if(BOOKNAMES)return BOOKNAMES;
  const [g,h]=await Promise.all([getJSON(GR_BOOKS_DIR+"books.json"),getJSON(HE_BOOKS_DIR+"books.json")]);
  BOOKNAMES={};g.forEach(b=>BOOKNAMES[b[0]]={name:b[1],lang:"gr"});h.forEach(b=>BOOKNAMES[b[0]]={name:b[1],lang:"he"});
  return BOOKNAMES;
}
const refName=(r,N)=>{const [b,c,v]=r.split(".");return `${N[b]?N[b].name:b} ${c}:${v}`;};

/* ---------- wording search: BM25 over BSB + KJV with light stemming, KJV forms and typo tolerance ---------- */
const OLD={thee:"you",thou:"you",ye:"you",thy:"your",thine:"your",hath:"has",doth:"does",shalt:"shall",wilt:"will",hast:"have",
  saith:"says",unto:"to",whoso:"whoever",whosoever:"whoever",begat:"father",spake:"spoke",art:"are",didst:"did",canst:"can",shouldest:"should"};
const STOP=new Set("the and of to a in that is was for it with as he his him on be by i you not are this they them but all at from or have which shall will so we me my were her she had their there an do no when your what then".split(" "));
function stem(w){
  w=OLD[w]||w;
  if(w.length>4){for(const s of ["ings","ing","eth","est","edst","ed","es","s"]){if(w.endsWith(s)&&w.length-s.length>=3){w=w.slice(0,-s.length);break;}}}
  if(w.length>3&&/(.)\1$/.test(w))w=w.slice(0,-1);
  if(w.endsWith("e")&&w.length>3)w=w.slice(0,-1);
  return w;
}
const toks=t=>(t.toLowerCase().replace(/[’']s\b/g,"").match(/[a-z]+/g)||[]).map(stem);
let enIdxP=null;
function enIndex(){
  if(EN.idx)return Promise.resolve(EN.idx);
  if(enIdxP)return enIdxP;
  enIdxP=(async()=>{
  if(!EN.all)EN.all=await getJSON("data/en/all.json");
  const post=new Map(),lens=new Uint16Array(EN.all.length),seqs=[];
  for(let d=0;d<EN.all.length;d++){const r=EN.all[d];
    if(d%3000===2999)await new Promise(res=>setTimeout(res,0));   // let the page breathe
    const tb=toks(r[3]),tk=toks(r[4]);seqs.push([tb,tk]);lens[d]=tb.length+tk.length;
    const tf=new Map();for(const t of tb.concat(tk))tf.set(t,(tf.get(t)||0)+1);
    for(const [t,n] of tf){let p=post.get(t);if(!p){p=[];post.set(t,p);}p.push(d,n);}
  }
  let avg=0;for(const l of lens)avg+=l;avg/=lens.length;
  EN.byRef=new Map();EN.all.forEach((r,d)=>EN.byRef.set(`${r[0]}.${r[1]}.${r[2]}`,d));
  EN.idx={post,lens,avg,seqs,vocab:[...post.keys()],N:EN.all.length};
  return EN.idx;})();
  return enIdxP;
}
/* English for many verses at once (uses the loaded full text: no extra downloads) */
async function enMany(refs,heb){
  await enIndex();const m=heb?await enMap():null;
  return refs.map(r=>{const k=heb&&m.wlc2kjv[r]?m.wlc2kjv[r][0]:r,d=EN.byRef.get(k);return d==null?null:{ref:k,bsb:EN.all[d][3],kjv:EN.all[d][4]};});
}
function lev1(a,b){ // edit distance <= 1
  if(Math.abs(a.length-b.length)>1)return false;let i=0,j=0,e=0;
  while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue;}if(++e>1)return false;if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++;}}
  return e+(a.length-i)+(b.length-j)<=1;
}
async function wordingSearch(q,limit=25){
  const I=await enIndex();
  let qt=toks(q);if(!qt.length)return [];
  // unknown words: try a typo fix (one letter off) against the vocabulary
  qt=qt.map(t=>I.post.has(t)||t.length<5?t:(I.vocab.find(v=>lev1(t,v))||t));
  const content=qt.filter(t=>!STOP.has(t)),use=content.length?content:qt,uniq=[...new Set(use)];
  const score=new Float32Array(I.N),hits=new Uint8Array(I.N),k1=1.2,b=.75;
  for(const t of uniq){const p=I.post.get(t);if(!p)continue;const df=p.length/2,idf=Math.log(1+(I.N-df+.5)/(df+.5));
    for(let i=0;i<p.length;i+=2){const d=p[i],tf=p[i+1];score[d]+=idf*tf*(k1+1)/(tf+k1*(1-b+b*I.lens[d]/I.avg));hits[d]++;}}
  let cand=[];for(let d=0;d<I.N;d++)if(score[d]>0)cand.push(d);
  // need most of the important words; reward the phrase in order (either translation)
  const need=Math.max(1,Math.ceil(uniq.length*0.6));cand=cand.filter(d=>hits[d]>=Math.min(need,uniq.length));
  const big=[];for(let i=0;i+1<qt.length;i++)big.push(qt[i]+" "+qt[i+1]);
  for(const d of cand){const [tb,tk]=I.seqs[d];let best=0;
    for(const seq of [tb,tk]){const s=new Set();for(let i=0;i+1<seq.length;i++)s.add(seq[i]+" "+seq[i+1]);let n=0;for(const g of big)if(s.has(g))n++;best=Math.max(best,n);}
    // words in the same order as typed count most; the whole phrase in order counts most of all
    score[d]*=1+best*1.2+(big.length&&best===big.length?2.5:0);score[d]*=1+hits[d]/uniq.length;}
  cand.sort((a,c)=>score[c]-score[a]);
  return cand.slice(0,limit).map(d=>({en:EN.all[d],score:score[d],terms:uniq}));
}

/* ---------- original-word search: every verse containing a Greek or Hebrew word (any form) ---------- */
const WIDX={};
async function wordIndex(lang){if(!WIDX[lang])WIDX[lang]=await getJSON(lang==="he"?HE_BOOKS_DIR+"wordidx.json":GR_BOOKS_DIR+"wordidx.json");return WIDX[lang];}
const LEXES={};
async function lexOf(lang){
  if(LANG===lang&&LEX.length)return LEX;
  if(!LEXES[lang])LEXES[lang]=(await getJSON((lang==="he"?HE_BOOKS_DIR:GR_BOOKS_DIR)+"lemmas.json")).lemmas;
  return LEXES[lang];
}
const grBare=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/ς/g,"σ").replace(/[^α-ω]/g,"");
const heBareS=s=>s.normalize("NFD").replace(/[^\u05D0-\u05EA]/g,"").replace(/ך/g,"כ").replace(/ם/g,"מ").replace(/ן/g,"נ").replace(/ף/g,"פ").replace(/ץ/g,"צ");
async function originalSearch(q){
  const isHe=/[\u0590-\u05FF]/.test(q),isGr=/[\u0370-\u03FF\u1F00-\u1FFF]/.test(q),sn=q.trim().match(/^([GH])(\d{1,4})$/i);
  if(!isHe&&!isGr&&!sn)return null;
  const lang=isHe||(sn&&sn[1].toUpperCase()==="H")?"he":"gr",L=await lexOf(lang);
  let lemmas;
  if(sn){const key=sn[1].toUpperCase()+(+sn[2]);lemmas=L.map((r,i)=>[r,i]).filter(([r])=>r[5]===key);}
  else{const b=isHe?heBareS(q):grBare(q),f=isHe?heBareS:grBare;
    lemmas=L.map((r,i)=>[r,i]).filter(([r])=>f(r[1].split(",")[0])===b||f(r[0])===b);
    if(!lemmas.length)lemmas=L.map((r,i)=>[r,i]).filter(([r])=>f(r[1].split(",")[0]).startsWith(b)).slice(0,6);}
  if(!lemmas.length)return {lang,lemmas:[],verses:[]};
  const W=await wordIndex(lang),seen=new Set(),verses=[];
  for(const [r,i] of lemmas.slice(0,6)){const s=W.idx[i];if(!s)continue;let id=0;
    for(const x of s.split(",")){id+=parseInt(x,36);if(!seen.has(id)){seen.add(id);verses.push(W.verses[id]);}}}
  return {lang,lemmas:lemmas.slice(0,6).map(([r])=>r),verses};
}

/* ---------- the Search tab ---------- */
function hiTerms(text,terms){
  if(!terms||!terms.length)return esc(text);
  return esc(text).replace(/[A-Za-z’']+/g,w=>terms.includes(stem(w.toLowerCase().replace(/[’']s$/,"")))?`<mark>${w}</mark>`:w);
}
function resultRow(ref,N,en,terms,extra){
  const tr=S.english==="kjv"?"kjv":"bsb",txt=en?(tr==="kjv"?en.kjv:(en.bsb||en.kjv)):"";
  return `<div class="sres" data-ref="${esc(ref)}" data-lang="${N[ref.split(".")[0]].lang}">
    <div class="row" style="justify-content:space-between"><b>${esc(refName(ref,N))}</b>${extra||""}</div>
    <div class="small">${hiTerms(txt,terms)}</div></div>`;
}
async function viewSearch(){
  $("#app").innerHTML=`<h2>Search</h2>
   <form id="sform" class="row" style="gap:8px;flex-wrap:nowrap"><input type="search" id="sq" value="${esc(searchQuery)}" placeholder="Words, a phrase, a topic, or a Greek/Hebrew word" style="flex:1;min-width:0" autocomplete="off"><button class="primary" id="sgo">Search</button></form>
   <div class="row" style="margin:10px 0"><span class="muted small">Show results in</span><button class="small ${S.english!=="kjv"?"on":""}" id="sBSB">BSB</button><button class="small ${S.english==="kjv"?"on":""}" id="sKJV">KJV</button></div>
   <p class="muted small" id="sready" style="margin:-4px 0 8px"></p>
   <div id="sres"></div>
   <p class="muted small">Search the whole Bible three ways at once: by <b>wording</b> (Berean Standard Bible and King James, approximate wording and old KJV forms are fine), by <b>meaning</b> (an AI model that runs in your browser), and by <b>Greek or Hebrew word</b> (type ἀγάπη, אהב or a Strong's number like G26 to see every verse with any form of it). Tap a result to open it in the reader.</p>`;
  const go=()=>{searchQuery=$("#sq").value.trim();runSearch();};
  $("#sform").onsubmit=e=>{e.preventDefault();clearTimeout(typeT);go();};
  let typeT=null;$("#sq").oninput=()=>{clearTimeout(typeT);typeT=setTimeout(go,350);};
  if(!searchQuery)$("#sq").focus();
  // get ready in the background while you type
  enIndex().then(paintReady);
  if(typeof meaningPreload==="function")meaningPreload(()=>paintReady()).then(paintReady,e=>paintReady(e));
  $("#sBSB").onclick=()=>{S.english="bsb";save();viewSearch();};$("#sKJV").onclick=()=>{S.english="kjv";save();viewSearch();};
  if(searchQuery&&searchRes)paintResults();else if(!searchQuery)paintExamples();
}
function paintReady(err){
  const el=document.getElementById("sready");if(!el)return;
  const w=EN.idx?"✓ Wording search ready":"Preparing wording search…";
  const m=typeof MEAN==="undefined"?"":err&&err.message?" · AI search couldn't load ("+err.message+")":MEAN.ready?" · ✓ AI search ready":" · "+(MEAN.status||"Loading AI search…");
  el.textContent=w+m;
}
function paintExamples(){
  const ex=["so loved the world","the Lord is my shepherd","God's faithfulness when I'm afraid","forgiving those who hurt you","ἀγάπη","אהב","H7965"];
  $("#sres").innerHTML=`<p class="muted">Try: ${ex.map(x=>`<a href="#" data-ex="${esc(x)}">${esc(x)}</a>`).join(" · ")}</p>`;
  $("#sres").querySelectorAll("[data-ex]").forEach(a=>a.onclick=e=>{e.preventDefault();$("#sq").value=searchQuery=a.dataset.ex;runSearch();});
}
async function runSearch(){
  if(!searchQuery){searchRes=null;paintExamples();return;}
  const q=searchQuery;if(!EN.idx)$("#sres").innerHTML=`<p class="muted">Getting the search ready (only the first time)…</p>`;
  const N=await bookNames();
  const orig=await originalSearch(q);
  let wording=[],meaning=null;
  if(!orig){wording=await wordingSearch(q);
    meaning=typeof meaningSearch==="function"?{pending:true}:null;}
  if(q!==searchQuery)return;
  searchRes={q,orig,wording,meaning};paintResults();
  if(meaning&&meaning.pending){
    try{const m=await meaningSearch(q,25,msg=>{const el=document.getElementById("meaningBox");if(el&&searchRes&&searchRes.q===q)el.innerHTML=`<p class="muted small">${esc(msg)}</p>`;});
      if(searchRes&&searchRes.q===q){searchRes.meaning={list:m};paintResults();}}
    catch(e){if(searchRes&&searchRes.q===q){searchRes.meaning={error:e.message||String(e)};paintResults();}}
  }
}
async function paintResults(){
  const R=searchRes,box=$("#sres");if(!R||!box)return;const N=await bookNames();
  let html="";
  if(R.orig){
    const o=R.orig;
    if(!o.lemmas.length)html=`<p class="muted">No ${o.lang==="he"?"Hebrew":"Greek"} word matches “${esc(R.q)}”. Try the dictionary form (e.g. λόγος, אָהַב), or type it without accents.</p>`;
    else{
      const lab=o.lemmas.map(r=>`<span class="${o.lang==="he"?"hb":"gk"}">${esc(r[1].split(",")[0])}</span> “${esc(short(r[2]))}”`).join(", ");
      html=`<p class="small"><b>${o.verses.length.toLocaleString()} verses</b> contain ${lab} in any form.</p>`;
      const shown=o.verses.slice(0,200),ens=await enMany(shown,o.lang==="he");
      html+=shown.map((r,i)=>resultRow(r,N,ens[i],null)).join("");
      if(o.verses.length>200)html+=`<p class="muted small">Showing the first 200 in Bible order.</p>`;
    }
  }else{
    const w=R.wording,m=R.meaning;
    html+=`<h3>By wording</h3>`+(w.length?w.slice(0,15).map(x=>resultRow(`${x.en[0]}.${x.en[1]}.${x.en[2]}`,N,{bsb:x.en[3],kjv:x.en[4]},x.terms)).join(""):`<p class="muted small">No verse shares enough of these words. The meaning search below may still find it.</p>`);
    html+=`<h3>By meaning</h3><div id="meaningBox">`;
    if(!m)html+=`<p class="muted small">Meaning search isn't available in this version.</p>`;
    else if(m.pending)html+=`<p class="muted small">Thinking…</p>`;
    else if(m.error)html+=`<p class="small" style="color:var(--bad)">${esc(m.error)}</p>`;
    else{const seen=new Set(w.slice(0,15).map(x=>`${x.en[0]}.${x.en[1]}.${x.en[2]}`));
      const list=m.list.filter(x=>!seen.has(x.ref)).slice(0,15);
      html+=list.length?list.map(x=>resultRow(x.ref,N,{bsb:x.bsb,kjv:x.kjv},null)).join(""):`<p class="muted small">Nothing new beyond the wording results.</p>`;}
    html+=`</div>`;
  }
  box.innerHTML=html;
  box.querySelectorAll(".sres").forEach(el=>el.onclick=()=>openRef(el.dataset.ref,el.dataset.lang));
}

/* open a verse in the reader (switching language if needed); refs from English results are KJV-numbered */
let flashVerse=null;
async function openRef(ref,lang){
  let [b,c,v]=ref.split(".");
  if(lang==="he"){const m=await enMap();const w=m.kjv2wlc[ref];if(w)[b,c,v]=w.split(".");}
  if(LANG!==lang)await setLang(lang);
  S.pos={b,c:+c};save();flashVerse=+v;
  if(lang==="he")heMode="nt";else readMode="nt";
  inter=false;go("read");
}
/* after the reader paints a chapter: scroll to and flash the verse we came for */
function flashAfterRender(){
  if(flashVerse==null)return;const v=flashVerse;
  const tryIt=(n)=>{const el=[...document.querySelectorAll("#text sup")].find(s=>s.textContent.replace(/\D/g,"")===String(v));
    if(el){flashVerse=null;el.scrollIntoView({block:"center"});const vb=el.closest(".vblock");(vb||el).classList.add("flash-v");setTimeout(()=>(vb||el).classList.remove("flash-v"),2500);}
    else if(n>0)setTimeout(()=>tryIt(n-1),150);else flashVerse=null;};
  tryIt(20);
}
