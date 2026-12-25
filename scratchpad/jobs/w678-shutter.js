// 枠 678：シャッターの切れを雲で作り（tools/w678-shutter-seg.js）、当てる。job.yml が回し、reports/ が cloud-out の枝へ載る。
//   子の絵は 677 の後の物：攻め＝cloud-out の reports/w676/hantei_seme_flip.gif（女の子を左右反転した物）・守り＝枠 625 の hantei_mamori.gif
//   当て：① 切れ 5 本の形（1 秒・30 コマ・240x272・H.264 baseline・AAC）② 目録（phone-gate-kit/lib/mascot.js の Live）で、同じ答えが二度続いても毎回 閉→開→答えの絵・
//   二つの口から同じ判定が 3 秒以内に重ねて来ても一度だけ・目録が指す切れが全部ある ③ 画素：閉の頭は前の絵・閉の終わりは金属に白い字・開の頭は金属・開の終わりは答えの絵（seme-0.ts の頭と近い）
//   ④ 並べた画 reports/w678/compare.png（閉・開の切れから 0・8・16・29 コマ目）
// （同じ走りで反転を作り直した時も、ここで作り直す）
'use strict';
const cp = require('child_process'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'reports', 'w678'), SEG = path.join(ROOT, 'reports', 'w678-seg');
fs.mkdirSync(OUT, { recursive: true });
function sh(cmd, args, o) { const r = cp.spawnSync(cmd, args, Object.assign({ maxBuffer: 1 << 28, timeout: 180000, killSignal: 'SIGKILL' }, o || {})); if (r.error || r.status) throw new Error((r.error ? String(r.error) + ' ' : '') + cmd + ' ' + args.join(' ') + '\n' + (r.stderr || '').toString().slice(0, 2000)); return r.stdout; }
const checks = []; const check = (ok, m) => checks.push((ok ? 'PASS ' : 'FAIL ') + m);
const stamp = new Date(Date.now() + 9 * 3600e3).toISOString().replace(/[-:T]/g, '').slice(0, 14);
function finish() {
  const fail = checks.filter(c => c.startsWith('FAIL')).length;
  const md = ['# w678 判定のたびに挟む 2 秒のシャッター（678）と、9 秒後に閉めて「準備中」で止める（679）', '', '結果：' + (fail ? 'FAIL ' + fail : 'PASS'), '',
    '- 切れ：reports/w678-seg/（shut-from-seme・shut-from-mamori・shut-from-junbi・open-seme・open-mamori・rest-from-seme・rest-from-mamori・junbi の .ts）',
    '- 並べた画：reports/w678/compare.png（行＝判定中へ閉める（攻めの子から）・開（攻め）・開（守り）・準備中へ閉める（攻めの子から）・準備中・準備中から判定中／列＝0・8・16・29 コマ目）', '', ...checks, ''].join('\n');
  fs.writeFileSync(path.join(ROOT, 'reports', `w678-${stamp.slice(0, 8)}-${stamp.slice(8)}.md`), md);
  console.log(md); process.exit(fail ? 1 : 0);
}
try { sh('ffmpeg', ['-version']); } catch (e) { cp.execSync('sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg', { stdio: 'inherit' }); }

// 子の絵を取ってくる
const SEME = path.join(OUT, '.seme.gif'), MAM = path.join(OUT, '.mamori.gif');
try {
  const here = path.join(ROOT, 'reports', 'w676', 'hantei_seme_flip.gif');   // 同じ走りで w676-flip.js が先に作った物があればそれ（cloud-out へ載るのは走りの終わり）
  if (fs.existsSync(here)) fs.copyFileSync(here, SEME);
  else { sh('git', ['fetch', '-q', '--depth', '1', 'origin', 'cloud-out'], { cwd: ROOT }); fs.writeFileSync(SEME, sh('git', ['show', 'FETCH_HEAD:reports/w676/hantei_seme_flip.gif'], { cwd: ROOT })); }
  check(true, '攻めの子は 677 の後の物（cloud-out の reports/w676/hantei_seme_flip.gif・' + fs.statSync(SEME).size + ' バイト）');
} catch (e) { check(false, '677 の後の攻めの GIF が cloud-out に無い：' + String(e.message).split('\n')[0]); finish(); }
try { sh('git', ['cat-file', '-e', '0c42567b8339810b40bdc881d042493b208d814b^{commit}'], { cwd: ROOT }); } catch (e) { sh('git', ['fetch', '-q', '--depth', '1', 'origin', '0c42567b8339810b40bdc881d042493b208d814b'], { cwd: ROOT }); }
fs.writeFileSync(MAM, sh('git', ['show', '0c42567b8:scratchpad/w625-src/hantei_mamori.gif'], { cwd: ROOT }));

const r = cp.spawnSync('node', ['tools/w678-shutter-seg.js', '--seme', SEME, '--mamori', MAM, '--out', SEG], { cwd: ROOT, stdio: 'inherit', timeout: 600000, killSignal: 'SIGKILL' });
check(r.status === 0, 'tools/w678-shutter-seg.js で切れを作った（終了コード ' + r.status + '）');
const NAMES = ['shut-from-seme', 'shut-from-mamori', 'shut-from-junbi', 'open-seme', 'open-mamori', 'rest-from-seme', 'rest-from-mamori', 'junbi'];
// ① 形
NAMES.forEach(n => {
  const f = path.join(SEG, n + '.ts');
  if (!fs.existsSync(f)) return check(false, n + '.ts が無い');
  try {
    const j = JSON.parse(sh('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'format=duration:stream=codec_type,codec_name,profile,width,height,nb_read_frames', '-of', 'json', f]).toString());
    const v = j.streams.find(s => s.codec_type === 'video'), au = j.streams.find(s => s.codec_type === 'audio');
    const ok = v && v.codec_name === 'h264' && /Baseline/i.test(v.profile) && v.width === 240 && v.height === 272 && +v.nb_read_frames === 30 && au && au.codec_name === 'aac' && Math.abs(parseFloat(j.format.duration) - 1) < 0.1;
    check(ok, `${n}.ts：${fs.statSync(f).size} バイト・${v ? v.codec_name + ' ' + v.profile + ' ' + v.width + 'x' + v.height + ' ' + v.nb_read_frames + 'コマ' : '絵なし'}・${au ? au.codec_name : '音なし'}・${j.format.duration} 秒`);
  } catch (e) { check(false, n + '.ts の ffprobe 失敗'); }
});
// ② 目録
const M = require(path.join(ROOT, 'phone-gate-kit', 'lib', 'mascot.js'));
{
  let t = 1e9; const L = new M.Live({ now: () => t });
  const tail = () => L.playlist(t).split('\n').filter(l => /\.ts\?n=/.test(l)).map(l => l.split('?')[0]).pop();
  const run = (v, k) => { L.setState(M.verdictToState(v), t); const s = []; for (let i = 0; i < k; i++) { t += 1000; s.push(tail()); } return s; };
  const first = L.playlist(t).split('\n').filter(l => /\.ts\?n=/.test(l)).map(l => l.split('?')[0]);
  check(first.length > 0 && first.every(n => n === 'junbi.ts'), '679：開いた直後（まだ判定が無い）は閉じた「準備中」：' + first.join(' '));
  const flow = ['shut-from-junbi.ts', 'open-seme.ts', 'seme-0.ts', 'seme-1.ts', 'seme-2.ts', 'seme-0.ts', 'seme-1.ts', 'seme-2.ts', 'seme-0.ts', 'seme-1.ts', 'seme-2.ts', 'rest-from-seme.ts', 'junbi.ts', 'junbi.ts', 'junbi.ts'];
  const a1 = run('attack', 15), a2 = run('attack', 15);
  check(a1.join(' ') === flow.join(' '), '一度目の攻め：判定中→開く→答えの子 3 秒×3（9 秒）→準備中へ閉める→準備中で止まる：' + a1.join(' → '));
  check(a2.join(' ') === flow.join(' '), '攻めの次も攻め（同じ答え）でも毎回同じ流れ：' + a2.join(' → '));
  const d1 = run('defend', 4), a3 = run('attack', 3);
  check(d1[0] === 'shut-from-junbi.ts' && d1[1] === 'open-mamori.ts' && d1[2] === 'mamori-0.ts', '準備中から守り：' + d1.join(' → '));
  check(a3[0] === 'shut-from-mamori.ts' && a3[1] === 'open-seme.ts' && a3[2] === 'seme-0.ts', '守りの 9 秒の途中で攻め：守りの子の上に閉まって判定中→攻め：' + a3.join(' → '));
  t += 20000; tail();
  // 二つの口（/advice と /mascot/pic）から同じ判定が 0.8 秒差で来た時
  L.setState('mamori', t); const s0 = []; t += 800; L.setState('mamori', t); for (let i = 0; i < 4; i++) { t += 1000; s0.push(tail()); }
  check(s0.filter(n => /^shut-/.test(n)).length === 1 && s0.filter(n => /^open-/.test(n)).length === 1, '同じ判定が二つの口から 0.8 秒差で来ても挟むのは一度：' + s0.join(' → '));
  const all = new Set(); let tt = t; for (let i = 0; i < 6; i++) { L.setState(['seme', 'mamori', 'seme', 'seme', 'mamori', 'mamori'][i], tt); for (let k = 0; k < (i % 2 ? 4 : 14); k++) { tt += 1000; t = tt; L.playlist(t).split('\n').filter(l => /\.ts\?n=/.test(l)).forEach(l => all.add(l.split('?')[0])); } }
  const ours = [...all].filter(n => !/^(seme|mamori)-[0-2]\.ts$/.test(n));
  const miss = ours.filter(n => !fs.existsSync(path.join(SEG, n)));
  check(miss.length === 0 && [...all].every(n => M.SEG_RE.test(n)) && ![...all].some(n => /^matsu-/.test(n)), '目録が指す新しい切れは全部作ってあり、受け口の道（SEG_RE）が通す・待つ絵（matsu）は載らない：' + ours.sort().join('・') + (miss.length ? '／無い：' + miss.join('・') : ''));
}
// ③ 画素
function frameRGB(f, n) { return sh('ffmpeg', ['-v', 'error', '-i', f, '-vf', `select=eq(n\\,${n})`, '-vsync', '0', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']); }
function stats(buf, x0, y0, w, h) { let metal = 0, white = 0, n = 0, sum = [0, 0, 0]; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const k = (y * 240 + x) * 3, r = buf[k], g = buf[k + 1], b = buf[k + 2]; n++; sum[0] += r; sum[1] += g; sum[2] += b; if (Math.abs(r - 0x8d) < 26 && Math.abs(g - 0x93) < 26 && Math.abs(b - 0x9b) < 26 && Math.max(r, g, b) - Math.min(r, g, b) < 30) metal++; if (r > 225 && g > 225 && b > 225) white++; } return { metal: metal / n, white: white / n }; }
function diff(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; }
try {
  const P = n => path.join(SEG, n + '.ts');
  const c0 = frameRGB(P('shut-from-seme'), 0), c29 = frameRGB(P('shut-from-seme'), 29), o0 = frameRGB(P('open-seme'), 0), o29 = frameRGB(P('open-seme'), 29), m29 = frameRGB(P('open-mamori'), 29);
  const sc0 = stats(c0, 100, 20, 40, 232), sc29 = stats(c29, 10, 10, 220, 252), so0 = stats(o0, 10, 10, 220, 252), so29 = stats(o29, 100, 20, 40, 232);
  check(sc0.metal < 0.5, `閉の頭（0 コマ目）は真ん中がまだ前の絵（金属の割合 ${(sc0.metal * 100).toFixed(0)}%）`);
  check(sc29.metal > 0.5 && stats(c29, 20, 100, 200, 72).white > 0.04, `閉の終わり（29 コマ目）は金属で覆われ（${(sc29.metal * 100).toFixed(0)}%）、真ん中に白い字（${(stats(c29, 20, 100, 200, 72).white * 100).toFixed(1)}%）`);
  check(so0.metal > 0.5, `開の頭（0 コマ目）は閉じたシャッター（金属 ${(so0.metal * 100).toFixed(0)}%）`);
  check(so29.metal < 0.5, `開の終わり（29 コマ目）は真ん中が答えの子（金属 ${(so29.metal * 100).toFixed(0)}%）`);
  check(diff(o29, m29) > 10, `開の終わりは攻めと守りで別の子（平均の差 ${diff(o29, m29).toFixed(1)}）`);
  const r0 = frameRGB(P('rest-from-seme'), 0), r29 = frameRGB(P('rest-from-seme'), 29), j0 = frameRGB(P('junbi'), 0), j29 = frameRGB(P('junbi'), 29), h0 = frameRGB(P('shut-from-junbi'), 0);
  check(stats(r0, 100, 20, 40, 232).metal < 0.5 && stats(r29, 10, 10, 220, 252).metal > 0.5 && stats(r29, 20, 100, 200, 72).white > 0.04, `準備中へ閉める（rest-from-seme）：頭は子・終わりは金属に白い字`);
  check(stats(j0, 10, 10, 220, 252).metal > 0.5 && diff(j0, j29) < 2 && stats(j0, 20, 100, 200, 72).white > 0.04, `準備中（junbi）：閉じたまま動かず白い字（頭と終わりの差 ${diff(j0, j29).toFixed(2)}）`);
  check(diff(j0, c29) > 1, `「準備中」と「判定中」は別の字（閉じた一枚どうしの差 ${diff(j0, c29).toFixed(2)}）`);
  // 枠 683：準備中の貼り紙（字の下・二行）
  const cream = (buf, x0, y0, w, h) => { let n = 0, c = 0, dark = 0; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const k = (y * 240 + x) * 3, r = buf[k], g = buf[k + 1], b = buf[k + 2]; n++; if (r > 215 && g > 205 && b > 180 && r - b > 12) c++; if (r < 90 && g < 90 && b < 90) dark++; } return { c: c / n, dark: dark / n }; };
  const pap = cream(j0, 22, 190, 196, 46), gap = cream(j0, 22, 172, 196, 12), hantei = cream(c29, 22, 190, 196, 46);
  check(pap.c > 0.5 && pap.dark > 0.03, `683：準備中の下に貼り紙（紙の色 ${(pap.c * 100).toFixed(0)}%・字の黒 ${(pap.dark * 100).toFixed(1)}%）`);
  check(gap.c < 0.05 && stats(j0, 20, 100, 200, 72).white > 0.04, `683：貼り紙は準備中の字と重ならない（字と紙の間の紙の色 ${(gap.c * 100).toFixed(1)}%・準備中の白い字はそのまま）`);
  check(hantei.c < 0.05, `683：判定中の一枚には貼り紙が無い（紙の色 ${(hantei.c * 100).toFixed(1)}%）`);
  check(diff(r29, j0) < 3, `683：準備中へ閉め切った所（rest-from-seme の終わり）も同じ貼り紙の一枚（差 ${diff(r29, j0).toFixed(2)}）`);
  check(diff(h0, c29) < 3, `閉じた所から判定中（shut-from-junbi）は、閉め切った判定中と同じ一枚（差 ${diff(h0, c29).toFixed(2)}）`);
} catch (e) { check(false, '画素の当てに失敗：' + String(e.message).split('\n')[0]); }
// ④ 並べた画
try {
  const rows = [['shut-from-seme', '判定中へ閉める（攻めの子から）'], ['open-seme', '開（攻め）'], ['open-mamori', '開（守り）'], ['rest-from-seme', '準備中へ閉める（攻めの子から）'], ['junbi', '準備中'], ['shut-from-junbi', '準備中から判定中']];
  const pngs = [];
  rows.forEach(([n], ri) => [0, 8, 16, 29].forEach((k, ci) => { const p = path.join(OUT, `.g${ri}${ci}.png`); sh('ffmpeg', ['-y', '-v', 'error', '-i', path.join(SEG, n + '.ts'), '-vf', `select=eq(n\\,${k}),pad=iw+8:ih+8:4:4:color=0x444444`, '-vsync', '0', '-frames:v', '1', p]); pngs.push(p); }));
  const inputs = pngs.flatMap(p => ['-i', p]);
  const layout = pngs.map((_, i) => `${(i % 4) * 248}_${Math.floor(i / 4) * 280}`).join('|');
  sh('ffmpeg', ['-y', '-v', 'error', ...inputs, '-filter_complex', pngs.map((_, i) => `[${i}:v]`).join('') + `xstack=inputs=${pngs.length}:layout=${layout}`, path.join(OUT, 'compare.png')]);
  pngs.forEach(p => fs.unlinkSync(p));
  check(fs.existsSync(path.join(OUT, 'compare.png')), '並べた画を作った');
} catch (e) { check(false, '並べた画に失敗：' + String(e.message).split('\n')[0]); }
[SEME, MAM].forEach(f => { try { fs.unlinkSync(f); } catch (e) { } });
finish();
