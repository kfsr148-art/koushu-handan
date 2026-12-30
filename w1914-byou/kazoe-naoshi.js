// kazoe-naoshi.js — 紙 1914：数の帳面（omosa の kazoe.js・二代目へ入れる omosa-kazoe.js も同じ字）に当てる直し。
//   block-wait.log の「足した（…」の行を「秒を足した」の名で、「弾いた（…」（秒の書き忘れ）とは別に数える。
'use strict';
module.exports.naoshi = [
  {
    na: '一 記録の行は「弾いた」と「足した」の両方を拾う',
    moto: "  弾いた（([^）]*)/.exec(l); if (!m) continue;",
    ato: "  (弾いた|足した)（([^）]*)/.exec(l); if (!m) continue;   // 紙 1914：足した（秒の前置きを見張りが足して通した）は弾いたと別に数える"
  },
  {
    na: '二 足した行の名は「秒を足した」',
    moto: "ev.push({ na: naBW(m[6]), t, src: 'bw', shu: '' }); kiroku.bw++;",
    ato: "ev.push({ na: m[6] === '足した' ? '秒を足した' : naBW(m[7]), t, src: 'bw', shu: '' }); kiroku.bw++;"
  },
  {
    na: '三 「秒を足した」も block-wait の組',
    moto: "'重い物は雲へ', 'ほかの止め']), famOf",
    ato: "'重い物は雲へ', 'ほかの止め', '秒を足した']), famOf"
  }
];
