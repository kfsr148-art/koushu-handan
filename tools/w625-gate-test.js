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
const picKeyOf = k => crypto.createHmac('sha256', k).update('mascot-pic').digest('hex').slice(0, 32);   // 枠 655 の取り決め 1
const segLines = txt =>txt.split('\n').filter(l => /\.ts\?n=/.test(l));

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
  rec('単体：判定の後の切れはシャッター（判定中）から（その前は準備中のまま・679）', c[c.length - 1] === 'shut-from-junbi' && c[0] === 'junbi', c.join(' '));
  t += 600000; const d = segLines(L.playlist(t)).map(x => x.split('.ts')[0].replace(/-\d$/, ''));
  rec('単体：見る人が途絶えた後は窓を今の状態で満たし直す（答えの流れが済んだ後なので準備中・番号は続く）', d.every(x => x === 'junbi') && +hdr(L.playlist(t), '#EXT-X-MEDIA-SEQUENCE') > seq0 + 3, d.join(' '));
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
  rec('単体の道：頁に三択と「小窓にする」があり、合言葉の欄も判定の中身も無い', pg.s === 200 && /押して画面の上に浮かせる/.test(pg.t) && /声＋マスコット/.test(pg.t) && /マスコットだけ/.test(pg.t) && /声だけ/.test(pg.t) && !/X-Key|key=|合言葉/i.test(pg.t) && !/data-m/.test(pg.t) && /本体の ⚙️ 設定（麻雀の助言）から/.test(pg.t), pg.t.length + 'B');
  // ---- 枠 638：本体の設定から受ける知らせ方（署名・古い t・自分の返し）の単体。受け口は立てない（偽の ntfy は手元の一つの http） ----
  const NT = require(path.join(KITSRC, 'lib', 'addr-ntfy.js'));
  const hk = 'k'.repeat(24), sig0 = (m, tt) => crypto.createHmac('sha256', Buffer.from(hk, 'utf8')).update(Buffer.from(m + '|' + String(tt), 'utf8')).digest('hex');
  rec('638 単体：署名の式（HMAC-SHA256・鍵＝合言葉・字＝mode|t）と一致し、小文字16進・違う物は不一致', NT.signMode(hk, 'mascot', 1234) === sig0('mascot', 1234) && /^[0-9a-f]{64}$/.test(NT.signMode(hk, 'mascot', 1234)) && NT.sigOk(hk, 'mascot', 1234, sig0('mascot', 1234)) && !NT.sigOk(hk, 'voice', 1234, sig0('mascot', 1234)) && !NT.sigOk(hk, 'mascot', 1235, sig0('mascot', 1234)) && !NT.sigOk('z'.repeat(24), 'mascot', 1234, sig0('mascot', 1234)) && !NT.sigOk(hk, 'mascot', 1234, sig0('mascot', 1234).toUpperCase()) && !NT.sigOk(hk, 'mascot', 1234, 'ab') && !NT.sigOk(hk, 'mascot', 1234, undefined), '');
  // 枠 642：本体の modeFromSwitches・modeMark を写し、四通りの印が「麻雀助言の知らせ方:both」…「:none」になる。本体は印をクリップボードへ書くだけ（modeSend・modeKeyParse・modeBoxBuild・貼る欄は無い）
  try {
    const app = fs.readFileSync(path.join(ROOT, 'koushu-handan.html'), 'utf8');
    const lineOf = nm => (app.match(new RegExp('function ' + nm + '\\([^)]*\\)\\s*\\{[^\\n]*\\}')) || [''])[0];
    // 枠 655（v1602）：二つの入切は「声：ON／OFF」一つになった（modeFromSwitches は無い）。声を押すと ON→mascot・OFF→both の印を書く
    const lm = lineOf('modeMark'), lv = lineOf('voiceOn');
    const fn = (lm && lv) ? new Function(lm + '\n' + lv + '\nreturn { modeMark, voiceOn };')() : null;
    const nextOf = b => fn.voiceOn(b) ? 'mascot' : 'both', got = [];
    let allOk = !!fn && /next = voiceOn\(before\) \? 'mascot' : 'both'/.test(app);
    for (const [before, want] of [['both', 'mascot'], ['voice', 'mascot'], ['mascot', 'both'], ['none', 'both']]) { const mk = fn ? fn.modeMark(nextOf(before)) : ''; const ok = mk === '麻雀助言の知らせ方:' + want && NT.MODE_VALUES.includes(want); got.push(before + '→' + mk + (ok ? '' : '×')); allOk = allOk && ok; }
    rec('655 単体：本体の「声」釦は ON（both・voice）で押すと「麻雀助言の知らせ方:mascot」、OFF（mascot・none）で押すと「:both」の印を書く', allOk, got.join(' '));
    rec('642 単体：本体に modeSend・modeKeyParse・modeBoxBuild・貼る欄の modeNtfyKey が無く、navigator.clipboard.writeText と modeMark を使う', !/modeSend|modeKeyParse|modeBoxBuild|modeNtfyKey/.test(app) && /navigator\.clipboard\.writeText/.test(app) && /modeMark\(/.test(app), '');
    // 枠 655（v1602）：声・マスコットの釦は ⚙️ の buttonRow から盤面の下（.value-col）の #gateVoiceBtn・#gateMascotBtn へ移った
    const vi = app.indexOf('<div class="value-col">'), vcol = vi >= 0 ? app.slice(vi, vi + 3000) : '';   // value-col の頭から 3000 字の中
    rec('655 単体：#gateVoiceBtn「声：…」と #gateMascotBtn「マスコット」が .value-col にあり、⚙️ の buttonRow に voiceBtn・mascotBtn が無い', /id="gateVoiceBtn"[^>]*>声：/.test(vcol) && /id="gateMascotBtn"[^>]*>マスコット</.test(vcol) && !/buttonRow\.appendChild\((voiceBtn|mascotBtn)\)/.test(app), '');
    rec('655 単体：判定の後に window.gatePicSend(a.verdict) を呼び、gatePicSend が /mascot/pic へ text/plain で送る', /window\.gatePicSend\(a\.verdict\)/.test(app) && /window\.gatePicSend\s*=\s*function/.test(app) && /\/mascot\/pic/.test(app) && /text\/plain/.test(app), '');
    // 枠 656（v1603）：standalone（ホーム画面から開いた本体）の時だけ x-safari-https: で開く
    const lg = (app.match(/function gateOpenUrl\(u, sa\)\{[^\n]*\}/) || [''])[0];
    let g656 = null; try { g656 = lg ? new Function(lg + '\nreturn gateOpenUrl;')() : null; } catch (e) { g656 = null; }
    const u656 = 'https://abc-def.trycloudflare.com/mascot', s1 = g656 ? g656(u656, true) : '', s0 = g656 ? g656(u656, false) : '';
    rec('671 単体：standalone は x-safari-https: で番地/mascot?from=app（656 の形に戻す）・standalone でない時は https のまま', !!g656 && s1 === u656.replace(/^https:/, 'x-safari-https:') + '?from=app' && s0 === u656, (lg ? '' : '字面が無い・') + s1 + '／' + s0);
    rec('656 単体：本体に matchMedia(\'(display-mode: standalone)\') と navigator.standalone の両方がある', /matchMedia\(\s*['"]\(display-mode: standalone\)['"]\s*\)/.test(app) && /navigator\.standalone/.test(app), '');
  } catch (e) { rec('642 単体：本体の二つの入切の印', false, String(e && e.message || e).slice(0, 150)); }
  const rp = []; const fnt = http.createServer((q, r) => { const ps = []; q.on('data', d => ps.push(d)); q.on('end', () => { rp.push(q.url + ' ' + Buffer.concat(ps).toString('utf8')); r.writeHead(200); r.end('ok'); }); });
  await new Promise(r => fnt.listen(0, '127.0.0.1', r));
  let cm = 'voice'; const mlog = [], tf = path.join(tmp, 'mode-t.txt');
  const W = new NT.ModeWatcher({ topic: 'T'.repeat(40), key: hk, base: 'http://127.0.0.1:' + fnt.address().port, getMode: () => cm, setMode: m => { cm = m; }, tFile: tf, log: m => mlog.push(m) });
  const feed = (m, tt, sg) => W.handle(JSON.stringify({ mode: m, t: tt, sig: sg === undefined ? sig0(m, tt) : sg }));
  await feed('mascot', 100); const a1 = cm;
  await feed('voice', 100); const a2 = cm;   // 同じ t は当てない
  await feed('voice', 50); const a3 = cm;    // 古い t
  await feed('voice', 101, sig0('both', 101)); const a4 = cm;   // 署名違い
  await feed('zzz', 102); const a5 = cm;     // 三つの外
  await W.handle(JSON.stringify({ state: 'both', t: 999 })); const a6 = cm;   // 自分の返し
  await feed('both', 103); const a7 = cm;
  rec('638 単体：正しい署名で当たり、同じ t・古い t・署名違い・三つの外・自分の返しは当てない', a1 === 'mascot' && a2 === 'mascot' && a3 === 'mascot' && a4 === 'mascot' && a5 === 'mascot' && a6 === 'mascot' && a7 === 'both', [a1, a2, a3, a4, a5, a6, a7].join(' '));
  const W2 = new NT.ModeWatcher({ topic: 'T'.repeat(40), key: hk, base: 'http://127.0.0.1:' + fnt.address().port, getMode: () => cm, setMode: m => { cm = m; }, tFile: tf, log: m => mlog.push(m) });
  await W2.handle(JSON.stringify({ mode: 'voice', t: 103, sig: sig0('voice', 103) })); const b1 = cm;
  rec('638 単体：前に当てた t を控えるので、起こし直しても古い送りを当て直さない', rd(tf) === '103' && W2.lastT === 103 && b1 === 'both', 'lastT ' + W2.lastT);
  const replies = rp.filter(x => /-mode /.test(x)).map(x => JSON.parse(x.slice(x.indexOf(' ') + 1)));
  rec('638 単体：当てるたびに {state,t}（sig なし）が <題>-mode へ置かれる', replies.length === 2 && replies[0].state === 'mascot' && replies[0].t === 100 && replies[1].state === 'both' && replies[1].t === 103 && replies.every(x => !('sig' in x)) && rp.every(x => x.startsWith('/' + 'T'.repeat(40) + '-mode ')), JSON.stringify(replies));
  rec('638 単体：記録に中身・合言葉・題が出ない', !mlog.join('\n').includes(hk) && !mlog.join('\n').includes('T'.repeat(40)) && mlog.some(x => /当てなかった/.test(x)), mlog.length + ' 行');
  rec('641 単体：MODES と MODE_VALUES に none がある（字は「声もマスコットも無し（文だけ）」・既定は voice）', M.MODES.includes('none') && NT.MODE_VALUES.includes('none') && M.MODE_LABEL.none === '声もマスコットも無し（文だけ）' && M.DEFAULT_MODE === 'voice' && M.MODES.length === 4 && NT.MODE_VALUES.length === 4, M.MODES.join(',') + '／' + NT.MODE_VALUES.join(','));
  { const t2 = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w641-')); const r2 = M.makeRoute({ live: new M.Live(), dir: t2, modeFile: path.join(t2, 'm.txt') });
    const s2 = http.createServer((q, res) => { if (!r2(q, res, q.url.split('?')[0])) { res.writeHead(418); res.end(); } }); await new Promise(r => s2.listen(0, '127.0.0.1', r)); const b2 = 'http://127.0.0.1:' + s2.address().port;
    const pn = await fetch(b2 + '/mascot/mode', { method: 'POST', headers: { 'X-Mascot': '1' }, body: 'none' });
    rec('641 単体の道：none を受けて控え、目録は 404・頁の今の値に字が出る', (await pn.text()) === 'none' && rd(path.join(t2, 'm.txt')) === 'none' && (await fetch(b2 + '/mascot/live.m3u8')).status === 404 && /声もマスコットも無し（文だけ）/.test(await (await fetch(b2 + '/mascot')).text()), '');
    s2.close(); fs.rmSync(t2, { recursive: true, force: true }); }
  // ---- 枠 655 単体：/mascot/pic（picKey・CORS はこの口だけ）を偽の要求で ----
  { const t3 = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w655-')), pk = picKeyOf('k'.repeat(24)), lv = new M.Live(), l3 = [];
    const r3 = M.makeRoute({ live: lv, dir: t3, modeFile: path.join(t3, 'm.txt'), picKey: pk, log: m => l3.push(m) });
    const s3 = http.createServer((q, res) => { if (!r3(q, res, q.url.split('?')[0])) { res.writeHead(418); res.end(); } }); await new Promise(r => s3.listen(0, '127.0.0.1', r)); const b3 = 'http://127.0.0.1:' + s3.address().port;
    const pp = async body => { const r = await fetch(b3 + '/mascot/pic', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body }); return { s: r.status, ac: r.headers.get('access-control-allow-origin') }; };
    const okD = await pp('defend|' + pk), st1 = lv.state, okA = await pp('attack|' + pk), st2 = lv.state, bad = await pp('defend|' + 'z'.repeat(32)), none = await pp('defend'), bv = await pp('loud|' + pk);
    const op = await fetch(b3 + '/mascot/pic', { method: 'OPTIONS' }), md = await fetch(b3 + '/mascot/mode');
    rec('655 単体の道：/mascot/pic は picKey で 200 と状態の替わり（defend→mamori・attack→seme）、picKey 違い・無しは 403、v 違いは 400、どの返事にも Access-Control-Allow-Origin: *', okD.s === 200 && st1 === 'mamori' && okA.s === 200 && st2 === 'seme' && bad.s === 403 && none.s === 403 && bv.s === 400 && [okD, okA, bad, none, bv].every(x => x.ac === '*'), [okD.s, st1, okA.s, st2, bad.s, none.s, bv.s].join(' '));
    rec('655 単体の道：OPTIONS /mascot/pic は 204・Allow-Origin * ・Allow-Methods POST・Allow-Headers Content-Type、/mascot/mode には CORS の頭書きが無い', op.status === 204 && op.headers.get('access-control-allow-origin') === '*' && /POST/.test(op.headers.get('access-control-allow-methods') || '') && /content-type/i.test(op.headers.get('access-control-allow-headers') || '') && !md.headers.get('access-control-allow-origin'), op.status + '');
    rec('655 単体の道：記録に「絵を替えた（本体から）」が残り、picKey は書かれない', l3.some(x => /絵を替えた（本体から）：守り/.test(x)) && !l3.join('\n').includes(pk), l3.length + ' 行');
    s3.close(); fs.rmSync(t3, { recursive: true, force: true }); }
  fnt.close();
  srv.close(); fs.rmSync(tmp, { recursive: true, force: true });
  zipCheck();
}

// ---- 枠 634：配る zip（pack-phone-gate-kit.js が組む物）の中の名の一覧（中央ディレクトリ・node の標準だけ） ----
function zipNames(buf) {
  let e = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('zip の終端が見つからない');
  const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16); const out = [];
  for (let k = 0; k < n; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('中央ディレクトリが壊れている');
    const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32);
    out.push(buf.toString('utf8', p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
  }
  return out;
}
function zipCheck() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w634-zip-')), zf = path.join(tmp, 'kit.zip');
  try {
    const r = cp.spawnSync(process.execPath, [path.join(ROOT, 'tools', 'pack-phone-gate-kit.js'), zf], { encoding: 'utf8', timeout: 120000, windowsHide: true });
    if (r.status !== 0 || !fs.existsSync(zf)) { rec('634：配る zip を組めた', false, '終了 ' + r.status + '・' + String(r.stderr).trim().slice(0, 150)); return; }
    const names = zipNames(fs.readFileSync(zf)).map(x => x.replace(/\\/g, '/')), has = x => names.includes(x);
    const want = []; for (const st of M.STATES) for (let i = 0; i < M.NSEG; i++) want.push('phone-gate-kit/mascot/' + st + '-' + i + '.ts');
    const miss = want.filter(x => !has(x));
    rec('634：配る zip に mascot/ の切れ ' + want.length + ' 本と lib/mascot.js がある', want.length === 9 && miss.length === 0 && has('phone-gate-kit/lib/mascot.js'), '全 ' + names.length + ' 名・足りない ' + (miss.join(' ') || 'なし'));
    const bad = names.filter(x => /phone-gate-kit\/mascot\/[ms]\//.test(x) || /(^|\/)mascot-size\.txt$/.test(x) || /(^|\/)data(\/|$)/.test(x));
    rec('634：配る zip に mascot/m/・mascot/s/・mascot-size.txt・data/ が無い', bad.length === 0, bad.slice(0, 5).join(' '));
  } catch (e) { rec('634：配る zip の確かめが落ちた', false, String(e && e.message || e)); }
  finally { fs.rmSync(tmp, { recursive: true, force: true }); }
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
function factRec(name, ok, detail) { fact(name, (ok ? '合う' : '合わない') + (detail ? '：' + detail : '')); }
async function main() {
  await units();
  if (UNIT_ONLY) return;
  if (+process.versions.node.split('.')[0] < 22) { rec('受け口は Node 22 以上で起こす（この runner は ' + process.version + '）', false, 'runner に Node 22 を入れてください（actions/setup-node）'); return; }
  const KIT = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w625-kit-'));
  fs.cpSync(KITSRC, KIT, { recursive: true, filter: s => { const b = path.basename(s); return !(b === 'data' || b === 'node' || b === 'node-dist' || b === 'cloudflared.exe' || b === 'config.json' || b === 'mascot'); } });
  const MD = path.join(KIT, 'mascot'); fs.mkdirSync(MD);
  const fakeTs = {};
  const fakeNames = []; for (const st of M.STATES) for (let i = 0; i < M.NSEG; i++) fakeNames.push(st + '-' + i);
  ['shut-from-seme', 'shut-from-mamori', 'shut-from-junbi', 'open-seme', 'open-mamori', 'rest-from-seme', 'rest-from-mamori', 'junbi'].forEach(n => fakeNames.push(n));   // 枠 678・679：シャッターと準備中の切れも置く
  for (const nm of fakeNames) { const b = Buffer.alloc(188 * 4, 0xff); b[0] = 0x47; b.write(nm, 8, 'latin1'); fakeTs[nm + '.ts'] = b; fs.writeFileSync(path.join(MD, nm + '.ts'), b); }
  const key = Array.from({ length: 24 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
  SECRETS.add(key); console.log('::add-mask::' + key);
  let lastBody = ''; const posts = [];
  const GTOPIC = 'w638' + crypto.randomBytes(18).toString('hex'), MTOPIC = GTOPIC + '-mode'; SECRETS.add(GTOPIC);   // 枠 638：受け口の題（data/ntfy-topic.txt に先に置く）と、本体の設定から受ける題 <題>-mode
  const modeMsgs = []; let modeSeq = 0;   // 偽の ntfy の <題>-mode：{id,event,message}
  const modeParse = m => { try { return JSON.parse(m.message); } catch (e) { return {}; } };
  const fn = http.createServer((q, r) => { const ps = []; q.on('data', d => ps.push(d)); q.on('end', () => {
    if (q.url.split('?')[0].replace(/\/json$/, '') === '/' + MTOPIC) {
      if (q.method === 'POST') { modeMsgs.push({ id: 'id' + (++modeSeq), event: 'message', message: Buffer.concat(ps).toString('utf8') }); r.writeHead(200, { 'Content-Type': 'application/json' }); return r.end('{}'); }
      const since = new URL(q.url, 'http://x').searchParams.get('since') || '', k = modeMsgs.findIndex(m => m.id === since), out = k >= 0 ? modeMsgs.slice(k + 1) : modeMsgs;
      r.writeHead(200, { 'Content-Type': 'application/x-ndjson' }); return r.end(out.map(m => JSON.stringify(m)).join('\n') + (out.length ? '\n' : ''));
    }
    if (q.method === 'POST') { lastBody = Buffer.concat(ps).toString('utf8'); posts.push(lastBody); } r.writeHead(200, { 'Content-Type': 'text/plain' }); r.end(q.method === 'GET' ? lastBody : 'ok'); }); });
  await new Promise(r => fn.listen(0, '127.0.0.1', r));
  const PA = 18749, PB = 18751, PC = 18752, base = 'http://127.0.0.1:' + PB;
  const env = Object.assign({}, process.env, { PHONE_GATE_KEY: key, PHONE_GATE_FAKE_TUNNEL: 'https://fake-w625.trycloudflare.com', PHONE_GATE_NTFY_BASE: 'http://127.0.0.1:' + fn.address().port, PHONE_GATE_AUTOSTART: 'n', PHONE_GATE_NOPAUSE: '1', PHONE_GATE_MODE_POLL_MS: '1000' });
  for (const k of Object.keys(env)) if (/^(GITHUB_TOKEN|GH_TOKEN|PHONE_GATE_GITHUB_TOKEN)$/i.test(k)) delete env[k];
  const fd = fs.openSync(path.join(os.tmpdir(), 'koushu-w625-out-' + process.pid + '.txt'), 'w');
  const NTOPIC = 'w630-' + crypto.randomBytes(12).toString('hex'); fs.mkdirSync(path.join(KIT, 'data'), { recursive: true }); fs.writeFileSync(path.join(KIT, 'data', 'notify-topic.txt'), NTOPIC); SECRETS.add(NTOPIC); fs.writeFileSync(path.join(KIT, 'data', 'ntfy-topic.txt'), GTOPIC);   // 枠 630：使う人の知らせの題（偽の ntfy へ）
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
    const nj = posts.map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(x => x && x.topic === NTOPIC && x.title === 'マスコットの頁（番地が替わった）');
    rec('630：番地が開くと、使う人の知らせへ /mascot の URL が送られる（JSON・click も同じ・一度だけ）', !!sent && nj.length === 1 && nj[0].click === 'https://fake-w625.trycloudflare.com/mascot' && nj[0].message === nj[0].click, '送った数 ' + nj.length);
    rec('630：受け口の記録に知らせの題が書かれていない', !rd(logF).includes(NTOPIC), '');
    // ---- 枠 658：本体へ一度だけ貼る字を、同じ知らせへ一通（押す先の URL 無し・同じ字は二度送らない） ----
    const sentApp = await until(() => /本体へ貼る字を知らせへ送った/.test(rd(logF)), 20000, 500);
    const na = posts.map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(x => x && x.topic === NTOPIC && x.title === '配牌攻守判定のマスコットに貼る字');
    const appTxt = rd(path.join(KIT, 'data', 'app-setting.txt')).trim();
    rec('658：貼る字が「配牌攻守判定のマスコットに貼る字」の題で一度だけ届き、本文が data/app-setting.txt と同じで、押す先の URL が無い', !!sentApp && na.length === 1 && na[0].message === appTxt && !na[0].click && /^麻雀助言の受け口:/.test(appTxt), '送った数 ' + na.length);
    rec('658：記録に貼る字そのものが書かれていない', !!appTxt && !rd(logF).includes(appTxt), '');
    const pg = await g('/mascot');
    rec('630・673：頁の video に標準の操作（controls・playsinline）があり、上に一行の手順（頁のどこを触っても小窓になります）がある', /<video[^>]*playsinline[^>]*controls/.test(pg.t) && /頁のどこを触っても小窓になります/.test(pg.t), '');
    rec('630：小窓の釦の失敗の口は X-Mascot の頭が無いと断る', (await g('/mascot/log', { method: 'POST', body: 'x' })).s === 403, '');
    const lg = await g('/mascot/log', { method: 'POST', headers: { 'X-Mascot': '1' }, body: '例外 NotSupportedError' });
    rec('630：小窓の釦が効かなかった時の一言が受け口の記録に残る', lg.s === 200 && await until(() => /小窓の釦が効かなかった：例外 NotSupportedError/.test(rd(logF)), 5000, 200), '');
    rec('/mascot が開く（video・三択・小窓の釦。合言葉は入っていない）', pg.s === 200 && /<video/.test(pg.t) && /押して画面の上に浮かせる/.test(pg.t) && !pg.t.includes(key), pg.b.length + 'B');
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
    // ---- 枠 634：切れの名は m/・s/ の無い名・取ると video/mp2t・/mascot/size は無い ----
    const lastSeen = seen.length ? seen[seen.length - 1].lines : [];
    const nm634 = lastSeen.length ? lastSeen[lastSeen.length - 1].split('?')[0] : '';
    const sg634 = nm634 ? await g('/mascot/' + nm634) : { s: 0, r: { headers: { get: () => '' } } };
    rec('634：目録が指す切れの名は m/・s/ の無い名（seme-N.ts 等）で、取ると 200・video/mp2t', lastSeen.length > 0 && lastSeen.every(l => /^((seme|mamori|matsu)-\d|shut-from-(seme|mamori|junbi)|open-(seme|mamori)|rest-from-(seme|mamori)|junbi)\.ts\?n=\d+$/.test(l.trim()) && !/(^|\/)[ms]\//.test(l)) && sg634.s === 200 && sg634.r.headers.get('content-type') === 'video/mp2t', nm634 + '・状態 ' + sg634.s);
    const sz634 = await g('/mascot/size'), szp634 = await g('/mascot/size', { method: 'POST', headers: { 'X-Mascot': '1' }, body: 'm' });
    rec('634：/mascot/size は無い（取る・送るとも 200 にならない）', sz634.s !== 200 && szp634.s !== 200 && !fs.existsSync(path.join(KIT, 'data', 'mascot-size.txt')), 'GET ' + sz634.s + '・POST ' + szp634.s);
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
    rec('替わる前の切れは元の準備中のまま（途中で書き替えない・679）', first && /^(junbi|shut-from-|open-)/.test(segLines(first.t)[0]), first ? segLines(first.t).map(x => x.split('?')[0]).join(' ') : '');
    // 読めない画面：マスコットだけでも訳の声
    tPost = Date.now(); const r2 = await post(blankPng(900, 420));
    rec('マスコットだけでも、読めない画面には訳の声（無音でない・1 秒を越える音）が返る', r2.s === 200 && r2.type === 'audio/mp4' && r2.b.length > 3 * r1.b.length && m4aSec(r2.b) > 1.0, '状態 ' + r2.s + '・' + r2.type + '・' + r2.b.length + 'B・' + m4aSec(r2.b).toFixed(2) + '秒');
    const back = await until(async () => { const p = await g('/mascot/live.m3u8'); return /^(junbi|rest-from-)/.test(segLines(p.t).pop() || ''); }, 6000, 300);
    rec('読めなかった時は次の切れから準備中へ（679：待つ絵は使わない）', !!back, '');
    // 「声＋マスコット」：声が返り、状態が替わる
    await setMode('both'); const r3 = await post(scr.png);
    rec('声＋マスコット：声（無音でない m4a）が返り、状態が替わる', r3.s === 200 && r3.type === 'audio/mp4' && r3.b.length > 5000 && m4aSec(r3.b) > 2, '状態 ' + r3.s + '・' + r3.b.length + 'B・' + m4aSec(r3.b).toFixed(1) + '秒・' + r3.ms + 'ms');
    const sw3 = await until(async () => { const p = await g('/mascot/live.m3u8'); return new RegExp('^' + want + '-').test(segLines(p.t).pop() || ''); }, 6000, 300);
    rec('声＋マスコットで判定の後、目録が ' + want + ' に替わる', !!sw3, '');
    // ---- 枠 651：知らせ方 mascot で「攻めの画面→守りの画面」を続けて POST し、記録の判定と目録の切れの頭が替わるまでを測る ----
    await setMode('mascot');
    const verdicts = () => { const o = []; const re = /判定：(attack|defend)/g; let mm; const L = rd(logF); while ((mm = re.exec(L))) o.push(mm[1]); return o; };
    const scrD = makeScreen(KITSRC, { kind: 'defend' });
    const nV0 = verdicts().length;
    // 枠 655（651 の未了の元）：受け口の記録の「読み：」を置いた牌と突き合わせる（前は置いた牌を「読み」と書いていて、読みの崩れが見えなかった）
    const reads = () => { const o = []; const re = /読み：([^／\n]*)／判定：(attack|defend|null|undefined)([^\n]*)/g; let mm; const L = rd(logF); while ((mm = re.exec(L))) o.push({ tiles: mm[1].trim(), v: mm[2], noDora: /／ドラなし/.test(mm[3]) }); return o; };
    const sameTiles = (got, want) => { const n = x => x.trim().split(/\s+/).filter(Boolean).map(y => y.replace(/r$/, '')).sort().join(' '); return n(got) === n(want.join(' ')); };
    const nR0 = reads().length;
    const rA = await post(scr.png);
    const swA = await until(async () => { const p = await g('/mascot/live.m3u8'); return /^seme-/.test(segLines(p.t).pop() || ''); }, 10000, 250);
    const rD = await post(scrD.png);
    const tD = Date.now();   // 守りの POST の返りの刻
    let tHead = 0, tTail = 0, headNames = '';
    for (let k = 0; k < 60 && !(tHead && tTail); k++) {
      const p = await g('/mascot/live.m3u8'); const ls = segLines(p.t).map(x => x.split('?')[0]);
      if (!tHead && /^mamori-/.test(ls[0] || '')) tHead = Date.now();   // 目録の先頭（窓の頭）の切れ
      if (!tTail && /^mamori-/.test(ls[ls.length - 1] || '')) { tTail = Date.now(); headNames = ls.join(','); }   // 目録の末尾の切れ
      if (!(tHead && tTail)) await wait(250);
    }
    const vs = verdicts().slice(nV0), rs = reads().slice(nR0), rA651 = rs[0] || null, rD651 = rs[1] || null;
    const rdTxt = r => r ? r.tiles + (r.noDora ? '（ドラなし）' : '') : 'なし';
    factRec('651(読み) 攻めの画面・守りの画面とも、受け口の読みが置いた牌と同じ（並び・赤は問わない）', !!rA651 && !!rD651 && sameTiles(rA651.tiles, scr.hand) && sameTiles(rD651.tiles, scrD.hand), '攻め：置いた ' + scr.hand.join(' ') + '／読み ' + rdTxt(rA651) + '・守り：置いた ' + scrD.hand.join(' ') + '／読み ' + rdTxt(rD651));
    factRec('651(ドラ) 作り画面のドラ表示牌（' + scr.dora + '）が読めた（記録に「ドラなし」が無い）', !!rA651 && !!rD651 && !rA651.noDora && !rD651.noDora, '攻め ' + (rA651 ? (rA651.noDora ? 'ドラなし' : '読めた') : 'なし') + '・守り ' + (rD651 ? (rD651.noDora ? 'ドラなし' : '読めた') : 'なし'));
    const secTail = tTail ? ((tTail - tD) / 1000) : -1, secHead = tHead ? ((tHead - tD) / 1000) : -1;
    rec('651(a) 攻めの画面→守りの画面で、記録の判定が attack→defend になる', rA.s === 200 && rD.s === 200 && vs.length >= 2 && vs[0] === 'attack' && vs[1] === 'defend', '記録の判定 ' + (vs.join('→') || 'なし') + '・受け口の読み ' + rdTxt(rA651) + ' → ' + rdTxt(rD651));
    rec('651(b) /mascot/live.m3u8 の切れの頭が seme→mamori に替わる', !!swA && !!tTail, '攻めの後 seme ' + (swA ? '確認' : '出ず') + '・守りの後 mamori ' + (tTail ? '確認' : '出ず') + (headNames ? '（' + headNames + '）' : ''));
    rec('651(c) 守りの POST の返りから切れの名が mamori になるまで 10 秒以内', tTail > 0 && secTail <= 10, '目録の末尾の切れが mamori になるまで ' + secTail.toFixed(2) + ' 秒・目録の先頭の切れが mamori になるまで ' + (tHead ? secHead.toFixed(2) + ' 秒' : '出ず') + '・守りの返りまで ' + rD.ms + 'ms');
    fact('守りの返りから目録が mamori になるまで（末尾・先頭）', secTail.toFixed(2) + '秒・' + (tHead ? secHead.toFixed(2) + '秒' : '出ず'));
    // ---- 枠 655：本体の判定の後の「絵だけ替える口」POST /mascot/pic（picKey）。丸い釦の道（POST /advice）は上の 651 のまま ----
    const PK = picKeyOf(key); SECRETS.add(PK); console.log('::add-mask::' + PK);
    const picPost = async (v, k) => { const t0 = Date.now(); const r = await fetch(base + '/mascot/pic', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: v + '|' + k, signal: AbortSignal.timeout(30000) }); return { s: r.status, t: await r.text(), ac: r.headers.get('access-control-allow-origin'), ms: Date.now() - t0 }; };
    const tailIs = async st => { const p = await g('/mascot/live.m3u8'); return new RegExp('^' + st + '-').test(segLines(p.t).pop() || ''); };
    await setMode('mascot');
    const pA = await picPost('attack', PK);
    const pSemeOk = await until(() => tailIs('seme'), 10000, 250);
    const pD = await picPost('defend', PK), tPD = Date.now();
    const pMam = await until(() => tailIs('mamori'), 15000, 250), secPic = pMam ? (Date.now() - tPD) / 1000 : -1;
    rec('655(a) picKey で POST /mascot/pic に attack→defend を送ると、目録の切れが seme→mamori に替わる（10 秒以内）', pA.s === 200 && pD.s === 200 && !!pSemeOk && !!pMam && secPic <= 10, '攻め ' + pA.s + '・seme ' + (pSemeOk ? '確認' : '出ず') + '・守り ' + pD.s + '・mamori まで ' + secPic.toFixed(2) + ' 秒');
    fact('picKey の守りの返りから目録の末尾が mamori になるまで', secPic.toFixed(2) + '秒（返りまで ' + pD.ms + 'ms）');
    const pBad = await picPost('attack', 'z'.repeat(32)), pNone = await fetch(base + '/mascot/pic', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'attack', signal: AbortSignal.timeout(30000) });
    const nRefuse0 = (rd(logF).match(/合言葉の無い／違う頼みを断った/g) || []).length, nJudge0 = (rd(logF).match(/判定：/g) || []).length;
    const advPk = await fetch(base + '/advice', { method: 'POST', headers: { 'X-Key': PK, 'Content-Type': 'image/png' }, body: scr.png, signal: AbortSignal.timeout(70000) }); await advPk.arrayBuffer();
    const modePk = await fetch(base + '/mascot/mode', { method: 'POST', headers: { 'X-Key': PK }, body: 'both', signal: AbortSignal.timeout(30000) }); await modePk.text();
    const advRefused = (rd(logF).match(/合言葉の無い／違う頼みを断った/g) || []).length > nRefuse0 && (rd(logF).match(/判定：/g) || []).length === nJudge0;
    rec('655(b) picKey が違う・無い POST /mascot/pic は 403、picKey を X-Key にした /advice は合言葉違いで断られ（断りの声を 200 で返す決め・枠 593。記録に「断った」が増え、判定は増えない）、/mascot/mode も 403（知らせ方も替わらない）', pBad.s === 403 && pNone.status === 403 && advRefused && modePk.status === 403 && (await g('/mascot/mode')).t === 'mascot', '違う ' + pBad.s + '・無い ' + pNone.status + '・/advice ' + advPk.status + (advRefused ? '（断った）' : '（断っていない）') + '・/mascot/mode ' + modePk.status);
    const opt = await fetch(base + '/mascot/pic', { method: 'OPTIONS', signal: AbortSignal.timeout(30000) });
    const advOk = await fetch(base + '/advice', { method: 'POST', headers: { 'X-Key': key, 'Content-Type': 'image/png' }, body: scr.png, signal: AbortSignal.timeout(70000) }); await advOk.arrayBuffer();
    const pgC = await g('/mascot');
    rec('655(c) OPTIONS /mascot/pic に Access-Control-Allow-Origin があり（204）、/mascot/pic の返事にもあり、/advice・/mascot の頁の返事には無い', opt.status === 204 && opt.headers.get('access-control-allow-origin') === '*' && pA.ac === '*' && pBad.ac === '*' && advOk.status === 200 && !advOk.headers.get('access-control-allow-origin') && !pgC.r.headers.get('access-control-allow-origin'), 'OPTIONS ' + opt.status + '・' + opt.headers.get('access-control-allow-origin') + '・/advice ' + advOk.status + '・' + (advOk.headers.get('access-control-allow-origin') || '無し'));
    const lgPic = rd(logF);
    rec('655 記録に「絵を替えた（本体から）：守り」が残り、picKey は書かれない', /絵を替えた（本体から）：守り/.test(lgPic) && !lgPic.includes(PK), '');
    const apS = rd(path.join(KIT, 'data', 'app-setting.txt')).trim(), apHead = '麻雀助言の受け口:';
    let apJ = null; try { apJ = JSON.parse(Buffer.from(apS.slice(apHead.length).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')); } catch (e) { apJ = null; }
    const apDec = apJ ? JSON.stringify(apJ) : '';
    rec('655(d) data/app-setting.txt が「麻雀助言の受け口:」で始まり、解くと k が picKey と同じで、合言葉そのものを含まない', apS.indexOf(apHead) === 0 && !!apJ && apJ.k === PK && !apS.includes(key) && !apDec.includes(key) && (!!apJ.n || !!apJ.g), apS ? ('鍵 ' + (apJ ? Object.keys(apJ).join(',') : '解けない') + '・k ' + (apJ && apJ.k === PK ? '一致' : '不一致')) : 'ファイルが無い');
    const pgE = pgC.t;
    rec('655(e) /mascot の頁の JS が頁全体（document）の touch と click で小窓（PiP）を求める', /document\.addEventListener\(\s*["'](touchend|touchstart)["']/.test(pgE) && /document\.addEventListener\(\s*["']click["']/.test(pgE) && /(requestPictureInPicture|webkitSetPresentationMode)/.test(pgE), '');
    // 声だけに戻す
    await setMode('voice');
    rec('「声だけ」に戻すと目録が 404（止まる）', (await g('/mascot/live.m3u8')).s === 404, '');
    await setMode('both');
    // ---- 枠 638：本体の設定（偽の ntfy の <題>-mode）から知らせ方を替える ----
    const sign = (m, tt, k2) => crypto.createHmac('sha256', Buffer.from(k2 || key, 'utf8')).update(Buffer.from(m + '|' + String(tt), 'utf8')).digest('hex');
    const putMode = (m, tt, sg) => modeMsgs.push({ id: 'id' + (++modeSeq), event: 'message', message: JSON.stringify({ mode: m, t: tt, sig: sg === undefined ? sign(m, tt) : sg }) });
    const replyList = () => modeMsgs.map(modeParse).filter(x => 'state' in x && !('sig' in x));
    const curMode = async () => (await g('/mascot/mode')).t;
    const init638 = replyList()[0];
    rec('638：起きた時に今の値が <題>-mode へ返しとして置かれる（本体が開いた時に読める）', !!init638 && init638.state === 'voice', JSON.stringify(init638 || null));
    let tt = Date.now();
    const viaNtfy = async (m) => { tt += 1000; const t1 = tt; putMode(m, t1); const ok = await until(async () => (await curMode()) === m, 15000, 300); const rp1 = ok && await until(() => replyList().some(x => x.state === m && x.t === t1), 10000, 300); return { ok: !!ok, rp: !!rp1, t: t1 }; };
    const v1 = await viaNtfy('mascot');
    rec('638：<題>-mode に正しい署名で mascot を置くと受け口が替わり、返し {state,t} が置かれる', v1.ok && v1.rp && rd(path.join(KIT, 'data', 'mascot-mode.txt')) === 'mascot' && rd(path.join(KIT, 'data', 'mascot-mode-t.txt')) === String(v1.t), '替わった ' + v1.ok + '・返し ' + v1.rp);
    const rm = await post(scr.png);
    rec('638：mascot は丸い釦の POST が無音（短い m4a）', rm.s === 200 && rm.b.length < 1024 && m4aSec(rm.b) < 1.0, rm.s + '・' + rm.b.length + 'B');
    const v2 = await viaNtfy('voice');
    rec('638：voice に替わり、返しが置かれ、目録は 404', v2.ok && v2.rp && (await g('/mascot/live.m3u8')).s === 404, '替わった ' + v2.ok + '・返し ' + v2.rp);
    const v3 = await viaNtfy('both');
    const pl3 = await g('/mascot/live.m3u8'), sg3 = await g('/mascot/seme-0.ts'), r4 = await post(scr.png);
    rec('638：both に替わり、返しが置かれ、声（無音でない）と目録が 200', v3.ok && v3.rp && pl3.s === 200 && sg3.s === 200 && r4.s === 200 && r4.b.length > 5000, '替わった ' + v3.ok + '・返し ' + v3.rp + '・目録 ' + pl3.s + '・声 ' + r4.b.length + 'B');
    const nRep = replyList().length;
    putMode('mascot', tt + 5000000, sign('mascot', tt + 5000000, 'x'.repeat(24)));   // 署名違い（t は大きい）
    putMode('mascot', tt - 500000);                                                  // 古い t（署名は正しい）
    putMode('voice', tt + 1, 'a'.repeat(64));                                        // 署名違い
    await wait(4000);
    rec('638：署名の違う送り・前より古い t の送りは当てず、返しも増えない', (await curMode()) === 'both' && replyList().length === nRep && /本体の設定からの送りを当てなかった/.test(rd(logF)), '今 ' + await curMode());
    const v4 = await viaNtfy('mascot');   // 署名違いの大きな t が前に当てた t を進めていなければ、これは当たる
    rec('638：合わない送りは「前に当てた t」を進めない（その後の正しい送りは当たる）', v4.ok, '');
    await viaNtfy('both');
    // ---- 枠 641：四通り（both→voice→mascot→none）を <題>-mode から順に切り替える。none は文だけ（声もマスコットも無し） ----
    const lastSt = async () => { const p = await g('/mascot/live.m3u8'); return ((segLines(p.t).pop() || '').split('-')[0]); };
    const four = []; let fourOk = true;
    for (const m of ['both', 'voice', 'mascot', 'none']) { const v = await viaNtfy(m); const gm = await curMode(); four.push(m + ':' + v.ok + '/' + v.rp + '/' + gm); if (!(v.ok && v.rp && gm === m && rd(path.join(KIT, 'data', 'mascot-mode.txt')) === m)) fourOk = false; }
    rec('641：四通り（both→voice→mascot→none）を <題>-mode から切り替えると、受け口の GET /mascot/mode が同じになり、返しが置かれる', fourOk, four.join(' '));
    // none の確かめのために、目録の今の状態を控える（both にして読む）
    await setMode('both'); const stBefore = await lastSt(); await setMode('none');
    const rn = await post(scr.png);
    const txtN = rn.b.toString('utf8').trim();
    rec('641：none で丸い釦の POST が 200・文（text/plain・声でない型・中身が空でない）', rn.s === 200 && /^text\/plain/.test(rn.type || '') && txtN.length > 0 && rn.b.slice(4, 8).toString() !== 'ftyp', rn.s + '・' + rn.type + '・' + txtN.slice(0, 30));
    rec('641：none では目録は 404（声だけと同じ）', (await g('/mascot/live.m3u8')).s === 404 && (await g('/mascot/seme-0.ts')).s === 404, '');
    const rn2 = await post(blankPng(900, 420)); const txtN2 = rn2.b.toString('utf8').trim();
    rec('641：none では断り（読めない画面）も声でなく文で返る', rn2.s === 200 && /^text\/plain/.test(rn2.type || '') && txtN2.length > 0, rn2.s + '・' + rn2.type + '・' + txtN2.slice(0, 30));
    await setMode('both'); const stAfter = await lastSt();
    rec('641：none の判定はマスコットの目録を替えない（前 ' + stBefore + '・後 ' + stAfter + '）', !!stBefore && stBefore === stAfter, stBefore + '→' + stAfter);
    await viaNtfy('both');
    const pg638 = await g('/mascot');
    rec('638：/mascot の頁に三択の釦（data-m）が無く、今の値の字と「変えるのは本体の設定から」がある', pg638.s === 200 && !/data-m/.test(pg638.t) && /<b id="cur">声＋マスコット<\/b>/.test(pg638.t) && /変えるのは本体の ⚙️ 設定（麻雀の助言）から/.test(pg638.t), '');
    const lg638 = rd(logF);
    rec('638：記録に「知らせ方を替えた（本体の設定から）」が残り、題・合言葉・送りの中身は出ない', /知らせ方を替えた（本体の設定から）：マスコットだけ/.test(lg638) && !lg638.includes(GTOPIC) && !lg638.includes(key), '');
    // ---- 枠 642：ショートカットの見出し X-Notify-Mode（合言葉つきの POST）で both→voice→mascot→none ----
    const postM = async (mode, k2) => { const h = { 'X-Key': k2 === undefined ? key : k2, 'Content-Type': 'image/png' }; if (mode !== null) h['X-Notify-Mode'] = mode; const r = await fetch(base + '/', { method: 'POST', headers: h, body: scr.png, signal: AbortSignal.timeout(70000) }); const b = Buffer.from(await r.arrayBuffer()); return { s: r.status, type: r.headers.get('content-type'), b }; };
    await setMode('both');
    const via642 = []; let via642Ok = true;
    for (const m of ['both', 'voice', 'mascot', 'none']) { const rr = await postM(m); const gm = await curMode(); via642.push(m + ':' + rr.s + '/' + gm); if (gm !== m || rr.s !== 200) via642Ok = false; if (m === 'none' && !/^text\/plain/.test(rr.type || '')) via642Ok = false; }
    rec('642：合言葉つきの POST に X-Notify-Mode を both→voice→mascot→none と付けると、そのたびに GET /mascot/mode が同じ値になり、none の頼みの返しは 200・text/plain', via642Ok, via642.join(' '));
    const r642a = await postM(null);
    rec('642：見出し無しの POST では値が替わらない（none のまま・文で返る）', (await curMode()) === 'none' && r642a.s === 200 && /^text\/plain/.test(r642a.type || ''), await curMode());
    await postM('loud');
    rec('642：外の値（loud）では替わらない', (await curMode()) === 'none', await curMode());
    await postM('both', 'z'.repeat(key.length));
    rec('642：合言葉の違う頼みでは替わらない', (await curMode()) === 'none', await curMode());
    await postM('both', '');
    rec('642：合言葉の無い頼みでも替わらない', (await curMode()) === 'none', await curMode());
    await postM('  MASCOT ');
    rec('642：前後の空白は除き小文字にして見る（" MASCOT " → mascot）', (await curMode()) === 'mascot', await curMode());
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
