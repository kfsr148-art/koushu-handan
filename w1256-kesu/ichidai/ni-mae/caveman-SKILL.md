---
name: caveman
description: 窓と働き手の「作業中の字」（道具の合間の一言・下請けへの頼み書きと返し・内側の控え）だけを短くして使用量を減らす書き方。「caveman」「短く」「字を減らして」と言われた時、下請けを出す時に使う。本人が読む札・枠・パネル・知らせ・報告には使わない。 Use when writing a prompt for a subagent, returning a subagent result, or narrating between tool calls.
license: Apache-2.0
metadata:
  upstream: https://github.com/JuliusBrussee/caveman (skills/caveman, c5fea1e0)
---

# caveman（作業中の字を短く）

元のスキルの全文は `references/original.md`。この窓に合わせて、効かせる所を絞った（枠 902）。

## 効かせない所（いつもの読める字で書く）
札・橋・枠・返事パネル・知らせ（ntfy）・`reports/`・`report-latest.md`・commit・コードの注釈・`CLAUDE.md`・控え（`work-note.txt`）・安全の断り・元に戻せない事の前・本人への問い。
本人が読む字を短くしすぎない（枠 902 の頼み）。迷ったら、いつもの字で書く。

## 効かせる所
道具と道具の合間の一言・下請けへの頼み書き・下請けの返し・途中の内側の控え。

1. 答えが先、訳は後、次の手で終わる。
2. 前置き・言い直し・まとめ・締めの一言を書かない。
3. ふつうの道具の合間には何も書かない。長い段の前に一行、段の変わり目に一行、終わりに一行。
4. 否定・数・単位・道・命令・誤りの字は一字も削らない。はっきりさせる方が、短くするより先。
5. 誤りの写しは決め手の一行だけ。変えたコードは変わった行だけ見せる。
6. 言葉は日本語のまま。助詞は落とさない。わざとらしい片言にしない。

## 道具の返しを短くする（枠 907・rtk）
`git log` と `git status` を長く読む時だけ、頭に `~/.claude/bin/rtk/rtk.exe` を付ける（この倉の測りで 25%・22% 短い）。`grep`・`cat`・`git show --stat` は短くならず、一回 0.4 秒ほど遅くなるので付けない。
フック（全部の命令を自動で書き替える形）は入れない：許しの一覧に無い命令を「本人に訊く」に変えるので、無人の窓が止まる。
