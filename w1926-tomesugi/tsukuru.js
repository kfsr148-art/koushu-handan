#!/usr/bin/env node
// tsukuru.js — 紙 1926：紙 1910 の案 A を、秒を足す直し（w1914-byou）が入った後の block-wait.js に当て直した字を作る。
//   本物の ~/.claude/hooks-w1166/ は読むだけ（W1926_NI_DIR で替えられる）。書くのはこの台本の隣（ato/・*.diff・shimon.json）だけ。
//   一 本物の block-wait.js（前・215c4ea5e5e9 のはず）に w1914-byou/naoshi.js を当てる → 秒の後（d0cf1563e5e6 のはず）
//   二 それに案 A（w1910-gokenchi/naoshi.js の block-wait.js の七か所・字は一字も変えない）を当てる → ato/block-wait.js
//   三 倉の w1914-byou/ato/ni/block-wait.js（CRLF で取り出されても LF に揃える）にも案 A を当て、二と一字違わない事を見る
//   四 案 B（butsukari.js の四か所）も今の butsukari.js に当てて ato-b/butsukari.js と butsukari-b.diff を作る（記録だけ・入れない。訳は README の 3）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), cp = require('child_process');
const HERE = __dirname, REPO = path.dirname(HERE);
const NI = process.env.W1926_NI_DIR || path.join(os.homedir(), '.claude', 'hooks-w1166');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const lf = s => s.replace(/\r\n/g, '\n');
function apply(s, list) {
  for (const n of list) {
    const i = s.indexOf(n.moto);
    if (i < 0 || s.indexOf(n.moto, i + 1) >= 0) throw new Error('当たらない（無いか二つ以上）：' + n.na);
    s = s.slice(0, i) + n.ato + s.slice(i + n.moto.length);
  }
  return s;
}
const S14 = JSON.parse(fs.readFileSync(path.join(REPO, 'w1914-byou', 'shimon.json'), 'utf8'));
const BYOU = require(path.join(REPO, 'w1914-byou', 'naoshi.js')).naoshi;
const N10 = require(path.join(REPO, 'w1910-gokenchi', 'naoshi.js')).naoshi;
const A = N10.filter(n => n.file === 'block-wait.js'), B = N10.filter(n => n.file === 'butsukari.js');

const mae = fs.readFileSync(path.join(NI, 'block-wait.js'), 'utf8');
if (sha(mae) !== S14.dai2.mae) throw new Error('本物の block-wait.js の指紋が秒の直しの「前」と違う：' + sha(mae).slice(0, 12));
const byou = apply(mae, BYOU);
if (sha(byou) !== S14.dai2.ato) throw new Error('秒の直しを当てた字が w1914 の「後」と違う：' + sha(byou).slice(0, 12));
const ato = apply(byou, A);
const kura = apply(lf(fs.readFileSync(path.join(REPO, 'w1914-byou', 'ato', 'ni', 'block-wait.js'), 'utf8')), A);
if (kura !== ato) throw new Error('倉の秒の後の字に当てた物と、本物から作った物が違う');
const bk = fs.readFileSync(path.join(NI, 'butsukari.js'), 'utf8');
const bkB = apply(bk, B);

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'w1926-tsukuru-'));
function diff(na, a, b) {
  fs.mkdirSync(path.join(TMP, 'a'), { recursive: true }); fs.mkdirSync(path.join(TMP, 'b'), { recursive: true });
  fs.writeFileSync(path.join(TMP, 'a', na), a); fs.writeFileSync(path.join(TMP, 'b', na), b);
  const r = cp.spawnSync('git', ['diff', '--no-index', '--no-color', 'a/' + na, 'b/' + na], { cwd: TMP, encoding: 'utf8', windowsHide: true });
  return String(r.stdout || '');
}
for (const d of ['ato', 'ato-b']) fs.mkdirSync(path.join(HERE, d), { recursive: true });
fs.writeFileSync(path.join(HERE, 'ato', 'block-wait.js'), ato);
fs.writeFileSync(path.join(HERE, 'ato-b', 'butsukari.js'), bkB);
for (const f of [path.join(HERE, 'ato', 'block-wait.js'), path.join(HERE, 'ato-b', 'butsukari.js')]) {
  const r = cp.spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('構文で落ちた：' + f + '\n' + r.stderr);
}
fs.writeFileSync(path.join(HERE, 'block-wait-a.diff'), diff('block-wait.js', byou, ato));        // 秒の後 → 案 A の後
fs.writeFileSync(path.join(HERE, 'block-wait-zentai.diff'), diff('block-wait.js', mae, ato));    // 今の本物 → 秒＋案 A
fs.writeFileSync(path.join(HERE, 'butsukari-b.diff'), diff('butsukari.js', bk, bkB));           // 記録だけ（入れない）
const shimon = {
  blockWait: { mae: sha(mae), byou: sha(byou), ato: sha(ato), moto: '~/.claude/hooks-w1166/block-wait.js（二代目・12-30 に読んだ字）→ w1914-byou の秒の直し → 紙 1910 の案 A' },
  maeTimeout: sha(fs.readFileSync(path.join(NI, 'mae-timeout.js'))),
  byouTasu: S14.byouTasu,
  butsukari: { mae: sha(bk), anB: sha(bkB), ireru: false, wake: '案 B は外した（README の 3）' }
};
fs.writeFileSync(path.join(HERE, 'shimon.json'), JSON.stringify(shimon, null, 1) + '\n');
console.log('block-wait.js 前 ' + shimon.blockWait.mae.slice(0, 12) + ' → 秒 ' + shimon.blockWait.byou.slice(0, 12) + ' → 秒＋A ' + shimon.blockWait.ato.slice(0, 12));
console.log('butsukari.js 前 ' + shimon.butsukari.mae.slice(0, 12) + ' → 案 B ' + shimon.butsukari.anB.slice(0, 12) + '（入れない）');
console.log('mae-timeout.js ' + shimon.maeTimeout.slice(0, 12) + '（' + (shimon.maeTimeout === S14.maeTimeout ? '秒の直しの時と同じ' : '秒の直しの時と違う') + '）');
