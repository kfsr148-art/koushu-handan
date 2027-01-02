#!/usr/bin/env node
// tameshi1304.js - 紙 w1304-bunbo（枠 1304）の写しの試し。列は写し（KAKARI_STORE の置き場・%TEMP% か --work の下）、刻は KAKARI_NOW。
//   本物の列（koushu-state 枝 nidaime の narabi/）・gh・ntfy には触らない。kakari.js は写しを使う（~/.claude/kakari.js を tmp へ写す）。
//   見る物：公開のパネルの「わけ」の欄（panel-core.js の daiView・panel-view.js と同じ組み方で wake＝wakeCount(列)＋hito）が、
//   写しの列で今走っている分けた紙の枚数（働き手の控え：取って済み・返すをまだしていない紙）と同じで、「N/4」「M/12」の形か。
//   使い方：node tameshi1304.js --part A --step 30|60|120   （刻を進めて開き直す）
//           node tameshi1304.js --part B --kai 1|2           （12人同時・二台を混ぜて 分ける・取る・済み を重ねる）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };
const PC = require(path.join(__dirname, '..', 'panel-core.js'));
const HOME = path.join(os.homedir(), '.claude');
const KJ0 = argOf('--kakari') || path.join(HOME, 'kakari.js');
const work = path.resolve(argOf('--work') || os.tmpdir());
const tmp = fs.mkdtempSync(path.join(work, 't1304-')), bin = path.join(tmp, 'bin'); fs.mkdirSync(bin);
fs.copyFileSync(KJ0, path.join(bin, 'kakari.js'));
const storeDir = path.join(tmp, 'store');
for (const d of ['narabi', 'shigoto', 'kekka', 'temachi', '_main']) fs.mkdirSync(path.join(storeDir, d), { recursive: true });
Object.assign(process.env, { KAKARI_STORE: storeDir, KAKARI_SAIYUSEN_DIR: tmp, KAKARI_FREE_MB: '8000', KAKARI_IKI_MAI_S: '0', KAKARI_HOME: tmp, KAKARI_NOFETCH: '1' });
const K = require(path.join(bin, 'kakari.js')), st = K.dirStore(storeDir);
// 1台目の人数：panel-view.js と同じ読み方（~/.claude/idle-wake.js の const HELPERS = N ＋ 窓 1）
const HELPERS = (() => { try { const m = /const HELPERS = ([0-9]+);/.exec(fs.readFileSync(path.join(HOME, 'idle-wake.js'), 'utf8')); return m ? Number(m[1]) : null; } catch (e) { return null; } })();
const H1 = HELPERS === null ? 4 : HELPERS + 1;
let ok = 0, ng = 0; const say = (c, m) => { if (c) ok++; else ng++; console.log((c ? 'OK   ' : 'NG   ') + m); };
const T0 = 1800000000; const setNow = t => { process.env.KAKARI_NOW = String(t); };
const narabiText = () => st.get('narabi/narabi.json').text;
const narabi = () => JSON.parse(narabiText());
// パネルの欄：panel-view.js の組み方（wake = PC.wakeCount(nj)・wake.hito = { ichidai: HELPERS + 1 }）→ panel-core.js の daiView
const field = (nj, now) => {
  const wake = PC.wakeCount(nj); if (wake && HELPERS !== null) wake.hito = { ichidai: HELPERS + 1 };
  const d = { at: now, panelView: { nidaime: { wake: wake, fetchedAt: now, wait: { n: 0, names: [] }, iki: { at: now, freeMb: 8000 } } } };
  const V = PC.daiView(d, now, { has: true }), g = r => ((r.items.find(x => x.k === 'わけ') || {}).v || '');
  return { f1: g(V.rows[0]), f2: g(V.rows[1]) };
};
const putKami = (name, text) => fs.writeFileSync(path.join(storeDir, 'shigoto', name), text);
const smallFile = (name, text) => { const p = path.join(tmp, 'small-' + name); fs.writeFileSync(p, text); return p; };
const ireru = (w, name, text) => { putKami(name, text || ('# ' + name + '\n- 触る：f-' + w + '\n')); return K.ireruKami(st, w, 0, { kami: name }); };

function partA(stepMin) {
  console.log('--- A 刻を ' + stepMin + ' 分ずつ進めて開き直す');
  // 刻を進める間も両方の台は生きている（本物の回りが仕事中に nobasu で生きている刻を今にする・kakari.js 枠 1173 ③）。一台目 60 分・二代目 30 分より長く黙った台の紙は列が外す（hazusu）ので、15 分ずつ進めて両方の nobasu を挟む（黙った台の分は A7 で見る）
  let t = T0; setNow(t); const adv = () => { for (let i = 0; i < stepMin / 15; i++) { t += 15 * 60; setNow(t); K.nobasu(st, 'ichidai'); K.nobasu(st, 'nidaime'); } };
  const held = { ichidai: new Set(), nidaime: new Set() };   // 働き手の控え（取ってまだ済み・返していない分けた紙）
  const look = (nm) => { const z = field(narabi(), t), w1 = held.ichidai.size + '/' + H1, w2 = held.nidaime.size + '/12'; say(z.f1 === w1 && z.f2 === w2, nm + '：欄 1台目「' + z.f1 + '」2台目「' + z.f2 + '」・控え ' + w1 + '・' + w2); };
  say(ireru('9101', 'w9101-oki.md').ireta === '9101' && ireru('9102', 'w9102-oki.md').ireta === '9102', 'A0 列に 9101・9102');
  look('A0 分ける前');
  const r1 = K.toru(st, 'ichidai');
  const w1 = K.wakeru(st, 'ichidai', r1.waku, [1, 2, 3, 4, 5].map(i => smallFile(r1.waku + '-' + i, '# ' + i + '\n- 触る：f-' + r1.waku + '-' + i + '\n')), '');
  say(!!w1.waketa && w1.kami.length === 5, 'A1 ' + r1.waku + ' を 5 枚に分けた');
  look('A1 分けた直後（誰もまだ取っていない）'); adv();
  for (const who of ['ichidai', 'ichidai', 'ichidai', 'nidaime', 'nidaime']) { const r = K.toru(st, who); if (r.kami) held[who].add(r.kami); }
  look('A2 ' + stepMin + ' 分後・1台目3枚・2台目2枚取った'); adv();
  const r2 = K.toru(st, 'nidaime');   // 9102 を 2台目が取って 4 枚に分け、2台目が 2 枚・1台目が取ろうとする
  const w2 = K.wakeru(st, 'nidaime', r2.waku, [1, 2, 3, 4].map(i => smallFile(r2.waku + '-' + i, '# ' + i + '\n- 触る：f-' + r2.waku + '-' + i + '\n')), '');
  say(!!w2.waketa, 'A3 ' + r2.waku + ' を 2台目が 4 枚に分けた');
  for (const who of ['nidaime', 'nidaime', 'ichidai']) { const r = K.toru(st, who); if (r.kami) held[who].add(r.kami); }
  look('A3 ' + (2 * stepMin) + ' 分後・二つの枠の紙を両方の台が持つ'); adv();
  const sumi = (who, n) => { for (const k of [...held[who]].slice(0, n)) { const x = narabi().items.find(y => (y.kami || []).includes(k)); const s = K.sumi(st, who, x.waku, k); if (!s.dame) held[who].delete(k); } };
  sumi('ichidai', 2); sumi('nidaime', 1);
  look('A4 ' + (3 * stepMin) + ' 分後・1台目2枚・2台目1枚済み'); adv();
  look('A5 ' + (4 * stepMin) + ' 分後・何もせず開き直す（刻だけ進む）');
  for (let i = 0; i < 20; i++) { const who = i % 2 ? 'ichidai' : 'nidaime'; const r = K.toru(st, who); if (r.kami) held[who].add(r.kami); }
  sumi('ichidai', 99); sumi('nidaime', 99); adv();
  look('A6 ' + (5 * stepMin) + ' 分後・残りを取って全部済み');
  say(narabi().items.filter(x => x.wake).every(x => x.sumi), 'A6 分けた枠は全部済み');
  // A7 2台目が紙を持ったまま 30 分より長く黙る（落ちた）→ 1台目の次の toru で列が 2台目の紙を外す（hazusu）→ 欄の 2台目も 0 に
  ireru('9103', 'w9103-oki.md'); const r3 = K.toru(st, 'ichidai');
  K.wakeru(st, 'ichidai', r3.waku, [1, 2, 3].map(i => smallFile(r3.waku + '-' + i, '# ' + i + '\n- 触る：f-' + r3.waku + '-' + i + '\n')), '');
  for (let i = 0; i < 2; i++) { const r = K.toru(st, 'nidaime'); if (r.kami) held.nidaime.add(r.kami); }
  look('A7 2台目が 2 枚持った');
  t += 31 * 60; setNow(t); K.nobasu(st, 'ichidai');
  const r4 = K.toru(st, 'ichidai'); held.nidaime.clear(); if (r4.kami) held.ichidai.add(r4.kami);
  look('A7 2台目が 31 分黙った後、1台目が取った（列が 2台目の紙を外した）');
}

async function partB(kai) {
  console.log('--- B 12人同時（1台目6人・2台目6人）・' + kai + ' 回目');
  setNow(T0 + kai * 7200);
  const N = 8;
  for (let i = 1; i <= N; i++) { const w = String(9200 + i); ireru(w, 'w' + w + '-oki.md', '# ' + w + '\n- 触る：f-' + w + '\n' + (i % 2 ? '' : 'OOKI: 4\n')); }
  const logDir = path.join(tmp, 'log-' + kai); fs.mkdirSync(logDir);
  const W = path.join(__dirname, 'worker1304.js'), kids = [];
  for (let n = 0; n < 6; n++) for (const who of ['ichidai', 'nidaime']) kids.push(cp.spawn(process.execPath, [W, path.join(bin, 'kakari.js'), storeDir, who, path.join(logDir, who + '-' + n + '.log'), tmp], { env: process.env, stdio: ['ignore', 'ignore', fs.openSync(path.join(logDir, who + '-' + n + '.err'), 'w')], windowsHide: true }));
  const sleep = ms => new Promise(r => setTimeout(r, ms)), alive = p => p.exitCode === null && p.signalCode === null;
  const snaps = []; const end = Date.now() + 25000;
  while (Date.now() < end && kids.some(alive)) { const a = Date.now(); let txt = ''; try { txt = narabiText(); } catch (e) { } const b = Date.now(); if (txt) { try { snaps.push({ a, b, nj: JSON.parse(txt) }); } catch (e) { } } await sleep(40); }
  const left = kids.filter(alive).length; kids.forEach(p => { if (alive(p)) p.kill(); }); await sleep(200);
  say(left === 0, 'B 働き手が全部自分で終わった（残り ' + left + '）');
  const errs = fs.readdirSync(logDir).filter(f => f.endsWith('.err') && fs.statSync(path.join(logDir, f)).size > 0);
  say(errs.length === 0, 'B 落ちた働き手 0（' + errs.map(f => f + '：' + fs.readFileSync(path.join(logDir, f), 'utf8').split('\n').find(l => /Error/.test(l))).join(' ／ ') + '）');
  const ev = []; for (const f of fs.readdirSync(logDir).filter(f => f.endsWith('.log'))) for (const l of fs.readFileSync(path.join(logDir, f), 'utf8').split('\n')) if (l.trim()) { try { ev.push(Object.assign(JSON.parse(l), { wk: f })); } catch (e) { } }
  // 控えから、刻 t に走っていた分けた紙（取った刻 ta ≦ t ＜ 済んだ刻 te）。控えは kakari.js の呼びの前後の刻なので、写しを読んだ間 [a,b] と重なる幅で
  const runs = []; for (const e of ev.filter(x => x.ev === 'take' && x.wake)) { const en = ev.find(x => x.ev === 'end' && x.wk === e.wk && x.kami === e.kami && x.t0 >= e.t1); runs.push({ who: e.who, kami: e.kami, ta0: e.t0, ta1: e.t1, te0: en ? en.t0 : Infinity, te1: en ? en.t1 : Infinity }); }
  let same = 0, diff = 0, nz = 0; const bad = [];
  for (const s of snaps) {
    const z = field(s.nj, T0), m = /^([0-9]+)\/([0-9]+)$/.exec(z.f1), n2 = /^([0-9]+)\/([0-9]+)$/.exec(z.f2);
    if (!m || !n2 || Number(m[2]) !== H1 || Number(n2[2]) !== 12) { diff++; bad.push('形 ' + z.f1 + '・' + z.f2); continue; }
    // 幅 M（ms）：写しの置き場は別の手が書いた直後 1〜6 ms の読みで前の字が返った事がある（T1304_DEBUG で見た・列の kiroku の順は正しい）。
    //   パネルは列を 3 分に一度しか読まないので ms の前後は欄の数に効かない。呼びの前後の刻を M ずつ広げて比べる
    const M = 30, rng = who => { const sure = runs.filter(r => r.who === who && r.ta1 <= s.a - M && r.te0 >= s.b + M).length, maybe = runs.filter(r => r.who === who && r.ta0 <= s.b + M && r.te1 >= s.a - M).length; return [sure, maybe]; };
    const [a1, b1] = rng('ichidai'), [a2, b2] = rng('nidaime'), v1 = Number(m[1]), v2 = Number(n2[1]);
    if (v1 >= a1 && v1 <= b1 && v2 >= a2 && v2 <= b2) same++; else { diff++; bad.push(z.f1 + '・' + z.f2 + '（控え 1台目 ' + a1 + '〜' + b1 + '・2台目 ' + a2 + '〜' + b2 + '）'); if (process.env.T1304_DEBUG) { const hs = []; s.nj.items.forEach(x => (x.hashiru || []).forEach(h => hs.push(x.waku + (x.wake ? 'W' : '') + (x.sumi ? 'S' : '') + ':' + h.kami + '@' + h.by))); console.log('DBG a=' + s.a + ' b=' + s.b + ' 列 ' + hs.join(' ') + '\n    控え ' + runs.filter(r => r.ta0 <= s.b && r.te1 >= s.a).map(r => r.who + ':' + r.kami + ' ' + r.ta0 + '-' + r.ta1 + '~' + r.te0 + '-' + r.te1).join(' ')); } }
    if (v1 + v2 > 0) nz++;
  }
  say(snaps.length > 0 && diff === 0, 'B 欄と控えの食い違い 0（写しの列を ' + snaps.length + ' 回開き直した・合う ' + same + '・0 でない数が出た回 ' + nz + '）' + (bad.length ? '：' + bad.slice(0, 5).join(' ／ ') : ''));
  say(nz > 0, 'B 走っている間に 0 でない数が出た（' + nz + ' 回）');
  const fin = field(narabi(), T0);
  say(fin.f1 === '0/' + H1 && fin.f2 === '0/12', 'B 終わった後の欄 1台目「' + fin.f1 + '」2台目「' + fin.f2 + '」');
  const d = narabi(); say(d.items.filter(x => x.sumi).length === N, 'B 8 枠とも済み（' + d.items.filter(x => x.sumi).length + '/' + N + '）');
  const tk = ev.filter(x => x.ev === 'take' && x.kami); let dbl = 0; for (const a of runs) for (const b of runs) if (a !== b && a.kami === b.kami && a.ta1 < b.te0 && b.ta1 < a.te0) dbl++;
  say(dbl === 0, 'B 同じ紙の二重取り 0（' + dbl / 2 + '）・取った紙 ' + tk.length + '・分けた ' + ev.filter(x => x.ev === 'wakeru').length);
  // 無駄：紙を取ってから欄の数が変わるまで（写しの列では、取った kakari.js の呼びが返ってから次に開き直した写しで数が変わるまで）
  const lag = []; for (const r of runs) { const s = snaps.find(x => x.a >= r.ta1); if (s) lag.push(s.b - r.ta0); }
  lag.sort((a, b) => a - b); if (lag.length) console.log('INFO 写しの列で、取る呼びの始めから欄に出るまで：' + lag.length + ' 枚・中央 ' + lag[Math.floor(lag.length / 2)] + ' ms・最大 ' + lag[lag.length - 1] + ' ms');
}

(async () => { try {
  const part = argOf('--part') || 'A';
  console.log('1台目の人数 ' + H1 + '（~/.claude/idle-wake.js の HELPERS ' + HELPERS + ' ＋ 窓 1）・2台目の人数 12（panel-core.js の DAI_HITO）');
  if (part === 'A') partA(Number(argOf('--step')) || 30); else await partB(Number(argOf('--kai')) || 1);
  console.log((ng ? 'NG ' : 'ALL OK ') + '(' + ok + '/' + (ok + ng) + ')\ntmp: ' + tmp);
} catch (e) { console.log('NG   throw ' + (e && e.stack || e)); process.exitCode = 1; }
if (ng) process.exitCode = 1; })();
