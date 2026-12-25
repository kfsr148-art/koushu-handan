// 枠 507：方言ひとつについて、人格×語り口×鳥龍際の印×攻守×頭の一言の候補×書いた文の鍵（48）×変わり型を全部回し、
// 本体の advCompose が組む声の名（予備の名も）を全部書く。乱数の数え（w507-reach.js）で拾えないまれな組の取りこぼしを塞ぐため。
// 使い方（リポジトリ直下）：node tools/w507-enum.js <方言|std> <出し先.json>
const fs = require('fs'); const X = require('./w507-enumh.js');
const dial = process.argv[2] === 'std' ? '' : process.argv[2]; const TONES = X.ADV_TONE_KEYS;
const KEYS = new Set(); for (const t in (X.ADV_W477[dial] || X.ADV_W477[''] || {})) for (const k in X.ADV_W477[dial][t]) KEYS.add(k);
const OMOS = []; for (const k in X.ADV_OMO) for (const s in X.ADV_OMO[k]) OMOS.push(s);
const names = new Set(); let runs = 0, errs = 0; const t0 = Date.now();
const texts = {}; X.__g.__recDV = (n, t) => { if (!(n in texts)) texts[n] = t; };   // 声の名→字（作り直しの台本に使う）
for (const tone of TONES) for (const tm of ['', 'dere', 'tsun']) for (let fl = 0; fl < 4; fl++) for (const at of [true, false]) {
  X.setTone(tone, dial, tm); X.setFlags(fl === 1, fl === 2, fl === 3); const m = tm === 'dere' ? 'd' : tm === 'tsun' ? 't' : 'n';
  const uniq = [...new Set(X.advHeadCands(at, tone, dial, m))];
  for (const hd of uniq) for (const k of KEYS) for (const wv of [0, 1]) for (const ov of [0, 1]) for (const big of [false, true]) {
    if (ov && (wv || big)) continue;
    const lines = [[{ ws: k, f: { n: 3, m: 2, turn: 6, yomi: '萬子（マンズ）', lab: '白', lab2: '中', cut: '東', keep: '南' } }]];
    const ctx = { attack: at, vkey: tone, lines, scene: '', omo: ov ? OMOS.slice(0, 3) : null, wordc: [], big, w: true, wv: { [k]: wv }, olines: lines, headPick: { [dial + ':' + tone + ':' + m]: hd } };
    try { const r = X.advCompose(ctx, tone); r.audio.forEach(a => { names.add(a.name); if (a.fb) names.add(a.fb); }); } catch (e) { errs++; }
    runs++;
  }
}
fs.writeFileSync(process.argv[3], JSON.stringify({ dial: process.argv[2], runs, errs, keys: KEYS.size, names: [...names], texts: Object.fromEntries([...names].filter(n => n in texts).map(n => [n, texts[n]])) }));
console.log(process.argv[2], 'runs', runs, 'errs', errs, 'keys', KEYS.size, 'names', names.size, 'sec', Math.round((Date.now() - t0) / 1000));
