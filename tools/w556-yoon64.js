#!/usr/bin/env node
/* 枠 556 三：voice-yomi-allow.txt の64本（小さいャュョを大きく読む既知の残り）を、カナの台帳 reports/voice-kana.tsv の字とカナで一本ずつ見て、
   reports/w556-yoon64.tsv（名 字 今のカナ 正しいカナ 判じ 直しの書き方の案）に書く。判じは物差し tools/voice-yomi-gate.js の judge と、下の表（目で読んだ物）から。
   見立て：VOICEVOX（OpenJTalk）は、小さいャュョの付いた拍の直前で辞書の語が切れると（押し|ゅ・流し|ゅ・ぐび|ょん・時機|ョク・まんじ|ゅ）、
   小さい字が一字の語の頭に回って大きく読む。直しの案は「その拍の直前で字の種類（平仮名⇄片仮名）を替え、拍を語の頭に置く」。案なので、雲の kind=kana で確かめてから表へ入れる。
   使い方（リポジトリ直下）: node tools/w556-yoon64.js */
'use strict';
const fs = require('fs');
const G = require('./voice-yomi-gate.js');
const TAB = String.fromCharCode(9);
/* どの語（物差しが返す語・無ければ字から探す）→ [正しいカナ, 直しの案（voice-yomi-fix.json の [字, 読み] の形）] */
const FIX = [
  ['かわしゅのだ', 'カワシュノダ', '["かわしゅ","かわシュ"]'],
  ['流しゅ', 'ナガシュ', '["流しゅ","ながシュ"]'],
  ['押しゅ', 'オシュ', '["押しゅ","おシュ"]'],
  ['退ぐびょん', 'スサグビョン/ノクビョン', '["ぐびょん","グびょん"]（退の読みは別に見る）'],
  ['どぐびょん', 'ドグビョン', '["ぐびょん","グびょん"]'],
  ['いぐびょん', 'イグビョン', '["ぐびょん","グびょん"]（ぐび|ょん の切れを防ぐ）'],
  
  ['ぷりゅだんしゅ', 'プリュダンシュ', '["ぷりゅだんしゅ","ぷリュダンシュ"]'],
  ['プリュダンス', 'プリュダンス', '["プリュダンス","ぷリュダンス"]（プリ|ュ の切れを防ぐ）'],
  ['だびょん。', 'ダビョン', '["(?<=、)だびょん(?=。)","だビョン"]'],
  ['だびょんより', 'ダビョンヨリ', '["だびょんより","だビョンより"]'],
  
  ['ちたちゅめ', 'チタチュメ', '["ちたちゅめ","ちたチュめ"]'],
  ['待ちゅよう', 'マチュヨー', '["待ちゅ","まチュ"]'],
  ['待ちゅのだ', 'マチュノダ', '["待ちゅ","まチュ"]'],
  ['てらしゅしぇき', 'テラシュシェキ', '["てらしゅしぇき","てらシュしぇき"]'],
  ['穿ちゅと', 'ウガチュト', '["穿ちゅ","うがチュ"]'],
  ['いたちまちゅ', 'イタチマチュ', '["いたちまちゅ","いたちまチュ"]'],
  ['まんじゅ', 'マンジュ', '["^まんじゅ$","マンじゅ"]（まんじ|ゅ の切れを防ぐ）'],
  ['べんじゅ', 'ベンジュ', '["べんじゅ","ベンじゅ"]'],
  ['じきゅーしぇん', 'ジキューシェン', '["じきゅー","じキュー"]（じき|ゅ の切れを防ぐ）'],
  ['ぷらしゅの', 'プラシュノ', '["ぷらしゅの","ぷらシュの"]'],
  ['オロシゅ', 'オロシュ', '["オロシゅ","オロシュ"]（片仮名と平仮名の境で ゅ が語の頭に回っている）']
];
const K = new Map();
fs.readFileSync('reports/voice-kana.tsv', 'utf8').split(/\r?\n/).forEach(l => { if (!l || l[0] === '#') return; const c = l.split(TAB); K.set(c[0].replace(/[.]wav[.]wav$/, ''), c); });
const fixes = G.loadFixes('voice-yomi-fix.json');
const A = fs.readFileSync('voice-yomi-allow.txt', 'utf8').split(/\r?\n/).map(s => s.trim()).filter(s => s && s[0] !== '#');
const out = []; const cnt = { 読み違い: 0, 合う: 0, カナ無し: 0 };
for (const n of A) {
  const c = K.get(n); if (!c) { cnt.カナ無し++; out.push([n, '', '', '', 'カナ無し', '']); continue; }
  const [, ji, kana] = c; const r = G.judge(ji, kana, fixes);
  const hit = FIX.find(f => ji.includes(f[0].replace(/。$/, '')) && (f[0] !== 'だびょん。' || /、だびょん/.test(ji)) && (!r.word || r.ok || f[0].includes(r.word) || r.word.includes(f[0].replace(/。$/, '')) || true) && (r.ok ? f[0] === 'オロシゅ' : true));
  const inJi = f => ji.includes(f[0].replace(/。$/, '')) && (f[0] !== 'だびょん。' || /、だびょん。/.test(ji));
  const pick = FIX.find(f => inJi(f) && !r.ok && r.word && (r.word.includes(f[0]) || f[0].includes(r.word))) || FIX.find(f => inJi(f) && r.word && f[0].includes(r.word)) || hit;
  const yes = pick ? '読み違い' : '要再見'; if (yes === '読み違い') cnt.読み違い++;
  const note = r.ok ? '（物差しは通すが カナは ' + (kana.match(/オロ'?シユ/) || [''])[0] + '）' : '';
  out.push([n, ji, kana, pick ? pick[1] : r.show, yes + note, pick ? pick[2] : '']);
}
fs.writeFileSync('reports/w556-yoon64.tsv', '# 枠 556 三：voice-yomi-allow.txt の64本。名\t字\t今のカナ\t正しいカナ（その語）\t判じ\t直しの書き方の案（voice-yomi-fix.json の [字の正規表現, 読み]）。案は雲の kind=kana で確かめてから入れる（tools/w556-yoon64.js）\n' + out.map(r => r.map(x => String(x).replace(/[\t\r\n]/g, ' ')).join(TAB)).join('\n') + '\n');
console.log(JSON.stringify(cnt), out.length);
const bad = out.filter(r => r[4] !== '読み違い' && !/^読み違い/.test(r[4])); console.log(bad.map(r => r[0] + ' ' + r[4]).join('\n'));
const by = {}; out.forEach(r => { by[r[5].slice(0, 30)] = (by[r[5].slice(0, 30)] || 0) + 1; }); console.log(by);
