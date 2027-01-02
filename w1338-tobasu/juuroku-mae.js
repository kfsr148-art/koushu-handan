#!/usr/bin/env node
// juuroku-mae.js — 紙 w1338-tobasu-wake-5（枠 1338 の分け 5）：直す前の写し mae.ps1 を 16 本同時に起こし、
//   順待ちの紙（「分け N が済んでから」）を混ぜた列で、手ぶらと二重取りを数える試しの台本。
//   手本は w1326-juurokunin/juurokunin.js（人数 16＝一代目 4・二代目 12、回数 2 は固定。juurokunin.js 自体は触らない）。
//
//   本物に触らない形（mae.ps1 の作り値の口を全部使う）：
//     - 列と紙：-FakeBranch <写しの枝>（gh を呼ばない）。同じ所を KAKARI_STORE にする（kakari.js も gh を呼ばない）。
//     - 係：-Root <写しの Root>。中の kakari.js は ~/.claude/kakari.js の写し（sumi-akashi.js・jou.js・kimari-yomu.js・
//       push-mine.ps1・tebanasu.js・kami-in.js・kami-matsu.js・nidaime-iki.ps1・role.ps1 は置かない）。
//     - claude：-FakeClaude <写しの ps1>（少し待って「MARK: OWARI」で終わる答えを出すだけ）。本物の claude.exe は起こさない。
//     - gh：NIDAIME_FAKE_GH（いつも exit 1 の ps1）。枝の口が FakeBranch でも、残りの gh の口を塞ぐ。
//     - git：NIDAIME_SGB_CLONE・KAKARI_REPO を写しの空の所にし、KAKARI_NOFETCH=1。
//     - 片付け（Make-Room）：NIDAIME_FAKE_PROCS（空の一覧）で、どの process も止めない。
//     - 名前の mutex：NIDAIME_MUTEX を回ごとの名にして、本物の NidaimeShigotoBook と交わらない。
//     - KAKARI_HOME・KAKARI_SAIYUSEN_DIR・KAKARI_JIBUN_DIR・AKASHI_DIR も写しの家にする（kakari.js の既定の道が本物の ~/.claude を指さない）。
//       USERPROFILE は替えない（替えると PowerShell が組の控えを作り直して一本 9 秒かかる）。mae.ps1 で USERPROFILE を使う道は
//       -Root・-FakeClaude・NIDAIME_SGB_CLONE・NIDAIME_SGB_BASE で全部写しへ向けてある（残りは Hide-Private の読みだけ）。
//     - 一代目は作業場（sagyouba.ps1）が無いと走らないので、写しの Root に形だけの sagyouba.ps1（git を呼ばない）と
//       hataraki-dai.ps1（dai=ichidai）を置く。二代目の Root は hataraki-dai.ps1 無し（既定＝nidaime）。
//   使い方：node juuroku-mae.js --kai 1|2 [--oki <写しを置く所>]   （一回ずつ回す。前面 30 秒に収めるため）
//     一回は 25 秒で打ち切る（この台本が起こした子だけを止める）。結果は <oki>/kekka.tsv に一行足し、kai-<N>/matome.json に書く。
//   手ぶら＝取れる紙が列にあったのに、何も取らずに帰った本数（帰った刻の列で数える）。
//   二重取り＝同じ紙を二本以上が取った回数（一枚につき 取った本数−1）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const NIN = Object.freeze({ ichidai: 4, nidaime: 12 });
const KIRU_MS = 25000;
const HERE = __dirname, MAE = path.join(HERE, 'mae.ps1');
const KAKARI_MOTO = path.join(os.homedir(), '.claude', 'kakari.js');

const argv = process.argv.slice(2), opt = {};
for (let i = 0; i < argv.length; i += 2) {
  if (!['--kai', '--oki'].includes(argv[i]) || argv[i + 1] == null) { console.error('use: node juuroku-mae.js --kai 1|2 [--oki <dir>]'); process.exit(2); }
  opt[argv[i].slice(2)] = argv[i + 1];
}
const KAI = Number(opt.kai);
if (![1, 2].includes(KAI)) { console.error('断る：--kai は 1 か 2'); process.exit(2); }
const OKI = path.resolve(opt.oki || path.join(os.tmpdir(), 'juuroku-mae'));
const D = path.join(OKI, 'kai-' + KAI);
if (fs.existsSync(D)) { console.error('断る：' + D + ' がもう在る（消さない決めなので、別の --oki で回す）'); process.exit(2); }
if (!fs.existsSync(KAKARI_MOTO)) { console.error('断る：kakari.js が無い'); process.exit(2); }

// ---- 写しを作る
const EDA = path.join(D, 'eda'), IE = path.join(D, 'ie'), KARA = path.join(D, 'kara'), FAKE = path.join(D, 'fake');
for (const d of ['shigoto', 'kekka', 'narabi', 'temachi', 'iki']) fs.mkdirSync(path.join(EDA, d), { recursive: true });
for (const d of [path.join(IE, '.claude'), KARA, FAKE, path.join(D, 'saiyu'), path.join(D, 'sgb')]) fs.mkdirSync(d, { recursive: true });
const ROOT = { nidaime: path.join(D, 'root-ni'), ichidai: path.join(D, 'root-ichi') };
for (const r of Object.values(ROOT)) { fs.mkdirSync(path.join(r, 'iki'), { recursive: true }); fs.copyFileSync(KAKARI_MOTO, path.join(r, 'kakari.js')); }
fs.writeFileSync(path.join(FAKE, 'gh.ps1'), "[Console]::Error.WriteLine('fake gh: never calls GitHub'); exit 1\r\n");
fs.writeFileSync(path.join(FAKE, 'claude.ps1'), "$r = Get-Random -Minimum 300 -Maximum 900; Start-Sleep -Milliseconds $r\r\n[Console]::Out.Write(\"fake answer`n`nMARK: OWARI`n\"); exit 0\r\n");
fs.writeFileSync(path.join(FAKE, 'procs.json'), '[]');
// 一代目の形だけの台と作業場（git を呼ばない）
fs.writeFileSync(path.join(ROOT.ichidai, 'hataraki-dai.ps1'),
  "function Get-HatarakiDai([string]$Root) { return @{ dai = 'ichidai'; daiNo = 1; machine = 'first'; n = 4; yukaMB = 1500; sgbBase = '" + path.join(D, 'sgb').replace(/\\/g, '/') + "'; edaMae = 'ichidai/w'; ikiOki = 'iki-ichidai'; yotei = 'ClaudeIchidai'; kotoba = 'proof run (juuroku-mae.js)'; from = 'juuroku-mae.js' } }\r\n");
fs.writeFileSync(path.join(ROOT.ichidai, 'sagyouba.ps1'),
  "function Get-Sagyouba { param($Clone, $Base, $N) $d = Join-Path $Base ('s' + $PID); New-Item -ItemType Directory -Force -Path $d | Out-Null; return @{ Ok = $true; Dir = $d; Seen = @(); Why = '' } }\r\n" +
  "function Start-SagyoubaEda($g, $pick, $clone) { return @{ Ok = $true; Branch = 'proof'; Head = 'proof' } }\r\n" +
  "function Exit-Sagyouba($g) { }\r\n");

// ---- 列：順待ちを混ぜる。枠 1901 は分けた枠（紙 12 枚）。wake-2..wake-9 は「分け 1 が済んでから」（ato）、wake-1・10・11・12 は待たない。
//      枠 1902..1921 は一枚ずつの紙（20 枚・待たない）。取れる紙は初めに 24 枚、16 本より多い。
const T0 = Math.floor(Date.now() / 1000);
const text = (n, jun) => '# paper ' + n + '\n\n量：1分\n元：する事 1\n\n1. read the notes and write a report\n' + (jun ? '\n## 順\n- 分け 1 が済んでから\n' : '');
const items = []; let seq = 0;
const wk = []; const ato = {};
for (let k = 1; k <= 12; k++) { const n = 'w1901-kami-wake-' + k + '.md'; wk.push(n); const jun = k >= 2 && k <= 9; fs.writeFileSync(path.join(EDA, 'shigoto', n), text(n, jun)); if (jun) ato[n] = ['w1901-kami-wake-1.md']; }
seq++; items.push({ waku: '1901', tier: 0, sys: 0, seq, at: T0 - 600 + seq, taken: null, sumi: null, bubun: [], kami: wk.slice(), kamiSumi: ['w1901-kami.md'], hashiru: [], ato,
  wake: { by: 'ichidai', at: T0 - 300, kami: wk.slice(), moto: ['w1901-kami.md'] }, wakeKai: [{ by: 'ichidai', at: T0 - 300, shu: 'toru', kami: wk.slice(), moto: ['w1901-kami.md'] }] });
for (let i = 0; i < 20; i++) {
  const w = String(1902 + i), n = 'w' + w + '-a.md'; fs.writeFileSync(path.join(EDA, 'shigoto', n), text(n, false));
  seq++; items.push({ waku: w, tier: 0, sys: 0, seq, at: T0 - 600 + seq, taken: null, sumi: null, bubun: [], kami: [n] });
}
fs.writeFileSync(path.join(EDA, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq, saisaki: null, items, iki: { ichidai: { at: T0 }, nidaime: { at: T0 } } }, null, 1));
const KAMI_ALL = wk.concat(items.slice(1).map(x => x.kami[0]));

const envOf = (who) => Object.assign({}, process.env, {
  KAKARI_STORE: EDA, KAKARI_HOME: IE, KAKARI_SAIYUSEN_DIR: path.join(D, 'saiyu'), KAKARI_FREE_MB: '4000', KAKARI_IKI_MAI_S: '',
  KAKARI_NOW: '', KAKARI_REPO: KARA, KAKARI_NOFETCH: '1', KAKARI_JIBUN_DIR: path.join(D, 'saiyu'), AKASHI_DIR: path.join(D, 'saiyu'),
  NIDAIME_FAKE_GH: path.join(FAKE, 'gh.ps1'), NIDAIME_FAKE_PROCS: path.join(FAKE, 'procs.json'), NIDAIME_FAKE_FREE_MB: '8000',
  NIDAIME_FAKE_BOOT: new Date(Date.now() - 3600e3).toISOString(), NIDAIME_FAKE_SESSION: '1', NIDAIME_MUTEX: 'JuurokuMae' + KAI + who + process.pid,
  NIDAIME_SGB_CLONE: KARA, NIDAIME_SGB_BASE: path.join(D, 'sgb'), NIDAIME_NET_HOST: 'localhost',
  NIDAIME_FAKE_KAMIIN: path.join(FAKE, 'gh.ps1'), NIDAIME_FAKE_KAMIMATSU: path.join(FAKE, 'gh.ps1'), NIDAIME_FAKE_TEBANASU: path.join(FAKE, 'gh.ps1')
});
const args = (who, slot) => ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', MAE, '-Slot', String(slot), '-Root', ROOT[who], '-FakeBranch', EDA,
  '-FakeClaude', path.join(FAKE, 'claude.ps1'), '-SkipRole', '-RunMaxSec', '120', '-MinLeftSec', '1', '-TailSec', '1', '-TimeoutSec', '20', '-StallSec', '15',
  '-GhSec', '10', '-CutSec', '5', '-MemWaitSec', '0'];

// 今、取れる紙（済んでいない・走っていない・前の紙が済んでいる・kekka が無い）
function toreru() {
  let d; for (let i = 0; i < 20; i++) { try { d = JSON.parse(fs.readFileSync(path.join(EDA, 'narabi', 'narabi.json'), 'utf8')); break; } catch (e) { cp.spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},15)']); } }
  if (!d) return null;
  const kk = new Set(fs.readdirSync(path.join(EDA, 'kekka'))), o = [];
  for (const n of KAMI_ALL) {
    if (kk.has(n)) continue;
    const x = d.items.find(y => (y.kami || []).includes(n)); if (!x || x.sumi || x.temachi) continue;
    if ((x.kamiSumi || []).includes(n) || (x.hashiru || []).some(h => h.kami === n)) continue;
    if (!x.wake && x.taken) continue;
    if (((x.ato || {})[n] || []).some(m => !(x.kamiSumi || []).includes(m))) continue;
    o.push(n);
  }
  return o;
}

(async () => {
  const t0 = Date.now(), kids = [], hito = [];
  const tr0 = toreru();
  for (const who of ['ichidai', 'nidaime']) for (let s = 1; s <= NIN[who]; s++) kids.push(new Promise(done => {
    const c = cp.spawn('powershell.exe', args(who, s), { env: envOf(who), windowsHide: true, cwd: D });
    let o = ''; c.stdout.on('data', b => o += b); c.stderr.on('data', b => o += b);
    const to = setTimeout(() => { hito.push({ who, s, kirareta: true }); try { c.kill(); } catch (e) { } }, KIRU_MS);
    c.on('close', code => {
      clearTimeout(to);
      let out = ''; try { out = fs.readFileSync(path.join(ROOT[who], 'nidaime-slot-' + s + '.out'), 'utf8').trim(); } catch (e) { }
      const [outcome, held] = out.split('|');
      const tr = toreru();
      hito.push({ who, s, code, ms: Date.now() - t0, outcome: outcome || '', held: held || '', toreruAtoKaeri: tr ? tr.length : -1, toreruNa: tr ? tr.slice(0, 4) : null, o: o.slice(-300) });
      done();
    });
  }));
  await Promise.all(kids);
  const sec = (Date.now() - t0) / 1000;
  // 取った紙：両方の Root の log の「take <名>」「retake <名>」
  const takes = [];
  for (const who of Object.keys(ROOT)) {
    let lg = ''; try { lg = fs.readFileSync(path.join(ROOT[who], 'nidaime-shigoto.log'), 'utf8'); } catch (e) { }
    for (const l of lg.split(/\r?\n/)) { const m = /\[s([0-9]+)\] (?:re)?take (\S+\.md)/.exec(l); if (m) takes.push({ who, s: Number(m[1]), n: m[2] }); }
  }
  const by = {}; for (const t of takes) (by[t.n] = by[t.n] || []).push(t.who + t.s);
  const niju = Object.values(by).reduce((a, v) => a + Math.max(0, v.length - 1), 0);
  const nijuNa = Object.entries(by).filter(([, v]) => v.length > 1).map(([n, v]) => n + '(' + v.join(',') + ')');
  const kara = hito.filter(h => !h.kirareta && !takes.some(t => t.who === h.who && t.s === h.s));
  const tebura = kara.filter(h => h.toreruAtoKaeri > 0);
  const kirareta = hito.filter(h => h.kirareta).length;
  const wake = {}; for (const h of kara) wake[h.outcome || '(none)'] = (wake[h.outcome || '(none)'] || 0) + 1;
  const kk = fs.readdirSync(path.join(EDA, 'kekka')).filter(n => /\.md$/.test(n));
  const matome = { kai: KAI, toki: new Date(t0).toISOString(), sec, nin: hito.length, toreruHajime: tr0 ? tr0.length : -1, toreta: takes.length, tottaKami: Object.keys(by).length,
    tebura: tebura.length, kara: kara.length, karaWake: wake, niju, nijuNa, kirareta, kekka: kk.length, nokoriToreru: (toreru() || []).length,
    teburaNa: tebura.map(h => h.who + h.s + ' ' + h.outcome + ' 帰った時に取れる紙 ' + h.toreruAtoKaeri + ' (' + (h.toreruNa || []).join(',') + ')') };
  fs.writeFileSync(path.join(D, 'matome.json'), JSON.stringify({ matome, hito, takes }, null, 1));
  const row = [KAI, matome.toki, sec.toFixed(2), hito.length, matome.toreruHajime, takes.length, tebura.length, kara.length, niju, kirareta, kk.length, JSON.stringify(wake), nijuNa.join(' ')].join('\t');
  const tsv = path.join(OKI, 'kekka.tsv');
  if (!fs.existsSync(tsv)) fs.writeFileSync(tsv, ['kai', 'toki', 'sec', 'nin', 'toreru_hajime', 'toreta', 'tebura', 'kara', 'niju', 'kirareta', 'kekka', 'kara_wake', 'niju_na'].join('\t') + '\n');
  fs.appendFileSync(tsv, row + '\n');
  console.log(JSON.stringify(matome, null, 1));
  process.exit(0);
})();
