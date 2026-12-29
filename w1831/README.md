# 紙 1831：古くなった決めを見つける（案 #262・二台目）

見つけるだけ。本物の決め書き・settings・hook・skill は一字も変えていない。直す案は一覧に出すだけ。

- 刻：2026-12-30（台：二台目）
- 見た木：koushu-handan main `92602ffed`（後で取り込んだ `60a53fb4e` は決め書きに触れていない）。写しは `git archive HEAD` から作った（声・画像・`reports/` の下の階は除いた・2787 本）
- 置いた物：`README.md`（この一覧）・`furui-55.tsv`（二人とも古いと言った 55 件の全文と根拠）・`kikai.tsv`（機械で照らした 590 件）・`kime-mitsuke.js`（機械で照らす台本。書かない・外へ送らない・型を呼ばない）

## 数
| 何を | 数 |
|---|---|
| 対象の決め書き | 10 本・667 行（CLAUDE.md 1・rules 6・skills 3） |
| koushu-state の CLAUDE.md・.claude | 0 本（無い。履歴にも一度も無い） |
| この台の `~/.claude/CLAUDE.md` | 0 本（この台には無い。行の番号を書く物は無い） |
| 機械で拾った名 | 590（在る 511・無い 59・置き字で飛ばした 17・版の番号 3） |
| 作り値で拾えるかの先の確かめ | 10 個のうち 10 個（日本語の文に挟まった道・旗・関数・枝・commit・版・行の番号） |
| 読んで見た文 | 1190 文・30 束（40 文ずつ） |
| 一人目（sonnet） | 今も合う 1082・古い 60・分からない 48 |
| 二人目（opus・根拠だけを見て判じ直し） | 古い 55・古くない 5 |
| 残した「古い」 | **55**（害 中 23・小 32・大 0） |
| proof.mjs check | 9 本で 300 文：VERIFIED 34・STALE 1（拾い違い）・UNCONFIRMED 60・UNVERIFIED_WITH_REASON 179・NOT_CHECKED 26。mawashi は 52 秒で時間切れ |
| 同じ事を二か所（三字組の重なり 0.9 以上・40 字以上） | 83 組 |
| 会話の記録 | 開いていない（0 件） |

## 1. 二つの元の表（書き換える所・外へ送る所・鍵が要る所）
元はどちらも読むだけ。走らせたのは `proof.mjs check` だけ（写しの上で）。`run`・`install`・mind-map の物はどれも走らせていない。

### mikeflame/proof（v0.4.0・`9349953`・Node 22 以上。この台は Node 26）
| 種類 | 所 | 何をするか | 通る入口 |
|---|---|---|---|
| 書く | `src/pipeline.ts:312` | 古いと出た文を直して決め書きに書き戻す | `run`（`--dry-run` が無い時） |
| 書く・commit | `src/cli.ts:146-147` | 直したファイルを `git add`・`git commit` | `run --commit` |
| 書く | `src/decisions.ts:45`・`src/human.ts:90` | 隣の控え（sidecar）に決めを足す・直しを戻す | `decide`・`revert` |
| 書く | `src/agent/verify.ts:158-173` | 判じの控えを `~/.cache` の下に書く | `run` |
| 書く | `src/cli.ts:129-133` | 報告を `--out` の道に書く | `check --out`・`run --out` |
| 書く | `src/install.ts:38-56` | skill を `~/.claude/skills/claude-md` と `~/.agents/skills/claude-md` へ写す（前の物を消す所あり） | `install` |
| .git に書く | `src/core/git.ts:41-55` | 写した index で `git add --all`・`write-tree`（本物の index は触らないが、木の中身を .git の物入れに書く） | `check` も通る（README の「何も書かない」は物入れの分を数えていない） |
| 外へ・使用量 | `src/agent/claude.ts:27-80` | `claude -p` を起こす（`--max-budget-usd`・`--permission-mode dontAsk`・`--disallowedTools Edit Write NotebookEdit WebFetch WebSearch`） | `run`・`--gaps` |
| 台本を走らせる | `src/agent/evidence.ts:56` | 証として書かれた命令を `bash -c` で走らせる | `run`（型が出した証） |
| 鍵 | 無し | 鍵は読まない。`claude` の使用量を使う（`PROOF_CLAUDE` で台本の名を替えられる） | `run` |
| 網 | 無し | 束ねた `proof-bundle.mjs` に `fetch`・`http.request`・`net.connect` は 0 件 | — |

### Elainabaka/meinya-mind-map（Python・依存 0・型も網も使わない）
| 種類 | 所 | 何をするか | 通る入口 |
|---|---|---|---|
| 書く | `mindmap/codeindex.py:103-107` | 索引の控えを `%LOCALAPPDATA%` の下へ書く | `check` など全部 |
| 書く | `mindmap/cli.py:20`・`mindmap/engine.py:79` | 報告・基準の JSON | `check --out`・`--update-baseline` |
| 書く・消す | `api.py:291-668`・`md_to_html.py:589,700` | 画面の控え・HTML を作る、古い控えを消す | 画面（GUI）・`run.bat` |
| 外へ | `run.bat:24-36` | venv を作り pip で取る | `run.bat` の初回 |
| 走らせる | `mindmap/files.py:85,109` | 手元の git（読むだけの命令） | `check` |
| 鍵 | 無し | `.env` や鍵は読まない（`files.py:131-141`） | — |

使った考え：mind-map の「履歴で書いた時は在ったかを見る・末尾で合う道を探す」（`checks.py:336-387, 965-1005`）。mind-map は地の文から道・関数を拾わず、`。` で文を切らず、枝の名と `a.js:12` の行の番号も見ないので、拾う所は `kime-mitsuke.js` に自分で書いた。

## 2. 古い文の一覧（二人とも古いと言った 55 件・害の大きい順）
全文と根拠は `furui-55.tsv`。番号は文の通し番号。害は二人目が付けた（大 0）。

### 害 中（23 件）
| 番号 | 所 | 古い所 | 今の本当の形 | 直す案 | 直さないと |
|---|---|---|---|---|---|
| 83・947 | CLAUDE.md:38（作法35）・mawashi:95 | 「前面の命令は3分以内」 | hook `block-wait.js`（枠 877）は前面の一手 30 秒まで・道具の時間切れ 60 秒まで・遅い命令は頭に `timeout` | 「30 秒まで（時間切れ 60 秒まで）・超える物は local-run.ps1＋kumo-set.ps1 か雲」 | 3 分までと思って打ち、毎回弾かれる |
| 293・734 | panel.md:19・koushu-handan-dev:203 | `panel-check.js --static` は数秒・前面で回す | 手元で 2 分を超え、前面では弾かれる | local-run.ps1 で切り離すか雲で回すと書く | 弾かれて検査を飛ばして commit するおそれ |
| 290・715 | panel.md:16・koushu-handan-dev:191 | パネルの版は三箇所 | `panel-check.js:271-277` は五箇所（PANEL_VER・verTag・`panel-core.js?_v=`・panel-core.js の VER・panel-ver.txt） | 「五箇所」に | 三つだけ上げて検査で落ちる |
| 329 | sozai.md:12 | 「ファイルを消すのは守る物のとおり窓が決める」 | CLAUDE.md の守る物は「ファイルを消すをしない・置いて待つ」 | 「消さない（要る時は置いて本人を待つ）」 | 写しの字が守る物の逆を言う |
| 457・459 | hashi:40 | 「本人のヨシが要るのは二つだけ」「ヨシが出れば消す・push -f してよい」 | 守る物はヨシがあっても消さない・force しない | イ・ロを縮めて経緯へ移す | ヨシを取れば消してよいと読まれる |
| 155 | hontai.md:9 | 「元と同じ字に揃えてある」 | 作法5 の 3 行（koushu-handan-dev:119-121）が hontai.md:14-16 に無い | 3 行を足す | hontai.md だけ読む窓が検収待ちを立てる |
| 376 | hashi:21 | 生の xml を bridge-pick に渡す | `bridge-pick.js:142` は xml だと pages=0 で控え、ledger の `--none` が通らない。頁ごとの JSON を渡すのが今の形 | 頁の JSON を順に渡すと書く | 読んだ印が付かない |
| 435 | hashi:34 | panel.html の headText の写し | 数えと字は `panel-core.js` 一つ（panel-view.js:5-6） | 「組む所は panel-core.js 一つ」 | 二か所を直しに行き写しを作り直す |
| 657 | koushu-handan-dev:162 | 雲の検査の結果を main の reports/ で読む | `job.yml:173-178` は枝 cloud-out の reports/ に置く（枠 327） | `git show origin/cloud-out:reports/<名>` と書く | 古い結果か無い結果で報告を書く |
| 658 | koushu-handan-dev:163 | pre-push は構文検査だけ | `.githooks/pre-push` は大量削除・split-build check・台詞の二冊・秘密の見張りも回す | 五つを並べる | 止まった訳を思い当たらない |
| 731 | koushu-handan-dev:200 | 雲の声を reports/voice-m4a-out/ から手で移す | `voice-m4a.yml:131-147` の collect が voice/ の下へ移し台帳の欠けを数えて押す | 「手で移さず雲の欠けの数を読む」 | 古い置き場に重ねる（置き場の道そのものは木にまだ在るので機械では「在る」と出る） |
| 837 | mawashi:43 | 超過の知らせとパネルの終わりの刻は同じ物から出る | `watch-notify.ps1:3399-3405` は mikomiAt＋見込み＋止めた分、パネル（panel-core.js:865-870）は curEnd を使う | 二つの出し方の違いを書く | 知らせとパネルの刻の違いを不具合と読む |
| 846 | mawashi:47 | 「その印の待ちは既に済んでいます」と返す | `Close-OpenMark` は定義だけで呼び手が無い。今は frame-work.ps1:217・338 と yoshi-sweep.js が畳む | 今の捌き方に替える | 無い返しを待つ |
| 926 | mawashi:86 | 15 分起こせない時は Esc で一打止めし入れ直す | `kumo-wait.ps1:930-947` は切らない・入れ直さない・5 分おき 3 回数えて知らせる | 今の形に | Esc で手番が切れる前提で動く |
| 930 | mawashi:89 | 見込みは窓が `--mikomi` で書く | `job-sync.js:839-850` は機械が段と実績から出す。窓の数は `--mikomi-why` の時だけ | 書き替える | 「見込み: 不明」で終了 7 |
| 933 | mawashi:90 | 前 5 回に満たない間は鳴らさない・中央値の 2 倍 | `kumo-wait.ps1:193-247` は始まりから 60 分で鳴らす・見込みを書けば書いた刻＋見込み | 書き替える | 鳴る刻を読み違える |
| 991 | mawashi:113 | 戻りの前の余りで棚がひとりでに回る | `shelf-run.js:1-62` は素振りだけ（起こす一手は無い） | 「知らせるだけ・起こしは無い」 | 余りが使われずに残る |
| 1085 | mawashi:145 | 定義が読まれていない時は general-purpose を fable で呼ぶ | `turn-mark.js:228-247` は段の種と model（拾い集め＝sonnet/haiku・ほか＝opus）が無いと断る。fable は通らない | 書き替える | 司令塔の代わりが起こせない |
| 1141 | mawashi:168 | 止まりの分けに「本人の決め」 | `tomari.js:14,20` は枠 881 で外した（`--kind 本人の決め` は断る） | 「本人の手」に | tomari add が断られ控えが残らない |

### 害 小（32 件）
`furui-55.tsv` の害「小」の行。種類ごとの数：雲の結果の置き場（cloud-out）2（240・649）・検査の視野の数 2（238・647）・声の率 48k→24k 2（267・725）・台詞の数（一姫の「ヨシ」6 件→9〜12 件）2（190・602）・check.js ⑨ の範囲（兎は外）1（188）・本体の大きさ（8MB→13.7MB）1（535）・釦の名（連チャン／親流れ→配牌攻守判定）1（632）・兎の票の材料 1（677）・mawashi の範囲（23〜60→1〜63）1（765）・作法61 の ateru（枠 964 で止めた）2（139・1174）・pre-push の注 1（249）・声の置き場 1（273）・橋の手順の細部（frame-in の「橋 以上」・見出しの刻・済んだ札・起こしの間・結びの順・panel-view の欄・十六の組の数・turn-push）8（385・387・388・423・426・434・436・444）・見込みの門と割りの旗 2（1058・1070）・ヨシ待ちの一覧を積む所と落とす所 1（845）・パネルの見込みの字と 16%（仮）2（932・1001）・断りの札の書き方 1（1022）・worktree 1（1077）。

## 3. 機械で見た物（`kikai.tsv`）
- 拾った 590 のうち在る 511。無い 59 の分け：この台の `~/.claude` に無い状態ファイル 43（orders-open.tsv・job-steps.txt・work-note.txt など。動く時に作られる物か一台目だけの物）・koushu-state の main か枝 senko・senko-read に在る 8（`senko/bell.txt` など）・拾い違い 7（橋の節の id・`console.log`・`30-ver.html.part` の一部 など）・この台に無い台本 1（`local-only/hiku/hiku.js`）。
- 今の木で消えた道・名の変わった道：**0**（木に在るはずの道で無い物は無かった）。消えた日を引いたのは置き場 `reports/voice-m4a-out` の中身の消し（`c4c690b2f`・2026-12-25）で、道そのものは今も木に在る。機械は「在る」と言うが、読んで見ると手順が変わっていた（731・273）。名が在るかを見るだけでは古さの半分しか拾えない。
- commit・枝：`stable` は `c53acc71e`（版 1516）を指し、CLAUDE.md:44 と合う。今の ver.txt は 1659。
- proof.mjs check の STALE 1 件（CLAUDE.md:48 `~/.claude/git-heavy.sh` が無い）は拾い違い。台本はこの台に在る。Windows で `~` を家の道に開く所が合っていない。`data-ver`・`PANEL_VER` も「無い」と出たが本体に在る（大きなファイルを読んでいない）。日本語の文の中の名は大半が UNVERIFIED_WITH_REASON（179）だった。

## 4. 決めどうしの食い違い
| どこ | どこ | 食い違い |
|---|---|---|
| CLAUDE.md:35（作法30.5「`~/.claude/orders-open.tsv` が無い所では枠を実装せず遠隔の器と返す」） | 二台目で紙をこなす今の回し方 | この台には orders-open.tsv が無いので、30.5 の字どおりなら二台目は紙を実装できない。二台目の扱いが書いていない（この紙が見つけた分・二人の下請けの判じの外） |
| sozai.md:12 | CLAUDE.md:7-8 守る物 | ファイルを消す決め（329） |
| hashi:40 | CLAUDE.md:6-7・作法50 | ヨシ二つ・ヨシで消す（457・459） |
| hontai.md:14-16 | koushu-handan-dev:119-121 | 作法5 の写しが欠ける（155） |
| mawashi:127 | CLAUDE.md:8 | 断られた時に札の頭で訊く一行の有無（1022） |
| mawashi:143 | mawashi:147・agents/shireitou.md:23 | worktree を使う／使わない（1077） |
| CLAUDE.md:38・mawashi:95 | hook block-wait.js（枠 877） | 3 分／30 秒（83・947） |

## 5. 同じ事を二か所に書いた物（83 組）
| 組 | 数 |
|---|---|
| rules/hontai.md ↔ koushu-handan-dev | 23 |
| rules/sozai.md ↔ koushu-handan-dev | 10 |
| rules/kensa.md ↔ koushu-handan-dev | 8 |
| rules/panel.md ↔ koushu-handan-dev | 7 |
| CLAUDE.md ↔ mawashi | 6 |
| rules/koe.md ↔ koushu-handan-dev | 5 |
| rules/serifu.md ↔ koushu-handan-dev | 4 |
| rules 六本どうし（頭の決まり文句） | 16 |
| CLAUDE.md ↔ hashi | 2 |
| CLAUDE.md ↔ kensa.md・koushu-handan-dev | 各 1 |
rules は skill の写しなので、元だけ直すと写しが古くなる（155・290/715・293/734・267/725・238/647 は二か所とも古い組）。直す時は両方を一度に。

## 6. この台の `~/.claude/CLAUDE.md`
この台には無い（0 行）。行の番号と種類を書く物は無い。

## 守った事
- 決め書き・settings・hook・skill：変えていない（写しだけを読んだ）
- 走らせた元の台本：`proof.mjs check` だけ（写しの上で・`run`・`install` は走らせていない）
- 会話の記録：開いていない
- 下請け：一人目 30 本（sonnet）・二人目 5 本（opus）・元を読む 1 本（sonnet）。どれも読むだけ
