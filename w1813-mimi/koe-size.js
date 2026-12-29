// koe-size.js — voice-used.txt の名の声の大きさを手元の voice/ から数える（読むだけ・時間で区切って続きから）
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const { voicePath } = require(path.join(root, 'pack-site.js'));
const names = fs.readFileSync(path.join(root, 'voice-used.txt'), 'utf8').split(/\r?\n/).filter(Boolean);
const t0 = Date.now(); let n = 0, s = 0, miss = 0, i = 0;
for (; i < names.length && Date.now() - t0 < 22000; i++) {
  let p = voicePath(names[i]); if (!path.isAbsolute(p)) p = path.join(root, p);
  try { s += fs.statSync(p).size; n++; } catch (e) { miss++; }
}
console.log('checked', i, '/', names.length, 'found', n, 'miss', miss, 'bytes', s, 'MiB', (s / 1048576).toFixed(1));
