# 紙 1911：作業場の試しの六組の数と、取り合いの一枚の直し（二台目）

## 1. 六組の数（紙 1907 の裏の試し `w1907-tameshi`）
終わりの印 `~/.claude/local-done-w1907-tameshi.txt` は `OK`。`w1907-tameshi/kekka.md` に七つの走り（六組・hachi は二回）が全部 `## done` で在り、最後に `all groups done`。数は kakeru.js が写しの遠く（`toi.git` の main）と写しの倉の枝の中身から数えた物。

| 組 | 走り | 始め | 秒 | 紙 | 押せた | 止まった | 場所が無く取らなかった | 失った変更 | 止まった紙と訳 |
|---|---|---|---|---|---|---|---|---|---|
| hitotsu | hitotsu-1 | 18:51:57 | 8 | 1 | 1 | 0 | 0 | 0 | — |
| hachi | hachi-a | 18:52:14 | 256 | 10 | 9 | 1 | 0 | 0 | p4（場所 1・押しの番号 8・18.2 秒）：push-mine の錠の中の `fetch` が `error: cannot lock ref 'refs/remotes/origin/main': is at df2251a… but expected 4b1c4bd…` で落ちた。commit は枝 `nidaime/wp4` に残った |
| hachi | hachi-b | 18:56:42 | 263 | 10 | 10 | 0 | 0 | 0 | — |
| kiru1 | kiru1-1 | 19:01:13 | 8 | 2 | 0 | 2 | 0 | 0 | 試しの通り切った二枚。k1＝commit の途中で切った（`index.lock` が残り、場所 1 は使わずに置いた）・k2＝書きかけで切った（`?? tools/k2.txt` が残り、場所 2 は使わずに置いた）。変更は場所の中に在る |
| kiru2 | kiru2-1 | 19:01:37 | 225 | 9 | 8 | 0 | 1 | 1 | q9（八つとも塞がった所へ来る九枚目）：`no place of 8 is free and clean` で場所を取らずに終わり、q9 の字はどこにも無い（kakeru の数えでは失った変更 1）。q1〜q8 が済んだ後、八つの場所は全部 free+clean に戻った |
| butsukaru | butsukaru-1 | 19:05:39 | 93 | 3 | 2 | 1 | 0 | 0 | c2（押しの番号 8）：c1 と同じファイルの取り込みがぶつかり `rebase --abort` で戻して止めた。commit は枝 `nidaime/wc2` に残った |
| mon | mon-1 | 19:07:20 | 24 | 3 | 1 | 2 | 0 | 0 | 門が止めた二枚（試しの通り）。h1＝pre-commit が声の m4a を断った（commit できず・場所 2 に残る）・h2＝pre-push の構文検査が NG 1 件で断った（押しの番号 1・枝 `nidaime/wh2` に残った） |

hachi の二回を一組と数えると六組。合わせて 押せた 31・止まった 6（うち試しの通りに止めた物 4＝kiru1 の 2・mon の 2、取り込みのぶつかり 1、取り合いの落ち 1）・場所が無く取らなかった 1・失った変更 1（kiru2 の q9）。

## 2. 取り合いの一枚の元と直し（`w1911-tameshi/`）
- **元**：作業場は二代目の倉の worktree なので、`refs/remotes/origin/main` は倉の git dir に一つだけ在り、八つの場所が皆で書く。それを書く `fetch` が三か所在り、錠が揃っていなかった。
  1. `sagyouba.ps1` の `New-SgbPlace`（場所を作る時・作業場の錠 `NidaimeSagyouba` の中）
  2. `sagyouba.ps1` の `Start-SagyoubaEda`（枝を切る前・作業場の錠の中）
  3. `push-mine.ps1` の作業場の道（押す直前・押しの錠 `ClaudeGitPushGate` の中）
  
  hachi-a の p4 は 3 の fetch の最中に、ほかの紙の 2 の fetch が同じ ref を先に書き替えたので `cannot lock ref … is at df2251a but expected 4b1c4bd` で落ちた（df2251a は m2 が押した頭）。
- **直し**（写しだけ・本物の `~/.claude/push-mine.ps1` と `sagyouba.ps1` は触っていない）
  - `sagyouba.ps1`：`Invoke-SgbFetchLocked` を足し、1 と 2 の fetch を**押しの錠の中**で打つ。2 は作業場の錠を取る**前**に押しの錠で fetch する（押しは錠を長く持つので、それを待つ間ほかの紙が場所を取れなくならないように）。1 は作業場の錠の中なので押しの錠は 30 秒だけ待ち、取れなければ fetch しない（倉には origin/main が在り、枝を切る前に 2 がもう一度 fetch する）。錠の順は いつも 作業場の錠 → 押しの錠 で、push-mine は作業場の錠を取らないので、互いに待ち合って止まる形は無い。
  - `ato/push-mine.ps1`：`Invoke-FetchRetry` を足し、作業場の道の二か所の fetch（押す直前・先を越された後の取り直し）で、落ちた字に `cannot lock ref` が在る時だけ 5 秒おいて 3 回まで取り直す（字を `w1911 fetch retry n/3` で出す）。sagyouba の fetch も同じ取り直しをする。
  - `tameshi/tsukuru.sh`：写しの場所を `~/research/w1911-utsushi/`、錠の名を `w1911-tameshi-push`・`w1911-tameshi-sgb` に。sagyouba も押しの錠の名を持つので両方を替え、本物の錠の名が残れば作らずに止まる。
  - `tameshi/hito.ps1`：枝を切った時の `eda_note`（押しの錠を待った秒・取り直し）を紙の json に書く。
  - `tameshi/junban.sh`：hachi を二回（hachi-1・hachi-2）だけ、打ち切り 900 秒で回す。

## 3. 直した形の八枚同時・二回
（下の表は裏の走りの数を読んでから書く）
