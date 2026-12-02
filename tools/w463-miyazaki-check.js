#!/usr/bin/env node
// 枠 四百六十三：方言の行「②宮崎」の文の篩（tools/w458-check.js とは別に、この方言の決めだけを見る）。
//   使い方： node tools/w463-miyazaki-check.js <文のJSON> [--out <結果のJSON>] [--list]
//   入力  ： [{personaKey, persona, scene, variant, side, std, text}] の配列（reports/y1202-w463-miyazaki.json の形）
//   型は六つ：
//     一、入れ物     … {n}{turn}{cut} などの入れ物が、標準の文（std）と同じ種類・同じ数か
//     二、ヨシ       … 「ヨシ」「よし」が無いか
//     三、長さ       … 一文 40字まで（入れ物は4字）・一場面 4文まで（w458 と同じ物差し）
//     四、ほかの方言 … ほかの行（博多・大阪・京都・青森・沖縄・武士・幼児・鹿児島）の語尾が混ざっていないか
//     五、使わない言葉 … 人物ごとの口調表 ②宮崎 の「使わない言葉」（とよ・ござんす・にゃっちゃ 等）と、標準の呼び名・一人称の取り違え
//     六、語尾の残り … 口調表 ②宮崎 に方言の形がある所で、標準の語尾が文の終わりに残っていないか（ござんす・くれやんせ・ぢゃす・っちゃ 等へ替えるべき所）
//   字だけを見る。本体（koushu-handan.html）は読まない。見当の物は「六、語尾の残り」の名詞の見分け（名詞の終わりを字の種類で見る）。
'use strict';
const fs = require('fs');
const path = require('path');
const w458 = require(path.join(__dirname, 'w458-check.js'));

const TYPES = ['入れ物', 'ヨシ', '長さ', 'ほかの方言', '使わない言葉', '語尾の残り'];
const NOUN = '[一-龥ァ-ヶー」}％%0-9０-９A-Za-z]';
function ends(s) { return String(s).replace(/[。！？!?…\s]+$/, '').replace(/[」』]+$/, '').replace(/、(ウィ|ノン)$/, ''); }

/* 四、ほかの行の語尾（文の終わりと「、」の前で見る）。宮崎の行に元の無い物だけ。 */
const OTHER = [
  ['博多', /(ばい|ったい|ばってん|んしゃい|なっせ|しとー|やけん|けんね)$/],
  ['大阪', /(やで|やねん|まっせ|だす|なはれ|へん|やんか|でんがな|まんがな)$/],
  ['京都', /(どす|おす|はる|どすえ|おくれやす)$/],
  ['青森', /(だべ|だびょん|へば|じゃい|んだ)$/],
  ['沖縄', /(さー|やいびーん|ねー|はいさい)$/],
  ['武士', /(ござる|候|でござる|いたす|拙者)$/],
  ['幼児', /(でちゅ|ばぶ|でしゅ|ましゅ)$/],
  ['鹿児島', /(ごわす|ごわんど|じゃっど|たもんせ)$/],
  ['（どの方言にも）とよ', /とよ$/],
  ['標準のだ＋宮崎のかい（混ざり）', /だかい$/]
];

/* 五、人物ごとの使わない言葉（口調表 ②宮崎 の「使わない言葉」と、元なしで付けないと決めた語） */
const BAN = {
  butler: [/とよ/, /旦那さま/, /ごあす|ごあんす/, /お供いたしますござんす/],
  strategist: [/とよ/, /わし(?!づかみ)/, /おまえさん/, /聞きない/],
  blunt: [/とよ/, /なのだっちゃ/, /のだ[。！？、]?/, /みんな/],
  lady: [/とよ/, /っちゃ/, /ごわす/, /ごきげんよう/, /あなた/],
  french: [/とよ/, /ござんす/, /まあまあ/, /お客さん/, /ぢゃすの/, /モナミ/],
  ichihime: [/とよ/, /にゃっちゃ/, /みんな/, /ご主人/],
  sensei: [/とよ/, /っちゃ/, /なはれ/, /みなさん/, /ちょります/]
};

/* 六、方言の形があるのに標準の語尾が残っている所（文の終わり。「、」の前は数えない） */
const LEFT = {
  butler: [['ございます→ござんす', /ございます$/], ['なさいませ→くれやんせ', /なさいませ$/]],
  strategist: [['だ→じゃ', new RegExp(NOUN + 'だ$')], ['ぞ→が', /ぞ$/], ['命令形→〜んか', /([一-龥][えけせてねべめれ]|[えけげせてべめれ]よ|[えけげせてべめれ]ろ)$/], ['ている→ちょる', /ている$/]],
  blunt: [['のだ→っちゃ／ねよ', /のだ$/], ['ている→ちょる', /ている(のだ)?$/]],
  lady: [['名詞＋ですわ／ですの→ぢゃす／にござんす', new RegExp(NOUN + '(ですわ|ですの)$')], ['あそばせ→やんせ', /あそばせ$/]],
  french: [['なさいな→てくいやんせ', /なさいな$/], ['名詞＋ですわ／ですの→ぢゃす', new RegExp(NOUN + '(ですわ|ですの|ですのよ)$')]],
  ichihime: [['だにゃ→じゃわにゃ', /だにゃ$/], ['ているにゃ→ちょるよにゃ', /ているにゃ$/]],
  sensei: [['なさい→てくんない', /なさい$/], ['ています→ちょるなせぇ', /ています$/], ['名詞＋です→ぢゃす', new RegExp(NOUN + 'です$')], ['ましょう→うかなせぇ', /ましょう$/]]
};

function phs(t) { return (String(t || '').match(/\{[a-z0-9]+\}/g) || []).sort().join(','); }
function checkLine(it) {
  const hits = []; const t = String(it.text || ''); const ss = w458.sentences(t); const pk = it.personaKey;
  if (it.std !== undefined && phs(t) !== phs(it.std)) hits.push({ type: '入れ物', why: '標準 ' + phs(it.std) + ' ／ 方言 ' + phs(t) });
  const y = /(ヨシ|(^|[、。！？「\s])よし|よーし)/.exec(t); if (y) hits.push({ type: 'ヨシ', why: y[0] });
  ss.forEach(s => { const n = w458.slen(s); if (n > 40) hits.push({ type: '長さ', why: '一文が' + n + '字：' + s.slice(0, 12) }); });
  if (ss.length > 4) hits.push({ type: '長さ', why: '一場面に' + ss.length + '文' });
  const mq = t.replace(/「[^」]*」/g, '「◯」');
  w458.sentences(mq).forEach(s => {
    const parts = ends(s).split('、');
    parts.forEach(c => OTHER.forEach(o => { if (o[1].test(c)) hits.push({ type: 'ほかの方言', why: o[0] + '：' + c.slice(-8) }); }));
  });
  (BAN[pk] || []).forEach(re => { const m = re.exec(mq); if (m) hits.push({ type: '使わない言葉', why: m[0] }); });
  w458.sentences(mq).forEach(s => { const e = ends(s); (LEFT[pk] || []).forEach(l => { if (l[1].test(e)) hits.push({ type: '語尾の残り', why: l[0] + '：' + e.slice(-10) }); }); });
  return hits;
}
function checkAll(items) {
  const counts = {}, hitsN = {}; TYPES.forEach(k => { counts[k] = 0; hitsN[k] = 0; });
  const flagged = [];
  items.forEach(it => { const hs = checkLine(it); const seen = {}; hs.forEach(h => { hitsN[h.type]++; if (!seen[h.type]) { seen[h.type] = 1; counts[h.type]++; } }); if (hs.length) flagged.push({ scene: it.scene, persona: it.persona, personaKey: it.personaKey, variant: it.variant, side: it.side, text: it.text, hits: hs }); });
  return { total: items.length, flaggedLines: flagged.length, counts, hits: hitsN, flagged };
}
module.exports = { TYPES, checkLine, checkAll };

if (require.main === module) {
  const a = process.argv.slice(2); const file = a.find(x => !/^--/.test(x));
  if (!file) { console.error('使い方： node tools/w463-miyazaki-check.js <文のJSON> [--out <結果のJSON>] [--list]'); process.exit(2); }
  const items = JSON.parse(fs.readFileSync(file, 'utf8'));
  const res = checkAll(items);
  const oi = a.indexOf('--out'); if (oi >= 0 && a[oi + 1]) fs.writeFileSync(a[oi + 1], JSON.stringify(res, null, 1));
  console.log('文の数 ' + res.total + '・引っかかった文 ' + res.flaggedLines);
  TYPES.forEach(k => console.log('  ' + k + '：' + res.counts[k] + '文（' + res.hits[k] + '所）'));
  if (a.indexOf('--list') >= 0) res.flagged.forEach(f => { console.log(f.scene + ' ' + f.persona + f.variant + '｜' + f.text); f.hits.forEach(h => console.log('    [' + h.type + '] ' + h.why)); });
  process.exit(res.flaggedLines ? 1 : 0);
}
