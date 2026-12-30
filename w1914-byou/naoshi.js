// naoshi.js — 紙 1914：block-wait.js に当てる直し（moto → ato）。一代目・二代目とも同じ四か所（どちらの block-wait.js にも一つずつ在る字）。
//   ateru.js がこれを読み、指紋（sha256）が shimon.json の「前」と合う時だけ当てる。
'use strict';
const L = '弾きました（時間切れの前置き：';
module.exports.naoshi = [
  {
    na: '一 足す決めを引く所（mae-timeout の塊の頭）',
    moto: "    if (!why && tool === 'Bash') {\n      let mt = null; try { mt = require(path.join(D, 'mae-timeout.js'))",
    ato: "    // 紙 1914（紙 1871 を前へ出す・12-30 本人の頼み）：読むだけの遅い命令に秒の前置きが無い時は、弾かずに頭へ timeout 30 を足して通す（決めは byou-tasu.js）。\n" +
      "    //   足すのは mae-timeout の当たりが全部「前置き無し」で、byou-tasu.js が言い切れる形の時だけ。ほかは今まで通り弾く。返すのは updatedInput だけ（permissionDecision は返さない＝いつもの許しの判定とほかの見張りの止めはそのまま効く）。\n" +
      "    //   byou-tasu.js が読めない・落ちた時は足さずに今まで通り弾く（止める側）。戻し方：w1914-byou/ateru.js --modosu（写しから戻す）。\n" +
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
    moto: "    process.exit(0);\n  } catch (e) { ochita(",
    ato: "    if (byouTasu) {\n" +
      "      const ti = Object.assign({}, j.tool_input || {}, { command: byouTasu.command, timeout: byouTasu.timeout });\n" +
      "      const ichigyo = '秒を足しました（時間切れの前置き：' + byouTasu.names.join('・') + ' の頭に timeout ' + byouTasu.n + ' を足して通した・道具の時間切れ ' + Math.round(byouTasu.timeout / 1000) + ' 秒）。紙 1914：読むだけの遅い命令に前置きが無い時は見張りが足す。次からは頭に timeout N を自分で付ける。';\n" +
      "      log('block-wait.log', hhmm(true) + '  足した（時間切れの前置き：' + byouTasu.names.join('・') + '・timeout ' + byouTasu.n + '）' + c.slice(0, 120).replace(/[\\r\\n]+/g, ' ') + ' (js)');\n" +
      "      fs.writeSync(1, JSON.stringify({ systemMessage: ichigyo, hookSpecificOutput: { hookEventName: 'PreToolUse', updatedInput: ti, additionalContext: ichigyo } }) + '\\n');\n" +
      "      process.exit(0);\n" +
      "    }\n" +
      "    process.exit(0);\n  } catch (e) { ochita("
  }
];
