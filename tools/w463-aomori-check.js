#!/usr/bin/env node
// 枠 四百六十三：⑥青森（津軽）の文の篩。w458 の篩（標準の表）では見えない、青森の行だけの決めを見る。
//   使い方： node tools/w463-aomori-check.js <青森の文のJSON> [--list] [--out <結果のJSON>]
//   入力  ： [{persona, scene, variant, side, std, text}]（tools/w463-aomori-make.js の出力）
//   型（九つ）：
//     入れ物      … {n} {turn} {cut} 等の入れ物が std と同じ数・同じ種類か
//     ヨシ        … 「ヨシ」「よし」が無いか
//     執事は標準  … 執事×青森は乙（7種とも標準の丁寧語のまま）＝ text が std と一字も違わないか
//     他の行の語尾 … 大阪・京都・博多・宮崎・鹿児島 等の語尾（やん・やで・ねん・どす・ばい・けん・ちゃ・ごわす・さかい …）が無いか
//     使わない言葉 … 人格ごとの「使わない言葉」（kuchou-*.md ⑥青森の節）
//     語尾の持ち主 … 青森の語尾が、その語尾を持つ人格にだけ出ているか（でごす・ねし・ねさ・ねは・でごし・連用形＋へ・べ・びょん・はんで・テラ形）
//     同じ青森の語尾の連続 … 隣り合う文（「、」でつないだ言い切りも含む）が同じ青森の語尾で終わっていないか
//     文の終わりの禁止 … 「〜な」「まいね」で文が終わっていないか
//     長さ        … 一文 40字（入れ物は4字）・一場面 4文まで（w458 と同じ物差し）
//   字面だけを見る見当の篩。0件は「表の字に当たる物が無い」までしか言わない。
'use strict';
const fs = require('fs');
const args = process.argv.slice(2);
const inP = args.find(a => !a.startsWith('--'));
if (!inP) { console.error('使い方： node tools/w463-aomori-check.js <JSON> [--list] [--out <JSON>]'); process.exit(2); }
const data = JSON.parse(fs.readFileSync(inP, 'utf8'));

const TYPES = ['入れ物', 'ヨシ', '執事は標準', '他の行の語尾', '使わない言葉', '語尾の持ち主', '同じ青森の語尾の連続', '文の終わりの禁止', '長さ'];
function mask(t) { return String(t).replace(/「[^」]*」/g, '「◯」'); }
function sents(t) { return String(t || '').split(/(?<=[。！？])/).map(x => x.trim()).filter(Boolean); }
function bare(s) { return String(s).replace(/[。！？!?…\s]+$/, ''); }
function slen(s) { return bare(s).replace(/\{[a-z0-9]+\}/g, 'xxxx').length; }
function phs(t) { return (String(t).match(/\{[a-z0-9]+\}/g) || []).sort().join(','); }

/* 他の行の語尾（文の終わり・「、」の前で見る） */
const OTHER_END = /(やん|やで|やねん|ねん|へん|まっせ|なはれ|まひょ|どす|どすえ|はる|おくれやす|やす|ばい|けん|と(?=[。！？])|ちゃ|っちゃ|じゃけ|ごわす|ごわへん|でごわ|さかい|よって|だがね|がや|ずら|だに|ぜよ|やき|っす|ちょる|とる|やろ|やわ|わぁ|どん|ごあんど)$/;
const OTHER_ANY = /(さかい|よってに|ごわす|ごわへん|どすえ|おおきに|まいど|なんぼ|せやから|ほんま|ばってん|やけん|じゃけん|〜ちゃ|ちょっと待っちゃり)/;

/* 人格ごとの使わない言葉（⑥青森の節） */
const NG = {
  '軍師': /(ごす|ねし|ねさ|ねは|でごし|おら(?![ぬず])|[^ぁ-ん]へ。)/,
  'ずんだ': /(なのだびょん|おら(?![ぬず])|ごす|ねし|ねさ|ねは|でごし|みんな)/,
  'お嬢様': /(びょん|だべ|べ[。！、]|[^ぁ-ん]へ[。、]|てけへ|ねさ|ねは|ね[。！]|はんで|あなた)/,
  'マダム': /(ねし|びょん|でごし|ごし[。、]|ごえし|べ[。！、]|[^ぁ-ん]へ[。、]|はんで|あんた|まんず)/,
  '一姫': /(にゃびょん|だべ|みんな|ごす|ねし|ねさ|ねは|でごし)/,
  '先生': /(ねし|ねさ|ねは|びょん|だべ|おめだち|べ[。！、])/,
};

/* 青森の語尾 → 持ち主 */
const OWN = [
  { re: /でごす$|[^ぁ-ん]ごす$/, key: 'ごす', who: ['お嬢様', 'マダム', '先生'] },
  { re: /ねし$/, key: 'ねし', who: ['お嬢様'] },
  { re: /ねさ$/, key: 'ねさ', who: ['マダム'] },
  { re: /ねは$/, key: 'ねは', who: ['マダム'] },
  { re: /でごし$/, key: 'でごし', who: ['先生'] },
  { re: /[いえきぎしちにひみりけげせてねめれべ]へ$/, key: 'へ', who: ['先生'] },
  { re: /べにゃ$/, key: 'べにゃ', who: ['一姫'] },
  { re: /びょんにゃ$/, key: 'びょんにゃ', who: ['一姫'] },
  { re: /らにゃ$/, key: 'らにゃ', who: ['一姫'] },
  { re: /[うくぐすつぬぶむる]べ$/, key: 'べ', who: ['軍師', 'ずんだ'] },
  { re: /びょん$/, key: 'びょん', who: ['軍師', 'ずんだ'] },
  { re: /[てで]ら$/, key: 'てら', who: ['軍師'] },
];
const HANDE = { re: /はんで/, who: ['軍師', 'ずんだ', '一姫', '先生'] };

function units(s) {
  const m = mask(s); const out = []; let last = 0;
  const re = /(でごす|ごす|ねし|ねさ|ねは|でごし|べにゃ|びょんにゃ|らにゃ|にゃ|[うくすつぬむる]べ|びょん|[てで]ら|[えけしせてめりれ]へ)、/g; let k;
  while ((k = re.exec(m))) { const end = k.index + k[1].length; if (end - last >= 4 && m.length - end >= 5) { out.push(m.slice(last, end)); last = end + 1; } }
  out.push(m.slice(last));
  return out.map(bare);
}
function ownKey(u) { for (const o of OWN) if (o.re.test(u)) return o; return null; }

function check(it) {
  const hits = []; const t = it.text, mq = mask(t), ss = sents(t);
  const add = (type, why) => hits.push({ type, why });
  if (phs(t) !== phs(it.std)) add('入れ物', 'std ' + phs(it.std) + ' ／ text ' + phs(t));
  if (/(ヨシ|(^|[、。！？「\s])よし|よーし)/.test(t)) add('ヨシ', 'ヨシ');
  if (it.persona === '執事' && t !== it.std) add('執事は標準', '執事×青森は乙（標準のまま）なのに std と違う');
  const us = []; ss.forEach(s => units(s).forEach(u => us.push(u)));
  us.forEach(u => { const m = OTHER_END.exec(u); if (m && !/(みたい|たい|ない|しい)$/.test(u.slice(-3)) && !(m[1] === 'と' && /[^ぁ-ん]と$/.test(u))) add('他の行の語尾', '…' + u.slice(-6)); });
  const oa = OTHER_ANY.exec(mq); if (oa) add('他の行の語尾', oa[0]);
  const ng = NG[it.persona]; if (ng) { const m = ng.exec(mq); if (m) add('使わない言葉', m[0] + '（…' + mq.slice(Math.max(0, m.index - 6), m.index + 4) + '）'); }
  us.forEach(u => { const o = ownKey(u); if (o && o.who.indexOf(it.persona) < 0) add('語尾の持ち主', o.key + '（…' + u.slice(-6) + '）'); });
  if (HANDE.re.test(mq) && HANDE.who.indexOf(it.persona) < 0) add('語尾の持ち主', 'はんで');
  if (it.persona === '軍師' && /だびょん/.test(mq)) add('使わない言葉', 'だびょん（言い切りに びょん）');
  for (let i = 1; i < us.length; i++) { const a = ownKey(us[i - 1]), b = ownKey(us[i]); if (a && b && a.key === b.key) add('同じ青森の語尾の連続', a.key + '：…' + us[i - 1].slice(-6) + '／…' + us[i].slice(-6)); }
  us.forEach(u => { if (/((?<![よそ])うな|(?<!ま)すな|[るくぐつぬぶむ]な|まいね(にゃ)?)$/.test(u)) add('文の終わりの禁止', '…' + u.slice(-6)); });
  ss.forEach(s => { const n = slen(s); if (n > 40) add('長さ', '一文が' + n + '字：' + bare(s).slice(0, 12) + '…'); });
  if (ss.length > 4) add('長さ', '一場面に' + ss.length + '文');
  else if (ss.length === 4 && ss.some(s => slen(s) > 24)) add('長さ', '四文のうち24字を越える文がある');
  return hits;
}

const counts = {}, hitsN = {}; TYPES.forEach(k => { counts[k] = 0; hitsN[k] = 0; });
const flagged = [];
data.forEach(it => {
  const h = check(it); if (!h.length) return;
  flagged.push({ persona: it.persona, scene: it.scene, variant: it.variant, side: it.side, text: it.text, hits: h });
  const seen = new Set(); h.forEach(x => { hitsN[x.type]++; if (!seen.has(x.type)) { counts[x.type]++; seen.add(x.type); } });
});
console.log('文の数 ' + data.length + '・引っかかった文 ' + flagged.length);
TYPES.forEach(k => console.log('  ' + k + '：' + counts[k] + '文（' + hitsN[k] + '所）'));
if (args.includes('--list')) flagged.forEach(f => console.log('- ' + f.persona + '|' + f.side + '|' + f.scene + '|' + f.variant + '　' + f.text + '\n    ' + f.hits.map(h => h.type + '：' + h.why).join(' ／ ')));
const oi = args.indexOf('--out'); if (oi >= 0) fs.writeFileSync(args[oi + 1], JSON.stringify({ total: data.length, flaggedLines: flagged.length, counts, hits: hitsN, flagged }, null, 1));
