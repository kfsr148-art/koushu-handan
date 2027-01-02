#!/usr/bin/env node
// 枠 1324 の試し（台帳・写し）：node tameshi-daichou.js <ledger-close.js の道> [--out <JSON の道>]
//   一時の置き場（LC_ROOT）に台帳の写しを作り、終わりの札（知らせの件名）で枠を閉じる道（ledger-close.js）を刻を進めて回す。
//   枠 9201 証拠が揃う／9202 証拠の表が無い（2 時間の刻で足してから二枚目の札）／9203 確かめ待ち（見る刻 +60 分・刻の前に証拠を足す）／9204 確かめ待ち（足さない）。
//   数える物：kaketaSumi＝済になった時にその枠の証拠が欠けていた数（試しが自分で知っている欠け）・kitaMatsu＝見る刻を過ぎても「確かめ待ち」の行の数。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const a = process.argv.slice(2), LC = path.resolve(a[0] || path.join(os.homedir(), '.claude', 'ledger-close.js'));
const outF = a.indexOf('--out') >= 0 ? a[a.indexOf('--out') + 1] : '';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w1324-daichou-')), AK = path.join(tmp, 'akashi'); fs.mkdirSync(AK);
const T0 = Math.floor(new Date(2027, 0, 3, 4, 0, 0).getTime() / 1000);
const at = n => '2027-01-03 03:5' + (n - 9200) + ':00';
const rows = ['受領時刻\t番号\t項目\t状態'];
for (const n of [9201, 9202, 9203, 9204]) rows.push(at(n) + '\t橋（文書の枠を読む）\t（橋）枠 ' + n + '（01-03 03:5x センコ）：試しの枠 ' + n + '\t未了：受領');
fs.writeFileSync(path.join(tmp, 'orders-open.tsv'), rows.join('\n') + '\n');
fs.writeFileSync(path.join(tmp, 'frames-in.jsonl'), [9201, 9202, 9203, 9204].map(n => JSON.stringify({ at: at(n) })).join('\n') + '\n');
const SHA = '709ce55ecf';
const soroi = { kotoKazu: 2, koto: [{ no: 1, shou: [{ shu: 'commit', sha: SHA }] }, { no: 2, shou: [{ shu: 'kazu', atai: 0 }] }] };
const matsu = { kotoKazu: 2, koto: [{ no: 1, shou: [{ shu: 'commit', sha: SHA }] }, { no: 2, matsu: { miru: T0 + 3600 } }] };
const kaku = (n, o) => fs.writeFileSync(path.join(AK, n + '.json'), JSON.stringify(o));
const shin = {};   // 枠 → 今の証拠が揃っているか（試しが知っている真）
const run = (t, title, n) => {
  if (n) fs.writeFileSync(path.join(tmp, 'work-note.txt'), '件名: 枠 ' + n + ' 試し\n枠: ' + at(n) + '\n');
  const r = cp.spawnSync(process.execPath, [LC, title], { env: Object.assign({}, process.env, { LC_ROOT: tmp.replace(/\\/g, '/'), LC_NOTE: '', LC_PART: path.join(tmp, 'part.json'), AKASHI_DIR: AK, KAKARI_NOW: String(t), KAKARI_REPO: path.join(os.homedir(), 'Desktop', 'mahjong', 'koushu-handan') }), encoding: 'utf8', timeout: 30000 });
  return r.status;
};
const res = { lc: LC, kaketaSumi: 0, snap: {} }, sumiMae = new Set();
const mite = label => {
  const ls = fs.readFileSync(path.join(tmp, 'orders-open.tsv'), 'utf8').split(/\r?\n/).slice(1).filter(Boolean).map(l => l.split('\t'));
  const t = Number(label.t), s = {};
  for (const c of ls) {
    const n = (/枠 ([0-9]+)/.exec(c[2]) || [])[1]; s[n] = c[3].slice(0, 24);
    if (/^済/.test(c[3]) && !sumiMae.has(n)) { sumiMae.add(n); if (!shin[n]) res.kaketaSumi++; }
  }
  const kita = ls.filter(c => { const m = /確かめ待ち（枠 [0-9・]+ の証拠・([0-9-]+ [0-9:]+) に見る/.exec(c[3]); if (!m) return false; const p = m[1].split(/[- :]/).map(Number); return t >= new Date(p[0], p[1] - 1, p[2], p[3], p[4]).getTime() / 1000; }).length;
  res.snap[label.na] = { jou: s, kitaMatsu: kita };
};
kaku(9201, soroi); shin[9201] = true; shin[9202] = false; kaku(9203, matsu); shin[9203] = false; kaku(9204, matsu); shin[9204] = false;
for (const n of [9201, 9202, 9203, 9204]) run(T0, '✅ 終わりました（試し）', n);
mite({ na: '0分', t: T0 });
run(T0 + 1800, '📣 試し（終わりの札でない）'); mite({ na: '30分', t: T0 + 1800 });
kaku(9203, soroi); shin[9203] = true;   // 朝の回を見て証拠を足した
run(T0 + 3600, '📣 試し（終わりの札でない）'); mite({ na: '1時間', t: T0 + 3600 });
kaku(9202, soroi); shin[9202] = true;   // 残りを取った台が証拠を足して二枚目の札
run(T0 + 7200, '✅ 終わりました（試し・二枚目）', 9202); mite({ na: '2時間', t: T0 + 7200 });
res.tmp = tmp;
const j = JSON.stringify(res, null, 1); console.log(j); if (outF) fs.writeFileSync(outF, j + '\n');
