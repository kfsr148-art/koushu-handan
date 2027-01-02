#!/usr/bin/env node
// tameshi-5.js - w1339 paper 5: puts ireru.js onto copies whose text at the hunk differs, and measures that it
//   STOPs and changes nothing (sha256 of the bytes, mtime, the files in the dir: no kakari.js.w1339-mae).
//   Copies only (a new temp dir per case, --home <dir>); the real ~/.claude/kakari.js is read, never written.
//   node w1339-shirushi/tameshi-5.js   -> prints a markdown table; exit 0 when every case is as expected.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const here = __dirname, ireru = path.join(here, 'ireru.js');
const srcA = path.join(os.homedir(), '.claude', 'kakari.js');                  // this machine (LF)
const srcB = path.join(here, '..', 'w1337-shirushi', 'mae-ichidai.js');         // the first machine's copy (CRLF)
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
// each change is done on the LF text once (must fit exactly once), CRLF is put back for b
const once = (t, a, b) => { const n = t.split(a).length - 1; if (n !== 1) throw new Error('change not once: ' + a + ' (' + n + ')'); return t.split(a).join(b); };
const L1 = "    if (kami && (x.kamiSumi || []).includes(kami)) continue;";
const L2 = "      x.taken = { by: who, at: nowS() };";
const L3 = "    if (!x.taken) {\n      x.taken = { by: who, at: nowS() };";
const CASES = [
  { id: 'moji', what: 'one letter in hunk line 2 (kamiSumi -> kamiSumu)', f: t => once(t, L1, L1.replace('kamiSumi', 'kamiSumu')), expect: 'STOP' },
  { id: 'atai', what: 'a value in the last line (nowS() -> nowS(1))', f: t => once(t, L2, L2.replace('nowS()', 'nowS(1)')), expect: 'STOP' },
  { id: 'aki', what: 'one more space of indent in hunk line 2', f: t => once(t, L1, ' ' + L1), expect: 'STOP' },
  { id: 'gyou', what: 'an empty line put inside the hunk', f: t => once(t, L3, L3.replace('{\n', '{\n\n')), expect: 'STOP' },
  { id: 'nido', what: 'the hunk is there twice (a copy in a comment at the end)', f: t => {
      const s = fs.readFileSync(ireru, 'utf8'); const m = s.match(/const OLD = \[([\s\S]*?)\]\.join/); const old = eval('[' + m[1] + ']').join('\n');
      return t + '\n/*\n' + old + '\n*/\n'; }, expect: 'STOP' },
  { id: 'sono', what: 'control: the text as it is (not changed)', f: t => t, expect: 'PUT' },
];
const rows = []; let bad = 0;
for (const [k, src] of [['a', srcA], ['b', srcB]]) {
  const raw = fs.readFileSync(src, 'utf8'), crlf = /\r\n/.test(raw), lf = raw.replace(/\r\n/g, '\n');
  for (const c of CASES) {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'tameshi5-' + k + '-' + c.id + '-')), d = path.join(home, '.claude');
    fs.mkdirSync(d);
    let t = c.f(lf); if (crlf) t = t.replace(/\n/g, '\r\n');
    const f = path.join(d, 'kakari.js'); fs.writeFileSync(f, t);
    const old = new Date(Date.now() - 3600e3); fs.utimesSync(f, old, old);   // an old mtime, so a write is seen
    const b0 = fs.readFileSync(f), s0 = sha(b0), m0 = fs.statSync(f).mtimeMs, ls0 = fs.readdirSync(d).sort().join(',');
    const r = cp.spawnSync(process.execPath, [ireru, '--home', home], { encoding: 'utf8', timeout: 30000, windowsHide: true });
    const b1 = fs.readFileSync(f), s1 = sha(b1), m1 = fs.statSync(f).mtimeMs, ls1 = fs.readdirSync(d).sort().join(',');
    const out = (r.stdout || '').trim().split(/\r?\n/).pop();
    const word = (out.match(/^[A-Z]+/) || [''])[0];
    const same = s0 === s1 && m0 === m1, bak = ls1.includes('w1339-mae');
    const ok = c.expect === 'STOP' ? (word === 'STOP' && r.status === 1 && same && !bak && ls0 === ls1)
                                   : (word === 'PUT' && r.status === 0 && !same && bak);
    if (!ok) bad++;
    rows.push(`| ${k} | ${c.id} | ${c.what} | ${sha(Buffer.from(t)) === sha(Buffer.from(crlf ? raw : lf)) ? 'no' : 'yes'} | ${word} | ${r.status} | ${s0.slice(0, 8)} -> ${s1.slice(0, 8)} | ${same ? 'same' : 'changed'} | ${bak ? 'made' : 'none'} | ${ok ? 'ok' : 'NG'} |`);
  }
}
console.log('| home | case | what differs | text differs from source | word | exit | sha256 before -> after | bytes+mtime | kakari.js.w1339-mae | as expected |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(r);
console.log('\nNG: ' + bad + ' of ' + rows.length);
process.exitCode = bad ? 1 : 0;
