#!/usr/bin/env node
// ireru1278.js - 紙 w1278-okoshi-retsu（枠 1278）：手が空いた台を起こす係（idle-wake.js の main() 三）が、共通の列も見る。
//   前：窓が待機に落ちて 2 分・段の台帳に未着手の段が無いと、何もせずに抜けた。共通の列（koushu-state nidaime:narabi/narabi.json）に
//       この台で取れる枠が残っていても起こさない（1-1 15:24 から窓が空いたまま、列の 1273・1275 を取らなかった）。
//   後：未着手の段が無い時だけ、この台に ~/.claude/job-stack.json が在れば（一代目の目印）共通の列を読み、toru と同じ見方で
//       「この台で取れる枠」を数える（旗が立っていれば 0・印の無い枠のうち（自分の取りかけは数えない：toru は取りかけを新しく渡さず nashi を返す・1-1 18:10 に見た） 段 3 未満・手待ちでない・最後の段が待たされていない・
//       紙が shigoto/ に在りこの台の道が揃う物）。1 つでもあれば、段の時と同じ起こし（間 5 分・同じ字で 3 回まで・越えたら札一枚）で
//       「共通の列の上から取る（取れる枠 …）：node ~/.claude/kakari.js toru で…」を受信箱へ一行。取れる枠が 0 なら起こさない。
//       列を読むのは 3 分に一度まで（idle-wake-retsu.json に控える）。読めない・こけた時は 0（起こさない）と控えて記録に一行。
//       kakari.js は変えない（出ている toru の見方の部品 juni・yareruMiru・saigoMaeMiru・ghStore・dirStore・MEM_MIN を読むだけ）。
//   作り値：IW_RETSU（"1273,1275"＝取れる枠を差す・空なら 0）・KAKARI_STORE（手元の置き場の写し）・KAKARI_ME・KAKARI_FREE_MB。
//   使い方：
//     node ireru1278.js                      -> ~/.claude/idle-wake.js を直す（前の字は idle-wake.js.w1278-mae）
//     node ireru1278.js --file <道>          -> その道を直す
//     --out-dir <dir> で直した字を <dir> に書く（元は触らない）／--dry で見るだけ
//   錨が一つも無い・二つ以上ある時は「STOP:」で何も変えない。既に入っていれば ALREADY。書いた後に node --check が落ちれば前の字へ戻す。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
const dry = a.includes('--dry');
const file = path.resolve(arg('--file') || path.join(os.homedir(), '.claude', 'idle-wake.js'));
const outDir = arg('--out-dir') ? path.resolve(arg('--out-dir')) : '';
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const stop = s => { console.log('STOP: ' + s); process.exit(1); };
const MARK = '// w1278:';

const FN = [
  "// w1278: 紙 w1278-okoshi-retsu（枠 1278・1-1 本人「ニンニク増しで、」）：未着手の段が無い時、共通の列にこの台で取れる枠があるかを見る。",
  "//   toru と同じ見方（kakari.js の出ている部品だけを読む・列には書かない）。目印 ~/.claude/job-stack.json が無い台では見ない。3 分に一度だけ読む（idle-wake-retsu.json）。",
  "//   作り値：IW_RETSU（取れる枠を差す）・KAKARI_STORE・KAKARI_ME・KAKARI_FREE_MB。",
  "const RETSU_SEC = 180;",
  "function retsuToreru() {",
  "  if (process.env.IW_RETSU !== undefined) { return process.env.IW_RETSU.split(/[ ,]+/).filter(x => /^[0-9]+$/.test(x)); }",
  "  if (!fs.existsSync(path.join(ROOT, 'job-stack.json'))) { return []; }",
  "  const CF = path.join(ROOT, 'idle-wake-retsu.json'); let c = null; try { c = JSON.parse(rd('idle-wake-retsu.json') || 'null'); } catch (e) { c = null; }",
  "  if (c && Array.isArray(c.waku) && NOW >= Number(c.at) && NOW - Number(c.at) < RETSU_SEC) { return c.waku; }",
  "  let out = [], why = '';",
  "  try {",
  "    const K = require(path.join(__dirname, 'kakari.js'));",
  "    const st = process.env.KAKARI_STORE ? K.dirStore(process.env.KAKARI_STORE) : K.ghStore();",
  "    let who = process.env.KAKARI_ME || ''; if (!who) { const w0 = (rd('machine-role.txt').trim().split(/\\s+/)[0] || '').toLowerCase(); who = w0 === 'second' ? 'nidaime' : 'ichidai'; }",
  "    const g = st.get('narabi/narabi.json'); if (!g) { throw new Error('列が読めない'); }",
  "    const d = JSON.parse(g.text), its = K.juni(d.items || []), tierOf = x => (x.tier != null ? Number(x.tier) : (x.sys ? 1 : 0)), cache = new Map();",
  "    if (d.saisaki && d.saisaki.waku != null) { why = '最優先の旗 ' + d.saisaki.waku; }",
  "    else {",
  "      const freeMB = Number(process.env.KAKARI_FREE_MB) || Math.floor(os.freemem() / 1048576);",
  "      if (freeMB * 1048576 >= (Number(K.MEM_MIN) || 0)) {",
  "        for (const x of its) {",
  "          if (x.taken || x.sumi || tierOf(x) >= 3 || x.temachi) { continue; }",
  "          if (tierOf(x) === -1 && K.saigoMaeMiru(st, cache, d, who).length > 0) { continue; }",
  "          const y = K.yareruMiru(st, cache, x, who, '');",
  "          if (y && y.ok) { out.push(String(x.waku)); }",
  "        }",
  "      }",
  "    }",
  "  } catch (e) { out = []; why = '読めない：' + String(e.message || e).slice(0, 60); }",
  "  try { fs.writeFileSync(CF, JSON.stringify({ at: NOW, waku: out, why: why })); } catch (e) { }",
  "  log('共通の列を見た（枠 1278）：取れる枠 ' + (out.length ? out.join(',') : '0') + (why ? '（' + why + '）' : ''));",
  "  return out;",
  "}",
  ""
].join('\n');

const EDITS = [
  { old: "function main() {\n  try { wakeAtReset(); }", neu: FN + "function main() {\n  try { wakeAtReset(); }" },
  { old: "  const next = (jc && Array.isArray(jc.steps) && jc.steps[0]) || '';\n",
    neu: "  let next = (jc && Array.isArray(jc.steps) && jc.steps[0]) || '';\n" +
         "  " + MARK + " 未着手の段が無い時だけ、共通の列にこの台で取れる枠があれば、それを起こす訳にする（同じ間・同じ回数の縛り）\n" +
         "  let retsu = false; if (!next) { const rt = retsuToreru(); if (rt.length) { next = '共通の列の上から取る（取れる枠 ' + rt.slice(0, 6).join('・') + (rt.length > 6 ? '・ほか ' + (rt.length - 6) + ' 枠' : '') + '）'; retsu = true; } }\n" },
  { old: "  const line = '[ ] ' + stamp(NOW) + '  未着手の段：' + next + '。下請けで並べて始めよ（見張りの起こし・' + stt.wakes.length",
    neu: "  const line = '[ ] ' + stamp(NOW) + '  ' + (retsu ? next + '：node ~/.claude/kakari.js toru で上から一枚取り、紙をこなして sumi、取れる物が無くなるまで続けよ（見張りの起こし・枠 1278・' : '未着手の段：' + next + '。下請けで並べて始めよ（見張りの起こし・') + stt.wakes.length" }
];

let t; try { t = fs.readFileSync(file, 'utf8'); } catch (e) { stop('読めない：' + file); }
if (t.includes(MARK)) { console.log('ALREADY: ' + file); process.exit(0); }
const before = sha(t);
let u = t;
for (const e of EDITS) {
  const n = u.split(e.old).length - 1;
  if (n !== 1) { stop('錨が ' + n + ' か所（1 か所でない）：' + e.old.slice(0, 60)); }
  const i = u.indexOf(e.old); u = u.slice(0, i) + e.neu + u.slice(i + e.old.length);   // 置換は字のまま（$ を展開しない）
}
const tmp = path.join(os.tmpdir(), 'ireru1278-' + process.pid + '.js'); fs.writeFileSync(tmp, u);
const c1 = cp.spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8', timeout: 20000, windowsHide: true });
try { fs.unlinkSync(tmp); } catch (e) { }
if (c1.status !== 0) { stop('node --check が落ちる：' + String(c1.stderr || '').slice(0, 200)); }
console.log('idle-wake.js sha256 前: ' + before + '  後: ' + sha(u) + '  (' + EDITS.length + ' か所・node --check ok)');
if (dry) { console.log('DRY: 書かない'); process.exit(0); }
if (outDir) { fs.mkdirSync(outDir, { recursive: true }); const o = path.join(outDir, path.basename(file)); fs.writeFileSync(o, u); console.log('PUT: ' + o); process.exit(0); }
fs.writeFileSync(file + '.w1278-mae', t);
fs.writeFileSync(file, u);
const c2 = cp.spawnSync(process.execPath, ['--check', file], { encoding: 'utf8', timeout: 20000, windowsHide: true });
if (c2.status !== 0) { fs.writeFileSync(file, t); stop('書いた後の node --check が落ちたので前の字へ戻した：' + String(c2.stderr || '').slice(0, 200)); }
console.log('PUT: ' + file + '（前の字は ' + file + '.w1278-mae）');
