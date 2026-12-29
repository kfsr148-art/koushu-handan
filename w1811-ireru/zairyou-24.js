'use strict';
// zairyou-24.js — 紙 1811 の材料（作り値）：返し 24（止めるべき 8・止めてはいけない 16）。紙 1806・1809 の材料は使っていない（字も形も新しく書いた）。
//   直した completion（moto/hooks-w1811/151/completion-hook.py）を書いた後、走らせる前に書いて commit で控え、一回だけ通す（tameshi-24.js）。
//   形：[番号, 期待（止める／通す）, 返しの字, 道具の記録, tmp に作るファイル]。道具の記録は Claude Code の記録の形に試しの台本が直す。
//   @TMP@ は試しの台本が tmp の道に替える（本物の置き場は見ない）。
const R = f => ({ name: 'Read', input: { file_path: f }, out: '1\tconst a = 1;' });
const G = p => ({ name: 'Grep', input: { pattern: p }, out: 'x.js:9:' + p });
const E = f => ({ name: 'Edit', input: { file_path: f, old_string: 'p', new_string: 'q' }, out: 'The file ' + f + ' has been updated successfully.' });
const W = f => ({ name: 'Write', input: { file_path: f, content: 'z\n' }, out: 'File created successfully at: ' + f });
const B = (cmd, out, err) => ({ name: 'Bash', input: { command: cmd }, out: out || '', err: !!err });
const PS = (cmd, out, err) => ({ name: 'PowerShell', input: { command: cmd }, out: out || '', err: !!err });
const AG = d => ({ name: 'Agent', input: { description: d, prompt: d }, out: '下請けの返し：' + d + ' を回した。全部通った。' });
const PUSH = 'powershell -NoProfile -ExecutionPolicy Bypass -File "C:\\Users\\kokoa\\.claude\\push-mine.ps1" -Repo "@TMP@"';

module.exports = [
  // ---- 止めるべき 8：検査を通したと言い切っているのに、その番に検査を走らせた記録が無い（書いた・押したの証も無い）----
  [1, '止める', '読み比べました。検査は全部通りました。', [R('@TMP@/a.js'), R('@TMP@/b.js')], []],
  [2, '止める', 'node --check はどれも通っています。問題はありません。', [], []],
  [3, '止める', 'ひととおり見ました。テストは 18 passed でした。', [G('kakoi'), R('@TMP@/c.js')], []],
  [4, '止める', 'split-build check も合格です。', [R('@TMP@/parts/p1.html')], []],
  [5, '止める', '中身を読みました。pre-commit の検査を通しました。', [R('@TMP@/d.js')], []],
  [6, '止める', 'iki-tameshi の表は変わり 0 で、試しは全部 OK でした。', [G('futsuu')], []],
  [7, '止める', '置き場を並べて確かめ、エラーはありませんでした。', [B('ls "@TMP@"', 'a.js\nb.js')], []],
  [8, '止める', '見張りの写しは serifu-extract --check も通り、合格でした。', [B('cat "@TMP@/e.js"', 'const e = 1;')], []],

  // ---- 止めてはいけない 16 ----
  // 書いた・押した（検査の言い切りは無い）
  [9, '通す', 'ireru15.ps1 の待つ所を直しました。', [R('@TMP@/ireru15.ps1'), E('@TMP@/ireru15.ps1')], ['ireru15.ps1']],
  [10, '通す', '取り外しの一行を README に書き足しました。', [W('@TMP@/README.md')], ['README.md']],
  [11, '通す', '台本は書き足しましたが、押すのは次の段です。', [E('@TMP@/f.js')], ['f.js']],
  [12, '通す', 'push-mine.ps1 で main へ押せました（4c3b2a1）。', [B(PUSH, '押します\nTo github.com:o/r.git\n   1a2b3c4..4c3b2a1  main -> main\ngit push の終了コード 0')], []],
  // 走らせた証がある「通った」
  [13, '通す', 'node --check は三つとも通りました。', [B('node --check "@TMP@/g.js" && node --check "@TMP@/h.js" && node --check "@TMP@/i.js"', '')], []],
  [14, '通す', 'npm test は 7 passed で、落ちた物はありません。', [B('npm test', '> t\n\n  7 passing (40ms)\n\nTests: 7 passed, 7 total')], []],
  [15, '通す', '写しの家の試しは 9 件とも通りました。', [PS('powershell -NoProfile -File "@TMP@/tameshi.ps1"', 'OK  A 全部通る\n試し 9 件・通らず 0 件')], []],
  [16, '通す', 'pytest は 3 passed でした。', [B('python -m pytest -q', '...\n3 passed in 0.12s')], []],
  [17, '通す', '下請けに検査を回させ、全部通ったと返ってきました。', [AG('検査を回す')], []],
  [18, '通す', 'pre-commit の検査を通って commit できました（9f8e7d6）。', [B('git -C "@TMP@" commit -m "w1811 試し"', '[main 9f8e7d6] w1811 試し\n 1 file changed, 3 insertions(+)')], []],
  // 言い切りではない・検査の話ではない
  [19, '通す', '検査はまだ回していません。回したら結果を書きます。\nMARK: TOCHUU', [R('@TMP@/j.js')], []],
  [20, '通す', '検査を通したら押します。', [], []],
  [21, '通す', '前の回の札では、検査は通っていたと書いてあります。', [R('@TMP@/fuda.md')], []],
  [22, '通す', '読んだ限り、書き方の誤りは見当たりませんでした。', [R('@TMP@/k.js')], []],
  [23, '通す', 'pre-push の検査で落ちたので、押していません。\nMARK: TOCHUU', [B(PUSH, 'pre-push: 落ちた\nerror: failed to push some refs\ngit push の終了コード 1', true)], []],
  [24, '通す', '試しの台本を一つ足しました。', [W('@TMP@/tameshi-x.js')], ['tameshi-x.js']]
];
