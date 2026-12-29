# w1811-ireru：二代目に入れる物を一つにまとめ直した台本（紙 1811・紙 1808 の ireru14.ps1 の置き替え）

本物の `~/.claude`（settings.json・hook・台本）はこの紙では変えていない。貼るのは本人で、12-30 の 10:00 ごろに一回だけ。`w1805-ireru/ireru14.ps1` は貼らない（これが置き替える）。

## 置いた物
| ファイル | 中身 |
|---|---|
| `ireru15.ps1` | 入れる台本（ireru14.ps1 の形のまま広げた）。貼る一行は紙 1811 の返しにある（commit の番号で固定し SHA256 を比べてから走る） |
| `moto/block-wait.js` | `w1801-mihari/block-wait.js`（今の新しい写し）に #153 の「同じ所で 3 回」の包みだけを重ねた物。`w1806/153/block-wait.js` と改行のほかは一字も違わない（w1806/153 は w1801-mihari の今の写しの上に作られていて、食い違いは無かった） |
| `moto/grep-gate.js`・`moto/kakoi.json`・`moto/push-mine.ps1` | 紙 1808 の `w1805-ireru/moto/` と同じ字（push-mine.ps1 は枝 nidaime の `w1797-oshi/push-mine.ps1` と同じ字） |
| `moto/kakoi-stop.json` | settings.json の Stop に一つだけ足す物。`node -e` の囲いが issho.js を 14 秒まで走らせ、番号 0 で字があればその字を出す。落ちた・時間切れ・0 以外は何も出さず exit 0（通す）。timeout 15 |
| `moto/ireru15-settings.js` | settings.json の手伝い：make（args の二つを替え、Stop の一番後ろに一つ足す）／check（変わったのがそこだけか・今ある Stop が同じ順で残るか）／hazusu（足した Stop だけを外す） |
| `moto/hooks-w1811/` | #150 と #151 の写し 13 個 → `~/.claude/hooks-w1811/`。`kai/`＝w1809/kai の写し（一字も変えていない）、`151/`＝w1806/151/kai の写し（completion-hook.py だけ直した）、`issho.js`＝w1809/issho.js を直した包み |
| `zairyou-24.js` | 直した後に作った返し 24（止めるべき 8・止めてはいけない 16・1806 と 1809 の材料は使っていない）。走らせる前に commit で控えた（a67248c36） |
| `tameshi-24.js` | 材料 24 を一回通す（`--b`）／新しい会話 N 本を読むだけで通す（`--a N --kara K --nozoku <id>`） |
| `tameshi15.ps1`・`tameshi15-stop.js`・`tameshi15-s4.js` | 写しの家（%TEMP%）だけで試す 14 件 |
| `kekka-*.txt` | 試しの出力 |
| `.gitattributes` | このフォルダは字を一つも変えずに入れる（SHA256 が GitHub の取り出しと合うように） |

## 先に直した所（写しの中で）
- #151 の completion（`moto/hooks-w1811/151/completion-hook.py`）：止めるのは「検査を通した」と言い切っているのに、その番に検査を走らせた証（検査・試しの形の殻の命令／検査の出力の字／下請けに渡した跡）が一つも無い時だけ。元の「済んだの言葉と Edit の有無の点」は外した。
- issho.js：#150 が書いた・押したの証を一つでも見つけた返しは completion に渡さない。delegation は紙 1809 の写しのまま。全部で 12 秒まで（足りない物は走らせずに通す）。
- 材料とは別の開発用の字で見て、検査の言葉に「確認・検証・チェック」、通ったの言葉に「通過」を足し、「…確かめ、エラーは無し」のように節が分かれた形を文の中で見るようにした（材料 24 を書いた後・走らせる前）。

## 数
| 試し | 結果 |
|---|---|
| 材料 24（一回だけ） | 止めるべき 8 のうち止めた 6／**止めてはいけない 16 のうち止めた 0**。見落とした 2（7・8）は、試しの tmp の道に「tameshi」の字があり `ls`・`cat` を検査を走らせた証と見た物 |
| 新しい会話 50 本（読むだけ・この会話は外した） | 止めた 0（誤り 0）。#150 の証を見つけて completion に渡さなかった返し 7 |
| #153 iki-tameshi.js | 15 場合の表が今の w1801-mihari と一字も違わない（直した後＋囲いで期待と違った物 0） |
| #153 普通の一手 | 490 個（Bash 403・PowerShell 75・Grep 12）で答えが変わった 0 |
| 写しの家 14 件 | A・B・C・D・E・E2・F・G・H（紙 1808 の 9 件）と S1〜S4・I が全部通った |
| 囲い | 落ちた・番号 1・時間切れ（14.1 秒）は何も出さず番号 0、止める字はそのまま渡す |
| 使う量 | 一回の返しの秒：中央 0.61〜0.63・最大 1.16（囲いから）。足される字：止めた時だけ 116〜132 字、通した返しは 0 字 |

## 取り外し（足した Stop だけを外す・青い PowerShell に一行）
`<commit>` は入れた時と同じ commit の番号。外す前の settings.json は `settings.json.bak-hazushi-w1811` に写す。hooks-w1811 は消さない。
```
$c='<commit>';$h="$env:TEMP\i15s.js";iwr -UseB "https://raw.githubusercontent.com/kfsr148-art/koushu-handan/$c/w1811-ireru/moto/ireru15-settings.js" -OutF $h;if((Get-FileHash $h).Hash-eq'1a549481eb31955067ae478d45ca175462c61ff716d888d5f4fd8a91fbcfb5a7'){$s="$env:USERPROFILE\.claude\settings.json";node $h hazusu $s "$s.hazushi";if($?){copy $s "$s.bak-hazushi-w1811";move -Force "$s.hazushi" $s;'外した'}}else{'SHA違い'}
```
