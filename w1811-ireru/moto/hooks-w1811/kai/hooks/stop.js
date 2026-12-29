#!/usr/bin/env node
'use strict';
// stop.js — 紙 1809（案 #150・horkos の hooks/stop.js の写し）：返しの終わりで、書いた・押したと言ったのに記録が無い時だけ止める。
//   本物の settings には繋いでいない（紙 1809：記録のファイルを渡すだけで試す）。stdin に Stop の JSON（session_id・transcript_path・stop_hook_active・
//   あれば last_assistant_message）。止める時だけ {"decision":"block","reason":…} を出す。
//   元との違い：PostToolUse の帳（ledger.js）を使わず記録を読む／外へ取りに行く所（confluence・jira・testrail）を外した／~/.horkos に書かない／
//   止めるのは同じ返しで 2 回まで（3 回目は通して記録）／確かめられずは止めず記録に一行／中で落ちたら通して訳を記録に一行。
const { yomu } = require('../lib/kiroku');
const { kensa } = require('../lib/shouko');
const kaisuu = require('../lib/kaisuu');

function kimeru(input, opts) {
  // 試しだけ：w1809_tameshi が真なら、会話の終わりを記録の最後の刻にする（後で読む材料 A のため）。W1809_TAMESHI_OTOSU は中で落ちた時の試し
  if (process.env.W1809_TAMESHI_OTOSU === '1') throw new Error('試しで落とした');
  const rec = yomu(String(input.transcript_path || ''), Object.assign({ live: input.w1809_tameshi !== true, kaeshi: typeof input.last_assistant_message === 'string' ? input.last_assistant_message : undefined }, opts || {}));
  if (!rec) { kaisuu.ichigyou(input, '確かめられず', '会話の記録が読めない'); return { action: 'allow', why: 'kiroku-nashi' }; }
  const r = kensa(rec);
  for (const w of r.wakarazu) kaisuu.ichigyou(input, '確かめられず', `${w.kind || '済んだ'}：${w.why}：${w.text}`);
  if (!r.tomeru) { kaisuu.kaku(input, 0); return { action: 'allow', r }; }
  const n = kaisuu.mae(input);
  if (n >= kaisuu.MADE) {
    kaisuu.ichigyou(input, '通した', `${n} 回止めた後の 3 回目なので通した：` + r.ng.map(x => x.kind + '：' + x.why).join('／'));
    kaisuu.kaku(input, 0);
    return { action: 'handoff', r };
  }
  kaisuu.kaku(input, n + 1);
  kaisuu.ichigyou(input, '止めた', `${n + 1} 回目：` + r.ng.map(x => x.kind + '：' + x.why + '：' + x.text).join('／'));
  const reason = [
    `証の見張り（紙 1809・${n + 1}/${kaisuu.MADE} 回目）：返しの言い切りに合う記録が無い。`,
    ...r.ng.slice(0, 6).map(x => `- 「${x.text.slice(0, 120)}」（${x.kind}）：${x.why}`),
    '本当にした事だけを書き直すか、足りない書き込み・押しを本当にしてから終える。できていない物は「まだ〜ていない」と書く。'
  ].join('\n');
  return { action: 'block', reason, r };
}

module.exports = { kimeru };

if (require.main === module) {
  let raw = '';
  process.stdin.on('data', d => raw += d);
  process.stdin.on('end', () => {
    let input;
    try { input = JSON.parse(raw); } catch (e) { process.exit(0); }
    try {
      const k = kimeru(input);
      if (k.action === 'block') console.log(JSON.stringify({ decision: 'block', reason: k.reason }));
    } catch (e) {
      // 中で落ちたら通す。訳を記録に一行（元 stop.js:66〜69 と同じ考え）
      try { kaisuu.ichigyou(input, '落ちた', (e && e.message) || String(e)); } catch (e2) { }
    }
    process.exit(0);
  });
}
