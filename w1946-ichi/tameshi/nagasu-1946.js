#!/usr/bin/env node
// nagasu-1946.js — 紙 1946：w1914-byou/gokenchi/nagasu-1914.js の写し。変えたのは三つだけ：一時の出の名（w1946-goken-<tag>）・
//   --tag mae は一代目の今の block-wait.js（w1242-ichi・6d68c1fa7398）、--tag ato は w1946-ichi/ato の block-wait.js ＋ byou-tasu.js を、
//   ~/.claude/hooks-w1166/*.js（ほかの見張り・読むだけ）を写した一時の置き場の block-wait.js に差し替える事・表の頭の字。
// 元の nagasu-1914.js — 紙 1914：w1910-gokenchi/nagasu.js の写し。変えたのは五つだけ：
//   (1) 組は ../../w1910-gokenchi/kumi.json を読む（41 組・字は変えない）
//   (2) --kara N --made N で組の一部だけ流し、%TEMP%/w1914-goken-<tag>.json に足す（前面 30 秒の内に割って回す）。--matome で数を kekka-<tag>.md に書く
//   (3) hook が updatedInput を返したら「書き替えた」と読み、書き替えた字をもう一度同じ見張りに渡して通る事を見る
//   (4) 時間切れの前置きの「止まる」組は、止めるか、頭へ timeout を足して書き替えれば合っている（書き替えはここで別に数える）。ほかの見張りの組は今まで通り止めなければ見逃し
//   (5) --naoshi は使わない（直した写しは MIHARI_DIR で渡す）
// 元の nagasu.js — 紙 1910：止める見張りの判定だけに hook の JSON を流し、見張りごとに「合っている・止めすぎ・見逃し」を数える試し。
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
const naoshiF = null;
const opt = k => { const i = arg.indexOf(k); return i >= 0 ? arg[i + 1] : null; };
const TAG = opt('--tag') || 'ato', PART = path.join(os.tmpdir(), 'w1946-goken-' + TAG + '.json');
const KUMI = JSON.parse(fs.readFileSync(path.join(HERE, '..', '..', 'w1910-gokenchi', 'kumi.json'), 'utf8')).kumi;

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'w1910-'));
const M = path.join(TMP, 'mihari'); fs.mkdirSync(M);
for (const n of fs.readdirSync(SRC)) if (/\.js$/.test(n)) fs.copyFileSync(path.join(SRC, n), path.join(M, n));
{ // 紙 1946：一代目の前と後に差し替える
  const lf = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
  const sha = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 12);
  if (TAG === 'mae') { const s = lf(path.join(HERE, '..', '..', 'w1242-ichi', 'block-wait.js')); if (sha(s) !== '6d68c1fa7398') { console.error('前の指紋が違う：' + sha(s)); process.exit(1); } fs.writeFileSync(path.join(M, 'block-wait.js'), s); }
  else if (TAG === 'ato') { for (const n of ['block-wait.js', 'byou-tasu.js']) fs.writeFileSync(path.join(M, n), lf(path.join(HERE, '..', 'ato', n))); }
  else { console.error('--tag は mae か ato'); process.exit(1); }
}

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
  let tome = false, ji = '', upd = null;
  if (r.status === 2) { tome = true; ji = String(r.stderr || ''); }
  else {
    const s = String(r.stdout || '').trim();
    if (s) { try { const j = JSON.parse(s); const h = j.hookSpecificOutput; if (h && h.permissionDecision === 'deny') { tome = true; ji = String(h.permissionDecisionReason || ''); } if (h && h.updatedInput) { upd = h.updatedInput; ji = String(h.additionalContext || ''); } } catch (e) { } }
  }
  const ochita = !!r.error || (r.status !== 0 && r.status !== 2);
  let kaeta = null;
  if (upd && !payload.__again && payload.tool_input && upd.command !== payload.tool_input.command) {   // (3) 書き替えた字をもう一度渡す
    const again = run(script, args, Object.assign({}, payload, { tool_input: upd, __again: true }), extra);
    kaeta = { command: upd.command, timeout: upd.timeout, againTome: again.tome, againKaeta: !!again.kaeta };
  }
  return { mihari: script, tome, ji: ji.replace(/\s+/g, ' ').slice(0, 160), ochita, kaeta };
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
  const kaeta = rs.filter(r => r.kaeta).map(r => ({ mihari: r.mihari, timeout: r.kaeta.timeout, againTome: r.kaeta.againTome, againKaeta: r.kaeta.againKaeta, nuki: r.kaeta.command.replace(/timeout [0-9]+ /g, '') === k.command.replace(/timeout [0-9]+ /g, '') }));
  const tasuOk = k.key === '時間切れの前置き' && kaeta.some(x => x.mihari === 'block-wait.js' && !x.againTome && !x.againKaeta && x.nuki) && !rs.some(r => r.tome);   // (4)
  const deta = kore.length > 0 || tasuOk;
  const hantei = k.expect === 'tomeru' ? (deta ? '合っている' : '見逃し') : (deta ? '止めすぎ' : '合っている');
  return { kaeta, tasuOk, id: k.id, mihari: k.mihari, expect: k.expect, moto: k.moto, hantei, ji: kore.map(r => r.ji)[0] || '', hoka: hoka.map(r => r.mihari + '：' + r.ji.slice(0, 60)), ochita: rs.filter(r => r.ochita).map(r => r.mihari) };
}

const KARA = Number(opt('--kara') || 1), MADE = Number(opt('--made') || 41);
if (!arg.includes('--matome')) { let prev = []; try { prev = JSON.parse(fs.readFileSync(PART, 'utf8')); } catch (e) { } const got = KUMI.filter(k => k.id >= KARA && k.id <= MADE).map(nagasu); const m = new Map(prev.concat(got).map(r => [r.id, r])); fs.writeFileSync(PART, JSON.stringify([...m.values()])); console.log('流した ' + got.length + '（id ' + KARA + '〜' + MADE + '）・たまった ' + m.size); process.exit(0); }
const out = JSON.parse(fs.readFileSync(PART, 'utf8')).sort((a, b) => a.id - b.id);
const per = {};
for (const r of out) { const x = per[r.mihari] = per[r.mihari] || { 合っている: 0, 止めすぎ: 0, 見逃し: 0 }; x[r.hantei]++; }
const sum = { 合っている: 0, 止めすぎ: 0, 見逃し: 0 }; for (const x of Object.values(per)) for (const k of Object.keys(sum)) sum[k] += x[k];
const esc = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, '⏎');
let md = '# 紙 1946：w1910-gokenchi の 41 組を流した数（' + TAG + '・見張りの置き場 ' + (TAG === 'ato' ? '一代目に当てた後の写し（w1946-ichi/ato の block-wait.js・byou-tasu.js）' : TAG === 'mae' ? '一代目の今の block-wait.js（w1242-ichi・6d68c1fa7398）' : TAG === 'ichi' ? '一代目の形（w1801-mihari）に ateru.js --dai 1 を当てた写し' : '今の二代目の見張りの写し') + '）\n\n';
md += '時間切れの前置きの「止まる」組を、止めずに頭へ timeout を足して書き替えた数：' + out.filter(r => r.tasuOk).length + '（id ' + (out.filter(r => r.tasuOk).map(r => r.id).join('・') || '無し') + '）。書き替えた組の全部（どの見張りでも）：' + out.filter(r => r.kaeta && r.kaeta.length).map(r => r.id + '（' + r.kaeta.map(x => x.mihari + '・道具 ' + x.timeout + '・もう一度渡して ' + (x.againTome ? '弾く' : x.againKaeta ? 'また書き替える' : '通る') + '・足した字を抜くと元に' + (x.nuki ? '戻る' : '戻らない')).join(' ') + '）').join('・') + '\n\n';
md += '流した組：' + out.length + ' 件。全体：合っている ' + sum.合っている + '・止めすぎ ' + sum.止めすぎ + '・見逃し ' + sum.見逃し + '。落ちた見張り：' + (out.some(r => r.ochita.length) ? out.filter(r => r.ochita.length).map(r => r.id + ':' + r.ochita.join(',')).join(' ') : 'なし') + '\n\n';
md += '## 見張りごと\n\n| 見張り | 合っている | 止めすぎ | 見逃し |\n|---|---|---|---|\n';
for (const [m, x] of Object.entries(per)) md += '| ' + m + ' | ' + x.合っている + ' | ' + x.止めすぎ + ' | ' + x.見逃し + ' |\n';
md += '\n## 組ごと\n\n| id | 見張り | 期待 | 判定 | 出どころ | 止めた字（頭） | ほかの見張りの止め |\n|---|---|---|---|---|---|---|\n';
for (const r of out) md += '| ' + [r.id, r.mihari, r.expect === 'tomeru' ? '止まる' : '通る', r.hantei, r.moto, r.ji.slice(0, 70), r.hoka.join(' ／ ') || '—'].map(esc).join(' | ') + ' |\n';
const base = 'kekka-' + TAG;
fs.writeFileSync(path.join(HERE, base + '.md'), md);
fs.writeFileSync(path.join(HERE, base + '.json'), JSON.stringify({ per, sum, out }, null, 1) + '\n');
if (naoshiF) fs.writeFileSync(path.join(HERE, 'naoshi.diff'), diffText);
console.log('合っている ' + sum.合っている + '・止めすぎ ' + sum.止めすぎ + '・見逃し ' + sum.見逃し + ' → ' + base + '.md');
for (const [m, x] of Object.entries(per)) console.log(m + '\t' + x.合っている + '\t' + x.止めすぎ + '\t' + x.見逃し);
console.log('一時の置き場（消さずに残す）：' + path.basename(TMP));
