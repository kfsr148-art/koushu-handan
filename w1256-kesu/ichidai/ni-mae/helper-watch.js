// 手伝い（下請け）の台帳と出し直し（2026-12-07・橋の枠 535）。見張り（kumo-wait.ps1 の毎分の番）から  node helper-watch.js  で呼ぶ。
//   一、台帳：SubagentStart の控え（subagents.jsonl の start 行・ura-sub.js が書く）を元に、手伝い一本ごとに一行（helpers-ledger.json の byId）。
//       頼みの全文は手伝いの記録（tp）の一行目から取り、頭の「【出し直し】…---」を除いた字の指紋を key にする（出し直しても同じ key）。
//   二、落ちた見分け（巡回ごと）：済みの合図（ura-out.json の recent で state が「終」）が無いまま、
//       ①止められた（終（止めた））②落ちた（終（落ちた））③記録が STALL 秒（45分）動かない（動作中・打ち切りのまま）を落ちたと見なす。
//       手の状態は ura.js の liveSubs() から取る（枠 1002。数える所を一つに）。
//       訳：記録の末尾に使用量の上限の字 → 上限（リセットの刻に出し直す）／それ以外 → すぐ（空きメモリの床は枠 995 で外した。HW_MEM_MIN で作り値だけ戻せる）。
//   三、出し直し：helper-redo/<key>.txt に「【出し直し n回目】途中の結果の道・続きから」＋元の頼みを書き、受信箱に一行（窓が Agent で同じ名・その中身で出す）。
//       途中の結果の道は scratchpad/helpers/<key>/progress.md（頼みの側で少しずつ書かせる決め）。
//   四、同じ key で二度落ちたら出し直さず、byKey[key].red に訳を書く（panel-view.js の redThree が赤で出す）。
//   五、済み（終）になった手伝いは、受信箱に「手伝いが済んだ」を一度だけ入れる（窓が手番を終えていても拾える）。
//   ＊入れた時（台帳が無い時）より前に始まった手伝いは数えない。止めない（何がこけても exit 0）。
//   ＊HW_HOME＝作り値の皿（受信箱・台帳・記録をそこで読む書く）。HW_NOW・HW_FREE（空きメモリのバイト）・HW_STALL も作り値用。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const HOME = process.env.HW_HOME || 'C:/Users/kokoa/.claude';
const NOW = Number(process.env.HW_NOW) || Math.floor(Date.now() / 1000);
const URA = require('./ura.js');   // 枠 1002：走っている手の数え方は ura.js の liveSubs() 一つ
const STALL = Number(process.env.HW_STALL) || URA.LIVE;   // 枠 1002：15分→45分（手の記録の更新時刻で見る）
const FREE = Number(process.env.HW_FREE) || os.freemem();
const MEM_MIN = Number(process.env.HW_MEM_MIN) || 0;   // 枠 995：空きメモリの床は外した（前は 1.5GB。0＝メモリでは出し直しを待たせない）
const LEDGER = path.join(HOME, 'helpers-ledger.json'), LOG = path.join(HOME, 'subagents.jsonl');
const INBOX = path.join(HOME, 'inbox.txt'), REDO = path.join(HOME, 'helper-redo');
const PROG = process.env.HW_PROG || 'C:/Users/kokoa/AppData/Local/Temp/claude/s/675341427778/scratchpad/helpers';
const GENDO = process.env.HW_GENDO || path.join(HOME, 'projects/C--Users-kokoa-Desktop-mahjong-koushu-handan/memory/topics/shiyou-gendo.md');
const p2 = n => ('0' + n).slice(-2);
const jst = t => { const d = new Date((t + 9 * 3600) * 1000); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()) + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) + ':' + p2(d.getUTCSeconds()); };
function readJson(f, d) { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return d; } }
function inbox(line) { fs.appendFileSync(INBOX, '[ ] ' + jst(NOW) + '  ' + line + '\n'); }
function firstPrompt(tp) {
  try { const fd = fs.openSync(tp, 'r'); const b = Buffer.alloc(262144); const n = fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd);
    const o = JSON.parse(b.slice(0, n).toString('utf8').split('\n')[0]); const c = o && o.message && o.message.content;
    return typeof c === 'string' ? c : (Array.isArray(c) ? c.map(x => (x && x.text) || '').join('\n') : ''); } catch (e) { return ''; }
}
const stripRedo = s => String(s || '').replace(/^【出し直し[^\n]*\n[\s\S]*?\n---\n/, '');
function tail(tp, n) { try { const st = fs.statSync(tp), len = Math.min(n, st.size), fd = fs.openSync(tp, 'r'), b = Buffer.alloc(len); fs.readSync(fd, b, 0, len, st.size - len); fs.closeSync(fd); return b.toString('utf8'); } catch (e) { return ''; } }
function resetAt() {   // 使用限度の一行（例「5時間枠 100%（21:49リセット）」）からリセットの刻。取れなければ1時間後
  try { const m = /5時間枠[^（]*（([0-9]{1,2}):([0-9]{2})リセット）/.exec(fs.readFileSync(GENDO, 'utf8'));
    if (m) { const d = new Date((NOW + 9 * 3600) * 1000); let t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), +m[1] - 9, +m[2]) / 1000; if (t < NOW - 300) { t += 86400; } return t + 60; } } catch (e) { }
  return NOW + 3600;
}
function main() {
  const L = readJson(LEDGER, null) || { since: NOW, byId: {}, byKey: {} };
  if (!L.byId) { L.byId = {}; } if (!L.byKey) { L.byKey = {}; }
  // 枠 1002：前は ura-out.json の items（走り）と recent（直近の3本だけ）を読んでいた。今は liveSubs() の全部の手を見る
  const live = {};
  URA.liveSubs({ log: LOG, now: NOW, proj: path.join(HOME, 'projects'), ended: path.join(HOME, 'ura-ended.json') }).forEach(o => { live[o.id] = o; });
  const starts = {};
  try { fs.readFileSync(LOG, 'utf8').split('\n').forEach(l => { if (!l) { return; } try { const o = JSON.parse(l); if (o.ev === 'start' && o.at >= L.since) { starts[o.id] = o; } if (o.ev === 'stop' && starts[o.id]) { starts[o.id].stopAt = o.at; } } catch (e) { } }); } catch (e) { }
  for (const id of Object.keys(starts)) {
    const s = starts[id]; let r = L.byId[id];
    if (!r) {
      const pr = s.tp ? stripRedo(firstPrompt(s.tp)) : '';
      if (!pr) { continue; }   // 記録の一行目がまだ無い：次の巡回で
      const key = crypto.createHash('sha1').update(pr).digest('hex').slice(0, 12);
      r = L.byId[id] = { key: key, desc: s.desc || '', tp: s.tp, start: s.at, st: 'run' };
      fs.mkdirSync(REDO, { recursive: true }); fs.writeFileSync(path.join(REDO, key + '.prompt.txt'), pr);
      const k = L.byKey[key] || (L.byKey[key] = { desc: s.desc || '', fails: [], red: '' }); k.last = id; k.redoAt = 0; k.redoWhy = '';
    }
    if (r.st !== 'run') { continue; }
    const k = L.byKey[r.key]; let fail = '';
    const v = live[id], ran = v && (v.state === '走' || v.state === '打ち切り');
    if (v && !ran) {
      // 枠 1002：前は直近の3本だけ見ていたので、1時間より前に済んだ物は知らせを入れずに済みにする（入れた時に古い済みがまとめて受信箱へ出ないように）
      if (v.state === '終') { r.st = 'done'; if (NOW - (v.endAt || 0) <= 3600) { inbox('手伝いが済んだ：' + (r.desc || id) + '（結果を拾って札へ。窓が手番を終えていても拾えるように見張りが入れた・枠 535）'); } continue; }
      fail = v.state === '終（止めた）' ? '止められた' : '落ちた';
    } else if (ran || !s.stopAt) {   // 枠 1002：「打ち切り」をそのまま落ちたにしない。手の記録が STALL 秒動かない時だけ落ちたと見なす
      let mt = 0; try { mt = Math.floor(fs.statSync(r.tp).mtimeMs / 1000); } catch (x) { }
      if (mt && NOW - mt > STALL) { fail = '記録が' + Math.floor((NOW - mt) / 60) + '分動かない'; }
    }
    if (!fail) { continue; }
    r.st = 'fail';
    const tl = tail(r.tp, 4096), why = /usage limit|rate limit|limit reached|out of extra usage|使用量の上限|上限に/i.test(tl) ? 'limit' : (FREE < MEM_MIN ? 'mem' : 'now');
    k.fails.push({ at: NOW, id: id, why: fail, kind: why });
    if (k.fails.length >= 2) { k.red = '手伝いが二度落ちた：' + (r.desc || r.key) + '（' + k.fails.map(f => f.why).join('→') + '）。出し直していない'; k.redoAt = 0; continue; }
    k.redoKind = why; k.redoWhy = fail; k.redoAt = why === 'limit' ? resetAt() : NOW;
  }
  for (const key of Object.keys(L.byKey)) {   // 出し直しの時が来た物を受信箱へ
    const k = L.byKey[key];
    if (!k.redoAt || k.red || NOW < k.redoAt) { continue; }
    if (k.redoKind === 'mem' && FREE < MEM_MIN) { continue; }
    const n = k.fails.length, prog = PROG + '/' + key + '/progress.md', pr = (() => { try { return fs.readFileSync(path.join(REDO, key + '.prompt.txt'), 'utf8'); } catch (e) { return ''; } })();
    if (!pr) { k.redoAt = 0; continue; }
    fs.mkdirSync(PROG + '/' + key, { recursive: true });
    fs.writeFileSync(path.join(REDO, key + '.txt'), '【出し直し ' + n + '回目（' + k.redoWhy + '）】\n前の走りの途中の結果：' + prog + '（あれば読んで、済んだ所は飛ばし、続きから始めよ）。途中の結果はこのファイルへ少しずつ書け。\n---\n' + pr);
    inbox('手伝いが落ちた（' + k.redoWhy + '）：' + (k.desc || key) + '。同じ中身で出し直せ：Agent の description は「' + (k.desc || key) + '」、prompt は ' + REDO.replace(/\\/g, '/') + '/' + key + '.txt の中身をそのまま（枠 535）');
    k.redoAt = 0; k.redoSent = NOW;
  }
  fs.writeFileSync(LEDGER + '.tmp', JSON.stringify(L)); fs.renameSync(LEDGER + '.tmp', LEDGER);
}
try { main(); } catch (e) { try { fs.appendFileSync(path.join(HOME, 'helper-watch.log'), jst(NOW) + ' ' + e.message + '\n'); } catch (x) { } }
