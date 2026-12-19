// 枠 910（棚85）：頼みが届いてから /mascot の絵が「受付中」に替わるまでの秒を、本物の Safari で三つの形で測る。
//   off＝今まで（合図を使わない）・seek＝合図で一番新しい切れへ移る・load＝合図で目録を読み直す。判定は届いてから 3 秒後に来た事にする。
//   見分け：準備中の一枚だけ下に紙色の貼り紙がある。画は WebDriver の video の写し。結果は w910-out/（result.txt と写し）。
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib');
const mascot = require('../phone-gate-kit/lib/mascot.js'), KIT = path.join(__dirname, '..', 'phone-gate-kit');
const WD = 'http://127.0.0.1:4444', OUT = 'w910-out';
fs.mkdirSync(OUT, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
const lines = [];
const put = s => { lines.push(s); console.log(s); fs.writeFileSync(path.join(OUT, 'result.txt'), lines.join('\n') + '\n'); };
const modeF = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w910-')), 'm.txt');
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
function kind(buf) {
  const at = png(buf);
  let cream = 0, metal = 0;
  for (let i = 0; i < 12; i++) {
    const x = 0.1 + i * 0.07;
    for (let j = 0; j < 4; j++) { const [r, , b] = at(x, 0.70 + j * 0.05); if (r > 200 && r - b > 10) cream++; }
    for (const y of [0.12, 0.2, 0.28]) { const [r, g, b] = at(x, y); if (Math.max(r, g, b) - Math.min(r, g, b) < 40 && r > 60 && r < 190) metal++; }
  }
  if (metal < 22) return '子か途中';
  return cream > 19 ? '準備中' : '受付中';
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
  let uke = null, ans = null, judged = false;
  const seq = [];
  while (Date.now() - t0 < 9000 && ans === null) {
    if (!judged && Date.now() - t0 >= 3000) { judged = true; live.setState('seme'); }
    const s = Date.now() - t0, b = await shot(el), k = kind(b);
    if (!seq.length || seq[seq.length - 1][1] !== k) seq.push([s, k]);
    if (k === '受付中' && uke === null) {
      uke = s;
      fs.writeFileSync(path.join(OUT, how + '-' + round + '-uke.png'), b);
      fs.writeFileSync(path.join(OUT, how + '-' + round + '-page.png'), Buffer.from(await wd('GET', '/session/' + sid + '/screenshot'), 'base64'));
    }
    if (k === '子か途中' && judged && uke !== null) { ans = s - 3000; fs.writeFileSync(path.join(OUT, how + '-' + round + '-ans.png'), b); }
  }
  const st = await exec('var v=document.getElementById("v");return [v.readyState,v.paused,v.error?v.error.code:0,ukeAt?1:0].join("/")');
  put(how + ' ' + round + '：前=' + k0 + '・届いてから受付中まで ' + (uke === null ? '出ない' : uke + 'ms') + '・判定から答えまで ' + (ans === null ? '出ない' : ans + 'ms')
    + '・rs/paused/err/合図=' + st + '・流れ ' + seq.map(x => x[0] + ':' + x[1]).join(' '));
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
  for (const how of ['off', 'seek', 'load']) for (const r of [1, 2]) { try { await one(base, how, r); } catch (e) { put(how + ' ' + r + ' 誤り ' + e.message); } }
  try { await wd('DELETE', '/session/' + sid); } catch (e) { }
  process.exit(0);
})();
