# 枠 767 第1回：裏の仕事の状態を、弱い機械から携帯へ出す要素の調べ

調べ方：/imozuru Gear 1（公式文書の抜き書き中心）。検索語は一般の技術語のみ。原文の控えは `C:/Users/user/research/status-pipeline/map.md`。
今の形：常駐の PowerShell が約30秒ごとに JSON を組み直し、Node が約190ファイルを読み、git push、GitHub Pages の静的ページが JSON を取りに行く。

## 一、やり方の比べ表

| やり方 | 重さ（VAIO側） | 速さ（携帯に届くまで） | VAIO に合うか | 元 |
|---|---|---|---|---|
| 今の形：git push ＋ Pages を取りに行く | 重い（毎回 pwsh・node・git の三つの起動と全ファイル読み） | Pages 側の反映・キャッシュ待ちが載る（数分） | 変化が無い時も回すなら不向き | [GH-Pages-limits] [GH-Pages-cache(単独・古い)] |
| 変化があった時だけ書く・押す（write-on-change＋まとめ書き） | 軽い（ハッシュ比べだけ） | 変化の時は同じ | 合う（一番安い直し） | [HA-recorder] [debounce 解説] |
| 一枚の小さな現況（snapshot）＋台帳（event log）に分ける | 台帳は追記だけ、現況は派生で一枚 | 携帯は一枚だけ読む | 合う（読む190ファイルを毎回なめない） | [Fowler-ES] [Prom-pushing] |
| ntfy 風の publish/subscribe（SSE・json・poll） | VAIO は変化時に一回 POST するだけ | ほぼ即時（接続が続いている間） | 合う（常時の組み直し不要） | [ntfy-api] [MDN-SSE] |
| GitHub API（contents／gist の PATCH）で書く | git の起動なし、HTTP 一回 | 書いた瞬間に API では読める | 合う。ただし直列・1秒あけ・上限に注意 | [GH-REST-best] [GH-gists] |
| 携帯が条件付き取得（ETag/If-None-Match）で見に行く | VAIO は無関係、携帯側の通信が小さい | 間隔次第 | 合う（変化が無ければ 304） | [MDN-conditional] [GH-REST-best] |
| Prometheus Pushgateway 型（裏の仕事の結果を一箇所に預ける） | 中継の常駐が一つ要る | 預けた時点 | 小さな機械には重い。考え方だけ借りる | [Prom-pushing] |
| ファイル監視（FileSystemWatcher）で起こす | 常時は軽いが、変化が多いとバッファあふれ | 即時 | 190ファイル全部は広すぎ。狭めるなら合う | [MS-FSW] |
| 30秒の巡回（今の形のまま） | 起動のたび重い | 最大30秒遅れ | 巡回の中身を軽くするなら残してよい | [PS-startup(単独・第三者)] |

## 二、二つ以上の別々の元で支えられた型

1. **変化が無ければ書かない／取らない**：条件付き要求は変化が無ければ 304 で本体を送らず、GitHub はそれを一次の上限に数えない（[MDN-conditional]・[GH-REST-best]）。Home Assistant は書き込みを commit_interval でまとめ、間隔を伸ばすと I/O とカードの寿命が伸びると明記（[HA-recorder]）。書く側と読む側の両方で「変わった時だけ」が公式の勧め。
2. **ひと塊ずつ・まとめて書く**：HA は 5 秒ごとにまとめて確定し「イベントの嵐でもディスクを叩かない」と書く（[HA-recorder]）。GitHub は書き込み系を直列にし、最低1秒あける（[GH-REST-best]）。Pages は 10 ビルド/時が柔らかい上限（Actions で公開すれば外れる）（[GH-Pages-limits]）。押す頻度の天井が三つの元から見える。
3. **現況は台帳から派生させて控えておく**：「状態は事象の列から導けるので、好きな所に控えてよい」「最近の状態は速いので現在の状態を直に持つ」（[Fowler-ES]）。Prometheus も、裏の仕事の「結果」だけを一箇所に預ける使い方を勧める（[Prom-pushing]）。どちらも「小さな現況を一つ」＋「元の記録は別」。
4. **押される（push）方が、見に行く（poll）より軽い**：GitHub は「ポーリングでなく webhook を」と明言し、やむなく見るなら必要な間隔だけ・x-poll-interval に従う（[GH-REST-best]）。ntfy は SSE／JSON ストリーム／websocket での購読を標準とし、poll は一回きりで since=最後のID を勧める（[ntfy-api]）。MDN の SSE は自動再接続と retry を持つ一方向の接続（[MDN-SSE]）。
5. **監視は狭く・短く**：.NET の FileSystemWatcher はバッファが非ページメモリなので大きくせず、NotifyFilter と IncludeSubdirectories で絞り、ハンドラは短く、と明記。一つの操作で複数のイベントが出るとも書く（[MS-FSW]）。HA も、よく記録される物を除外して小さく保つよう勧める（[HA-recorder]）。「全部を見張らず、見張る対象を絞る」が二つの元で一致。

## 三、一つの元だけ

- raw.githubusercontent.com の反映は 300 秒前後以下にならない（一つの元だけ：Fluid 課題の報告と GitHub コミュニティの未確定の討論。公式文書では確認できず、86400 を見たという報告もある）。
- GitHub Pages の Cache-Control は max-age=600 で変えられない（一つの元だけ：2013年の SO 回答と第三者サイト。公式文書には載っていない）。
- PowerShell の起動は -NoProfile で数百ミリ秒縮む（一つの元だけ：第三者の計測と MS 開発者ブログの一人の計測。機械が違うので VAIO の値ではない）。
- Gist の 1MB 返答切り詰め・PATCH の形（公式の gist 文書一つだけ）。
- SSE は HTTP/1.1 で一つのブラウザにつき6本までという限り（MDN 一つだけ。GitHub Pages に SSE の口は無い）。

## 四、うちの流れへの具体的な勧め（5つ）

1. **書く前に比べて、同じなら何もしない。** 組み直した JSON から「時刻など毎回変わる欄」を除いたハッシュを控え、前と同じなら書かない・押さない。（[HA-recorder]・[MDN-conditional] と同じ考え。一番安く効く。）
2. **押しをまとめる。** 変化が出てから 20〜30 秒の静かな間（trailing debounce）か、最短でも何分に一度の枠（trailing throttle）で一度だけ押す。Pages は 10 ビルド/時が柔らかい上限なので、数分に一度が妥当（[GH-Pages-limits]・debounce 解説）。最後の状態は必ず最後に押す（trailing）。
3. **現況の一枚と台帳を分ける。** 携帯が読むのは数KBの現況だけ。190ファイルの読みは、変化の知らせ（ファイル監視か更新時刻の一覧との比べ）があった時だけにして、前回の結果を控えて差分だけ読む（[Fowler-ES]・[MS-FSW]）。
4. **「生きているか」は押さずに別の安い口で。** 巡回の生存や進み具合のような小さな変化は、git でなく ntfy 風の一通か gist／contents API の一回の PATCH で出す案。git を使わないので pwsh・node・git の起動が三つ減る（[ntfy-api]・[GH-gists]・[GH-REST-best]）。ただし API は直列・1秒あけ・上限に従う。実装前に VAIO で一回の所要を測る。
5. **携帯側は ETag と間隔で軽くする。** 取りに行く側は If-None-Match で 304 を取り、x-poll-interval 風に間隔を自分で伸ばし縮める（見えている間は短く・裏に回れば止める）。Pages の反映とキャッシュの遅れ（上の一つの元だけ）があるので、「最新」の表示には「何分前の状態か」を併記する。

## 五、元の一覧

- [GH-REST-best] https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api
- [GH-Pages-limits] https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- [MDN-conditional] https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests
- [MDN-SSE] https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events
- [ntfy-api] https://docs.ntfy.sh/subscribe/api/
- [Prom-pushing] https://prometheus.io/docs/practices/pushing/
- [MS-FSW] https://learn.microsoft.com/en-us/dotnet/api/system.io.filesystemwatcher
- [HA-recorder] https://www.home-assistant.io/integrations/recorder/
- [GH-gists] https://docs.github.com/en/rest/gists/gists
- [Fowler-ES] https://martinfowler.com/eaaDev/EventSourcing.html
- 単独・二次：raw の 300 秒（github.com/orgs/community/discussions/46691、issues.fluidproject.org/browse/FLUID-6626）／Pages の max-age=600（stackoverflow 2013 の回答）／PowerShell 起動（devblogs.microsoft.com/powershell/optimizing-your-profile）／debounce・throttle 解説（lodash 系の解説記事）

## 六、限り

公式の抜き書きは小さな要約モデル越しなので、引用の字は原文と一字一句同じとは限らない（数値と固有の語は公式一次で確認済みの範囲のみ載せた）。VAIO 上での実測（pwsh・node・git の起動所要）は未実施。
