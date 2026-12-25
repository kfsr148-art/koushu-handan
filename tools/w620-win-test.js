#!/usr/bin/env node
/* w620-win-test.js -- 枠 620・621 の一段目の確かめ。雲の windows-latest で、Node も cloudflared も無い所から配る一式を通す。
   ＊流れ：単体の試し（時計を進めた送り直し・設定の字・QR・自動の始まりの問い）→ 一式を新しい置き場へ写す（data/・node/・cloudflared.exe なし）
          → PATH から node と cloudflared を外した環境で start-gate.cmd を起こす（Node 22 を公式から落とす・cloudflared を落とす）
          → 控えの頁と黒い窓の QR を確かめる → 設定の字一つから ntfy.sh の raw で番地を拾う → その番地へ合言葉つきで作り画面を POST → 声が返る
          → 止めて ntfy が off になる → 前からの gist の人（data/gist.json）が偽の送り手へ gist を書く事（番地と off）を確かめる。
   ＊本物の GitHub の gist は叩かない（偽の口・偽のトークン）。ntfy.sh は本物（走りごとの乱数の題）だが、題・合言葉・設定の字・番地は報告にも記録にも書かない（::add-mask:: と伏せ字）。
   ＊出る物：reports/w620-win-<刻>.md（途中でも書く）。手元で回さない（雲 windows-latest・.github/workflows/w620-win.yml）。 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), http = require('http');
const ROOT = path.resolve(__dirname, '..');
const KITSRC = path.join(ROOT, 'phone-gate-kit');
const T0 = Date.now();
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1-$2');
const OUT = path.join(ROOT, 'reports', 'w620-win-' + stamp + '.md');
const SECRETS = new Set();
const secret = s => { if (s && String(s).length >= 6 && !SECRETS.has(s)) { SECRETS.add(s); console.log('::add-mask::' + s); } };
const mask = s => { let t = String(s == null ? '' : s); for (const x of SECRETS) t = t.split(x).join('【伏せ】'); return t.replace(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g, '【伏せ：番地】'); };
const sec = () => Math.round((Date.now() - T0) / 1000);
const wait = ms => new Promise(r => setTimeout(r, ms));
const rows = [], notes = [], times = [];
let verdictNote = '';
function rec(name, ok, detail) { rows.push({ name, ok, detail: detail || '' }); say((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '：' + detail : '')); flush(); }
function say(m) { const l = '[' + sec() + '秒] ' + mask(m); notes.push(l); console.log(l); }
let _lap = Date.now();
function lap(name) { const t = Date.now(); times.push({ name, sec: ((t - _lap) / 1000).toFixed(1) }); _lap = t; flush(); }
// 手順の数（説明書の数え方）：今＝iPhone 側 1〜8・パソコン側 1〜7＝15。新しい＝iPhone 側 8（8 は「三つ訊かれる」が「設定の字一つを貼る」に）＋パソコン側 3（一式を落とす・始めのファイルを開く・「自動で始めるか」に答えて QR を読む）＝11。
const STEPS = { old: 15, oldDetail: 'iPhone側8＋パソコン側7（Node を入れる・cloudflared を入れる・GitHub アカウントと gh を用意する・一式を落とす・始めのファイルを開く・番地の説明・つけたままにする）', nw: 11, newDetail: 'iPhone側8（8 は設定の字を一つ貼るだけ）＋パソコン側3（一式を落とす・始めのファイルを開く・「自動で始めるか」に答え QR を読む）' };
function flush() {
  const ng = rows.filter(r => !r.ok).length;
  const L = ['# 枠 620・621 の一段目：雲の windows-latest で Node も cloudflared も無い所から通した試し', '',
    '- 時刻：' + new Date().toISOString() + '（始めから ' + sec() + '秒）・機械：' + os.platform() + ' ' + os.release() + '・走らせた node ' + process.version + '（試しの台本用。受け口の node は一式の中の物）',
    '- 本物の GitHub の gist は叩いていない（偽の口・偽のトークン）。ntfy.sh は本物（乱数の題）。題・合言葉・設定の字・番地は伏せた。',
    '- 結果：' + (rows.length ? (ng ? 'FAIL ' + ng + ' 件' : '全て PASS') + '（' + rows.length + ' 件）' : '（まだ）'), verdictNote ? '- ' + verdictNote : '', '',
    '## 通った所・通らなかった所', '', '| | 項目 | 中身 |', '|---|---|---|'];
  rows.forEach(r => L.push('| ' + (r.ok ? 'PASS' : '**FAIL**') + ' | ' + mask(r.name).replace(/\|/g, '／') + ' | ' + mask(r.detail).replace(/\|/g, '／').replace(/\n/g, ' ') + ' |'));
  L.push('', '## 各段の秒', '', '| 段 | 秒 |', '|---|---|'); times.forEach(t => L.push('| ' + t.name + ' | ' + t.sec + ' |'));
  L.push('', '## 手順の数（説明書の数え方）', '', '- 今の説明書：**' + STEPS.old + '**（' + STEPS.oldDetail + '）', '- 新しい形：**' + STEPS.nw + '**（' + STEPS.newDetail + '）', '- 数えたのは台本を書いた側の見積もり（説明書の本文は一段目では書き替えていない）。', '', '## 経過', '', '```'); notes.slice(-150).forEach(n => L.push(mask(n))); L.push('```', '');
  try { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, L.join('\n')); } catch (e) { }
}
const sh = (c, a, o) => cp.spawnSync(c, a, Object.assign({ encoding: 'utf8', timeout: 120000, windowsHide: true }, o || {}));
async function until(fn, ms, every) { const t = Date.now(); while (Date.now() - t < ms) { let v; try { v = await fn(); } catch (e) { v = null; } if (v) return v; await wait(every || 1000); } return null; }
const rd = f => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return ''; } };

// ---- 一：単体の試し ----
async function units() {
  const ntfy = require(path.join(KITSRC, 'lib', 'addr-ntfy.js'));
  // 時計を進めた送り直し：番地が変わった時・1時間ごと・届かない時は60秒ごと・止める時は off
  let t = 0, sent = [], fail = false;
  const p = new ntfy.Publisher({ topic: ntfy.makeTopic(), now: () => t, send: async (tp, x) => { if (fail) throw new Error('届かない'); sent.push(x); }, log: () => { } });
  p.set('https://a'); await p.tick(); await p.tick();
  t += 1800e3; await p.tick();
  const n1 = sent.length;
  t += 1800e3; await p.tick();
  p.set('https://b'); await p.tick();
  fail = true; t += 3600e3; await p.tick();
  const n2 = sent.length; t += 30e3; await p.tick();
  const n3 = sent.length; fail = false; t += 31e3; await p.tick();
  await p.off();
  rec('単体：1時間ごと・変わった時・届かない時は60秒ごと・止める時は off（時計を進めた）', n1 === 1 && sent.join(',') === 'https://a,https://a,https://b,https://b,off' && n2 === 3 && n3 === 3, '送った並び＝' + sent.join(' ') + '（30分では送らない・1時間で送る・変わったら送る・失敗の30秒後は送らない・61秒後に送る）');
  rec('単体：題は40字の乱数', /^[a-z0-9]{40}$/.test(p.topic) && ntfy.makeTopic() !== ntfy.makeTopic(), '長さ ' + p.topic.length);
  const s = ntfy.makeSetting(p.topic, 'abcdefghjk23456789xy'), q = ntfy.parseSetting(s);
  rec('単体：設定の字は「題:合言葉」で割れる', !!q && q.topic === p.topic && q.key === 'abcdefghjk23456789xy' && s.length === 61, '長さ ' + s.length);
  const qr = require(path.join(KITSRC, 'lib', 'qr-text.js')).render('http://192.168.1.2:18732/');
  rec('単体：QR の字が組める', qr.split('\n').length >= 15 && /[▀▄█]/.test(qr), qr.split('\n').length + ' 行');
  // 自動の始まりの問い（答えを環境変数で渡す・二度訊かない）
  if (process.platform === 'win32') {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w620-as-')), su = path.join(d, 'startup'), dt = path.join(d, 'data'); fs.mkdirSync(dt);
    process.env.PHONE_GATE_STARTUP_DIR = su; process.env.PHONE_GATE_AUTOSTART = 'y';
    const au = require(path.join(KITSRC, 'lib', 'autostart.js'));
    const a1 = await au.once(KITSRC, dt, () => { });
    process.env.PHONE_GATE_AUTOSTART = 'n';
    const a2 = await au.once(KITSRC, dt, () => { });
    const f = path.join(su, 'phone-gate-start.cmd');
    rec('単体：自動の始まり y でスタートアップへ置き、答えを控えて二度訊かない', a1 === 'y' && a2 === 'y' && fs.existsSync(f) && /start-gate\.cmd/.test(rd(f)) && rd(path.join(dt, 'autostart.txt')).trim() === 'y', 'スタートアップの .cmd＝' + (fs.existsSync(f) ? '置けた' : '無い'));
    delete process.env.PHONE_GATE_AUTOSTART; delete process.env.PHONE_GATE_STARTUP_DIR;
    fs.rmSync(d, { recursive: true, force: true });
  }
  lap('単体の試し');
}

// ---- 偽の送り手 ----
function fakeServer(handler) { return new Promise(res => { const hits = []; const srv = http.createServer((q, r) => { const ps = []; q.on('data', d => ps.push(d)); q.on('end', () => { const body = Buffer.concat(ps).toString('utf8'); hits.push({ method: q.method, url: q.url, body, auth: q.headers.authorization || '' }); handler && handler(q, r, body); if (!r.writableEnded) { r.writeHead(200, { 'Content-Type': 'application/json' }); r.end('{"id":"fakegist","owner":{"login":"x"}}'); } }); }); srv.listen(0, '127.0.0.1', () => res({ srv, hits, port: srv.address().port })); }); }

function cleanEnv(extra) {
  const e = Object.assign({}, process.env);
  for (const k of Object.keys(e)) if (/^(GITHUB_TOKEN|GH_TOKEN|PHONE_GATE_.*|NODE_OPTIONS|NODE_PATH)$/i.test(k)) delete e[k];
  const pk = Object.keys(e).find(k => /^path$/i.test(k)) || 'Path';
  const dirs = String(e[pk] || '').split(';').filter(Boolean);
  const keep = dirs.filter(d => !['node.exe', 'cloudflared.exe', 'npm.cmd', 'gh.exe'].some(x => fs.existsSync(path.join(d, x))));
  e[pk] = keep.join(';');
  return Object.assign(e, extra || {});
}

let KIT = '', gateProc = null, outFile = '';
function copyKit(dest) {
  fs.cpSync(KITSRC, dest, { recursive: true, filter: s => { const b = path.basename(s); return !(b === 'data' || b === 'node' || b === 'node-dist' || b === 'cloudflared.exe' || b === 'config.json'); } });
}
async function stopCmdGate() {
  if (!gateProc) return true;
  fs.mkdirSync(path.join(KIT, 'data'), { recursive: true });
  fs.writeFileSync(path.join(KIT, 'data', 'off.txt'), 'off'); fs.writeFileSync(path.join(KIT, 'data', 'stop.txt'), 'stop');
  const ok = await until(() => gateProc.exitCode !== null, 60000, 500);
  if (!ok) { sh('taskkill', ['/PID', String(gateProc.pid), '/T', '/F']); }
  const g = gateProc; gateProc = null; return !!ok;
}

// ---- 二：まっさらから start-gate.cmd を通す ----
async function main() {
  await units();
  KIT = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w620-kit-'));
  copyKit(KIT);
  const env = cleanEnv({ PHONE_GATE_AUTOSTART: 'n', PHONE_GATE_SETUP_LOOPBACK: '1', PHONE_GATE_NOPAUSE: '1' });
  const w = sh('cmd.exe', ['/d', '/c', 'where node & where cloudflared'], { env });
  rec('始め：PATH に node も cloudflared も無い環境にした', !/node\.exe|cloudflared\.exe/i.test(String(w.stdout)), 'where の答え＝' + String(w.stdout).trim().replace(/\s+/g, ' ').slice(0, 80));
  rec('始め：一式の中に node.exe も cloudflared.exe も data/ も無い', !fs.existsSync(path.join(KIT, 'node')) && !fs.existsSync(path.join(KIT, 'cloudflared.exe')) && !fs.existsSync(path.join(KIT, 'data')), '');
  outFile = path.join(os.tmpdir(), 'koushu-w620-out-' + process.pid + '.txt');
  const fd = fs.openSync(outFile, 'w');
  gateProc = cp.spawn('cmd.exe', ['/d', '/c', path.join(KIT, 'start-gate.cmd')], { cwd: KIT, env, stdio: ['ignore', fd, fd], windowsHide: true });
  lap('一式を写す・環境を整える');
  const nodeExe = path.join(KIT, 'node', 'node.exe'), cfExe = path.join(KIT, 'cloudflared.exe'), logF = path.join(KIT, 'data', 'gate.log');
  const gotNode = await until(() => fs.existsSync(nodeExe) && /node\.exe is ready/.test(rd(outFile)), 300000, 2000);
  lap('Node 22 を公式から落とす（SHASUMS256.txt で確かめる）');
  const out0 = rd(outFile);
  const vN = gotNode ? String(sh(nodeExe, ['-v']).stdout).trim() : '';
  rec('621：Node 22 以上が無い時、公式を一式の中へ落とし SHASUMS256.txt で確かめた', !!gotNode && /SHA-256 matches/.test(out0) && /^v22\./.test(vN), '一式の中の node ' + vN + '・「Getting the official」の行＝' + /Getting the official/.test(out0));
  const gotCf = await until(() => fs.existsSync(cfExe) && fs.statSync(cfExe).size > 1e6, 300000, 2000);
  lap('cloudflared を落とす');
  rec('621：cloudflared.exe が一式の中に揃った', !!gotCf, gotCf ? fs.statSync(cfExe).size + 'B' : '落ちていない');
  const up = await until(() => /受け口を開けた/.test(rd(logF)), 240000, 1500);
  lap('受け口が開く（判定の窓の用意まで）');
  rec('受け口が一式の中の node で起きた', !!up, '');
  const qrOk = await until(() => { const o = rd(outFile); return /QR/.test(o) && /[▀▄]{1}[▀▄█ ]{20}/.test(o) && /黒い窓に QR/.test(rd(logF)); }, 60000, 1000);
  const qrLines = (rd(outFile).match(/[▀▄█ ]{25,}/g) || []).length;
  rec('621：iPhone の設定がまだの間、控えの頁を自分で出し、黒い窓に QR の字が出た', !!qrOk, 'QR らしい行 ' + qrLines);
  lap('控えの頁と QR');
  const pageUrl = (/設定の控えの頁（家の中だけ・30分）：(http:\/\/[0-9.]+:\d+\/)/.exec(rd(logF)) || [])[1];
  let setting = '', topic = '', key = '';
  if (pageUrl) { const r = await fetch(pageUrl); const h = await r.text(); const m = /id="setting"[^>]*>([^<]+)</.exec(h); setting = m ? m[1].replace(/&#(\d+);/g, (a, c) => String.fromCharCode(c)) : ''; }
  const ntfyLib = require(path.join(KITSRC, 'lib', 'addr-ntfy.js'));
  const ps = ntfyLib.parseSetting(setting);
  if (ps) { topic = ps.topic; key = ps.key; secret(setting); secret(topic); secret(key); }
  rec('620：控えの頁に「設定の字」が一つ出て、題と合言葉に割れる', !!ps, pageUrl ? '頁は開いた・設定の字の長さ ' + setting.length : '頁の番地が記録に無い');
  const pageHtml = pageUrl ? await (await fetch(pageUrl)).text() : '';
  rec('620：控えの頁は gist ではなく ntfy の拾い方を書いている（gist の欄は出ない）', /ntfy\.sh\/（題）\/raw\?poll=1/.test(pageHtml) && !/gist/.test(pageHtml.replace(/<style[\s\S]*?<\/style>/g, '')), '');
  lap('設定の字を頁から読む');
  // 設定の字だけから番地を拾う（ショートカットと同じ流れ）
  const pick = ps ? ntfyLib.pickUrl(ps.topic) : '';
  const addrText = await until(async () => { const r = await fetch(pick, { signal: AbortSignal.timeout(15000) }); const t = (await r.text()).trim(); return /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(t) ? t : null; }, 240000, 3000);
  lap('抜け道が開き ntfy に番地が置かれる');
  if (addrText) secret(addrText);
  rec('620：設定の字の題だけから ntfy.sh の raw（poll=1&since=latest）で今の番地が一行で拾えた', !!addrText, addrText ? '番地の形 OK' : '拾えない');
  // 作り画面を POST
  const { makeScreen } = require('./w620-screen.js');
  const scr = makeScreen(KITSRC);
  let res = null, tries = 0;
  if (addrText) res = await until(async () => { tries++; const r = await fetch(addrText, { method: 'POST', headers: { 'X-Key': key, 'Content-Type': 'image/png' }, body: scr.png, signal: AbortSignal.timeout(70000) }); const b = Buffer.from(await r.arrayBuffer()); if (r.status === 200) return { status: 200, type: r.headers.get('content-type'), b }; if (r.status === 403 || r.status === 415 || r.status === 500) return { status: r.status, type: r.headers.get('content-type'), b }; return null; }, 150000, 4000);
  lap('作り画面を番地へ POST して声が返る');
  const isM4a = res && res.b.length > 2000 && res.b.slice(4, 8).toString() === 'ftyp';
  rec('620・621：その番地へ合言葉つきで雀魂の（作り）画面を POST すると声（m4a）が返った', !!(res && res.status === 200 && isM4a), res ? '状態 ' + res.status + '・' + res.type + '・' + res.b.length + 'B・ftyp ' + isM4a + '・' + tries + ' 回目' : '返らない');
  rec('621：受け口が動いている間はスリープさせない（SetThreadExecutionState）', /スリープさせない/.test(rd(logF)), 'gate.log の行＝' + /スリープさせない/.test(rd(logF)));
  const pw = sh('powercfg', ['/requests']); const pwt = String(pw.stdout || ''); const sysPart = /SYSTEM:\s*([\s\S]*?)\n\s*\n/.exec(pwt);
  say('参考（合否に数えない）：powercfg /requests の SYSTEM 欄＝' + (sysPart ? sysPart[1].trim().replace(/\s+/g, ' ').slice(0, 200) : '読めず（' + pw.status + '）'));
  rec('621：iPhone からの最初の頼みで「設定済み」が付き、次からは控えの頁を自分で出さない', await until(() => fs.existsSync(path.join(KIT, 'data', 'setup-done.txt')), 5000, 500) ? true : false, '');
  rec('620：新しい人は gist を使っていない（記録に gist の字が無い）', !/gist/i.test(rd(logF)), '');
  rec('621：黒い窓の答えを環境変数で渡せて、訊かずに控えた（自動の始まり n）', rd(path.join(KIT, 'data', 'autostart.txt')).trim() === 'n', '');
  // 止める → off
  const clean = await stopCmdGate();
  lap('止める');
  const lastMsg = addrText ? (await (await fetch(pick, { signal: AbortSignal.timeout(15000) })).text()).trim() : '';
  rec('620：止めると受け口が自分で終わり、ntfy の題へ off が送られる', clean && lastMsg === 'off', '自分で終わった＝' + clean + '・拾い直した今の一行＝' + (lastMsg === 'off' ? 'off' : '（off でない）'));
  lap('off を確かめる');
  // ---- 三：前からの gist の人（偽の送り手） ----
  const fg = await fakeServer(), fn = await fakeServer();
  fs.writeFileSync(path.join(KIT, 'data', 'gist.json'), JSON.stringify({ id: 'fakegist', raw: 'https://gist.invalid/raw/x' }));
  fs.rmSync(path.join(KIT, 'data', 'off.txt'), { force: true }); fs.rmSync(path.join(KIT, 'data', 'stop.txt'), { force: true });
  const fakeAddr = 'https://fake-w620-test.trycloudflare.com';
  const env2 = cleanEnv({ PHONE_GATE_FAKE_TUNNEL: fakeAddr, PHONE_GATE_API_BASE: 'http://127.0.0.1:' + fg.port + '/', PHONE_GATE_GITHUB_TOKEN: 'fake-token-not-real', PHONE_GATE_NTFY_BASE: 'http://127.0.0.1:' + fn.port, PHONE_GATE_AUTOSTART: 'n' });
  const fd2 = fs.openSync(path.join(os.tmpdir(), 'koushu-w620-out2-' + process.pid + '.txt'), 'w');
  const g2 = cp.spawn(nodeExe, [path.join(KIT, 'phone-gate.js'), '--ports=18739,18741,18742'], { cwd: KIT, env: env2, stdio: ['ignore', fd2, fd2], windowsHide: true });
  const gotG = await until(() => fg.hits.some(h => h.method === 'PATCH' && h.body.includes(fakeAddr)) && fn.hits.some(h => h.method === 'POST' && h.body === fakeAddr), 180000, 1000);
  const patch = fg.hits.find(h => h.method === 'PATCH');
  rec('620：gist.json がある人は、前と同じに gist を書く呼びが残っている（偽の送り手が番地を受けた）', !!gotG && /\/gists\/fakegist$/.test(patch.url) && patch.auth === 'Bearer fake-token-not-real', '偽の gist への PATCH ' + fg.hits.filter(h => h.method === 'PATCH').length + ' 回・偽の ntfy への POST ' + fn.hits.filter(h => h.method === 'POST').length + ' 回');
  rec('620：その人にも ntfy の題へ同じ番地が送られた（題は偽の送り手の道に出る）', !!gotG && fn.hits.some(h => h.url === '/' + topic && h.body === fakeAddr), '');
  fs.writeFileSync(path.join(KIT, 'data', 'stop.txt'), 'stop');
  const ended = await until(() => g2.exitCode !== null, 60000, 500); if (!ended) sh('taskkill', ['/PID', String(g2.pid), '/T', '/F']);
  rec('620：止める時、gist にも ntfy にも off が送られた', fg.hits.some(h => h.method === 'PATCH' && h.body.includes('"off"')) && fn.hits.some(h => h.body === 'off'), '偽の gist の最後の PATCH＝' + (fg.hits.filter(h => h.method === 'PATCH').slice(-1)[0] || { body: '' }).body.slice(0, 80).replace(/https:\/\/\S+?"/g, '番地"'));
  lap('gist の人（偽の送り手）');
  fg.srv.close(); fn.srv.close();
}

(async () => {
  try { await main(); }
  catch (e) { rec('台本が落ちた', false, String(e && e.stack || e).split('\n').slice(0, 4).join(' / ')); }
  finally {
    try { await stopCmdGate(); } catch (e) { }
    try { say('受け口の黒い窓の出力（頭と尻・伏せ済み）：\n' + mask(rd(outFile)).split('\n').filter(Boolean).filter(l => !/^[▀▄█ ]+$/.test(l)).slice(0, 14).join('\n')); say('gate.log の尻：\n' + mask(rd(path.join(KIT || '.', 'data', 'gate.log'))).split('\n').slice(-14).join('\n')); } catch (e) { }
    verdictNote = '総所要 ' + sec() + '秒';
    flush();
    process.exit(rows.some(r => !r.ok) ? 1 : 0);
  }
})();
