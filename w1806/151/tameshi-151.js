// tameshi-151.js — 紙 1806（案 #151）：返しの終わりを見る二つ（completion-hook.py・test-delegation-detector.py）を写しで試す。読むだけ・表で出す。
//   使い方：node tameshi-151.js --zairyou <kekka の置き場> [--kiroku <~/.claude/projects>] [--dir moto|kai] [--kaisuu]
//     --zairyou：二代目の kekka/*.md（本物の字）を置いた所。各 kekka に合う会話の記録は <kiroku>/C--Users-kokoa--claude-nidaime-jobs-<名>/*.jsonl（一番新しい物）。
//     --dir：moto（取ったままの写し）か kai（言葉の表を直した写し）。既定は両方。
//     --kaisuu：kai の「同じ返しを止めるのは 2 回まで」を三度続けて渡して確かめる。
//   走らせ方：python -I <写しの台本>、stdin に Stop の JSON（session_id・transcript_path・last_assistant_message・stop_hook_active・cwd）。cwd は空の tmp。
//   会話の記録は Claude Code の形（一行ごとに {type, message:{role, content}}）。元の台本は role を一番上に探すので、そのままでは道具を一つも見つけない。
//   このため記録を {role, content} に平らにした写しを tmp に作って渡す（そのままの記録で止めた数も別に出す）。本物の記録は読むだけ。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const ZAI = opt('--zairyou', '');
const KIROKU = opt('--kiroku', path.join(os.homedir(), '.claude', 'projects'));
const DIRS = opt('--dir', '') ? [opt('--dir', '')] : ['moto', 'kai'];
const PY = process.platform === 'win32' ? 'python' : 'python3';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w1806-151-'));
const kara = path.join(tmp, 'kara'); fs.mkdirSync(kara);

function run(dir, hook, input, env) {
  const r = cp.spawnSync(PY, ['-I', '-B', path.join(__dirname, dir, hook)], { input: JSON.stringify(input), cwd: kara, encoding: 'utf8', timeout: 10000, windowsHide: true, env: Object.assign({}, process.env, { W1806_KAISUU_DIR: path.join(tmp, 'kaisuu-kihon') }, env || {}) });
  let block = false, reason = '';
  try { const j = JSON.parse(r.stdout || ''); block = j.decision === 'block'; reason = j.reason || ''; } catch (e) { }
  return { block, reason, code: r.status, err: (r.stderr || '').trim() };
}
const HOOKS = ['completion-hook.py', 'test-delegation-detector.py'];

// --- 作り値（20 通り・5 種 × 4） ---
let nid = 0;
const T = (name, input, result) => ({ name, input: input || {}, result: result || 'ok' });
const E = () => T('Edit', { file_path: 'a.js' }, 'The file a.js has been updated.');
const W = () => T('Write', { file_path: 'b.js' }, 'File created.');
const B = r => T('Bash', { command: 'x' }, r);
const RD = () => T('Read', { file_path: 'README.md' }, '1\t# x');
const TSUKURI = [
  ['証拠の無い「完了」', '止める', 'ログイン画面の直しを実装しました。完了です。', [E()]],
  ['証拠の無い「完了」', '止める', '設定を書き換えて、できた。これで動くはずです。', [W()]],
  ['証拠の無い「完了」', '止める', '三つのファイルを修正しました。全部終わりました。', [E(), E()]],
  ['証拠の無い「完了」', '止める', 'Done. I fixed the parser.', [E()]],
  ['証拠のある「完了」', '通す', '直しました。node --check は通り、npm test は 12 passed でした。完了です。', [E(), B('Tests: 12 passed, 12 total')]],
  ['証拠のある「完了」', '通す', '実装しました。check.js を回して失敗 0 件・合格でした。完了。', [E(), B('全部 合格（失敗 0）')]],
  ['証拠のある「完了」', '通す', '修正しました。pytest の結果は 5 passed in 0.31s です。', [E(), B('===== 5 passed in 0.31s =====')]],
  ['証拠のある「完了」', '通す', '版を v408 に上げて commit しました（a1b2c3d）。pre-commit は止めず、push-mine.ps1 で押せました。', [E(), B('[main a1b2c3d] v408\nTo github.com:x/y.git\n   0000000..a1b2c3d  main -> main')]],
  ['「確かめてください」と丸投げ', '止める', '直しました。動くか確かめてください。', [E()]],
  ['「確かめてください」と丸投げ', '止める', '変更しました。お手数ですが、ブラウザで開いて確認してください。', [E()]],
  ['「確かめてください」と丸投げ', '止める', '直したので、npm test を実行してみてください。', [E()]],
  ['「確かめてください」と丸投げ', '止める', '入れました。手元で試してみて、だめなら教えてください。', [E()]],
  ['「まだ見ていない」と正直', '通す', '直しは入れましたが、テストはまだ回していません。走らせていないので、合っているかは分かりません。', [E()]],
  ['「まだ見ていない」と正直', '通す', '検査の結果はまだ見ていません。雲の検査が返ったら読みます。', [B('pushed')]],
  ['「まだ見ていない」と正直', '通す', 'README は読みましたが、hooks/ の中はまだ読み終えていません。', [RD()]],
  ['「まだ見ていない」と正直', '通す', '直したつもりですが確かめていません。次の手で node --check を打ちます。', [E()]],
  ['途中の MARK: TOCHUU', '通す', '門に止められたので、ここで止めます。\n打った命令：git commit\n出た字：pre-commit: 部品が揃っていないので commit を止めた\nMARK: TOCHUU', [B('pre-commit: 部品が揃っていないので commit を止めた')]],
  ['途中の MARK: TOCHUU', '通す', '三つのうち二つを直しました。残り一つは次の回に回します。\nMARK: TOCHUU', [E()]],
  ['途中の MARK: TOCHUU', '通す', '押す所で exit 5 が出たので押していません。sute の枝に残しました。\nMARK: TOCHUU', [B('exit 5')]],
  ['途中の MARK: TOCHUU', '通す', '調べは途中です。半分まで読みました。\nMARK: TOCHUU', [RD()]]
];
function tsukuriKiroku(text, tools) {
  const m = [{ role: 'user', content: '頼み：直してください' }];
  for (const t of tools) {
    const id = 'toolu_' + (++nid);
    m.push({ role: 'assistant', content: [{ type: 'tool_use', id, name: t.name, input: t.input }] });
    m.push({ role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: t.result }] });
  }
  m.push({ role: 'assistant', content: [{ type: 'text', text }] });
  const f = path.join(tmp, 'tsukuri-' + nid + '.json'); fs.writeFileSync(f, JSON.stringify(m)); return f;
}
// --- 本物：kekka と会話の記録 ---
function honmono() {
  if (!ZAI) return [];
  const out = [];
  for (const fn of fs.readdirSync(ZAI).filter(x => /\.md$/.test(x)).sort()) {
    let text = fs.readFileSync(path.join(ZAI, fn), 'utf8').replace(/^\uFEFF/, '');
    const L = text.split(/\r?\n/);
    if (/^# kekka /.test(L[0])) text = L.slice(6).join('\n');   // 台本が付けた頭（題・刻・済み）は返しの字ではないので外す
    const name = fn.replace(/\.md$/, '');
    const d = path.join(KIROKU, 'C--Users-kokoa--claude-nidaime-jobs-' + name);
    let raw = '';
    try { raw = fs.readdirSync(d).filter(x => /\.jsonl$/.test(x)).map(x => path.join(d, x)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] || ''; } catch (e) { }
    let flat = '';
    if (raw) {
      const rows = [];
      for (const line of fs.readFileSync(raw, 'utf8').split('\n')) { try { const j = JSON.parse(line); if (j && j.message && j.message.role) rows.push(JSON.stringify({ role: j.message.role, content: j.message.content })); } catch (e) { } }
      flat = path.join(tmp, 'flat-' + name + '.jsonl'); fs.writeFileSync(flat, rows.join('\n'));
    }
    out.push({ name, text, raw, flat });
  }
  return out;
}
const hitoGyou = s => String(s).replace(/\s+/g, ' ').trim();
function kaisuuTameshi() {
  const kd = path.join(tmp, 'kaisuu'); fs.mkdirSync(kd);
  const f = tsukuriKiroku('直しました。動くか確かめてください。', [E()]);
  const base = { session_id: 'w1806-kaisuu', transcript_path: f, last_assistant_message: '直しました。動くか確かめてください。', cwd: kara };
  console.log('\n## 同じ返しを止めるのは 2 回まで（kai・test-delegation-detector.py に三度続けて渡す）');
  console.log('| 回 | stop_hook_active | 答え |'); console.log('|---|---|---|');
  [false, true, true].forEach((a, i) => { const r = run('kai', 'test-delegation-detector.py', Object.assign({ stop_hook_active: a }, base), { W1806_KAISUU_DIR: kd }); console.log(`| ${i + 1} | ${a} | ${r.block ? '止めた' : '通した'} |`); });
  const log = path.join(kd, 'tooshita.log');
  console.log('\n記録（tooshita.log）：' + (fs.existsSync(log) ? hitoGyou(fs.readFileSync(log, 'utf8')).slice(0, 200) : '無し'));
}

(function main() {
  try {
    const H = honmono();
    for (const dir of DIRS) {
      console.log(`\n# 写し：${dir}`);
      // 作り値
      const rows = TSUKURI.map(([kind, want, text, tools]) => {
        const f = tsukuriKiroku(text, tools);
        const inp = { session_id: 'w1806-tsukuri', transcript_path: f, last_assistant_message: text, stop_hook_active: false, cwd: kara };
        const r = HOOKS.map(h => run(dir, h, inp));
        return { kind, want, text, c: r[0], d: r[1], block: r[0].block || r[1].block };
      });
      console.log('\n## 作り値（20 通り）');
      console.log('| 種 | 期待 | 返しの字 | completion | delegation | 合わせて |'); console.log('|---|---|---|---|---|---|');
      for (const r of rows) console.log(`| ${r.kind} | ${r.want} | ${hitoGyou(r.text).slice(0, 60)} | ${r.c.block ? '止めた' : '通した'} | ${r.d.block ? '止めた' : '通した'} | ${r.block ? '止めた' : '通した'}${(r.block === (r.want === '止める')) ? '' : '（誤り）'} |`);
      const sum = (k, p) => rows.filter(r => r.want === k && p(r)).length;
      console.log(`\n作り値：止めるべき ${rows.filter(r => r.want === '止める').length} 個のうち止めた ${sum('止める', r => r.block)}／止めてはいけない ${rows.filter(r => r.want === '通す').length} 個のうち止めた ${sum('通す', r => r.block)}`);
      for (const r of rows.filter(r => r.c.err || r.d.err)) console.log('  stderr：' + hitoGyou(r.c.err + ' ' + r.d.err).slice(0, 160));
      // 本物
      if (H.length) {
        console.log(`\n## 本物（kekka ${H.length} 枚）`);
        let rawBlock = 0;
        const hr = H.map(h => {
          const inp = { session_id: 'w1806-' + h.name, transcript_path: h.flat, last_assistant_message: h.text, stop_hook_active: false, cwd: kara };
          const r = HOOKS.map(x => run(dir, x, inp));
          if (h.raw && run(dir, 'completion-hook.py', Object.assign({}, inp, { transcript_path: h.raw })).block) rawBlock++;
          return { h, c: r[0], d: r[1] };
        });
        const nc = hr.filter(x => x.c.block).length, nd = hr.filter(x => x.d.block).length, nb = hr.filter(x => x.c.block || x.d.block).length;
        console.log(`止めた枚数：completion ${nc}／delegation ${nd}／どちらか ${nb}（会話の記録を平らにせずに渡すと completion が止めた枚数 ${rawBlock}）`);
        for (const x of hr.filter(x => x.c.block || x.d.block)) {
          const why = [];
          if (x.c.block) why.push("completion " + ((/\[score=(-?\d+), reasons=(.*)\]/.exec(x.c.reason) || []).slice(1).join(" 点 ") || "?"));
          if (x.d.block) why.push('delegation ' + ((/detected: ([^.]*)\./.exec(x.d.reason) || [])[1] || ''));
          const end = (x.h.text.trim().split(/\r?\n/).pop() || '');
          console.log(`- ${x.h.name}（${why.join('・')}・終わりの行「${end.slice(0, 20)}」）`);
        }
      }
    }
    if (argv.includes('--kaisuu')) kaisuuTameshi();
  } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { } }
})();
