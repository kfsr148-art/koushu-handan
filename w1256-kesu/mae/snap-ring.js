// snap-ring.js — VAIO の写しの撮りため（2026-11-26・枠 三百四十①・本人の決め）。
//   5分おき（idle-wake.js が毎分見て、前から300秒たっていれば切り離して呼ぶ）に、vaio-look.js と同じ中身の写しを撮り、
//   koushu-state の senko/snap-ring/<YYYYMMDD-HHMMSS>.md に置いて直近6枚だけ残す（古い物から消す）。
//   目的：前後で比べて、窓が本当に考えているか／画面に古い字が残っているだけかを、センコが見分ける。
//   ＊読むだけ・窓は起こさない・札も digest も作らない・vaio-snap.md は書き替えない・1分の制限（vaio-look-last.txt）には触れない。
//   ＊置き場は koushu-state の senko/ のフォルダ（Pages）。『senko 枝（ブランチ）』は鈴の枝なので、そこへは書かない（頭が変わると鈴が鳴る）。
//   作り値：SR_HOME・SR_STATE（koushu-state の代わり）・SR_NOPUSH・SR_NOW・SR_KEEP・SR_LOOK（vaio-look.js の道）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const HOME = process.env.SR_HOME || path.join(os.homedir(), '.claude');
const STATE = (process.env.SR_STATE || 'C:/Users/kokoa/Desktop/mahjong/koushu-state').replace(/\\/g, '/');
const KEEP = Number(process.env.SR_KEEP) || 6;
const NOW = Number(process.env.SR_NOW) || Math.floor(Date.now() / 1000);
const z2 = n => (n < 10 ? '0' : '') + n;
const d = new Date(NOW * 1000);
const name = d.getFullYear() + z2(d.getMonth() + 1) + z2(d.getDate()) + '-' + z2(d.getHours()) + z2(d.getMinutes()) + z2(d.getSeconds()) + '.md';
const LASTF = path.join(HOME, 'snap-ring-last.txt');
function main() {
  fs.writeFileSync(LASTF, String(NOW));
  const tmp = path.join(os.tmpdir(), 'koushu-ring-' + NOW + '.md'), tmp2 = tmp + '.2';
  const env = Object.assign({}, process.env, { VL_RING: '1', VL_OUT: tmp, VL_OUT2: tmp2, VL_VIA: '撮りため（5分おき・senko/snap-ring）', VL_ASK: '' });
  const r = cp.spawnSync(process.execPath, [process.env.SR_LOOK || path.join(HOME, 'vaio-look.js')], { env: env, encoding: 'utf8', timeout: 120000, windowsHide: true });
  if (!fs.existsSync(tmp)) { return '写しが撮れなかった：' + String(r.stdout || r.stderr || '').slice(0, 80); }
  const dir = path.join(STATE, 'senko', 'snap-ring');
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(tmp, path.join(dir, name));
  try { fs.unlinkSync(tmp); fs.unlinkSync(tmp2); } catch (e) { }
  const all = fs.readdirSync(dir).filter(f => /^[0-9]{8}-[0-9]{6}\.md$/.test(f)).sort();
  const old = all.slice(0, Math.max(0, all.length - KEEP));
  old.forEach(f => { try { fs.unlinkSync(path.join(dir, f)); } catch (e) { } });
  let extra = [];
  /* 枠 三百四十一②：公開の版（koushu-handan の ver.txt）が変わった最初の撮りためを、版の名で senko/advice-sample/<版>-vaio-snap.md にも残す（変な所がどの版から出たか突き合わせる元） */
  try {
    const verNow = (fs.readFileSync(process.env.SR_VER || 'C:/Users/kokoa/Desktop/mahjong/koushu-handan/ver.txt', 'utf8').match(/[0-9]+/) || [''])[0];
    const vf = path.join(HOME, 'snap-ring-ver.txt');
    let vlast = ''; try { vlast = fs.readFileSync(vf, 'utf8').trim(); } catch (e) { }
    if (verNow && verNow !== vlast) {
      const vd = path.join(STATE, 'senko', 'advice-sample'); fs.mkdirSync(vd, { recursive: true });
      fs.copyFileSync(path.join(dir, name), path.join(vd, verNow + '-vaio-snap.md'));
      extra.push('senko/advice-sample/' + verNow + '-vaio-snap.md'); fs.writeFileSync(vf, verNow);
    }
  } catch (e) { }
  /* 枠 三百四十三①：撮りためが動いた刻を脈（senko/beats.json）に書く（5分おき・猶予10分） */
  try { extra.push(require(path.join(HOME, 'beats.js')).touch(STATE, 'snap-ring', { label: 'VAIOの写しの撮りため', every: 5, grace: 10 }, NOW)); } catch (e) { }
  const paths = [].concat(all.slice(old.length), old).map(f => 'senko/snap-ring/' + f).concat(extra);
  if (process.env.SR_NOPUSH) { return '置いた（押さない）：' + all.slice(old.length).join(' ') + '／消した ' + old.length; }
  const ps = ". '" + path.join(HOME, 'git-push.ps1').replace(/\\/g, '/') + "'; Git-CommitPush -Repo '" + STATE + "' -Paths @(" + paths.map(p => "'" + p + "'").join(',') + ") -Message 'snap-ring: 撮りため' -Who 'snap-ring'";
  cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ps], { encoding: 'utf8', timeout: 120000, windowsHide: true });
  return '撮りためた：' + name + '（残り ' + (all.length - old.length) + '枚・消した ' + old.length + '）';
}
try { const m = main(); try { fs.appendFileSync(path.join(HOME, 'snap-ring.log'), d.toLocaleString('sv-SE') + '\t' + m + '\n'); } catch (e) { } process.stdout.write(m + '\n'); } catch (e) { process.stdout.write('例外：' + String(e && e.message || e).slice(0, 80) + '\n'); }
