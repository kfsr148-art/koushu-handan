# 紙 2045：二代目に残っている、本人の言っていない条件を消す（w2045-kesu）

本人（1-1 02:20〜02:35）：「仕組み上問題なければ消していっちゃって。」「他のやつは徹底して消せよな。」／条件：仕組みが壊れる物と、許し・お金・消し方・安定版に関わる物は残す。

## 入れ方（本人の貼る一行）
- `ichigyou.txt` の一行を二代目の PowerShell に貼る。`ireru.ps1`（SHA256 `5a202ad8…`）を main から取り、六本それぞれの SHA256 を合わせてから入れる。
- 今の字が紙 2045 で読んだ字（MAE）か、もう入った字（ATO）でなければ何も変えない（終わり 4）。新しい字が違えば何も変えない（終わり 5）。
- 前の字は `~/.claude/w2045-kesu/mae/<名>.<刻>` に残す。戻す時は `-Modosu`。再起動・設定・hook・予定表・Defender・鍵には触らない。

## 消した物（一つ一行）
- mimawari-w953.js:219｜理由が「再起動の帯」なら見送る一行（帯は紙 1983 で外れ、門はもうその字を返さない）
- push-plan.ps1:112-115｜PUSH_GATE_NOBAND の中身の無い刻の帯の塊
- tsumari-ban.js:335-336｜動いている窓に Esc を送る枝（`false &&` で効いていなかった）
- tsumari-ban.js:339｜その Esc の後に next を送る一行（Esc の枝からしか通らない）
- heavy-beat.ps1:34・80-87｜重い帯で生存を見送る門と `$EVERY_SEC=0`（一度も通らない）
- nidaime-jibun-saiki.ps1:276｜iki.json が 60 分より古ければ待ちの紙を数えない条件（紙 2041 の表「無し→誤って止まっとるかも」。再起動の決めには入っていない：w2025 の「work left is not a condition any more」）
- after-reboot.ps1:75-83｜ログオンの回は直前の落としが 60 分以内の時だけ点検する門（紙 2041 の表「無し→ふつうのログオンでも札が出る」）
- after-reboot.ps1:198-213｜静かな帯の間は欠けを出さず数える門（紙 2041 の表「無し→再起動の帯の間に知らせが鳴る」・毎日の再起動は 12-28 に無効）

## 消せなかった物
- local-run.ps1:10-11｜「05:30 の再起動の前は始めない」門（reboot-soon.js は紙 1983 から何時でも '' を返すので今は効いていない）。写しを取る命令を見張り（block-wait.js）が名前で「kumo-set 無しの手元の待ち」と読んで三回止めたので、手を付けていない。

## 残した物（一つ一行・訳）
訳の印：固＝消すと固まる・二重＝二重に走る／二台が同じ物を取る・再＝再起動が続く・消＝書きかけや返りが消える・守＝許し・見張り（hook・門・署名）・鍵・お金（使用量）・消さない・stable・言＝本人の言葉が在る・壊＝仕組みが壊れる（GitHub の回数切れで列が読めない・メモリ・物差しが無くなる）

### 二代目の回し手
- nidaime-shigoto:204｜作業場の無い道で走らない｜消（本体の木を汚す）
- nidaime-shigoto:242,305,343｜90 秒で切る｜固
- nidaime-shigoto:251｜触・続の紙｜二重
- nidaime-shigoto:258-266｜最優先の旗｜言（12-28・12-29 最優先）
- nidaime-shigoto:269-282｜相手の印・済み・メモリ・一代目だけ・手待ち・最後｜言（kakari の本人の四つの決まり）
- nidaime-shigoto:298,335,353-360｜印が分からなければ取らない｜二重
- nidaime-shigoto:429,449｜押していない commit は済みにしない｜消
- nidaime-shigoto:476,499,520｜45 秒・30 秒で切る｜固（切りを外すと終わりの無い待ちになる）
- nidaime-shigoto:648｜役と台が合わなければ走らない｜守
- nidaime-shigoto:669,722｜70 分で claude を終える｜固
- nidaime-shigoto:756,764,2104-2115,2348-2362｜使用上限・通信の落ち｜守（使用量）
- nidaime-shigoto:1027,1033-1066｜dns・tcp・gh を切る｜固
- nidaime-shigoto:1170-1183｜PUT の取り直し｜二重
- nidaime-shigoto:1201,1210｜新しくなければ送らない｜壊（GitHub の回数）
- nidaime-shigoto:1215,1240｜働き手は生存を送らない｜二重（書き込みがぶつかる）
- nidaime-shigoto:1287,1527,1557-1580,1722｜読み直しの間｜壊（GitHub の回数）
- nidaime-shigoto:1356,1744｜起こした後 60 秒｜固（メモリ）・言（12 人・落ちたら減らす）
- nidaime-shigoto:1406-1456｜閉じない物｜守
- nidaime-shigoto:1321,1466-1467,1815-1818,1950-1954,1990-2001｜メモリの待ち｜言
- nidaime-shigoto:1514,1704,1714,1739-1743,1776-1791｜1〜12 人・倒れたら減らす・空き 1.5GB｜言（12-29・12-30）
- nidaime-shigoto:1590,1841-1864｜slot と回の錠｜二重
- nidaime-shigoto:1608-1610,1945-1949｜済み・走り中は取らない｜二重
- nidaime-shigoto:1622,1643｜中間の札｜二重
- nidaime-shigoto:1666,1917｜待ちが無ければ起こさない｜守（使用量）
- nidaime-shigoto:1667,1750,1920｜休みの札｜言（12-29 休みの釦）
- nidaime-shigoto:1681｜生存 300 秒｜言
- nidaime-shigoto:1702,1709,1738｜limit の後は起こさない｜守（使用量）
- nidaime-shigoto:1892-1903｜一覧が読めなければ控え｜二重
- nidaime-shigoto:1933,2065-2068｜汚れた作業場｜守
- nidaime-shigoto:1957-1973｜2 回返り無しは ochita｜守（使用量）
- nidaime-shigoto:2014,2277｜残り時間・240 秒前に切る｜消
- nidaime-shigoto:1937,2040,2058｜取り合い 6 回｜固
- nidaime-shigoto:2088-2098｜job のファイルを握っていれば待つ｜消
- nidaime-shigoto:2179-2182｜禁句（今は無効）｜守
- nidaime-shigoto:2241｜MCP は頭に指定のある紙だけ｜言（紙 1863「使わない道具の説明を読ませない」）
- nidaime-shigoto:936-941,2285-2300｜push 中は切らない・2 倍で切る｜守・固
- nidaime-shigoto:2319-2340｜時間切れは 1 回だけ取り直す｜消（半端な返りが答えになる）
- nidaime-jibun-saiki:97-351（読み書きが落ちた時）｜守
- nidaime-jibun-saiki:143-207,176-186,249,306-327｜kita・死んだ紙｜再
- nidaime-jibun-saiki:290,333,358｜休みの間｜言（休みの釦）
- nidaime-jibun-saiki:332-337｜止まっとるかもは 1 通｜壊（毎分送ると ntfy の一日の上限で送りが断られる）
- nidaime-jibun-saiki:343｜30 分｜言
- nidaime-jibun-saiki:345｜再起動の後は次の紙まで｜言（12-31 22:08）
- nidaime-jibun-saiki:354-357｜shutdown が落ちたら印を戻す｜再
- nidaime-iki:308-310,562・527-560｜切り・数えの間｜固
- nidaime-mihari-okuri:42-53｜守（鍵）／76,96,125｜固
- kakari 全部（75,157-166,185-186,216-237,300-359,377-418,457-511,528-529,628-636,697）｜固・二重・言・守
- push-mine 全部（26,33-41,72-75,136-254）｜守（門）・言
- secret-gate・sagyouba・kami-in・kami-matsu・jou・kensan｜守・二重・固

### hook（settings.json と hooks-w1166・hooks-w1811・itsutsu・claude-loop・loop-guard・pick-resume・claude-update）
- 全部残した｜守（見張り・hook。紙の「守る事」と、この紙の決まり「hook を変えない」）
- turn-mark.js:190 の reboot-soon の門も hook の中なので残した（reboot-soon.js は何時でも '' を返すので今は効いていない）

### 予定表のほかの台本
- mimawari-w953:43,211-215・85-86｜言（待機中だけ 1 時間ごと）
- mimawari-w953:87-94｜言（「待機中」の中身）
- mimawari-w953:103-144,173-186,221・40,161,55,208,225-232｜壊（ずれの物差しと 1 日 3 回の起こし＝使用量）
- after-reboot:97-112｜壊（前回 1 を数えると永久に直らない）
- after-reboot:51,135・55,169,179｜壊・言
- home-backup-check:24,36,39｜壊（この機械は押さないので 2 日の物差しが無いと毎日欠けになる）
- jam-watch:33-37,46-47,81-84,135・71-75,87｜守（動いている見張りを落とさない）・固
- jam-watch:104-126｜壊（撮りためで置き場が埋まる）
- tsumari-ban:48｜二重／113-131,458｜守（使用量）／118｜守（打ちかけ）／160-173,235-244・313-340・347-421｜壊（終わった枠や鈴の直後を詰まりと見て窓に next を打つ＝作業中の窓に字が入る）／434,441・458-460・484｜言
- shirushi-naoshi:74-82,96-104｜二重・守（印を壊さない）
- osk-at-logon:12-60｜壊（立ち上がり前に出すと出ない）
- revive-claude 全部｜守・二重
- ledger-close・send-text｜守
- window-unstick:29,101-102,18,69-71,83-100｜言／56-68,73-76,87｜消（作業中の窓に字を打つ）
- yt-shinchaku・yt-sagasu・yt-fetch・yt-yoten｜守（使用量・鍵・お金）・固・二重（知らせは二代目では ntfy-say が 21 行で終わる）
- ochita:7-32｜言

### 知らせの見張り
- heavy-gate:27,57,81-122｜固
- heavy-beat:21（1000 行で刈る）｜固（帳面が太ると巡回が固まった・heavy-beat の注 9-14）
- heavy-off・quiet-band・ntfy-budget｜二代目では呼び手（watch-notify）が 21 行で終わる。手を付けていない（下の残り）

## 残り（この紙で手を付けていない物）
1. local-run.ps1:10-11 の門（見張りに止められた・本人に頼む一行は返りの頭）
2. 【二代目では動かない】と付いた物（watch-notify.ps1 の約 60 件・inbox-watch.ps1 の約 35 件・ntfy-say・push-plan の残り・home-backup・git-push・idle-wake・daily-reboot・reboot-hold・pipe-check・yt-list・ledger-pickup ほか）。この機械では走らないので、消しても今は形が変わらない。見張り（知らせ）の物は残す側。
3. 一代目の写し（w1988-ichi ほか）は一代目の物なので触っていない。

## 試し（tameshi/）
- hayamawashi-2045.ps1：写しの家で 0〜120 分を早回し（30 分・1 時間・2 時間）。前の字（mae）と新しい字（ato）で N120・K120・Y120・P120 とも再起動 1 回・30 分目（kekka-hayamawashi-2045-mae.tsv・-ato.tsv）。K120 は新しい字だけ saiki の行に「matsu 3」が出る（消した条件が効いている印）。
- doji-2045.ps1：12 人同時を二回（kekka-doji-2045.tsv）。二回とも ok・印 12 壊れ 0・同時の再起動 0。
- ireru-tameshi.ps1：入れる／もう一度／戻す／一本違う（終わり 4・何も変えない）／新しい字が違う（終わり 5）の五つとも ok（kekka-ireru.tsv）。
- after-reboot.ps1 を -Dry -OnLogon -FakeShutdownMin 120 で：前の字は「札は立てない」で終わり、新しい字は点検まで進む。
