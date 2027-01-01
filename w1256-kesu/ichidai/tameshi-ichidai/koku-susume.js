// koku-susume.js (w1281 段3 の 2) — 刻を 0・30分・1時間・2時間と進めて、消した決めが後から効いてこないかを写しの家で見る。
//   node koku-susume.js <ato|mae> [0,1800,3600,7200]   → 一回ぶんを kekka-koku.tsv に足す（ato＝本物 ~/.claude の今の字の写し／mae＝一代目の消す前の 24 本を重ねた写し・比べ用）
//   刻の作り値：OCHITA_NOW・HUMAN_OP_NOW・FRAME_OWNER_NOW・TS_NOW・HW_NOW・TB_NOW・IW_NOW・URA_NOW・JS_NOW（ie.js の env）。
//   仕込み（刻 0）：ochita add→ok（走りの番号なし）／human-op put k1 --from 刻0+1時間・put k2／frame-owner add 枠 9001・9002（同じ a.js）
//   見る物（刻ごと）：
//     ochita list に r1 が残る（消した：同じ種類の成功で消える #72）
//     human-op show に k1 が出る（消した：まだの刻の手は出さない #56）
//     frame-owner list で枠 9002 が「取りかかり」（消した：同じ書き物は並べる #81）
//     tashikame-make --print に「5 分を過ぎた」が無い（#84）
//     helper-watch が 0 で終わり helper-redo を作らない（#27・29・30）
//     tsumari-ban が落ちず tsumari-draft.txt を作らない（#47）・出た字に受領3分／急ぎ3分／空回りが無い（#28・44・45・46）
//     idle-wake が落ちず snap-ring-last.txt を作らない（#11）
//   落ち：終わりの番号が決まりの外・TypeError/ReferenceError/SyntaxError の字・時間切れ。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const IE = require('./ie.js');
const side = process.argv[2] || 'ato';
const B = Math.floor(Date.now() / 1000), h = IE.mk(side, 'koku'), C = path.join(h, '.claude');
const run = (js, args, now, ok) => {
  const r = cp.spawnSync(process.execPath, [path.join(C, js)].concat(args), { env: IE.env(h, now), encoding: 'utf8', timeout: 15000, killSignal: 'SIGKILL', windowsHide: true, cwd: C });
  const e = String(r.stderr || ''), o = String(r.stdout || '');
  const to = !!(r.error && /ETIMEDOUT/.test(String(r.error.code))) || r.signal === 'SIGKILL';
  const bad = to ? 'timeout' : ((ok || [0]).indexOf(r.status) < 0 || /TypeError|ReferenceError|SyntaxError/.test(e)) ? ('rc ' + r.status + ' ' + e.slice(0, 100).replace(/\s+/g, ' ')) : '';
  return { o, e, bad, rc: r.status };
};
const s1 = IE.stamp(B), s2 = IE.stamp(B + 1);
const prep = [
  run('ochita.js', ['add', 'local', 'r1', '試しの落ち', '試しの訳'], B),
  run('ochita.js', ['ok', 'local'], B),
  run('human-op.js', ['put', '--key', 'k1', '--line', '試しの手（後で）', '--from', IE.stamp(B + 3600).slice(0, 16)], B),
  run('human-op.js', ['put', '--key', 'k2', '--line', '試しの手（今）'], B),
  run('frame-owner.js', ['add', s1, '枠 9001（試し）', '--files', 'a.js'], B),
  run('frame-owner.js', ['add', s2, '枠 9002（試し）', '--files', 'a.js'], B)
];
const prepBad = prep.map((x, i) => x.bad ? 'prep' + i + ' ' + x.bad : '').filter(Boolean);
const rows = [];
// 25 秒に収まるよう、進める刻は呼ぶ時に選ぶ（既定は全部）：node koku-susume.js ato 0,1800
(process.argv[3] ? process.argv[3].split(',').map(Number) : [0, 1800, 3600, 7200]).forEach(off => {
  const t = B + off, bad = [], kiki = [];
  const oc = run('ochita.js', ['list'], t); if (oc.bad) { bad.push('ochita ' + oc.bad); }
  let ocLeft = false; try { ocLeft = JSON.parse(fs.readFileSync(path.join(C, 'ochita.json'), 'utf8')).some(x => x.run === 'r1'); } catch (e) { }
  if (!ocLeft) { kiki.push('ochita: r1 が消えた'); }
  // show は sweep だけで notBefore を見ないので、パネルが読む view() を写しの家の human-op.js から呼ぶ
  fs.writeFileSync(path.join(C, 'yobu-view.js'), "process.stdout.write(JSON.stringify(require('./human-op.js').view({ now: Number(process.env.HUMAN_OP_NOW) }).map(x => x.key)));");
  const ho = run('yobu-view.js', [], t); if (ho.bad) { bad.push('human-op ' + ho.bad); }
  if (!/k1/.test(ho.o)) { kiki.push('human-op: k1 が出ない'); }
  const fo = run('frame-owner.js', ['list', '--json'], t, [0, 2]); if (fo.bad) { bad.push('frame-owner ' + fo.bad); }
  let st9002 = ''; try { const j = JSON.parse(fo.o); (Array.isArray(j) ? j : (j.rows || [])).forEach(r => { if (/枠 9002/.test(r.head || '')) { st9002 = r.state; } }); } catch (e) { st9002 = '読めない'; }
  if (st9002 !== '取りかかり') { kiki.push('frame-owner: 9002 が ' + st9002); }
  const ts = run('tashikame-make.js', [C, '--print'], t); if (ts.bad) { bad.push('tashikame ' + ts.bad); }
  if (/5 分を過ぎた/.test(ts.o)) { kiki.push('tashikame: 5 分の一行が出た'); }
  const hw = run('helper-watch.js', [], t); if (hw.bad) { bad.push('helper-watch ' + hw.bad); }
  if (fs.existsSync(path.join(C, 'helper-redo'))) { kiki.push('helper-watch: helper-redo を作った'); }
  const tb = run('tsumari-ban.js', [], t, [0, 1]); if (tb.bad) { bad.push('tsumari-ban ' + tb.bad); }
  let tlog = ''; try { tlog = fs.readFileSync(path.join(C, 'tsumari-log.tsv'), 'utf8'); } catch (e) { }
  if (fs.existsSync(path.join(C, 'tsumari-draft.txt'))) { kiki.push('tsumari: draft を作った'); }
  if (/受領3分|急ぎ.{0,10}3分|空回り/.test(tb.o + tlog)) { kiki.push('tsumari: 受領3分・急ぎ・空回りの字'); }
  const iw = run('idle-wake.js', [], t); if (iw.bad) { bad.push('idle-wake ' + iw.bad); }
  if (fs.existsSync(path.join(C, 'snap-ring-last.txt'))) { kiki.push('idle-wake: snap-ring-last を書いた'); }
  rows.push([side, '+' + (off / 60) + '分', bad.length ? 'NG' : 'ok', '落ち ' + bad.length, '消した決めが効いた ' + kiki.length, (bad.concat(kiki)).join('｜').slice(0, 300)].join('\t'));
});
const head = side + '\t仕込み\t' + (prepBad.length ? 'NG' : 'ok') + '\t' + prepBad.join('｜') + '\t家 ' + h;
fs.appendFileSync(path.join(__dirname, 'kekka-koku.tsv'), [head].concat(rows).join('\n') + '\n');
console.log([head].concat(rows).join('\n'));
