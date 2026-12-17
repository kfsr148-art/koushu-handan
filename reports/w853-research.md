# w853 調べ：iPhone Safari で 12 個のボタンを並べ替える一番確かな形

- 調べ：/imozuru Gear 1（軽い）・2026-12-17・Web の取得 9 本
- 問い：(a) 長押しで並べ替えに入る／引きずる と (b) 「並べ替え」の切り替えボタン → 二つ叩いて入れ替え（または矢印で動かす）のどちらが確かか
- 印：「確かめた」＝別々の元が二つ合った言い分。元が一つだけの物は「一つだけ」と書く

## 1. 引きずる操作の代わり（WCAG 2.5.7）
- 言い分：引きずって動かす機能には、引きずらずに一回ずつ押して同じ事ができる道が要る。並べ替えの例は「選んでから上下の矢印」。
- 元1：https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html
  「All functionality that uses a dragging movement for operation can be achieved by a single pointer without dragging」
  「A sortable list of elements may, after tapping or clicking on a list element, provide adjacent controls for moving the element up or down」
- 元2：https://www.w3.org/WAI/WCAG22/Techniques/general/G219
  「After a single pointer activation, the list items display up and down arrows」
- 印：確かめた（ただし二つとも W3C が出した物。出し手は同じ）

## 2. iPhone Safari の HTML5 ドラッグ＆ドロップ
- 言い分：iOS 15 から iPhone Safari でも使える（iOS 14 までは使えない）。17・18 も使える。
- 元1：https://cdn.jsdelivr.net/npm/caniuse-db@1.0.30001795/features-json/dragndrop.json
  「"14.5-14.8":"n"」「"15.0-15.1":"y"」「"17.0":"y"」「"18.0":"y"」
- 元2：https://unpkg.com/mobile-drag-drop@3.0.0-rc.0/README.md
  「Safari on iOS/iPadOS>=15 are reported to support drag and drop natively!」
- 印：確かめた
- 添え（一つだけ）：iOS では引きずる時の絵がつぶれる・drop が来ない等の不具合の報告が WebKit の Bugzilla に残る（検索の結果で見ただけ・本文は読んでいない）。

## 3. 長押しで出る物（吹き出し・文字選び）を止める CSS
- 言い分：`-webkit-touch-callout: none` で長押しの吹き出しを止められる。ただし標準でない。
- 元：https://developer.mozilla.org/en-US/docs/Web/CSS/-webkit-touch-callout
  「When a target is touched and held on iOS, Safari displays a callout information about the link. This property allows disabling that behavior.」
  「Non-standard: This feature is not standardized.」
- 印：一つだけ。新しい iOS で効かないという報告（Apple の開発者フォーラム「-webkit-touch-callout: none; not working in Safari on iOS 26.1」https://developer.apple.com/forums/thread/808606）は題を検索で見ただけで、本文は 429 で読めなかった。
- 言い分：文字選びは `-webkit-user-select: none` と `user-select: none` を両方書く。
- 元：https://developer.mozilla.org/en-US/docs/Web/CSS/user-select
  「-webkit-user-select: none; /* Safari */」
- 印：一つだけ

## 4. iOS で contextmenu（長押しの合図）が来るか
- 言い分：iPhone Safari は要素に contextmenu を出さない。長押しは自分で touchstart＋タイマーで作るしかない。
- 元：https://bugs.webkit.org/show_bug.cgi?id=213953（状態 NEW＝まだ直っていない）
  「Safari mobile (on iOS) doesn't fire the "contextmenu" event on elements」
  「Only WebKit/Safari on iOS seems to not allow contextmenu events.」
- 印：一つだけ（MDN の互換の表は取れた本文に無かった。Apple フォーラム thread/699834 は検索の結果で見ただけ）

## 5. 叩いた時の遅れ
- 言い分：iOS の WebKit は一回叩きに 350ms 待つ事がある。`touch-action: manipulation` か `width=device-width` で消える。
- 元：https://webkit.org/blog/5610/more-responsive-tapping-on-ios/
  「WebKit on iOS has a 350 millisecond delay before single taps activate links or buttons.」
- 印：一つだけ

## 6. 比べ
- (a) 長押し：contextmenu が来ないので長押しは手作りのタイマー頼み（4）。吹き出しと文字選びを CSS で止める必要があり、その CSS は標準でなく新しい iOS で効かない報告がある（3）。ボタン自身の叩く動きと長押しの区別、画面を指で送る動きとの取り合いも自分で裁く。HTML5 の引きずりは iOS 15 から使える（2）が、それでも WCAG 2.5.7 は引きずらない道を別に求める（1）。
- (b) 切り替え＋二つ叩いて入れ替え（または矢印）：叩くだけで済み、長押し・吹き出し・contextmenu・引きずりの不具合にどれも触らない。並べ替えの間は元の叩く動きを止めるので取り違えが起きない。WCAG の例そのままの形（1）。

## 推し
(b)：iOS で長押しは合図が来ず（WebKit bug 213953）止める CSS も標準でないので不確かだが、切り替え＋叩いて入れ替えは叩くだけで動き、WCAG 2.5.7 の「引きずらない道」もそのまま満たすから。
