# 耳打ちの入れ方（枠 1813 段 7・案は一つ）

行の番号は部品（`parts/koushu-handan/*.part`）。html の番号は 40 なら +2158、90 なら +12668（bamen-yomi.md の頭）。

## 選んだ形：adviceFor の入口で横取りする一本の旗（ADV_W477_ON と同じ作り）

- `const ADV_MIMI_ON = false;` を一本足し、true の時だけ adviceFor（40:2592）の頭で六場面の手を見分け、当たれば耳打ちの一文を `{key, text, audio, scene}` の同じ形で返す。外れ（none）の手と、旗が false の時は、今の道（書いた文の道 40:2598〜・部品の道 40:2606〜）を一字も変えずに通る。
- 今の部品・書いた文の表・旧の道は**消さない**（ADV_W477 の表・advWLines・advLines・ADV_TEXT はそのまま）。旗を false に戻せば、今日の助言に全部戻る（入口の if 一つが飛ばされるだけ）。
- 画面の字と声は、返す物の text と audio を**同じ字の片から作る**（advWSegs 40:2435 と同じ切り方：書いた片＝`advDialVoice(片)`＝advy-<8桁>、牌＝advt-<符号>、数＝advn-<数>）。字はそのまま 90:2251 の `.scene-line`、声は 90:2007 の `playAdvice` へ流れるので、90 は触らない。

## 触る所（行の番号つき）

| # | ファイル:行 | 何をする |
|---|---|---|
| 1 | `parts/koushu-handan/40-advice-text.js.part:2395-2397` の後ろ | `const ADV_MIMI_ON = false;`（旗・一本）。`ADV_W477_ON = true;` の行は字を変えない（下の検査が字面で探す） |
| 2 | `40-advice-text.js.part:82`（`const ADV_W477 = …` の一行）の次 | `  const ADV_MIMI = {方言:{人格:{場面:[文]}}};` を一行で足す。**行頭を `  const ADV_W477 = ` にしない**（tools の字面探しと混ざる） |
| 3 | `40-advice-text.js.part:2591`（advWVariants の終わり）と 2592（adviceFor）の間 | 新しい関数 `advMimiScene(a, tiles, attack)`（bamen-kazoe.js の classify と同じ式：カ→国士・役満・advWScene→ア/イ/ウ、守り 九種・悪い配牌→エ→オ）と `advMimi(a, tiles, attack, tone, sc)`（字・声の並び・key を組む） |
| 4 | `40-advice-text.js.part:2594-2595`（`const tone = advTone();`／`const sc = …` の後） | `if(ADV_MIMI_ON){ const mm = advMimi(a, tiles, attack, tone, sc); if(mm) return mm; }`。key は今と同じ（`sc ? sc.key : advSpeaker(...)`）にして金の縁（90:2223）を変えない。`window._advCtx = {mimi:true, …}` を置く。**`  function adviceFor(a, tiles, attack){` の行は字を変えない** |
| 5 | `40-advice-text.js.part:2092-2100`（advRefresh） | 2096 の `const c = window._advCtx;` の後に `if(c && c.mimi){ … sayHTML(c.vkey, advMimi(...).text) …; return; }`。無いと人格の釦で今の長い文に戻ってしまう |
| 6 | `koushu-handan.html` | 手で直さない。部品を直して `node tools/split-build.js build koushu-handan`（.githooks/pre-commit:44-61 が組みと突き合わせをする） |
| 7 | 声の台本（新しいファイル。例 `voice-advice-mimi.js`） | ADV_MIMI の全文を advWSegs と同じに切った片の名（advy-）と読み（voice-advice-persona.js の say()）を出す。check.js の声の在り処（下の 318-344）に足す |

触らない：90-misdiag-ledger-settings.js.part（2003 の呼び出し・2007 の声・2251 の字はそのまま流れる）、40:87-1722（ADV_TONE_BEGIN〜END＝advice-tone-core.js の写し）、40:81（ADV_TEXT の一行）。

## 声と字を同じにする決め
- 声の片が一本でも無いと playAdvice（40:2638〜2660）は fb へ落ちるか判定の一言だけになり、字と声がずれる。**ADV_MIMI_ON を true にするのは、耳打ちの声が全部そろって check.js の声の在り処の段（318-344）が通ってから**。それまでは false のまま（字も声も今日のまま）。
- 旗を二本（字だけ・声だけ）にはしない（字と声がずれる形を作らない）。

## 見張っている検査（その行を読む物）

| 検査 | 行 | 見ている物 | 耳打ちで気を付ける事 |
|---|---|---|---|
| check.js | 292-298 | 本体の `const ADV_TEXT = {…};` の一行 ＝ voice-advice-catalog.js | ADV_TEXT に部品を足さない（足すなら台帳も） |
| check.js | 299-304 | ADV_TONE_BEGIN〜END ＝ advice-tone-core.js の一字違わぬ写し | 新しい物は 40:1722 より後（包みの内側）に置く |
| check.js | 318-329・342-344 | 助言の声の名（台帳＋advn＋voice-advice-dial.js の advy-）が実ファイルに在る | 耳打ちの声を足すとここで「無い」が NG になる。声が出来てから足す |
| check.js | 332-341 | 使う声が voice-used.txt（公開の荷）に在る | 耳打ちの声も台帳へ |
| check.js | 363-364 | 台本に無い advy- は「引退」として残す | 耳打ちの advy- を台本に載せないと孤児／引退に数えられる |
| check.js | 2079 | 画面の `.tone-angle:not(.scene-line)` | scene-line は外して見ているので、耳打ちの字はここに掛からない |
| tools/advice-sample.js | 51・94・117〜 | `adviceFor` の字を見本にし篩う（配っていない牌の名・語尾の二文続き・切れ文）。差し込み口 `window.shuffleHand = shuffleHand;`（50:310） | 旗 true で見本の文が変わり advice-diff.md に出る。耳打ちの {cut}/{keep} は手に在る牌だけ |
| tools/w507-reach.js | 80 | 本体に `const ADV_W477_ON = true;` の字がある事 | その行を変えない |
| scratchpad/jobs/w493-voice-reach.js | 76 | 同上 | 同上 |
| tools/w500-count.js | 6・10 | `  function adviceFor(` で始まる行を探し、advCompose・advWLines・ADV_W477 などを取り出す | adviceFor の頭の行を変えない |
| tools/w507-enumh.js | 7 | 同上 | 同上 |
| tools/w477-build-table.js | 74・84 | `  const ADV_W477 = ` で始まる行を作り替える | ADV_MIMI を別の行にする |
| tools/w706-kazoe-lib.js | 14-17 ／ tools/w504-fix.js:53 ／ tools/w706-kazoe-fix.js:271 | `const ADV_W477 = ` の字面で表を読む | 同上 |
| tools/advice-kotoba-count.js | 18-19 | ADV_TONE_BEGIN〜END と ADV_TEXT の行 | 触らない |
| advice-talk-sim.js・advice-chara-audit.js・advice-441.js・voice-advice-dial.js | （全体） | advice-tone-core.js の部品の道だけ（書いた文の道も耳打ちも見ない） | 耳打ちの篩は別に要る（例 node で ADV_MIMI を読み、人物から外れた言葉・語尾三回・配っていない牌を見る） |
| core-probe.js | 24-27 | `  function analyze() {` の行 | 触らない |
| .githooks/pre-commit | 44-61 | 部品 ↔ 一枚（split-build absorb／build／check） | 部品と html を揃えて入れる |
| .githooks/pre-push | 53-77 | 本体の `<script>` と直下の .js の構文（node --check） | 構文だけ |
| adv-check.js | — | 探偵編の回帰だけ（助言は見ない） | 関係なし |
| check-all.js | 54-55 | check.js と adv-check.js を回すだけ | 上の check.js の行に同じ |
