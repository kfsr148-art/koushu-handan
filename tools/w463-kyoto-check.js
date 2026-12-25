#!/usr/bin/env node
// 枠 四百六十三：方言の行 ⑤京都 の文を、⑤京都 の口調表（reports/kuchou-*.md の「⑤京都」の節）の決めで篩う。
//   使い方： node tools/w463-kyoto-check.js <文のJSON> [--out <結果のJSON>] [--list]
//   入力  ： [{scene, persona, personaKey, variant, side, std, text}] の配列（std＝もとの標準の文）
//   型は七つ：
//     語尾           … 文の終わり（「、」でつないだ言い切りも含む）が、その人格の ⑤京都 の語尾の表にある形か、体言止めか。
//                      表に無い標準の語尾（だ・ぞ・のだ・ですわ・ますの・なさい 等）が残っていれば拾う。
//                      表で「元なし＝標準のまま」とした形（執事の誘い・宣言・ております、先生の ます 等）は通す。
//     ほかの行の語尾 … 他の方言の行の語尾・語（なはれ・でおす・やわ・だす・ごわす・やで・ねん・けん・ばい・たい・べ・ちょる・はんで・
//                      んしゃい・ごぢゃい・つかあさい・じゃけ・だら・ずら・がや 等）。「なはれ」「でおす」「やわ」は本人の決めで京都から外した形。
//     使わない言葉   … 人格ごとの使わない言葉（表の「使わない言葉」・呼び名・口癖の外した物・先生の「え」）。
//     一人称         … 一人称が表の字か（執事・お嬢様＝わたくし／軍師＝わたし／ずんだ＝ボク／マダム＝うち／一姫＝一姫／先生＝先生）。
//     入れ物         … {n}{turn}{cut} などの入れ物の種類と数が std と同じか。
//     ヨシ           … ヨシ・文頭や句読点の後ろの「よし」（京の命令の「〜よし」は動詞の後ろなので数えない）。
//     長さ           … 一文 40字以内（入れ物は4字。w458 と同じ数え方）。
//   字面の決まりだけを見る。言葉の自然さ・意味のずれは見ない（0件は「表の字に外れた物が無い」までしか言わない）。
'use strict';
const fs = require('fs');

const TYPES = ['語尾', 'ほかの行の語尾', '使わない言葉', '一人称', '入れ物', 'ヨシ', '長さ'];
function maskQuote(t) { return String(t).replace(/「[^」]*」/g, '「◯」'); }
function sentences(t) { return String(t || '').split(/(?<=[。！？])/).map(x => x.trim()).filter(Boolean); }
function bare(s) { return String(s).replace(/[。！？!?…\s]+$/, ''); }
function slen(s) { return bare(s).replace(/\{[a-z0-9]+\}/g, 'xxxx').length; }

/* ---------- 語尾の表（⑤京都）----------
   ok ＝ 文の終わりに置いてよい形。ng ＝ 置かない形（標準の行の語尾・他の人格の語尾）。ng に当たり ok に当たらない物を拾う。
   体言止め（名詞・入れ物・「」で終わる）は全員に通す。 */
const TABLE = {
  // 執事：言い切り＝ござりまする／訳＝どす／止め＝〜とくれやす／頼み＝お〜おくれやす／誘い・宣言・ております・申します＝標準
  butler: { ok: /(ござりまする|どす|おくれやす|とくれやす|はります|ましょう|ます|ません|ました|もの|心持ち|同然)$/,
    ng: /(でございます|ございます|なさいませ|なさい|ですわ|ますの|ますえ|どすえ|だ|ぞ|のだ|のや)$/ },
  // 軍師：言い切り・訳＝や／読み・誘い・宣言＝え／止め＝よし／指図＝連用形だけ（取り・押し・進め 等）
  strategist: { ok: /(や|え|んや|へん|よし|[りしきちみいびぎ]|[めけえべねせてれ])$/,
    ng: /(だ|ぞ|のだ|です|ます|といい|せよ|めよ|けよ|えよ|取れ|押せ|残せ|流せ|おけ|にゃ)$/ },
  // ずんだ：言い切り・読み・訳＝のや／止め・頼み＝〜おし／体言止め
  blunt: { ok: /(のや|なのや|おし|や)$/,
    ng: /(のだ|なのだ|だ|ぞ|です|ます|にゃ|どす)$/ },
  // お嬢様：言い切り＝どすえ／訳＝どす／読み＝はりますえ／止め・頼み＝ておくれやす／宣言＝ますえ／誘い＝標準。重なりを避けて素の ます・どす も通す
  lady: { ok: /(どすえ|どす|おすえ|おす|ますえ|ます|ません|しまへん|ましょう|おくれやす|はりますえ|ました)$/,
    ng: /(ですわ|ますわ|ですの|ますの|ですもの|ますもの|あそばせ|なさい|です|のよ|わよ)$/ },
  // マダム：言い切り＝名詞＋どす／読み＝ますえ／止め・頼み＝〜とぉくれやす／誘い＝標準
  french: { ok: /(どす|どすなぁ|おすえ|おす|ますえ|ます|ません|しまへん|ましょう|とぉくれやす|どぉくれやす|ました)$/,
    ng: /(ですわ|ますわ|ですの|ますの|ですのよ|ますのよ|なさいな|なさい|です|のよ|わよ|わね|ウィ|ノン)$/ },
  // 一姫：言い切り＝やえにゃ／読み＝わにゃ／頼み＝〜よしにゃ
  ichihime: { ok: /(やえにゃ|わにゃ|よしにゃ|えにゃ|にゃ！?)$/,
    ng: /(だにゃ|[るうくすつむぶぬいた]にゃ|です|ます|のだ|だ)$/ },
  // 先生：言い切り・訳＝どす／警告＝はります／誘い＝まひょ／止め・指図＝お〜やす／ます・ません＝標準
  sensei: { ok: /(どす|おす|はります|まひょ|やす|ます|ません|です|ました)$/,
    ng: /(なさい|ましょう|ですよ|ですね|ですわ|ますえ|どすえ|だ|ぞ)$/ }
};
const SPLICE = /(のだ|にゃ|ですわ|ますわ|ですのよ|ますのよ|ですの|ますの|でございます|でござりまする|です|ます|ますえ|どすえ|どす|ですもの|あそばせ|なさいな|なさいませ|なさい|ましょう|まひょ|のよ|わよ|(?<![たまいんく])だ|ぞ|のや|やえにゃ|おくれやす|とぉくれやす)、/g;
function units(s) {
  const m = maskQuote(s); const out = []; let last = 0, k; SPLICE.lastIndex = 0;
  while ((k = SPLICE.exec(m))) { const head = m.slice(last, k.index + k[1].length), rest = bare(m.slice(k.index + k[0].length)); if (rest.length >= 4 && head.length >= 4) { out.push(head); last = k.index + k[0].length; } }
  out.push(m.slice(last)); return out;
}
function chkGobi(it) {
  const tb = TABLE[it.personaKey]; if (!tb) return ['表に無い人格：' + it.personaKey];
  const out = [];
  sentences(it.text).forEach(s => units(s).forEach(u => {
    const b = bare(u).replace(/、$/, '');
    if (tb.ng.test(b) && !tb.ok.test(b)) out.push('表に無い語尾：…' + b.slice(-8));
  }));
  return out;
}
/* ---------- 他の行の語尾 ---------- */
const OTHER = /(なはれ|でおす|やわ(?![ら])|だす(?![るれ])|ごわす|やで|ねん(?!ど)|(?<![付付つ受届避])けん(?![命])|ばい(?![ーかけっ])|(?<![みし])たい$|だべ|ちょる|はんで|んしゃい|ごぢゃい|つかあさい|つかあざっせい|じゃけ|ずら$|だら$|がや$|っちゃん|やっちゃ|とよ$|ちゃ$)/;
function chkOther(it) { const out = []; sentences(it.text).forEach(s => units(s).forEach(u => { const b = bare(maskQuote(u)); const m = OTHER.exec(b); if (m) out.push('他の行の語：' + m[0] + '（…' + b.slice(-8) + '）'); })); return out; }
/* ---------- 使わない言葉 ---------- */
const NG_WORDS = {
  butler: /(旦那|ますえ|どすえ|丁稚|手代|奉公|暖簾内)/,
  strategist: /(あなたさま|星の巡り|どす)/,
  blunt: /(どす|(?<![ぁ-ゖ一-龥])よし|しよし|きよし|なのどす|ごめんやす|おいでやす|おこしやす|聞きや|おきゃくはん|おくれやす)/,
  lady: /(わらわ|あなたさま|おほほ|ですわ|ますの|ますわ|あそばせ)/,
  french: /(よし|どすえ|ウィ|ノン|トレビアン|セ・トレ|シック|エレガント|モナミ|おきゃくはん|ですわ|なさいな)/,
  ichihime: /(にゃやわ|おにいさん|どす|ご主人)/,
  sensei: /(ますえ|どすえ|[すい]え[。、]|みなさん|お静かに|なさい)/
};
function chkNg(it) { const m = NG_WORDS[it.personaKey] && NG_WORDS[it.personaKey].exec(it.text); return m ? ['使わない言葉：' + m[0]] : []; }
/* ---------- 一人称 ---------- */
const FP = { butler: 'わたくし', strategist: 'わたし', blunt: 'ボク', lady: 'わたくし', french: 'うち', ichihime: '一姫', sensei: '先生' };
const FP_RE = /(わたくし|わたし|私(?!たち)|ボク|ぼく|僕|(?<![のち])うち(?=[がはのもな])|一姫|先生|おれ|わし(?=[がはの])|あて(?=[がはの]))/g;
function chkFp(it) { const out = []; (maskQuote(it.text).match(FP_RE) || []).forEach(w => { if (w !== FP[it.personaKey]) out.push('一人称：' + w + '（表は ' + FP[it.personaKey] + '）'); }); return out; }
/* ---------- 入れ物 ---------- */
function phs(t) { return (String(t).match(/\{[a-z0-9]+\}/g) || []).sort().join(','); }
function chkPh(it) { return phs(it.text) === phs(it.std) ? [] : ['入れ物が違う：' + phs(it.std) + ' → ' + phs(it.text)]; }
function chkYoshi(it) { const m = /(ヨシ|(^|[、。！？「\s])よし|よーし)/.exec(it.text); return m ? ['ヨシ：' + m[0]] : []; }
function chkLen(it) { const out = []; sentences(it.text).forEach(s => { const n = slen(s); if (n > 40) out.push('一文が' + n + '字：' + bare(s).slice(0, 12) + '…'); }); return out; }

const CHECKS = { '語尾': chkGobi, 'ほかの行の語尾': chkOther, '使わない言葉': chkNg, '一人称': chkFp, '入れ物': chkPh, 'ヨシ': chkYoshi, '長さ': chkLen };

function main() {
  const args = process.argv.slice(2); const file = args.find(a => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--out');
  if (!file) { console.error('使い方： node tools/w463-kyoto-check.js <文のJSON> [--out <結果のJSON>] [--list]'); process.exit(2); }
  const items = JSON.parse(fs.readFileSync(file, 'utf8'));
  const counts = {}; TYPES.forEach(t => { counts[t] = 0; });
  const flagged = [];
  items.forEach(it => {
    const hits = [];
    TYPES.forEach(t => { const r = CHECKS[t](it); if (r.length) { counts[t]++; r.forEach(why => hits.push({ type: t, why })); } });
    if (hits.length) flagged.push({ scene: it.scene, persona: it.persona, variant: it.variant, side: it.side, text: it.text, hits });
  });
  console.log('文の数 ' + items.length + '・引っかかった文 ' + flagged.length);
  TYPES.forEach(t => console.log('  ' + t + '：' + counts[t] + '文'));
  if (args.includes('--list')) flagged.forEach(f => console.log('- ' + f.side + '・' + f.persona + '・' + f.scene + ' 案' + f.variant + '：' + f.hits.map(h => h.type + '＝' + h.why).join(' ／ ') + '\n    ' + f.text));
  const oi = args.indexOf('--out'); if (oi >= 0 && args[oi + 1]) fs.writeFileSync(args[oi + 1], JSON.stringify({ total: items.length, flaggedLines: flagged.length, counts, flagged }, null, 1));
}
main();
