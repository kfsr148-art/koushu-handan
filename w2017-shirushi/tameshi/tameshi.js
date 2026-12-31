#!/usr/bin/env node
// 紙 2017：12 人同時の試し。一時の置き場に小さな git（偽の origin）と 12 の写しを作り、
//   直した kensan.js を 12 本同時に起こして一つの置き場（kensan.jsonl）へ書かせる。本物の ~/.claude・iki は触らない。
// 使い方：node tameshi.js --kai <1|2> [--oki <一時の置き場>] [--moto <前の記録 jsonl の写し元>]
// 見る物：失われた行 0・混ざった行 0・違う番号 0（head・om・kaki・mae が写しごとの答えと同じか）・
//   日ごとの数が元の kensan.js の kazoe と同じ・判定（kekka）が元の kensan.js と同じ。
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
const kai = opt('--kai') || '1';
const oki = opt('--oki') || fs.mkdtempSync(path.join(os.tmpdir(), 'w2017-'));
const KJ = path.join(__dirname, '..', 'kensan.js'), MOTO = path.join(__dirname, '..', 'kensan.moto.js');
const N = 12;
const ENV = Object.assign({}, process.env, { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_TERMINAL_PROMPT: '0' });
function git(dir, ...args) {
  const r = cp.spawnSync('git', args, { cwd: dir, encoding: 'utf8', env: ENV, windowsHide: true });
  if (r.status !== 0) throw new Error('git ' + args.join(' ') + ' in ' + dir + ': ' + r.stderr);
  return (r.stdout || '').trim();
}
function put(f, s) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); }

// 1. 偽の origin（bare）に c1・c2。c2 を作った後に「書き替えられた」c2' を作り、origin/main は c2' を指す（c2 は main に無い）。
const bare = path.join(oki, 'moto.git'), base = path.join(oki, 'base');
fs.mkdirSync(oki, { recursive: true });
git(oki, 'init', '-q', '--bare', '-b', 'main', bare);
git(oki, 'init', '-q', '-b', 'main', base); git(base, 'config', 'core.autocrlf', 'false');
put(path.join(base, 'a.txt'), 'ichi\n'); git(base, 'add', '.'); git(base, 'commit', '-q', '-m', 'c1');
const c1 = git(base, 'rev-parse', 'HEAD');
put(path.join(base, 'a.txt'), 'ichi\nni\n'); git(base, 'commit', '-q', '-am', 'c2');
const c2 = git(base, 'rev-parse', 'HEAD'); git(base, 'tag', 'kae', c2);
git(base, 'reset', '-q', '--soft', c1); git(base, 'commit', '-q', '-m', 'c2-kaeta');   // 押しの時の rebase で番号が替わった形
const c2b = git(base, 'rev-parse', 'HEAD');
git(base, 'remote', 'add', 'origin', bare); git(base, 'push', '-q', 'origin', 'main');

// 2. 12 の写し。i ごとに形を変える：0 いつも／1 書きかけ／2 押していない commit／3 名指しの commit が main に無い（c2）
const want = {};
const jobs = [];
for (let i = 0; i < N; i++) {
  const d = path.join(oki, 'w' + kai + '-' + i);
  git(oki, 'clone', '-q', '-c', 'core.autocrlf=false', bare, d);
  const kind = i % 4;
  let cmd = 'git grep -c ni HEAD -- a.txt', deru = 'a.txt';
  if (kind === 1) { put(path.join(d, 'a.txt'), 'ichi\nni\nkaki\n'); put(path.join(d, 'atarashii.txt'), 'x\n'); }
  if (kind === 2) { put(path.join(d, 'b.txt'), 'b\n'); git(d, 'add', '.'); git(d, 'commit', '-q', '-m', 'oshite-inai'); }
  if (kind === 3) { git(d, 'fetch', '-q', base, 'refs/tags/kae'); cmd = 'git show ' + c2.slice(0, 9) + ':a.txt'; deru = 'ni'; }
  const head = git(d, 'rev-parse', 'HEAD'), om = git(d, 'rev-parse', 'refs/remotes/origin/main');
  const mae = kind === 2 ? ['head-nashi:' + head.slice(0, 9)] : kind === 3 ? ['mei-nashi:' + c2.slice(0, 9)] : [];
  const na = 'kai' + kai + '-' + i + '.md';
  want[na] = { head, om, kaki: kind === 1 ? 2 : 0, mae };
  const af = path.join(oki, 'kaeri-' + kai + '-' + i + '.txt');
  put(af, '返り ' + i + '\n確かめ：' + cmd + '\n出るはず：' + deru + '\nMARK: OWARI\n');
  jobs.push({ d, af, na });
}

// 3. 前の記録（欄が無い行）を置く
const ki = path.join(oki, 'iki'); fs.mkdirSync(ki, { recursive: true });
const jl = path.join(ki, 'kensan.jsonl');
if (!fs.existsSync(jl)) { const m = opt('--moto'); fs.writeFileSync(jl, m && fs.existsSync(m) ? fs.readFileSync(m) : ''); }
const mae0 = fs.readFileSync(jl, 'utf8').split('\n').filter(s => s.trim()).length;

// 4. 12 本同時に起こす
const t0 = Date.now();
Promise.all(jobs.map(j => new Promise(res => {
  const p = cp.spawn(process.execPath, [KJ, j.af, '--dir', j.d, '--json', '--kiroku', ki, '--na', j.na], { windowsHide: true });
  let o = ''; p.stdout.on('data', x => o += x); p.on('close', code => res({ j, code, o }));
}))).then(outs => {
  const byou = Date.now() - t0;
  const lines = fs.readFileSync(jl, 'utf8').split('\n').filter(s => s.trim());
  let mazari = 0; const rows = [];
  for (const l of lines) { try { rows.push(JSON.parse(l)); } catch { mazari++; } }
  const mine = rows.filter(r => want[r.na]);
  const ushina = N - new Set(mine.map(r => r.na)).size + (mine.length > N ? mine.length - N : 0);
  let chigau = 0; const why = [];
  for (const r of mine) {
    const w = want[r.na];
    const ok = r.head === w.head && r.om === w.om && r.kaki === w.kaki && JSON.stringify(r.mae || []) === JSON.stringify(w.mae);
    if (!ok) { chigau++; why.push(r.na + ' ' + JSON.stringify({ r: [r.head, r.om, r.kaki, r.mae], w })); }
  }
  // 判定が元と同じか（同じ写しで元の kensan.js を流す）
  let hantei = 0;
  for (const { j, o } of outs) {
    const m = cp.spawnSync(process.execPath, [MOTO, j.af, '--dir', j.d, '--json'], { encoding: 'utf8', windowsHide: true });
    let k1 = '', k0 = ''; try { k1 = JSON.parse(o).kekka; k0 = JSON.parse(m.stdout).kekka; } catch { }
    if (!k1 || k1 !== k0) { hantei++; why.push('hantei ' + j.na + ' ' + k1 + '/' + k0); }
  }
  // 日ごとの数が元の kazoe と同じか・kensan-hi.json の行の数
  const K1 = require(KJ), K0 = require(MOTO);
  const z1 = K1.kazoe(jl), z0 = K0.kazoe(jl);
  const kazu = JSON.stringify(z1) === JSON.stringify(z0) ? 0 : 1;
  let hi = null; try { hi = JSON.parse(fs.readFileSync(path.join(ki, 'kensan-hi.json'), 'utf8')); } catch { }
  const hiOk = hi && hi.gyou === lines.length - mazari ? 0 : 1;
  const kekka = { kai, oki, mae_no_gyou: mae0, ato_no_gyou: lines.length, ushinatta: ushina, mazatta: mazari, chigau_bangou: chigau, hantei_chigai: hantei, kazoe_chigai: kazu, hi_json_zure: hiOk, kekka_kazu: outs.map(x => x.code).join(''), byou_ms: byou, why };
  console.log(JSON.stringify(kekka, null, 1));
  process.exit(ushina || mazari || chigau || hantei || kazu || hiOk ? 1 : 0);
});
