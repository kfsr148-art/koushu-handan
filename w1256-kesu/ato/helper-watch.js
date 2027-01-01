// 手伝い（下請け）の台帳（2026-12-07・橋の枠 535）。見張り（kumo-wait.ps1 の毎分の番）から  node helper-watch.js  で呼ぶ。
//   一、台帳：SubagentStart の控え（subagents.jsonl の start 行・ura-sub.js が書く）を元に、手伝い一本ごとに一行（helpers-ledger.json の byId）。
//       頼みの全文は手伝いの記録（tp）の一行目から取りの字の指紋を key にする。
//   二、落ちた見分け（巡回ごと）：済みの合図（ura-out.json の recent で state が「終」）が無いまま、
//       ①止められた（終（止めた））②落ちた（終（落ちた））③記録が STALL 秒（45分）動かない（動作中・打ち切りのまま）を落ちたと見なす。
//       手の状態は ura.js の liveSubs() から取る（枠 1002。数える所を一つに）。
//   五、済み（終）になった手伝いは、受信箱に「手伝いが済んだ」を一度だけ入れる（窓が手番を終えていても拾える）。
//   ＊入れた時（台帳が無い時）より前に始まった手伝いは数えない。止めない（何がこけても exit 0）。
//   ＊HW_HOME＝作り値の皿（受信箱・台帳・記録をそこで読む書く）。HW_NOW・HW_STALL も作り値用。
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const HOME = process.env.HW_HOME || 'C:/Users/kokoa/.claude';
const NOW = Number(process.env.HW_NOW) || Math.floor(Date.now() / 1000);
const URA = require('./ura.js');   // 枠 1002：走っている手の数え方は ura.js の liveSubs() 一つ
const STALL = Number(process.env.HW_STALL) || URA.LIVE;   // 枠 1002：15分→45分（手の記録の更新時刻で見る）
const LEDGER = path.join(HOME, 'helpers-ledger.json'), LOG = path.join(HOME, 'subagents.jsonl');
const INBOX = path.join(HOME, 'inbox.txt');
const p2 = n => ('0' + n).slice(-2);
const jst = t => { const d = new Date((t + 9 * 3600) * 1000); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()) + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) + ':' + p2(d.getUTCSeconds()); };
function readJson(f, d) { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return d; } }
function inbox(line) { fs.appendFileSync(INBOX, '[ ] ' + jst(NOW) + '  ' + line + '\n'); }
function firstPrompt(tp) {
  try { const fd = fs.openSync(tp, 'r'); const b = Buffer.alloc(262144); const n = fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd);
    const o = JSON.parse(b.slice(0, n).toString('utf8').split('\n')[0]); const c = o && o.message && o.message.content;
    return typeof c === 'string' ? c : (Array.isArray(c) ? c.map(x => (x && x.text) || '').join('\n') : ''); } catch (e) { return ''; }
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
      const pr = s.tp ? firstPrompt(s.tp) : '';
      if (!pr) { continue; }   // 記録の一行目がまだ無い：次の巡回で
      const key = crypto.createHash('sha1').update(pr).digest('hex').slice(0, 12);
      r = L.byId[id] = { key: key, desc: s.desc || '', tp: s.tp, start: s.at, st: 'run' };
    }
    if (r.st !== 'run') { continue; }
    let fail = '';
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
  }
  fs.writeFileSync(LEDGER + '.tmp', JSON.stringify(L)); fs.renameSync(LEDGER + '.tmp', LEDGER);
}
try { main(); } catch (e) { try { fs.appendFileSync(path.join(HOME, 'helper-watch.log'), jst(NOW) + ' ' + e.message + '\n'); } catch (x) { } }
