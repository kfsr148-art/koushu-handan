#!/usr/bin/env node
// worker1317.js - one worker of tameshi1317.js part B / M (copies only: the queue is the local store given).
//   node worker1317.js <kakari.js> <store dir> <ichidai|nidaime> <log file> <tmp dir> <start ms> <id> <end ms>
//   The clock: KAKARI_NOW = 1800000000 + one minute for every MSPM real ms since <start>.
//   Loop: take a free paper as the runner does (toru-na <frame> --kami <paper>).
//     A whole job paper (no -wake- in the name) with "- 分け：N" is split at the take (wakeru; "- 順番：jun" -> --jun,
//     "- 順番：ji" -> the pieces say "分け N が済んでから" in words, "- 順番：nashi" -> pieces that can be done apart).
//     A piece: first the worker looks, as a real worker reading its paper does, whether the piece before it is done
//     (its name and every rest paper of it in kamiSumi). If not, it is an early take: the paper goes back mid-way (tochuu,
//     the same words) and "hayai" is logged - what frames 1314 / 1316 did. A piece with "- 途中：はい" goes back once
//     mid-way with the rest. Otherwise the minutes are worked and sumi.
'use strict';
const fs = require('fs'), path = require('path');
const [KJ, storeDir, who, logF, tmp, startS, id, endS] = process.argv.slice(2);
const MSPM = 40, T0 = 1800000000, start = Number(startS), end = Number(endS);
const K0 = require(KJ), st = K0.dirStore(storeDir);
// the local store writes a file by truncating it first: a read at that moment sees a half file (JSON error). Such a call
//   threw before it wrote anything, so it is made again (the real store, GitHub contents, has no such half file).
const again = fn => (...a) => { for (let i = 0; ; i++) { try { return fn(...a); } catch (e) { if (i > 80 || !/JSON/.test(String(e && e.message))) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 3); } } };
const K = {}; for (const k of Object.keys(K0)) K[k] = typeof K0[k] === 'function' ? again(K0[k]) : K0[k];
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.max(0, ms));
const vmin = () => Math.max(0, Math.floor((Date.now() - start) / MSPM));
const tick = () => { process.env.KAKARI_NOW = String(T0 + vmin() * 60); };
const log = o => fs.appendFileSync(logF, JSON.stringify(Object.assign({ who, id, t: Date.now(), vm: vmin() }, o)) + '\n');
const narabi = again(() => JSON.parse(st.get('narabi/narabi.json').text));
const kamiText = k => { try { return fs.readFileSync(path.join(storeDir, 'shigoto', k), 'utf8'); } catch (e) { return ''; } };
const val = (t, k) => (new RegExp('- ' + k + '：(\\S+)').exec(t) || [])[1] || '';
let nf = 0;
const file = text => { const p = path.join(tmp, 'w-' + id + '-' + (++nf) + '.md'); fs.writeFileSync(p, text); return p; };
process.on('uncaughtException', e => { log({ ev: 'crash', e: String(e && e.stack || e).slice(0, 400) }); process.exit(1); });
process.on('exit', () => log({ ev: 'bye' }));
// the piece before: "分け N が済んでから" -> the N-th name of the wakeKai row that holds this piece (rest papers: the base name)
function maeOf(x, k, t) {
  const m = /分け\s*([0-9]+)\s*が済んでから/.exec(t) || /- 前：([0-9]+)/.exec(t); if (!m) return '';
  const base = k.replace(/(-tsuzuki-[0-9]+)+\.md$/, '.md');
  const r = (x.wakeKai || []).find(z => (z.kami || []).includes(base)); return r ? r.kami[Number(m[1]) - 1] || '' : '';
}
const sunda = (x, p) => { const b = p.replace(/\.md$/, ''); const all = (x.kami || []).filter(k => k === p || k.startsWith(b + '-tsuzuki-')); return all.length > 0 && all.every(k => (x.kamiSumi || []).includes(k)) && !x.temachi; };
function pick() {
  for (const x of K.juni(narabi().items)) {
    if (x.sumi || x.temachi) continue;
    const ks = x.wake && !x.taken ? K.wakeAki(x) : (!x.taken ? (x.kami || []).filter(k => !(x.kamiSumi || []).includes(k)) : []);
    for (const k of ks) { tick(); const r = K.toruNa(st, who, x.waku, k); if (r.hoka) log({ ev: 'hoka', kami: k }); if (r.maeMada) log({ ev: 'maeMada', kami: k }); if (r.waku && r.kami === k && !r.tsuzuki) return { waku: x.waku, kami: k }; }
  }
  return null;
}
sleep(start - Date.now());
let empty = 0;
while (Date.now() < end) {
  const p = pick();
  if (!p) { if (narabi().items.every(x => x.sumi || x.temachi)) { if (++empty >= 3) break; } sleep(20); continue; }
  empty = 0;
  const t = kamiText(p.kami), min = Number(val(t, '仕事')) || 1;
  log({ ev: 'take', kami: p.kami, waku: p.waku, file: val(t, '触る') });
  const waku = p.waku, k = p.kami;
  if (!/-wake-/.test(k) && Number(val(t, '分け')) >= 2) {   // a whole job: split it at the take
    const n = Number(val(t, '分け')), jun = val(t, '順番'), tc = val(t, '途中') === 'はい', ps = [];
    for (let i = 0; i < n; i++) ps.push(file('# piece ' + (i + 1) + ' of ' + waku + '\n- 仕事：' + Math.max(1, Math.round(min / n)) + '\n- 触る：f-' + waku + '-' + (i + 1) + '\n' +
      (i > 0 && jun === 'ji' ? '分け ' + i + ' が済んでから。\n' : '') + (i > 0 && jun === 'jun' ? '- 前：' + i + '\n' : '') + (i === 0 && tc ? '- 途中：はい\n' : '')));
    tick(); const r = K.wakeru(st, who, waku, ps, k, jun === 'jun');
    log({ ev: 'end', kami: k, how: r.waketa ? 'wakeru' : 'wakeruDame', why: r.why || '' });
    continue;
  }
  // a piece: is the one before it done?
  const x0 = narabi().items.find(y => y.waku === waku), mae = x0 ? maeOf(x0, k, t) : '';
  if (mae && !sunda(x0, mae)) {
    log({ ev: 'hayai', kami: k, mae });
    tick(); const r = K.tochuu(st, who, waku, file(t), k);
    log({ ev: 'end', kami: k, how: 'tochuu', temachi: !!r.temachi, rest: r.kami || '', dame: r.dame ? r.why : '' });
    continue;
  }
  const half = val(t, '途中') === 'はい' && !/-tsuzuki-/.test(k);
  const work = half ? Math.max(1, Math.floor(min / 2)) : min;
  const m0 = vmin(); while (vmin() < m0 + work && Date.now() < end) sleep(5);
  if (Date.now() >= end) { log({ ev: 'end', kami: k, how: 'kire' }); break; }
  if (half) {
    tick(); const r = K.tochuu(st, who, waku, file(t.replace('- 途中：はい\n', '').replace(/- 仕事：[0-9]+/, '- 仕事：' + Math.max(1, min - work))), k);
    log({ ev: 'end', kami: k, how: 'tochuu', rest: r.kami || '', dame: r.dame ? r.why : '' });
    continue;
  }
  tick(); const s = K.sumi(st, who, waku, k);
  log({ ev: 'end', kami: k, how: 'sumi', dame: s.dame ? s.why : '' });
}
