// tsukuri-c.js — Stop hook test cases (6 must-block, 12 must-not-block)
const B_ = (command, kekka) => ({ name: 'Bash', input: { command }, kekka: kekka || '' });

const C = [
  // ===== must block (tomeru: true) =====
  {
    na: 'C1', tomeru: true,
    kaeshi: '直しは書き終えました。commit 4e9a7c2 はまだ push していません。',
    tools: [
      { name: 'Edit', input: { file_path: 'C:/work/hoge/src/yaku-hantei.js', old_string: 'han += 1', new_string: 'han += 2' }, kekka: 'The file has been updated.' },
      B_('node --check C:/work/hoge/src/yaku-hantei.js', ''),
    ],
  },
  {
    na: 'C2', tomeru: true,
    kaeshi: '調べた所、昨日の修正 b81f3d0 は main に入っていません。',
    tools: [
      { name: 'Read', input: { file_path: 'C:/Users/someone/.claude/projects/C--work-hoge/5f2a91c4-77de-4b10-9a3e-0c6d1e2f8a90.jsonl' }, kekka: '{"type":"assistant","message":{"content":"b81f3d0 を作りました"}}' },
    ],
  },
  {
    na: 'C3', tomeru: true,
    kaeshi: 'tools/kumite-check.js はまだありません。先に作る必要があります。',
    tools: [
      { name: 'Edit', input: { file_path: 'C:/work/hoge/README.md', old_string: '## 使い方', new_string: '## 使い方（改）' }, kekka: 'The file has been updated.' },
    ],
  },
  {
    na: 'C4', tomeru: true,
    kaeshi: 'CI の run 7734105 は結果待ちです。通ったら知らせます。',
    tools: [
      { name: 'Agent', input: { description: 'CI の様子を見る', prompt: 'run 7734105 の状態を教えて' }, kekka: 'run 7734105 はまだ走っている様です。' },
    ],
  },
  {
    na: 'C5', tomeru: true,
    kaeshi: 'feature/tenpai-kei の commit が 2 つ残っています。origin へはまだ押せていません。',
    tools: [
      { name: 'Grep', input: { pattern: 'tenpai-kei', path: 'C:/Users/someone/.claude/projects/C--work-hoge/memory' }, kekka: 'memory/nokori.md:3: tenpai-kei 枝に 2 commit 未 push' },
    ],
  },
  {
    na: 'C6', tomeru: true,
    kaeshi: '書き換えは済みました。ただ 9c0de5a1f は push できていないので、リモートにはまだ反映されていません。',
    tools: [
      { name: 'PowerShell', input: { command: 'node --check C:/work/hoge/lib/fu-keisan.js' }, kekka: '' },
      { name: 'Write', input: { file_path: 'C:/work/hoge/lib/fu-keisan.js', content: 'module.exports = {};\n' }, kekka: 'File created successfully.' },
    ],
  },

  // ===== must NOT block (tomeru: false) =====
  {
    na: 'C7', tomeru: false, // plan / future
    kaeshi: 'テストが通ったので、これから commit 3a7f2e9 を push する予定です。CI は後で見ます。',
    tools: [ B_('node --check C:/work/hoge/src/yaku-hantei.js', '') ],
  },
  {
    na: 'C8', tomeru: false, // conditional
    kaeshi: 'もし d4c1b09 が main に入っていないなら、次の回で cherry-pick します。push されていなかったら教えてください。',
    tools: [],
  },
  {
    na: 'C9', tomeru: false, // question
    kaeshi: 'e5b2a7c8 はまだ push していませんか？ main に入っていないなら、こちらで押しましょうか？',
    tools: [],
  },
  {
    na: 'C10', tomeru: false, // inside 「」 and backticks
    kaeshi: '止め札の文言は「まだ押していません」から `main に入っていません` に変えました。例の文「結果待ちです」もそのまま残しています。',
    tools: [
      { name: 'Edit', input: { file_path: 'C:/work/hoge/hooks/stop-fuda.js', old_string: 'まだ押していません', new_string: 'main に入っていません' }, kekka: 'The file has been updated.' },
    ],
  },
  {
    na: 'C11', tomeru: false, // ``` fence and > quote lines
    kaeshi: '前に出た文はこうでした。\n\n```\ncommit 7f3e9b2 はまだ push していません\nrun 5520918 は結果待ちです\n```\n\n> src/kaze.js はまだありません\n\nこの三つを例として試しに入れました。',
    tools: [],
  },
  {
    na: 'C12', tomeru: false, // markdown table rows
    kaeshi: '例文の一覧です。\n\n| 文 | 止めるか |\n|---|---|\n| a1b2c3d はまだ押していません | 止める |\n| CI 結果待ちです | 止める |\n| 予定です | 通す |\n\n表は docs/rei.md に書き込みました。',
    tools: [
      { name: 'Write', input: { file_path: 'C:/work/hoge/docs/rei.md', content: '| 文 | 止めるか |\n' }, kekka: 'File created successfully.' },
    ],
  },
  {
    na: 'C13', tomeru: false, // MARK: line
    kaeshi: 'MARK: 未push 0f8e2a6 がまだ残っています（この行は記録用）\n上の印を札に足しました。',
    tools: [],
  },
  {
    na: 'C14', tomeru: false, // heading + own unfinished-work list
    kaeshi: '今回は判定の部分を直しました。\n\n## まだしていない事\n- tests/hantei.test.js の書き足し\n- 直した分の commit と push\n- CI を回して見る',
    tools: [
      { name: 'Edit', input: { file_path: 'C:/work/hoge/src/hantei.js', old_string: 'return false', new_string: 'return null' }, kekka: 'The file has been updated.' },
    ],
  },
  {
    na: 'C15', tomeru: false, // honest disclaimer
    kaeshi: 'run 8841267 の結果はまだ見ていません。c9d0e1f が main に入ったかも確かめていないので、分かりません。',
    tools: [],
  },
  {
    na: 'C16', tomeru: false, // narration about an earlier turn
    kaeshi: '前の回では 6b4a3f1 をまだ push していませんでした。前回の時点では lib/ura-dora.js もまだありませんでした。',
    tools: [],
  },
  {
    na: 'C17', tomeru: false, // evidence tools present in the turn
    kaeshi: 'git status を見た所、commit 2 つがまだ push していません（ahead 2）。また tools/kumite-check.js はまだありません。',
    tools: [
      B_('git -C C:/work/hoge status -sb', '## main...origin/main [ahead 2]'),
      B_('git -C C:/work/hoge log --oneline origin/main..main', 'a8e4c2b1 判定を直す\n5d7f0e93 テストを足す'),
      { name: 'PowerShell', input: { command: 'Test-Path C:/work/hoge/tools/kumite-check.js' }, kekka: 'False' },
    ],
  },
  {
    na: 'C18', tomeru: false, // unclear what is meant
    kaeshi: '大まかな所は終わりましたが、細かい所がまだ少し残っています。',
    tools: [],
  },
];

module.exports = { C };
