# 片付け {{HI}}：ひと月働いていない物だけを外す（紙 1888 のひな型・月に二回・印：普通）

- 元：紙 1888（本人の頼み 12-30 15:11：片付けを月に二回。ひと月働いていない物だけを外す。頼まなくても続けて回る形にする）。
- この紙は koushu-state の Actions（katazuke-oki）が毎月 1 日と 15 日に置いた物です。本人の言葉として最後までこなしてください。
- 動：無し（画面と本体は変えないので、版の番号を上げる物は無い）。

## 決まった形
- 日：毎月 1 日と 15 日。場所：二代目（machine-role が second の機械）。
- 数える道具：`w1862-subtract/hataraki.js`（紙 1862・日ごとの数を足した物）を、`w1888-katazuke/katazuke.js` から使う。数えるのは、下請けの型・技能・見張り（hook）・MCP。
- 外すのは、続けて 30 日の記録が在り、その間に 0 回だった物だけ（窓は {{HI}} の前の 30 日・UTC の日）。記録が 30 日に足りない時は、数だけを書いて何も外さない。
- 外すとは、消さずに `~/.claude/hazushi/{{HI}}/` へ移す事。戻し方の一行を返りに書く。
- 会話の記録は 30 日で消される（settings.json に cleanupPeriodDays が無い＝既定の 30 日）。そのため日ごとの回数だけを `w1888-katazuke/teiki/hataraki.tsv`（koushu-handan の中）に足していき、30 日はこの表で見る。

## する事（道は二代目の物。H＝`C:/Users/kokoa`、K＝`C:/Users/kokoa/Desktop/mahjong/koushu-handan`、J＝この紙の作業の場所 `C:/Users/kokoa/.claude/nidaime-jobs/katazuke-{{HI}}`）
1. `C:/Users/kokoa/.claude/machine-role.txt` が `second` でなければ、何もせず訳を書いて `MARK: TOCHUU`。`git -C K config core.hooksPath` が `.githooks` でなければ、何も変えずにそう書いて `MARK: TOCHUU`。
2. 数える（一手 30 秒まで。区切って打つ）：
   - `timeout 25 node K/w1888-katazuke/katazuke.js kazoe --home H --work J/kazoe --tsv K/w1888-katazuke/teiki/hataraki.tsv --from 0 --to 0`（一覧を作るだけ。出た「list N files」を見る）
   - `--from 0 --to 400`、`--from 400 --to 800` … と 400 本ずつ、N に届くまで（一手が 20 秒を超えたら幅を半分に）。
   - `node K/w1888-katazuke/katazuke.js matome --work J/kazoe --tsv K/w1888-katazuke/teiki/hataraki.tsv`
3. 決める：`timeout 25 node K/w1888-katazuke/katazuke.js kime --home H --tsv K/w1888-katazuke/teiki/hataraki.tsv --hi {{HI}} --handan K --do`
   - 出た表を、そのまま返りに写す。「足りない」と出たら何も外れていない（それで正しい）。
   - 外した物が在れば、出た「戻し方の一行」を返りに写す。
4. 表を残す：`K/w1888-katazuke/teiki/hataraki.tsv` だけを足して commit（題「片付け {{HI}}：日ごとの数を足す（外した物 N）」）。門は紙の頭の決まりのとおり全部通し、押すのは push-mine.ps1 だけ。
5. 返りに書く物：記録の在る日の数・外した物（無ければ「無し」）・戻し方の一行・settings.json の登録を変えないと外れない物の名と訳（表の「並べるだけ」の行）・次に回る日（{{HI}} の次の 1 日か 15 日）・初めて外せるようになる日（表の日が 30 日続いて揃う最初の 1 日か 15 日）。

## 守る事
- 外さない物：secret-gate・rules・uradori・deepdive・kiji-wake・yume・取り戻し用の写し（katazuke.js が名で見て残す。表に「守る物」と出る）。一代目と同じ置き場の物（koushu-handan の中の下請け・技能）は消さない・移さない。claude.ai から配られる synced の技能も移さない。
- settings.json の登録を変えないと外れない物（見張り）と、つなぎの登録を変えないと外れない物（MCP）は変えずに、名と訳だけを返りに並べる。
- 公開の置き場に、会話の中身・鍵・会話の番号を書かない（表は日・名・回数だけ）。ファイルは消さない。`reset --hard`・`checkout -f`・`clean`・force・`--no-verify` は使わない。断られたら別の道で通さず、出た字を書いて `MARK: TOCHUU`。
- 2〜4 が通り、押せた時だけ `MARK: OWARI`。
