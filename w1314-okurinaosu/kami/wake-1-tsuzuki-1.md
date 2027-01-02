# 紙 w1314-okurinaosu の分け 1 の続き 1：直した push-mine.ps1 を写しの早回しで確かめて、直す前と後の数を出す（枠 1314）

元の紙：kami/wake-1.md（元の元は shigoto/w1314-okurinaosu.md。見・終・後・無駄・守る事はそのまま）
前の手（hataraki-1・30分で分けた）が済ませた所：
- 訳を記録で見た：
  - 送るのが断られた訳：push-mine.ps1 の Restore-Dirty が、取り込み（rebase --autostash）の前に控えた作りかけ（state.json・ntfy-latest.txt）の字と後の字を比べ、常駐が取り込みの間に書き換えただけでも「作りかけのファイルの字が取り込みで変わった」で 8 を返していた（koushu-state c1b93d63b の last-reply.txt 12:09）。取り込みの間は handle64 の掴み見だけで一回 17.6 秒かかり（手元で測った）、常駐の state.json は 1 時間に 75 回（koushu-state の記録 12:00〜13:00）なので、よく重なる。
  - 12:50 の「rebase が途中のまま」の訳：push-mine ではなく、窓が自分で打った rebase（~/.claude/git-heavy-run/20270102-124338-11928・-q なし）が tools/tameshi1312-neko.js と w1312-neko/kekka-wake2.md の add/add でぶつかり、abort せずに残った（12:57 と 13:00 の rebase --continue で閉じた）。push-mine なら同じファイルは 7 で取り込まずに止まる。
  - 列の済みの印が無い訳：窓が sumi を打つのは押しが 0 で返った時だけで、押しが 8 で落ちて後で送れた紙（枠 1311 の w1311-kazoenai-ire-wake-2.md・f6ec74c7b8・12:27 に main に入った）は、今も kamiSumi に無く hashiru に ichidai が残る（nidaime:narabi/narabi.json）。錠ア（jou-a.json）は一度も止めていない＝断られたのではなく打たれていない。
- 直した（~/.claude/push-mine.ps1・直す前の写しは ~/.claude/push-mine.ps1.w1314-mae・PowerShell の構文の確かめ 0 件・頭の BOM はそのまま）：
  1. Restore-Dirty：先に入った commit が触っていないファイルの字が変わった時は「取り込みの間に別の手が書き換えた」として今の字のまま進む（Bad にしない）。
  2. Repair-Autostash（新しい関数）：autostash が戻せずに stash に残った時、今も書き換わっているファイルは今の字のまま、ほかは stash の字へ戻して（checkout stash@{0} -- と reset -q --）進む。stash は消さない。ぶつかり（U）がある・数が合わない時は今まで通り 8。
  3. 取り込みが「cannot rebase: You have unstaged changes」で落ちた時（autostash を作った後に常駐が書き換えた）：abort と 2 で戻してから取り込み直す（押し直しの数に数える）。CONFLICT の時は今まで通り 8。
  4. Set-PushedSumi（新しい関数）：送れたら、送った commit（HEAD --not --remotes）の題の「紙 wNNNN-…」（「途中」の無い題だけ）で、その枠の x.kami に在り済んでいない紙を kakari.js の jouA と sumi で済みにする（自分の紙でなければ sumi が断る）。
- 試しの台 w1314-okurinaosu/tameshi/tameshi1314.js（setup・run・kazoe）を書いた。写しは %TEMP%/w1314-tameshi3/{mae,ato}（setup 済み・回りはまだ 0）。handle64 の作り値は %TEMP%/w1314-tameshi3/la（true.exe の写し・TAMESHI_LA で渡す）。

- 止まった所（14:23 ごろ）：写しの「ほかの枠」の押しを bash から `git -C <写し>/hoka push -q origin HEAD:main` で打ったら、見張りに「弾きました（錠オ：push-mine.ps1 を通らない git push）。枠 1168：…押すのは powershell -NoProfile -ExecutionPolicy Bypass -File ~/.claude/push-mine.ps1 -Repo <倉の道> だけ。止められたら別の書き方で同じ事をせず…」と断られた。tameshi1314.js の setup・hokaOsu・押しの最中の子も node の中から git push を打つ形なので、同じ事になるため走らせていない。写しの「ほかの枠」の押しをどう回すか（push-mine.ps1 を写しの倉へ向けて通すか・雲で回すか）は窓が決める。
- 測れた所：先を越されない一回の押しは写しで 3.5 秒（14:22:35→14:22:38.5）。ato の一回り目は三回の取り込み（14:19:50・14:19:58・14:20:22・どれも Applied autostash）の後に送れていた（origin/main＝93eb9ad）が、45 秒の切れで push-mine が止まり、済みの印までは届かなかった（写しの列の 2001 は hashiru のまま）。

## する事
1. 写しで ato の一回り（node tameshi1314.js run <root>/ato 1 1・TAMESHI_LA=<root>/la）が 45 秒の中で返らない訳を見る（14:19:50・14:19:58・14:20:22 に git-heavy が三回走った＝取り込み直しの輪が長い。%TEMP%/w1314-tameshi3/ato/run の記録）。直すのが push-mine.ps1 の側なら直し、構文を確かめる。
2. 早回しを mae と ato の両方で 12 回り（一回り＝10 分・30 分＝3・1 時間＝6・2 時間＝12）回し、kazoe <root> 3／6／12 で「断られた押しの数・済みの印の無い済んだ紙・済んでから印までの分・押されずに残った commit・rebase の途中・stash の数・origin に入った紙とほかの枠の数」を同じ数え方で出す。一手は 60 秒に収まるよう回りを分けて呼ぶ。全部で 3 分を超えそうなら雲へ回すかを窓に返す（この試しは Windows の PowerShell と git-heavy.sh が要る）。
3. 数を w1314-okurinaosu/tameshi/kekka-wake1.md に書く（直す前と後を同じ数え方で）。

## 触る物
- `~/.claude/push-mine.ps1`（この台の押しの台本。同じファイルを触る手はこの一枚だけ）と写し `push-mine.ps1.w1314-mae`（写しは触らない）
- koushu-handan の `w1314-okurinaosu/tameshi/` の下と %TEMP%
- 列に済みの印を付ける所が push-mine.ps1 の外（kakari.js など）に要るなら、その分は触らずに返りに書く（分け 2 と重ねない）

## 本人の言葉
- 「頼むからさ、」「いや、こういうのやめてほしいんだよ。」（1-2 12:53・声）
- 「ふんふましで。」（＝ニンニクマシ・1-2 12:57）
- 決め：「余計なもん足すなよ」
- 決：「測らないとダメだ」

## 守る事
settings・hook・許し・門・署名・stable タグに触らない。秘密の字の検査と pre-push の検査は緩めない。--no-verify・--force・reset --hard は使わない。ファイルを消さない。二台で同じファイルを同時に触らない。sleep で待たない（見張りが弾く）。
