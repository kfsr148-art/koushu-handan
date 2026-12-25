#!/usr/bin/env node
/* w591-e2e.js — 枠 591 の A：雲のまっさらな機械で「配る一式」（phone-gate-kit）を説明書どおり最初から最後まで通す。
   ＊雲（job.yml・ubuntu・Chrome あり・node 24）で回す。VAIO では受け口を起こさない（--dry で偽の口と前置きと作り画面だけ試す）。
   ＊流れ：公開の phone-gate-kit.zip を取って一時の置き場（koushu-w591-*）に解く → 公開の本体から設定の説明書（phoneAdviceTpl）の字を抜く
          → 説明書と README の手順だけで進め、手順ごとに「やった事／要った事／詰まった事」を記録 → 受け口を起こす（新しい合言葉・cloudflared）
          → ショートカットと同じ流れ（偽の gist の raw から番地 → 画面一枚を POST）→ 返りを記録 → 止めて片付ける。
   ＊gist は偽の口（作法14）：写しは書き替えず、NODE_OPTIONS=--require <前置き> で fetch を包み、api.github.com と gist.githubusercontent.com だけを
     この台本の中の偽の口へ回す。偽のトークンを PHONE_GATE_GITHUB_TOKEN に入れ、GITHUB_TOKEN・GH_TOKEN は環境から外す。本物の GitHub の API は叩かない。
   ＊合言葉・番地・トークン・gist の道は報告に書かない（伏せる）。
   出る物：reports/w591-e2e.md（報告）・reports/w591-e2e-voice.<m4a|wav>（声の返り）
   使い方：node scratchpad/jobs/w591-e2e.js        （雲）
           node scratchpad/jobs/w591-e2e.js --dry  （手元：偽の口・前置き・作り画面だけ。受け口は起こさない・2分以内） */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), http = require('http'), zlib = require('zlib'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..', '..');
const DRY = process.argv.includes('--dry');
const SITE = 'https://kfsr148-art.github.io/koushu-handan';
const ZIP_URL = SITE + '/phone-gate-kit.zip';
const CF_URL = 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64';
const OUT = DRY ? path.join(os.tmpdir(), 'koushu-w591-dry.md') : path.join(ROOT, 'reports', 'w591-e2e.md');   // 手元の試しは reports/ に書かない
const LIMIT_MS = 9 * 60000;   // 走り全体の内側の上限（作法35）。job.yml の外側は1500秒
const T0 = Date.now();
const FAKE_TOKEN = 'fake-' + crypto.randomBytes(12).toString('hex');
const KIT_LOCAL = path.join(ROOT, 'phone-gate-kit');

// ---- 記録 ----
const R = { steps: [], gaps: [], notes: [], meas: [], tiles: null, read: null, text: null, voice: null, neg: [], gateLog: [], fake: [] };
const SECRETS = new Set([FAKE_TOKEN]);
const mask = s => { let t = String(s == null ? '' : s); for (const x of SECRETS) if (x && x.length >= 6) t = t.split(x).join('【伏せ】'); return t.replace(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g, '【伏せ：番地】').replace(/gist\.githubusercontent\.com\/[^\s"'<)]+/g, '【伏せ：gist の道】'); };
const sec = () => ((Date.now() - T0) / 1000).toFixed(0) + '秒';
function step(name, did, needed, stuck) { R.steps.push({ name, did, needed: needed || '', stuck: stuck || '' }); if (needed) R.gaps.push(name + '：' + needed); if (stuck) R.gaps.push(name + '（詰まり）：' + stuck); flush(); }
const note = m => { R.notes.push('[' + sec() + '] ' + m); console.log(mask('[' + sec() + '] ' + m)); flush(); };
function flush() {
  const L = ['# 枠 591 の A：配る一式を雲のまっさらな機械で説明書どおりに通す' + (DRY ? '（--dry：手元の小さな試し）' : ''), '',
    '- 時刻：' + new Date().toISOString() + '（始めから ' + sec() + '）', '- 機械：' + os.platform() + ' ' + os.release() + '・node ' + process.version,
    '- gist の書き込みと拾いは**偽の口**（NODE_OPTIONS の前置きで api.github.com と gist.githubusercontent.com だけを台本の中へ回した）。**本物の GitHub では未確認**。',
    '- 合言葉・番地・トークン・gist の道は伏せた。', '', '## 手順ごと（やった事／要った事／詰まった事）', '', '| 手順 | やった事 | 説明書に無くて要った事 | 詰まった事 |', '|---|---|---|---|'];
  for (const s of R.steps) L.push('| ' + [s.name, s.did, s.needed || '—', s.stuck || '—'].map(x => mask(x).replace(/\|/g, '／').replace(/\n/g, ' ')).join(' | ') + ' |');
  L.push('', '## 説明書の直しの材料（説明書に無い手が要った所・詰まった所）', '');
  if (R.gaps.length) R.gaps.forEach((g, i) => L.push((i + 1) + '. ' + mask(g))); else L.push('（無し）');
  if (R.tiles) { L.push('', '## 作り画面と読み', '', '- 置いた牌（左から13枚）：' + R.tiles.hand.join(' ') + '・ドラ表示牌：' + R.tiles.dora + '・大きさ ' + R.tiles.size + '・PNG ' + R.tiles.bytes + 'B（本物のショートカットは JPEG。受け口は PNG も受ける）'); }
  if (R.read) { L.push('- 受け口の読み：' + R.read.tiles, '- 一致：' + R.read.match + '／13', '- 判定：' + R.read.verdict); }
  if (R.text) { L.push('', '## 助言の字（X-Voice 無し・全文）', '', '- 送り先：' + R.text.via + '・状態 ' + R.text.status + '・' + R.text.ms + 'ms', '', '```', mask(R.text.body), '```'); }
  if (R.voice) { L.push('', '## 声（X-Voice: 1）', '', '- 送り先：' + R.voice.via + '・状態 ' + R.voice.status + '・' + R.voice.ms + 'ms', '- 型：' + R.voice.type + '・大きさ ' + R.voice.bytes + 'B・頭の16バイト ' + R.voice.head + '・見立て ' + R.voice.kind, '- 声の組（X-Voice-Combo）：' + (R.voice.combo || '（無し）'), '- 受け口の記録：' + (R.voice.fail ? '声の道の失敗（ブッ三回）' : '失敗の記録なし'), '- 置いた所：' + (R.voice.file || '（置いていない）')); }
  if (R.neg.length) { L.push('', '## 合言葉が空・違う時の断り', '', '| 場合 | 状態 | 本文 |', '|---|---|---|'); R.neg.forEach(n => L.push('| ' + n.what + ' | ' + n.status + ' | ' + mask(n.body).replace(/\|/g, '／') + ' |')); }
  if (R.fake.length) { L.push('', '## 偽の gist の口に来た頼み', ''); R.fake.forEach(f => L.push('- ' + mask(f))); }
  if (R.meas.length) { L.push('', '## 測った物', ''); R.meas.forEach(m => L.push('- ' + mask(m))); }
  if (R.gateLog.length) { L.push('', '## 受け口の記録（抜き・伏せ済み）', '', '```'); R.gateLog.slice(-60).forEach(x => L.push(mask(x))); L.push('```'); }
  L.push('', '## 経過', '', '```'); R.notes.forEach(n => L.push(mask(n))); L.push('```', '');
  try { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, L.join('\n')); } catch (e) { }
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const to = (p, ms, what) => Promise.race([p, wait(ms).then(() => { throw new Error((what || '') + ' ' + ms + 'ms で返らない'); })]);

// ---- 作り画面（PNG を自前で組む） ----
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; })();
function png(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t, 'latin1'), d]); const c = Buffer.alloc(4); c.writeUInt32BE(CRC(td)); return Buffer.concat([len, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function drawTpl(buf, W, tpl, x0, y0, tw, th) {   // 24x32 の RGB（見本）を双一次で tw x th に広げて置く
  const sw = 24, sh = 32;
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
    const fx = Math.max(0, Math.min(sw - 1, (x + 0.5) * sw / tw - 0.5)), fy = Math.max(0, Math.min(sh - 1, (y + 0.5) * sh / th - 0.5));
    const ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy, jx = Math.min(sw - 1, ix + 1), jy = Math.min(sh - 1, iy + 1);
    const o = ((y0 + y) * W + (x0 + x)) * 3;
    for (let c = 0; c < 3; c++) { const p = (a, b) => tpl[(b * sw + a) * 3 + c]; buf[o + c] = Math.round(p(ix, iy) * (1 - ax) * (1 - ay) + p(jx, iy) * ax * (1 - ay) + p(ix, jy) * (1 - ax) * ay + p(jx, jy) * ax * ay); }
  }
}
function makeScreen(kitDir) {
  const set = path.join(kitDir, 'sets', 'jantama');
  const kumi = JSON.parse(fs.readFileSync(path.join(set, 'kumi.json'), 'utf8'));
  const tpl = JSON.parse(fs.readFileSync(path.join(set, kumi.tiles), 'utf8'));
  let dtpl = {}; try { dtpl = JSON.parse(fs.readFileSync(path.join(set, kumi.dora_tiles), 'utf8')); } catch (e) { }
  const W = (kumi.frame && kumi.frame.width) || 1760, A = (kumi.frame && kumi.frame.aspect) || 2.167, H = Math.round(W / A);
  const buf = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) { buf[i * 3] = 28; buf[i * 3 + 1] = 66; buf[i * 3 + 2] = 48; }   // 卓の緑
  // 13枚目は白い割合の関門（check.last）を通るよう、見本の中で最も白い P（白）を置く
  const hand = ['m2', 'm3', 'm4', 'p3', 'p4', 'p6', 's5', 's6', 's7', 'E', 'E', 'N', 'P'].filter(k => tpl[k]);
  const ck = kumi.check || {}, wh = ck.white || kumi.hand, la = ck.last;
  const xa = wh.x1 * W, xb = la ? la.x2 * W : wh.x2 * W, pitch = (xb - xa) / 13;
  const ya = Math.round(wh.y1 * H), yb = Math.round(wh.y2 * H);
  hand.forEach((k, i) => { const x0 = Math.round(xa + i * pitch) + 1, x1 = Math.round(xa + (i + 1) * pitch) - 1; drawTpl(buf, W, tpl[k], x0, ya, x1 - x0, yb - ya); });
  const dk = dtpl.p4 ? 'p4' : Object.keys(dtpl)[0] || 'p4', dsrc = dtpl[dk] || tpl[dk];
  const d = kumi.dora, dx0 = Math.round(d.x1 * W) + 4, dx1 = Math.round(d.x2 * W) - 4, dy0 = Math.round(d.y1 * H) + 4, dy1 = Math.round(d.y2 * H) - 4;
  drawTpl(buf, W, dsrc, dx0, dy0, dx1 - dx0, dy1 - dy0);
  const b = png(W, H, buf);
  return { png: b, hand, dora: dk, size: W + 'x' + H, bytes: b.length };
}

// ---- 偽の gist の口 ----
function fakeGist() {
  const store = {}; let n = 0;
  const srv = http.createServer((q, res) => {
    const parts = []; q.on('data', d => parts.push(d)); q.on('end', () => {
      const body = Buffer.concat(parts).toString('utf8'); const u = q.url; const auth = q.headers.authorization === 'Bearer ' + FAKE_TOKEN ? '偽トークン一致' : (q.headers.authorization ? 'トークン違い' : 'トークン無し');
      const J = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
      let m;
      if (q.method === 'POST' && /^\/api\/gists\/?$/.test(u)) { const id = 'g' + crypto.randomBytes(8).toString('hex'); SECRETS.add(id); let j = {}; try { j = JSON.parse(body); } catch (e) { } store[id] = j.files || {}; R.fake.push('POST gists（新しく作る）・' + auth + '・public=' + j.public); return J(201, { id, owner: { login: 'fakeuser' }, files: store[id] }); }
      if ((m = /^\/api\/gists\/([a-z0-9]+)$/.exec(u))) {
        if (!store[m[1]]) return J(404, { message: 'Not Found' });
        if (q.method === 'PATCH') { let j = {}; try { j = JSON.parse(body); } catch (e) { } Object.assign(store[m[1]], j.files || {}); const c = Object.values(j.files || {}).map(f => f.content)[0]; R.fake.push('PATCH gists/【伏せ】・' + auth + '・中身 ' + (c === 'off' ? 'off' : /trycloudflare/.test(c || '') ? '番地（trycloudflare）' : '（' + String(c || '').length + '字）')); return J(200, { id: m[1], owner: { login: 'fakeuser' }, files: store[m[1]] }); }
        return J(200, { id: m[1], owner: { login: 'fakeuser' }, files: store[m[1]] });
      }
      if ((m = /^\/raw\/fakeuser\/([a-z0-9]+)\/raw\/([^/?]+)/.exec(u))) { const f = store[m[1]] && store[m[1]][decodeURIComponent(m[2])]; R.fake.push('raw を拾った・' + (f ? 'あり' : '無し')); res.writeHead(f ? 200 : 404, { 'Content-Type': 'text/plain' }); return res.end(f ? f.content : '404'); }
      R.fake.push('知らない頼み ' + q.method + ' ' + u.split('?')[0].replace(/[a-z0-9]{16,}/g, '…'));
      J(404, { message: 'Not Found' });
    });
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ srv, base: 'http://127.0.0.1:' + srv.address().port, store })));
}
const PRELUDE = `'use strict';
// w591 の前置き：api.github.com と gist.githubusercontent.com だけを偽の口へ回す（他の fetch はそのまま）
(function(){ var F = process.env.W591_FAKE; var orig = globalThis.fetch; if (!F || typeof orig !== 'function') return;
  globalThis.fetch = function(u, o){ var s = typeof u === 'string' ? u : (u && u.url) || String(u);
    if (s.indexOf('https://api.github.com/') === 0) return orig(F + '/api/' + s.slice(23), o);
    if (s.indexOf('https://gist.githubusercontent.com/') === 0) return orig(F + '/raw/' + s.slice(35), o);
    if (/^https:\\/\\/([a-z0-9-]+\\.)*github\\.com\\/(gists|api)/.test(s)) return Promise.reject(new Error('w591：GitHub の API へは出さない'));
    return orig(u, o); }; })();
`;
const rawToFake = (raw, base) => raw.indexOf('https://gist.githubusercontent.com/') === 0 ? base + '/raw/' + raw.slice(35) : raw;

// ---- 手元の小さな試し ----
async function dry() {
  note('--dry：受け口は起こさない。作り画面・偽の口・前置きだけ');
  const sc = makeScreen(KIT_LOCAL); R.tiles = sc;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w591-dry-'));
  try {
    fs.writeFileSync(path.join(tmp, 'screen.png'), sc.png);
    note('作り画面：' + sc.size + '・' + sc.bytes + 'B・頭 ' + sc.png.slice(0, 8).toString('hex'));
    const fk = await fakeGist(); const pre = path.join(tmp, 'w591-prelude.js'); fs.writeFileSync(pre, PRELUDE);
    const kid = `(async()=>{const h={Authorization:'Bearer '+process.env.PHONE_GATE_GITHUB_TOKEN,'Content-Type':'application/json'};
      const a=await (await fetch('https://api.github.com/gists',{method:'POST',headers:h,body:JSON.stringify({public:false,files:{'mahjong-gate-addr.txt':{content:'https://abc-def.trycloudflare.com'}}})})).json();
      await fetch('https://api.github.com/gists/'+a.id,{method:'PATCH',headers:h,body:JSON.stringify({files:{'mahjong-gate-addr.txt':{content:'off'}}})});
      const t=await (await fetch('https://gist.githubusercontent.com/'+a.owner.login+'/'+a.id+'/raw/mahjong-gate-addr.txt')).text();
      console.log('RAW='+t);})().catch(e=>{console.log('ERR '+e.message);process.exit(1)})`;
    const env = Object.assign({}, process.env, { NODE_OPTIONS: '--require "' + pre.split(path.sep).join('/') + '"', W591_FAKE: fk.base, PHONE_GATE_GITHUB_TOKEN: FAKE_TOKEN }); delete env.GITHUB_TOKEN; delete env.GH_TOKEN;
    const r = await new Promise(res => cp.execFile(process.execPath, ['-e', kid], { env, timeout: 30000, killSignal: 'SIGKILL' }, (e, so, se) => res({ e, so, se })));
    note('前置きの子：' + String(r.so).trim() + (r.e ? '・誤り ' + r.e.message : ''));
    fk.srv.close();
    step('dry：前置きと偽の口', '子の node の fetch（gists の POST・PATCH・raw）が偽の口へ回ったか', '', /RAW=off/.test(r.so) ? '' : '回らなかった');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// ---- 雲の通し ----
let gate = null, fk = null, tmp = null, gateOut = '', KIT = null;
async function http1(url, opt, ms) { const t = Date.now(); const r = await to(fetch(url, Object.assign({ signal: AbortSignal.timeout(ms || 60000) }, opt)), (ms || 60000) + 2000, url.split('/')[2]); const b = Buffer.from(await r.arrayBuffer()); return { status: r.status, h: r.headers, b, ms: Date.now() - t }; }
function sh(cmd, args, opt) { return cp.spawnSync(cmd, args, Object.assign({ encoding: 'utf8', timeout: 120000, killSignal: 'SIGKILL' }, opt || {})); }
async function waitLog(re, ms) { const t = Date.now(); while (Date.now() - t < ms) { const m = re.exec(gateOut); if (m) return m; await wait(500); } return null; }
function startGate(env, args) {
  gateOut = '';
  gate = cp.spawn('bash', ['./start-gate.command'].concat(args || []), { cwd: KIT, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const see = d => { const s = String(d); gateOut += s; s.split('\n').filter(Boolean).forEach(x => R.gateLog.push(x)); };
  gate.stdout.on('data', see); gate.stderr.on('data', see);
  return gate;
}
async function stopGate(why) {
  if (!gate) return;
  const g = gate; gate = null;
  let did = '';
  if (KIT && fs.existsSync(path.join(KIT, 'stop-gate.command'))) { const r = sh('bash', ['./stop-gate.command'], { cwd: KIT, timeout: 20000 }); did = 'stop-gate.command（' + r.status + '）'; }
  const t = Date.now(); while (g.exitCode === null && Date.now() - t < 30000) await wait(500);
  const clean = g.exitCode !== null;
  try { process.kill(-g.pid, 'SIGKILL'); } catch (e) { }
  note('受け口を止めた（' + why + '）：' + did + (clean ? '・自分で終わった' : '・30秒で終わらず群れごと止めた'));
  return clean;
}
async function cloud() {
  // 一：一式を取って解く（説明書 二-3）
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w591-'));
  const zipF = path.join(tmp, 'phone-gate-kit.zip');
  const z = await http1(ZIP_URL + '?_=' + Date.now(), {}, 60000);
  if (z.status !== 200) { step('二-3 一式を落とす', '公開の ' + ZIP_URL + ' を取った', '', '状態 ' + z.status + ' で取れない'); return; }
  fs.writeFileSync(zipF, z.b);
  const ex = path.join(tmp, 'kit'); fs.mkdirSync(ex);
  const u = sh('unzip', ['-q', zipF, '-d', ex]);
  let found = null; (function walk(d, depth) { if (found || depth > 3) return; for (const f of fs.readdirSync(d, { withFileTypes: true })) { if (f.isFile() && f.name === 'phone-gate.js') { found = d; return; } if (f.isDirectory()) walk(path.join(d, f.name), depth + 1); } })(ex, 0);
  KIT = found;
  const list = KIT ? fs.readdirSync(KIT).join(' ') : '';
  step('二-3 一式を落として展開', '公開の zip を取り（' + z.b.length + 'B）unzip で解いた。中：' + (KIT ? path.relative(ex, KIT) || '（頭に直に）' : '？') + ' ／ ' + list,
    '説明書は Windows の「右クリック→すべて展開」だけ（Mac・Linux の解き方は無い）', u.status ? 'unzip が ' + u.status + '：' + String(u.stderr).slice(0, 200) : (KIT ? '' : 'phone-gate.js が見つからない'));
  if (!KIT) return;
  R.meas.push('zip の中の README と手元の phone-gate-kit/README.md：' + (fs.existsSync(path.join(KIT, 'README.md')) && fs.readFileSync(path.join(KIT, 'README.md'), 'utf8') === fs.readFileSync(path.join(KIT_LOCAL, 'README.md'), 'utf8') ? '同じ' : '違う（公開の一式が古いか新しい）'));
  R.meas.push('zip の phone-gate.js と手元：' + (fs.readFileSync(path.join(KIT, 'phone-gate.js'), 'utf8') === fs.readFileSync(path.join(KIT_LOCAL, 'phone-gate.js'), 'utf8') ? '同じ' : '違う'));

  // 説明書（公開の本体の phoneAdviceTpl）の字を抜く
  try {
    const h = (await http1(SITE + '/koushu-handan.html?_=' + Date.now(), {}, 60000)).b.toString('utf8');
    const ver = (/data-ver="([0-9]+)"/.exec(h) || [])[1];
    const m = /<template id="phoneAdviceTpl">([\s\S]*?)<\/template>/.exec(h);
    const txt = m ? m[1].replace(/<style[\s\S]*?<\/style>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<br\s*\/?>/g, '\n').replace(/<\/(div|h3|h4|li|p)>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\n\s*\n+/g, '\n').trim() : '';
    const pc = (/二　パソコン側の手順([\s\S]*?)三　/.exec(txt) || [])[1] || '';
    R.meas.push('公開の本体 v' + ver + '・説明書の節 ' + (m ? txt.length + '字' : '見つからない'));
    R.meas.push('説明書の「二 パソコン側の手順」：' + pc.trim().split('\n').map(s => s.trim().slice(0, 50)).join(' ／ '));
    if (!/gist/.test(pc) || !/(トークン|gh auth|GitHub の鍵)/.test(txt)) R.gaps.push('説明書（本体の設定）に、gist を書くための GitHub のトークン（gist の権限だけ）か gh auth login の手が無い。README の「頼っている物」にだけある。これが無いと番地が gist に置けない');
  } catch (e) { note('説明書の字を取れない：' + e.message); }

  // 二-1 Node
  const nv = Number(process.versions.node.split('.')[0]);
  step('二-1 Node を入れる', '雲の node ' + process.version + '（job.yml の setup-node 24）をそのまま使った', '説明書は Windows の LTS の入れ方だけ。README は「Node.js 22 以上」', nv < 22 ? '22 未満' : '');

  // 二-2 cloudflared
  let cfOk = false;
  try {
    const c = await http1(CF_URL, {}, 90000);
    if (c.status === 200 && c.b.length > 1e6) { fs.writeFileSync(path.join(KIT, 'cloudflared'), c.b); fs.chmodSync(path.join(KIT, 'cloudflared'), 0o755); const v = sh(path.join(KIT, 'cloudflared'), ['--version'], { timeout: 20000 }); cfOk = v.status === 0; R.meas.push('cloudflared：' + String(v.stdout || v.stderr).trim().split('\n')[0]); }
    step('二-2 cloudflared を入れる', '公式の GitHub の Releases から linux-amd64 の一本を取り、一式の中に ./cloudflared で置いた（' + c.b.length + 'B）',
      '説明書は Windows の msi（windows-amd64）だけ。Linux の取り方は無い（start-gate.command の案内「公式の一本を ./cloudflared で置く」に従った）', cfOk ? '' : '取れない・動かない（状態 ' + c.status + '）');
  } catch (e) { step('二-2 cloudflared を入れる', '公式の Releases から取ろうとした', '説明書は Windows の msi だけ', '取れない：' + e.message); }

  // gist：偽の口
  fk = await fakeGist();
  const pre = path.join(tmp, 'w591-prelude.js'); fs.writeFileSync(pre, PRELUDE);   // 前置きは一式の外に置く
  const env = Object.assign({}, process.env, { NODE_OPTIONS: '--require "' + pre.split(path.sep).join('/') + '"', W591_FAKE: fk.base, PHONE_GATE_GITHUB_TOKEN: FAKE_TOKEN });
  delete env.GITHUB_TOKEN; delete env.GH_TOKEN; delete env.PHONE_GATE_KEY;
  step('gist の鍵', '偽のトークンを PHONE_GATE_GITHUB_TOKEN に入れ、GITHUB_TOKEN・GH_TOKEN を外した。前置きで api.github.com と gist の raw を偽の口へ回した（写しは書き替えない）',
    '雲には gist を書ける鍵が無い（足さない）。本物の GitHub では未確認', '');

  // 二-4 始めのファイル（Linux は start-gate.command。一-8 の控えの頁のため --setup）
  fs.chmodSync(path.join(KIT, 'start-gate.command'), 0o755); fs.chmodSync(path.join(KIT, 'stop-gate.command'), 0o755);
  const keyF = path.join(KIT, 'data', 'key.txt'), keyBefore = fs.existsSync(keyF);
  startGate(env, ['--setup']);
  let up = await waitLog(/受け口を開けた|誤り [^\n]*|起きない[^\n]*/, 150000);
  let broke = up && !/受け口を開けた/.test(up[0]) ? up[0] : (!up ? '150秒で受け口が開かない' : '');
  if (broke && /判定の窓|Chrome/.test(broke + gateOut)) {
    // 判定の窓が開けない時だけ：config.json の browser に --no-sandbox を足す包みを書く（説明書に無い手として記録）
    await stopGate('判定の窓が開けない');
    const wrap = path.join(tmp, 'chrome-nosandbox.sh'), br = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(x => fs.existsSync(x));
    fs.writeFileSync(wrap, '#!/bin/sh\nexec "' + br + '" --no-sandbox "$@"\n'); fs.chmodSync(wrap, 0o755);
    fs.writeFileSync(path.join(KIT, 'config.json'), JSON.stringify({ browser: wrap }, null, 1));
    fs.rmSync(path.join(KIT, 'data', 'off.txt'), { force: true });
    R.gaps.push('判定の窓（ヘッドレスの Chrome）が雲の Linux で開けず、config.json の browser に --no-sandbox を足す包みを置いた（説明書にも README にも無い手）：' + broke.slice(0, 120));
    startGate(env, ['--setup']);
    up = await waitLog(/受け口を開けた|誤り [^\n]*|起きない[^\n]*/, 150000);
    broke = up && !/受け口を開けた/.test(up[0]) ? up[0] : (!up ? '150秒で受け口が開かない' : '');
  }
  const keyNew = !keyBefore && fs.existsSync(keyF);
  let KEY = ''; try { KEY = fs.readFileSync(keyF, 'utf8').trim(); } catch (e) { } if (KEY) SECRETS.add(KEY);
  step('二-4 始めのファイルを開く', 'Linux なので Mac 用の start-gate.command を bash で（README どおり chmod +x の後・控えの頁のため --setup）。' + (up && !broke ? '受け口が開いた（' + sec() + '）' : ''),
    '説明書は Windows の start-gate.cmd（start-gate-setup.cmd）だけ。Linux 用の始めのファイルは無い（.command が bash で動いた）', broke);
  step('新しい合言葉', keyNew ? '設定にも環境にも無いので初回に data/key.txt に作られた（' + KEY.length + '字）' : (KEY ? '前からあった' : '見当たらない'), '', KEY.length >= 16 ? '' : '合言葉が無い・短い');
  if (broke) return;

  // 二-5 番地が gist に置かれる（偽の口）
  const tun = await waitLog(/抜け道が開いた[^\n]*|番地を gist に置けない[^\n]*|cloudflared を起こせない[^\n]*/, 90000);
  step('二-5 番地が gist へ届く', tun ? tun[0] : '90秒で抜け道の知らせが無い', '', tun && /開いた/.test(tun[0]) ? '' : '抜け道か gist の書き込みで詰まった');

  // 一-8 控えの頁（家の Wi-Fi の中だけ）から番地の取り先と合言葉を写す
  let raw = '', keyPage = '';
  const sp = await waitLog(/設定の控えの頁（家の中だけ・30分）：(http:\/\/[0-9.]+:[0-9]+\/)|控えの頁は出さない|控えの頁を開けない[^\n]*/, 20000);
  if (sp && sp[1]) {
    SECRETS.add(sp[1].replace(/^http:\/\/|:[0-9]+\/$/g, ''));
    try {
      const pgh = (await http1(sp[1], {}, 15000)).b.toString('utf8');
      const un = s => s.replace(/&#([0-9]+);/g, (_, n) => String.fromCharCode(+n));
      const ps = [...pgh.matchAll(/<p style="word-break:break-all;font:16px monospace">([^<]*)<\/p>/g)].map(x => un(x[1]));
      raw = ps[0] || ''; keyPage = ps[1] || ''; if (raw) SECRETS.add(raw);
      step('一-8 控えの頁から写す', '家の網の中の頁（' + '【伏せ：LAN の番地】' + '）を開き、「番地の取り先」と合言葉を拾った', '', /^https:/.test(raw) && keyPage === KEY ? '' : '頁の中身が読めない（取り先 ' + (raw ? 'あり' : '無し') + '・合言葉 ' + (keyPage === KEY ? '一致' : '不一致') + '）');
    } catch (e) { step('一-8 控えの頁から写す', '頁を開こうとした', '', e.message); }
  } else step('一-8 控えの頁から写す', '頁が出ない：' + (sp ? sp[0] : '20秒で知らせ無し'), '', '控えの頁が出ないので data/gist.json と data/key.txt を読んだ（説明書に無い手）');
  if (!raw) { try { raw = JSON.parse(fs.readFileSync(path.join(KIT, 'data', 'gist.json'), 'utf8')).raw || ''; SECRETS.add(raw); } catch (e) { } }
  if (!keyPage) keyPage = KEY;

  // ショートカットと同じ流れ：raw から番地 → 合言葉つきで POST
  let addr = '';
  for (let k = 0; k < 6 && !/^https:/.test(addr); k++) { try { addr = (await http1(rawToFake(raw, fk.base), {}, 15000)).b.toString('utf8').trim(); } catch (e) { } if (!/^https:/.test(addr)) await wait(5000); }
  if (addr) SECRETS.add(addr);
  step('ショートカット：番地を拾う', '偽の gist の raw から番地を拾った：' + (/trycloudflare\.com/.test(addr) ? 'trycloudflare の番地' : '（' + (addr || '空') + '）'), '', /^https:/.test(addr) ? '' : '番地が拾えない');
  const sc = makeScreen(KIT); R.tiles = sc;
  const direct = 'http://127.0.0.1:18731';
  let target = '';
  if (/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(addr)) {
    for (let k = 0; k < 12 && !target; k++) { try { const p = await http1(addr + '/ping', {}, 15000); if (p.status === 200 && p.h.get('x-gate') === '1') target = addr; } catch (e) { } if (!target) await wait(5000); }
  }
  const via = target ? '抜け道（trycloudflare・外から）' : '127.0.0.1 の api の口へ直に（抜け道が開かなかった）';
  if (!target) { target = direct; R.gaps.push('抜け道（trycloudflare）が雲から開かず、127.0.0.1:18731 へ直に送った'); }
  note('送り先：' + via);
  // 合言葉が空・違う時
  for (const [what, hd] of [['合言葉なし', {}], ['合言葉が違う', { 'X-Key': 'wrong-' + crypto.randomBytes(8).toString('hex') }]]) {
    try { const r = await http1(target, { method: 'POST', headers: Object.assign({ 'Content-Type': 'image/png' }, hd), body: sc.png }, 30000); R.neg.push({ what, status: r.status, body: r.b.toString('utf8') }); } catch (e) { R.neg.push({ what, status: '誤り', body: e.message }); }
  }
  flush();
  // 文（X-Voice 無し）
  try { const r = await http1(target, { method: 'POST', headers: { 'X-Key': keyPage, 'Content-Type': 'image/png' }, body: sc.png }, 60000); R.text = { via, status: r.status, ms: r.ms, body: r.b.toString('utf8') }; } catch (e) { R.text = { via, status: '誤り', ms: 0, body: e.message }; }
  flush();
  // 声（X-Voice: 1）
  const logBefore = gateOut.length;
  try {
    const r = await http1(target, { method: 'POST', headers: { 'X-Key': keyPage, 'X-Voice': '1', 'Content-Type': 'image/png' }, body: sc.png }, 90000);
    const b = r.b, ftyp = b.slice(4, 8).toString('latin1') === 'ftyp', riff = b.slice(0, 4).toString('latin1') === 'RIFF';
    const kind = ftyp ? 'm4a（MP4・ftyp ' + b.slice(8, 12).toString('latin1') + '）' : riff ? 'wav（RIFF）' : '音でない（' + b.slice(0, 80).toString('utf8').replace(/\n/g, ' ') + '）';
    let file = ''; if (ftyp || riff) { file = 'reports/w591-e2e-voice.' + (ftyp ? 'm4a' : 'wav'); fs.writeFileSync(path.join(ROOT, file), b); }
    let combo = r.h.get('x-voice-combo') || ''; try { combo = decodeURIComponent(combo); } catch (e) { }
    await wait(800);
    R.voice = { via, status: r.status, ms: r.ms, type: r.h.get('content-type'), bytes: b.length, head: b.slice(0, 16).toString('hex'), kind, combo, file, fail: /声の道の失敗/.test(gateOut.slice(logBefore)) };
  } catch (e) { R.voice = { via, status: '誤り', ms: 0, type: '', bytes: 0, head: '', kind: e.message, combo: '', file: '' }; }
  // 受け口の読みと置いた牌の突き合わせ
  const rd = [...gateOut.matchAll(/読み：([^／\n]*)／判定：([^／\n]*)/g)].pop();
  if (rd) { const got = rd[1].trim().split(/\s+/); R.read = { tiles: rd[1].trim(), verdict: rd[2], match: sc.hand.filter((k, i) => got[i] === k || (got[i] || '').replace(/r$/, '') === k).length }; }
  else { const hm = /手牌の列が見えない[^\n]*/.exec(gateOut); R.read = { tiles: hm ? hm[0] : '（記録に読みが無い）', verdict: '—', match: 0 }; }
  step('ショートカット：画面一枚を送る', via + 'へ X-Key つきで PNG を POST（文・声の二度）。文 ' + (R.text && R.text.status) + '・声 ' + (R.voice && R.voice.status) + '・読みの一致 ' + R.read.match + '／13', '',
    R.text && R.text.status === 200 && R.voice && R.voice.status === 200 && !R.voice.fail ? '' : '返りが思った形でない（下の節）');
}
async function cleanup(why) {
  try { await stopGate(why); } catch (e) { }
  if (R.fake.length && !R.fake.some(f => /中身 off/.test(f))) R.notes.push('止めた時の gist への off は記録に無い');
  try { fk && fk.srv.close(); } catch (e) { }
  if (tmp) { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { } note('一時の置き場を消した：' + (fs.existsSync(tmp) ? '残った' : '消えた')); }
  step('後片付け', 'stop-gate.command で止め、群れを止め、偽の口を閉じ、一時の置き場を消した', '', '');
}
(async () => {
  flush();
  const hard = setTimeout(async () => { note('上限 ' + LIMIT_MS / 1000 + '秒で切った'); await cleanup('上限'); flush(); process.exit(2); }, LIMIT_MS);
  try { if (DRY) await dry(); else await cloud(); }
  catch (e) { note('落ちた：' + (e && e.stack || e)); process.exitCode = 1; }
  if (!DRY) await cleanup('済み');
  clearTimeout(hard); flush();
  console.log(mask('\n手順 ' + R.steps.length + '・直しの材料 ' + R.gaps.length + '・読み ' + (R.read ? R.read.match + '／13' : '—') + '・文 ' + (R.text ? R.text.status : '—') + '・声 ' + (R.voice ? R.voice.status + ' ' + R.voice.kind : '—')));
  process.exit(process.exitCode || 0);
})();
