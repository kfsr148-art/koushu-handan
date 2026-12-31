// queue-next.js — 「手待ちの窓に次を入れてよいか」を一か所で決める（2026-11-22 枠 百四十七）。
//   使い方：node queue-next.js        → JSON を一行（{next:false,why:…} か {next:true,head,reason,hash,counts}）
//   モジュール：require('./queue-next.js').queueNext() ／ rewake.js が idle_prompt の待ちの中で30秒おきに呼ぶ。
//   ＊数え手は job-sync.js の count（段・順番待ち・受信箱。合図だけの行と決め待ちの行は数えない）。
//   ＊入れない時（why に訳）：claude -p／ヨシ待ち（控えの種類・印・段の先頭が決）／段の先頭が雲待ち／雲の走り待ち（waiting・ack）／裏の手伝いが走る／
//     再起動の帯（05:25〜06:15（枠 892：再起動が 05:30 に移ったので合わせた・前は 02:55〜04:45））／使用量の止まり／残りが無い。stop-steps.js の ordersBlock と同じ門（Stop は補助・こちらが本線）。
//   ＊作り値：QN_ROOT（~/.claude の置き場）・QN_NOW（今の epoch）・QN_ENTRY（CLAUDE_CODE_ENTRYPOINT の代わり）・QN_JS（job-sync.js の道）・HC_PATH
'use strict';
const fs = require('fs'), cp = require('child_process'), path = require('path'), crypto = require('crypto');
const ROOT = (process.env.QN_ROOT || 'C:/Users/kokoa/.claude').replace(/\\/g, '/');

function queueNext() {
  const NOW = Number(process.env.QN_NOW) || Math.floor(Date.now() / 1000);
  const rd = f => { try { return fs.readFileSync(ROOT + '/' + f, 'utf8').replace(/^\uFEFF/, ''); } catch (e) { return ''; } };
  const no = why => ({ next: false, why: why });
  const entry = String(process.env.QN_ENTRY !== undefined ? process.env.QN_ENTRY : (process.env.CLAUDE_CODE_ENTRYPOINT || ''));
  if (entry.startsWith('sdk-')) { return no('claude -p'); }
  const env = Object.assign({}, process.env, { JS_ROOT: ROOT });
  if (process.env.QN_NOW) { const d = new Date(NOW * 1000), z = n => String(n).padStart(2, '0'); env.JS_NOW = d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()) + ':' + z(d.getSeconds()); }
  let c = null;
  try {
    const r = cp.spawnSync(process.execPath, [process.env.QN_JS || (ROOT + '/job-sync.js'), 'count'], { env: env, timeout: 8000, windowsHide: true, encoding: 'utf8' });
    c = JSON.parse(String(r.stdout || '').trim().split('\n').pop());
  } catch (e) { return no('count が読めない：' + e.message); }
  if (!c || !Array.isArray(c.steps) || !Array.isArray(c.waits) || !Array.isArray(c.inbox)) { return no('count の形が違う'); }
  const note = rd('work-note.txt');
  const mk = (/^印[:：][ 　]*([^ 　\r\n]+)/m.exec(note) || [])[1] || '';
  const wt = ((/^待ち[:：][ 　]*(.*)$/m.exec(note) || [])[1] || '').trim();
  const kind = ((/^種類[:：][ 　]*(.*)$/m.exec(note) || [])[1] || '').trim();
  const yopen = rd('yoshi-open.tsv').split(/\r?\n/).map(l => l.split('\t')[0].trim()).filter(Boolean);
  if (c.waitFirst === '決' || /ヨシ待ち/.test(kind) || (mk && yopen.indexOf(mk) >= 0 && wt && !/^(なし|無し|—)$/.test(wt))) { return no('ヨシ待ち'); }
  if (c.waitFirst === '雲') { return no('段の先頭が雲待ち'); }
  const km = /^state=(.*)$/m.exec(rd('kumo-wait.txt')), kst = km ? km[1].trim() : '';
  const kwf = /^workflow=(.*)$/m.exec(rd('kumo-wait.txt')), kwork = kwf ? kwf[1].trim() : '';
  if ((kst === 'waiting' || kst === 'ack') && !/^clock:/.test(kwork)) { return no('雲の走り待ち'); }
  let helpRun = 0; try { helpRun = require(process.env.HC_PATH || 'C:/Users/kokoa/Desktop/mahjong/koushu-handan/help-count.js').helpCount(JSON.parse(rd('busy.txt')), NOW).run; } catch (e) { }
  if (helpRun > 0) { return no('裏の手伝い ' + helpRun + '本'); }
  const d = new Date(NOW * 1000), hm = d.getHours() * 60 + d.getMinutes();
  void hm;   // 紙 1983：朝の再起動は無い（枠 1227）ので刻の帯を外した
  let uh = ''; try { uh = String(cp.spawnSync(process.execPath, [ROOT + '/reboot-hold.js', '--usage-only'], { env: Object.assign({}, process.env, { RH_ROOT: ROOT }), timeout: 8000, windowsHide: true }).stdout || '').trim(); } catch (e) { }
  if (uh) { return no('使用量の止まり：' + uh.slice(0, 60)); }
  const counts = { steps: c.steps.length, waits: c.waits.length, inbox: c.inbox.length };
  if (!counts.steps && !counts.waits && !counts.inbox) { return no('残り0'); }
  const head = counts.steps ? ('次の段：' + c.steps[0]) : (counts.waits ? (c.waits[0].at + ' ' + c.waits[0].head) : c.inbox[0].slice(0, 60));
  const hash = crypto.createHash('sha1').update(JSON.stringify({ s: c.steps, w: c.waits.map(x => x.at), i: c.inbox })).digest('hex').slice(0, 12);
  const reason = '順番待ちの次を読む：' + head + '（段 ' + counts.steps + '・順番待ち ' + counts.waits + '件・受信箱の未処理 ' + counts.inbox + '件。~/.claude/orders-open.tsv の未了・全文は orders-full.jsonl。着手する時は node ~/.claude/job-sync.js frame-in（前の行を引き継ぐ時は --from）で件名・段・枠を同じ手で書き替える。済んだ行・当たらない行は台帳を閉じる）';
  return { next: true, head: head, reason: reason, hash: hash, counts: counts };
}
// 枠 1001・1002（2026-12-23・推しの A＋B・元 reports/w1001-ochi.md）：Stop の差し戻し。`node queue-next.js stop` で回す（block の時だけ {"decision":"block",…} を一行出す・ほかは何も出さない・いつも exit 0）。
//   A：下請けの列 sub-queue.tsv に行があり、今走っている下請けの本数が直前 30 分の高い所より少ない → 「列の先頭を起こす：<行>」。
//      本数は tsumari-ban.js ⑫・turn-mark.js:203・heiretsu-check.js runCount と同じ数え方（subagents.jsonl を id ごとに start・stop の刻の順に組み、最後が start で 45 分以内・fork 等は数えない）。ura-ended.json は引かない。
//      ＊揃える所：枠 1002 で ura.js に「走っている手の一覧」の関数（w1002-ochi.md）が入ったら、ここ（runningAt）と ⑫・turn-mark・heiretsu-check をその一つに差し替える。
//      列は heiretsu-check.js の wakeable()（列 sub-queue.tsv の行＋下請けの付いていない待ちの枠）を require で呼ぶ（HEIRETSU_HOME・HEIRETSU_NOW を ROOT・NOW に合わせてから）。呼べない時は sub-queue.tsv の行だけで見る。
//   B の絞り：Stop の入力の session_id（作り値 QN_SESSION）があれば、start の tp（下請けの記録の道）にその session_id を含む物だけを見る（claude -p の働き手が出した下請けの返しで窓を差し戻さない）。tp の無い start は見る。
//   B：下請けの返し（subagents.jsonl の stop）の後、その id に次の手が無い → 「返しの手当てが無い：<id>」。次の手＝同じ id の後の start（起こし直し・SendMessage）か、
//      手当て済みの印 sub-handled.tsv（窓が node ~/.claude/sub-queue.js handled <id> で書く・id の頭 6 字以上で当てる）。見るのは SUB_SINCE（入れた刻）より後で 3 時間以内の返し。
//   同じ字の差し戻しは 3 回まで（queue-next-stop.json に字ごとの回数・6 時間で忘れる）。claude -p・一枠済んだ印 clear-want.txt（15 分以内）・再起動の帯・使用量の止まりでは差し戻さない。
//   作り値：QN_ROOT・QN_NOW・QN_ENTRY・QN_URA_LOG（subagents.jsonl の道）・SH_FILE・QN_SUB_SINCE・QN_SESSION・QN_HC_JS（heiretsu-check.js の道）。列は ROOT/sub-queue.tsv。戻し方：queue-next.js.bak-20261223-w1001b（裏取り 1 回目の直しの前は .bak-20261223-w1001c）。
const SUB_SINCE = Number(process.env.QN_SUB_SINCE) || 1798006616;   // 2026-12-23 15:16:57（入れた刻。前の返しは数えない）
const SUB_SKIP = /^(fork|shireitou|web-fetch|claude-code-guide|statusline-setup)$/;
function subEvents() {
  let t = ''; try { const f = process.env.QN_URA_LOG || (ROOT + '/subagents.jsonl'); const st = fs.statSync(f), n = Math.min(st.size, 400000), fd = fs.openSync(f, 'r'), b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, st.size - n); fs.closeSync(fd); t = b.toString('utf8'); } catch (e) { t = ''; }
  const ev = [], tyOf = {}, descOf = {}, tpOf = {};
  t.split('\n').forEach(l => { try { const r = JSON.parse(l); if (!r || !r.id || (r.ev !== 'start' && r.ev !== 'stop')) { return; } if (r.ev === 'start' && r.type) { tyOf[r.id] = r.type; } if (r.ev === 'start' && r.tp) { tpOf[r.id] = String(r.tp); } if (r.desc) { descOf[r.id] = r.desc; } ev.push({ ev: r.ev, id: r.id, at: Number(r.at) || 0 }); } catch (e) { } });
  ev.sort((p, q) => p.at - q.at || (p.ev === q.ev ? 0 : (p.ev === 'start' ? -1 : 1)));
  return { ev, tyOf, descOf, tpOf };
}
function runningAt(E, T) {   // ⑫ と同じ（ura-ended は引かない・上の「揃える所」）
  const la = {};
  E.ev.forEach(r => { if (r.at > T) { return; } la[r.id] = r; });
  return Object.keys(la).filter(k => { const r = la[k]; return r.ev === 'start' && r.at >= T - 2700 && !SUB_SKIP.test(String(E.tyOf[k] || 'general-purpose')); }).length;
}
function wakeableOf(NOW) {   // heiretsu-check.js の wakeable() を呼ぶ（書き替えない）。呼べなければ null
  //   裏取り 2 回目の直し：HEIRETSU_HOME・HEIRETSU_NOW は元の値を控えて finally で戻す（元が無ければ消す）。heiretsu-check.js は頭で HOME・now を読むので、毎回 require.cache から外して今の ROOT・NOW で読み直す。
  const keep = { HEIRETSU_HOME: process.env.HEIRETSU_HOME, HEIRETSU_NOW: process.env.HEIRETSU_NOW };
  try {
    const hc = require.resolve(process.env.QN_HC_JS || 'C:/Users/kokoa/.claude/heiretsu-check.js');
    process.env.HEIRETSU_HOME = ROOT; process.env.HEIRETSU_NOW = String(NOW);
    delete require.cache[hc];
    const w = require(hc).wakeable();
    return w && typeof w.n === 'number' ? w : null;
  } catch (e) { return null; }
  finally { Object.keys(keep).forEach(k => { if (keep[k] === undefined) { delete process.env[k]; } else { process.env[k] = keep[k]; } }); }
}
function subStop(session) {
  const NOW = Number(process.env.QN_NOW) || Math.floor(Date.now() / 1000);
  const rd = f => { try { return fs.readFileSync(ROOT + '/' + f, 'utf8').replace(/^\uFEFF/, ''); } catch (e) { return ''; } };
  const pass = why => ({ block: false, why: why });
  const entry = String(process.env.QN_ENTRY !== undefined ? process.env.QN_ENTRY : (process.env.CLAUDE_CODE_ENTRYPOINT || ''));
  if (entry.startsWith('sdk-')) { return pass('claude -p'); }
  const cw = rd('clear-want.txt').trim();
  if (cw) { const at = Date.parse(String(cw.split('\t')[0] || '').trim().replace(' ', 'T')) / 1000; if (!isNaN(at) && NOW - at >= -60 && NOW - at < 900) { return pass('一枠済んだ印 clear-want.txt'); } }
  const d = new Date(NOW * 1000), hm = d.getHours() * 60 + d.getMinutes();
  void hm;   // 紙 1983：朝の再起動は無い（枠 1227）ので刻の帯を外した
  const E = subEvents();
  const lines = [], keys = [];
  // A：列の先頭と本数の落ち。列は heiretsu-check.js の wakeable()（列の行＋下請けの付いていない待ちの枠）。呼べない時は sub-queue.tsv の行だけ。
  let qRow = ''; try { qRow = (fs.readFileSync(ROOT + '/sub-queue.tsv', 'utf8').replace(/^\uFEFF/, '').split('\n').find(l => l.trim() && !/^#/.test(l.trim())) || '').replace(/\r$/, '').trim(); } catch (e) { qRow = ''; }
  const W = wakeableOf(NOW), wN = W ? W.n : (qRow ? 1 : 0);
  const head = qRow ? qRow.replace(/\t/g, ' ｜ ') : (W && W.frames && W.frames.length ? '枠 ' + W.frames[0] + '（下請けの付いていない待ちの枠）' : '');
  let nowN = 0, peak = 0;
  if (wN > 0 && head) {
    nowN = runningAt(E, NOW);
    const ts = [NOW - 1800, NOW]; E.ev.forEach(r => { if (r.at >= NOW - 1800 && r.at <= NOW) { ts.push(r.at); } });
    ts.forEach(T => { peak = Math.max(peak, runningAt(E, T)); });
    if (nowN < peak) { const s = '列の先頭を起こす：' + head; keys.push(s); lines.push(s + '（起こせる待ち ' + wN + (W ? '' : '・wakeable が呼べず列だけで見た') + '・走っている下請け ' + nowN + ' 本・直前 30 分の高い所 ' + peak + ' 本。列の行を起こしたら node ~/.claude/sub-queue.js pop）'); }
  }
  // B：返しの手当て
  let hTxt = ''; try { hTxt = fs.readFileSync(process.env.SH_FILE || (ROOT + '/sub-handled.tsv'), 'utf8').replace(/^\uFEFF/, ''); } catch (e) { hTxt = ''; }
  const hIds = hTxt.split(/\r?\n/).map(l => l.split('\t')[0].trim()).filter(x => x.length >= 6);
  const isHandled = id => hIds.some(h => id === h || id.indexOf(h) === 0);
  const lastStop = {}, startedAfter = {};
  E.ev.forEach(r => { if (r.ev === 'stop') { lastStop[r.id] = r.at; } });
  E.ev.forEach(r => { if (r.ev === 'start' && lastStop[r.id] !== undefined && r.at > lastStop[r.id]) { startedAfter[r.id] = true; } });
  const opened = new Set(E.ev.filter(r => r.ev === 'start').map(r => r.id));
  const sid = String(session || '').trim(), mine = id => !sid || !E.tpOf[id] || E.tpOf[id].indexOf(sid) >= 0;   // claude -p の働き手が出した下請けは窓の手当てに数えない
  const loose = Object.keys(lastStop).filter(id => { const at = lastStop[id]; return opened.has(id) && mine(id) && at >= SUB_SINCE && at >= NOW - 10800 && at <= NOW && !startedAfter[id] && !SUB_SKIP.test(String(E.tyOf[id] || 'general-purpose')) && !isHandled(id); }).sort((p, q) => lastStop[p] - lastStop[q]);
  if (loose.length) { const s = '返しの手当てが無い：' + loose.join('・'); keys.push(s); lines.push('返しの手当てが無い ' + loose.length + ' 本：' + loose.slice(0, 6).map(id => id + '（' + String(E.descOf[id] || E.tyOf[id] || '').slice(0, 30) + '）').join('・') + '。裏取り・取り込み・列の次を打ち、手当てしたら node ~/.claude/sub-queue.js handled <id>（次が要らない時も同じ）'); }
  if (!lines.length) { return pass(wN > 0 ? ('起こせる待ち ' + wN + '・本数 ' + nowN + '/' + peak + '・返しの手当て残り0') : '起こせる待ち0・返しの手当て残り0'); }
  let uh = ''; try { uh = String(cp.spawnSync(process.execPath, [ROOT + '/reboot-hold.js', '--usage-only'], { env: Object.assign({}, process.env, { RH_ROOT: ROOT }), timeout: 8000, windowsHide: true }).stdout || '').trim(); } catch (e) { }
  if (uh) { return pass('使用量の止まり：' + uh.slice(0, 60)); }
  const key = crypto.createHash('sha1').update(keys.join('\n')).digest('hex').slice(0, 12);
  const SF = ROOT + '/queue-next-stop.json'; let st = {}; try { st = JSON.parse(fs.readFileSync(SF, 'utf8')) || {}; } catch (e) { st = {}; }
  Object.keys(st).forEach(k => { if (!(NOW - (Number(st[k].at) || 0) < 21600)) { delete st[k]; } });
  const n = st[key] ? Number(st[key].n) || 0 : 0;
  if (n >= 3) { return pass('同じ字の差し戻しは 3 回済み：' + keys.join(' ／ ').slice(0, 80)); }
  st[key] = { n: n + 1, at: NOW }; try { fs.writeFileSync(SF, JSON.stringify(st)); } catch (e) { }
  return { block: true, n: n + 1, reason: lines.join('\n') + '\n（Stop の差し戻し ' + (n + 1) + '/3・枠 1001）' };
}
module.exports = { queueNext, subStop };
if (require.main === module) {
  if (process.argv[2] === 'stop') {
    let sess = process.env.QN_SESSION || ''; if (!sess && !process.stdin.isTTY) { try { sess = String(JSON.parse(fs.readFileSync(0, 'utf8') || '{}').session_id || ''); } catch (e) { sess = ''; } }   // Stop の入力（stop-gate.js が渡す）の session_id
    let r; try { r = subStop(sess); } catch (e) { r = { block: false, why: '例外：' + e.message }; } if (r.block) { process.stdout.write(JSON.stringify({ decision: 'block', reason: r.reason }) + '\n'); } else if (process.env.QN_SHOW) { process.stdout.write(JSON.stringify(r) + '\n'); } process.exit(0); }
  process.stdout.write(JSON.stringify(queueNext()) + '\n');
}
