// 枠 678・679：判定のたびにマスコットへ挟むシャッターの切れを機械で描く（雲で回す・ffmpeg）。子の絵は描き起こさず GIF を使う。
//   shut-from-seme.ts／shut-from-mamori.ts（判定中へ閉める）… その子の絵（GIF の頭 1 秒）の上に左右から金属のシャッターが閉まり、閉じたら中央に「判定中」
//   shut-from-junbi.ts … もう閉じている（準備中）時。閉じたまま字が「判定中」
//   open-seme.ts／open-mamori.ts（開く）… 「判定中」のシャッターが少し止まってから左右に開き、答えの子（GIF の頭 1 秒）が現れる
//   rest-from-seme.ts／rest-from-mamori.ts（準備中へ閉める・679）… 答えの子の 3 秒目（GIF の終わり 1 秒）の上に左右から閉まり、中央に「準備中」
//   hantei.ts（938）… 閉じたまま「判定中」。受付中（shut-from-*）の後、答えが出るまで繰り返す。開く切れ（open-*）の頭も「判定中」
//   junbi.ts（679）… 閉じたまま「準備中」で止まっている 1 秒（次の判定までこれを繰り返す・マスコットを開いた直後もこれ）
//   形は今の切れ（tools/w625-mascot-seg.js・240x272・30fps・H.264 baseline・無音の AAC つき・mpegts）と同じ。
// 使い方：node tools/w678-shutter-seg.js --seme <攻めの GIF> --mamori <守りの GIF> --out <出す所>
'use strict';
const cp = require('child_process'), fs = require('fs'), path = require('path');
const a = process.argv.slice(2);
function opt(n, d) { const i = a.indexOf('--' + n); return i >= 0 ? a[i + 1] : d; }
const W = 240, H = 272, FPS = 30, HALF = W / 2;
const CLOSE_SEC = 0.55;                    // 閉まり切るまで（その後に字）
const OPEN_HOLD = 0.15, OPEN_SEC = 0.55;   // 開の切れ：閉じたまま止まる長さ・開き切るまで
const SEME = opt('seme'), MAMORI = opt('mamori'), OUT = path.resolve(opt('out', 'reports/w678-seg'));
if (!SEME || !MAMORI) { console.error('--seme と --mamori が要る'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
function sh(cmd, args) { const r = cp.spawnSync(cmd, args, { maxBuffer: 1 << 26, timeout: 180000, killSignal: 'SIGKILL' }); if (r.error || r.status) throw new Error((r.error ? String(r.error) + ' ' : '') + cmd + ' ' + args.join(' ') + '\n' + (r.stderr || '').toString().slice(0, 2000)); return r.stdout; }
try { sh('ffmpeg', ['-version']); } catch (e) { cp.execSync('sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg', { stdio: 'inherit' }); }
function findFont() { try { return sh('fc-list', [':lang=ja', 'file']).toString().split('\n').map(s => s.split(':')[0].trim()).filter(Boolean)[0] || ''; } catch (e) { return ''; } }
let font = findFont();
if (!font) { try { cp.execSync('sudo apt-get install -y -qq fonts-noto-cjk', { stdio: 'inherit' }); font = findFont(); } catch (e) { } }
if (!font) { console.error('日本語の字体が無い（字が描けない）'); process.exit(3); }

// 閉じたシャッターの一枚（字なし・「判定中」・「準備中」）：灰の金属・横の板目・外の縁・真ん中の合わせ目
const tmp = n => path.join(OUT, '.' + n);
const PLAIN = tmp('closed-plain.png'), UKE = tmp('closed-uke.png'), HANTEI = tmp('closed-hantei.png'), JUNBI = tmp('closed-junbi.png');
const metal = `color=c=0x8d939b:s=${W}x${H}:d=1,format=rgb24,`
  + `drawgrid=width=${W}:height=17:thickness=2:color=0x5c626a,`
  + `drawbox=x=0:y=0:w=${W}:h=${H}:color=0x3c4148:t=3,`
  + `drawbox=x=${HALF - 2}:y=0:w=4:h=${H}:color=0x2e3238:t=fill`;
sh('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', metal, '-frames:v', '1', PLAIN]);
[[UKE, '受付中'], [HANTEI, '判定中'], [JUNBI, '準備中']]   /* 枠 910（棚85）：頼みを受けた時は「受付中」。枠 938（棚96）：その後、答えが出るまでは「判定中」（受付中→判定中→答え） */.forEach(([png, word]) => {
  const tf = tmp(path.basename(png) + '.txt'); fs.writeFileSync(tf, word);
  sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', PLAIN, '-vf', `drawtext=fontfile='${font}':textfile='${tf}':fontcolor=white:fontsize=64:borderw=4:bordercolor=0x202020:x=(w-text_w)/2:y=(h-text_h)/2`, '-frames:v', '1', png]);
  fs.unlinkSync(tf);
});
// 枠 683：準備中の一枚だけ、準備中の字の下へ貼り紙のように小さく二行（字は止まったまま）。判定中の一枚と子の絵は触らない
{
  const NOTE = ['端へ寄せておけます', '配牌のとき引き出してね'];
  const PY = 186, PH = 54, LS = 17;
  const tfs = NOTE.map((t, i) => { const f = tmp('note' + i + '.txt'); fs.writeFileSync(f, t); return f; });
  const tmpPng = tmp('closed-junbi-note.png');
  const vf = `drawbox=x=16:y=${PY}:w=${W - 32}:h=${PH}:color=0xF4EBD0:t=fill,drawbox=x=16:y=${PY}:w=${W - 32}:h=${PH}:color=0x9A8F70:t=1,`
    + tfs.map((f, i) => `drawtext=fontfile='${font}':textfile='${f}':fontcolor=0x2A2A2A:fontsize=${LS}:x=(w-text_w)/2:y=${PY + 6 + i * (LS + 6)}`).join(',');
  sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', JUNBI, '-vf', vf, '-frames:v', '1', tmpPng]);
  fs.copyFileSync(tmpPng, JUNBI); fs.unlinkSync(tmpPng); tfs.forEach(f => fs.unlinkSync(f));
}

// 地：子の GIF の start 秒目から 1 秒（seme-N.ts と同じ縮め方）／子の無い地（閉じたまま）は灰
const bgIn = (st) => st ? ['-stream_loop', '-1', '-i', st === 'seme' ? SEME : MAMORI] : ['-f', 'lavfi', '-i', `color=c=0x757575:s=${W}x${H}:r=${FPS}:d=1`];
const bgF = (st, start) => st
  ? `[0:v]fps=${FPS},trim=start=${start}:duration=1,setpts=PTS-STARTPTS,scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=black,format=yuv420p,setsar=1[bg]`
  : `[0:v]format=yuv420p,setsar=1[bg]`;
const ENC = ['-map', '[v]', '-map', '3:a', '-c:a', 'aac', '-b:a', '16k', '-ar', '48000', '-ac', '1',
  '-frames:v', String(FPS), '-t', '1', '-r', String(FPS), '-c:v', 'libx264', '-profile:v', 'baseline', '-level', '3.0', '-pix_fmt', 'yuv420p', '-preset', 'medium', '-crf', '23',
  '-g', String(FPS), '-keyint_min', String(FPS), '-sc_threshold', '0', '-force_key_frames', '0', '-bf', '0', '-f', 'mpegts'];
const SILENT = ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono'];
const img = p => ['-loop', '1', '-framerate', String(FPS), '-i', p];
// 板の動き：p は 0（開いている）〜1（閉じている）。板＝[1:v]（字なしか字あり）を左右に割って重ね、[2:v]（字ありの一枚）を enable の間だけ上に
function seg(out, st, start, panels, p, top, topWhen) {
  const fc = bgF(st, start) + ';'
    + `[1:v]format=rgba,split[pl][pr];[pl]crop=${HALF}:${H}:0:0[L];[pr]crop=${HALF}:${H}:${HALF}:0[R];[2:v]format=rgba[T];`
    + `[bg][L]overlay=x='-${HALF}+${HALF}*(${p})':y=0:eval=frame[b1];`
    + `[b1][R]overlay=x='${W}-${HALF}*(${p})':y=0:eval=frame[b2];`
    + `[b2][T]overlay=0:0:enable='${topWhen}',format=yuv420p[v]`;
  sh('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...bgIn(st), ...img(panels), ...img(top), ...SILENT, '-filter_complex', fc, ...ENC, path.join(OUT, out)]);
  return path.join(OUT, out);
}
const closing = `min(t/${CLOSE_SEC}\\,1)`, opening = `1-min(max((t-${OPEN_HOLD})/${OPEN_SEC}\\,0)\\,1)`;
const made = [];
['seme', 'mamori'].forEach(st => made.push(seg(`shut-from-${st}.ts`, st, 0, PLAIN, closing, UKE, `gte(t\\,${CLOSE_SEC})`)));
made.push(seg('shut-from-junbi.ts', null, 0, UKE, '1', UKE, 'gte(t\\,0)'));
made.push(seg('hantei.ts', null, 0, HANTEI, '1', HANTEI, 'gte(t\\,0)'));   // 枠 938：閉じたまま「判定中」（受付中の後・答えが出るまで繰り返す）
['seme', 'mamori'].forEach(st => made.push(seg(`open-${st}.ts`, st, 0, HANTEI, opening, HANTEI, 'lt(t\\,0)')));
['seme', 'mamori'].forEach(st => made.push(seg(`rest-from-${st}.ts`, st, 2, PLAIN, closing, JUNBI, `gte(t\\,${CLOSE_SEC})`)));
made.push(seg('junbi.ts', null, 0, JUNBI, '1', JUNBI, 'gte(t\\,0)'));
[PLAIN, UKE, HANTEI, JUNBI].forEach(f => { try { fs.unlinkSync(f); } catch (e) { } });
const rows = made.map(f => {
  let info = '';
  try { const j = JSON.parse(sh('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'format=duration:stream=codec_name,profile,width,height,nb_read_frames', '-of', 'json', f]).toString()); info = JSON.stringify({ dur: j.format.duration, s: j.streams }); } catch (e) { info = 'ffprobe 失敗'; }
  return { name: path.basename(f), size: fs.statSync(f).size, info };
});
fs.writeFileSync(path.join(OUT, 'made.json'), JSON.stringify({ font, rows }, null, 1));
rows.forEach(r => console.log(r.name, r.size, r.info));
