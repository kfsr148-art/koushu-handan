// kakeru.js <T> <組の名> — 紙 1905 の写しで、組（kumi.json の一つ）の紙を同時に起こし、終わったら数える。
//   紙ごとに hito.ps1 を一本の powershell で起こす（HOME・USERPROFILE は写しの家・secret-gate の記録も写しの中）。
//   数え：押せた・止まった・待った（押し直し）・失った変更。失った変更＝紙の字（text）が
//   遠くの main・clone の枝・作業場のファイル・stash のどこにも無い物。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
// 紙 1922：空きメモリ（os.freemem＝この台の使える物理メモリ）を 0.5 秒おきに見て一番少ない時を出す。押しの錠の待ち秒（push-mine の「錠を待った」・枝を切る前の fetch の待ち）を紙ごとに出す。
const [T, kumiNa, capS] = process.argv.slice(2);
const kumi = JSON.parse(fs.readFileSync(path.join(__dirname, 'kumi.json'), 'utf8'))[kumiNa];
if (!kumi) { console.error('組が無い：' + kumiNa); process.exit(2); }
const CAP = Number(capS || 600) * 1000;
const env = Object.assign({}, process.env, { HOME: path.join(T, 'home'), USERPROFILE: path.join(T, 'home'), SECRET_GATE_LOG: path.join(T, 'secret-gate.log') });
const t0 = Date.now(); const kids = [];
const mem0 = os.freemem(); let memMin = mem0, memMinAt = 0;
const memT = setInterval(() => { const f = os.freemem(); if (f < memMin) { memMin = f; memMinAt = (Date.now() - t0) / 1000; } }, 500);
for (const k of kumi) {
  const a = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'hito.ps1'), '-T', T, '-Paper', k.paper, '-File', k.file, '-Line', String(k.line || 0), '-Text', k.text];
  if (k.kiru) a.push('-Kiru', k.kiru);
  if (k.mouichidai) a.push('-Mouichidai');
  if (k.delay) a.push('-DelayMs', String(k.delay));
  const e2 = Object.assign({}, env, k.env || {});
  kids.push(new Promise(res => { const p = cp.spawn('powershell.exe', a, { env: e2, windowsHide: true, stdio: 'ignore' }); const tm = setTimeout(() => { try { cp.spawnSync('taskkill', ['/T', '/F', '/PID', String(p.pid)], { windowsHide: true }); } catch (e) { } res('kill'); }, CAP); p.on('exit', c => { clearTimeout(tm); res(c); }); }));
}
Promise.all(kids).then(codes => {
  clearInterval(memT);
  const wall = ((Date.now() - t0) / 1000).toFixed(1);
  const g = (cwd, args) => { const r = cp.spawnSync('git', ['-C', cwd].concat(args), { encoding: 'utf8', env }); return r.status === 0 ? r.stdout : null; };
  const clone = path.join(T, 'koushu-handan'), toi = path.join(T, 'toi.git');
  const heads = (g(clone, ['for-each-ref', '--format=%(refname)', 'refs/heads']) || '').split('\n').filter(Boolean);
  const wts = fs.existsSync(path.join(T, 'wt')) ? fs.readdirSync(path.join(T, 'wt')).filter(n => /^[0-9]+$/.test(n)).map(n => path.join(T, 'wt', n)) : [];
  const stashes = (g(clone, ['stash', 'list', '--format=%H']) || '').split('\n').filter(Boolean);
  const rows = []; let n = { oshita: 0, tomatta: 0, nashi: 0, ushinai: 0, matta: 0 }; const lockW = [], edaW = [];
  for (const k of kumi) {
    let r = {}; try { r = JSON.parse(fs.readFileSync(path.join(T, 'kekka', k.paper + '.json'), 'utf8').replace(/^\uFEFF/, '')); } catch (e) { r = { kekka: 'kekka-nashi' }; }
    const tok = k.text; let doko = '';
    if (g(toi, ['grep', '-q', '-F', tok, 'main']) !== null) doko = 'toi main';
    if (!doko) for (const h of heads) if (g(clone, ['grep', '-q', '-F', tok, h]) !== null) { doko = 'eda ' + h.replace('refs/heads/', ''); break; }
    if (!doko) for (const w of wts) { const f = path.join(w, k.file); try { if (fs.readFileSync(f, 'utf8').includes(tok)) { doko = 'sagyouba ' + path.basename(w) + '（commit 前）'; break; } } catch (e) { } }
    if (!doko && g(clone, ['grep', '-q', '-F', tok, ':']) !== null) doko = 'clone の索引';
    if (!doko) for (const s of stashes) if (g(clone, ['grep', '-q', '-F', tok, s]) !== null) { doko = 'stash'; break; }
    if (!doko && k.mouichidai) { const m = path.join(T, 'mouichidai', 'koushu-handan'); if (g(m, ['grep', '-q', '-F', tok, 'HEAD']) !== null) doko = 'mouichidai HEAD'; }
    if (!doko) n.ushinai++;
    const retry = ((r.push_tail || []).join('\n').match(/押し直し [0-9]+\//g) || []).length;
    if (r.kekka === 'oshita') n.oshita++; else if (r.kekka === 'no-place') n.nashi++; else n.tomatta++;
    n.matta += retry;
    if (!k.mouichidai || r.lock_wait_s !== undefined) lockW.push([k.paper, Number(r.lock_wait_s || 0)]);
    const em = String(r.eda_note || '').match(/push lock waited ([0-9.]+) s/); if (em) edaW.push([k.paper, Number(em[1])]);
    rows.push([k.paper, r.slot || '-', (codes[kumi.indexOf(k)] === 'kill' ? 'kirareta@' + (r.stage || '?') + '/' : '') + r.kekka, r.push_code === undefined ? '-' : r.push_code, retry, ((r.ms || 0) / 1000).toFixed(1), doko || '★無い', (r.why || (r.push_tail || []).slice(-2).join(' / ') || '').slice(0, 140)]);
  }
  console.log('組 ' + kumiNa + '・紙 ' + kumi.length + '・終わるまで ' + wall + ' 秒・起こした番号 ' + codes.join(','));
  console.log('紙\t場所\t結果\t押しの番号\t押し直し\t秒\t変更の在りか\t終わりの字');
  for (const r of rows) console.log(r.join('\t'));
  console.log('押せた ' + n.oshita + '・止まった ' + n.tomatta + '・場所が無く取らなかった ' + n.nashi + '・押し直し ' + n.matta + '・失った変更 ' + n.ushinai);
  const mx = a => a.reduce((m, x) => x[1] > m[1] ? x : m, ['-', 0]); const sm = a => a.reduce((t, x) => t + x[1], 0);
  console.log('押しの錠の待ち（push-mine・秒）：一番長い ' + mx(lockW)[1] + '（' + mx(lockW)[0] + '）・合わせて ' + sm(lockW).toFixed(1) + '・紙ごと ' + lockW.map(x => x[0] + '=' + x[1]).join(' '));
  console.log('枝を切る前の fetch の押しの錠の待ち（秒）：一番長い ' + mx(edaW)[1] + '（' + mx(edaW)[0] + '）・合わせて ' + sm(edaW).toFixed(1));
  console.log('空きメモリ（os.freemem）：始め ' + Math.round(mem0 / 1048576) + ' MB・一番少ない ' + Math.round(memMin / 1048576) + ' MB（始めから ' + memMinAt.toFixed(1) + ' 秒）');
  console.log('toi main：' + (g(toi, ['log', '--format=%h %s', 'main']) || '').trim().split('\n').join(' | '));
});
