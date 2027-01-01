#!/usr/bin/env node
// tameshi1284.js - 紙 w1284-jibun-kieru（枠 1284）の試し。写しだけ：列は %TEMP% の手元の置き場（KAKARI_STORE）、家は作り値
//   （KAKARI_HOME）、刻は KAKARI_NOW。本物の列と gh には触らない。
//   使い方：node tameshi1284.js <kakari.js> [--rei <temachi の紙の入った所>]
//     <kakari.js> は ireru1284.js --out-dir で作った後の字（前の字を渡すと「前」の数が出る：matsuDake・katazuke が無い＝今まで通り）
//     --rei：本物の temachi/ から読んだ紙（w1262・1265・1269・1271・1272 の -tsuzuki-3.md）の「前の答えの残り」に
//            「残りの種：待つだけ」の行を足して matsu-dake に掛ける（1262・1265・1269 は済み、1271・1272 は途中のまま、が合格）
//   回し手（nidaime-shigoto.ps1）と同じ呼び方：toru-na <枠> --kami <紙> → 答えの終わりが
//     MARK: TOCHUU で matsu-dake が yes → MARK: OWARI に直して sumi <枠> --kami <紙>（Set-MatsuDake）
//     MARK: TOCHUU で no → tochuu <枠> --kami <残りの紙> --moto <紙>（残りの紙は New-TsuzukiPaper と同じく元の紙を中に持つ）
//     MARK: OWARI → sumi
//   後：30 分・1 時間・2 時間ずつ刻を進めて回す（下の ATO）。同：12 人同時（一代目 6・二代目 6）を二回（下の DOUJI）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const KJ = path.resolve(process.argv[2] || path.join(os.homedir(), '.claude', 'kakari.js'));
const reiArg = (() => { const i = process.argv.indexOf('--rei'); return i >= 0 ? process.argv[i + 1] : ''; })();
const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const tsuzukiN = n => { const m = /-tsuzuki-([0-9]+)\.md$/.exec(n); return m ? Number(m[1]) : 0; };
const kaisuu = n => { const m = /-k([0-9])/.exec(n); return m ? Number(m[1]) : 0; };          // 途中で返る回数
const matsuNa = n => /-m(-tsuzuki-[0-9]+)*\.md$|-k[0-9]m/.test(n);                             // 最後の答えが「待つだけ」

// ---- 答えの形（本物の 1262・1265・1269・1271・1272 の残りを縮めた物と、本当に途中の物） ----
const MK = '残りの種：待つだけ';
const kotae = (nokori, matsu, last) => '## 直した事\n- 直しを入れて押した（abc1234）\n\n## 残り2件\n' + nokori + '\n' + (matsu ? MK + '\n' : '') +
  '\n確かめ：git show --stat HEAD\n出るはず：w1284\n' + (last || 'MARK: TOCHUU') + '\n';
const R = {
  kumo:   '1. run 53067644173 が終わるのを見て、run 全体の結果を書く（まだ走っている）。\n2. 公開の頁の panel-ver.txt が 424 になったのを見る。\n止まり：\n- 足りない：人の手・許し・答えは要らない。雲の run が終わるまでの時間だけ。',
  ashita: '1. 9194 を本物の列で取った刻を、この回が閉じた後に列の記録で見る。\n2. 入れた次の日の、手が空いた分の数えを 1-2 が過ぎてからする。\n止まり：\n- 足りない物：誰の手も許しも要りません。要るのは、この回が閉じる事と 1-2 が過ぎる事だけです。',
  hori:   '1. 雲の掘りが済むのを待って、二本目が走り出したら三本目を起こす\n止まり：\n- 足りない：本人の手も許しも要りません。要るのは雲の走りが済むまでの時間だけです。',
  hitode: '1. 直しを両方の台に入れる（人手待ち）：PowerShell に一行を貼ると入ります。\n止まり：\n- 足りない：本人の手（二代目と一代目の両方で、一行を貼る）',
  ichidai:'1. 一代目に dan を入れる事（本人の手が要ります）。\n2. 雲の検査の結果は、まだ見ていません。',
  naoshi: '1. analyze() の直しがまだ入っていない。次の回で直して押す。\n止まり：\n- 足りない：時間だけ。',
  sute:   '1. push-mine.ps1 が exit 5 で止まった。commit は sute/w1284-202701011200 に置いた。',
};

if (process.argv[3] === 'hataraki') {   // DOUJI の働き手一人
  const K = require(KJ), who = process.env.KAKARI_ME, sd = process.env.KAKARI_STORE, me = process.argv[4];
  let nashi = 0, yomi = 0; const got = [], dame = [];
  const tr = f => { for (let i = 0; i < 20; i++) { try { return f(); } catch (e) { if (!/JSON/.test(String(e && e.message))) throw e; yomi++; wait(20); } } throw new Error('torn reads 20 times'); };
  while (nashi < 4) {
    let any = false;
    const names = fs.readdirSync(path.join(sd, 'shigoto')).filter(n => /\.md$/.test(n) && !/-nokosu\.md$/.test(n)).sort();
    for (const n of names) {
      const s = K.dirStore(sd), w = K.wakuOfKami(n);
      const r = tr(() => K.toruNa(s, who, w, n));
      if (!r.waku || (r.tsuzuki && !r.kami)) continue;
      any = true; got.push(n);
      const mid = tsuzukiN(n) < kaisuu(n);
      const ans = mid ? kotae(R.naoshi, false) : matsuNa(n) ? kotae(R.kumo, true) : kotae('なし', false, 'MARK: OWARI');
      const md = K.matsuDake ? K.matsuDake(ans, {}) : { matsuDake: false };
      const owari = /MARK: OWARI\n$/.test(ans) || md.matsuDake;
      if (!owari) {
        const f = path.join(sd, '..', 'rest-' + who + '-' + me + '.md');
        fs.writeFileSync(f, '# 続き: ' + n + '\n\n## 前の答えの残り\n\n' + R.naoshi + '\n\n## 元の紙\n\n<!-- moto-kami -->\n' + fs.readFileSync(path.join(sd, 'shigoto', n), 'utf8') + '\n<!-- /moto-kami -->\n');
        const t = tr(() => K.tochuu(K.dirStore(sd), who, w, f, n)); if (t.dame) dame.push('tochuu ' + n + ' ' + t.why);
      } else {
        const t = tr(() => K.sumi(K.dirStore(sd), who, w, n)); if (t.dame) dame.push('sumi ' + n + ' ' + t.why);
      }
    }
    nashi = any ? 0 : nashi + 1; wait(80 + Math.floor(Math.random() * 60));
  }
  console.log(JSON.stringify({ who, got, dame, yomi })); process.exit(0);
}

const T0 = Math.floor(Date.UTC(2027, 0, 1, 11, 0) / 1000);   // 1-1 20:00 JST
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tameshi1284-'));
const home = { ichidai: path.join(tmp, 'ie-ichidai'), nidaime: path.join(tmp, 'ie-nidaime') };
for (const h of Object.values(home)) fs.mkdirSync(path.join(h, '.claude'), { recursive: true });
for (const w of ['ichidai', 'nidaime']) fs.mkdirSync(path.join(tmp, 'saiyu-' + w), { recursive: true });
let bad = 0; const say = (ok, s) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + s); };

function newStore(base, spec, temachi) {   // spec: [waku, [紙の名], 紙に足す行]／temachi: 前から temachi に在る枠の番号
  const st = path.join(tmp, base);
  for (const d of ['shigoto', 'narabi', 'kekka', 'temachi']) fs.mkdirSync(path.join(st, d), { recursive: true });
  const items = []; let seq = 0;
  for (const [waku, names, extra] of spec) {
    seq++;
    for (const n of names) fs.writeFileSync(path.join(st, 'shigoto', n), '# 紙 ' + n + '\n\n- 終：直して押す\n' + (extra && n === names[0] ? extra + '\n' : ''));
    items.push({ waku, tier: 0, sys: 0, seq, at: T0 - 600 + seq, taken: null, sumi: null, bubun: [], kami: names.slice() });
  }
  for (const w of (temachi || [])) {
    seq++; const nm = 'w' + w + '-moto-tsuzuki-3.md';
    fs.writeFileSync(path.join(st, 'temachi', nm), '# 続き\n\n' + R.hitode + '\n');
    items.push({ waku: w, tier: 0, sys: 0, seq, at: T0 - 600 + seq, taken: null, sumi: null, bubun: [], kami: ['w' + w + '-moto.md', 'w' + w + '-moto-tsuzuki-1.md', 'w' + w + '-moto-tsuzuki-2.md'], kamiSumi: ['w' + w + '-moto.md', 'w' + w + '-moto-tsuzuki-1.md', 'w' + w + '-moto-tsuzuki-2.md'], tochuu: { n: 3, at: T0 - 300, by: 'nidaime', kami: nm }, temachi: { at: T0 - 300, why: '3 回続けて途中で返った', kami: 'temachi/' + nm } });
  }
  const iki = { ichidai: { at: T0 - 60 }, nidaime: { at: T0 - 60 } };
  fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq, saisaki: null, items, iki }, null, 1));
  return st;
}
const env = (st, who, extra) => Object.assign({}, process.env, { KAKARI_STORE: st, KAKARI_ME: who, KAKARI_HOME: home[who], KAKARI_FREE_MB: '4000', KAKARI_SAIYUSEN_DIR: path.join(tmp, 'saiyu-' + who), KAKARI_NOW: '' }, extra || {});
const readQ = st => JSON.parse(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8'));
const item = (st, w) => readQ(st).items.find(x => x.waku === w) || null;
function naka(st, who, fn, now) {
  const e = env(st, who, { KAKARI_NOW: now ? String(now) : '' }), keep = {};
  for (const k of Object.keys(e)) if (/^KAKARI_/.test(k)) { keep[k] = process.env[k]; process.env[k] = e[k]; }
  try { const K = require(KJ); return fn(K, K.dirStore(st)); } finally { for (const k of Object.keys(keep)) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; } }
}
function cmd(st, who, args, now) {
  const r = cp.spawnSync(process.execPath, [KJ, ...args], { encoding: 'utf8', env: env(st, who, { KAKARI_NOW: now ? String(now) : '' }), timeout: 20000, windowsHide: true });
  let j = null; try { j = JSON.parse((r.stdout || '').trim().split('\n').pop()); } catch (e) { j = null; }
  return { code: r.status, j };
}
const K0 = require(KJ), aru = !!K0.matsuDake;
const matsu = (ans, repo) => aru ? K0.matsuDake(ans, { repo: repo || '' }) : { matsuDake: false, why: 'matsuDake が無い（前の字）' };
// 回し手の一回：toru-na → 答え → (matsu-dake) → sumi か tochuu
let ochita = 0;   // temachi に落ちた数（この試しの中）
function mawasu(st, who, w, n, ans, now) {
  const r0 = naka(st, who, (K, S) => K.toruNa(S, who, w, n), now);
  if (!r0.waku) return { toranai: r0 };
  const last = ans.trim().split('\n').pop().trim();
  const owari = last === 'MARK: OWARI' || (last === 'MARK: TOCHUU' && matsu(ans).matsuDake);
  if (owari) return { sumi: naka(st, who, (K, S) => K.sumi(S, who, w, n), now) };
  const f = path.join(tmp, 'rest-' + w + '.md');
  fs.writeFileSync(f, '# 続き: ' + n + '\n\n## 前の答えの残り\n\n' + ans + '\n\n## 元の紙\n\n<!-- moto-kami -->\n' + fs.readFileSync(path.join(st, 'shigoto', n), 'utf8') + '\n<!-- /moto-kami -->\n');
  const t = naka(st, who, (K, S) => K.tochuu(S, who, w, f, n), now);
  if (t.temachi) ochita++;
  return { tochuu: t };
}
const sunda = (st, w) => { const x = item(st, w); return !!(x && x.sumi); };
const jun = (st, now) => { const r = cmd(st, 'nidaime', ['jun'], now); return (r.j && r.j.jun) || null; };

(async () => {
  console.log('kakari.js: ' + KJ + (aru ? '' : '（matsuDake・katazuke が無い＝前の字）'));
  // ---- M：matsu-dake の見分け（答えの字だけ） ----
  const M = [
    ['M1 雲の run の終わりを見るだけ（1262 の形）', kotae(R.kumo, true), true],
    ['M2 次の日に数えるだけ（1265 の形）', kotae(R.ashita, true), true],
    ['M3 雲の掘りを待つだけ（1269 の形）', kotae(R.hori, true), true],
    ['M4 人手待ち（1271 の形）に待つだけの行', kotae(R.hitode, true), false],
    ['M5 本人の手が要る（1272 の形）に待つだけの行', kotae(R.ichidai, true), false],
    ['M6 直しがまだ入っていない（本当に途中）に待つだけの行', kotae(R.naoshi, true), false],
    ['M7 雲を待つだけでも行が無い', kotae(R.kumo, false), false],
    ['M8 行は在るが MARK: OWARI で終わる（matsu-dake は見ない）', kotae(R.kumo, true, 'MARK: OWARI'), false],
    ['M9 exit 5 で押せずに sute に置いた', kotae(R.sute, true), false],
  ];
  for (const [lab, ans, want] of M) { const r = matsu(ans); say(r.matsuDake === want, lab + ' -> ' + (r.matsuDake ? '済み' : '途中') + '（' + r.why + '）'); }
  // 作業場に commit していない物が在る時（写しの git 倉）
  const repo = path.join(tmp, 'kura'); fs.mkdirSync(repo);
  const g = a => cp.spawnSync('git', ['-C', repo].concat(a), { encoding: 'utf8', timeout: 20000, windowsHide: true });
  g(['init', '-q']);   // 空の倉（commit しない・何も無い＝きれい）
  let r = matsu(kotae(R.kumo, true), repo); say(r.matsuDake === true, 'M10 作業場がきれい -> 済み（' + r.why + '）');
  fs.writeFileSync(path.join(repo, 'b.txt'), 'b\n');
  r = matsu(kotae(R.kumo, true), repo); say(r.matsuDake === false, 'M11 作業場に commit していない物 -> 途中（' + r.why + '）');
  // 口（kakari.js matsu-dake --answer-file）
  const af = path.join(tmp, 'kotae.txt'); fs.writeFileSync(af, kotae(R.ashita, true));
  const c1 = cmd(path.join(tmp, 'nashi'), 'nidaime', ['matsu-dake', '--answer-file', af]);
  say(!!(c1.j && c1.j.matsuDake), 'M12 kakari.js matsu-dake の口（exit ' + c1.code + ' ' + JSON.stringify(c1.j) + '）');
  // 本物の temachi の紙（読んだ写し）に行を足す
  if (reiArg) {
    for (const f of fs.readdirSync(reiArg).filter(n => /^w12[0-9]{2}-.*-tsuzuki-3\.md$/.test(n)).sort()) {
      const t = fs.readFileSync(path.join(reiArg, f), 'utf8');
      const nk = (t.split('## 前の答えの残り')[1] || '').split('## 元の紙')[0].trim();
      const ls = nk.split(/\r?\n/), ci = ls.findIndex(l => /^確かめ：/.test(l));
      const ans = '## 直した事\n- 前の回\n\n' + (ci >= 0 ? ls.slice(0, ci).concat([MK], ls.slice(ci)) : ls.concat([MK])).join('\n') + '\nMARK: TOCHUU\n';
      const want = /^w12(62|65|69)-/.test(f);
      r = matsu(ans); say(r.matsuDake === want, 'REI ' + f + '（本物の残り＋待つだけの行）-> ' + (r.matsuDake ? '済み' : '途中') + '（' + r.why + '）');
    }
  }

  // ---- ATO：刻を 30 分・1 時間・2 時間ずつ進めて、列で二つの形を回す ----
  const MIN = 60;
  for (const [lab, dt] of [['30 分', 30 * MIN], ['1 時間', 60 * MIN], ['2 時間', 120 * MIN]]) {
    const spec = [['1601', ['w1601-matsu.md']], ['1602', ['w1602-naka.md']], ['1603', ['w1603-naka-matsu.md']],
                  ['1613', ['w1613-katazuke.md'], '- 元の枠：1611・1612'], ['1614', ['w1614-katazuke.md'], '- 元の枠：1615'],
                  ['1616', ['w1616-katazuke.md'], '- 元の枠：1617・1616・9999'], ['1617', ['w1617-hashiru.md']],
                  ['1618', ['w1618-a.md', 'w1618-b.md'], '- 元の枠：1619']];
    const st = newStore('ATO-' + dt, spec, ['1611', '1612', '1615', '1619']); let t = T0; const at = () => (t += dt);
    // 形一：残りが待つだけ
    let x = mawasu(st, 'nidaime', '1601', 'w1601-matsu.md', kotae(R.kumo, true), at());
    say(sunda(st, '1601') && !item(st, '1601').temachi, 'ATO ' + lab + ' 1601 残りが雲を待つだけ -> 一回で済み（' + JSON.stringify(x) + '）');
    let n = 'w1602-naka.md';
    for (let k = 1; k <= 3; k++) { x = mawasu(st, 'nidaime', '1602', n, kotae(R.naoshi, true), at()); n = (x.tochuu && x.tochuu.kami) || n; }
    const x2 = item(st, '1602');
    say(!x2.sumi && !!x2.temachi, 'ATO ' + lab + ' 1602 直しがまだ（待つだけの行を書いても）三回 -> 済みにならない（temachi）');
    x = mawasu(st, 'ichidai', '1603', 'w1603-naka-matsu.md', kotae(R.naoshi, false), at());
    const n3 = x.tochuu && x.tochuu.kami;
    x = mawasu(st, 'nidaime', '1603', n3, kotae(R.ashita, true), at());
    say(sunda(st, '1603'), 'ATO ' + lab + ' 1603 一回目は本当に途中（一代目）・続きは次の日に数えるだけ（二代目）-> 済み');
    // 形二：別の仕事が残りを片付けた
    x = mawasu(st, 'nidaime', '1613', 'w1613-katazuke.md', kotae('なし', false, 'MARK: OWARI'), at());
    const y1 = item(st, '1611'), y2 = item(st, '1612');
    say(sunda(st, '1613') && !!(y1.sumi && y1.sumi.katazuke === '1613') && !!(y2.sumi && y2.sumi.katazuke === '1613'), 'ATO ' + lab + ' 1613（元の枠：1611・1612）済み -> temachi の 1611・1612 も済み（' + JSON.stringify(x.sumi) + '）');
    x = mawasu(st, 'nidaime', '1614', 'w1614-katazuke.md', kotae(R.naoshi, false), at());
    say(!sunda(st, '1615'), 'ATO ' + lab + ' 1614 が途中で返った間は 1615 は済みにならない');
    x = mawasu(st, 'ichidai', '1614', x.tochuu.kami, kotae('なし', false, 'MARK: OWARI'), at());
    say(sunda(st, '1614') && sunda(st, '1615'), 'ATO ' + lab + ' 1614 の続き（元の紙の中に元の枠の行）が済み -> 1615 も済み');
    const tk = at();   // 1617 は一代目がこの刻に取って走らせている（次の手はその 1 分後：一代目の生きている刻が切れない間）
    naka(st, 'ichidai', (K, S) => K.toruNa(S, 'ichidai', '1617', 'w1617-hashiru.md'), tk);
    x = mawasu(st, 'nidaime', '1616', 'w1616-katazuke.md', kotae('なし', false, 'MARK: OWARI'), tk + 60);
    say(sunda(st, '1616') && !sunda(st, '1617') && JSON.stringify(x.sumi.katazukeMada) === '["1617"]', 'ATO ' + lab + ' 1616（元の枠：1617・自分・無い枠）-> 走っている 1617 はそのまま・自分と無い枠は見ない（' + JSON.stringify(x.sumi) + '）');
    naka(st, 'ichidai', (K, S) => K.sumi(S, 'ichidai', '1617', 'w1617-hashiru.md'), at());
    say(sunda(st, '1617'), 'ATO ' + lab + ' 1617 は自分の終わりで済み');
    naka(st, 'nidaime', (K, S) => K.toruNa(S, 'nidaime', '1618', 'w1618-a.md'), at());
    naka(st, 'nidaime', (K, S) => K.toruNa(S, 'nidaime', '1618', 'w1618-b.md'), at());
    naka(st, 'nidaime', (K, S) => K.sumi(S, 'nidaime', '1618', 'w1618-a.md'), at());
    say(!sunda(st, '1618') && !sunda(st, '1619'), 'ATO ' + lab + ' 割った 1618 の a だけ済み -> 1618・1619 とも済みにならない');
    naka(st, 'nidaime', (K, S) => K.sumi(S, 'nidaime', '1618', 'w1618-b.md'), at());
    say(sunda(st, '1618') && sunda(st, '1619'), 'ATO ' + lab + ' b も済み -> 1618 と 1619 が済み');
    const j = jun(st, at()) || [];
    const kieru = ['1601', '1603', '1611', '1612', '1613', '1614', '1615', '1616', '1617', '1618', '1619'];
    say(kieru.every(w => !j.includes(w)) && j.includes('1602'), 'ATO ' + lab + ' 表（kakari jun）に残るのは本当に途中の 1602 だけ：' + JSON.stringify(j));
  }

  // ---- DOUJI：12 人同時を二回 ----
  for (const kai of [1, 2]) {
    const spec2 = [['1701', ['w1701-k0.md']], ['1702', ['w1702-m.md']], ['1703', ['w1703-k1m.md']], ['1704', ['w1704-k2.md']],
                   ['1705', ['w1705-k0.md'], '- 元の枠：1711・1712'], ['1706', ['w1706-a-m.md', 'w1706-b-k0.md']], ['1707', ['w1707-k1.md'], '- 元の枠：1713'],
                   ['1708', ['w1708-a-k0.md', 'w1708-b-nokosu.md'], '- 元の枠：1714'], ['1709', ['w1709-m.md']], ['1710', ['w1710-k0.md']]];
    const sd = newStore('DOUJI' + kai, spec2, ['1711', '1712', '1713', '1714']);
    const plan = []; for (const who of ['ichidai', 'nidaime']) for (let i = 0; i < 6; i++) plan.push([who, String(i)]);
    const res = await Promise.all(plan.map(([who, me]) => new Promise(done => {
      const c = cp.spawn(process.execPath, [__filename, KJ, 'hataraki', me], { env: env(sd, who), windowsHide: true });
      let o = ''; c.stdout.on('data', b => o += b); c.stderr.on('data', b => o += b);
      const to = setTimeout(() => c.kill(), 50000);
      c.on('close', () => { clearTimeout(to); try { done(JSON.parse(o.trim().split('\n').pop())); } catch (e) { done({ who, got: [], dame: ['no answer ' + o.slice(0, 200)] }); } });
    })));
    const got = [], dame = []; for (const x of res) { got.push(...(x.got || [])); dame.push(...(x.dame || [])); }
    const all = fs.readdirSync(path.join(sd, 'shigoto')).filter(n => /\.md$/.test(n) && !/-nokosu\.md$/.test(n));
    const twice = all.filter(n => got.filter(g => g === n).length !== 1);
    say(!twice.length && got.length === all.length, 'DOUJI ' + kai + ' 回目：紙（続きも）はどれも一度だけ取られた（' + got.length + ' 回／' + all.length + ' 枚・一代目 ' + res.filter(x => x.who === 'ichidai').reduce((s, x) => s + x.got.length, 0) + '）' + (twice.length ? ' 二重か取られず：' + twice.join(' ') : ''));
    say(!dame.length, 'DOUJI ' + kai + ' 回目：sumi・tochuu の断り 0' + (dame.length ? ' ' + JSON.stringify(dame.slice(0, 4)) : ''));
    const q = readQ(sd), S = w => !!(q.items.find(x => x.waku === w) || {}).sumi;
    const owa = ['1701', '1702', '1703', '1704', '1705', '1706', '1707', '1709', '1710', '1711', '1712', '1713'];
    say(owa.every(S), 'DOUJI ' + kai + ' 回目：済むはずの 12 枠（待つだけ 3・片付けられた元 3 を含む）が済み（済んでいない：' + JSON.stringify(owa.filter(w => !S(w))) + '）');
    say(!S('1708') && !S('1714'), 'DOUJI ' + kai + ' 回目：誰も取らない紙が残る 1708 と、その元 1714 は済みにならない');
    say(q.items.filter(x => x.temachi && !x.sumi).map(x => x.waku).join() === '1714', 'DOUJI ' + kai + ' 回目：temachi に残るのは 1714 だけ（新しく落ちた 0）');
  }
  console.log('OCHITA: 試しの中で temachi に落ちた数 = ' + ochita + '（ATO の 1602 が三回×3 で 3 が合格）');
  console.log('RESULT: ' + (bad ? 'FAIL ' + bad : 'ALL OK'));
  process.exit(bad ? 1 : 0);
})();
