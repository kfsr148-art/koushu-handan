// Claude Code の合図（hook_event_name）を、そのまま鍵 ~/.claude/busy.txt と state.json の ev・evAt に書く（2026-11-18 21:40 本人の決め）。
//   使い方：node turn-mark.js <合図の名>（UserPromptSubmit・Stop など。英語のまま）
//   日本語の字は変換表で引くだけ：UserPromptSubmit→作業中／Stop→手待ち／他は変えない。見張りは推さない（鍵を写すだけ）。
//   UserPromptSubmit では stdin の prompt の頭の一行を題にする（読めなくても止めない）。書いたら state.json だけをすぐ押す（切り離し）。
//   2026-11-20 本人の枠：裏の手伝いは SubagentStart／Stop の足し引きで数えない（SubagentStop は止めた時・不具合の続く時に鳴らない・#92716・#78463。数が残ると札が永久に出ない）。
//     Stop の入力の background_tasks を busy.txt の bg に写すだけ。数え方は help-count.js 一つ（窓が手待ちで一覧が空なら 0）。busy.txt の agents・help は書かない。
'use strict';
const fs = require('fs');
try { if (require(require('path').join(__dirname, 'role.js')).isSecond()) { process.stderr.write('二台目（machine-role.txt が second）なので手番の印・state を書かない：turn-mark.js\n'); process.exit(0); } } catch (e) { }   // 枠 1008：二台目は手番の印・state を書かない。role.js が無い・読めない時は first（今のまま）
const ev = process.argv[2] || 'Unknown';
const STAT = { UserPromptSubmit: '作業中', Stop: '手待ち', StopFailure: '止まり', Interrupted: '手待ち', EndTurn: '手待ち', idle_prompt: '手待ち' };   // EndTurn＝会話の記録の最後の行が end_turn（見張りが turn-mark 経由で書く・2026-11-19）   // 2026-11-19：Interrupted（Esc の中断・hook は鳴らないので見張りが画面で見て書く）→手待ち   // 変換表（2026-11-18 23:08：StopFailure→止まり を足した。Esc・APIエラーの止まりでは Stop が鳴らず StopFailure が出る）
const KEY = process.env.TM_KEY || 'C:/Users/user/.claude/busy.txt', REPO = 'C:/Users/user/Desktop/mahjong/koushu-handan', SJ = process.env.TM_SJ || (REPO + '/state.json');   // TM_KEY・TM_SJ＝作り値で試す時の置き場（本物を書かない）
const now = Math.floor(Date.now() / 1000);
function title(p) {
  if (/^[ \t\r\n]*<\\?\/?(task-notification|system-reminder|agent-message)/.test(String(p || ''))) { return ''; }   // 裏の知らせ・手伝いの戻りは指示ではない。題にしない（2026-11-19）
  const ls = String(p || '').split(/\r?\n/).map(x => x.trim()).filter(x => x && !/^【Codeタブへ】$/.test(x));
  let t = ls[0] || ''; if (t.length > 60) { t = t.slice(0, 60) + '…'; } return t;
}
// 2026-11-22 枠 七十五：起こしの一言（見張りが送る ASCII の next・本人が打つ「続けて」「進めて」「next」。句点と「以上」は落として見る）は合図で、指示ではない。
//   件名（subj）・開始（startedAt）・見込みを動かさない。手番の始まりの刻は turnAt に別に持つ（rewake.js・stop-card.js・inbox-watch.ps1 の「起きる刻」が読む）。frame-work.ps1 の next の見分けと同じ字。
function isWake(p) { return /^(続けて|進めて|next)[。．，、.]*(以上[。．.]*)?$/i.test(String(p || '').replace(/[ \t\r\n　]+/g, '')); }
function redact(s) {   // 鍵・トークン・ntfy の宛先を伏せる（橋の枠 十四）
  return String(s).replace(/(sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|eyJ[A-Za-z0-9_-]{20,}[.][A-Za-z0-9_-]{10,}[.][A-Za-z0-9_-]{10,})/g, '【伏せ】')
    .replace(/((?:token|secret|password|passwd|api[_-]?key|authorization|bearer)[ ]*[:=][ ]*)[^ \r\n]+/gi, (m, a) => a + '【伏せ】')
    .replace(/(ntfy[.]sh\/)[A-Za-z0-9_-]+/g, (m, a) => a + '【伏せ】');
}
function replyFile(j) {   // 2026-11-21 橋の枠 十四：last-reply.txt の中身を組む（無ければ空）
  const m = String((j && j.last_assistant_message) || '').trim(); if (!m) { return ''; }
  let subj = ''; try { subj = (/^件名[:：][ ]*(.*)$/m.exec(fs.readFileSync(process.env.TM_NOTE || 'C:/Users/user/.claude/work-note.txt', 'utf8').replace(/^\uFEFF/, '')) || [])[1] || ''; } catch (e) { }
  if (!subj) { try { subj = String(JSON.parse(fs.readFileSync(KEY, 'utf8')).subj || ''); } catch (e) { } }
  const d = new Date(), p = n => String(n).padStart(2, '0'), at = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  let body = redact(m), cut = '';
  // 枠 1255（1-1 本人）：4000字で切る所を外した（本人の言葉に無い・切らずに全文を置く）
  return '刻: ' + at + '\n件名: ' + String(subj).replace(/[\r\n]+/g, ' ') + '\n\n' + body + cut + '\n';
}
// 2026-11-22 枠 九十七 ③（九十三 ①）：「ヨシ待ち」「作業中」を台帳の [決] だけで決めず、本人の指示の後に道具や下請けが動いたかでも決めるための材料。
//   user-activity.json（書き手は turn-mark.js 一人）＝ { lastUserAt：本人の指示（起こしの一言・裏の知らせを除く UserPromptSubmit）の刻, lastUserHead：その頭40字,
//     activeAfterUserAt：その後の最初の道具の前後（PreToolUse／PostToolUse。下請けを起こす Agent の呼びも PreToolUse で入る）の刻, activeTool：その道具の名 }。
//   値が変わる時だけ書く（道具のたびに書かない＝指紋が毎分変わらない）。TM_UA＝作り値の置き場。
function userActivity(j, wake) {
  const F = process.env.TM_UA || 'C:/Users/user/.claude/user-activity.json';
  // 枠 1005：道具の前後では、前に見た時（読む前の stat）に「もう書く事が無い」（指示の後の道具の刻が入っている・指示がまだ無い）と出たままなら開かない（印 tm-seen/ua.<stat>）
  const tool = ev === 'PreToolUse' || ev === 'PostToolUse', uaSig = tool ? statSig(F) : 'x';
  if (uaSig !== 'x' && seenList('ua').indexOf(uaSig) >= 0) { return; }
  let u = {}; try { u = JSON.parse(fs.readFileSync(F, 'utf8')); } catch (e) { u = {}; }
  const before = JSON.stringify(u);
  if (ev === 'UserPromptSubmit') { const t = wake ? '' : title(j.prompt); if (t) { u.lastUserAt = now; u.lastUserHead = t.slice(0, 40); u.activeAfterUserAt = 0; u.activeTool = ''; } }
  else if ((ev === 'PreToolUse' || ev === 'PostToolUse') && Number(u.lastUserAt) > 0 && !(Number(u.activeAfterUserAt) > 0)) { u.activeAfterUserAt = now; u.activeTool = String(j.tool_name || ''); }
  if (JSON.stringify(u) !== before) { fs.writeFileSync(F, JSON.stringify(u) + '\n'); }
  else if (uaSig !== 'x' && (!(Number(u.lastUserAt) > 0) || Number(u.activeAfterUserAt) > 0)) { seenSet('ua', uaSig); }   // 書いた回は印を付けない（次の回が読み直して付ける）
}
// 枠 985（2026-12-23）：Stop の手伝いの一覧（bg）は、ほかの重い所より先に busy.txt へ書く。12-23 は Stop の見張りが毎回 10 秒の時間切れで切られ、
//   81 行の書きまで行かずに 05:03 の一覧（終わった裏の grep）が残り、05:31 の再起動が「裏の手伝いが走っている（1本）」で見送られた。下の 81 行の書きは今まで通り。
function stopBg(k, j) { if (Array.isArray(j.background_tasks)) { const oldSince = {}; ((k.bg && k.bg.items) || []).forEach(o => { if (o && o.id && o.since) { oldSince[o.id] = o.since; } }); k.bg = { at: now, items: j.background_tasks.map(x => { const id = String((x && (x.id || x.task_id)) || ''); return { id: id, type: String((x && (x.type || x.task_type || x.kind)) || ''), status: String((x && x.status) || ''), since: oldSince[id] || now }; }) }; } else { delete k.bg; } }
// 枠 1005（2026-12-23）：書いたばかりのファイルは、開くたびに見張り（Defender）の読みで 1〜9 秒待たされる（作り値で測った：3 字より大きい中身は毎回・stat は 0〜1ms）。
//   そこで「前に見た時から変わっていない」を、中身を開かずに stat（mtime・大きさ）と、空の印のファイルの名前で見分ける。印は ~/.claude/tm-seen/ の空ファイルで、名前に見た時の stat を持つ。
//   印は一つの種につき一つ（名を替える・消さない）。印の名が今の stat と合わない・印が無い・読めない時は、前と同じに中身を開いて見る（見る物は減らさない）。
//   戻し方：この塊と、下の seenGet／seenSet を呼ぶ所を消す（写し turn-mark.js.bak-20261223-w1005）。
function statSig(f) { try { const s = fs.statSync(f); return Math.round(s.mtimeMs * 1000) + '-' + s.size; } catch (e) { return 'x'; } }
function seenDir() { return require('path').join(require('path').dirname(KEY), 'tm-seen'); }
function seenList(kind) { try { return fs.readdirSync(seenDir()).filter(n => n.startsWith(kind + '.')).map(n => n.slice(kind.length + 1)); } catch (e) { return []; } }
function seenSet(kind, val) {
  try {
    const pth = require('path'), D = seenDir(), nn = kind + '.' + String(val).replace(/[^A-Za-z0-9_.-]/g, '');
    let ns = []; try { ns = fs.readdirSync(D).filter(n => n.startsWith(kind + '.')); } catch (e) { fs.mkdirSync(D, { recursive: true }); }
    if (ns.indexOf(nn) >= 0) { return; }
    if (ns.length) { try { fs.renameSync(pth.join(D, ns[0]), pth.join(D, nn)); return; } catch (e) { } }
    fs.writeFileSync(pth.join(D, nn), '');
  } catch (e) { /* 印が書けなければ、次も中身を開いて見るだけ */ }
}
function shortHash(s) { return require('crypto').createHash('md5').update(String(s)).digest('hex').slice(0, 12); }
function go(j) {
  j = j || {};
  if (ev === 'Stop') { try { let k0 = {}; try { k0 = JSON.parse(fs.readFileSync(KEY, 'utf8')); } catch (e) { } k0.ev = ev; k0.evAt = now; k0.stopAt = now; stopBg(k0, j); fs.writeFileSync(KEY, JSON.stringify(k0) + '\n'); } catch (e) { /* 止めない */ } }
  if (ev === 'PreToolUse' || ev === 'PostToolUse') {   // 2026-11-20 三段目：tool-mark.ps1（道具の前後ごとに PowerShell を起こしていた）をここへ統べた。hook.log へ一行（cmd-watch.ps1 が id で組にする）
    try {
      const d = new Date(), p = n => String(n).padStart(2, '0'); let c = String((j.tool_input && j.tool_input.command) || '').replace(/[\r\n\t]+/g, ' ').trim(); if (c.length > 60) { c = c.slice(0, 60) + '…'; }
      fs.appendFileSync(process.env.TM_HOOKLOG || 'C:/Users/user/.claude/hook.log', d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + '  ' + ev.padEnd(12) + '  ' + String(j.tool_name || '') + ' id=' + String(j.tool_use_id || '') + ' ' + c + '\n');
    } catch (e) { /* 止めない */ }
  }
  if (ev === 'Stop' || ev === 'SubagentStop') { try { fs.appendFileSync(process.env.TM_INLOG || 'C:/Users/user/.claude/stop-input.log', new Date().toISOString() + '\t' + ev + '\tkeys=' + Object.keys(j).join(',') + '\tbackground_tasks=' + JSON.stringify(j.background_tasks === undefined ? '(無し)' : j.background_tasks).slice(0, 600) + '\n'); } catch (e) { } }   // 2026-11-19 本人の枠⑤：Stop の入力に background_tasks が来るかを実物で確かめる
  // 2026-11-20 橋の枠 九：止まった時（Stop）の控えを note-stop-snap.txt に写す（一行目 at=epoch）。Stop の直後に合図で窓がすぐ起き、新しい仕事の控えで上書きされても、止まった時点の完了の札を毎分の見張り（watch-notify）が拾える。判定も知らせも変えない。写すだけ。
  if (ev === 'Stop') { try { const nsrc = process.env.TM_NOTE || 'C:/Users/user/.claude/work-note.txt', ndst = process.env.TM_NOTESNAP || 'C:/Users/user/.claude/note-stop-snap.txt'; fs.writeFileSync(ndst, 'at=' + now + '\n' + fs.readFileSync(nsrc, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { /* 止めない */ } }
  // 2026-11-21 橋の枠 十四：止まった時（Stop）の最後の返事を last-reply.txt に置く（センコが札にならない窓の返事を自分で読めるように）。頭に刻と件名、その下に本文。
  //   ＊本文は Stop の入力の last_assistant_message（transcript_path は書き込みが遅れて一つ前の返事を拾うことがあるので使わない）。毎回上書き。
  //   ＊鍵・トークン・ntfy の宛先は伏せる。4000字を超えたら頭から切り、切った事を書く。押しは turn-push.ps1 が state.json と同じ一回に載せる（押しの数を増やさない）。
  if (!process.env.TM_GATE_DIR) { try { const IF = require('path').join(__dirname, 'kakari-iki-at.txt'); let last = 0; try { last = fs.statSync(IF).mtimeMs; } catch (e) { } if (Date.now() - last >= 300000) { fs.writeFileSync(IF, String(now)); require('child_process').spawn(process.execPath, [require('path').join(__dirname, 'kakari.js'), 'nobasu'], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); } } catch (e) { /* 止めない */ } }   // 枠 1173 ③：窓が動いている間だけ一代目の生きている印を 5 分おきに伸ばす（切り離し・待たない）
  if (ev === 'Stop' && !process.env.TM_GATE_DIR) { try { require('child_process').spawn(process.execPath, [require('path').join(__dirname, 'heiretsu-check.js')], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); } catch (e) { /* 止めない */ } }   // 枠 967：並べられるのに一本の時は異変へ（切り離し・待たない）
  if (ev === 'Stop') { try { const r = replyFile(j); if (r) { fs.writeFileSync(process.env.TM_REPLY || (REPO + '/last-reply.txt'), r); } } catch (e) { /* 止めない */ } }
  /* 棚の採用（枠 二百八十一）：札を一枚書くたびに待機へ戻らない。台帳に受け取った手つかずの枠が残っていれば、一番古い枠を訳にして止まりを差し止める（stop-continue.js）。残りが減らない・上限・本人待ち・読めない時は止まらせる。 */
  if (ev === 'Stop') { try { const why = require('./stop-continue.js').decide(j); if (why) { fs.writeSync(1, JSON.stringify({ decision: 'block', reason: why })); } } catch (e) { /* 壊れた時は止まらせる側 */ } }
  let k = {}; try { k = JSON.parse(fs.readFileSync(KEY, 'utf8')); } catch (e) { /* 初回 */ }
  delete k.agents; delete k.help;   // 2026-11-20：手伝いの足し引きはやめた（数は help-count.js が bg から数える）
  // 枠 1044 足し 1（2026-12-25）：窓が手番を終えた後（ev が Stop・EndTurn・idle_prompt・Interrupted・StopFailure）は、下請けの中の道具（入力に agent_id がある PreToolUse／PostToolUse）で窓の合図（ev・evAt）を動かさない。subEv・subEvAt に分けて書く。
  //   元：12-24 23:1x〜23:5x、窓は「Waiting for 3 background agents」で手番を終えていたのに、下請けの道具の合図が ev を PostToolUse に戻し、rewake.js が「窓が作業中」と見て受信箱の一行を 1〜2 分止め（rewake.log 23:21:38・23:51:59）、見張りは EndTurn を 40 秒おきに書き直していた（inbox-watch.log）。
  //   窓の手番の中（ev が UserPromptSubmit・PreToolUse・PostToolUse）は今まで通り下請けの道具でも ev を書く（前で走る下請けの間に足跡が古びて「動きなし」にならないように）。toolAt は今まで通り全部で書く（/clear の見合わせ・stop-steps の見方を弱めない）。戻し方：turn-mark.js.bak-w1044a。
  const subOnly = !!j.agent_id && (ev === 'PreToolUse' || ev === 'PostToolUse') && /^(Stop|EndTurn|idle_prompt|Interrupted|StopFailure)$/.test(String(k.ev || ''));
  if (subOnly) { k.subEv = ev; k.subEvAt = now; } else { k.ev = ev; k.evAt = now; }
  if (ev === 'Stop') { k.stopAt = now; }   // 2026-11-20：idle_prompt が後から evAt を上書きしても、手待ちになった刻（Stop）を残す（state-decide の cardOwedAt が使う）
  if (ev === 'Stop') { stopBg(k, j); }   // 2026-11-19 本人の枠：裏の仕事の数は Stop の入力の background_tasks の type から（state-decide.js が数える）
  if (ev === 'PostToolUse') { k.toolAt = now; }   // 段の台帳の空回りの止め（stop-steps.js）が、前の block の後に道具を使ったかを見る
  if (STAT[ev]) { k.stat = STAT[ev]; k.statAt = now; }
  if (ev === 'StopFailure') {   // 2026-11-19：使用量の上限で止まった時は、返事の「resets HH:MM」からリセットの刻を取って字にする
    const pm = [j.last_assistant_message, j.error, j.message, j.reason].filter(Boolean).map(String).join(' '); const rm = pm.match(/resets?\s+(?:at\s+)?([0-9]{1,2})(?::([0-9]{2}))?\s*(am|pm)?/i);
    if (/limit|usage|rate/i.test(pm) && rm) { let h = +rm[1]; const mi = rm[2] || '00'; if (rm[3] && /pm/i.test(rm[3]) && h < 12) { h += 12; } if (rm[3] && /am/i.test(rm[3]) && h === 12) { h = 0; } k.stat = '止まり（使用量・' + String(h).padStart(2, '0') + ':' + mi + ' にリセット）'; }
    else if (/limit|usage|rate/i.test(pm)) { k.stat = '止まり（使用量）'; }
    // 枠 1115：休みの見分け（yasumi-ichi.ps1）に、公式の error の種類（authentication_failed・billing_error・rate_limit・server_error など）と出た字の頭を手元の busy.txt にだけ残す（state.json へは写さない）
    k.failKind = String(j.error || ''); k.failMsg = String(j.last_assistant_message || j.error_details || '').slice(0, 300); k.failAt = now;
  }
  const wake = ev === 'UserPromptSubmit' && isWake(j.prompt);
  // 2026-11-22 枠 八十：裏の知らせ（task-notification・system-reminder・agent-message＝止まりの関門の差し戻し・待ち手の起こし・手伝いの戻り）で始まった手番も指示ではない。
  //   起こしの一言と同じに turnAt だけ動かし、busy.txt の subj・startedAt（指示の始まり）は動かさない（04:31:35 の Stop hook feedback で startedAt が 04:31 に戻った）。
  if (ev === 'UserPromptSubmit') { k.turnAt = now; const t = wake ? '' : title(j.prompt); if (!t) { k.wakeAt = now; } else { k.subj = t; k.startedAt = now; } }
  try { userActivity(j, wake); } catch (e) { /* 止めない */ }
  try { fs.writeFileSync(KEY, JSON.stringify(k) + '\n'); } catch (e) { /* 書けなくても止めない */ }
  // 2026-12-07 枠 528（本人のヨシ 枠 532）：手番の最中でも、受信箱に新しく入った橋の合図と急ぎの行を、次の道具の後に窓へ一度だけ見せる。
  //   ＊読むだけの枠（【型：調べ】）は窓がその場で下請けへ渡し、書き替えは段の台帳に積む（今の仕事は止めない）。見せた行は inbox-midturn.txt に控え、二度は見せない。
  //   ＊戻し方：この塊を消す（turn-mark.js.bak-20261207-528）。
  const ctxMsgs = [];
  // 枠 969：窓が橋（Claude Docs）の見出しのすぐ後へ「受領…」を入れたら、その見出しの id を uketori-anchors.tsv に控える（門・台帳・詰まり番が読む uketori.js の「受けた」の元）
  if (ev === 'PostToolUse' && /^mcp__claude_ai_Claude_Docs__(update|batch)$/.test(String(j.tool_name || ''))) { try { if (!/"(error|refused)"/.test(JSON.stringify(j.tool_response || '').slice(0, 400))) { require('./uketori.js').note(j.tool_input || {}, process.env.TM_GATE_DIR || require('path').dirname(KEY)); } } catch (e) { /* 止めない */ } }
  // 枠 1044 足し 1：下請けの道具の後（agent_id がある）では見せない。見せると下請けの頼み書きに入り、inbox-midturn.txt に「見せた」と控えられて窓には出ない（12-25 00:13:46 の行は働き手の Edit の後に出た）。
  if (ev === 'PostToolUse' && !j.agent_id) {
    try {
      const pth = require('path'), IB = pth.join(pth.dirname(KEY), 'inbox.txt'), SH = pth.join(pth.dirname(KEY), 'inbox-midturn.txt');
      // 枠 1005：受信箱と見せた控えの stat が前に見た時のまま（印 tm-seen/inbox.<stat>）なら、新しい行は無い（前の回が全部控えに書いた）ので開かない
      const ibSig = statSig(IB) + '_' + statSig(SH);
      if (seenList('inbox').indexOf(ibSig) < 0) {
      const rows = fs.readFileSync(IB, 'utf8').split(/\r?\n/).filter(l => l.startsWith('[ ] ') && /橋（合図|急ぎ|止め|手伝いが落ちた|手伝いが済んだ/.test(l));
      const seen = new Set(fs.existsSync(SH) ? fs.readFileSync(SH, 'utf8').split(/\r?\n/).map(x => x.split('\t')[0]) : []);
      const fresh = rows.filter(l => !seen.has(l.slice(4, 23)));
      if (fresh.length) {
        { const sh = new Date(), z = n => String(n).padStart(2, '0'), shs = sh.getFullYear() + '-' + z(sh.getMonth() + 1) + '-' + z(sh.getDate()) + ' ' + z(sh.getHours()) + ':' + z(sh.getMinutes()) + ':' + z(sh.getSeconds()); fs.appendFileSync(SH, fresh.map(l => l.slice(4, 23) + '\t' + shs + '\t' + Math.round((sh.getTime() - new Date(l.slice(4, 23).replace(' ', 'T')).getTime()) / 1000) + '秒').join('\n') + '\n'); }   /* 枠 877：見せた刻と、入ってから見せるまでの秒も残す（鈴が窓に届くまでの遅れの記録） */
        const msg = '【手番の最中に入った枠の合図（枠 528）】' + fresh.length + '件：' + fresh.map(l => l.slice(4, 120)).join(' ／ ') + '。今の仕事は止めずに、段の切れ目を待たず橋を読み、【型：調べ】・読むだけの枠は下請け（本数の上限なし・枠 995）へ渡し、書き替えの枠は、触る書き物が今の仕事と重ならなければ受領してすぐ働き手（hataraki・本数の上限なし）に下書きを渡して同時に回し（取り込みと git は窓・作法52 三・枠 757）、重なる時だけ frame-in で積む。急ぎ（頭に【急ぎ】【型：急ぎ】・本人の言葉に「今すぐ」「先に」「急げ」）は、今の段の切れ目で書きかけを commit してから job-sync.js frame-in（本人の言葉の時は --urgent）で先に取る：今の仕事は「どこまで」付きで預かり、急ぎの札の後の resume で続きから戻る。受領の行は「受領 〈刻〉・急ぎで割り込んだ」（枠 754）。段の切れ目で node ~/.claude/job-sync.js inbox-batch（橋を読んだら --pick に bridge-pick.js の出力）を呼び、取り消し・言い直しは frame-in --cancels <前の枠の印> で未着手の段を落とす（作りかけを作ってから戻さない）・同じ書き物に触る枠は --merge で一つの台帳に・押しは同じ仕事の中でまとめて一度（枠 760）。';
        ctxMsgs.push(msg);
      }
      seenSet('inbox', ibSig.split('_')[0] + '_' + statSig(SH));   // 受信箱は読む前の stat・控えは書いた後の stat（受信箱が読む間に変わったら、次の回は印が合わず読み直す）
      }
    } catch (e) { /* 止めない */ }
    // 枠 551（2026-12-08）：走り始めてから一つの段が10分を超えたら、その場で割り直すよう窓へ一度だけ見せる（段ごとに一度・[雲]・[決] の段は数えない）。
    //   ＊段の刻は step-clock.json（段が替わったら刻み直す）。戻し方：この塊を消す（turn-mark.js.bak-20261208-551）。
    try {
      const pth = require('path'), JS = pth.join(pth.dirname(KEY), 'job-steps.txt'), SC = pth.join(pth.dirname(KEY), 'step-clock.json');
      // 枠 1005：段の台帳の stat が前に見た時のまま（印 tm-seen/steps.<stat>_<種>_<段の鍵の印>）なら、台帳を開かない。
      //   種 n＝走っている段が無い・w＝今の段が [雲]／[決]（どちらも下の決めで何もしない）。a＝今の段が [ ]：step-clock.json だけ読み、鍵が同じで、もう促した／10分前なら何もしない。それ以外は前と同じに全部見る。
      const jsSig = statSig(JS), jsMk = seenList('steps').find(v => v.startsWith(jsSig + '_'));
      let jsFull = true;
      if (jsMk) { const pp = jsMk.split('_'); if (pp[1] === 'n' || pp[1] === 'w') { jsFull = false; } else if (pp[1] === 'a') { let c0 = {}; try { c0 = JSON.parse(fs.readFileSync(SC, 'utf8')); } catch (e) { } if (c0.key && shortHash(c0.key) === pp[2] && (c0.nudged || !(now - Number(c0.since || now) > 600))) { jsFull = false; } } }
      if (jsFull) {
      const lines = fs.readFileSync(JS, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.trim());
      const job = ((lines.find(l => /^仕事:/.test(l)) || '').replace(/^仕事:[ 　]*/, ''));
      const split = ((lines.find(l => /^割り:/.test(l)) || '').replace(/^割り:[ 　]*/, ''));
      const rows = lines.filter(l => /^\[( |x|雲|決)\]/.test(l)); const idx = rows.findIndex(l => !/^\[x\]/.test(l));
      if (job && idx >= 0) {
        const cur = rows[idx], key = job + '|' + idx + '|' + cur; let c = {}; try { c = JSON.parse(fs.readFileSync(SC, 'utf8')); } catch (e) { }
        if (c.key !== key) { c = { key: key, since: now, nudged: 0 }; fs.writeFileSync(SC, JSON.stringify(c)); }
        else if (/^\[ \]/.test(cur) && !c.nudged && now - Number(c.since || now) > 600) {
          c.nudged = now; fs.writeFileSync(SC, JSON.stringify(c));
          ctxMsgs.push('【段が10分を超えた（枠 551）】段 ' + (idx + 1) + '/' + rows.length + '「' + cur.replace(/^\[ \][ 　]*/, '').slice(0, 60) + '」が ' + Math.round((now - c.since) / 60) + '分。今の割り：' + (split || 'なし') + '。この段の中で同じ形の繰り返し・触る書き物が重ならない所を手伝いに割り直して同時に出し、node ~/.claude/job-sync.js split "N本：…" で書き直す。割れない時は split --nosplit "訳" を書く。');
        }
      }
      seenSet('steps', jsSig + '_' + (job && idx >= 0 ? (/^\[ \]/.test(rows[idx]) ? 'a' : 'w') : 'n') + '_' + (job && idx >= 0 ? shortHash(job + '|' + idx + '|' + rows[idx]) : '0'));   // 枠 1005：見た時の stat（読む前）と種を印に
      }
    } catch (e) { /* 止めない */ }
    if (ctxMsgs.length) { process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: ctxMsgs.join('\n') } })); }
  }
  // 枠 823（2026-12-17）：急ぎが割り込めない元の一番（43%）は、合図が届いていても窓が今の段を仕上げてから橋を読んでいた事。手番の最中の知らせ（枠 528）は読み流せる。
  //   そこで、受けていない合図（台帳の行が「頭：橋（合図」のまま未了）が 60 秒を過ぎたら、橋を読む・受領を書く道具のほかは道具の前で断り、先に受けさせる。
  //   ＊通す道具：Claude Docs・ToolSearch・Read・SendMessage・bridge-ledger／bridge-pick／pg.js／job-sync を呼ぶ命令。合図が 30 分を超えた物と、同じ合図で 6 回断った後は通す（固まらない）。
  //   ＊戻し方：この塊を消す（turn-mark.js.bak-20261217-w823）。試しは TM_GATE_DIR で別の所の台帳を読ませる。
  if (ev === 'PreToolUse') {
    try {
      const pth = require('path'), GD = process.env.TM_GATE_DIR || pth.dirname(KEY);
      const tn = String(j.tool_name || ''), cmd = String((j.tool_input && (j.tool_input.command || j.tool_input.prompt || '')) || '');
      if (/^(Bash|PowerShell)$/.test(tn)) { try { require('./uketori.js').noteTry(cmd, GD); } catch (e) { } }   // 枠 969 の足し：frame-in を打った印（時間で切れて登録が落ちたら uketori.dropped が異変に出す）
      // 枠 969：SubagentHandback（下請けの返し）も通す。門が下請けの返しを断ると、下請けは返せず窓も受けを待つ（12-22 14:58 に二度断った）
      // 枠 985（2026-12-23）：下請け（Agent）を出す時も、枠 979 の見分け（reboot-soon.js）を通す。見込みは頼み書きの「見込み：N分」、無ければ 15 分。
      //   終わりの見込みが 04:20 を越える・04:00〜04:30・その日の 04:30 の回がまだ通っていない間は出さず、再起動の後に回す。昼は今まで通り出る。
      // 枠 985 の 3：04:20〜04:30（とその日の 04:30 の回が通るまでの 06:00 まで・枠 1116 で一時間前へ）に窓の下請け（入力に agent_id がある物）がまだ動いていたら、
      //   道具を断って「途中の分と続きの始め方を tsuzuki/<agent_id>.md に書いて返す」ようにさせる。書く Write だけは通す。別の窓・claude -p の働き手には agent_id が無いので掛からない。
      //   裏取り 1 回目の直し：返し（SubagentHandback・SendMessage）は通す。claude -p の働き手（CLAUDE_CODE_ENTRYPOINT が sdk-…・idle-wake.js:23 と同じ見分け）の下請けには掛けない。
      //   一つの下請けにつき一度、受信箱に「続きの頼み書きで出し直す」行を入れる（再起動の後に起きた窓が受信箱から拾う）。
      if (j.agent_id && !String(process.env.CLAUDE_CODE_ENTRYPOINT || '').startsWith('sdk-') && !/^(SubagentHandback|SendMessage)$/.test(tn)) {
        const tz = pth.join(pth.dirname(KEY), 'tsuzuki'), tf = pth.join(tz, String(j.agent_id).replace(/[^A-Za-z0-9_-]/g, '') + '.md');
        const nd = new Date((Number(process.env.RS_NOW) || Date.now() / 1000) * 1000), hm = nd.getHours() * 60 + nd.getMinutes(), z2 = n => String(n).padStart(2, '0');
        const dn = fs.existsSync(pth.join(process.env.RS_ROOT || pth.dirname(KEY), 'reboot-done-' + nd.getFullYear() + '-' + z2(nd.getMonth() + 1) + '-' + z2(nd.getDate()) + '-05.txt'));
        const late = false && ((hm >= 4 * 60 + 20 && hm < 4 * 60 + 30) || (hm >= 4 * 60 + 30 && hm < 6 * 60 && !dn));   // 枠 1227（2026-12-30）：決まった時刻の再起動は無い（12-28 21:32 に無効）。04:20 で区切らせる帯は外した（写し turn-mark.js.bak-20261230-w1227）
        const fp = String((j.tool_input && j.tool_input.file_path) || '').replace(/\\/g, '/').toLowerCase();
        if (late && !(tn === 'Write' && fp === tf.replace(/\\/g, '/').toLowerCase())) {
          try { fs.mkdirSync(tz, { recursive: true }); } catch (e) { }
          try { const ask = tf.replace(/\.md$/, '.asked'); if (!fs.existsSync(ask)) { fs.writeFileSync(ask, String(Math.floor(Date.now() / 1000))); const st = d0 => d0.getFullYear() + '-' + z2(d0.getMonth() + 1) + '-' + z2(d0.getDate()) + ' ' + z2(d0.getHours()) + ':' + z2(d0.getMinutes()) + ':' + z2(d0.getSeconds()); fs.appendFileSync(pth.join(pth.dirname(KEY), 'inbox.txt'), '[ ] ' + st(new Date()) + '  下請けの続き（枠 985・04:20 で区切らせた）：' + tf.replace(/\\/g, '/') + ' を読み、書かれた頼み書きで下請けを出し直す（本人の声は待たない）。書かれていなければ、元の段の頼み書きで出し直す\n'); } } catch (e) { }
          process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: '【04:20 を過ぎた・下請けは区切って返す（枠 985）】04:30 に再起動する。ほかの道具は使わず、今までに済んだ分・途中の物の在りか・続きの始め方（再起動の後にそのまま頼み直せる頼み書き）を Write で ' + tf.replace(/\\/g, '/') + ' に書き、返しの頭に「続き：' + tf.replace(/\\/g, '/') + '」と書いてすぐ返す。途中の物は消さない。' } }));
          process.exit(0);
        }
      }
      if (tn === 'Agent') {
        const mm = cmd.match(/見込み[：:]\s*([0-9]+)\s*分/), mins = mm ? Number(mm[1]) : 15;
        // 枠 1005：node をもう一本起こさず require で同じ決めを引く（前は spawnSync・終了コード 3 で断った。訳の字は同じ）
        let rsWhy = ''; try { rsWhy = require('./reboot-soon.js').check(mins); } catch (e) { }   // 枠 1005 裏取り：投げても下の受領待ちの門へ進む（前の spawnSync と同じ）
        if (rsWhy) {
          process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: '【再起動の前は下請けを出さない（枠 985）】見込み ' + mins + ' 分の下請け：' + String(rsWhy).trim() + '。この下請けは再起動の後に出す（台帳の段は残す）。' } }));
          process.exit(0);
        }
      }
      const pass = /^mcp__claude_ai_Claude_Docs__|^ToolSearch$|^Read$|^SendMessage$|^SubagentHandback$/.test(tn) || (/^(Bash|PowerShell)$/.test(tn) && /bridge-ledger|bridge-pick|pg\.js|job-sync/.test(cmd));
      // 枠 1000（12-23・本人「直して」）：受領を書けるのは窓だけなので、受領待ちの門は agent_id の無い手（窓と claude -p の働き手の本体）だけに効かせる。下請け（入力に agent_id がある物）は止めない。窓の門は今のまま。
      if (!pass && !j.agent_id) {
        const nowS = Date.now() / 1000;
        // 枠 969：受けたかの決めは uketori.js 一つ（台帳の字を門が別に数えない）。受領が橋に書けた（Docs の update を PostToolUse で控えた）次の道具で開く。
        // 枠 1005：門の材料（uketori.js の load が読む 11 の控え）の stat が前に見た時のままで、その時に「受けていない鈴が一つも無い・60 秒より若い鈴も無い」と出ていれば、
        //   控えを開かずに同じ答え（断る物なし）を使う（鈴の古さは時間とともに増えるだけなので、材料が同じなら後から断る物は出ない）。印は tm-seen/gate.<stat の印>_<見た刻>。120 秒を過ぎた印は使わない。
        //   作り値（UK_*）の時は印を使わない。それ以外は前と同じに uketori.js の gateLate と同じ決めで全部見る。
        const UKF = ['orders-open.tsv', 'job-sync.log', 'bridge-pick-last.json', 'uketori-anchors.tsv', 'senko-bells.tsv', 'frames-in.jsonl', 'inbox.txt', 'job-steps.txt', 'frame-flow.tsv', 'uketori-tries.tsv', 'uketori-held.tsv'];
        const ukEnv = !!(process.env.UK_NOW || process.env.UK_JOB !== undefined || process.env.UK_HOME || process.env.UK_OC);
        const ukSig = shortHash(UKF.map(f => statSig(pth.join(GD, f))).concat([statSig(pth.join(__dirname, 'uketori.js')), statSig('C:/Users/user/Desktop/mahjong/koushu-handan/orders-count.js')]).join('|'));
        const ukMk = ukEnv ? null : seenList('gate').find(v => v.startsWith(ukSig + '_') && Math.floor(nowS) - Number(v.split('_')[1]) >= 0 && Math.floor(nowS) - Number(v.split('_')[1]) <= 120);
        let late = [];
        if (!ukMk) {
          const U = require('./uketori.js'), L = U.load(GD, Math.floor(nowS));
          const bells = U.pending(null, null, L, { gate: true }).filter(p => p.kind === 'bell');   // gateLate と同じ（pending → 鈴 → 60 秒〜30 分）
          late = bells.filter(p => L.now - p.t0 >= 60 && L.now - p.t0 <= 1800).map(p => [p.mark, p.need]);   // 枠 980：足りない物（どの枠に「受領 〈印〉」か）も渡す
          if (!ukEnv && !late.length && !bells.some(p => L.now - p.t0 < 60)) { seenSet('gate', ukSig + '_' + L.now); }
        }
        if (late.length) {
          const GF = pth.join(GD, 'urgent-gate.json'); let g = {}; try { g = JSON.parse(fs.readFileSync(GF, 'utf8')); } catch (e) { g = {}; }
          const mk = late[0][0], n = Number(g[mk] || 0);
          if (n < 6) {
            g[mk] = n + 1; try { fs.writeFileSync(GF, JSON.stringify(g)); } catch (e) { }
            try { fs.appendFileSync(pth.join(GD, 'urgent-gate.log'), new Date().toISOString() + '\t断った\t' + mk + '\t' + tn + '\n'); } catch (e) { }
            process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: '【受けていない橋の合図（枠 823）】枠の印 ' + mk + ' の合図が ' + Math.round((nowS - Date.parse(String(mk).replace(' ', 'T')) / 1000) / 60) + ' 分受けられていない（' + late.length + '件）。今の段の続きより先に、鈴が名指した枠の見出しのすぐ下に「受領 ' + mk + '」で始まる受領を書く（足りない物：' + String(late[0][1] || '').slice(0, 120) + '）。橋を全文で読まなくてよい。台帳は bridge-ledger.js で閉じる。急ぎなら書きかけを commit して frame-in --urgent。済んだら今の段へ戻る（' + (n + 1) + '/6 回目）。' } }));
            process.exit(0);
          }
        }
      }
    } catch (e) { /* 止めない */ }
  }
  // 枠 1166 足し 2（2026-12-28・本人 21:51「最優先は他をもう一切出さない」「伝えるじゃなくて作り方をそうしないとダメ」）：最優先の錠。
  //   saiyusen.txt（書き手は kakari.js の旗の写し）の一行目が枠の番号 N の間は、頼み書きに枠 N の名指し（「枠 N」「Frame N」「wN」「担当の枠：N」）が無い下請けを起こさない。
  //   断った物は saiyusen.log に一行「HH:mm:ss refused <頼み書きの枠> while 最優先 N」。ファイルが無い・空・一行目が数でない時は何もしない。
  //   試しは TM_GATE_DIR で別の所の saiyusen.txt を読ませる。戻し方：この塊を消す。
  if (ev === 'PreToolUse' && /^(Agent|Task)$/.test(String(j.tool_name || ''))) {
    let lockN = '', pr = '', SD = '';
    try {
      const pth = require('path'); SD = process.env.TM_GATE_DIR || pth.dirname(KEY);
      lockN = ((fs.readFileSync(pth.join(SD, 'saiyusen.txt'), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)[0] || '').trim().match(/^[0-9]+$/) || [])[0] || '';
      pr = String((j.tool_input && j.tool_input.prompt) || '');
    } catch (e) { lockN = ''; }
    if (lockN) {
      const names = re => { const out = []; let m; while ((m = re.exec(pr))) { out.push(m[1]); } return out; };
      const refs = names(/(?:枠|[Ff]rame|担当の枠[：:])[ 　]*([0-9]+)(?![0-9])/g).concat(names(/(?<![A-Za-z0-9])w([0-9]{3,})(?![0-9])/g));
      if (refs.indexOf(lockN) < 0) {
        const d0 = new Date(), z2 = n => String(n).padStart(2, '0'), other = refs[0] || '-';
        try { fs.appendFileSync(require('path').join(SD, 'saiyusen.log'), z2(d0.getHours()) + ':' + z2(d0.getMinutes()) + ':' + z2(d0.getSeconds()) + ' refused ' + other + ' while 最優先 ' + lockN + '\n'); } catch (e) { }
        process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: '【最優先の錠（枠 1166）】最優先は枠 ' + lockN + '。枠 ' + lockN + ' の仕事のほかは下請けを起こさない（頼み書きに「枠 ' + lockN + '」が無い' + (other !== '-' ? '・名指しは枠 ' + other : '') + '）。' } }));
        process.exit(0);
      }
    }
  }
  // 枠 933（2026-12-20・本人「拾い集めだけ Sonnet、見極めは Opus」）：下請けを起こす時、頼み書きの「段の種：」とモデルが合わなければ起こさない。通した物は agent-model.tsv に残し、札（bridge-card.js）が読む。
  //   ＊戻し方：この塊を消す（turn-mark.js.bak-20261220-w933）。試しは TM_GATE_DIR で別の所に書かせる。
  if (ev === 'PreToolUse' && /^(Agent|Task)$/.test(String(j.tool_name || ''))) {
    try {
      const pth = require('path'), GD = process.env.TM_GATE_DIR || pth.dirname(KEY), ti = j.tool_input || {}, ty = String(ti.subagent_type || 'general-purpose'), md = String(ti.model || '').toLowerCase();
      if (!/^(fork|shireitou|web-fetch|claude-code-guide|statusline-setup)$/.test(ty)) {   // モデルが決まっている型（fork は窓と同じ）は見ない
        const kind = (/段の種[：:][ 　]*(拾い集め|書き替え|見極め)/.exec(String(ti.prompt || '')) || [])[1] || '';
        const why = !kind ? '頼み書きに「段の種：拾い集め」「段の種：書き替え」「段の種：見極め」のどれかの一行が無い' : (kind === '拾い集め' ? (/^(sonnet|haiku)$/.test(md) ? '' : '拾い集め（読むだけ）は model: sonnet を名指しする') : (md === 'opus' ? '' : kind + 'は model: opus を名指しする'));
        if (why) { process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: '【下請けの振り分け（枠 933・作法63）】' + why + '。読むだけの洗い出し・拾い集め＝sonnet／書き替え・「済んだ」の確かめ・元を決める見極め＝opus。直して起こし直す。' } })); process.exit(0); }
        let fr = ''; try { fr = (/^仕事:.*?枠 ([0-9]+)/m.exec(fs.readFileSync(pth.join(GD, 'job-steps.txt'), 'utf8')) || [])[1] || ''; } catch (e) { }
        if (process.env.TM_FRAME) { fr = process.env.TM_FRAME; }
        { const tn = /担当の枠[：:][ 　]*([0-9]+)/.exec(String(ti.prompt || '')); if (tn) { fr = tn[1]; } }   // 枠 967：枠を丸ごと下請けに渡す時は、その枠の数に数える（今の仕事の枠に積まない）   // 枠 950：作り値（試しの時だけ・段の台帳を書かずに枠を名指す）
        // 枠 950（2026-12-22）：段の種ごとの深さ（effort）と、下請けの数の上限。元の実測は reports/w950.md。
        //   深さ：拾い集め＝low・書き替え＝medium・見極め＝high（頼み書きに effort を名指しする）。出来が落ちた種は深さを戻す。
        //   同時：手元の本数の上限なし・一枠の上限なし・空きメモリの床なし・雲は出せるだけ全部（枠 991・992・994・995 の本人の決め・下の capR と床。995 で 8 本と床 1500MB を外した）。前の決め（同時 3 本・一枠 8 本）の元の実測は 12-11〜12-22・reports/w950-count.txt。
        //   同時の数え方（裏取り二回目の指摘 3 で元の実測と揃えた）：id ごとに start と stop を刻の順に組み、最後が start で 45 分以内の物を走りに数える（起こし直した物も数える）。型は上の行と同じ物（fork・shireitou など）を除く。reports/w950-count.js と同じ単位。写し turn-mark.js.bak-20261222-w950c。
        //   上限に当たったら起こさず、残りは窓が自分で順に回す（仕事は落とさない）。作り値：TM_CAP_FRAME・TM_CAP_RUN・URA_LOG。戻し方：turn-mark.js.bak-20261222-w950。
        const EFF = { '拾い集め': 'low', '書き替え': 'medium', '見極め': 'high' }, ef = String(ti.effort || '').toLowerCase();
        const deny = m => { process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: m } })); process.exit(0); };
        if (ef !== EFF[kind]) { deny('【下請けの深さ（枠 950）】' + kind + 'は effort: ' + EFF[kind] + ' を名指しする（拾い集め＝low・書き替え＝medium・見極め＝high）。直して起こし直す。'); }
        const capF = +(process.env.TM_CAP_FRAME || Infinity), capR = +(process.env.TM_CAP_RUN || Infinity);   // 枠 995（12-23 11:3x・本人の決め）：手元の本数の上限を外す（8 本→上限なし）。   // 枠 994（12-23 10:3x・本人の決め）：992 の 5 本を 8 本に   // 枠 992（12-23 10:1x・本人の決め）：パソコンで同時に走らせる下請けはいつも 5 本（裏取り係は外す・空きメモリの床は残す）   // 枠 991（12-23 09:4x・本人の決め）：一枠 8 本と同時の本数の上限を外した。代わりに空きメモリの床（下）で止める（戻し方：turn-mark.js.bak-20261223-w991）   // 枠 989（12-23・本人の決め「最大にしろ」）：3 → 6。耐えられる本数を測って上げ下げする（戻し方：turn-mark.js.bak-20261223-w989）
        // 枠 1005：上限が無い（Infinity）時は、数えても断りに当たらないので台帳を開かない（開くたびに見張りの読みで 1〜9 秒待たされる）。上限を作り値で渡した時は今まで通り数える
        let nF = 0; if (fr && isFinite(capF)) { try { nF = fs.readFileSync(pth.join(GD, 'agent-model.tsv'), 'utf8').split('\n').filter(l => l.split('\t')[1] === fr).length; } catch (e) { } }
        const uraEx = ty === 'uradori';   // 枠 950 裏取りの直し：裏取り係（947）は上限で外さない（深さの決めだけ見る）
        if (fr && nF >= capF && !uraEx) { deny('【下請けの上限（枠 950）】枠 ' + fr + ' で起こした下請けは ' + nF + ' 本（一枠 ' + capF + ' 本まで）。この段は起こさず、窓が自分で順に回す。'); }
        let nR = 0; if (isFinite(capR)) try { const la = {}, tyOf = {}, lim = Math.floor(Date.now() / 1000) - 2700; fs.readFileSync(process.env.URA_LOG || pth.join(GD, 'subagents.jsonl'), 'utf8').split('\n').forEach(l => { try { const r = JSON.parse(l); if (r.ev !== 'start' && r.ev !== 'stop') { return; } if (r.ev === 'start' && r.type) { tyOf[r.id] = r.type; } const p = la[r.id]; if (!p || r.at > p.at || (r.at === p.at && r.ev === 'stop')) { la[r.id] = { ev: r.ev, at: r.at }; } } catch (e) { } }); nR = Object.keys(la).filter(k => la[k].ev === 'start' && la[k].at >= lim && !/^(fork|shireitou|web-fetch|claude-code-guide|statusline-setup)$/.test(String(tyOf[k] || 'general-purpose'))).length; } catch (e) { }
        const freeMB = +(process.env.TM_FREE_MB || Math.floor(require('os').freemem() / 1048576)), floorMB = +(process.env.TM_FLOOR_MB || 0);   // 枠 995（本人の決め）：991 の空きメモリ 1500MB の床も外す（作り値の試しは TM_FLOOR_MB で）。
        if (freeMB < floorMB && !uraEx) { deny('【空きメモリの床（枠 991）】空きメモリが ' + freeMB + 'MB（' + floorMB + 'MB を下回った）。この下請けは起こさず、走っている物が終わって空きが戻ってから起こす。'); }
        if (nR >= capR && !uraEx) { deny('【下請けの上限（枠 950）】今走っている下請けが ' + nR + ' 本（同時 ' + capR + ' 本まで・45 分以内に起こして止まっていない物）。終わるのを待たずに、この段は窓が自分で回す。'); }
        fs.appendFileSync(pth.join(GD, 'agent-model.tsv'), [new Date(Date.now() + 324e5).toISOString().slice(0, 19).replace('T', ' '), fr, kind, md, ty, String(ti.description || '').replace(/[\t\r\n]/g, ' ').slice(0, 60), ef].join('\t') + '\n');
      }
    } catch (e) { /* 止めない */ }
  }
  // 枠 1045 の 1（2026-12-25）：Grep の道具を ~/.claude（か家の頭）の丸ごとに掛けると、会話の記録（projects/ の数 GB）まで歩いて 20 秒で切れる（12-22〜24 に 8 回・glob を付けても 4/10 回切れた）。
  //   Bash の grep -r は block-wait.js（枠 877 の続き）が止めているので、ここは道具の Grep だけ。下の段（skills・hooks など）かファイルを名指しすれば通る。前の事は omoide.js。戻し方：この塊を消す。
  if (ev === 'PreToolUse' && String(j.tool_name || '') === 'Grep') {
    try {
      const ti = j.tool_input || {}, home = String(process.env.TM_HOME || require('os').homedir()).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
      const norm = p => String(p || '').replace(/\\/g, '/').replace(/^~(?=\/|$)/, home).replace(/^\/([a-z])\//i, (m, d) => d + ':/').replace(/\/+$/, '').toLowerCase();
      const p = norm(ti.path || '');   // path を書かない Grep（下請けの cwd は ~/.claude）は見ない：切れた 8 回は全部 path に名指しした物で、書かない物の切れ方は数えていない
      // 裏取りの推し：~/.claude/projects（とその下の置き場）を名指しした Grep も断る。その下の一本のファイルは通す
      const proj = home + '/.claude/projects', inProj = p && (p === proj || p.startsWith(proj + '/')) && !(() => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } })();
      if (p && (p === home + '/.claude' || p === home || inProj)) {
        process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: '【広い Grep（枠 1045）】' + (p === home ? '家の頭' : inProj ? '~/.claude/projects' : '~/.claude') + ' を丸ごと探す Grep は会話の記録（projects/）まで歩き、20 秒で切れる（12-22〜24 に 8 回）。下の段（例 ~/.claude/skills）かファイルを path に名指しして打ち直す。前の枠の事は node ~/.claude/omoide.js で探す。' } }));
        process.exit(0);
      }
    } catch (e) { /* 止めない */ }
  }
  if (!STAT[ev]) { process.exit(0); }
  try {
    const raw = fs.readFileSync(SJ, 'utf8').replace(/^\uFEFF/, ''); const s = JSON.parse(raw);
    if (STAT[ev]) { s.ev = ev; s.evAt = now; s.statAt = now; }
    // 2026-11-19 11:55 本人の枠：状態を決める所は一つ（リポジトリ直下の state-decide.js）。ここは合図を書いた後、その結果を写すだけ
    try { const SD = require('C:/Users/user/Desktop/mahjong/koushu-handan/state-decide.js'); const d = SD.decide(SD.gather(1)); s.stat = d.stat; s.detail = d.detail; s.help = d.help; /* 2026-11-22 枠 七十七：段の欄（sDone・sNow・sNowAt・sNext・steps）は書かない。書き手は inbox-watch.ps1 の Publish-Status 一人（ここで sNow だけ替えると N/M と別の刻の物になった） */ s.cardOwedAt = d.cardOwedAt || 0; s.cardOwedEta = d.cardOwedEta || 0; } catch (e) { s.stat = k.stat || s.stat; }
    s.at = now;
    // 2026-11-22 枠 八十：件名（subj）・開始（startedAt）・見込み（mikomi）はここで書かない。書き手は見張り（inbox-watch.ps1 の Publish-Status）一人で、
    //   元は控え（work-note.txt）の「件名:」「見込み:」と、その件名（と印）が替わった刻（work-started.txt）。前はここが busy.txt の古い subj（next）と今の刻を入れ、
    //   04:31:35 に brief.txt が「subj: next・開始 04:31・見込み 未記入」になった。ここは合図（ev・evAt・statAt）と状態の決め所の結果だけを写す。
    fs.writeFileSync(SJ, JSON.stringify(s));
    // 押しはこの台本では行わない（同期の hook は終わるまで Claude を止めるため）。settings.json の別の hook（turn-push.ps1・async: true）が裏で押す。
  } catch (e) { /* 止めない */ }
  process.exit(0);
}
let buf = '', done = false; const fin = () => { if (done) { return; } done = true; let j = {}; try { j = JSON.parse(buf); } catch (e) { /* 読めなくても止めない */ } go(j); };
const tm = setTimeout(fin, 1500);
process.stdin.on('data', d => { buf += d; });
process.stdin.on('end', () => { clearTimeout(tm); fin(); });
process.stdin.on('error', () => { clearTimeout(tm); fin(); });
