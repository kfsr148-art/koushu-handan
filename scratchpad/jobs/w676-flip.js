// 枠 676・677：攻めの絵（hantei_seme.gif・30 コマ）の女の子だけを全コマで左右反転し、「攻め」と「判定エンジン」の字・枠は元のまま。
// 反転した GIF から seme-0〜2.ts を作り直す（大きさ・音の筋は今の受け口と同じ：240x272・無音の AAC つき）。
// 当て：コマ数・字の側が元と同じ・女の子の箱が元の左右反転・並べた画（reports/w676/compare.png）。
// 雲の job.yml が回し、reports/ が cloud-out の枝へ載る。
'use strict';
const cp = require('child_process'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'reports', 'w676');
fs.mkdirSync(OUT, { recursive: true });
function sh(cmd, args, opts) { const r = cp.spawnSync(cmd, args, Object.assign({ maxBuffer: 1 << 28, timeout: 180000, killSignal: 'SIGKILL' }, opts || {})); if (r.error || r.status) throw new Error((r.error ? String(r.error) + ' ' : '') + cmd + ' ' + args.join(' ') + '\n' + (r.stderr || '').toString().slice(0, 2000)); return r.stdout; }
try { sh('ffmpeg', ['-version']); } catch (e) { cp.execSync('sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg', { stdio: 'inherit' }); }

// 元の GIF は枠 625 の commit にある（今の木には無い）
// （雲の取り込みは浅いので、その commit を一つだけ取ってくる）
try { sh('git', ['cat-file', '-e', '0c42567b8339810b40bdc881d042493b208d814b^{commit}'], { cwd: ROOT }); } catch (e) { sh('git', ['fetch', '-q', '--depth', '1', 'origin', '0c42567b8339810b40bdc881d042493b208d814b'], { cwd: ROOT }); }
const SRC = path.join(OUT, 'hantei_seme_orig.gif'), MAM = path.join(OUT, 'hantei_mamori.gif'), FLIP = path.join(OUT, 'hantei_seme_flip.gif');
fs.writeFileSync(SRC, sh('git', ['show', '0c42567b8:scratchpad/w625-src/hantei_seme.gif'], { cwd: ROOT }));
fs.writeFileSync(MAM, sh('git', ['show', '0c42567b8:scratchpad/w625-src/hantei_mamori.gif'], { cwd: ROOT }));

// 女の子の箱（手元で 30 コマ全部を測った：女の子は x 96〜286・y 41〜331。字は x 26〜77。
// x 79〜95 と 287〜297 は全コマで白。右下の角の枠は y 331 から x 290 より右に出るので、箱は x 80〜287・y 39〜331）
const BX = 80, BY = 38, BW = 208, BH = 294;   // 箱の頭は偶数の行（奇数だと crop が一つ上の行へ丸めて、女の子が 1 画素上へずれた）
const LOG = [];
LOG.push(`- 箱：x ${BX}〜${BX + BW - 1}・y ${BY}〜${BY + BH - 1}（この中だけ左右反転。外の字・枠・見出しは触らない）`);
sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', SRC, '-filter_complex',
  `[0:v]format=rgb24,split[a][b];[b]crop=${BW}:${BH}:${BX}:${BY},hflip[f];[a][f]overlay=${BX}:${BY}[o];[o]split[s0][s1];[s0]palettegen=stats_mode=single:max_colors=256[p];[s1][p]paletteuse=new=1:dither=none`,
  '-loop', '0', FLIP]);

function probe(f) { return JSON.parse(sh('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=width,height,nb_read_frames:format=duration', '-of', 'json', f]).toString()); }
function frames(f, w, h) { const raw = sh('ffmpeg', ['-v', 'error', '-i', f, '-vsync', '0', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']); const n = raw.length / (w * h * 3); const a = []; for (let i = 0; i < n; i++) a.push(raw.subarray(i * w * h * 3, (i + 1) * w * h * 3)); return a; }
const pS = probe(SRC), pF = probe(FLIP);
const W = pS.streams[0].width, H = pS.streams[0].height;
const fs0 = frames(SRC, W, H), fs1 = frames(FLIP, W, H);
const checks = [];
function check(ok, msg) { checks.push((ok ? 'PASS ' : 'FAIL ') + msg); }
check(fs0.length === 30 && fs1.length === 30, `コマ数：元 ${fs0.length}・反転 ${fs1.length}（どちらも 30）`);
check(pS.streams[0].width === pF.streams[0].width && pS.streams[0].height === pF.streams[0].height, `大きさ：元 ${W}x${H}・反転 ${pF.streams[0].width}x${pF.streams[0].height}`);
check(Math.abs(parseFloat(pS.format.duration) - parseFloat(pF.format.duration)) < 0.05, `長さ：元 ${pS.format.duration}・反転 ${pF.format.duration}`);
let worstOut = 0, worstIn = 0, worstSame = 0;
for (let i = 0; i < Math.min(fs0.length, fs1.length); i++) {
  let so = 0, no = 0, si = 0, ni = 0, ss = 0, ns = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = (y * W + x) * 3; const inBox = x >= BX && x < BX + BW && y >= BY && y < BY + BH;
    if (!inBox) { for (let c = 0; c < 3; c++) so += Math.abs(fs0[i][k + c] - fs1[i][k + c]); no += 3; }
    else {
      const mx = BX + BW - 1 - (x - BX); const km = (y * W + mx) * 3;
      for (let c = 0; c < 3; c++) { si += Math.abs(fs0[i][km + c] - fs1[i][k + c]); ss += Math.abs(fs0[i][k + c] - fs1[i][k + c]); } ni += 3; ns += 3;
    }
  }
  worstOut = Math.max(worstOut, so / no); worstIn = Math.max(worstIn, si / ni); worstSame = Math.max(worstSame, ss / ns);
}
check(worstOut < 3, `箱の外（字「攻め」・「判定エンジン」・枠）は元と同じ：全コマで一番大きい平均の差 ${worstOut.toFixed(2)}（3 未満。色の数え直しの揺れだけ）`);
check(worstIn < 4, `箱の中は元の左右反転と同じ：全コマで一番大きい平均の差 ${worstIn.toFixed(2)}（4 未満）`);
check(worstSame > 8, `箱の中は元のままではない（反転が掛かった）：元との平均の差 ${worstSame.toFixed(2)}（8 超え）`);

// 切れを作り直す（受け口の今の切れと同じ形：240x272・3 本・無音の AAC つき）。守りと待つも同じ台で作るが、配るのは seme だけ
const SEG = path.join(ROOT, 'reports', 'w676-seg');
const r = cp.spawnSync('node', ['tools/w625-mascot-seg.js', '--size', '240x272', '--segs', '3', '--seme', FLIP, '--mamori', MAM, '--silent-audio', '--out', SEG], { cwd: ROOT, stdio: 'inherit', timeout: 600000, killSignal: 'SIGKILL' });
check(r.status === 0, 'tools/w625-mascot-seg.js で seme-0〜2.ts を作った');
if (fs.existsSync(path.join(ROOT, 'reports', 'w625-seg.md'))) fs.renameSync(path.join(ROOT, 'reports', 'w625-seg.md'), path.join(OUT, 'seg-detail.md'));
for (let i = 0; i < 3; i++) { const f = path.join(SEG, `seme-${i}.ts`); check(fs.existsSync(f) && fs.statSync(f).size > 5000, `seme-${i}.ts（${fs.existsSync(f) ? fs.statSync(f).size : 0} バイト）`); }

// 並べた画：上の段＝元の 0・15・29 コマ／中の段＝反転の 0・15・29 コマ／下の段＝守りの 0 コマ・seme-0〜2.ts の 0.5 秒目
const P = n => path.join(OUT, n + '.png');
function grab(src, sel, name) { sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', `select=eq(n\\,${sel}),scale=-2:272:flags=lanczos,pad=iw+8:280:4:4:color=0x888888`, '-vsync', '0', '-frames:v', '1', P(name)]); }
function grabTs(src, name) { sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', 'select=eq(n\\,15),scale=-2:272,pad=iw+8:280:4:4:color=0x888888', '-vsync', '0', '-frames:v', '1', P(name)]); if (!fs.existsSync(P(name))) throw new Error(name + ' を取れなかった'); }
grab(SRC, 0, 'o0'); grab(SRC, 15, 'o15'); grab(SRC, 29, 'o29');
grab(FLIP, 0, 'f0'); grab(FLIP, 15, 'f15'); grab(FLIP, 29, 'f29');
grab(MAM, 0, 'm0'); for (let i = 0; i < 3; i++) grabTs(path.join(SEG, `seme-${i}.ts`), 't' + i);
// 行ごとに横へ並べ、幅を揃えて縦に積む
function row(names, out) { sh('ffmpeg', ['-y', '-loglevel', 'error', ...names.flatMap(n => ['-i', P(n)]), '-filter_complex', names.map((_, i) => `[${i}:v]`).join('') + `hstack=inputs=${names.length}`, P(out)]); }
row(['o0', 'o15', 'o29', 'm0'], 'row1'); row(['f0', 'f15', 'f29', 'm0'], 'row2'); row(['t0', 't1', 't2', 'm0'], 'row3');
sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', P('row1'), '-i', P('row2'), '-i', P('row3'), '-filter_complex', '[0:v]pad=1400:ih:0:0:color=0x444444[a];[1:v]pad=1400:ih:0:0:color=0x444444[b];[2:v]pad=1400:ih:0:0:color=0x444444[c];[a][b][c]vstack=inputs=3', path.join(OUT, 'compare.png')]);
['o0', 'o15', 'o29', 'f0', 'f15', 'f29', 'm0', 't0', 't1', 't2', 'row1', 'row2', 'row3'].forEach(n => { try { fs.unlinkSync(P(n)); } catch (e) { } });
fs.unlinkSync(SRC); fs.unlinkSync(MAM);

const fail = checks.filter(c => c.startsWith('FAIL')).length;
const stamp = new Date(Date.now() + 9 * 3600e3).toISOString().replace(/[-:T]/g, '').slice(0, 14);
const md = [`# w676 攻めの絵の女の子を左右反転（30 コマ全部）`, '', `結果：${fail ? 'FAIL ' + fail : 'PASS'}`, '', ...LOG, '- 反転した GIF：reports/w676/hantei_seme_flip.gif', '- 作り直した切れ：reports/w676-seg/seme-0〜2.ts（同じ台で作った mamori・matsu は配らない）',
  '- 並べた画：reports/w676/compare.png（上＝元の 0・15・29 コマ＋守り／中＝反転の 0・15・29 コマ＋守り／下＝seme-0・1・2.ts の 0.5 秒目＋守り）', '', ...checks, ''].join('\n');
fs.writeFileSync(path.join(ROOT, 'reports', `w676-${stamp.slice(0, 8)}-${stamp.slice(8)}.md`), md);
console.log(md);
process.exit(fail ? 1 : 0);
