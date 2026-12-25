// 雲で：枠 784（2026-12-16）声の漏れを、乱数の選びと本体の覚えまで全部回す新しい数え（tools/w549-reach.js の 784 の直し）で、9 方言を一度に数える。
//   ＊前の数え（くじで一度）は回すたびに稀な名が変わり、検査が毎回別の漏れを見つけて落ち続けた。新しい数えは同じ本体なら何度回しても同じ名になる。
//   ＊一つの方言がどれだけ掛かるかも測る（雲の検査の「声の漏れ」の段が同じ台本を回すので、検査の時間の見込みになる）。
//   ＊雲の 4 つの芯で 4 方言ずつ同時に回し、終わった方言から reports/w784-reach-all.json（名→字）と reports/w784-reach-time.json に書き足す。
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), { execFile } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const DIALS = ['osaka', 'hakata', 'aomori', 'miyazaki', 'kyoto', 'okinawa', 'bushi', 'yoji', 'std'];
const all = {}, time = {}, t0 = Date.now(); let next = 0, live = 0;
const save = () => { fs.writeFileSync(path.join(ROOT, 'reports', 'w784-reach-all.json'), JSON.stringify(all)); fs.writeFileSync(path.join(ROOT, 'reports', 'w784-reach-time.json'), JSON.stringify(time)); };
function one() {
  if (next >= DIALS.length) { if (!live) { console.log('漏れ（重なり除き） ' + Object.keys(all).length + '本・所要 ' + Math.round((Date.now() - t0) / 1000) + '秒'); } return; }
  const d = DIALS[next++], o = path.join(os.tmpdir(), 'w784-' + d + '.json'), s = Date.now(); live++;
  execFile(process.execPath, ['tools/w549-reach.js', d, 'all', o], { cwd: ROOT, timeout: 1400 * 1000, maxBuffer: 1 << 24 }, (err, so) => {
    live--;
    if (err) { time[d] = { sec: Math.round((Date.now() - s) / 1000), err: String(err.message).slice(0, 120) }; console.log(d + ' 落ちた／切れた ' + time[d].sec + '秒'); }
    else {
      const j = JSON.parse(fs.readFileSync(o, 'utf8'));
      j.miss.forEach(m => { if (/^advy-/.test(m.name)) { all[m.name] = m.text; } });
      time[d] = { sec: Math.round((Date.now() - s) / 1000), names: j.names, miss: j.missN };
      console.log(String(so).trim() + '  →  ' + d + ' ' + time[d].sec + '秒');
    }
    save(); one();
  });
}
save(); for (let i = 0; i < 4; i++) { one(); }
