#!/usr/bin/env node
/* 枠500：書いた文の道（ADV_W477）で方言に変わった部品の声の欠けを、本体の advCompose をそのまま回して数える（手で乱数の組を作る）。
   使い方（リポジトリ直下で）: node w500-count.js <秒> [欠けの名と字を書くjson]  */
const fs=require('fs'),vm=require('vm');const R=require('path').resolve(process.env.REPO||process.cwd()).split(String.fromCharCode(92)).join('/')+'/';
const L=fs.readFileSync(R+'koushu-handan.html','utf8').split('\n');
const ST=L.findIndex(l=>l.startsWith("document.addEventListener('DOMContentLoaded', function () {")), EN=L.findIndex((l,i)=>i>ST&&l.startsWith("</script>")), AF=L.findIndex(l=>l.startsWith("  function adviceFor("));   // 枠 501：行の番号を決め打ちしない（v1567 で 1780・13151・4441 と同じ）
let body=L.slice(ST,EN).map(l=>l.replace('const nm = it.changed ? advDialVoice(it.text) : p.base;','const nm = it.changed ? advDialVoice(it.text) : p.base; if(it.changed && globalThis.__rec) globalThis.__rec(nm, it.text, p.base, p);'));
// insert export after advWVariants end (html line 4442 -> index 4441-1780)
const idx=AF-1-ST; if(!/^  }$/.test(body[idx]))throw 'bad '+body[idx];
body.splice(1,0,'  globalThis.__X=()=>({advCompose,advWSegs,advWText,advWVariants,advTalk,advParts,advHeadCands,advWordParts,advDialVoice,ADV_W477, ADV_W477_WORDS, advWLines, advBigLine,ADV_TONE_KEYS, ADV_OMO, toneCodeName, setTone:function(t,d,m){currentTone=t;currentDialect=d;currentTaunt=m;}, setFlags:function(b,p,dr){lastBorderline=b;lastPhoenix=p;lastDragon=dr;} });');
function P(){const f=function(){return p;};const p=new Proxy(f,{get(t,k){if(k===Symbol.toPrimitive)return()=>'';if(k==='length')return 0;if(k==='then')return undefined;return p;},set(){return true},apply(){return p},construct(){return p},has(){return true}});return p;}
const st0=P();const st=new Proxy(st0,{get(t,k){if(k==='addEventListener')return (ev,cb)=>{if(ev==='DOMContentLoaded'){try{cb()}catch(e){console.error('CBERR',String(e.stack).slice(0,400))}}};return st0[k];}});
const store={};
const g={console,Math,JSON,Date,Object,Array,String,Number,RegExp,Error,Promise,Map,Set,Symbol,parseInt,parseFloat,isNaN,isFinite,Proxy,Reflect,Int16Array,Uint8Array,Float32Array,ArrayBuffer,DataView,encodeURIComponent,decodeURIComponent,
 setTimeout:()=>0,clearTimeout:()=>0,setInterval:()=>0,clearInterval:()=>0,requestAnimationFrame:()=>0,
 localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}},
 document:st,navigator:st,location:st,fetch:()=>new Promise(()=>{}),Image:function(){return st},Audio:function(){return st},CustomEvent:function(){},addEventListener:()=>{},dispatchEvent:()=>{},matchMedia:()=>st,getComputedStyle:()=>st,performance:{now:()=>0},URL:st,Blob:function(){},AudioContext:function(){return st},screen:st,history:st,innerWidth:400,innerHeight:800};
g.window=g;g.globalThis=g;g.self=g;
vm.createContext(g);
try{vm.runInContext(body.join('\n'),g,{filename:'main.js'});}catch(e){console.error('ERR',e&&e.stack&&e.stack.split('\n').slice(0,3).join(' | '));}
const __G=g;

const X=g.__X();
const BUDGET=+(process.argv[2]||100)*1000, T0=Date.now();
const disk=new Set(fs.readdirSync(R).filter(f=>/\.m4a$/.test(f)).map(f=>f.slice(0,-4)));
const used=new Set(fs.readFileSync(R+'voice-used.txt','utf8').split(/\r?\n/).map(s=>s.trim().replace(/\.(m4a|wav\.wav|wav)$/,'')).filter(Boolean));
const TARGET=['advy-39e9af3f','advy-5a0109ef','advy-2bcee71a'];
const rec=new Map(); let curCtx=null;
g.__rec=function(nm,text,base,p){ if(!rec.has(nm)) rec.set(nm,{text,base,n:0,ctx:curCtx}); rec.get(nm).n++; };
const rnd=a=>a[Math.floor(Math.random()*a.length)];
const DIALS0=['','miyazaki','hakata','osaka','kyoto','aomori','okinawa','bushi','yoji'];   // 枠 502：DIAL を渡すとその方言だけ（std は標準）
const TONES=X.ADV_TONE_KEYS, DIALS=(process.env.DIAL===undefined)?DIALS0:[process.env.DIAL==='std'?'':process.env.DIAL], MODES=['n','d','t'];
const VK=['butler','strategist','blunt','lady','french','ichihime','sensei'];
const WORDS=new Set(); const WW=X.ADV_W477_WORDS; for(const d in WW)for(const t in WW[d])for(const s in WW[d][t])WW[d][t][s].forEach(a=>a.forEach(id=>WORDS.add(id)));
const WL=[...new Set((fs.readFileSync(R+'koushu-handan.html','utf8').match(/advw-w[0-9]+/g)||[]).map(x=>x.slice(5)))];
const TL=['一萬','九萬','五筒','七萬','三索','東','南','白','發','中','北','西'];
const W=(s,f,tag)=>[{ws:s,f:f||{},tag:tag||''}];
const n=()=>2+Math.floor(Math.random()*9), turn=()=>rnd([3,6,7,8,10,12]);
function attackLines(key){
  const kan=Math.random()<0.2?[[rnd(['advk-z-1','advk-n-1'])]]:[];
  const yomi=()=>rnd(['萬子（マンズ）','筒子（ピンズ）','索子（ソーズ）']);
  const sc=rnd(['kokushi','yakuman','chiitoi','toitoi','ikk','neko','some','nashi','chanta','ipeko','pinfu','yakuhai1','yakuhai2','shosangen','daisangen','tsuiso','shosushi','daisushi','churen','ryuiso','chinroto','tanyao','tsujo','tsujo']);
  let L;
  if(sc==='tanyao') L=[W('tanyao',{n:n()}),['adva-ty-1'],[rnd(['adva-tn','adva-t3','adva-t6','adva-t7','adva-t8'])]];
  else if(sc==='tsujo') L=(key==='sensei'&&Math.random()<0.5?[]:[W('tsujo-w-'+key,{})]).concat([W('tsujo-cut',{cut:rnd(TL.concat(['つながりの薄い牌'])),turn:turn()})]);
  else L=[W(sc,{n:n(),m:n(),turn:turn(),yomi:yomi(),lab:rnd(['白','發','中']),lab2:rnd(['白','發','中'])})];
  return L.concat(kan);
}
function defLines(){
  const kyu=Math.random()<0.1, warui=!kyu&&Math.random()<0.15, w=rnd(['shape','cheap','far','honor','few','pair']);
  const L=[kyu?W('kyu'):warui?W('warui',{n:5+Math.floor(Math.random()*4)}):W(w)];
  if(!warui){ const r=Math.random(); if(r<0.6)L.push(W('cutkeep',{cut:rnd(TL.concat(['つながりの薄い牌'])),keep:rnd(TL)+(Math.random()<0.5?'と'+rnd(TL):'')})); else if(r<0.8)L.push(['advd-cut-a',{t:rnd(['m7','p5','E','s3'])},'advd-cut']);
    if(!kyu&&Math.random()<0.3&&w!=='honor')L.push(W(w==='few'?'chi-f':'chi-t',{},'chi')); }
  const o=Math.random(); if(o<0.8)L.push(W(rnd(['nito','jihai','ukai','sobat','jihaio']),{keep:rnd(['東','南','白','發','中'])},'one'));
  if(!kyu)L.push(W('sen',{},'sen'));
  if(kyu)L.push(['adva-yk-2']);
  if(!kyu&&Math.random()<0.1)L.push(['advd-dr-1']);
  if(!kyu&&Math.random()<0.15)L.push([rnd(['advk-z-1','advk-n-1'])]);
  return L;
}
const OMOS=new Set(); for(const k in X.ADV_OMO)for(const s in X.ADV_OMO[k])OMOS.add(s); const OL=[...OMOS];
let runs=0, errs=0; const curve=[]; let nextMark=60000;
while(Date.now()-T0<BUDGET){
  const tone=rnd(TONES), dial=rnd(DIALS), m=rnd(MODES), attack=Math.random()<0.5, key=rnd(VK);
  X.setTone(tone,dial,m); const fr=Math.random(); X.setFlags(fr<0.15,fr>=0.15&&fr<0.25,fr>=0.25&&fr<0.35);
  const lines=attack?attackLines(key):defLines();
  const wv={}; lines.forEach(l=>l.forEach(t=>{if(t&&t.ws)wv[t.ws]=Math.random()<0.5?0:1;}));
  const om=Math.random()<0.6?OL.slice().sort(()=>Math.random()-0.5).slice(0,3):null;
  const wc=Math.random()<0.8?[rnd(WL),rnd(WL),rnd(WL)]:[];
  const ctx={attack,vkey:key,lines,scene:'',omo:om,wordc:wc,big:Math.random()<0.2,w:true,wv,olines:lines};
  curCtx={tone,dial,m,attack,key,ws:lines.map(l=>l.map(t=>t&&t.ws?t.ws:(typeof t==='string'?t:'*')).join('+')).join('/')};
  try{X.advCompose(ctx,tone);}catch(e){errs++; if(errs<3)console.error(String(e.stack).slice(0,300));}
  runs++;
  if(Date.now()-T0>=nextMark){ curve.push([Math.round((Date.now()-T0)/60000), runs, [...rec.keys()].filter(k=>!disk.has(k)).length]); nextMark+=60000; }
}
const miss=[...rec.entries()].filter(([k])=>!disk.has(k));
let ch=0; miss.forEach(([k,v])=>ch+=v.text.length);

console.log('# 枠500 書いた文の道で、方言に変わった部品（(予)になる声）の数え');
console.log('- 回した組 '+runs+'（誤り '+errs+'）・秒 '+Math.round((Date.now()-T0)/1000));
console.log('- 字が変わった部品の声の名 '+rec.size+' 種・うち直下に .m4a が無い **'+miss.length+'** 種・字 '+ch+'・見込み '+(ch*0.559/1024).toFixed(1)+'MB');
console.log('- voice-used.txt にも無い '+miss.filter(([k])=>!used.has(k)).length);
console.log(''); console.log('## 頭打ちの見え方（分・組・欠け）'); curve.forEach(c=>console.log('- '+c.join('・')));
console.log(''); console.log('## 名指しの3本'); TARGET.forEach(t=>console.log('- '+t+' '+(rec.has(t)?JSON.stringify(rec.get(t)):'当たらず')));
const byBase={}; miss.forEach(([k,v])=>{const b=v.base.replace(/^advc-.*/,'advc(終わりの一言)').replace(/^(advx-[a-z]+-)?advw-.*/,'advw(麻雀の言葉)').replace(/^advx-[a-z]+-/,'').replace(/^advy-.*/,'書いた字(頭・面白み・言葉)');byBase[b]=(byBase[b]||0)+1;});
console.log(''); console.log('## 元の部品の種類'); Object.entries(byBase).sort((a,b)=>b[1]-a[1]).forEach(e=>console.log('- '+e[0]+' '+e[1]));
if(process.argv[3]) require('fs').writeFileSync(process.argv[3], JSON.stringify(Object.fromEntries(miss.map(([k,v])=>[k,v.text]))));
