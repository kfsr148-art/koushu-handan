#!/usr/bin/env node
// 枠 1076：できた声を文字に戻して、元の文（台本の読み）と比べる（voice-asr）。雲（.github/workflows/voice-asr.yml）でだけ回す。VAIO の手元で回さない。
//   流れ：
//     1. 名（NAMES・空白区切り・英数と - _ だけ）ごとに、台本の読み（voice-plan/parts.txt・dial.txt・kana-extra.txt・redo.txt、後の物が勝つ）と
//        声（tools/voice-path.js の道 voice/<組>/<名>.m4a か直下）を探す。
//     2. VOICEVOX（tools/voice-m4a.js と同じ像・話者・ユーザー辞書）を立て、台本の読みを audio_query に渡してカナを取る（＝声を作った時のカナ）。
//     3. 声を ffmpeg で 16kHz・一つの声の生の値（f32le）にし、頭と尻に 0.4 秒の無音を足して、faster-whisper small（CPU・int8・日本語）で文字に戻す。
//     4. 戻した字に voice-yomi-fix.json の直しを当ててから、同じ audio_query に渡してカナにする（漢字の当て方の違いはここで消える）。
//     5. 両方のカナを tools/voice-yomi-gate.js の canon()（アクセントの印・記号・長音・促音を落とす）に揃え、度合い＝1−編集距離÷長い方の字数。
//        度合いが THRESH 以上なら「合う」。
//     6. FAKE=1 の時は見分けの試し：台本のカナを 1 字・2 字替えた偽の読みと、決めた偽の組（一向聴を「いちこうちょう」と読ませる）を同じ VOICEVOX・同じ焼き方で作り、
//        正しい声と混ぜて同じやり方で通し、「正しいのを違うと言った数」「違うのを見逃した数」を出す。偽の声は WORK にだけ置き、倉にも成果物にも出さない。
//   出力：OUT_MD（既定 reports/voice-asr/<刻>.md）に表。声そのもの・偽の声は書かない。
//   文・声は読むだけ：今ある声を作り直さない・消さない・voice-plan/ と voice-yomi-fix.json を書かない。
//   env：NAMES（必須）・FAKE（0/1・既定 1）・THRESH（既定 1＝一字も違わない）・OUT_MD・WORK（既定 $RUNNER_TEMP/voice-asr）・VV_SPEAKER（既定 3）・PY（既定 python3）
'use strict';
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const ROOT = path.join(__dirname, '..');
const GATE = require('./voice-yomi-gate.js');          // canon・loadFixes（読みの関門と同じ揃え方）
let VP = null; try { VP = require('./voice-path.js'); } catch (e) { /* 無ければ直下だけ探す */ }
const BASE = 'http://127.0.0.1:50021', SPEAKER = Number(process.env.VV_SPEAKER || 3), RATE = 24000;
const THRESH = Number(process.env.THRESH || 1);   // 既定は「揃えたかなが一字も違わない」。長い文で 1 字違いは 0.92 前後になり、0.85 では見逃すため
const FAKE = String(process.env.FAKE || '1') === '1';
const WORK = process.env.WORK || path.join(process.env.RUNNER_TEMP || require('os').tmpdir(), 'voice-asr');
const STAMP = new Date(Date.now() + 9 * 3600e3).toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 13);   // JST の yyyymmdd-hhmm
const OUT_MD = process.env.OUT_MD || path.join(ROOT, 'reports', 'voice-asr', STAMP + '.md');
const PY = process.env.PY || 'python3';
const PAD_SEC = 0.4, SHORT_SEC = 1.5;
/* 決めた偽の組（枠 1076 の例）：正しい読みで作った声と、読みを変えて作った声を一組で通す。字はどちらも台本と同じ「イーシャンテン」に比べる */
const FIXED_PAIRS = [{ id: 'try-ishanten', right: 'イーシャンテン', fake: 'いちこうちょう' }];

const sh = (c, o) => cp.execSync(c, Object.assign({ stdio: 'inherit' }, o || {}));
const stem = n => String(n).replace(/[.](wav[.]wav|m4a)$/, '');

/* ── 台本の読み ── */
function scripts() {
  const m = new Map();
  const read = (f, last) => { const p = path.join(ROOT, f); if (!fs.existsSync(p)) return; fs.readFileSync(p, 'utf8').split(/\r?\n/).forEach(l => { if (!l || l[0] === '#') return; const x = l.split('\t'); if (x.length >= 2 && x[1]) m.set(stem(x[0]), last ? x[x.length - 1] : x[1]); }); };
  read('voice-plan/dial.txt'); read('voice-plan/parts.txt'); read('voice-plan/kana-extra.txt'); read('voice-plan/redo.txt', true);   // 後の物が勝つ（redo は最後の欄＝今の読み）
  return m;
}
function voiceFile(name) {
  const f = name + '.m4a';
  const cands = [];
  if (VP && VP.voicePath) { const p = VP.voicePath(f); if (p) cands.push(p); }
  cands.push(f);
  for (const c of cands) { const p = path.join(ROOT, c); if (fs.existsSync(p)) return p; }
  const walk = d => { let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return null; } for (const e of es) { const p = path.join(d, e.name); if (e.isDirectory()) { const r = walk(p); if (r) return r; } else if (e.name === f) return p; } return null; };
  return walk(path.join(ROOT, 'voice'));   // 一段深い置き場（voice-path.js の 6）も拾う。雲では取った声しか無いので軽い
}

/* ── VOICEVOX（tools/voice-m4a.js と同じ立て方） ── */
async function waitUp() { for (let i = 0; i < 90; i++) { try { const r = await fetch(BASE + '/version'); if (r.ok) return await r.text(); } catch (e) { /* まだ */ } await new Promise(r => setTimeout(r, 2000)); } throw new Error('エンジンが立たない'); }
/* 枠 1076（12-26・run 51910486689）：whisper の後の audio_query で「fetch failed / other side closed」。容器が死んだのか・繋ぎ直しの行き違いかを記録に残し、死んでいれば起こし直して同じ頼みを引き直す */
function vvState() { try { return cp.execSync('docker inspect -f "{{.State.Status}} oom={{.State.OOMKilled}} exit={{.State.ExitCode}} err={{.State.Error}}" vv', { encoding: 'utf8', timeout: 20000 }).trim(); } catch (e) { return '（inspect できない）'; } }
function vvDump(why) {
  console.log('── エンジンの様子（' + why + '）：' + vvState());
  try { sh('docker logs --tail 60 vv 2>&1 || true', { timeout: 20000 }); } catch (e) { /* */ }
  try { sh('free -m || true', { timeout: 10000 }); } catch (e) { /* */ }
}
async function loadDict() {
  try { const r = await fetch(BASE + '/user_dict'); if (r.ok && Object.keys(await r.json()).length) return; } catch (e) { /* 入れ直す */ }   // 止めて起こした容器は辞書を持っている。無い時だけ入れる（重ねて入れない）
  try { const ud = JSON.parse(fs.readFileSync(path.join(ROOT, 'voice-user-dict.json'), 'utf8')); for (const w of ud) { await fetch(BASE + '/user_dict_word?surface=' + encodeURIComponent(w.surface) + '&pronunciation=' + encodeURIComponent(w.pronunciation) + '&accent_type=' + (w.accent_type || 0), { method: 'POST' }); } console.log('ユーザー辞書 ' + ud.length + '語'); } catch (e) { console.log('ユーザー辞書を入れられなかった：' + e.message); }
}
async function vvFetch(url, opt, what) {   // 3 回まで。落ちたら容器を見て、止まっていれば docker start して待つ。動いていれば 2 秒待って引き直す
  for (let t = 1; ; t++) {
    try { return await fetch(url, opt); } catch (e) {
      const st = vvState(); console.log('エンジンへの頼みが落ちた（' + what + '・' + t + '回目）：' + (e.cause && e.cause.message || e.message) + '／容器 ' + st);
      if (t >= 3) { vvDump('3 回落ちた'); throw e; }
      if (!/^running/.test(st)) { vvDump('容器が動いていない'); sh('docker start vv', { timeout: 60000 }); await waitUp(); await loadDict(); }
      else await new Promise(r => setTimeout(r, 2000));
    }
  }
}
async function startVV() {
  sh('docker pull -q voicevox/voicevox_engine:cpu-latest'); sh('docker rm -f vv 2>/dev/null || true');
  sh('docker run -d --name vv -p 127.0.0.1:50021:50021 voicevox/voicevox_engine:cpu-latest');
  console.log('エンジンの版: ' + await waitUp());
  await loadDict();
}
async function query(text) { const r = await vvFetch(BASE + '/audio_query?speaker=' + SPEAKER + '&text=' + encodeURIComponent(text), { method: 'POST' }, 'audio_query ' + Array.from(String(text)).length + '字'); if (!r.ok) throw new Error('audio_query ' + r.status); return r.json(); }
async function kanaOf(text) { if (!String(text).trim()) return ''; return (await query(text)).kana || ''; }
async function synthWav(text) {   // tools/voice-m4a.js の synth と同じ値（24kHz・一つの声・前後 0.12 秒）
  const q = await query(text); q.outputSamplingRate = RATE; q.outputStereo = false; q.prePhonemeLength = 0.12; q.postPhonemeLength = 0.12;
  const r = await vvFetch(BASE + '/synthesis?speaker=' + SPEAKER, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(q) }, 'synthesis');
  if (!r.ok) throw new Error('synthesis ' + r.status); return Buffer.from(await r.arrayBuffer());
}

/* ── 音の下ごしらえ ── */
function ff(args, input) { return cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y'].concat(args), { input, timeout: 60000 }); }
function toM4a(wavBuf, out) {   // 偽の声も、今の声と同じ焼き方（AAC 24k・24kHz・一つの声・-16 LUFS に寄せる）
  ff(['-f', 'wav', '-i', 'pipe:0', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-c:a', 'aac', '-profile:a', 'aac_low', '-b:a', '24k', '-ar', String(RATE), '-ac', '1', out], wavBuf);
}
function toRaw(inFile, out) {   // 16kHz・f32le・頭と尻に 0.4 秒の無音（短い切れ端の聞き落としの備え）
  ff(['-i', inFile, '-af', 'adelay=' + Math.round(PAD_SEC * 1000) + ':all=1,apad=pad_dur=' + PAD_SEC, '-ac', '1', '-ar', '16000', '-f', 'f32le', out]);
  return fs.statSync(out).size / 4 / 16000 - 2 * PAD_SEC;   // 声の秒（無音を除く）
}

/* ── 偽の読み：カナを n 字替える（ン・ー・小さい字・ッ は替えない。名で決まる種で毎回同じ） ── */
/* 母音だけの字（アイウエオ）は替え先にも替える字にもしない（canon が長音として落とし、偽が偽にならない） */
const ROWS = ['カサタナハマヤラワ', 'キシチニヒミリ', 'クスツヌフムユル', 'ケセテネヘメレ', 'コソトノホモヨロ', 'ガザダバパ', 'ギジビピ', 'グズブプ', 'ゲゼデベペ', 'ゴゾドボポ'];
function seeded(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return () => { h ^= h << 13; h >>>= 0; h ^= h >> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; }; }
function mutate(kana, n, seedKey) {
  const k = String(kana).replace(/[^ァ-ヴー、]/g, ''); const rnd = seeded(seedKey);
  const idx = []; for (let i = 0; i < k.length; i++) { const c = k[i]; if (ROWS.some(r => r.includes(c)) && !(k[i + 1] && 'ャュョァィゥェォ'.includes(k[i + 1]))) idx.push(i); }   // 拗音の頭は替えない（ン・ー・ッ は ROWS に無いので元から替えない）
  if (!idx.length) return null;
  const a = k.split(''); const used = new Set();
  for (let t = 0; t < n && used.size < idx.length; t++) {
    let i; do { i = idx[Math.floor(rnd() * idx.length)]; } while (used.has(i)); used.add(i);
    const row = ROWS.find(r => r.includes(a[i])); const j = row.indexOf(a[i]); a[i] = row[(j + 1 + Math.floor(rnd() * (row.length - 1))) % row.length];   // 同じ母音で子音を替える
  }
  return a.join('');
}

/* ── 比べ ── */
function lev(a, b) { const A = Array.from(a), B = Array.from(b); let p = Array.from({ length: B.length + 1 }, (_, j) => j); for (let i = 1; i <= A.length; i++) { const q = [i]; for (let j = 1; j <= B.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1)); p = q; } return p[B.length]; }
function sim(a, b) { const L = Math.max(Array.from(a).length, Array.from(b).length); return L ? 1 - lev(a, b) / L : 1; }
function applyFixes(text, fixes) { let s = String(text); for (const f of fixes) s = s.replace(f.re, () => f.to); return s; }   // 置換は関数で返す（作法28）
function bestSplit(rows) {   // 正しい（want=ok）と偽（want=ng）を一番少ない誤りで分ける線
  const vs = Array.from(new Set(rows.map(r => r.sim))).sort((x, y) => x - y); const cuts = [0].concat(vs.map((v, i) => i + 1 < vs.length ? (v + vs[i + 1]) / 2 : v + 1e-9));
  let best = null; for (const c of cuts) { const fr = rows.filter(r => r.want === 'ok' && r.sim < c).length, mi = rows.filter(r => r.want === 'ng' && r.sim >= c).length; if (!best || fr + mi < best.fr + best.mi) best = { c, fr, mi }; }
  return best;
}
const cell = s => String(s == null ? '' : s).replace(/[|\r\n]/g, ' ').trim() || '（無）';

(async () => {
  const names = String(process.env.NAMES || '').split(/[\s,]+/).filter(Boolean);
  if (!names.length) { console.error('NAMES が空'); process.exit(2); }
  const bad = names.filter(n => !/^[A-Za-z0-9_-]+$/.test(n)); if (bad.length) { console.error('名に使えない字：' + bad.join(' ')); process.exit(2); }
  fs.mkdirSync(WORK, { recursive: true }); fs.mkdirSync(path.dirname(OUT_MD), { recursive: true });
  const SC = scripts(); const fixes = GATE.loadFixes(path.join(ROOT, 'voice-yomi-fix.json'));
  const T0 = Date.now();
  await startVV();

  /* 通す物の並び：{ id, kind:'本物'|'偽'|'試しの正', want:'ok'|'ng', said（声に渡した読み）, right（台本の正しい読み）, raw } */
  const items = []; const missing = [];
  for (const n of names) {
    const text = SC.get(n), f = voiceFile(n);
    if (!text || !f) { missing.push(n + (text ? '（声が無い）' : '（台本に無い）')); continue; }
    const raw = path.join(WORK, n + '.raw'); const dur = toRaw(f, raw);
    const rk = await kanaOf(text);
    items.push({ id: n, kind: '本物', want: 'ok', said: text, right: text, rightKana: rk, raw, dur });
    if (FAKE) {
      for (const k of [1, 2]) {
        const fk = mutate(rk, k, n + '#' + k); if (!fk || GATE.canon(fk) === GATE.canon(rk)) continue;
        const m4a = path.join(WORK, 'fake-' + n + '-' + k + '.m4a'); toM4a(await synthWav(fk), m4a);
        const r2 = path.join(WORK, 'fake-' + n + '-' + k + '.raw'); const d2 = toRaw(m4a, r2);
        items.push({ id: n + '・偽' + k + '字', kind: '偽', want: 'ng', said: fk, right: text, rightKana: rk, raw: r2, dur: d2 });
      }
    }
  }
  if (FAKE) {
    for (const p of FIXED_PAIRS) {
      const rk = await kanaOf(p.right);
      for (const [kind, want, said] of [['試しの正', 'ok', p.right], ['偽', 'ng', p.fake]]) {
        const tag = p.id + '-' + want; const m4a = path.join(WORK, tag + '.m4a'); toM4a(await synthWav(said), m4a);
        const raw = path.join(WORK, tag + '.raw'); const dur = toRaw(m4a, raw);
        items.push({ id: p.id + (want === 'ok' ? '・正' : '・偽'), kind, want, said, right: p.right, rightKana: rk, raw, dur });
      }
    }
  }
  const T1 = Date.now();

  /* faster-whisper small（日本語・CPU int8）。前の文に引きずらせない・温度 0・VAD を切る・前置きの文は渡さない（正しい言葉を教えると見逃しが増える） */
  const list = path.join(WORK, 'list.tsv'), outJ = path.join(WORK, 'asr.json'), pyF = path.join(WORK, 'asr.py');
  fs.writeFileSync(list, items.map((it, i) => i + '\t' + it.raw).join('\n') + '\n');
  fs.writeFileSync(pyF, [
    'import sys, json, numpy as np',
    'from faster_whisper import WhisperModel',
    'm = WhisperModel("small", device="cpu", compute_type="int8")',
    'out = {}',
    'for line in open(sys.argv[1], encoding="utf-8"):',
    '    line = line.rstrip("\\n")',
    '    if not line: continue',
    '    i, p = line.split("\\t", 1)',
    '    a = np.frombuffer(open(p, "rb").read(), dtype=np.float32)',
    '    segs, info = m.transcribe(a, language="ja", beam_size=5, temperature=0.0, vad_filter=False, condition_on_previous_text=False, without_timestamps=True)',
    '    out[i] = "".join(s.text for s in segs).strip()',
    'json.dump(out, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False)',
    ''].join('\n'));
  /* 枠 1076：whisper の間はエンジンを止めて記憶を空ける（二つを同時に載せない）。止める前に一度様子を残す。辞書は容器の中に残るので docker start で戻る */
  console.log('whisper の前の容器：' + vvState()); try { sh('free -m || true', { timeout: 10000 }); } catch (e) { /* */ }
  sh('docker stop -t 10 vv', { timeout: 60000 });
  cp.execFileSync(PY, ['-I', pyF, list, outJ], { stdio: 'inherit', timeout: 900000 });
  const asr = JSON.parse(fs.readFileSync(outJ, 'utf8'));
  sh('docker start vv', { timeout: 60000 }); console.log('起こし直したエンジンの版: ' + await waitUp()); await loadDict();
  const T2 = Date.now();

  for (let i = 0; i < items.length; i++) {
    const it = items[i]; it.asr = asr[String(i)] || '';
    it.asrKana = await kanaOf(applyFixes(it.asr, fixes));
    it.a = GATE.canon(it.rightKana); it.b = GATE.canon(it.asrKana);
    it.d = lev(it.a, it.b); it.sim = Math.round(sim(it.a, it.b) * 1000) / 1000; it.pass = it.sim >= THRESH;
  }
  try { sh('docker rm -f vv || true'); } catch (e) { /* */ }
  for (const it of items) { if (it.kind !== '本物') { try { fs.unlinkSync(it.raw); } catch (e) { /* */ } } }   // 偽の声は聞き直したら捨てる（WORK は走りと一緒に消える）

  const real = items.filter(r => r.kind === '本物');
  const okRows = items.filter(r => r.want === 'ok'), ngRows = items.filter(r => r.want === 'ng');
  const fr = okRows.filter(r => !r.pass).length, mi = ngRows.filter(r => r.pass).length;
  const shortR = items.filter(r => r.dur < SHORT_SEC);
  const L = [];
  L.push('# 声を文字に戻して元の文と比べる（' + STAMP + '・枠 1076）', '');
  L.push('- 道具：faster-whisper small（CPU・int8・language=ja・温度 0・VAD 切り）。かなへの揃え：VOICEVOX audio_query のカナ（台本の読み／戻した字に voice-yomi-fix.json を当てた物）→ tools/voice-yomi-gate.js の canon()。');
  L.push('- 度合い＝1−編集距離÷長い方の字数。合う＝度合い ' + THRESH + ' 以上。漢字の当て方の違いは数えない（カナに揃えてから比べる）。');
  L.push('- 通した名 ' + names.length + '本（声が見つかった本物 ' + real.length + '本' + (missing.length ? '・通せなかった ' + missing.join(' ') : '') + '）。本物で合わなかった ' + real.filter(r => !r.pass).length + '本。');
  if (FAKE) {
    L.push('- 見分けの試し（正しい ' + okRows.length + '本・偽 ' + ngRows.length + '本）：**正しいのを違うと言った数 ' + fr + '**・**違うのを見逃した数 ' + mi + '**（敷居 ' + THRESH + '）。');
    const b = bestSplit(items.filter(r => r.want)); if (b) L.push('- 参考：この組で誤りが一番少ない敷居 ' + (Math.round(b.c * 1000) / 1000) + '（正しいのを違うと言った ' + b.fr + '・見逃し ' + b.mi + '）。試しが少ないので決め打ちにしない。');
    const sOk = shortR.filter(r => r.want === 'ok'), sNg = shortR.filter(r => r.want === 'ng');
    L.push('- ' + SHORT_SEC + ' 秒未満の声だけ（※）：正しい ' + sOk.length + '本中 違うと言った ' + sOk.filter(r => !r.pass).length + '・偽 ' + sNg.length + '本中 見逃し ' + sNg.filter(r => r.pass).length + '。');
  }
  L.push('- 掛かった秒：下ごしらえ（エンジン・偽の声）' + Math.round((T1 - T0) / 1000) + '・文字起こし ' + Math.round((T2 - T1) / 1000) + '・比べ ' + Math.round((Date.now() - T2) / 1000) + '。', '');
  L.push('| 名 | 種 | 秒 | 声に渡した読み | 台本の読み（かな） | 戻した字 | 戻したかな | 違う字 | 度合い | 合否 |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const r of items) {
    const verdict = r.pass ? '合う' : '違う'; const right = r.want === 'ok' ? r.pass : !r.pass;
    L.push('| ' + [cell(r.id), r.kind, (r.dur < SHORT_SEC ? '※' : '') + r.dur.toFixed(1), cell(r.said), cell(r.a), cell(r.asr), cell(r.b), r.d, r.sim.toFixed(3), verdict + (r.kind === '本物' ? '' : (right ? '（見分けた）' : '（誤り）'))].join(' | ') + ' |');
  }
  L.push('', '＊偽の声は走りの一時置き場（RUNNER_TEMP）にだけ作り、聞き直した後に捨てた。倉にも成果物にも出していない。今ある声・台本・voice-yomi-fix.json は読んだだけ。');
  fs.writeFileSync(OUT_MD, L.join('\n') + '\n');
  console.log('書いた：' + path.relative(ROOT, OUT_MD) + '／本物 ' + real.length + '本・合わない ' + real.filter(r => !r.pass).length + (FAKE ? '／違うと言った ' + fr + '・見逃し ' + mi : ''));
})().catch(e => { console.error(e); vvDump('落ちた時'); try { sh('docker rm -f vv || true'); } catch (x) { /* */ } process.exit(1); });
