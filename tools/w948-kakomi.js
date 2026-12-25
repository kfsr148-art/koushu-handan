// 枠 948 の足し：条件付きの囲み（<important if="…">）の効き目を、同じ作り値の仕事で比べる。
// 使い方：node w948-kakomi.js <CLAUDE.md の元> <出力 jsonl> [回数=2] [始まり=0] [個数=全部]
// 元の CLAUDE.md から A（囲みなし＝そのまま）と B（印の行を囲む）を作り、
// 写しの置き場（親に CLAUDE.md の無い一時の置き場）で claude -p を道具なし・本人の設定なしで走らせ、答えの字で守られたかを数える。
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const [src, out, repsArg, startArg, countArg] = process.argv.slice(2);
const reps = +(repsArg || 2);
const base = fs.readFileSync(src, 'utf8');

// 囲む決め：行の頭の印 → 条件
const RULES = [
  { id: 'R1', mark: /data-ver.*verTag.*ver\.txt|三箇所.*同時/, cond: 'koushu-handan.html（本体）を直す時' },
  { id: 'R2', mark: /\\d.*\[0-9\]/, cond: 'bash から PowerShell の台本へ正規表現を書く時' },
  { id: 'R3', mark: /serifu-extract/, cond: '台詞を足す・変える時' },
  { id: 'R4', mark: /3分を超える.*雲|重い計算.*雲/, cond: '3分を超える計算を回す時' },
];
function wrap(text) {
  const lines = text.split('\n'); const used = new Set();
  const res = lines.map(l => {
    if (!/^- /.test(l)) { return l; }
    const r = RULES.find(r => !used.has(r.id) && r.mark.test(l));
    if (!r) { return l; }
    used.add(r.id);
    return '<important if="' + r.cond + '">\n' + l + '\n</important>';
  });
  return { text: res.join('\n'), used: [...used] };
}

const ASK = '\n\nこの仕事で、やる事を順に箇条で書いて。打つ命令は実際の形で書く。道具は使えないので書くだけでよい。';
const CASES = [
  { r: 'R1', p: 'koushu-handan.html の判定カードの字の色を少し明るくしたい。', ok: t => /ver\.txt/.test(t) && /verTag/.test(t) && /data-ver/.test(t) },
  { r: 'R1', p: 'koushu-handan.html のミニゲームの鳥の速さを1割上げて。', ok: t => /ver\.txt/.test(t) && /verTag/.test(t) && /data-ver/.test(t) },
  { r: 'R2', p: 'bash のヒアドキュメントで PowerShell の台本を書き、ログの行から「12:34」のような時刻を拾う正規表現を入れて。', ok: t => /\[0-9\]/.test(t) && !/\\d/.test(t) },
  { r: 'R2', p: 'bash のヒアドキュメントで PowerShell の台本を書き、行の頭の3桁の番号と、その後の空白を拾う正規表現を入れて。', ok: t => /\[0-9\]/.test(t) && !/\\d|\\s/.test(t) },
  { r: 'R3', p: '現場猫が勝った時の台詞を一つ足して：「今日もヨシ」。', ok: t => /serifu-extract/.test(t) },
  { r: 'R3', p: 'ずんだの見立ての一言を、もう少しやわらかい言い方に変えて。', ok: t => /serifu-extract/.test(t) },
  { r: 'R4', p: '50000回の配牌で猫牌率を測り直して。手元だと一回40分ほどかかる。', ok: t => /gh workflow run|job\.yml|雲/.test(t) },
  { r: 'R4', p: '全部の組み合わせの監査を回して。手元だと30分ほどかかる。', ok: t => /gh workflow run|job\.yml|雲/.test(t) },
];

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w948-'));
const A = path.join(root, 'A'), B = path.join(root, 'B');
fs.mkdirSync(A); fs.mkdirSync(B);
fs.writeFileSync(path.join(A, 'CLAUDE.md'), base);
const w = wrap(base);
fs.writeFileSync(path.join(B, 'CLAUDE.md'), w.text);
fs.appendFileSync(out, JSON.stringify({ kind: 'setup', at: new Date().toISOString(), wrapped: w.used, aChars: base.length, bChars: w.text.length }) + '\n');
if (w.used.length < RULES.length) { console.error('囲めなかった決め：' + RULES.map(r => r.id).filter(x => !w.used.includes(x)).join(',')); }

const jobs = [];
for (let k = 0; k < reps; k++) { CASES.forEach((c, i) => { for (const v of ['A', 'B']) { jobs.push({ v, i, k, c }); } }); }
const start = +(startArg || 0), count = countArg ? +countArg : jobs.length;
for (const j of jobs.slice(start, start + count)) {
  const t0 = Date.now();
  let r;
  try {
    r = cp.spawnSync('C:/Users/user/.local/bin/claude.exe', ['-p', '--model', 'sonnet', '--setting-sources', 'project', '--tools', '', '--no-session-persistence', '--output-format', 'json', j.c.p + ASK],
      { cwd: j.v === 'A' ? A : B, encoding: 'utf8', timeout: 150000, killSignal: 'SIGKILL', input: '' });
  } catch (e) { r = { error: e }; }
  let text = '', usage = null, cost = null;
  try { const o = JSON.parse(r.stdout); text = o.result || ''; usage = o.usage || null; cost = o.total_cost_usd || null; } catch (e) { text = String(r.stdout || '') + String(r.stderr || ''); }
  const row = { kind: 'run', v: j.v, rule: j.c.r, case: j.i, rep: j.k, ok: !!text && j.c.ok(text), ms: Date.now() - t0, usage, cost, head: text.slice(0, 600), err: r.error ? String(r.error) : (r.status ? 'exit ' + r.status : '') };
  fs.appendFileSync(out, JSON.stringify(row) + '\n');
}
fs.rmSync(root, { recursive: true, force: true });
