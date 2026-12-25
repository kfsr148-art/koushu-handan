// tools/claude-kekka.js — 枠 937（2026-12-20）：claude -p --output-format json の返し（out.json）を、使う字と「落ちた訳」に分ける。
//   元：claude が落ちると訳は out.json の中だけに残り、段は「exit code 1」の一行で終わって、記録にも様子にも知らせにも訳が出なかった（04:30・04:31 の X の要点）。
//   使い方：node tools/claude-kekka.js <claude の終了コード> <字を書く先>
//     良い時：字を <字を書く先>、使った量を use.json に書いて終了 0。
//     落ちた時：訳を why.txt（知らせが読む）と、走りの注釈「落ちた訳」（VAIO の ura.js が読む）に出して終了 1。
'use strict';
const fs = require('fs');
const rc = Number(process.argv[2]) || 0, dst = process.argv[3];
const one = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
let raw = '', j = null;
try { raw = fs.readFileSync('out.json', 'utf8'); j = JSON.parse(raw); } catch (e) { }
const text = j ? String(j.result || '').trim() : '';
if (rc === 0 && j && !j.is_error && text) {
  fs.writeFileSync(dst, text);
  fs.writeFileSync('use.json', JSON.stringify({ cost: j.total_cost_usd, usage: j.usage, ms: j.duration_ms }));
  process.exit(0);
}
const sub = j ? one(j.subtype) : '', err = j ? one([].concat(j.errors || []).map(e => (e && e.message) || e).join(' ')) : '';
const said = one(text) || err || (j ? '' : one(raw));
const why = ('claude が落ちた：' + [sub && sub !== 'success' ? sub : '', said || '返しが空', '終了 ' + rc].filter(Boolean).join('・')).replace(/(sk-|ghp_|github_pat_|xox)[A-Za-z0-9_-]+/g, '【伏せ】').slice(0, 160);
fs.writeFileSync('why.txt', why + '\n');
console.log('落ちた訳：' + why);
console.log('::error title=落ちた訳::' + why.replace(/%/g, '%25'));
process.exit(1);
