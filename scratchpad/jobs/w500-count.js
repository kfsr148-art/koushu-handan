#!/usr/bin/env node
/* 枠 500（数えるだけ）：書いた文の道で方言に変わった部品の声の欠けを、本体の advCompose を回して数える。
   中身は tools/w500-count.js（v1567 の本体の行に合わせてある）。1200秒回して reports/w500-miss.json に欠けの名と字を書く。 */
'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
process.env.REPO = ROOT;
process.argv[2] = '1200';
process.argv[3] = path.join(ROOT, 'reports', 'w500-miss.json');
require(path.join(ROOT, 'tools', 'w500-count.js'));
