'use strict';
// hakaru18.js — 紙 1835 の 5：入った形の写しの家の settings.json の hook を、道具の名で当てて字のとおりに走らせ、一つの手に何本走り何秒足されるかを測る。
//   一本ずつ順に走らせた和（seq）と、Claude Code と同じに一つの出来事の中を同時に走らせた時の長さ（par）の両方を出す。
//   使い方：node hakaru18.js <写しの家> <手の cwd> [回数=1] [mae]
//     mae を付けると、足した三つ（tome-kiroku.js・tome-issho.js を呼ぶ物）を除いて測る（入れる前と比べる）。
//   記録・札の置き場は写しの家の下へ向ける。命令の字は出さない（種ごとの数だけ）。
const fs = require('fs'), path = require('path'), cp = require('child_process');
const [, , ie, cwd, nS, mae] = process.argv;
const N = Number(nS) || 1;
const IE = ie.replace(/\\/g, '/');
const s = JSON.parse(fs.readFileSync(path.join(ie, 'settings.json'), 'utf8'));
// 写しの家に block-wait.js の隣の物（mae-timeout.js など）が無ければ本物から写す（無いと block-wait が「落ちた」で止め、測りが狂う）
{ const rh = path.join(require('os').homedir(), '.claude', 'hooks-w1166'); for (const f of fs.readdirSync(rh)) if (/\.(js|json)$/.test(f) && !fs.existsSync(path.join(ie, 'hooks-w1166', f))) fs.copyFileSync(path.join(rh, f), path.join(ie, 'hooks-w1166', f)); }
const w = fs.mkdtempSync(path.join(ie, 'hakaru-'));
const env = Object.assign({}, process.env, { TOME_LOG: path.join(w, 'tome.log'), BUTSUKARI_DIR: path.join(w, 'butsukari'), KNS_LOG: path.join(w, 'kns.log'), W1829_KIROKU_DIR: path.join(w, 'w1829') });
const ashita = h => (h.args || []).some(a => /tome-kiroku\.js|tome-issho\.js/.test(a));
function hooks(ev, tool) {
  const out = [];
  for (const e of (s.hooks[ev] || [])) {
    if (e.matcher && !new RegExp('^(' + e.matcher + ')$').test(tool)) continue;
    for (const h of e.hooks) if (!(mae && ashita(h))) out.push(h);
  }
  return out;
}
const C = cwd.replace(/\\/g, '/');
const TE = [
  ['Bash', 'git status --porcelain'], ['Bash', 'timeout 25 git log --oneline -3'], ['Bash', 'node --check w1835-ireru/moto/tome-kiroku.js'],
  ['Bash', 'ls w1835-ireru'], ['Bash', 'grep -n foo README.md | head -3'], ['Bash', 'git add w1835-ireru/README.md'],
  ['Bash', 'git commit -m "x" -- w1835-ireru/README.md'], ['Bash', 'cat CLAUDE.md | wc -l'], ['Bash', 'echo hi && echo ok'],
  ['Bash', 'timeout 20 node tools/split-build.js check panel'], ['Bash', 'false | tail -1 && git commit -m x'], ['Bash', 'cd w1835-ireru && git add .'],
  ['PowerShell', 'Get-ChildItem w1835-ireru'], ['PowerShell', 'git -C . status --porcelain'], ['PowerShell', 'cmd /c "exit 3" | sort.exe; $LASTEXITCODE'],
  ['Write', null], ['Edit', null], ['Read', null], ['Grep', null], ['Glob', null],
];
function input(ev, tool, cmd) {
  const ti = cmd ? { command: cmd } : (tool === 'Grep' ? { pattern: 'x', path: C } : tool === 'Glob' ? { pattern: '*.md' } : { file_path: C + '/w1835-ireru/hakaru-dummy.txt', content: 'x', old_string: 'a', new_string: 'b' });
  const o = { session_id: 'hakaru18', transcript_path: path.join(w, 'nai.jsonl'), cwd: C, hook_event_name: ev, tool_name: tool, tool_input: ti };
  if (ev === 'PostToolUse') o.tool_response = {};
  return JSON.stringify(o);
}
const fix = a => String(a).split('C:/Users/kokoa/.claude').join(IE);
function one(h, inp) {
  const t0 = process.hrtime.bigint();
  const r = cp.spawnSync(h.command, h.args.map(fix), { input: inp, cwd, env, timeout: h.timeout * 1000, windowsHide: true, encoding: 'utf8' });
  return { ms: Number(process.hrtime.bigint() - t0) / 1e6, code: r.status, out: (r.stdout || '').trim() };
}
function par(hs, inp) {
  // 同時に走らせ、一番遅い物が終わるまでの長さ（spawn を並べて待つ）
  const t0 = Date.now();
  const ps = hs.map(h => new Promise(res => { const c = cp.spawn(h.command, h.args.map(fix), { cwd, env, windowsHide: true }); c.on('close', () => res()); c.on('error', () => res()); c.stdin.end(inp); }));
  return Promise.all(ps).then(() => Date.now() - t0);
}
const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * (b.length - 1) + 0.5))]; };
(async () => {
  const rows = [];
  for (let n = 0; n < N; n++) for (const [tool, cmd] of TE) {
    const pre = hooks('PreToolUse', tool), post = hooks('PostToolUse', tool);
    const ip = input('PreToolUse', tool, cmd), io = input('PostToolUse', tool, cmd);
    let seq = 0, tome = 0;
    const per = {};
    for (const h of pre) { const r = one(h, ip); seq += r.ms; const k = path.basename(fix(h.args[h.args.length - (h.args[h.args.length - 1] === 'pre' || h.args[h.args.length - 1] === 'post' ? 2 : 1)])); per[k] = r.ms; if (r.code === 2 || /deny|block/.test(r.out)) tome++; }
    for (const h of post) { const r = one(h, io); seq += r.ms; per['post:' + path.basename(fix(h.args[h.args.length - 2] || ''))] = r.ms; }
    const pp = pre.length ? await par(pre, ip) : 0, po = post.length ? await par(post, io) : 0;
    rows.push({ tool, hon: pre.length + post.length, seq, par: pp + po, tome, per });
  }
  const shu = {};
  for (const r of rows) { const k = r.tool; (shu[k] = shu[k] || []).push(r); }
  console.log(`形：${mae ? '入れる前（足した三つを除く）' : '入った形'}・手 ${rows.length}（${N} 回×${TE.length} 種）`);
  for (const [k, rs] of Object.entries(shu)) console.log(`  ${k}：hook ${rs[0].hon} 本・順の和 中ほど ${q(rs.map(r => r.seq), 0.5).toFixed(0)}ms 最長 ${Math.max(...rs.map(r => r.seq)).toFixed(0)}ms・同時 中ほど ${q(rs.map(r => r.par), 0.5).toFixed(0)}ms 最長 ${Math.max(...rs.map(r => r.par)).toFixed(0)}ms`);
  const all = rows.map(r => r.seq), allp = rows.map(r => r.par);
  console.log(`全部：順の和 中ほど ${q(all, 0.5).toFixed(0)}ms・九割 ${q(all, 0.9).toFixed(0)}ms・最長 ${Math.max(...all).toFixed(0)}ms／同時 中ほど ${q(allp, 0.5).toFixed(0)}ms・九割 ${q(allp, 0.9).toFixed(0)}ms・最長 ${Math.max(...allp).toFixed(0)}ms`);
  const per = {};
  for (const r of rows) for (const [k, v] of Object.entries(r.per)) (per[k] = per[k] || []).push(v);
  console.log('一本ずつの中ほど：' + Object.entries(per).map(([k, v]) => `${k} ${q(v, 0.5).toFixed(0)}ms`).join('・'));
  console.log(`止めた手（block-wait を含む）：${rows.filter(r => r.tome).length}`);
})();
