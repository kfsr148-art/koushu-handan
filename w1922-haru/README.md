# w1922-haru：二代目を 12 人まで同時に働かせる直しと、秒を足す直し（紙 1914 の二代目の分）を一度に入れる ireru21.ps1（紙 1922）

本物の `~/.claude`・settings.json・hook・見張り・`push-mine.ps1` は**この紙では一つも変えていない**（読んだのは指紋と字だけ・写しの家の元に写しただけ）。
画面と本体は変えていないので、版の番号は上げていない。

## 1 8 の決め打ちを全部並べた（ireru20 の後＝今の二代目の字で・行は前の字のあたり・差分は `sabun/`）
| 所 | 前 | 後 |
|---|---|---|
| `nidaime-shigoto.ps1` 137 行 `[int]$MaxSlots = 8` | 8 | **12**（これが一つの数） |
| 同 138 行 `[int]$StartSlots = 8` | 8 | 0＝MaxSlots と同じ（`Get-SlotN` で読む） |
| 同 1308 行 `Get-SlotN` の `v\s*=\s*1814` | 8 の形の印 | `v=1922` だけ読む（下の「古い数」） |
| 同 1566 行 heiretsu.txt に書く `v=1814` | — | `v=1922` |
| 同 1700 行 `Get-Sagyouba … -N 8` | 8 の決め打ち | `-N $MaxSlots` |
| 同 1532 行 働き手を起こす引数 | MaxSlots を渡していない（働き手は既定を読む） | `-MaxSlots $MaxSlots` を足した（回りと働き手が同じ一つの数） |
| 同 171・173 行の書き置き `wt\1..8`・`all 8` | — | `wt\1..MaxSlots (w1922: 12)`・`all MaxSlots` |
| `sagyouba.ps1` 111 行 `[int]$N = 8` | 8 | 12（呼び手は MaxSlots を渡す） |
| 同 5 行の書き置き `<Base>\8` | — | `<Base>\<N>` |
| 同 98 行 `New-SgbPlace` の `Invoke-SgbFetchLocked $clone 30` | 場所を作る時、作業場の錠を持ったまま押しの錠を 30 秒まで待つ | **0 秒**（空いていれば fetch・塞がっていれば fetch せずに作る）。下の 5 の juuni-2 で見つけた直し（8 の数ではない） |

替えなかった 8：`$UpMaxMin = 8`（w1814 から使っていない・人数ではない）・`nidaime-iki.ps1` 406 行 `$c2.Count -lt 8`（欄の数）・`-ge 80`（分）・`push-mine.ps1` の `exit 8`（終わりの番号）。働き手の錠 `nidaime-slot-<k>.lock` と `.out`・`nidaime-gh-<k>`・`nidaime-kakari-<k>` は k を MaxSlots まで回す形（1518 行）なので 9〜12 もそのまま出来る。`nidaime-reboot.ps1`・`nidaime-jibun-saiki.ps1` は `nidaime-slot-*.lock` を名の形で拾うので数に縛られない。
作業場 9〜12 は、初めて要った時に `Get-Sagyouba` が作る（今までと同じ・一つ 92 MB・C: の空き 835 GB）。

**古い数で 8 のまま止まらないか**：本物の `nidaime-heiretsu.txt` は今 `n=7 v=1814`（21:24 の回）。前の字のまま上限だけ 12 にすると 7 から始まり、上げは一回りに一人なので 12 まで 5 回りかかり、下げがあればもっと遅い。印を `v=1922` に替えたので、`v=1814` の古い数は読まず、次の回りは 12 から始まる（写しの紙で `n=7 v=1814` を置いて回し、`pool: 1 paper(s) waiting, up to 12 at once (max 12, slot 1000 MB)`・後の heiretsu.txt は `n=12 v=1922` になったのを見た＝`kekka-too21.txt`）。新しい形で下げた数（例 `n=11 v=1922`）は今まで通り読む。

**12 人でメモリの決めに当たるかの見込み**（元：本物の `nidaime-heiretsu.tsv`・12-30 22:09 に読んだ・台の物理メモリ 12,162 MB）：一度に走った人数ごとの空きの一番少ない時は、1 人 6,582 MB（50 回）・4 人 5,488 MB（125 回）・8 人 5,337 MB（1 回だけ）。1 人から 8 人で一人あたり 200〜330 MB 減ると見ると、12 人で 3,700〜5,200 MB ほど残り、次の人を起こす線（2,500 MB）にも、新しい人を出さない線（1,500 MB）にも届かない見込み（8 人の数が一回しか無いので「確かめた」には数えない）。

**空きメモリ 1500MB を割る時は新しい人を出さない決めはそのまま**：`$MEM_YUKA_MB = 1500`・`$MEM_SLOT_MB = 1000`・起こすのは空きが 2500 MB 以上の時だけ・`nidaime-mem.txt` の `yuka=`・`slot=` で替わる、のどれも字を替えていない（差分 `sabun/nidaime-shigoto.ps1.diff` に MEM の行は無い）。

## 2 入れる五つと指紋（SHA256・LF の字）
| 家の道 | 前（受ける字） | 後（`ato/`） | 元 |
|---|---|---|---|
| `nidaime-shigoto.ps1` | `7d612090…`（ireru20 の後） | `ecb19bb0b9b5786d83b8d3ad964862c8001c991ff5969c6e8f56ffeebd91a18f` | ireru20 の後＋上の 12 |
| `sagyouba.ps1` | `37d2405b…`（ireru20 の後） | `f55bd16cc993ea5a9eae6f73699f304333246107f7dad54d195d0a92575fc351` | ireru20 の後＋上の 12 |
| `omosa-kazoe.js` | `4aaf50b7…`（ireru20 の後）か後の字 | `2f18de8351f87f2fe3452f208107957cbbe000e13257d5046188e36ae7df3454` | `w1914-byou/ato/kazoe/kazoe.js` と一字も違わない |
| `hooks-w1166\byou-tasu.js`（新しい） | 無いか後の字 | `ada39793dc6a3dc77425f7b2f0d01252d9435c531e4793611890f138d87f8b49` | `w1914-byou/byou-tasu.js` と同じ |
| `hooks-w1166\block-wait.js` | `215c4ea5…`（今の二代目）か後の字 | `d0cf1563e5e6f873a2393c223fdc4aa90e61fafab939f41fe4ae0016bb313e68` | `w1914-byou/ato/ni/block-wait.js` と同じ |

替えないが、この字でなければ入れない物：`nidaime-iki.ps1` `ca917696…`・`push-mine.ps1` `d783397e…`（どちらも ireru20 の後）・`hooks-w1166\mae-timeout.js` `01441133…`。本物の家の八つは 12-30 21:3x に読んで、前の字と全部合っていた。settings.json は触らない（block-wait.js は settings が今指している所の字を替えるだけ・byou-tasu.js は block-wait.js が `require` で引く）。

## 3 ireru21.ps1 がする事（ireru20 と同じ作り）
1. `-Commit` の版から `w1922-haru/ato/` の五つを取り、SHA256 を上の後の字と比べる。一つでも違えば何も変えない。
2. 家の今の指紋を見る。五つとも前の形で替えない三つが同じ字なら進む。五つとも後なら「もう入っている」。それ以外は何も変えずに番号 1。
3. 紙の走りが終わるまで 10 秒おきに **60 分まで**待つ（12-30 20:33 に ireru20 が 20 分で時間切れになったので延ばした・押しの錠 `Local\ClaudeGitPushGate`・`nidaime-shigoto.lock`・`nidaime-slot-<n>.lock` の pid）。待ち終えてから終わりまで押しの錠を持つ。
4. もう一度指紋を見て、写しを二つ取る：`<家>\backup-w1922-<刻>\`（`hooks-w1166\` の二つも）と `%TEMP%\ireru21-<刻>\mae\`（`shimon.tsv`）。
5. 五つを置き替える（`byou-tasu.js` を `block-wait.js` より先に＝引く物が先に在る）。
6. 五つの字・ps1 の構文・js の構文（`node --check`）を見る。違う・途中で落ちた時は前から在った物を写しから字ごと戻す（前に無かった byou-tasu.js は消さずに残す・戻った block-wait.js は引かない）。
7. 結果は `~/.claude/ireru21.log` と、`-Commit` の時は koushu-state 枝 nidaime の `kekka/w1922-ireru21.md`。`nidaime-heiretsu.txt`・settings.json・kakari.js・予定の仕事・Defender は触らない。

## 4 写しの家の試し（全部思った通り・出は `kekka-tameshi21.txt`・sagyouba を直した後の字で 22:05〜22:07 にやり直した。直す前の字でも 21:39〜21:41 に同じ 11 通りが同じ結果だった）
写しの家 A＝HEAD の `w1912-haru/ato` の五つ＋本物の `hooks-w1166/block-wait.js`・`mae-timeout.js` の写し。

| 名 | 見た事 | 結果 |
|---|---|---|
| hairu | A の家に入れる | 入れた・`ecb19bb0 f55bd16c 2f18de83 ada39793 d0cf1563`・番号 0 |
| nidome | 同じ家にもう一度 | 「もう入っている」・番号 0 |
| b1914 | 紙 1914 の分だけ先に当てた家 | 入れた・番号 0 |
| chigau | 替えない push-mine.ps1 を一字崩す | 「替えない三つの指紋が前提と違う（push-mine.ps1 be4305eb）」・何も変えない・番号 1 |
| chigau2 | 替える sagyouba.ps1 を一字崩す | 「前の形でも後の形でもない（sagyouba.ps1 37e94156）」・番号 1 |
| motochigau | 元の ato/block-wait.js を崩す | 「元の SHA256 が違う」・番号 1 |
| matsu | `nidaime-slot-11.lock` に生きた pid（4 秒後に死ぬ） | 3 秒待ってから入れた・番号 0 |
| rokujuppun | `nidaime-shigoto.lock` に生きた pid のまま（上限 0.1 分） | 「0.1 分待っても動いたまま」・A のまま・番号 1 |
| otosu | 置いた後に shigoto を崩す | 前に在った四つを A に戻した（byou-tasu は残した）・番号 1 |
| naka | 三つ目を置く所で落とす | A に戻した・番号 1 |
| modoshi2 | otosu で戻った家にもう一度 | 入れた・番号 0 |

- 入れた後の見張り：本物の `hooks-w1166/` の写しに後の二つを重ね、`git status` → `timeout 30` を足して通す（updatedInput）・`git log …; ls -t` → 各 `timeout 15`・`sleep 100` → 今まで通り弾く、を見た。
- 入れた後に写しの紙が一枚仕上がる（`tameshi21-too.ps1`・`kekka-too21.txt`・直す前の字で 21:48、sagyouba を直した後の字で 22:23 にもう一度・どちらも OK）：紙 `w9420-too.md` が済んだ（kekka 1・作業場 `wt\1` で枝 `nidaime/ww9420-too`・止まりの待ちの行 1）。回りの頭は `up to 12 at once (max 12`、後の heiretsu.txt は `n=12 v=1922`。続きの回で `iki/omosa.json` が据えられ偽の枝へ一度置かれた（put 1）。

## 5 写しの倉で 12 枚同時を二回（`tameshi/`・出は `tameshi/kekka.md`）
台は `w1911-tameshi/tameshi/` の写し（紙 1907・1911 の「hachi」と同じ作り）を 12 に広げた物：12 枚（p1〜p12・同じ `reports/voice-kana.tsv` の別の行を触る四枚・新しいファイル・新しいフォルダ）＋もう一台の 2 枚（m1・m2・先を越す種）を同時に起こす。写しの家の `sagyouba.ps1` は `w1922-haru/ato` の 12 の形、`push-mine.ps1` は今の二代目と同じ字（`d783397e`）、錠の名だけ `w1922-tameshi-*` に替えた（本物の錠と取り合わない）。数えは kakeru.js：押せた・止まった・失った変更は写しの遠く（`toi.git` の main）と写しの倉の枝・作業場・stash の中身から数え、錠の待ち秒は push-mine の「錠を待った N秒」の行、空きメモリは `os.freemem()` を 0.5 秒おき（この台の使える物理メモリ・本物の二代目の紙も同じ時に走っていた・写しの紙は claude を起こさない）。走らせたのは `local-run.ps1`（前面の 30 秒を越えるため）。

| 回 | 始め | 秒 | 紙 | 押せた | 止まった | 場所が無く取らなかった | 失った変更 | 押しの錠の待ち（一番長い・合わせて） | 枝を切る前の fetch の錠の待ち | 空きメモリ（始め→一番少ない） | cannot lock ref |
|---|---|---|---|---|---|---|---|---|---|---|---|
直す前の字（sagyouba `5596602f` の形＝場所を作る時に押しの錠を 30 秒まで待つ）：
| 回 | 始め | 秒 | 紙 | 押せた | 止まった | 場所が無く取らなかった | 失った変更 | 押しの錠の待ち（一番長い・合わせて） | 枝を切る前の fetch の錠の待ち | 空きメモリ（始め→一番少ない） | cannot lock ref |
|---|---|---|---|---|---|---|---|---|---|---|---|
| juuni-1 | 21:45:55 | 533 | 14 | 14 | 0 | 0 | 0 | 390.8 秒（p12）・2,328.0 秒 | 7.3 秒（p3） | 6,721 → 5,908 MB（9.5 秒目） | 0 |
| juuni-2 | 21:56:10 | 361 | 14 | 6 | 0 | **8** | **8** | 173.5 秒（p3）・378.0 秒 | 36.1 秒（p9） | 7,149 → 6,068 MB（44.8 秒目） | 0 |

juuni-2 の 8 枚（p4〜p8・p10〜p12）は `the work place lock was not got in 60 s` で場所を取らずに終わった（紙の字はどこにも書かれていない＝kakeru の数えでは「失った変更」。本物の回りなら紙を取る前に抜けるので紙は列に残るが、この紙の数え方のまま 8 と書く）。
- 元：場所が無い時は `Get-Sagyouba` が作業場の錠の中で `New-SgbPlace` を呼び、その中の fetch が押しの錠を **30 秒まで**待っていた（紙 1911 の直し）。juuni-2 ではもう一台の m1・m2 の押し（pre-push で 40 秒ほど押しの錠を持つ）と重なり、場所 3 を作る p9 が押しの錠を 36.1 秒待った。その間、作業場の錠も持ったままなので、後ろの 8 枚は 60 秒（写しの台の待ち・本物は 120 秒）で作業場の錠を取れなかった。juuni-1 は m1・m2 の押しが場所づくりと重ならなかった（12 の場所を 49 秒で作り終えた）ので出なかった。
- 比べた案：(イ) 場所を作る時の押しの錠の待ちを 0 秒にする（空いていれば fetch・塞がっていれば fetch しない。枝を切る前の `Start-SagyoubaEda` がもう一度 fetch するので origin/main は古くならない）／(ロ) ireru21 で 9〜12 を先に作っておく（一度きり・場所が壊れて作り直す時には効かない・本物の倉に入れる時に手を足す）／(ハ) 作業場の錠の待ちを延ばす（待つ紙が増えるだけで元は残る）。**(イ) を取った**（元を断つ・場所づくりの錠を持つ間を git の三つ（worktree add・sparse-checkout・checkout）だけにする）。12 人では押しの錠がほとんどいつも塞がる（一枚 40 秒の押しが続く）ので、本物でも 9〜12 を初めて作る時と、場所を作り直す時に同じ形が出うる。

直した後の字（sagyouba `f55bd16c`）：
| 回 | 始め | 秒 | 紙 | 押せた | 止まった | 場所が無く取らなかった | 失った変更 | 押しの錠の待ち（一番長い・合わせて） | 枝を切る前の fetch の錠の待ち | 空きメモリ（始め→一番少ない） | cannot lock ref |
|---|---|---|---|---|---|---|---|---|---|---|---|
| juuni-3 | 22:07:25 | 412 | 14 | 14 | 0 | 0 | 0 | 346.1 秒（p12）・2,124.1 秒 | 7.0 秒（p11）・合わせて 43.5 秒 | 7,423 → 6,720 MB（97.8 秒目） | 0 |
| juuni-4 | 22:14:32 | 502 | 14 | 14 | 0 | 0 | 0 | 418.2 秒（p12）・2,370.1 秒 | 8.4 秒（p10）・合わせて 54.0 秒 | 7,555 → 6,930 MB（30.6 秒目） | 0 |

直した後の二回（juuni-3・juuni-4）とも、12 枚＋もう一台 2 枚の 14 枚が全部押せ、止まった 0・場所が無く取らなかった 0・失った変更 0。

見えた事：
- juuni-1 では 12 の場所（`wt/1`〜`12`）が全部使われ（p7〜p12 が場所 7〜12）、場所が無くて取らなかった紙は 0。
- 直した後の juuni-3 は、12 の場所を新しく作って取り終えるまで 12.8 秒（p12 の take・直す前の juuni-1 は 49.0 秒）。場所づくりで押しの錠を待つ所が無くなり、枝を切る前の fetch（押しの錠の中）は一番長くて 7.0 秒。
- 押しは錠で一人ずつで、一枚の押し（取り込み＋pre-push）がこの台で 30〜63 秒（juuni-1 で紙の終わりの刻の差・p1 の 71 秒から p12 の 523 秒まで 11 の間で平均 41 秒）。12 枚が同じ時に押しへ来ると、12 枚目は 6 分半ほど錠を待つ。push-mine の錠の待ちの上限は 600 秒なので、**同じ時に押しへ来る紙が 15 枚ほどを越えると、後ろの紙は「錠が取れなかった」（番号 2・押さずに終わる・commit は枝に残る）になる**。12 人ではそこまで届かない（本物の紙は claude の走りの長さがばらけるので、同じ時に来るのはこれより少ない）。

## 6 gh の上限（一時間の回数）
元：二代目の `~/.claude/nidaime-shigoto.log`（12-24 13:01〜12-30 21:3x・137 時間・取った紙 1,032 枚・`gh … begin` の行）、`gh api rate_limit`（12-30 21:35 と 21:54 に一度ずつ）、GitHub の頁 `docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api`（12-30 に読んだ・元一つなので「確かめた」には数えない）。

| 数えた物 | 数 |
|---|---|
| 記録に出る gh（全部） | 14,643 回＝紙一枚あたり 14.2（回りの分も紙に割った多めの数） |
| 　うち働き手（`[sN]`）の分 | 2,902 回＝紙一枚あたり 2.8・その中の置き（put）0.81 |
| 　うち回り（一覧・iki の置き）の分 | 11,759 回＝一時間 86（一番多い時間 200・12-29 16 時）・置き 一時間 26（一番多い時間 150・12-27 09 時） |
| 一分の一番多い呼び | 20 回（12-27 12:29） |
| rate_limit の core used（21:35） | 366 / 5,000（その時間に記録に出た gh は 121 回＝記録に出ない呼び＝紙の中の claude・kakari.js などが記録の 2〜3 倍在る） |
| 上限（頁） | 一時間 5,000（個人の鍵）・書く呼び（content-generating）一分 80・一時間 500・REST 一分 900 点（PUT は 5 点）・同時 100 |

見積もり（12 人・センコの見込み）：
- 紙を出せる一番多い数：12 人 × 一人一時間 20 枚（一枚 3 分）＝**一時間 240 枚**。今までの一番多い時間は 19 枚（12-30 03 時・8 人の形）で、紙の来る数で決まっている。
- 呼びの数：記録に出ない分を 3 倍と見て、紙一枚あたり 14.2 × 3 ≒ 43 回とすると、240 枚で一時間 約 10,300 回になり **5,000 を越える**。働き手と回りを分けた数（2.8 × 3 ＝紙 8.4 回・回り 200 × 3 ＝ 600 回）なら 240 枚で 約 2,600 回で越えない。多めの数で 5,000 に届くのは **一時間 116 枚**（5,000 ÷ 43）、分けた数では 一時間 523 枚（(5,000 − 600) ÷ 8.4）。
- 書く呼び（一時間 500）：紙一枚の置きは 0.81（多めに 1＋回りの置き 150）として、500 に届くのは 一時間 350 枚。PUT contents が書く呼びに入るかは頁に書いていない（入ると見て数えた）。
- 一分 80 の書く呼び・同時 100：一分の一番多い呼びは今 20 回で、12 人でも同時に走る gh は 12＋回り 1〜2。
- まとめ：今の紙の来る数（一時間 20 枚まで）なら、12 人でも一時間 約 1,500 回（多めの数：20 枚 × 43＋回り 600）で上限の 3 割ほど。上限に当たりうるのは一時間 116 枚（多めの数）を越えて紙が来続けた時だけ（gh が上限で落ちた時の振る舞いはこの紙では試していない）。

## 7 貼る一行（本人が PowerShell の窓に貼る）
GitHub の commit `41ec9b419f269eb66d1a94dfcf2cea6b21daa9fb`（main に在る）から `ireru21.ps1` を取り、SHA256 が `1eb459a549a6133c0fc4c1d5bfc4d505afbb7b71527c40e2a1137050ec7585d4` の時だけ走らせる（違えば走らせない）。別の powershell で走るので窓は閉じない。紙が走っていれば 60 分まで待つ（待つ間「ireru21: 待っている（…・あと N 分）」が出る）。

```powershell
$c='41ec9b419f269eb66d1a94dfcf2cea6b21daa9fb';$f="$env:TEMP\ireru21.ps1";iwr -UseB "https://raw.githubusercontent.com/kfsr148-art/koushu-handan/$c/w1922-haru/ireru21.ps1" -OutF $f;if((Get-FileHash $f).Hash-eq'1eb459a549a6133c0fc4c1d5bfc4d505afbb7b71527c40e2a1137050ec7585d4'){powershell -NoProfile -ExecutionPolicy Bypass -File $f -Commit $c}else{'SHA違い・走らせていない'}
```

### この紙で見た事（12-30 22:12・本物の `~/.claude` は読んだだけ）
- 本物の八つ（21:3x と 21:56 に読んだ）：nidaime-shigoto `7d612090`・sagyouba `37d2405b`・omosa-kazoe `4aaf50b7`・byou-tasu 無い・block-wait `215c4ea5`・nidaime-iki `ca917696`・push-mine `d783397e`・mae-timeout `01441133` ＝ ireru21 が受ける前の形。
- GitHub の raw から取った ireru21.ps1 の SHA256 は commit の字と同じ（`1eb459a5…`）。
- 上の一行の後ろに `-Ie <写しの家> -NoKekka -LockName 'Local\w1922-ichigyou'` だけ足して、本物の八つを写した家（`%TEMP%\w1922-hon`）に頭から終わりまで一回通した：`ireru21: 入れた（五つとも後の字・ps1 と js の構文の誤り 0・写し …\backup-w1922-20261230-221243）`・番号 0・家は `ecb19bb0 f55bd16c 2f18de83 ada39793 d0cf1563`（替えない三つは `ca917696 d783397e 01441133` のまま）。
- 入ったら：`~/.claude/ireru21.log` の終わりの行と、koushu-state 枝 nidaime の `kekka/w1922-ireru21.md`。次の回りの `nidaime-shigoto.log` に `pool: … up to 12 at once (max 12` が出て、`nidaime-heiretsu.txt` が `v=1922` になる。

## 戻し方
- 字を全部戻す：`~/.claude\backup-w1922-<刻>\` の `nidaime-shigoto.ps1`・`sagyouba.ps1`・`omosa-kazoe.js` を `~/.claude\` へ、`hooks-w1166\block-wait.js` を `~/.claude\hooks-w1166\` へ写す（紙が走っていない時に・`shimon.tsv` の字に戻ったかを見る）。`hooks-w1166\byou-tasu.js` は残してよい（戻った block-wait.js は引かない）。
- 人数だけ減らす：戻さずに `nidaime-heiretsu.txt` を `n=8`＋改行＋`v=1922` にすると次の回りは 8 から（上げの決めで 12 まで戻りうる）。
- 作業場 `wt\9`〜`12` と枝 `nidaime/w*` は戻した後も残す（消す・reset・clean はしない）。

## 置いた物
| ファイル | 中身 |
|---|---|
| `ato/` の五つ | 入れる字（LF）。`.gitattributes`（`* -text`）で改行を替えずに持つ |
| `sabun/` | ireru20 の後（今の二代目）からの差分（block-wait.js は `w1914-byou/block-wait-ni.diff` の写し）。`sagyouba.ps1.diff` は 12 の行と場所づくりの 0 秒の直し |
| `ireru21.ps1` | 入れる一本 |
| `tameshi21.sh`・`kekka-tameshi21.txt` | 写しの家の試し 11 通りとその出 |
| `tameshi21-too.ps1`・`tameshi21-too.sh`・`kekka-too21.txt` | 入れた後に偽の紙を一枚（と続きの回）。sh は local-run から起こす用 |
| `tameshi/` | 12 枚同時の台（tsukuru・junban・hito・kakeru・basho・kumi）と `kekka.md`（juuni-1〜4 の出・紙ごとの json つき） |

## 残り
- 本人が貼る一行（7）を PowerShell の窓に貼る（人手待ち）。入った後の初めの回りで `wt\9`〜`12` が作られる。
- 別の紙 1926（`w1926-tomesugi`・22:1x に main で見た）は w1914 の後の block-wait.js に重ねる案。ireru21 は紙のとおり w1914 の字（`d0cf1563`）を入れる。1926 を入れる時は、ireru21 の後の字（`d0cf1563`）を前の形として受ける形にする。
