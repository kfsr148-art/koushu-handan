#!/usr/bin/env node
// omosa-kazoe.js — 枠 1234：「見張りの重さ」の 1台目の数（panelView.omosa.ichi の元）。
//   紙 1896 の w1896-omosa/kazoe.js（commit 5ef63b0bc・二代目が書いた物）の写し。この機に kazoe.js が無いので ~/.claude に置く。
//   kazoe.js から変えた所は四つだけ（(4) は下の oneFile の中）：
//     (1) block-wait の控えは ~/.claude/hooks-w1166/block-wait.log が無ければ ~/.claude/block-wait.log を読む（1台目は後ろの場所に書く・どちらか一つだけ読む）
//     (2) 30 秒で自分を切る（数え終わらなければ何も書かない）
//     (3) --out は写し（.tmp）に書いてから名を替える（読む側が書きかけを読まない）
//   起こすのは panel-view.js の見張りの呼び（require.main の時）だけ。切り離して起こし（detached）、10 分に一度まで。Claude は使わない。読むだけ（どの記録にも書かない）。
//   node omosa-kazoe.js [--home <~/.claude>] [--days 7] [--now <ISO>] [--dai 1|2] [--out <file>] [--mitate 5]
//   出す物：{ v:1, at, dai, rows:[{ na, hi:{ "12-30": 数 } }] }（hi に無い日＝記録が無い日「－」。0 は「記録は在るが弾いていない」）
//   読む元（三つ）：
//     ① ~/.claude/mihari-tome/tome.log      … <ISO>\t<見張りの名>\t<種類>（ochita-tooshita は止めでないので数えない）
//     ② block-wait の控え                    … MM-DD HH:MM:SS  弾いた（<訳>…）<命令の頭>（命令の頭は読み飛ばす）
//     ③ ~/.claude/projects/**/*.jsonl        … 会話の記録の hook の返し（tool_result の「PreToolUse:<道具> hook error: [<hook>]: <字>」）
//   同じ止めを二度数えない：③は tool_use_id で一つに（再開・枝の写しで同じ返しが何度も出る）。①②と③は、同じ見張りの名で刻が 5 秒以内の物を一組にして一度。
//   出さない物：命令の字・会話の番号・道（--mitate の見本も 刻・名・元・種類だけ）。
//   「記録が在る日」＝その日に会話の記録に道具の返しが一つでも在る日（機が動いていた日）か、①②にその日の行が在る日。
//     その見張りの最初の止めより前の日は「－」（見張りがまだ無かったか、在っても分からない）。
//   30 秒の内：25 秒を過ぎたら残りの会話の記録を読まずに切り上げ、kire:true を付ける。30 秒で自分を切る。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
setTimeout(function () { process.exit(3); }, 30000).unref();

const A = process.argv.slice(2), opt = k => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : null; };
const HOME = opt('--home') || path.join(os.homedir(), '.claude');
const DAYS = Math.max(1, Math.min(31, Number(opt('--days') || 7) | 0));
const NOW = opt('--now') ? Date.parse(opt('--now')) : Date.now();
const T0 = Date.now(), LIMIT_MS = Number(opt('--limit-ms') || 25000);
const JST = 9 * 3600 * 1000, pad = n => String(n).padStart(2, '0');
const dayOf = ms => { const d = new Date(ms + JST); return pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
const isoJst = ms => { const d = new Date(ms + JST); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds()) + '+09:00'; };
// 数える日（今日から DAYS 日・新しい順）と、その日の頭の刻
const today0 = (() => { const d = new Date(NOW + JST); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - JST; })();
const FROM = today0 - (DAYS - 1) * 86400000, TO = today0 + 86400000;
const HI = []; for (let i = 0; i < DAYS; i++) HI.push(dayOf(today0 - i * 86400000));

function daiOf() {
  const d = opt('--dai'); if (d === '1' || d === '2') return Number(d);
  try { const w = fs.readFileSync(path.join(HOME, 'machine-role.txt'), 'utf8').trim().split(/\s+/)[0]; return /^second$/i.test(w) ? 2 : 1; } catch (e) { return 1; }
}

// ---- 見張りの名（普段の言葉）。決まった字だけを返す（断りの字そのものは出さない）
function naBW(t) {   // block-wait の訳（②の「弾いた（…」と③の「弾きました（…」の両方。③の待ちは「待つための命令：<訳>」と前に付く）
  t = String(t).replace(/^待つための命令：/, '');
  if (/^管の尻/.test(t)) return 'つなぎ方';
  if (/^時間切れの前置き/.test(t)) return '秒の書き忘れ';
  if (/^前面の長い一手/.test(t)) return '長い命令';
  if (/^台帳に載せない/.test(t)) return '待ちの登録';
  if (/^(待つための命令|sleep|Start-Sleep|gh run watch|終わりを繰り返し見るループ|timeout で包んだ待ちのループ)/.test(t)) return '窓の中で待つ';
  if (/^錠オ/.test(t)) return '錠オ';
  if (/^作業場を残す reset/.test(t)) return 'reset の止め';
  if (/^重い/.test(t)) return '重い物は雲へ';
  return 'ほかの止め';
}
function naTome(n) {   // ①の見張りの名
  if (/butsukari/.test(n)) return 'ぶつかり';
  if (/kan-no-shiri/.test(n)) return 'つなぎ方';
  return String(n).replace(/^#[0-9]+-/, '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 12) || 'ほかの止め';
}
function naHook(cmd, msg) {   // ③：hook の命令（道は捨てて台本の名だけ）と返しの頭
  if (/^見張りが落ちた/.test(msg)) return '見張り落ち';
  const js = (String(cmd).replace(/\\/g, '/').match(/([A-Za-z0-9_.-]+)\.(?:js|ps1|sh)\b(?![\s\S]*[A-Za-z0-9_.-]+\.(?:js|ps1|sh)\b)/) || [])[1] || '';
  let m;
  if ((m = /^弾きました（([^）]*)/.exec(msg))) return naBW(m[1]);
  if (/ぶつかりの見張り/.test(msg) || /butsukari/.test(js)) return 'ぶつかり';
  if (/kan-no-shiri/.test(js)) return 'つなぎ方';
  if (/wide Grep/.test(cmd) || /grep-gate/.test(js)) return '広い Grep';
  if (/check-command/.test(js)) return '命令の見張り';
  if (/block-wait/.test(js)) return 'ほかの止め';
  return js ? js.slice(0, 12) : 'ほかの止め';
}

const ev = [];          // { na, t, src, shu }
const alive = new Set(); // 記録が在る日
const kiroku = { tome: 0, bw: 0, kaiwa: 0, kaiwaFiles: 0, kire: false };

// ① tome.log
try {
  for (const l of fs.readFileSync(path.join(HOME, 'mihari-tome', 'tome.log'), 'utf8').split(/\r?\n/)) {
    const p = l.split('\t'); if (p.length < 3) continue;
    const t = Date.parse(p[0]); if (!(t >= FROM && t < TO)) continue;
    alive.add(dayOf(t));
    if (p[2] === 'ochita-tooshita') continue;
    ev.push({ na: naTome(p[1]), t, src: 'tome', shu: p[2].replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20) }); kiroku.tome++;
  }
} catch (e) { }
// ② block-wait の控え（年は無いので、今より先になる月日は前の年）。2台目は hooks-w1166/ の下、1台目は ~/.claude の直下（在る方を一つだけ）
try {
  const y = new Date(NOW + JST).getUTCFullYear();
  const bwA = path.join(HOME, 'hooks-w1166', 'block-wait.log'), bwB = path.join(HOME, 'block-wait.log');
  for (const l of fs.readFileSync(fs.existsSync(bwA) ? bwA : bwB, 'utf8').split(/\r?\n/)) {
    const m = /^([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})  (弾いた|足した)（([^）]*)/.exec(l); if (!m) continue;   // 紙 1914：足した（秒の前置きを見張りが足して通した）は弾いたと別に数える
    let t = Date.UTC(y, m[1] - 1, +m[2], +m[3], +m[4], +m[5]) - JST; if (t > NOW + 86400000) t = Date.UTC(y - 1, m[1] - 1, +m[2], +m[3], +m[4], +m[5]) - JST;
    if (!(t >= FROM && t < TO)) continue;
    alive.add(dayOf(t));
    ev.push({ na: m[6] === '足した' ? '秒を足した' : naBW(m[7]), t, src: 'bw', shu: '' }); kiroku.bw++;
  }
} catch (e) { }
// ③ 会話の記録
const seen = new Set(), kaiwa = [];
function textOf(c) { if (typeof c === 'string') return c; if (Array.isArray(c)) return c.map(x => (x && typeof x.text === 'string') ? x.text : '').join(''); return ''; }
function oneFile(p) {
  const s = fs.readFileSync(p, 'utf8'); kiroku.kaiwaFiles++;
  // 機が動いていた日：道具の返しの刻（行の頭の timestamp を拾う・全部は解かない）
  let i = 0;
  while ((i = s.indexOf('"tool_use_id"', i)) >= 0) {
    if (Date.now() - T0 > LIMIT_MS) { kiroku.kire = true; return; }   // (4) 大きな記録一本の途中でも切り上げる（1台目は一本が大きく、30 秒を越えた）
    const a =s.lastIndexOf('\n', i) + 1, b = s.indexOf('\n', i), line = s.slice(a, b < 0 ? s.length : b);
    const tm = /"timestamp":"([0-9T:.\-]+Z)"/.exec(line);
    if (tm) { const t = Date.parse(tm[1]); if (t >= FROM && t < TO) alive.add(dayOf(t)); }
    if (line.indexOf('hook error: [') >= 0) {
      let j = null; try { j = JSON.parse(line); } catch (e) { j = null; }
      const cs = j && j.message && Array.isArray(j.message.content) ? j.message.content : [];
      const t = j && Date.parse(j.timestamp);
      for (const c of cs) {
        if (!c || c.type !== 'tool_result' || c.is_error !== true || !c.tool_use_id) continue;
        const x = textOf(c.content), m = /^PreToolUse:[A-Za-z]+ hook error: (\[[\s\S]*)$/.exec(x);
        if (!m || !(t >= FROM && t < TO)) continue;
        // [] の中の命令に ] が混じる（node -e の包み）。返しの頭が見張りの字になる所で区切る
        const body = m[1]; let cmd = '', msg = body;
        const k = body.search(/\]: (?=弾きました|見張りが落ちた|止めました)/), m2 = /^\[([^\]]*)\]: ([\s\S]*)$/.exec(body);
        if (k > 0) { cmd = body.slice(1, k); msg = body.slice(k + 3); } else if (/^\[wide Grep/.test(body)) { cmd = body.slice(1, 40); msg = ''; } else if (m2) { cmd = m2[1]; msg = m2[2]; }
        if (seen.has(c.tool_use_id)) continue; seen.add(c.tool_use_id);
        kaiwa.push({ na: naHook(cmd, msg), t, src: 'kaiwa', shu: '' }); kiroku.kaiwa++;
      }
    }
    i = (b < 0 ? s.length : b);
  }
}
function walk(d) {
  let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
  for (const e of es) {
    if (Date.now() - T0 > LIMIT_MS) { kiroku.kire = true; return; }
    const p = path.join(d, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    if (!e.name.endsWith('.jsonl')) continue;
    let st; try { st = fs.statSync(p); } catch (x) { continue; }
    if (st.mtimeMs < FROM) continue;   // 7 日より前に書き終えた記録は読まない
    try { oneFile(p); } catch (x) { }
  }
}
walk(path.join(HOME, 'projects'));

// ①②と③の突き合わせ：同じ名・5 秒以内を一組（一つの記録の止めは一つの返しとだけ組む）
const MATCH_MS = 5000;
const logs = ev.slice().sort((a, b) => a.t - b.t), used = new Set();
for (const k of kaiwa.sort((a, b) => a.t - b.t)) {
  let best = -1, bd = MATCH_MS + 1;
  for (let i = 0; i < logs.length; i++) {
    const L = logs[i]; if (L.t > k.t + MATCH_MS) break;
    if (used.has(i) || L.na !== k.na) continue;
    const d = Math.abs(L.t - k.t); if (d <= MATCH_MS && d < bd) { bd = d; best = i; }
  }
  if (best >= 0) { used.add(best); logs[best].kumi = true; } else ev.push(k);
}

// 数える
const by = {};
// 「－」の境：同じ台本の見張り（block-wait の名は一つの組）の、一番古い止めの日より前は記録が無い日
const BW_NA = new Set(['秒の書き忘れ', '長い命令', '待ちの登録', '窓の中で待つ', '錠オ', 'reset の止め', '重い物は雲へ', 'ほかの止め', '秒を足した']), famOf = na => (BW_NA.has(na) ? 'block-wait' : na), famFirst = {};
for (const e of ev) { const d = dayOf(e.t), f = famOf(e.na); famFirst[f] = Math.min(famFirst[f] == null ? Infinity : famFirst[f], e.t); (by[e.na] = by[e.na] || { hi: {} }); by[e.na].hi[d] = (by[e.na].hi[d] || 0) + 1; }
const rows = Object.keys(by).map(na => {
  const first = dayOf(famFirst[famOf(na)]), hi = {};
  for (const d of HI) { if (!alive.has(d) && !(d in by[na].hi)) continue; if (HI.indexOf(d) > HI.indexOf(first)) continue; hi[d] = by[na].hi[d] || 0; }
  return { na, hi };
}).sort((a, b) => { const s = r => Object.values(r.hi).reduce((x, y) => x + y, 0); return s(b) - s(a) || (a.na < b.na ? -1 : 1); });

const out = { v: 1, at: isoJst(NOW), dai: daiOf(), rows };
if (kiroku.kire) out.kire = true;
const js = JSON.stringify(out);
if (opt('--out')) { const o = opt('--out'), tmp = o + '.tmp'; fs.writeFileSync(tmp, js + '\n', 'utf8'); fs.renameSync(tmp, o); } else process.stdout.write(js + '\n');
const ms = Date.now() - T0;
process.stderr.write('kazoe：' + ms + 'ms・tome ' + kiroku.tome + '・block-wait ' + kiroku.bw + '・会話の返し ' + kiroku.kaiwa + '（' + kiroku.kaiwaFiles + ' 本）・組にした ' + used.size + '・数えた ' + ev.length + (kiroku.kire ? '・25 秒で切り上げ' : '') + '\n');
// --mitate N：日ごとに N 件ずつ、刻・名・元・種類（命令・番号・道は出さない）
if (opt('--mitate')) {
  const n = Number(opt('--mitate')) | 0;
  for (const d of HI) {
    const xs = ev.filter(e => dayOf(e.t) === d).sort((a, b) => a.t - b.t);
    const step = Math.max(1, Math.floor(xs.length / Math.max(1, n)));
    const pick = []; for (let i = 0; i < xs.length && pick.length < n; i += step) pick.push(xs[i]);
    process.stderr.write(d + '（' + xs.length + ' 件）\n' + pick.map(e => '  ' + isoJst(e.t).slice(11, 19) + '\t' + e.na + '\t' + e.src + (e.kumi ? '+kaiwa' : '') + (e.shu ? '\t' + e.shu : '')).join('\n') + (pick.length ? '\n' : ''));
  }
}
