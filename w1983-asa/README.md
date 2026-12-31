# w1983-asa：やめた朝の再起動の刻で「待つ・始めない・黙る」決まりを外す（紙 1983）

本体・画面・パネルは変えていないので、版は上げていない。本物の `~/.claude`・settings.json・hook・見張り・予定表には何も当てていない（本物は読んだだけ）。試しは全部 `%TEMP%` の写しの家で回した。`~/.claude` の分は本人が貼る一行（下の 5）だけで入る。

## 1 予定表（する事 1・二代目・12-31 09:0x に読んだ）

| 仕事 | 状態 | 何か |
|---|---|---|
| ClaudeDailyReboot（05:30・30 分おき） | **Disabled** | 朝の再起動（daily-reboot.ps1） |
| ClaudeNidaimeReboot（03:30・30 分おき） | **Disabled** | 二代目の朝の再起動（nidaime-reboot.ps1） |
| ClaudeEdgeSweep（05:30）・ClaudeYume（04:10） | Disabled | 再起動ではない |
| ClaudeNidaimeJibunSaiki（1 分おき） | Ready | 30 分止まったら再起動する仕組み（残す） |
| ClaudeAfterReboot（05:40）・ClaudeHomeBackup（04:30）・ClaudeHomeBackupCheck（05:45）・ClaudeUpdate（05:10・14:40） | Ready | 再起動はしない（再起動の後の点検・写し・更新）。止めていない |

毎朝の再起動で有効な物は無い。

## 2 拾った所（する事 2）

### 外した物（刻の帯で止める条件だけ）

| 場所 | 行（前の字） | 何を止めていたか |
|---|---|---|
| `~/.claude/reboot-soon.js` | 24〜26 | ①05:00〜05:30 ②05:30〜07:00（その日の 05:30 の回が通るまで）③今から N 分で 05:20 を越える、の時に「始めない」（終了 3）。`local-run.ps1` と `turn-mark.js`（下請けを出す門）がこれを聞く。紙 1974・1977 の押しはこれで 07:00 まで断られた |
| `~/.claude/turn-mark.js` | 178 | 05:20〜05:30 と 05:30〜07:00 に、窓の下請けの道具を断って「区切って返せ」と言う |
| `~/.claude/hayaku-ban.js` | 72 | 05:25〜06:15 は早くする番を回さない |
| `~/.claude/heiretsu-check.js` | 104 | 05:25〜06:15 を帯として扱う |
| `~/.claude/idle-wake.js` | 134・167・282 | 05:25〜06:15 は窓を起こさない・短い押しをしない |
| `~/.claude/mimawari-w953.js` | 84 | 05:25〜06:15 は見回りを見送る（12-30 05:59 に一度見送った） |
| `~/.claude/queue-next.js` | 39・94 | 05:25〜06:15 は次の枠へ進めない・差し戻さない |
| `~/.claude/shadow-run.js` | 64 | 05:25〜06:15 は影の走りをしない |
| `~/.claude/stop-steps.js` | 94 | 05:25〜06:15 は Stop の門を通す |
| `~/.claude/tsumari-ban.js` | 96（band()） | 05:25〜06:15 はキーを送らず鳴らさない |
| `~/.claude/push-plan.ps1` | 114 | 05:25〜06:15 は預けを数えない |
| `~/.claude/kumo-wait.ps1` | 723・741 | 05:25〜06:15 は next を送らない・watch-notify の止まりを見ない |
| `~/.claude/jam-watch.ps1` | 67 | 05:25〜06:15 は詰まりを見ない |
| koushu-handan `tools/stall-ring.js` | 51〜54 | 日本時間 05:30〜05:45 は雲の止まりの鈴を鳴らさない |
| koushu-handan `.github/workflows/stall-ring.yml` | 1（書き） | 同じ帯の書き |
| koushu-handan `.claude/skills/mawashi/SKILL.md` | 183 | 「再起動は 04:30 だけ」 |
| koushu-handan `.claude/skills/hashi/SKILL.md` | 26 | 「再起動の帯」は next を送らない |

### 残した物（替えていない）

| 場所 | 訳 |
|---|---|
| `nidaime-jibun-saiki.ps1`（JibunSaiki） | 30 分止まったら再起動する仕組み |
| `quiet-band.ps1` と読む側（watch-notify・inbox-watch・pipe-check・ntfy-budget・revive-claude・kumo-wait 742 行） | 刻ではなく出来事（落とす命令・窓の立ち直り）で立つ静かな帯＝再起動の途中は切らない決め |
| `reboot-hold.js --usage-only` を読む所 | 使用量の止まり（刻ではない） |
| 押しの錠 `Local\ClaudeGitPushGate`・`nidaime-*.lock` | 走っている仕事を守る錠 |
| `daily-reboot.ps1`・`nidaime-reboot.ps1`・`edge-sweep.ps1` | 再起動そのもの（予定表で無効なので走らない） |
| `after-reboot.ps1`（05:40） | 再起動の後の点検の書き（何も止めない） |
| `local-run.ps1` | 刻の判じは `reboot-soon.js` を聞くだけ。`reboot-soon.js` がいつも 0 を返すので、断らなくなる。字は替えていない |
| `report-latest.md`・`panel-check.js` の試しの字・`docs/`・`reports/`・前の紙の物 | 前の記録と試しの作り値（決まりではない） |

## 3 ireru25.ps1（ireru23.ps1 と同じ作り）

`ato/` の十三を一度に入れる。中の段は ireru23 と同じ：元を取って SHA256 を見る → 家の指紋を見る → 紙の走りと押しの錠が空くまで 10 秒おきに 60 分まで待つ → もう一度指紋を見て写しを二つ（`~\.claude\backup-w1983-<刻>\`・`%TEMP%\ireru25-<刻>\mae\`）→ 置く → 字と構文（ps1 は Parser・js は `node --check`）を見て、駄目なら字ごと戻す。結果は `~\.claude\ireru25.log` と koushu-state 枝 nidaime の `kekka/w1983-ireru25.md`。

名を ireru25 にしたのは、紙 1982 が `w1982-kensan/ireru24.ps1` を作っていて（まだ main に無い）、家の `ireru24.log` がぶつからないようにするため。

### 指紋（SHA256・`.gitattributes` が `* -text` なので取り出しても同じ字）

| 家での道 | 受ける前の字 | 入れる字（後） |
|---|---|---|
| `reboot-soon.js` | `e01494bb2686d104194c6125aefc575ac6f642d7bbc9984a3aa1f77e3c0df5b2` | `789a2fc660a4cc6b3a518d314d37701202aa39b50157c96c095eef28dd084eeb` |
| `turn-mark.js` | `5d3d7ef3e41e2bd6aaed591d48095f27a6a5dc7e3cc5949f0acc831d7ce1c03c` | `2afbc89993ef40ab5aa7585650b2e82581bba2e48d5fc3b8da2ade78e435ba6e` |
| `hayaku-ban.js` | `dc253582259d8fd3f8f78f98fdcf8e2b462b0541f8978ac319bd133278046fee` | `8629289a00fdc0f3d95446f0b0e919643d2473955ae3b8d432c9d9f26bbe5740` |
| `heiretsu-check.js` | `8b9675fcea347ed56c388df25a18c37c2531d6b87dfac72429f7ddd6dc69aba6` | `7ba79781f4a25105e6a644d83d2addbf8680ddb5f9fd5713cb2a1bf14e22dbbe` |
| `idle-wake.js` | `4d5961444653f7221b259a1680f0692086bec8d5ab6e1c3c6d2d886482965f76` | `a12b61341042b769803c34e04117cb938e0f153fcb547319a71dd876ae8c1eb5` |
| `mimawari-w953.js` | `734da1806c8522243eacd237cd35ec8cc47c66b438ae5e620dccb8f880247506` | `fc6f58d789419e6e00a88b7525e20d52b2712672082f42522c934a88a465932d` |
| `queue-next.js` | `e127bf15ba7216f23d1071a3ae1625ca4c63ff17660b67c01925fe9f443994e0` | `04f40975aa5cb3882f4eb4fda3ba3bbd64fb9172cac8158d0b8c76c8f8a3744b` |
| `shadow-run.js` | `05035da2c15060c940e72dd92fa14bbf9d0be6cc87a9dccf2194027061dcb3c0` | `7d5a3e25f5cc3e6329aea61ebce77dcd3171d9b1195bb6a375f711c1e3933c44` |
| `stop-steps.js` | `5033993715c63042f341167de5385135adf34f640706d772ab3633441cec97ff` | `24672f58fab3b957ec18c1de807dbc91f0cfb7476038268413b786a1a91f39d0` |
| `tsumari-ban.js` | `db7e75acb839bb9b0b4287ac381046a06f7dcd37ce57e0e5a2f01f53784fabac` | `9a0d42efa67a5c7c53ca9d6ddc3da711678d6c642708cdf61d3417bae91c0809` |
| `push-plan.ps1` | `14a6313237d28c97a2dbbefb4f0747f43c60a8cd23e1d20bfbaf1486a7dc475f` | `2244f9da74f98c807b93f2c41b6c80c66213f5f330c1dd2b608cc628c58507d2` |
| `kumo-wait.ps1` | `06d69c19887bbcea7fe44e48058a9e241be77604af3675419fbee53c6b20e04e` | `88771279cdc2a5897035741080de0e87bfbcd3e46d9d61c120f51d05582e26fc` |
| `jam-watch.ps1` | `d2bdb21e641f4aab22bd8ae0fb99f0d4b437ce5573ff71ec97b08fa8a930cc8b` | `721fe7a2f5bdd8023835f9de456d75b7026d0995550c678ef6a00aa5918e94a9` |

紙 1980・1981・1982 の一行は、12-31 09:3x に見た時 main に無かった（紙 1982 は押せずに止まった・1980・1981 は返りが無い）ので、この一行には入れていない。

## 4 試し（`tameshi/kekka-tameshi25.txt`）

写しの家で六通り：入る／もう入っている／戻る（置いた後に崩す）／戻る（三つ目で落とす）／指紋違い／元の字違い。六つとも思った通りに終わった（戻った家は十三とも前の字・指紋違いと元違いは何も変えない）。時計を 05:35・06:22 にした `reboot-soon.js` は、入れた後の字で 0（始める）、前の字で 3（断る）。`tools/stall-ring.js` は時計 05:35・脈 30 分前で「送る」になった（前の字は「05:30〜05:45 は鳴らさない」）。

写しの `local-run.ps1` を時計を変えて流す試しと、12 人同時の試しは、窓の見張り（`hooks-w1166/block-wait.js`）が「`local-run.ps1` の字のある命令＝台帳に載せない手元の待ち」と見て三度断ったので、回していない（言い換えて試し直しはしていない）。

## 5 貼る一行（本人が PowerShell の窓に貼る）

（押した後の commit の印で、次の commit に書き足す）
