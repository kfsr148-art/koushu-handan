// ie.js (w1281 段3) — 写しの家を作る部品。本物の ~/.claude は読むだけ（写すだけ）。書くのは写しの家の中だけ。
//   mk(side, tag)：scratchpad の下に家を作り、~/.claude の .js を全部写す（side=mae の時は ichidai/mae の 24 本で上書き）。
//     控え・台帳は本物の末尾だけ写す（大きい物は末尾 400KB）。.ps1 は写さない（送り・キーを打つ台本を写しから起こさせない）。
//   env(h, now)：台本が見る置き場の作り値を全部その家へ向けた env。PATH の頭に偽の git/gh/curl/claude（.cmd）を置く。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const REAL = 'C:/Users/user/.claude';
const D = path.join(__dirname, '..');
const BASE = 'C:/Users/user/AppData/Local/Temp/claude/s/470688598272/scratchpad/w1281-d3';
const DATA = ['orders-open.tsv', 'frames-in.jsonl', 'inbox.txt', 'job-steps.txt', 'work-note.txt', 'ochita.json', 'human-op-open.json', 'frame-owner.tsv', 'helpers-ledger.json', 'subagents.jsonl', 'ura-out.json', 'step-now.json', 'tsumari-state.json', 'uketori-anchors.tsv', 'frame-flow.tsv', 'bridge-pick-last.json', 'bridge-cards.log', 'busy.txt', 'idle-wake-state.json', 'job-stack.json', 'usage-ticks.tsv', 'kumo-wait.txt'];
const CAP = 400000;
function copyTail(src, dst) {
  const st = fs.statSync(src);
  if (st.size <= CAP) { fs.copyFileSync(src, dst); return; }
  const fd = fs.openSync(src, 'r'), b = Buffer.alloc(CAP); fs.readSync(fd, b, 0, CAP, st.size - CAP); fs.closeSync(fd);
  const i = b.indexOf(10); fs.writeFileSync(dst, i >= 0 ? b.slice(i + 1) : b);
}
let NEEDED = null;
function needed() {
  if (NEEDED) { return NEEDED; }
  const seen = new Set(), q = fs.readdirSync(path.join(D, 'ato')).filter(n => /\.js$/.test(n));
  const re = /['"]\.\/([A-Za-z0-9_.-]+\.js)['"]|__dirname, *['"]([A-Za-z0-9_.-]+\.js)['"]|(?:ROOT|REAL|HERE|C), *['"]([A-Za-z0-9_.-]+\.js)['"]|\/([A-Za-z0-9_-]+\.js)['"]/g;
  while (q.length) {
    const n = q.shift(); if (seen.has(n)) { continue; }
    let t = ''; try { t = fs.readFileSync(path.join(REAL, n), 'utf8'); } catch (e) { continue; }
    seen.add(n); let m; re.lastIndex = 0;
    while ((m = re.exec(t))) { const x = m[1] || m[2] || m[3] || m[4]; if (x && !seen.has(x) && fs.existsSync(path.join(REAL, x))) { q.push(x); } }
  }
  NEEDED = [...seen]; return NEEDED;
}
function fakeBin() {
  const B = path.join(BASE, 'nise-bin'); fs.mkdirSync(B, { recursive: true });
  ['git', 'gh', 'curl', 'claude'].forEach(n => { const f = path.join(B, n + '.cmd'); if (!fs.existsSync(f)) { fs.writeFileSync(f, '@echo off\r\necho nise-' + n + ' %*>>"' + path.join(B, 'yobareta.txt').replace(/\//g, '\\') + '"\r\nexit /b 0\r\n'); } });
  return B;
}
// at を渡すとその道に家を作る（同時に回す前に家を作り置く時・doji-ichidai.js tsukuru）
function mk(side, tag, at) {
  fs.mkdirSync(BASE, { recursive: true });
  const h = at || fs.mkdtempSync(path.join(BASE, tag + '-' + side + '-'));
  const C = path.join(h, '.claude'); fs.mkdirSync(path.join(C, 'projects'), { recursive: true });
  // 写すのは入れた 24 本の .js と、そこから呼ぶ・require する台本だけ（全部の 142 本を写すと家一軒に数秒掛かった）
  needed().forEach(n => { try { fs.copyFileSync(path.join(REAL, n), path.join(C, n)); } catch (e) { } });
  if (side === 'mae') { fs.readdirSync(path.join(D, 'mae')).filter(n => /\.js$/.test(n)).forEach(n => fs.copyFileSync(path.join(D, 'mae', n), path.join(C, n))); }
  DATA.forEach(n => { const s = path.join(REAL, n); if (fs.existsSync(s)) { try { copyTail(s, path.join(C, n)); } catch (e) { } } });
  try { fs.copyFileSync('C:/Users/user/Desktop/mahjong/koushu-handan/orders-count.js', path.join(C, 'orders-count.js')); } catch (e) { }
  fs.writeFileSync(path.join(C, 'nise-gh-runs.json'), '[]');
  return h;
}
// node の spawn('gh') は .cmd を拾わないので、偽の .cmd だけでは本物の gh が走る（一回目の試しで idle-wake の棚と列の読みが本物の gh へ飛んだ）。
// PATH から gh・git・claude の居る置き場を外し、迷って呼ばれても見つからずに落ちるようにする（System32 は powershell が要るので外さない）。
function safePath(B) {
  const bad = d => ['gh.exe', 'git.exe', 'claude.exe', 'claude.cmd', 'gh.cmd'].some(x => { try { return fs.existsSync(path.join(d, x)); } catch (e) { return false; } }) && !/system32/i.test(d);
  return [B].concat(String(process.env.PATH || process.env.Path || '').split(';').filter(d => d && !bad(d))).join(';');
}
function env(h, now) {
  const C = path.join(h, '.claude'), B = fakeBin();
  const e = Object.assign({}, process.env, {
    USERPROFILE: h, HOME: h, PATH: safePath(B), Path: safePath(B),
    IW_SHELF: '', IW_RETSU: '', KAKARI_STORE: path.join(h, 'nai-kakari-store'),
    JS_ROOT: C, JS_REPO: C, OCHITA_HOME: C, HUMAN_OP_HOME: C, HUMAN_OP_PUSHPLAN: path.join(C, 'nai-push-plan.ps1'), FRAME_OWNER_TSV: path.join(C, 'frame-owner.tsv'),
    HW_HOME: C, TS_HOME: C, TS_OUT: path.join(C, 'tashikame-out.md'), TB_HOME: C, TB_NOSEND: '1', TB_NOBAND: '1', TB_GH_RUNS: '[]', TB_OC: path.join(C, 'orders-count.js'), TB_PROJ: path.join(C, 'projects'), TOMARI_FILE: path.join(C, 'tomari.json'),
    URA_LOG: path.join(C, 'subagents.jsonl'), URA_CLOUD: path.join(C, 'ura-cloud.json'), URA_ORDERS: path.join(C, 'orders-open.tsv'), URA_PROJ: path.join(C, 'projects'), URA_ENDED: path.join(C, 'ura-ended.json'), URA_GH_LIST: path.join(C, 'nise-gh-runs.json'),
    IW_ROOT: C, IW_NOSEND: '1', IW_NOGH: '1', IW_NOUSAGE: '1', IW_NORING: '1', IW_WORKER_LIVE: '0', HEIRETSU_HOME: C, KAKARI_HOME: h, UK_HOME: C,
    CG_STEPS: path.join(C, 'job-steps.txt'), CG_NOTE: path.join(C, 'work-note.txt'), CG_LEDGER: path.join(C, 'orders-open.tsv'), CO_FILE: path.join(C, 'card-outbox.jsonl'), CG_OPEN: path.join(C, 'yoshi-open.tsv'),
    HC_HOME: C, KURABE_HOME: C, SHADOW_HOME: C, DIGEST_HOME: C, DIGEST_NOGH: '1', BL_LEDGER: path.join(C, 'orders-open.tsv'), BL_STATE: path.join(h, 'nai-state'), BL_NOGATE: '1',
    PUSH_FAKE_SEND: '', CLAUDE_CODE_ENTRYPOINT: ''
  });
  delete e.PUSH_FAKE_SEND;
  if (now) { Object.assign(e, { OCHITA_NOW: String(now), HUMAN_OP_NOW: String(now), HW_NOW: String(now), TS_NOW: String(now), TB_NOW: String(now), IW_NOW: String(now), URA_NOW: String(now), HC_NOW: String(now), JS_NOW: stamp(now), FRAME_OWNER_NOW: stamp(now) }); }
  return e;
}
function stamp(t) { const d = new Date((t + 9 * 3600) * 1000), p = n => String(n).padStart(2, '0'); return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate()) + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds()); }
module.exports = { mk, env, stamp, BASE, REAL };
