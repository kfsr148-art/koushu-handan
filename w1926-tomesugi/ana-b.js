#!/usr/bin/env node
// ana-b.js — 紙 1926 の 3：案 B の穴（同じ紙＝同じ枠の番号を二つの会話が同時に回すと、互いに止めない）が、
//   作業場を一枚ごとに分けた今の形（wt\1..）と、紙 1922 の 12 人の形で起きるかを確かめる台本。命令は走らせない（butsukari.js pre に JSON を渡すだけ）。
//   見張りは oku.js の写し（%TEMP%/w1926-mihari/mae＝今・ab＝案 B を当てた物）。札の置き場も一時の置き場（本物の ~/.claude/butsukari は触らない）。
//   一 記録：~/.claude/nidaime-shigoto.log（読むだけ）の take／ended から、番号が同じ別の紙が同時に走った組を数える（紙の名は番号だけ出す）
//   二 形：会話を transcript_path（~/.claude/projects/C--Users-kokoa--claude-nidaime-jobs-<紙>/<会話>.jsonl）と cwd（wt\<k>）で作り、
//      (1) 同じ番号の別の紙が、作業場の外の同じファイル（koushu-state などの一つの clone・~/.claude）へ書く
//      (2) 同じ番号の別の紙が、それぞれの作業場の中の同じ名のファイルへ書く（道が違う）
//      (3) 同じ番号の別の紙が、共の clone で git add -A を打つ（相手の書きかけを巻き込む）
//      (4) 12 人（番号 1922 の紙 3 枚＋ほか 9 枚）：1922 の 3 枚と 1926 の 1 枚が共のファイルに札を持つ所へ、残りの 11 人が書きに来る：止まるべき組（違う紙どうし）のうち止まらなかった数
//   使い方：node ana-b.js
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const BA = path.join(os.tmpdir(), 'w1926-mihari');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'w1926-ana-'));

// ---- 一 記録 ----
function kiroku() {
  const f = process.env.W1926_SHIGOTO_LOG || path.join(os.homedir(), '.claude', 'nidaime-shigoto.log');
  let s = ''; try { s = fs.readFileSync(f, 'utf8'); } catch (e) { return { yomenai: true }; }
  const run = new Map(), iv = [];
  for (const l of s.split('\n')) {
    const t = Date.parse(l.slice(0, 19).replace(' ', 'T'));
    let m = /\[s([0-9]+)\] (?:re)?take ([0-9A-Za-z][^ ]*?)\.md/.exec(l);
    if (m) { run.set(m[1], { na: m[2], t0: t }); continue; }
    m = /pool: worker ([0-9]+) ended: [a-z]+ ([^ ]+?)\.md/.exec(l);
    if (m && run.has(m[1]) && run.get(m[1]).na === m[2]) { const r = run.get(m[1]); iv.push({ na: r.na, t0: r.t0, t1: t }); run.delete(m[1]); }
  }
  for (const r of run.values()) iv.push({ na: r.na, t0: r.t0, t1: Date.now(), ima: true });
  const ban = na => (/^([0-9]{1,5}[a-z]?)-/.exec(na) || [])[1];
  const kumi = [];
  for (let i = 0; i < iv.length; i++) for (let j = i + 1; j < iv.length; j++) {
    const a = iv[i], b = iv[j];
    if (a.na !== b.na && ban(a.na) && ban(a.na) === ban(b.na) && a.t0 < b.t1 && b.t0 < a.t1) kumi.push({ ban: ban(a.na), kara: new Date(Math.max(a.t0, b.t0)).toTimeString().slice(0, 5) });
  }
  const onaji = [];
  for (let i = 0; i < iv.length; i++) for (let j = i + 1; j < iv.length; j++) { const a = iv[i], b = iv[j]; if (a.na === b.na && a.t0 < b.t1 && b.t0 < a.t1) onaji.push(ban(a.na)); }
  return { hashiri: iv.length, kumi, onaji };
}

// ---- 二 形 ----
const HOME = os.homedir();
function hito(kami, k, sid) {
  return { sid, tp: path.join(HOME, '.claude', 'projects', 'C--Users-kokoa--claude-nidaime-jobs-' + kami, sid + '.jsonl'), cwd: path.join(TMP, 'wt', String(k)) };
}
function pre(tag, bk, h, tool, ti) {
  const p = { session_id: h.sid, transcript_path: h.tp, cwd: h.cwd, hook_event_name: 'PreToolUse', tool_name: tool, tool_input: ti };
  const e = Object.assign({}, process.env, { BUTSUKARI_DIR: bk, BUTSUKARI_DIRTY: 'all' });
  for (const k of ['BUTSUKARI_NOW', 'BUTSUKARI_WAKU', 'BUTSUKARI_SID', 'BUTSUKARI_OTOSU']) delete e[k];
  const r = cp.spawnSync(process.execPath, [path.join(BA, tag, 'butsukari.js'), 'pre'], { input: JSON.stringify(p), env: e, encoding: 'utf8', timeout: 8500, windowsHide: true });
  let tome = false; try { const j = JSON.parse(String(r.stdout || '').trim().split('\n').pop()); tome = !!(j.hookSpecificOutput && j.hookSpecificOutput.permissionDecision === 'deny'); } catch (x) { }
  return { tome, ochita: !!r.error || (r.status !== 0 && r.status !== 2) };
}
let nb = 0;
function ba(tag) { const bk = path.join(TMP, 'bk-' + tag + '-' + (nb++)); fs.mkdirSync(bk, { recursive: true }); return bk; }
const kyou = path.join(TMP, 'koushu-state'); fs.mkdirSync(path.join(kyou, '.git'), { recursive: true });
for (let k = 1; k <= 12; k++) fs.mkdirSync(path.join(TMP, 'wt', String(k), '.git'), { recursive: true });
const write = (f) => ({ file_path: f, content: 'x' });

function katachi(tag) {
  const A = hito('1922-juuni', 1, 'aaaa1111-0000-0000-0000-000000000001');
  const B = hito('1922-stallview-deru-denai-kimari', 5, 'bbbb2222-0000-0000-0000-000000000002');
  const o = {}; let bk;
  bk = ba(tag); pre(tag, bk, A, 'Write', write(path.join(kyou, 'senko', 'a.md'))); o.k1 = pre(tag, bk, B, 'Write', write(path.join(kyou, 'senko', 'a.md')));
  bk = ba(tag); pre(tag, bk, A, 'Write', write(path.join(A.cwd, 'w1922', 'a.md'))); o.k2 = pre(tag, bk, B, 'Write', write(path.join(B.cwd, 'w1922', 'a.md')));
  bk = ba(tag); pre(tag, bk, A, 'Write', write(path.join(kyou, 'senko', 'b.md'))); o.k3 = pre(tag, bk, B, 'Bash', { command: 'git -C "' + kyou.replace(/\\/g, '/') + '" add -A' });
  // (4) 12 人
  const kami = ['1922-juuni', '1922-stallview-deru-denai-kimari', '1922-sanmaime', '1923-a', '1924-b', '1925-c', '1926-tomesugi-ireru', '1927-d', '1928-e', '1929-f', '1930-g', '1931-h'];
  const hs = kami.map((n, i) => hito(n, i + 1, 'cccc' + String(i).padStart(4, '0') + '-0000-0000-0000-' + String(i).padStart(12, '0')));
  let tomaru = 0, tomaranai = 0; const nuke = [];
  const MOCHI = [0, 1, 2, 6];   // 札の持ち手：1922 の 3 枚と 1926（全部の組は 30 秒に収まらないので）・書きに来るのは 12 人の残り全部
  let kumi = 0;
  for (const i of MOCHI) for (let j = 0; j < hs.length; j++) {
    kumi += i === j ? 0 : 1;
    if (i === j) continue;
    bk = ba(tag);
    pre(tag, bk, hs[i], 'Write', write(path.join(kyou, 'kyou.md')));
    const r = pre(tag, bk, hs[j], 'Write', write(path.join(kyou, 'kyou.md')));
    if (r.tome) tomaru++; else { tomaranai++; nuke.push(kami[i].slice(0, 4) + '→' + kami[j].slice(0, 4)); }
  }
  o.k4 = { kumi, tomaru, tomaranai, nuke: [...new Set(nuke)] };
  return o;
}

// 30 秒の内に収めるため、一つずつ流して %TEMP%/w1926-ana.json に足し、matome で並べる：
//   node ana-b.js kiroku ／ node ana-b.js mae ／ node ana-b.js ab ／ node ana-b.js matome
const PART = path.join(os.tmpdir(), 'w1926-ana.json');
let P = {}; try { P = JSON.parse(fs.readFileSync(PART, 'utf8')); } catch (e) { }
const dan = process.argv[2] || 'matome';
if (dan === 'kiroku') P.kiroku = kiroku();
else if (dan === 'mae' || dan === 'ab') P[dan] = katachi(dan);
if (dan !== 'matome') { fs.writeFileSync(PART, JSON.stringify(P)); console.log(dan + ' を流した（一時の置き場 ' + path.basename(TMP) + '・消さずに残す）'); process.exit(0); }
const K = P.kiroku, mae = P.mae, ab = P.ab;
if (!K || !mae || !ab) { console.error('先に kiroku・mae・ab を流す'); process.exit(1); }
const t = r => r.ochita ? '落ちた' : r.tome ? '止める' : '通す';
console.log('一 記録（nidaime-shigoto.log）：走り ' + K.hashiri + '・番号が同じ別の紙が同時に走った組 ' + K.kumi.length + (K.kumi.length ? '（' + K.kumi.map(x => x.ban + ' ' + x.kara + '〜').join('・') + '）' : '') + '・同じ紙が同時に二つ ' + K.onaji.length);
console.log('二 (1) 同じ番号の別の紙が、作業場の外の同じファイルへ書く：今 ' + t(mae.k1) + '・案 B ' + t(ab.k1));
console.log('二 (2) 同じ番号の別の紙が、それぞれの作業場の中の同じ名のファイルへ書く（道が違う）：今 ' + t(mae.k2) + '・案 B ' + t(ab.k2));
console.log('二 (3) 同じ番号の別の紙が、共の clone で git add -A（相手の書きかけを巻き込む）：今 ' + t(mae.k3) + '・案 B ' + t(ab.k3));
console.log('二 (4) 12 人（札の持ち手 4 人×書きに来る 11 人＝' + mae.k4.kumi + ' 組・どれも違う紙どうしで止まるべき）：今 止める ' + mae.k4.tomaru + '・通す ' + mae.k4.tomaranai + '／案 B 止める ' + ab.k4.tomaru + '・通す ' + ab.k4.tomaranai + (ab.k4.nuke.length ? '（案 B で通した組：' + ab.k4.nuke.join(' ') + '）' : ''));
const ana = (!ab.k1.tome && mae.k1.tome) || (!ab.k3.tome && mae.k3.tome) || ab.k4.tomaranai > mae.k4.tomaranai;
console.log('答え：案 B の穴は ' + (ana ? '起きうる（案 B は外し、案 A だけにする）' : '起きない') + '。');
