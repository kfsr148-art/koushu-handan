// 紙 1944：決めた台本（daihon.txt：名.wav.wav<TAB>カタカナ）に、紙 1853 の直しの語と、紙 1932・1939 で声の道具に外された形を当てる。
//   ①漢字の残り：カタカナ・ー・、。！？ の外の字が残る行の数（0 でなければ落ちる）
//   ②紙 1853 の読み違い 111 本の「字→読み」：字（say の後）にその語が在る行で、台本の読みにその読みが入っているか（入っていない行は落ちる・訳を見て決めた物は yurusu.tsv に）
//   ③紙 1932・1939 の外された形（声の道具が別の語に切った形）：
//      A 助詞ニの後のツ（ニツ）→「ニッ」　B ノツク・バツク（英語のノック・バックに切られる）　C 語の中のヘ（助詞と見られてエ）　D シー（英字の C）
//      E 小書きャュョの前の字で語が切れる形のうち、紙 1932 で外れた語の並び（ウニャ・マヒョ・カニャ・ダニャ・キャク など辞書に入れた語の形）
//      それぞれ、声の道具の辞書（voice-user-dict.json・priority 10 か紙 1932 の語）に同じ並びの語が在るかを見る。無い物は「辞書に足す語」として dict-tasu.json に書く。
// 使い方: node scan1944.js <wt> <daihon.txt> [--yurusu yurusu.tsv]
'use strict';
const fs = require('fs'), path = require('path');
const [WT, DH] = process.argv.slice(2);
const argv = process.argv.slice(2), opt = n => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const D = __dirname;
const { canon } = require(path.join(WT, 'tools/voice-yomi-gate.js'));
const dh = new Map(fs.readFileSync(path.join(D, DH), 'utf8').split('\n').filter(Boolean).map(l => { const c = l.split('\t'); return [c[0].replace(/\.wav\.wav$/, ''), c[1]]; }));
const mei = new Map(fs.readFileSync(path.join(D, 'meibo.tsv'), 'utf8').split('\n').filter(Boolean).map(l => { const c = l.split('\t'); return [c[0], c[4]]; }));
const yur = new Set(); if (opt('--yurusu')) fs.readFileSync(path.join(D, opt('--yurusu')), 'utf8').split('\n').filter(l => l && l[0] !== '#').forEach(l => yur.add(l.split('\t').slice(0, 2).join('\t')));
let fail = 0;
// ①
const left = [...dh].filter(([, y]) => /[^ァ-ヴー、。！？]/.test(y));
console.log('① 漢字・ほかの字の残る行', left.length); left.slice(0, 5).forEach(([n, y]) => console.log('   ', n, y.slice(0, 50))); if (left.length) fail++;
// ②
const pairs = [];
fs.readFileSync(path.join(D, 'wake1853.tsv'), 'utf8').split('\n').filter(l => l.split('\t')[1] === '読み違い').forEach(l => {
  const why = l.split('\t')[5] || ''; const head = why.split('（')[0];
  head.split('・').forEach(p => { const m = p.match(/^(.+?)→(.+)$/); if (m && /[\u3400-\u9fff々]/.test(m[1])) pairs.push([m[1].trim(), m[2].trim()]); });
});
const uniq = [...new Map(pairs.map(p => [p.join('→'), p])).values()];
let hit2 = 0, miss2 = [];
for (const [n, s] of mei) for (const [ji, yo] of uniq) {
  // 語として出る所だけ（前後が漢字なら別の語の中：最後の「後」・竿燈の「竿」は当てない）
  let at = -1, word = false; while ((at = s.indexOf(ji, at + 1)) >= 0) { const p = s[at - 1] || '', q = s[at + ji.length] || ''; if (!/[\u3400-\u9fff々]/.test(p) && !/[\u3400-\u9fff々]/.test(q)) { word = true; break; } }
  if (!word) continue; hit2++;
  const yk = yo.replace(/[\u3041-\u3096]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60)).replace(/ハ$/, 'ワ');
  const y = dh.get(n) || ''; if (canon(y).includes(canon(yk))) continue;
  if (yur.has(n + '\t' + ji)) continue;
  miss2.push([n, ji, yo, y]);
}
console.log('② 紙 1853 の直しの語', uniq.length, '組・この台本に出る所', hit2, '・読みが入っていない所', miss2.length); miss2.forEach(x => console.log('   ', x[0], x[1] + '→' + x[2], '台本', x[3].slice(0, 60))); if (miss2.length) fail++;
// ③
const dict = JSON.parse(fs.readFileSync(path.join(WT, 'voice-user-dict.json'), 'utf8'));
const dictS = dict.map(e => e.pronunciation);
const RE = {
  A: /ニツ[^ー]/g, B: /(?:ノ|バ|ロ|ブ|ハ|ド|パ|チャ|ジャ)ツク/g, C: /(?<!^)ヘ/g, D: /シー/g,
  E: /(?:ウニャ|ウニュ|ウニョ|マヒョ|マヒャ|カニャ|ダニャ|ジョウキャ|ウキャ|ウキュ|ウキョ|コニャ|ソニャ)/g,
};
const tasu = new Map(); const cnt = {};
for (const [n, y] of dh) for (const k in RE) {
  for (const m of y.matchAll(RE[k])) {
    cnt[k] = (cnt[k] || 0) + 1;
    // 句読点で区切った語のかたまり（前後 4 字まで）を辞書の語の候補にする
    const i = m.index, a = Math.max(0, y.lastIndexOf('、', i) + 1, y.lastIndexOf('。', i) + 1, y.lastIndexOf('！', i) + 1, y.lastIndexOf('？', i) + 1, i - 3);
    const ends = ['、', '。', '！', '？'].map(c => { const j = y.indexOf(c, i); return j < 0 ? y.length : j; });
    const b = Math.min(...ends, i + m[0].length + 3);
    const w = y.slice(a, b);
    const covered = dictS.some(p => p.length >= 3 && w.includes(p) && p.includes(m[0].replace(/[^ァ-ヴー]/g, '').slice(0, 2)));
    if (!covered) { if (!tasu.has(w)) tasu.set(w, { kind: k, names: [] }); tasu.get(w).names.push(n); }
  }
}
console.log('③ 外された形の数', JSON.stringify(cnt), '・辞書に同じ並びの語が無い所', tasu.size);
[...tasu].forEach(([w, o]) => console.log('   ', o.kind, w, o.names.length + '本', o.names.slice(0, 3).join(' ')));
fs.writeFileSync(path.join(D, 'dict-kouho.json'), JSON.stringify([...tasu].map(([w, o]) => ({ w, kind: o.kind, names: o.names })), null, 1));
process.exitCode = fail ? 1 : 0;
