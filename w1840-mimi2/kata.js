#!/usr/bin/env node
/* kata.js — 耳打ちの言い方の型を洗う（紙 1840 の 4・8）
   ＊読むだけ：w1825-mimi/tooru.tsv（今の耳打ち 1,089 行）の tmpl の欄（［牌］を {cut}／{keep} にした字）。
   ＊型＝四つの欄の組：頭（H）・牌を言う所（P）・文の数（S）・終わり方（E）。字の上の決まりだけで分ける（下の正規表現）。
     方言・人物の語尾をすべて拾える物ではないので、「その他」に落ちる行がある。数はその前提で読む。
   使い方：node w1840-mimi2/kata.js                 … kata.md・tatoe.tsv を書く
           node w1840-mimi2/kata.js <tsv> [欄の名]  … 別の表（手本など）の型を数えて出す（書かない）
   require('./kata.js').kata(tmpl) で一行の型を返す */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');

const TILE = /\{(?:cut|keep)\}/;
/* 攻め・守りの合図の言葉（頭の一文がこれを含む短い文なら「宣言」） */
const SIDE = /攻め|せめ|しぇめ|攻む|守り|まもり|守る|守ら|守れ|押す|押せ|押し|押そ|押さ|押すぞ|引け|引く|引き|引こ|退く|退け|退こ|下が|さが|逃げ|進め|前へ|出陣|突っ込|攻める|行く|行け|いく|いけ|かかれ|かかる|踏み込|降り|おり|ベタ|オリ|しのぐ|しのげ|耐え|がまん|我慢|辛抱|待て|控え/;
const BIG = /大物|大きい|でかい|でっか|天下|お祭り|祭り|宝|夢|すごい|すげ|最高|めでた|豪華|贅沢|ごちそう|ご馳走|勝負/;
const YAKU = /平和|ピンフ|七対子|チートイ|染め|混一色|ホンイツ|清一色|役牌|チャンタ|対々|トイトイ|タンヤオ|断么|国士|小三元|一向聴|イーシャンテン|九種九牌|役が無|役なし|役無し/;
function sentences(t) {
  return t.split(/(?<=[。！？!?])/).map(s => s.trim()).filter(s => s && !/^[。！？!?」』）\s]+$/.test(s));
}
function headKind(t) {
  const ss = sentences(t), s0 = ss[0] || '';
  if (/^\{(?:cut|keep)\}/.test(t)) return 'T 牌から入る';
  if (ss.length > 1 && /[？?]$/.test(s0)) return 'Q 問いかけから';
  if (ss.length > 1 && !TILE.test(s0) && YAKU.test(s0)) return 'Y 役の名から';
  if (ss.length > 1 && !TILE.test(s0) && [...s0].length <= 16 && SIDE.test(s0)) return 'D 攻守の一言から';
  if (ss.length > 1 && !TILE.test(s0) && [...s0].length <= 16 && BIG.test(s0)) return 'B 喜び・驚きの一言から';
  if (!TILE.test(s0) && ss.length > 1) return 'M たとえ・身の上の一文から';
  const pre = t.split(TILE)[0];
  if (SIDE.test(pre) && [...pre].length <= 16) return 'd 攻守の言葉の後すぐ牌';
  return 'm たとえ・場面の句の後に牌';
}
function paiKind(t) {
  const m = /\{(?:cut|keep)\}(.)/.exec(t); const nx = m ? m[1] : '';
  const pre = (t.split(TILE)[0] || '');
  if (/(まず|先に|最初に|一番に|いちばんに|真っ先に|まっさきに)$/.test(pre)) return '先を言ってから牌';
  if (nx === 'は' || nx === 'わ' || nx === 'ば') return '［牌］は〜（たとえ）';
  if (nx === 'を' || nx === 'ば' || nx === 'ゅ') return '［牌］を〜';
  if (nx === 'か' || /^\{(?:cut|keep)\}から/.test(t.slice(t.search(TILE)))) return '［牌］から〜';
  if (nx === 'の') return '［牌］の〜';
  if (/^[。！？]?$/.test(nx)) return '［牌］で文が終わる';
  return '［牌］＋そのほかの助詞';
}
function endKind(t) {
  const ss = sentences(t); let z = (ss[ss.length - 1] || '').replace(/[。！？!?…」』）\s]+$/, '');
  if (/.(にゃ|にゃん)$/.test(z)) z = z.replace(/(にゃ|にゃん)$/, '') || 'だ';   // 一姫の「にゃ」は口調の印なので外して、その前の形で見る（「だにゃ」→「だ」）
  if (/[をにへ]$|\{(?:cut|keep)\}$|から$|からや$/.test(z)) return 'を・に止め（言い差し）';
  if (/(ましょう|ましょ|ましょか|まひょ|ひょ|しょう|よう|ろう|ようぞ|ようぜ|ようや|ようか|べ|べし|っぺ|べさ|べや|ごわんそ|うや|さぁ|かね|かな|ぜよ|ろか|ろかい|んか|んね|ようね|う)$/.test(z)) return '誘い・決め（〜しよう）';
  if (/(しろ|せよ|せい|せぇ|せや|れ|ろ|え|け|なさい|なさいませ|なさいまし|ください|下さい|くださいませ|くれ|くれや|ちょうだい|て|てね|てや|てな|てくれ|てけ|てたもれ|あそばせ|あしょばしぇ|いたせ|召せ|な|せ|め|し|とき|なはれ|おくれ|きな|しぇ|ちぇ|ぇ|き|お)$/.test(z)) return '命じる・頼む';
  if (/(のだ|なのだ|のです|のですわ|です|ですわ|ですの|でございます|ございます|ます|まする|だ|や|じゃ|ぞ|ぜ|でごわす|ごわす|ござる|でござる|たい|ばい|ちゃ|さー|さ|よ|ね|わ|の|ど|がね|じゃけ|やで|やん|ずら|だべ|だっきゃ|でしゅ|でしゅわ|まちゅ|ましゅ|にゃ)$/.test(z)) return '言い切り・説明';
  if (/[るんすたいくぬずむつうかがりでえ]$/.test(z)) return '言い切り・説明';
  return 'その他';
}
function kata(t) {
  const n = sentences(t).length;
  return { H: headKind(t), P: paiKind(t), S: n >= 3 ? '3文以上' : n + '文', E: endKind(t) };
}
/* たとえの種：牌の後の「は〜、」か「〜のように」の句。無ければ牌を除いた一番長い句 */
function tatoe(t) {
  let m = /\{(?:cut|keep)\}[はわ]([^、。！？]+)/.exec(t);
  if (m) return m[1].replace(/(だ|や|じゃ|です|でございます|でしゅ|たい|さ|ぞ|ね|よ)+$/, '');
  m = /([^、。！？]+?)(のように|ように|みたいに|みたいな|のごとく|ごとく|みてえに|みたく|んごと|ごと)/.exec(t);
  if (m) return m[1];
  const parts = t.split(/[、。！？]/).map(s => s.trim()).filter(Boolean).slice(1);
  const cl = parts.filter(s => !TILE.test(s)).concat(parts.filter(s => TILE.test(s)).map(s => s.replace(TILE, '…'))).filter(Boolean);
  return cl[0] || '';
}
module.exports = { kata: kata, tatoe: tatoe, sentences: sentences };

function readTsv(f, col) {
  const L = fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean); const H = L[0].split('\t');
  return L.slice(1).map(l => { const c = l.split('\t'); const o = {}; H.forEach((h, i) => { o[h] = c[i]; }); o._t = o[col] || ''; return o; });
}
function share(rows, f) {
  const o = {}; rows.forEach(r => { const k = f(r); o[k] = (o[k] || 0) + 1; });
  return Object.keys(o).sort((a, b) => o[b] - o[a]).map(k => [k, o[k], (100 * o[k] / rows.length).toFixed(1) + '%']);
}
/* 一人の一場面の中で同じ型が二度出る組の割合（型＝H・P・E の三つ組。文の数は数えない） */
function dupInScene(rows) {
  const g = {}; rows.forEach(r => { const k = r.persona + '|' + r.dial + '|' + r.scene; (g[k] = g[k] || []).push(r._k); });
  const keys = Object.keys(g).filter(k => g[k].length >= 2);
  const dup = keys.filter(k => new Set(g[k].map(x => x.H + '/' + x.P + '/' + x.E)).size < g[k].length).length;
  return { groups: keys.length, dup: dup };
}

if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0]) {
    const rows = readTsv(path.resolve(a[0]), a[1] || 'tmpl'); rows.forEach(r => { r._k = kata(r._t); });
    ['H', 'P', 'S', 'E'].forEach(x => console.log(x + ' ' + share(rows, r => r._k[x]).map(v => v[0] + ' ' + v[1] + '(' + v[2] + ')').join(' / ')));
    const top = share(rows, r => r._k.H + '／' + r._k.P + '／' + r._k.E)[0];
    console.log('一番多い組 ' + top[0] + ' ' + top[1] + '(' + top[2] + ')・型の種類 ' + share(rows, r => r._k.H + r._k.P + r._k.E).length + '・行 ' + rows.length);
    const d = dupInScene(rows); console.log('一人の一場面で同じ型が二度：' + d.dup + '/' + d.groups);
    process.exit(0);
  }
  const rows = readTsv(path.join(ROOT, 'w1825-mimi', 'tooru.tsv'), 'tmpl'); rows.forEach(r => { r._k = kata(r._t); });
  const md = ['# 耳打ちの言い方の型（紙 1840 の 4）', '',
    '- 元：`w1825-mimi/tooru.tsv` の ' + rows.length + ' 行の tmpl（［牌］を {cut}／{keep} にした字）。数え直し：`node w1840-mimi2/kata.js`。',
    '- 型は字の上の決まり（kata.js の正規表現）で分けた。方言の語尾を全部は拾えないので「その他」がある。', ''];
  const sec = (title, f) => { md.push('## ' + title, '', '| 型 | 行 | 割合 |', '|---|---:|---:|'); share(rows, f).forEach(v => md.push('| ' + v[0] + ' | ' + v[1] + ' | ' + v[2] + ' |')); md.push(''); };
  sec('頭の言葉（H）', r => r._k.H);
  sec('牌を言う所（P）', r => r._k.P);
  sec('文の数（S）', r => r._k.S);
  sec('終わり方（E）', r => r._k.E);
  md.push('## 組（H／P／E）の上位十', '', '| 組 | 行 | 割合 |', '|---|---:|---:|');
  const comb = share(rows, r => r._k.H + '／' + r._k.P + '／' + r._k.E); comb.slice(0, 10).forEach(v => md.push('| ' + v[0] + ' | ' + v[1] + ' | ' + v[2] + ' |'));
  md.push('', '- 組の種類：' + comb.length + '。紙の例「攻めや。［牌］は〜、先に〜しろ」に当たる「D 攻守の一言から／［牌］は〜（たとえ）」は ' + rows.filter(r => /^D/.test(r._k.H) && /たとえ/.test(r._k.P)).length + ' 行（' + (100 * rows.filter(r => /^D/.test(r._k.H) && /たとえ/.test(r._k.P)).length / rows.length).toFixed(1) + '%）。');
  const d = dupInScene(rows);
  md.push('- 一人の一場面（2 行以上ある ' + d.groups + ' 組）の中で同じ組（H／P／E）が二度出る組：' + d.dup + '（' + (100 * d.dup / d.groups).toFixed(1) + '%）。', '');
  md.push('## 場面ごとの頭（H）', '', '| 場面 | ' + ['D', 'd', 'M', 'm', 'T', 'B'].join(' | ') + ' |', '|---|' + '---:|'.repeat(6));
  ['ア', 'イ', 'ウ', 'エ', 'オ', 'カ'].forEach(s => { const xs = rows.filter(r => r.scene === s); md.push('| ' + s + ' | ' + ['D', 'd', 'M', 'm', 'T', 'B'].map(h => xs.filter(r => r._k.H[0] === h).length).join(' | ') + ' |'); });
  md.push('', 'たとえの種の一覧：`w1840-mimi2/tatoe.tsv`（人物・方言・場面・たとえの句）。');
  fs.writeFileSync(path.join(__dirname, 'kata.md'), md.join('\n') + '\n', 'utf8');
  const tt = ['persona\tdial\tscene\ttatoe'].concat(rows.map(r => [r.persona, r.dial, r.scene, tatoe(r._t)].join('\t')));
  fs.writeFileSync(path.join(__dirname, 'tatoe.tsv'), tt.join('\n') + '\n', 'utf8');
  console.log('kata ' + rows.length + '行 組 ' + comb.length + ' 上位 ' + comb[0].join(' '));
}
