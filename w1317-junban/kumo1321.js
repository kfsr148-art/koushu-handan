#!/usr/bin/env node
// kumo1321.js - frame 1321 piece 2: 12 workers at once, two rounds, on a cloud runner, for the before (mae/kakari.js) and the
//   after (ato/kakari.js), counted the same way. Copies only: the queue is a local store (KAKARI_STORE) under a temp dir, the clock
//   is KAKARI_NOW. The real queue (koushu-state nidaime narabi/), gh and ntfy are not touched. No secret is used.
//   The workers are worker1317.js (as they are). The jobs are the jobs of tameshi1317.js part B: ordered by --jun 4, ordered in
//   words ("分け N が済んでから") 4, apart 4; three of the ordered have a first piece that goes back mid-way once.
//   node kumo1321.js hakaru --kakari <kakari.js> --ban mae|ato --kai 1|2 --out <json> [--work <dir>] [--nagasa <ms>]
//   node kumo1321.js matome --dir <dir with the json files, any depth> --md <md>
//   Counts (from the log only, not from kakari.js):
//     hayai  = takes of an ordered piece before the piece before it (and every rest paper of it) was done
//     niju   = two workers holding the same paper at once
//     atta   = takes of an ordered piece after the piece before it was done (junTake - hayai)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2), mode = argv[0], argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };

function hakaru() {
  const KJ0 = path.resolve(argOf('--kakari')), ban = argOf('--ban') || '?', kai = Number(argOf('--kai')) || 1;
  const out = path.resolve(argOf('--out') || ('kekka-' + ban + '-' + kai + '.json'));
  const nagasa = Number(argOf('--nagasa')) || 90000;   // the real window; the workers end by themselves when all jobs are done
  const work = path.resolve(argOf('--work') || os.tmpdir());
  const tmp = fs.mkdtempSync(path.join(work, 'k1321-'));
  const bin = path.join(tmp, 'bin'); fs.mkdirSync(bin);
  fs.copyFileSync(KJ0, path.join(bin, 'kakari.js'));
  const storeDir = path.join(tmp, 'store');
  for (const d of ['narabi', 'shigoto', 'kekka', 'temachi', '_main']) fs.mkdirSync(path.join(storeDir, d), { recursive: true });
  Object.assign(process.env, { KAKARI_STORE: storeDir, KAKARI_SAIYUSEN_DIR: tmp, KAKARI_FREE_MB: '8000', KAKARI_IKI_MAI_S: '0', KAKARI_HOME: tmp, KAKARI_NOFETCH: '1', KAKARI_NOW: '1800000000' });
  const K = require(path.join(bin, 'kakari.js')), st = K.dirStore(storeDir);
  const narabi = () => JSON.parse(st.get('narabi/narabi.json').text);
  const putKami = (name, text) => fs.writeFileSync(path.join(storeDir, 'shigoto', name), text);
  const JOBS = [['jun', 30, 3, 1], ['ji', 24, 3, 1], ['nashi', 24, 3, 0], ['jun', 20, 2, 0], ['ji', 30, 2, 0], ['nashi', 30, 2, 0],
    ['jun', 36, 3, 0], ['ji', 20, 2, 1], ['nashi', 18, 3, 0], ['jun', 24, 2, 0], ['ji', 36, 3, 0], ['nashi', 20, 2, 0]].map(([jun, min, n, tc]) => ({ jun, min, n, tc }));
  JOBS.forEach((j, i) => { const w = String(9801 + i), name = 'w' + w + '-j.md';
    putKami(name, '# job ' + w + '\n- 仕事：' + j.min + '\n- 分け：' + j.n + '\n- 順番：' + j.jun + '\n- 触る：f-' + w + '\n' + (j.tc ? '- 途中：はい\n' : ''));
    K.ireruKami(st, w, 0, { kami: name }); });
  const worker = path.join(__dirname, 'worker1317.js');
  const start = Date.now() + 4000, end = start + nagasa, logF = path.join(tmp, 'log.jsonl'); fs.writeFileSync(logF, '');
  const ps = [];
  for (let i = 0; i < 12; i++) {
    const who = (i + kai) % 2 ? 'nidaime' : 'ichidai';
    ps.push(cp.spawn(process.execPath, [worker, path.join(bin, 'kakari.js'), storeDir, who, logF, tmp, String(start), String(i), String(end)],
      { env: Object.assign({}, process.env), stdio: 'ignore', windowsHide: true }));
  }
  const byes = () => fs.readFileSync(logF, 'utf8').split('\n').filter(l => /"ev":"bye"/.test(l)).length;
  const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  const lim = end + 10000; while (byes() < 12 && Date.now() < lim) sleep(200);
  const left = 12 - byes(); ps.forEach(p => { try { p.kill(); } catch (e) { } });
  const L = fs.readFileSync(logF, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return { ev: 'badline' }; } });
  const crash = L.filter(e => e.ev === 'crash').map(e => e.who + ' ' + e.id + ' ' + e.e);
  const its = narabi().items;
  const iv = {}; for (const e of L) { if (e.ev === 'take') (iv[e.kami] = iv[e.kami] || []).push({ id: e.id, a: e.t, b: Infinity }); if (e.ev === 'end') { const r = (iv[e.kami] || []).find(z => z.id === e.id && z.b === Infinity); if (r) r.b = e.t; } }
  let niju = 0; for (const k in iv) { const a = iv[k]; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i].a < a[j].b && a[j].a < a[i].b) niju++; }
  const sumiT = {}; for (const e of L) if (e.ev === 'end' && e.how === 'sumi' && !e.dame) sumiT[e.kami] = e.t;
  const restOf = {}; for (const e of L) if (e.ev === 'end' && e.how === 'tochuu' && e.rest) restOf[e.kami] = e.rest;
  const doneT = k => { let t = Infinity, c = k; for (let i = 0; i < 10 && c; i++) { if (restOf[c]) { c = restOf[c]; continue; } t = sumiT[c] == null ? Infinity : sumiT[c]; break; } return t; };
  const maeName = (x, k) => { let tx = ''; try { tx = fs.readFileSync(path.join(storeDir, 'shigoto', k), 'utf8'); } catch (e) { } const m = /分け\s*([0-9]+)\s*が済んでから/.exec(tx) || /- 前：([0-9]+)/.exec(tx); if (!m) return ''; const base = k.replace(/(-tsuzuki-[0-9]+)+\.md$/, '.md'); const r = (x.wakeKai || []).find(z => (z.kami || []).includes(base)); return r ? r.kami[Number(m[1]) - 1] || '' : ''; };
  let hayai = 0, junTake = 0;
  for (const e of L.filter(e => e.ev === 'take')) { const x = its.find(y => y.waku === e.waku); const mn = x && maeName(x, e.kami); if (!mn) continue; junTake++; if (!(doneT(mn) < e.t)) hayai++; }
  const r = { ban, kai, kakari: path.basename(path.dirname(KJ0)) + '/' + path.basename(KJ0), junTake, hayai, atta: junTake - hayai, niju,
    hayaiWorker: L.filter(e => e.ev === 'hayai').length, sumi: its.filter(x => x.sumi).length, jobs: its.length, temachi: its.filter(x => x.temachi).length,
    left, takes: L.filter(e => e.ev === 'take').length, tochuu: L.filter(e => e.ev === 'end' && e.how === 'tochuu').length,
    maeMada: L.filter(e => e.ev === 'maeMada').length, hoka: L.filter(e => e.ev === 'hoka').length,
    sumiIchidai: L.filter(e => e.how === 'sumi' && e.who === 'ichidai').length, sumiNidaime: L.filter(e => e.how === 'sumi' && e.who === 'nidaime').length,
    crash, nagasaMs: Math.max(0, ...L.map(e => e.t || 0)) - start, os: process.platform + ' ' + os.release(), node: process.version };
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(r, null, 1));
  console.log(JSON.stringify(r));
}

function matome() {
  const dir = path.resolve(argOf('--dir')), md = path.resolve(argOf('--md'));
  const all = []; const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.json$/.test(f)) { try { all.push(JSON.parse(fs.readFileSync(p, 'utf8'))); } catch (e) { } } } };
  if (fs.existsSync(dir)) walk(dir);
  all.sort((a, b) => (a.ban === b.ban ? a.kai - b.kai : (a.ban === 'mae' ? -1 : 1)));
  const sum = (b, k) => all.filter(x => x.ban === b).reduce((s, x) => s + (Number(x[k]) || 0), 0);
  const L = [];
  L.push('# w1321 12人同時の二回を雲で測った（kakari.js の前と後・写しの列）', '');
  L.push('- 前＝w1317-junban/mae/kakari.js・後＝w1317-junban/ato/kakari.js。働き手は w1317-junban/worker1317.js（12 本同時・一代目 6・二代目 6）。');
  L.push('- 仕事 12：--jun の順 4・字の順（「分け N が済んでから」）4・順の無い紙 4。順の付いた紙のうち 3 つは一枚目が一度途中で返る。分ける・取る・途中で返す・済みにする。');
  L.push('- 数え方（前と後で同じ・記録から数える）：前の紙が済む前に取られた数＝順の付いた紙を、前の紙（とその続きの紙の全部）が済む前に取った回数／二重に取られた数＝同じ紙を二つの手が同時に持った回数／合った数＝順の付いた紙を、前の紙が済んでから取った回数。');
  L.push('- 本物の列・gh・ntfy・koushu-state には触らない。秘密は使わない。', '');
  L.push('| 版 | 回 | 前の紙が済む前に取られた | 二重に取られた | 合った | 順の付いた紙を取った | 済んだ仕事 | 手待ち | 残った手 | 落ちた手 | 長さ(秒) |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const x of all) L.push('| ' + x.ban + ' | ' + x.kai + ' | ' + x.hayai + ' | ' + x.niju + ' | ' + x.atta + ' | ' + x.junTake + ' | ' + x.sumi + '/' + x.jobs + ' | ' + x.temachi + ' | ' + x.left + ' | ' + (x.crash || []).length + ' | ' + Math.round((x.nagasaMs || 0) / 1000) + ' |');
  L.push('');
  for (const b of ['mae', 'ato']) { const n = all.filter(x => x.ban === b).length;
    L.push('- ' + (b === 'mae' ? '前' : '後') + '（' + n + ' 回）：前の紙が済む前に取られた ' + sum(b, 'hayai') + '／二重に取られた ' + sum(b, 'niju') + '／合った ' + sum(b, 'atta') + '（順の付いた紙を取った ' + sum(b, 'junTake') + ' 回のうち）／済んだ仕事 ' + sum(b, 'sumi') + '/' + sum(b, 'jobs') + '／手待ち ' + sum(b, 'temachi')); }
  const miss = ['mae-1', 'mae-2', 'ato-1', 'ato-2'].filter(k => !all.some(x => x.ban + '-' + x.kai === k));
  L.push('- 結果の無い本：' + (miss.length ? miss.join('・') : 'なし'));
  for (const x of all) if ((x.crash || []).length) L.push('- 落ちた手（' + x.ban + '・' + x.kai + '）：' + x.crash.slice(0, 3).map(s => '`' + String(s).slice(0, 160).replace(/[|`\n]/g, ' ') + '`').join(' '));
  L.push('', '<details><summary>各本の細かい数</summary>', '', '```');
  for (const x of all) L.push(JSON.stringify(Object.assign({}, x, { crash: (x.crash || []).length })));
  L.push('```', '</details>', '');
  fs.mkdirSync(path.dirname(md), { recursive: true });
  fs.writeFileSync(md, L.join('\n'));
  console.log(L.join('\n'));
}

if (mode === 'hakaru') hakaru();
else if (mode === 'matome') matome();
else { console.log('node kumo1321.js hakaru --kakari <kakari.js> --ban mae|ato --kai 1|2 --out <json> | matome --dir <dir> --md <md>'); process.exit(2); }
