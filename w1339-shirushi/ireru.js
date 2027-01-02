#!/usr/bin/env node
// ireru.js - puts the w1339 changes 13, 14 and 15 (paper w1339-shirushi: the re-mark shirushiTsukeru) into
//   ~/.claude/kakari.js of THIS machine. The same script fits the kakari.js of both machines (the first machine's
//   copy w1337-shirushi/mae-ichidai.js and this machine's): it looks for the lines, not the line numbers.
//     14 (b.diff): a paper whose papers before it (x.ato, maeMada) are not done gets no mark, in both branches.
//     13 (a.diff) + 15 (c.diff): a split frame (x.wake, no x.taken) gets no mark of a machine on the whole
//        (taken stays null, hashiru is kept); only this machine's own paper is added to hashiru. A paper that the
//        other machine runs in hashiru is left as it is and reported in hoka. 13 and 15 put a block at the same
//        place; 13's block does all that 15's does, so they go in as one block. The lines are those of
//        w1339-shirushi/ato.js (paper 17), word for word (w1339 wake-4 measured it).
//   node w1339-shirushi/ireru.js [--dry] [--home <dir>]
//     ALREADY (it is the after text, or every hunk is in already) / PUT (written) / DRY (would write) /
//     STOP (a hunk is not found exactly once, a helper it calls is not there, or the file is missing: nothing changed).
//     Before writing: a copy kakari.js.w1339-mae (not overwritten if it is there). After writing: node --check;
//     if it fails, the before text is written back (FAIL). CRLF files keep CRLF.
//   Exit: 0 every file ALREADY / PUT / DRY; 1 a STOP or FAIL.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const OLD = [
  "    const kami = j.kami ? String(j.kami).replace(/^.*[\\\\/]/, '') : '';",
  "    if (kami && (x.kamiSumi || []).includes(kami)) continue;",
  "    if (x.taken && x.taken.by && x.taken.by !== who) { if (!hoka.some(h => h.waku === w)) hoka.push({ waku: w, by: x.taken.by }); continue; }",
  "    if (!x.taken) {",
  "      x.taken = { by: who, at: nowS() };",
].join('\n');
const NEU = [
  "    const kami = j.kami ? String(j.kami).replace(/^.*[\\\\/]/, '') : '';",
  "    if (kami && (x.kamiSumi || []).includes(kami)) continue;",
  "    if (kami && maeMada(x, kami).length) continue;   // 枠 1339：付け直しでも、前の紙が済んでいない紙には印を付けない（toru-na の maeMada と同じ決め・taken の有る無しどちらの枝も）",
  "    if (x.taken && x.taken.by && x.taken.by !== who) { if (!hoka.some(h => h.waku === w)) hoka.push({ waku: w, by: x.taken.by }); continue; }",
  "    if (x.wake && !x.taken) {   // w1339 13・15: a split frame gets no mark of a machine on the whole (taken stays null, hashiru is kept). Add only this machine's paper to hashiru; the other machine's papers stay",
  "      if (!kami) continue;",
  "      const h = (x.hashiru || []).find(y => y.kami === kami);",
  "      if (h && h.by !== who) { if (!hoka.some(z => z.waku === w)) hoka.push({ waku: w, by: h.by, kami }); continue; }",
  "      if (!h) { hashiruTasu(x, who, kami); kirokuKaku(d, { ji: 'toru', waku: w, by: who, tsuzuki: 1, kami }); tsuketa.push(w); kaku = true; }",
  "      continue;",
  "    }",
  "    if (!x.taken) {",
  "      x.taken = { by: who, at: nowS() };",
].join('\n');
// mae: the before texts as built (sha256 of the text with LF): this machine's kakari.js and the first machine's copy
//   w1337-shirushi/mae-ichidai.js. ato: the same after the hunk. Other texts are taken when the hunk fits exactly once.
const SPEC = [{ file: 'kakari.js',
  mae: ['ada030a7bff7347e2ed89d75a7af6141945a3b795eda7df7d0b902d1e0506fee', '0250bc7d2ce1edc8662b54e393a502a5e903dcbc1e3a656ec2f74a9e104bf862'],
  ato: ['aad2ed1356a5143446221ddb56da4df90ec02d91deb78d92a5a9f74505c2593a', '8db6255ed4804766ddc43cc73e349b785a4d7753cd8be865081267b8ceb8b3ca'],
  need: ['const maeMada = (x, k) =>', 'const hashiruTasu = (x, who, kami) =>', 'function kirokuKaku(', 'function shirushiTsukeru(d, who, list) {'],
  hunks: [{ old: OLD, neu: NEU }] }];
const argv = process.argv.slice(2), dry = argv.includes('--dry');
const hi = argv.indexOf('--home'), home = hi >= 0 ? argv[hi + 1] : os.homedir();
const dir = path.join(home, '.claude');
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const count = (s, x) => { let n = 0, i = 0; for (;;) { i = s.indexOf(x, i); if (i < 0) return n; n++; i += 1; } };
const check = f => cp.spawnSync(process.execPath, ['--check', f], { encoding: 'utf8', timeout: 30000, windowsHide: true }).status === 0;
let bad = 0; const plan = [];
for (const sp of SPEC) {
  const f = path.join(dir, sp.file);
  let raw; try { raw = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('STOP: ' + sp.file + ' not found'); bad++; continue; }
  const crlf = /\r\n/.test(raw), t0 = raw.replace(/\r\n/g, '\n');
  if (sp.ato.includes(sha(t0))) { console.log('ALREADY: ' + sp.file); continue; }
  if (sp.hunks.every(h => count(t0, h.neu) === 1)) { console.log('ALREADY: ' + sp.file + ' (every hunk is in)'); continue; }
  const lack = sp.need.filter(n => count(t0, n) !== 1);
  if (lack.length) { console.log('STOP: ' + sp.file + ' ' + lack.length + ' of ' + sp.need.length + ' lines it needs are not there exactly once (nothing changed): ' + lack.join(' / ')); bad++; continue; }
  const miss = sp.hunks.filter(h => count(t0, h.old) !== 1);
  if (miss.length) { console.log('STOP: ' + sp.file + ' ' + miss.length + ' of ' + sp.hunks.length + ' hunks not found exactly once (nothing changed)'); bad++; continue; }
  let t = t0; for (const h of sp.hunks) t = t.split(h.old).join(h.neu);
  plan.push({ sp, f, raw, out: crlf ? t.replace(/\n/g, '\r\n') : t, asBuilt: sp.mae.includes(sha(t0)) });
}
if (bad) { if (plan.length) console.log('STOP: nothing written: ' + plan.map(p => p.sp.file).join(', ') + ' left as they are'); process.exitCode = 1; }
else {
  const tdir = plan.length && !dry ? fs.mkdtempSync(path.join(os.tmpdir(), 'ireru1339-')) : '';
  const ng = plan.filter(p => { if (dry) return false; const c = path.join(tdir, p.sp.file); fs.writeFileSync(c, p.out); return !check(c); });
  if (ng.length) { for (const p of ng) console.log('FAIL: ' + p.sp.file + ' the check of the new text failed'); console.log('STOP: nothing written'); bad++; plan.length = 0; }
  for (const p of plan) {
    if (dry) { console.log('DRY: ' + p.sp.file + ' ' + p.sp.hunks.length + ' hunk found once' + (p.asBuilt ? ' (a before text as built)' : ' (not a before text as built, the hunk fits)')); continue; }
    const bak = p.f + '.w1339-mae';
    if (!fs.existsSync(bak)) fs.writeFileSync(bak, p.raw);
    fs.writeFileSync(p.f, p.out);
    if (!check(p.f)) { fs.writeFileSync(p.f, p.raw); console.log('FAIL: ' + p.sp.file + ' the check failed, the before text is back'); bad++; continue; }
    console.log('PUT: ' + p.sp.file + ' (' + p.sp.hunks.length + ' hunk, copy ' + path.basename(bak) + ')');
  }
  process.exitCode = bad ? 1 : 0;
}
