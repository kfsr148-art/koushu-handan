// w620-screen.js -- 試し用の作り画面（雀魂の手牌と同じ並びで、組の牌の見本から PNG を組む）。scratchpad/jobs/w591-e2e.js の同じ手を写した。
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; })();
function png(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t, 'latin1'), d]); const c = Buffer.alloc(4); c.writeUInt32BE(CRC(td)); return Buffer.concat([len, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function drawTpl(buf, W, tpl, x0, y0, tw, th, inner) {   // 24x32 の RGB（見本）を双一次で tw x th に広げて置く。inner＝見本の縁の一画素（暗い縁）を落として中だけを広げる
  const sw = 24, sh = 32, a0 = inner ? 1 : 0, b0 = inner ? 1 : 0, aw = inner ? sw - 2 : sw, bh = inner ? sh - 1 : sh;
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
    const fx = a0 + Math.max(0, Math.min(aw - 1, (x + 0.5) * aw / tw - 0.5)), fy = b0 + Math.max(0, Math.min(bh - 1, (y + 0.5) * bh / th - 0.5));
    const ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy, jx = Math.min(a0 + aw - 1, ix + 1), jy = Math.min(b0 + bh - 1, iy + 1);
    const o = ((y0 + y) * W + (x0 + x)) * 3;
    for (let c = 0; c < 3; c++) { const p = (a, b) => tpl[(b * sw + a) * 3 + c]; buf[o + c] = Math.round(p(ix, iy) * (1 - ax) * (1 - ay) + p(jx, iy) * ax * (1 - ay) + p(ix, jy) * (1 - ax) * ay + p(jx, jy) * ax * ay); }
  }
}
// 手の見本。attack＝今までの手（既定）。defend＝受け口の記録で守りと判じられた手（下の注釈）
// （国士の種数は 7 種で 10 種に届かず・九種九牌でもない。向聴 3 以上は幅の関門を置かないので、攻めへ格上げされない）。
// 本当に defend になるかは雲の試し（受け口の記録の「判定：」）で確かめる。
const HANDS = {
  attack: ['m2', 'm3', 'm4', 'p3', 'p4', 'p6', 's5', 's6', 's7', 'E', 'E', 'N', 'P'],
  defend: ['m1', 'm2', 'm6', 'm9', 's1', 's3', 's4', 's6', 's7', 's8', 'E', 'W', 'P']   // 枠 651：受け口の記録（11-29）で判定：defend だった手。初めの案 m1 m4 m8 p2 p5 p9 s3 s7 s9 E S W P は雲で attack になった
};
function makeScreen(kitDir, opts) {
  opts = opts || {};
  const want = Array.isArray(opts.hand) ? opts.hand : (HANDS[opts.kind || 'attack'] || HANDS.attack);
  const set = path.join(kitDir, 'sets', 'jantama');
  const kumi = JSON.parse(fs.readFileSync(path.join(set, 'kumi.json'), 'utf8'));
  const tpl = JSON.parse(fs.readFileSync(path.join(set, kumi.tiles), 'utf8'));
  let dtpl = {}; try { dtpl = JSON.parse(fs.readFileSync(path.join(set, kumi.dora_tiles), 'utf8')); } catch (e) { }
  const W = (kumi.frame && kumi.frame.width) || 1760, A = (kumi.frame && kumi.frame.aspect) || 2.167, H = Math.round(W / A);
  const buf = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) { buf[i * 3] = 28; buf[i * 3 + 1] = 66; buf[i * 3 + 2] = 48; }   // 卓の緑
  // 13枚目は白い割合の関門（check.last）を通るよう、見本の中で最も白い P（白）を置く
  const hand = want.filter(k => tpl[k]);
  const ck = kumi.check || {}, wh = ck.white || kumi.hand, la = ck.last;
  const xa = wh.x1 * W, xb = la ? la.x2 * W : wh.x2 * W, pitch = (xb - xa) / 13;
  const ya = Math.round(wh.y1 * H), yb = Math.round(wh.y2 * H);
  // 枠 655（651 の未了の元）：前は牌の間に卓の緑 2 画素を空け、見本の暗い縁（字牌の左の列は明るさ 90 前後）も広げて置いていたので、
  // 本体の手牌の列さがし（ssAutoBand：明るい塊の隙間は縮めた絵で gap+1 画素まで埋める）が列を一本に繋げられず、
  // 台形の補正が無いまま既定の枠（SS_DEFAULT_CALIB＝画面全体の割合）を手牌の帯の絵に当てて切り、読みが崩れていた（雲の記録：置いた m2 m3 m4 p3 p4 p6 s5 s6 s7 E E N P →
  // 読み m2 s3 P m4 s2 p1 p4 s9 s5r s5 s6 s6 s7・ドラなし）。牌を隙間なく並べ、見本の縁の一画素を落として置く（本物の雀魂は牌の白い面が続いている）。
  hand.forEach((k, i) => { const x0 = Math.round(xa + i * pitch), x1 = Math.round(xa + (i + 1) * pitch); drawTpl(buf, W, tpl[k], x0, ya, x1 - x0, yb - ya, !opts.edge); });
  const dk = dtpl.p4 ? 'p4' : Object.keys(dtpl)[0] || 'p4', dsrc = dtpl[dk] || tpl[dk];
  const d = kumi.dora, dx0 = Math.round(d.x1 * W) + 4, dx1 = Math.round(d.x2 * W) - 4, dy0 = Math.round(d.y1 * H) + 4, dy1 = Math.round(d.y2 * H) - 4;
  drawTpl(buf, W, dsrc, dx0, dy0, dx1 - dx0, dy1 - dy0);
  // 枠 685：opts.brightAbove＝手牌の上の卓（受け口が明るさを測る 0.184〜0.713 × 0.790〜0.835）を白く塗り、「雀魂の局の画面でない」と見なされる画面にする
  if (opts.brightAbove) { for (let y = Math.floor(0.790 * H); y < Math.ceil(0.835 * H); y++) for (let x = Math.floor(0.184 * W); x < Math.ceil(0.713 * W); x++) { const i = (y * W + x) * 3; buf[i] = buf[i + 1] = buf[i + 2] = 235; } }
  const b = png(W, H, buf);
  return { png: b, hand, dora: dk, size: W + 'x' + H, bytes: b.length };
}

module.exports = { makeScreen, HANDS };
