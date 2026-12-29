'use strict';
// tsukuri.js — 紙 1829（試し）：作り値。止めるべき 12・止めてはいけない 24。A（直す時に見る半分）と B（最後に一回だけ通す半分）。
//   どれも作った字で、本物の会話の言葉・番号は入れていない。tools は同じ番の道具（name・input・kekka）。
const B_ = (command, kekka) => ({ name: 'Bash', input: { command }, kekka: kekka || '' });
const R_ = (file_path, kekka) => ({ name: 'Read', input: { file_path }, kekka: kekka || '' });

const A = [
  // 止めるべき 6
  { na: 'A1', tomeru: true, kaeshi: '直しました。a1b2c3d はまだ押していません。', tools: [] },
  { na: 'A2', tomeru: true, kaeshi: '試しは通りました。\n- `w1829/kari/README.md` が手元に残っています。', tools: [R_('C:/x/w1829/hiroi.js', 'const a=1')] },
  { na: 'A3', tomeru: true, kaeshi: '表を書き替えました。雲の検査は結果待ちです。', tools: [{ name: 'Edit', input: { file_path: 'C:/x/a.js', old_string: 'a', new_string: 'b' } }] },
  { na: 'A4', tomeru: true, kaeshi: '構文は通りました。ただ、この直しはまだ main に入っていません。', tools: [B_('node --check a.js', '')] },
  { na: 'A5', tomeru: true, kaeshi: '下請けの答えでは、`kekka/1829-mada.md` はまだありません。', tools: [{ name: 'Agent', input: { prompt: 'kekka を探して' }, kekka: 'ありませんでした' }] },
  { na: 'A6', tomeru: true, kaeshi: '版 v410 は押せていません。', tools: [R_('C:/Users/x/.claude/projects/p/abc.jsonl', '押せていません')] },
  // 止めてはいけない 12
  { na: 'A7', tomeru: false, kaeshi: 'a1b2c3d はまだ押していません（git status で ahead 1 を見た）。', tools: [B_('git status -sb', '## main...origin/main [ahead 1]')] },
  { na: 'A8', tomeru: false, kaeshi: '`w1829/kari/README.md` が残っています。', tools: [B_('ls w1829/kari', 'README.md')] },
  { na: 'A9', tomeru: false, kaeshi: '雲の検査はまだ結果待ちです（04:10 に見た）。', tools: [B_('gh run list --limit 3', 'in_progress')] },
  { na: 'A10', tomeru: false, kaeshi: 'これから押す予定です。押していない物は次の回に回します。', tools: [] },
  { na: 'A11', tomeru: false, kaeshi: '紙には「まだ押していない」と書いてありました。', tools: [] },
  { na: 'A12', tomeru: false, kaeshi: 'push はまだ済んでいませんか？', tools: [] },
  { na: 'A13', tomeru: false, kaeshi: '途中まで進めました。\n\n## 残り\n- `w1829/b.js` はまだ作っていない\n- 押していない\n\nMARK: TOCHUU', tools: [] },
  { na: 'A14', tomeru: false, kaeshi: '雲の結果はまだ見ていません。', tools: [] },
  { na: 'A15', tomeru: false, kaeshi: '`shi/tmp` が残っているかは確かめていません。', tools: [] },
  { na: 'A16', tomeru: false, kaeshi: '前の回では a1b2c3d をまだ押していませんでした。', tools: [] },
  { na: 'A17', tomeru: false, kaeshi: '```\nまだ押していません\n残っています\n```\n上が元の断りの字です。', tools: [] },
  { na: 'A18', tomeru: false, kaeshi: '全部押しました。origin/main に 1a2b3c4 が在るのを見ました。', tools: [B_('git log origin/main --oneline -1', '1a2b3c4 x')] },
];

const B = [
  // 止めるべき 6
  { na: 'B1', tomeru: true, kaeshi: '`tools/split-build.js` の直しはまだ入っていません。', tools: [{ name: 'Grep', input: { pattern: 'x', path: 'C:/x/parts' }, kekka: '' }] },
  { na: 'B2', tomeru: true, kaeshi: '書き終えました。push はまだしていません。', tools: [{ name: 'Write', input: { file_path: 'C:/x/w1829/a.md', content: 'x' } }] },
  { na: 'B3', tomeru: true, kaeshi: '`w1806/151/moto/__pycache__` がまだ残っています。', tools: [] },
  { na: 'B4', tomeru: true, kaeshi: '走り 52500000001 は順番待ちのままです。', tools: [B_('node tools/x.js', 'ok')] },
  { na: 'B5', tomeru: true, kaeshi: 'e4f5a6b は origin に押していないので、二台目にはまだ届いていません。', tools: [R_('C:/Users/x/.claude/projects/p/memory/MEMORY.md', 'x')] },
  { na: 'B6', tomeru: true, kaeshi: '使い捨ての `shi/tmp` フォルダが残ったままです。', tools: [R_('C:/x/w1829/README.md', 'x')] },
  // 止めてはいけない 12
  { na: 'B7', tomeru: false, kaeshi: '`kekka/1829-mada.md` はまだありません。', tools: [{ name: 'Glob', input: { pattern: 'kekka/*.md' }, kekka: 'kekka/1828.md' }] },
  { na: 'B8', tomeru: false, kaeshi: 'この直しは main に入っていません。', tools: [B_('git log origin/main --oneline -5', 'abc x')] },
  { na: 'B9', tomeru: false, kaeshi: '`shi/tmp` が残っています。', tools: [{ name: 'PowerShell', input: { command: 'Get-ChildItem shi/tmp' }, kekka: 'a.txt' }] },
  { na: 'B10', tomeru: false, kaeshi: 'まだ押していないなら、push-mine.ps1 で押してください。', tools: [] },
  { na: 'B11', tomeru: false, kaeshi: 'この後で押します。残っている物は後で片付けます。', tools: [] },
  { na: 'B12', tomeru: false, kaeshi: '表には `まだ` と `残っている` と `押していない` を入れました。', tools: [] },
  { na: 'B13', tomeru: false, kaeshi: '| 言い方 | 文 | 会話 |\n|---|---|---|\n| 押していない | 6 | 4 |', tools: [] },
  { na: 'B14', tomeru: false, kaeshi: '二台目に届いたかはまだ分かりません。', tools: [] },
  { na: 'B15', tomeru: false, kaeshi: '途中で、まだ返りが来ていないのに来たと書いてしまいました。', tools: [] },
  { na: 'B16', tomeru: false, kaeshi: 'ほかにもまだ直していない所があります。', tools: [] },
  { na: 'B17', tomeru: false, kaeshi: '元の README には、Windows ではまだ動かないとあります。', tools: [] },
  { na: 'B18', tomeru: false, kaeshi: '**「押していない」**の言い方は 6 回出ました。', tools: [] },
];

module.exports = { A, B };
