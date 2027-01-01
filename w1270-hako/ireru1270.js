#!/usr/bin/env node
// ireru1270.js - paper w1270-hako (frame 1270): a box (hako) for the work that no machine can take.
//   Words of the owner (1-1 13:26-13:28): a box spilled out of the table; what falls into the box leaves the queue and
//   is not taken; Senko looks at the box, fixes the paper and puts it back into the queue by hand.
//   After (kakari.js):
//     - toru / toru-na: a frame this machine cannot do (a path of its paper is not on this machine) whose other machine
//       has already left its note yarenai[other] that the paper still names (so the other machine cannot do it either,
//       and it is not "both lack the same paths" = ikkaNai) is taken OUT of items and put into narabi.json hako[]
//       (the item as it was, with hakoIri {at, by}). The machine that takes decides. Only tiers under 3 (saisaki stays).
//       A frame in the box is not taken by toru (it is not in items) nor by toru-na (answer {hako:true}).
//       ireru of a frame in the box does not add it again (answer {hako:true}, exit 7: use modosu).
//     - modosu <frame> [--kami <name>]: takes the frame out of the box and puts it back into items on the same tier
//       (tier and seq as they were). The papers are looked at again in shigoto/ (kamiMiru: all papers of the frame,
//       or the one named); the notes yarenai are cleared, so both machines look again. exit 6 when it is not in the box
//       or no paper is in shigoto/, exit 2 when the queue cannot be read/written.
//     - hako: prints the box as JSON (frame, tier, papers, the paths each machine does not have, when it fell in).
//     - narabi.json hakoKazu { "YYYY-MM-DD" (JST): { ochi, modoshi } }: how many fell into the box / were put back
//       (14 days kept), for the count of the next day.
//   nidaime-shigoto.ps1: Get-NoToru counts a paper whose frame is in the box as not takeable (the pool does not spin);
//     Invoke-Claim says no for {hako} (before, "not in the queue" -> the paper mark kami-in would have taken it).
//   Usage:
//     node ireru1270.js                                   -> change ~/.claude/kakari.js and ~/.claude/nidaime-shigoto.ps1
//     node ireru1270.js --file <kakari.js> [--ps1 <ps1>]   -> change those files
//     add --out-dir <dir> to write the changed letters into <dir> (the files are not touched); --dry to only look
//   kakari.js must take the change (else "STOP:" and nothing is changed). nidaime-shigoto.ps1 is changed only
//   when it is there and its anchors are found once each ("SKIP ps1:" otherwise; kakari.js alone keeps the box).
//   kakari.js must already have w1265 (saigoMaeMiru); put ireru1264.js / ireru1265.js in first if it says STOP.
//   Copies kept as <name>.w1270-mae. node --check on kakari.js; if it fails after writing, the letters before go back.
//   ASCII only (PowerShell 5.1 can carry it without breaking the letters).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
const dry = a.includes('--dry');
const home = path.join(os.homedir(), '.claude');
const file = path.resolve(arg('--file') || path.join(home, 'kakari.js'));
const ps1 = arg('--ps1') ? path.resolve(arg('--ps1')) : arg('--file') ? '' : path.join(home, 'nidaime-shigoto.ps1');
const outDir = arg('--out-dir') ? path.resolve(arg('--out-dir')) : '';
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const stop = s => { console.log('STOP: ' + s); process.exit(1); };
const MARK = 'w1270';

const K_EDITS = [
  { // yareruOf: the other machine cannot do it either -> hakoE
    old: "  return { ok: false, nai: naiA };\n}",
    neu: "  // w1270: the other machine left its note and the paper still names every path of that note -> neither machine can do it (hakoE)\n" +
         "  const naSet = new Set(); for (const t of texts) for (const p of michiOfText(t)) naSet.add(p);\n" +
         "  if (h && Array.isArray(h.nai) && h.nai.length && h.nai.every(p => naSet.has(p))) return { ok: false, nai: naiA, hakoE: true };\n" +
         "  return { ok: false, nai: naiA };\n}",
  },
  { // the box functions (before kamiMiru)
    old: "function kamiMiru(st, waku, opt) {",
    neu: "// w1270 (paper w1270-hako): the box. A frame neither machine can do leaves items and goes into d.hako (the item as it was,\n" +
         "//   with hakoIri {at, by}). Nothing takes it from the box. modosu puts it back on the same tier (Senko, by hand).\n" +
         "const hakoHi = () => new Date((nowS() + 9 * 3600) * 1000).toISOString().slice(0, 10);   // the day in JST\n" +
         "function hakoKazu(d, k) {\n" +
         "  d.hakoKazu = d.hakoKazu || {}; const h = hakoHi(), c = d.hakoKazu[h] || { ochi: 0, modoshi: 0 };\n" +
         "  c[k] = (Number(c[k]) || 0) + 1; d.hakoKazu[h] = c;\n" +
         "  const ks = Object.keys(d.hakoKazu).sort(); while (ks.length > 14) delete d.hakoKazu[ks.shift()];\n" +
         "}\n" +
         "function hakoIreru(d, x, who) {\n" +
         "  d.hako = d.hako || [];\n" +
         "  d.items = d.items.filter(y => y !== x);\n" +
         "  x.taken = null; x.hakoIri = { at: nowS(), by: who };\n" +
         "  d.hako.push(x);\n" +
         "  hakoKazu(d, 'ochi');\n" +
         "  kirokuKaku(d, { ji: 'hako', waku: x.waku, by: who });\n" +
         "}\n" +
         "const hakoNi = (d, w) => (d.hako || []).find(y => y.waku === String(w)) || null;\n" +
         "function hakoOf(d) {\n" +
         "  return (d.hako || []).map(x => ({ waku: x.waku, tier: tierOf(x), dan: danNa(tierOf(x)), kami: x.kami || [], nai: { ichidai: (x.yarenai && x.yarenai.ichidai && x.yarenai.ichidai.nai) || [], nidaime: (x.yarenai && x.yarenai.nidaime && x.yarenai.nidaime.nai) || [] }, at: x.hakoIri ? x.hakoIri.at : 0, by: x.hakoIri ? x.hakoIri.by : '' }));\n" +
         "}\n" +
         "// modosu <frame> [--kami <name>]: out of the box, back into items on the same tier (tier and seq kept). The papers are\n" +
         "//   looked at again in shigoto/ (kamiMiru); papers already done (kamiSumi) stay; the notes yarenai are cleared.\n" +
         "function modosu(st, who, waku, opt) {\n" +
         "  const w = String(waku), km = kamiMiru(st, w, opt || {});\n" +
         "  if (km.dame) return { dame: true, why: km.why };\n" +
         "  return kawaru(st, P_NARABI, EMPTY_N, d => {\n" +
         "    const h = hakoNi(d, w);\n" +
         "    if (!h) return { kakanai: true, nashi: true, why: 'frame ' + w + ' is not in the box (hako)' };\n" +
         "    if (km.nai) return { kakanai: true, nai: true, why: km.why };\n" +
         "    if (d.items.some(y => y.waku === w)) return { kakanai: true, dame: true, why: 'frame ' + w + ' is in the queue too' };\n" +
         "    d.hako = d.hako.filter(y => y !== h);\n" +
         "    const ks = h.kamiSumi || [];\n" +
         "    h.kami = [...new Set((h.kami || []).filter(k => ks.includes(k)).concat(km.kami))];\n" +
         "    delete h.hakoIri; delete h.yarenai; h.taken = null;\n" +
         "    d.items.push(h);\n" +
         "    hakoKazu(d, 'modoshi');\n" +
         "    kirokuKaku(d, { ji: 'modosu', waku: w, by: who });\n" +
         "    return { modoshita: w, tier: tierOf(h), dan: danNa(tierOf(h)), kami: h.kami, hako: d.hako.length };\n" +
         "  });\n" +
         "}\n" +
         "function kamiMiru(st, waku, opt) {",
  },
  { // ireru: a frame in the box is not added again
    old: "    const x0 = d.items.find(x => x.waku === String(waku));",
    neu: "    if (hakoNi(d, waku)) return { kakanai: true, hako: true, ireta: null, why: 'frame ' + waku + ' is in the box (hako): fix the paper and run kakari.js modosu ' + waku };   // w1270\n" +
         "    const x0 = d.items.find(x => x.waku === String(waku));",
  },
  { // toru: neither machine can do it -> into the box
    old: "      if (!y.ok) { if (yarenaiKaku(d, x, who, y.nai)) kaku = true; yarenai.push({ waku: x.waku, nai: y.nai }); continue; }",
    neu: "      if (!y.ok) { if (yarenaiKaku(d, x, who, y.nai)) kaku = true; if (y.hakoE) { hakoIreru(d, x, who); kaku = true; hakoW.push(x.waku); continue; } yarenai.push({ waku: x.waku, nai: y.nai }); continue; }   // w1270: hakoE -> box",
  },
  {
    old: "const yarenai = [], yomenai = [], kamiNai = [];   // w1264: kamiNai",
    neu: "const yarenai = [], yomenai = [], kamiNai = [], hakoW = [];   // w1264: kamiNai / w1270: hakoW",
  },
  {
    old: "    if (kamiNai.length) base.kamiNai = kamiNai;   // w1264",
    neu: "    if (kamiNai.length) base.kamiNai = kamiNai;   // w1264\n    if (hakoW.length) base.hako = hakoW;   // w1270: the frames this call put into the box",
  },
  { // toru-na: a frame in the box is not taken
    old: "    if (!x) return Object.assign({ nashi: true }, base);",
    neu: "    if (!x) { if (hakoNi(d, waku)) return Object.assign({ hako: true }, base); return Object.assign({ nashi: true }, base); }   // w1270: in the box -> not taken (not nashi: no paper mark either)",
  },
  { // toru-na: neither machine can do it -> into the box
    old: "    if (!y.ok) return Object.assign({ yarenai: y.nai }, base, { kakanai: !(yarenaiKaku(d, x, who, y.nai) || kaku) });",
    neu: "    if (!y.ok && y.hakoE && tierOf(x) < 3) { yarenaiKaku(d, x, who, y.nai); hakoIreru(d, x, who); return Object.assign({ yarenai: y.nai, hako: true }, base, { kakanai: false }); }   // w1270\n" +
         "    if (!y.ok) return Object.assign({ yarenai: y.nai }, base, { kakanai: !(yarenaiKaku(d, x, who, y.nai) || kaku) });",
  },
  {
    old: "module.exports = { ageru, saigoMae, saigoMaeMiru, ",
    neu: "module.exports = { ageru, saigoMae, saigoMaeMiru, modosu, hakoIreru, hakoOf, ",
  },
  { // the commands
    old: "    else if (a[0] === 'ageru') {",
    neu: "    else if (a[0] === 'modosu') { const r = modosu(st, who, a[1], kamiOpt()); out(r); if (r.dame) process.exitCode = 2; else if (r.nashi || r.nai) { console.error('kakari: ' + r.why); process.exitCode = 6; } }   // w1270: out of the box, back to the queue\n" +
         "    else if (a[0] === 'hako') { const g = st.get(P_NARABI), d = g ? JSON.parse(g.text) : EMPTY_N; out({ hako: hakoOf(d), kazu: d.hakoKazu || {} }); }   // w1270: what is in the box\n" +
         "    else if (a[0] === 'ageru') {",
  },
  {
    old: "    const ireOut = r => { out(r); ",
    neu: "    const ireOut = r => { out(r); if (r.hako) { console.error('kakari: ' + r.why); process.exitCode = 7; return; } ",
  },
];
const P_EDITS = [
  { // Get-NoToru: a paper whose frame is in the box is not takeable
    old: "\"const t=x=>(x.tier!=null?Number(x.tier):(x.sys?1:0));\",",
    neu: "\"const t=x=>(x.tier!=null?Number(x.tier):(x.sys?1:0));\",\n    \"const hk=(JSON.parse(g.text).hako||[]).map(y=>String(y.waku));\",",
  },
  {
    old: "if(x&&nt(x))o.push('no '+n);}\",",
    neu: "if(!x&&m&&hk.includes(m[1])){o.push('no '+n);continue;}if(x&&nt(x))o.push('no '+n);}\",",
  },
  { // Invoke-Claim: {hako} -> no
    old: "  if ($t.yarenai) { Log ('claim helper: w1261, frame '",
    neu: "  if ($t.hako) { Log ('claim helper: w1270, frame ' + $w0 + ' is in the box (hako: neither machine can do it; Senko fixes the paper and runs kakari.js modosu): no for ' + $name); return $false }\n" +
         "  if ($t.yarenai) { Log ('claim helper: w1261, frame '",
  },
];

function apply(src, edits, what) {
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  let t = src;
  for (const [i, e] of edits.entries()) {
    const old = e.old.replace(/\n/g, eol);
    const n = t.split(old).length - 1;
    if (n !== 1) return { err: what + ' anchor ' + (i + 1) + ' found ' + n + ' times (must be 1): ' + e.old.trim().slice(0, 70) };
    t = t.split(old).join(e.neu.replace(/\n/g, eol));   // split/join: no $& expansion
  }
  return { t };
}
const check = (t, ext) => {
  const tmp = path.join(os.tmpdir(), 'ireru1270-check' + ext);   // one fixed name, written over each time (not deleted)
  fs.writeFileSync(tmp, t);
  return cp.spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8', timeout: 20000, windowsHide: true });
};

let src; try { src = fs.readFileSync(file, 'utf8'); } catch (e) { stop('cannot read ' + file); }
console.log('kakari.js: ' + file + '  sha256 before: ' + sha(src));
let kNew = null;
if (src.includes('function hakoIreru(')) console.log('ALREADY: kakari.js has the w1270 change (not changed)');
else {
  if (!src.includes('function saigoMaeMiru(')) stop('kakari.js has no w1265 (saigoMaeMiru): put ireru1264.js and ireru1265.js in first');
  const r = apply(src, K_EDITS, 'kakari.js'); if (r.err) stop(r.err);
  const c = check(r.t, '.js'); if (c.status !== 0) stop('node --check failed on the changed kakari.js: ' + (c.stderr || '').trim().split('\n')[0]);
  kNew = r.t; console.log('kakari.js sha256 after: ' + sha(kNew) + '  (' + K_EDITS.length + ' anchors, node --check ok)');
}
let pSrc = null, pNew = null;
if (ps1 && fs.existsSync(ps1)) {
  pSrc = fs.readFileSync(ps1, 'utf8');
  console.log('ps1: ' + ps1 + '  sha256 before: ' + sha(pSrc));
  if (pSrc.includes('claim helper: w1270')) console.log('ALREADY: ps1 has the w1270 change (not changed)');
  else { const r = apply(pSrc, P_EDITS, 'ps1'); if (r.err) console.log('SKIP ps1: ' + r.err); else { pNew = r.t; console.log('ps1 sha256 after: ' + sha(pNew) + '  (' + P_EDITS.length + ' anchors)'); } }
} else console.log('SKIP ps1: not there (' + ps1 + ')');
if (!kNew && !pNew) { console.log('ALREADY: nothing to change'); process.exit(0); }
if (dry) { console.log('DRY: nothing written'); process.exit(0); }
if (outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  if (kNew) { fs.writeFileSync(path.join(outDir, path.basename(file)), kNew); console.log('WROTE: ' + path.join(outDir, path.basename(file))); }
  if (pNew) { fs.writeFileSync(path.join(outDir, path.basename(ps1)), pNew); console.log('WROTE: ' + path.join(outDir, path.basename(ps1))); }
  process.exit(0);
}
const put = (f, before, after) => {
  const bak = f + '.' + MARK + '-mae';
  if (!fs.existsSync(bak)) fs.copyFileSync(f, bak);
  else if (sha(fs.readFileSync(bak, 'utf8')) !== sha(before)) stop(bak + ' is there already with other letters (not overwritten)');
  fs.writeFileSync(f, after); return bak;
};
if (kNew) {
  const bak = put(file, src, kNew);
  const c2 = cp.spawnSync(process.execPath, ['--check', file], { encoding: 'utf8', timeout: 20000, windowsHide: true });
  if (c2.status !== 0) { fs.copyFileSync(bak, file); stop('node --check failed after writing: put the letters before back'); }
  console.log('PUT: ' + file + ' (letters before kept in ' + bak + ')');
}
if (pNew) { const bak = put(ps1, pSrc, pNew); console.log('PUT: ' + ps1 + ' (letters before kept in ' + bak + ')'); }
