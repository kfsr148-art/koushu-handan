// 枠 582 段4：組の見本を作り直して読み直す確かめ（手元・3分以内・本人の画面の画像は手元から出さない）
// 使い方: node scratchpad/jobs/w582-kumi-check.js [--start N] [--count N] [--hand x1,y1,x2,y2] [--keep]
// 画像は %LOCALAPPDATA%/uxplay-extra/samples/strip-*.png（手牌の帯）と labels.txt（元の答え）。
// 特徴の計算は koushu-handan.html から関数を切り出して Edge の headless で動かす（本体は読むだけ）。
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = path.resolve(__dirname, '..', '..');
const U = path.join(process.env.LOCALAPPDATA, 'uxplay-extra');
const start = +arg('--start', 0), count = +arg('--count', 999);
// 帯の中での手牌の割合（既定の手牌枠 0.1855,0.8592,0.7105,0.9924 を、帯 0.180-0.800 x 0.848-1.000 の中の割合に直した値）
const hand = arg('--hand', '0.0089,0.074,0.8556,0.95').split(',').map(Number);
const html = fs.readFileSync(path.join(ROOT, 'koushu-handan.html'), 'utf8');
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); if (i < 0 || j < 0) throw new Error('錨なし ' + a); return html.slice(i, j); };
const fnSrc = [
  'window.SS_TPL_W = 24; window.SS_TPL_H = 32;',
  cut('window.ssTileFeature = function', '/* ==== テンプレの固定保存'),
  cut('window.ssOtsu = function', '/* 点の並びに直線を当てる'),
  cut('window.ssNormFeat = function', 'window.ssLimitFour'),
].join('\n').replace(/\/\* 同じ牌は4枚まで[^]*$/, '');
const labels = fs.readFileSync(path.join(U, 'labels.txt'), 'utf8').replace(/^﻿/, '').trim().split(/\r?\n/).map(l => { const a = l.trim().split(/\s+/); return { i: +a[0], k: a.slice(1) }; });
const files = fs.readdirSync(path.join(U, 'samples')).filter(f => /^strip-.*\.png$/.test(f)).sort();
const items = labels.filter(l => l.i >= start && l.i < start + count).map(l => ({ i: l.i, file: files[l.i], k: l.k, url: 'data:image/png;base64,' + fs.readFileSync(path.join(U, 'samples', files[l.i])).toString('base64') }));
const old = JSON.parse(fs.readFileSync(path.join(ROOT, 'phone-gate-kit', 'tiles', 'templates-mirror.json'), 'utf8'));
const page = `<!doctype html><meta charset=utf-8><body><pre id=out></pre><script>
${fnSrc}
var H=${JSON.stringify(hand)}, ITEMS=${JSON.stringify(items)}, OLD=${JSON.stringify(old)}, R={items:[]};
function cutRects(im){var X1=H[0]*im.width,Y1=H[1]*im.height,X2=H[2]*im.width,Y2=H[3]*im.height,w=(X2-X1)/13,t=[];for(var i=0;i<13;i++)t.push({sx:X1+i*w,sy:Y1,sw:w,sh:Y2-Y1});return t;}
var n=0;
function next(){
  if(n>=ITEMS.length){finish();return;}
  var it=ITEMS[n],im=new Image();
  im.onload=function(){it.size=im.width+'x'+im.height;it.f=cutRects(im).map(function(r){return Array.from(window.ssTileFeature(im,r));});n++;next();};
  im.src=it.url;
}
function readOne(f,tpl,keys){var m=window.ssMatchTile(window.ssFeatShape(window.ssNormFeat(f)),tpl,keys);return {key:m.key,dist:Math.round(m.dist*10)/10,key2:m.key2};}
function finish(){
  var first={};   // 各種類の最初の1枚を見本にする（頁で人が名前を付ける形）
  ITEMS.forEach(function(it){it.f.forEach(function(f,j){var k=it.k[j];if(!first[k])first[k]={i:it.i,j:j,f:f};});});
  var keys=Object.keys(first),tpl={};keys.forEach(function(k){tpl[k]=first[k].f;});
  var tplN=window.ssNormTpl(tpl,keys),oldKeys=Object.keys(OLD),oldN=window.ssNormTpl(OLD,oldKeys);
  var tot=0,ok=0,bad=[],oldOk=0,oldTot=0;
  ITEMS.forEach(function(it){it.f.forEach(function(f,j){
    var k=it.k[j];
    var o=readOne(f,oldN,oldKeys);oldTot++;if(o.key===k)oldOk++;
    if(first[k].i===it.i&&first[k].j===j)return;   // 見本にした牌は読み直しに数えない
    tot++;var r=readOne(f,tplN,keys);
    if(r.key===k)ok++;else bad.push({strip:it.i,pos:j,want:k,got:r.key,dist:r.dist,second:r.key2});
  });});
  R.total=tot;R.ok=ok;R.bad=bad;R.keys=keys.sort();R.oldOk=oldOk;R.oldTotal=oldTot;R.sizes=ITEMS.slice(0,3).map(function(i){return i.size;});
  document.getElementById('out').textContent='@@'+btoa(unescape(encodeURIComponent(JSON.stringify(R))))+'@@';
}
next();
</script>`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w582-'));
let res;
try {
  fs.writeFileSync(path.join(tmp, 'k.html'), page);
  const br = [process.env['ProgramFiles(x86)'] + '\\Microsoft\\Edge\\Application\\msedge.exe', process.env['ProgramFiles'] + '\\Microsoft\\Edge\\Application\\msedge.exe'].find(p => fs.existsSync(p));
  const dom = cp.execFileSync(br, ['--headless=new', '--disable-gpu', '--mute-audio', '--allow-file-access-from-files', '--user-data-dir=' + path.join(tmp, 'prof'), '--virtual-time-budget=60000', '--dump-dom', 'file:///' + path.join(tmp, 'k.html').split(path.sep).join('/')], { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 170000, killSignal: 'SIGKILL' });
  const m = dom.match(/@@([A-Za-z0-9+/=]+)@@/);
  if (!m) throw new Error('結果が取れない');
  res = JSON.parse(Buffer.from(m[1], 'base64').toString('utf8'));
} finally { if (!process.argv.includes('--keep')) fs.rmSync(tmp, { recursive: true, force: true }); }
const ALL = []; for (const s of ['m', 'p', 's']) for (let n = 1; n <= 9; n++) ALL.push(s + n); ALL.push('E', 'S', 'W', 'N', 'P', 'F', 'C');
const have = new Set(res.keys.map(k => k.slice(0, 2)));
console.log('帯の中の手牌の割合', hand.join(','), '／画像', res.sizes.join(' '));
console.log('新しい組：一致 ' + res.ok + '/' + res.total + '（見本にした ' + res.keys.length + ' 枚は数えない）');
console.log('今の見本（templates-mirror）で同じ切り方：一致 ' + res.oldOk + '/' + res.oldTotal + '（全牌）');
console.log('足りない種類：' + (ALL.filter(k => !have.has(k)).join(' ') || 'なし'));
console.log('合わない牌 ' + res.bad.length + ' 件');
for (const b of res.bad) console.log('  帯' + b.strip + ' ' + (b.pos + 1) + '枚目：' + b.want + ' → ' + b.got + '（差 ' + b.dist + '・次点 ' + b.second + '）');
