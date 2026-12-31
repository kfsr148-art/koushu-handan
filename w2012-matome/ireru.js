#!/usr/bin/env node
'use strict';
// ireru.js（紙 2012）：二代目の今在る三つの台本に、itsutsu.js を呼ぶ行を足す／戻す。ireru31.ps1 から呼ばれる（手でも打てる）。
//   node ireru.js ireru  --root <家の .claude> [--commit <番号>]   … 入れる
//   node ireru.js modosu --root <家の .claude>                     … 戻す（控えた前の字に）
//   node ireru.js miru   --root <家の .claude>                     … 今どの形かを見るだけ
//   終わりの番号：0＝入れた・戻した・もう入っている／4＝字が読んだ時と違う（何も変えていない）／9＝ITSUTSU_TOMERU で途中で止めた（試しだけ）／2＝使い方
//
//   決め：
//   ・三つの台本の今の字（SHA256）が、この紙で読んだ字（MAE）と違えば、どれも変えずに止まる。
//   ・前の字は <root>/itsutsu/mae/<名>.<MAE の頭 12 字> に控える（wx・在れば同じ字かを見る）。-Modosu はそこから戻す。
//   ・入れた後の字（ATO）は MAE の字に決まった足し方をした物（ここで作り直して比べる）。今の字が ATO なら「もう入っている」。
//   ・途中で止まっても、一つずつ MAE か ATO のどちらかなので、打ち直せば続きから入る（戻すのも同じ）。
//   ・書く時は写しに書いてから名を替える。消すのは自分の写しだけ。
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const TARGETS = [
  {
    rel: 'nidaime-iki.ps1', mae: '0a3ff4ce5605c59cc250175e24969d41289692f00ad4bd958ec9bf60009233d8',
    edits: [
      { anchor: "  try { $kmF = Join-Path $Root 'nidaime-kami-matsu.json';", how: 'after', lines: [
        '  # w2012: the five dug-out watches (itsutsu.js writes <Root>/itsutsu/itsutsu-iki.json: counts and the last notices); no field when there is none',
        "  try { $itF = Join-Path $Root 'itsutsu\\itsutsu-iki.json'; if (Test-Path -LiteralPath $itF) { $itJ = ConvertFrom-Json ([IO.File]::ReadAllText($itF, $U8)); if ($itJ) { $sheet.itsutsu = $itJ } } } catch {}",
      ] },
      { anchor: "  # w1796: the third machine's watch", how: 'before', lines: [
        '  # w2012: start itsutsu.js iki hidden and never wait on it (it keeps its own lock and an 8.5-min floor); head and naka stages only',
        "  if ($Stage -eq 'head' -or $Stage -eq 'naka') { try { $itJs = Join-Path $Root 'itsutsu\\itsutsu.js'; if (Test-Path -LiteralPath $itJs) { $itNd = Get-Command node.exe -ErrorAction SilentlyContinue; if ($itNd) { $itP = Start-Process -FilePath $itNd.Source -ArgumentList @(('\"' + $itJs + '\"'), 'iki') -WindowStyle Hidden -PassThru; $itP.Dispose() } } } catch {} }",
      ] },
    ],
  },
  {
    rel: 'hooks-w1166/tome-kiroku.js', mae: '6b275d9b6d2f1d5a54aad7dd40e0165b43b879aa6a3dbce2646f191a58a16086',
    edits: [
      { anchor: 'if (r.stdout && r.stdout.length) process.stdout.write(r.stdout);', how: 'replace', lines: [
        'let so = r.stdout;   // 紙 2012（w2010-kimari）：まとめた PreToolUse で butsukari が通した時だけ、決まりの変わり目の知らせを足す（落ちたら元の字のまま）',
        "if (na === '#154-butsukari' && rest[0] === 'pre' && r.status === 0) { try { so = require(path.join(__dirname, '..', 'itsutsu', 'itsutsu.js')).maeTe(inp, so); } catch (e) { so = r.stdout; } }",
        'if (so && so.length) process.stdout.write(so);',
      ] },
    ],
  },
  {
    rel: 'hooks-w1811/tome-issho.js', mae: '75fec3942c1dd106eaccce733d461b44bf325134772886393b650cb3b22b5810',
    edits: [
      { anchor: '    const o = issho(JSON.parse(raw), false);', how: 'after', lines: [
        "    if (o && !o.dare) { try { const a = require(path.join(__dirname, '..', 'itsutsu', 'itsutsu.js')).tomari(JSON.parse(raw)); if (a) console.log(JSON.stringify(a)); } catch (e) { } }   // 紙 2012（w2007-akashi）：止まりの五つの欄・書き足しは一回まで",
      ] },
    ],
  },
];

const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const toki = (d = new Date()) => { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };

// MAE の字 → ATO の字（決まった足し方。行の終わりは元の字に合わせる）
function tasu(buf, t) {
  let s = buf.toString('utf8');
  const eol = s.includes('\r\n') ? '\r\n' : '\n';
  for (const e of t.edits) {
    const i = s.indexOf(e.anchor);
    if (i < 0 || s.indexOf(e.anchor, i + 1) >= 0) throw new Error(t.rel + '：目印が一つでない（' + e.anchor.slice(0, 40) + '）');
    const ls = i === 0 ? 0 : s.lastIndexOf('\n', i - 1) + 1;          // 目印の行の頭
    let le = s.indexOf('\n', i); le = le < 0 ? s.length : le + 1;      // 目印の行の次の頭
    const add = e.lines.join(eol) + eol;
    if (e.how === 'after') s = s.slice(0, le) + add + s.slice(le);
    else if (e.how === 'before') s = s.slice(0, ls) + add + s.slice(ls);
    else s = s.slice(0, ls) + add + s.slice(le);
  }
  return Buffer.from(s, 'utf8');
}
function oku(f, b) {
  const t = f + '.ireru-' + process.pid + '.tmp';
  fs.writeFileSync(t, b);
  for (let k = 0; ; k++) {
    try { fs.renameSync(t, f); return; } catch (e) {
      if ((e.code !== 'EPERM' && e.code !== 'EBUSY' && e.code !== 'EACCES') || k >= 100) { try { fs.unlinkSync(t); } catch (e2) { } throw e; }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
    }
  }
}
const maeF = (root, t) => path.join(root, 'itsutsu', 'mae', t.rel.replace(/[\\/]/g, '__') + '.' + t.mae.slice(0, 12));

// 一つずつの形：mae（読んだ字）／ato（入れた字）／chigau（どちらでもない）／nai
function katachi(root) {
  return TARGETS.map(t => {
    const f = path.join(root, t.rel);
    if (!fs.existsSync(f)) return { t, f, kata: 'nai', ima: '' };
    const b = fs.readFileSync(f), h = sha(b);
    if (h === t.mae) return { t, f, kata: 'mae', ima: h, b };
    const mf = maeF(root, t);
    let mb = null; try { mb = fs.readFileSync(mf); } catch (e) { }
    const mae = mb && sha(mb) === t.mae ? mb : null;
    // 控えが無くても、MAE の字は分からないので ATO と見ない（控えが在って、そこから作った字と同じ時だけ ATO）
    if (mae && sha(tasu(mae, t)) === h) return { t, f, kata: 'ato', ima: h, b, mae };
    return { t, f, kata: 'chigau', ima: h };
  });
}
function ireta(root) { try { return JSON.parse(fs.readFileSync(path.join(root, 'itsutsu', 'ireta.json'), 'utf8')); } catch (e) { return null; } }
function tomeru(n) { const s = process.env.ITSUTSU_TOMERU; if (s && Number(s) === n) { console.log('（試し：' + n + ' つ書いた所で止めた）'); process.exit(9); } }

function ireru(root, commit) {
  const ks = katachi(root);
  const bad = ks.filter(k => k.kata === 'chigau' || k.kata === 'nai');
  if (bad.length) {
    for (const k of bad) console.log('字が違う：' + k.t.rel + '（今 ' + (k.ima ? k.ima.slice(0, 12) : '無い') + '・読んだ時 ' + k.t.mae.slice(0, 12) + '）');
    console.log('何も変えずに止めた（三つとも、紙 2012 で読んだ字か入れた後の字の時だけ入れる）');
    return 4;
  }
  // ATO が作れるか（目印が一つずつ在るか）を、書く前に全部見る
  for (const k of ks) if (k.kata === 'mae') tasu(k.b, k.t);
  const md = path.join(root, 'itsutsu', 'mae'); fs.mkdirSync(md, { recursive: true });
  let n = 0;
  for (const k of ks) {
    if (k.kata === 'ato') { console.log('もう入っている：' + k.t.rel); continue; }
    const mf = maeF(root, k.t);
    try { fs.writeFileSync(mf, k.b, { flag: 'wx' }); } catch (e) { if (e.code !== 'EEXIST' || sha(fs.readFileSync(mf)) !== k.t.mae) throw e; }
    const nb = tasu(k.b, k.t);
    oku(k.f, nb); n++;
    console.log('入れた：' + k.t.rel + '（' + k.t.mae.slice(0, 12) + ' → ' + sha(nb).slice(0, 12) + '・前の字は itsutsu/mae に控えた）');
    tomeru(n);
  }
  const p = ireta(root) || {};
  const f = path.join(root, 'itsutsu', 'ireta.json');
  if (n || !p.at || p.modoshita) {
    const o = { v: 1, at: (p.at && !p.modoshita) ? p.at : toki(), commit: commit || p.commit || '', files: {} };
    for (const t of TARGETS) o.files[t.rel] = { mae: t.mae, ato: sha(fs.readFileSync(path.join(root, t.rel))) };
    oku(f, Buffer.from(JSON.stringify(o, null, 1) + '\n'));
  }
  console.log(n ? '入れた ' + n + ' つ・もう入っていた ' + (ks.length - n) + ' つ' : 'もう入っている（二度目・何も変えていない）');
  return 0;
}
function modosu(root) {
  const ks = katachi(root);
  const bad = ks.filter(k => k.kata === 'chigau' || k.kata === 'nai');
  if (bad.length) {
    for (const k of bad) console.log('字が違う：' + k.t.rel + '（今 ' + (k.ima ? k.ima.slice(0, 12) : '無い') + '）');
    console.log('何も戻さずに止めた（入れた後にほかの手で変わった物は戻さない）');
    return 4;
  }
  let n = 0;
  for (const k of ks) {
    if (k.kata === 'mae') { console.log('もう前の字：' + k.t.rel); continue; }
    oku(k.f, k.mae); n++;
    console.log('戻した：' + k.t.rel + '（→ ' + k.t.mae.slice(0, 12) + '）');
    tomeru(n);
  }
  const p = ireta(root);
  if (p && !p.modoshita) { p.modoshita = toki(); oku(path.join(root, 'itsutsu', 'ireta.json'), Buffer.from(JSON.stringify(p, null, 1) + '\n')); }
  console.log(n ? '戻した ' + n + ' つ（itsutsu/ の台本と記録は残す。呼ぶ所が無いので動かない）' : 'もう前の字（何も変えていない）');
  return 0;
}

module.exports = { TARGETS, tasu, katachi, sha };

if (require.main === module) {
  const a = process.argv.slice(2), g = k => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : undefined; };
  const root = g('root');
  if (!root || !['ireru', 'modosu', 'miru'].includes(a[0])) { console.log('使い方：node ireru.js ireru|modosu|miru --root <家の .claude> [--commit <番号>]'); process.exit(2); }
  try {
    if (a[0] === 'miru') { for (const k of katachi(root)) console.log(k.t.rel + '\t' + k.kata + '\t' + (k.ima || '').slice(0, 12)); process.exit(0); }
    process.exit(a[0] === 'ireru' ? ireru(root, g('commit')) : modosu(root));
  } catch (e) { console.log('落ちた：' + e.message); process.exit(3); }
}
