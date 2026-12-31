// 紙 1998：ireru27 の「置く前に写しの見張りで見る一手」の組を、写しの見張り（元の字）に流して答えを並べるだけ（命令は走らせない）
//   node miru-kumi.js <元の字の置き場（w1985-kugiri・w1994-touroku が在る所）>
const cp = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const SRC = process.argv[2];
const RH = path.join(os.homedir(), '.claude', 'hooks-w1166');
const mi = fs.mkdtempSync(path.join(os.tmpdir(), 'w1998-mi-'));
for (const n of ['mae-timeout.js', 'byou-tasu.js', 'heavy-local.js']) fs.copyFileSync(path.join(RH, n), path.join(mi, n));
fs.copyFileSync(path.join(SRC, 'w1985-kugiri/ato/kugiri.js'), path.join(mi, 'kugiri.js'));
fs.copyFileSync(path.join(SRC, 'w1994-touroku/ato/block-wait.js'), path.join(mi, 'block-wait.js'));
fs.copyFileSync(path.join(SRC, 'w1994-touroku/ato/kan-no-shiri.js'), path.join(mi, 'kan-no-shiri.js'));
const K = JSON.parse(fs.readFileSync(path.join(__dirname, 'miru-kumi.json'), 'utf8'));
for (const [c, tl] of K) {
  const ti = { command: c }; if (tl) ti.timeout = tl;
  for (const s of ['block-wait.js', 'kan-no-shiri.js']) {
    const r = cp.spawnSync(process.execPath, [path.join(mi, s)], { input: JSON.stringify({ session_id: 'w1998', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: ti }), env: Object.assign({}, process.env, { W1806_KABE_DIR: path.join(mi, 'kabe'), KNS_LOG: path.join(mi, 'kns.log') }), encoding: 'utf8', timeout: 20000, windowsHide: true });
    let u = null; try { u = JSON.parse(String(r.stdout).trim()).hookSpecificOutput.updatedInput; } catch (e) { }
    console.log(s, r.status, JSON.stringify(u), String(r.stderr).replace(/\s+/g, ' ').slice(0, 80));
  }
}
