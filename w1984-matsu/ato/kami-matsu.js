#!/usr/bin/env node
// kami-matsu.js（紙 1984）：紙の頭の二つの行で、取るのを待たせる。二台共通の字（nidaime-shigoto.ps1 の取りの手伝いから呼ぶ）。
//   - 触：<道>, <道>   … 同じ道を書いた紙が今どちらかの台で動いていれば、その紙は取らない（列に残し、別の紙を見る）。
//   - 続：<番号>       … kekka/<番号>-*.md の終わりが MARK: OWARI になるまで取らない。
//   二つの行が無い紙は、呼ばれない（呼ばれても {ok, nashi:1} を返すだけ・何も書かない）。
//
// 触の印（kami-in.js と同じ取り方）：道ごとに一つ、koushu-state の枝 nidaime の narabi/kami-matsu/michi/<道の指>.json。
//   ・無い所へ sha 無しで PUT／在る物は読んだ sha を付けて PUT → 書けるのは一台・一人だけ。書けた後に読み直して自分の nonce を見る。
//   ・印の持ち主＝紙の名＋台。生きている印（at + kire を過ぎていない・free でない）だけを数える。働き手が落ちて印が切れたら自然に解ける。
//   ・道は名の順に一つずつ取る。一つでも人の生きた印があれば、この回に取った分を free に戻して {matsu:'sawari'}（待たない・次の紙を見る）。
//   ・紙が済んだ・返した時は hanasu で自分の印だけを free に書き替える（消さない）。
// 続の見方（読むだけ）：一覧（nidaime-list-shigoto.txt・nidaime-list-kekka.txt の形：一行一名）と、kekka/<名> の字。
//   ・番号の紙の返りが一つ以上在り、どれも OWARI で（TOCHUU の返り X は X-tsuzuki-* の返りが OWARI なら済み）、返りの無い紙が無い → {ok}
//   ・返りの無い紙が在る（待ち・走り中）→ {matsu:'tsuzuki', why:'mada'}
//   ・TOCHUU のままの返りが在る → {matsu:'tsuzuki', why:'tochuu'} ＋ 出し物（iki に出す）
//   ・その番号の紙も返りも無い → {matsu:'tsuzuki', why:'nai'} ＋ 出し物／続の鎖が自分へ戻る（A が B、B が A）→ why:'wa' ＋ 出し物
// 出し物：<Root>/nidaime-kami-matsu.json（{ <紙の名>: {why, n, at, wa?} }）。nidaime-iki.ps1 が iki.json の kami_matsu に載せる。
//   取れた紙・行の無い紙の出し物はその時に外す。24 時間より古い出し物は外す。
//
// 使い方（答えは一行の JSON・終わりの数）：
//   node kami-matsu.js miru <紙の名> <紙の字のファイル> <shigoto 一覧> <kekka 一覧>   … 続を見る {ok}(0)／{matsu}(3)／{dame}(2)
//   node kami-matsu.js toru <紙の名> <紙の字のファイル>                               … 触を取る {ok,michi}(0)／{matsu:'sawari',michi,mochi}(3)／{dame}(2)
//   node kami-matsu.js hanasu <紙の名> <紙の字のファイル>                             … 自分の触の印を free に {ok,n}(0)／{dame}(2)
// 台の名：env KAKARI_ME（ichidai / nidaime）、無ければ machine-role.txt（kami-in.js と同じ）。
// 試し：env KAMI_MATSU_STORE=<dir>（手元の置き場・kami-in.js の dirStore と同じ前提）・KAMI_MATSU_NOW・KAMI_MATSU_KIRE・KAMI_MATSU_SLOW_MS・
//   KAMI_MATSU_DERU（出し物のファイルの道）。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');

const REPO = 'kfsr148-art/koushu-state', BRANCH = 'nidaime', DIR = 'narabi/kami-matsu/michi';
const KIRE = Number(process.env.KAMI_MATSU_KIRE) || 5400;   // kami-in.js と同じ 90 分
const nowS = () => Number(process.env.KAMI_MATSU_NOW) || Math.floor(Date.now() / 1000);
const sleepMs = ms => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (e) { const t = Date.now() + ms; while (Date.now() < t) { } } };

function me() {
  if (process.env.KAKARI_ME) return process.env.KAKARI_ME;
  try { const w = fs.readFileSync(path.join(__dirname, 'machine-role.txt'), 'utf8').trim().split(/\s+/)[0].toLowerCase(); return w === 'second' ? 'nidaime' : 'ichidai'; } catch (e) { return 'ichidai'; }
}

// ---- 紙の頭の二つの行 ----
function readHead(text) {
  const out = { sawari: [], tsuzuki: [] };
  for (const raw of String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const m = /^\s*-\s*(触|続)\s*[：:]\s*(.*)$/.exec(raw);
    if (!m) continue;
    const vals = m[2].split(/[,、，]/).map(s => s.trim().replace(/^`+|`+$/g, '').trim()).filter(Boolean);
    if (m[1] === '触') { for (const v of vals) { const k = normMichi(v); if (k && !out.sawari.includes(k)) out.sawari.push(k); } }
    else { for (const v of vals) { const n = (/^w?0*([0-9]+)$/i.exec(v) || [])[1]; if (n && !out.tsuzuki.includes(n)) out.tsuzuki.push(n); } }
  }
  out.sawari.sort();
  return out;
}
// 道の揃え：\ → /・頭の ./ と ~/ ・末の / を外す・小文字（Windows は大小を分けない）
function normMichi(v) { return String(v).replace(/\\/g, '/').replace(/^(\.\/|~\/)+/, '').replace(/\/+$/, '').replace(/\/{2,}/g, '/').toLowerCase(); }
const fileOf = michi => DIR + '/' + crypto.createHash('sha1').update(michi).digest('hex').slice(0, 20) + '.json';
// 紙の番号：w1234-… は 1234、1984-… は 1984
const bangou = name => { const m = /^w?0*([0-9]+)-/i.exec(String(name)); return m ? m[1] : ''; };

// ---- 置き場（kami-in.js と同じ二つ） ----
function ghStore() {
  const gh = (args, input) => cp.spawnSync('gh', args, { encoding: 'utf8', timeout: 25000, windowsHide: true, input });
  return {
    get(p) {
      const r = gh(['api', 'repos/' + REPO + '/contents/' + p + '?ref=' + BRANCH]);
      if (r.status !== 0) { if (/Not Found|HTTP 404/.test(r.stderr || '')) return null; throw new Error('gh get ' + p + ' fell'); }
      const j = JSON.parse(r.stdout); return { text: Buffer.from(j.content.replace(/\s/g, ''), 'base64').toString('utf8'), sha: j.sha };
    },
    put(p, text, sha) {
      const body = { message: 'kami-matsu ' + p + ' (' + me() + ')', branch: BRANCH, content: Buffer.from(text, 'utf8').toString('base64') };
      if (sha) body.sha = sha;
      const r = gh(['api', '-X', 'PUT', 'repos/' + REPO + '/contents/' + p, '--input', '-'], JSON.stringify(body));
      if (r.status === 0) return 'ok';
      if (/\b409\b|\b422\b|does not match|sha.*wasn't supplied|is at [0-9a-f]+ but expected/i.test((r.stderr || '') + (r.stdout || ''))) return 'butsukatta';
      return 'dame';
    },
  };
}
function dirStore(root) {
  const f = p => path.join(root, p), sha = t => crypto.createHash('sha1').update(t).digest('hex');
  const lock = (p, fn) => {
    const l = f(p) + '.lock', end = Date.now() + 10000;
    fs.mkdirSync(path.dirname(l), { recursive: true });
    for (;;) { try { fs.mkdirSync(l); break; } catch (e) { if (Date.now() > end) return 'dame'; sleepMs(5); } }
    try { return fn(); } finally { try { fs.rmdirSync(l); } catch (e) { } }
  };
  return {
    get(p) { try { const t = fs.readFileSync(f(p), 'utf8'); return { text: t, sha: sha(t) }; } catch (e) { return null; } },
    put(p, text, s) {
      return lock(p, () => {
        let cur = null; try { cur = fs.readFileSync(f(p), 'utf8'); } catch (e) { cur = null; }
        if (cur == null ? !!s : (!s || sha(cur) !== s)) return 'butsukatta';
        fs.writeFileSync(f(p), text); return 'ok';
      });
    },
  };
}
const store = () => process.env.KAMI_MATSU_STORE ? dirStore(process.env.KAMI_MATSU_STORE) : ghStore();
const parse = g => { if (!g) return null; try { return JSON.parse(g.text); } catch (e) { return { bad: 1 }; } };
const ikiteru = (x, t) => x && !x.bad && !x.free && x.kami && (Number(x.at) || 0) + (Number(x.kire) || KIRE) > t;

// ---- 触：道を一つ取る ----
function toruMichi(st, michi, kami, who) {
  const p = fileOf(michi);
  for (let i = 0; i < 4; i++) {
    let g; try { g = st.get(p); } catch (e) { return { dame: true, why: e.message }; }
    const x = parse(g), t = nowS();
    if (ikiteru(x, t) && !(x.kami === kami && x.dai === who)) return { mochi: { kami: x.kami, dai: x.dai, made: (Number(x.at) || 0) + (Number(x.kire) || KIRE) } };
    if (process.env.KAMI_MATSU_SLOW_MS) sleepMs(Number(process.env.KAMI_MATSU_SLOW_MS));
    const mine = { v: 1, michi, kami: String(kami), dai: who, at: t, kire: KIRE, nonce: crypto.randomBytes(6).toString('hex') };
    const r = st.put(p, JSON.stringify(mine) + '\n', g ? g.sha : null);
    if (r === 'dame') return { dame: true, why: 'put fell' };
    if (r === 'ok') {
      let b; try { b = parse(st.get(p)); } catch (e) { b = null; }
      if (b && b.nonce === mine.nonce) return { ok: true };
      if (ikiteru(b, nowS())) return { mochi: { kami: b.kami, dai: b.dai } };
    }
    sleepMs(50 + Math.floor(Math.random() * 300));   // ぶつかった：読み直して、もう一度見る
  }
  return { dame: true, why: 'butsukatta 4 times' };
}
function hanasuMichi(st, michi, kami, who) {
  const p = fileOf(michi);
  for (let i = 0; i < 4; i++) {
    let g; try { g = st.get(p); } catch (e) { return { dame: true, why: e.message }; }
    const x = parse(g);
    if (!x || x.free || x.bad || x.kami !== kami || x.dai !== who) return { nai: true };   // 人の印・無い印は触らない
    const r = st.put(p, JSON.stringify({ v: 1, michi, kami: String(kami), dai: who, at: nowS(), free: 1 }) + '\n', g.sha);
    if (r === 'ok') return { ok: true };
    if (r === 'dame') return { dame: true, why: 'put fell' };
    sleepMs(50 + Math.floor(Math.random() * 300));
  }
  return { dame: true, why: 'butsukatta 4 times' };
}
function toru(st, kami, head, who) {
  if (!head.sawari.length) return { ok: true, nashi: 1 };
  const totta = [];
  for (const m of head.sawari) {
    const r = toruMichi(st, m, kami, who);
    if (r.ok) { totta.push(m); continue; }
    for (const b of totta) hanasuMichi(st, b, kami, who);   // この回に取った分を戻す（半分だけ持たない）
    if (r.mochi) return { matsu: 'sawari', michi: m, mochi: r.mochi };
    return { dame: true, why: r.why, michi: m };
  }
  return { ok: true, michi: totta };
}
function hanasu(st, kami, head, who) {
  let n = 0;
  for (const m of head.sawari) { const r = hanasuMichi(st, m, kami, who); if (r.ok) n++; else if (r.dame) return { dame: true, why: r.why, michi: m }; }
  return { ok: true, n };
}

// ---- 続：前の紙が OWARI で閉じたか（読むだけ） ----
const lastLine = t => (String(t || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).pop() || '');
function tsuzukiOf(st, N, shigoto, kekka, cache) {
  if (cache[N]) return cache[N];
  const mine = n => bangou(n) === N;
  const sg = shigoto.filter(mine), kk = kekka.filter(mine);
  let r;
  if (!sg.length && !kk.length) r = { why: 'nai' };
  else {
    const mada = sg.filter(s => !kekka.includes(s));
    const last = {};
    for (const k of kk) { let g = null; try { g = st.get('kekka/' + k); } catch (e) { return { dame: true, why: e.message }; } last[k] = g ? lastLine(g.text) : ''; }
    const owari = k => last[k] === 'MARK: OWARI';
    const base = k => k.replace(/\.md$/i, '');
    const nokori = kk.filter(k => !owari(k) && !kk.some(o => o !== k && o.startsWith(base(k) + '-tsuzuki-') && owari(o)));
    if (mada.length) r = { why: 'mada', mada, tochuu: nokori.filter(k => last[k] === 'MARK: TOCHUU') };
    else if (!kk.length) r = { why: 'mada', mada: sg };
    else if (nokori.length) r = { why: 'tochuu', tochuu: nokori };
    else r = { ok: true };
  }
  cache[N] = r; return r;
}
// 続の鎖をたどって自分へ戻るか（待ちの紙の頭を読む・20 段まで）
function wa(st, kami, start, shigoto, kekka) {
  const mineN = bangou(kami), seen = new Set(), road = [];
  let q = start.slice();
  for (let step = 0; step < 20 && q.length; step++) {
    const nq = [];
    for (const N of q) {
      if (N === mineN) return road.concat([N]);
      if (seen.has(N)) continue; seen.add(N); road.push(N);
      for (const s of shigoto.filter(n => bangou(n) === N && !kekka.includes(n) && n !== kami)) {
        let g = null; try { g = st.get('shigoto/' + s); } catch (e) { g = null; }
        if (g) nq.push(...readHead(g.text).tsuzuki);
      }
    }
    q = nq;
  }
  return null;
}
function miru(st, kami, head, shigoto, kekka) {
  if (!head.tsuzuki.length) return { ok: true, nashi: 1 };
  const cyc = wa(st, kami, head.tsuzuki, shigoto, kekka);
  if (cyc) return { matsu: 'tsuzuki', why: 'wa', n: head.tsuzuki.join(','), wa: [bangou(kami)].concat(cyc) };
  const cache = {};
  for (const N of head.tsuzuki) {
    if (N === bangou(kami)) return { matsu: 'tsuzuki', why: 'wa', n: N, wa: [N, N] };
    const r = tsuzukiOf(st, N, shigoto, kekka, cache);
    if (r.dame) return r;
    if (!r.ok) return Object.assign({ matsu: 'tsuzuki', n: N }, r);
  }
  return { ok: true, n: head.tsuzuki.join(',') };
}

// ---- 出し物（iki.json の kami_matsu） ----
function deru(file, kami, r) {
  if (!file) return;
  let o = {}; try { o = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { o = {}; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) o = {};
  const t = nowS();
  for (const k of Object.keys(o)) if (!o[k] || (Number(o[k].at) || 0) < t - 86400) delete o[k];
  const show = r && r.matsu === 'tsuzuki' && (r.why === 'tochuu' || r.why === 'nai' || r.why === 'wa' || (r.tochuu && r.tochuu.length));
  if (show) o[kami] = { why: r.why === 'mada' ? 'tochuu' : r.why, n: r.n, at: t, ...(r.wa ? { wa: r.wa } : {}), ...(r.tochuu && r.tochuu.length ? { tochuu: r.tochuu } : {}) };
  else delete o[kami];
  const tmp = file + '.' + process.pid + '.tmp';
  try { fs.writeFileSync(tmp, JSON.stringify(o) + '\n'); fs.renameSync(tmp, file); } catch (e) { }
}
const readList = f => { try { return fs.readFileSync(f, 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean); } catch (e) { return null; } };

module.exports = { readHead, normMichi, fileOf, toru, hanasu, miru, dirStore, KIRE };

if (require.main === module) {
  const [cmd, kami, kf, sf, rf] = process.argv.slice(2);
  const out = (o, code) => { process.stdout.write(JSON.stringify(o) + '\n'); process.exitCode = code; };
  const who = me();
  let text = null; try { text = fs.readFileSync(kf || '', 'utf8'); } catch (e) { text = null; }
  if (!kami || !/^(toru|hanasu|miru)$/.test(cmd || '') || text == null) out({ dame: true, why: 'use: miru|toru|hanasu <paper name> <paper text file> [shigoto list] [kekka list]' }, 2);
  else if (!/^(ichidai|nidaime)$/.test(who)) out({ dame: true, why: 'KAKARI_ME is ichidai or nidaime' }, 2);
  else {
    const head = readHead(text), st = store();
    let r;
    if (cmd === 'toru') r = toru(st, kami, head, who);
    else if (cmd === 'hanasu') r = hanasu(st, kami, head, who);
    else {
      const sg = readList(sf), kk = readList(rf);
      if (head.tsuzuki.length && (!sg || !kk)) r = { dame: true, why: 'lists not read' };
      else r = miru(st, kami, head, sg || [], kk || []);
      if (!r.dame) deru(process.env.KAMI_MATSU_DERU || path.join(__dirname, 'nidaime-kami-matsu.json'), kami, r);
    }
    out(r, r.dame ? 2 : r.matsu ? 3 : 0);
  }
}
