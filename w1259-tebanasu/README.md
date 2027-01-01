# 紙 1259：再起動がかかった台は仕事を手放し、列の仕事はゼロから始める（w1259-tebanasu）

本人（1-1 09:41〜09:45）：「でさ、再起動かかった方は仕事をさ、一回手放すように作ってくんない？」「で、戻した仕事はさ、クリアさせて。」「その作り途中であろうと、そういうのはもうゼロからスタートでいい。」
本人（1-1 09:48〜09:49）：「全部いいさ、そういう風に並べろって言ったろ。」「偏って取るなって言ってんのに1が取りすぎなんだよ。」「例外はダメ。」

→ 手放した仕事に「前に持っていた台」の印や先取りは付けない。列の並びのまま、空いた台が順に取る。例外の道（この台だけ・この仕事だけ）は作っていない。

## 置いた物
- `ato/tebanasu.js`（新）：立ち上がりごとに一回だけ、その台の持ち物を全部手放す。済んだ立ち上がりは `~/.claude/tebanasu-boot.json`。段と中身：
  - **hon**（働き手の取り帳）：`nidaime-done.txt`・`nidaime-retry.txt` に在り `nidaime-fin.txt` にも kekka の一覧にも無い紙（＝取って返りの無いまま再起動にかかった紙）を二つの帳から外す（`#soto` の行も）。次に取る働き手は「取り直し」でなく新しく取る＝前の `out.txt` を出さない（`nidaime-shigoto.ps1` の (6) は取り直しの時だけ）・作業場は `origin/main` から切る（`sagyouba.ps1`・前から）。その紙の控え（prompt・out・err・partial・timeout…）は `nidaime-jobs/<名>/tebanashi-<刻>/` へ移す（消さない）。帳の前の字は `~/.claude/tebanashi/<刻>/` に写す。
  - **mado**（窓の段の台帳・`job-steps.txt` の在る台だけ）：job-sync.js と同じ錠の中で `job-steps.txt`・`work-note.txt`・今の枠の枠ごとの台帳を `~/.claude/tebanashi/<刻>/` へ移す＝段の進み（3/5 など）と途中の控えが空になる。枠は `orders-open.tsv` に残る（列に在る）ので、次は frame-in から。
  - **narabi**（列）：`narabi.json` でこの台の印（済んでいない・最優先の段でない）を外し、走りの控え（hashiru）を空に、この台の部（bubun）の印も外す。項目に `tebanashi {at, kara}`、kiroku に `tebanashi` の一行。
  - **fuda**：この台の書き物の札を全部外す（kakari.js の hanasu）。**kamiin**：外した紙の紙の印（kami-in.js）と触の印（kami-matsu.js）を外す。
  - 落ちた段（gh が繋がらない等）は次に呼ばれた時にそこから。全部済むまで「済み」にしない。
- `ato/nidaime-shigoto.ps1`：溜め（Slot 0）が働き手を起こす前に `tebanasu.js` を呼ぶ（`Invoke-Tebanasu`・150 秒で切る）。0 以外（落ちた段・錠・切れ）ならその回は働き手を起こさない（次の回に呼び直す）。`tebanasu.js` が無ければ前と同じ。
- `ato/pick-resume.ps1`：窓を立てる前に `tebanasu.js` を呼ぶ（90 秒まで待つ）。選んだ会話の最後の書き込みが今の立ち上がりより前なら、繋ぎ直さず新しい会話で立てる（段の途中から続けない＝07:33 の一代目の「3/5 から続けた」形を止める）。同じ立ち上がりの中の立て直しは今まで通り繋ぎ直す。
- `mae/`：直す前の字（この台＝二代目の `~/.claude` の字）。
- `ireru-1259.ps1`：入れる台本（両方の台で同じ）。先に `--ima-wa-sumi` で今の立ち上がりを済みにしてから回し手を差し替える（入れた途端に今動いている仕事を手放さないため）。`~/.claude` の字が mae とも ato とも違う物は差し替えず、その行に `NOT-REPLACED` と出す。前の字は `<名>.backup-w1259`。
- `kazoeru-1259.js`：読むだけ。列の kiroku から、手放しの後にその枠を取った行の数を数える（`nijuu`＝二重に走った数）。
- `tameshi/`：写しの家の試し（本物の `~/.claude`・GitHub・ntfy には触らない）。

| 物 | mae SHA256 | ato SHA256 |
|---|---|---|
| nidaime-shigoto.ps1 | `6cd36c46…` | `d4f9f6c2…` |
| pick-resume.ps1 | `7f41f92c…` | `ac63e768…` |
| tebanasu.js | （無し） | `6965db43…` |

## 入れた（二代目＝この紙を取った台・1-1 10:14）
`ireru-1259.ps1` を回した：tebanasu.js を置き、今の立ち上がり（01-01 05:15:38）を済みと控え、`nidaime-shigoto.ps1`・`pick-resume.ps1` を差し替えた（前の字は `.backup-w1259`）。

## もう一台（一代目）に入れる
```
powershell -NoProfile -ExecutionPolicy Bypass -File <koushu-handan>/w1259-tebanasu/ireru-1259.ps1 -Karauchi   # まず見るだけ
powershell -NoProfile -ExecutionPolicy Bypass -File <koushu-handan>/w1259-tebanasu/ireru-1259.ps1
```
一代目の `nidaime-shigoto.ps1`・`pick-resume.ps1` が mae と違う字なら、その物は `NOT-REPLACED` になり差し替わらない（その時は ato との差分を一代目の字へ手で当てる）。tebanasu.js は一代目でも同じ字で動く（台の名は machine-role.txt から）。

## 測った（写しで早回し・分 0〜120 を一分ごと）
`tameshi/kekka-1259.tsv`：39 項目すべて合格。
- S120 止まったまま 30 分で再起動：手放し 1 回。30 分は自分の印・31 分（立ち上がり）から列へ・1 時間・2 時間とも手放したまま列に在る
- K120 45 分にもう一台が取る：手放し 1 回・手放した後に取られたのは 1 回・1 時間と 2 時間はもう一台の印
- N120 再起動しない：手放し 0 回（動いている間は手放さない）
- R2 30 分と 90 分に再起動・40 分に同じ台が取り直す：立ち上がりごとに 1 回（計 2 回）
- naka：帳から外れた物・残った物（済んだ紙・kekka の在る紙）・控えは移っただけ（消えた数 0）・窓の台帳が移り別の枠の台帳は残る・もう一台の印と済みの枠は触らない・札と紙の印が外れる・手放した後も `job-sync show` が読める・同じ立ち上がりの二回目は何もしない
- 12 人同時（二回）：12 本とも終わりの数 0・手放したのは 1 本・列の手放し行 1
- 一度だけ取られる（二回）：手放した後に 12 本（一代目 6・二代目 6）が同時に取りに行き、取った行は 1
`tameshi/kekka-yobiguchi-1259.tsv`：6 項目合格（回し手の呼び口：0 なら働き手を起こす・2／3 なら起こさない・tebanasu.js が無ければ前と同じ／pick-resume：再起動の前の会話は繋がない・後の会話は繋ぐ）。

## しなかった事（訳）
- 窓の倉（koushu-handan の clone）に残った作りかけの字・commit は動かさない（`checkout -f`・`reset --hard`・`clean`・消すは作法で禁じ手）。窓は新しい会話・空の台帳で frame-in からやり直す。働き手は前から毎回 `origin/main` から枝を切り、汚れた作業場は使わない。
- 書き込みの順の錠：働き手の帳（done・retry）を書く手は回し手の名前付きの錠を取らない。呼ぶのは溜めが働き手を起こす前と窓を立てる前だけ（立ち上がり直後で働き手は居ない）。
- 次の日の「二重に走った数」は入れた次の日（1-2）に `node kazoeru-1259.js --since 1798766082` で数える。
