#!/usr/bin/env node
// kumo1311-ippo.js - runs kumo1311.js for one step only (30 / 60 / 120), so one run fits in 30 seconds.
//   node kumo1311-ippo.js <step> [--form mae|ato] [--work <dir>]
'use strict';
const fs = require('fs'), path = require('path'), Module = require('module');
const step = process.argv[2];
if (!/^(30|60|120)$/.test(step || '')) { console.error('step must be 30, 60 or 120'); process.exit(2); }
const f = path.join(__dirname, 'kumo1311.js');
const src = fs.readFileSync(f, 'utf8').replace(/^#!.*\n/, '').replace('for (const step of [30, 60, 120])', () => 'for (const step of [' + step + '])');
if (!src.includes('for (const step of [' + step + '])')) { console.error('loop not found'); process.exit(2); }
process.argv.splice(2, 1);
const m = new Module(f, module); m.filename = f; m.paths = Module._nodeModulePaths(__dirname);
m._compile(src, f);
