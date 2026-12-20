/* =========================================================
   LAYOUT — side rail navigation, a side panel for reading options,
   the Learn and More hubs, "What can I read now?", and the parsing drill.
   ========================================================= */
const SECTIONS=[
 ["today","Today",'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'],
 ["learn","Learn",'<path d="M3 5.5h6a3 3 0 0 1 3 3V20a2.2 2.2 0 0 0-2.2-2.2H3zM21 5.5h-6a3 3 0 0 0-3 3V20a2.2 2.2 0 0 1 2.2-2.2H21z"/>'],
 ["read","Read",'<path d="M7 3h10a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 8h7M9 12h7M9 16h4"/>'],
 ["search","Search",'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8"/>'],
 ["more","More",'<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>']];
/* which rail section each screen belongs to, and where its back link goes */
const SECTION_OF={today:"today",learn:"learn",alpha:"learn",vocab:"learn",forms:"learn",drill:"learn",read:"read",next:"read",search:"search",more:"more",dict:"more",method:"more"};
const PARENT={alpha:["learn","Learn"],vocab:["learn","Learn"],forms:["learn","Learn"],drill:["learn","Learn"],next:["read","Read"],dict:["more","More"],method:["more","More"]};
function renderRail(){
  const r=document.getElementById("rail");if(!r)return;const cur=SECTION_OF[tab]||tab;
  r.innerHTML=SECTIONS.map(([k,l,svg])=>`<button class="ritem ${k===cur?"on":""}" data-tab="${k}" aria-label="${l}" ${k===cur?'aria-current="page"':""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${svg}</svg><span>${l}</span></button>`).join("");
  const c=document.getElementById("crumb");
  if(c){const p=PARENT[tab];c.innerHTML=p?`<button class="back" data-tab="${p[0]}">← ${p[1]}</button>`:"";}
}
document.addEventListener("click",e=>{const b=e.target.closest("#rail [data-tab], #crumb [data-tab]");if(b){closeOptions();go(b.dataset.tab);}});

/* ---------- reading options in a side panel ---------- */
const optBtn=()=>`<button class="small optbtn" id="tOpt" aria-haspopup="dialog"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg> Options</button>`;
let optRerender=null;
function bindOpt(rerender){optRerender=rerender;const b=$("#tOpt");if(b)b.onclick=()=>openOptions();bindCol(rerender);
  if(document.getElementById("drawer")&&document.getElementById("drawer").classList.contains("open"))paintOptions();}
function closeOptions(){const d=document.getElementById("drawer");if(d){d.classList.remove("open");document.getElementById("scrim").classList.remove("open");}}
function openOptions(){
  let d=document.getElementById("drawer");
  if(!d){d=document.createElement("aside");d.id="drawer";d.setAttribute("role","dialog");d.setAttribute("aria-label","Reading options");document.body.appendChild(d);
    const s=document.createElement("div");s.id="scrim";s.onclick=closeOptions;document.body.appendChild(s);}
  paintOptions();d.classList.add("open");document.getElementById("scrim").classList.add("open");
}
function paintOptions(){
  const d=document.getElementById("drawer");if(!d)return;
  const he=LG.id==="he",mode=he?heMode:readMode,guided=mode==="guided";
  const sw=(id,label,on,hint)=>`<button class="optrow" data-o="${id}" aria-pressed="${!!on}"><span><b>${label}</b>${hint?`<span class="muted small">${hint}</span>`:""}</span><span class="sw ${on?"on":""}"></span></button>`;
  const seg=(id,vals,cur)=>`<div class="seg">${vals.map(([v,l])=>`<button data-seg="${id}" data-v="${v}" class="${v===cur?"on":""}">${l}</button>`).join("")}</div>`;
  d.innerHTML=`<div class="row" style="justify-content:space-between;margin-bottom:10px"><b style="font-size:1.1rem">Reading options</b><button class="ghost small" id="optX" aria-label="Close">✕</button></div>
   <p class="muted small" style="margin:12px 0 6px">Text</p>${seg("mode",[["nt",he?"Whole Old Testament":"Whole New Testament"],["guided","Guided passages"]],mode)}
   <p class="muted small" style="margin:16px 0 6px">Show</p>
   ${sw("inter","Interlinear",inter,"English meaning under each word")}
   ${guided?sw("tr","Translation",showTr,"English under each verse"):`<div class="optrow" style="cursor:default"><span><b>English verse</b><span class="muted small">Under each verse</span></span></div>${seg("en",[["","Off"],["bsb","BSB"],["kjv","KJV"]],S.english||"")}`}
   ${he?sw("acc","Accent marks",S.accents,"Cantillation marks"):""}
   <p class="muted small" style="margin:16px 0 6px">Study</p>
   ${sw("hl","Highlight unlearned",S.hl,"Underline words you haven't learned")}
   ${sw("col","Collect words",collecting,"Tap words to add them to your reviews")}
   <button class="optrow" data-o="next"><span><b>What can I read now?</b><span class="muted small">Chapters that fit your vocabulary</span></span><span>→</span></button>`;
  d.querySelector("#optX").onclick=closeOptions;
  const re=()=>{if(optRerender)optRerender();paintOptions();};
  d.querySelectorAll("[data-o]").forEach(b=>b.onclick=()=>{const o=b.dataset.o;
    if(o==="inter")inter=!inter;else if(o==="tr")showTr=!showTr;else if(o==="acc"){S.accents=!S.accents;save();}
    else if(o==="hl"){S.hl=!S.hl;save();}else if(o==="col"){collecting=!collecting;if(!collecting)collected=0;}
    else if(o==="next"){closeOptions();go("next");return;}
    re();if(o==="col"&&collecting)closeOptions();});
  d.querySelectorAll("[data-seg]").forEach(b=>b.onclick=()=>{const k=b.dataset.seg,v=b.dataset.v;
    if(k==="mode"){if(he)heMode=v;else{readMode=v;selW=null;}}else if(k==="en"){S.english=v;save();}
    re();});
}

/* ---------- "What can I read now?" ---------- */
const CHS={};
async function chapterData(){
  if(!CHS[LANG])CHS[LANG]=(await getJSON(LG.dir+"chapters.json")).map(([b,c,tot,s])=>({b,c,tot,items:s.split(",").map(x=>{const [i,n]=x.split(":");return [+i,+n];})}));
  return CHS[LANG];
}
function scoreChapter(ch){
  let known=0,learning=0,easy=0;const fresh=[];
  for(const [i,n] of ch.items){const r=LEX[i];if(!r)continue;const cd=S.cards[r[0]];
    if(i<300)easy+=n;
    if(cd&&cd.box>=3)known+=n;else if(cd)learning+=n;else fresh.push([i,n]);}
  return {known:known/ch.tot,learning:learning/ch.tot,easy:easy/ch.tot,fresh,score:(known+learning*.5)/ch.tot+easy/ch.tot*.001};
}
const chKey=ch=>`${ch.b}.${ch.c}`;
async function suggestions(n=12){
  const all=await chapterData(),read=S.readCh||{};
  return all.filter(ch=>!read[chKey(ch)]).map(ch=>Object.assign({ch},scoreChapter(ch))).sort((a,b)=>b.score-a.score||a.ch.tot-b.ch.tot).slice(0,n);
}
const bookName=b=>(BOOKS.find(x=>x[0]===b)||[b,b])[1];
function sugRow(s,big){
  const pct=Math.round(s.known*100),lpct=Math.round(s.learning*100);
  return `<div class="card sug" style="${big?"border-color:var(--accent)":""}">
    <div class="row" style="justify-content:space-between;align-items:baseline"><b style="font-size:${big?"1.15rem":"1rem"}">${esc(bookName(s.ch.b))} ${s.ch.c}</b><span class="muted small">${s.ch.tot.toLocaleString()} words</span></div>
    <div class="bar2" title="${pct}% known, ${lpct}% learning"><i style="width:${pct}%"></i><i class="l" style="width:${lpct}%"></i></div>
    <p class="small muted" style="margin:6px 0 10px">${pct}% known${lpct?` · ${lpct}% learning`:""} · ${s.fresh.length} new word${s.fresh.length===1?"":"s"}</p>
    <div class="row"><button class="small primary" data-read="${chKey(s.ch)}">Read</button>${s.fresh.length?`<button class="small" data-prep="${chKey(s.ch)}">Learn its ${Math.min(s.fresh.length,30)} most common new words</button>`:""}</div></div>`;
}
function bindSug(root,list){
  root.querySelectorAll("[data-read]").forEach(b=>b.onclick=()=>{const [bk,c]=b.dataset.read.split(".");S.pos={b:bk,c:+c};save();if(LG.id==="he")heMode="nt";else readMode="nt";go("read");});
  root.querySelectorAll("[data-prep]").forEach(b=>b.onclick=()=>{const s=list.find(x=>chKey(x.ch)===b.dataset.prep);
    const words=s.fresh.slice().sort((a,c)=>c[1]-a[1]).slice(0,30);
    for(const [i] of words){const k=LEX[i][0];if(!S.cards[k]){addCard(k);S.cards[k].col=1;}}save();queue=[];cur=null;
    b.outerHTML=`<span class="tag">✓ ${words.length} words added to today's reviews</span>`;});
}
async function viewNext(){
  $("#app").innerHTML=`<h2>What can I read now?</h2><p class="muted small">Chapters ranked by how many of their words you already know. Aim for about 90%: easy enough to follow, with a few new words to pick up. Mark a chapter as read at the bottom of the reader and it leaves this list.</p><div id="sugs"><p class="muted">Working it out…</p></div>`;
  const list=await suggestions(15);if(tab!=="next")return;
  const box=$("#sugs");box.innerHTML=list.map((s,i)=>sugRow(s,i===0)).join("")||`<p class="muted">You've marked every chapter as read. Well done!</p>`;
  bindSug(box,list);
}
async function paintNextCard(){
  const el=document.getElementById("nextCard");if(!el)return;
  try{const list=await suggestions(1);if(!list.length||!document.getElementById("nextCard"))return;
    el.innerHTML=`<p class="muted small" style="margin:0 0 6px">Read next</p>${sugRow(list[0],true)}<button class="ghost small" data-tab2="next">More suggestions →</button>`;
    bindSug(el,list);el.querySelector("[data-tab2]").onclick=()=>go("next");}catch(e){}
}
function markReadHTML(code,c){const on=S.readCh&&S.readCh[`${code}.${c}`];return `<button class="small ${on?"on":""}" id="markRead">${on?"✓ Read":"Mark as read"}</button>`;}
function bindMarkRead(code,c,rerender){const b=$("#markRead");if(b)b.onclick=()=>{S.readCh=S.readCh||{};const k=`${code}.${c}`;if(S.readCh[k])delete S.readCh[k];else S.readCh[k]=today();save();rerender();};}

/* ---------- Learn and More hubs ---------- */
function viewLearn(){
  const ak=alphaKnown(),due=dueList().length,nw=newAvailable().length,fd=S.drill||{total:0,right:0},pd=S.pdrill||{total:0,right:0};
  const pc=o=>o.total?Math.round(o.right/o.total*100)+"% right":"not started";
  const card=(t,title,sub,desc)=>`<button class="hub" data-go="${t}"><span><b>${title}</b><span class="muted small">${desc}</span></span><span class="tag">${sub}</span></button>`;
  $("#app").innerHTML=`<h2>Learn</h2><div class="hubs">
   ${card("alpha","Alphabet",`${ak}/${ALPHABET.length}`,LG.id==="he"?"Letters, vowel points, sounding out":"Letters and sounds")}
   ${card("vocab","Vocabulary",due?`${due} due`:`${nw} new`,"Spaced repetition, most frequent words first")}
   ${card("forms","Forms",pc(fd),LG.id==="he"?"Verb, noun and pronoun charts":"Article, noun, verb and pronoun charts")}
   ${card("drill","Parsing drill",pc(pd),"Real words in real verses: what form is it?")}
   ${card("next","What can I read now?","→","Chapters that fit your vocabulary")}</div>`;
  $("#app").querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>go(b.dataset.go));
}
function viewMore(){
  $("#app").innerHTML=`<h2>More</h2><div class="hubs">
   <button class="hub" data-go="dict"><span><b>Dictionary</b><span class="muted small">Every word, glosses and Strong's</span></span><span>→</span></button>
   <button class="hub" data-go="method"><span><b>Method & sources</b><span class="muted small">How to study, the 12-week plan, where the data comes from</span></span><span>→</span></button></div>
   <div id="syncCard" style="margin-top:14px"></div>
   <div class="card"><b>Backup</b><p class="small muted" style="margin:6px 0 10px">A copy of your ${LG.name} progress as a file, as an extra safety net.</p>
    <div class="row"><button class="small" id="expM">Export progress</button><label class="small"><input type="file" id="impM" accept=".json" class="hide"><span class="btnlike">Import progress</span></label></div></div>`;
  $("#app").querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>go(b.dataset.go));
  if(typeof paintSync==="function")paintSync();
  $("#expM").onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:"application/json"}));a.download=LG.id==="he"?"hebrew-progress.json":"koine-progress.json";a.click();};
  $("#impM").onchange=e=>{const f=e.target.files[0];if(!f)return;f.text().then(t=>{try{S=Object.assign(load(),JSON.parse(t));save();viewMore();}catch(err){}});};
}

/* ---------- Parsing drill: real words in real verses ---------- */
let PD=null;
const normForm=t=>t.normalize("NFD").replace(/\u0300/g,"\u0301").normalize("NFC").replace(/[⸀⸁⸂⸃⸄⸅\d.,·;:’'"“”()\[\]⟦⟧—׃־׀\s]/g,"").toLowerCase();
function grLabel(code,lemma){return parseCode(code,lemma).replace(/ · this verb is.*$/,"");}
function grMutants(code){
  const pos=code.slice(0,2),p=code.slice(2).split(""),opts={};
  if(pos==="V-"){
    if(p[3]==="P"){opts[1]="PAFX";opts[2]="AMP";opts[4]="NGDA";opts[5]="SP";opts[6]="MFN";}
    else if(p[3]==="N"){opts[1]="PAX";opts[2]="AMP";}
    else{opts[1]=p[3]==="I"?"PIFAX":"PA";opts[2]="AMP";opts[3]="ISD";opts[0]=p[3]==="D"?"23":"123";opts[5]="SP";}
  }else{opts[4]="NGDA";opts[5]="SP";if(pos!=="N-")opts[6]="MFN";}
  const out=[];
  for(const f in opts)for(const v of opts[f]){if(v===p[f])continue;const q=p.slice();q[f]=v;
    if(f==="3"&&v==="D"&&q[0]==="1")continue;            // no 1st-person imperatives
    if(f==="3"&&v==="S"&&!"PA".includes(q[1]))continue;    // subjunctive: present or aorist only
    out.push({code:pos+q.join(""),f:+f,from:p[f],to:v});}
  return out;
}
function grAmbiguous(code,m){ // would this wrong option also be a valid reading of the same form?
  const p=code.slice(2),g=p[6];
  if(m.f===4&&g==="N"&&"NAV".includes(m.from)&&"NAV".includes(m.to))return true;   // neuter nom = acc = voc
  if(m.f===4&&"NV".includes(m.from)&&"NV".includes(m.to))return true;              // nom/voc
  if(m.f===2&&"MP".includes(m.from)&&"MP".includes(m.to)&&"PIXY".includes(p[1]))return true; // middle = passive here
  if(m.f===6&&"MN".includes(m.from)&&"MN".includes(m.to)&&"GD".includes(p[4]))return true;   // masc = neut in gen/dat
  if(m.f===6&&p[4]==="G"&&p[5]==="P")return true;                                     // gen pl same in all genders
  return false;
}
const HSTEMS="qNphHtP",HCONJS="piwv";
function heMutants(seg){ // seg like "Vqp3ms"
  const x=seg.slice(1).split(""),out=[];const st=x[0],cj=x[1];
  const push=(arr,note)=>out.push({code:"V"+arr.join(""),note});
  for(const s of HSTEMS)if(s!==st){
    // short (apocopated) narrative and jussive forms of weak verbs can look the same in Qal and Hiphil (וַיַּעַן), so never offer that swap there
    if("wjh".includes(cj)&&"qh".includes(s)&&"qh".includes(st))continue;
    const y=x.slice();y[0]=s;push(y);}
  if("rs".includes(cj)){for(const g of "mf")if(g!==x[2]){const y=x.slice();y[2]=g;push(y);}for(const n of "sp")if(n!==x[3]){const y=x.slice();y[3]=n;push(y);}}
  else if("ac".includes(cj)){const y=x.slice();y[1]=cj==="a"?"c":"a";push(y);}
  else{
    for(const c of HCONJS)if(c!==cj&&!(cj==="q"&&c==="p")){if(c==="v"&&x[2]!=="2")continue;const y=x.slice();y[1]=c;push(y);}
    const pgns=[["3","m","s"],["3","f","s"],["2","m","s"],["2","f","s"],["1","c","s"],["3","m","p"],["3","f","p"],["3","c","p"],["2","m","p"],["2","f","p"],["1","c","p"]];
    for(const [pp,g,n] of pgns){if(pp===x[2]&&g===x[3]&&n===x[4])continue;
      if("pq".includes(cj)&&pp==="3"&&n==="p"&&g!=="c")continue;if(!"pq".includes(cj)&&g==="c"&&pp!=="1")continue;if(cj==="v"&&pp!=="2")continue;
      const pair=[x[2]+x[3]+x[4],pp+g+n].sort().join("|");
      if("iwjh".includes(cj)&&(pair==="2ms|3fs"||pair==="2fp|3fp"))continue;            // same written form in the imperfect
      const y=x.slice();y[2]=pp;y[3]=g;y[4]=n;push(y);}
  }
  return out;
}
async function newDrill(){
  const he=LG.id==="he",started=Object.keys(S.cards).length>=15;
  for(let tries=0;tries<40;tries++){
    const weights=BOOKS.map(b=>b[2]),tot=weights.reduce((a,b)=>a+b,0);let r=Math.random()*tot,bi=0;for(;bi<BOOKS.length-1;bi++){r-=weights[bi];if(r<=0)break;}
    const code=BOOKS[bi][0],data=await getBook(code),chs=Object.keys(data),c=chs[Math.floor(Math.random()*chs.length)],vs=Object.keys(data[c]),v=vs[Math.floor(Math.random()*vs.length)],ws=data[c][v];
    const cands=ws.map((w,i)=>({w,i})).filter(({w})=>{
      if(he){if(w[2][0]!=="H")return false;const segs=w[2].slice(1).split("/"),m=segs.find(s=>s[0]==="V");return !!m&&/^V[a-zA-Z][a-z]/.test(m);}
      return /^(V-|N-|A-|RA|RD|RP|RR)/.test(w[2]);})
      .filter(({w})=>{const li=he?w[1].filter(x=>x>=0).pop():w[1];const lem=LEX[li];if(!lem)return false;return started?!!S.cards[lem[0]]:li<300;});
    if(!cands.length)continue;
    const {w,i}=cands[Math.floor(Math.random()*cands.length)];
    const li=he?w[1].filter(x=>x>=0).pop():w[1],lem=LEX[li];
    // every reading the corpus gives this exact form in this book: never offer one of those as "wrong"
    const form=normForm(he?w[0].replace(/\//g,""):cleanW(w[0])),seen=new Set();
    for(const cc of chs)for(const vv in data[cc])for(const x of data[cc][vv])if(normForm(he?x[0].replace(/\//g,""):cleanW(x[0]))===form)seen.add(he?(x[2].slice(1).split("/").find(s=>s[0]==="V")||""):x[2]);
    let right,label,pool;
    if(he){const seg=w[2].slice(1).split("/").find(s=>s[0]==="V");right=seg;label=parseSeg(seg,false);
      pool=heMutants(seg).filter(m=>!seen.has(m.code)).map(m=>parseSeg(m.code,false));}
    else{right=w[2];label=grLabel(right,lem[0]);
      pool=grMutants(right).filter(m=>!grAmbiguous(right,m)&&!seen.has(m.code)).map(m=>grLabel(m.code,lem[0]));}
    pool=[...new Set(pool)].filter(l=>l!==label);
    if(pool.length<3)continue;
    PD={code,c,v,ws,i,lem,label,opts:shuffle([label,...shuffle(pool).slice(0,3)]),ans:null};
    return;
  }
  PD={err:true};
}
async function viewDrill(){
  if(!PD){$("#app").innerHTML=`<h2>Parsing drill</h2><p class="muted">Finding a verse…</p>`;await newDrill();if(tab!=="drill")return;}
  if(PD.err){$("#app").innerHTML=`<h2>Parsing drill</h2><p class="muted">Couldn't find a suitable word. Try again.</p>`;return;}
  const he=LG.id==="he",d=PD,pd=S.pdrill||{total:0,right:0};
  const words=d.ws.map((w,k)=>`<span class="${k===d.i?"target":""}">${esc(he?heShow(w[0]):cleanW(w[0]))}</span>`).join(" ");
  const target=he?heShow(d.ws[d.i][0]).replace(/[׃־׀\s]+$/,""):cleanW(d.ws[d.i][0]).replace(/[.,·;]+$/,"");
  let en="";if(d.ans!==null){try{const e=await enVerses(d.code,d.c,d.v,he);en=e.map(x=>esc(enPick(x))).join(" ");}catch(err){}}
  $("#app").innerHTML=`<h2>Parsing drill</h2>
   <div class="card">
    <p class="muted small" style="margin:0 0 6px">${esc(bookName(d.code))} ${d.c}:${d.v}</p>
    <div class="verse ${LG.cls} drillv" ${he?'dir="rtl"':""}>${words}</div>
    <p style="margin:12px 0 4px">What form is <b class="${LG.cls}" style="font-size:1.3rem">${esc(target)}</b>?</p>
    <p class="muted small" style="margin:0">From <span class="${LG.cls}">${esc(d.lem[1].split(",")[0])}</span> “${esc(short(d.lem[2]))}”${he?" (the verb part)":""}</p>
    <div class="opts" style="grid-template-columns:1fr">${d.opts.map(o=>`<button data-o="${esc(o)}" class="${d.ans!==null?(o===d.label?"right":(o===d.ans?"wrong":"")):""}">${esc(o)}</button>`).join("")}</div>
    ${d.ans!==null?`<div style="margin-top:14px">${d.ans===d.label?`<b style="color:var(--good)">Correct</b>`:`<b style="color:var(--bad)">Not quite.</b> It's <b>${esc(d.label)}</b>.`}
      ${en?`<p class="small" style="margin:10px 0">${en}</p>`:""}
      <div class="row" style="margin-top:10px"><button class="primary" id="pdNext">Next <span class="small">(Enter)</span></button><button class="small" id="pdOpen">Open the verse</button></div></div>`:""}
   </div>
   <p class="muted small">${pd.total?`${Math.round(pd.right/pd.total*100)}% right of ${pd.total}. `:""}${Object.keys(S.cards).length>=15?"Words are picked from the ones you've started learning.":"Words come from the 300 most common; once you've started 15 words in Vocab, they come from those."}${he?" Hebrew drills the verbs: stem, tense and person.":""}</p>`;
  $("#app").querySelectorAll("[data-o]").forEach(b=>b.onclick=()=>{if(d.ans!==null)return;d.ans=b.dataset.o;S.pdrill=S.pdrill||{total:0,right:0};S.pdrill.total++;if(d.ans===d.label)S.pdrill.right++;touchStreak();save();viewDrill();});
  const n=$("#pdNext");if(n){n.onclick=()=>{PD=null;viewDrill();};n.focus();}
  const o=$("#pdOpen");if(o)o.onclick=()=>{S.pos={b:d.code,c:+d.c};save();flashVerse=+d.v;if(he)heMode="nt";else readMode="nt";go("read");};
}
document.addEventListener("keydown",e=>{if(tab==="drill"&&e.key==="Enter"&&PD&&PD.ans!==null){e.preventDefault();PD=null;viewDrill();}});
/* show the menu as soon as this file loads, before any data arrives */
renderRail();
