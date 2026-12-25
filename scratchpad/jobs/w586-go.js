// 枠 586：雲で移しを回す口。job.yml を枝 w586-fix の上で only=w586-go.js として起こす（main の押しでは走らせない）。
// w586-move.js を move の形で呼ぶだけ。枝 w586-fix 以外の上では何もしない。
const { execFileSync } = require('child_process');
const head = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD']).toString().trim();
const ref = process.env.GITHUB_REF_NAME || head;
if (ref !== 'w586-fix') { console.log('w586-go：枝 w586-fix の上でだけ動く（今は ' + ref + '）。何もしない。'); process.exit(0); }
process.env.W586_MODE = 'move';
require('./w586-move.js');
