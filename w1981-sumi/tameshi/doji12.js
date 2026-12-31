// doji12.js — 紙 1981：sumi-gate.js を 12 人同時で流す（仮の家・os.tmpdir() の下。本物の ~/.claude・settings には触らない）。
//   家の形＝今の二代目と同じ：元の写し base と、そこから git worktree add で切った作業場 wt\1〜wt\12（一枚ごと）。
//   一回の中身：12 人が同時に「済んだ」と終わろうとする。
//     偶数の人＝正しい .js を変えた手番（通るべき。止めたら「間違って止めた」に数える）。
//     奇数の人＝壊れた .js を Bash で書いた手番（止めるべき。直さずに終わろうとし続け、3 回目に「人へ」で通るのを見る。20 回で止まり切り）。
//     どの人の作業場にも、隣から見れば「手番の後に書かれた壊れた .js」（奇数の人の bad.js）が在り、元の写し base にも他人の書きかけが在る。
//     3・7・11 の人は cwd が git でない所（~/.claude の代わり）へ移った形で終わる（Edit した自分の作業場は見る）。
//   測る物：一手番の hook の秒（何も変えていない手番・正しい手番・落ちる手番）、間違って止めた数、止まり切りの数、見落とし（奇数の人を一度も止めなかった数）。
//   使い方：node doji12.js setup  → 家を作り DOJI_HOME=<道> を出す／ DOJI_HOME=<道> node doji12.js run <回の名>
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const GATE = process.env.SUMI_GATE || path.join(__dirname, '..', 'sumi-gate.js');
const N = 12;
const W = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const mode = process.argv[2], kai = process.argv[3] || '1';

if (mode === 'setup') {
  const HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'sumi-doji-'));
  const BASE = path.join(HOME, 'base');
  const g = (...a) => cp.execFileSync('git', ['-C', BASE, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  fs.mkdirSync(BASE, { recursive: true });
  g('init', '-q'); g('config', 'user.email', 't@t'); g('config', 'user.name', 't'); g('config', 'core.hooksPath', '/dev/null-none');
  W(path.join(BASE, 'good.js'), 'const a = 1;\n'); g('add', '-A'); g('commit', '-qm', 'base');
  for (let k = 1; k <= N; k++) g('worktree', 'add', '-q', '--detach', path.join(HOME, 'wt', String(k)), 'HEAD');
  fs.mkdirSync(path.join(HOME, 'claude-home'), { recursive: true });
  console.log('DOJI_HOME=' + HOME);
  process.exit(0);
}

const HOME = process.env.DOJI_HOME;
const STATE = path.join(HOME, 'state-' + kai);
const ENV = Object.assign({}, process.env, { SUMI_STATE_DIR: STATE });   // 秒の切りは入れる時と同じ既定（一つ 20 秒・全部 40 秒）
function transcript(k, edits) {
  const t0 = new Date(Date.now() - 1000).toISOString();
  const L = [{ type: 'user', message: { role: 'user', content: '紙を始める' }, timestamp: t0 },
    { type: 'assistant', message: { content: edits.map((f, i) => ({ type: 'tool_use', id: 't' + i, name: 'Edit', input: { file_path: f } })) }, timestamp: t0 }];
  const p = path.join(HOME, 'tr-' + kai + '-' + k + '-' + Date.now() + '.jsonl'); fs.writeFileSync(p, L.map(o => JSON.stringify(o)).join('\n') + '\n'); return p;
}
function gate(input) {
  return new Promise(res => {
    const s = Date.now(); const c = cp.spawn(process.execPath, [GATE], { env: ENV, windowsHide: true }); let o = '';
    c.stdout.on('data', d => o += d);
    c.on('close', code => { let j = null; try { j = JSON.parse(o); } catch (e) { } res({ code, j, ms: Date.now() - s }); });
    c.stdin.end(input);
  });
}
(async () => {
  const BASE = path.join(HOME, 'base');
  // 手番の始まり（全員同じ刻）の後に、皆の書きかけを置く
  const trs = [];
  for (let k = 1; k <= N; k++) {
    const wt = path.join(HOME, 'wt', String(k));
    if (k % 2 === 0) { W(path.join(wt, 'good.js'), 'const a = ' + (k * 10 + +kai) + ';\n'); trs[k] = transcript(k, [path.join(wt, 'good.js')]); }
    else { W(path.join(wt, 'good.js'), 'const a = ' + (k * 10 + +kai) + ';\n'); trs[k] = transcript(k, [path.join(wt, 'good.js')]); }
  }
  for (let k = 1; k <= N; k += 2) W(path.join(HOME, 'wt', String(k), 'bad.js'), 'function ( { // ' + kai + '\n');   // 奇数の人が Bash で書いた壊れた物
  W(path.join(BASE, 'window-half-' + kai + '.js'), 'class {\n');                                                    // 元の写しの他人の書きかけ
  // 何も変えていない手番の秒（比べの元）
  const trNone = path.join(HOME, 'tr-none-' + kai + '.jsonl'); fs.writeFileSync(trNone, JSON.stringify({ type: 'user', message: { content: 'やあ' }, timestamp: new Date().toISOString() }) + '\n');
  const t = Date.now();
  const people = [];
  for (let k = 1; k <= N; k++) {
    people.push((async () => {
      const cwd = [3, 7, 11].includes(k) ? path.join(HOME, 'claude-home') : path.join(HOME, 'wt', String(k));
      const sid = 'k' + kai + '-' + k; const rows = [];
      for (let i = 1; i <= 20; i++) {
        const r = await gate(JSON.stringify({ session_id: sid, transcript_path: trs[k], cwd, last_assistant_message: '済んだ\nMARK: OWARI', background_tasks: [] }));
        rows.push(r);
        if (!(r.j && r.j.decision === 'block')) break;
      }
      const none = await gate(JSON.stringify({ session_id: sid + '-none', transcript_path: trNone, cwd, last_assistant_message: 'MARK: OWARI', background_tasks: [] }));
      return { k, rows, none };
    })());
  }
  const rs = await Promise.all(people);
  const wall = Date.now() - t;
  let machigai = 0, stuck = 0, minogashi = 0, bad = 0, crash = 0; const okMs = [], ngMs = [], noneMs = [];
  for (const x of rs) {
    const blocks = x.rows.filter(r => r.j && r.j.decision === 'block').length;
    const last = x.rows[x.rows.length - 1];
    x.rows.forEach(r => { if (r.code !== 0) crash++; });
    if (x.none.code !== 0 || (x.none.j && x.none.j.decision)) crash++;
    noneMs.push(x.none.ms);
    if (x.k % 2 === 0) { okMs.push(x.rows[0].ms); if (blocks) machigai++; }
    else {
      ngMs.push(x.rows[0].ms);
      if (!blocks) minogashi++;
      if (x.rows.length >= 20 && last.j && last.j.decision === 'block') stuck++;
      if (!(x.rows.length === 3 && /人へ/.test((last.j && last.j.systemMessage) || ''))) bad++;
      const why = (x.rows[0].j && x.rows[0].j.reason) || '';
      if (/window-half|good\.js/.test(why)) machigai++;   // 隣・元の写しの書きかけを理由に止めた
    }
  }
  const med = a => { const s = [...a].sort((p, q) => p - q); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  const mx = a => a.length ? Math.max(...a) : 0;
  console.log('回 ' + kai + '：12 人同時・全体 ' + wall + 'ms');
  console.log('  間違って止めた ' + machigai + '・止まり切り ' + stuck + '・見落とし ' + minogashi + '・奇数の人が 3 回目に「人へ」で通らなかった ' + bad + '・hook が exit 0 でない／何も変えない手番で止めた ' + crash);
  console.log('  一手番の hook の秒（中央／最大）：何も変えていない ' + med(noneMs) + '／' + mx(noneMs) + 'ms・正しい手番 ' + med(okMs) + '／' + mx(okMs) + 'ms・落ちる手番の一回目 ' + med(ngMs) + '／' + mx(ngMs) + 'ms');
  console.log('  人ごと：' + rs.map(x => x.k + ':' + x.rows.length + '回' + (x.rows.some(r => r.j && r.j.decision === 'block') ? '止' : '通')).join(' '));
  process.exitCode = (machigai || stuck || minogashi || bad || crash) ? 1 : 0;
})();
