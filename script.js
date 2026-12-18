const L=[["en","English","en-US"],["es","Español (Spanish)","es-ES"],["it","Italiano (Italian)","it-IT"],["ru","Русский (Russian)","ru-RU"],["uz","O‘zbekcha (Uzbek)","uz-UZ"],["fr","Français (French)","fr-FR"],["pt","Português (Portuguese)","pt-PT"],["ja","日本語 (Japanese)","ja-JP"],["ko","한국어 (Korean)","ko-KR"],["zh","中文 (Chinese)","zh-CN"]];
const $=s=>document.querySelector(s);
const eng=c=>{const n=L.find(l=>l[0]==c)[1];return n.includes("(")?n.split("(")[1].replace(")",""):n};
const tts=c=>L.find(l=>l[0]==c)[2];
function store(k,v){try{if(v===undefined){const r=localStorage.getItem(k);return r?JSON.parse(r):null}localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}}

const FL={en:"🇬🇧",es:"🇪🇸",it:"🇮🇹",ru:"🇷🇺",uz:"🇺🇿",fr:"🇫🇷",pt:"🇵🇹",ja:"🇯🇵",ko:"🇰🇷",zh:"🇨🇳"};
for(const id of["from","to"])$("#"+id).innerHTML=L.map(l=>`<option value="${l[0]}">${FL[l[0]]} ${l[1]}</option>`).join("");
const pref=store("prefs")||{};
$("#from").value=pref.from||"en";$("#to").value=pref.to||"uz";if(pref.lvl)$("#lvl").value=pref.lvl;
const savePref=()=>store("prefs",{from:$("#from").value,to:$("#to").value,lvl:$("#lvl").value});
["from","to","lvl"].forEach(i=>$("#"+i).onchange=savePref);
$("#swap").onclick=()=>{const a=$("#from").value;$("#from").value=$("#to").value;$("#to").value=a;savePref()};

/* theme */
function setTheme(t){document.documentElement.dataset.theme=t;$("#th").textContent=t=="dark"?"☀️ Kunduzgi":"🌙 Tungi";store("theme",t)}
setTheme(store("theme")||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light"));
$("#th").onclick=()=>setTheme(document.documentElement.dataset.theme=="dark"?"light":"dark");

/* tabs */
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>{
  document.querySelectorAll("nav button").forEach(x=>x.classList.toggle("on",x==b));
  for(const s of["dict","tutor","mine"])$("#"+s).classList.toggle("hid",s!=b.dataset.t);
  if(b.dataset.t=="mine")renderMine();
});

/* AI */
const MODEL="claude-sonnet-5-5";
const getKey=()=>{try{return localStorage.getItem("apikey")||""}catch(e){return ""}};
async function callAI(messages){
  const k=getKey();
  if(!k){$("#keybox").classList.remove("hid");throw new Error("Avval API kalitni kiriting (yuqoridagi 🔑 tugmasi).")}
  const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"content-type":"application/json","x-api-key":k,"anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"},body:JSON.stringify({model:MODEL,max_tokens:1500,messages})});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error((d.error&&d.error.message)||("API xatosi "+r.status));
  return d.content.filter(b=>b.type=="text").map(b=>b.text).join("");
}
const sample=Object.assign(async(input,o={})=>{const m=typeof input=="string"?[{role:"user",content:input}]:input;const text=await callAI(m);if(o.onText)o.onText({text});return{text}},
  {json:async p=>{const t=await callAI([{role:"user",content:p}]);return JSON.parse(t.replace(/```json|```/g,"").trim())}});
if(getKey())$("#keybox").classList.add("hid");
$("#kb").onclick=()=>$("#keybox").classList.toggle("hid");
$("#ksave").onclick=()=>{const v=$("#kin").value.trim();if(!v)return;try{localStorage.setItem("apikey",v)}catch(e){}$("#kin").value="";$("#keybox").classList.add("hid")};
$("#kdel").onclick=()=>{try{localStorage.removeItem("apikey")}catch(e){}$("#kin").value=""};
const speak=(t,c)=>{try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang=tts(c);speechSynthesis.speak(u)}catch(e){}};
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};

/* dictionary */
let cur=null;
async function lookup(){
  const q=$("#q").value.trim();if(!q)return;
  const res=$("#res");res.replaceChildren();
  const f=$("#from").value,t=$("#to").value;
  $("#go").disabled=true;res.append(el("p","mute","Qidirilmoqda…"));
  const prompt=`You are an accurate multilingual dictionary. Entry: "${q}". The entry is in ${eng(f)}; translate into ${eng(t)}. Learner level ${$("#lvl").value}.
Return ONLY a JSON object, no markdown, with keys:
word (the headword as written), reading (pronunciation: pinyin/romaji/romanization for Chinese, Japanese, Korean, Russian; IPA for other languages), pos (part of speech in Uzbek), translations (array of up to 4 strings in ${eng(t)}), meaning (short definition in Uzbek, Latin script), examples (array of 3 objects {src:sentence in ${eng(f)}, tgt:translation in ${eng(t)}, uz:translation in Uzbek}), synonyms (array of up to 4 in ${eng(f)}), note (one short usage or grammar tip in Uzbek, may be empty).
If the entry is misspelled, correct it. Be accurate; never invent words.`;
  try{
    cur=await sample.json(prompt);cur.f=f;cur.t=t;render(cur);
  }catch(e){res.replaceChildren(el("p","err","Xatolik: "+((e&&e.message)||"qayta urinib ko‘ring")))}
  $("#go").disabled=false;
}
function render(d){
  const res=$("#res");res.replaceChildren();
  const c=el("div","card");
  c.append(el("p","w",d.word||""));
  const r=el("p","mute",(d.reading||"")+" ");
  const sp=el("button",null,"🔊");sp.onclick=()=>speak(d.word,d.f);sp.setAttribute("aria-label","Tinglash");r.append(sp);c.append(r);
  if(d.pos)c.append(el("span","tag",d.pos));
  const tr=el("p",null,(d.translations||[]).join(" · "));tr.style.fontSize="1.25rem";tr.style.fontWeight="bold";c.append(tr);
  if(d.meaning)c.append(el("p",null,d.meaning));
  for(const x of d.examples||[]){
    const e=el("div","ex");e.append(el("div",null,x.src||""));e.append(el("div",null,x.tgt||""));e.append(el("i",null,x.uz||""));
    const b=el("button",null,"🔊");b.style.marginLeft="8px";b.onclick=()=>speak(x.src,d.f);e.firstChild.append(b);c.append(e);
  }
  if(d.synonyms&&d.synonyms.length)c.append(el("p","mute","Sinonimlar: "+d.synonyms.join(", ")));
  if(d.note)c.append(el("p","mute","💡 "+d.note));
  const sv=el("button","p","★ So‘zlarimga saqlash");sv.onclick=()=>{
    const a=store("words")||[];
    if(!a.some(w=>w.word==d.word&&w.f==d.f&&w.t==d.t)){a.unshift({word:d.word,tr:(d.translations||[]).join(", "),reading:d.reading||"",f:d.f,t:d.t});store("words",a)}
    sv.textContent="✓ Saqlandi";updCnt();
  };
  c.append(sv);res.append(c);
}
$("#go").onclick=lookup;$("#q").onkeydown=e=>{if(e.key=="Enter")lookup()};

/* tutor */
let hist=store("chat")||[];
function drawChat(){const m=$("#msgs");m.replaceChildren();
  if(!hist.length)m.append(el("div","m a","Salom! Men sizning til o‘qituvchingizman. Yuqorida tilni tanlang va savol bering yoki pastdagi tugmalardan birini bosing."));
  for(const x of hist)m.append(el("div","m "+(x.role=="user"?"u":"a"),x.content));
  m.scrollTop=m.scrollHeight}
drawChat();
async function ask(text){
  if(!text.trim())return;
  hist.push({role:"user",content:text});drawChat();$("#ci").value="";
  const f=$("#from").value,t=$("#to").value;
  const sys=`You are a patient, accurate language tutor in a dictionary app. The learner speaks Uzbek (explain in simple Uzbek, Latin script). Target language to learn: ${eng(f)}${f==t?"":" (translations to/from "+eng(t)+" when useful)"}. Learner level: ${$("#lvl").value}. Keep answers short and clear, give examples with Uzbek translations, gently correct mistakes and explain why, and end with one small question or task. Never invent words or rules. No markdown symbols like ** or #; use plain text and line breaks.`;
  const msgs=hist.slice(-12).map(x=>({...x}));
  if(msgs[0].role!="user")msgs.shift();
  msgs[0].content="[Instructions: "+sys+"]\n\n"+msgs[0].content;
  const bub=el("div","m a","…");$("#msgs").append(bub);
  $("#send").disabled=true;
  try{
    const r=await sample(msgs,{cache:false,onText:({text})=>{bub.textContent=text;$("#msgs").scrollTop=1e9}});
    hist.push({role:"assistant",content:r.text});store("chat",hist.slice(-30));
  }catch(e){hist.pop();bub.textContent="Xatolik: "+((e&&e.message)||"qayta urinib ko‘ring");bub.classList.add("err")}
  $("#send").disabled=false;
}
$("#send").onclick=()=>ask($("#ci").value);
$("#ci").onkeydown=e=>{if(e.key=="Enter"&&!e.shiftKey){e.preventDefault();ask($("#ci").value)}};
document.querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>ask(b.dataset.q));
$("#clr").onclick=()=>{hist=[];store("chat",[]);drawChat()};

/* my words + flashcards */
const updCnt=()=>{const n=(store("words")||[]).length;$("#cnt").textContent=n?"("+n+")":""};updCnt();
function renderMine(){
  const a=store("words")||[];const box=$("#fcbox"),list=$("#list");box.replaceChildren();list.replaceChildren();
  if(!a.length){box.append(el("p","mute","Hali so‘z saqlanmagan. Lug‘atda so‘z qidirib, «★ Saqlash» tugmasini bosing."));return}
  let i=Math.floor(Math.random()*a.length),back=false;
  const fc=el("div","fc");
  const draw=()=>{fc.replaceChildren();const w=a[i];
    if(!back){fc.append(el("p","w",w.word));fc.append(el("span","mute","Javobni ko‘rish uchun bosing"))}
    else{fc.append(el("p","w",w.tr));fc.append(el("span","mute",w.reading))}};
  fc.onclick=()=>{back=!back;draw()};draw();
  const nx=el("button","p","Keyingi kartochka →");nx.onclick=()=>{i=Math.floor(Math.random()*a.length);back=false;draw()};
  box.append(el("label",null,"Kartochkalar"),fc,nx);
  a.forEach((w,k)=>{const r=el("div","card");
    r.append(el("b",null,w.word),el("span","mute","  "+w.reading+"  → "),el("span",null,w.tr));
    const s=el("button",null,"🔊");s.style.marginLeft="8px";s.onclick=()=>speak(w.word,w.f);
    const d=el("button",null,"✕");d.style.marginLeft="6px";d.setAttribute("aria-label","O‘chirish");d.onclick=()=>{a.splice(k,1);store("words",a);updCnt();renderMine()};
    r.append(s,d);list.append(r)});
}