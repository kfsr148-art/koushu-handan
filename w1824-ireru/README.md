# w1824-ireru：10時に貼る物を、枠 1226 の直しも入れて一つにまとめ直す（紙 1824・ireru16 の置き替え）

本物の `~/.claude`（settings.json・hook・台本・kakari.js）はこの紙では変えていない。貼るのは本人で、12-30 の 10:00 ごろに一回だけ。
`ireru17.ps1` を貼ったら `w1814-ireru/ireru16.ps1` と `koushu-state` 枝 nidaime の `w1226-jou/jou-ireru.ps1` は貼らない
（ireru17 は ireru16 の中身を全部持ち、w1226-jou から要る物を入れている。どちらかを先に貼ると「今の本物の SHA256 が違う」で何もせずに終わる）。
貼る一行は紙 1824 の返しにある（commit の番号で固定し、SHA256 を比べてから走る）。

## 置いた物
| ファイル | 中身 |
|---|---|
| `ireru17.ps1` | 入れる台本。ireru16.ps1 の行を一つも消さず、足したのは：頭の説明・`-NoKekka`・六つ目の kakari.js（`$Five` に一つ足す）・nidaime-shigoto.ps1 の後を w1824 の形に（w1814 の形まで来たのを確かめてから置き替え）・w1824 の二つを取って SHA256 を比べる所・kakari.js の node --check・結果を `kekka/w1824-ireru17.md`（koushu-state 枝 nidaime）へ上げる所（`-Commit` の時だけ・gh api・60 秒で切る・家の道は ~） |
| `moto/nidaime-shigoto.ps1` | 後の形（SHA256 `ef206a0f…`）＝ `w1814-ireru/moto/nidaime-shigoto.ps1`（dd267316…）＋ w1226 の四か所＋ Get-NoToru の nt17 |
| `moto/kakari.js` | w1226-jou の kakari.js と一字も違わない（SHA256 `26c21e73…`） |
| `tameshi17.ps1` | 写しの家（%TEMP%）で ireru17 を試す 21 件（tameshi16 の 16 件＋L〜P） |
| `tameshi17-pool.ps1` | 回り（pool）を仮の Root・偽の枝・偽の列・偽の claude で走らせる 3 件（san・ichidai・yasumi）。kakari の手元の書き物は `KAKARI_SAIYUSEN_DIR` で仮の所へ |
| `tameshi17-nt17.js` | Get-NoToru の nt17 と kakari.js w1226 の toru-na を 24 の列の形で突き合わせる |
| `kekka-*.txt` | 試しの出力 |

## w1226-jou（5749edcd7・これより後の commit は無かった）と本物・ireru16 の突き合わせ
| ファイル | 本物の今 | w1226-jou | ireru16 が入れる形 | ireru17 |
|---|---|---|---|---|
| nidaime-shigoto.ps1 | d03b0518… | F18429AD…（本物＋w1226 の四か所。1794 の休ませる印の行が無く、1814 の直しも無い） | dd267316…（1794・1803 B・1814） | ef206a0f…＝ireru16 の形＋w1226 の四か所＋nt17（消した行は w1226 が書き替える二行だけ：枠 1166 の `toru-na` と `sumi/kaesu` の呼び） |
| kakari.js | 27245133… | 26C21E73…（本物＋枠 1225 の saigoMae・ageru＋枠 1226 の --kami・hashiru・kamiSumi） | 入れない | w1226-jou の形 |
| jou.js | 8D64EA76… | 8D64EA76…（同じ） | 入れない | 入れない（同じ字） |
| block-wait.js | 6D68C1FA… | 6D68C1FA…（本物と同じ） | 215c4ea5…（紙 1801・1804 の直し・錠オ 1168 などは全部残る） | ireru16 の形 |
| push-mine.ps1 | A13476F8… | A13476F8…（本物と同じ） | c32870c2…（紙 1797 の押し直し・secret-gate・oseru は残る） | ireru16 の形 |
| jou-ireru.ps1 | — | w1226 の入れる台本 | — | 使わない（tei-soroe での clone の取り込みもしない） |

## Get-NoToru を kakari.js w1226 に合わせた所（nt17）
w1814 の `nt` は、kakari.js w1226 の toru-na と次の所で食い違っていた（tameshi17-nt17.js で 24 の形を突き合わせ、nt17 は 24 とも同じ答え）：
1. **最後の段**：w1225 で、台の名の無い最後の段は一代目だけの枠を数えない。w1814 の `mae` は全部を数えていた。
2. **済んだ紙**：w1226 は枠の紙ごとに `kamiSumi` を持ち、済んだ紙は取らない（kamiSunda）。w1814 は見ていなかった。
3. **二代目が持つ枠**：kakari は二代目の印の枠を temachi・ichidaiDake・最後の段でも続けて取らせる（tsuzuki）。w1814 は断っていた。
4. **切れた印**：一代目の生きている刻が 60 分より古いと kakari は印を外して取らせる（w1173 の 3・最優先の段は外さない）。nt17 も同じに見る。

w1814 の行はそのまま残し、nt17 を足して、紙を見る所だけ nt を nt17 に替える（`$js.Replace`・当てる所がちょうど一つずつの時だけ）。空きメモリ（tarinai）は回りに自分の線があるので見ない。

## 一代目が持つ枠の別の紙（紙の書いた期待と違う所）
紙 1824 は「w1226 では同じ枠の別の紙を二代目も取れる」と書いているが、kakari.js w1226 の toru-na は、印が一代目の枠では紙の名を見る前に `hoka` で断る（`if (x.taken && x.taken.by !== who) return hoka`）。
二代目が同じ枠の紙を何枚も取れるのは、**二代目自身が印を持つ枠**だけ（hashiru）。一代目の印の枠の紙は、一代目が済ませるか返す（sumi で残りがあり走りが無ければ印が外れる）まで、二代目は取らない。
ireru17 は w1226 の kakari.js をそのまま使い、Get-NoToru もそれに合わせた（一代目の枠の紙は待ちに数えない）。ここは ireru16 の時と同じ振る舞いで、悪くはならない。
一代目の枠の別の紙を二代目にも取らせるには、kakari.js の toru-na・sumi・kaesu・oseru（w1173 の 4：押す時に印が自分の物か見る）を両方の台で変える要があり、この紙ではしていない。

## 数
| 試し | 結果 |
|---|---|
| 写しの家（tameshi17.ps1・21 件） | 全部通った。ireru16 の 16 件（A・S1・I・B・S2・C・D・E・E2・F・G・S3・H・S4・J・K）＋L（kakari.js が w1226 の形で入り node --check が通る）・M（六つ目の kakari.js で落ちると六つとも前の字・Stop も無い）・N（本物の kakari.js の字が違えば何も変えない）・O（w1824 の形の字が違えば何も変えない）・P（偽の gh で kekka を上げる所・家の道が出ない）。K は入った nidaime-shigoto.ps1 が w1824 の形と同じ字で、`--add-dir`・1794 の Read-Yasumi・1814 の `$MaxSlots = 8` と Get-NoToru・w1226 の `--kami` 二か所と kamiSunda・nt17 が揃っているのを見た |
| 回り（tameshi17-pool.ps1・3 件） | san：一つの枠の紙三枚を一つの回りで三人が取り、列の出来事は toru:a > toru:b > toru:c > kamiSumi:a > kamiSumi:b > sumi（三枚とも取った後に一枚目が済み、二枚済んでも枠は済まず、三枚目で済み）。ichidai：一代目が印を持ち紙 a を走らせている枠の、別の紙 b も同じ紙 a も二代目は取らなかった（kakari w1226 の決めどおり・紙の期待とは違う）。yasumi：休ませる印が立っていると、取れる紙が三枚あっても一枚も取らなかった |
| nt17 と kakari（tameshi17-nt17.js・24 件） | 24 件とも同じ答え |
| 走らせていない物 | tameshi16-pool の 8 件（toreru・juu・aki2400・aki1400・ochi・yomenai・seigen・jitsu）は一件 110〜560 秒かかり、この窓の前面（55 秒まで）に収まらないので w1824 の形では走らせ直していない。nt17 の違いは tameshi17-nt17.js で見た |

## 気を付ける事
- 最初に nt17 を突き合わせた時、kakari の印を外した記録が本物の `~/.claude/kakari.log` に 3 行（偽の枠 9100）書かれた（kakari.js の hazushiLog が `KAKARI_SAIYUSEN_DIR` の無い時に `~/.claude` へ書くため）。その後の試しは全部 `KAKARI_SAIYUSEN_DIR` を仮の所に向けた。このファイルは消していない。
- 戻した時の画面の字は ireru16 のまま「五つとも控えから戻した」と出るが、戻すのは kakari.js を入れた六つ（M で確かめた）。
