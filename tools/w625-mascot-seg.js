// 枠 625・626：iPhone 小窓（PiP）用の「状態ごとの 1秒の切れ」を作る（雲の ubuntu で回す・手元では ffmpeg を回さない）
//   使い方：node tools/w625-mascot-seg.js [--size 320x180] [--segs 3] [--fps 30] [--silent-audio]
//                                          [--seme a.gif] [--mamori b.gif] [--out reports/w625-seg]
//   状態：seme（攻め・赤）／mamori（守り・青）／matsu（待ち・灰）。GIF を渡した状態は GIF を輪にして 1秒ずつ切る。
//   出す物：<out>/<状態>-<番号>.ts（きっちり 1.000 秒・頭がキーフレーム）／<状態>.m3u8（VOD の確かめ用）／reports/w625-seg.md
//   枠 632：--shape L|m|s（既定 L）。L＝今のまま（--size で縮めて余白を埋める）。m・s は下の SHAPES の数で
//   GIF の中を切り出し、白い台へ重ねてから out の寸法へ縮める（m・s では --size を使わない）。--md で控えの置き場。
'use strict';
// ── 切る位置（元絵の画素で。crop は GIF から切る枠 {x,y,w,h}、at は台の上の置き場 {x,y}）──
//   seme 元絵 302x340：字「攻」x16-84,y122-186／「め」y186-250、子 x92-282,y38-330
//   mamori 元絵 305x367：字「守」x16-84,y134-198／「り」y196-260、子 x96-286,y44-360
//   m（中）＝字の柱を子の左に寄せ、子は頭から腿まで。台 262x212/220 → out 320x260（白で詰め）
//   s（小）＝字を横に並べ（攻め・守り）、子は頭から胸まで。台 320x140 → out 320x140
const SHAPES = {
  m: {
    out: [320, 260],
    seme: { canvas: [262, 212], parts: [
      { crop: { x: 14, y: 116, w: 72, h: 140 }, at: { x: 0, y: 36 } },
      { crop: { x: 92, y: 38, w: 190, h: 212 }, at: { x: 72, y: 0 } }] },
    mamori: { canvas: [262, 220], parts: [
      { crop: { x: 14, y: 128, w: 72, h: 140 }, at: { x: 0, y: 40 } },
      { crop: { x: 96, y: 44, w: 190, h: 220 }, at: { x: 72, y: 0 } }] }
  },
  s: {
    out: [320, 140],
    seme: { canvas: [320, 140], parts: [
      { crop: { x: 16, y: 122, w: 68, h: 64 }, at: { x: 0, y: 38 } },
      { crop: { x: 16, y: 186, w: 68, h: 64 }, at: { x: 68, y: 38 } },
      { crop: { x: 96, y: 38, w: 184, h: 140 }, at: { x: 136, y: 0 } }] },
    mamori: { canvas: [320, 140], parts: [
      { crop: { x: 16, y: 134, w: 68, h: 64 }, at: { x: 0, y: 38 } },
      { crop: { x: 16, y: 196, w: 68, h: 64 }, at: { x: 68, y: 38 } },
      { crop: { x: 100, y: 48, w: 184, h: 140 }, at: { x: 136, y: 0 } }] }
  }
};
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const a = process.argv.slice(2);
function opt(n, d) { const i = a.indexOf('--' + n); return i >= 0 ? a[i + 1] : d; }
const SHAPE = opt('shape', 'L');
if (SHAPE !== 'L' && !SHAPES[SHAPE]) { console.error('--shape は L|m|s'); process.exit(2); }
const SIZE = SHAPE === 'L' ? opt('size', '320x180') : SHAPES[SHAPE].out.join('x');
const SEGS = parseInt(opt('segs', '3'), 10), FPS = parseInt(opt('fps', '30'), 10);
const SILENT = a.includes('--silent-audio');
const OUT = path.resolve(ROOT, opt('out', 'reports/w625-seg'));
const MD = path.resolve(ROOT, opt('md', 'reports/w625-seg.md'));
const [W, H] = SIZE.split('x').map(Number);
if (W % 2 || H % 2) { console.error('寸法は偶数：' + SIZE); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
function sh(c) { return cp.execSync(c, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 }).toString(); }
try { sh('ffmpeg -version'); } catch (e) { cp.execSync('sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg', { stdio: 'inherit' }); }
// 日本語の字体：fc-list で探し、無ければ fonts-noto-cjk を入れ、それでも無ければ字なし
function findFont() { try { return sh('fc-list :lang=ja file').split('\n').map(s => s.split(':')[0].trim()).filter(Boolean)[0] || ''; } catch (e) { return ''; } }
let font = findFont();
if (!font) { try { cp.execSync('sudo apt-get install -y -qq fonts-noto-cjk', { stdio: 'inherit' }); font = findFont(); } catch (e) { } }
const STATES = [
  { id: 'seme', color: '0xC62828', text: '攻め', gif: opt('seme') },
  { id: 'mamori', color: '0x1565C0', text: '守り', gif: opt('mamori') },
  { id: 'matsu', color: '0x757575', text: '…', gif: opt('matsu') }
];
const log = [];
let total = 0;
const fsz = Math.round(Math.min(W, H) * 0.5);
STATES.forEach(st => {
  const lines = [];
  const durs = [];
  for (let i = 0; i < SEGS; i++) {
    const ts = path.join(OUT, st.id + '-' + i + '.ts');
    let vin, vf;
    if (st.gif) {
      vin = `-stream_loop -1 -i "${st.gif}"`;
      const head = `[0:v]fps=${FPS},trim=start=${i}:duration=1,setpts=PTS-STARTPTS`;
      const sp = SHAPE === 'L' ? null : SHAPES[SHAPE][st.id];
      if (!sp) {
        vf = `${head},scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=black,format=yuv420p[v]`;
      } else {
        // 切り出した部分を白い台へ重ね、out の寸法へ縮めて白で詰める
        const n = sp.parts.length, [CW, CH] = sp.canvas;
        let f = `${head},split=${n}${sp.parts.map((p, k) => '[s' + k + ']').join('')};`;
        f += sp.parts.map((p, k) => `[s${k}]crop=${p.crop.w}:${p.crop.h}:${p.crop.x}:${p.crop.y}[c${k}]`).join(';') + ';';
        f += `color=c=white:s=${CW}x${CH}:r=${FPS}:d=1[b0]`;
        sp.parts.forEach((p, k) => { f += `;[b${k}][c${k}]overlay=x=${p.at.x}:y=${p.at.y}:shortest=1[b${k + 1}]`; });
        f += `;[b${n}]scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=white,setsar=1,format=yuv420p[v]`;
        vf = f;
      }
    } else {
      // 輪になる絵：地の色＋切れの番号に合わせて動く白い帯（SEGS 秒で一周）＋字
      vin = `-f lavfi -i color=c=${st.color}:s=${W}x${H}:r=${FPS}:d=1`;
      let f = `[0:v]format=yuv420p[bg];color=c=white@0.35:s=${Math.round(W / 8)}x${H}:r=${FPS},format=yuva420p[bar];`
        + `[bg][bar]overlay=x='mod((${i}+t)/${SEGS},1)*${W}-${Math.round(W / 16)}':y=0:shortest=1[o]`;
      if (font) {
        const tf = path.join(OUT, '.' + st.id + '.txt'); fs.writeFileSync(tf, st.text);
        f += `;[o]drawtext=fontfile='${font}':textfile='${tf}':fontcolor=white:fontsize=${fsz}:x=(w-text_w)/2:y=(h-text_h)/2[v]`;
      } else { f += ';[o]null[v]'; }
      vf = f;
    }
    const ain = SILENT ? '-f lavfi -i anullsrc=r=48000:cl=mono' : '';
    const amap = SILENT ? '-map 1:a -c:a aac -b:a 16k -ar 48000 -ac 1' : '-an';
    const cmd = `ffmpeg -y -hide_banner -loglevel error ${vin} ${ain} -filter_complex "${vf}" -map "[v]" ${amap} `
      + `-frames:v ${FPS} -t 1 -r ${FPS} -c:v libx264 -profile:v baseline -level 3.0 -pix_fmt yuv420p -preset medium -crf 23 `
      + `-g ${FPS} -keyint_min ${FPS} -sc_threshold 0 -force_key_frames 0 -bf 0 -f mpegts "${ts}"`;
    sh(cmd);
    const size = fs.statSync(ts).size; total += size;
    let dur = '?', info = '';
    try {
      const j = JSON.parse(sh(`ffprobe -v error -show_entries format=duration:stream=codec_name,profile,width,height,r_frame_rate,nb_frames -of json "${ts}"`));
      dur = parseFloat(j.format.duration).toFixed(3); info = JSON.stringify(j.streams);
    } catch (e) { info = 'ffprobe 失敗：' + e.message.split('\n')[0]; }
    durs.push(dur);
    log.push(`| ${path.basename(ts)} | ${dur} | ${size} | \`${info}\` |`);
    lines.push('#EXTINF:1.000000,', path.basename(ts));
  }
  fs.writeFileSync(path.join(OUT, st.id + '.m3u8'), ['#EXTM3U', '#EXT-X-VERSION:3', '#EXT-X-TARGETDURATION:1', '#EXT-X-MEDIA-SEQUENCE:0', ...lines, '#EXT-X-ENDLIST', ''].join('\n'));
  const tf = path.join(OUT, '.' + st.id + '.txt'); if (fs.existsSync(tf)) fs.unlinkSync(tf);
});
const md = [
  `# w625 マスコットの切れ（雲で作成・形 ${SHAPE}）`, '',
  `- 形 ${SHAPE}・大きさ ${SIZE}・${FPS}fps・H.264 baseline・ts・音 ${SILENT ? '無音の AAC トラックあり（48kHz mono 16k）' : 'なし'}`,
  `- 字体：${font ? font + '（日本語の字あり）' : '見つからず（色と動く帯だけ・字なし）'}`,
  `- 絵：${STATES.map(s => s.id + '=' + (s.gif ? 'GIF ' + s.gif : '色の切れ')).join('／')}`,
  `- 切れの数：状態ごとに ${SEGS} 本（輪）・全部で ${STATES.length * SEGS} 本・合計 ${total} バイト`, '',
  '| 切れ | 長さ(秒) | バイト | ffprobe |', '|---|---|---|---|', ...log, ''
].join('\n');
fs.mkdirSync(path.dirname(MD), { recursive: true });
fs.writeFileSync(MD, md);
console.log(md);
