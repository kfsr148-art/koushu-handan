#!/usr/bin/env node
// tameshi-1259.js（紙 1259 する事 3）：写しの家だけで、手放し（tebanasu.js）を早回しで測る。本物の ~/.claude・GitHub・ntfy には触らない。
//   置き場は全部 os.tmpdir() の下の捨ての家（列＝KAKARI_STORE・紙の印＝KAMI_IN_STORE・触の印＝KAMI_MATSU_STORE・帳＝TEBANASU_ROOT）。
//   台本は写し：<家>/bin に ato/tebanasu.js と、~/.claude の kakari.js・kami-in.js・kami-matsu.js の写しを置いて走らせる。
//   使い方：node tameshi-1259.js <ato の道> <kakari.js などの在る道> <結果の tsv> [<部>]（部を名指しすると、その部だけ回して tsv に足す）
//   測る物：
//     早回し（分 0〜120・一分ごとに溜めが tebanasu.js を呼ぶ形）
//       S  ：0 分に紙を取り、止まったまま。30 分で再起動（立ち上がり 31 分）→ 手放し 1 回・30/60/120 分の列の印
//       K  ：S と同じで、45 分にもう一台（ichidai）が列から取る → 取られたのは 1 回
//       N  ：再起動しない → 手放し 0 回（動いている間は手放さない）
//       R2 ：30 分と 90 分に再起動・40 分に同じ台が取り直す → 立ち上がりごとに 1 回（計 2 回）
//     12 人同時（二回）：同じ立ち上がりで 12 本の tebanasu.js を同時に → 手放したのは 1 本・列の手放し行は持っていた数だけ
//     一度だけ取られる（二回）：手放した後に 12 本（6 本 ichidai・6 本 nidaime）が同時に toru-na → 取った行は 1
//     中身：帳から外れた・'#soto' も外れた・済んだ紙は残る・控えは移っただけ（数が同じ）・窓の台帳が移り job-sync show が空で読める
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const [ATO, SRC, OUTF, PART] = process.argv.slice(2);   // PART：S120|K120|N120|R2|naka|doji（一つずつ回す・前面の一手を30秒の内に）
const want = k => !PART || PART === k;
if (!ATO || !SRC || !OUTF) { console.error('use: node tameshi-1259.js <ato> <src> <out.tsv>'); process.exit(2); }
const T0 = 1798760000;   // 作り値の「0 分」
const rows = [['ba', 'nani', 'deta', 'hazu', 'goukaku']];
const rec = (ba, nani, deta, hazu) => { const ok = String(deta) === String(hazu); rows.push([ba, nani, deta, hazu, ok ? 'ok' : 'NG']); return ok; };

function newHome(tag) {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'w1259-' + tag + '-'));
  const bin = path.join(h, 'bin'); fs.mkdirSync(bin);
  fs.copyFileSync(path.join(ATO, 'tebanasu.js'), path.join(bin, 'tebanasu.js'));
  for (const f of ['kakari.js', 'kami-in.js', 'kami-matsu.js']) fs.copyFileSync(path.join(SRC, f), path.join(bin, f));
  const root = path.join(h, 'root'), ks = path.join(h, 'kakari'), ki = path.join(h, 'kamiin'), km = path.join(h, 'kamimatsu');
  for (const d of [root, ks, ki, km, path.join(ks, 'narabi'), path.join(ks, 'shigoto'), path.join(ki, 'narabi', 'kami-in')]) fs.mkdirSync(d, { recursive: true });
  return { h, bin, root, ks, ki, km };
}
function seed(H, who) {
  const items = [
    { waku: '9001', tier: 2, sys: 0, seq: 1, at: T0, taken: { by: who, at: T0 }, sumi: null, bubun: [], kami: ['w9001-a.md'], hashiru: [{ kami: 'w9001-a.md', by: who, at: T0 }] },
    { waku: '9002', tier: 0, sys: 0, seq: 2, at: T0, taken: { by: 'ichidai', at: T0 }, sumi: null, bubun: [], kami: ['w9002-b.md'] },
    { waku: '9003', tier: 0, sys: 0, seq: 3, at: T0, taken: { by: who, at: T0 }, sumi: { at: T0 }, bubun: [], kami: ['w9003-c.md'] },
  ];
  fs.writeFileSync(path.join(H.ks, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq: 3, saisaki: null, items, iki: { [who]: { at: T0 } } }, null, 1) + '\n');
  fs.writeFileSync(path.join(H.ks, 'narabi', 'kakari.json'), JSON.stringify({ v: 1, files: { 'tools/a.js': { by: who, waku: '9001', at: T0, until: T0 + 99999 } } }, null, 1) + '\n');
  fs.writeFileSync(path.join(H.ks, 'shigoto', 'w9001-a.md'), '- 触：tools/a.js\n\n# 紙 9001\n');
  fs.writeFileSync(path.join(H.ks, 'shigoto', 'x-nashi.md'), '# 枠の無い紙\n');
  fs.writeFileSync(path.join(H.ki, 'narabi', 'kami-in', 'x-nashi.md.json'), JSON.stringify({ v: 1, kami: 'x-nashi.md', dai: who, at: T0, kire: 5400 }) + '\n');
  fs.writeFileSync(path.join(H.root, 'nidaime-done.txt'), 'w9001-a.md\r\nx-nashi.md\r\nw9003-c.md\r\nw8000-old.md\r\n');
  fs.writeFileSync(path.join(H.root, 'nidaime-retry.txt'), '#soto w9001-a.md\r\nw8000-old.md\r\n');
  fs.writeFileSync(path.join(H.root, 'nidaime-fin.txt'), 'w9003-c.md\r\n');
  fs.writeFileSync(path.join(H.root, 'nidaime-list-kekka.txt'), 'w8000-old.md\r\n');
  for (const n of ['w9001-a', 'x-nashi']) { const d = path.join(H.root, 'nidaime-jobs', n); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'out.txt'), 'half'); fs.writeFileSync(path.join(d, 'err.txt'), ''); fs.writeFileSync(path.join(d, 'prompt.txt'), 'p'); }
  fs.writeFileSync(path.join(H.root, 'job-steps.txt'), '仕事: 枠 9001：ためし\n枠: 2027-01-01 07:00:00\n[x] 段一\n[x] 段二\n[x] 段三\n[ ] 段四\n[ ] 札\n');
  fs.writeFileSync(path.join(H.root, 'work-note.txt'), '段: 3/5\n待ち: なし\n');
  fs.mkdirSync(path.join(H.root, 'job-steps'), { recursive: true });
  fs.writeFileSync(path.join(H.root, 'job-steps', '20270101-070000-9001.txt'), '仕事: 枠 9001：ためし\n枠: 2027-01-01 07:00:00\n[x] 段一\n[x] 段二\n[x] 段三\n[ ] 段四\n[ ] 札\n');
  fs.writeFileSync(path.join(H.root, 'job-steps', '20261231-010000-9000.txt'), '仕事: 枠 9000：別の枠\n枠: 2026-12-31 01:00:00\n[x] 済\n');
}
function envOf(H, who, nowS, bootS) {
  return Object.assign({}, process.env, { TEBANASU_ROOT: H.root, TEBANASU_NOW: String(nowS), TEBANASU_BOOT: String(bootS), KAKARI_STORE: H.ks, KAKARI_ME: who, KAKARI_NOW: String(nowS), KAKARI_FREE_MB: '4000', KAMI_IN_STORE: H.ki, KAMI_IN_NOW: String(nowS), KAMI_MATSU_STORE: H.km, KAMI_MATSU_NOW: String(nowS), KAKARI_SAIYUSEN_DIR: H.root });
}
const run = (H, js, args, env) => { const r = cp.spawnSync(process.execPath, [path.join(H.bin, js)].concat(args), { encoding: 'utf8', timeout: 60000, env }); let j = null; try { j = JSON.parse(String(r.stdout).trim().split(/\r?\n/).pop()); } catch (e) { } return { code: r.status, j, out: r.stdout, err: r.stderr }; };
// 早回しは一分ごとの呼びを同じ node の中で（require した tebanasu.js の main を直に・子を起こすと一分 0.25 秒かかり前面の30秒に入らない）。
//   字は同じ tebanasu.js。作り値は process.env に置いてから呼ぶ（main は呼ぶたびに env を読む）。
const inproc = (H, env, args) => { for (const k of Object.keys(env)) if (/^(TEBANASU_|KAKARI_|KAMI_)/.test(k)) process.env[k] = env[k]; const T = require(path.join(H.bin, 'tebanasu.js')); const r = T.main(args || []); return { code: r.code, j: r.o }; };
const narabi = H => JSON.parse(fs.readFileSync(path.join(H.ks, 'narabi', 'narabi.json'), 'utf8'));
const item = (H, w) => narabi(H).items.find(x => x.waku === w);
const nKiroku = (H, ji, w) => (narabi(H).kiroku || []).filter(k => k.ji === ji && (!w || k.waku === w)).length;
const shirushi = x => x.sumi ? 'sumi' : x.taken ? x.taken.by : 'retsu';
function countFiles(d) { let n = 0; try { for (const e of fs.readdirSync(d, { withFileTypes: true })) n += e.isDirectory() ? countFiles(path.join(d, e.name)) : 1; } catch (e) { } return n; }

// ---- 早回し ----
function hayamawashi(ba, reboots, takes) {
  const H = newHome(ba), who = 'nidaime'; seed(H, who);
  let boot = T0 - 3600;
  inproc(H, envOf(H, who, T0, boot), ['--ima-wa-sumi']);   // 入れた時：今の立ち上がりは手放さない
  const at = {};
  for (let m = 0; m <= 120; m++) {
    const now = T0 + m * 60;
    if (reboots.includes(m - 1)) boot = now - 20;                        // m-1 分に再起動 → m 分に立ち上がって溜めが回る
    if (takes[m]) run(H, 'kakari.js', ['toru-na', '9001', '--kami', 'w9001-a.md'], envOf(H, takes[m], now, boot));
    inproc(H, envOf(H, who, now, boot), []);
    if ([30, 31, 60, 120].includes(m)) at[m] = shirushi(item(H, '9001'));
  }
  const teb = nKiroku(H, 'tebanashi', '9001'), toru = nKiroku(H, 'toru', '9001');
  return { H, at, teb, toru };
}
let allOk = true;
if (want('S120')) { const r = hayamawashi('S120', [30], {}); allOk &= rec('S120', '手放しの回数（30分で再起動）', r.teb, 1); allOk &= rec('S120', '30分の印', r.at[30], 'nidaime'); allOk &= rec('S120', '31分（立ち上がり）の印', r.at[31], 'retsu'); allOk &= rec('S120', '1時間の印', r.at[60], 'retsu'); allOk &= rec('S120', '2時間の印', r.at[120], 'retsu'); }
if (want('K120')) { const r = hayamawashi('K120', [30], { 45: 'ichidai' }); allOk &= rec('K120', '手放しの回数', r.teb, 1); allOk &= rec('K120', '手放した後に取られた回数', r.toru, 1); allOk &= rec('K120', '1時間の印', r.at[60], 'ichidai'); allOk &= rec('K120', '2時間の印', r.at[120], 'ichidai'); }
if (want('N120')) { const r = hayamawashi('N120', [], {}); allOk &= rec('N120', '手放しの回数（再起動なし）', r.teb, 0); allOk &= rec('N120', '2時間の印', r.at[120], 'nidaime'); }
if (want('R2')) { const r = hayamawashi('R2', [30, 90], { 40: 'nidaime' }); allOk &= rec('R2', '手放しの回数（再起動2回）', r.teb, 2); allOk &= rec('R2', '1時間の印', r.at[60], 'nidaime'); allOk &= rec('R2', '2時間の印', r.at[120], 'retsu'); }

// ---- 中身（S と同じ一回の手放しの後を見る） ----
if (want('naka')) {
  const H = newHome('naka'), who = 'nidaime'; seed(H, who);
  const before = countFiles(path.join(H.root, 'nidaime-jobs')) + countFiles(path.join(H.root, 'job-steps')) + 2;
  run(H, 'tebanasu.js', ['--ima-wa-sumi'], envOf(H, who, T0, T0 - 3600));
  const r = run(H, 'tebanasu.js', [], envOf(H, who, T0 + 1860, T0 + 1840));
  allOk &= rec('naka', '終わりの数', r.code, 0);
  allOk &= rec('naka', 'done に残った', fs.readFileSync(path.join(H.root, 'nidaime-done.txt'), 'utf8').trim().split(/\r?\n/).join(','), 'w9003-c.md,w8000-old.md');
  allOk &= rec('naka', 'retry に残った', fs.readFileSync(path.join(H.root, 'nidaime-retry.txt'), 'utf8').trim().split(/\r?\n/).join(','), 'w8000-old.md');
  allOk &= rec('naka', '9001 の控えが移った先の数', countFiles(path.join(H.root, 'nidaime-jobs', 'w9001-a')) - fs.readdirSync(path.join(H.root, 'nidaime-jobs', 'w9001-a')).filter(n => !/^tebanashi-/.test(n)).length, 3);
  const after = countFiles(path.join(H.root, 'nidaime-jobs')) + countFiles(path.join(H.root, 'job-steps')) + countFiles(path.join(H.root, 'tebanashi'));
  allOk &= rec('naka', '消えた控え（前の数−（後の数−写した帳2・紙の字2））', before - (after - 4), 0);
  allOk &= rec('naka', 'job-steps.txt が在る', fs.existsSync(path.join(H.root, 'job-steps.txt')), false);
  allOk &= rec('naka', '今の枠の台帳が在る', fs.existsSync(path.join(H.root, 'job-steps', '20270101-070000-9001.txt')), false);
  allOk &= rec('naka', '別の枠の台帳は残る', fs.existsSync(path.join(H.root, 'job-steps', '20261231-010000-9000.txt')), true);
  const x1 = item(H, '9001'), x2 = item(H, '9002'), x3 = item(H, '9003');
  allOk &= rec('naka', '9001（自分の印）', shirushi(x1) + '/' + (x1.hashiru || []).length, 'retsu/0');
  allOk &= rec('naka', '9002（もう一台の印は触らない）', shirushi(x2), 'ichidai');
  allOk &= rec('naka', '9003（済みは触らない）', shirushi(x3), 'sumi');
  const kk = JSON.parse(fs.readFileSync(path.join(H.ks, 'narabi', 'kakari.json'), 'utf8')).files['tools/a.js'];
  allOk &= rec('naka', '書き物の札が外れた', !!kk.hanashita, true);
  const ki = JSON.parse(fs.readFileSync(path.join(H.ki, 'narabi', 'kami-in', 'x-nashi.md.json'), 'utf8'));
  allOk &= rec('naka', '紙の印が free', ki.free || 0, 1);
  const js = cp.spawnSync(process.execPath, [path.join(SRC, 'job-sync.js'), 'show', '--dry'], { encoding: 'utf8', timeout: 30000, env: Object.assign({}, process.env, { JS_ROOT: H.root, JS_REPO: H.h }) });
  allOk &= rec('naka', '手放した後の job-sync show の終わりの数', js.status, 0);
  const r2 = run(H, 'tebanasu.js', [], envOf(H, who, T0 + 1920, T0 + 1841));
  allOk &= rec('naka', '同じ立ち上がりの二回目', r2.j && r2.j.mae, true);
}

// ---- 12 人同時（二回）と、一度だけ取られる（二回） ----
function doji(ba) {
  const H = newHome(ba), who = 'nidaime'; seed(H, who);
  run(H, 'tebanasu.js', ['--ima-wa-sumi'], envOf(H, who, T0, T0 - 3600));
  const env = envOf(H, who, T0 + 1860, T0 + 1840), ps = [];
  for (let i = 0; i < 12; i++) ps.push(new Promise(res => { const c = cp.spawn(process.execPath, [path.join(H.bin, 'tebanasu.js')], { env }); let o = ''; c.stdout.on('data', d => o += d); c.on('close', code => res({ code, o })); }));
  return Promise.all(ps).then(rs => {
    const log = fs.readFileSync(path.join(H.root, 'tebanasu.log'), 'utf8').split(/\n/).filter(l => /\ttebanashita\t/.test(l)).length;
    rec(ba, '12本の終わりの数が全部0', rs.every(r => r.code === 0), true);
    rec(ba, '手放した本数', log, 1);
    rec(ba, '列の手放し行（持っていた枠の数）', nKiroku(H, 'tebanashi'), 1);
    const env2 = n => envOf(H, n < 6 ? 'ichidai' : 'nidaime', T0 + 1900, T0 + 1840), ts = [];
    for (let i = 0; i < 12; i++) ts.push(new Promise(res => { const c = cp.spawn(process.execPath, [path.join(H.bin, 'kakari.js'), 'toru-na', '9001', '--kami', 'w9001-a.md'], { env: env2(i) }); c.on('close', () => res()); }));
    return Promise.all(ts).then(() => {
      const after = (narabi(H).kiroku || []).filter(k => k.waku === '9001' && k.at >= T0 + 1860);
      rec(ba, '手放した後に取った行（12本同時）', after.filter(k => k.ji === 'toru').length, 1);
      rec(ba, '取った台の印', shirushi(item(H, '9001')) === 'retsu' ? 'retsu' : 'toreta', 'toreta');
    });
  });
}
(want('doji') ? doji('doji1').then(() => doji('doji2')) : Promise.resolve()).then(() => {
  const head = fs.existsSync(OUTF) && PART ? '' : rows[0].join('\t') + '\n';
  if (!PART) fs.writeFileSync(OUTF, ''); 
  fs.appendFileSync(OUTF, head + rows.slice(1).map(r => r.join('\t')).join('\n') + (rows.length > 1 ? '\n' : ''));
  const ng = rows.slice(1).filter(r => r[4] !== 'ok');
  console.log('rows ' + (rows.length - 1) + ' ok ' + (rows.length - 1 - ng.length) + ' NG ' + ng.length);
  for (const r of ng) console.log('NG ' + r.join(' | '));
  process.exit(ng.length ? 1 : 0);
});
