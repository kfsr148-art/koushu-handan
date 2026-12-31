#!/usr/bin/env node
'use strict';
// w2022-matome/tameshi/github-tameshi.js — 紙 2022 の 8：貼る一行（../ichigyou.txt）を一字も変えずに写しの家で打つ（GitHub から取る・SHA256 を比べる・入る・上げる）。
//   写しへ向けるのは環境の W2022_UTSUSHI（家）と W2022_FAKE_PUT（上げる先）だけ。30 分目の数えは切り離して起きるので、数えるのは 30 分後（偽の送り手の kekka に出る）。
//   node github-tameshi.js hairu <札> | nido <札> | modosu <札> | shachigau <札>
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const MATOME = path.dirname(__dirname), REAL = path.join(os.homedir(), '.claude');
const GO = ['kensan.js', 'nidaime-shigoto.ps1', 'push-mine.ps1', 'job-sync.js', 'itsutsu/nokori.js'];
const [te, fuda] = process.argv.slice(2);
const IE = path.join(os.tmpdir(), 'w2022-gh-' + fuda), FAKE = path.join(os.tmpdir(), 'w2022-gh-put-' + fuda);
const sha = f => { try { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch (e) { return null; } };
const kawari = JSON.parse(fs.readFileSync(path.join(MATOME, 'kawari.json'), 'utf8')).mato;
const jou = () => kawari.map(m => { const h = sha(path.join(IE, m.michi)); return h === m.mae ? 'mae' : h === m.ato ? 'ato' : 'chigau'; }).join(',');
let line = fs.readFileSync(path.join(MATOME, 'ichigyou.txt'), 'utf8').split(/\r?\n/).find(s => s.startsWith("$c='"));
const real0 = GO.map(f => sha(path.join(REAL, f))).join(',');
function utsu(l) {
  const t0 = Date.now();
  const r = cp.spawnSync('powershell.exe', ['-NoProfile', '-Command', l], { encoding: 'utf8', windowsHide: true, timeout: 27000, env: Object.assign({}, process.env, { W2022_UTSUSHI: IE, W2022_FAKE_PUT: FAKE }) });
  let md = ''; try { const rk = path.join(IE, 'rokutsu'); const ns = fs.readdirSync(rk).filter(n => /^ireru-kekka-.*\.md$/.test(n)).sort(); md = fs.readFileSync(path.join(rk, ns[ns.length - 1]), 'utf8'); } catch (e) { }
  return { code: r.status, out: (r.stdout || '') + (r.stderr || ''), md, s: (Date.now() - t0) / 1000 };
}
const puts = () => { try { return fs.readdirSync(path.join(FAKE, 'kekka')).filter(n => /^w2022-ireru33-/.test(n)).length; } catch (e) { return 0; } };
function kaku(gou, naka) { const s = [new Date().toISOString(), 'github-' + te, gou ? '合格' : '不合格', naka].join('\t'); fs.appendFileSync(path.join(__dirname, 'kekka-github-' + fuda + '.tsv'), s + '\n'); console.log(s); process.exitCode = gou ? 0 : 1; }
const realOk = () => GO.map(f => sha(path.join(REAL, f))).join(',') === real0;
if (te === 'hairu') {
  fs.mkdirSync(path.join(IE, 'itsutsu'), { recursive: true }); fs.mkdirSync(path.join(IE, 'iki'), { recursive: true });
  for (const f of GO) fs.copyFileSync(path.join(REAL, f), path.join(IE, f));
  const j0 = jou(), r = utsu(line), j = jou();
  const shaOk = (r.md.match(/^- ok /gm) || []).length;
  const kz = /started apart \(pid \d+\)/.test(r.md);
  kaku(j0 === 'mae,mae,mae,mae,mae' && r.code === 0 && j === 'ato,ato,ato,ato,ato' && shaOk === 8 && puts() === 1 && kz && realOk(), '前 ' + j0 + '・終わり ' + r.code + '・SHA256 合う ' + shaOk + '／8・後 ' + j + '・上げた ' + puts() + '・30 分目の数え ' + (kz ? '切り離して起きた' : '起きていない') + '・本物 ' + (realOk() ? '変わらない' : '変わった') + '・' + r.s + ' 秒');
} else if (te === 'nido') {
  const r = utsu(line), j = jou();
  kaku(r.code === 0 && j === 'ato,ato,ato,ato,ato' && /もう入っている/.test(r.md) && !/started apart/.test(r.md) && puts() === 2 && realOk(), '終わり ' + r.code + '・' + j + '・「もう入っている」' + (/もう入っている/.test(r.md) ? '在る' : '無い') + '・数えを二度起こさない ' + (!/started apart/.test(r.md) ? 'はい' : 'いいえ') + '・上げた 計 ' + puts());
} else if (te === 'modosu') {
  const c = line.match(/\$c='([0-9a-f]{40})'/)[1];
  const r = utsu("powershell -NoProfile -ExecutionPolicy Bypass -File \"$env:TEMP\\ireru33-" + c + ".ps1\" -Modosu"), j = jou();
  const same = GO.every(f => sha(path.join(IE, f)) === sha(path.join(REAL, f)));
  kaku(r.code === 0 && j === 'mae,mae,mae,mae,mae' && same && realOk(), '終わり ' + r.code + '・' + j + '・本物の今の字と ' + (same ? '同じ' : '違う'));
} else if (te === 'shachigau') {
  const before = jou(), l2 = line.replace(/\$h='([0-9a-f])/, (x, d) => "$h='" + (d === '0' ? '1' : '0'));
  const r = utsu(l2), j = jou();
  kaku(/SHA256 ga chigau/.test(r.out) && j === before && realOk(), '「SHA256 ga chigau」' + (/SHA256 ga chigau/.test(r.out) ? '出た' : '出ない') + '・家の字 ' + (j === before ? '同じ' : '変わった'));
} else { console.log('使い方：node github-tameshi.js hairu|nido|modosu|shachigau <札>'); process.exit(2); }
