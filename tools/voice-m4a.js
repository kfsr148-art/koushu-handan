#!/usr/bin/env node
/* tools/voice-m4a.js — 助言の声を AAC（m4a・24kHz・mono・48kbps）で作る（2026-11-18・y1118-0400 の枠：声の詰め方を変える）
   ＊雲（voice-m4a.yml）の分割（SHARD／SHARDS）で回す。名簿を並べて、番号が自分の分担の物だけを作る。
   ＊種類（KIND）
       dial    … voice-plan/dial.txt（方言の声。名は advy-<印>.wav.wav）→ VOICEVOX ずんだもんで作り、整えて AAC へ
       parts   … voice-plan/parts.txt（人格の部品の声）→ 同上
       convert … リポジトリ直下の今の声（adv*.wav.wav・IMA ADPCM）を復号して AAC へ（VOICEVOX は使わない）。advy は台本 voice-plan/dial.txt にある物だけ
       level   … 枠 707：今ある声（voice/ の下の .m4a・名簿は tools/w707-loud.js と同じ範囲）を作り直さず、大きさだけ -16 LUFS・-1 dBTP に整えて同じ道で書き戻す（$OUT_DIR/<根からの道>）。もう -16±1 LUFS・-1 dBTP 以下の物は書かない
   ＊枠 707：作る声は全部 toM4a で -16 LUFS・-1 dBTP に整える（levelFilter。3 秒以上は loudnorm の二度通し、3 秒未満は volume＋alimiter）
   ＊出力 … $OUT_DIR（既定 reports/voice-m4a-out-s<番号>）/<名から .wav.wav を除いた物>.m4a
   ＊もう直下か reports/voice-m4a-out に在る物は作らない（続きから）。
   ＊整え方は scratchpad/jobs/voice-advice-dial.js と同じ（前後の無音を余白 0.03 秒まで詰め、声の二乗平均を 1700 に揃え、端 8ms をなめらかに）。 */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const ADPCM = require(path.join(ROOT, 'adpcm.js'));
const KIND = process.env.KIND || 'dial', SHARD = Number(process.env.SHARD || 0), SHARDS = Number(process.env.SHARDS || 1);
const OUT = process.env.OUT_DIR || path.join(ROOT, 'reports', 'voice-m4a-out-s' + SHARD);
const MAX_SEC = Number(process.env.MAX_SEC || 1380), BITRATE = process.env.BITRATE || '24k'   /* 2026-11-25（枠 二百九十六）：48k → 24k（公開の荷を軽く保つ・本人の決め） */;
const BASE = 'http://127.0.0.1:50021', SPEAKER = Number(process.env.VV_SPEAKER || 3);
const RATE = 24000, THR = 500, TARGET_RMS = 1700, PAD = 0.03, FADE = 0.008;
if (require.main === module) { fs.mkdirSync(OUT, { recursive: true }); }   // 枠 707：試し（tools/w707-level-test.js）が読み込むだけの時は作らない
const sh = (c, o) => cp.execSync(c, Object.assign({ stdio: 'inherit' }, o || {}));
function wavFromPcm(s) { const b = Buffer.alloc(44 + s.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + s.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(s.length * 2, 40); for (let i = 0; i < s.length; i++) { b.writeInt16LE(s[i], 44 + i * 2); } return b; }
/* 枠 707：大きさの整え（-16 LUFS・-1 dBTP）。新しく作る声（toM4a）も、今ある声の整え（KIND=level）もここを通す。
   ＊測り：loudnorm の一度目（print_format=json）。3 秒に満たない声は PCM を繰り返して 6 秒以上にしてから測る
     （積分は 400ms の区切りで数えるので、短い声は値が揺れ、0.4 秒未満は -70 に張り付く。繰り返しても声そのものの大きさは変わらない）。
   ＊かけ方：3 秒以上＝loudnorm の二度目（測った値を渡す・linear=true。山が収まらない時は loudnorm が自分で dynamic に落ちる）。
             3 秒未満＝volume（-16 との差）＋ alimiter（0.841＝-1.5 dBFS）。
     狙いの山は -1.5（loudnorm の TP も -1.5）。AAC に焼くと山が少し上がるので、-1 dBTP を越えない余りを 0.5 dB 取る。
   ＊整えない：測れない（-inf・nan・-60 より小）声と、もう -16±1 LUFS で山が -1 dBTP 以下の声（二度通しても崩れない）。 */
const LN_I = -16, LN_TP = -1.5, TP_MAX = -1, LN_LRA = 11, LONG_SEC = 3, LOOP_SEC = 6, LIM = 0.841, KEEP_LU = 1;
const ffAsync = (args, input) => new Promise((res, rej) => {   // ffmpeg を一本回す（{stdout: Buffer, stderr: 字}）
  const c = cp.spawn('ffmpeg', args, { stdio: ['pipe', 'pipe', 'pipe'] }), out = [], err = [];
  const tm = setTimeout(() => { try { c.kill('SIGKILL'); } catch (e) { /* */ } }, 60000);
  c.stdout.on('data', d => out.push(d)); c.stderr.on('data', d => err.push(d)); c.on('error', e => { clearTimeout(tm); rej(e); });
  c.on('close', code => { clearTimeout(tm); const r = { stdout: Buffer.concat(out), stderr: Buffer.concat(err).toString() }; if (code === 0) { res(r); } else { rej(new Error('ffmpeg ' + code + ' ' + r.stderr.slice(-200))); } });
  c.stdin.on('error', () => { /* 先に閉じられても構わない */ }); c.stdin.end(input || undefined);
});
function loopPcm(pcm) { const need = Math.ceil(LOOP_SEC * RATE); if (!pcm.length || pcm.length >= need) { return pcm; } const o = new Int16Array(Math.ceil(need / pcm.length) * pcm.length); for (let i = 0; i < o.length; i += pcm.length) { o.set(pcm, i); } return o; }
function measureArgs() { return ['-hide_banner', '-nostats', '-f', 'wav', '-i', 'pipe:0', '-af', 'loudnorm=I=' + LN_I + ':TP=' + LN_TP + ':LRA=' + LN_LRA + ':print_format=json', '-f', 'null', '-']; }
function parseLoudnorm(err) { const a = err.lastIndexOf('{'), b = err.lastIndexOf('}'); if (a < 0 || b < a) { return null; } let j; try { j = JSON.parse(err.slice(a, b + 1)); } catch (e) { return null; } const n = k => Number(j[k]); return { i: n('input_i'), tp: n('input_tp'), lra: n('input_lra'), thresh: n('input_thresh'), offset: n('target_offset') }; }
async function measurePcm(pcm, ff) { const dur = pcm.length / RATE; const r = await (ff || ffAsync)(measureArgs(), wavFromPcm(dur < LONG_SEC ? loopPcm(pcm) : pcm)); return { dur, m: parseLoudnorm(r.stderr) }; }
function levelFilter(dur, m, ceil, gain) {   // → { af: 濾しの字（整えない時は null）, why }。枠 707 の二：ceil＝山の狙い（既定 LN_TP）。焼いた後に山が -1 を越えたら下げて焼き直す
  if (!m || !isFinite(m.i) || m.i < -60) { return { af: null, why: '測れない' }; }
  if (Math.abs(m.i - LN_I) <= KEEP_LU && isFinite(m.tp) && m.tp <= TP_MAX) { return { af: null, why: 'もう揃っている' }; }
  if (dur >= LONG_SEC && [m.tp, m.lra, m.thresh, m.offset].every(isFinite)) {
    const c = isFinite(ceil) ? ceil : LN_TP, g = isFinite(gain) ? gain : 0; if (c < LN_TP || g) { return { af: 'volume=' + (Math.round((LN_I - m.i + g) * 100) / 100) + 'dB,' + tpLimit(Math.pow(10, c / 20)), why: 'volume' }; }
    return { af: 'loudnorm=I=' + LN_I + ':TP=' + LN_TP + ':LRA=' + LN_LRA + ':measured_I=' + m.i + ':measured_TP=' + m.tp + ':measured_LRA=' + m.lra + ':measured_thresh=' + m.thresh + ':offset=' + m.offset + ':linear=true', why: 'loudnorm' };
  }
  const c2 = isFinite(ceil) ? ceil : LN_TP, g2 = isFinite(gain) ? gain : 0;
  return { af: 'volume=' + (Math.round((LN_I - m.i + g2) * 100) / 100) + 'dB,' + tpLimit(c2 < LN_TP ? Math.pow(10, c2 / 20) : LIM), why: 'volume' };
}
/* 枠 707 の四：三度目の雲（ebur で測って五度まで焼き直す）でも、山の越えが 350 本（最大 +4.6）残った。alimiter は標本の山しか抑えないので、
   強く押し上げた短い声で AAC が数 dB 越える。リミッタの前後で 4 倍に上げ下げして、真の山（true peak）で抑える。 */
function tpLimit(lin) { return 'aresample=' + (RATE * 4) + ',alimiter=limit=' + (Math.round(lin * 1000) / 1000) + ':attack=1:release=50:level=false,aresample=' + RATE; }
function encodeArgs(af, outPath) { return ['-y', '-loglevel', 'error', '-f', 'wav', '-i', 'pipe:0'].concat(af ? ['-af', af] : []).concat(['-c:a', 'aac', '-profile:a', 'aac_low', '-b:a', BITRATE, '-ar', String(RATE), '-ac', '1', '-movflags', '+faststart', outPath]); }
/* 枠 707 の二：雲の一回目で、AAC に焼いた後の山が -1 dBTP を越えた声が 4,472 本中 4,211 本あった（-1.5 の余り 0.5 dB では足りない）。
   焼いた物を解いて山を測り、-1 を越えていたら、越えた分＋0.3 dB だけ狙いの山を下げ（volume＋alimiter で大きさは -16 のまま）焼き直す。三度まで。 */
/* 枠 707 の三：二度目の雲（解いて 16bit で測る）では、測りの元（ebur128 peak=true・tools/w707-loud.js）と食い違い、山の越え 879 本・-18 未満 77 本（-18.1〜-18.4・リミッタで削れた分）が残った。
   焼いた m4a そのものを ebur128 peak=true で測り（測りの元と同じ）、山が -1.2 を越えたら狙いの山を下げ、大きさが -16.5 を割ったら下げた分だけ足す。五度まで。 */
function parseEbur(err) { const t = String(err || ''), a = t.lastIndexOf('Summary:'), u = a >= 0 ? t.slice(a) : t; const i = /I:[ ]+(-?[0-9.]+|-inf)[ ]+LUFS/.exec(u), p = /Peak:[ ]+(-?[0-9.]+|-inf)[ ]+dBFS/.exec(u); return { i: i ? Number(i[1]) : NaN, tp: p ? Number(p[1]) : NaN }; }
async function encodeLevelled(pcm, outPath, dur, m, ff) {
  let c = LN_TP, g = 0, L = levelFilter(dur, m, c, g);
  for (let k = 0; k < 6; k++) {
    await (ff || ffAsync)(encodeArgs(L.af, outPath), wavFromPcm(pcm));
    if (!L.af) { break; }
    let r = { i: NaN, tp: NaN }; try { r = parseEbur((await (ff || ffAsync)(['-hide_banner', '-nostats', '-i', outPath, '-af', 'ebur128=peak=true', '-f', 'null', '-'])).stderr); } catch (e) { break; }
    const hiP = isFinite(r.tp) && r.tp > TP_MAX - 0.2, loI = isFinite(r.i) && r.i > -60 && r.i < LN_I - 0.5;
    if (!hiP && !loI) { break; }
    if (hiP) { c = Math.min(c, LN_TP) - (r.tp - (TP_MAX - 0.2)) - 0.3; }
    if (loI && !hiP) { g += (LN_I - r.i); }   // 枠 707 の四：山が越えている回は大きさを足さない（足すと山がまた越える）
    L = levelFilter(dur, m, c, g);
  }
  return L;
}
async function toM4a(pcm, outPath, ff) {   // Int16Array（24kHz）→ 整えて m4a（AAC-LC・mono・24kHz）
  const { dur, m } = await measurePcm(pcm, ff);
  await encodeLevelled(pcm, outPath, dur, m, ff);
  return fs.statSync(outPath).size;
}
function decodeArgs(p) { return ['-hide_banner', '-loglevel', 'error', '-i', p, '-f', 's16le', '-ac', '1', '-ar', String(RATE), 'pipe:1']; }
async function levelOne(rel, ff) {   // 枠 707：今ある声（根からの道 rel）を整えて OUT/<rel> へ。整えない時は書かない
  const b = (await (ff || ffAsync)(decodeArgs(path.join(ROOT, rel)))).stdout;
  const pcm = new Int16Array(b.length >> 1); for (let i = 0; i < pcm.length; i++) { pcm[i] = b.readInt16LE(i * 2); }
  if (!pcm.length) { return { wrote: false, why: '測れない' }; }
  const { dur, m } = await measurePcm(pcm, ff); let L = levelFilter(dur, m);
  if (!L.af && L.why === 'もう揃っている') { try { const e = parseEbur((await (ff || ffAsync)(['-hide_banner', '-nostats', '-i', path.join(ROOT, rel), '-af', 'ebur128=peak=true', '-f', 'null', '-'])).stderr); if ((isFinite(e.tp) && e.tp > TP_MAX - 0.2) || (isFinite(e.i) && e.i > -60 && Math.abs(e.i - LN_I) > KEEP_LU)) { L = levelFilter(dur, m, LN_TP - 0.01, 0); } } catch (er) { /* 測れなければ今のまま */ } }   // 枠 707 の三：揃っているかも測りの元（ebur128）で見る
  if (!L.af) { return { wrote: false, why: L.why }; }
  const out = path.join(OUT, rel); fs.mkdirSync(path.dirname(out), { recursive: true });
  const L2 = await encodeLevelled(pcm, out, dur, m, ff);
  return { wrote: true, why: L2.why, size: fs.statSync(out).size };
}
function levelList() {   // 枠 707：tools/w707-loud.js の listVoices と同じ範囲（voice-used.txt の名＋ voice/ の下の advy・advx 以外）。voice/ の下の物だけ → [名, 根からの道]
  const seen = new Map(), VRl = require(path.join(ROOT, 'pack-site.js')).voiceRel;
  const walk = (d, f) => { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; } for (const x of es) { const p = path.join(d, x.name); if (x.isDirectory()) { walk(p, f); } else { f(x.name, p); } } };
  const relOf = p => path.relative(ROOT, p).split(path.sep).join('/');
  try { for (const l of fs.readFileSync(path.join(ROOT, 'voice-used.txt'), 'utf8').split(/\r?\n/)) { const n = l.trim(); if (!n || n[0] === '#' || !/\.m4a$/.test(n)) { continue; } const p = [path.join(ROOT, VRl(n) || n), path.join(ROOT, n)].find(c => fs.existsSync(c)); if (p) { seen.set(n, relOf(p)); } } } catch (e) { /* 台帳が無ければ voice/ の下だけ */ }
  walk(path.join(ROOT, 'voice'), (n, p) => { if (/\.m4a$/.test(n) && !/^(advy|advx)-/.test(n) && !seen.has(n)) { seen.set(n, relOf(p)); } });
  return [...seen.entries()].filter(x => /^voice\//.test(x[1]));
}
module.exports = { loopPcm, measureArgs, parseLoudnorm, measurePcm, levelFilter, encodeArgs, decodeArgs, toM4a, levelOne, RATE, LONG_SEC, LOOP_SEC };
function fix(s) {
  let a = -1, e = -1;
  for (let i = 0; i < s.length; i++) if (Math.abs(s[i]) > THR) { if (a < 0) a = i; e = i; }
  if (a < 0) throw new Error('声が無い');
  const p = Math.round(PAD * RATE), t = s.slice(Math.max(0, a - p), Math.min(s.length - 1, e + p) + 1);
  let tt = 0, c = 0; for (const v of t) if (Math.abs(v) > THR) { tt += v * v; c++; }
  const g = Math.min(2.5, Math.max(0.5, TARGET_RMS / Math.sqrt(tt / Math.max(1, c))));
  const o = new Int16Array(t.length);
  for (let i = 0; i < t.length; i++) o[i] = Math.max(-32000, Math.min(32000, Math.round(t[i] * g)));
  const f = Math.round(FADE * RATE);
  for (let i = 0; i < f && i < o.length; i++) { const k = i / f; o[i] = Math.round(o[i] * k); o[o.length - 1 - i] = Math.round(o[o.length - 1 - i] * k); }
  return o;
}
const stem = n => n.replace(/\.wav\.wav$/, '');
const VR = require(path.join(ROOT, 'pack-site.js')).voiceRel;   // 枠 586：声の置き場は voicePath の道（pack-site.js が tools/voice-path.js を通す）。古い直下も見る
const voiceAt = n => [path.join(ROOT, VR(n) || n), path.join(ROOT, n)].find(p => fs.existsSync(p)) || null;
let _doneDirs = null;
/* 枠 509：voice-plan/redo.txt（名<TAB>読み）に在る声は、直下に在っても読みを直して作り直す。作った時は今の読みと前の読み（「のこ」を「残」へ戻した字）の audio_query のカナを OUT/kana-s<分担>.tsv に残す（札の頭の例・ノコ／ザン／ダンの数え） */
const REDO = new Map(); const REDO_OLD = new Map();   /* 枠 511：三つ欄（名<TAB>前の読み<TAB>今の読み）なら、前の読みのカナはその欄から取る */ try { fs.readFileSync(path.join(ROOT, 'voice-plan', 'redo.txt'), 'utf8').split(String.fromCharCode(10)).forEach(l => { l = l.trim(); if (!l || l[0] === '#') return; const x = l.split(String.fromCharCode(9)); if (x.length >= 2) { REDO.set(x[0], x[x.length - 1]); if (x.length >= 3) REDO_OLD.set(x[0], x[1]); } }); } catch (e) { /* 無ければ何もしない */ }
let _lastKana = '';
async function kanaOf(text) { const q = await (await fetch(BASE + '/audio_query?speaker=' + SPEAKER + '&text=' + encodeURIComponent(text), { method: 'POST' })).json(); return q.kana || ''; }
function exists(n) {   // 直下か reports/voice-m4a-out* に、もう m4a が在るか
  if (REDO.has(n)) { return false; }
  const f = stem(n) + '.m4a';
  if (voiceAt(f)) { return true; }   // 枠 586：voicePath の道か直下
  if (!_doneDirs) { try { _doneDirs = fs.readdirSync(path.join(ROOT, 'reports')).filter(d => /^voice-m4a-out/.test(d)).map(d => path.join(ROOT, 'reports', d)); } catch (e) { _doneDirs = []; } }
  return _doneDirs.some(d => fs.existsSync(path.join(d, f)));
}
/* 枠 495（2026-12-03）：進み具合を commit の状態（statuses・文脈 voice-m4a/s<分担>）に一行で置く。見張り（~/.claude/kumo-wait.ps1 の Get-VoiceEta）が読み、残り本数×一本の秒で見込みを出し直す。
   ＊置くのは「名簿を数えた時」「作り始めた時」「60秒おき」「終わり」。state は常に success（印を赤や黄にしない）。置けなくても声づくりは止めない。
   ＊description：r=走りの番号 ok=作った本数 f=失敗 mine=この分担の残り（始めの数） el=作り始めからの秒 t0=作り始め（epoch・0＝まだ） max=区切りの秒 e=終わったら1 */
const PROG = { r: process.env.GITHUB_RUN_ID || '', ok: 0, f: 0, mine: 0, t0: 0, e: 0 }; let _progAt = 0;
async function progress(force) {
  const tok = process.env.GH_TOKEN, repo = process.env.GITHUB_REPOSITORY, sha = process.env.GITHUB_SHA;
  if (!tok || !repo || !sha || !PROG.r) { return; }
  const now = Date.now(); if (!force && now - _progAt < 60000) { return; } _progAt = now;
  const el = PROG.t0 ? Math.round(now / 1000 - PROG.t0) : 0;
  const description = 'r=' + PROG.r + ' ok=' + PROG.ok + ' f=' + PROG.f + ' mine=' + PROG.mine + ' el=' + el + ' t0=' + PROG.t0 + ' max=' + MAX_SEC + ' e=' + PROG.e;
  try { await fetch('https://api.github.com/repos/' + repo + '/statuses/' + sha, { method: 'POST', headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', 'User-Agent': 'koushu-voice' }, body: JSON.stringify({ state: 'success', context: 'voice-m4a/s' + SHARD, description }), signal: AbortSignal.timeout(10000) }); } catch (e) { /* 置けなくても続ける */ }
}
function lines(f) { return fs.readFileSync(path.join(ROOT, f), 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#').map(l => l.split('\t')); }
async function waitUp() { for (let i = 0; i < 90; i++) { try { const r = await fetch(BASE + '/version'); if (r.ok) return await r.text(); } catch (e) { /* まだ */ } await new Promise(r => setTimeout(r, 2000)); } throw new Error('エンジンが立たない'); }
async function synth(text) {
  const q = await (await fetch(BASE + '/audio_query?speaker=' + SPEAKER + '&text=' + encodeURIComponent(text), { method: 'POST' })).json();
  q.outputSamplingRate = RATE; q.outputStereo = false; q.prePhonemeLength = 0.12; q.postPhonemeLength = 0.12;
  const r = await fetch(BASE + '/synthesis?speaker=' + SPEAKER, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(q) });
  if (!r.ok) throw new Error('synthesis ' + r.status);
  _lastKana = q.kana || '';
  return Buffer.from(await r.arrayBuffer());
}
const unarcList = () => require(path.join(ROOT, 'tools', 'voice-unarchive.js')).unarcList(ROOT);   // 紙 1965：保管から戻す名の一覧（voice-plan/unarchive.txt）
if (require.main === module) (async () => {
  let todo = [];   // [名, 字（作る時だけ）]
  if (KIND === 'dial') { todo = lines('voice-plan/dial.txt'); }
  else if (KIND === 'parts') { todo = lines('voice-plan/parts.txt'); }
  else if (KIND === 'kana') {   /* 枠 512：声は作らず、今使う声（voice-used.txt）の読みのカナだけを OUT/kana-all-s<分担>.tsv（名<TAB>読み<TAB>カナ）に書く */
    const used = new Set(fs.readFileSync(path.join(ROOT, 'voice-used.txt'), 'utf8').split(/\r?\n/).map(x => x.trim().replace(/[.]m4a$/, '')).filter(Boolean));
    todo = lines('voice-plan/dial.txt').concat(lines('voice-plan/parts.txt')).concat(fs.existsSync(path.join(ROOT, 'voice-plan/kana-extra.txt')) ? lines('voice-plan/kana-extra.txt') : []).filter(x => x[1] && used.has(stem(x[0])));   // 枠 556：名簿に字の無い今使う声（voice-advice.txt から組んだ kana-extra.txt）もカナを出す
  }
  else if (KIND === 'convert') {
    const plan = new Set(lines('voice-plan/dial.txt').map(x => x[0]));
    const names = new Set(fs.readdirSync(ROOT)); const walkV = d => { try { fs.readdirSync(d, { withFileTypes: true }).forEach(e => { if (e.isDirectory()) walkV(path.join(d, e.name)); else names.add(e.name); }); } catch (e) { /* voice/ が無ければ直下だけ */ } }; walkV(path.join(ROOT, 'voice'));   // 枠 586：voice/ の下も名で拾う
    todo = [...names].filter(f => /^(adv|color-).*\.wav\.wav$/.test(f) && (!/^advy-/.test(f) || plan.has(f))).sort().map(f => [f, null]);
  } else if (KIND === 'level') { todo = levelList(); }   // 枠 707：[名, 根からの道]
  else { throw new Error('KIND?'); }
  if (KIND === 'dial' && REDO.size) { const have = new Map(todo.map((x, i) => [x[0], i])); REDO.forEach((t, n) => { if (have.has(n)) { todo[have.get(n)] = [n, t]; } else { todo.push([n, t]); } }); console.log('作り直し（voice-plan/redo.txt） ' + REDO.size + '本'); }
  todo = todo.filter(x => x[0]).sort((a, b) => a[0] < b[0] ? -1 : 1);
  /* 枠 507：voice-archived.txt（枝 voice-archive へ移した呼ばれない声）の名は作り直さない */
  const arcP = path.join(ROOT, 'voice-archived.txt'); const arc = new Set(fs.existsSync(arcP) ? fs.readFileSync(arcP, 'utf8').split(/\r?\n/).map(s => s.trim().replace(/[.]m4a$/, '')).filter(Boolean) : []);
  /* 紙 1965：voice-plan/unarchive.txt（保管から戻す名）に在る名だけは、保管の表に在っても dial・parts の名簿に残して作る。表から外すのは collect（tools/voice-unarchive.js）が声の入った同じ commit で行う */
  const UNARC = (KIND === 'dial' || KIND === 'parts') ? unarcList() : new Set(); if (UNARC.size) { console.log('保管から戻す名（voice-plan/unarchive.txt） ' + UNARC.size + '本'); }
  todo = todo.filter(x => !arc.has(stem(x[0])) || UNARC.has(stem(x[0])));
  const mine = todo.filter((x, i) => i % SHARDS === SHARD && (KIND === 'kana' || KIND === 'level' || !exists(x[0])));
  console.log(KIND + ' 名簿 ' + todo.length + '本／この分担 ' + SHARD + '/' + SHARDS + ' のこり ' + mine.length + '本');
  PROG.mine = mine.length; if (!mine.length) { PROG.e = 1; } await progress(true);
  if (!mine.length) { console.log('この分担は全部できている'); return; }
  const synthMode = KIND !== 'convert' && KIND !== 'level';
  if (synthMode) {
    sh('docker pull voicevox/voicevox_engine:cpu-latest'); sh('docker rm -f vv 2>/dev/null || true');
    sh('docker run -d --name vv -p 127.0.0.1:50021:50021 voicevox/voicevox_engine:cpu-latest');
    console.log('エンジンの版: ' + await waitUp()); try { const ud = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'voice-user-dict.json'), 'utf8')); for (const w of ud) { const r = await fetch(BASE + '/user_dict_word?surface=' + encodeURIComponent(w.surface) + '&pronunciation=' + encodeURIComponent(w.pronunciation) + '&accent_type=' + (w.accent_type || 0) + (w.priority != null ? '&priority=' + w.priority : ''), { method: 'POST' }); console.log('ユーザー辞書：' + w.surface + '→' + w.pronunciation + (w.priority != null ? '・優先 ' + w.priority : '') + '（' + r.status + '）'); }   /* 紙 1939：priority（0〜10・既定 5）を持つ語はそれを渡す。200 で入っても元の辞書の語に負けて読み違いが残った語（ニツイ・ノツクエ 等）に付ける */ } catch (e) { console.log('ユーザー辞書を入れられなかった：' + e.message); }   // 2026-11-19：読み違いの言葉をユーザー辞書で直す（voice-user-dict.json）
  }
  const t0 = Date.now(); let ok = 0, bytes = 0, fail = 0;
  PROG.t0 = Math.round(t0 / 1000); await progress(true);
  if (KIND === 'kana') {   /* 枠 512 */
    const kf = path.join(OUT, 'kana-all-s' + SHARD + '.tsv'); fs.writeFileSync(kf, '');
    for (const [name, text] of mine) { try { fs.appendFileSync(kf, [name, text, await kanaOf(text)].join(String.fromCharCode(9)) + String.fromCharCode(10)); ok++; } catch (e) { fail++; } PROG.ok = ok; PROG.f = fail; await progress(false); }
    PROG.e = 1; await progress(true); console.log('カナ ' + ok + '本／失敗 ' + fail); try { sh('docker rm -f vv || true'); } catch (e) { /* */ } return;
  }
  if (KIND === 'level') {   /* 枠 707：今ある声を整えて書き戻す。CPU の数だけ並べる（LEVEL_JOBS で変えられる）。区切り MAX_SEC で切れても、もう一度起こせば揃った物は「もう揃っている」で飛ばす */
    const JOBS = Math.max(1, Number(process.env.LEVEL_JOBS || require('os').cpus().length)); let k = 0, kept = 0, cut = false; const why = {};
    const worker = async () => {
      while (k < mine.length) {
        if ((Date.now() - t0) / 1000 > MAX_SEC) { cut = true; return; }
        const [name, rel] = mine[k++];
        try { const r = await levelOne(rel); why[r.why] = (why[r.why] || 0) + 1; if (r.wrote) { ok++; bytes += r.size; } else { kept++; } } catch (e) { fail++; console.log('失敗 ' + name + ' ' + String(e.message).slice(0, 80)); }
        PROG.ok = ok + kept; PROG.f = fail; await progress(false);
      }
    };
    await Promise.all(Array.from({ length: JOBS }, worker));
    PROG.e = 1; await progress(true);
    console.log('\n整えて書いた ' + ok + '本・' + (bytes / 1048576).toFixed(1) + 'MB／書かない ' + kept + '本／失敗 ' + fail + '／内訳 ' + JSON.stringify(why) + (cut ? '／時間の区切り（' + MAX_SEC + '秒）で切った・もう一度起こせば続き' : ''));
    return;
  }
  for (const [name, text] of mine) {
    if ((Date.now() - t0) / 1000 > MAX_SEC) { console.log('時間の区切り（' + MAX_SEC + '秒）で切る'); break; }
    try {
      let pcm;
      if (synthMode) { if (!text) { continue; } pcm = fix(ADPCM.decode(await synth(text)).s); /* 枠 555：作った声は全部、audio_query のカナを OUT/kana-made-s<分担>.tsv（名<TAB>読みの字<TAB>カナ）に残す（読みの関門 tools/voice-yomi-gate.js が読む） */ try { fs.appendFileSync(path.join(OUT, 'kana-made-s' + SHARD + '.tsv'), [name, String(text).replace(/[\t\r\n]/g, ' '), _lastKana].join(String.fromCharCode(9)) + String.fromCharCode(10)); } catch (e) { /* 残せなくても声づくりは止めない */ } if (REDO.has(name)) { let old = ''; try { old = await kanaOf(REDO_OLD.has(name) ? REDO_OLD.get(name) : text.replace(/のこ/g, '残')); } catch (e) { old = '?'; } fs.appendFileSync(path.join(OUT, 'kana-s' + SHARD + '.tsv'), [name, old, _lastKana].join(String.fromCharCode(9)) + String.fromCharCode(10)); } }
      else { pcm = ADPCM.decode(fs.readFileSync(voiceAt(name))).s; }   // 枠 586：voicePath の道、無ければ直下
      bytes += await toM4a(pcm, path.join(OUT, stem(name) + '.m4a')); ok++;   // 枠 707：toM4a の中で -16 LUFS・-1 dBTP に整える
    } catch (e) { fail++; console.log('失敗 ' + name + ' ' + String(e.message).slice(0, 80)); }
    if (ok % 100 === 0 && ok) { console.log(ok + '本済み（' + Math.round((Date.now() - t0) / 1000) + '秒）'); }
    PROG.ok = ok; PROG.f = fail; await progress(false);
  }
  PROG.ok = ok; PROG.f = fail; PROG.e = 1; await progress(true);
  console.log('\n作った声 ' + ok + '本・' + (bytes / 1048576).toFixed(1) + 'MB（AAC ' + BITRATE + '）／失敗 ' + fail + '／のこり ' + (mine.length - ok - fail) + '本');
  if (synthMode) { try { sh('docker rm -f vv || true'); } catch (e) { /* */ } }
})().catch(e => { console.log('失敗: ' + e.message); process.exit(1); });
