# 決まりの紙の鍵（枠 1325）

`~/.claude/kimari.json`（決まりの紙）の書き換えだけを止める PreToolUse の鍵。ほかのファイル・台本の直しは止めない。

- `kimari-kagi.js`：鍵の台本。Write・Edit・MultiEdit・NotebookEdit は書く先の道を見る。Bash・PowerShell は、命令に決まりの紙を指す道と書く形（`>`・`sed -i`・`cp`・`mv`・`rm`・`Set-Content`・`Out-File`・`writeFileSync` など）が両方ある時だけ止める。読むだけなら通す。止める時は `ask`（本人が承認しないと通らない。承認する人のいない `claude -p` では通らない）。入力が読めない時も止める。
- `tameshi.js`：試しの台本。写しの settings（`settings-utsushi.json`）から鍵を起こし、写しの道具呼びを渡して数える。本物の settings.json は読まない。
- `settings-utsushi.json`：写しの settings（鍵を一つだけ入れた物）。

## 入れ方（二台とも同じ）

1. この置き場の三つを `C:/Users/kokoa/.claude/kimari-kagi/` へ写す（窓がしてよい・settings は触らない）。
2. 試し：`node C:/Users/kokoa/.claude/kimari-kagi/tameshi.js`（止まった数と通った数が出る）。
3. 本人の手（一回だけ）：メモ帳で `C:/Users/kokoa/.claude/settings.json` を開き、`"hooks"` の中の `"PreToolUse": [` の配列の一番後ろの `}` の後ろに `,` を打ってから、次の一行を貼って保存する。

```
{"matcher":"Write|Edit|MultiEdit|NotebookEdit|Bash|PowerShell","hooks":[{"type":"command","command":"node","args":["C:/Users/kokoa/.claude/kimari-kagi/kimari-kagi.js"],"timeout":10,"statusMessage":"決まりの紙の鍵（枠 1325）"}]}
```

## 止められない物

- 別のファイルに書いた台本を走らせて、その中で決まりの紙に書く
- 道の字を分けて組み立てる（`'kima'+'ri.json'` など）・リンク越しに書く
- 鍵の台本（`kimari-kagi.js`）そのものの書き換え（鍵は決まりの紙だけを守る）
