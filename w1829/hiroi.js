#!/usr/bin/env node
'use strict';
// hiroi.js — 紙 1829（する事 2）：この台の会話の記録（~/.claude/projects・読むだけ）の新しい方から、
//   各番の返し（最後の道具の後に出した字）の中で「済んでいない」と言う文を広く拾い、言い方の種類ごとに数える。
//   使い方：node w1829/hiroi.js --kara 0 --kazu 100 --nozoku <今の会話の id> --dasu <手元の置き場>
//   公開の置き場には数だけを出す。拾った文（本人の言葉・会話の番号を含みうる）は --dasu の手元にだけ書く。
const fs = require('fs');
const path = require('path');
const os = require('os');
const { kaeshiZenban } = require('./mada/lib/ban');

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const KARA = Number(arg('--kara') || 0), KAZU = Number(arg('--kazu') || 100);
const NOZOKU = arg('--nozoku') || '';
const DASU = arg('--dasu');

// 広い網（候補の言い方）。ここで拾った物を手で読んで表（mada/lib/iikata.js）を決める
const AMI = [
  ['まだ〜ていない/ません', /まだ[^。\n]{0,30}?(?:てい|でい)(?:ない|ません)/],
  ['まだ〜ない(その他)', /まだ[^。\n]{0,20}?(?:ない|ません|無い)/],
  ['まだです/まだ〜のまま', /まだ(?:です|のまま|残|途中|未)/],
  ['残っている/残る', /残って(?:いる|います|いて|る)|残ったまま|が残る/],
  ['済んでいない', /済んで(?:い|お)?(?:ない|ません)/],
  ['出ていない', /出て(?:い)?(?:ない|ません)/],
  ['終わっていない', /終わって(?:い)?(?:ない|ません)/],
  ['入っていない', /入って(?:い)?(?:ない|ません)/],
  ['届いていない', /届いて(?:い)?(?:ない|ません)/],
  ['押していない/押せていない', /(?:押して|押せて|push して|pushして)(?:い)?(?:ない|ません)/],
  ['直っていない', /直って(?:い)?(?:ない|ません)/],
  ['来ていない', /来て(?:い)?(?:ない|ません)/],
  ['未〜', /未(?:着手|完|済|反映|対応|解決|処理|了|push|コミット|確認|実装|完了)/],
  ['〜のまま', /(?:無い|ない|止まった|開いた|赤い|古い)まま/],
  ['〜待ち', /(?:の|が)?待ち(?:です|のまま|の状態|になって)/],
];

function shinsaki(n0, n) {
  const root = path.join(os.homedir(), '.claude', 'projects');
  const all = [];
  for (const d of fs.readdirSync(root)) {
    const dd = path.join(root, d);
    let st; try { st = fs.statSync(dd); } catch (e) { continue; }
    if (!st.isDirectory()) continue;
    for (const f of fs.readdirSync(dd)) {
      if (!/\.jsonl$/i.test(f)) continue;
      if (NOZOKU && f.startsWith(NOZOKU)) continue;
      const p = path.join(dd, f);
      try { all.push([fs.statSync(p).mtimeMs, p]); } catch (e) { }
    }
  }
  all.sort((a, b) => b[0] - a[0]);
  return all.slice(n0, n0 + n).map(x => x[1]);
}

function bun(t) { return t.split(/(?<=[。！？\n])/).map(s => s.trim()).filter(Boolean); }

if (require.main === module) {
  const files = shinsaki(KARA, KAZU);
  const kazu = {}; AMI.forEach(([k]) => kazu[k] = { bun: 0, kaiwa: new Set() });
  const rows = [];
  let ban = 0, kaeshiAri = 0;
  files.forEach((f, fi) => {
    for (const b of kaeshiZenban(f)) {
      ban++; if (b.kaeshi) kaeshiAri++;
      for (const s of bun(b.kaeshi)) {
        const hit = AMI.filter(([, re]) => re.test(s)).map(([k]) => k);
        if (!hit.length) continue;
        // 一つの文は一番前の種類に数える（重なりを二重に数えない）
        const k = hit[0]; kazu[k].bun++; kazu[k].kaiwa.add(fi);
        rows.push([fi, b.i, b.dougu, k, s.replace(/\s+/g, ' ').slice(0, 400)].join('\t'));
      }
    }
  });
  console.log(`会話 ${files.length}・番 ${ban}・返しのある番 ${kaeshiAri}`);
  for (const [k] of AMI) console.log(`${k}\t文 ${kazu[k].bun}\t会話 ${kazu[k].kaiwa.size}`);
  if (DASU) {
    fs.mkdirSync(DASU, { recursive: true });
    fs.writeFileSync(path.join(DASU, `hiroi-${KARA}-${KAZU}.tsv`), rows.join('\n') + '\n', 'utf8');
    fs.writeFileSync(path.join(DASU, `files-${KARA}-${KAZU}.txt`), files.join('\n') + '\n', 'utf8');
  }
}

module.exports = { shinsaki, bun, AMI };
