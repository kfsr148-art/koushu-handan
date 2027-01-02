#!/usr/bin/env node
// sumi-akashi.js — 枠 1324（紙 w1324-sumi-akashi）：頼んだ事の一つずつに証拠が付いた時だけ済みにする。
//   本人（1-2 19:06）「なんか際どい判断っていうのか、なんか残らないようにできないもんなの？」・（19:07）「ニンニクで、」
//   条件：頼んだ事の一つずつに証拠が付いた時だけ済み。欠けたら残りとして列に戻す。次の朝にならないと分からない物は確かめ待ちにして、決めた時間に台が見る。
//
//   証拠の表（akashi）：JSON。字は番号・種・sha・数・出た字だけ（紙の本文は写さない）。
//     { "waku": "1324", "kotoKazu": 5,
//       "koto": [ { "no": 1, "shou": [ { "shu": "commit", "sha": "<7〜40 字の16進>" } ] },
//                 { "no": 2, "shou": [ { "shu": "kazu", "na": "欠けたまま済み", "atai": 0 } ] },
//                 { "no": 3, "shou": [ { "shu": "ji", "ji": "<出た字>" } ] },
//                 { "no": 4, "matsu": { "miru": "2027-01-03 05:10", "nani": "05:00 の回" } } ] }
//     証拠の種：commit＝GitHub の main に入った物（opt.commitOk で main に入っているかを見る）／kazu＝測った数（有限の数）／ji＝出た字（空でない）。
//     matsu：次の朝にならないと分からない事。miru（見る刻・'YYYY-MM-DD HH:MM[:SS]' か秒）までは確かめ待ち。過ぎても証拠が無ければ欠け（残り）。
//   hantei(akashi, opt) → { kekka: 'sumi' | 'nokori' | 'matsu', kaketa: [番号], matsu: [番号], miru: <秒|null>, why }
//     opt.kotoKazu：紙の「## する事」の数（kotoKazuOf で数える）。無い時は akashi.kotoKazu。どちらも無ければ欠け（数が分からないので済みにしない）。
//     opt.now：今の秒。opt.commitOk(sha) → true（main に在る）／false（無い）／null（読めない＝欠けに数える）。
//   CLI：node sumi-akashi.js miru <証拠の表.json> [--kami <紙のファイル>] … 判じを JSON で出す（済み 0・確かめ待ち 3・残り 4）
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');

const HEX = /^[0-9a-f]{7,40}$/i;
function kotoKazuOf(text) {   // 紙の「## する事」の下の「N. 」の行を数える（次の「## 」まで）
  const ls = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/);
  let on = false, n = 0;
  for (const l of ls) {
    if (/^##\s/.test(l)) { on = /^##\s*する事\s*$/.test(l); continue; }
    if (on && /^\s*[0-9]+\.\s+\S/.test(l)) n++;
  }
  return n;
}
function byo(v) {   // 刻を秒に（'YYYY-MM-DD HH:MM[:SS]' は手元の刻として読む）
  if (typeof v === 'number' && isFinite(v)) return Math.floor(v);
  const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2})[ T]([0-9]{2}):([0-9]{2})(?::([0-9]{2}))?$/.exec(String(v || '').trim());
  if (!m) return null;
  return Math.floor(new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)).getTime() / 1000);
}
function shouOk(s, opt) {
  if (!s || typeof s !== 'object') return false;
  if (s.shu === 'commit') { if (!HEX.test(String(s.sha || ''))) return false; const f = opt.commitOk; return f ? f(String(s.sha).toLowerCase()) === true : false; }
  if (s.shu === 'kazu') return s.atai !== '' && s.atai != null && isFinite(Number(s.atai));
  if (s.shu === 'ji') return typeof s.ji === 'string' && s.ji.trim().length > 0;
  return false;
}
function hantei(akashi, opt) {
  opt = opt || {};
  const now = opt.now != null ? Number(opt.now) : Math.floor(Date.now() / 1000);
  if (!akashi || typeof akashi !== 'object' || !Array.isArray(akashi.koto)) return { kekka: 'nokori', kaketa: [], matsu: [], miru: null, why: '証拠の表が無い' };
  const kazu = Number(opt.kotoKazu) > 0 ? Number(opt.kotoKazu) : (Number(akashi.kotoKazu) > 0 ? Number(akashi.kotoKazu) : 0);
  if (!kazu) return { kekka: 'nokori', kaketa: [], matsu: [], miru: null, why: '頼んだ事の数が分からない' };
  const kaketa = [], matsu = []; let miru = null;
  for (let no = 1; no <= kazu; no++) {
    const ks = akashi.koto.filter(k => k && Number(k.no) === no);
    if (ks.some(k => (Array.isArray(k.shou) ? k.shou : []).some(s => shouOk(s, opt)))) continue;
    const mt = ks.map(k => k.matsu && byo(k.matsu.miru)).filter(t => t != null);
    if (mt.length) { const t = Math.max.apply(null, mt); if (now < t) { matsu.push(no); miru = miru == null ? t : Math.min(miru, t); continue; } }
    kaketa.push(no);
  }
  if (kaketa.length) return { kekka: 'nokori', kaketa, matsu, miru, why: '証拠が欠けた事：' + kaketa.join('・') };
  if (matsu.length) return { kekka: 'matsu', kaketa, matsu, miru, why: '確かめ待ちの事：' + matsu.join('・') };
  return { kekka: 'sumi', kaketa, matsu, miru: null, why: '頼んだ事 ' + kazu + ' つ全部に証拠' };
}
// commit が origin/main に入っているか（倉の道・fetch は呼ぶ側の決め）。読めなければ null。
function commitOkOf(repo, opt) {
  opt = opt || {};
  const g = a => cp.spawnSync('git', ['-C', repo].concat(a), { encoding: 'utf8', timeout: 25000, windowsHide: true });
  if (opt.fetch) g(['fetch', '-q', 'origin', 'main']);
  const ref = opt.ref || 'origin/main', memo = new Map();
  return sha => {
    if (memo.has(sha)) return memo.get(sha);
    let v = null;
    if (g(['cat-file', '-e', sha + '^{commit}']).status === 0) { const r = g(['merge-base', '--is-ancestor', sha, ref]); v = r.status === 0 ? true : r.status === 1 ? false : null; }
    memo.set(sha, v); return v;
  };
}
function yomu(f) { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return null; } }
module.exports = { hantei, kotoKazuOf, byo, commitOkOf, yomu };

if (require.main === module) {
  const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
  if (a[0] !== 'miru' || !a[1]) { console.error('使い方：node sumi-akashi.js miru <証拠の表.json> [--kami <紙>] [--repo <倉>] [--now <秒>]'); process.exit(2); }
  let kk = 0; if (arg('--kami')) { try { kk = kotoKazuOf(fs.readFileSync(arg('--kami'), 'utf8')); } catch (e) { kk = 0; } }
  const repo = arg('--repo') || process.env.AKASHI_REPO || path.join(require('os').homedir(), 'Desktop', 'mahjong', 'koushu-handan');
  const r = hantei(yomu(a[1]), { kotoKazu: kk || undefined, now: arg('--now') ? Number(arg('--now')) : undefined, commitOk: commitOkOf(repo) });
  console.log(JSON.stringify(r));
  process.exitCode = r.kekka === 'sumi' ? 0 : r.kekka === 'matsu' ? 3 : 4;
}
