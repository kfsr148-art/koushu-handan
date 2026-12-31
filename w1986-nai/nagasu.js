#!/usr/bin/env node
'use strict';
// nagasu.js — 紙 1986（試し・する事 4）：会話の記録（jsonl）の一覧を、番ごとに mada/lib/shouko.js の kensa に通して、「無い」の言い切り（紙 1986 で足した物）だけを数える。読むだけ。
//   node w1986-nai/nagasu.js --list <一覧.txt> --kara 0 --kazu 200 --dasu <手元の置き場> [--nozoku <字>]
//   一覧の道に nidaime-jobs が入る物を「二代目」、ほかを「会話」と数える。出すのは数だけ。止めた文と、その番の道具の名と入力の頭は --dasu の手元にだけ書く（公開の置き場には書かない）。
const fs = require('fs');
const path = require('path');
const { gyou, wakeru } = require('./mada/lib/ban');
const { kensa } = require('./mada/lib/shouko');

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const LIST = arg('--list'), KARA = Number(arg('--kara') || 0), KAZU = Number(arg('--kazu') || 200), DASU = arg('--dasu'), NOZOKU = arg('--nozoku');
const files = fs.readFileSync(LIST, 'utf8').split('\n').map(s => s.trim()).filter(Boolean).filter(f => !NOZOKU || !f.includes(NOZOKU)).slice(KARA, KARA + KAZU);
const s = {};
const kazoe = (g, k, n = 1) => { s[g] = s[g] || { kaiwa: 0, ban: 0, nai: 0, ok: 0, tometa: 0, tometaBan: 0, msMax: 0, msSum: 0 }; s[g][k] += n; };
const naka = [];
for (const f of files) {
  const g = /nidaime-jobs/.test(f) ? 'nidaime' : 'kaiwa';
  const rows = gyou(f); if (!rows) continue;
  kazoe(g, 'kaiwa');
  const bans = wakeru(rows);
  bans.forEach((ban, bi) => {
    if (!ban.kaeshi) return;
    const t0 = process.hrtime.bigint();
    const r = kensa(ban.kaeshi, ban.tools, ban.tanomi);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    kazoe(g, 'ban'); kazoe(g, 'msSum', ms); if (ms > s[g].msMax) s[g].msMax = ms;
    const ng = r.ng.filter(x => /^nai/.test(x.shu)), ok = r.ok.filter(x => /^nai/.test(x.shu));
    kazoe(g, 'nai', ng.length + ok.length); kazoe(g, 'ok', ok.length); kazoe(g, 'tometa', ng.length);
    if (ng.length) {
      kazoe(g, 'tometaBan');
      const dougu = ban.tools.map(t => t.name + ':' + JSON.stringify(t.input || {}).slice(0, 160)).join(' ｜ ');
      for (const x of ng) naka.push(['止めた', g, path.basename(path.dirname(f)) + '/' + path.basename(f), bi, x.na, x.shu, x.dou, x.bun, ban.tools.length, dougu].join('\t'));
    }
    for (const x of ok) naka.push(['通した', g, path.basename(f), bi, x.na, x.shu, x.dou, x.bun].join('\t'));
  });
}
console.log(JSON.stringify({ kara: KARA, kazu: files.length, s }));
if (DASU) { fs.mkdirSync(DASU, { recursive: true }); fs.writeFileSync(path.join(DASU, `nai-${KARA}.tsv`), naka.join('\n') + (naka.length ? '\n' : ''), 'utf8'); fs.writeFileSync(path.join(DASU, `kazu-${KARA}.json`), JSON.stringify(s), 'utf8'); }
