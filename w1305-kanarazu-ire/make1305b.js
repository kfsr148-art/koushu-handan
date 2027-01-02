// make1305b.js - makes tameshi1305b.js / worker1305b.js from w1302-kanarazu/tameshi1302.js / worker1302.js.
//   The only change: the fake clock (MSPM real ms per fake minute, worker) and the wait for the 12 workers (ms, tameshi)
//   come from T1305_MSPM / T1305_LIM (default 60 / 24000 = as in w1302). This machine is slower under load, so at 60 ms a
//   minute the alive marks fall behind the fake clock and the other machine takes the paper over (hazushita): see README.
'use strict';
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..', 'w1302-kanarazu');
const once = (t, a, b) => { if (t.split(a).length !== 2) throw new Error('not once: ' + a); return t.split(a).join(b); };
let t = fs.readFileSync(path.join(src, 'tameshi1302.js'), 'utf8');
t = once(t, "path.join(__dirname, 'worker1302.js')", "path.join(__dirname, 'worker1305b.js')");
t = once(t, 'const lim = Date.now() + 24000;', 'const lim = Date.now() + (Number(process.env.T1305_LIM) || 24000);');
fs.writeFileSync(path.join(__dirname, 'tameshi1305b.js'), t);
let w = fs.readFileSync(path.join(src, 'worker1302.js'), 'utf8');
w = once(w, 'const MSPM = 60,', 'const MSPM = Number(process.env.T1305_MSPM) || 60,');
fs.writeFileSync(path.join(__dirname, 'worker1305b.js'), w);
console.log('made tameshi1305b.js worker1305b.js');
