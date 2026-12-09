# 枠 586 の読む調べ：一番上のファイルを指している所（読むだけ・何も動かしていない）

表は reports/w586-refs.tsv（433 行）。先頭 42 行は人が読んで確かめた行、残りは字面照合の自動行（コメントの言及を含む。本体は自動行を外し人の行に置き換えた）。
一番上の一覧は `git ls-files | grep -v /`（33,633）で取った。m4a の内訳（名の頭）：advy 31,474・advx 1,367・advs 126・advc 126・advw 98・adva 81・advd 50・advt 34・advn 14・advh 12・advk 9・adv 1。
「過去の台本・直さない」の個数：tools/w5xx 系 w[0-9]*.js 43 本（うち声や png を字で触るのは 19 本）・scratchpad/ 96 件（うち 15 件が m4a/wav.wav/png を字で含む）・reports/ 1,707 件。

## (a) 要約：声（m4a・wav.wav）の取り口は少数

公開に要る指し先（声の読み手）は 3 か所だけ。
1. koushu-handan.html 4172-4174 行 `advFetchVoice(nm)`：`fetch(nm + '.m4a')`、だめなら `fetch(nm + '.wav.wav')`。相対・直下のみ・voice/ を見ない。助言の声 33,000 本の唯一の取り口。nm の頭は adv-teiseki／adva-／advd-／advs-／advw-wNNN／advc-{人格}-{a|d}-{n|t|d}-{0-2}／advn-{数}／advt-{牌}／advh-{人格}-{a|d}／advk-{人格}／advx-{人格}-…（advx-ga・advx-{人格}-scene-… を含む）／advy-{字の hash}。組む行：3947・3948・3952-3958・4005・4367・4392・4396・3460。
2. koushu-handan.html 2014-2024 行 `_preloadVoices`：attack・defend・yoshi・dame・0・star・hash・1〜13 を、候補 `["", "voice/"] × [".", " ."] × [wav.wav, wav, m4a, mp3]` で順に試す。ここだけは **voice/ も既に探す**。2072 行の保険は直下のみ。4647 行（場面の声 scene-nashi／scene-yakuhai／scene-some-{man,pin,sou}-{6..13}）は `name.wav.wav` と `voice/name.wav.wav` の二つ。
3. reader.html 65・101・131 行：attack.wav.wav・defend.wav.wav と、scene-… の `.wav.wav` を **直下だけ**で取る（HEAD で有無確認）。voice/ は見ない。

声を作る側（直す所が増える）：voice-m4a.yml（sparse `/*.m4a`・`cp collected/*.m4a .`・`git add -- ./*.m4a`・「直下の *.m4a 以外が混じれば押さない」の見張り 126-129 行・voice-used.txt 突き合わせ 139 行）、voice-24k.yml（同型 26・59・68-80 行）、tools/voice-m4a.js（入力は直下の adv*.wav.wav／color-*.wav.wav を readdir）、w502-count.yml・w507-reach.yml の sparse（過去の数え）。
公開の荷：pack-site.js は `rel === name`（直下）の時だけ MANAGED（advy/advx）を voice-used.txt で絞り、直下の *.tsv を外す。walk は何でもコピーするので、**voice/ へ移すと advy/advx の台帳での絞りと 1GB 管理が効かなくなる**。MANAGED の判定と makeManifest／--verify（`path.join(ROOT, x)`）を同時に直す必要あり。
検査：check.js 353-358 は直下と voice/ の両方を孤児検査し、解決の候補も `dirs=["","voice/"]`（本体の advice の声は直下だけなのに check は voice/ も許す食い違い）。scope-pick.js 12-13 行は本体/パネルの回の判定で声は見ない。check.yml の paths-ignore は直下の記録だけ。

png・jpeg：本体 koushu-handan.html は絵を data: で埋め込み（EDA_WHIP・EDA_NAGE・apple-touch-icon）で、直下の png・jpeg を一枚も読まない。直下の png を実際に読むのは panel.html（猫 7 枚＋ヨシ待ちの 2 枚＋icon）と usage-widget.js（猫 4 枚・絶対 URL）だけ。それ以外の png（kishi_*・hoshi_*・usagi_*・genba-cat-160/180/240・cat0-4.png 等の元絵・*_src・yoshi-machi*_src.jpeg・yoshi-machi-240 など）は、焼く道具（cat-*.js・asset-proof.js・char_export.js）か panel-check.js のコメント・字面照合だけが指している。

## (b) 0.wav.wav〜13.wav.wav と IMG_8974.png

- 0〜13.wav.wav は **使われている**：本体 2017 行の names に '0' と 1〜13（`String(i+1)`）があり、`d + n + sep + ext` で組んで取る（直下を先に・無ければ voice/）。数字を押す・枚数を読む時（speakCount・8626-8627 行）に鳴る。ほかに voice-join.js 74 行 `n + '.wav.wav'`（scene-some-… を繋ぐ元・6〜13）と voice-pieces.js 54-56 行（advn- を作る元）が直下から読む。check.js 278-283 行が実在を照合。
- IMG_8974.png は **どこからも指されていない**（本体・panel・reader・直下 js・tools・workflows・phone-gate-kit・受け口。文字列 0 件）。参照ゼロなので、動かしても何も壊れない。
- 他の *.wav.wav：attack・defend＝本体 playVerdict と reader.html（直下）と voice-join.js。yoshi・dame・star・hash＝本体 2017 の names と 8504・8507・8628・8629 行。color-{man,pin,sou}・scene-some-tail＝voice-join.js が scene-some-{色}-{11..13} を作る元で、本体は呼ばない（check.js 288 行は在れば参照済みに数えるだけ）。scene-nashi・scene-yakuhai・scene-some-{man,pin,sou}-{6..13}＝本体 4647 行（直下と voice/）と reader.html（直下）。voice-m4a.yml は adv*・color-* の .wav.wav を m4a 化の入力に取る。

## (c) 本人の受け口 %LOCALAPPDATA%\uxplay-extra（読むだけ・秘密のファイルは開いていない）

- 常用の受け口（phone-gate.js 9 行・mirror-helper.js 8 行・phone-gate-test.js 9 行）は `REPO = 'C:/Users/user/Desktop/mahjong/koushu-handan'` と **道を直書き**。repo の場所は固定の文字列で知る。
- phone-gate.js 50-61 行：`http.createServer` が **repo を丸ごと配る**。要求 `u` を `path.resolve(REPO, u || 'koushu-handan.html')` に写し、拡張子が T（.html/.js/.m4a/.wav/.png/.json/.txt）にあり存在すれば返す。名を決め打ちしない。koushu-handan.html だけ文字を差し替える（ntfy.sh→ntfy.invalid と助言の文を拾う錨）。したがって **本体が voice/xxx.m4a を取りに来れば、REPO/voice/xxx.m4a があればそのまま動く**（mirror-helper.js 16-21 行・phone-gate-test.js 40-41 行も同型）。声の道が変わって壊れるのは、本体の取り口が新しい道を指さなくなった時だけで、受け口の側の行は壊れない。
- 受け口が REPO の声を **じかに開く**のは test-combo.js 24 行だけ：`fs.existsSync(path.join(REPO, n + '.m4a')) || …(REPO, n + '.wav.wav')`。引数に試用の写し dir を取り、`http://127.0.0.1:8741/` へ POST して欠けた声の部品を数える **試し用の道具**（Nov 29 の作成・常用の起動台本 start-phone-gate*.cmd・phone-keeper からは呼ばれていない）。声が voice/ へ移ると、欠けと誤判する（行 24 の二か所を voice/ にも対応させれば直る）。
- phone-gate.js は声の実在を自分では見ず、ページ内の `__ADVLACK`（本体が声を取れなかった名）を読む（152・169・180 行）ので、道が変わっても本体が新しい道で取れていれば問題なし。voice-stream.js は声を自分で作る別物（repo の声を読まない）。
- repo 側の phone-gate-kit/phone-gate.js（配る用の写し）は REPO を持たず、SITE（既定 …github.io/koushu-handan）から `SITE + '/' + 要求の道` を取って data/site-cache に溜める（67-97 行）。名は koushu-handan.html だけ literal。道つきで配っても動く。ただし公開側に voice/ があること。本体の版が変わるとキャッシュを捨てる。

## (d) 一番上に残す（外から決まった道・相対の道で読まれる物）

道を変えると壊れる物：
- ver.txt（本体の更新確認・panel・usage-widget・post-publish.yml・check.yml・stable 枝の raw 取り）、panel-ver.txt（panel の更新確認・state-deploy の配り）
- apple-touch-icon.png・manifest.json・index.html・koushu-handan.html・panel.html・reader.html・panel-core.js（相対 src）
- templates.json（本体が相対 fetch）、phone-gate-kit.zip（説明欄の download リンク）
- panel.html が相対で読む絵：cat0-w〜cat4-w.png・cat-sleep-w.png・genba-cat-80.png・genba-taiki-80.png・yoshi-machi-t-240.png・yoshi-machi2-t-240.png・panel-icon.png（yoshi-cat-icon.png はコメント内の言及だけ）
- usage-widget.js・usage-widget-loader.js・usage.json（iPhone の Scriptable が github.io の直下の絶対 URL で取る）、その絵 cat2-white.png・cat-sleep-white.png・cat4-white.png・genba-cat-80.png
- 記録の名：state.json・notices.json・notices-*.json・board.json・usage.json・pipe-warn.json・ntfy-latest.txt・ntfy-sent.json・status.md・seen.json・estimates.json・latest-name.txt・archive-count.txt・fix-loop.json（check.yml の paths-ignore・state-deploy.yml の paths と、書く側 ~/.claude の押し送りが直下の名で持つ。panel は koushu-state の絶対 URL で読む）
- 検査・雲が名で呼ぶ js：check.js・adv-check.js・check-all.js・panel-check.js・scope-pick.js・cdp-run.js・state-decide.js・orders-count.js・help-count.js・widget-check.js・pack-site.js・neko-*.js・core-*.js 等（workflows の `node 名`）。.githooks/pre-push は直下の *.js を readdir で構文検査するだけで、名は問わない。
- 動かしても壊れる所が無いと分かった物：IMG_8974.png（参照ゼロ）。

## 動かす時に同時に直す所（声を voice/ へ移す場合の一覧）
本体 4173-4174 行と reader.html 65・101・131 行（相対の道を voice/ に）／pack-site.js の MANAGED と rel===name と --verify／voice-m4a.yml・voice-24k.yml の cp・add・見張り・sparse／tools/voice-m4a.js の readdir／check.js 353-358・328・278-283 行／受け口 test-combo.js 24 行（試用）。受け口の常用側（phone-gate.js）は直さずに動く。
