#!/usr/bin/env node
/* 枠 507：scratchpad の w504h.js（tools/w500-count.js の頭）の写し。w507-enum.js が読む。 */
/* 枠500：書いた文の道（ADV_W477）で方言に変わった部品の声の欠けを、本体の advCompose をそのまま回して数える（手で乱数の組を作る）。
   使い方（リポジトリ直下で）: node w500-count.js <秒> [欠けの名と字を書くjson]  */
const fs=require('fs'),vm=require('vm');const R=require('path').resolve(__dirname,'..').split(String.fromCharCode(92)).join('/')+'/';
const L=fs.readFileSync(process.env.KH||(R+'koushu-handan.html'),'utf8').split('\n');
const ST=L.findIndex(l=>l.startsWith("document.addEventListener('DOMContentLoaded', function () {")), EN=L.findIndex((l,i)=>i>ST&&l.startsWith("</script>")), AF=L.findIndex(l=>l.startsWith("  function adviceFor("));   // 枠 501：行の番号を決め打ちしない（v1567 で 1780・13151・4441 と同じ）
let body=L.slice(ST,EN).map(l=>l.replace("function advDialVoice(text) { return 'advy-' + advHash(text); }","function advDialVoice(text) { const __n = 'advy-' + advHash(text); if (globalThis.__recDV) globalThis.__recDV(__n, text); return __n; }")).map(l=>l.replace('const nm = it.changed ? advDialVoice(it.text) : p.base;','const nm = it.changed ? advDialVoice(it.text) : p.base; if(it.changed && globalThis.__rec) globalThis.__rec(nm, it.text, p.base, p);'));
// insert export after advWVariants end (html line 4442 -> index 4441-1780)
/* 枠 549：終わりの一言の選び（advPickOne の乱数）を外から決められるようにする（globalThis.__pick が 0〜2 の時はそれを選ぶ）。本体は変えない・写しの中だけ。 */
body=body.map(l=>l==='    const i = pool[Math.floor(Math.random() * pool.length)];'?'    const i = (globalThis.__pick !== undefined && globalThis.__pick !== null) ? globalThis.__pick : pool[Math.floor(Math.random() * pool.length)];':l);
const idx=AF-1-ST; if(!/^  }$/.test(body[idx]))throw 'bad '+body[idx];
body.splice(1,0,'  globalThis.__X=()=>({advCompose,advWSegs,advWText,advWVariants,advTalk,advParts,advHeadCands,advWordParts,advDialVoice,DIALECT_WORDS,TONE_WORDS,ADV_W477, ADV_W477_WORDS, advWLines, advBigLine,ADV_TONE_KEYS, ADV_OMO, toneCodeName, setTone:function(t,d,m){currentTone=t;currentDialect=d;currentTaunt=m;}, setFlags:function(b,p,dr){lastBorderline=b;lastPhoenix=p;lastDragon=dr;}, mems:function(){return {last:_advLastMem,omo:_advOmoMem,word:_advWordMem,w:_advWMem};} });');   /* 枠 784：本体が覚えている直前の選び（終わりの一言・余談・言葉・言い換え）を外から空にできるように（写しの中だけ） */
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

const X=g.__X();module.exports=X;
X.__g=g;
