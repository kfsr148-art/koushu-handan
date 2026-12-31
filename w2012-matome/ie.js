'use strict';
// ie.js（紙 2012）：二代目の家の写しを %TEMP% の下に作る（試し・12 人同時・秒の比べで使う）。本物の ~/.claude は読むだけ。
//   写す物：~/.claude の settings.json・nidaime-iki.ps1・hooks-w1166/*.js・hooks-w1811/*.js（入れる三つと、それが呼ぶ見張り）。
//   作り値：<写し>/Desktop/mahjong/ の koushu-state（置き場の形）・koushu-handan（小さな git）・wt/1（書きかけ一つ）、
//           <写し>/.claude/projects/p/kara.jsonl（同じ手を 4 回）。子を起こす時は USERPROFILE・HOME を写しに替える（hook の os.homedir() が写しを指す）。
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const REPO = path.join(__dirname, '..');
const REAL = path.join(os.homedir(), '.claude');
const SRC_FILES = ['w2012-matome/itsutsu.js', 'w2012-matome/ireru.js', 'w2012-matome/ireru31.ps1', 'w2005-wa/machi-wa.js', 'w2006-saikaku/saikaku.js',
  'w2006-saikaku/kime.json', 'w2006-saikaku/kensan.js', 'w2007-akashi/akashi.js', 'w2010-kimari/kimari.js', 'w2011-nokori/nokori.js'];

function kaku(p, s) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); }
function git(dir, args, env) { const r = cp.spawnSync('git', ['-C', dir].concat(args), { encoding: 'utf8', env: Object.assign({}, process.env, env || {}), windowsHide: true }); if (r.status !== 0) throw new Error('git ' + args.join(' ') + ': ' + r.stderr); return r.stdout; }

// GitHub が出すのと同じ字（LF）の写し
function src(T) {
  const S = path.join(T, 'src');
  for (const r of SRC_FILES) kaku(path.join(S, r), fs.readFileSync(path.join(REPO, r), 'utf8').replace(/\r\n/g, '\n'));
  return S;
}
function claude(T) {
  const C = path.join(T, '.claude');
  fs.mkdirSync(C, { recursive: true });
  fs.copyFileSync(path.join(REAL, 'settings.json'), path.join(C, 'settings.json'));
  fs.copyFileSync(path.join(REAL, 'nidaime-iki.ps1'), path.join(C, 'nidaime-iki.ps1'));
  for (const d of ['hooks-w1166', 'hooks-w1811']) {
    fs.mkdirSync(path.join(C, d), { recursive: true });
    for (const n of fs.readdirSync(path.join(REAL, d))) if (/\.js$/.test(n)) fs.copyFileSync(path.join(REAL, d, n), path.join(C, d, n));
  }
  // issho.js は kai/・151/・mada/ の台本を require するので、hooks-w1811 は中の置き場ごと写す（.js と .json だけ）
  fs.cpSync(path.join(REAL, 'hooks-w1811'), path.join(C, 'hooks-w1811'), { recursive: true, filter: s => { try { return fs.statSync(s).isDirectory() || /\.(js|json)$/.test(s); } catch (e) { return false; } } });
  return C;
}
function tsukurine(T) {
  const M = path.join(T, 'Desktop', 'mahjong');
  // 置き場（koushu-state の nidaime の形）：輪 3001⇄3002・済んだ紙 2 枚（流し直しで崩れる物 1・合う物 1）
  const S = path.join(M, 'koushu-state');
  for (const d of ['shigoto', 'kekka', 'narabi/kami-in', 'narabi/kami-matsu/michi', 'narabi/machi']) fs.mkdirSync(path.join(S, d), { recursive: true });
  kaku(path.join(S, 'shigoto', '3001-a.md'), '# 紙\n\n- 続：3002\n\n本文\n');
  kaku(path.join(S, 'shigoto', '3002-b.md'), '# 紙\n\n- 続：3001\n\n本文\n');
  kaku(path.join(S, 'kekka', '2990-kuzure.md'), '2026-12-02 10:00 / machine nidaime\n\n答え\n確かめ：git show HEAD:a.txt\n出るはず：hello\nMARK: OWARI\n');
  kaku(path.join(S, 'kekka', '2991-au.md'), '2026-12-02 10:00 / machine nidaime\n\n答え\n確かめ：git show HEAD:b.txt\n出るはず：nokoru\nMARK: OWARI\n');
  // koushu-handan（小さな git）：a.txt の hello が 12-03 に消える＝2990 が崩れる
  const H = path.join(M, 'koushu-handan');
  fs.mkdirSync(H, { recursive: true });
  git(H, ['init', '-q', '-b', 'main']);
  git(H, ['config', 'user.email', 'tameshi@example.invalid']); git(H, ['config', 'user.name', 'tameshi']); git(H, ['config', 'core.autocrlf', 'false']);
  kaku(path.join(H, 'a.txt'), 'hello\n'); kaku(path.join(H, 'b.txt'), 'nokoru\n'); kaku(path.join(H, 'CLAUDE.md'), '# 作法\n');
  kaku(path.join(H, '.claude', 'skills', 'mawashi', 'SKILL.md'), 'mawashi\n');
  git(H, ['add', '-A']);
  const d1 = '2026-12-01T10:00:00+09:00', d2 = '2026-12-03T10:00:00+09:00';
  git(H, ['commit', '-q', '-m', 'one'], { GIT_AUTHOR_DATE: d1, GIT_COMMITTER_DATE: d1 });
  kaku(path.join(H, 'a.txt'), 'bye\n'); git(H, ['add', '-A']);
  git(H, ['commit', '-q', '-m', 'two（hello を消す）'], { GIT_AUTHOR_DATE: d2, GIT_COMMITTER_DATE: d2 });
  git(H, ['update-ref', 'refs/remotes/origin/main', 'HEAD']);
  // wt/1：返りの無い紙 3009 の書きかけ一つ
  const W = path.join(M, 'wt', '1'); fs.mkdirSync(W, { recursive: true });
  git(W, ['init', '-q', '-b', 'nidaime/w3009-kaki']); git(W, ['config', 'user.email', 'tameshi@example.invalid']); git(W, ['config', 'user.name', 'tameshi']);
  kaku(path.join(W, 'x.txt'), 'x\n'); git(W, ['add', '-A']); git(W, ['commit', '-q', '-m', 'x']);
  kaku(path.join(W, 'kakikake.txt'), 'kaki\n');
  // 空回りの記録：同じ Bash を同じ返りで 4 回（2 秒おき）
  const L = [], t0 = Date.now() - 60000;
  for (let i = 0; i < 4; i++) {
    const t = new Date(t0 + i * 2000).toISOString();
    L.push(JSON.stringify({ type: 'assistant', timestamp: t, message: { content: [{ type: 'tool_use', id: 'tu' + i, name: 'Bash', input: { command: 'git status' } }] } }));
    L.push(JSON.stringify({ type: 'user', timestamp: t, message: { content: [{ type: 'tool_result', tool_use_id: 'tu' + i, content: 'nothing to commit' }] } }));
  }
  kaku(path.join(T, '.claude', 'projects', 'p', 'kara.jsonl'), L.join('\n') + '\n');
  return { M, S, H, W };
}
function basho(T, f) {
  kaku(path.join(T, '.claude', 'itsutsu', 'basho.json'), JSON.stringify({ stateDir: f.S, kekkaHi: 3650, nokori: { lsRemote: false, kura: [], kekkaDir: path.join(f.S, 'kekka') } }, null, 1));
}
function tsukuru(na) {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'w2012-' + (na || 'ie') + '-'));
  const C = claude(T), S = src(T), f = tsukurine(T);
  basho(T, f);
  return { T, C, S, f, env: Object.assign({}, process.env, { USERPROFILE: T, HOME: T, ITSUTSU_UTSUSHI: '', ITSUTSU_FAKE_PUT: path.join(T, 'put') }) };
}
// ireru31.ps1 を写しで打つ（-Src は LF の写し）
function ireru31(ie, extra, env) {
  const a = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ie.S, 'w2012-matome', 'ireru31.ps1'), '-Src', ie.S, '-Root', ie.C].concat(extra || []);
  const r = cp.spawnSync('powershell.exe', a, { encoding: 'utf8', env: Object.assign({}, ie.env, env || {}), windowsHide: true, timeout: 60000 });
  // 画面の字は PowerShell の字の形（cp932）で出るので、同じ中身を UTF-8 で書いた結果の md（一番新しい物）を読む
  const D = path.join(ie.C, 'itsutsu'); let md = '';
  try { const ns = fs.readdirSync(D).filter(n => /^ireru-kekka-.*\.md$/.test(n)).sort(); if (ns.length) md = fs.readFileSync(path.join(D, ns[ns.length - 1]), 'utf8'); } catch (e) { }
  return { code: r.status, out: md, raw: (r.stdout || '') + (r.stderr || '') };
}
const sha = f => { try { return require('crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch (e) { return 'nai'; } };
const MITSU = ['nidaime-iki.ps1', 'hooks-w1166/tome-kiroku.js', 'hooks-w1811/tome-issho.js'];
const kao = C => MITSU.map(r => sha(path.join(C, r)));
module.exports = { tsukuru, ireru31, sha, kao, MITSU, REAL, REPO, kaku };
