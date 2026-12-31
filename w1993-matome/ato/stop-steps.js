// Stop の hook：段の台帳 ~/.claude/job-steps.txt に残りの段があれば、窓を止めずに次の段へ進ませる（2026-11-19 11:40 本人の枠「報告は一つの仕事につき最後の一枚だけ」）。
//   台帳の書き方：一行一段。[ ]＝残り／[x]＝済み／[雲]＝雲の走り待ち（止まってよい）／[決]＝本人の決め待ち（止まってよい）／[下]＝下請けが作っている（止まってよい・枠 1002。終われば鉤が [ ] に戻す）。
//   ＊最初の待ち（[雲]・[決]）より前に [ ] があれば {"decision":"block","reason":"次の段：〈段〉"} を返す。待ちより後ろの段は、その待ちの後に回す物と見る。
//   ＊残りが無い・待ちが先頭にある時は止めてよい（何も返さない）。使用量が尽きた止まりは StopFailure で、この hook は鳴らない。
//   ＊空回りの止め：前の block から台帳の字も、道具の使い（busy.txt の toolAt＝最後の PostToolUse）も変わっていなければ、
//     止めさせて🪟で一つ知らせる（同じ台帳の字で二度は鳴らさない）。
'use strict';
const fs = require('fs'), cp = require('child_process'), path = require('path'), os = require('os'), crypto = require('crypto');
try { if (require(require('path').join(__dirname, 'role.js')).isSecond()) { process.stderr.write('二台目（machine-role.txt が second）なので止まりの段を書かない：stop-steps.js\n'); process.exit(0); } } catch (e) { }   // 枠 1008：二台目は止まりの段を書かない。role.js が無い・読めない時は first（今のまま）
const ROOT = process.env.SS_ROOT || 'C:/Users/kokoa/.claude';
const STEPS = ROOT + '/job-steps.txt', ST = ROOT + '/stop-steps-state.json', LOG = ROOT + '/stop-steps.log';
const log = m => { try { fs.appendFileSync(LOG, new Date().toLocaleString('ja-JP') + '  ' + m + '\n'); } catch (e) { } };
const now = Math.floor(Date.now() / 1000);
// 2026-11-22 枠 百二十四：残りは job-sync.js の count（段・順番待ち・受信箱を読む一つの関数）で数える。読めなければ今までの数え方（段の台帳の字と orders-count）へ落ちる。
function jobCount() {
  try {
    const env = Object.assign({}, process.env, { JS_ROOT: ROOT });
    if (process.env.SS_NOW) { const d = new Date(Number(process.env.SS_NOW) * 1000), z = n => String(n).padStart(2, '0'); env.JS_NOW = d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()) + ':' + z(d.getSeconds()); }
    if (process.env.OC_PATH) { env.JS_REPO = path.dirname(process.env.OC_PATH); }
    const r = cp.spawnSync(process.execPath, [process.env.JS_PATH || (ROOT + '/job-sync.js'), 'count'], { env: env, timeout: 8000, windowsHide: true, encoding: 'utf8' });
    const o = JSON.parse(String(r.stdout || '').trim());
    return o && Array.isArray(o.steps) && Array.isArray(o.waits) && Array.isArray(o.inbox) ? o : null;
  } catch (e) { log('count が読めない（今までの数え方へ）：' + e.message); return null; }
}
function main() {
  try { if (JSON.parse(buf || '{}').stop_hook_active === true) { log('stop_hook_active が真なので止めない（輪にしない）'); return; } } catch (e) { }   // 2026-11-19 14:38 本人の枠
  // 枠 949（棚 #90）：一枠済んだ印 clear-want.txt が 15 分以内なら「次の段」も順番待ち・受信箱でも差し戻さない（常駐が /clear と next を打ち、続きは新しい会話で）
  try {
    const cw = fs.readFileSync(ROOT + '/clear-want.txt', 'utf8').replace(/^\uFEFF/, '');
    if (cw.trim()) {
      let at = Date.parse(String(cw.split('\t')[0] || '').trim().replace(' ', 'T')) / 1000; if (isNaN(at)) { at = fs.statSync(ROOT + '/clear-want.txt').mtimeMs / 1000; }
      const nw = Number(process.env.SS_NOW) || now;
      if (nw - at >= -60 && nw - at < 900) { log('止めてよい（一枠済んだ印 clear-want.txt・' + cw.trim().slice(0, 40) + '）'); return; }
    }
  } catch (e) { }
  let txt = ''; try { txt = fs.readFileSync(STEPS, 'utf8'); } catch (e) { }   // 2026-11-22 枠 百二十三：台帳が無くても順番待ちは見る（前は return）
  let next = '', waitFirst = '';
  const jc = jobCount();
  if (jc) { next = jc.steps[0] || ''; waitFirst = jc.waitFirst || ''; } else
  for (const l of txt.split(/\r?\n/)) { const z = l.trim(); if (z.startsWith('[雲]') || z.startsWith('[決]') || z.startsWith('[下]')) { waitFirst = z.slice(1, 2); break; } if (z.startsWith('[ ]')) { next = z.slice(3).trim(); break; } }
  if (!next) { try { fs.unlinkSync(ST); } catch (e) { } log('止めてよい（残りの段なし・または待ちが先）'); ordersBlock(waitFirst, jc); return; }
  // 2026-11-19 11:20 本人の枠：雲の走り・裏の手伝いを待つ間は block しない（空回りで使用量を減らさない）。止めて待ち、済んだら rewake.js が起こす。
  let kst = ''; try { const m = /^state=(.*)$/m.exec(fs.readFileSync(ROOT + '/kumo-wait.txt', 'utf8').replace(/^﻿/, '')); kst = m ? m[1].trim() : ''; } catch (e) { }
  let helpRun = 0; try { helpRun = require(process.env.HC_PATH || 'C:/Users/kokoa/Desktop/mahjong/koushu-handan/help-count.js').helpCount(JSON.parse(fs.readFileSync(ROOT + '/busy.txt', 'utf8')), now).run; } catch (e) { }   // 2026-11-20：Stop の入力の background_tasks（help-count.js）。足し引きの agents は使わない
  // 2026-11-23 枠 二百十七（大元の直し）：未着手の段（next）があるのに、雲待ち・下請けが走っているからと止めていた免除は外した。雲や下請けは『横で走る物』で、手の付いていない段を放って窓が眠る理由にならない（作法48）。残りが待ち（[雲]・[決]）だけで未着手の段が無い時は、上の『止めてよい』で今までどおり止まる。空回りの止め・stop_hook_active（一度だけ）・claude -p は下のまま。
  if (String(process.env.SS_ENTRY !== undefined ? process.env.SS_ENTRY : (process.env.CLAUDE_CODE_ENTRYPOINT || '')).startsWith('sdk-')) { log('止めてよい（claude -p）'); return; }
  if (process.env.SS_KEEP_EXEMPT === '1' && (kst === 'waiting' || kst === 'ack' || helpRun > 0)) { log('止めてよい（旧い免除・試し）'); return; }
  const hash = crypto.createHash('sha1').update(txt).digest('hex');
  let toolAt = 0; try { toolAt = Number(JSON.parse(fs.readFileSync(ROOT + '/busy.txt', 'utf8')).toolAt) || 0; } catch (e) { }
  let prev = null; try { prev = JSON.parse(fs.readFileSync(ST, 'utf8')); } catch (e) { }
  if (prev && prev.hash === hash && toolAt <= (Number(prev.at) || 0)) {
    log('空回り：前の block（' + new Date(prev.at * 1000).toLocaleTimeString('ja-JP') + '）から段も道具の使いも変わっていない→止めさせる・次の段「' + next + '」');
    if (prev.warned !== hash) {
      prev.warned = hash; try { fs.writeFileSync(ST, JSON.stringify(prev)); } catch (e) { }
      if (!process.env.SS_NOSEND) {
        const bf = path.join(os.tmpdir(), 'koushu-ss-' + Date.now() + '.txt');
        fs.writeFileSync(bf, '段の台帳（job-steps.txt）に残りの段があるのに、前に進めなかったので窓を止めました。\n次の段：' + next + '\n台帳を見て、続けるか決めてください。');
        cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ROOT + '/ntfy-say.ps1', '-Title', '🪟 空回りで止めた：' + next.slice(0, 40), '-BodyFile', bf], { timeout: 60000, windowsHide: true });
        try { fs.unlinkSync(bf); } catch (e) { }
      } else { log('（試し）🪟 を送る所'); }
    }
    return;
  }
  try { fs.writeFileSync(ST, JSON.stringify({ hash: hash, at: now, next: next, warned: prev && prev.hash === hash ? prev.warned : '' })); } catch (e) { }
  log('block：次の段「' + next + '」');
  process.stdout.write(JSON.stringify({ decision: 'block', reason: '次の段：' + next + '（~/.claude/job-steps.txt。済んだ段は [x]、雲待ちは [雲]、本人の決め待ちは [決] に書き替える）' }));
}
// 2026-11-22 橋の枠 百二十三：段の台帳が空でも、順番待ち（orders-open.tsv の未了）か受信箱の未処理があれば、止めずに続けさせる。
//   穴：rewake.js は「待ちを始めた後に入った」受信箱の行・雲・裏の手伝いの終わりでしか起こさず、止まる前から積まれていた順番待ちでは誰も起こさなかった（11-22 10:48・12:20・14:05）。
//   数え方は orders-count.js の waitList 一つ（今の枠＝控えの「枠:」を除く・1日以内の未了・枠の印の後）。止まる所なので手番は閉じた扱い（ev=Stop）で数える。
//   合図だけの行（頭が「橋（合図 HH:MM）」）は数えない（受信箱の合図の行も）。合図は rewake.js が起こす。
//   block しない：claude -p・ヨシ待ち（段の先頭が [決]／控えの種類がヨシ待ち／控えの印が yoshi-open.tsv にあり待ちが有る）・段の先頭が [雲]・雲待ち（kumo-wait waiting/ack）・
//     裏の手伝いが走る・使用量の止まり（reboot-hold.js --usage-only）・再起動の帯（05:25〜06:15（枠 892：再起動が 05:30 に移ったので合わせた・前は 02:55〜04:45））・同じ台帳と受信箱の字で一度 block した後（空回りにしない）。
//   作り値：SS_ROOT（置き場）・SS_NOW（今の epoch）・OC_PATH（orders-count.js）・HC_PATH・SS_ENTRY（CLAUDE_CODE_ENTRYPOINT の代わり）
function ordersBlock(waitFirst, jc) {
  const OST = ROOT + '/stop-orders-state.json', NOW = Number(process.env.SS_NOW) || now;
  const rd = f => { try { return fs.readFileSync(ROOT + '/' + f, 'utf8').replace(/^\uFEFF/, ''); } catch (e) { return ''; } };
  const pass = why => { log('順番待ち：止めてよい（' + why + '）'); };
  const entry = String(process.env.SS_ENTRY !== undefined ? process.env.SS_ENTRY : (process.env.CLAUDE_CODE_ENTRYPOINT || ''));
  if (entry.startsWith('sdk-')) { return pass('claude -p'); }
  const note = rd('work-note.txt');
  const mk = (/^印[:：][ 　]*([^ 　\r\n]+)/m.exec(note) || [])[1] || '';
  const wt = ((/^待ち[:：][ 　]*(.*)$/m.exec(note) || [])[1] || '').trim();
  const kind = ((/^種類[:：][ 　]*(.*)$/m.exec(note) || [])[1] || '').trim();
  const yopen = rd('yoshi-open.tsv').split(/\r?\n/).map(l => l.split('\t')[0].trim()).filter(Boolean);
  if (waitFirst === '決' || /ヨシ待ち/.test(kind) || (mk && yopen.indexOf(mk) >= 0 && wt && !/^(なし|無し|—)$/.test(wt))) { return pass('ヨシ待ち'); }
  if (waitFirst === '雲') { return pass('段の先頭が雲待ち'); }
  if (waitFirst === '下') { return pass('段の先頭が下請けの作り中（[下]・枠 1002）'); }
  const km = /^state=(.*)$/m.exec(rd('kumo-wait.txt')), kst = km ? km[1].trim() : '';
  if (kst === 'waiting' || kst === 'ack') { return pass('雲待ち'); }
  let helpRun = 0; try { helpRun = require(process.env.HC_PATH || 'C:/Users/kokoa/Desktop/mahjong/koushu-handan/help-count.js').helpCount(JSON.parse(rd('busy.txt')), NOW).run; } catch (e) { }
  if (helpRun > 0) { return pass('裏の手伝い ' + helpRun + '本'); }
  const d = new Date(NOW * 1000), hm = d.getHours() * 60 + d.getMinutes();
  void hm;   // 紙 1983：朝の再起動は無い（枠 1227）ので刻の帯を外した
  let uh = ''; try { uh = String(cp.spawnSync(process.execPath, [ROOT + '/reboot-hold.js', '--usage-only'], { env: Object.assign({}, process.env, { RH_ROOT: ROOT }), timeout: 8000, windowsHide: true }).stdout || '').trim(); } catch (e) { }
  if (uh) { return pass('使用量の止まり：' + uh.slice(0, 60)); }
  let oc = null; try { oc = require(process.env.OC_PATH || 'C:/Users/kokoa/Desktop/mahjong/koushu-handan/orders-count.js'); } catch (e) { return pass('orders-count.js が読めない：' + e.message); }
  const raw = rd('orders-open.tsv'), inbTxt = rd('inbox.txt');
  const list = jc ? jc.waits : (oc.waitList(raw, note, { ev: 'Stop' }, NOW) || []).filter(x => !/^橋（合図[ 0-9:]*）$/.test(x.head));   // 枠 百二十四：jc＝job-sync count（決め待ち・ヨシ待ちの行は数えない）
  const inb = jc ? jc.inbox.map(x => '[ ] ' + x) : inbTxt.split(/\r?\n/).filter(l => /^\[ \] /.test(l) && l.indexOf('橋（合図') < 0);
  if (!list.length && !inb.length) { return pass('順番待ち0・受信箱の未処理0'); }
  const hash = crypto.createHash('sha1').update(raw + '\n--\n' + inbTxt).digest('hex');
  let prev = null; try { prev = JSON.parse(fs.readFileSync(OST, 'utf8')); } catch (e) { }
  if (prev && prev.hash === hash) { return pass('空回り：前の block（' + new Date(prev.at * 1000).toLocaleTimeString('ja-JP') + '）から台帳も受信箱も変わっていない'); }
  try { fs.writeFileSync(OST, JSON.stringify({ hash: hash, at: NOW })); } catch (e) { }
  const head = list.length ? (list[list.length - 1].at + ' ' + list[list.length - 1].head) : inb[0].replace(/^\[ \] /, '').slice(0, 60);
  log('順番待ち：block（順番待ち ' + list.length + '・受信箱 ' + inb.length + '）次「' + head + '」');
  process.stdout.write(JSON.stringify({ decision: 'block', reason: '順番待ちの次を読む：' + head + '（順番待ち ' + list.length + '件・受信箱の未処理 ' + inb.length + '件。~/.claude/orders-open.tsv の未了・全文は orders-full.jsonl。済んだ行・当たらない行は台帳を閉じる。着手する時は node ~/.claude/job-sync.js frame-in で件名・段・枠を同じ手で書き替える＝前の仕事の件名のままにしない）' }));   // 枠 百二十四：八十八の件名が 08:03 から残った訳＝後の枠を frame-in を通さず手で捌いた
}
let buf = '', ran = false; const run =() => { if (ran) { return; } ran = true; try { main(); } catch (e) { log('例外: ' + e.message); } process.exit(0); };
process.stdin.on('data', d => { buf += d; }); process.stdin.on('end', run); process.stdin.on('error', run);
setTimeout(run, 3000);
