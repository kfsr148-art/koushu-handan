// 紙 2001：ireru28.ps1 を一代目の家の写しで試す。node ireru28-tameshi.js <置き場> <組 1〜7>
//   元（-Src）は wt の HEAD から git show で取った LF の字（GitHub の raw と同じ字）。家は一代目の今の字（w1988-ichi/moto）を CRLF にした写し。
//   押しの錠の名は試しの名（本物の押しの錠に触らない）。kekka は上げない（-NoKekka）。本物の ~/.claude には何も書かない。
'use strict';
const cp = require('child_process'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const T = process.argv[2], G = process.argv[3];
const WT = path.resolve(__dirname, '..', '..');
const PS1 = path.join(__dirname, '..', 'ireru28.ps1');
const LOCK = 'Local\\ClaudeGitPushGate-w2001r';
const NAMES = ['push-mine.ps1', 'omosa-kazoe.js', 'kumo-set.ps1', 'block-wait.js', 'hataraki-dai.json'];
const SHORT = {
  '7979bf37': 'moto', '86f69e61': 'moto', 'f779c5c2': 'moto', '371ce025': 'moto',
  '455c31bc': 'ato', '97c697d1': 'ato', '534e34bc': 'ato', '176d35b9': 'ato', 'df391238': 'n4'
};
function show(rel) { return cp.execFileSync('git', ['-C', WT, 'show', 'HEAD:' + rel], { maxBuffer: 1 << 26 }); }
function sha(f) { if (!fs.existsSync(f)) return '(無い)'; return crypto.createHash('sha256').update(Buffer.from(fs.readFileSync(f).toString('latin1').replace(/\r/g, ''), 'latin1')).digest('hex'); }
function mei(f) { const h = sha(f); if (h === '(無い)') return h; if (SHORT[h.slice(0, 8)]) return SHORT[h.slice(0, 8)]; if (path.basename(f) === 'hataraki-dai.json') { try { return 'n' + JSON.parse(fs.readFileSync(f, 'utf8')).n; } catch (e) { } } return h.slice(0, 8); }
function katachi(h) { return NAMES.map(n => n.split('.')[0] + '=' + mei(path.join(h, n))).join(' '); }
function junbi() {
  const src = path.join(T, 'src');
  if (fs.existsSync(path.join(src, 'ok'))) return src;
  for (const r of ['w1988-ichi/ato/push-mine.ps1', 'w1988-ichi/ato/omosa-kazoe.js', 'w1988-ichi/ato/kumo-set.ps1', 'w1988-ichi/ato/block-wait.js', 'w1923-ichi/dai-ichidai.json',
    'w1988-ichi/moto/push-mine.ps1', 'w1988-ichi/moto/omosa-kazoe.js', 'w1988-ichi/moto/kumo-set.ps1', 'w1988-ichi/moto/block-wait.js', 'w1988-ichi/moto/git-push.ps1', 'w1946-ichi/ato/git-heavy.sh']) {
    const to = path.join(src, r); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, show(r));
  }
  const cl = path.join(T, 'clone'); fs.mkdirSync(cl, { recursive: true });
  cp.execFileSync('git', ['init', '-q', cl]); cp.execFileSync('git', ['-C', cl, 'config', 'core.hooksPath', '.githooks']);
  fs.writeFileSync(path.join(src, 'ok'), 'ok');
  return src;
}
const SRC = junbi();
function ie(name) {
  const h = path.join(T, 'ie-' + name);
  if (fs.existsSync(h)) return h;
  fs.mkdirSync(h, { recursive: true });
  for (const n of ['push-mine.ps1', 'omosa-kazoe.js', 'kumo-set.ps1', 'block-wait.js', 'git-push.ps1']) {
    fs.writeFileSync(path.join(h, n), Buffer.from(fs.readFileSync(path.join(SRC, 'w1988-ichi/moto', n)).toString('latin1').replace(/\r?\n/g, '\r\n'), 'latin1'));   // 一代目の家は CRLF
  }
  fs.copyFileSync(path.join(SRC, 'w1946-ichi/ato/git-heavy.sh'), path.join(h, 'git-heavy.sh'));
  fs.writeFileSync(path.join(h, 'machine-role.txt'), 'first\n');
  return h;
}
function run(h, more, label) {
  const a = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', PS1, '-Src', SRC, '-Ie', h, '-Clone', path.join(T, 'clone'), '-NoKekka', '-LockName', LOCK, '-WaitStepSec', '0.5', '-WaitMaxMin', '0.1'].concat(more || []);
  const mae = katachi(h);
  const r = cp.spawnSync('powershell.exe', a, { encoding: 'utf8', timeout: 25000, windowsHide: true });
  // 窓の字（cp932）でなく、家の ireru28.log（UTF-8）の一番新しい一行を読む
  let out = '(出が無い)';
  try { out = fs.readFileSync(path.join(h, 'ireru28.log'), 'utf8').split('\n').filter(l => /^20[0-9][0-9]-/.test(l)).pop() || out; } catch (e) { }
  console.log('[' + label + '] rc=' + r.status + '  ' + out.replace(/ 写し [^）]*/, ' 写し …'));
  console.log('    前 ' + mae);
  console.log('    後 ' + katachi(h));
  return r.status;
}
function sameBytes(h) {   // 戻った四つが一代目の今の家の字（CRLF）と一バイトも違わないか
  return ['push-mine.ps1', 'omosa-kazoe.js', 'kumo-set.ps1', 'block-wait.js'].every(n => fs.readFileSync(path.join(h, n)).equals(Buffer.from(fs.readFileSync(path.join(SRC, 'w1988-ichi/moto', n)).toString('latin1').replace(/\r?\n/g, '\r\n'), 'latin1')));
}
if (G === '1') { const h = ie('a'); run(h, [], '1 入る'); run(h, [], '2 二度入れる'); }
else if (G === '2') { const h = ie('a'); run(h, ['-Ninzuu', '3'], '3 人数を 3 に減らす'); run(h, ['-Ninzuu', '5'], '4 人数 5 は受けない'); }
else if (G === '3') { const h = ie('a'); run(h, ['-Modosu'], '5 戻す（一つ前の 4 人へ）'); run(h, ['-Modosu'], '6 二度戻す'); }
else if (G === '4') { const h = ie('b'); run(h, [], '7 入る'); run(h, ['-Modosu'], '8 戻す（一代目の今へ）'); console.log('    四つが入れる前の字と一バイトも違わない：' + sameBytes(h)); }
else if (G === '5') {
  const c = ie('c'); fs.appendFileSync(path.join(c, 'kumo-set.ps1'), '#x\r\n'); run(c, [], '9 指紋違い（kumo-set.ps1 に一行）');
  const d = ie('d'); fs.appendFileSync(path.join(d, 'git-push.ps1'), '#x\r\n'); run(d, [], '10 替えない物の指紋違い（git-push.ps1）');
  const e = ie('e'); fs.writeFileSync(path.join(e, 'machine-role.txt'), 'second\n'); run(e, [], '11 二代目の台');
}
else if (G === '6') {
  const f = ie('f'); run(f, ['-Otosu', 'naka'], '12 三つ目で落ちる'); console.log('    四つが入れる前の字と一バイトも違わない：' + sameBytes(f));
  const g = ie('g'); run(g, ['-Otosu', 'ato'], '13 置いた後に字が崩れる'); console.log('    四つが入れる前の字と一バイトも違わない：' + sameBytes(g));
}
else if (G === '7') {
  const h = ie('h');
  fs.writeFileSync(path.join(h, 'nidaime-shigoto.lock'), String(process.pid)); run(h, [], '14 紙の走りが動いたまま（6 秒で切る）');
  const s = cp.spawn('powershell.exe', ['-NoProfile', '-Command', 'Start-Sleep -Seconds 4'], { windowsHide: true, stdio: 'ignore' });
  fs.writeFileSync(path.join(h, 'nidaime-shigoto.lock'), String(s.pid)); run(h, [], '15 紙の走りが終わるのを待ってから入る');
}
