// 紙 1930：ireru22.ps1 の $ATO の nidaime-iki.ps1・nidaime-shigoto.ps1 の字を ato/ から埋め直す（w1930-haru で node umeru.js）
const fs = require('fs'), c = require('crypto');
const h = (p) => c.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const f = 'ireru22.ps1'; let t = fs.readFileSync(f, 'utf8');
const s = t.indexOf('\n$ATO = @{'), e = t.indexOf('\n}', s);
let blk = t.slice(s, e);
for (const k of ['nidaime-iki.ps1', 'nidaime-shigoto.ps1']) {
  const re = new RegExp("(\\n  '" + k.replace('.', '\\.') + "' += ')([^']*)(')");
  blk = blk.replace(re, (m, a, b, d) => a + h('ato/' + k) + d);
}
t = t.slice(0, s) + blk + t.slice(e);
fs.writeFileSync(f, t);
