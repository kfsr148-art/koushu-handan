# w2014-jou：古い錠を数えて知らせる（紙 2014・途中）

読むだけの node の台本です。錠は外さない・名も変えない・ファイルは消さない（外してよいかは本人の決め。並べるだけ）。
画面と本体は変えないので版は上げません。本物の `~/.claude`・settings・hook・見張り・予定表・`w2008-ninzu`・`w2012-matome` には触っていません。入れる台本と貼る一行は作っていません（六つがそろってから一回にまとめる）。

| ファイル | 何か |
|---|---|
| `jou.js` | 本体。`node jou.js [--json] [--jou-min 2]`：wt\1〜12 と窓の倉の `index.lock`・`info/sparse-checkout.lock`・`HEAD.lock`・`refs/**/*.lock` を数え、持ち主の git が動いているかを付ける |
| `jou.js --hajime <作業場>` | 紙の始めの一行。その場（と共通の git dir）に 2 分より古い錠が在れば「古い錠 N 件（外していない）：名 刻 持ち主無し／居る」を一行、無ければ何も出さない |
| `nokori.js` | `w2011-nokori/nokori.js` の写しに `info/sparse-checkout.lock` を足した物 |
| `sabun/2014-nokori-sparse-lock.diff` | 元の字との差分（頭に紙 2014 の印） |
| `onaji.js` | 12 人同時の試し（まだ通していない・下の「途中」） |

## 持ち主の見分け
錠より前に始まった git.exe で、(ア) 命令の字にその場・git dir・共通の git dir の道が在る物、または (イ) その場の印 `<n>.tsukau` の生きた手（nidaime-shigoto の powershell）の子孫。共通の git dir の錠は同じ倉の場のどれかの印の子孫なら数える。錠は git が始まってから作るので、錠より後に始まった git は持ち主に数えない（古い錠を新しい git で隠さない）。手の一覧を読んだ後にもう一度錠の刻を見て、消えた・変わった物は「数える間に閉じた錠」にする。

## 今の二代目で一回（12-31 17:48）
古い錠 5 件：wt\6 の `index.lock`・`info/sparse-checkout.lock`（12-30 15:23・持ち主無し）、koushu-state の共通 `refs/remotes/origin/main.lock`・`senko-read.lock`・`senko.lock`（12-31 00:28・持ち主無し）。
`w2011-nokori/nokori.js` は wt\6 の `info/sparse-checkout.lock` を数えていなかった（index.lock だけ）。

## 無駄
本物で一回数えるのに 1.3〜2.8 秒（5 回）。

## 途中（ここで止めた訳）
12 人同時の写し作りが遅く（写しの倉の作業場一つに十数秒・一手 55 秒で 3 つ）、写し作りと走りを分ける直しを bash から打った所、見張り（block-wait.js）が「待つための命令：sleep」で止めた。字は試しの写しに置く手掛けの中身（`sleep 1`：錠を 1 秒握らせる）で、待つ命令ではないが、紙の決めどおり別の書き方では打ち直していない。12 人の二回はまだ回していない。
