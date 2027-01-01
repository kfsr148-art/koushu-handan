#!/usr/bin/env node
// sim1278.js - 紙 w1278-okoshi-retsu（枠 1278）の写しの試し。本物の列・本物の ~/.claude の状態には触らない（置き場は全部 --work の下）。
//   使い方：node sim1278.js --work <作業の道> --iw <直した idle-wake.js> [--only A,B,C,D,E] [--step 60]
//     <作業の道>/bin に ~/.claude の部品（kakari.js ほか）と直した idle-wake.js を写し、形ごとに置き場（IW_ROOT）と列の写し（KAKARI_STORE）を作って回す。
//   形（刻は IW_NOW で 60 秒ずつ進める・窓は 0 分から待機・段の台帳は空）：
//     A 列に取れる枠がある・窓が取らない：30 分・1 時間・2 時間で、起こしが 5 分おきに 3 回まで・その後は起こし続けない（札は IW_NOSEND で記録だけ）
//     B 列が空：起こしは 0
//     C この台に取れない枠だけ（紙の道がこの台に無い）：起こしは 0
//     D 列に取れる枠がある・1 回目の起こしの 1 分後に窓が toru→sumi：次の回からは起こさない
//     E 12 人同時を二回：12 枠の列の写しに 12 の手が同時に「起こす（idle-wake）・取る（toru）・済みにする（sumi）」。同じ枠が二つの手に取られないか
//   出力：形ごとに一行の JSON（合否と数）。全部の合否を最後の行に。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
const WORK = path.resolve(arg('--work') || path.join(os.tmpdir(), 'sim1278')), IW = path.resolve(arg('--iw'));
const ONLY = (arg('--only') || 'A,B,C,D,E').split(','), STEP = Number(arg('--step')) || 60;
const HOME = path.join(os.homedir(), '.claude'), BIN = path.join(WORK, 'bin');
const PARTS = ['kakari.js', 'heiretsu-check.js', 'wake-one.js', 'narabi.js', 'sub-queue.js', 'reboot-hold.js', 'turn-mark.js'];
fs.mkdirSync(BIN, { recursive: true });
PARTS.forEach(p => { try { fs.copyFileSync(path.join(HOME, p), path.join(BIN, p)); } catch (e) { } });
fs.copyFileSync(IW, path.join(BIN, 'idle-wake.js'));
fs.writeFileSync(path.join(BIN, 'count0.js'), "console.log(JSON.stringify({steps:[]}))\n");
const T0 = Math.floor(new Date('2027-01-01T18:00:00+09:00').getTime() / 1000);
const stampOf = t => { const d = new Date(t * 1000), z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()) + ':' + z(d.getSeconds()); };
function kami(w, michi) { return '# 紙 w' + w + '-sim（枠 ' + w + '・写しの試し）\n\n## する事\n1. 試し' + (michi ? '。' + michi + ' を読む' : '') + '\n'; }
function mkStore(dir, frames) {   // frames: [{waku, michi}]
  fs.mkdirSync(path.join(dir, 'narabi'), { recursive: true }); fs.mkdirSync(path.join(dir, 'shigoto'), { recursive: true });
  const items = frames.map((f, i) => ({ waku: String(f.waku), tier: 2, sys: 0, seq: i + 1, at: T0 - 3600, taken: null, sumi: null, bubun: [], kami: ['w' + f.waku + '-sim.md'] }));
  frames.forEach(f => fs.writeFileSync(path.join(dir, 'shigoto', 'w' + f.waku + '-sim.md'), kami(f.waku, f.michi)));
  fs.writeFileSync(path.join(dir, 'narabi', 'narabi.json'), JSON.stringify({ items: items, iki: {} }, null, 1));
}
function mkRoot(dir) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'watch-state.txt'), 'idle: ' + stampOf(T0) + '\nwin=1\n');
  fs.writeFileSync(path.join(dir, 'job-stack.json'), '[]');
  fs.writeFileSync(path.join(dir, 'inbox.txt'), '');
  fs.writeFileSync(path.join(dir, 'machine-role.txt'), 'first\n');
}
function env(root, store, now, who) {
  return Object.assign({}, process.env, { IW_ROOT: root, IW_NOW: String(now), IW_NOSEND: '1', IW_NOUSAGE: '1', IW_NORING: '1', IW_NOGH: '1', IW_SHELF: '', IW_WORKER_LIVE: '0',
    IW_JS: path.join(BIN, 'count0.js'), KAKARI_STORE: store, KAKARI_ME: who || 'ichidai', KAKARI_NOW: String(now), KAKARI_FREE_MB: '4000', HEIRETSU_HOME: root, HEIRETSU_NOW: String(now), SQ_FILE: path.join(root, 'sub-queue.tsv'), CLAUDE_CODE_ENTRYPOINT: '' });
}
const runIw = (root, store, now, who) => cp.spawnSync(process.execPath, [path.join(BIN, 'idle-wake.js')], { env: env(root, store, now, who), timeout: 20000, windowsHide: true, encoding: 'utf8' });
const wakes = root => fs.readFileSync(path.join(root, 'inbox.txt'), 'utf8').split(/\r?\n/).filter(l => /共通の列の上から取る/.test(l));
const logOf = root => { try { return fs.readFileSync(path.join(root, 'idle-wake.log'), 'utf8'); } catch (e) { return ''; } };
function kk(store, who, now, args) { return JSON.parse(String(cp.spawnSync(process.execPath, [path.join(BIN, 'kakari.js')].concat(args), { env: env(path.join(WORK, 'x'), store, now, who), timeout: 20000, windowsHide: true, encoding: 'utf8' }).stdout || '{}').trim() || '{}'); }
const res = [];
function tokei(name, frames, minutes, onWake) {
  const out = {};
  for (const m of minutes) {
    const root = path.join(WORK, name + '-' + m, 'root'), store = path.join(WORK, name + '-' + m, 'store');
    fs.rmSync(path.join(WORK, name + '-' + m), { recursive: true, force: true }); mkRoot(root); mkStore(store, frames);
    const at = [];
    for (let t = T0 + 180; t <= T0 + m * 60; t += STEP) {
      const n0 = wakes(root).length; runIw(root, store, t); const n1 = wakes(root).length;
      if (n1 > n0) { at.push(Math.round((t - T0) / 60)); if (onWake) { onWake(store, t, n1); } }
    }
    out[m + '分'] = { okoshi: at.length, fun: at, fuda: /起こしても進まない：共通の列/.test(logOf(root)), retsuYomi: (logOf(root).match(/共通の列を見た/g) || []).length };
  }
  return out;
}
if (ONLY.includes('A')) {
  const o = tokei('A', [{ waku: 9001 }, { waku: 9002 }], [30, 60, 120]);
  const ok = Object.values(o).every(v => v.okoshi === 3 && v.fun.every((x, i) => i === 0 || x - v.fun[i - 1] >= 5));
  res.push({ kata: 'A 取れる枠あり・窓が取らない', ok, o }); }
if (ONLY.includes('B')) {
  const o = tokei('B', [], [30, 60, 120]); const ok = Object.values(o).every(v => v.okoshi === 0);
  res.push({ kata: 'B 列が空', ok, o }); }
if (ONLY.includes('C')) {
  const o = tokei('C', [{ waku: 9011, michi: '~/.claude/no-such-file-w1278-sim.json' }], [30, 60, 120]); const ok = Object.values(o).every(v => v.okoshi === 0);
  res.push({ kata: 'C この台に取れない枠だけ', ok, o }); }
if (ONLY.includes('D')) {
  const took = [];
  // 窓の手＝部品の toru と sumi（CLI の sumi は錠ア＝main の commit を見るので写しでは使わない）
  const K = require(path.join(BIN, 'kakari.js'));
  const o = tokei('D', [{ waku: 9021 }], [30], (store, t) => { process.env.KAKARI_NOW = String(t + 30); process.env.KAKARI_FREE_MB = '4000'; const st = K.dirStore(store); const r = K.toru(st, 'ichidai'); if (r && r.waku) { took.push(r.waku); K.sumi(st, 'ichidai', r.waku, ''); } });
  const d = JSON.parse(fs.readFileSync(path.join(WORK, 'D-30', 'store', 'narabi', 'narabi.json'), 'utf8'));
  const ok = o['30分'].okoshi === 1 && took.length === 1 && d.items.every(x => x.sumi);
  res.push({ kata: 'D 起こされて取った後は起こさない', ok, o, took }); }
if (ONLY.includes('E')) {
  const K0 = path.join(BIN, 'kakari.js');
  fs.writeFileSync(path.join(BIN, 'te1278.js'), [
    "const K = require(" + JSON.stringify(K0) + "), path = require('path'), cp = require('child_process');",
    "const st = K.dirStore(process.env.KAKARI_STORE), who = process.env.KAKARI_ME, out = { who, toru: [], sumi: [] };",
    "cp.spawnSync(process.execPath, [" + JSON.stringify(path.join(BIN, 'idle-wake.js')) + "], { env: process.env, timeout: 20000, windowsHide: true });",
    "const r = K.toru(st, who); if (r && r.waku && !r.tsuzuki) { out.toru.push(r.waku); const s = K.sumi(st, who, r.waku, ''); if (s && s.sumi) out.sumi.push(r.waku); }",
    "console.log(JSON.stringify(out));"].join('\n'));
  const kai = [];
  for (const k of [1, 2]) {
    const dir = path.join(WORK, 'E-' + k); fs.rmSync(dir, { recursive: true, force: true });
    const store = path.join(dir, 'store'); mkStore(store, Array.from({ length: 12 }, (_, i) => ({ waku: 9100 + k * 20 + i })));
    const ps = Array.from({ length: 12 }, (_, i) => { const root = path.join(dir, 'root' + i); mkRoot(root); const who = 'te' + String(i + 1).padStart(2, '0');
      return new Promise(ok => { const c = cp.spawn(process.execPath, [path.join(BIN, 'te1278.js')], { env: env(root, store, T0 + 600, who), windowsHide: true }); let s = ''; c.stdout.on('data', x => s += x); c.on('close', () => { try { ok(JSON.parse(s.trim().split('\n').pop())); } catch (e) { ok({ who, err: s.slice(0, 80) }); } }); }); });
    kai.push(Promise.all(ps).then(rs => {
      const all = [].concat(...rs.map(r => r.toru || [])), uniq = new Set(all), d = JSON.parse(fs.readFileSync(path.join(store, 'narabi', 'narabi.json'), 'utf8'));
      const okoshi = rs.map((r, i) => wakes(path.join(dir, 'root' + i)).length);
      return { kai: k, tottaKazu: all.length, nijuu: all.length - uniq.size, sumiKazu: d.items.filter(x => x.sumi).length, okoshi: okoshi.reduce((s, x) => s + x, 0), err: rs.filter(r => r.err).length };
    }));
  }
  Promise.all(kai).then(ks => { res.push({ kata: 'E 12 人同時を二回', ok: ks.every(x => x.nijuu === 0 && x.err === 0 && x.sumiKazu === x.tottaKazu && x.tottaKazu > 0), ks }); fin(); });
} else { fin(); }
function fin() { res.forEach(r => console.log(JSON.stringify(r))); console.log(JSON.stringify({ zenbu: res.every(r => r.ok), kazu: res.length })); }
