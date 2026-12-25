# 較正の打ち手を Mortal に替えられるか（調べだけ・枠 百十五）

状態：終わり（調べと設計だけ。試していない・本体も較正の台本も触っていない） — 2026-11-22 13:06

## 結論

**できる（条件つき）。** 技術の道は通っている。ただし「替える」のではなく、**今の majiang-ai の較正を残したまま、Mortal の対局を二本目の母集団として足す**のが妥当。

訳は三つ。

1. **繋ぐ道が在る。** Mortal は標準入出力で mjai の一行 JSON をやりとりする独立のプロセスで、CPU 固定で動く（`mortal.py` は `torch.device('cpu')`）。電脳麻将の側は `Majiang.Player` を継いだ打ち手を四席に置けばよく、`core-battle.js` の書き出し（25列＋推移）は牌譜から組むので、打ち手が替わっても一字も変えずに済む。
2. **決まりの上で障りは小さい。** Mortal のコードもモデルも AGPL-3.0。雲の中で動かして TSV を取るだけなら、配布もネット越しの提供もしていない。Mortal のコードとモデルを**リポジトリに入れない**（走るたびに取りに行く）形にすれば、こちらのリポジトリに AGPL は及ばない。
3. **弱い所は「強さの裏づけ」。** 使うモデル（mortal-582500）は、配っている本人が「この版そのものの大規模な対戦評価は含まれていない」と書いている。「天鳳八〜九段相当」は Mortal 一般への評で、このモデルの実測ではない。**強い打ち手の母集団として使えるが、「八段の打ち筋で較正した」とは言えない。**

速さは**測っていない**。下の見当では、1万局は一本で 6〜22時間、四本に割って一本 1.5〜5.5時間。今の majiang-ai（雲の実測で一局 約3.1秒）と同じ桁に収まる見込みだが、試すまで分からない。

## ① 記事の手順と、モデルの出どころ・決まり

### 記事（koba 氏「電脳麻将でMortalと対戦する」2026-09-17）の手順

1. **Mortal を用意する**：`https://github.com/Equim-chan/Mortal` を取り、Rust（rustup）と Python（uv）を入れて libriichi をビルドする。
2. **モデルを置く**：モデルは同梱されていない。Hugging Face の有志のモデル `https://huggingface.co/Yuchen1457/mortal-582500` を取り、`config.toml` に書く。
   ```
   [control]
   state_file = 'mortal_582500.pth'
   ```
   動くかは `uv run python mortal.py 0` で見る。
3. **包みを入れる**：`npm i -g @kobalab/mjai-bot`（`mortal-wrapper` が入っている）と、`npm i -g @kobalab/majiang-server`（1.7.4 以降。`mjai-bridge` が入っている）。
4. **部屋を作って繋ぐ**：
   ```
   mjai-bridge -r S1582 -n '麻雀ロボ' https://kobalab.net/majiang/server/ mortal-wrapper -- Git/Mortal
   ```

記事には Docker・速さ・対戦成績・ライセンスの記述は無い。代わりの道として Akagi-MjaiBot-Mortal（ビルド済みの libriichi 同梱）も挙がっているが、同梱の `mortal.pth` は「強くない」と書かれている。

### 繋ぎの仕組み（記事と mortal-wrapper のソースから）

- `mjai-bridge`（majiang-server）＝電脳麻将のサーバーと、mjai 完全互換のボットの橋。
- `mortal-wrapper`（mjai-bot・MIT）＝ソケットで mjai を受け、`uv run python mortal.py <席>` を子プロセスで起こして標準入出力へ流す。@kobalab/majiang-core は使っていない（受け渡しと下の差の埋めだけ）。
- **Mortal が本家 mjai と違う所**（包みが埋めている。こちらで直に繋ぐ時も同じ埋めが要る）：
  - ソケットでなく標準入出力。握手（hello／join）なし。席が決まってから起こす
  - `none` しかあり得ない時は**返事を返さない**（`MORTAL_REVIEW_MODE=1` なら必ず返すが、検討用の重い道になる）
  - `start_kyoku` に `scores` が要る
  - `hora` の返事に `pai` が無い／`ryukyoku` の返事に `actor`・`reason` が無い
  - 返事に機械学習用の `meta`（q_values・eval_time_ns など）が付く

### モデルの出どころと決まり

| 項目 | 中身 |
|---|---|
| 本体のコード | Equim-chan/Mortal。**AGPL-3.0-or-later**。ロゴなどは CC BY-SA 4.0 |
| 作者のモデル | **公開していない。** 訳は段位戦での不正利用（「I don't see a way to prevent it from being exploited to play in ranked lobbies」）。2022-08-19 に「公開の予定なし」。個室で打つボットには反対していない |
| 使うモデル | `Yuchen1457/mortal-582500`・`mortal_582500.pth`・**131MB**・Mortal V4・四人打ち専用・582,500 ステップ |
| モデルの決まり | 表示は **agpl-3.0**（`Mortal-LICENSE` 同梱）。同意やログインの印は見当たらない（読んだ範囲。実際に取って確かめてはいない） |
| 注意書き | 自動対局は各サイトの規約で制限され得る・責任は使う側。SHA-256 が示されている（`738e0d6e…cc0fea20`） |
| 学習の元 | **書かれていない**（天鳳の牌譜か・何局かは不明） |

**使ってよいか**：雲の中で機械同士を打たせ、結果の数字だけ使うのは、ライセンスの上でも作者の懸念（段位戦の不正）の上でも当たらない。対局サイトには一切繋がない。

### 強さの裏づけ

- **このモデルそのもの**：配布元が「この版の大規模な直接対戦評価は含まれていない」「強さの向上を証明するものではない」と明記。記事の脚注では Mahjong AI Utilities で**レーティング 95 程度**。
- **Mortal 一般**：公式の強さの頁にあるのは**模擬対戦**だけで、天鳳の段位は載っていない。
  - 対 akochan（Mortal 三席 対 akochan 一席・順位点 90/45/0/-135）：Mortal 3.1 が平均順位 2.477（39,456局）、akochan が 2.568（13,152局）
  - 版同士：4.0 対 3.1 で 4.0 が一席あたり +1.23 pt（各 100万局／300万局）
- 「天鳳八〜九段相当」は記事の伝聞（「とも評される」）。**裏づけの数字は見つからなかった。**

## ② 雲で動かせるか（試す手順の案・今回は試していない）

### 分かっている事

- `mortal.py` は **CPU 固定**（GPU の分岐なし・`enable_amp=False`）。GPU は学習にだけ要る。
- 返事の `meta.eval_time_ns` に**一手の推論の時間が入る**ので、試せば一手ごとの実測がそのまま取れる。
- Docker の道もある（`docker build -t mortal:latest .` → `docker run -i --rm -v <モデルの場所>:/mnt mortal <席>`）。推論専用。

### 見当（**実測ではない**）

| 物 | 見当 | 元 |
|---|---|---|
| 支度（Rust のビルド・torch の CPU 版・モデル 131MB） | 5〜10分。二度目からは cache で 1〜2分 | 一般的な Actions の所要からの見当 |
| 一手の推論 | 20〜80ミリ秒 | 131MB の ResNet を 4コアの雲で一件ずつ回す見当 |
| 一局の推論の回数 | 四席で 60〜100回 | 一席 15打前後＋鳴き・和了の判断。選択肢が一つの時は網を通さない（quick_eval） |
| 一局 | **2〜8秒** | 上の掛け算 |
| 1万局 | **一本で 6〜22時間／四本に割って一本 1.5〜5.5時間** | 一本 6時間の上限に収まる |

比べる相手：今の majiang-ai は雲の実測で 1000局・772秒（四本並べ）＝一本あたり一局 約3.1秒。

**見当が外れる所**：Python のプロセスが四つ同時に torch を回すと、糸の取り合いで遅くなる（`OMP_NUM_THREADS=1` を置く）。一局ごとに四つ起こし直すと、torch の読み込みだけで一局 10秒を超える——**四つを立てたまま次の局を流せるか**が速さの分かれ目で、これは試さないと分からない。

### 試す手順（小さく・`job.yml` の 30分に収める）

1. **台本の置き場**：`scratchpad/jobs/mortal-try.js`（`job.yml` が拾う形。上限 1500秒）。Mortal のコードとモデルは**リポジトリに置かない**——台本の中で `git clone` と Hugging Face からの取得をし、SHA-256 を照らす。
2. **支度**：rustup（雲に入っている）で `cargo build -p libriichi --lib --release` → `libriichi.so` を `mortal/` へ。`pip install torch --index-url https://download.pytorch.org/whl/cpu`。`config.toml` に `state_file`。
3. **一段目（5分）**：Mortal の Docker の頁にある mjai の見本ログを `python mortal.py 2` に流し、返事が返るか・`eval_time_ns` はいくつかを見る。ここで一手の実測が出る。
4. **二段目（15分）**：下の③の繋ぎで **20局だけ**打たせ、一局の秒・落ちた局の数・書き出した行を見る。
5. **返す物**：`reports/cloud-mortal-try-<刻>.md` に、一手のミリ秒・一局の秒・1万局の見込み・落ちた訳。
6. 通ったら、本番は `battle.yml` と同じ形の**別の流れ**（`mortal-battle.yml`・手で起こす・350分・matrix で割る・結果は artifact）にする。`battle.yml` は触らない。

**必要な物**：Rust・Python 3・torch（CPU 版 約200MB）・Mortal の写し・モデル 131MB・Node 24・今の `npm ci`。鍵や登録は要らない見込み。雲の容量（14GB 前後）には十分収まる。

## ③ 今の較正の作りへ差し込む道筋

### 今の作り

- `core-battle.js`：`@kobalab/majiang-core` 1.4.1 の `Majiang.Game` に、`@kobalab/majiang-ai` 1.2.0 の打ち手を四つ渡し、**`game.do_sync()`** で一局戦（`場数: 0`）を打ち切らせる。牌譜（`paipu.log[0]`）から配牌を取り、`core-probe.js` 越しに本体の `analyze()` へ掛け、結果・点棒・役・巡目・向聴列・安全列・打牌列・鳴き列を一席一行で書く。
- 回す所：`battle.yml`（毎晩 02:00・5000局×2本・350分）と `scratchpad/jobs/core-battle-*.js`（`job.yml`・250局×4本）。

### 差し替える口

打ち手の口は `Majiang.Player` の **`action(msg, callback)`**。`msg` は `kaiju／qipai／zimo／dapai／fulou／gang／gangzimo／kaigang／hule／pingju／jieju` のどれかで、返事は `callback({dapai:…})` などで返す。他家の手や自摸は、core が席ごとに伏せて渡してくれる。

**道は二つ。甲を薦める。**

| | 甲：打ち手を直に書く | 乙：記事どおりサーバーを立てる |
|---|---|---|
| 形 | `MortalPlayer`（`Majiang.Player` を継ぐ）が `mortal.py <席>` を子プロセスで持ち、msg を mjai に直して流し、返事を core の返事に直す | 雲の中で `majiang-server` を立て、`mjai-bridge`＋`mortal-wrapper` を四つ繋ぐ |
| 良い所 | 部屋もログインも要らない。牌譜が今と同じ形で手に入り、書き出しの部分を丸ごと使える | 変換を書かなくて済む（koba 氏の物をそのまま使う） |
| 難しい所 | 変換を自分で書く（200〜300行の見当） | 部屋を作る手順が人の操作前提・局を繰り返す仕掛けと牌譜の取り出しが README に無い |

### 甲で書く物

1. **`core-battle.js` は触らず、写しを作る**（`core-battle-mortal.js`）。書き出しの関数（`outcomeOf`・`junme`・`shantenTrail`・`safeTrail`・`playTrail`）はそのまま使う。
2. **`do_sync()` は使えない。** Mortal の返事は管越しで後から届くので、`game.kaiju()` で始める非同期の回しに替え、牌譜の callback で次の局へ進む（`game.speed = 0`・`wait = 0`）。
3. **変換（core → mjai）**：
   - 牌：`m1`→`1m`、赤 `m0`→`5mr`、`z1〜z7`→`E S W N P F C`
   - `qipai`→`start_kyoku`（bakaze・kyoku・honba・kyotaku・oya・dora_marker・**scores**・tehais。他家は `?`）
   - `zimo`→`tsumo`、`dapai`→`dahai`（自摸切りの印）、立直は `reach`→`dahai`→`reach_accepted` の三つに割る
   - `fulou`→`chi／pon／daiminkan`、`gang`→`ankan／kakan`、`kaigang`→`dora`、`hule`→`hora`、`pingju`→`ryukyoku`、終わりに `end_kyoku`
4. **変換（mjai → core）**：`dahai`→`{dapai}`、`reach`（続く `dahai` を待って立直つきの `{dapai}`）、`chi／pon／daiminkan`→`{fulou}`、`ankan／kakan`→`{gang}`、`hora`→`{hule}`、`ryukyoku`→`{daopai}`、`none`→`{}`。
5. **返事が来ない時の扱い**：Mortal は選べる手が無い時に黙る。「この msg で、この席に選べる手があるか」をこちらで判じ（core の `get_dapai`・`get_chi_mianzi`・`allow_hule` などがそのまま使える）、無ければ待たずに `{}` を返す。**ここを誤ると局が止まる**ので、一手ごとに内側の上限（数秒）を置いて、切れた局は捨てて数える（作法35）。
6. **Mortal が出した手が core で通らない時**（決まりの食い違い）は、その局を捨てて訳を数える。

### 気を付ける所

- **母集団が替わる。** 今の実測帳（猫牌率・攻守の物差し）は majiang-ai 同士の局で引いてある。Mortal の局は**別の列**として並べ、同じ手の和了率・放銃率がどれだけ動くかを先に見る。いきなり入れ替えない。
- **決まりの差。** Mortal は天鳳の決まりで学んでいる。core の決まり（喰い断・赤・同時和了・途中流局など）を天鳳に寄せておく（`Majiang.rule` の指定で足りるかは未確認）。
- **一局戦。** Mortal は半荘の順位を見て打つ。東一局・四人 25000 点から一局だけ渡す形なら、開局の平場として打つので、配牌の較正とは噛み合う見込み（未確認）。
- **種が固定されない。** 今の `core-battle.js` と同じで、局は毎回でたらめ。majiang-ai と同じ配牌で比べたいなら、山を固定する口が別に要る。

## 残り

残り0件（この枠は調べだけ）。次の一手は、②の「試す手順」を雲で回す枠（一段目 5分＋二段目 15分）。

## 読んだ物

- https://blog.kobalab.net/entry/2026/09/17/223000
- https://github.com/Equim-chan/Mortal ／ https://mortal.ekyu.moe/user/build.html ／ https://mortal.ekyu.moe/user/docker.html ／ https://mortal.ekyu.moe/perf/strength.html
- https://gist.github.com/Equim-chan/cf3f01735d5d98f1e7be02e94b288c56
- https://huggingface.co/Yuchen1457/mortal-582500
- https://github.com/kobalab/mjai-bot ／ https://github.com/kobalab/majiang-server
- リポジトリ：`core-battle.js`・`.github/workflows/battle.yml`・`scratchpad/jobs/core-battle-1000.js`・`node_modules/@kobalab/majiang-core/lib/player.js`・`game.js`

読めなかった物：`mjai-bridge` のソース（道が 404）・Mortal の `config.py`／`engine.py`・モデルの網の大きさ（blocks・channels）。
