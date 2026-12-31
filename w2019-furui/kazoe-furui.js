// 紙 2019：入れた 7 日後に数える物（読むだけ）。node kazoe-furui.js [<~/.claude>/furui-kaki.jsonl] [--kara YYYY-MM-DD] [--made YYYY-MM-DD]
//   断った＝frame-in --ban で、読んだ版と今の版が違って書かなかった数（終了 12）
//   断りすぎの見込み＝断った後 10 分の中に、読み直して「同じ引数」で通った数（読み直しても窓の決めが変わらなかった＝断らなくても同じだった見込み。上の端）
//   決め直した＝断った後 10 分の中に、違う引数で通った数／通らないまま＝10 分の中に通った行が無い数
'use strict';
const fs = require('fs');
const a = process.argv.slice(2), o = {}; let f = 'C:/Users/kokoa/.claude/furui-kaki.jsonl';
for (let i = 0; i < a.length; i++) { if (/^--/.test(a[i])) { o[a[i].slice(2)] = a[i + 1]; i++; } else { f = a[i]; } }
let rows = []; try { rows = fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean); } catch (e) { }
rows = rows.filter(r => (!o.kara || String(r.t) >= o.kara) && (!o.made || String(r.t).slice(0, 10) <= o.made));
const ms = t => Date.parse(String(t).replace(' ', 'T'));
const key = r => JSON.stringify(r.args || []);
const out = { file: f, gyou: rows.length, kotowatta: 0, kotowari_sugi_mikomi: 0, kimenaoshi: 0, tooranai_mama: 0, tooshita: 0, hi: {} };
rows.forEach((r, i) => {
  const d = String(r.t).slice(0, 10); out.hi[d] = out.hi[d] || { kotowatta: 0, tooshita: 0 };
  if (r.kekka === '通した') { out.tooshita++; out.hi[d].tooshita++; return; }
  if (r.kekka !== '断った') { return; }
  out.kotowatta++; out.hi[d].kotowatta++;
  const t0 = ms(r.t), nx = rows.slice(i + 1).find(x => x.kekka === '通した' && ms(x.t) - t0 <= 600000 && ms(x.t) >= t0 && (key(x) === key(r) || (x.args || [])[1] === (r.args || [])[1]));
  if (!nx) { out.tooranai_mama++; } else if (key(nx) === key(r)) { out.kotowari_sugi_mikomi++; } else { out.kimenaoshi++; }
});
console.log(JSON.stringify(out, null, 1));
