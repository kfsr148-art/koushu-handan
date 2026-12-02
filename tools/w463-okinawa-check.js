#!/usr/bin/env node
// 枠 四百六十三：方言の行 ⑦沖縄 の文を、⑦沖縄 の口調表（reports/kuchou-*.md の「⑦沖縄」の節）の決めで篩う。
//   使い方： node tools/w463-okinawa-check.js <文のJSON> [--out <結果のJSON>] [--list]
//   入力  ： [{scene, persona, personaKey, variant, side, std, text}] の配列（std＝もとの標準の文）
//   ⑦沖縄 の決め（本人の決め：乙＝元のある所だけ沖縄語）：沖縄語にするのは名詞の断定の言い切りだけ。
//     執事＝「やびーん」／お嬢様・マダム＝「やいびーん」／軍師・ずんだ・先生＝「やん」／一姫＝「やんにゃ」。
//     ほかの文（動詞の文・訳の「〜から」の文・読み・誘い・止め・頼み）は元なし＝標準の人格の字のまま。
//   型は八つ：
//     語尾         … 沖縄の断定が、その人格の形か（他の人格の沖縄の形を借りていないか）。文の途中に沖縄の断定を置いていないか。
//     標準の断定のまま … 文の終わりが「名詞＋標準の断定」で、訳のつなぎも丁寧な言い回しも無いのに沖縄の形になっていない。
//     混ざり       … 沖縄の断定の文に、訳のつなぎ（から・ので）や標準の丁寧・断定の言い切り（です、・ございま・まして・だ、 等）が同居している
//                    （お嬢様は口調表 ⑤ の「なので、…やいびーん」だけ通す）。
//     ほかの行の語尾 … 他の方言の行の語尾・語（博多・宮崎・大阪・京都・青森・武士）、元の無い「さー」「やさ」。
//     使わない言葉   … 人格ごとの使わない言葉（口調表 ⑦沖縄 の「使わない言葉」・呼び名・外国語の合いの手）。
//     一人称         … 表の字か（わたくし／ボク／一姫／先生。軍師は わし。沖縄の「わん」「わー」は名詞の文にしか使えないので部品では拾う）。
//     入れ物         … {n}{turn}{cut} などの入れ物の種類と数が std と同じか。
//     ヨシ・長さ     … ヨシ・よし／一文 40字以内（入れ物は4字。w458 と同じ数え方）。
//   字面の決まりだけを見る。言葉の自然さ・意味のずれは見ない（0件は「表の字に外れた物が無い」までしか言わない）。
'use strict';
const fs = require('fs');

const TYPES = ['語尾', '標準の断定のまま', '混ざり', 'ほかの行の語尾', '使わない言葉', '一人称', '入れ物', 'ヨシ', '長さ'];
function maskQuote(t) { return String(t).replace(/「[^」]*」/g, '「◯」'); }
function sentences(t) { return String(t || '').split(/(?<=[。！？])/).map(x => x.trim()).filter(Boolean); }
function bare(s) { return String(s).replace(/[。！？!?…\s]+$/, ''); }
function slen(s) { return bare(s).replace(/\{[a-z0-9]+\}/g, 'xxxx').length; }

const NOUN = '(?:[一-龥々ァ-ヴー」}〕%％0-9０-９◯]|こと|もの|ところ|だけ|ばかり|ほう|通り|みたい|おそろい|まとまり|勢ぞろい|ぎっしり)';
const OWN = { butler: 'やびーん', strategist: 'やん', blunt: 'やん', lady: 'やいびーん', french: 'やいびーん', ichihime: 'やんにゃ', sensei: 'やん' };
const OK_ANY = /(やいびーん|やびーん|やんにゃ|やん)(?=[。！？、]|$)/g;                // 沖縄の断定（どの人格の形か）
const STD_COPULA = {                                                                 // 名詞＋標準の断定（沖縄にできたはずの形）
  butler: new RegExp(NOUN + 'でございます$'), strategist: new RegExp(NOUN + 'だ(ぞ)?$'), blunt: new RegExp(NOUN + '(なのだ|だ)$'),
  lady: new RegExp(NOUN + '(ですわ|ですの)$'), french: new RegExp(NOUN + '(ですわ|ですの|ですのよ)$'), ichihime: new RegExp(NOUN + 'だにゃ$'), sensei: new RegExp(NOUN + 'です$')
};
const CONJ = /(から、|ので、|だから|ですから|ますから|なので)/;
const MIX = /(でございま|ございま|まして|ます[、が]|ですが|です、|ですわ、|ますわ、|ですの、|ますの、|だ、|のだ、|にゃ、|ぞ、)/;

function chkGobi(it) {
  const out = []; const own = OWN[it.personaKey]; if (!own) return ['表に無い人格：' + it.personaKey];
  sentences(it.text).forEach(s => {
    const m = maskQuote(s); let k; OK_ANY.lastIndex = 0;
    while ((k = OK_ANY.exec(m))) {
      const atEnd = bare(m.slice(k.index + k[0].length)) === '';
      if (k[1] !== own) out.push('ほかの人格の沖縄の断定：' + k[1] + '（表は ' + own + '）');
      else if (!atEnd) out.push('文の途中に沖縄の断定：…' + m.slice(Math.max(0, k.index - 4), k.index + k[0].length + 1));
    }
  });
  return out;
}
function chkLeft(it) {
  const out = []; const re = STD_COPULA[it.personaKey]; if (!re) return out;
  const ss = sentences(it.text);
  ss.forEach((s, i) => {
    const b = bare(maskQuote(s)); if (!re.test(b)) return;
    if (i > 0 && bare(ss[i - 1]).endsWith(OWN[it.personaKey])) return;                // 前の文が沖縄の断定なら、同じ語尾を続けないため標準のまま（w458 の同じ語尾の連続）
    const head = b.replace(re, ''); if (CONJ.test(b) || MIX.test(head + 'X')) return;
    if (slen(s) + (OWN[it.personaKey].length - (re.exec(b)[0].length - 1)) > 40) return;   // 替えると40字を越える文は標準のまま
    out.push('名詞の断定が標準のまま：…' + b.slice(-8));
  });
  return out;
}
function chkMix(it) {
  const out = []; const own = OWN[it.personaKey];
  sentences(it.text).forEach(s => {
    const b = bare(maskQuote(s)); if (!b.endsWith(own)) return;
    const head = b.slice(0, -own.length);
    if (it.personaKey === 'lady' && /なので、/.test(head) && !MIX.test(head) && !/(から、|だから|ですから|ますから)/.test(head)) return;
    if (CONJ.test(head)) out.push('沖縄の断定の文に訳のつなぎ：' + CONJ.exec(head)[0]);
    else if (MIX.test(head)) out.push('沖縄の断定の文に標準の言い切り：' + MIX.exec(head)[0]);
  });
  return out;
}

/* ---------- ほかの行の語尾 ---------- */
const OTHER = /(どす|おす[。]|だす|ごわす|ごあす|なはれ|やで|やねん|さかい|まっせ|まひょ|よって[、。]|はんで|びょん|だべ|(?<=[うくすつぬむる])べ[。、]|まいね|でごす|ねさ[。]|ござる|ござろう|にござ|ちょる|ちょー|っちゃ[。、]|ぢゃす|やんせ|じゃが|やっど|け[ー][。]|さー[。、]|やさ[。、]|なっせ|んしゃい|てんしゃい|ごぢゃい|つかあざっせい|つかーさい|ばい[。、！]|(?<!み)たい[。、！]|っちゃん|やっちゃん|やけん|とよにゃ|がっしゃい|じゃけ|(切り|残し|聞き|進め|鳴き|押し|抱え|目指し|流し|揃え|そろえ)ない[。、])/;
function chkOther(it) { const t = maskQuote(it.text).replace(/(みたい|たいへん|大切|対子|一対|いったい)/g, '◇'); const m = OTHER.exec(t); return m ? ['ほかの行の語尾・語：' + m[0]] : []; }

/* ---------- 使わない言葉（人格ごと・口調表 ⑦沖縄） ---------- */
const NG_ALL = /(殿|なんくるないさ(?=[^。])|はいさい|はいたい|ちゅーがなびら|うにげーさびら|ちばりよー|しっかり聞きなさい)/;   // 口癖・あいさつは頭の一言の持ち場（部品の文に入れない）
const NG_WORDS = {
  butler: /(ですね|やいびーん|旦那)/,
  strategist: /(あんた|おまえ|お前|っやー|わー(?=の|は|が))/,
  blunt: /(なのださー|みんな|っやー)/,
  lady: /(あなた|やびーん)/,
  french: /(ウィ|ノン|トレビアン|セ・トレ・ボン|モナミ|あんた|やびーん)/,
  ichihime: /(にふぇーでーびる|にゃさー|ご主人|みんな|あんた)/,
  sensei: /(みんな|ねー[。]|聞(ち)?ちくぃみそーれー)/
};
function chkNg(it) {
  const t = maskQuote(it.text); const out = [];
  let m = NG_ALL.exec(t); if (m) out.push('使わない言葉（部品に入れない）：' + m[0]);
  const re = NG_WORDS[it.personaKey]; if (re && (m = re.exec(t))) out.push('使わない言葉：' + m[0]);
  return out;
}

/* ---------- 一人称 ---------- */
const FIRST = { butler: 'わたくし', lady: 'わたくし', french: 'わたくし', blunt: 'ボク', ichihime: '一姫', sensei: '先生', strategist: 'わし' };
const ANY_FIRST = /(わたくし|わたし|私|あたし|ボク|ぼく|僕|おれ|俺|オレ|わし|拙者|吾輩|一姫|わん(?=ねー|に|や|が)|うち(?=[はがも]))/g;
function chkFirst(it) {
  const out = []; const t = maskQuote(it.text); let m; ANY_FIRST.lastIndex = 0;
  while ((m = ANY_FIRST.exec(t))) { const w = m[0]; if (w !== FIRST[it.personaKey]) out.push('一人称：' + w + '（表は ' + FIRST[it.personaKey] + '）'); }
  return out;
}

/* ---------- 入れ物・ヨシ・長さ ---------- */
function bag(t) { const o = {}; (String(t).match(/\{[a-z0-9]+\}/g) || []).forEach(p => { o[p] = (o[p] || 0) + 1; }); return JSON.stringify(Object.keys(o).sort().map(k => k + o[k])); }
function chkPh(it) { if (it.std === undefined) return ['std が無い']; return bag(it.std) === bag(it.text) ? [] : ['入れ物が std と違う：' + bag(it.std) + ' → ' + bag(it.text)]; }
function chkYoshi(it) { const m = /(ヨシ|(^|[、。！？「\s])よし|よーし)/.exec(it.text); return m ? ['ヨシ：' + m[0]] : []; }
function chkLen(it) { return sentences(it.text).filter(s => slen(s) > 40).map(s => '一文が' + slen(s) + '字：' + bare(s).slice(0, 12) + '…'); }

const CHECKS = { '語尾': chkGobi, '標準の断定のまま': chkLeft, '混ざり': chkMix, 'ほかの行の語尾': chkOther, '使わない言葉': chkNg, '一人称': chkFirst, '入れ物': chkPh, 'ヨシ': chkYoshi, '長さ': chkLen };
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
module.exports = { checkAll, TYPES, OWN };
if (require.main === module) {
  const a = process.argv.slice(2); const file = a.find(x => !/^--/.test(x));
  if (!file) { console.error('使い方： node tools/w463-okinawa-check.js <文のJSON> [--out <結果のJSON>] [--list]'); process.exit(2); }
  const items = JSON.parse(fs.readFileSync(file, 'utf8'));
  const res = checkAll(items);
  const oi = a.indexOf('--out'); if (oi >= 0 && a[oi + 1]) fs.writeFileSync(a[oi + 1], JSON.stringify(res, null, 1));
  console.log('文の数 ' + res.total + '・引っかかった文 ' + res.flaggedLines);
  TYPES.forEach(k => console.log('  ' + k + '：' + res.counts[k] + '文'));
  console.log('  （数えない）標準のままの文：' + JSON.stringify(res.unchangedByPersona));
  if (a.indexOf('--list') >= 0) res.flagged.forEach(f => { console.log(f.scene + ' ' + f.persona + f.variant + '｜' + f.text); f.hits.forEach(h => console.log('    [' + h.type + '] ' + h.why)); });
  process.exit(res.flaggedLines ? 1 : 0);
}
