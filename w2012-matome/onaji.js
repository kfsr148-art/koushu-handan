#!/usr/bin/env node
'use strict';
// onaji.js（紙 2012 同）：五つを全部入れた二代目の家の写しで、12 人を同時に走らせる。node w2012-matome/onaji.js junbi <回> → hashiru <写し> [人数] → miru <写し>（一手 60 秒までなので三つに割る）
//   一人（node の子）＝一つの窓：入れた PreToolUse（tome-kiroku.js matome）を 7 回打ち、その間に 3 回、決まりの変わり目を控えに書く（kimari.js kaku）。
//   終わりに Stop（tome-issho.js）を二回。三人に一人は五つの欄が揃った止まり、ほかは欠けた止まり。
//   その間、親は itsutsu.js iki --force を二回と kazoe を一回、同じ写しへ打つ。
//   見る物：書き込みの失われ（控えの番号の抜け・重なり・記録の行の数）・間違った知らせ（渡すべきでない行・二度渡し・自分の行・
//     頼むべきでない書き足し・見逃し・輪／空回り／崩れ／残りの数）・壊れた覚え（itsutsu/ の中の JSON が全部読める・書きかけ・錠が残らない）。
const fs = require('fs'), path = require('path'), cp = require('child_process');
const IE = require('./ie.js');
const NAGA = 12, TE = 6, KAKU_AT = [1, 3, 5];
const SOROI = '止まり：\n- 何：push が通らない\n- 出た字：「exit 5」\n- 試した道：push-mine.ps1 ×1\n- 次：19:30\n- 足りない：本人の許し\nMARK: TOCHUU';
const KAKE = '調べた。まだ途中。\nMARK: TOCHUU';
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function ko(i, T) {
  const C = path.join(T, '.claude'), D = path.join(C, 'itsutsu'), sid = 'ko' + i;
  const env = Object.assign({}, process.env, { USERPROFILE: T, HOME: T });
  const W = path.join(T, 'Desktop', 'mahjong', 'wt', '1');
  const pre = () => cp.spawnSync(process.execPath, [path.join(C, 'hooks-w1166', 'tome-kiroku.js'), 'matome', path.join(C, 'hooks-w1166', 'butsukari.js'), path.join(C, 'hooks-w1166', 'kan-no-shiri.js')],
    { input: JSON.stringify({ session_id: sid, hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'echo ' + i }, cwd: W }), encoding: 'utf8', env, cwd: W, windowsHide: true, timeout: 30000 });
  const out = { i, kaita: [], uketa: [], yobi: 0, tome: [], err: [] };
  const uke = r => {
    if (r.status !== 0) out.err.push('pre ' + r.status + ' ' + (r.stderr || '').slice(0, 80));
    if (!r.stdout) return;
    try { const a = JSON.parse(r.stdout).hookSpecificOutput.additionalContext || ''; for (const m of a.matchAll(/・#(\d+) /g)) out.uketa.push(Number(m[1])); if (/控え無しで変わった/.test(a)) out.err.push('控え無しの知らせ'); }
    catch (e) { out.err.push('pre の字が JSON でない'); }
  };
  uke(pre()); out.yobi++;
  fs.writeFileSync(path.join(T, 'ready-' + i), '1');
  while (!fs.existsSync(path.join(T, 'go'))) sleep(20);
  for (let s = 0; s < TE; s++) {
    if (KAKU_AT.includes(s)) {
      const r = cp.spawnSync(process.execPath, [path.join(D, 'kimari.js'), 'kaku', '--dir', path.join(D, 'kimari'), '--dai', '二代目', '--sid', sid, '--mono', 'CLAUDE.md', '--youten', sid + ' の変わり ' + s], { encoding: 'utf8', env, windowsHide: true });
      const m = /#(\d+)/.exec(r.stdout || ''); if (m) out.kaita.push(Number(m[1])); else out.err.push('kaku ' + (r.stdout || '').trim());
    }
    uke(pre()); out.yobi++;
  }
  const msg = i % 3 === 0 ? SOROI : KAKE;
  for (let k = 0; k < 2; k++) {
    const r = cp.spawnSync(process.execPath, [path.join(C, 'hooks-w1811', 'tome-issho.js')], { input: JSON.stringify({ session_id: sid, hook_event_name: 'Stop', stop_hook_active: k > 0, last_assistant_message: msg, cwd: W }), encoding: 'utf8', env, windowsHide: true, timeout: 30000 });
    out.tome.push(/"decision":"block"/.test(r.stdout || '') && /書き足して/.test(r.stdout || ''));
  }
  out.soroi = i % 3 === 0;
  process.stdout.write(JSON.stringify(out));
}

// 一手の前面は 60 秒までなので三つに割る：junbi（写しを作って入れる）→ hashiru（12 人と見を同時に）→ miru（数える）
function junbi(kai) {
  const t0 = Date.now();
  const ie = IE.tsukuru('onaji' + kai);
  const r0 = IE.ireru31(ie, ['-NoPut']);
  if (r0.code !== 0) { console.log('入らない：' + r0.out.slice(-200)); process.exit(1); }
  fs.writeFileSync(path.join(ie.T, 'onaji.json'), JSON.stringify({ kai, tIre: Date.now() - t0 }));
  console.log(ie.T);
}
const ieOf = T => ({ T, C: path.join(T, '.claude'), env: Object.assign({}, process.env, { USERPROFILE: T, HOME: T, ITSUTSU_UTSUSHI: '', ITSUTSU_FAKE_PUT: path.join(T, 'put') }) });
async function hashiru(T, n) {
  const ie = ieOf(T), D = path.join(ie.C, 'itsutsu');
  const run = args => new Promise(res => { const p = cp.spawn(process.execPath, args, { env: ie.env, windowsHide: true }); let o = '', e = ''; p.stdout.on('data', d => o += d); p.stderr.on('data', d => e += d); p.on('close', c => res({ c, o, e })); });
  const kids = []; for (let i = 0; i < n; i++) kids.push(run([__filename, 'ko', String(i), ie.T]));
  while (fs.readdirSync(ie.T).filter(x => x.startsWith('ready-')).length < n) await new Promise(r => setTimeout(r, 30));
  const t1 = Date.now();
  fs.writeFileSync(path.join(ie.T, 'go'), '1');
  // 見（iki）は二回を 12 人と重ねて打ち、kazoe を一回（同じ写しの覚えを同時に読み書きする）
  const hub = (async () => { const a = []; for (let k = 0; k < 2; k++) a.push(await run([path.join(D, 'itsutsu.js'), 'iki', '--force', '--json'])); a.push(await run([path.join(D, 'itsutsu.js'), 'kazoe'])); return a; })();
  const res = (await Promise.all(kids)).map(x => { try { return JSON.parse(x.o); } catch (e) { return { err: ['子の字が読めない（' + x.c + '）' + (x.e || '').replace(/\s+/g, ' ').slice(0, 160)] }; } });
  const hubR = await hub;
  fs.writeFileSync(path.join(T, 'hashiru.json'), JSON.stringify({ n, res, hubR, tDo: Date.now() - t1 }));
  console.log('走った ' + n + ' 人・' + (Date.now() - t1) + ' ms');
}
function oya(T) {
  const ie = ieOf(T), D = path.join(ie.C, 'itsutsu');
  const { kai, tIre } = JSON.parse(fs.readFileSync(path.join(T, 'onaji.json'), 'utf8'));
  const { n, res, hubR, tDo } = JSON.parse(fs.readFileSync(path.join(T, 'hashiru.json'), 'utf8'));
  // 残りを渡し切る（一回 20 行まで・自分の行は除く）：子ごとに、同じ窓の id で親が打ち足す
  const kimari = require(path.join(D, 'kimari.js'));
  for (const x of res) for (let k = 0; k < 10; k++) { const w = kimari.watasu({ dir: path.join(D, 'kimari'), sid: 'ko' + x.i }); if (!w.gyo.length) break; for (const g of w.gyo) x.uketa.push(g.no); }
  // ---- 書き込みの失われ ----
  const tsv = kimari.yomu(path.join(D, 'kimari'));
  const nos = tsv.map(x => x.no), kaita = [].concat(...res.map(x => x.kaita || []));
  let ushinai = 0;
  ushinai += kaita.length - new Set(kaita).size;                                     // 同じ番号を二人に
  for (let k = 1; k <= nos.length; k++) if (nos[k - 1] !== k) { ushinai++; break; }   // 番号の抜け・重なり
  for (const no of kaita) if (!nos.includes(no)) ushinai++;                           // 書いたのに控えに無い
  if (nos.length !== kaita.length) ushinai += Math.abs(nos.length - kaita.length);
  const kr = fs.readFileSync(path.join(D, 'kiroku.tsv'), 'utf8').split('\n'); kr.pop();
  const krBad = kr.filter(l => l.split('\t').length !== 5).length; ushinai += krBad;  // 混ざった・切れた行
  const kc = (s, k) => kr.map(l => l.split('\t')).filter(c => c[1] === s && c[2] === k).length;
  const tomeN = res.reduce((a, x) => a + (x.tome || []).filter(Boolean).length, 0);
  if (kc('akashi', 'shirase') !== tomeN) ushinai++;
  const ukeN = res.reduce((a, x) => a + (x.uketa || []).length, 0);
  // ---- 間違った知らせ ----
  let machigai = 0, minogashi = 0, nido = 0;
  for (const x of res) {
    const sid = 'ko' + x.i, want = new Set(tsv.filter(t => t.sid !== sid).map(t => t.no)), got = x.uketa || [];
    nido += got.length - new Set(got).size;
    for (const g of new Set(got)) if (!want.has(g)) machigai++;
    for (const w of want) if (!got.includes(w)) minogashi++;
    const tw = x.soroi ? [false, false] : [true, false];
    (x.tome || []).forEach((b, k) => { if (b && !tw[k]) machigai++; if (!b && tw[k]) minogashi++; });
  }
  machigai += nido;
  const hubN = { wa: kc('wa', 'shirase'), karamawari: kc('karamawari', 'shirase'), saikaku: kc('saikaku', 'shirase'), nokori: kc('nokori', 'shirase') };
  const hubWant = { wa: 1, karamawari: 1, saikaku: 1, nokori: 0 };
  for (const s of Object.keys(hubWant)) { if (hubN[s] > hubWant[s]) machigai += hubN[s] - hubWant[s]; if (hubN[s] < hubWant[s]) minogashi += hubWant[s] - hubN[s]; }
  const hubOchi = ['wa', 'karamawari', 'saikaku', 'nokori'].reduce((a, s) => a + kc(s, 'ochita'), 0);
  // ---- 壊れた覚え ----
  let kowareta = 0; const kw = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (!/^(ireru-tmp|mae|saikaku-kekka)$/.test(e.name)) walk(p); } else {
    if (/\.json$/.test(e.name)) { try { JSON.parse(fs.readFileSync(p, 'utf8')); } catch (er) { kowareta++; kw.push(e.name); } }
    if (/\.(tmp|lock)$/.test(e.name) || /\.kire\./.test(e.name)) { kowareta++; kw.push(e.name); }
  } } };
  walk(D);
  const err = [].concat(...res.map(x => x.err || []));
  const hubMs = hubR.slice(0, 2).map(h => { try { return JSON.parse(h.o).ms; } catch (e) { return '?'; } });
  const ok = !ushinai && !machigai && !minogashi && !kowareta && !err.length && !hubOchi;
  console.log(`| ${kai} | ${n} | ${tsv.length} | ${ukeN} | ${tomeN} | ${ushinai} | ${machigai} | ${minogashi} | ${kowareta} | 輪 ${hubN.wa}・空回り ${hubN.karamawari}・崩れ ${hubN.saikaku}・残り ${hubN.nokori} | ${hubOchi} | ${tIre} ms・${tDo} ms（iki ${hubMs.join('/')} ms） | ${ok ? '合う' : '合わない'} |`);
  if (err.length || kw.length) console.log('（' + err.slice(0, 5).join(' / ') + ' ' + kw.slice(0, 5).join(',') + '）');
  process.exitCode = ok ? 0 : 1;
}

const A = process.argv.slice(2);
if (A[0] === 'ko') ko(Number(A[1]), A[2]);
else if (A[0] === 'junbi') junbi(A[1] || '1');
else if (A[0] === 'hashiru') hashiru(A[1], Number(A[2]) || NAGA);
else if (A[0] === 'miru') {
  console.log('| 回 | 人 | 控えの行 | 渡した行 | 書き足しを頼んだ | 書き込みの失われ | 間違った知らせ | 見逃し | 壊れた覚え | 見の知らせ | 見の落ち | 入れる・同時の秒 | 答え |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  oya(A[1]);
} else {
  console.log('使い方：node onaji.js junbi <回>（写しの道を出す）→ node onaji.js hashiru <写し> [人数]→ node onaji.js miru <写し>'); process.exitCode = 2;
}
