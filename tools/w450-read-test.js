// w450-read-test.js -- 雀魂の途中の画面一枚から、何がどこまで読めるかを数える台（枠 四百五十・棚 #58 の一段目）
//   本体（koushu-handan.html）は触らない・読まない。牌の見比べは本体の ssNormFeat / ssFeatShape / ssShapeDist の写し。
//   外の部品（npm）は使わない。PNG は node の zlib で解く。JPEG は解けない（その時はそう言う）。
//
//   node tools/w450-read-test.js <画面の置き場>             … 置き場の *.png と <同じ名>.truth.json を突き合わせ、項目ごとの当たりを出す
//   node tools/w450-read-test.js <画面の置き場> --json      … 同じ結果を JSON でも出す
//   node tools/w450-read-test.js --selftest                 … 牌の見比べの写しが動くかを、集めてある手牌の列（samples＋labels.txt）で確かめる
//   node tools/w450-read-test.js --capture <出し先の置き場> … 映した窓（AirPlay Video Stream）の中身を一枚 PNG で残す（リポジトリの外へ）
//   node tools/w450-read-test.js --truth-sample             … 正解の書き方の見本を出す
//
//   まだ作っていない読み手は「未実装」と出す（数を作らない）。
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), cp = require('child_process'), os = require('os');
const EXTRA = path.join(process.env.LOCALAPPDATA || '', 'uxplay-extra');
const TW = 24, TH = 32, SHIFT = 2, CHROMA_W = 0.5;      // 本体の SS_TPL_W / SS_TPL_H / SS_SHIFT / SS_CHROMA_W と同じ値
const HAND_FAR = 36, DORA_FAR = 24, DORA_MARGIN = 1.3;   // 本体の線（手牌の撮り直しの線 36・SS_DORA_FAR・SS_DORA_MARGIN）
const ASPECT = 2.167;                                    // 横向きの iPhone の絵（watch-start.ps1 と同じ）
const SEATS = ['self', 'right', 'across', 'left'];       // 自分・下家（右）・対面・上家（左）
const SEAT_JA = { self: '自分', right: '下家', across: '対面', left: '上家' };

// ---------- PNG を解く（8bit・飛び越しなし） ----------
function readPng(file) {
  const b = fs.readFileSync(file);
  if (b.length < 8 || b.readUInt32BE(0) !== 0x89504e47) throw new Error('PNG でない');
  let p = 8, W = 0, H = 0, depth = 0, ct = 0, lace = 0, pal = null; const idat = [];
  while (p + 8 <= b.length) {
    const len = b.readUInt32BE(p), type = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { W = d.readUInt32BE(0); H = d.readUInt32BE(4); depth = d[8]; ct = d[9]; lace = d[12]; }
    else if (type === 'PLTE') pal = d;
    else if (type === 'IDAT') idat.push(d);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  if (depth !== 8 || lace !== 0) throw new Error('この PNG の形は解けない（深さ ' + depth + '・飛び越し ' + lace + '）');
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct];
  if (!ch) throw new Error('この PNG の色の形は解けない（' + ct + '）');
  const raw = zlib.inflateSync(Buffer.concat(idat)), st = W * ch, out = Buffer.alloc(W * H * 3), cur = Buffer.alloc(st); let prev = Buffer.alloc(st);
  for (let y = 0; y < H; y++) {
    const f = raw[y * (st + 1)], o = y * (st + 1) + 1;
    for (let i = 0; i < st; i++) {
      const a = i >= ch ? cur[i - ch] : 0, u = prev[i], c = i >= ch ? prev[i - ch] : 0; let v = raw[o + i];
      if (f === 1) v += a; else if (f === 2) v += u; else if (f === 3) v += (a + u) >> 1;
      else if (f === 4) { const q = a + u - c, pa = Math.abs(q - a), pb = Math.abs(q - u), pc = Math.abs(q - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? u : c); }
      cur[i] = v & 255;
    }
    for (let x = 0; x < W; x++) {
      const q = (y * W + x) * 3, s = x * ch;
      if (ct === 2 || ct === 6) { out[q] = cur[s]; out[q + 1] = cur[s + 1]; out[q + 2] = cur[s + 2]; }
      else if (ct === 3) { const k = cur[s] * 3; out[q] = pal[k]; out[q + 1] = pal[k + 1]; out[q + 2] = pal[k + 2]; }
      else { out[q] = out[q + 1] = out[q + 2] = cur[s]; }
    }
    cur.copy(prev);
  }
  return { w: W, h: H, d: out };
}

// ---------- 絵の一部を取る ----------
// 矩形を w×h に縮めた RGB の並び（本体の ssTileFeature の代わり。面で平均を取る）
function feature(img, r, w, h) {
  const out = new Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = r.sx + r.sw * x / w, x1 = r.sx + r.sw * (x + 1) / w, y0 = r.sy + r.sh * y / h, y1 = r.sy + r.sh * (y + 1) / h;
    let s0 = 0, s1 = 0, s2 = 0, k = 0;
    for (let yy = Math.floor(y0); yy < Math.max(Math.floor(y0) + 1, Math.ceil(y1)); yy++) for (let xx = Math.floor(x0); xx < Math.max(Math.floor(x0) + 1, Math.ceil(x1)); xx++) {
      const cx = Math.min(img.w - 1, Math.max(0, xx)), cy = Math.min(img.h - 1, Math.max(0, yy)), q = (cy * img.w + cx) * 3;
      s0 += img.d[q]; s1 += img.d[q + 1]; s2 += img.d[q + 2]; k++;
    }
    const o = (y * w + x) * 3; out[o] = s0 / k; out[o + 1] = s1 / k; out[o + 2] = s2 / k;
  }
  return out;
}
// 絵の中の iPhone の画面の所（窓に黒い帯があっても真ん中に入る前提。watch-start.ps1 と同じ）
function content(img) { const cw = Math.min(img.w, img.h * ASPECT), ch = cw / ASPECT; return { ox: (img.w - cw) / 2, oy: (img.h - ch) / 2, cw, ch }; }
function part(img, c, x0, y0, x1, y1) { return { sx: Math.round(c.ox + c.cw * x0), sy: Math.round(c.oy + c.ch * y0), sw: Math.round(c.cw * (x1 - x0)), sh: Math.round(c.ch * (y1 - y0)) }; }
// 白い牌らしい点（明るくて色味が薄い）の割合
function paleRate(img, r, lum, sat) {
  let n = 0, k = 0;
  for (let y = r.sy; y < r.sy + r.sh; y++) for (let x = r.sx; x < r.sx + r.sw; x++) {
    if (x < 0 || y < 0 || x >= img.w || y >= img.h) continue;
    const q = (y * img.w + x) * 3, R = img.d[q], G = img.d[q + 1], B = img.d[q + 2]; k++;
    if ((R + G + B) / 3 > lum && Math.max(R, G, B) - Math.min(R, G, B) < sat) n++;
  }
  return k ? n / k : 0;
}

// ---------- 牌の見比べ（本体の写し） ----------
function otsu(hist, total) {
  let sum = 0, i; for (i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = -1, th = 128;
  for (i = 0; i < 256; i++) { wB += hist[i]; if (!wB) continue; const wF = total - wB; if (!wF) break; sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > best) { best = v; th = i; } }
  return th;
}
function normFeat(f) {
  const W = TW, H = TH, n = W * H; let i, x, y, c;
  if (!f || f.length !== n * 3) return f;
  const L = new Array(n), hist = new Array(256).fill(0), wh = new Uint8Array(n);
  for (i = 0; i < n; i++) { L[i] = 0.299 * f[i * 3] + 0.587 * f[i * 3 + 1] + 0.114 * f[i * 3 + 2]; hist[Math.max(0, Math.min(255, Math.round(L[i])))]++; }
  const T = otsu(hist, n);
  for (i = 0; i < n; i++) { const mx = Math.max(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]), mn = Math.min(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]); wh[i] = (L[i] >= T && mx - mn <= 60) ? 1 : 0; }
  let x0 = 0, x1 = W - 1, y0 = 0, y1 = H - 1;
  const colOk = xx => { let s = 0; for (let yy = 0; yy < H; yy++) s += wh[yy * W + xx]; return s >= H * 0.3; };
  const rowOk = yy => { let s = 0; for (let xx = 0; xx < W; xx++) s += wh[yy * W + xx]; return s >= W * 0.3; };
  while (x0 < W - 1 && !colOk(x0)) x0++; while (x1 > 0 && !colOk(x1)) x1--; while (y0 < H - 1 && !rowOk(y0)) y0++; while (y1 > 0 && !rowOk(y1)) y1--;
  if (x1 - x0 + 1 < W * 0.5 || y1 - y0 + 1 < H * 0.5) { x0 = 0; x1 = W - 1; y0 = 0; y1 = H - 1; }
  const g = new Array(n * 3), sx = (x1 - x0) / Math.max(1, W - 1), sy = (y1 - y0) / Math.max(1, H - 1);
  for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
    const fx = x0 + x * sx, fy = y0 + y * sy, ix = Math.floor(fx), iy = Math.floor(fy), ix2 = Math.min(W - 1, ix + 1), iy2 = Math.min(H - 1, iy + 1), ax = fx - ix, ay = fy - iy;
    for (c = 0; c < 3; c++) g[(y * W + x) * 3 + c] = (f[(iy * W + ix) * 3 + c] * (1 - ax) + f[(iy * W + ix2) * 3 + c] * ax) * (1 - ay) + (f[(iy2 * W + ix) * 3 + c] * (1 - ax) + f[(iy2 * W + ix2) * 3 + c] * ax) * ay;
  }
  const pct = (arr, p) => { const s = arr.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
  const gain = [];
  for (c = 0; c < 3; c++) { const chn = []; for (i = 0; i < n; i++) chn.push(g[i * 3 + c]); gain.push(255 / Math.max(16, pct(chn, 0.95))); }
  const L2 = []; for (i = 0; i < n; i++) L2.push(0.299 * g[i * 3] * gain[0] + 0.587 * g[i * 3 + 1] * gain[1] + 0.114 * g[i * 3 + 2] * gain[2]);
  const lo = Math.min(100, pct(L2, 0.03)), out = new Array(n * 3);
  for (i = 0; i < n; i++) for (c = 0; c < 3; c++) { const v = (g[i * 3 + c] * gain[c] - lo) / (255 - lo) * 255; out[i * 3 + c] = v < 0 ? 0 : (v > 255 ? 255 : v); }
  const bl = new Array(n * 3);
  for (y = 0; y < H; y++) for (x = 0; x < W; x++) for (c = 0; c < 3; c++) {
    let s = 0, k = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; s += out[(yy * W + xx) * 3 + c]; k++; }
    bl[(y * W + x) * 3 + c] = s / k;
  }
  return bl;
}
function featShape(f) {
  const n = TW * TH; if (!f || f.length !== n * 3) return null;
  const L = new Float32Array(n), a = new Float32Array(n), b = new Float32Array(n), mag = [];
  for (let i = 0; i < n; i++) { const r = f[i * 3], g = f[i * 3 + 1], bb = f[i * 3 + 2], l = 0.299 * r + 0.587 * g + 0.114 * bb; L[i] = l; a[i] = r - l; b[i] = bb - l; mag.push(Math.sqrt(a[i] * a[i] + b[i] * b[i])); }
  mag.sort((x, y) => x - y);
  const m = mag[Math.floor(n * 0.95)];
  if (m > 12) { const k = 60 / m; for (let i = 0; i < n; i++) { a[i] *= k; b[i] *= k; } }
  return { L, a, b };
}
function shapeDist(A, B) {
  let best = Infinity;
  for (let dy = -SHIFT; dy <= SHIFT; dy++) for (let dx = -SHIFT; dx <= SHIFT; dx++) {
    let s = 0, k = 0; const ya = Math.max(0, dy), yb = Math.min(TH, TH + dy), xa = Math.max(0, dx), xb = Math.min(TW, TW + dx);
    for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) { const ia = y * TW + x, ib = (y - dy) * TW + (x - dx), e = A.L[ia] - B.L[ib], ea = A.a[ia] - B.a[ib], eb = A.b[ia] - B.b[ib]; s += e * e + CHROMA_W * (ea * ea + eb * eb); k++; }
    if (k) { const d = s / k; if (d < best) best = d; }
  }
  return best;
}
function rankTile(feat, tpl) { return Object.keys(tpl).map(k => ({ key: k, dist: shapeDist(feat, tpl[k]) })).sort((x, y) => x.dist - y.dist); }
const base = k => (k && k.length === 3) ? k.slice(0, 2) : k;
function loadTpl(name) {
  const f = path.join(EXTRA, name); if (!fs.existsSync(f)) return null;
  const raw = JSON.parse(fs.readFileSync(f, 'utf8')), o = {};
  for (const k of Object.keys(raw)) if (raw[k].length === TW * TH * 3) o[k] = featShape(normFeat(raw[k]));
  return o;
}
const TPL = { hand: null, dora: null, loaded: false };
function tpl() { if (!TPL.loaded) { TPL.hand = loadTpl('templates-mirror.json'); TPL.dora = loadTpl('dora-templates.json'); TPL.loaded = true; } return TPL; }

// ---------- 読み手 ----------
// 返す値：読めた値／null＝読めなかった／undefined＝未実装
const UNBUILT = undefined;
// 自分の手牌：配牌の時と同じ左の13枚の所を13等分して見比べる（白い面が無い所は「牌なし」として飛ばす。鳴いた後・ツモ牌は見ない）
function readHandAt(img, r) {
  const t = tpl().hand; if (!t) return null;
  const out = [];
  for (let i = 0; i < 13; i++) {
    const cell = { sx: r.sx + r.sw * i / 13, sy: r.sy, sw: r.sw / 13, sh: r.sh };
    if (paleRate(img, { sx: Math.round(cell.sx), sy: Math.round(cell.sy), sw: Math.round(cell.sw), sh: Math.round(cell.sh) }, 165, 60) < 0.35) continue;
    const rank = rankTile(featShape(normFeat(feature(img, cell, TW, TH))), t);
    out.push(Math.sqrt(rank[0].dist) > HAND_FAR ? '?' : rank[0].key);
  }
  return out;
}
function readHand(img) { const c = content(img); return readHandAt(img, part(img, c, 0.184, 0.855, 0.713, 0.995)); }
// ドラ表示牌（一枚目だけ）：左上の所から白い面を一つ切り出して見比べる（本体の ssDoraFace・ssReadDora と dora-reader.js の写し）
function readDora(img) {
  const T = tpl(); if (!T.hand) return null;
  const c = content(img), r = part(img, c, 0.078, 0.062, 0.108, 0.147), W = r.sw, H = r.sh, N = W * H;
  if (W < 8 || H < 8) return null;
  const m = new Uint8Array(N), lab = new Uint8Array(N); let best = null;
  for (let i = 0; i < N; i++) { const x = r.sx + i % W, y = r.sy + Math.floor(i / W), q = (y * img.w + x) * 3, R = img.d[q], G = img.d[q + 1], B = img.d[q + 2]; m[i] = (0.299 * R + 0.587 * G + 0.114 * B >= 140 && Math.max(R, G, B) - Math.min(R, G, B) <= 60) ? 1 : 0; }
  for (let p0 = 0; p0 < N; p0++) {
    if (!m[p0] || lab[p0]) continue;
    let x0 = W, x1 = -1, y0 = H, y1 = -1, cnt = 0; const stack = [p0]; lab[p0] = 1;
    while (stack.length) {
      const p = stack.pop(), px = p % W, py = (p - px) / W; cnt++;
      if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
      if (px > 0 && m[p - 1] && !lab[p - 1]) { lab[p - 1] = 1; stack.push(p - 1); }
      if (px < W - 1 && m[p + 1] && !lab[p + 1]) { lab[p + 1] = 1; stack.push(p + 1); }
      if (py > 0 && m[p - W] && !lab[p - W]) { lab[p - W] = 1; stack.push(p - W); }
      if (py < H - 1 && m[p + W] && !lab[p + W]) { lab[p + W] = 1; stack.push(p + W); }
    }
    if (!best || cnt > best.cnt) best = { sx: x0, sy: y0, sw: x1 - x0 + 1, sh: y1 - y0 + 1, cnt };
  }
  if (!best || best.sw < W * 0.45 || best.sh < H * 0.45) return null;
  const asp = best.sw / best.sh; if (asp < 0.5 || asp > 0.85) return null;
  const feat = featShape(normFeat(feature(img, { sx: r.sx + best.sx, sy: r.sy + best.sy, sw: best.sw, sh: best.sh }, TW, TH))), bestD = {};
  for (const set of [T.hand, T.dora]) if (set) for (const x of rankTile(feat, set)) { const k = base(x.key); if (bestD[k] === undefined || x.dist < bestD[k]) bestD[k] = x.dist; }
  const all = Object.keys(bestD).sort((a, b) => bestD[a] - bestD[b]), d0 = Math.sqrt(bestD[all[0]]), d1 = all.length > 1 ? Math.sqrt(bestD[all[1]]) : Infinity;
  if (d0 > DORA_FAR || d1 < d0 * DORA_MARGIN) return null;
  return all[0];
}
// 自分の捨て牌が0枚か：捨て牌の所の白い牌らしい点の割合（watch-start.ps1 の線 0.006 と同じ）
function readOwnRiverEmpty(img) { const c = content(img); return paleRate(img, part(img, c, 0.415, 0.525, 0.590, 0.695), 175, 40) <= 0.006; }

// 項目の一覧。read が無い物は未実装。kind：tiles＝牌の並び／melds＝鳴きの組／値＝そのまま比べる
const ITEMS = [];
const add = (id, name, kind, truth, read) => ITEMS.push({ id, name, kind, truth, read });
add('hand', '自分の手牌（左から・ツモ牌は除く）', 'tiles', t => t.hand, readHand);
add('dora1', 'ドラ表示牌（一枚目）', 'value', t => t.dora && base(t.dora[0]), readDora);
add('ownRiverEmpty', '自分の捨て牌が0枚か（局の始まりの合図）', 'value', t => t.discards && t.discards.self ? t.discards.self.length === 0 : undefined, readOwnRiverEmpty);
for (const s of SEATS) add('discardCount.' + s, SEAT_JA[s] + 'の捨て牌の枚数' + (s === 'self' ? '（＝巡目）' : ''), 'value', t => t.discards && t.discards[s] ? t.discards[s].length : undefined, UNBUILT);
for (const s of SEATS) add('discards.' + s, SEAT_JA[s] + 'の捨て牌の並び', 'tiles', t => t.discards && t.discards[s], UNBUILT);
for (const s of SEATS) add('melds.' + s, SEAT_JA[s] + 'の鳴き（種類と牌）', 'melds', t => t.melds && t.melds[s], UNBUILT);
for (const s of SEATS) add('riichi.' + s, SEAT_JA[s] + 'のリーチ（棒・横向きの牌）', 'value', t => t.riichi ? !!t.riichi[s] : undefined, UNBUILT);
for (const s of SEATS) add('riichiAt.' + s, SEAT_JA[s] + 'のリーチ宣言牌の位置（何枚目）', 'value', t => t.riichiAt ? t.riichiAt[s] : undefined, UNBUILT);
for (const s of SEATS) add('scores.' + s, SEAT_JA[s] + 'の点数', 'value', t => t.scores ? t.scores[s] : undefined, UNBUILT);
add('dealer', '親（誰が東か）', 'value', t => t.dealer, UNBUILT);
add('round.wind', '場（東・南・西）', 'value', t => t.round && t.round.wind, UNBUILT);
add('round.num', '局（1〜4）', 'value', t => t.round && t.round.num, UNBUILT);
add('round.honba', '本場', 'value', t => t.round && t.round.honba, UNBUILT);
add('round.kyotaku', '供託のリーチ棒の本数', 'value', t => t.round && t.round.kyotaku, UNBUILT);
add('wallLeft', '残りの牌の数', 'value', t => t.wallLeft, UNBUILT);
add('doraAll', 'ドラ表示牌（槓ドラも含む全部）', 'tiles', t => t.dora && t.dora.map(base), UNBUILT);

const TRUTH_SAMPLE = {
  _note: '牌の名は本体と同じ：m1〜m9・p1〜p9・s1〜s9・赤は m5r p5r s5r・字牌は E S W N（東南西北）P F C（白發中）。席は self＝自分・right＝下家・across＝対面・left＝上家。分からない欄は書かない（数えない）。',
  round: { wind: 'E', num: 2, honba: 1, kyotaku: 0 }, wallLeft: 38, dealer: 'right',
  scores: { self: 25000, right: 31000, across: 22000, left: 22000 },
  dora: ['p7'], hand: ['m2', 'm3', 'm4', 'p5r', 'p6', 'p7', 's2', 's2', 's6', 's7', 'E', 'E', 'E'],
  discards: { self: ['N', 'm9', 'p1', 's9'], right: ['W', 'S', 'm1', 'p9', 's8'], across: ['m9', 'C', 'p2', 's1'], left: ['P', 'N', 's9', 'm1'] },
  riichi: { self: false, right: true, across: false, left: false }, riichiAt: { right: 5 },
  melds: { self: [], right: [], across: [{ type: 'pon', tiles: ['F', 'F', 'F'] }], left: [{ type: 'chi', tiles: ['m3', 'm4', 'm5'] }] }
};

// ---------- 突き合わせ ----------
const meldKey = m => (m.type || '?') + ':' + (m.tiles || []).map(base).slice().sort().join(',');
function compare(kind, want, got) {
  if (kind === 'tiles') { const n = Math.max(want.length, got.length); let ok = 0; for (let i = 0; i < n; i++) if (want[i] !== undefined && got[i] === want[i]) ok++; return { all: ok === n, unitOk: ok, unitN: n }; }
  if (kind === 'melds') { const a = want.map(meldKey), b = got.map(meldKey); let ok = 0; const rest = b.slice(); for (const k of a) { const i = rest.indexOf(k); if (i >= 0) { ok++; rest.splice(i, 1); } } const n = Math.max(a.length, b.length); return { all: ok === n, unitOk: ok, unitN: n }; }
  return { all: want === got, unitOk: want === got ? 1 : 0, unitN: 1 };
}
const pct = (a, b) => b ? (Math.round(a / b * 1000) / 10) + '%' : '—';
function runFolder(dir, asJson) {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) { console.log('置き場が無い：' + dir); process.exit(2); }
  const all = fs.readdirSync(dir), pngs = all.filter(f => /\.png$/i.test(f)).sort(), other = all.filter(f => /\.(jpe?g|heic|webp|bmp)$/i.test(f));
  const T = tpl();
  console.log('置き場：' + path.resolve(dir));
  console.log('画面：PNG ' + pngs.length + ' 枚' + (other.length ? '／読めない形の絵 ' + other.length + ' 枚（この台は PNG だけ解ける。JPEG などは PNG で残し直す）' : ''));
  console.log('牌の見本：手牌 ' + (T.hand ? Object.keys(T.hand).length + ' 種' : '無い（' + path.join(EXTRA, 'templates-mirror.json') + '）') + '・ドラ ' + (T.dora ? Object.keys(T.dora).length + ' 種' : '無い'));
  const st = {}; for (const it of ITEMS) st[it.id] = { n: 0, ok: 0, none: 0, unitOk: 0, unitN: 0, wrong: [] };
  let used = 0, noTruth = 0, broken = 0;
  for (const f of pngs) {
    const tf = path.join(dir, f.replace(/\.png$/i, '.truth.json'));
    if (!fs.existsSync(tf)) { noTruth++; continue; }
    let truth, img;
    try { truth = JSON.parse(fs.readFileSync(tf, 'utf8').replace(/^﻿/, '')); } catch (e) { broken++; console.log('正解が読めない：' + path.basename(tf) + ' ' + e.message); continue; }
    try { img = readPng(path.join(dir, f)); } catch (e) { broken++; console.log('絵が解けない：' + f + ' ' + e.message); continue; }
    used++;
    for (const it of ITEMS) {
      const want = it.truth(truth); if (want === undefined || want === null || !it.read) continue;
      const s = st[it.id]; let got = null; try { got = it.read(img); } catch (e) { got = null; }
      s.n++;
      if (got === null || got === undefined) { s.none++; if (it.kind !== 'value') s.unitN += want.length; else s.unitN++; continue; }
      const c = compare(it.kind, want, got); if (c.all) s.ok++; else if (s.wrong.length < 5) s.wrong.push(f + ' 正 ' + JSON.stringify(want) + ' 読 ' + JSON.stringify(got));
      s.unitOk += c.unitOk; s.unitN += c.unitN;
    }
  }
  console.log('突き合わせた画面：' + used + ' 枚（正解の無い画面 ' + noTruth + '・読めなかった物 ' + broken + '）');
  if (!used) console.log('＊突き合わせる画面が無いので、当たりの数は一つも出ない（下の表は読み手の有り無しだけ）。');
  console.log(''); console.log('項目 | 読み手 | 画面の数 | 全部当たり | 読めず | 一つずつの当たり');
  const rows = [];
  for (const it of ITEMS) {
    const s = st[it.id], built = !!it.read;
    const row = { id: it.id, name: it.name, built, n: s.n, ok: s.ok, none: s.none, unitOk: s.unitOk, unitN: s.unitN, wrong: s.wrong }; rows.push(row);
    console.log(it.name + ' | ' + (built ? 'あり' : '未実装') + ' | ' + (built ? s.n : '—') + ' | ' + (!built ? '未実装' : s.n ? s.ok + '/' + s.n + '（' + pct(s.ok, s.n) + '）' : '正解なし') + ' | ' + (built && s.n ? s.none : '—') + ' | ' + (!built ? '未実装' : s.unitN ? s.unitOk + '/' + s.unitN + '（' + pct(s.unitOk, s.unitN) + '）' : '—'));
  }
  for (const r of rows) for (const w of r.wrong) console.log('  外れ ' + r.id + '：' + w);
  const nb = rows.filter(r => !r.built).length;
  console.log(''); console.log('読み手あり ' + (rows.length - nb) + ' 項目・未実装 ' + nb + ' 項目');
  if (asJson) console.log('JSON ' + JSON.stringify({ dir: path.resolve(dir), png: pngs.length, used, noTruth, broken, rows }));
}

// ---------- 牌の見比べの写しの確かめ（集めてある手牌の列で） ----------
function selftest() {
  const sd = path.join(EXTRA, 'samples'), lf = path.join(EXTRA, 'labels.txt');
  if (!fs.existsSync(sd) || !fs.existsSync(lf) || !tpl().hand) { console.log('確かめの元が無い（' + EXTRA + ' の samples・labels.txt・templates-mirror.json）'); process.exit(2); }
  const files = fs.readdirSync(sd).filter(f => /^strip-.*\.png$/.test(f)).sort();
  const labels = fs.readFileSync(lf, 'utf8').trim().split(/\r?\n/).map(l => { const a = l.trim().split(/\s+/); return { i: +a[0], k: a.slice(1) }; });
  let tiles = 0, ok = 0, hands = 0, handsOk = 0; const wrong = [], t0 = Date.now();
  for (const l of labels) {
    if (!files[l.i]) continue;
    const img = readPng(path.join(sd, files[l.i]));
    // 列の切り抜きは画面の横 0.180〜0.800。その中の 13 枚は 0.184〜0.713（watch-start.ps1 の値）
    const x0 = (0.184 - 0.180) / 0.62, x1 = (0.713 - 0.180) / 0.62, y0 = (0.855 - 0.848) / 0.152, y1 = (0.995 - 0.848) / 0.152;
    const got = readHandAt(img, { sx: img.w * x0, sy: img.h * y0, sw: img.w * (x1 - x0), sh: img.h * (y1 - y0) });
    hands++; let allOk = got.length === 13;
    for (let j = 0; j < 13; j++) { tiles++; if (got[j] === l.k[j]) ok++; else { allOk = false; if (wrong.length < 12) wrong.push(l.i + ':' + j + ' ' + l.k[j] + '->' + got[j]); } }
    if (allOk) handsOk++;
  }
  console.log('牌の見比べの写しの確かめ（手牌の列 ' + hands + ' 本・見本は同じ列から作った物なので、当たりは甘く出る）');
  console.log('牌 ' + ok + '/' + tiles + '（' + pct(ok, tiles) + '）・13枚とも当たり ' + handsOk + '/' + hands + '・' + (Date.now() - t0) + 'ms');
  if (wrong.length) console.log('外れ（頭の12）：' + wrong.join(' ／ '));
}

// ---------- 映した窓の中身を一枚残す ----------
function capture(outDir) {
  if (!outDir) { console.log('出し先の置き場を書く'); process.exit(2); }
  const repo = path.resolve(__dirname, '..'), abs = path.resolve(outDir);
  if (abs === repo || abs.startsWith(repo + path.sep)) { console.log('リポジトリの中には残さない（名前の入った画面なので）。例：' + path.join(EXTRA, 'w450-shots')); process.exit(2); }
  fs.mkdirSync(abs, { recursive: true });
  const d = new Date(), z = n => String(n).padStart(2, '0'), out = path.join(abs, 'full-' + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()) + '.png');
  const ps = [
    "param([string]$Out)", "Add-Type -AssemblyName System.Drawing", "Add-Type -TypeDefinition @'",
    "using System; using System.Runtime.InteropServices;", "public static class W450Win {",
    "  [StructLayout(LayoutKind.Sequential)] public struct R { public int l, t, r, b; }",
    "  [DllImport(\"user32.dll\", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);",
    "  [DllImport(\"user32.dll\")] public static extern bool GetClientRect(IntPtr h, out R r);",
    "  [DllImport(\"user32.dll\")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint flags);",
    "  [DllImport(\"user32.dll\")] public static extern bool IsIconic(IntPtr h);",
    "  [DllImport(\"user32.dll\")] public static extern bool SetProcessDPIAware();", "}", "'@",
    "[void][W450Win]::SetProcessDPIAware()", "$h = [W450Win]::FindWindow('GSTD3D11', 'AirPlay Video Stream')",
    "if ($h -eq [IntPtr]::Zero) { 'nowindow'; exit 3 }", "if ([W450Win]::IsIconic($h)) { 'minimized'; exit 3 }",
    "$r = New-Object W450Win+R; [void][W450Win]::GetClientRect($h, [ref]$r)", "if ($r.r -lt 600 -or $r.b -lt 300) { 'small ' + $r.r + 'x' + $r.b; exit 3 }",
    "$bmp = New-Object System.Drawing.Bitmap ($r.r), ($r.b)", "$g = [System.Drawing.Graphics]::FromImage($bmp); $dc = $g.GetHdc(); [void][W450Win]::PrintWindow($h, $dc, 3); $g.ReleaseHdc($dc); $g.Dispose()",
    "$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png); 'saved ' + $r.r + 'x' + $r.b; $bmp.Dispose()"
  ].join('\r\n');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w450-')), pf = path.join(tmp, 'cap.ps1');
  fs.writeFileSync(pf, ps);
  let res = '', code = 0;
  try { res = cp.execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', pf, '-Out', out], { encoding: 'utf8', timeout: 60000, killSignal: 'SIGKILL', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch (e) { code = e.status || 1; res = String(e.stdout || e.message).trim(); }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
  if (code === 0 && /^saved/.test(res)) { console.log('残した：' + out + '（' + res.replace('saved ', '') + '）'); console.log('正解は同じ名で ' + path.basename(out).replace(/\.png$/, '.truth.json') + ' に書く（書き方の見本：--truth-sample）'); }
  else { console.log('残せない：' + ({ nowindow: '映した窓（AirPlay Video Stream）が無い。start-helper.cmd か start-uxplay.vbs で受け手を起こし、iPhone の画面ミラーリングをつなぐ', minimized: '映した窓が畳まれている' }[res] || res)); process.exit(3); }
}

const a = process.argv.slice(2);
if (a.includes('--selftest')) selftest();
else if (a.includes('--truth-sample')) console.log(JSON.stringify(TRUTH_SAMPLE, null, 1));
else if (a.includes('--capture')) capture(a[a.indexOf('--capture') + 1]);
else if (a[0] && !a[0].startsWith('--')) runFolder(a[0], a.includes('--json'));
else console.log('使い方：node tools/w450-read-test.js <画面の置き場> [--json] ／ --selftest ／ --capture <出し先> ／ --truth-sample');
