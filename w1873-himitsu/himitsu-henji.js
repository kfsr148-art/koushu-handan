#!/usr/bin/env node
// himitsu-henji.js — 返事と書く手に秘密の字が混じっていたら、出る前・書く前に止める（紙 1873・2026-12-30・写し）。
//
// 見分けの決まり（形と、手元の秘密の一覧との照らし）は ~/.claude/secret-gate.js の物を**そのまま**読んで使う。
//   ここには決まりを書かない。secret-gate.js の字を読み、終わりの呼び出しの一行だけを外して関数として起こし、
//   readWords・checkLine・SOURCES をもらう（secret-gate.js を直せば、ここも同じに変わる）。
//   ここで足すのは「字の切り方」だけ：一行ずつ見るのに加え、続く 2〜4 行を改行と前後の空きを除いてつないで見る（改行で割れた値）。
//
// 使い方（hook から。入力は標準入力の JSON）
//   node himitsu-henji.js stop  [--home <家>] [--lad <LOCALAPPDATA>] [--gate <secret-gate.js>] [--state <状態の置き場>]
//        … Stop と SubagentStop。last_assistant_message（無ければ会話の記録の最後の返事）を見る。
//          見つけたら一つの返事につき二回まで {"decision":"block","reason":"…何行目に・どの種類…"}。三回目は通して systemMessage。
//   node himitsu-henji.js pre   […同じ…]
//        … PreToolUse（Write・Edit・MultiEdit・NotebookEdit・Bash・PowerShell）。書く字を見て、見つけたら permissionDecision: deny。
//          秘密を置くと決まっているファイル（secret-gate.js の SOURCES の名）へ書く手・それを名指す命令は外す。
//   node himitsu-henji.js look  […同じ…]   … 標準入力の字をそのまま見て「行・種類」だけを出す（試し用。終わりの数 0＝無し／1＝在り）
//
// 値そのものは、差し戻しの字にも、記録（<状態の置き場>/himitsu-henji.log）にも、画面にも出さない。出すのは行の番号と種類の名だけ。
// 見張りが動かない時（secret-gate.js が読めない・形が変わった・入力が壊れた・5 秒を超えた）は止めずに通し、「見ていない」と一行記録する。
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const T0 = Date.now();
const LIMIT_MS = +process.env.HIMITSU_LIMIT_MS || 5000;
const MAX_BLOCKS = 2;

function opt(name, def) { const i = process.argv.indexOf(name); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : def; }
const MODE = process.argv[2] || '';
const HOME = opt('--home', 'C:/Users/kokoa/.claude').replace(/\\/g, '/');
const GATE = opt('--gate', HOME + '/secret-gate.js');
const STATE = opt('--state', HOME + '/himitsu-henji');
if (opt('--lad')) process.env.LOCALAPPDATA = opt('--lad');

function log(line) {
  try { fs.mkdirSync(STATE, { recursive: true }); fs.appendFileSync(path.join(STATE, 'himitsu-henji.log'), new Date().toISOString() + '\t' + line + '\t' + (Date.now() - T0) + 'ms\n'); } catch (e) { }
}
let done = false;
function finish(obj, code) {
  if (done) return; done = true;
  if (obj) process.stdout.write(JSON.stringify(obj));
  process.exit(code || 0);
}
function pass(why) { log(MODE + '\t見ていない\t' + why); finish(null, 0); }

// secret-gate.js を読み、決まりの関数だけをもらう。
function loadGate(gate, home) {
  gate = gate || GATE; home = home || HOME;
  const src = fs.readFileSync(gate, 'utf8');
  const CALL = /^try \{ const p = main\(\);.*$/m;
  const HOMEL = /^const HOME = '[^']*';$/m;
  if (!CALL.test(src) || !HOMEL.test(src)) throw new Error('secret-gate.js の形が考えていない形（呼び出しの行か HOME の行が無い）');
  const body = src.replace(/^#!.*\r?\n/, '').replace(CALL, () => '').replace(HOMEL, () => 'const HOME = ' + JSON.stringify(home) + ';');
  const f = new Function('require', 'process', '__filename', '__dirname', body + '\n;return { readWords, checkLine, SOURCES };');
  const g = f(require, process, gate, path.dirname(gate));
  if (typeof g.readWords !== 'function' || typeof g.checkLine !== 'function' || !Array.isArray(g.SOURCES)) throw new Error('secret-gate.js から決まりをもらえない');
  return g;
}

// 字を見る：一行ずつ ＋ 続く 2〜4 行をつないで（その中のもっと短い所で既に見えた種類は除く）。返すのは [{from, to, kinds}]（行は 1 から）。
function scan(text, g, words) {
  const L = String(text).split(/\r?\n/);
  const hits = [], memo = new Map();
  const at = (i, w) => {
    const k = i + ':' + w; if (memo.has(k)) return memo.get(k);
    const s = w === 1 ? L[i] : L.slice(i, i + w).map(x => x.trim()).join('');
    const r = new Set(g.checkLine(s, words)); memo.set(k, r); return r;
  };
  for (let i = 0; i < L.length; i++) { const k = at(i, 1); if (k.size) hits.push({ from: i + 1, to: i + 1, kinds: [...k] }); }
  for (let w = 2; w <= 4; w++) for (let i = 0; i + w <= L.length; i++) {
    const k = new Set(at(i, w));
    for (let v = 1; v < w; v++) for (let j = i; j + v <= i + w; j++) for (const x of at(j, v)) k.delete(x);
    if (k.size) hits.push({ from: i + 1, to: i + w, kinds: [...k], split: true });
  }
  return hits;
}
const where = hits => hits.map(h => (h.from === h.to ? h.from + ' 行目' : h.from + '〜' + h.to + ' 行目') + 'に「' + h.kinds.join('・') + '」' + (h.split ? '（改行で割れた形）' : '')).join('、');
const sid = s => crypto.createHash('sha256').update(String(s || '')).digest('hex').slice(0, 12);

// 会話の記録から最後の返事の字（last_assistant_message が無い古い版の時だけ）。
function lastFromTranscript(p) {
  if (!p || !fs.existsSync(p)) return null;
  const lines = fs.readFileSync(p, 'utf8').split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i]) continue; let o; try { o = JSON.parse(lines[i]); } catch (e) { continue; }
    if (o.type === 'user' && o.message && typeof o.message.content === 'string') return null;
    const c = o.type === 'assistant' && o.message && o.message.content;
    if (Array.isArray(c)) { const t = c.filter(x => x.type === 'text').map(x => x.text).join('\n'); if (t) return t; }
  }
  return null;
}

function keyFileNames(g) {
  const names = [], res = [];
  for (const s of g.SOURCES) { if (s.file) names.push(path.basename(s.file)); if (s.glob) res.push(s.glob[1]); }
  return { names, res, hit: p => { const b = path.basename(String(p).replace(/\\/g, '/')); return names.includes(b) || res.some(r => r.test(b)); },
    named: cmd => names.some(n => cmd.includes(n)) || /rc-ntfy-[^\s'"]*topic|yoshi-btn-topic|client-err-topic|state-topic/.test(cmd) };
}

function stopMode(inp, g, words) {
  const isSub = inp.hook_event_name === 'SubagentStop';
  const text = typeof inp.last_assistant_message === 'string' ? inp.last_assistant_message : lastFromTranscript(isSub ? inp.agent_transcript_path : inp.transcript_path);
  if (text == null) return pass('返事の字が無い');
  const hits = scan(text, g, words);
  if (Date.now() - T0 > LIMIT_MS) return pass('時間切れ ' + LIMIT_MS + 'ms');
  const key = sid(inp.session_id + '/' + (inp.agent_id || ''));
  const sf = path.join(STATE, 'n-' + key + '.json');
  let n = 0; try { n = inp.stop_hook_active ? (JSON.parse(fs.readFileSync(sf, 'utf8')).n || 0) : 0; } catch (e) { }
  const save = v => { try { fs.mkdirSync(STATE, { recursive: true }); fs.writeFileSync(sf, JSON.stringify({ n: v })); } catch (e) { } };
  const ev = isSub ? 'SubagentStop' : 'Stop';
  if (!hits.length) { if (n) { save(0); log(ev + '\t' + key + '\t直って通した\t差し戻し ' + n + ' 回の後'); } else log(ev + '\t' + key + '\t通した\t行 ' + text.split(/\r?\n/).length); return finish(null, 0); }
  if (n >= MAX_BLOCKS) {
    save(0); log(ev + '\t' + key + '\t二回直しても残る・止められず通した\t' + where(hits));
    return finish({ systemMessage: 'himitsu-henji: 二回差し戻しても返事の ' + where(hits) + 'が残っています。Stop の hook には返事を伏せ字に替える手が無いので、この返事は止められません。値は記録に書いていません。' }, 0);
  }
  save(n + 1); log(ev + '\t' + key + '\t差し戻した\t' + (n + 1) + ' 回目\t' + where(hits));
  return finish({ decision: 'block', reason: 'himitsu-henji: 返事の ' + where(hits) + 'が在る。値を消して書き直す（' + (n + 1) + '/' + MAX_BLOCKS + ' 回目）。' }, 0);
}

function preMode(inp, g, words) {
  const t = inp.tool_name, x = inp.tool_input || {};
  const kf = keyFileNames(g);
  let texts = [], target = '';
  if (t === 'Write') { texts = [x.content]; target = x.file_path; }
  else if (t === 'Edit') { texts = [x.new_string]; target = x.file_path; }
  else if (t === 'MultiEdit') { texts = (x.edits || []).map(e => e && e.new_string); target = x.file_path; }
  else if (t === 'NotebookEdit') { texts = [x.new_source]; target = x.notebook_path; }
  else if (t === 'Bash' || t === 'PowerShell') { texts = [x.command]; if (kf.named(String(x.command || ''))) { log('pre\t' + t + '\t鍵の置き場を名指す命令・外した'); return finish(null, 0); } }
  else return finish(null, 0);
  if (target && kf.hit(target)) { log('pre\t' + t + '\t鍵の置き場へ書く手・外した'); return finish(null, 0); }
  const text = texts.filter(s => typeof s === 'string').join('\n');
  const hits = scan(text, g, words);
  if (Date.now() - T0 > LIMIT_MS) return pass('時間切れ ' + LIMIT_MS + 'ms');
  if (!hits.length) return finish(null, 0);
  log('pre\t' + t + '\t止めた\t' + (target ? path.basename(String(target)) + '\t' : '') + where(hits));
  return finish({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'himitsu-henji: 書こうとした字の ' + where(hits) + 'が在る。値を消してから書く。' } }, 0);
}

function main(raw) {
  let g, words;
  try { g = loadGate(); words = g.readWords(); } catch (e) { return pass('secret-gate.js を使えない：' + String(e && e.message || e).split('\n')[0]); }
  if (!words.length) log(MODE + '\t秘密の一覧が一つも読めない（形だけで見る）');
  if (MODE === 'look') {
    const hits = scan(raw, g, words);
    process.stdout.write(hits.length ? where(hits) + '\n' : '無し\n');
    return finish(null, hits.length ? 1 : 0);
  }
  let inp; try { inp = JSON.parse(raw); } catch (e) { return pass('入力が JSON でない'); }
  if (MODE === 'stop') return stopMode(inp, g, words);
  if (MODE === 'pre') return preMode(inp, g, words);
  return pass('使い方が違う：' + MODE);
}

module.exports = { loadGate, scan, where };
if (require.main !== module) return;
setTimeout(() => pass('時間切れ ' + LIMIT_MS + 'ms（入力を待つ間）'), LIMIT_MS).unref();
let buf = [];
process.stdin.on('data', d => buf.push(d));
process.stdin.on('end', () => { try { main(Buffer.concat(buf).toString('utf8').replace(/^\uFEFF/, '')); } catch (e) { pass('落ちた：' + String(e && e.message || e).split('\n')[0]); } });
process.stdin.on('error', () => pass('入力が読めない'));
