// qr-text.js -- 黒い窓に QR を出す（半ブロック文字）。QR の作りは同じ lib/qrcode.js（MIT・出典は qrcode-LICENSE.txt）。外へは何も送らない。
'use strict';
const qrcode = require('./qrcode.js');
function matrix(text) {
  const q = qrcode(0, 'M'); q.addData(String(text)); q.make();
  const n = q.getModuleCount(), m = [];
  for (let r = 0; r < n; r++) { m.push([]); for (let c = 0; c < n; c++) m[r].push(q.isDark(r, c)); }
  return m;
}
// 黒い窓（明るい字）の上で読めるよう、「明るい＝QR の白地」「抜き＝黒い所」で描く。静かな余白は4つ。
function render(text) {
  const m = matrix(text), n = m.length, Q = 4, N = n + Q * 2;
  const dark = (r, c) => r >= Q && c >= Q && r < Q + n && c < Q + n && m[r - Q][c - Q];
  const lines = [];
  for (let r = 0; r < N; r += 2) {
    let s = '';
    for (let c = 0; c < N; c++) {
      const top = !dark(r, c), bot = r + 1 < N ? !dark(r + 1, c) : true;   // true＝白地（明るく塗る）
      s += top && bot ? '█' : top ? '▀' : bot ? '▄' : ' ';
    }
    lines.push(s);
  }
  return lines.join('\n');
}
module.exports = { matrix, render };
