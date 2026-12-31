#!/usr/bin/env node
// tome-issho.js — 紙 1835：Stop の見張り issho.js（紙 1829 の写し：#150・#151・#172）を同じ中で呼び、止めた時だけ止めの記録へ一行足す包み。
//   ~/.claude/hooks-w1811/ に issho.js と並べて置き、settings.json の Stop の一つ（紙 1811 の囲い）から呼ぶ（Stop の行は増やさない）。
//   issho.js の字は一字も変えない（require して issho(input, false) を呼ぶだけ。働きは issho.js を直に呼んだ時と同じ）。
//   記録：<刻>\t<見張りの名>\t<止めた訳の種類>（命令の字・返しの字・会話の番号は書かない）。置き場は TOME_LOG（無ければ ~/.claude/mihari-tome/tome.log）。
//   名：#150-kai（書いた・押したの証）／#151-completion／#151-delegation／#172-mada（見ずに「まだ」）。中で落ちたら通す。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const LOG = process.env.TOME_LOG || path.join(os.homedir(), '.claude', 'mihari-tome', 'tome.log');
const NA = { w1809: ['#150-kai', 'shouko-nashi'], completion: ['#151-completion', 'kanryou'], delegation: ['#151-delegation', 'makase'], mada: ['#172-mada', 'mizuni-mada'], shimasu: ['#172-shimasu', 'dougu-nashi-shimasu'] };
// 紙 2028：#151 の止めのうち、確かめた後に対象が変わった物（案 277）は訳の種類を furui-kakunin にする（名は #151-completion のまま）

function toki() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  const o = -d.getTimezoneOffset(), s = o >= 0 ? '+' : '-', a = Math.abs(o);
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}${s}${p(Math.floor(a / 60))}:${p(a % 60)}`;
}
function kaku(na, shu) {
  try { fs.mkdirSync(path.dirname(LOG), { recursive: true }); fs.appendFileSync(LOG, `${toki()}\t${na}\t${shu}\n`, 'utf8'); } catch (e) { }
}

let raw = '';
process.stdin.on('data', d => raw += d);
process.stdin.on('end', () => {
  try {
    const { issho } = require('./issho');
    const o = issho(JSON.parse(raw), false);
    if (o && !o.dare) { try { const a = require(path.join(__dirname, '..', 'itsutsu', 'itsutsu.js')).tomari(JSON.parse(raw)); if (a) console.log(JSON.stringify(a)); } catch (e) { } }   // 紙 2012（w2007-akashi）：止まりの五つの欄・書き足しは一回まで
    if (o.dare) {
      const n = (o.dare === 'completion' && /案 277/.test(String(o.reason || ''))) ? ['#151-completion', 'furui-kakunin'] : (NA[o.dare] || [String(o.dare), 'sonota']);
      kaku(n[0], n[1]);
      console.log(JSON.stringify({ decision: 'block', reason: o.reason }));
    }
  } catch (e) { }
  process.exitCode = 0;
});
