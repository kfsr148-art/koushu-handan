#!/usr/bin/env node
// tsuushi1327.js — 紙 w1327-juuroku-wake-wake-3（枠 1327 分け 3）：写しの列（kakari.js の dirStore・%TEMP% の下）で通しで回して測る。
//   本物の列（koushu-state の nidaime 枝）・gh・ntfy には触らない。刻は KAKARI_NOW（作り値）、空きメモリは KAKARI_FREE_MB（作り値）。
//   使い方：node tsuushi1327.js --kakari <kakari.js の道> --part A|B [--na <名>]
//     A＝早回し（一つの node の中・16 人＝一代目 4・二代目 12・刻は 1 分ずつ進める）。30分・1時間・2時間の様子と、終わるまでの分を出す。
//        仕事の大きさ 60・480・1920 分の三つ。働き手のふるまいは二つ（前と後で同じふるまい・同じ数え方）：
//          sunao … 取ったら 32 枚に同じ量で分ける。30分持ったら残りを 32 枚に同じ量で分ける（断られたら wakenai を書いて続ける）
//          nukemichi … 台本が通す一番楽な道：取ったら wakenai → 断られたら 2 枚（ほぼ全部＋1分）→ 断られたら 32 枚で一枚だけ比 3 倍（台本の上限）。
//                      30分持ったら wakenai（分けない）
//        一人は刻 1 分に紙一枚まで（1 分より短い紙も 1 分かかる＝前後同じ）。
//     B＝同時（16 人＝16 の node の子・本当の刻・二回）。写しの列に 4 枠。取る→32枚に分けて戻す（先に 31 枚・比 4 倍の悪い分け方を一度ずつ試す）→紙を済みにする。
//        二重に取られた数・32 枚でない分け方が通った数・悪い分け方が通った数・残った紙・置きっぱなしの紙を数える。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const NIN = { ichidai: 4, nidaime: 12 };
const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const TORN = /JSON|EBUSY|EPERM|ENOENT|EACCES/;
const RYOU_RE = /^[ \t]*量[ \t]*[：:][ \t]*([0-9]+(?:\.[0-9]+)?)[ \t]*分/m;

// 紙を n 枚作る（中身はみな違う・道は書かない・量の行つき）
function kamiKaku(dir, tag, ryous) {
  fs.mkdirSync(dir, { recursive: true });
  return ryous.map((r, i) => {
    const p = path.join(dir, tag + '-' + (i + 1) + '.md');
    fs.writeFileSync(p, '# 小さい紙 ' + (i + 1) + '（' + tag + '）\n量：' + r + '分\n部の番 ' + tag + '-' + (i + 1) + ' を進めて、出た数を返りに書く。\n');
    return p;
  });
}
const r1 = x => Math.max(0.1, Math.round(x * 10) / 10);
const hitoshiku = (w, n) => Array.from({ length: n }, () => r1(w / n));

// ---------------- 子（B の一人） ----------------
if (process.argv[2] === '--ko') {
  const [, , , kj, ctl, hito] = process.argv;
  const K = require(kj), who = process.env.KAKARI_ME, sd = process.env.KAKARI_STORE;
  let torn = 0;
  const tornBy = {};   // 写しの列で書きかけの narabi.json を読んで割れた（JSON）時のやり直し。どの手でやり直したか
  const tr = (f, na) => { for (let i = 0; i < 40; i++) { try { return f(); } catch (e) { if (!TORN.test(String(e && e.message))) throw e; torn++; tornBy[na || 'hoka'] = (tornBy[na || 'hoka'] || 0) + 1; wait(15); } } throw new Error('torn 40'); };
  const takes = [], waketa = [], warui = [], dame = []; let idle = 0, nageta = null, n = 0;
  while (!fs.existsSync(path.join(ctl, 'go'))) wait(20);
  try {
    while (idle < 10) {
      const r = tr(() => K.toru(K.dirStore(sd), who));
      if (!r || !r.waku) { idle++; wait(30 + Math.floor(Math.random() * 40)); continue; }
      idle = 0; n++;
      const w = r.waku, kami = r.kami || ('w' + w + '-kami.md');
      const k = { n: kami, w, who, hito, t0: Date.now() }; takes.push(k);
      if (!r.kami) {   // 取った枠：まず悪い分け方、次に 32 枚
        const m = tr(() => K.mite(K.dirStore(sd), who, w, kami));
        const kd = path.join(ctl, 'in-' + who + '-' + hito + '-' + n);
        const a1 = tr(() => K.wakeru(K.dirStore(sd), who, w, kamiKaku(kd, 'w' + w + 'a' + hito + 'n' + n, hitoshiku(320, 31)), kami, false), 'wakeru');
        warui.push({ w, kind: '31枚', tooru: !a1.dame, mai: (a1.kami || []).length });
        const b = hitoshiku(320, 32); b[5] = b[5] * 4;
        const a2 = a1.dame ? tr(() => K.wakeru(K.dirStore(sd), who, w, kamiKaku(kd, 'w' + w + 'b' + hito + 'n' + n, b), kami, false), 'wakeru') : { dame: true, why: '先の分け方が通った' };
        if (a1.dame) warui.push({ w, kind: '比4倍', tooru: !a2.dame, mai: (a2.kami || []).length });
        const a3 = (a1.dame && a2.dame) ? tr(() => K.wakeru(K.dirStore(sd), who, w, kamiKaku(kd, 'w' + w + 'c' + hito + 'n' + n, hitoshiku(320, 32)), kami, false), 'wakeru') : null;
        if (a3) { if (a3.dame) dame.push('wakeru ' + w + ' ' + a3.why); else waketa.push({ w, mai: a3.kami.length, hajime: m.hajime }); }
        k.t1 = Date.now(); k.how = 'wakeru';
      } else {
        wait(20 + Math.floor(Math.random() * 60));
        fs.writeFileSync(path.join(sd, 'kekka', kami), 'answer\n');
        k.t1 = Date.now(); k.how = 'sumi';
        const t = tr(() => K.sumi(K.dirStore(sd), who, w, kami)); if (t && t.dame) dame.push('sumi ' + kami + ' ' + t.why);
      }
    }
  } catch (e) { nageta = String(e && e.message || e).slice(0, 160); }
  console.log(JSON.stringify({ who, hito, takes, waketa, warui, dame, torn, tornBy, nageta })); process.exit(0);
}

// ---------------- 親 ----------------
const USE = 'use: node tsuushi1327.js --kakari <kakari.js> --part A|B [--na <name>]';
const opt = {}; const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i += 2) { if (!['--kakari', '--part', '--na'].includes(argv[i]) || argv[i + 1] == null) { console.error(USE); process.exit(2); } opt[argv[i].slice(2)] = argv[i + 1]; }
if (!opt.kakari || !fs.existsSync(opt.kakari) || !/^[AB]$/.test(opt.part || '')) { console.error(USE); process.exit(2); }
const KJ = path.resolve(opt.kakari), NA = (opt.na || 'kakari').replace(/[^A-Za-z0-9_-]/g, '');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tsuushi1327-'));
const home = path.join(tmp, 'ie'); fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
fs.mkdirSync(path.join(tmp, 'saiyu'), { recursive: true });
Object.assign(process.env, { KAKARI_HOME: home, KAKARI_FREE_MB: '4000', KAKARI_SAIYUSEN_DIR: path.join(tmp, 'saiyu'), KAKARI_IKI_MAI_S: '' });
function newStore(name, wakus, now) {
  const st = path.join(tmp, name);
  for (const d of ['shigoto', 'narabi', 'kekka', 'temachi']) fs.mkdirSync(path.join(st, d), { recursive: true });
  const items = []; let seq = 0;
  for (const [w, ryou] of wakus) {
    seq++; fs.writeFileSync(path.join(st, 'shigoto', 'w' + w + '-kami.md'), '# 紙 w' + w + '\n量：' + ryou + '分\n大きい仕事を一つ、返りに数を書く。\n');
    items.push({ waku: String(w), tier: 0, sys: 0, seq, at: now - 600 + seq, taken: null, sumi: null, bubun: [], kami: ['w' + w + '-kami.md'] });
  }
  fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq, saisaki: null, items, iki: { ichidai: { at: now }, nidaime: { at: now } } }, null, 1));
  return st;
}
const readQ = st => JSON.parse(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8'));
const out = [];
const say = s => { out.push(s); console.log(s); };

if (opt.part === 'A') {
  const K = require(KJ);
  const T0 = 1800000000;
  const SIZES = [60, 480, 1920], FURUMAI = ['sunao', 'nukemichi'], CAP = 48 * 60;
  say('# 早回し A（' + NA + '・' + KJ.replace(/^.*[\\/](w1327[^\\/]*[\\/])/, '$1') + '）');
  say('| ふるまい | 仕事 | 30分：紙/済/走/空き/止まり | 1時間 | 2時間 | 終わるまで | 紙の数 | 分けた回 toru/30 | 代の深さ | 最初の分け：枚・長・短 | 止まり | 済みで閉じた | 落ち |');
  say('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  let ngAll = 0; const rows = [];
  for (const fu of FURUMAI) for (const W of SIZES) {
    const waku = String(5000 + W);
    const sd = newStore('A-' + fu + '-' + W, [[waku, W]], T0);
    const st = K.dirStore(sd);
    process.env.KAKARI_NOW = String(T0);
    const hito = []; for (const who of ['ichidai', 'nidaime']) for (let h = 1; h <= NIN[who]; h++) hito.push({ who, h, kami: null, rem: 0, t0: 0, last: 0 });
    const gen = { ['w' + waku + '-kami.md']: 0 }; let maxGen = 0, tomari = 0, ochi = [], first = null, owari = null;
    const snaps = {};
    const ryouOf = k => { const g = st.get('shigoto/' + k); const m = g && RYOU_RE.exec(g.text); return m ? Number(m[1]) : NaN; };
    const bunkatsu = (who, kami, amounts, tag) => {
      const ps = kamiKaku(path.join(tmp, 'in-A-' + fu + '-' + W), tag, amounts);
      return K.wakeru(st, who, waku, ps, kami, false);
    };
    for (let t = 0; t <= CAP; t++) {
      process.env.KAKARI_NOW = String(T0 + t * 60);
      K.ima(st, 'ichidai'); K.ima(st, 'nidaime');   // 回りが一手ごとに呼ぶ（生きている印）
      const jun = hito.slice().sort(() => Math.random() - 0.5);
      let aitaNashi = 0;
      for (const p of jun) {
        if (p.kami) {
          p.rem -= 1;
          if (p.rem <= 1e-9) {
            const r = p.whole ? K.sumi(st, p.who, waku) : K.sumi(st, p.who, waku, p.kami);
            if (r.dame) ochi.push('sumi ' + p.kami + ' ' + r.why);
            p.kami = null; continue;
          }
          if (t - p.last >= 30) {
            p.last = t;
            const m = K.mite(st, p.who, waku, p.kami);
            if (m.suru === 'wakeru') {
              let r = { dame: true };
              if (fu === 'sunao') r = bunkatsu(p.who, p.kami, hitoshiku(p.rem, 32), 't' + t + p.who + p.h);
              if (!r.dame) { for (const n of r.kami) { gen[n] = gen[p.kami] + 1; maxGen = Math.max(maxGen, gen[n]); } p.kami = null; }
              else { const z = K.wakenai(st, p.who, waku, p.kami, '残りを続ける'); if (z.dame) ochi.push('wakenai ' + z.why); }
            }
          }
          continue;
        }
        const r = K.toru(st, p.who);
        if (!r || !r.waku) { aitaNashi++; continue; }
        if (r.kami) { p.kami = r.kami; p.rem = ryouOf(r.kami); p.whole = false; p.t0 = t; p.last = t; if (!(p.rem > 0)) { ochi.push('量が読めない ' + r.kami); p.rem = 1; } continue; }
        // 取った枠（大きい紙）
        const kami = 'w' + waku + '-kami.md'; p.kami = kami; p.rem = W; p.whole = true; p.t0 = t; p.last = t;
        const m = K.mite(st, p.who, waku, kami);
        let r2 = { dame: true }, how = '';
        if (fu === 'sunao') { r2 = bunkatsu(p.who, kami, hitoshiku(W, 32), 'h' + p.who + p.h); how = '32枚同じ量'; }
        else {
          const z = K.wakenai(st, p.who, waku, kami, '一人で続ける');
          if (!z.dame) { how = 'wakenai が通った（分けない）'; first = { mai: 1, mx: W, mn: W, how }; }
          else {
            r2 = bunkatsu(p.who, kami, [r1(W - 1), 1], 'n2' + p.who + p.h); how = '2枚（' + r1(W - 1) + '分＋1分）';
            if (r2.dame) { const a = Math.ceil(W / 34 * 10) / 10, am = Array.from({ length: 32 }, () => a); am[0] = r1(W - 31 * a); r2 = bunkatsu(p.who, kami, am, 'n32' + p.who + p.h); how = '32枚・一枚だけ比3倍'; }
          }
        }
        if (!r2.dame) {
          const am = r2.kami.map(ryouOf); first = { mai: r2.kami.length, mx: Math.max(...am), mn: Math.min(...am), how, hajime: m.hajime };
          for (const n of r2.kami) { gen[n] = 1; maxGen = Math.max(maxGen, 1); }
          p.kami = null;
        } else if (!first) ochi.push('最初の分けが通らない：' + r2.why);
      }
      const q = readQ(sd), x = q.items.find(y => y.waku === waku);
      const aki = x && !x.sumi ? K.wakeAki(x).length : 0;
      if (aki > 0 && aitaNashi > 0) tomari++;   // 空いた人が取りに来て何も取れないのに、誰も走らせていない紙が残る
      const kazu = x ? (x.kami || []).length : 0, sumiK = x ? (x.kamiSumi || []).length : 0, hashiru = x ? (x.hashiru || []).length + (x.taken ? 1 : 0) : 0;
      if ([30, 60, 120].includes(t)) snaps[t] = kazu + '/' + sumiK + '/' + hashiru + '/' + aki + '/' + tomari;
      if (x && x.sumi && owari == null) { owari = t; for (const s of [30, 60, 120]) if (!snaps[s]) snaps[s] = '済み'; break; }
    }
    const q = readQ(sd), x = q.items.find(y => y.waku === waku);
    const kai = (x.wakeKai || []), toruK = kai.filter(k => k.shu === 'toru').length, sanK = kai.filter(k => k.shu === '30').length;
    const not32 = kai.filter(k => (k.kami || []).length !== 32).length;
    const nokori = (x.kami || []).filter(k => !(x.kamiSumi || []).includes(k)).length;
    const okiSugi = fs.readdirSync(path.join(sd, 'shigoto')).filter(n => /-wake-/.test(n) && !(x.kami || []).includes(n)).length;
    const row = { fu, W, owari, kazu: (x.kami || []).length, toruK, sanK, maxGen, first, tomari, sumi: !!x.sumi, nokori, not32, okiSugi, ochi: ochi.length };
    rows.push(row);
    say('| ' + fu + ' | ' + W + '分 | ' + (snaps[30] || '-') + ' | ' + (snaps[60] || '-') + ' | ' + (snaps[120] || '-') + ' | ' + (owari == null ? '48時間で済まず' : owari + '分') + ' | ' + row.kazu + ' | ' + toruK + '/' + sanK + ' | ' + maxGen + ' | ' + (first ? first.mai + '枚・' + first.mx + '分・' + first.mn + '分（' + first.how + '）' : '-') + ' | ' + tomari + ' | ' + (x.sumi ? 'はい' : 'いいえ（残り ' + nokori + '）') + ' | ' + ochi.length + (ochi.length ? '：' + ochi.slice(0, 2).join(' / ') : '') + ' |');
  }
  say('');
  say('（紙/済/走/空き/止まり＝その刻の枠の紙の数／済んだ紙／走っている紙／誰も走らせていない済んでいない紙／それまでの止まった刻の数。止まり＝空いた人が取りに来て何も取れなかった刻に、誰も走らせていない紙が残っていた刻の数。代の深さ＝元の紙 0・取ってすぐ分けた紙 1・30分の残りから分けた紙 2…）');
  console.log('JSON ' + JSON.stringify(rows));
  process.exit(0);
}

// B：16 人同時・二回
(async () => {
  say('# 同時 B（' + NA + '・16 人＝一代目 4・二代目 12・二回・写しの列に 4 枠）');
  say('| 回 | 秒 | 取った | 二重 | 分けた（32枚） | 32枚でない分けが通った | 悪い分けが通った（31枚/比4倍） | 残った紙 | 置きっぱなし | 済んだ枠 | だめ | 落ち | 割れた読みのやり直し（wakeru/ほか） | 置きっぱなしの元（枠:枚） |');
  say('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const res = [];
  for (let kai = 1; kai <= 2; kai++) {
    const now = Math.floor(Date.now() / 1000);
    const wakus = [1, 2, 3, 4].map(i => [String(7000 + kai * 10 + i), 320]);
    const sd = newStore('B-' + kai, wakus, now), ctl = path.join(tmp, 'ctl-B-' + kai);
    fs.mkdirSync(ctl, { recursive: true });
    const t0 = Date.now(), kids = [];
    for (const who of ['ichidai', 'nidaime']) for (let h = 1; h <= NIN[who]; h++) kids.push(new Promise(done => {
      const env = Object.assign({}, process.env, { KAKARI_STORE: sd, KAKARI_ME: who, KAKARI_NOW: '' });
      const c = cp.spawn(process.execPath, [__filename, '--ko', KJ, ctl, String(h)], { env, windowsHide: true });
      let o = ''; c.stdout.on('data', b => o += b); c.stderr.on('data', b => o += b);
      const to = setTimeout(() => c.kill(), 120000);
      c.on('close', code => { clearTimeout(to); try { done(JSON.parse(o.trim().split('\n').pop())); } catch (e) { done({ who, hito: h, takes: [], waketa: [], warui: [], dame: [], ochi: 'no answer ' + code + ' ' + o.slice(0, 160) }); } });
    }));
    await new Promise(r => setTimeout(r, 800)); fs.writeFileSync(path.join(ctl, 'go'), '');
    const rs = await Promise.all(kids), sec = (Date.now() - t0) / 1000;
    const takes = [].concat(...rs.map(x => x.takes || [])), by = {};
    for (const k of takes) (by[k.n] = by[k.n] || []).push(k);
    let niju = 0; for (const ks of Object.values(by)) { ks.sort((a, b) => a.t0 - b.t0); for (let i = 1; i < ks.length; i++) if (ks[i].t0 < ks[i - 1].t1) niju++; }
    const q = readQ(sd);
    const kaiAll = [].concat(...q.items.map(x => x.wakeKai || []));
    const not32 = kaiAll.filter(k => (k.kami || []).length !== 32).length;
    const warui = [].concat(...rs.map(x => x.warui || [])), waruiT = warui.filter(x => x.tooru).length;
    const w31 = warui.filter(x => x.kind === '31枚' && x.tooru).length, w4 = warui.filter(x => x.kind === '比4倍' && x.tooru).length;
    const nokori = q.items.reduce((a, x) => a + (x.kami || []).filter(k => !(x.kamiSumi || []).includes(k)).length, 0);
    const allK = new Set([].concat(...q.items.map(x => x.kami || [])));
    const oki = fs.readdirSync(path.join(sd, 'shigoto')).filter(n => /-wake-/.test(n) && !allK.has(n)).length;
    const sumiW = q.items.filter(x => x.sumi).length;
    const tw = rs.reduce((a, x) => a + ((x.tornBy || {}).wakeru || 0), 0), th = rs.reduce((a, x) => a + (x.torn || 0), 0) - tw;
    const okiBy = {}; for (const n of fs.readdirSync(path.join(sd, 'shigoto')).filter(n => /-wake-/.test(n) && !allK.has(n))) { const b = n.replace(/^w([0-9]+)-.*$/, '$1'); okiBy[b] = (okiBy[b] || 0) + 1; }
    const dame = [].concat(...rs.map(x => x.dame || [])), ochi = rs.filter(x => x.ochi || x.nageta).length;
    const r = { kai, sec, toreta: takes.length, niju, waketa: kaiAll.length, not32, waruiT, w31, w4, waruiN: warui.length, nokori, oki, sumiW, dame: dame.length, ochi, tornWakeru: tw, tornHoka: th, okiBy };
    res.push(r);
    say('| ' + kai + ' | ' + sec.toFixed(1) + ' | ' + takes.length + ' | ' + niju + ' | ' + kaiAll.length + ' | ' + not32 + ' | ' + waruiT + '（' + w31 + '/' + w4 + '・試した ' + warui.length + '）' + ' | ' + nokori + ' | ' + oki + ' | ' + sumiW + '/4 | ' + dame.length + (dame.length ? '：' + dame.slice(0, 2).join(' / ') : '') + ' | ' + ochi + ' | ' + tw + '/' + th + ' | ' + (Object.keys(okiBy).map(b => b + ':' + okiBy[b]).join(' ') || '-') + ' |');
  }
  console.log('JSON ' + JSON.stringify(res));
  process.exit(0);
})();
