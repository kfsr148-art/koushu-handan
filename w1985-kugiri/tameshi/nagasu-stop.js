// nagasu-stop.js — 紙 1985：hiku-stop.js が作った Stop の入力を、写しの見張り（<mihari>/hooks-w1811/tome-issho.js）に一つずつ渡す（読むだけ・書くのは一時の所だけ）
//   node nagasu-stop.js <mihari の所> <stop の所> [--json]
//   数の置き場（#150・#151・#172 の 2 回まで）と止めの記録（TOME_LOG）は、渡す一つごとに新しい一時の所にする（前の試しの数が混ざらない）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const [MI, ST] = process.argv.slice(2);
const ichiran = JSON.parse(fs.readFileSync(path.join(ST, 'ichiran.json'), 'utf8'));
const out = [];
for (const it of ichiran) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w1985-stop-'));
  const env = Object.assign({}, process.env, { TOME_LOG: path.join(tmp, 'tome.log'), W1809_KIROKU_DIR: path.join(tmp, 'k1809'), W1806_KAISUU_DIR: path.join(tmp, 'k151'), W1829_KIROKU_DIR: path.join(tmp, 'k172') });
  const t0 = Date.now();
  const r = cp.spawnSync(process.execPath, [path.join(MI, 'hooks-w1811', 'tome-issho.js')], { input: fs.readFileSync(path.join(ST, it.id + '.json')), env, encoding: 'utf8', timeout: 20000, windowsHide: true });
  let tome = ''; try { tome = fs.readFileSync(path.join(tmp, 'tome.log'), 'utf8').trim().split('\t').slice(1).join(' '); } catch (e) { }
  let reason = ''; try { reason = JSON.parse(r.stdout).reason || ''; } catch (e) { }
  out.push({ id: it.id, mae: it.kind, ato: tome || 'tooshita', ms: Date.now() - t0, rc: r.status, reason: reason.split('\n').slice(0, 3).join(' / ').slice(0, 300) });
}
if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 1));
else for (const o of out) console.log([o.id, '12-30:' + o.mae, '今:' + o.ato, o.ms + 'ms', o.reason].join('\t'));
