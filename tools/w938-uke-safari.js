// 枠 938（棚96）：配牌攻守判定の頼みが届いてから答えまで、/mascot の小窓の絵が 受付中 → 判定中 → 答え の順に出て、黒いだけの場面が無いかを、本物の Safari で撮って確かめる。
//   形：off＝合図を使わない／load＝合図で目録を読み直す（枠 910 の今の形）／seek＝合図で読み直さず目録の端へ飛ぶ（938 で足した形）。判定は届いてから 2.5 秒後に来た事にする。
//   見分け：黒＝ほぼ真っ黒／準備中＝下に紙色の貼り紙／受付中・判定中＝金属の灰で、真ん中の白い字の形を雲で焼いた見本（ref-uke.png・ref-hantei.png）と比べる。場面が替わるたびに写しを w938-out/ へ。
//   tools/w910-uke-safari.js を写して見分けと形を足した物（910 の台本は変えない）。
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib');
const mascot = require('../phone-gate-kit/lib/mascot.js'), KIT = path.join(__dirname, '..', 'phone-gate-kit');
const WD = 'http://127.0.0.1:4444', OUT = 'w938-out', REF = process.env.W938_REF || 'ref';
fs.mkdirSync(OUT, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
const lines = [];
const put = s => { lines.push(s); console.log(s); fs.writeFileSync(path.join(OUT, 'result.txt'), lines.join('\n') + '\n'); };
const modeF = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w938-')), 'm.txt');
fs.writeFileSync(modeF, 'mascot');
const live = new mascot.Live();
const route = mascot.makeRoute({ live, dir: path.join(KIT, 'mascot'), modeFile: modeF, picKey: 'x' });
const server = http.createServer((q, r) => { if (!route(q, r, q.url.split('?')[0])) { q.resume(); r.writeHead(404); r.end(); } });

let sid;
async function wd(m, p, b) {
  const r = await fetch(WD + p, { method: m, headers: { 'Content-Type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) });
  const j = await r.json();
  if (!r.ok) throw new Error(p + ' ' + JSON.stringify(j.value).slice(0, 200));
  return j.value;
}
const exec = s => wd('POST', '/session/' + sid + '/execute/sync', { script: s, args: [] });

// PNG（8 ビット・RGB か RGBA）を解く
function png(buf) {
  let p = 8, w, h, ch;
  const id = [];
  while (p < buf.length) {
    const n = buf.readUInt32BE(p), t = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + n);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ch = d[9] === 6 ? 4 : 3; if (d[8] !== 8) throw new Error('PNG の深さ ' + d[8]); }
    if (t === 'IDAT') id.push(d);
    p += 12 + n;
  }
  const raw = zlib.inflateSync(Buffer.concat(id)), st = w * ch, o = Buffer.alloc(st * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (st + 1)];
    for (let x = 0; x < st; x++) {
      const a = x >= ch ? o[y * st + x - ch] : 0, b = y ? o[(y - 1) * st + x] : 0, c = x >= ch && y ? o[(y - 1) * st + x - ch] : 0;
      let v = raw[y * (st + 1) + 1 + x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const q = a + b - c, A = Math.abs(q - a), B = Math.abs(q - b), C = Math.abs(q - c); v += A <= B && A <= C ? a : B <= C ? b : c; }
      o[y * st + x] = v & 255;
    }
  }
  return (fx, fy) => { const k = Math.floor(fy * h) * st + Math.floor(fx * w) * ch; return [o[k], o[k + 1], o[k + 2]]; };
}
// 貼り紙＝紙色 → 準備中／上が金属の灰で貼り紙なし → 受付中／それ以外 → 子か途中
// 真ん中の帯の白い字の形（32x10 の升ごとに白いか）
const mask = at => { const m = []; for (let j = 0; j < 10; j++) for (let i = 0; i < 32; i++) { const [r, g, b] = at(0.06 + i * 0.028, 0.36 + j * 0.028); m.push(r > 200 && g > 200 && b > 200 ? 1 : 0); } return m; };
const refs = {}; for (const [k, f] of [['受付中', 'ref-uke.png'], ['判定中', 'ref-hantei.png']]) { try { refs[k] = mask(png(fs.readFileSync(path.join(REF, f)))); } catch (e) { } }
function kind(buf) {
  const at = png(buf);
  let dark = 0; for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { const [r, g, b] = at(0.05 + i * 0.1, 0.05 + j * 0.1); if (r + g + b < 45) dark++; }
  if (dark >= 95) return '黒';
  let cream = 0, metal = 0;
  for (let i = 0; i < 12; i++) {
    const x = 0.1 + i * 0.07;
    for (let j = 0; j < 4; j++) { const [r, , b] = at(x, 0.70 + j * 0.05); if (r > 200 && r - b > 10) cream++; }
    for (const y of [0.12, 0.2, 0.28]) { const [r, g, b] = at(x, y); if (Math.max(r, g, b) - Math.min(r, g, b) < 40 && r > 60 && r < 190) metal++; }
  }
  if (metal < 22) return '子か途中';
  if (cream > 19) return '準備中';
  const m = mask(at); let best = '閉（字が読めない）', bd = 1e9;
  for (const k in refs) { let d = 0; refs[k].forEach((x, i) => { if (x !== m[i]) d++; }); if (d < bd) { bd = d; best = k; } }
  return bd <= 60 ? best : '閉（字が読めない）';
}
const shot = async el => Buffer.from(await wd('GET', '/session/' + sid + '/element/' + el + '/screenshot'), 'base64');

async function one(base, how, round) {
  live.setState('junbi');
  await wd('POST', '/session/' + sid + '/url', { url: base + '/mascot' });
  await exec('UKE=' + JSON.stringify(how) + ';document.getElementById("v").controls=false');
  const el = Object.values(await wd('POST', '/session/' + sid + '/element', { using: 'css selector', value: 'video' }))[0];
  await wait(7000);
  const before = await shot(el), k0 = kind(before);
  fs.writeFileSync(path.join(OUT, how + '-' + round + '-mae.png'), before);
  const t0 = Date.now();
  live.begin();
  let uke = null, ans = null, judged = false, shotN = 0;
  const seq = [];
  while (Date.now() - t0 < 9000 && ans === null) {
    if (!judged && Date.now() - t0 >= 2500) { judged = true; live.setState('seme'); }
    const s = Date.now() - t0, b = await shot(el), k = kind(b);
    if (!seq.length || seq[seq.length - 1][1] !== k) { seq.push([s, k]); fs.writeFileSync(path.join(OUT, how + '-' + round + '-' + String(++shotN).padStart(2, '0') + '-' + s + 'ms-' + k + '.png'), b); }
    if (k === '受付中' && uke === null) {
      uke = s;
      fs.writeFileSync(path.join(OUT, how + '-' + round + '-uke.png'), b);
      fs.writeFileSync(path.join(OUT, how + '-' + round + '-page.png'), Buffer.from(await wd('GET', '/session/' + sid + '/screenshot'), 'base64'));
    }
    if (k === '子か途中' && judged && uke !== null && s - 2500 > 1200) { ans = s - 2500; fs.writeFileSync(path.join(OUT, how + '-' + round + '-ans.png'), b); }
  }
  const st = await exec('var v=document.getElementById("v");return [v.readyState,v.paused,v.error?v.error.code:0,ukeAt?1:0].join("/")');
  put(how + ' ' + round + '：前=' + k0 + '・届いてから受付中まで ' + (uke === null ? '出ない' : uke + 'ms') + '・判定から答えまで ' + (ans === null ? '出ない' : ans + 'ms')
    + '・rs/paused/err/合図=' + st + '・流れ ' + seq.map(x => x[0] + ':' + x[1]).join(' '));
  const ks = seq.map(x => x[1]), iu = ks.indexOf('受付中'), ih = ks.indexOf('判定中'), ia = ks.lastIndexOf('子か途中');
  put(how + ' ' + round + '：' + (iu >= 0 && ih > iu && ia > ih ? '順 受付中→判定中→答え' : '順が違う') + '・' + (ks.indexOf('黒') >= 0 ? '黒い場面あり' : '黒い場面なし'));
  live.setState('junbi');
  await wait(4000);
}

(async () => {
  setTimeout(() => { put('上限で切った'); process.exit(1); }, 240000).unref();
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const s = await wd('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } });
  sid = s.sessionId;
  put('Safari ' + s.capabilities.browserVersion);
  try { const r = await wd('POST', '/session/' + sid + '/window/rect', { width: 390, height: 844 }); put('窓の幅 ' + r.width); } catch (e) { put('窓の幅を変えられない'); }
  put('見本 ' + Object.keys(refs).join('・'));
  for (const how of ['off', 'load', 'seek']) for (const r of [1, 2, 3]) { try { await one(base, how, r); } catch (e) { put(how + ' ' + r + ' 誤り ' + e.message); } }
  try { await wd('DELETE', '/session/' + sid); } catch (e) { }
  process.exit(0);
})();
