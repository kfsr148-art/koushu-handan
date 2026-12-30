// 雲で：紙 1944（枠 1137 の続き）長い助言の崩れた言葉 526 か所の直し（乙）を当てた本体で、check.yml の「声の漏れ」と同じ数えを方言ごとに回す。
//   ＊乙は otsu-rep.json（字→字の置き換え 563 個・数つき）。部品 40・70 と advice-tone-core.js の写しに当て、数が一つでも違えば回さずに落ちる。
//   ＊当てた部品を parts.json の順に繋いだ一枚（写し）を KH に渡し、tools/w549-reach.js <方言> all --check --par を回す（check.yml の voice-reach と同じ引数）。
//   ＊声は走りの checkout に在る物をそのまま見る。本体・部品・声には触らない（写しは一時の置き場）。
//   ＊漏れの名と字を reports/w1944-reach-<方言>.json に書く（job.yml が cloud-out の枝へ置く）。
//   ＊押しで起きた走り（GITHUB_EVENT_NAME=push）では回さない。手で起こす時に only=w1944-reach-<方言>.js を渡す。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
module.exports = function (dial) {
  if (process.env.GITHUB_EVENT_NAME === 'push') { console.log('押しの走りでは回さない（手で only=w1944-reach-' + dial + '.js を起こす）'); return; }
  const ROOT = path.join(__dirname, '..', '..');
  const rep = JSON.parse(fs.readFileSync(path.join(__dirname, 'otsu-rep.json'), 'utf8'));
  const lf = s => s.replace(/\r\n/g, '\n');
  const txt = {}; let bad = 0;
  for (const o of rep.ops) {
    if (!(o.f in txt)) txt[o.f] = lf(fs.readFileSync(path.join(ROOT, o.f), 'utf8'));
    const c = txt[o.f].split(o.src).length - 1;
    if (c !== o.n) { bad++; console.log('数が違う ' + o.f + ' ' + c + '/' + o.n + ' ' + o.src.slice(0, 30)); continue; }
    txt[o.f] = txt[o.f].split(o.src).join(o.new);
  }
  console.log('乙の置き換え ' + rep.ops.length + ' 個・数の違い ' + bad);
  if (bad) { process.exitCode = 1; return; }
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'w1944-'));
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'parts/koushu-handan/parts.json'), 'utf8'));
  const html = man.parts.map(p => { const f = 'parts/koushu-handan/' + p.file; return f in txt ? txt[f] : lf(fs.readFileSync(path.join(ROOT, f), 'utf8')); }).join('');
  const KH = path.join(T, 'koushu-handan.html'); fs.writeFileSync(KH, html);
  const out = path.join(T, 'reach.json');
  const t0 = Date.now();
  const r = spawnSync(process.execPath, ['tools/w549-reach.js', dial, 'all', out, '--check', '--par'], { cwd: ROOT, env: Object.assign({}, process.env, { KH }), stdio: 'inherit', timeout: 1400 * 1000 });
  console.log('数えの終了 ' + r.status + (r.error ? ' ' + r.error.message : '') + '・' + Math.round((Date.now() - t0) / 1000) + ' 秒');
  if (!fs.existsSync(out)) { console.log('数えの結果が無い'); process.exitCode = 1; return; }
  const j = JSON.parse(fs.readFileSync(out, 'utf8'));
  fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'reports', 'w1944-reach-' + dial + '.json'), JSON.stringify({ dial, errs: j.errs, missN: j.miss.length, miss: j.miss, runs: j.runs }));
  console.log('方言 ' + dial + '・声の無い名 ' + j.miss.length + '・誤り ' + j.errs);
};
