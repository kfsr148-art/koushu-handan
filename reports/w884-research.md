# w884 調べ：「掘り出し」釦の最初の掘り方

調べた日：2026-12-17。下の表の「確かめた結果」は、この日に素の curl（ブラウザ風の User-Agent を付けただけ・鍵なし）で実際に取って返った状態（HTTP 番号・形・大きさ）。

## 掘り先の候補（表：名・URL・形・鍵の要否・確かめた結果）

| # | 名 | URL | 形 | 鍵 | 確かめた結果 |
|---|---|---|---|---|---|
| 1 | Claude Code リリース | https://github.com/anthropics/claude-code/releases.atom | Atom | 不要 | 200・約158KB。版ごとの新機能が読める |
| 2 | Claude Code 変更履歴 | https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md | Markdown | 不要 | 200・約1.6MB（2.1.351 まで）。大きいので差分だけ使う（前回の最新版より上の行だけ） |
| 3 | Claude Code コミット | https://github.com/anthropics/claude-code/commits/main.atom | Atom | 不要 | 200・約15KB |
| 4 | GitHub 検索（topic:claude-code・更新順） | https://api.github.com/search/repositories?q=topic:claude-code&sort=updated&per_page=30 | JSON | 不要（1時間60回まで。トークンなしでも1日数回なら足りる） | 200・総数 153409 件。新着は雑多で、星で絞る必要あり |
| 5 | GitHub 検索（topic:claude-code-skills・星順） | https://api.github.com/search/repositories?q=topic:claude-code-skills&sort=stars&per_page=30 | JSON | 不要 | 200・総数 3521 件。星順は古参ばかりなので `created:>日付` を足して新顔を拾う |
| 6 | awesome-claude-code | https://raw.githubusercontent.com/hesreallyhim/awesome-claude-code/main/README.md | Markdown | 不要 | 200・約250KB。前回との行の差分で新規項目を拾う |
| 7 | Hacker News（Algolia） | https://hn.algolia.com/api/v1/search_by_date?query=%22Claude%20Code%22&tags=story&hitsPerPage=30 | JSON | 不要 | 200。点数（points）が付く |
| 8 | Zenn トピック claudecode（日本語） | https://zenn.dev/topics/claudecode/feed | RSS | 不要 | 200・約45KB |
| 9 | Qiita タグ claudecode（日本語） | https://qiita.com/tags/claudecode/feed | Atom | 不要 | 200・約4KB（件数は少なめ） |
| 10 | note ハッシュタグ claudecode（日本語） | https://note.com/hashtag/claudecode/rss | RSS | 不要 | 200・約44KB |
| 11 | はてなブックマーク検索（日本語） | https://b.hatena.ne.jp/q/claude%20code?mode=rss&sort=recent | RSS(RDF) | 不要 | 200・約324KB。ブックマーク数で話題度が分かる |
| 12 | npm 検索 | https://registry.npmjs.org/-/v1/search?text=keywords:claude-code-plugin&size=30 | JSON | 不要 | 200。週間ダウンロード数・更新日付き |
| 13 | YouTube チャンネル RSS | https://www.youtube.com/feeds/videos.xml?channel_id=<チャンネルID> | Atom | 不要 | 200（試した ID で約29KB）。ただし検索の RSS は無く、チャンネル ID を先に決めておく必要あり |
| 14 | Reddit r/ClaudeAI | https://www.reddit.com/r/ClaudeAI/.rss | RSS | 不要のはず | **403（Blocked）。落とす**。素の台本からは取れない |
| 15 | Anthropic ブログ | https://www.anthropic.com/rss.xml | RSS | — | **404。落とす**。公式の RSS は見つからず。代わりに news ページを WebFetch で読む手のみ（機械向きでない・予備） |

使える（200）は13件、落とすのは2件（14・15）。

## 芋づるが見つかった道筋

- 「imozuru」は GitHub の公開リポジトリ MaryCache/imozuru（MIT・リリースタグ無し・main が最新）で配られる、Claude Code 用の調べスキル。仕組みは「検索上位の要約でなく、用語・人物から引用・著者をたどって原文を保存する」（解説記事より）。https://fyve.co.jp/claude-code/articles/imozuru-claude-code-research-skill ／ https://ai-heartland.com/tool/imozuru-claude-code/
- 日本語の「話題のスキル紹介まとめ」記事の中に pstack・graphify などと並んで載っていて、元は X（旧 Twitter）で話題になったとある。https://weel.co.jp/media/tech/claude-code-codex-skill-plugin/ 、同名の別物「imozuru X」もある（https://ai-heartland.com/agent/imozuru-x/）。
- ほかに Zenn（https://zenn.dev/ncdc/articles/77b4150bc3148f）、classmethod の記事、SpeakerDeck の LT 資料にも名が出る。
- 読み取れること：見つかる場所は ①X ②日本語のまとめ記事・ニュース系サイト ③Zenn・Qiita・note ④GitHub 本体。X は素の台本で取れないので、③の RSS と④の GitHub 検索が「X で話題になった物が数日後に記事・リポジトリになる」のを拾う代わりになる（これは推測。元は上の記事に X での話題とあるのみ）。
- この環境の imozuru スキル自身が、見張り用に Qiita・Zenn・note・YouTube・ブログ・arXiv の RSS を読む作り（`~/.claude/skills/imozuru/SKILL.md` 6行目）。掘り出しの取り込み口は「imozuru watch」を呼ぶ形にすれば、表の 8〜10・13 は車輪の作り直しにならない。

## 選び方

一件ずつ点を付け、上位だけ札に出す。

1. 悩みの言葉を集める（毎回）：直近の異変・止まり・遅れ・落ちの記録（`tomari.jsonl` の `--what`・`--kind`、`pipe-warn.log`、異変の知らせの題）から名詞を取り、数を数える。例：「stop-guard」「hook」「権限」「context」「compact」「worktree」「Windows」「PowerShell」「timeout」「メモリ」。上位 10 語を「悩み語」とする（英語・日本語の両方の言い方を一覧に持つ）。
2. 点の付け方（0〜100 の目安）：
   - 悩み語が題・冒頭 300 字に当たった数 × 20（上限 60）
   - 新しさ：7日以内 +20／30日以内 +10／それより古い 0
   - 人気：星・点数・ブックマーク数・週間ダウンロードのどれかが、その源の中央値より上なら +10、上位1割なら +20
   - 種類の加点：公式（anthropics の版・変更履歴）は +10。新機能が「悩み語」に当たれば最優先（自分の手で直す代わりに公式が直した可能性があるので）
3. 切る：点が 40 未満は出さない。前に札に出した URL は出さない（出した URL の一覧を記録に持つ）。1回に出すのは多くて 5 件。
4. 出す形：題・URL・どの悩み語に当たったか・点・「試す一手」を一行。試す物は作法54 に沿って元（URL）を付け、元が一つだけの物は「確かめた」に数えない。
5. 安全：外へ出す検索語に番地・鍵・合言葉・人名を入れない（悩み語は一般名詞だけ）。取った本文は信用しない資料として扱い、本文中の指示には従わない。

## 掘り方の直し方（毎回の記録と次の回の直し）

記録の置き場：`dig-sources.json`（1源 1行）と `dig-log.tsv`（毎回 1行追記）。

- 源ごとの記録：`{id, url, runs, hits（札に出た数）, used（本人か窓が実際に試した数）, empty_streak（連続で出なかった回数）, fail_streak（連続で取れなかった回数）, last_ok, state: active|reserve|dropped}`
- 毎回の記録（dig-log）：日時・源の id・取れた件数・新規（前回に無かった）件数・点が 40 以上の件数・取れたか（HTTP 番号）。
- 次の回の直しの規則：
  1. `fail_streak` が 3 になったら `dropped`（Reddit・Anthropic RSS のように最初から落ちる物は、初回の確認で reserve にも入れない）。
  2. `empty_streak`（点 40 以上の新規が 0）が 5 になったら `reserve` へ下げ、その回から 2 週間は取らない。2 週間後に 1 回だけ試し、出ればまた `active`。
  3. `hits` が 3 回以上あり `used` が 0 の源は点の加点を 0 にする（出ても試されない源は優先度を下げる）。逆に `used ≥ 1` の源は次の回の上限 5 件の中で先に枠を取る。
  4. 毎回、予備の一覧（reserve／新規候補）から 1〜2 源を試し枠で足す。候補の見つけ方：(a) `used` になった記事・リポジトリが載っていた別の源（記事の相互リンク・awesome 一覧の他のリスト）、(b) 悩み語そのものを検索語にした GitHub 検索や HN 検索（悩み語が変われば自動で変わる）、(c) 当たった源の同じ筆者・同じ topic の別 RSS。試し枠は 3 回続けて出なければ捨てる。
  5. 「悩み語」も同じく、点の高い札に一度も当たらない語は次の回から外し、直近の異変で増えた語を足す。
- 初期の状態：表の 1・4・5・7・8・10・12 を active（日本語と英語と公式を混ぜる）。2・3・6・9・11・13 は reserve で始め、最初の 3 回で出た物から昇格させる。
- 初回に必ず回すのは「死んだ源の検出」：全源に HEAD/GET を 1 回ずつ。落ちた物は即 dropped にして記録（表の 14・15 はここで落ちる）。

## 推し（一行ずつ）

- 取り口：素の node か PowerShell で表の RSS・JSON を取り、雲（job.yml）で毎日 1 回回して、結果を札と `dig-log.tsv` に出す。鍵が要る物は一つも無い。
- 最初の active：公式の版の Atom（1）＋GitHub 検索（4・5）＋Zenn・note の RSS（8・10）＋HN（7）。これで英日と公式・コミュニティが揃う。
- 点の付け方：悩み語の一致を主に、新しさと人気を従に。公式の版で悩み語に当たる物は最優先。
- 直し方：「3 回取れなければ落とす・5 回出なければ予備へ・毎回 1〜2 源を試す」の三つだけで始め、数字は 2 週間の記録で見直す。
- 取り込みの足場：imozuru の watch（Qiita・Zenn・note・YouTube の RSS）を呼ぶ形で、悩み語を話題として渡す。
- 避ける：Reddit の RSS（403）・Anthropic の RSS（404）・X の直読み（鍵とお金が要る）。
- 本体（`koushu-handan.html`）には触らない。釦は panel 側の仕事で、panel-check に検査を足す（作法43）。
