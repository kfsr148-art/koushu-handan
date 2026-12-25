// 枠 779：雲（GitHub Actions）の機械から X の公開の動画（音）を鍵なしで取り込めるかの試し。読むだけ・取った物は消す・どこにも上げない。
// 試す URL は yt-dlp 自身の X の取り出し器の試し一覧（_TESTS）にある公開の投稿から取る（窓が勝手に選んだ投稿ではない）。
// 道は二つ：A＝yt-dlp（鍵なし・音だけ）／B＝fxtwitter の状態の API（mp4 の URL が返るか）。結果は標準出力（job.yml が reports/ に書く）。
'use strict';
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const out = [];
const log = s => { out.push(s); console.log(s); };
const sh = (cmd, args, ms) => { const t0 = Date.now(); const r = cp.spawnSync(cmd, args, { encoding: 'utf8', timeout: ms || 180000 }); return { code: r.status, sec: ((Date.now() - t0) / 1000).toFixed(1), out: String(r.stdout || ''), err: String(r.stderr || '') }; };
log('# 枠 779：X の公開の動画を雲から取り込めるかの試し');
log('刻：' + new Date().toISOString() + '／機械：' + os.cpus().length + ' コア・' + Math.round(os.totalmem() / 1e9) + 'GB');
const ins = sh('python3', ['-m', 'pip', 'install', '--quiet', '--upgrade', 'yt-dlp'], 170000);
const ver = sh('python3', ['-m', 'yt_dlp', '--version']);
log('yt-dlp：' + ver.out.trim() + '（入れる ' + ins.code + '・' + ins.sec + '秒）');
const loc = sh('python3', ['-c', 'import yt_dlp.extractor.twitter as t; print(t.__file__)']).out.trim();
let urls = [];
try {
  const src = fs.readFileSync(loc, 'utf8');
  const re = /'url': '(https:\/\/(?:twitter|x)\.com\/[A-Za-z0-9_]+\/status\/[0-9]+)'/g; let m;
  while ((m = re.exec(src)) && urls.length < 40) { if (urls.indexOf(m[1]) < 0) { urls.push(m[1]); } }
} catch (e) { log('試し一覧が読めない：' + e.message); }
log('試し一覧の公開の投稿：' + urls.length + ' 本（頭から 5 本を試す）');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-x-'));
const tryList = urls.slice(0, 5);
let okA = 0, okB = 0;
tryList.forEach((u, i) => {
  const id = u.split('/').pop();
  const r = sh('python3', ['-m', 'yt_dlp', '--no-playlist', '-f', 'bestaudio/best', '--max-filesize', '30M', '-x', '--audio-format', 'm4a', '-o', path.join(tmp, id + '.%(ext)s'), u], 170000);
  const got = fs.readdirSync(tmp).filter(f => f.indexOf(id) === 0);
  const size = got.length ? fs.statSync(path.join(tmp, got[0])).size : 0;
  if (got.length) { okA++; }
  const why = (r.err.split('\n').filter(l => /ERROR|WARNING/.test(l)).slice(-2).join(' ／ ') || '').slice(0, 300);
  log('A' + (i + 1) + ' yt-dlp：' + (got.length ? '取れた ' + Math.round(size / 1024) + 'KB' : '取れない') + '・' + r.sec + '秒・終了 ' + r.code + (why ? '・' + why : ''));
  const b = sh('curl', ['-s', '-m', '30', '-A', 'koushu-try', 'https://api.fxtwitter.com/status/' + id], 40000);
  let mp4 = '';
  try { const j = JSON.parse(b.out); const md = j && j.tweet && j.tweet.media; const v = md && ((md.videos && md.videos[0]) || (md.all && md.all.find(x => x.type === 'video'))); mp4 = v && v.url ? 'mp4 の URL あり' : ('mp4 なし（code ' + (j && j.code) + '）'); } catch (e) { mp4 = '読めない（' + b.out.slice(0, 80).replace(/\s+/g, ' ') + '）'; }
  if (/あり/.test(mp4)) { okB++; }
  log('B' + (i + 1) + ' fxtwitter：' + mp4 + '・' + b.sec + '秒');
});
fs.rmSync(tmp, { recursive: true, force: true });
log('');
log('まとめ：A yt-dlp ' + okA + '／' + tryList.length + '・B fxtwitter ' + okB + '／' + tryList.length + '（取った音は消した）');
