// 枠 950：下請けの数を、起こす時の門（~/.claude/turn-mark.js 146 行・163 行）と同じ単位で数え直す。
//   一本＝一つの id（最初の start の刻）。門が見ない型は除く。同時は start ごとにその後の最初の stop まで（起こし直しは別の区切り・stop が無ければ 45 分）。門の同時（turn-mark.js）は止まりが一度でもある id を数えず、型も除かない（違いは報告に書いた）。
//   使い方：node reports/w950-count.js > reports/w950-count.txt
const fs = require('fs');
const H = 'C:/Users/user/.claude/';
const SKIP = /^(fork|shireitou|web-fetch|claude-code-guide|statusline-setup)$/;   // turn-mark.js 146 行と同じ
const END = Date.parse('2026-12-22T13:05:00+09:00') / 1000;
const CUT = 2700;   // 門と同じ 45 分
const loc = s => new Date((s + 9 * 3600) * 1000).toISOString().slice(0, 16).replace('T', ' ');

// 元1
const ids = {};
let rows = 0, bad = 0;
fs.readFileSync(H + 'subagents.jsonl', 'utf8').split('\n').forEach(l => {
  if (!l.trim()) return;
  let r; try { r = JSON.parse(l); } catch (e) { bad++; return; }
  rows++;
  const o = ids[r.id] || (ids[r.id] = { id: r.id, type: r.type, starts: [], stops: [] });
  if (r.ev === 'start') { o.starts.push(r.at); if (!o.type) o.type = r.type; }
  if (r.ev === 'stop') o.stops.push(r.at);
});
const all = Object.values(ids).filter(o => o.starts.length);
const t0 = Math.min(...all.map(o => Math.min(...o.starts)));
const inP = all.filter(o => Math.min(...o.starts) <= END);
inP.forEach(o => { o.at = Math.min(...o.starts); });
const skipped = inP.filter(o => SKIP.test(String(o.type || 'general-purpose')));
const cnt = inP.filter(o => !SKIP.test(String(o.type || 'general-purpose')));
const restarts = cnt.filter(o => o.starts.length > 1).length;

// 元2
const frames = [];
let jtRows = 0, jtNoEnd = 0;
fs.readFileSync(H + 'job-times.tsv', 'utf8').split('\n').forEach(l => {
  const c = l.split('\t'); if (c.length < 7) return;
  jtRows++;
  const m = /枠 ([0-9]+)/.exec(c[1]); const s = +c[2], card = +c[6];
  if (!m || !s) return;
  if (!card) { jtNoEnd++; return; }
  frames.push({ fr: m[1], s, e: card });
});
cnt.forEach(o => {
  let best = null;
  frames.forEach(f => { if (o.at >= f.s && o.at <= f.e && (!best || f.s > best.s)) best = f; });
  o.fr = best ? best.fr : '';
});
const unbound = cnt.filter(o => !o.fr);
const per = {};
cnt.forEach(o => { if (o.fr) per[o.fr] = (per[o.fr] || 0) + 1; });
const vals = Object.values(per).sort((a, b) => a - b);
const q = p => vals.length ? vals[Math.min(vals.length - 1, Math.ceil(p * vals.length) - 1)] : 0;   // 下から p の所（最近順位）
const top = Object.entries(per).sort((a, b) => b[1] - a[1] || (+b[0]) - (+a[0]));

// 同時
const ev = [];
// 枠 950 裏取り二回目の指摘 1：起こし直しのたびに一区切り。start ごとに、その後の最初の stop（次の start より前）で切る。無ければ 45 分で切る（門と同じ）。
cnt.forEach(o => {
  const ss = o.starts.slice().sort((a, b) => a - b), ps = o.stops.slice().sort((a, b) => a - b);
  ss.forEach((s, i) => {
    if (s > END) return;
    const nx = i + 1 < ss.length ? ss[i + 1] : Infinity;
    const st = ps.find(x => x >= s && x <= nx);
    let e = st !== undefined ? st : Math.min(s + CUT, nx);
    if (e > END) e = Math.max(s, END);
    ev.push([s, 1], [e, -1]);
  });
});
ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);   // 同じ刻は止まりを先
let cur = 0, mx = 0;
ev.forEach(([t, d]) => { cur += d; if (cur > mx) mx = cur; });
cur = 0; const hits = []; let inMax = false;
ev.forEach(([t, d]) => { cur += d; if (cur === mx && !inMax) { inMax = true; hits.push(t); } else if (cur < mx) inMax = false; });

// 型
const byType = {};
inP.forEach(o => { const t = String(o.type || 'general-purpose'); byType[t] = (byType[t] || 0) + 1; });

const out = [];
out.push('枠 950 下請けの数え直し（門 turn-mark.js 146・163 行と同じ単位）');
out.push('');
out.push('期間: ' + loc(t0) + ' 〜 2026-12-22 13:05（JST）');
out.push('元1 subagents.jsonl: ' + rows + ' 行（読めない行 ' + bad + '）・id ' + all.length + ' 本・うち期間内 ' + inP.length + ' 本');
out.push('数えた本数（id・門が見る型）: ' + cnt.length + ' 本（起こし直しのあった id ' + restarts + ' 本は 1 本に数えた）');
out.push('除いた型の本数（fork・shireitou・web-fetch・claude-code-guide・statusline-setup）: ' + skipped.length + ' 本');
out.push('元2 job-times.tsv: ' + jtRows + ' 行・範囲に使えた行 ' + frames.length + '（札の秒が 0 の行 ' + jtNoEnd + ' は使わない）');
out.push('結べない本数: ' + unbound.length + ' 本');
unbound.forEach(o => out.push('  ' + loc(o.at) + '  ' + o.type + '  ' + o.id));
out.push('');
out.push('枠ごとの本数（結べた ' + (cnt.length - unbound.length) + ' 本・' + vals.length + ' 枠）');
out.push('  中央 ' + q(0.5) + '・上側 3/4 ' + q(0.75) + '・9 割 ' + q(0.9) + '・最大 ' + (vals[vals.length - 1] || 0));
out.push('  上位 5 枠: ' + top.slice(0, 5).map(([f, n]) => '枠 ' + f + '＝' + n).join('・'));
const dist = {}; vals.forEach(v => { dist[v] = (dist[v] || 0) + 1; });
out.push('  分布（本数: 枠の数）: ' + Object.keys(dist).sort((a, b) => a - b).map(k => k + ':' + dist[k]).join('  '));
const over = top.filter(([f, n]) => n > 8);
out.push('  8 本を超えた枠: ' + (over.length ? over.map(([f, n]) => '枠 ' + f + '＝' + n).join('・') : 'なし'));
out.push('');
out.push('同時の最大: ' + mx + ' 本・最大になった回 ' + hits.length + ' 回（離れた回）');
hits.forEach(t => out.push('  ' + loc(t)));
out.push('');
out.push('型ごとの本数（id・期間内・除いた型も含む）');
Object.entries(byType).sort((a, b) => b[1] - a[1]).forEach(([t, n]) => out.push('  ' + t + ' ' + n + (SKIP.test(t) ? '（除く）' : '')));
process.stdout.write(out.join('\n') + '\n');
