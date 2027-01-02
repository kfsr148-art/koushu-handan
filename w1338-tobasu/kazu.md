# 手ぶら（none）で帰った回数・1月2日 22:00 から（枠 1338 の分け 10）

## 答え
**26 回**（2027-01-02 22:00:00 〜 23:51:50 の行まで・日本の時刻）

| 一時間 | none の回数 |
|---|---|
| 22時台（22:00〜22:59） | 10 |
| 23時台（23:00〜23:51 まで） | 16 |
| 計 | 26 |

- 最初の none：2027-01-02T22:00:00+09:00（ちょうど 22:00 の行。境を含めて数えた。含めなければ 25）
- 最後の none：2027-01-02T23:31:34+09:00
- 同じ間の `end` の行 48 本の内わけ：none 26・sumi 14・pool 8（run-cut 0）

## 台ごと
- iki-log.tsv は koushu-state の `nidaime` 枝にしか無い（`origin/main`・`origin/sandaime-oki`・`origin/senko` には 0 本）。行に台を示す欄は無い。なので上の 26 回は全部「二代目の枝の iki-log」の数で、一代目の分は別に数えられなかった。

## 何を読んだか
- 在りか：VAIO の `~/.claude/iki/iki-log.tsv` は無かった（`~/.claude` の下に在るのは `local-only/w1111-nidai/orig/`・`local-only/w1111-tsuzuki/`・`local-only/w1168-ni-wt/iki/` の古い写しだけ。w1168-ni-wt は 12-30 08:10 で止まっている）。
- 読んだ物：koushu-state の `origin/nidaime` 枝の `iki/iki-log.tsv`。この書き物は後ろの 500 行だけを残して書き替わる（一版 501 行）ので、2027-01-02 21:00 より後にこの書き物を変えた 30 版（古い方 `d0c1be7f9` 2027-01-02 21:02:42・新しい方 `4c39b6bcc` 2027-01-02 23:51:57）を全部 `git show` で開き、同じ行を一つにまとめて（624 行）から数えた。
- 最後の fetch：`origin/nidaime` の頭は `512e0f984`（2027-01-03 00:35:19）だが、iki-log.tsv を最後に変えたのは `4c39b6bcc`。なので 23:51:50 より後の行はこの枝にまだ上がっていない。
- 時の帯：`t` 欄は全部 `+09:00` 付き（今の版で `+09:00` でない行 0）＝日本の時刻。22:00 は `2027-01-02T22:00:00+09:00` で比べた。
- 手ぶらの見分け：見出し `t free_mb loop paper claude_n matsu ms stage free_start free_min run_min outcome rest_n` の `stage` が `end` で `outcome` が `none` の行。

## 数えた命令
```
node C:/Users/user/AppData/Local/Temp/claude/s/171461182924/scratchpad/w1338-10/kazu.js C:/Users/user/Desktop/mahjong/koushu-state
```
（台本の中身：`git log --format="%h %ci" origin/nidaime --since="2027-01-02 21:00" -- iki/iki-log.tsv` の各版を `git show <版>:iki/iki-log.tsv` で開いて行をまとめ、`t >= 2027-01-02T22:00:00+09:00` かつ `stage=end` かつ `outcome=none` を数え、`t` の頭 13 字で時ごとに分けた。読むだけで何も書かない。）

## 先の紙との見比べ（作法62）
| | この紙 | w1340-sorou/kazu.md（commit f08f7da1c0） |
|---|---|---|
| 何を | `none` の end の回数 | 同時に働いた人数ごとの分（none は外して数えた。比べの数に none・pool を入れた全部の走り 565 回） |
| いつから | 2027-01-02 22:00〜23:51:50 | 2027-01-02 00:00〜24:00 |
| どこから | koushu-state `origin/nidaime` の `iki/iki-log.tsv` 30 版を重ねた 624 行 | 「VAIO の `~/.claude/iki/iki-log.tsv`（8826 行・2027-01-03 00:18 の行まで）」 |

- 数の元がちがう：先の紙の元 `~/.claude/iki/iki-log.tsv` は今の VAIO には無く、台本 `~/.claude/nidaime-jobs/w1340-sorou-wake-11/kazu.js` も無い（二代目の台で数えたと見る）。先の紙は 22時からの none の数を出しておらず、間も違うので、同じ数どうしで合うかは比べられない。
- 書いてある数で突き合わせられる所：先の紙の元は 00:18 まで在り、こちらは 23:51:50 で切れている。二代目の台の元で数え直せば、23:51:50〜24:00 の分だけ多く出得る。
