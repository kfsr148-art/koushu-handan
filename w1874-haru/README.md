# w1874-haru：紙 1855（見た刻）と紙 1863（使わない道具の説明）の直しを一度に入れる貼る一行（紙 1874）

本物の `~/.claude` は**この紙では一つも変えていない**（読んだのは nidaime-shigoto.ps1・nidaime-iki.ps1 の SHA256 と錠の名だけ・12-30 14:4x に ef206a0f… / ce41cd69… ＝ ireru-1863 の A の形）。

## ireru19.ps1 がする事
1. `-Commit` の版から `w1863-karuku/ireru-1863.ps1`・`ato/nidaime-shigoto.ps1`・`ato/nidaime-iki.ps1` を取り、SHA256 を決めた字（556410d6… / 1844fac5… / 962854a4…・commit に入った LF の字）と比べる。一つでも違えば何も変えずに終わる。
2. 二代目の紙の走りが終わるまで 10 秒おきに 20 分まで待つ。待ち方は `w1835-ireru/ireru18.ps1` の 3 の段と同じ（押しの錠 `Local\ClaudeGitPushGate`・`nidaime-shigoto.lock`・人ごとの錠 `nidaime-slot-<n>.lock` の pid が生きているか）。20 分で動いたままなら入れずに終わる。待ち終えてから終わりまで押しの錠を持つ。
3. 入れる前の二つを自分の控え（`%TEMP%\ireru19-<刻>\mae\`）にも取ってから、`ireru-1863.ps1 -Do -Root <家>` を一回だけ走らせる（ireru-1863 も `~/.claude/backup-w1863-<刻>\` に控えを取る）。
4. 走った後に自分でも二つの字と構文を見る。落ちていて、入れる前と字が変わっていれば、自分の控えから二つとも戻す（掴まれていれば 1 秒おきに 30 秒まで）。
5. 結果は `~/.claude/ireru19.log` と、koushu-state 枝 nidaime の `kekka/w1874-ireru19.md`（ireru18 の Put-Kekka17 と同じ道・家の道は `~`）。

### ireru-1863.ps1 の穴を ireru19 で受けた所（直し）
ireru-1863 は二つを順に置き替えるので、二つ目（nidaime-iki.ps1）の置き替えで例外が出ると、shigoto だけ新しい字になったまま止まる（自分の戻しの所まで行かない）。写しの家で iki を別の手に掴ませて、この形が起きるのを一度起こして見た（下の naka）。
案は二つ比べた：(イ) ireru-1863.ps1 を直す → 直すと字が変わり、紙 1863 で決めた字（556410d6…）と貼る前の確かめが合わなくなる。(ロ) ireru19 が自分の控えを持ち、走った後の字を自分で見て戻す → ireru-1863 は決めた字のまま使える。**(ロ) を取った**（決めた字を変えない側・戻せる側）。

## 写しの家の試し（`tameshi19.sh <名>`・`tameshi19-too.ps1`・出力は `kekka-tameshi19.txt`）
元は GitHub の代わりに `-Src`（HEAD から LF の字で取り出した w1863-karuku/）。写しの家の A は HEAD の `w1855-mita/moto` の二つ。
| 名 | 見た事 | 結果 |
|---|---|---|
| hairu | A の家に入れる | 入れた・1844fac5 / 962854a4・番号 0 |
| nidome | 同じ家にもう一度 | 「もう入っている」・字は変わらない・番号 0 |
| matsu | `nidaime-slot-3.lock` に生きた pid（4 秒後に死んだ pid） | 待ってから入れた（3 秒待った）・番号 0 |
| nijuppun | `nidaime-shigoto.lock` に生きた pid のまま（待ちの上限を 0.1 分に縮めた） | 「0.1 分待っても動いたまま」・字は A のまま・番号 1 |
| jigachigau | 元の ato/nidaime-iki.ps1 を一字崩す | 「元の SHA256 が違う」・何も変えない・番号 1 |
| otosu | `-Otosu ato`（入れた後に iki を崩す） | 二つとも A に戻した・番号 1 |
| naka | iki を別の手が 6 秒掴む | ireru-1863 が shigoto だけ入れて例外（番号 1）→ ireru19 が二つとも A に戻した |
| kekka | 偽の gh で `-Commit 0000000` | 上げ先 kekka/w1874-ireru19.md・枝 nidaime・上げた字に家の道 0（`~` に替わった） |

入った形の写しの家（hairu の家の二つ）で偽の紙 10 枚（偽の claude・偽の枝・偽の列・5 分を 5 秒に縮める）：
- **10 枚とも済み**（偽の枝の kekka に 10 個・出した 10・終わった 10・切り 0）。紙ごとに `claude tools: mcp off, claude.ai skills off` が 10 行。
- **回りの中で見た刻が進んだ**：回りの中の書き直し（stage naka）が 1 回目 3 回・3 回目 2 回、mita.ichi は 1 回目 1798610849→858→867、3 回目 1798610949→965。書き直しは 6〜14.4 秒（15 秒の切りの内）。
- 一回の回りでは回していない：偽の紙一枚に 21〜30 秒かかり、回りは残り 95 秒を切ると人を出さないので、前面の 55 秒に収まる長さ（`-RunMax 105`／続きは 115）で同じ家の回りを 3 回まわした（5 枚＋0 枚＋5 枚）。切り離して一回でまわす（local-run.ps1）は見張りが「kumo-set と同じ命令で」と止めた。働き手（claude -p）は待ちの登録の後に起こされないので、その道は取らなかった。`tameshi19-too.sh` はその時の包み（使っていない）。

## 置いた物
| ファイル | 中身 |
|---|---|
| `ireru19.ps1` | 入れる一本 |
| `tameshi19.sh` | 写しの家の試し 8 通り |
| `tameshi19-too.ps1` | 入れた形の写しの家で偽の紙 10 枚（`-Tsuzuki` で同じ家の続きの回） |
| `kekka-tameshi19.txt` | 試しの出力 |

## 貼る一行（紙 1902・本人が PowerShell の窓に貼る）
GitHub の commit `09363de769d13b11d2382b22a9a24e9288a0acce` から `ireru19.ps1` を取り、SHA256 が `c49cdf6cf1f82dc61129be4c5b5e0883ca20fc12d159c9b19aaec75f45bad07c` の時だけ走らせる（違えば走らせない）。別の powershell で走るので、窓は閉じない。

```powershell
$c='09363de769d13b11d2382b22a9a24e9288a0acce';$f="$env:TEMP\ireru19.ps1";iwr -UseB "https://raw.githubusercontent.com/kfsr148-art/koushu-handan/$c/w1874-haru/ireru19.ps1" -OutF $f;if((Get-FileHash $f).Hash-eq'c49cdf6cf1f82dc61129be4c5b5e0883ca20fc12d159c9b19aaec75f45bad07c'){powershell -NoProfile -ExecutionPolicy Bypass -File $f -Commit $c}else{'SHA違い・走らせていない'}
```

### 紙 1902 で見た事（12-30 17:4x・本物の `~/.claude` は読んだだけ）
- 本物の二つ：nidaime-shigoto.ps1 `ef206a0f…`・nidaime-iki.ps1 `ce41cd69…` ＝ ireru-1863 の A の形（ireru19 が待つ形）。settings.json は ireru19 も ireru-1863 も字を見ない・触らない（読んだ指紋 `3b2596a8…`・前後で同じ）。
- GitHub から取り直した ireru19.ps1 の SHA256 は commit の字と同じ（`c49cdf6c…`）。
- 上の一行の後ろに `-Ie <写しの家> -NoKekka -LockName 'Local\w1902-tameshi'` だけ足して、本物の二つを写した家に頭から終わりまで一回通した：`ireru19: 入れた（ireru-1863: 入れた（A → 1844fac5… / 962854a4…・構文の誤り 0））`・番号 0・家の二つは 1844fac5 / 962854a4 になった。
