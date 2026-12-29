// hachinin.js — 紙 1827：八つの偽の働き手を同時に走らせる試し（一時の git の写しと一時の札の置き場だけを使う）
//   各働き手は、共有のファイル 4 本と自分だけのファイル 2 本を混ぜて、読む→少し待つ→一行足して書き戻す（Edit と同じ読み書き）。
//   書く前に本物の butsukari.js を pre で起こし、断られたら別のファイルへ移る。数手ごとに自分の書いた物を名指しで commit し post を起こす。
//   見る数：消えた書き込み（書いたはずの行が最後のファイルに無い）・進まなくなった働き手・札の取り残し。
//   node hachinin.js [ari|nashi] [一人の手数]   … nashi は見張り無しで同じ事をする（見張りが無いと消えるかを見るため）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const GATE = path.join(__dirname, 'butsukari.js');
const N = 8, OPS = Number((process.argv[2] === 'ko' ? process.argv[7] : process.argv[3]) || 6), SHARED = ['parts/panel/parts.json', 'koushu-handan.html', 'a.js', 'docs/n.md'];

function nemu(ms) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }
function gitc(R, args) { return cp.spawnSync('git', ['-C', R, '-c', 'user.name=t', '-c', 'user.email=t@t'].concat(args), { encoding: 'utf8' }); }

if (process.argv[2] === 'ko') { // 働き手一人
  const [, , , K, R, st, mode] = process.argv;
  const me = { session_id: 'ko' + K + 'ffff-0000', transcript_path: `C:/x/projects/C--Users-kokoa--claude-nidaime-jobs-95${K}0-ko/x.jsonl` };
  const env = Object.assign({}, process.env, { BUTSUKARI_DIR: st });
  const gate = (tool, input, m) => {
    if (mode === 'nashi') return false;
    const r = cp.spawnSync(process.execPath, [GATE, m || 'pre'], { input: JSON.stringify(Object.assign({ tool_name: tool, tool_input: input, cwd: R }, me)), encoding: 'utf8', env });
    return !!(r.stdout && JSON.parse(r.stdout).hookSpecificOutput.permissionDecision === 'deny');
  };
  let seed = Number(K) * 7919 + 17; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const wrote = [], pending = new Set(); let denied = 0, commits = 0, lockRetry = 0;
  const commit = () => {
    if (!pending.size) return;
    const files = [...pending];
    for (let i = 0; i < 60; i++) {
      const r = gitc(R, ['commit', '-q', '-m', `ko${K}`, '--'].concat(files));
      if (r.status === 0) break;
      if (!/index\.lock|unable to create|File exists/i.test(r.stderr)) { console.error('commit', r.stderr); break; }
      lockRetry++; nemu(50 + Math.floor(rnd() * 100));
    }
    commits++; pending.clear();
    gate('Bash', { command: `git commit -m ko${K} -- ` + files.join(' ') }, 'post');
  };
  for (let i = 0; i < OPS; i++) {
    const f = rnd() < 0.6 ? SHARED[Math.floor(rnd() * SHARED.length)] : `own/ko${K}-${Math.floor(rnd() * 2)}.txt`;
    if (gate('Edit', { file_path: R + '/' + f, old_string: 'x', new_string: 'y' })) { denied++; continue; }
    const p = path.join(R, f);
    const before = fs.readFileSync(p, 'utf8');
    nemu(40 + Math.floor(rnd() * 60)); // 読んでから書くまでの間（ここで他人が書くと消える）
    const line = `ko${K}-${i}`;
    fs.writeFileSync(p, before + line + '\n');
    wrote.push([f, line]); pending.add(f);
    if (i % 3 === 2) commit();
    process.stderr.write('.');
  }
  commit();
  process.stdout.write(JSON.stringify({ K, wrote, denied, commits, lockRetry }));
  process.exit(0);
}

const mode = process.argv[2] === 'nashi' ? 'nashi' : 'ari';
const R = fs.mkdtempSync(path.join(os.tmpdir(), 'w1827-h-')).replace(/\\/g, '/');
const st = fs.mkdtempSync(path.join(os.tmpdir(), 'w1827-hs-'));
for (const f of SHARED.concat([...Array(N).keys()].flatMap(k => [`own/ko${k}-0.txt`, `own/ko${k}-1.txt`]))) { fs.mkdirSync(path.dirname(path.join(R, f)), { recursive: true }); fs.writeFileSync(path.join(R, f), 'moto\n'); }
gitc(R, ['init', '-q']); gitc(R, ['add', '-A']); gitc(R, ['commit', '-qm', 'base']);
const t0 = Date.now();
const kids = [...Array(N).keys()].map(K => new Promise(res => {
  const c = cp.spawn(process.execPath, [__filename, 'ko', String(K), R, st, mode, String(OPS)]);
  let out = '', te = 0; c.stdout.on('data', d => out += d); c.stderr.on('data', d => te += String(d).split('.').length - 1);
  const kill = setTimeout(() => { c.kill(); }, 21000);
  c.on('close', code => { clearTimeout(kill); res({ K, code, out, te }); });
}));
Promise.all(kids).then(rs => {
  const sec = (Date.now() - t0) / 1000;
  let kieta = 0, kaita = 0, denied = 0, commits = 0, lockRetry = 0, susumanai = 0;
  for (const r of rs) {
    if (r.code !== 0 || !r.out) { susumanai++; console.log(`  働き手 ${r.K} は 21 秒で切った（済んだ手 ${r.te}/${OPS}）`); continue; }
    const o = JSON.parse(r.out); denied += o.denied; commits += o.commits; lockRetry += o.lockRetry;
    for (const [f, line] of o.wrote) { kaita++; if (!fs.readFileSync(path.join(R, f), 'utf8').split('\n').includes(line)) kieta++; }
  }
  let nokori = 0; try { nokori = fs.readdirSync(path.join(st, 'fuda')).filter(n => n.endsWith('.json')).length; } catch (e) { }
  const dirty = gitc(R, ['status', '--porcelain']).stdout.split('\n').filter(Boolean).length;
  let mirare = 0; try { mirare = fs.readFileSync(path.join(st, 'kiroku.log'), 'utf8').split('\n').filter(l => l.includes('mirarenakatta')).length; } catch (e) { }
  console.log(`見張り ${mode}：働き手 ${N}・一人 ${OPS} 手・書いた ${kaita}・断られた ${denied}・commit ${commits}（index.lock の待ち直し ${lockRetry}）・${sec.toFixed(1)} 秒`);
  console.log(`消えた書き込み ${kieta}／進まなくなった働き手 ${susumanai}／札の取り残し ${nokori}／commit されずに残った ${dirty}／見られなかった ${mirare}`);
  fs.rmSync(R, { recursive: true, force: true }); fs.rmSync(st, { recursive: true, force: true });
});
