# w1324-sumi-akashi（枠 1324）：頼んだ事の一つずつに証拠が付いた時だけ済みにする

本人の言葉（1-2 19:06）「うん、外していいけど、そういう、なんかさ、なんか際どい判断っていうのか、なんか残らないようにできないもんなの？」
本人の言葉（1-2 19:07）「ニンニクで、」
本人の言葉（1-1 12:54）「両方は両方だろうが。」

## 置いた物

| ファイル | 何か |
|---|---|
| `sumi-akashi.js` | 証拠を見る部品。`~/.claude/sumi-akashi.js` に同じ物を置く（kakari.js と ledger-close.js が `__dirname` から読む。無い時は済みにしない） |
| `kakari.js.patch` | `~/.claude/kakari.js` への差分（一代目の直す前 `kakari.js.w1324-mae` → 直した後） |
| `ledger-close.js.patch` | `~/.claude/ledger-close.js` への差分（一代目の直す前 `ledger-close.js.w1324-mae` → 直した後） |
| `tameshi-hayamawashi.js` | 写しの列で 30 分・1 時間・2 時間と刻を進める早回し（手元で 15 秒ほど） |
| `tameshi-daichou.js` | 台帳（orders-open.tsv）の写しで、終わりの札で閉じる道を刻を進めて回す（手元で 10 秒ほど） |
| `tameshi-12nin.js` | 12 人同時・二回（雲で回す。3 分を超えるので手元では回さない） |
| `hayamawashi-mae.json`・`hayamawashi-ato.json`・`daichou-mae.json`・`daichou-ato.json` | 一代目の手元で回した結果 |
| `kumo/mae/`（kakari.js・jou.js）・`kumo/ato/`（kakari.js・sumi-akashi.js・jou.js） | 雲で 12 人同時を回すための写し（mae＝`~/.claude/kakari.js.w1324-mae`、ato＝今の `~/.claude` と同じ中身） |
| `kumo/w1324-12nin.js` | 雲の起こし口。`scratchpad/jobs/w1324-12nin.js` へ写し、`gh workflow run job.yml -f only=w1324-12nin.js` で起こす（直した後 二回とも 欠けたまま済み 0・二重取り 0 で通る） |

## 作り

- 証拠の表（JSON）：`{ "waku": "N", "kotoKazu": <数>, "koto": [ { "no": 1, "shou": [ { "shu": "commit", "sha": "…" } ] }, … ] }`
  - 証拠の種：`commit`（origin/main に入った物。koushu-handan の main と koushu-state の main・nidaime を見る）／`kazu`（測った数）／`ji`（出た字）
  - `matsu: { "miru": "YYYY-MM-DD HH:MM" }`：次の朝にならないと分からない事。見る刻までは確かめ待ち。刻を過ぎても証拠が無ければ欠け
- 頼んだ事の数：列（kakari）は紙の `## する事` の `N. ` の行を数える（紙が二枚以上なら続けて数える・行の無い紙は 1 つ）。台帳（ledger-close）は表の `kotoKazu`
- 置き場：`--akashi <JSON>`（kakari.js sumi）か `AKASHI_DIR`（既定 `~/.claude/akashi/`）の `<紙の名>.json` → `<枠>.json`
- kakari.js（列）
  - `sumi`：欠けた事が在れば済みにせず、印を外して列に戻す（`nokori` に欠けた番号・終了 8）。確かめ待ちは `tashikame.miru` まで誰も取らない（終了 9）。
    見る刻を過ぎたら `toru` が列の先に出し、返りに `tashikame`（番号）を出す。`toru` の返りには前の台で欠けた番号 `nokori` も出す
  - 戻しと確かめ待ちが 3 回続いた枠は `temachi`（列に戻し続けない）
  - 同じ形に直した道：push-mine.ps1 の送れた後の自動の済み（`K.sumi` を呼ぶので同じ門を通る）・`元の枠：` の片付け（katazuke）・最優先を閉じる（saisaki-owari）
- ledger-close.js（台帳・終わりの札＝知らせの件名で済にする道）
  - 済にする前に `<枠>.json` を見る。揃えば済、欠ければ `未了：残り（枠 1324・…）`、確かめ待ちは `未了：確かめ待ち（枠 N の証拠・刻 に見る…）`
  - この台本が動くたび（終わりの札でない知らせでも）、見る刻を過ぎた確かめ待ちの行を見直し、済か残りかを決める

## もう一台に入れる手順

1. 写しを取る：`cp ~/.claude/kakari.js ~/.claude/kakari.js.w1324-mae`、`cp ~/.claude/ledger-close.js ~/.claude/ledger-close.js.w1324-mae`
2. 部品を置く：`cp sumi-akashi.js ~/.claude/sumi-akashi.js`
3. 差分を当てる：`patch ~/.claude/kakari.js kakari.js.patch`、`patch ~/.claude/ledger-close.js ledger-close.js.patch`（外れた塊があれば、その台の字に合わせて手で当てる）
4. 構文検査：`node --check ~/.claude/sumi-akashi.js ~/.claude/kakari.js ~/.claude/ledger-close.js`。通らなければ写しへ戻す
5. 確かめ：`node tameshi-hayamawashi.js ~/.claude/kakari.js` で `kaketaSumi` が 0、`node tameshi-daichou.js ~/.claude/ledger-close.js` で `kaketaSumi` が 0

## 測った数（一代目の手元・同じ数え方：済みになった時に渡した証拠の表が欠けていた数）

| 試し | 直す前 | 直した後 |
|---|---|---|
| 早回し（列・13 枠・二台・2 時間） | 9 | 0 |
| 台帳（終わりの札・4 枠・2 時間） | 3 | 0 |
| 12 人同時・二回 | 雲へ | 雲へ |

回し直し（1-2 20:2x・一代目の手元・写しの列）：`~/.claude/kakari.js.w1324-mae` と `ledger-close.js.w1324-mae` に二つの patch を当てると今の `~/.claude` の版と一字も違わない（cmp で同じ）。`sumi-akashi.js` は改行（CRLF）だけ違い中身は同じ。
早回し・台帳とも上の数と同じ（早回し 前 9→後 0・二重 0／後の 30 分 残り 3（9111〜9113）・1 時間 残り 2（刻を過ぎた確かめ待ち 9111・9112、次の手で取られる）・2 時間 残り 0・手待ち 1（9113＝いつまでも欠ける枠）・戻りの一番多い数 3／台帳 前 3→後 0・刻を過ぎた確かめ待ち 0）。
台帳の試しは、台帳と控えの名を変えた写し（`daichou-utsushi.tsv`・`hikae-utsushi.txt`）で回した（本物の名のファイルを写しの列に書かない）。
