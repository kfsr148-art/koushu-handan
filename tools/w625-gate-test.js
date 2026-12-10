#!/usr/bin/env node
/* w625-gate-test.js -- 枠 625〜627 の受け口の側（/mascot・生の目録・三択・マスコットだけの無音 m4a）の確かめ。
   ＊手元では回さない（判定の窓に Edge か Chrome・公開の本体を使う。雲：windows-latest か ubuntu-latest の runner。Node 22 以上の runner で回す）。手元は node --check と --unit（目録と無音 m4a の単体だけ・数秒）。
   ＊流れ：単体（目録・無音 m4a・道）→ 一式を一時の置き場へ写し、mascot/ に小さな偽の ts を置く → 偽の抜け道・偽の ntfy で受け口を起こす
          → /mascot が開く／既定は「声だけ」で目録が 404／「声＋マスコット」にすると目録が 1秒ごとに切れを足して MEDIA-SEQUENCE を進める
          → 作り画面を POST して判定が出たら次の切れから seme か mamori／マスコットだけで無音の短い m4a／読めない画面ではマスコットだけでも訳の声（無音でない音）／matsu に戻る
          → 受け口（と判定の窓の子）の CPU 時間とメモリを、始めと 60秒後（目録を見に来る人が一人いる間）に記録する。
   ＊本物の ntfy・gist は叩かない（偽の送り手）。合言葉は走りごとの乱数で、記録には書かない。
   ＊出る物：reports/w625-gate-<刻>.md（途中でも書く）。 */
'use strict';
const crypto = require('crypto'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), http = require('http'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..');
const KITSRC = path.join(ROOT, 'phone-gate-kit');
const M = require(path.join(KITSRC, 'lib', 'mascot.js'));
const UNIT_ONLY = process.argv.includes('--unit');
const T0 = Date.now();
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1-$2');
const OUT = path.join(ROOT, 'reports', 'w625-gate-' + stamp + '.md');
const SECRETS = new Set();
const mask = s => { let t = String(s == null ? '' : s); for (const x of SECRETS) t = t.split(x).join('【伏せ】'); return t.replace(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g, '【伏せ：番地】'); };
const sec = () => Math.round((Date.now() - T0) / 1000);
const wait = ms => new Promise(r => setTimeout(r, ms));
const rows = [], notes = [], facts = [];
function say(m) { const l = '[' + sec() + '秒] ' + mask(m); notes.push(l); console.log(l); }
function rec(name, ok, detail) { rows.push({ name, ok, detail: detail || '' }); say((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '：' + detail : '')); flush(); }
function fact(k, v) { facts.push([k, v]); say('記録 ' + k + '＝' + v); flush(); }
function flush() {
  if (UNIT_ONLY) return;
  const ng = rows.filter(r => !r.ok).length;
  const L = ['# 枠 625〜627：受け口の側（マスコットの目録・三択・無音 m4a）の確かめ', '',
    '- 時刻：' + new Date().toISOString() + '（始めから ' + sec() + '秒）・機械：' + os.platform() + ' ' + os.release() + '・node ' + process.version,
    '- 本物の ntfy・gist は叩いていない（偽の送り手）。切れは小さな偽の ts（目録の動きだけ見る）。合言葉・番地は伏せた。',
    '- 結果：' + (rows.length ? (ng ? 'FAIL ' + ng + ' 件' : '全て PASS') + '（' + rows.length + ' 件）' : '（まだ）'), '',
    '## 通った所・通らなかった所', '', '| | 項目 | 中身 |', '|---|---|---|'];
  rows.forEach(r => L.push('| ' + (r.ok ? 'PASS' : '**FAIL**') + ' | ' + mask(r.name).replace(/\|/g, '／') + ' | ' + mask(r.detail).replace(/\|/g, '／').replace(/\n/g, ' ') + ' |'));
  L.push('', '## 記録（合否に数えない数）', '', '| 項目 | 値 |', '|---|---|'); facts.forEach(f => L.push('| ' + f[0] + ' | ' + mask(f[1]).replace(/\|/g, '／') + ' |'));
  L.push('', '## 経過', '', '```'); notes.slice(-150).forEach(n => L.push(mask(n))); L.push('```', '');
  try { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, L.join('\n')); } catch (e) { }
}
const rd = f => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return ''; } };
async function until(fn, ms, every) { const t = Date.now(); while (Date.now() - t < ms) { let v; try { v = await fn(); } catch (e) { v = null; } if (v) return v; await wait(every || 500); } return null; }
// m4a の長さ（mdhd の timescale と duration）
function m4aSec(b) { const i = b.indexOf('mdhd'); if (i < 0) return -1; const ts = b.readUInt32BE(i + 16), du = b.readUInt32BE(i + 20); return du / ts; }
const hdr = (txt, k) => { const m = new RegExp('^' + k + ':(.*)$', 'm').exec(txt); return m ? m[1].trim() : ''; };
const segLines = txt => txt.split('\n').filter(l => /\.ts\?n=/.test(l));

// ---- 一：単体（目録・無音 m4a・道） ----
async function units() {
  let t = 1e9; const L = new M.Live({ now: () => t });
  const a = L.playlist(t);
  rec('単体：目録の頭は 目標 1 秒・窓は ' + M.WINDOW + ' 切れ・切れごとに DISCONTINUITY', /#EXT-X-TARGETDURATION:1\n/.test(a) && segLines(a).length === M.WINDOW && (a.match(/#EXT-X-DISCONTINUITY\n/g) || []).length === M.WINDOW && /#EXTINF:1\.000,/.test(a), '切れ ' + segLines(a).length);
  const seq0 = +hdr(a, '#EXT-X-MEDIA-SEQUENCE');
  t += 3000; const b = L.playlist(t);
  rec('単体：3 秒たつと MEDIA-SEQUENCE が 3 進み、DISCONTINUITY-SEQUENCE も同じだけ進む', +hdr(b, '#EXT-X-MEDIA-SEQUENCE') === seq0 + 3 && +hdr(b, '#EXT-X-DISCONTINUITY-SEQUENCE') === seq0 + 3, hdr(b, '#EXT-X-MEDIA-SEQUENCE') + '／' + hdr(b, '#EXT-X-DISCONTINUITY-SEQUENCE'));
  L.setState('seme', t); t += 1000;
  const c = segLines(L.playlist(t)).map(x => x.split('.ts')[0].replace(/-\d$/, ''));
  rec('単体：判定の後の切れから seme（その前は matsu のまま）', c[c.length - 1] === 'seme' && c[0] === 'matsu' && c.indexOf('seme') > 0, c.join(' '));
  t += 600000; const d = segLines(L.playlist(t)).map(x => x.split('.ts')[0].replace(/-\d$/, ''));
  rec('単体：見る人が途絶えた後は窓を今の状態で満たし直す（番号は続く）', d.every(x => x === 'seme') && +hdr(L.playlist(t), '#EXT-X-MEDIA-SEQUENCE') > seq0 + 3, d.join(' '));
  rec('単体：判定→状態（attack→seme・defend→mamori・他→matsu）', M.verdictToState('attack') === 'seme' && M.verdictToState('defend') === 'mamori' && M.verdictToState(null) === 'matsu' && M.verdictToState('x') === 'matsu', '');
  const sil = M.silentM4a(), sd = m4aSec(sil);
  rec('単体：無音の m4a が組める（ftyp・0.5 秒・1KB 未満）', sil.slice(4, 8).toString() === 'ftyp' && sd > 0.4 && sd < 1.0 && sil.length < 1024, sil.length + 'B・' + sd.toFixed(3) + '秒');
  fact('無音 m4a', sil.length + 'B・' + sd.toFixed(3) + '秒（' + M.SILENT_FRAMES + ' フレーム）');
  if (!UNIT_ONLY) {
    const f = path.join(os.tmpdir(), 'koushu-w625-sil-' + process.pid + '.m4a'); fs.writeFileSync(f, sil);
    const r = cp.spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-f', 'null', '-'], { encoding: 'utf8', timeout: 60000, windowsHide: true });   // 0.5 秒の読み戻しだけ（重くない）
    if (r.error) say('参考（合否に数えない）：ffmpeg が無いので無音 m4a の読み戻しは飛ばした'); else rec('単体：無音 m4a を ffmpeg が読める（誤りなし）', r.status === 0 && !String(r.stderr).trim(), r.status + '・' + String(r.stderr).trim().slice(0, 100));
    fs.rmSync(f, { force: true });
  }
  // 道（偽の要求で）
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w625-u-')), dir = path.join(tmp, 'mascot'); fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'seme-0.ts'), Buffer.from([0x47, 1, 2, 3]));
  const live = new M.Live(), route = M.makeRoute({ live, dir, modeFile: path.join(tmp, 'mode.txt') });
  const srv = http.createServer((q, res) => { if (!route(q, res, q.url.split('?')[0])) { res.writeHead(418); res.end(); } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const g = async (p, o) => { const r = await fetch(base + p, o); return { s: r.status, t: await r.text(), r }; };
  rec('単体の道：既定は「声だけ」・目録は 404', (await g('/mascot/mode')).t === 'voice' && (await g('/mascot/live.m3u8')).s === 404, M.DEFAULT_MODE);
  rec('単体の道：ヘッダ無しの POST は断り、正しい字だけ受けて控える', (await g('/mascot/mode', { method: 'POST', body: 'both' })).s === 403 && (await g('/mascot/mode', { method: 'POST', headers: { 'X-Mascot': '1' }, body: 'zzz' })).s === 400 && (await g('/mascot/mode', { method: 'POST', headers: { 'X-Mascot': '1' }, body: 'both' })).t === 'both' && rd(path.join(tmp, 'mode.txt')) === 'both', '');
  const pl = await g('/mascot/live.m3u8');
  rec('単体の道：「声＋マスコット」で目録が返る（型は mpegurl）', pl.s === 200 && /mpegurl/.test(pl.r.headers.get('content-type')) && /^#EXTM3U/.test(pl.t), '');
  const sg = await fetch(base + '/mascot/seme-0.ts?n=1');
  rec('単体の道：切れが返り、無い切れ・並びの違う名は 404', sg.status === 200 && sg.headers.get('content-type') === 'video/mp2t' && (await fetch(base + '/mascot/seme-1.ts')).status === 404 && (await fetch(base + '/mascot/..%2Fx.ts')).status === 404 && (await fetch(base + '/mascot/seme-9.ts')).status === 404, '');
  const pg = await g('/mascot');
  rec('単体の道：頁に三択と「小窓にする」があり、合言葉の欄も判定の中身も無い', pg.s === 200 && /小窓にする/.test(pg.t) && /声＋マスコット/.test(pg.t) && /マスコットだけ/.test(pg.t) && /声だけ/.test(pg.t) && !/X-Key|key=|合言葉/i.test(pg.t), pg.t.length + 'B');
  // 枠 632：小窓の大きさ（単体・再起動しても残る）
  for (const z of ['m', 's']) { fs.mkdirSync(path.join(dir, z), { recursive: true }); fs.writeFileSync(path.join(dir, z, 'seme-0.ts'), Buffer.from([0x47, 9, z === 'm' ? 1 : 2, 3])); }
  const zp = async (b) => (await g('/mascot/size', { method: 'POST', headers: { 'X-Mascot': '1' }, body: b }));
  rec('単体の道 632：大きさの既定は l・ヘッダ無しは 403・知らない字は 400・正しい字は data/ の控えに残る', (await g('/mascot/size')).t === 'l' && (await g('/mascot/size', { method: 'POST', body: 'm' })).s === 403 && (await zp('x')).s === 400 && (await zp('s')).t === 's' && rd(path.join(tmp, 'mascot-size.txt')) === 's', '');
  const route2 = M.makeRoute({ live: new M.Live(), dir, modeFile: path.join(tmp, 'mode.txt') });
  rec('単体の道 632：作り直しても大きさ（s）が残っている', route2.size() === 's' && route2.mode() === 'both', route2.size());
  const sg2 = await fetch(base + '/mascot/s/seme-0.ts'), sg3 = await fetch(base + '/mascot/m/seme-0.ts'), sg4 = await fetch(base + '/mascot/x/seme-0.ts');
  rec('単体の道 632：m/・s/ の切れが返り、並びの違う道は 404', sg2.status === 200 && sg3.status === 200 && (await sg2.arrayBuffer()).byteLength === 4 && sg4.status === 404, '');
  srv.close(); fs.rmSync(tmp, { recursive: true, force: true });
}

// ---- 試し用の画像（読める牌の無い画面） ----
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; })();
function blankPng(w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h, 60); for (let y = 0; y < h; y++) raw[y * (w * 3 + 1)] = 0;
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t, 'latin1'), d]); const c = Buffer.alloc(4); c.writeUInt32BE(CRC(td)); return Buffer.concat([len, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
// ---- 受け口（と判定の窓の子）の CPU 時間・メモリ ----
function procStat(pid) {
  if (process.platform === 'win32') {
    const ps = "$a=Get-CimInstance Win32_Process;$ids=@(" + pid + ");do{$n=@($a|Where-Object{$ids -contains $_.ParentProcessId -and $ids -notcontains $_.ProcessId}|ForEach-Object{$_.ProcessId});$ids+=$n}while($n.Count);$s=@($a|Where-Object{$ids -contains $_.ProcessId});$cpu=0;foreach($x in $s){$cpu+=[double]$x.UserModeTime+[double]$x.KernelModeTime};$m=($s|Measure-Object -Property WorkingSetSize -Sum).Sum;Write-Output ('{0} {1} {2}' -f ($cpu/1e7),($m/1MB),$s.Count)";
    const r = cp.spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { encoding: 'utf8', timeout: 60000, windowsHide: true });
    const m = /([0-9.]+) ([0-9.]+) (\d+)/.exec(String(r.stdout)); return m ? { cpu: +m[1], mb: +m[2], n: +m[3] } : null;
  }
  const r = cp.spawnSync('ps', ['-eo', 'pid=,ppid=,times=,rss='], { encoding: 'utf8', timeout: 30000 });
  const rows2 = String(r.stdout).trim().split('\n').map(l => l.trim().split(/\s+/).map(Number)), ids = new Set([pid]);
  let grew = true; while (grew) { grew = false; for (const x of rows2) if (ids.has(x[1]) && !ids.has(x[0])) { ids.add(x[0]); grew = true; } }
  const s = rows2.filter(x => ids.has(x[0])); return { cpu: s.reduce((a, x) => a + x[2], 0), mb: s.reduce((a, x) => a + x[3], 0) / 1024, n: s.length };
}

// ---- 二：受け口を起こして通す ----
async function main() {
  await units();
  if (UNIT_ONLY) return;
  if (+process.versions.node.split('.')[0] < 22) { rec('受け口は Node 22 以上で起こす（この runner は ' + process.version + '）', false, 'runner に Node 22 を入れてください（actions/setup-node）'); return; }
  const KIT = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w625-kit-'));
  fs.cpSync(KITSRC, KIT, { recursive: true, filter: s => { const b = path.basename(s); return !(b === 'data' || b === 'node' || b === 'node-dist' || b === 'cloudflared.exe' || b === 'config.json' || b === 'mascot'); } });
  const MD = path.join(KIT, 'mascot'); fs.mkdirSync(MD);
  const fakeTs = {};
  for (const st of M.STATES) for (let i = 0; i < M.NSEG; i++) { const b = Buffer.alloc(188 * 4, 0xff); b[0] = 0x47; b.write(st + '-' + i, 8, 'latin1'); fakeTs[st + '-' + i + '.ts'] = b; fs.writeFileSync(path.join(MD, st + '-' + i + '.ts'), b); }
  const key = Array.from({ length: 24 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
  SECRETS.add(key); console.log('::add-mask::' + key);
  let lastBody = ''; const posts = [];
  const fn = http.createServer((q, r) => { const ps = []; q.on('data', d => ps.push(d)); q.on('end', () => { if (q.method === 'POST') { lastBody = Buffer.concat(ps).toString('utf8'); posts.push(lastBody); } r.writeHead(200, { 'Content-Type': 'text/plain' }); r.end(q.method === 'GET' ? lastBody : 'ok'); }); });
  await new Promise(r => fn.listen(0, '127.0.0.1', r));
  const PA = 18749, PB = 18751, PC = 18752, base = 'http://127.0.0.1:' + PB;
  const env = Object.assign({}, process.env, { PHONE_GATE_KEY: key, PHONE_GATE_FAKE_TUNNEL: 'https://fake-w625.trycloudflare.com', PHONE_GATE_NTFY_BASE: 'http://127.0.0.1:' + fn.address().port, PHONE_GATE_AUTOSTART: 'n', PHONE_GATE_NOPAUSE: '1' });
  for (const k of Object.keys(env)) if (/^(GITHUB_TOKEN|GH_TOKEN|PHONE_GATE_GITHUB_TOKEN)$/i.test(k)) delete env[k];
  const fd = fs.openSync(path.join(os.tmpdir(), 'koushu-w625-out-' + process.pid + '.txt'), 'w');
  const NTOPIC = 'w630-' + crypto.randomBytes(12).toString('hex'); fs.mkdirSync(path.join(KIT, 'data'), { recursive: true }); fs.writeFileSync(path.join(KIT, 'data', 'notify-topic.txt'), NTOPIC); SECRETS.add(NTOPIC);   // 枠 630：使う人の知らせの題（偽の ntfy へ）
  const gate = cp.spawn(process.execPath, [path.join(KIT, 'phone-gate.js'), '--ports=' + PA + ',' + PB + ',' + PC], { cwd: KIT, env, stdio: ['ignore', fd, fd], windowsHide: true });
  const logF = path.join(KIT, 'data', 'gate.log');
  const stop = async () => { try { fs.writeFileSync(path.join(KIT, 'data', 'stop.txt'), 'stop'); } catch (e) { } const ok = await until(() => gate.exitCode !== null, 60000, 500); if (!ok) cp.spawnSync(process.platform === 'win32' ? 'taskkill' : 'kill', process.platform === 'win32' ? ['/PID', String(gate.pid), '/T', '/F'] : ['-9', String(gate.pid)]); return !!ok; };
  try {
    const up = await until(() => /受け口を開けた/.test(rd(logF)), 240000, 1000);
    rec('受け口が起きた（判定の窓の用意まで）', !!up, up ? '' : mask(rd(logF)).split('\n').slice(-5).join(' / '));
    if (!up) return;
    const g = async (p, o) => { const r = await fetch(base + p, Object.assign({ signal: AbortSignal.timeout(30000) }, o || {})); const b = Buffer.from(await r.arrayBuffer()); return { s: r.status, b, t: b.toString('utf8'), r }; };
    const setMode = m => g('/mascot/mode', { method: 'POST', headers: { 'X-Mascot': '1' }, body: m });
    // ---- 枠 630：番地が開いたら、使う人の知らせへ /mascot の URL が一度送られる ----
    const sent = await until(() => /マスコットの頁の URL を知らせへ送った/.test(rd(logF)), 20000, 500);
    const nj = posts.map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(x => x && x.topic === NTOPIC);
    rec('630：番地が開くと、使う人の知らせへ /mascot の URL が送られる（JSON・click も同じ・一度だけ）', !!sent && nj.length === 1 && nj[0].click === 'https://fake-w625.trycloudflare.com/mascot' && nj[0].message === nj[0].click, '送った数 ' + nj.length);
    rec('630：受け口の記録に知らせの題が書かれていない', !rd(logF).includes(NTOPIC), '');
    const pg = await g('/mascot');
    rec('630：頁の video に標準の操作（controls・playsinline）があり、上に二行の手順がある', /<video[^>]*playsinline[^>]*controls/.test(pg.t) && /小窓の印/.test(pg.t) && /全画面/.test(pg.t), '');
    rec('630：小窓の釦の失敗の口は X-Mascot の頭が無いと断る', (await g('/mascot/log', { method: 'POST', body: 'x' })).s === 403, '');
    const lg = await g('/mascot/log', { method: 'POST', headers: { 'X-Mascot': '1' }, body: '例外 NotSupportedError' });
    rec('630：小窓の釦が効かなかった時の一言が受け口の記録に残る', lg.s === 200 && await until(() => /小窓の釦が効かなかった：例外 NotSupportedError/.test(rd(logF)), 5000, 200), '');
    rec('/mascot が開く（video・三択・小窓の釦。合言葉は入っていない）', pg.s === 200 && /<video/.test(pg.t) && /小窓にする/.test(pg.t) && !pg.t.includes(key), pg.b.length + 'B');
    const m0 = await g('/mascot/mode');
    rec('三択の既定は「声だけ」で、その時は目録も切れも流さない（404）', m0.t === 'voice' && (await g('/mascot/live.m3u8')).s === 404 && (await g('/mascot/seme-0.ts')).s === 404, '既定＝' + m0.t);
    // ---- 見に来る人が一人いる間の CPU とメモリ（始め→60秒後） ----
    const st0 = procStat(gate.pid), tStart = Date.now();
    rec('三択を「声＋マスコット」にする', (await setMode('both')).t === 'both' && rd(path.join(KIT, 'data', 'mascot-mode.txt')) === 'both', '');
    let viewer = true; const seen = []; let segOk = 0, segBad = 0;
    const poller = (async () => { while (viewer) { try { const p = await g('/mascot/live.m3u8'); if (p.s === 200) { seen.push({ at: Date.now(), seq: +hdr(p.t, '#EXT-X-MEDIA-SEQUENCE'), dseq: +hdr(p.t, '#EXT-X-DISCONTINUITY-SEQUENCE'), lines: segLines(p.t), txt: p.t }); const last = segLines(p.t).pop(); if (last) { const nm = last.split('?')[0], s = await g('/mascot/' + nm); if (s.s === 200 && s.b.equals(fakeTs[nm])) segOk++; else segBad++; } } } catch (e) { } await wait(1000); } })();
    await wait(6500);
    const seqs = seen.map(x => x.seq), mono = seqs.every((x, i) => i === 0 || x >= seqs[i - 1]);
    rec('目録が MEDIA-SEQUENCE を進めながら 1秒ごとに切れを足す（6.5 秒で 5 以上進む・戻らない）', seen.length >= 4 && mono && seqs[seqs.length - 1] - seqs[0] >= 5, '見た ' + seen.length + ' 回・' + seqs[0] + '→' + seqs[seqs.length - 1]);
    rec('目録の約束：目標 1・窓 ' + M.WINDOW + ' 切れ・切れの前に DISCONTINUITY・DISCONTINUITY-SEQUENCE が MEDIA-SEQUENCE と同じに進む', seen.every(x => /#EXT-X-TARGETDURATION:1\n/.test(x.txt) && x.lines.length === M.WINDOW && x.dseq === x.seq && (x.txt.match(/#EXT-X-DISCONTINUITY\n/g) || []).length === M.WINDOW), '');
    rec('目録の最新の切れが取れ、中身は置いた切れと同じ（' + segOk + ' 回）', segOk >= 4 && segBad === 0, 'ok ' + segOk + '・ng ' + segBad);
    // ---- 枠 632：小窓の大きさ（大・中・小）。選び→目録が返る→目録が指す切れが 200→data/ に控えが残る ----
    {
      const pgz = await g('/mascot');
      rec('632：頁に「小窓の大きさ」の大・中・小と、替えたら小窓を押し直す一行の字がある', /小窓の大きさ/.test(pgz.t) && /data-z/.test(pgz.t) && /Z=\{l:"大",m:"中",s:"小"\}/.test(pgz.t) && /小窓を一度閉じて/.test(pgz.t) && /小窓にする/.test(pgz.t), '');
      rec('632：大きさの既定は大（l）', (await g('/mascot/size')).t === 'l', '');
      rec('632：大きさの書き替えは X-Mascot の頭が無いと 403・知らない字は 400で据え置き', (await g('/mascot/size', { method: 'POST', body: 'm' })).s === 403 && (await g('/mascot/size', { method: 'POST', headers: { 'X-Mascot': '1' }, body: 'zzz' })).s === 400 && (await g('/mascot/size')).t === 'l', '');
      const szSrc = { m: path.join(KITSRC, 'mascot', 'm'), s: path.join(KITSRC, 'mascot', 's') }, szFile = path.join(KIT, 'data', 'mascot-size.txt'), szFake = {};
      for (const z of ['m', 's']) {   // 雲のリポジトリにある切れを使う。無ければ小さな偽の切れ（目録と道だけ見る）
        fs.mkdirSync(path.join(MD, z), { recursive: true });
        for (const st of M.STATES) for (let i = 0; i < M.NSEG; i++) { const nm = st + '-' + i + '.ts', src = path.join(szSrc[z], nm); let b; try { b = fs.readFileSync(src); } catch (e) { b = Buffer.alloc(188 * 4, 0xfe); b[0] = 0x47; b.write(z + nm, 8, 'latin1'); } szFake[z + '/' + nm] = b; fs.writeFileSync(path.join(MD, z, nm), b); }
      }
      fact('632：中・小の切れ', ['m', 's'].map(z => z + '＝' + (fs.existsSync(szSrc[z]) ? 'リポジトリの切れ ' + fs.readdirSync(szSrc[z]).length + ' 個' : 'リポジトリに無く偽の切れ')).join('・'));
      for (const z of ['l', 'm', 's']) {
        const label = { l: '大', m: '中', s: '小' }[z], pre = z === 'l' ? '' : z + '/';
        const r = await g('/mascot/size', { method: 'POST', headers: { 'X-Mascot': '1' }, body: z });
        rec('632 ' + label + '：選ぶと ' + z + ' が返り、data/mascot-size.txt に控えが残る', r.s === 200 && r.t === z && (await g('/mascot/size')).t === z && rd(szFile) === z, '控え＝' + rd(szFile));
        const p = await g('/mascot/live.m3u8'), ls = segLines(p.t);
        rec('632 ' + label + '：目録が返り、全ての切れが ' + (pre || '大（頭に m/・s/ なし）') + ' を指す', p.s === 200 && ls.length === M.WINDOW && ls.every(l => z === 'l' ? !/^[ms]\//.test(l) : l.indexOf(pre) === 0), ls.slice(-1)[0]);
        const nm = (ls.pop() || '').split('?')[0], s = await g('/mascot/' + nm);
        const want = z === 'l' ? fakeTs[nm] : szFake[nm];
        rec('632 ' + label + '：目録が指す切れ ' + nm + ' が 200・video/mp2t で、置いた切れと同じ中身', s.s === 200 && s.r.headers.get('content-type') === 'video/mp2t' && !!want && s.b.equals(want), s.s + '・' + s.b.length + 'B');
      }
      fs.rmSync(path.join(MD, 's'), { recursive: true, force: true });   // 小の切れが無い時は大へ戻す（落ちない）
      const pf = await g('/mascot/live.m3u8'), lf = segLines(pf.t), nf = (lf.pop() || '').split('?')[0], sf = await g('/mascot/' + nf), sf2 = await g('/mascot/s/seme-0.ts');
      rec('632 小の切れが無い時：目録は大の切れを指し（落ちない）、s/ を直に求めても大の切れが返る', pf.s === 200 && lf.every(l => !/^[ms]\//.test(l)) && sf.s === 200 && sf2.s === 200 && sf2.b.equals(fakeTs['seme-0.ts']), nf);
      await g('/mascot/size', { method: 'POST', headers: { 'X-Mascot': '1' }, body: 'm' });
      rec('632 控えは受け口を作り直さなくても残る形（再起動は単体の道で見る）', rd(szFile) === 'm', '');
      await g('/mascot/size', { method: 'POST', headers: { 'X-Mascot': '1' }, body: 'l' });
    }
    // ---- 作り画面を POST（マスコットだけ） ----
    const { makeScreen } = require('./w620-screen.js'); const scr = makeScreen(KITSRC);
    await setMode('mascot');
    const post = async (body, ct) => { const t0 = Date.now(); const r = await fetch(base + '/', { method: 'POST', headers: { 'X-Key': key, 'Content-Type': ct || 'image/png' }, body, signal: AbortSignal.timeout(70000) }); const b = Buffer.from(await r.arrayBuffer()); return { s: r.status, type: r.headers.get('content-type'), b, ms: Date.now() - t0, t0 }; };
    let tPost = Date.now(); const r1 = await post(scr.png);
    const sil = r1.s === 200 && r1.type === 'audio/mp4' && r1.b.slice(4, 8).toString() === 'ftyp' && r1.b.length < 1024 && m4aSec(r1.b) < 1.0;
    rec('マスコットだけ：作り画面の判定に、無音で短い m4a が返る', sil, '状態 ' + r1.s + '・' + r1.type + '・' + r1.b.length + 'B・' + m4aSec(r1.b).toFixed(3) + '秒・' + r1.ms + 'ms');
    fact('無音 m4a（実際に返った物）', r1.b.length + 'B・' + m4aSec(r1.b).toFixed(3) + '秒');
    const verdict = (/判定：(attack|defend)/.exec(rd(logF)) || [])[1], want = verdict === 'attack' ? 'seme' : verdict === 'defend' ? 'mamori' : '';
    // 返った後の最初の目録：最後の切れが want か。押してから替わるまでを実測
    let tSwitch = 0, first = null;
    for (let k = 0; k < 40 && !tSwitch; k++) { const p = await g('/mascot/live.m3u8'); const last = (segLines(p.t).pop() || ''); if (new RegExp('^' + want + '-').test(last)) { tSwitch = Date.now(); first = p; } else await wait(250); }
    rec('判定が出たら次の切れから替わる（判定＝' + verdict + ' → ' + want + '）', !!want && !!tSwitch, tSwitch ? '返事から ' + (tSwitch - (tPost + r1.ms)) + 'ms 後の目録に ' + want + ' の切れ・POST の頭からは ' + (tSwitch - tPost) + 'ms' : '替わらない');
    if (tSwitch) fact('押してから目録が替わるまで（返事の後・POST の頭から）', (tSwitch - (tPost + r1.ms)) + 'ms・' + (tSwitch - tPost) + 'ms（判定そのものの時間を含む）');
    const swSeg = first ? segLines(first.t).filter(l => new RegExp('^' + want + '-').test(l)) : [];
    rec('替わる前の切れは元の matsu のまま（途中で書き替えない）', first && segLines(first.t)[0].startsWith('matsu-'), '');
    // 読めない画面：マスコットだけでも訳の声
    tPost = Date.now(); const r2 = await post(blankPng(900, 420));
    rec('マスコットだけでも、読めない画面には訳の声（無音でない・1 秒を越える音）が返る', r2.s === 200 && r2.type === 'audio/mp4' && r2.b.length > 3 * r1.b.length && m4aSec(r2.b) > 1.0, '状態 ' + r2.s + '・' + r2.type + '・' + r2.b.length + 'B・' + m4aSec(r2.b).toFixed(2) + '秒');
    const back = await until(async () => { const p = await g('/mascot/live.m3u8'); return /^matsu-/.test(segLines(p.t).pop() || ''); }, 6000, 300);
    rec('読めなかった時は次の切れから matsu に戻る', !!back, '');
    // 「声＋マスコット」：声が返り、状態が替わる
    await setMode('both'); const r3 = await post(scr.png);
    rec('声＋マスコット：声（無音でない m4a）が返り、状態が替わる', r3.s === 200 && r3.type === 'audio/mp4' && r3.b.length > 5000 && m4aSec(r3.b) > 2, '状態 ' + r3.s + '・' + r3.b.length + 'B・' + m4aSec(r3.b).toFixed(1) + '秒・' + r3.ms + 'ms');
    const sw3 = await until(async () => { const p = await g('/mascot/live.m3u8'); return new RegExp('^' + want + '-').test(segLines(p.t).pop() || ''); }, 6000, 300);
    rec('声＋マスコットで判定の後、目録が ' + want + ' に替わる', !!sw3, '');
    // 声だけに戻す
    await setMode('voice');
    rec('「声だけ」に戻すと目録が 404（止まる）', (await g('/mascot/live.m3u8')).s === 404, '');
    await setMode('both');
    // 60 秒たつまで見に来る人を続けて、CPU とメモリを取る
    const left = 60000 - (Date.now() - tStart); if (left > 0) await wait(left);
    const st1 = procStat(gate.pid), dt = (Date.now() - tStart) / 1000;
    viewer = false; await poller;
    if (st0 && st1) { fact('受け口（と判定の窓の子 ' + st1.n + ' 本）のメモリ', st0.mb.toFixed(0) + 'MB → ' + st1.mb.toFixed(0) + 'MB（始め→' + Math.round(dt) + '秒後）'); fact('受け口（と子）の CPU 時間', st0.cpu.toFixed(1) + '秒 → ' + st1.cpu.toFixed(1) + '秒（増え ' + (st1.cpu - st0.cpu).toFixed(1) + '秒＝この間の平均 ' + ((st1.cpu - st0.cpu) / dt * 100).toFixed(1) + '% 1コア・判定 3 回と見に来る人 1 人を含む）'); } else say('CPU・メモリが取れなかった');
    rec('CPU 時間とメモリを始めと 60秒後に記録した', !!(st0 && st1), '');
    rec('受け口の記録（gate.log）に合言葉が書かれていない', !rd(logF).includes(key), '');
  } finally {
    const clean = await stop(); say('受け口は自分で終わった＝' + clean);
    try { say('gate.log の尻：\n' + mask(rd(logF)).split('\n').slice(-12).join('\n')); } catch (e) { }
    fn.close(); fs.rmSync(KIT, { recursive: true, force: true });
  }
}

(async () => {
  try { await main(); }
  catch (e) { rec('台本が落ちた', false, String(e && e.stack || e).split('\n').slice(0, 4).join(' / ')); }
  finally { flush(); if (UNIT_ONLY) console.log(rows.map(r => (r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.ok ? '' : '：' + r.detail)).join('\n')); process.exit(rows.some(r => !r.ok) ? 1 : 0); }
})();
