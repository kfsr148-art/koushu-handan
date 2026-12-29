// koe-kazoe.js — 1132 の新しい囁きの行を ［牌］で前後に割った時の声の本数を数える（読むだけ・出力は標準出力）
'use strict';
const fs = require('fs'), path = require('path');
const DIR = 'C:/Users/kokoa/.claude/nidaime-jobs/1132-shiage-kazoe/src';
const files = fs.readdirSync(DIR).filter(f => /^11(2[2-9]|30)-shiage-.*\.md$/.test(f)).sort();
const norm = s => s.replace(/^[\s、。，．,.…・！？!?―—ー～〜]+/, '').replace(/[\s、。，．,.…・]+$/, '').trim();
const hasSound = s => /[ぁ-んァ-ヶ一-龠々A-Za-z0-9０-９]/.test(s);
const rows = [], bad = [];
for (const f of files) {
  for (const raw of fs.readFileSync(path.join(DIR, f), 'utf8').split(/\r?\n/)) {
    if (!raw.includes('｜')) continue;
    const c = raw.replace(/^\s*-\s*/, '').split('｜');
    if (c.length < 3 || !/^(替|固)/.test(c[2].trim())) { bad.push(f + ': ' + raw); continue; }
    rows.push({ f: f.replace(/^\d+-shiage-|\.md$/g, ''), id: c[0], text: c[1].trim(), kind: c[2].trim()[0] });
  }
}
const set = new Set(), setN = new Set(), setWhole = new Set(), per = {}, pos = {}, tiles = {};
let pieces = 0, pre = new Set(), post = new Set(), chars = 0;
const add = t => { pieces++; set.add(t); if (hasSound(t)) setN.add(norm(t)); };
for (const r of rows) {
  const p = per[r.f] || (per[r.f] = { lines: 0, kae: 0, ko: 0, noslot: 0, multi: 0 });
  p.lines++; r.kind === '替' ? p.kae++ : p.ko++;
  const m = r.text.match(/［[^］]*］/g) || [];
  m.forEach(x => tiles[x] = (tiles[x] || 0) + 1);
  if (!m.length) p.noslot++;
  if (m.length > 1) p.multi++;
  setWhole.add(r.text.replace(/[［］]/g, ''));
  if (r.kind === '固' || !m.length) { add(r.text.replace(/[［］]/g, '')); continue; }
  const parts = r.text.split(/［[^］]*］/);
  const first = hasSound(parts[0]), last = hasSound(parts[parts.length - 1]);
  const k = first && last ? '中' : first ? '文末' : last ? '文頭' : '牌だけ';
  pos[k] = (pos[k] || 0) + 1;
  parts.forEach((s, i) => { if (!hasSound(s)) return; add(s.trim()); (i === 0 ? pre : post).add(s.trim()); });
}
for (const t of setN) chars += [...t].length;
console.log('files', files.length, 'lines', rows.length, 'unparsed', bad.length);
bad.forEach(b => console.log('  ' + b.slice(0, 80)));
console.log('per file', JSON.stringify(per));
console.log('slot position (替 with ［牌］)', JSON.stringify(pos));
console.log('pieces before dedupe', pieces);
console.log('clips: exact dedupe', [...set].filter(hasSound).length, '| punctuation-trimmed dedupe', setN.size, '| chars', chars);
console.log('before-parts unique', pre.size, 'after-parts unique', post.size);
console.log('one-clip-per-line (no splice; tile baked in) unique', setWhole.size);
console.log('tile tokens', Object.keys(tiles).length, JSON.stringify(tiles));

// ---- 大きさの見込み（koe-fit.md＝12-29 の声の名と字。大きさは手元の voice/ の実物。bytes = a + b*字数 の最小二乗） ----
const ROOT = path.join(__dirname, '..'), fit = path.join(__dirname, 'koe-fit.md');
if (fs.existsSync(fit)) {
  const { voicePath } = require(path.join(ROOT, 'pack-site.js'));
  const pts = [], seen = new Set();
  for (const l of fs.readFileSync(fit, 'utf8').split(/\r?\n/)) {
    const [name, text] = l.split('\t'); if (!name || !text) continue;
    const key = name.replace(/(\.wav)+$/, '').replace(/\.m4a$/, ''); if (seen.has(key)) continue; seen.add(key);
    let p = voicePath(key + '.m4a'); if (!path.isAbsolute(p)) p = path.join(ROOT, p);
    if (fs.existsSync(p)) pts.push([[...text].length, fs.statSync(p).size]);
  }
  const n = pts.length, mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
  const b = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0), a = my - b * mx;
  const est = arr => arr.reduce((s, t) => s + a + b * [...t].length, 0) / 1048576;
  console.log('fit n', n, 'mean chars', mx.toFixed(1), 'mean bytes', Math.round(my), 'a', Math.round(a), 'b', Math.round(b));
  console.log('MB split clips', est([...set].filter(hasSound)).toFixed(1), '| MB one-clip-per-line', est([...setWhole]).toFixed(1));
}
