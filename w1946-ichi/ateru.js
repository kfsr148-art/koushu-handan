#!/usr/bin/env node
// ateru.js — 紙 1946：一代目の台本三つ（block-wait.js・git-heavy.sh・git-push.ps1）と byou-tasu.js を、指紋を見てから当てる・戻す台本。
//   一代目の窓が一代目の台で打つ。この台本は settings.json・hook の繋ぎ・許しには触らない（中身の字を写すだけ）。何も消さない。
//   使い方（<見張り> は一代目の settings.json の PreToolUse（Bash）が node … block-wait.js で指している置き場・<家> は ~/.claude）：
//     node ateru.js --mihari <見張り> --ie <家> --mae        … 前の指紋を見るだけ（何も書かない）
//     node ateru.js --mihari <見張り> --ie <家> --dry        … 前の指紋を見て、%TEMP% の写しに当てて一度回して見る（本物は書かない）
//     node ateru.js --mihari <見張り> --ie <家>              … 前の指紋が全部合う時だけ、写しを取ってから当て、後の指紋と一度回した結果を見る
//     node ateru.js --mihari <見張り> --ie <家> --modosu     … 一番新しい *.backup-w1946-<刻> を戻し、前の指紋に戻ったのを見る
//   指紋は sha256 の頭 12 字（LF の字で取った物）。CRLF の字は違う指紋になるので当てない。
//   どれか一つでも前の指紋が違えば、何も書かずに番号 1 で止まる（違った指紋を出す）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const HERE = __dirname;
const A = process.argv.slice(2), opt = k => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : null; }, has = k => A.includes(k);
const SH = JSON.parse(fs.readFileSync(path.join(HERE, 'shimon.json'), 'utf8'));
const sha = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 12);
const MIHARI = opt('--mihari'), IE = opt('--ie');
if (!MIHARI || !IE) { console.error('使い方：node ateru.js --mihari <見張りの置き場> --ie <~/.claude> [--mae|--dry|--modosu]'); process.exit(1); }
// 当てる物：名・置き場・前の指紋・後の指紋・後の字
const MONO = [
  { na: 'block-wait.js', dir: MIHARI },
  { na: 'git-heavy.sh', dir: IE },
  { na: 'git-push.ps1', dir: IE },
].map(m => Object.assign(m, { f: path.join(m.dir, m.na), mae: SH[m.na].mae, ato: SH[m.na].ato, ji: fs.readFileSync(path.join(HERE, 'ato', m.na)) }));
const BYOU = { na: 'byou-tasu.js', f: path.join(MIHARI, 'byou-tasu.js'), ato: SH['byou-tasu.js'].ato, ji: fs.readFileSync(path.join(HERE, 'ato', 'byou-tasu.js')) };
const MT = { na: 'mae-timeout.js', f: path.join(MIHARI, 'mae-timeout.js'), mae: SH['mae-timeout.js'].mae };
const yomu = f => { try { return fs.readFileSync(f); } catch (e) { return null; } };
const shimon = f => { const b = yomu(f); return b ? sha(b) : '無い'; };
for (const m of MONO.concat([BYOU])) if (sha(m.ji) !== m.ato) { console.error('この置き場の後の字の指紋が shimon.json と違う：' + m.na + ' ' + sha(m.ji)); process.exit(1); }

function miru(kind) {
  let ok = true;
  for (const m of MONO) { const s = shimon(m.f), want = kind === 'mae' ? m.mae : m.ato; console.log((s === want ? '合う　' : '違う　') + m.na + '：' + s + '（' + (kind === 'mae' ? '前' : '後') + 'は ' + want + '）'); if (s !== want) ok = false; }
  const mt = shimon(MT.f); console.log((mt === MT.mae ? '合う　' : '違う　') + 'mae-timeout.js：' + mt + '（変えない・' + MT.mae + '）'); if (mt !== MT.mae) ok = false;
  const bt = shimon(BYOU.f);
  if (kind === 'mae') { console.log((bt === '無い' || bt === BYOU.ato ? '合う　' : '違う　') + 'byou-tasu.js：' + bt + '（無いか ' + BYOU.ato + '）'); if (!(bt === '無い' || bt === BYOU.ato)) ok = false; }
  else { console.log((bt === BYOU.ato ? '合う　' : '違う　') + 'byou-tasu.js：' + bt + '（後は ' + BYOU.ato + '）'); if (bt !== BYOU.ato) ok = false; }
  return ok;
}
// 一度回して見る：見張りの置き場の *.js を %TEMP% へ写して（記録は写しの中だけに書かれる）、block-wait.js に三つの一手を渡す
function mawasu(dir) {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'w1946-mawasu-'));
  for (const n of fs.readdirSync(dir)) if (/\.js$/.test(n)) fs.copyFileSync(path.join(dir, n), path.join(T, n));
  const ichite = (command, timeout) => {
    const ti = { command }; if (timeout) ti.timeout = timeout;
    const r = cp.spawnSync(process.execPath, [path.join(T, 'block-wait.js')], { input: JSON.stringify({ session_id: 'w1946mawasu', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: ti, cwd: T }), encoding: 'utf8', timeout: 15000, windowsHide: true });
    let upd = null; try { const s = (r.stdout || '').trim(); if (s) upd = (JSON.parse(s.split('\n').pop()).hookSpecificOutput || {}).updatedInput || null; } catch (e) { }
    return { code: r.status, upd };
  };
  const kekka = [];
  const a = ichite('git status');
  kekka.push(['秒の書き忘れ（git status）→ 頭に timeout 30 を足して通す', a.code === 0 && a.upd && a.upd.command === 'timeout 30 git status' && a.upd.timeout === 60000]);
  const b = ichite('timeout 10 git status', 30000);
  kekka.push(['前置きの在る一手（timeout 10 git status）→ そのまま通す（書き替えない）', b.code === 0 && !b.upd]);
  const c = ichite('sleep 120');
  kekka.push(['待つ命令（sleep 120）→ 今まで通り弾く（番号 2）', c.code === 2 && !c.upd]);
  const d = ichite('git status $(echo x)');
  kekka.push(['言い切れない形（$(…) の付いた git status）→ 足さずに弾く（番号 2）', d.code === 2 && !d.upd]);
  for (const [n, ok] of kekka) console.log((ok ? '通った　' : '違う　　') + n);
  console.log('（回した写し：' + T + '・消していない）');
  return kekka.every(x => x[1]);
}
function kakunin() {   // 構文：sh は bash -n、ps1 は PowerShell の Parser
  let ok = true;
  for (const m of MONO) {
    let r;
    if (/\.js$/.test(m.na)) r = cp.spawnSync(process.execPath, ['--check', m.f], { encoding: 'utf8' });
    else if (/\.sh$/.test(m.na)) r = cp.spawnSync('bash', ['-n', m.f], { encoding: 'utf8' });
    else r = cp.spawnSync('powershell', ['-NoProfile', '-Command', "$e=$null;$t=$null;[void][System.Management.Automation.Language.Parser]::ParseFile($env:W1946_F,[ref]$t,[ref]$e);if($e.Count){$e|%{$_.Message};exit 1}"], { encoding: 'utf8', env: Object.assign({}, process.env, { W1946_F: m.f }) });
    console.log((r.status === 0 ? '構文よし　' : '構文の誤り　') + m.na + (r.status === 0 ? '' : '：' + ((r.stderr || '') + (r.stdout || '')).slice(0, 200)));
    if (r.status !== 0) ok = false;
  }
  return ok;
}

if (has('--modosu')) {
  const koku = [];
  for (const m of MONO) {
    const bs = fs.readdirSync(m.dir).filter(n => n.startsWith(m.na + '.backup-w1946-')).sort();
    if (!bs.length) { console.error('写しが無い：' + m.na + '（何も戻さない）'); process.exit(1); }
    koku.push([m, path.join(m.dir, bs[bs.length - 1])]);
  }
  for (const [m, b] of koku) { fs.copyFileSync(b, m.f); console.log('戻した：' + m.na + ' ← ' + path.basename(b)); }
  console.log('byou-tasu.js は引く者がいなくなるので動かない（消さない）。');
  const ok = miru('mae'); console.log(ok ? '前の指紋に戻った。' : '前の指紋に戻っていない物がある（上の「違う」）。');
  process.exit(ok ? 0 : 1);
}

console.log('== 前の指紋');
const maeOk = miru('mae');
if (!maeOk) {
  const moAto = MONO.every(m => shimon(m.f) === m.ato) && shimon(BYOU.f) === BYOU.ato;
  console.log(moAto ? 'もう当たっている（何も書かない）。' : '指紋が違うので当てない（何も書かない）。違った指紋を書いて紙を返す。');
  process.exit(moAto ? 0 : 1);
}
if (has('--mae')) process.exit(0);
if (has('--dry')) {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'w1946-dry-'));
  for (const n of fs.readdirSync(MIHARI)) if (/\.js$/.test(n)) fs.copyFileSync(path.join(MIHARI, n), path.join(T, n));
  fs.writeFileSync(path.join(T, 'block-wait.js'), MONO[0].ji); fs.writeFileSync(path.join(T, 'byou-tasu.js'), BYOU.ji);
  console.log('== 写しに当てて一度回して見る（本物は書いていない）');
  const ok = mawasu(T);
  process.exit(ok ? 0 : 1);
}
const k = new Date(), p = n => String(n).padStart(2, '0'), KOKU = '' + k.getFullYear() + p(k.getMonth() + 1) + p(k.getDate()) + p(k.getHours()) + p(k.getMinutes()) + p(k.getSeconds());
for (const m of MONO) { const b = m.f + '.backup-w1946-' + KOKU; fs.copyFileSync(m.f, b); console.log('写しを取った：' + path.basename(b)); }
for (const m of MONO) fs.writeFileSync(m.f, m.ji);
if (!fs.existsSync(BYOU.f)) fs.writeFileSync(BYOU.f, BYOU.ji);
console.log('== 後の指紋');
let ok = miru('ato');
console.log('== 構文'); ok = kakunin() && ok;
console.log('== 一度回して見る'); ok = mawasu(MIHARI) && ok;
if (!ok) { console.log('違う所がある。戻す：node ateru.js --mihari <見張り> --ie <家> --modosu'); process.exit(1); }
console.log('当てた。');
