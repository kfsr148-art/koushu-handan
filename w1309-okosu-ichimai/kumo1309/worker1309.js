#!/usr/bin/env node
// worker1309.js - one helper of kumo1309.js (copies only: the queue is the local store given, the clock is KAKARI_NOW).
//   node worker1309.js <bin dir> <idle-wake.js> <store dir> <ichidai|nidaime> <log file> <tmp dir> <start ms> <id> <end ms>
//   The clock: KAKARI_NOW = 1800000000 + one minute for every MSPM real ms since <start>.
//   Loop (as the real helper is woken): when not holding a paper, ask retsuToreru() of the given idle-wake.js which frames
//   can be taken; take from those frames with toru-na <frame> (no paper named: kakari.js picks a paper this machine can do);
//   mite: split (wakeru) when it says so or write the reason (wakenai); a minute at a time; sumi at the end.
//   Around every look the queue is read before and after: a paper this machine can do that stayed free the whole time while
//   its frame was not in the answer is a miss (logged). Every look / take / end / miss goes into the log (JSON lines).
'use strict';
const fs = require('fs'), path = require('path');
const [bin, IW, storeDir, who, logF, tmp, startS, id, endS] = process.argv.slice(2);
const MSPM = 60, T0 = 1800000000, start = Number(startS), NAI = 'nai-w1309';
process.env.KAKARI_STORE = storeDir; process.env.KAKARI_ME = who; process.env.KAKARI_FREE_MB = '8000';
const K0 = require(path.join(bin, 'kakari.js')), st = K0.dirStore(storeDir);
const R = require('./retsu.js').load(IW, bin);
const root = path.join(tmp, 'root-' + id); fs.mkdirSync(root, { recursive: true }); fs.writeFileSync(path.join(root, 'job-stack.json'), '{}');
// the local store writes a file by truncating it first: a read at that moment sees a half file (JSON error); such a call is made again
const again = fn => (...a) => { for (let i = 0; ; i++) { try { return fn(...a); } catch (e) { if (i > 50 || !/JSON/.test(String(e && e.message))) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 3); } } };
const K = {}; for (const k of Object.keys(K0)) K[k] = typeof K0[k] === 'function' ? again(K0[k]) : K0[k];
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.max(0, ms));
const vmin = () => Math.max(0, Math.floor((Date.now() - start) / MSPM));
const tick = () => { process.env.KAKARI_NOW = String(T0 + vmin() * 60); return T0 + vmin() * 60; };
const log = o => fs.appendFileSync(logF, JSON.stringify(Object.assign({ who, id, t: Date.now(), vm: vmin() }, o)) + '\n');
const narabi = again(() => JSON.parse(st.get('narabi/narabi.json').text));
const kamiText = k => { try { return fs.readFileSync(path.join(storeDir, 'shigoto', k), 'utf8'); } catch (e) { return ''; } };
const dekiru = k => !kamiText(k).includes(NAI);   // the test's own view: a paper naming the path under ~/.claude/nai-w1309 can not be done here
const readJob = t => ({ min: Number((/仕事：([0-9]+)/.exec(t) || [])[1]) || 0, can: /分けられる：はい/.test(t), file: (/触る：(\S+)/.exec(t) || [])[1] || '' });
// free papers this machine can do: frame|paper
function freeDekiru(d) {
  const out = new Set();
  for (const x of d.items) {
    if (x.sumi || x.taken || x.temachi) continue;
    const ks = x.wake ? K.wakeAki(x) : (x.kami || []).filter(k => !(x.kamiSumi || []).includes(k));
    for (const k of ks) if (dekiru(k)) out.add(x.waku + '|' + k);
  }
  return out;
}
// nothing left for anyone: every frame done, or split with no runner and only papers that can not be done here
const owari = d => d.items.every(x => x.sumi || (x.wake && !x.taken && !(x.hashiru || []).length && K.wakeAki(x).every(k => !dekiru(k))));
let nf = 0;
process.on('uncaughtException', e => { log({ ev: 'crash', e: String(e && e.stack || e).slice(0, 400) }); process.exit(1); });
process.on('exit', () => log({ ev: 'bye' }));
function look() {
  const b = freeDekiru(narabi());
  const now = tick(); let r;
  try { r = R.call(root, now); } catch (e) { log({ ev: 'lookErr', e: String(e && e.message || e).slice(0, 200) }); return null; }
  if (/読めない/.test(r.why)) { log({ ev: 'yomenai', why: r.why }); return null; }
  const a = freeDekiru(narabi()), rt = new Set(r.waku);
  const miss = [...b].filter(s => a.has(s) && !rt.has(s.split('|')[0]));
  log({ ev: 'look', rt: r.waku, free: a.size, why: r.why });
  if (miss.length) log({ ev: 'miss', kami: miss });
  return r.waku;
}
function pick(rt) {
  for (const w of rt) {
    tick(); const r = K.toruNa(st, who, w, '');
    if (r.hoka) log({ ev: 'hoka', waku: w });
    if (r.yarenai) log({ ev: 'yarenaiToru', waku: w, nai: r.yarenai });
    if (r.waku && !r.tsuzuki) {
      const x = narabi().items.find(y => y.waku === String(w));
      const k = r.kami || (x.kami || []).filter(k2 => !(x.kamiSumi || []).includes(k2))[0];
      return { waku: String(w), kami: k };
    }
  }
  return null;
}
sleep(start - Date.now());
const end = Number(endS); let h = null, empty = 0, lastNobasu = -99;
const release = how => { log({ ev: 'end', kami: h.kami, how }); h = null; };
const decide = () => {
  tick(); const m = K.mite(st, who, h.waku, h.kami);
  if (m.suru !== 'wakeru') return;
  if (h.can && h.rest >= 10) {
    const k = Math.min(4, Math.max(2, Math.ceil(h.rest / 15))), each = Math.ceil(h.rest / k), ps = [];
    for (let i = 0; i < k; i++) { const p = path.join(tmp, 'w-' + id + '-' + (++nf) + '.md'); fs.writeFileSync(p, '# piece of ' + h.waku + '\n- 仕事：' + (i < k - 1 ? each : h.rest - each * (k - 1)) + '\n- 分けられる：はい\n- 触る：f-' + h.waku + '-' + id + '-' + nf + '\n'); ps.push(p); }
    tick(); const r = K.wakeru(st, who, h.waku, ps, h.kami);
    if (r.waketa) { release('wakeru-' + r.shu); return; }
    log({ ev: 'wakeruDame', why: r.why });
  }
  tick(); K.wakenai(st, who, h.waku, h.kami, h.can ? '残りが10分より小さい' : '一つのファイルの一続きの直し');
};
while (Date.now() < end) {
  if (h && vmin() - lastNobasu >= 5) { tick(); K.toruNa(st, who, h.waku, h.kami); lastNobasu = vmin(); }
  if (!h) {
    const rt = look();
    const p = rt && rt.length ? pick(rt) : null;
    if (!p) { if (owari(narabi())) { if (++empty >= 2) break; } sleep(30); continue; }
    empty = 0; const j = readJob(kamiText(p.kami));
    h = { waku: p.waku, kami: p.kami, rest: j.min, can: j.can };
    log({ ev: 'take', waku: p.waku, kami: p.kami, file: j.file, dekiru: dekiru(p.kami) });
    decide(); continue;
  }
  const m0 = vmin(); while (vmin() === m0) sleep(5);
  h.rest -= 1;
  if (h.rest <= 0) { tick(); const s = K.sumi(st, who, h.waku, h.kami); log({ ev: 'sumiKotae', dame: !!s.dame }); release('sumi'); continue; }
  decide();
}
