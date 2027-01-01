#!/usr/bin/env node
// ireru1271.js - paper w1271-hako-narashi (frame 1271), step 3: a frame that falls into the box of the panel leaves the queue.
//   Words of the owner (1-1 13:27): what falls into the box leaves the table and the queue, and is not taken.
//   The box of the panel (the button "hako N") shows the stalled frames (main:state.json panelView.stall.rows, written by
//   the first machine), the ones waiting for a paste, and the frames of w1270 that no machine can take (narabi.json hako).
//   Before: a stalled frame stayed in the queue with the mark of the machine holding it (1-1: 1247 in the box, the first
//   machine still held it).
//   After (kakari.js, needs w1270):
//     - toru / toru-na / ima read main:state.json once per call (the store getMain). A frame of the queue whose number is
//       in panelView.stall.rows goes out of items into narabi.json hako[] (hakoIreru of w1270, hakoIri.tomari = 1, the item
//       gets tomariOchi = 1). The machine holding it lets it go (its mark is taken off); a frame held by the other machine
//       is left to that machine (it does the same on its next call). Tier 3 stays. Nothing takes it from the box
//       (w1270: toru does not see it, toru-na answers {hako:true}, ireru exit 7); modosu puts it back by hand, and a frame
//       put back (tomariOchi) is not dropped again for the same stall.
//     - when state.json cannot be read, nothing is dropped (the queue works as before).
//     - the output of toru / toru-na / ima gets tomari: [frames] when this call dropped some.
//     - oseru: a stalled frame in the box is refused (exit 5 of push-mine) when it is named or this machine dropped it
//       (before, a frame not in items was passed: the machine that let it go could still push it).
//   Usage:
//     node ireru1271.js                          -> change ~/.claude/kakari.js
//     node ireru1271.js --file <kakari.js>       -> change that file
//     add --out-dir <dir> to write the changed letters into <dir> (the file is not touched); --dry to only look
//   Every anchor must be found once (else "STOP:" and nothing is changed). kakari.js must have w1270 (hakoIreru).
//   A copy is kept as <name>.w1271-mae. node --check on the changed letters before writing; if the written file fails
//   node --check, the letters before go back.
//   ASCII only (PowerShell 5.1 can carry it without breaking the letters).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
const dry = a.includes('--dry');
const file = path.resolve(arg('--file') || path.join(os.homedir(), '.claude', 'kakari.js'));
const outDir = arg('--out-dir') ? path.resolve(arg('--out-dir')) : '';
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const stop = s => { console.log('STOP: ' + s); process.exit(1); };
const MARK = 'w1271';

const EDITS = [
  { // the store: read a file of the branch main (gh) / <root>/_main/<p> (the local store of the tests)
    old: "      const r = gh(['api', 'repos/' + REPO + '/contents/' + p + '?ref=' + BRANCH]);",
    neu: "      const r = gh(['api', 'repos/' + REPO + '/contents/' + p + '?ref=' + BRANCH]);",
    before: "    getMain(p) {   // w1271: a file of the branch main (state.json); null when it cannot be read\n" +
            "      const r = gh(['api', 'repos/' + REPO + '/contents/' + p + '?ref=main']);\n" +
            "      if (r.status !== 0) return null;\n" +
            "      try { const j = JSON.parse(r.stdout); return { text: Buffer.from(String(j.content || '').replace(/\\s/g, ''), 'base64').toString('utf8') }; } catch (e) { return null; }\n" +
            "    },\n",
    at: "    get(p) {\n",
  },
  {
    old: "    get(p) { try { const t = fs.readFileSync(f(p), 'utf8'); return { text: t, sha: sha(t) }; } catch (e) { return null; } },",
    neu: "    get(p) { try { const t = fs.readFileSync(f(p), 'utf8'); return { text: t, sha: sha(t) }; } catch (e) { return null; } },\n" +
         "    getMain(p) { try { return { text: fs.readFileSync(f(path.join('_main', p)), 'utf8') }; } catch (e) { return null; } },   // w1271",
  },
  { // the stalled frames -> the box (before modosu)
    old: "function modosu(st, who, waku, opt) {",
    neu: "// w1271 (paper w1271-hako-narashi): the box of the panel also shows the stalled frames (main:state.json panelView.stall.rows).\n" +
         "//   A frame of the queue in that list leaves items into the box (hakoIri.tomari, tomariOchi); the machine holding it lets it go.\n" +
         "//   A frame the other machine holds is left to that machine. Tier 3 stays. A frame put back by modosu (tomariOchi) is not dropped again.\n" +
         "const tomariMemo = new WeakMap();\n" +
         "function tomariNo(st) {   // { frame: 1 } of the stalled frames, or null when state.json cannot be read (then nothing is dropped)\n" +
         "  if (tomariMemo.has(st)) return tomariMemo.get(st);\n" +
         "  let o = null;\n" +
         "  try {\n" +
         "    const g = st.getMain ? st.getMain('state.json') : null;\n" +
         "    const j = g ? JSON.parse(String(g.text).replace(/^\\uFEFF/, '')) : null;\n" +
         "    const rows = (j && j.panelView && j.panelView.stall && Array.isArray(j.panelView.stall.rows)) ? j.panelView.stall.rows : null;\n" +
         "    if (rows) { o = {}; for (const r of rows) if (r && /^[0-9]{1,5}$/.test(String(r.no))) o[String(Number(r.no))] = 1; }\n" +
         "  } catch (e) { o = null; }\n" +
         "  tomariMemo.set(st, o); return o;\n" +
         "}\n" +
         "function tomariOtosu(d, who, st) {\n" +
         "  const tn = tomariNo(st), w = [];\n" +
         "  if (!tn) return w;\n" +
         "  for (const x of d.items.slice()) {\n" +
         "    if (x.sumi || x.tomariOchi || tierOf(x) >= 3 || !tn[String(Number(x.waku))]) continue;\n" +
         "    if (x.taken && x.taken.by && x.taken.by !== who) continue;   // the machine holding it lets it go\n" +
         "    x.tomariOchi = 1; hakoIreru(d, x, who); x.hakoIri.tomari = 1; w.push(x.waku);\n" +
         "  }\n" +
         "  return w;\n" +
         "}\n" +
         "function modosu(st, who, waku, opt) {",
  },
  { // toru
    old: "    const base = { hazushita: hz.length ? hz : undefined, akiMB: mem.akiMB };",
    neu: "    const tw = tomariOtosu(d, who, st); if (tw.length) kaku = true;   // w1271\n" +
         "    const base = { hazushita: hz.length ? hz : undefined, akiMB: mem.akiMB, tomari: tw.length ? tw : undefined };",
  },
  { // toru-na
    old: "    const base = { kakanai: !kaku, hazushita: hz.length ? hz : undefined, akiMB: mem.akiMB };",
    neu: "    const tw = tomariOtosu(d, who, st); if (tw.length) kaku = true;   // w1271\n" +
         "    const base = { kakanai: !kaku, hazushita: hz.length ? hz : undefined, akiMB: mem.akiMB, tomari: tw.length ? tw : undefined };",
  },
  { // ima
    old: "    const mochi = mochiOf(d, who), mine = mochi[0];\n    const hata = hataOf(d);",
    neu: "    const tw = tomariOtosu(d, who, st); if (tw.length) kaku = true;   // w1271\n" +
         "    const mochi = mochiOf(d, who), mine = mochi[0];\n    const hata = hataOf(d);",
  },
  {
    old: "    const base = { kakanai: !kaku, hazushita: hz.length ? hz : undefined, mochi: mochi.map(x => x.waku) };",
    neu: "    const base = { kakanai: !kaku, hazushita: hz.length ? hz : undefined, mochi: mochi.map(x => x.waku), tomari: tw.length ? tw : undefined };",
  },
  { // oseru: a stalled frame that fell into the box is not pushed by the machine that let it go (named, or it dropped it)
    old: "    if (!x || tierOf(x) >= 3) continue;\n    if (x.taken && x.taken.by === who) { tooru.push({ waku: w }); continue; }",
    neu: "    const hx = x ? null : hakoNi(d, w);   // w1271\n" +
         "    if (hx && hx.hakoIri && hx.hakoIri.tomari && (meiji.has(w) || hx.hakoIri.by === who)) { kotowari.push({ waku: w, why: 'in the box (hako, stalled): let go, not taken' }); continue; }\n" +
         "    if (!x || tierOf(x) >= 3) continue;\n    if (x.taken && x.taken.by === who) { tooru.push({ waku: w }); continue; }",
  },
  {
    old: "module.exports = { ",   // w1272 put dan in front of ageru: only the head of the line
    neu: "module.exports = { tomariNo, tomariOtosu, ",
  },
];

function apply(src) {
  const eol = src.includes('\r\n') ? '\r\n' : '\n', L = s => s.replace(/\n/g, eol);
  let t = src;
  for (const [i, e] of EDITS.entries()) {
    const old = L(e.old), n = t.split(old).length - 1;
    if (n !== 1) return { err: 'anchor ' + (i + 1) + ' found ' + n + ' times (must be 1): ' + e.old.trim().slice(0, 70) };
    let neu = L(e.neu);
    if (e.before) {   // put e.before in front of the line e.at that comes just before the anchor
      const k = t.indexOf(old), j = t.lastIndexOf(L(e.at), k);
      if (j < 0 || k - j > 200) return { err: 'anchor ' + (i + 1) + ': the line before is not there' };
      t = t.slice(0, j) + L(e.before) + t.slice(j);
      continue;
    }
    t = t.split(old).join(neu);   // split/join: no $& expansion
  }
  return { t };
}
const check = t => {
  const tmp = path.join(os.tmpdir(), 'ireru1271-check.js');   // one fixed name, written over each time (not deleted)
  fs.writeFileSync(tmp, t);
  return cp.spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8', timeout: 20000, windowsHide: true });
};

let src; try { src = fs.readFileSync(file, 'utf8'); } catch (e) { stop('cannot read ' + file); }
console.log('kakari.js: ' + file + '  sha256 before: ' + sha(src));
if (src.includes('function tomariOtosu(')) { console.log('ALREADY: kakari.js has the ' + MARK + ' change (not changed)'); process.exit(0); }
if (!src.includes('function hakoIreru(')) stop('kakari.js has no w1270 (hakoIreru): put ireru1270.js in first');
const r = apply(src); if (r.err) stop(r.err);
const c = check(r.t); if (c.status !== 0) stop('node --check failed on the changed kakari.js: ' + (c.stderr || '').trim().split('\n')[0]);
console.log('kakari.js sha256 after: ' + sha(r.t) + '  (' + EDITS.length + ' anchors, node --check ok)');
if (dry) { console.log('DRY: nothing written'); process.exit(0); }
if (outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const o = path.join(outDir, path.basename(file)); fs.writeFileSync(o, r.t); console.log('OUT: ' + o); process.exit(0);
}
const bak = file + '.' + MARK + '-mae';
fs.writeFileSync(bak, src);
fs.writeFileSync(file, r.t);
const c2 = cp.spawnSync(process.execPath, ['--check', file], { encoding: 'utf8', timeout: 20000, windowsHide: true });
if (c2.status !== 0) { fs.writeFileSync(file, src); stop('node --check failed on ' + file + ' after writing: the letters before are back'); }
console.log('PUT: ' + file + ' (copy ' + bak + ')');
