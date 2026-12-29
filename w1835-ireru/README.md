# w1835-ireru：10時に貼る物に、見張り三つ（案 #154・#172・#235）を足して一つにする（紙 1835・ireru17 の置き替え）

本物の `~/.claude`（settings.json・hook・台本・kakari.js）はこの紙では変えていない。貼るのは本人で、12-30 の 10:00 ごろに一回だけ。
`ireru18.ps1` を貼ったら `w1824-ireru/ireru17.ps1` は貼らない（ireru18 は ireru17 の中身を全部持つ。ireru17 を先に貼ると、ireru18 は
「ireru17 の形がもう入っている」で何も変えずに終わる）。貼る一行は紙 1835 の返しにある（commit の番号で固定し、SHA256 を比べてから走る）。

## 置いた物
| ファイル | 中身 |
|---|---|
| `ireru18.ps1` | 入れる台本。ireru17.ps1 の行を一つも消さず、足したのは：頭の説明・`-Otosu`（試しだけ）・moto/w1835 の 12 個の SHA256 と取り込み・最後の形まで入っているかの確かめ・ireru17 の形が先に入っていたら何もしない所・足す先に違う字が在れば何もしない所・9 の段（下）・kekka の名（`kekka/w1835-ireru18.md`）。替えた行は、kekka の名を `$KekkaMei` にした 7 行・記録に足した 11 個を並べる 4 行・hooks-w1811/issho.js が w1829 の字でも先へ進める 1 行（どれも `紙 1835` と書いた） |
| `moto/` | 入れる 12 個。`butsukari.js`＝`w1827/butsukari.js`・`kan-no-shiri.js`＝`w1828/kan-no-shiri.js`・`issho.js` と `mada/` の 5 個＝`w1829/` の写し（一字も違わない）・`issho-w1811.js`＝`w1811-ireru/moto/hooks-w1811/issho.js`（取り外しの時に戻す字）。新しく書いたのは `tome-kiroku.js`・`tome-issho.js`・`ireru18-settings.js` の三つ |
| `tameshi18.ps1` | 写しの家（%TEMP%）で ireru18 を試す 33 件（tameshi17 の 21 件＋Q・Q2・R・X・V＋T9a〜T9e・T2・T3） |
| `tameshi18-stop.js` | 入った Stop の物（tome-issho.js）を写しの家で字のとおりに走らせ、止めの記録を見る 6 件 |
| `tameshi18-pool.ps1`・`tameshi18-claude.ps1`・`tameshi18-te.js` | 入った形の写しの家の nidaime-shigoto.ps1 で偽の紙 10 枚を回し、偽の claude が入った hook を字のとおりに走らせながら共有の写しの git に名指しで commit する試し |
| `hakaru18.js` | 5 の測り（一つの手に何本の hook が走り、何秒足されるか） |
| `kazoe18.js` | 6 の数え（止めの記録を名と種類ごとに数える） |
| `kekka-*.txt` | 試しの出力 |

## 9 の段（ireru17 の 1〜8 が全部通った所から）
1. **9a** 新しく置く 11 個：`hooks-w1166/` に `butsukari.js`・`kan-no-shiri.js`・`tome-kiroku.js`・`ireru18-settings.js`、`hooks-w1811/` に `tome-issho.js`・`issho-w1811.js`・`mada/`（stop-mada.js・lib の 3 個・LICENSE-still-true）。
2. **9b** `hooks-w1811/issho.js` を w1829 の写し（`9e50bba2…`）に替える（#172。Stop の行は増やさない）。
3. **9c** node --check（足した js と issho.js）。
4. **9d** settings.json：ireru17 の後の形（`2a5ee609…`）→ ireru18 の形（`3b2596a8…`）。替わるのは決めた所だけ（`ireru18-settings.js check18` で見る。外すと ireru17 の後の形に一字も違わず戻るのも見る）：
   - PreToolUse の一番後ろに一つ：`Write|Edit|MultiEdit|NotebookEdit|Bash|PowerShell` → `node tome-kiroku.js matome butsukari.js kan-no-shiri.js`（timeout 10）
   - PostToolUse（新しい）に一つ：`Bash|PowerShell` → `node tome-kiroku.js #154-butsukari-post butsukari.js post`（timeout 10）
   - Stop の issho の一つ（紙 1811 の囲い）：最後の args を `hooks-w1811/tome-issho.js` に・statusMessage に #172
   - 今ある PreToolUse（block-wait.js・grep-gate.js）は消さず、順も変えない
5. **9e** 足した物を settings.json の字のとおりに走らせる：止めない命令で番号 0・`false | tail -1 && git commit -m x` で番号 2 と止めの記録に一行・post で番号 0・Stop で 15 秒の内に番号 0。記録・札は work の中へ向ける（本物の止めの記録に試しの行を書かない）。
6. どこで落ちても、六つ（settings.json・block-wait.js・grep-gate.js・push-mine.ps1・nidaime-shigoto.ps1・kakari.js）を控えから戻す。置いた物は settings から呼ばれないので働かない（ファイルは消さない）。

### #154 と #235 を一つにまとめた訳（紙 1835 の 5）
初めは w1827・w1828 の README のとおり、PreToolUse に二つ（butsukari と kan-no-shiri）を別々に足して測った。入った形の写しの家で、一つの命令に hook が 4 本（Pre 3・Post 1）走り、順に走らせた和の中ほどが Bash 946ms・PowerShell 1008ms（1 秒を超えた）。
そこで `tome-kiroku.js matome` に直した：Bash・PowerShell の時は kan-no-shiri.js の `check` を同じ node の中で先に見て（node をもう一つ起こさない。断りの字と番号は kan-no-shiri.js を直に走らせた時と同じ）、止めたらそこで番号 2、通したら butsukari.js pre を走らせる。測り直した数は下の表。

### 紙 1834 の「PostToolUse を載せると claude -p が止まる」との突き合わせ
紙 1834（w1834/kekka.md）は、この版の Claude Code（Windows・`claude -p --settings`）で、何もしない PostToolUse の hook を載せても道具 2 回目の後で止まった（4 回とも・2 本同時の時は通った）と書いている。#154 の post は PostToolUse なので、入った形で claude -p を続けて走らせて確かめた（下の「数」の claude -p の行）：8 回とも止まらずに終わり、うち 3 回は PostToolUse が走った跡も在った。紙 1834 の hook は matcher 無し（全部の道具の後）で、ここの post は `Bash|PowerShell` だけという違いがある。入れた後に紙が止まって回らなくなったら、取り外しの一行で三つとも外す（下）。

## 止めの記録（紙 1835 の 6）
- 置き場：`~/.claude/mihari-tome/tome.log`（一つのファイル）。一行：`<刻（+09:00）>\t<見張りの名>\t<止めた訳の種類>`。
- 名と種類：`#154-butsukari`（`kakikomi`＝相手の書きかけへの書き込み／`git-makikomi`＝巻き込む git）・`#235-kan-no-shiri`（`and`・`status`・`ps-lastexitcode`）・`#150-kai`（`shouko-nashi`）・`#151-completion`（`kanryou`）・`#151-delegation`（`makase`）・`#172-mada`（`mizuni-mada`）。
- 命令の字・返しの字・会話の番号は書かない（種類は決まった字だけ）。包みが落ちて通した時は `ochita-tooshita`（止めではない・数えで分ける）。
- 今ある block-wait.js・grep-gate.js は字も呼び方も変えていないので、この記録には出ない（今まで通り block-wait.log などに残る）。
- 今夜 23:35 の数え：`node "$env:USERPROFILE\Desktop\mahjong\koushu-handan\w1835-ireru\kazoe18.js" --kara 2026-12-30T10:00 --hiku`。名と種類ごとの数を出し、`--hiku` は止めた刻の前後 5 秒の道具の呼びを os.tmpdir() の `kazoe18-hiku-*.txt` にだけ書く（間違いかはその字を読んで分ける）。
- 写しそのものの記録は今まで通り別に残る：butsukari は `~/.claude/butsukari/kiroku.log`（刻・種・働き手の番号）、kan-no-shiri は落ちた時だけ `hooks-w1166/kan-no-shiri.log`、#172 は `W1829_KIROKU_DIR`（無ければ %TEMP%\w1829-kiroku・中に返しの字の一部と会話の番号が入る。公開の置き場ではない）。

## 取り外し（足した三つだけ・紙 1835 の 7）
```
node "$env:USERPROFILE\.claude\hooks-w1166\ireru18-settings.js" nuku
```
settings.json と hooks-w1811/issho.js を `.bak-w1835-nuku-<刻>` に控えてから、PreToolUse・PostToolUse の足した二つを外し、Stop の args を issho.js に戻し、issho.js を紙 1811 の字（issho-w1811.js）に戻す。終わった形は ireru17 の後の形と一字も違わない（tameshi18 の X）。ファイルは消さない。

## 数
| 試し | 結果 |
|---|---|
| 写しの家（tameshi18.ps1・33 件・`kekka-tameshi18.txt`） | ireru17 の 21 件（A〜P）を ireru18 で通し直し、新しい 12 件：Q 入る（settings の替わりが決めた所だけ：ireru15-settings make → ireru18-settings make18 を別に当てた字と同じ・check18 が通る・PreToolUse は block-wait・grep-gate・まとめの順・本物の止めの記録を書かない）／Q2 Stop を字のとおりに走らせて 6 件（#150 と #172 が止め、止めの記録に二行だけ・会話の番号と返しの字は無い）／R 二度目は何も変えない（SHA256・控えの数が同じ）／X 取り外しの一行で ireru17 の後の形に戻る／V ireru17 が先に入っていたら何も変えない／T9a〜T9e 9 のどの段で落ちても六つとも前の字・Stop も足した PreToolUse も無い／T2 落ちた跡からもう一度走らせると入る／T3 足す先に違う字のファイルが在れば何も変えない |
| 回り（tameshi18-pool.ps1・`kekka-pool18.txt`） | 偽の紙 10 枚：出した 10・kekka 10・列で済み 10・同時に走った人数の最大 8・手 70・止めてはいけない所で止まった 0・止めの記録 0 行・名指しの commit 10（74 秒）。8 人同時の時の一手の hook は中ほど 1507ms（一人の時の 2〜3 倍：node の起こしが重なるため） |
| 本物の claude -p（tameshi18-hon.ps1・`kekka-claude18.txt`） | 入った形の settings（道を写しの家に替えた写し）を `--setting-sources project --settings` で渡し、仮の置き場で README を読む・w18/hon.txt を書く・名指しの add と commit。一回目（紙の頼みの一回）：番号 0・commit 1（その commit のファイルは w18/hon.txt だけ）・足した hook が走った跡 1・止めの記録 0 行（18 秒）。紙 1834 の止まりを見るため続けて 7 回（4 回＋Write の道具で書く形 3 回）：7 回とも番号 0・commit 1・14〜17 秒で、止まった回 0。Write の形の 3 回は、#154 の post（PostToolUse）が自分の commit の後に札を外した跡（`hazushita commit`）と Stop（#172）が走った跡が在った |
| 5 の測り（hakaru18.js・`kekka-hakaru18.txt`） | 下の表 |

### 一つの手に走る hook と、足される秒（入った形の写しの家・20 種の手・順の和の中ほど）
| 手 | 入れる前 | 入った後（まとめた形） | まとめる前の形 |
|---|---|---|---|
| Bash | 1 本・216ms | 3 本（block-wait・まとめ・post）・713〜934ms（三回）・同時なら 569〜829ms | 4 本・931〜946ms |
| PowerShell | 1 本・207〜273ms | 3 本・682〜705ms・同時なら 550〜560ms | 4 本・974〜1008ms（1 秒を超えた） |
| Write・Edit | 0 本 | 1 本・252〜278ms | 1 本・272〜286ms |
| Grep | 1 本 | 1 本（変わらず） | 1 本 |
| Read・Glob | 0 本 | 0 本 | 0 本 |
| 返しの終わり（Stop） | 0 本 | 1 本・0.25〜0.97 秒（ireru17 の #150・#151 の分を含む） | 同じ |

大きく増えた所：Bash・PowerShell の一手ごとに +0.5 秒ほど（同時に走らせる Claude Code の形でも +0.35 秒ほど）、Write・Edit の一手ごとに +0.25 秒ほど、返しの終わりごとに +0.25〜1 秒。8 人同時の回りでは一手の hook が中ほど 1.5 秒になった。
