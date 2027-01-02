#!/usr/bin/env node
// juurokunin.js — 紙 w1326-juurokunin-wake-1（枠 1326 の分け・その一）：同時に動かす試しの道具（一つ）。
//   人数はいつも 16（一代目 4・二代目 12）、回数はいつも二回。この二つは下の定数で決まり、引数・環境の値では変えられない
//   （--nin・--kai などの口は作らない。知らない引数・JUUROKUNIN_ で始まる環境の値が来たら断って終了 2）。
//   写しだけで回す：列は %TEMP% の下の写し（KAKARI_STORE）、刻は KAKARI_NOW、空きメモリは KAKARI_FREE_MB、
//   一人＝一つの node の子。本物の列・gh・ntfy・予定の仕事・再起動には触らない。
//   使い方：node juurokunin.js --kakari <試す kakari.js の道> [--ippo <仕事ごとの一手の .js>] [--kata doji|nidaime-ochi|ichidai-ochi|zenbu] [--na <結果の名>]
//     --ippo：module.exports = function ({ kami, who, hito, kai, kata }) { … }（紙を持っている間に一人が同期でする事。無ければ 20〜80ms 待つだけ）
//     --kata：回す形（既定 zenbu＝三つとも）。人数・回数は変わらない。
//       doji         … 16 人が同じ刻に 32 枚を取り合う（本当の刻）。取る→済み／一度戻す→済み／途中（続きの紙）→済み
//       nidaime-ochi … 刻 T0 に 16 人が一枚ずつ取り、二代目 12 人が持ったまま落ちる。一代目が +30分・+1時間・+2時間に回り、落ちた印が戻って済むのを見る
//       ichidai-ochi … 同じで、一代目 4 人が落ちる。二代目が +30分・+1時間・+2時間に回る
//       早回しの形には「いつも途中で返る紙」を一枚入れ、三回で手待ち（temachi）になってそれ以上取られない（回し続けない）のを見る
//   結果：この道具の横に kekka-<名>-<刻>.tsv（一行一回り）と kekka-<名>-<刻>.md（まとめ）を自分で書き、同じ物を標準出力にも出す。
//   終了：0＝二重取り 0・残り 0・重さで落ちた 0・回し続け 0／1＝どれかが 0 でない／2＝使い方が違う
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const NIN = Object.freeze({ ichidai: 4, nidaime: 12 });   // 16 人（固定）
const KAISU = 2;                                          // 二回（固定）
const KATA = ['doji', 'nidaime-ochi', 'ichidai-ochi'];
const MIN = 60;
const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const TORN = /JSON|EBUSY|EPERM|ENOENT|EACCES/;

// ---- 一人（子）：node juurokunin.js --ko <kakari.js> <ippo|-> <ctl> <hito> <kai> <kata> <ochiru 0|1>
if (process.argv[2] === '--ko') {
  const [, , , kj, ippoP, ctl, hito, kai, kata, ochiru] = process.argv;
  const K = require(kj), who = process.env.KAKARI_ME, sd = process.env.KAKARI_STORE;
  const ippo = ippoP && ippoP !== '-' ? require(ippoP) : null;
  let torn = 0;
  const tr = f => { for (let i = 0; i < 40; i++) { try { return f(); } catch (e) { if (!TORN.test(String(e && e.message))) throw e; torn++; wait(15); } } throw new Error('torn 40 times'); };
  const takes = [], dame = []; let idle = 0, nageta = null;
  while (!fs.existsSync(path.join(ctl, 'go'))) wait(20);
  try {
    while (idle < 8) {
      const kekka = new Set(fs.readdirSync(path.join(sd, 'kekka')));
      const names = fs.readdirSync(path.join(sd, 'shigoto')).filter(n => /\.md$/.test(n) && !kekka.has(n));
      for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
      let any = false;
      for (const n of names) {
        const w = K.wakuOfKami(n), r = tr(() => K.toruNa(K.dirStore(sd), who, w, n));
        if (!r || !r.waku || (r.tsuzuki && !r.kami)) continue;
        any = true; const k = { n, w, who, hito, t0: Date.now() }; takes.push(k);
        if (ippo) ippo({ kami: n, who, hito, kai, kata }); else wait(20 + Math.floor(Math.random() * 60));
        if (ochiru === '1') { k.how = 'ochita'; k.t1 = Infinity; console.log(JSON.stringify({ who, hito, takes, dame, torn })); process.exit(0); }   // 持ったまま落ちる
        const kaeshita = path.join(ctl, 'kaeshita-' + n);
        if (/-kaesu\.md$/.test(n) && !fs.existsSync(kaeshita)) {   // 一度だけ戻す（今動かしていない）
          fs.writeFileSync(kaeshita, ''); k.t1 = Date.now(); k.how = 'kaesu';
          const t = tr(() => K.kaesu(K.dirStore(sd), who, w, n)); if (t && t.dame) dame.push('kaesu ' + n + ' ' + t.why);
        } else if (/-tochuu\.md$/.test(n) || /-ochi/.test(n)) {   // 途中で返す（-ochi はいつも）
          fs.writeFileSync(path.join(sd, 'kekka', n), 'answer\n'); k.t1 = Date.now(); k.how = 'tochuu';
          const f = path.join(ctl, 'rest-' + who + '-' + hito + '-' + takes.length + '.md'); fs.writeFileSync(f, '# rest of ' + n + '\n');
          const t = tr(() => K.tochuu(K.dirStore(sd), who, w, f, n)); if (t && t.dame) dame.push('tochuu ' + n + ' ' + t.why);
        } else {
          fs.writeFileSync(path.join(sd, 'kekka', n), 'answer\n'); k.t1 = Date.now(); k.how = 'sumi';
          const t = tr(() => K.sumi(K.dirStore(sd), who, w, n)); if (t && t.dame) dame.push('sumi ' + n + ' ' + t.why);
        }
        break;
      }
      idle = any ? 0 : idle + 1; wait(20 + Math.floor(Math.random() * 30));
    }
  } catch (e) { nageta = String(e && e.message || e).slice(0, 160); }
  console.log(JSON.stringify({ who, hito, takes, dame, torn, nageta })); process.exit(0);
}
// ---- 一手（子）：node juurokunin.js --ima <kakari.js>   … 刻 KAKARI_NOW で ima を一度
if (process.argv[2] === '--ima') {
  const K = require(process.argv[3]); let r;
  try { r = K.ima(K.dirStore(process.env.KAKARI_STORE), process.env.KAKARI_ME); } catch (e) { r = { nageta: String(e && e.message || e).slice(0, 160) }; }
  console.log(JSON.stringify(r === undefined ? null : r)); process.exit(0);
}

// ---- 親：引数を読む（人数・回数の口は無い。知らない物は断る）
const USE = 'use: node juurokunin.js --kakari <kakari.js> [--ippo <file.js>] [--kata doji|nidaime-ochi|ichidai-ochi|zenbu] [--na <name>]（人数 16・回数 2 は固定）';
const opt = {}; const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i += 2) {
  const k = argv[i], v = argv[i + 1];
  if (!['--kakari', '--ippo', '--kata', '--na'].includes(k) || v == null || /^--/.test(v)) { console.error('断る：知らない引数 ' + JSON.stringify(k) + '（人数・回数は変えられない）\n' + USE); process.exit(2); }
  opt[k.slice(2)] = v;
}
const envKuchi = Object.keys(process.env).filter(k => /^JUUROKUNIN_/i.test(k));
if (envKuchi.length) { console.error('断る：環境の値 ' + envKuchi.join(',') + ' は受けない（人数 16・回数 2 は固定）'); process.exit(2); }
if (!opt.kakari || !fs.existsSync(opt.kakari)) { console.error('断る：--kakari の道が無い\n' + USE); process.exit(2); }
const KJ = path.resolve(opt.kakari), IPPO = opt.ippo ? path.resolve(opt.ippo) : '-';
if (IPPO !== '-' && !fs.existsSync(IPPO)) { console.error('断る：--ippo の道が無い'); process.exit(2); }
const kataArg = opt.kata || 'zenbu';
if (kataArg !== 'zenbu' && !KATA.includes(kataArg)) { console.error('断る：--kata は ' + KATA.join('|') + '|zenbu'); process.exit(2); }
const NA = (opt.na || path.basename(path.dirname(KJ)) || 'kakari').replace(/[^A-Za-z0-9_-]/g, '') || 'kakari';
const KATAS = kataArg === 'zenbu' ? KATA : [kataArg];

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'juurokunin-'));
const home = path.join(tmp, 'ie'); fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
fs.mkdirSync(path.join(tmp, 'saiyu'), { recursive: true });
const T0 = Math.floor(Date.now() / 1000);

function newStore(name, papers, ikiAt) {
  const st = path.join(tmp, name);
  for (const d of ['shigoto', 'narabi', 'kekka', 'temachi']) fs.mkdirSync(path.join(st, d), { recursive: true });
  const items = []; let seq = 0;
  for (const [waku, n] of papers) {
    seq++; fs.writeFileSync(path.join(st, 'shigoto', n), '# paper ' + n + '\n\n- read the notes and write a report\n');
    items.push({ waku, tier: 0, sys: 0, seq, at: ikiAt - 600 + seq, taken: null, sumi: null, bubun: [], kami: [n] });
  }
  fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq, saisaki: null, items, iki: { ichidai: { at: ikiAt }, nidaime: { at: ikiAt } } }, null, 1));
  return st;
}
const envOf = (st, who, now) => Object.assign({}, process.env, { KAKARI_STORE: st, KAKARI_ME: who, KAKARI_HOME: home, KAKARI_FREE_MB: '4000', KAKARI_SAIYUSEN_DIR: path.join(tmp, 'saiyu'), KAKARI_NOW: now ? String(now) : '', KAKARI_IKI_MAI_S: '' });
const readQ = st => JSON.parse(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8'));

// 一組を同時に起こす（go の印で一斉に始める）。返り：[{who,hito,takes,dame,torn,nageta}|{ochi:訳}]
async function kumi(st, ctl, who2ochi, now, kai, kata, dais) {
  fs.mkdirSync(ctl, { recursive: true }); try { fs.renameSync(path.join(ctl, 'go'), path.join(ctl, 'go-' + Date.now())); } catch (e) { }
  const kids = [];
  for (const who of dais) for (let h = 1; h <= NIN[who]; h++) kids.push(new Promise(done => {
    const c = cp.spawn(process.execPath, [__filename, '--ko', KJ, IPPO, ctl, String(h), String(kai), kata, who2ochi[who] ? '1' : '0'], { env: envOf(st, who, now), windowsHide: true });
    let o = ''; c.stdout.on('data', b => o += b); c.stderr.on('data', b => o += b);
    const to = setTimeout(() => c.kill(), 30000);
    c.on('close', code => { clearTimeout(to); try { done(JSON.parse(o.trim().split('\n').pop())); } catch (err) { done({ who, hito: h, takes: [], dame: [], ochi: 'no answer (exit ' + code + ') ' + o.slice(0, 160) }); } });
  }));
  await new Promise(r => setTimeout(r, 600)); fs.writeFileSync(path.join(ctl, 'go'), '');
  return Promise.all(kids);
}
function ima(st, who, now) {
  const r = cp.spawnSync(process.execPath, [__filename, '--ima', KJ], { encoding: 'utf8', env: envOf(st, who, now), timeout: 20000, windowsHide: true });
  try { return JSON.parse(String(r.stdout).trim()); } catch (e) { return { ochi: 'no answer ' + String(r.stderr || '').slice(0, 120) }; }
}
function kazoe(res) {   // 二重取り・重さで落ちた・だめ
  const takes = [], dame = []; let ochi = 0, torn = 0;
  for (const x of res) { takes.push(...(x.takes || [])); dame.push(...(x.dame || [])); if (x.ochi || x.nageta) ochi++; torn += x.torn || 0; }
  const by = {}; for (const k of takes) (by[k.n] = by[k.n] || []).push(k);
  let niju = 0; const nijuNa = [];
  for (const [n, ks] of Object.entries(by)) { ks.sort((p, q) => p.t0 - q.t0); for (let i = 1; i < ks.length; i++) if (ks[i].t0 < ks[i - 1].t1) { niju++; nijuNa.push(n); } }
  return { takes, dame, ochi, torn, niju, nijuNa, ochiWake: res.filter(x => x.ochi || x.nageta).map(x => x.ochi || x.nageta).slice(0, 3) };
}

async function doji(kai) {
  const papers = []; for (let i = 0; i < 32; i++) { const w = String(1901 + i), k = i % 3; papers.push([w, 'w' + w + (k === 0 ? '-a.md' : k === 1 ? '-a-kaesu.md' : '-a-tochuu.md')]); }
  const st = newStore('doji-' + kai, papers, Math.floor(Date.now() / 1000));
  const t0 = Date.now();
  const c = kazoe(await kumi(st, path.join(tmp, 'ctl-doji-' + kai), {}, 0, kai, 'doji', ['ichidai', 'nidaime']));
  const sec = (Date.now() - t0) / 1000, q = readQ(st);
  const nokori = q.items.filter(x => !x.sumi && !x.temachi).length;
  const mochi = q.items.filter(x => x.taken && !x.sumi).length;
  return { kai, kata: 'doji', niju: c.niju, nokori, mochi, ochi: c.ochi + c.dame.length, mawashi: 0, sec, toreta: c.takes.length, torn: c.torn, memo: [c.nijuNa.slice(0, 3).join(','), c.ochiWake.join(' / '), c.dame.slice(0, 3).join(' / ')].filter(Boolean).join(' ; ') };
}

async function hayamawashi(kai, kata) {
  const X = kata === 'nidaime-ochi' ? 'nidaime' : 'ichidai', Y = X === 'nidaime' ? 'ichidai' : 'nidaime';
  const papers = []; for (let i = 0; i < 20; i++) papers.push([String(2001 + i), 'w' + (2001 + i) + '-a.md']);
  papers.push(['2021', 'w2021-a-ochi.md']);   // いつも途中で返る紙（三回で手待ち）
  const st = newStore('haya-' + kata + '-' + kai, papers, T0), ctl = path.join(tmp, 'ctl-haya-' + kata + '-' + kai);
  const t0 = Date.now(), all = [];
  // 刻 T0：16 人が一枚ずつ取る。X の人は持ったまま落ちる（Y の人は済ませて回り続ける）
  const r0 = await kumi(st, ctl + '-0', { [X]: true }, T0, kai, kata, ['ichidai', 'nidaime']), tOchi = Date.now();
  for (const x of r0) for (const k of (x.takes || [])) if (k.how === 'ochita') k.t1 = tOchi;   // 落ちた人の持ちはこの組の終わりまで（後で戻ってから取り直すのは二重取りでない）
  all.push(...r0);
  const heldX = () => readQ(st).items.filter(x => x.taken && x.taken.by === X && !x.sumi).length;
  const mochiX0 = heldX(), kizami = [];
  for (const dt of [30 * MIN, 60 * MIN, 120 * MIN]) {   // 早回し：Y が +30分・+1時間・+2時間に見て回る
    const r = ima(st, Y, T0 + dt); if (r && r.ochi) all.push({ ochi: r.ochi });
    const mae = heldX();
    all.push(...await kumi(st, ctl + '-' + dt, {}, T0 + dt, kai, kata, [Y]));
    kizami.push('+' + (dt / MIN) + 'm ' + X + 'の印 ' + mae + '→' + heldX());
  }
  const sec = (Date.now() - t0) / 1000, q = readQ(st), c = kazoe(all);
  const nokori = q.items.filter(x => !x.sumi && !x.temachi).length;
  const mochi = q.items.filter(x => x.taken && !x.sumi && !x.temachi).length;
  const ochiTakes = c.takes.filter(k => /-ochi/.test(k.n) && k.how === 'tochuu').length, ochiItem = q.items.find(x => x.waku === '2021');
  const TM = (() => { try { return require(KJ).TOCHUU_MAX; } catch (e) { return 3; } })();
  const mawashi = (ochiTakes > TM ? ochiTakes - TM : 0) + (ochiItem && (ochiItem.temachi || ochiItem.sumi) ? 0 : 1);
  // 落ちた X の人の「持ったまま」は落とした試しの形なので重さの落ちには数えない（ochi は子が答えずに終わった・投げた数だけ）
  return { kai, kata, niju: c.niju, nokori, mochi, ochi: c.ochi + c.dame.length, mawashi, sec, toreta: c.takes.length, torn: c.torn,
    memo: [X + 'が落ちて持った印 ' + mochiX0, kizami.join(' / '), '途中で返る紙 ' + ochiTakes + '回取られ ' + (ochiItem && ochiItem.temachi ? '手待ち' : ochiItem && ochiItem.sumi ? '済み' : '残り'), c.nijuNa.slice(0, 3).join(','), c.ochiWake.join(' / '), c.dame.slice(0, 3).join(' / ')].filter(Boolean).join(' ; ') };
}

(async () => {
  const rows = [];
  for (let kai = 1; kai <= KAISU; kai++) for (const kata of KATAS) rows.push(kata === 'doji' ? await doji(kai) : await hayamawashi(kai, kata));
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');
  const head = ['kai', 'kata', 'nin', 'ichidai', 'nidaime', 'kaisu', 'niju', 'nokori', 'mochi', 'ochi', 'mawashi', 'sec', 'toreta', 'torn', 'memo'];
  const tsv = [head.join('\t')].concat(rows.map(r => [r.kai, r.kata, NIN.ichidai + NIN.nidaime, NIN.ichidai, NIN.nidaime, KAISU, r.niju, r.nokori, r.mochi, r.ochi, r.mawashi, r.sec.toFixed(2), r.toreta, r.torn, String(r.memo).replace(/[\t\r\n]/g, ' ')].join('\t'))).join('\n') + '\n';
  const warui = rows.filter(r => r.niju || r.nokori || r.mochi || r.ochi || r.mawashi).length;
  const md = ['# juurokunin.js の結果（' + stamp + ' UTC）', '', '- 試した kakari.js：' + path.basename(path.dirname(KJ)) + '/' + path.basename(KJ) + '（一手：' + (IPPO === '-' ? 'なし' : path.basename(IPPO)) + '）',
    '- 人数 ' + (NIN.ichidai + NIN.nidaime) + '（一代目 ' + NIN.ichidai + '・二代目 ' + NIN.nidaime + '）・回数 ' + KAISU + '（固定）・形 ' + KATAS.join(',') + '・走った機械 ' + os.platform() + ' ' + os.cpus().length + 'cpu',
    '- 欄：niju＝二重に取られた数／nokori＝済みにも手待ちにもならずに残った枠／mochi＝最後に印が残った枠／ochi＝台の重さで落ちた数（子が答えずに終わった・投げた・だめ）／mawashi＝落ちる紙を回し続けた数／sec＝一回りの秒',
    '', '| 回 | 形 | 二重取り | 残り | 印残り | 重さで落ちた | 回し続け | 秒 | 取れた | 覚え |', '|---|---|---|---|---|---|---|---|---|---|']
    .concat(rows.map(r => '| ' + [r.kai, r.kata, r.niju, r.nokori, r.mochi, r.ochi, r.mawashi, r.sec.toFixed(2), r.toreta, String(r.memo).replace(/\|/g, '/')].join(' | ') + ' |'))
    .concat(['', warui ? '**0 でない回り ' + warui + '**' : '**全部 0（二重取り・残り・印残り・重さの落ち・回し続け）**', '']).join('\n');
  const base = path.join(__dirname, 'kekka-' + NA + '-' + stamp);
  fs.writeFileSync(base + '.tsv', tsv); fs.writeFileSync(base + '.md', md);
  console.log(tsv); console.log(md); console.log('書いた：' + path.basename(base) + '.tsv / .md');
  process.exit(warui ? 1 : 0);
})();
