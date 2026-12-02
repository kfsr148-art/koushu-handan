#!/usr/bin/env node
// 枠 四百六十三：④大阪の行の助言の文を、大阪の行だけの決めで篩う（tools/w458-check.js の十二の型とは別に回す）。
//   使い方： node tools/w463-osaka-check.js <文のJSON> [--out <結果のJSON>] [--list]
//   入力  ： [{scene, persona, variant, side, std, text}] の配列（std＝標準の文・text＝大阪の文）
//   本体（koushu-handan.html）は読まない・触らない。字だけを見る。
//
// 型は八つ。どれも字面の決まり（表にある語・形）で、言い換えた形は拾えない。0件は「表に当たる物が無い」までしか言わない。
//   入れ物       ：{n} {turn} {cut} などの入れ物が、標準の文と同じ種類・同じ数か
//   ヨシ         ：ヨシ・よし
//   使わない言葉 ：人格ごとの「使わない言葉」（reports/kuchou-*.md の ④大阪の節）と、他の行（宮崎・博多・京都・青森・沖縄 等）の語尾
//   語尾の持ち主 ：文の終わり（と「、」で切った言い切り）の大阪の語尾が、その人格の表の語尾か（例：先生に「まっせ」、軍師に「ねん」は不可）
//   標準の語尾の残り：人格の標準の語尾のうち、大阪の表に替わりがある物が残っていないか（執事「でございます／なさいませ」・ずんだ「のだ」 等）
//   同じ大阪の語尾の連続：隣り合う二文が同じ大阪の語尾（まっせ・だす・や・わ・ねん・にゃ …）で終わる。w458 の鍵（終わりの2字）は「芽や／手や」を別に数えるので、ここで拾う
//   文の終わりの禁止（大阪）：あかん・あきまへん・やめとき・おおきやす（おやめなさい）・〜んといて 等で文を終える
//   呼び名       ：本人の決め③（標準の文の呼び名は抜く）に合わせ、大阪の呼び名（だんさん・あんさん・あんた・にいちゃん・おまえら・みんな）も入れない
//   締めの形     ：一姫は最後の文を「にゃ」で、ずんだは最後の文を大阪の形（ねん・んや・連用形＋な・か）で言い切る
'use strict';
const fs = require('fs');

const TYPES = ['入れ物', 'ヨシ', '使わない言葉', '語尾の持ち主', '標準の語尾の残り', '同じ大阪の語尾の連続', '文の終わりの禁止（大阪）', '呼び名', '締めの形'];

function sentences(t) { return String(t || '').split(/(?<=[。！？])/).map(x => x.trim()).filter(Boolean); }
function bare(s) { return String(s).replace(/[。！？!?…\s]+$/, '').replace(/[」』]+$/, ''); }
function maskQuote(t) { return String(t).replace(/「[^」]*」/g, '「◯」'); }

/* 使わない言葉（人格ごと）＋他の行の語尾（どの人格にも） */
const OTHER_ROWS = /(どす(?![ぁ-ん])|やさけ|おくれやす|とぉくれやす|っちゃん|んしゃい|やんせ|ごあんす|ごあす|だべ|でごす|やいびーん|じゃけ|ばい。|(?<![みしりきいちびぎに])たい。|ちょる|なのやで|にゃやで)/;
const FORBID = {
  '執事': /(ねん|どない|ごわす|ごわへん|おくんなはれ|とくなはれ|まひょ|やしとくれやす)/,
  '軍師': /(だす(?![ぁ-ん])|でおます|おます|まっせ|なはれ|ねん|といいで|おまはん|ごわす)/,
  'ずんだ': /(だす(?![ぁ-ん])|でおます|おます|まっせ|なはれ|ごわす|ござりま)/,
  'お嬢様': /(だす(?![ぁ-ん])|でおます|おます|まっせ|まひょ|なはれ|ねん|かんにんしてや|ござりま)/,
  'マダム': /(だす(?![ぁ-ん])|でおます|おます|ねん|やで|ごわす|ええやんか|ウィ|ノン|トレビアン|シック|エレガント|モナミ|セ・トレ・ボン|ござりま|(?<!く)なはれ)/,
  '一姫': /(だす(?![ぁ-ん])|でおます|おます|ねん|まっせ|なはれ|ごわす|ござりま)/,
  '先生': /(だす(?![ぁ-ん])|でおます|おます|まっせ|まひょ|ごわす|ねん|ござりま|とくなはれ)/
};

/* 大阪の語尾 → 持ち主（その人格の表の語尾） */
const OWN = [
  ['でござりまっせ|ござりまっせ', ['執事']],
  ['だすよってに|だす', ['執事']],
  ['でおます|うおます|のうおます|おます', ['執事']],
  ['まっせ', ['執事', 'マダム']],
  ['お[一-龥][ぁ-ん]?なはれ', ['執事']],
  ['とくなはれ|どくなはれ', ['マダム']],
  ['なはれ', ['先生', '執事']],
  ['でごわす|ごわへん|ごあっさかい|ますさかい', ['お嬢様']],
  ['お[一-龥ぁ-ん]+やす', ['お嬢様']],
  ['まひょ', ['マダム']],
  ['やわにゃ|わにゃ|でにゃ|てえなにゃ|えなにゃ', ['一姫']],
  ['やねん|ねん|なんや|んや', ['ずんだ']],
  ['やわ', ['マダム']],
  ['やろ', ['軍師']],
  ['や', ['軍師']],
  ['わ', ['軍師', 'マダム', 'お嬢様']]
];
function osakaEnd(u) {
  const b = bare(u).replace(/、(ね|よ)$/, '');
  for (const [re, who] of OWN) { const m = new RegExp('(' + re + ')$').exec(b); if (m) return { tok: m[1], who }; }
  return null;
}
// 連用形＋や（軍師）・連用形＋な（ずんだ）は、上の表の「や」「な」より先に見る
function renyoCmd(u) {
  const b = bare(u);
  if (/(り|し|き|ち|み|い|ぎ|び|め|え|け|せ|て|べ|れ|げ)や$/.test(b) && !/(わ|に|て)や$/.test(b) && /(切り|残し|押し|進め|取り|抱え|置き|持ち|回し|鳴き|流し|揃え|そろえ|付け|下げ|決め|入れ替え|固め|据え|捨て|降り|見|作り|組み直し|集め|狙い|待ち|使い|ときや|どきや)や$/.test(b)) return '連用形＋や';
  if (/(切り|残し|押し|進め|取り|抱え|置き|持ち|回し|鳴き|流し|揃え|付け|目指し|入れ替え|集め|作り|ておき|でおき|とき)な$/.test(b)) return '連用形＋な';
  return null;
}
const CMD_OWNER = { '連用形＋や': ['軍師'], '連用形＋な': ['ずんだ'] };

/* 標準の語尾の残り（大阪の表に替わりがある物） */
const STD_LEFT = {
  '執事': /(でございます|なさいませ)$/,
  '軍師': /((?<![たまいんくて])だ|ぞ|といい|せよ)$/,
  'ずんだ': /(のだ)$/,
  'お嬢様': /(ですわ|ですの|ですのよ|ますの|ませんの|あそばせ|ですもの)$/,
  'マダム': /(なさいな|ですの|ますの|ますのよ|ですのよ|のよ|わよ|わね)$/,
  '一姫': /(だにゃ)$/,
  '先生': /(なさい)$/
};

/* 大阪の語尾の鍵（同じ語尾の連続） */
function endKey(u, persona) {
  const b = bare(u);
  const c = renyoCmd(b); if (c) return c;
  const o = osakaEnd(b); if (o) {
    const t = o.tok;
    if (/まっせ$/.test(t)) return 'まっせ';
    if (/なはれ$/.test(t)) return 'なはれ';
    if (/おます$/.test(t)) return 'おます';
    if (/にゃ$/.test(t)) return 'にゃ';
    if (/ねん$/.test(t)) return 'ねん';
    if (/んや$/.test(t)) return 'んや';
    if (/ごわす$/.test(t)) return 'ごわす';
    if (/やす$/.test(t)) return 'やす';
    return t;
  }
  return null;                                                                         // 大阪の語尾でない（体言止め・標準の形）は数えない（w458 の鍵が見る）
}

/* 節に割る（言い切り＋、） */
const SPL = /(まっせ|だす|でおます|おます|なはれ|ごわす|ごわへん|ねん|んや|にゃ|やわ|まひょ|やす|(?<![ぁ-ん]{0}[てでにと])や|わ)、/g;
function units(ss) {
  const out = [];
  ss.forEach(s => { const m = maskQuote(s); let last = 0, k; SPL.lastIndex = 0;
    while ((k = SPL.exec(m))) { const head = m.slice(last, k.index + k[1].length), rest = bare(m.slice(k.index + k[0].length)); if (head.length >= 4 && rest.length >= 4) { out.push(head); last = k.index + k[0].length; } }
    out.push(m.slice(last)); });
  return out;
}

const KINSHI = /(あかん|あきまへん|アカン|やめとき|やめな|せんとき|んとき|んといて|おおきやす|いらわんと置いとき)$/;
const YOBINA = /(だんさん|あんさん|あんた|にいちゃん|おまえら|みんな|お客(様|さま|さん)?|旦那(様|さま|さん|はん)?|ご主人)/;

function check(it) {
  const hits = []; const add = (type, why) => hits.push({ type, why });
  const p = it.persona, t = String(it.text || ''), std = String(it.std || '');
  // 入れ物
  const ph = s => (s.match(/\{[a-z0-9]+\}/g) || []).sort().join(',');
  if (ph(t) !== ph(std)) add('入れ物', '標準 ' + ph(std) + ' ／ 大阪 ' + ph(t));
  // ヨシ
  const y = /(ヨシ|(^|[、。！？「\s])よし|よーし)/.exec(t); if (y) add('ヨシ', y[0]);
  // 使わない言葉
  const mt = maskQuote(t);
  const f1 = OTHER_ROWS.exec(mt); if (f1) add('使わない言葉', '他の行の語尾：' + f1[0]);
  const f2 = FORBID[p] && FORBID[p].exec(mt); if (f2) add('使わない言葉', p + 'の使わない言葉：' + f2[0]);
  // 語尾の持ち主・標準の語尾の残り・禁止
  const ss = sentences(t); const us = units(ss);
  us.forEach(u => {
    const b = bare(u).replace(/、(ね|よ)$/, '');
    const c = renyoCmd(b);
    if (c) { if (CMD_OWNER[c].indexOf(p) < 0) add('語尾の持ち主', c + '（' + CMD_OWNER[c].join('・') + 'の形）：…' + b.slice(-8)); }
    else { const o = osakaEnd(b); if (o && o.who.indexOf(p) < 0) {
      // 「や」「わ」は字が短く、標準の文にも出る（「〜にや」「〜ますわ」）。大阪の断定の「や」は体言＋や、「わ」は動詞・形容詞＋わ だけを数える
      const okStd = (o.tok === 'わ' && /(ます|です|ません)わ$/.test(b)) || (o.tok === 'や' && /(に|へ|と|て|で|や|さ)や$/.test(b));   // 「さや」（豆のさや）は名詞
      if (!okStd) add('語尾の持ち主', '「' + o.tok + '」（' + o.who.join('・') + 'の語尾）：…' + b.slice(-8)); } }
    if (STD_LEFT[p] && STD_LEFT[p].test(b)) add('標準の語尾の残り', '…' + b.slice(-8));
    if (KINSHI.test(b)) add('文の終わりの禁止（大阪）', '…' + b.slice(-8));
  });
  // 同じ大阪の語尾の連続
  for (let i = 1; i < us.length; i++) { const a = endKey(us[i - 1], p), b = endKey(us[i], p); if (a && a === b) add('同じ大阪の語尾の連続', '「' + a + '」が続く：…' + bare(us[i - 1]).slice(-6) + '／…' + bare(us[i]).slice(-6)); }
  // 呼び名
  const yb = YOBINA.exec(t); if (yb) add('呼び名', yb[0]);
  // 締めの形
  const last = bare(ss[ss.length - 1] || '');
  if (p === '一姫' && !/にゃ[！!]?$/.test(last)) add('締めの形', '一姫の最後の文が「にゃ」で終わらない：…' + last.slice(-8));
  if (p === 'ずんだ' && !(/(ねん|んや|か)$/.test(last) || renyoCmd(last) === '連用形＋な')) add('締めの形', 'ずんだの最後の文が大阪の形で終わらない：…' + last.slice(-8));
  return hits;
}

function main() {
  const args = process.argv.slice(2); const file = args.find(a => !a.startsWith('--'));
  if (!file) { console.error('使い方： node tools/w463-osaka-check.js <文のJSON> [--out <結果のJSON>] [--list]'); process.exit(2); }
  const items = JSON.parse(fs.readFileSync(file, 'utf8'));
  const counts = {}, lines = {}; TYPES.forEach(k => { counts[k] = 0; lines[k] = 0; });
  const flagged = [];
  items.forEach(it => { const h = check(it); if (h.length) { flagged.push({ scene: it.scene, persona: it.persona, variant: it.variant, side: it.side, text: it.text, hits: h }); const seen = {}; h.forEach(x => { counts[x.type]++; if (!seen[x.type]) { lines[x.type]++; seen[x.type] = 1; } }); } });
  console.log('文の数 ' + items.length + '・引っかかった文 ' + flagged.length);
  TYPES.forEach(k => console.log('  ' + k + '：' + lines[k] + '文（' + counts[k] + '所）'));
  if (args.includes('--list')) flagged.forEach(f => console.log([f.side, f.scene, f.persona, f.variant].join('|') + '\t' + f.hits.map(h => h.type + '：' + h.why).join(' ／ ') + '\n    ' + f.text));
  const oi = args.indexOf('--out'); if (oi >= 0) fs.writeFileSync(args[oi + 1], JSON.stringify({ total: items.length, flaggedLines: flagged.length, counts: lines, places: counts, flagged }, null, 1));
  process.exitCode = flagged.length ? 1 : 0;
}
if (require.main === module) main();
module.exports = { check, TYPES };
