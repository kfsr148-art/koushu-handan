# w1979-mimi3：よく出る手の耳打ちと幼児の続きを表へ組み込む支度（紙 1979・2026-12-31・二代目）

本体 v1668。枝 `nidaime/w1979-mimi3-shitaku`（紙 1977 の枝 `nidaime/w1977-kotoba-526` を merge した続き）にだけ置き、main へは押していない（荷が線に近いので、何を入れるかは本人が決める）。
今の 5,201 行（紙 1832・1974・1977）は一行も消していない。長い助言の字・声・検査は消していない・緩めていない。

## 1. 組み込んだ行（`kazoe.js`・`hazusu.tsv`）
- 元：`w1868-mimi3/kaeri/` の九枚（よく出る手・std・osaka・kyoto・hakata・miyazaki・aomori・okinawa・bushi・yoji・3,591 行）と `w1840-mimi2/kaeri/yoji.tsv`（幼児の続き・514 行）＝ 4,105 行（紙 1943 が読みを決めた行と同じ）。
- 声の名 7,163 本（本体 advMimiSegs と同じ切り方）。木（HEAD の `voice/advy`）に無いのは advy-0252bf37 の 1 本（`voice-archived.txt` で保管へ移された声）。
- 外した 2 行（`hazusu.tsv`）：
  - m2 sensei yoji E3 1：advy-0252bf37 が木に無い。
  - m3 blunt okinawa コ 7：advy-6ac379c7 の声が「シイクワアサア」で、台本「シイクヮーサー」と `tools/voice-yomi-gate.js` の judge() が「表の読みと違う」と外す（`kazoe.js` の CHIGAU）。
- 表 ADV_MIMI＝今 1,089＋続き 4,112＋この紙 4,103＝**9,304 行**。`node w1832-mimi/hyou.js --check`：部品の一行と同じ・替の行が無い組 0（幼児も 27 場面ぜんぶに替の行が入ったので、yoji も 27 場面を見るようにした）。
- 本体の作りは変えていない（行が在れば耳打ち、無ければ今の助言）。幼児の続きの場面（キ〜ナ・チ）と E1〜E6 は、行が入ったので耳打ちになる。

## 2. 声の台帳（`daichou-ireru.js`）
- 足す行の声の名 7,159 本のうち新しい 6,996 本を `voice-advice-dial.json`・`voice-advice-dial.txt`（読み＝`w1943-yomi/daihon.txt` の行）に足した。
- `node pack-site.js --make-manifest`：`voice-used.txt` 49,206→56,202 本（足しただけ・消えた名 0）。
- `check.js` の声の段に、この紙の行の声も「在る」「台帳に在る」を見る一行を足した。

## 3. 残した置き換え 1 個
- 紙 1977 の `nokosu.json` の 1 個（部品 70・青森の「関係だびょん→関係ねびょん」・advy-50641b95）を当てた。声は main の木に在り、台帳にも在る。

## 4. 写しの数（`tameshi.js`）
| 見た物 | 結果 |
|---|---|
| `yomi`：足した声 6,996 本＋advy-50641b95 の台本の読みと声のカナ（reports/voice-kana.tsv） | 声のカナが無い 0・**読み違い 0**（外す前は 1＝advy-6ac379c7） |
| `gyou`：9,304 行の全部を写しの advMimiSegs で組む（三つに区切った） | 表に在る 9,304・食い違い 0 |
| `bamen mihon 2`：27 場面ごとの見本 51 手 | 場面の付かない手 0・bamen2.js との食い違い 0・9 方言×7 人の 3,213 組で文の出ない組 0 |
| `kazu`：30 回で同じ文がもう一度出る割合（3,000 手・直前の一本を外す） | 標準と七方言 9.8%→**5.7%**・幼児 15.4%→**5.7%**・九方言 10.1%→**5.7%** |

## 5. 公開の荷（`tameshi.js ni`・HEAD の木の blob を `git cat-file --batch-check` で一本ずつ・pack-site.js と同じ決め）
- 声の倉（koushu-voice の Pages・上限 1GB）に配る物：台帳の声 56,202 本＋台帳で絞らない voice/ の物 613 本（17.4MB／16.6MiB）。
- 今（v1667 の台帳）：976.1MB／930.9MiB。この紙で足す声 6,996 本：70.2MB／66.9MiB。

| 見方 | 声の倉 |
|---|---:|
| 全部入れる | 1,046.3MB／997.8MiB |
| E3 を外す（712 本 −7.0MB／6.7MiB） | 1,039.2MB／991.1MiB |
| 幼児の続きを外す（792 本 −7.5MB／7.2MiB） | 1,038.7MB／990.6MiB |

- 本体の倉（voice/ の外・別の Pages）：119.6MB／114.1MiB。
- pack-site.js の「MB」は 1,048,576 バイト（＝MiB）で、上限 1,024 も MiB で数えている。全部入れると上限まで 26.2MiB。

## 回し方
```
node w1979-mimi3/kazoe.js [--check]
node w1832-mimi/hyou.js > 部品 40 の ADV_MIMI の一行 / node w1832-mimi/hyou.js --check
node w1979-mimi3/daichou-ireru.js && node pack-site.js --make-manifest
node w1979-mimi3/tameshi.js yomi <voice-kana.tsv> ／ gyou <頭> <行数> ／ bamen mihon 2 ／ kazu ／ ni <tree.txt> <sizes.txt>
```

## 紙 2026（2026-12-31・二代目）：main へ全部入れた
- 枝の v1668 の一つ（4f3d4ec7d）だけを今の origin/main（v1667）へ当てた。紙 1974・1977 の写し（68d0bc9de・f4e022ddc）は main の 52595d413・918b50dce と同じ差分で、`git cherry` が「-」（落ちた）。版は main の次の v1668。
- 合わせた後の字で数え直し：足す 4,103 行の声の名 7,159 本で木に無い 0・台帳に無い 0／読み違い 0（6,997 名）／27 場面の見本 51 手で場面の付かない手 0・3,213 組で文の出ない組 0／表 9,304 行で食い違い 0／`pack-site.js --make-manifest` は 56,202 本で差なし。
- 荷（`tameshi.js ni`・HEAD の木の blob 一本ずつ）：声の倉 997.8MiB（上限 1,024MiB まで 26.2MiB）・本体の倉 119.0MiB。
