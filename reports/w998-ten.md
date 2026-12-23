# 枠 998：掘り出しの二段目の点（本物の記録だけ）

書いた人：hataraki-1（opus）・2026-12-23。作り値の 1570 件（reports/w997-test/）は使っていない。棚へは移していない・何も消していない・作り始めていない・git の書き込みはしていない。

## 先に：点を置き場へ書けなかった訳
- `node tools/horidashi-okiba.js status` → `{"total": 0, "counts": {}, "hori": null}`。`reports/horidashi/okiba/` がまだ無い（尽きるまで掘る走りが一度も走っていない）。
- `node tools/horidashi-okiba.js ten test-id 50` → `置き場に無い id：test-id`（終わりの番号 1）。置き場に物が無いので、`ten` はどの id にも点を付けられない。
- 置き場の物は雲の horidashi-tsukusu.js だけが書き足す決め（tools/horidashi-okiba.js の頭の注）なので、こちらで置き場の物を作ってはいない。古い置き場（~/.claude/okiba.js）には点を書く口が無く、`mark` は状態を替えるので使っていない。
- 代わりに、下の表に置き場の id（`tools/horidashi-tsukusu.js` の `idOf` で URL から出した物）を付けた。尽きるまで掘る走りで同じ URL が置き場に入れば、`node tools/horidashi-okiba.js ten <id> <点> --wake … --nani … --komari …` でこの表の点をそのまま付けられる。付け直しも同じ口で何度でもできる（前の点は marks.jsonl に残る）。

## 元にした物
- 掘りの記録：`reports/horidashi/` の 7 回（20261217-0555・0603・0615・0657・0659・0706・20261219-1249 の .json と .md）
- 古い置き場：`~/.claude/okiba.json`（30 件・状態と結果つき）
- 今の困り事：`~/.claude/shelf.json`（開いた 13 件：棚 63・84・88・89・91・92・97・100・101・102・121・126・127）、`reports/yarikata.md`、`reports/w990-984.md`・`w992.md`・`w993-972.md`・`w995.md`・`w997.md`
- 前に断った物・使った物：棚の閉じた課題（#72・73・78〜81 は枠 886 で置き場へ移して閉じた・#82 は枠 910 で「もう入っている」で閉じた・#83 は枠 904 で使った）と、古い置き場の状態（外した 6・使った 7・効いた 3・棚へ 14）

### 点の物差し（今の困り事）
- 止まり：毎分の見張りが何度も止まる（棚 126）、雲待ちの番号の異変（棚 102）、待機中の様子見（棚 97）
- 遅れ：枠が一本ずつしか走らない（棚 127）、手元の CPU 2 コアの取り合い（w990）
- 使う量：週の使用量（最新の掘りの軸「使う量」）
- 確かめ：済みの枠が本当に済んでいるか（棚 121）、下請けの調べの検算（棚 84）
- 決めの手入れ：しくじりから決めを足す（棚 88）、CLAUDE.md を軽くする（棚 89）、枠の重なりを台帳に書く（棚 91）
- 前に使った物と同じ働きの物は、残っている新しい所だけで点を付けた。VAIO は Windows 10 なので、Windows で動かない物は下げた。

## 一段目（外した物と訳）
| 回 | 取れた | 新しい | 拾った（一段目を通った） | 外した |
|---|---|---|---|---|
| 1 回目 12-17 05:55 | 149 | 149 | 8 | 141 |
| 2 回目 12-17 06:03 | 189 | 145 | 8 | 137 |
| 3 回目 12-17 06:15 | 185 | 133 | 8 | 125 |
| 4 回目 12-17 06:57 | 195 | 7 | 3 | 4 |
| 4 回目 12-17 06:59 | 195 | 167 | 5 | 162 |
| 6 回目 12-17 07:06 | 85 | 2 | 0 | 2 |
| 7 回目 12-19 12:49 | 259 | 0 | 0 | 0 |
| 計 | 1257 | 603 | 32（同じ URL が 2 件重なり、物は 30） | 571 |

- 外した訳：どの回も「今の困り事の言葉（止まり・遅れ・落ち・異変・使用量・調べ、7 回目は使う量・確かめ）に当たらない」の一つだけ。外した物一件ずつの名は記録に残っていない（.json は picks だけを持ち、7 回目の `dropped` は空）。
- 掘り先ごとの外し：6 回目で Claude Code の版・GitHub の topic 二つ・Zenn・Claude Code のコミットを「二回続けて当たり 0 か取れない」で外した（20261217-0706.md）。
- 重なった 2 件：aiwg（4 回目に二度）と kinkin_ai の note（4 回目に二度）。

## 点と訳（30 件・点の高い順）
id は置き場の id（URL から出した物）。「前」は古い置き場と棚での扱い。

| 順 | 点 | id | 物 | 何の物か | 効く困り事 | 訳 | 前 |
|---|---|---|---|---|---|---|---|
| 1 | 62 | 2df5f623ed50 | evrenjo/kedovi | Claude Code と Codex のチーム開発の決め・フック・引き継ぎの道具（韓国語・npm・Node 20.19 以上） | 遅れ（棚 127）・決めの手入れ（棚 88・89）・止まり | Windows（PowerShell）で動く。権限の問いで止まる下請けをフックが断る、切れた下請けを `kedovi agents watch` が出す、週の使用量から並べる本数とモデルを決める、しくじりの決めを文でなくフックと検査に残す、いつも読む決めは 32KB 以内、と困り事に当たる所が一番多い。枠 928 で札の前の門だけ写した（残りはまだ）。星 0・0.x で若い | 使った（枠 928・一部） |
| 2 | 60 | 8f12195c267a | Zenn「サブエージェント27体の調べものを検算したら…」（まうら） | 27 体の調べを別の検算役が出所を開き直し「合・違・不明」で数えた実測の記事 | 確かめ（棚 121・84） | 下請けの調べを数で確かめる手が、棚 121（済みの裏取り）と棚 84 にそのまま当たる。違いはまとめの所の一般化に出た、という当たり所も役に立つ。検算は 19 枚中 6 枚・検算役も同じモデル、という限りは記事自身が書いている | 棚 #84 へ（開いている） |
| 3 | 58 | 16b1d008f9d7 | headroomlabs-ai/headroom | 道具の出力・ログ・ファイル・履歴をモデルに渡る前に手元で縮める道具（Python・TypeScript・手元の中継・MCP） | 使う量・決めの手入れ（棚 88） | Windows で動き、縮めは手元で済む。四つの場面で入る字を 21〜57% 減らしたと作者が書く（作者の言い分・確かめていない）。`headroom learn` がしくじった会話から直しを CLAUDE.md へ書く所が棚 88 に当たる。caveman・rtk と働きが重なる所は下げた。`headroom wrap claude` は窓の通りを中継に通すので、入れるなら写しで試す形になる | 棚 #76（開いている） |
| 4 | 45 | 4e8ccdd22659 | jaibencata/agentic-harness-dojo | 週ごとに見直すエージェント開発の手引きと、入れられる決め・スキルの一式 | 決めの手入れ（棚 88）・確かめ・遅れ | 壊れた所を決めや検査にする、新しい目での見直し、並べる下請け、と当たる所は多いが、手引きが主で、物は sh で ~/.claude へ入れる形。Windows の記載なし・星 3 | 棚 #112（開いている） |
| 5 | 40 | 3eb178ba4cd7 | affaan-m/ECC | Claude Code ほか向けの下請け 72・スキル 329 の大きな一式 | 使う量・確かめ・決めの手入れ | Windows で入る（install.ps1）。「文脈の窓を絞り、ほかは残す」の考えと、しくじりから覚える instincts が当たる。ただ一式が大きく、今の作法と食い違う所が多いので丸ごとは入れられない。拾うなら一つずつ | 棚 #74（開いている） |
| 6 | 38 | 30af1b748025 | note「Claude Code を毎日自動で動かして分かった、止まる理由と止める仕組み」（Kinkin） | Mac の launchd で毎日回す時の、止まる訳と止める仕組みの記事 | 止まり（棚 126・97） | 「上限で止まった回は失敗にも回数にも数えない」「二回しくじったら止める」「錠」「外との通りの時間切れ（約 21 時間止まった事故）」が、見張りの止まりと待ちの数え方に当たる。無料の所しか読めていない（残り 4406 字は有料・読んでいない）。Mac の話 | 棚 #116（開いている） |
| 7 | 35 | 82d5c4ab5140 | jmagly/aiwg | 文脈のファイル・専門の下請け・スキル・決めを各 AI 道具へ配る枠組み（npm・TypeScript） | 止まり（引き継ぎ・繰り返しの立て直し）・確かめ | `.aiwg/` での引き継ぎ、走らせて確かめる繰り返しが当たる。配る仕組みは今の作法では要らない所が多い。Node 24 以上（下請けの読みでは要約）。Windows の記載なし | 棚 #111（開いている） |
| 8 | 35 | ec964f9e8d69 | songyz-623/24-billys | 道具を専門の人柄の組（下請けごとに文脈を分ける）に変えるスキル（Python 標準だけ・SQLite） | 遅れ（棚 127）・止まり（棚 97） | Windows で動く。下請けへの頼み書きと引き渡し、`billy ui` の様子見が当たる。知らせ（鳴らす所）は無い。人柄の組の形は今の窓と働き手の形と重なる | 棚 #117（開いている） |
| 9 | 33 | 83f6ef958813 | BuildBias/headroom | 並べた下請けが重い組み立てや検査でパソコンを使い切らないよう順に並べる道具 | 遅れ（w990 の CPU の取り合い） | 手元の CPU 2 コアの取り合いで字幕取りが延びた件（w990）にそのまま当たる考え。裏の走りを「止まった・済んだ・見失った」で出す所も棚 97 に近い。ただ macOS だけ（メニューバーの物）なので、入れるなら考えだけ | 棚 #77（開いている） |
| 10 | 32 | 4e857e0061df | tjag01/parallel | 下請けを git の worktree ごとに tmux の一画面で並べる sh の台本 | 遅れ（棚 127）・枠の重なり（棚 91） | ファイルの取り合いの札（file claims）・予算・ntfy の知らせ・本人がよしとした教えを次の起こしに入れる、が当たる。Windows は WSL2 の中だけで、VAIO の今の形には入らない。星 1 | 棚 #120（開いている） |
| 11 | 30 | 5da1c43daf3b | JuliusBrussee/caveman | 答えと道具の出力を短くするスキルと手元の中継 | 使う量・CLAUDE.md を軽く（棚 89） | 枠 902 で取り出して使っている。残る新しい所は `/caveman-compress`（CLAUDE.md を縮める）。匿名の使い方の数が既定で送られる（下請けの読みでは頁の後ろの要約） | 使った（枠 902） |
| 12 | 30 | 040f252a7f41 | shipafk/afk-build | 決めた計画を一切れずつ、検査と見直しと commit で進める寝ている間の走らせ役 | 確かめ（棚 121）・止まり | 「モデルでなく走らせ役が一つずつ確かめる」形と、使用の上限を待って続きから回す所は当たる。Windows と WSL は動かないと明記。星 3 | 棚 #118（開いている） |
| 13 | 28 | c2caad19cca2 | rtk-ai/rtk | 命令の出力を縮めて字を減らす中継（Rust・一つの実行ファイル） | 使う量 | 枠 907 で使った。Windows は winget で入る。Read・Grep・Glob は既定で素通し。前に使った分より新しく足す所は少ない | 使った（枠 907） |
| 14 | 20 | 8412613823fe | aiopshwang/deepdive-skill | 読んだと言った物を引きで確かめさせるスキル | 確かめ | 枠 906 で札の「済み」の前の読み切りに入れて効いた。作者の比べでは字が 79704 から 142436 に増え（倍の手間）、使う量には逆に効く。足す物は少ない | 効いた（枠 906） |
| 15 | 15 | f41dc8f0d0a6 | lcestou/dsh-oh-my-claude | DeepSeek の器の中でログイン済みの Claude Code を `claude -p` で動かす差し込み | 止まり（再開）・異変の知らせ | 再開・下請けの一覧と止め・済みと問いの知らせは当たるが、器が dsh（別の器）で、今の窓の形に入らない | 棚 #113（開いている） |
| 16 | 12 | 60144e50963f | Claude Code v2.1.347 | 公式の版の直し | 止まり | もう入っている（VAIO は 2.1.351 より後）。書き添え：`CLAUDE_CONFIG_DIR` を置くと ~/.claude の決めが読まれなくなる、`Bash(rm *)`・`Bash(sed *)` の許しが xargs に効かなくなる、の二つの変わり目は今の許しの書き方に関わる | 外した（もう入っている） |
| 17 | 12 | 918074b1c471 | monologue.events | 下請けが変えた事（送り・買い・push）を報告させて一覧にする外のサービス | 異変（棚 97） | 外の預け先へ記録を送る形で、秘密を外へ出さない決めと合わない。三つまで無料・後は月 2 ドル（お金に触る）。報告されない操作は出ないので確かめにはならない | 棚 #115（開いている） |
| 18 | 12 | 85002c577228 | skillnest-dev/skill-doctor | スキルが読まれない・発火しない訳を調べて直す道具 | 止まり（間接） | 枠 908 で取り出した。困り事に直には当たらない | 使った（枠 908） |
| 19 | 10 | 00d38490aa38 | Claude Code v2.1.345 | 公式の版の直し | 止まり・遅れ | もう入っている。Windows で眠りから覚めた時の下請けの落ち・日本語の出力の化けの直しを含む | 外した（もう入っている） |
| 20 | 10 | ac15a93ce72d | Claude Code v2.1.346 | 公式の版の直し | 止まり・確かめ | もう入っている。Monitor を始めた下請けが結果無しで終わる直しは枠 964 前に当てた | 外した（もう入っている） |
| 21 | 10 | 2cb9d8f8e68f | NHTanvir/visual-website-diff | 頁の二つの版の違う字を色で出す道具 | 確かめ（見た目） | 枠 905 で tools/panel-diff.js に入れて効いた。足す物は無い | 効いた（枠 905） |
| 22 | 10 | cee2e003704f | note「Claude資格で学ぶセッション再開系の問題…」 | 再開・新規・分岐の使い分けの記事 | 止まり（再開） | 枠 904 で resume-note.js（引き継ぐ・変わった・捨てる）に入れて効いた。足す物は無い | 効いた（枠 904） |
| 23 | 10 | c9fe5890d8dc | cocoindex-io/cocomem | 下請けの会話の記録を引けるようにする道具 | 調べ | 枠 909 で考えを取り出した（omoide.js）。Windows には「まだ」と明記 | 使った（枠 909） |
| 24 | 8 | 0cc9ea1b9da3 | Claude Code v2.1.341 | 公式の版の直し | 止まり | もう入っている（枠 910 で確かめた） | 外した（もう入っている） |
| 25 | 8 | 03b2a3e6a234 | Claude Code v2.1.340 | 公式の版の直し | 止まり | もう入っている（枠 910 で確かめた） | 外した（もう入っている） |
| 26 | 8 | 2b4efc11ad95 | ashalzaryab/website-factory | 聞き取りから店の頁を作って出す差し込み | 確かめ（弱い） | 五つの見直し役の考えはあるが、物は頁作りで困り事から遠い。macOS か Linux だけ | 棚 #119（開いている） |
| 27 | 5 | 958481fbbff0 | Claude Code v2.1.339 | 公式の版の直し | 落ち | もう入っている。止まりの直しは無い | 外した（もう入っている） |
| 28 | 5 | edbe26b55420 | tokenbuild（lidarstore） | 使う量を減らす道具（と書かれていた） | 使う量 | 今は頁が 404 で読めない。枠 931 で取り出した | 使った（枠 931） |
| 29 | 3 | 98abeff5bd2e | career-ops-hq/career-ops | 仕事探しのエージェント | 無し | 物が仕事探しで、困り事に当たる所が無い。掘りの「search」の言葉に引っかかっただけ | 棚 #75（開いている） |
| 30 | 0 | 7bd8afaa51a9 | hardikrana111h-spec/trade-stories-dsl | 売買の決めを書く道具と称する物 | 無し | 中身の導線が github.io からの Windows の実行ファイルの落とし。説明と関わらない起動の手当て・暗号資産の投げ銭・星 111 で fork 0。悪い物を落とさせる疑いがある（下請けの読み・配る物は開いていない）。落とさない | 棚 #114（開いている） |

## 上に入った 10 件
1. 62 evrenjo/kedovi：Windows で動く、決めとフックと引き継ぎの道具。効く困り事＝枠が一本ずつ（棚 127）・しくじりから決め（棚 88）・CLAUDE.md を軽く（棚 89）
2. 60 Zenn「サブエージェント27体の調べものを検算したら…」：下請けの調べを合・違・不明で数える検算。効く困り事＝済みの裏取り（棚 121）・棚 84
3. 58 headroomlabs-ai/headroom：道具の出力を手元で縮める。効く困り事＝使う量・しくじりから決め（棚 88）
4. 45 jaibencata/agentic-harness-dojo：週ごとに見直す手引きと決めの一式。効く困り事＝しくじりから決め（棚 88）・確かめ
5. 40 affaan-m/ECC：下請けとスキルの大きな一式。効く困り事＝使う量・確かめ（拾うなら一つずつ）
6. 38 note「止まる理由と止める仕組み」：上限で止まった回を数えない・二回で止める・錠。効く困り事＝見張りの止まり（棚 126・97）
7. 35 jmagly/aiwg：文脈と手順を配る枠組み。効く困り事＝止まり（引き継ぎ）・確かめ
8. 35 songyz-623/24-billys：下請けごとに文脈を分ける組。効く困り事＝枠が一本ずつ（棚 127）
9. 33 BuildBias/headroom：重い走りを順に並べてパソコンを使い切らせない（macOS だけ・考えだけ）。効く困り事＝手元の CPU の取り合い（w990）
10. 32 tjag01/parallel：worktree ごとに並べる台本（WSL2 だけ）。効く困り事＝枠が一本ずつ（棚 127）・枠の重なり（棚 91）

上の 10 件は、2 番（棚 #84）・3 番（棚 #76）ほか全部が、もう棚に「案」として立っている（棚 #74〜77・#84・#111〜120）。棚へ移す口（`tana`）は使っていない。

## 読んだ証（物ごとに中身からの引き一行）
読み：web-fetch の下請け 3 本（sonnet）が 2026-12-23 に頁を開いた。引きは頁の字をそのまま写した物。

| 物 | 引き | 読めた所 |
|---|---|---|
| kedovi | "사고에서 배운 규칙은 문장보다 훅·pre-commit·검사 도구로 남긴다." | 全部 |
| Zenn まうら | "だから村雨は、検算役を別に立て、「合・違・不明」を数えさせてから調べものを使います。" | 全部 |
| headroomlabs-ai/headroom | "Compression runs on your machine; no prompt or file content is sent anywhere to be compressed." | 全部 |
| agentic-harness-dojo | "Stay ahead in agentic coding without chasing. Spend your time shipping." | 全部 |
| ECC | "Optimize the context window. Persist everything else." | 頭の 4 万字（終わりの 4507 字は読んでいない） |
| note kinkin_ai | "上限で止まった回は、失敗にも1日の回数にも数えない。" | 無料の所だけ（残り 4406 字は有料・読んでいない） |
| aiwg | "Reusable project context and specialist workflows for the AI tools you already use." | 頭と中（中ほどは要約・終わりの約 2.1 万字は読んでいない） |
| 24-billys | "Pure Python 3.9+ stdlib + one `.db` file." | 全部 |
| BuildBias/headroom | "Run as much as your Mac can handle." | 全部 |
| tjag01/parallel | "One bash script (`cc-parallel`), tmux and git. No daemon, no account, no network calls of its own." | 52660 字中 39957 字（残りは要約） |
| caveman | "Caveman make your AI agent say less and read less. Code stay exact. Brain still big." | 頭（後ろは要約） |
| afk-build | "The runner, not the model, checks every change" | 全部 |
| rtk | "The cost reduction engine for AI coding agents." | 全部 |
| deepdive-skill | "It made the answer checkable, and it cost about twice the time." | 全部 |
| dsh-oh-my-claude | "Every request drives `claude -p` with stream-json in and out" | 頭（後ろは要約） |
| v2.1.347 | "Fixed typing freezing for seconds when a hook's `watchPaths` names a huge folder" | 全部 |
| monologue.events | "Your agents report what they changed." | 表の頁と料金の頁 |
| skill-doctor | "Most skill failures are silent." | 全部 |
| v2.1.345 | "Fixed long background sessions stalling on the first turn after a restart" | 全部 |
| v2.1.346 | "Fixed subagents ending early, without a result, after they start a Monitor" | 全部 |
| visual-website-diff | "No packages, no build step, no account: the scripts use only the Python standard library" | 全部 |
| note skill_notes | "再開は昨日の会話を開くこと。変わった所は、開いたあとに伝えること。" | 全部 |
| cocomem | "Not yet: Windows, GitHub Copilot, the Cursor CLI." | 全部 |
| v2.1.341 | "Fixed finished subagents not getting your messages after you move a session to the background" | 全部 |
| v2.1.340 | "Fixed Claude Code hanging when git doesn't respond, such as when you quit, resume a session or use a worktree" | 全部 |
| website-factory | "Five independent reviewer agents check the work with fresh eyes" | 全部 |
| v2.1.339 | "Fixed Edit rewriting every line ending in files that mix CRLF and LF" | 全部 |
| tokenbuild | （引き無し：頁が HTTP 404 Not Found） | 読めない |
| career-ops | "740 listings evaluated. 68 applied. 12 interviews. 1 offer." | 頭（仕組みは要約） |
| trade-stories-dsl | "To define a trading setup precisely, a trader writes each rule as a keyword clause in the Trade Stories DSL." | 全部（配る物は開いていない） |

## 限り
- 数や効き目（縮める率・字の数）は作者の言い分で、こちらでは確かめていない。
- 引きは下請けが頁から写した物を窓が受け取った物で、窓が頁を自分で開き直してはいない。
- 置き場（reports/horidashi/okiba/）が空なので、点は `ten` で付けていない。この表の点が二段目の今の点。尽きるまで掘る走りの後に、同じ id へ `ten` で付ける。
