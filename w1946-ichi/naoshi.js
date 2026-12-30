// naoshi.js — 紙 1946：一代目の今の block-wait.js（w1242-ichi・sha256 6d68c1fa7398）に、紙 1914 の「秒を足す」直しだけを当てる四か所（moto → ato）。
//   w1914-byou/naoshi.js と同じ足し方。ただし一代目の今の字は紙 1801・1804 の前の字なので、当てる所の字（moto）を一代目の字に合わせた。
//   紙 1801（落ちた時に止める）・紙 1804（決め・次の手の字）などほかの新しい決めは入れない。
//   使い方：node naoshi.js <前の block-wait.js> <後を書く道>   （どの moto も一度だけ在る時だけ書く。違えば番号 1 で何も書かない）
'use strict';
const fs = require('fs');
const L = '弾きました（時間切れの前置き：';
const naoshi = [
  {
    na: '一 足す決めを引く所（mae-timeout の塊の頭）',
    moto: "    if (!why && tool === 'Bash') {\n      let mt = null; try { mt = require(path.join(D, 'mae-timeout.js'))",
    ato: "    // 紙 1914・1946（12-30 本人の頼み）：読むだけの遅い命令に秒の前置きが無い時は、弾かずに頭へ timeout 30 を足して通す（決めは byou-tasu.js）。\n" +
      "    //   足すのは mae-timeout の当たりが全部「前置き無し」で、byou-tasu.js が言い切れる形の時だけ。ほかは今まで通り弾く。返すのは updatedInput だけ（permissionDecision は返さない＝いつもの許しの判定とほかの見張りの止めはそのまま効く）。\n" +
      "    //   byou-tasu.js が読めない・落ちた時は足さずに今まで通り弾く（止める側）。戻し方：w1946-ichi/README.md の「戻し方」（写しから戻す）。\n" +
      "    let byouTasu = null;\n" +
      "    if (!why && tool === 'Bash') {\n      let mt = null; try { mt = require(path.join(D, 'mae-timeout.js'))"
  },
  {
    na: '二 当たった時に足せるか見る（弾く前）',
    moto: "      if (mt) { process.stderr.write('" + L,
    ato: "      if (mt) { try { byouTasu = require(path.join(D, 'byou-tasu.js')).tasu(c, (j.tool_input && j.tool_input.timeout) || 0, mt, { narrow: process.env.MT_WIDE !== '1' }); } catch (e) { byouTasu = null; log('block-wait.log', hhmm(true) + '  秒を足す決めが読めない：' + String(e && e.message).slice(0, 120)); } if (byouTasu) mt = null; }\n" +
      "      if (mt) { process.stderr.write('" + L
  },
  {
    na: '三 重い物の決めは足した後の字にも掛ける',
    moto: 'hit = H.heavyCommand(c);',
    ato: 'hit = H.heavyCommand(c) || (byouTasu ? H.heavyCommand(byouTasu.command) : null);'
  },
  {
    na: '四 足した時だけ、書き替えた命令を返して通す（窓へ一行・記録は「足した」）',
    moto: "    process.exit(0);\n  } catch (e) { process.exit(0); }",
    ato: "    if (byouTasu) {\n" +
      "      const ti = Object.assign({}, j.tool_input || {}, { command: byouTasu.command, timeout: byouTasu.timeout });\n" +
      "      const ichigyo = '秒を足しました（時間切れの前置き：' + byouTasu.names.join('・') + ' の頭に timeout ' + byouTasu.n + ' を足して通した・道具の時間切れ ' + Math.round(byouTasu.timeout / 1000) + ' 秒）。紙 1914：読むだけの遅い命令に前置きが無い時は見張りが足す。次からは頭に timeout N を自分で付ける。';\n" +
      "      log('block-wait.log', hhmm(true) + '  足した（時間切れの前置き：' + byouTasu.names.join('・') + '・timeout ' + byouTasu.n + '）' + c.slice(0, 120).replace(/[\\r\\n]+/g, ' ') + ' (js)');\n" +
      "      fs.writeSync(1, JSON.stringify({ systemMessage: ichigyo, hookSpecificOutput: { hookEventName: 'PreToolUse', updatedInput: ti, additionalContext: ichigyo } }) + '\\n');\n" +
      "      process.exit(0);\n" +
      "    }\n" +
      "    process.exit(0);\n  } catch (e) { process.exit(0); }"
  }
];
module.exports.naoshi = naoshi;
function ateru(s) {
  for (const n of naoshi) {
    const k = s.split(n.moto).length - 1;
    if (k !== 1) throw new Error(n.na + '：当てる所の字が ' + k + ' か所（1 か所でないので当てない）');
    s = s.replace(n.moto, () => n.ato);
  }
  return s;
}
module.exports.ateru = ateru;
if (require.main === module) {
  const [a, b] = process.argv.slice(2);
  if (!a || !b) { console.error('使い方：node naoshi.js <前> <後>'); process.exit(1); }
  const s = fs.readFileSync(a, 'utf8');
  if (/\r/.test(s)) { console.error('前の字に CR が在る（LF の字だけに当てる）'); process.exit(1); }
  let t; try { t = ateru(s); } catch (e) { console.error(e.message); process.exit(1); }
  fs.writeFileSync(b, t);
  console.log('当てた：' + b);
}
