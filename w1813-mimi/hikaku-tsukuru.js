#!/usr/bin/env node
/* hikaku-tsukuru.js — 紙 1813 の 4：比べる紙を九枚（方言ごと）と答えのファイルを作る。本体には入れない。
   入れ物：genkou-bamen.json（今の本体が同じ手・同じ牌で実際に出す文・bamen-kazoe.js の側が作る）
           shiage-gyou.tsv（仕上げの行の表・shiage-kazoe.js の側が作る）
   出す物：hikaku-<方言>.md 九枚（左右は一行ごとに混ぜ、どちらが新しいかは書かない）
           kotae.tsv（行の印 → 左右のどちらが新しいか）
   混ぜ方：決まった種の乱数（同じ入れ物なら毎回同じ紙になる）。
   使い方：node w1813-mimi/hikaku-tsukuru.js */
'use strict';
const fs = require('fs'), path = require('path');
const D = __dirname;
const G = JSON.parse(fs.readFileSync(path.join(D, 'genkou-bamen.json'), 'utf8'));
const rows = fs.readFileSync(path.join(D, 'shiage-gyou.tsv'), 'utf8').split(/\r?\n/).filter(Boolean);
const head = rows.shift().split('\t');
const col = n => { const i = head.indexOf(n); if (i < 0) { throw new Error('shiage-gyou.tsv に欄が無い：' + n); } return i; };
const cP = col('persona'), cD = col('dial'), cS = col('scene'), cN = col('no'), cK = col('kae'), cT = col('text');
const PER = ['butler', 'french', 'lady', 'strategist', 'blunt', 'ichihime', 'sensei'];
const PJ = { butler: '執事', french: 'マダム', lady: 'お嬢様', strategist: '軍師', blunt: 'ぶっきらぼう', ichihime: '一姫', sensei: '先生' };
const DIAL = ['std', 'osaka', 'kyoto', 'hakata', 'miyazaki', 'aomori', 'okinawa', 'bushi', 'yoji'];
const DJ = { std: '標準', osaka: '大阪', kyoto: '京都', hakata: '博多', miyazaki: '宮崎', aomori: '青森', okinawa: '沖縄', bushi: '武士', yoji: '幼児' };
const SC = ['ア', 'イ', 'ウ', 'エ', 'オ', 'カ'];
const SJ = { 'ア': '攻めで風の牌を先に', 'イ': '攻めで端の牌', 'ウ': '攻めで浮いた真ん中', 'エ': '守りで字牌を残す', 'オ': '守りで真ん中を先に', 'カ': '攻めで手がとても良い' };
let seed = 1813;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
// 仕上げの字を、その場面の手と牌に揃える（替の行は牌を差し替え、固の行はその牌のまま）。［］は外す（括弧で新しい方が分からないように）。
function fit(text, kae, tile) { return text.replace(/［([^］]*)］/g, (m, t) => (kae === '替' && tile) ? tile : t); }
const by = {};
rows.forEach(l => { const c = l.split('\t'); const k = c[cP] + '|' + c[cD] + '|' + c[cS]; (by[k] = by[k] || []).push({ no: c[cN], kae: c[cK], text: c[cT] }); });
const ans = ['印\t方言\t人物\t場面\t新しい方\t仕上げの番号\t替固'];
const miss = [];
DIAL.forEach(d => {
  const out = ['# 比べる紙・' + DJ[d] + '（紙 1813）', '',
    '読む人：麻雀を打つ客・' + DJ[d] + 'の土地の人・笑いの目の三人。どちらが新しいかは伏せてある（答えは別のファイル）。',
    '一行ごとに「左・右のどちらが良いか」と、「つまらなくなった」と思った行に ✕ を付ける。', ''];
  SC.forEach(s => {
    const sc = (G.scenes || {})[s] || {};
    out.push('## ' + s + '　' + SJ[s] + '（手：' + (sc.hand || '？') + '／切る牌：' + (sc.tile || '？') + (sc.keep ? '／残す牌：' + sc.keep : '') + '）', '');
    out.push('| 印 | 人物 | 左 | 右 | 良い方 | ✕ |', '|---|---|---|---|---|---|');
    PER.forEach(p => {
      const cur = (G.out || {})[p + '|' + d + '|' + s];
      const sh = by[p + '|' + d + '|' + s] || [];
      if (!cur) { miss.push('今の文が無い：' + p + '|' + d + '|' + s); }
      if (!sh.length) { miss.push('仕上げが無い：' + p + '|' + d + '|' + s); }
      sh.forEach(x => {
        const nw = fit(x.text, x.kae, s === 'エ' ? (sc.keep || sc.tile) : sc.tile), id = d + '-' + s + '-' + p + '-' + x.no;
        const left = rnd() < 0.5;
        const L = left ? nw : (cur || '（無し）'), R = left ? (cur || '（無し）') : nw;
        out.push('| ' + id + ' | ' + PJ[p] + ' | ' + L.replace(/\|/g, '／') + ' | ' + R.replace(/\|/g, '／') + ' |  |  |');
        ans.push([id, d, p, s, left ? '左' : '右', x.no, x.kae].join('\t'));
      });
    });
    out.push('');
  });
  fs.writeFileSync(path.join(D, 'hikaku-' + d + '.md'), out.join('\n') + '\n');
});
fs.writeFileSync(path.join(D, 'kotae.tsv'), ans.join('\n') + '\n');
console.log('比べる紙 ' + DIAL.length + '枚・行 ' + (ans.length - 1) + '／欠け ' + miss.length);
miss.forEach(m => console.log('  ' + m));
