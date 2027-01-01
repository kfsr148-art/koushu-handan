#!/usr/bin/env node
// kazoeru-1259.js（紙 1259「無駄：入れた次の日に、再起動の後に二重に走った仕事の数を数える」）：読むだけ。
//   列（koushu-state 枝 nidaime の narabi/narabi.json）の kiroku を読み、手放し（ji:'tebanashi'）の一つごとに、
//   その後にその枠を取った行（ji:'toru'）の数と台を数える。取った行が 2 以上（＝手放した後に二重に走った）の枠を出す。
//   使い方：node kazoeru-1259.js [--since <epoch 秒>]   （置き場は kakari.js と同じ：KAKARI_STORE で手元の写し）
//   注：kiroku は新しい 200 行だけ残る（kakari.js の KIROKU_MAX）。次の日に一度読むこと。
'use strict';
const path = require('path'), os = require('os');
const K = require(path.join(process.env.KAKARI_DIR || path.join(os.homedir(), '.claude'), 'kakari.js'));
const a = process.argv.slice(2), i = a.indexOf('--since'), since = i >= 0 ? Number(a[i + 1]) || 0 : 0;
const st = process.env.KAKARI_STORE ? K.dirStore(process.env.KAKARI_STORE) : K.ghStore();
const g = st.get('narabi/narabi.json'), d = g ? JSON.parse(g.text) : { kiroku: [] };
const kr = (d.kiroku || []).filter(k => Number(k.at) >= since).sort((x, y) => x.at - y.at);
const out = [];
kr.forEach((k, n) => {
  if (k.ji !== 'tebanashi') return;
  const next = kr.slice(n + 1), end = next.findIndex(y => y.waku === k.waku && (y.ji === 'sumi' || y.ji === 'tebanashi'));
  const span = end >= 0 ? next.slice(0, end) : next;
  const toru = span.filter(y => y.waku === k.waku && y.ji === 'toru');
  out.push({ waku: k.waku, at: k.at, kara: k.kara, toru: toru.length, dai: toru.map(y => y.by + (y.kami ? ':' + y.kami : '')) });
});
console.log(JSON.stringify({ tebanashi: out.length, nijuu: out.filter(o => o.toru >= 2).length, list: out }));
