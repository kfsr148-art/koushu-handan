// 雲の起こし役：枠 625・626 の切れ作り。jobs/ へ移して押すと job.yml が回し、reports/ が cloud-out の枝へ載る。
'use strict';
const cp = require('child_process'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
// 無音トラックの有無で二通り：reports/w625-seg（音なし）と reports/w625-seg-silent（無音の音声つき）
const r1 = cp.spawnSync('node', ['tools/w625-mascot-seg.js', '--size', '240x272', '--segs', '3', '--seme', 'scratchpad/w625-src/hantei_seme.gif', '--mamori', 'scratchpad/w625-src/hantei_mamori.gif', '--out', 'reports/w625-seg'], { cwd: ROOT, stdio: 'inherit' });
if (r1.status) process.exit(r1.status);
const fs = require('fs');
fs.renameSync(path.join(ROOT, 'reports/w625-seg.md'), path.join(ROOT, 'reports/w625-seg-noaudio.md'));

const r2 = cp.spawnSync('node', ['tools/w625-mascot-seg.js', '--size', '240x272', '--segs', '3', '--seme', 'scratchpad/w625-src/hantei_seme.gif', '--mamori', 'scratchpad/w625-src/hantei_mamori.gif', '--silent-audio', '--out', 'reports/w625-seg-silent'], { cwd: ROOT, stdio: 'inherit' });
fs.renameSync(path.join(ROOT, 'reports/w625-seg.md'), path.join(ROOT, 'reports/w625-seg-silent.md'));
fs.writeFileSync(path.join(ROOT, 'reports/w625-seg.md'), '# w625 切れ\n\n- 音なし版：w625-seg/（目録 seme.m3u8 等）・詳細 w625-seg-noaudio.md\n- 無音トラックつき版：w625-seg-silent/\n- 詳細 w625-seg-silent.md\n');
process.exit(r2.status || 0);
