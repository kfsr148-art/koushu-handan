// 紙 1944：③ の外された形の候補（dict-kouho.json）ごとに、声のカナの台帳（vk.tsv＝origin/main の reports/voice-kana.tsv）の前例を引く。
//   芯（外された形の並びと前後 1 字）を、台帳の「声に渡した読み」（カタカナに寄せた物）に持つ行を集め、VOICEVOX のカナにその芯が canon で入っているかを数える。
//   前例が全部通っている芯は「前例どおり通る」、前例が無いか一本でも外れた芯は「辞書に足す」。
'use strict';
const fs = require('fs'), path = require('path');
const WT = process.argv[2], D = __dirname;
const { canon } = require(path.join(WT, 'tools/voice-yomi-gate.js'));
const kata = s => s.replace(/[\u3041-\u3096]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
const vk = fs.readFileSync(path.join(D, 'vk.tsv'), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => l.split('\t')).filter(c => c.length >= 3).map(c => [kata(c[1]), canon(c[2].replace(/['\/_、？]/g, ''))]);
const K = JSON.parse(fs.readFileSync(path.join(D, 'dict-kouho.json'), 'utf8'));
const RE = { A: /ニツ./, B: /.ツク/, C: /.ヘ./, D: /.シー/, E: /(?:ウニャ|ウニュ|ウニョ|マヒョ|マヒャ|カニャ|ダニャ|ジョウキャ|ウキャ|ウキュ|ウキョ|コニャ|ソニャ)/ };
const res = [];
for (const k of K) {
  const m = k.w.match(RE[k.kind]); const core = m ? m[0] : k.w;
  const rows = vk.filter(([y]) => y.includes(core));
  const ok = rows.filter(([y, c]) => c.includes(canon(core))).length;
  res.push({ ...k, core, rei: rows.length, ok });
}
let tsu = 0, tasu = [];
for (const r of res) { const pass = r.rei > 0 && r.ok === r.rei; if (pass) tsu++; else tasu.push(r); console.log((pass ? '通る' : '足す'), r.kind, r.w, '芯', r.core, '前例', r.rei, '通った', r.ok, r.names.length + '本'); }
console.log('前例どおり通る', tsu, '・辞書に足す候補', tasu.length);
fs.writeFileSync(path.join(D, 'dict-tasu.json'), JSON.stringify(tasu, null, 1));
