# 枠 582 段5：説明書に足す節の下書き「他のゲームで使う」

置き場所の案：`<template id="phoneAdviceTpl">` の中、末尾の節（「二」「三」の後）。見出しの級・色・`.step` の枠は今の説明書と同じ。本体にはまだ入れていない（下の HTML をそのまま貼れる）。

## 構成
1. 見出しと前置き（雀魂以外の画面でも使える・何が要るか）
2. 手順 1 組を作る頁を開く／2 画面写真を数枚選ぶ／3 手牌の列とドラを指で囲む／4 牌に名前を付ける（足りない数）／5 三つのファイルを置く／6 config.json に組名を書いて開き直す（各 `.step` ＝図＋文）
3. うまく読めない時の注意（短く）

## 貼る HTML

```html
<h3>◆ 他のゲームで使う（組を作る）</h3>
<div>雀魂の画面は最初から読めます。ほかの麻雀ゲームで使う時は、そのゲームの画面から「組」を一つ作ります。組は、手牌とドラ表示牌の位置を覚えた割合と、牌の見本の入れ物です。一度作れば、その後は同じ押し方で助言が返ります。</div>
<div class="note">用意する物：そのゲームの画面写真（手牌が全部見えている局の始まりのもの）を 3 枚から 5 枚。全部の種類の牌（萬子・筒子・索子・字牌）が写っているほど、足りない物が減ります。</div>

<h4>手順 1　組を作る頁を開く</h4>
<div class="step">
<svg width="90" height="70" viewBox="0 0 90 70" aria-hidden="true">
<rect x="3" y="3" width="84" height="64" rx="6" fill="#0c0f12" stroke="#8a7f5c" stroke-width="2"/>
<rect x="3" y="3" width="84" height="12" rx="6" fill="#2c3644"/>
<text x="10" y="12" fill="#e8e2d0" font-size="7">kumi.html</text>
<rect x="12" y="26" width="66" height="14" rx="4" fill="#2c3644" stroke="#d9c98a" stroke-width="1.5"/>
<text x="20" y="36" fill="#e8e2d0" font-size="8">組を作る</text>
</svg>
<div class="tx">パソコンのブラウザで、受け口の道具の中にある <b>kumi.html</b> を開きます（ファイルを二回押すだけで開きます）。何も送られません。写真もこのパソコンの中だけで扱います。</div>
</div>

<h4>手順 2　画面写真を数枚選ぶ</h4>
<div class="step">
<svg width="90" height="70" viewBox="0 0 90 70" aria-hidden="true">
<rect x="4" y="12" width="40" height="28" rx="3" fill="#151a20" stroke="#8a8470" stroke-width="1.5"/>
<rect x="12" y="20" width="40" height="28" rx="3" fill="#151a20" stroke="#8a8470" stroke-width="1.5"/>
<rect x="20" y="28" width="40" height="28" rx="3" fill="#151a20" stroke="#d9c98a" stroke-width="2"/>
<rect x="26" y="46" width="28" height="6" fill="#e8e2d0"/>
<text x="64" y="52" fill="#d9c98a" font-size="12">×3</text>
</svg>
<div class="tx">「写真を選ぶ」を押して、手牌が見えている画面写真を 3 枚から 5 枚選びます。同じゲームの、同じ向き・同じ大きさで撮ったものにします。向きや機種が変わると位置が合いません。</div>
</div>

<h4>手順 3　手牌の列とドラを指で囲む</h4>
<div class="step">
<svg width="90" height="90" viewBox="0 0 90 90" aria-hidden="true">
<rect x="3" y="3" width="84" height="84" rx="6" fill="#151a20" stroke="#8a7f5c" stroke-width="2"/>
<rect x="8" y="9" width="12" height="16" fill="#e8e2d0"/>
<rect x="8" y="9" width="12" height="16" fill="none" stroke="#5ae682" stroke-width="2"/>
<text x="24" y="21" fill="#5ae682" font-size="7">ドラ</text>
<g fill="#e8e2d0"><rect x="8" y="62" width="9" height="14"/><rect x="18" y="62" width="9" height="14"/><rect x="28" y="62" width="9" height="14"/><rect x="38" y="62" width="9" height="14"/><rect x="48" y="62" width="9" height="14"/><rect x="58" y="62" width="9" height="14"/><rect x="68" y="62" width="9" height="14"/></g>
<rect x="6" y="59" width="76" height="20" fill="none" stroke="#ff5a4a" stroke-width="2"/>
<text x="10" y="55" fill="#ff5a4a" font-size="7">手牌 13 枚</text>
</svg>
<div class="tx">写真の上で、まず手牌の列を左上から右下へなぞって囲みます（赤い枠・13 枚が等しく割られます）。次にドラ表示牌を囲みます（緑の枠）。枠の中に 13 枚がきっちり入り、牌の間の線が牌の境目に合っていれば成功です。ずれる時は枠を引き直します。</div>
</div>

<h4>手順 4　牌に名前を付ける</h4>
<div class="step">
<svg width="90" height="90" viewBox="0 0 90 90" aria-hidden="true">
<rect x="3" y="3" width="84" height="84" rx="6" fill="#0c0f12" stroke="#8a7f5c" stroke-width="2"/>
<rect x="10" y="10" width="14" height="19" fill="#e8e2d0"/>
<text x="13" y="24" fill="#c0392b" font-size="10">中</text>
<text x="30" y="24" fill="#e8e2d0" font-size="8">→ 中</text>
<g fill="#2c3644"><rect x="10" y="38" width="12" height="12" rx="2"/><rect x="24" y="38" width="12" height="12" rx="2"/><rect x="38" y="38" width="12" height="12" rx="2"/><rect x="52" y="38" width="12" height="12" rx="2"/></g>
<text x="10" y="64" fill="#e0a060" font-size="8">足りない：あと 4 種類</text>
<text x="10" y="78" fill="#b8b090" font-size="7">五萬 七索 白 南</text>
</svg>
<div class="tx">写真に並んだ牌が一枚ずつ出ます。牌を押して、その牌の名前（一萬〜九萬・一筒〜九筒・一索〜九索・東南西北白發中）を選びます。同じ種類は一度名前を付ければ十分で、後の牌は自動で読めます。赤五は五と別に付けると、赤の見分けが付きます。画面の下の「足りない」の数が <span class="gap">0</span> になるまで、写真を変えて名前を付けます。34 種類が全部そろえば完成です。</div>
</div>

<h4>手順 5　三つのファイルを置く</h4>
<div class="step">
<svg width="90" height="90" viewBox="0 0 90 90" aria-hidden="true">
<rect x="3" y="3" width="84" height="84" rx="6" fill="#151a20" stroke="#8a7f5c" stroke-width="2"/>
<text x="10" y="18" fill="#d9c98a" font-size="7">phone-gate-kit</text>
<text x="16" y="31" fill="#e8e2d0" font-size="7">sets</text>
<text x="22" y="44" fill="#5ae682" font-size="7">ゲーム名</text>
<text x="28" y="56" fill="#e8e2d0" font-size="6">kumi.json</text>
<text x="28" y="66" fill="#e8e2d0" font-size="6">templates.json</text>
<text x="28" y="76" fill="#e8e2d0" font-size="6">dora-templates.json</text>
</svg>
<div class="tx">「組を書き出す」を押すと、kumi.json・templates.json・dora-templates.json が落ちます。受け口の道具（phone-gate-kit）の中の <b>sets</b> に好きな名前の入れ物（フォルダ）を作り、その中へ三つとも入れます。名前はゲームの名前など、半角の英数字にします。</div>
</div>

<h4>手順 6　組の名前を書いて開き直す</h4>
<div class="step">
<svg width="90" height="70" viewBox="0 0 90 70" aria-hidden="true">
<rect x="3" y="3" width="84" height="64" rx="6" fill="#0c0f12" stroke="#8a7f5c" stroke-width="2"/>
<text x="10" y="16" fill="#8a8470" font-size="7">config.json</text>
<text x="10" y="30" fill="#e8e2d0" font-size="8">"set": "</text>
<text x="46" y="30" fill="#5ae682" font-size="8">ゲーム名</text>
<text x="10" y="44" fill="#e8e2d0" font-size="8">"</text>
<path d="M60 52 a8 8 0 1 1 8 8" fill="none" stroke="#d9c98a" stroke-width="2"/>
</svg>
<div class="tx">config.json をメモ帳で開き、<b>"set"</b> の行に組の名前（手順 5 の入れ物の名前）を書いて保存します。受け口をいったん閉じて、もう一度開き直すと、そのゲームの画面を読むようになります。雀魂に戻す時は "set" を消すか空にします。</div>
</div>

<div class="note">うまく読めない時：手牌が別の牌に読まれる時は、その牌の名前を付け直します（別の局の写真から付けると直ります）。局の始まりの画面でない時や、画面の向きが違う時は読めません。手牌 13 枚が見えない画面では「手牌が見つかりません」と出ます。</div>
```
