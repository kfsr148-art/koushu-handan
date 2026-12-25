#!/usr/bin/env node
// 枠 四百六十三：方言の行 ③博多 の文を、③博多 の口調表（reports/kuchou-*.md の「③博多」の節）の決めで篩う。
//   使い方： node tools/w463-hakata-check.js <文のJSON> [--out <結果のJSON>] [--list]
//   入力  ： [{scene, persona, personaKey, variant, side, std, text}] の配列（std＝もとの標準の文）
//   型は七つ：
//     語尾         … 文の終わり（「、」でつないだ言い切りも含む）が、その人格の ③博多 の語尾の表にある形か、体言止めか。
//                    表に無い標準の語尾（だ・ぞ・のだ・にゃの素の形 等）を拾う。丁寧な三人（執事・お嬢様・先生）とマダムは
//                    「元なし＝標準のまま」の丁寧語を通す。
//     ほかの行の語尾 … 他の方言の行の語尾・語（どす・だす・ごわす・なはれ・やで・さかい・はんで・びょん・ござる・ちょる 等）、
//                    熊本の「なっせ」、岡山・広島に聞こえる「つかーさい」、宮崎と被る命令「〜ない」。
//     使わない言葉   … 人格ごとの使わない言葉（表の「使わない言葉」「被り」の決め）。
//     一人称         … 一人称が表の字か（わたくし／ボク／一姫／先生。軍師は「おれ」以外の一人称を拾う）。
//     入れ物         … {n}{turn}{cut} などの入れ物の種類と数が std と同じか。
//     ヨシ           … ヨシ・よし。
//     長さ           … 一文 40字以内（入れ物は4字。w458 と同じ数え方）。
//   字面の決まりだけを見る。言葉の自然さ・意味のずれは見ない（0件は「表の字に外れた物が無い」までしか言わない）。
'use strict';
const fs = require('fs');

const TYPES = ['語尾', 'ほかの行の語尾', '使わない言葉', '一人称', '入れ物', 'ヨシ', '長さ'];
function maskQuote(t) { return String(t).replace(/「[^」]*」/g, '「◯」'); }
function sentences(t) { return String(t || '').split(/(?<=[。！？])/).map(x => x.trim()).filter(Boolean); }
function bare(s) { return String(s).replace(/[。！？!?…\s]+$/, ''); }
function slen(s) { return bare(s).replace(/\{[a-z0-9]+\}/g, 'xxxx').length; }

/* ---------- 語尾の表（③博多）----------
   ok   ＝ 文の終わりに置いてよい形（表の字・表で「元なし＝標準のまま」とした丁寧語）。
   ng   ＝ 文の終わりに置かない形（標準の行の語尾・他の人格の語尾）。
   体言止め（名詞・入れ物・「　」で終わる）は全員に通す（標準の文の決め：ずんだ・一姫の真ん中の文は名詞で止める）。 */
const POLITE_STD = '(ございます|ございません|ございましょう|おります|ます|ません|ましょう|です|でした|ました)';
const TABLE = {
  butler: { ok: new RegExp('(' + POLITE_STD.slice(1, -1) + '|んしゃい|うございます|ゅうございます|できぬもの|するもの|もの|心持ち|同然)$'),
    ng: /(ですね|ですわ|ますの|ですの|なさいませ|なさい|けん|ばい|たい|っちゃん|やい)$/ },
  strategist: { ok: /(ばい|たい|[きしちにみびりいぎ]ー|りー|[れせけてえめ]|しー|取れ|押せ)$/,
    ng: /(だ|ぞ|のだ|です|ます|といい|せよ|えよ|めよ|よ|やい|っちゃん|にゃ)$/ },
  blunt: { ok: /(や|っちゃん|やい|ろう|とー|どー)$/,
    ng: /(のだ|なのだ|ばい|(?<!み)たい|です|ます|だ|ぞ|にゃ)$/ },
  lady: { ok: new RegExp('(' + POLITE_STD.slice(1, -1) + '|ですね|ますね|つかあざっせい|んです)$'),
    ng: /(ですわ|ますわ|ですの|ますの|ですもの|あそばせ|んしゃい|なさい|なさいな|ばい|たい|けん)$/ },
  french: { ok: new RegExp('(' + POLITE_STD.slice(1, -1) + '|ですね|ますの|ですの|ますわ|のよ|わよ|わね|ですのよ|ますのよ|てんしゃい|ませんわ|ませんの|基本よ|ものよ|よ|ね)$'),
    ng: /(ですわ|なさいな|なさい|ばい|たい|けん|ウィ|ノン)$/ },
  ichihime: { ok: /(やっちゃんにゃ|とよにゃ|[てで]にゃ|りーにゃ|とーにゃ|ろうにゃ|ようにゃ|もうにゃ|やけんにゃ|にゃ！?)$/,
    ng: /(だにゃ|[るうくすつむぶぬ]にゃ|いにゃ|ばい|(?<!み)たい|です|ます|のだ)$/ },
  sensei: { ok: new RegExp('(' + POLITE_STD.slice(1, -1) + '|ごぢゃい|ですよ|ますよ|ですね|ますね)$'),
    ng: /(なさい|なっせ|んしゃい|ございます|ですわ|ますの|なさいな|ばい|たい|けん)$/ }
};
const NOUNSTOP = /([一-龥々ァ-ヴー」}〕牌組枚種手芽方形役話時色数頭面]|[0-9０-９%％]|だけ|ばかり|のみ|きり|ところ|みたい|同じ|[^ぁ-ん]さ|そう|ずつ|いっぱい|ぎっしり|勢ぞろい|ほう|もの|こと|たち|ため|うち|まで|から|ぐらい|くらい|くさ)$/;
// 文の終わりと「、」で区切った言い切り（w458 の SPLICE と同じ見方）
const SPLICE = /(のだ|にゃ|ですわ|ますわ|ですのよ|ますのよ|ですの|ますの|でございます|です|ます|ですもの|あそばせ|なさいな|なさいませ|なさい|ましょう|のよ|わよ|(?<![たまいんく])だ|ぞ|ばい|たい|っちゃん|やい|んしゃい|てんしゃい|ごぢゃい|つかあざっせい|ですね)、/g;
function units(s) {
  const m = maskQuote(s); const out = []; let last = 0, k; SPLICE.lastIndex = 0;
  while ((k = SPLICE.exec(m))) { const head = m.slice(last, k.index + k[1].length), rest = bare(m.slice(k.index + k[0].length)); if (rest.length >= 4 && head.length >= 4 && !/^(にゃにゃ|にゃ)$/.test(head)) { out.push(head); last = k.index + k[0].length; } }
  out.push(m.slice(last)); return out;
}
function chkGobi(it) {
  const tb = TABLE[it.personaKey]; if (!tb) return ['表に無い人格：' + it.personaKey];
  const out = [];
  sentences(it.text).forEach(s => units(s).forEach(u => {
    const b = bare(u).replace(/[」』]+$/, m => m).replace(/、$/, '');
    if (tb.ng.test(b) && !tb.ok.test(b)) out.push('表に無い語尾：…' + b.slice(-8));
    else if (!tb.ok.test(b) && !NOUNSTOP.test(b)) out.push('語尾の表にも体言止めにも当たらない：…' + b.slice(-8));
  }));
  return out;
}

/* ---------- ほかの行の語尾 ---------- */
const OTHER = /(どす|だす|ごわす|ごあす|なはれ|やで|やねん|さかい|よって[、。]|はんで|びょん|だべ|(?<=[うくすつぬむる])べ[。、]|まいね|ござる|ござろう|ちょる|ちょー|っちゃ[。、]|じゃが|やっど|け[ー][。]|さー[。]|やさ[。]|なっせ|なさっせ|つかーさい|つかあさい|がっしゃい|がな[。]|けえ[。]|じゃけ|(切り|残し|聞き|進め|鳴き|押し|抱え|目指し|流し|揃え|そろえ)ない[。、])/;
function chkOther(it) { const m = OTHER.exec(maskQuote(it.text)); return m ? ['ほかの行の語尾・語：' + m[0]] : []; }

/* ---------- 使わない言葉（人格ごと） ---------- */
const NG_WORDS = {
  butler: /(旦那|ですね|けん(?!しゃい)|ばい|(?<!み)たい|ござす)/,                                    // 「ですね」はお嬢様と被る・けん／ばい／たい は丁寧体に付けない
  strategist: /(おまえ|お前|っちゃん|やい[。、]|んしゃい|ですね)/,                  // 呼び名は抜く決め・ずんだ／一姫／丁寧な人格の語尾を借りない
  blunt: /(ばい|たい[。、]|なのだ|おっちゃん|ばり|ぼく)/,                             // ばい・たいは子どもの言葉に合わない・呼び名「おっちゃん」は元なし
  lady: /(けん[。]|ばい|たい[。、]|あそばせ|んしゃい|あなた)/,
  french: /(ウィ|ノン|トレビアン|セ・トレ・ボン|モナミ|あんた|あたし|ばい|たい[。、]|けん)/,  // 外国語の合いの手は方言の世界では言わない・けん は丁寧体に付けない
  ichihime: /(ご主人|あんた|あたし|ばい|たい[。、]|うちの猫がね)/,
  sensei: /(あんたたち|なっせ|ござい|ばい|たい[。、]|けん[。])/
};
function chkNg(it) { const re = NG_WORDS[it.personaKey]; if (!re) return []; const m = re.exec(maskQuote(it.text).replace(/(みたい|たいへん|大切|対子|一対|鯛|いったい)/g, '◇')); return m ? ['使わない言葉：' + m[0]] : []; }

/* ---------- 一人称 ---------- */
const FIRST = { butler: 'わたくし', lady: 'わたくし', french: 'わたくし', blunt: 'ボク', ichihime: '一姫', sensei: '先生' };
const OTHER_FIRST = /(わたくし|わたし|私|あたし|ボク|ぼく|僕|おれ|俺|オレ|わし|拙者|我が?(?!慢)|吾輩|一姫|うち(?=[はがも]))/g;
function chkFirst(it) {
  const out = []; const t = maskQuote(it.text); let m; OTHER_FIRST.lastIndex = 0;
  while ((m = OTHER_FIRST.exec(t))) {
    const w = m[0];
    if (it.personaKey === 'strategist') { if (!/^(おれ|俺)$/.test(w) && !/^我/.test(w)) out.push('一人称：' + w); continue; }
    if (FIRST[it.personaKey] && w !== FIRST[it.personaKey]) out.push('一人称：' + w + '（表は ' + FIRST[it.personaKey] + '）');
  }
  return out;
}

/* ---------- 入れ物・ヨシ・長さ ---------- */
function bag(t) { const o = {}; (String(t).match(/\{[a-z0-9]+\}/g) || []).forEach(p => { o[p] = (o[p] || 0) + 1; }); return JSON.stringify(Object.keys(o).sort().map(k => k + o[k])); }
function chkPh(it) { if (it.std === undefined) return ['std が無い']; return bag(it.std) === bag(it.text) ? [] : ['入れ物が std と違う：' + bag(it.std) + ' → ' + bag(it.text)]; }
function chkYoshi(it) { const m = /(ヨシ|(^|[、。！？「\s])よし|よーし)/.exec(it.text); return m ? ['ヨシ：' + m[0]] : []; }
function chkLen(it) { return sentences(it.text).filter(s => slen(s) > 40).map(s => '一文が' + slen(s) + '字：' + bare(s).slice(0, 12) + '…'); }

const CHECKS = { '語尾': chkGobi, 'ほかの行の語尾': chkOther, '使わない言葉': chkNg, '一人称': chkFirst, '入れ物': chkPh, 'ヨシ': chkYoshi, '長さ': chkLen };
function checkAll(items) {
  const counts = {}; TYPES.forEach(k => { counts[k] = 0; }); const flagged = [];
  items.forEach(it => {
    const hs = []; TYPES.forEach(k => CHECKS[k](it).forEach(why => hs.push({ type: k, why })));
    const seen = {}; hs.forEach(h => { if (!seen[h.type]) { seen[h.type] = 1; counts[h.type]++; } });
    if (hs.length) flagged.push({ scene: it.scene, persona: it.persona, variant: it.variant, text: it.text, hits: hs });
  });
  const unchanged = {}; items.forEach(it => { if (it.std === it.text) unchanged[it.persona] = (unchanged[it.persona] || 0) + 1; });
  return { total: items.length, flaggedLines: flagged.length, counts, unchangedByPersona: unchanged, flagged };
}
module.exports = { checkAll, TYPES, TABLE };
if (require.main === module) {
  const a = process.argv.slice(2); const file = a.find(x => !/^--/.test(x));
  if (!file) { console.error('使い方： node tools/w463-hakata-check.js <文のJSON> [--out <結果のJSON>] [--list]'); process.exit(2); }
  const items = JSON.parse(fs.readFileSync(file, 'utf8'));
  const res = checkAll(items);
  const oi = a.indexOf('--out'); if (oi >= 0 && a[oi + 1]) fs.writeFileSync(a[oi + 1], JSON.stringify(res, null, 1));
  console.log('文の数 ' + res.total + '・引っかかった文 ' + res.flaggedLines);
  TYPES.forEach(k => console.log('  ' + k + '：' + res.counts[k] + '文'));
  console.log('  （数えない）標準のままの文：' + JSON.stringify(res.unchangedByPersona));
  if (a.indexOf('--list') >= 0) res.flagged.forEach(f => { console.log(f.scene + ' ' + f.persona + f.variant + '｜' + f.text); f.hits.forEach(h => console.log('    [' + h.type + '] ' + h.why)); });
  process.exit(res.flaggedLines ? 1 : 0);
}
