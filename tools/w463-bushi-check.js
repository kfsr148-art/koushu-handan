#!/usr/bin/env node
// 枠 四百六十三：方言の行 ⑧武士 の文を、⑧武士 の口調表（reports/kuchou-*.md の「⑧武士」の節）の決めで篩う。
//   使い方： node tools/w463-bushi-check.js <文のJSON> [--out <結果のJSON>] [--list]
//   入力  ： [{scene, persona, personaKey, variant, side, std, text}] の配列（std＝もとの標準の文）
//   型は九つ：
//     入れ物         … {n}{turn}{cut} などの入れ物の種類と数が std と同じか。
//     ヨシ           … ヨシ・文頭や句読点の後ろの「よし」。
//     語尾           … 文の終わり（「、」でつないだ言い切りも含む）に、その人格の表に無い標準の語尾が残っていないか
//                      （執事の言い切りの ます・軍師の だ／ぞ・ずんだの のだ・お嬢様とマダムの わ／の／のよ・先生の なさい 等）。
//     語尾の持ち主   … ⑧武士の中で人格ごとに分けた語尾を、別の人格が使っていないか
//                      （にござる・なされよ＝執事／が良い＝軍師／のでござる＝ずんだ／にございます・なさいませ＝お嬢様／
//                        でございます・なさいな＝マダム／ねえにゃ＝一姫／なされ・てござる＝先生）。
//     ほかの行の語尾 … ほかの方言の行の語尾（まっせ・なはれ・さかい・ねん・どす・おす・ばい・たい・けん・だべ・さー・っちゃ・ごわす 等）。
//     使わない言葉   … 人格ごとの使わない言葉（表の「使わない言葉」・一人称の取り違え・外した呼び名・フランス語の色）。
//     同じ語尾の連続 … ⑧武士の語尾の族（ござる族・ございます／ます族・なされ族・にゃ 等）が二つ続くか。
//     文の終わりの禁止 … 武家の禁止の形（〜べからず・〜でない・〜なさるな・無用・ならぬ 等）や「〜な」で文が終わるか。
//     一姫の打ち消しに聞こえる形 … 一段の動詞の連用形＋ねえ（抱えねえ＝抱えない に聞こえる）。
//   字面の決まりだけを見る。言葉の自然さ・意味のずれは見ない。
'use strict';
const fs = require('fs');

const TYPES = ['入れ物', 'ヨシ', '語尾', '語尾の持ち主', 'ほかの行の語尾', '使わない言葉', '同じ語尾の連続', '文の終わりの禁止', '一姫の打ち消しに聞こえる形'];
function maskQuote(t) { return String(t).replace(/「[^」]*」/g, '「◯」'); }
function sentences(t) { return String(t || '').split(/(?<=[。！？])/).map(x => x.trim()).filter(Boolean); }
function bare(s) { return String(s).replace(/[。！？!?…\s]+$/, ''); }

/* 文の中の「言い切り＋、」で節に割る */
const SPLICE = /(のでござる|にござる|でござる|てござる|ござる|なされよ|なされ|が良い|にございます|でございます|ございます|ます|ません|なさいませ|なさいな|ましょう|ねえにゃ|にゃ|おる|のだ|ですわ|ますわ|ですの|ますの|です|(?<![たまいんくてっ])だ|ぞ)、/g;
function units(s) {
  const m = maskQuote(s); const out = []; let last = 0, k; SPLICE.lastIndex = 0;
  while ((k = SPLICE.exec(m))) { const head = m.slice(last, k.index + k[1].length), rest = bare(m.slice(k.index + k[0].length)); if (rest.length >= 4 && head.length >= 4 && !/^にゃにゃ$/.test(head)) { out.push(head); last = k.index + k[0].length; } }
  out.push(m.slice(last)); return out.map(bare);
}

/* ---------- 語尾：表に無い標準の語尾が残っていないか ---------- */
const LEFT = {
  butler: /((?<!し|しょ)ます|です|ですわ|でございます|なさいませ|だ|ぞ|のだ)$/,             // 家老：ます は使わない（誘いの ましょう は通す）
  strategist: /((?<![たまいんくてっ])だ|ぞ|だぞ|のだ|です|ます|といい|ている)$/,
  blunt: /(のだ|なのだ|(?<![たまいんくてっ])だ|ぞ|です|ます|にゃ)$/,
  lady: /(ですわ|ますわ|ですの|ますの|ですもの|ますもの|あそばせ|のよ|わよ|わね|です|わ)$/,
  french: /(ですわ|ますわ|ですの|ますの|ですのよ|ますのよ|のよ|わよ|わね|よ|です|ウィ|ノン|わ)$/,
  ichihime: /(です|ます|のだ|ござる|ぞ|じゃ)$/,
  sensei: /(なさい|ですよ|ですね|だ|ぞ|のだ|なされよ)$/
};
function chkGobi(it) {
  const re = LEFT[it.personaKey]; if (!re) return ['表に無い人格：' + it.personaKey];
  const out = [];
  sentences(it.text).forEach(s => units(s).forEach(u => { if (/[」}]$/.test(u)) return; const m = re.exec(u); if (m) out.push('標準の語尾が残る：…' + u.slice(-10)); }));
  return out;
}

/* ---------- 語尾の持ち主 ---------- */
const OWNER = [
  [/にござ(る|れば|らぬ)/, ['butler']], [/なされよ/, ['butler']], [/が良い/, ['strategist']], [/のでござる/, ['blunt']],
  [/にございます/, ['lady']], [/なさいませ/, ['lady']], [/でございます/, ['french']], [/なさいな/, ['french']],
  [/ねえにゃ/, ['ichihime']], [/なされ(?!よ)/, ['sensei']], [/てござる/, ['sensei']]
];
function chkOwner(it) { const out = []; const t = maskQuote(it.text); OWNER.forEach(([re, who]) => { if (re.test(t) && who.indexOf(it.personaKey) < 0) out.push('ほかの人格の語尾：' + re.exec(t)[0]); }); return out; }

/* ---------- ほかの行の語尾 ---------- */
const OTHER = /(まっせ|なはれ|さかい|やねん|ねん[。、]|へん[。、]|おます|だす[。、]|でおす|どす|おくれやす|ばい[。、]|(?<![みしりちきいくっ])たい[。、]|けん[、。]|だべ|べさ|さー[。、]|やっさ|っちゃ|ちょる|ごわす|やわ[。、]|やで[。、]|じゃけ|つかあさい|んしゃい|はんで|ずら[。、]|だら[。、])/;
function chkOther(it) { const m = OTHER.exec(maskQuote(it.text)); return m ? ['ほかの行の語尾：' + m[0]] : []; }

/* ---------- 使わない言葉（人格ごと） ---------- */
const NG = {
  butler: /(殿|わたくし|拙者|身共|でござる|おぬし)/,
  strategist: /(拙者|身共|わし|にござる|殿|(?<![一-龥])ぞ[。、])/,
  blunt: /(それがし|身共|殿|ボク|ぼく|でございます|にござる)/,
  lady: /(ござる|ござら|(?<![一-龥ぁ-ん])ぞ[。、]|じゃ[。、]|あそばせ|わたくし|殿方|あら、|ごめん)/,
  french: /(わらわ|ござる|ござら|(?<![一-龥ぁ-ん])ぞ[。、]|じゃ[。、]|あそばせ|旦那様|ウィ|ノン|トレビアン|セ・トレ・ボン|エレガント|シック|モナミ|ペア|あらまあ)/,
  ichihime: /(ござる|ござら|じゃ[。、]|ぞ[。、]|にゃでござる|おさむらいさん)/,
  sensei: /(拙者|それがし|ども[。、]|なされよ|(?<![一-龥])ぞ[。、]|先生が|先生の)/
};
function chkNg(it) { const re = NG[it.personaKey]; if (!re) return []; const m = re.exec(maskQuote(it.text)); return m ? ['使わない言葉：' + m[0]] : []; }

/* ---------- 同じ語尾の連続（⑧武士の族） ---------- */
function fam(u) {
  if (/[」}]$/.test(u)) return '';
  if (/ござ(る|れば)$/.test(u)) return 'ござる';
  if (/(ございます|ます)$/.test(u)) return 'ます';
  if (/ません$/.test(u)) return 'ません';
  if (/なされよ?$/.test(u)) return 'なされ';
  if (/なさい(ませ|な)$/.test(u)) return 'なさい';
  if (/にゃ$/.test(u)) return 'にゃ';
  if (/ましょう$/.test(u)) return 'ましょう';
  if (/が良い$/.test(u)) return 'が良い';
  if (/おる$/.test(u)) return 'おる';
  if (/ぬ$/.test(u)) return 'ぬ';
  return '';
}
function chkRen(it) {
  const us = []; sentences(it.text).forEach(s => units(s).forEach(u => us.push(u)));
  const out = []; for (let i = 1; i < us.length; i++) { const a = fam(us[i - 1]), b = fam(us[i]); if (a && a === b) out.push('「' + a + '」の族が続く：…' + us[i - 1].slice(-6) + '／…' + us[i].slice(-6)); }
  return out;
}

/* ---------- 文の終わりの禁止（武家の形） ---------- */
const KIN = /(べからず|でない|なさるな|召されるな|無用|ならぬ|いかぬ|いけませぬ|てはならぬ|なされるな|(?<![よそ])うな|(?<!ま)すな|[るくぐつぬぶむ]な)$/;
function chkKin(it) { const out = []; sentences(maskQuote(it.text)).forEach(s => bare(s).split('、').forEach(c => { if (KIN.test(c)) out.push('禁止で終わる：' + c.slice(-8)); })); return out; }

/* ---------- 一姫の打ち消しに聞こえる形 ---------- */
function chkNee(it) { const m = /([えけせてねへめれげべぜ])ねえ/.exec(it.text); return m ? ['一段の連用形＋ねえ（打ち消しに聞こえる）：' + it.text.slice(Math.max(0, m.index - 3), m.index + 5)] : []; }

/* ---------- 入れ物・ヨシ ---------- */
function phs(t) { return (String(t).match(/\{[a-z0-9]+\}/g) || []).sort().join(','); }
function chkPh(it) { return phs(it.text) === phs(it.std) ? [] : ['入れ物が std と違う：' + phs(it.std) + ' → ' + phs(it.text)]; }
function chkYoshi(it) { const m = /(ヨシ|(^|[、。！？「\s])よし|よーし)/.exec(it.text); return m ? ['ヨシ：' + m[0]] : []; }

const CHECKS = { '入れ物': chkPh, 'ヨシ': chkYoshi, '語尾': chkGobi, '語尾の持ち主': chkOwner, 'ほかの行の語尾': chkOther, '使わない言葉': chkNg, '同じ語尾の連続': chkRen, '文の終わりの禁止': chkKin, '一姫の打ち消しに聞こえる形': chkNee };
function checkAll(items) {
  const counts = {}; TYPES.forEach(k => { counts[k] = 0; }); const flagged = [];
  items.forEach(it => { const hs = []; TYPES.forEach(k => { const r = CHECKS[k](it); if (r.length) { counts[k]++; r.forEach(w => hs.push({ type: k, why: w })); } }); if (hs.length) flagged.push({ persona: it.persona, scene: it.scene, variant: it.variant, text: it.text, hits: hs }); });
  return { total: items.length, flaggedLines: flagged.length, counts, flagged };
}
module.exports = { checkAll, TYPES };
if (require.main === module) {
  const a = process.argv.slice(2); const file = a.find(x => !/^--/.test(x));
  if (!file) { console.error('使い方： node tools/w463-bushi-check.js <文のJSON> [--out <結果のJSON>] [--list]'); process.exit(2); }
  const items = JSON.parse(fs.readFileSync(file, 'utf8'));
  const res = checkAll(items);
  const oi = a.indexOf('--out'); if (oi >= 0 && a[oi + 1]) fs.writeFileSync(a[oi + 1], JSON.stringify(res, null, 1));
  console.log('文の数 ' + res.total + '・引っかかった文 ' + res.flaggedLines);
  TYPES.forEach(k => console.log('  ' + k + '：' + res.counts[k] + '文'));
  if (a.indexOf('--list') >= 0) res.flagged.forEach(f => { console.log(f.persona + ' ' + f.scene + ' ' + f.variant + '｜' + f.text); f.hits.forEach(h => console.log('    [' + h.type + '] ' + h.why)); });
  process.exit(res.flaggedLines ? 1 : 0);
}
