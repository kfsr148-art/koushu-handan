// 紙 1998 の「無駄」：一手番で増える秒。同じ組を、前＝本物の今の字（読むだけ・一時の置き場へ写す）と後＝入った写しの家の字の
//   block-wait.js と kan-no-shiri.js に交互に流し、一手番（二つの見張りを同時に起こす＝本物の PreToolUse と同じ）の秒の中央を並べる。命令は走らせない。
//   node hayasa27.js <入った家の .claude> <本物の .claude>
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const [ATO_IE, MAE_IE] = process.argv.slice(2);
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'w1998-hayasa-'));
const BA = {};
for (const [k, ie] of [['mae', MAE_IE], ['ato', ATO_IE]]) {
  const M = path.join(TMP, k); fs.mkdirSync(M);
  const S = path.join(ie, 'hooks-w1166');
  for (const n of fs.readdirSync(S)) if (/\.js$/.test(n)) fs.copyFileSync(path.join(S, n), path.join(M, n));
  BA[k] = M;
}
const K = ['git status', 'node --check panel-check.js', 'grep -n "sleep 5" a.txt', 'npm test | tail -5; echo "rc=$?"', "KUMO_MARK=w1 KUMO_SUBJ='a b' KUMO_SHA=abc1234 gh workflow run job.yml", 'ls -la'];
function one(M, s, c) {
  return new Promise(res => {
    const t0 = Date.now();
    const ch = cp.spawn(process.execPath, [path.join(M, s)], { env: Object.assign({}, process.env, { W1806_KABE_DIR: path.join(TMP, 'kabe'), KNS_LOG: path.join(TMP, 'kns.log') }), windowsHide: true });
    ch.stdout.on('data', () => { }); ch.stderr.on('data', () => { });
    const tm = setTimeout(() => { try { ch.kill(); } catch (e) { } }, 15000);
    ch.on('close', code => { clearTimeout(tm); res({ ms: Date.now() - t0, code }); });
    ch.stdin.on('error', () => { }); ch.stdin.end(JSON.stringify({ session_id: 'w1998-hayasa', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: c } }));
  });
}
async function te(k, c) { const t0 = Date.now(); const r = await Promise.all([one(BA[k], 'block-wait.js', c), one(BA[k], 'kan-no-shiri.js', c)]); return { ms: Date.now() - t0, tome: r.some(x => x.code === 2) }; }
const med = a => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
(async () => {
  const kai = Number(process.env.HAYASA_KAI || 2);
  const T = { mae: [], ato: [] }, tome = { mae: 0, ato: 0 };
  for (let r = 0; r < kai; r++) for (const c of K) for (const k of (r % 2 ? ['ato', 'mae'] : ['mae', 'ato'])) { const x = await te(k, c); T[k].push(x.ms); if (r === 0 && x.tome) tome[k]++; }
  console.log('組 ' + K.length + '・' + kai + ' 回ずつ交互（一手番＝block-wait と kan-no-shiri を同時に起こす）');
  console.log('一手番の秒の中央：前 ' + (med(T.mae) / 1000).toFixed(2) + ' 秒・後 ' + (med(T.ato) / 1000).toFixed(2) + ' 秒（増えた ' + ((med(T.ato) - med(T.mae)) / 1000).toFixed(2) + ' 秒）');
  console.log('この ' + K.length + ' 組で弾いた数：前 ' + tome.mae + '・後 ' + tome.ato);
  console.log('一時の置き場（消さずに残す）：' + path.basename(TMP));
})();
