#!/usr/bin/env node
// 枠 四百六十三：標準の助言の文（reports/y1201-w458-std.json）から ⑨幼児 の文を作る。
//   使い方： node tools/w463-yoji-make.js [--out reports/y1202-w463-yoji.json]
//   作り方：ミント型（reports/kuchou-*.md の ⑨幼児）＝言葉は人格の標準の字のまま、音だけ「幼児の音の決まり」で崩す（tools/w463-yoji-yomi.js）。
//           漢字・かたかなは、決まりで読みが変わる時だけひらがなに開き、変わらない麻雀の言葉（聴牌・一向聴・巡目・牌 等）は字のまま残す。
//           助言の頭と終わりの「ばぶ」は、部品を組んだ助言の頭と終わりに一度だけ付く物（⑨の表：「助言の頭を…終わりを…で挟む」）なので、部品の文には付けない。
//   色：枠 四百六十一の言葉（reports/y1202-w461-yoji.json の「何を」の引き出し）を、一文に一つまで・隣の文と同じ語を続けずに、牌の名の前に添える（COLOR の表）。
//   手直し：tools/w463-yoji-over.json（{ "<personaKey>|<scene>|<variant>": "<文>" }）で上書きする。
'use strict';
const fs = require('fs');
const path = require('path');
const Y = require('./w463-yoji-yomi.js');
const ROOT = path.join(__dirname, '..');

const std = JSON.parse(fs.readFileSync(path.join(ROOT, 'reports/y1201-w458-std.json'), 'utf8'));
let over = {}; try { over = JSON.parse(fs.readFileSync(path.join(__dirname, 'w463-yoji-over.json'), 'utf8')); } catch (e) { /* 手直し無し */ }

/* 枠 四百六十一の言葉を添える所：標準の字（幼児の音に崩した後の字）→ 添えた字。fits（attack／defend／both）が場面の攻守に合う物だけ。 */
const COLOR = [
  { from: 'あんじぇんぱい', to: 'おふとんのあんじぇんぱい', word: 'おふとんのあんじぇんぱい', fits: 'defend' },
  { from: '雀頭', to: 'おちゅむのじゃんとー', word: 'おちゅむのじゃんとー', fits: 'both' },
  { from: '両面', to: 'おとなりしゃんのりゃんめん', word: 'おとなりしゃんのりゃんめん', fits: 'attack' },
  { from: '浮いた牌', to: 'まいごのうきはい', word: 'まいごのうきはい', fits: 'both' },
  { from: 'といちゅ', to: 'おしょろいのといちゅ', word: 'おしょろいのといちゅ', fits: 'attack' },
  { from: '字牌', to: 'おまもりのじはい', word: 'おまもりのじはい', fits: 'defend' },
  { from: 'ドラ', to: 'おやちゅのどら', word: 'おやちゅのどら', fits: 'attack' }
];
const COLOR_WHO = ['blunt', 'ichihime', 'french'];               // 子どもらしい色が人物に合う三人（ずんだ・一姫・マダム）の案2だけに添える
const W = require('./w458-check.js');

const out = []; const unknown = new Set(); let lastWord = '';
std.forEach(e => {
  const key = e.personaKey + '|' + e.scene + '|' + e.variant;
  const r = Y.toYoji(e.text); r.unknown.forEach(x => unknown.add(x));
  let t = r.text; let word = '';
  if (COLOR_WHO.indexOf(e.personaKey) >= 0 && e.variant === 2) {
    const side = /攻/.test(e.side) ? 'attack' : 'defend';
    for (const c of COLOR) {
      if (c.fits !== 'both' && c.fits !== side) continue;
      if (c.word === lastWord) continue;
      const i = t.indexOf(c.from); if (i < 0 || t.indexOf(c.from, i + 1) >= 0) continue;   // 一度だけ出る所だけ
      if (t.indexOf(c.to) >= 0) continue;
      const cand = t.slice(0, i) + c.to + t.slice(i + c.from.length);
      if (W.sentences(cand).some(s => W.slen(s) > 40)) continue;                            // 長さの決め（一文40字まで）を越えるなら添えない
      t = cand; word = c.word; break;
    }
  }
  if (over[key]) { t = over[key]; word = over[key + '#word'] || word; }
  lastWord = word || '';
  const o = Object.assign({}, e, { dialect: 'yoji', std: e.text, text: t });
  if (word) o.words461 = [word];
  out.push(o);
});
const a = process.argv.slice(2); const oi = a.indexOf('--out');
const file = path.join(ROOT, oi >= 0 ? a[oi + 1] : 'reports/y1202-w463-yoji.json');
fs.writeFileSync(file, JSON.stringify(out, null, 1));
console.log('幼児の文 ' + out.length + '・枠 四百六十一の言葉を添えた文 ' + out.filter(x => x.words461).length + '・手直し ' + Object.keys(over).filter(k => !/#/.test(k)).length + (unknown.size ? '・読みの無い漢字 ' + [...unknown].join(' ') : ''));
