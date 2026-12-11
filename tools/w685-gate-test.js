#!/usr/bin/env node
/* w685-gate-test.js -- 枠 685：丸い釦（受け口）で判定した時に届く字と声から「雀魂」を外した事の確かめ。
   ＊手元では回さない（判定の窓に Edge か Chrome を使う。雲：windows-latest・Node 22）。
   ＊流れ：(S) phone-gate.js の中で「雀魂」が出るのは注（// の後）だけか・断りの声の台本（voice-plan/parts.txt）にじゃんたまが無いか
          → 一式を一時の置き場へ写し、本体と声は手元の写し（PHONE_GATE_SITE＝このリポジトリ）から取らせ、偽の抜け道・偽の ntfy で受け口を起こす
          → 手牌の上を白く塗った作り画面（雀魂の局の画面でない）を POST：字（X-Voice: 0）は新しい文で雀魂が無い／声（X-Voice: 1）は断りの声 notgame が返り、
            長さが新しい声（voice/gate/gate-err-notgame.m4a）と合い、前の声（7b228af41^ の物）と違う。記録に「断りの声 notgame」。
   ＊本物の ntfy・gist は叩かない（偽の送り手）。合言葉は走りごとの乱数で、記録には書かない。
   ＊出る物：reports/w685-gate-<刻>.md。FAIL があれば終了コード 1。 */
'use strict';
const crypto = require('crypto'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), http = require('http');
const ROOT = path.resolve(__dirname, '..');
const KITSRC = path.join(ROOT, 'phone-gate-kit');
const T0 = Date.now();
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1-$2');
const OUT = path.join(ROOT, 'reports', 'w685-gate-' + stamp + '.md');
const SECRETS = new Set();
const mask = s => { let t = String(s == null ? '' : s); for (const x of SECRETS) t = t.split(x).join('【伏せ】'); return t.replace(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g, '【伏せ：番地】'); };
const sec = () => Math.round((Date.now() - T0) / 1000);
const wait = ms => new Promise(r => setTimeout(r, ms));
const rd = f => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return ''; } };
async function until(fn, ms, every) { const t = Date.now(); while (Date.now() - t < ms) { let v; try { v = await fn(); } catch (e) { v = null; } if (v) return v; await wait(every || 500); } return null; }
function m4aSec(b) { const i = b.indexOf('mdhd'); if (i < 0) return -1; const ts = b.readUInt32BE(i + 16), du = b.readUInt32BE(i + 20); return du / ts; }
const rows = [], notes = [];
function say(m) { const l = '[' + sec() + '秒] ' + mask(m); notes.push(l); console.log(l); }
function rec(name, ok, detail) { rows.push({ name, ok, detail: detail || '' }); say((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '：' + detail : '')); flush(); }
function flush() {
  const ng = rows.filter(r => !r.ok).length;
  const L = ['# 枠 685：丸い釦で判定した時の字と声に「雀魂」が無いかの確かめ（' + stamp + '）', '', '結果：' + (rows.length ? (ng ? 'FAIL ' + ng + ' 件' : 'PASS ' + rows.length + ' 件') : '途中'), '', '| 項目 | 結果 | 中身 |', '|---|---|---|'];
  rows.forEach(r => L.push('| ' + r.name + ' | ' + (r.ok ? 'PASS' : '**FAIL**') + ' | ' + mask(r.detail).replace(/\|/g, '／').replace(/\n/g, ' ') + ' |'));
  L.push('', '## 足跡', '', '```', ...notes, '```', '');
  try { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, L.join('\n')); } catch (e) { }
}

function statics() {
  const src = rd(path.join(KITSRC, 'phone-gate.js')).split(/\r?\n/);
  const bad = [];
  src.forEach((l, i) => { const k = l.indexOf('雀魂'); if (k < 0) return; const c = l.indexOf('//'); if (c < 0 || c > k) bad.push((i + 1) + ' 行'); });
  rec('(S) phone-gate.js で「雀魂」が出るのは注（// の後）だけ', bad.length === 0, bad.length ? '注でない所：' + bad.join('・') : '');
  const parts = rd(path.join(ROOT, 'voice-plan', 'parts.txt')).split(/\r?\n/).filter(l => /^gate-err-/.test(l));
  rec('(S) 断りの声の台本（gate-err-*）に雀魂・じゃんたまが無い', parts.length === 3 && parts.every(l => !/雀魂|じゃんたま|ジャンタマ/.test(l)), parts.join(' ／ '));
  const kana = rd(path.join(ROOT, 'reports', 'voice-kana.tsv')).split(/\r?\n/).filter(l => /^gate-err-/.test(l));
  rec('(S) 作った声の読み（voice-kana.tsv の gate-err-*）にジャンタマが無い', kana.length === 3 && kana.every(l => !/ジャンタマ/.test(l)), kana.map(l => l.split('\t').pop()).join(' ／ '));
}

async function main() {
  statics();
  if (+process.versions.node.split('.')[0] < 22) { rec('受け口は Node 22 以上で起こす（この runner は ' + process.version + '）', false, ''); return; }
  const newV = fs.readFileSync(path.join(ROOT, 'voice', 'gate', 'gate-err-notgame.m4a'));
  let oldV = null; try { oldV = cp.execFileSync('git', ['show', (process.env.OLD_SHA || '7b228af41^') + ':voice/gate/gate-err-notgame.m4a'], { cwd: ROOT, maxBuffer: 1 << 22, timeout: 30000 }); } catch (e) { say('前の声を git から取れない：' + String(e.message).slice(0, 80)); }
  const newSec = m4aSec(newV), oldSec = oldV ? m4aSec(oldV) : -1;
  say('新しい声 ' + newV.length + 'B・' + newSec.toFixed(3) + '秒／前の声 ' + (oldV ? oldV.length + 'B・' + oldSec.toFixed(3) + '秒' : '無し'));

  const KIT = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w685-kit-'));
  fs.cpSync(KITSRC, KIT, { recursive: true, filter: s => { const b = path.basename(s); return !(b === 'data' || b === 'node' || b === 'node-dist' || b === 'cloudflared.exe' || b === 'config.json'); } });
  const key = Array.from({ length: 24 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
  SECRETS.add(key); console.log('::add-mask::' + key);
  let lastBody = '';
  const GTOPIC = 'w685' + crypto.randomBytes(18).toString('hex'), MTOPIC = GTOPIC + '-mode'; SECRETS.add(GTOPIC);
  const fn = http.createServer((q, r) => { const ps = []; q.on('data', d => ps.push(d)); q.on('end', () => {
    if (q.url.split('?')[0].replace(/\/json$/, '') === '/' + MTOPIC) { r.writeHead(200, { 'Content-Type': q.method === 'POST' ? 'application/json' : 'application/x-ndjson' }); return r.end(q.method === 'POST' ? '{}' : ''); }
    if (q.method === 'POST') lastBody = Buffer.concat(ps).toString('utf8'); r.writeHead(200, { 'Content-Type': 'text/plain' }); r.end(q.method === 'GET' ? lastBody : 'ok'); }); });
  await new Promise(r => fn.listen(0, '127.0.0.1', r));
  const PA = 18759, PB = 18761, PC = 18762, base = 'http://127.0.0.1:' + PB;
  const env = Object.assign({}, process.env, { PHONE_GATE_KEY: key, PHONE_GATE_SITE: ROOT, PHONE_GATE_FAKE_TUNNEL: 'https://fake-w685.trycloudflare.com', PHONE_GATE_NTFY_BASE: 'http://127.0.0.1:' + fn.address().port, PHONE_GATE_AUTOSTART: 'n', PHONE_GATE_NOPAUSE: '1', PHONE_GATE_MODE_POLL_MS: '1000' });
  for (const k of Object.keys(env)) if (/^(GITHUB_TOKEN|GH_TOKEN|PHONE_GATE_GITHUB_TOKEN)$/i.test(k)) delete env[k];
  fs.mkdirSync(path.join(KIT, 'data'), { recursive: true });
  const NTOPIC = 'w685n-' + crypto.randomBytes(12).toString('hex'); SECRETS.add(NTOPIC);
  fs.writeFileSync(path.join(KIT, 'data', 'notify-topic.txt'), NTOPIC); fs.writeFileSync(path.join(KIT, 'data', 'ntfy-topic.txt'), GTOPIC);
  const fd = fs.openSync(path.join(os.tmpdir(), 'koushu-w685-out-' + process.pid + '.txt'), 'w');
  const gate = cp.spawn(process.execPath, [path.join(KIT, 'phone-gate.js'), '--ports=' + PA + ',' + PB + ',' + PC], { cwd: KIT, env, stdio: ['ignore', fd, fd], windowsHide: true });
  const logF = path.join(KIT, 'data', 'gate.log');
  try {
    const up = await until(() => /受け口を開けた/.test(rd(logF)), 240000, 1000);
    rec('受け口が起きた（本体と声は手元の写しから）', !!up, up ? '' : rd(logF).split('\n').slice(-5).join(' / '));
    if (!up) return;
    rec('断りの声 notgame を読めた（「断りの声が無い（notgame）」が記録に無い）', !/断りの声が無い（notgame）/.test(rd(logF)), '');
    const { makeScreen } = require('./w620-screen.js');
    const scr = makeScreen(KITSRC, { brightAbove: true });
    const post = async voice => { const t0 = Date.now(); const r = await fetch(base + '/', { method: 'POST', headers: { 'X-Key': key, 'X-Voice': voice, 'Content-Type': 'image/png' }, body: scr.png, signal: AbortSignal.timeout(90000) }); const b = Buffer.from(await r.arrayBuffer()); return { s: r.status, type: r.headers.get('content-type') || '', b, ms: Date.now() - t0 }; };
    const rt = await post('0'); const txt = rt.b.toString('utf8');
    rec('字：雀魂でない画面の断りが新しい文で、雀魂が無い', /麻雀の局の画面ではないようです。局の画面で押してください。/.test(txt) && !/雀魂/.test(txt), '状態 ' + rt.s + '・' + rt.type + '・' + txt.slice(0, 120));
    const L0 = rd(logF).length;
    const rv = await post('1'); const vs = m4aSec(rv.b);
    const lg = rd(logF).slice(L0);
    rec('声：断りの声 notgame が返った（記録「断りの声 notgame を返した」）', rv.s === 200 && /audio\/mp4/.test(rv.type) && /断りの声 notgame/.test(lg), '状態 ' + rv.s + '・' + rv.type + '・' + rv.b.length + 'B・' + vs.toFixed(3) + '秒・記録：' + lg.replace(/\s+/g, ' ').slice(0, 160));
    // 受け口は断りの声を作り直して返すので、元のファイルより長くなる。合言葉違いの断り（key・変えていない声）で足される長さを測って差し引く
    const keyF = fs.readFileSync(path.join(ROOT, 'voice', 'gate', 'gate-err-key.m4a')), keySec = m4aSec(keyF);
    const rk = await fetch(base + '/', { method: 'POST', headers: { 'X-Key': 'zz-wrong', 'X-Voice': '1', 'Content-Type': 'image/png' }, body: scr.png, signal: AbortSignal.timeout(60000) });
    const kb = Buffer.from(await rk.arrayBuffer()), kSec = m4aSec(kb), pad = kSec - keySec;
    say('合言葉違いの断り：状態 ' + rk.status + '・' + (rk.headers.get('content-type') || '') + '・返った ' + kSec.toFixed(3) + '秒・元 ' + keySec.toFixed(3) + '秒・足される長さ ' + pad.toFixed(3) + '秒');
    rec('声：足される長さを差し引くと新しい声の長さと合う（±0.1秒）', kSec > 0 && Math.abs((vs - pad) - newSec) <= 0.1, '返った ' + vs.toFixed(3) + '秒 − 足される ' + pad.toFixed(3) + '秒 ＝ ' + (vs - pad).toFixed(3) + '秒・新しい声 ' + newSec.toFixed(3) + '秒');
    rec('声：前の声（じゃんたま）の長さとは違う（差し引いて 0.25秒より離れる）', oldSec > 0 && kSec > 0 && Math.abs((vs - pad) - oldSec) > 0.25, '差し引いて ' + (vs - pad).toFixed(3) + '秒・前の声 ' + oldSec.toFixed(3) + '秒');
  } catch (e) { rec('途中で落ちた', false, String(e && e.stack || e).slice(0, 300)); }
  finally {
    try { fs.writeFileSync(path.join(KIT, 'data', 'stop.txt'), 'stop'); } catch (e) { }
    const ok = await until(() => gate.exitCode !== null, 60000, 500);
    if (!ok) cp.spawnSync(process.platform === 'win32' ? 'taskkill' : 'kill', process.platform === 'win32' ? ['/PID', String(gate.pid), '/T', '/F'] : ['-9', String(gate.pid)]);
    fn.close(); try { fs.closeSync(fd); } catch (e) { }
    say('受け口の記録の末尾：' + rd(logF).split('\n').slice(-6).join(' / '));
    try { fs.rmSync(KIT, { recursive: true, force: true }); } catch (e) { }
  }
}
main().then(() => { flush(); process.exit(rows.some(r => !r.ok) ? 1 : 0); }, e => { rec('落ちた', false, String(e && e.stack || e).slice(0, 300)); process.exit(1); });
