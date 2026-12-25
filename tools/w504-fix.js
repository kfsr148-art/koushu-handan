/* 枠 504（2026-12-04）：頭の一言と書いた文の三つの傷（言い直し・語尾の二重・動きの喩え）を規則で直す台本（使ったまま残す）。 */
// 枠 504：頭の一言（TONE_WORDS・DIALECT_WORDS）と書いた文（ADV_W477）の三つの傷を直す。usage: node w504fix.js <html> [--write]
const fs=require('fs');const F=process.argv[2];const src=fs.readFileSync(F,'utf8');const L=src.split('\n');
const B="(?=[。！？!?…」）　 ー〜♪]|$)", BC="(?=[。！？!?…、」）　 ー〜♪]|$)";
const R={
 miyazaki:[['なのだっちゃが','っちゃが'],['なのだっちゃ','っちゃ'],['なのだが','じゃが',1],['なのだとよ','なとよ'],['なのだど','じゃど'],['のだど','ど'],['ますのっちゃ','ますっちゃ'],['ですのっちゃ','ですっちゃ'],['なさいなっちゃ','なさいっちゃ'],['のだっちゃが','っちゃが'],['のだっちゃ','っちゃ'],['のだとよ','とよ'],['のだが','が',1],['なりっちゃ','っちゃ'],['ですわっちゃ','ですっちゃ'],['ますわっちゃ','ますっちゃ'],['わよっちゃ','っちゃ'],['のよっちゃ','とよ'],['わっちゃ','っちゃ']],
 hakata:[['なのだばい','ばい'],['なのだけん','やけん'],['なのだと','なと',1],['なのだたい','たい'],['なのだくさ','やくさ'],['のだばい','ばい'],['のだたい','とたい'],['のだと','と',1],['のだけん','けん'],['のだくさ','くさ'],['なりばい','ばい'],['ですわばい','ですばい'],['ますわばい','ますばい'],['ますわと','ますと',1],['わよばい','ばい'],['のよばい','と'],['わばい','ばい']],
 osaka:[['なりやで','やで'],['ですわやで','ですわ'],['ますわやで','ますわ'],['わやで','わ'],['ですわや','ですわ'],['ますわや','ますわ'],['わよや','わ'],['わや','わ']],
 kyoto:[['なのだどす','どす'],['なのだやわ','やわ'],['なのだえ','どすえ'],['のだどす','んどす'],['のだやわ','んやわ'],['のだえ','んえ'],['なりどす','どす'],['ですわえ','どすえ'],['ますわえ','ますえ'],['わよえ','え'],['わえ','え']],
 aomori:[['なのだびょん','だびょん'],['なのだべ','だべ'],['なのだきゃ','だきゃ'],['のだびょん','びょん'],['のだべ','べ'],['のだきゃ','んだきゃ'],['ですわびょん','ですびょん'],['ますわびょん','ますびょん'],['わよびょん','びょん'],['のよびょん','びょん'],['わびょん','びょん']],
 okinawa:[['なのだどー','どー'],['なのださー','さー'],['なのだやさ','やさ'],['のだやさ','んやさ'],['のださー','さー'],['のだどー','どー'],['ですわさー','ですさー'],['ますわさー','ますさー'],['わよさー','さー'],['のよさー','さー'],['わさー','さー']],
 yoji:[['なのだよー','なのよー'],['なのだでちゅ','でちゅ'],['のだよー','のよー'],['のだでちゅ','でちゅ']],
};
const XR={
 miyazaki:[['よろしくてよっちゃ','よろしいっちゃ'],['ですわねっちゃ','ですっちゃ'],['([るくぐすつぬぶむう])のっちゃ','$1っちゃ']],
 hakata:[['よろしくてよばい','よろしいばい'],['ですわねばい','ですばい'],['なさいなばい','なっせ'],['ますのと','ますと',1],['んねばい','んね']],
 osaka:[['よろしくてよや','よろしいで'],['ですわねや','ですわ'],['ですわねで','ですわ'],['ですよで','ですで'],['ですねで','ですわ']],
 kyoto:[['よろしくてよえ','よろしいえ'],['ですわねえ','どすえ'],['なさいなえ','なさいやす']],
 aomori:[['よろしくてよびょん','よろしいびょん'],['ですわねびょん','ですびょん'],['なさいなびょん','なさいびょん'],['ますのびょん','ますびょん']],
 okinawa:[['よろしくてよさー','よろしいさー'],['ですわねさー','ですさー'],['ますのさー','ますさー']],
 yoji:[['もんのよー','もん'],['、ねのよー','、ねー']],
};for(const d in XR)R[d]=XR[d].concat(R[d]);
const LP={miyazaki:['っちゃ'],hakata:['ばい'],aomori:['びょん'],okinawa:['さー'],kyoto:['え'],osaka:['や','で']};
for(const d in LP)LP[d].forEach(p=>{R[d]=[['みたいね'+p,'みたい'+p],['([一-龯])[ねよ]'+p,(d==='aomori'?'$1だ':'$1')+p],['ましてよ'+p,'ます'+p],['ですの'+p,'です'+p],['わね'+p,p]].concat(R[d]);});
const RX={};for(const d in R)RX[d]=R[d].map(([a,b,noComma])=>[new RegExp(a+(noComma?B:BC),'g'),b]);
function dbl(d,s){if(!RX[d])return s;for(const [re,b] of RX[d])s=s.replace(re,(...m)=>b.replace('$1',m[1]&&typeof m[1]==='string'?m[1]:''));return s;}
const VERD=/攻め|引[くいけっこかき]|退[くいけ]|引っ込/;const KA=/攻め/,KD=/引[くいけっこかき]|退[くいけ]|引っ込/;const kinds=q=>(KA.test(q)?'a':'')+(KD.test(q)?'d':'');
function rep(s){ // 頭の一言で、判定の言葉を言い直す所を一度にまとめる
 const ss=s.match(/[^。！？]*[。！？]+[…っ]*\s*/g); if(!ss||ss.length<2||ss.join('')!==s) return s;
 let seen='';const out=[];
 for(let i=0;i<ss.length;i++){let q=ss[i];
  const kq=kinds(q);if(kq&&[...kq].some(c=>seen.includes(c))){
   const core=q.replace(/[。！？…っ\s]/g,'').replace(/^[せひ]、/,'');
   if(core.length<=8&&i===ss.length-1){continue;}          // 終わりの短い言い直し（「攻めなのだ。」）は落とす
   q=q.replace(/^(\s*)(攻めるのだ|攻める[^、。！？\s]{0,4}|引くのだ|引く[^、。！？\s]{0,4})、/,(m,a)=>a); // 「攻めるのだ、ボクが…」の頭の言い直しを外す
  }
  seen+=kinds(ss[i]); out.push(q);}
 const r=out.join('').replace(/\s+$/,''); return r.length?r:s;
}
// 書いた文：動きを喩えで言う所を外す
const MET=[[/真ん中を(?:薄皮むき|うしゅかわむき)みたいに外して寄せると/g,'真ん中を外してまでチャンタに寄せると'],[/えだまめの(?:薄皮|うしゅかわ)をむくみたいに/g,''],[/(?:花鋏|はなばしゃみ)を入れるように/g,''],[/からはわくように切/g,'から切'],[/おきがえみたいに入れ替/g,'入れ替'],[/(?:厚切りの|あちゅぎりの)?牛タンみたいに同じ牌/g,'同じ牌']];
function met(s){for(const [re,b] of MET)s=s.replace(re,()=>b);return s;}
// 範囲
const iT=L.findIndex(l=>l.startsWith('  const TONE_WORDS = {')), iD=L.findIndex(l=>l.startsWith('  const DIALECT_WORDS = {'));
let iE=-1;for(let i=iD+1;i<L.length;i++){if(L[i]==='  };'){iE=i;break;}}
const starts=[];for(let i=iD;i<iE;i++){const m=/^    ([a-z]+): *\{/.exec(L[i]);if(m)starts.push([i,m[1]]);}
const dOf=i=>{let d='std';for(const [k,n] of starts)if(i>=k)d=n;return d;};
const st={dbl:0,rep:0,met:0,heads:0};const samples=[];
for(let i=iT;i<iE;i++){const d=i<iD?'std':dOf(i);
 L[i]=L[i].replace(/'((?:[^'\\]|\\.)*)'/g,(m,s)=>{ if(!/[ぁ-んァ-ン一-龯]/.test(s))return m; st.heads++;
  const a=dbl(d,s); if(a!==s)st.dbl++; const b=rep(a); if(b!==a)st.rep++; if(b!==s&&samples.length<400)samples.push(d+' | '+s+'\n   → '+b); return "'"+b+"'";});}
// ADV_W477
const iW=L.findIndex(l=>l.startsWith('  const ADV_W477 = {'));const lw=L[iW];const j0=lw.indexOf('{'),j1=lw.lastIndexOf('}');
const W=JSON.parse(lw.slice(j0,j1+1)); if(JSON.stringify(W)!==lw.slice(j0,j1+1)) throw 'W roundtrip differs';
const wst={dbl:0,met:0};const wsam=[];
for(const d in W)for(const t in W[d])for(const k in W[d][t])W[d][t][k]=W[d][t][k].map(s=>{const a=dbl(d,s);if(a!==s)wst.dbl++;const b=met(a);if(b!==a)wst.met++;if(b!==s)wsam.push(d+'.'+t+'.'+k+' | '+s+'\n   → '+b);return b;});
W.hakata.blunt.chanta[1]='端や字牌の組が{n}つあっても、チャンタは追わんで普通に打ちやい。真ん中を外してまで寄せると、点も和了りも下がるけん。手なりで、{turn}巡目までに一向聴ば目指しやい。';
L[iW]=lw.slice(0,j0)+JSON.stringify(W)+lw.slice(j1+1);
fs.writeFileSync('w504-samples.txt',samples.join('\n')+'\n\n=== W ===\n'+wsam.join('\n'));
console.log('heads strings',st.heads,'double fixed',st.dbl,'repeat fixed',st.rep,'| W double',wst.dbl,'metaphor',wst.met);
if(process.argv.includes('--write'))fs.writeFileSync(F,L.join('\n'));
