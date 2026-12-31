#!/usr/bin/env node
// naoshi-ichi.js — 紙 1980：一代目の block-wait.js（w1946-ichi/ato の字・371ce025f7aa）に、二代目と同じ「60 秒へ縮めて通す」直しを当てる（w1946-ichi/naoshi.js と同じ作り）。
//   node naoshi-ichi.js <前の block-wait.js> <後の block-wait.js>
//   当てる所は五つ。どれも前の字に一つだけ在る事を見てから当てる（無いか二つ以上なら何も書かずに 1 で終わる）。
//   二代目の字（w1945-haru/w1980/ato/block-wait.js）と違う所：一代目の断りの字には「決め：…次の手：…」（紙 1804）が無いので、書き込みの git の断りの字は今の一代目の字のまま。
'use strict';
const fs = require('fs'), crypto = require('crypto');
const [moto, ato] = process.argv.slice(2);
if (!moto || !ato) { console.error('使い方：node naoshi-ichi.js <前> <後>'); process.exit(1); }
let s = fs.readFileSync(moto, 'utf8').replace(/\r\n/g, '\n');
const sha = x => crypto.createHash('sha256').update(x).digest('hex');
const mae = sha(s);
if (mae.slice(0, 12) !== '371ce025f7aa') { console.error('前の指紋が違う（371ce025f7aa でない）：' + mae.slice(0, 12)); process.exit(1); }
const NAOSHI = [
  { na: '1 書き込みの git の見分け', moto: 'const READ_ONLY = [', ato:
`// 紙 1980（12-31 本人の頼み）：道具の時間切れが 60 秒を超える一手を、弾かずに 60 秒へ縮めて通す。縮めないのは書き込みの git（途中で切れると錠が残る）。
//   書き込みの git ＝ 命令の字のどこか（引用の中も見る＝弾く側）に、読むだけの一覧（GIT_YOMU）に無い git の下位命令が在る、か git-heavy.sh・push-mine.ps1・git-push.ps1 の名が在る。
//   git の頭の -C <道>・-c <値>・--<名>[=<値>] は飛ばして下位命令を見る（--git-dir <道> のように値を空けて書いた形は、値を下位命令と読む＝読む一覧に無いので弾く側）。
const GIT_YOMU = /^(status|log|show|diff|grep|ls-files|ls-tree|ls-remote|rev-parse|rev-list|cat-file|describe|blame|shortlog|whatchanged|merge-base|name-rev|for-each-ref|show-ref|count-objects|check-ignore|version|help|var)$/;
function kakikomiGit(c) {
  const s = String(c);
  if (/git-heavy\\.sh|push-mine\\.ps1|git-push\\.ps1/i.test(s)) return true;
  const re = /(^|[^A-Za-z0-9_.-])git(\\.exe)?["']?((\\s+-[Cc]\\s+("[^"]*"|'[^']*'|\\S+))|(\\s+--?[A-Za-z][A-Za-z0-9-]*(=("[^"]*"|'[^']*'|\\S+))?))*\\s+([^\\s;&|()'"]+)/gi;
  let m; while ((m = re.exec(s))) { if (!GIT_YOMU.test(m[9])) return true; }
  return false;
}
const READ_ONLY = [` },
  { na: '2 縮めた印', moto: "    if (!why && !(/local-run\\.ps1/i.test(c) && !readsOnly(c))) {\n      const tl = ", ato: "    let chijime = 0;   // 紙 1980：縮めた時の元の道具の時間切れ（ミリ秒）。0 は縮めていない\n    if (!why && !(/local-run\\.ps1/i.test(c) && !readsOnly(c))) {\n      const tl = " },
  { na: '3 60 秒を超える時間切れ', moto: "      else if (tl > 60000) lg = '道具の時間切れ ' + Math.round(tl / 1000) + ' 秒（60 秒まで）';", ato:
"      // 紙 1980：60 秒を超える時間切れは、書き込みの git の時だけ今まで通り弾く。ほかは道具の timeout だけを 60000 に縮めて、下の残りの決めを全部通す（命令の字は替えない）\n      else if (tl > 60000 && kakikomiGit(c)) lg = '道具の時間切れ ' + Math.round(tl / 1000) + ' 秒（60 秒まで）';\n      else if (tl > 60000) chijime = tl;" },
  { na: '4 残りの決めは縮めた後の秒で', moto: "    let byouTasu = null;\n    if (!why && tool === 'Bash') {\n      let mt = null; try { mt = require(path.join(D, 'mae-timeout.js')).check(c, (j.tool_input && j.tool_input.timeout) || 0, { narrow: process.env.MT_WIDE !== '1' }); }", ato:
"    let byouTasu = null;\n    const tlNow = chijime ? 60000 : ((j.tool_input && j.tool_input.timeout) || 0);   // 紙 1980：縮めた時は縮めた後の 60 秒で残りの決めを見る\n    if (!why && tool === 'Bash') {\n      let mt = null; try { mt = require(path.join(D, 'mae-timeout.js')).check(c, tlNow, { narrow: process.env.MT_WIDE !== '1' }); }" },
  { na: '4b 秒を足す決めも縮めた後の秒で', moto: "byouTasu = require(path.join(D, 'byou-tasu.js')).tasu(c, (j.tool_input && j.tool_input.timeout) || 0, mt,", ato: "byouTasu = require(path.join(D, 'byou-tasu.js')).tasu(c, tlNow, mt," },
  { na: '5 縮めた時の返し', moto: "    if (byouTasu) {\n      const ti = Object.assign({}, j.tool_input || {}, { command: byouTasu.command, timeout: byouTasu.timeout });\n      const ichigyo = '秒を足しました（時間切れの前置き：' + byouTasu.names.join('・') + ' の頭に timeout ' + byouTasu.n + ' を足して通した・道具の時間切れ ' + Math.round(byouTasu.timeout / 1000) + ' 秒）。紙 1914：読むだけの遅い命令に前置きが無い時は見張りが足す。次からは頭に timeout N を自分で付ける。';", ato:
`    // 紙 1980：縮めただけの時は、命令の字はそのままで timeout だけを 60000 にして返す。秒を足す直しと両方の時は、下の一つの updatedInput に両方を入れる
    const chijimeTe = chijime ? '道具の時間切れを ' + Math.round(chijime / 1000) + ' 秒から 60 秒に縮めて通しました（命令の字は替えていない）。紙 1980：60 秒を超える時間切れは見張りが縮める（書き込みの git は縮めずに弾く）。次からは道具の timeout を 60 秒以下で書く。' : '';
    if (chijime) log('block-wait.log', hhmm(true) + '  縮めた（道具の時間切れ ' + Math.round(chijime / 1000) + ' 秒→60 秒）' + c.slice(0, 120).replace(/[\\r\\n]+/g, ' ') + ' (js)');
    if (chijime && !byouTasu) {
      const ti = Object.assign({}, j.tool_input || {}, { timeout: 60000 });
      fs.writeSync(1, JSON.stringify({ systemMessage: chijimeTe, hookSpecificOutput: { hookEventName: 'PreToolUse', updatedInput: ti, additionalContext: chijimeTe } }) + '\\n');
      process.exit(0);
    }
    if (byouTasu) {
      const ti = Object.assign({}, j.tool_input || {}, { command: byouTasu.command, timeout: byouTasu.timeout });
      const ichigyo = '秒を足しました（時間切れの前置き：' + byouTasu.names.join('・') + ' の頭に timeout ' + byouTasu.n + ' を足して通した・道具の時間切れ ' + Math.round(byouTasu.timeout / 1000) + ' 秒）。紙 1914：読むだけの遅い命令に前置きが無い時は見張りが足す。次からは頭に timeout N を自分で付ける。' + chijimeTe;` }
];
for (const n of NAOSHI) {
  const i = s.indexOf(n.moto);
  if (i < 0 || s.indexOf(n.moto, i + 1) >= 0) { console.error('当たらない（無いか二つ以上）：' + n.na); process.exit(1); }
  s = s.slice(0, i) + n.ato + s.slice(i + n.moto.length);
}
fs.writeFileSync(ato, s);
console.log('当てた：' + mae.slice(0, 12) + ' → ' + sha(s).slice(0, 12) + '（' + NAOSHI.length + ' か所）');
