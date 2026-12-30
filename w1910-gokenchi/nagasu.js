#!/usr/bin/env node
// nagasu.js — 紙 1910：止める見張りの判定だけに hook の JSON を流し、見張りごとに「合っている・止めすぎ・見逃し」を数える試し。
//   手で回した時だけ動く（hook・見張りには足していない）。命令は走らせない（見張りの台本に stdin で JSON を渡すだけ）。
//   本物の見張りは読むだけ：~/.claude/hooks-w1166/*.js（MIHARI_DIR で替えられる）を一時の置き場へ写し、写しを走らせる。
//     写しは隣へ記録を書く（block-wait.log など）が、それは一時の置き場の中だけ。札（butsukari）・壁の数（kabe）・止めの記録（tome.log）も一時の置き場へ向ける。
//   使い方：
//     node nagasu.js                     … 今の見張りで流す → kekka.md・kekka.json（この台本の隣）
//     node nagasu.js --naoshi naoshi.json … 写しに直す案を当ててから流す → kekka-naoshi.md・kekka-naoshi.json・naoshi.diff
//   ぶつかりの見張り（butsukari）の組は、札を一時の置き場に並べて流す。git から見た書きかけの見分けは BUTSUKARI_DIRTY=all で「全部書きかけ」に揃える
//   （git の見分けは数えない・ぶつかりの持ち主の見分けだけを見る）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');

const HERE = __dirname;
const SRC = process.env.MIHARI_DIR || path.join(os.homedir(), '.claude', 'hooks-w1166');
const arg = process.argv.slice(2);
const naoshiF = arg[0] === '--naoshi' ? path.resolve(arg[1] || path.join(HERE, 'naoshi.json')) : null;
const KUMI = JSON.parse(fs.readFileSync(path.join(HERE, 'kumi.json'), 'utf8')).kumi;

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'w1910-'));
const M = path.join(TMP, 'mihari'); fs.mkdirSync(M);
for (const n of fs.readdirSync(SRC)) if (/\.js$/.test(n)) fs.copyFileSync(path.join(SRC, n), path.join(M, n));

// ---- 直す案を写しに当てる ----
let diffText = '';
if (naoshiF) {
  const A = path.join(TMP, 'a'), B = path.join(TMP, 'b'); fs.mkdirSync(A); fs.mkdirSync(B);
  const list = /\.js$/.test(naoshiF) ? require(naoshiF).naoshi : JSON.parse(fs.readFileSync(naoshiF, 'utf8')).naoshi;
  const touched = new Set();
  for (const n of list) {
    const f = path.join(M, n.file);
    if (!touched.has(n.file)) { fs.copyFileSync(f, path.join(A, n.file)); touched.add(n.file); }
    const s = fs.readFileSync(f, 'utf8');
    const i = s.indexOf(n.moto);
    if (i < 0 || s.indexOf(n.moto, i + 1) >= 0) { console.error('直す案が当たらない（無いか二つ以上）：' + n.file + ' ' + n.na); process.exit(1); }
    fs.writeFileSync(f, s.slice(0, i) + n.ato + s.slice(i + n.moto.length));
  }
  for (const n of touched) {
    fs.copyFileSync(path.join(M, n), path.join(B, n));
    const r = cp.spawnSync('git', ['diff', '--no-index', '--no-color', 'a/' + n, 'b/' + n], { cwd: TMP, encoding: 'utf8', windowsHide: true });
    diffText += String(r.stdout || '').replace(/a\/a\//g, 'a/').replace(/b\/b\//g, 'b/');
    const ck = cp.spawnSync(process.execPath, ['--check', path.join(M, n)], { encoding: 'utf8' });
    if (ck.status !== 0) { console.error('直した写しが構文で落ちた：' + n + '\n' + ck.stderr); process.exit(1); }
  }
}

// ---- 一つ流す ----
const HOME = path.join(TMP, 'home'); fs.mkdirSync(path.join(HOME, '.claude', 'skills'), { recursive: true });
function env(extra) {
  const e = Object.assign({}, process.env, {
    W1806_KABE_DIR: path.join(TMP, 'kabe'), TOME_LOG: path.join(TMP, 'tome.log'), KNS_LOG: path.join(TMP, 'kns.log'), TM_HOME: HOME,
    BUTSUKARI_DIR: path.join(TMP, 'bk-none'), BUTSUKARI_DIRTY: 'all'
  }, extra || {});
  for (const k of ['MT_WIDE', 'BUTSUKARI_NOW', 'BUTSUKARI_WAKU', 'BUTSUKARI_SID', 'BUTSUKARI_OTOSU']) if (!(extra && k in extra)) delete e[k];
  return e;
}
function run(script, args, payload, extra) {
  const r = cp.spawnSync(process.execPath, [path.join(M, script)].concat(args || []), { input: JSON.stringify(payload), env: env(extra), encoding: 'utf8', timeout: 8500, windowsHide: true });
  let tome = false, ji = '';
  if (r.status === 2) { tome = true; ji = String(r.stderr || ''); }
  else {
    const s = String(r.stdout || '').trim();
    if (s) { try { const j = JSON.parse(s); const h = j.hookSpecificOutput; if (h && h.permissionDecision === 'deny') { tome = true; ji = String(h.permissionDecisionReason || ''); } } catch (e) { } }
  }
  const ochita = !!r.error || (r.status !== 0 && r.status !== 2);
  return { mihari: script, tome, ji: ji.replace(/\s+/g, ' ').slice(0, 160), ochita };
}

// ぶつかりの札を並べる（一つの組ごとに新しい置き場）
function butsukariBa(k) {
  const bk = path.join(TMP, 'bk-' + k.id); fs.mkdirSync(path.join(bk, 'fuda'), { recursive: true }); fs.mkdirSync(path.join(bk, 'iki'), { recursive: true });
  const repo = path.join(TMP, 'repo-' + k.id); fs.mkdirSync(path.join(repo, '.git'), { recursive: true });
  const B = require(path.join(M, 'butsukari.js'));
  const now = new Date();
  for (const f of (k.fuda || [])) {
    const p = B.seiki(path.join(repo, f.file));
    fs.mkdirSync(path.dirname(path.join(repo, f.file)), { recursive: true });
    const w = f.waku === 'mado' ? 'mado' : 'w' + f.waku;
    const o = (w + '-' + f.sid.replace(/[^A-Za-z0-9]/g, '').slice(0, 12)).toLowerCase();
    const ff = path.join(bk, 'fuda', crypto.createHash('sha1').update(p).digest('hex').slice(0, 16) + '.json');
    fs.writeFileSync(ff, JSON.stringify({ o, w, s: f.sid.slice(0, 4), p, t: now.getTime() - 60e3 }));
    fs.utimesSync(ff, now, now);
    const iki = path.join(bk, 'iki', o + '.json'); fs.writeFileSync(iki, JSON.stringify({ w, s: f.sid.slice(0, 4) })); fs.utimesSync(iki, now, now);
  }
  return { bk, repo };
}

function nagasu(k) {
  const me = k.me || { waku: '1910', sid: 'tameshi0000000000' };
  const ba = (k.fuda || k.me) ? butsukariBa(k) : { bk: path.join(TMP, 'bk-none'), repo: path.join(TMP, 'repo-none') };
  fs.mkdirSync(path.join(ba.repo, '.git'), { recursive: true });
  const p = {
    session_id: me.sid, transcript_path: me.waku === 'mado' ? path.join(TMP, 'projects', 'mado', 't.jsonl') : path.join(TMP, 'nidaime-jobs', me.waku + '-tameshi', 't.jsonl'), cwd: ba.repo,
    hook_event_name: 'PreToolUse', tool_name: k.tool, tool_input: {}
  };
  if (k.tool === 'Bash' || k.tool === 'PowerShell') { p.tool_input.command = k.command; if (k.timeout) p.tool_input.timeout = k.timeout; }
  if (k.tool === 'Grep') { p.tool_input.pattern = 'x'; p.tool_input.path = k.path; }
  if (k.tool === 'Write') { p.tool_input.file_path = path.join(ba.repo, k.file); p.tool_input.content = 'x'; }
  const bx = { BUTSUKARI_DIR: ba.bk };
  const rs = [];
  if (k.tool === 'Bash' || k.tool === 'PowerShell') { rs.push(run('block-wait.js', [], p)); rs.push(run('kan-no-shiri.js', [], p)); rs.push(run('butsukari.js', ['pre'], p, bx)); }
  else if (k.tool === 'Grep') rs.push(run('grep-gate.js', [], p));
  else rs.push(run('butsukari.js', ['pre'], p, bx));
  const kore = rs.filter(r => r.tome && r.ji.includes(k.key));
  const hoka = rs.filter(r => r.tome && !r.ji.includes(k.key));
  const deta = kore.length > 0;
  const hantei = k.expect === 'tomeru' ? (deta ? '合っている' : '見逃し') : (deta ? '止めすぎ' : '合っている');
  return { id: k.id, mihari: k.mihari, expect: k.expect, moto: k.moto, hantei, ji: kore.map(r => r.ji)[0] || '', hoka: hoka.map(r => r.mihari + '：' + r.ji.slice(0, 60)), ochita: rs.filter(r => r.ochita).map(r => r.mihari) };
}

const out = KUMI.map(nagasu);
const per = {};
for (const r of out) { const x = per[r.mihari] = per[r.mihari] || { 合っている: 0, 止めすぎ: 0, 見逃し: 0 }; x[r.hantei]++; }
const sum = { 合っている: 0, 止めすぎ: 0, 見逃し: 0 }; for (const x of Object.values(per)) for (const k of Object.keys(sum)) sum[k] += x[k];
const esc = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, '⏎');
let md = '# 紙 1910 の試しの数' + (naoshiF ? '（直す案を写しに当てた後）' : '（今の見張り）') + '\n\n';
md += '流した組：' + out.length + ' 件。全体：合っている ' + sum.合っている + '・止めすぎ ' + sum.止めすぎ + '・見逃し ' + sum.見逃し + '。落ちた見張り：' + (out.some(r => r.ochita.length) ? out.filter(r => r.ochita.length).map(r => r.id + ':' + r.ochita.join(',')).join(' ') : 'なし') + '\n\n';
md += '## 見張りごと\n\n| 見張り | 合っている | 止めすぎ | 見逃し |\n|---|---|---|---|\n';
for (const [m, x] of Object.entries(per)) md += '| ' + m + ' | ' + x.合っている + ' | ' + x.止めすぎ + ' | ' + x.見逃し + ' |\n';
md += '\n## 組ごと\n\n| id | 見張り | 期待 | 判定 | 出どころ | 止めた字（頭） | ほかの見張りの止め |\n|---|---|---|---|---|---|---|\n';
for (const r of out) md += '| ' + [r.id, r.mihari, r.expect === 'tomeru' ? '止まる' : '通る', r.hantei, r.moto, r.ji.slice(0, 70), r.hoka.join(' ／ ') || '—'].map(esc).join(' | ') + ' |\n';
const base = naoshiF ? 'kekka-naoshi' : 'kekka';
fs.writeFileSync(path.join(HERE, base + '.md'), md);
fs.writeFileSync(path.join(HERE, base + '.json'), JSON.stringify({ per, sum, out }, null, 1) + '\n');
if (naoshiF) fs.writeFileSync(path.join(HERE, 'naoshi.diff'), diffText);
console.log('合っている ' + sum.合っている + '・止めすぎ ' + sum.止めすぎ + '・見逃し ' + sum.見逃し + ' → ' + base + '.md');
for (const [m, x] of Object.entries(per)) console.log(m + '\t' + x.合っている + '\t' + x.止めすぎ + '\t' + x.見逃し);
console.log('一時の置き場（消さずに残す）：' + path.basename(TMP));
