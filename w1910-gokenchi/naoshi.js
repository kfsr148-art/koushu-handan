// naoshi.js — 紙 1910：止めすぎを直す案（写しに当てて数え直すためだけの物・本物の見張りには当てていない）。
//   nagasu.js --naoshi naoshi.js で、一時の置き場の写しに moto → ato を一つずつ当て（一つだけ当たる時だけ）、数え直して naoshi.diff を書く。
//   当てるかどうかは、数を見てから本人が決める。
'use strict';
const BQ = '`';
const naoshi = [
  // ---- 案 A：block-wait.js　何も走らせない命令（読む頭だけ・殻へ流さない）の字の中の名前では止めない ----
  {
    na: 'A1 走らせない一手の見分けを足す', file: 'block-wait.js',
    moto: String.raw`// 枠 1168 オ：当たれば訳の字、当たらなければ ''。`,
    ato: String.raw`// 紙 1910 案 A：何も走らせない一手か。真になるのは、ヒアドキュメントの中身（殻へ流さない物）を外し、引用の中を消した後で、
//   $( ・裏引用・<( ・>( が無く、; && || | 改行で割ったどの段も、頭（timeout N の後）が読む命令（cat head tail grep egrep fgrep rg wc ls cut sort uniq cd）か
//   git の読む命令（log show diff grep status ls-files ls-tree）の時だけ。sleep・node・bash・powershell などが一つでも頭に来れば偽（元の通り見る）。
//   真の時は「待つ命令」「local-run」「gh workflow run」「panel-check・check-all・check.js」の名前の決めを見ない（字の中に名前があるだけなので）。
function hashiranai(c) {
  const t = stripHeredoc(c);
  if (/\$\(|${BQ}|<\(|>\(/.test(t)) return false;
  const s = t.replace(/'[^'\n]*'/g, "''").replace(/"[^"\n]*"/g, '""');
  const segs = s.split(/&&|\|\||[;|\r\n]/).map(x => x.trim()).filter(Boolean);
  if (!segs.length) return false;
  return segs.every(g => {
    const w = g.replace(/^timeout[ ]+[0-9]+[smh]?[ ]+/, '').split(/[ \t]+/);
    if (w[0] === 'git') return /^(log|show|diff|grep|status|ls-files|ls-tree)$/.test(w[1] || '');
    return /^(cat|head|tail|grep|egrep|fgrep|rg|wc|ls|cut|sort|uniq|cd)$/.test(w[0]);
  });
}
// 枠 1168 オ：当たれば訳の字、当たらなければ ''。`
  },
  {
    na: 'A2 待つ命令の決めを、走らせない一手では見ない', file: 'block-wait.js',
    moto: "    let why = '';\n    if (/(^|[;&|(" + BQ + String.raw`\s])sleep[ ]+[0-9.]/.test(c)) why = 'sleep';`,
    ato: "    let why = ''; const yomu = hashiranai(c);   // 紙 1910 案 A\n    if (yomu) why = '';\n    else if (/(^|[;&|(" + BQ + String.raw`\s])sleep[ ]+[0-9.]/.test(c)) why = 'sleep';`
  },
  {
    na: 'A3 local-run の決めを、走らせない一手では見ない', file: 'block-wait.js',
    moto: String.raw`if (!why && /local-run\.ps1/i.test(c) && !readsOnly(c) && !/kumo-set`,
    ato: String.raw`if (!why && !yomu && /local-run\.ps1/i.test(c) && !readsOnly(c) && !/kumo-set`
  },
  {
    na: 'A4 gh workflow run の決めを、走らせない一手では見ない', file: 'block-wait.js',
    moto: String.raw`if (!why && /\bgh[ ]+workflow[ ]+run\b/i.test(c)`,
    ato: String.raw`if (!why && !yomu && /\bgh[ ]+workflow[ ]+run\b/i.test(c)`
  },
  {
    na: 'A5 panel-check の名前の決めを、走らせない一手では見ない', file: 'block-wait.js',
    moto: String.raw`if (/\bnode[ ]+(?:[^ ;&|]*[\/])?panel-check\.js\b/i.test(c))`,
    ato: String.raw`if (!yomu && /\bnode[ ]+(?:[^ ;&|]*[\/])?panel-check\.js\b/i.test(c))`
  },
  {
    na: 'A6 check-all の名前の決めを、走らせない一手では見ない', file: 'block-wait.js',
    moto: String.raw`else if (/\bcheck-all\b/i.test(c))`,
    ato: String.raw`else if (!yomu && /\bcheck-all\b/i.test(c))`
  },
  {
    na: 'A7 check.js の名前の決めを、走らせない一手では見ない', file: 'block-wait.js',
    moto: String.raw`else if (/\bnode[ ]+(?:[^ ]*[\/])?(?:adv-)?check\.js\b/i.test(c))`,
    ato: String.raw`else if (!yomu && /\bnode[ ]+(?:[^ ]*[\/])?(?:adv-)?check\.js\b/i.test(c))`
  },
  // ---- 案 B：butsukari.js　同じ紙（nidaime-jobs の同じ枠の番号）の前の会話の札は「自分の札」と見る ----
  {
    na: 'B1 同じ持ち主の見分けを足す', file: 'butsukari.js',
    moto: 'function ikiMs(o) {',
    ato: String.raw`// 紙 1910 案 B：同じ持ち主か。会話が同じか、二代目の紙（枠の番号がある・窓 mado でない）で枠の番号が同じなら同じ持ち主。
//   紙は一枚を一つの働き手だけが回す（nidaime-done に名を入れてから起こす）ので、同じ枠の別の会話は「時間切れの後の撮り直し」＝前の回の自分。
function onaji(j, me) { return j.o === me.o || (me.waku !== 'mado' && j.w === me.waku); }
function ikiMs(o) {`
  },
  {
    na: 'B2 書き込みで、同じ紙の前の回の札を自分の札として触り直す', file: 'butsukari.js',
    moto: '    if (j.o === me.o) { const t = new Date(NOW());',
    ato: '    if (onaji(j, me)) { const t = new Date(NOW());'
  },
  {
    na: 'B3 git の巻き込みで、同じ紙の前の回の札を「ほか」に数えない', file: 'butsukari.js',
    moto: '  const c = zenbu().filter(j => j.o !== me.o && ikiteru(j)',
    ato: '  const c = zenbu().filter(j => !onaji(j, me) && ikiteru(j)'
  },
  {
    na: 'B4 commit の後に、同じ紙の前の回の札も外す', file: 'butsukari.js',
    moto: '  const mine = zenbu().filter(j => j.o === me.o);',
    ato: '  const mine = zenbu().filter(j => onaji(j, me));'
  }
];
module.exports = { naoshi };
