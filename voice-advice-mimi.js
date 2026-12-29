#!/usr/bin/env node
/* voice-advice-mimi.js — 助言の「耳打ち」（枠 1126・紙 1825）の声の台本
   ＊元は w1825-mimi/tooru.tsv（通った 1,089 行）。tmpl（［牌］を {cut}／{keep} にした字）を本体の advWSegs（parts/koushu-handan/40-advice-text.js.part:2435）と
     同じ切り方で割り、字の片は advy-<advHash(片)>（advDialVoice と同じ印）、句読点だけの片は声なし、牌は今の牌の声 advt-<符号>（37 本・作らない）。
   ＊読みは表の kana（w1813 で読みを直したかな）を同じ所で割った片を、voice-advice-persona.js の say() に通した物。同じ字は一本にまとめる。
   ＊使い方  node voice-advice-mimi.js            … 本数・字数・見込みの大きさを出す
             node voice-advice-mimi.js --names    … 声の名を一行ずつ
             node voice-advice-mimi.js --write    … voice-plan/w1825-add.json（名→字）と voice-plan/w1825-add.txt（名.wav.wav<TAB>読み）を書く
             node voice-advice-mimi.js --check    … 割った片を牌でつなぎ直すと字に戻るか・同じ字に二つの読みが無いか・書いた二つが今の表と同じか（違えば終了 1） */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = __dirname;
function advHash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ('00000000' + h.toString(16)).slice(-8); }   // 本体 40:1447 と同じ
const advDialVoice = t => 'advy-' + advHash(t);
const NUMK = ['イー', 'リャン', 'サン', 'スー', 'ウー', 'ロー', 'チー', 'パー', 'キュー'], SUITK = { m: 'マン', p: 'ピン', s: 'ソー' };
const HONK = { E: ['トン'], S: ['ナン'], W: ['シャー'], N: ['ペー'], P: ['ハク'], F: ['ハツ'], C: ['チュン'] };
function tileKana(cd) { if (HONK[cd]) { return HONK[cd]; } const n = +cd.charAt(1) - 1, s = SUITK[cd.charAt(0)]; const a = [NUMK[n] + s]; if (cd.charAt(0) === 'm') { a.push(NUMK[n] + 'ワン'); } if (n === 5) { a.push('ロク' + s); } if (n === 8) { a.push('キュウ' + s); } if (n === 3) { a.push('ヨン' + s); } return a; }
const CODE = { '東': 'E', '南': 'S', '西': 'W', '北': 'N', '白': 'P', '發': 'F', '中': 'C' }, KAN = '一二三四五六七八九', SUIT = { '萬': 'm', '筒': 'p', '索': 's' };
const code = nm => CODE[nm] || (SUIT[nm.charAt(1)] + (KAN.indexOf(nm.charAt(0)) + 1));
/* かなを牌の所で前と後に割る。字の前の片・後の片と端の字が合う所が一つだけの時に割る（無い・二つ以上は null） */
function splitKana(kana, pre, post, cd) {
  const hits = [];
  tileKana(cd).forEach(k => { let i = -1; while ((i = kana.indexOf(k, i + 1)) >= 0) { const a = kana.slice(0, i), b = kana.slice(i + k.length); if ((!pre ? a === '' : (a !== '' && a.slice(-1) === pre.slice(-1))) && (!post ? b === '' : (b !== '' && b.charAt(0) === post.charAt(0)))) { hits.push([a, b]); } } });
  return hits.length === 1 ? hits[0] : null;
}
const SLOT = /(\{(?:n|m|turn|cut|yomi|lab|lab2|keep)\})/;
function rows() {
  const L = fs.readFileSync(path.join(ROOT, 'w1825-mimi', 'tooru.tsv'), 'utf8').split(/\r?\n/).filter(Boolean), h = L.shift().split('\t');
  return L.map(l => { const c = l.split('\t'), o = {}; h.forEach((k, i) => { o[k] = c[i]; }); return o; });
}
/* 一行 → 片の並び [{t, v, say}]（v：advy-…／advt-…／''） */
function segs(r) {
  const P = require('./voice-advice-persona.js');
  const nm = (r.text.match(/［([^］]*)］/) || [])[1], cd = code(nm), parts = r.tmpl.split(SLOT).filter(Boolean);
  const si = parts.findIndex(p => SLOT.test(p)), pre = si > 0 ? parts.slice(0, si).join('') : '', post = parts.slice(si + 1).join('');
  const kk = splitKana(r.kana, pre, post, cd);
  if (!kk) { return null; }
  const out = [];
  parts.forEach(p => {
    if (SLOT.test(p)) { out.push({ t: nm, v: 'advt-' + cd }); return; }
    const k = p === pre ? kk[0] : kk[1];
    out.push({ t: p, v: /[^\s、。！？「」『』（）…・ー,.!?]/.test(p) ? advDialVoice(p) : '', say: P.say(k), half: p === pre ? 'mae' : 'ato' });
  });
  return out;
}
function entries() {   // Map 名 → { text, say, half, rows }
  const m = new Map(), err = [];
  rows().forEach(r => {
    const s = segs(r), id = r.dial + '-' + r.scene + '-' + r.persona + '-' + r.no;
    if (!s) { err.push(id + ' かなを牌の所で割れない'); return; }
    if (s.map(x => x.t).join('') !== r.text.replace(/［([^］]*)］/, '$1')) { err.push(id + ' つなぎ直すと字に戻らない'); }
    s.forEach(x => { if (!x.v || /^advt-/.test(x.v)) { return; } const e = m.get(x.v); if (!e) { m.set(x.v, { text: x.t, say: x.say, half: x.half, rows: [id] }); return; } if (e.text !== x.t) { err.push(x.v + ' 印がぶつかる'); } if (e.say !== x.say) { err.push(x.v + ' 同じ字に二つの読み（' + e.rows[0] + '／' + id + '）'); } e.rows.push(id); });
  });
  return { m, err };
}
module.exports = { entries, segs, rows, advDialVoice };
if (require.main === module) {
  const { m, err } = entries(), names = [...m.keys()].sort();
  if (process.argv.includes('--names')) { names.forEach(n => console.log(n)); process.exit(0); }
  const jo = {}; names.forEach(n => { jo[n] = m.get(n).text; });
  const jtxt = JSON.stringify(jo), ttxt = '# 耳打ちの声の台本（紙 1825）。voice-advice-mimi.js --write が作る。手で書き換えない。名<TAB>読み（say() を通した物）\n' + names.map(n => n + '.wav.wav\t' + m.get(n).say).join('\n') + '\n';
  const jp = path.join(ROOT, 'voice-plan', 'w1825-add.json'), tp = path.join(ROOT, 'voice-plan', 'w1825-add.txt');
  let ch = 0, mae = 0; m.forEach(v => { ch += v.text.length; if (v.half === 'mae') { mae++; } });
  console.log('行 ' + rows().length + '／声の名 ' + m.size + ' 本（前半 ' + mae + '・後半 ' + (m.size - mae) + '）・' + ch + ' 字／見込み ' + ((m.size * 5057 + 374 * ch) / 1048576).toFixed(1) + 'MB（w1813 の式）／食い違い ' + err.length);
  err.slice(0, 20).forEach(e => console.log('  ' + e));
  if (process.argv.includes('--write')) { fs.writeFileSync(jp, jtxt); fs.writeFileSync(tp, ttxt); console.log('→ voice-plan/w1825-add.json・w1825-add.txt'); }
  if (process.argv.includes('--check')) { const same = fs.existsSync(jp) && fs.readFileSync(jp, 'utf8') === jtxt && fs.existsSync(tp) && fs.readFileSync(tp, 'utf8') === ttxt; console.log(same ? '台本は今の表と同じ' : '台本が今の表と違う'); process.exit(same && !err.length ? 0 : 1); }
  process.exit(err.length ? 1 : 0);
}
