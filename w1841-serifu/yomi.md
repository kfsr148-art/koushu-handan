# w1841-serifu：設定の「セリフ」釦の読み（紙 1841・2026-12-30・1838 待ち）

origin/main（dde1f93ef・v1660）の `ADV_MIMI_ON` は false（40-advice-text.js.part:2398）。紙の「始める前」に従い、部品には触っていない。ここは読みと試しの台本だけ。

## 1. 読んだ所（v1660）
- 設定の釦の並び：`90-misdiag-ledger-settings.js.part` の catRoomBuild（1134〜）。
  - 組は `catGroups`（1310）＝表示[switch・edamame・shinshi・usagi]・音[bgm・se]・判定[weight・ledger]・記録[misdiag]。組の釦は `.cat-group-btn` 4 つ、中は `catGroupBox`（1311・`grid-column:1 / -1`）。
  - 組の外：`buttonRow.appendChild(catGroupBox); buttonRow.appendChild(jibakuBtn); buttonRow.appendChild(close);`（1322）。jibakuBtn は 2 列の時 `span 2`・3 列（高さ 340 未満かつ幅 700 以上）の時 `auto`（catGridFit 1348）。close も同じ。
  - 形：1327 の forEach で padding 7px 8px・角 8px・枠 #8a7f5c・地 #2c3644・字 11px。jibakuBtn は枠 #8a5c62・minHeight 44px（1334・1337）。
  - 置き方の見込み：セリフの釦は jibakuBtn の隣。2 列の時は jibakuBtn の `span 2` を `auto` にして二つで一段（段は増えない）、3 列の時は今 jibaku・close が同じ段に並ぶので、そこへ足して三つで一段。forEach の並びに足して形を揃え、minHeight 44px。
- 短い方の入口：`40-advice-text.js.part`
  - `adviceFor`（2666）：`if(ADV_MIMI_ON){ const mm = advMimi(...); if(mm) return mm; }`（2671）。ここの条件を「旗 かつ 短い」にすれば、長いの時は旗 false と同じ道を一字も変えずに通る。
  - `advMimi`（2657）：`window._advCtx = { mimi: m, ... }` を置く。長い道は `_advCtx` に mimi を持たない。
  - `advRefresh`（2093）：`if(c.mimi){ ... return; }`。言い直しは `_advCtx` が持つ側で決まるので、判定の時に選んだ側のまま（釦を押した後の次の判定から替わる）。ここは直さなくてよい見込み。
- 初めの値の並び：`20-markup-boot-room.html` 524 行の `['catSwitch', ... 'countSwitch']`（null の時だけ '1' を書く）。`serifuSwitch` をここへ足せば、初めは '1'（短い）。読めない時（'1' でも '0' でもない・例外）は短いと読む関数を一つ置く。

## iPhone の「麻雀の助言」の道（読んだだけ・直さない）
- `phone-gate-kit/phone-gate.js` の advise（261〜）は、パソコンの headless Edge（自分の `--user-data-dir`・201 行）で本体を開き、判定の後の `window.__ADV` の字と `__ADVBLOB` の声を返す。助言は本体の adviceFor をそのまま通る。
- 259 行で localStorage に書くのは `koushu_simple`・`koushu_rand_tone`・`koushu_rand_dial` だけで、`serifuSwitch` は書かない。手元の窓で選んだ値は headless の窓には届かない。
- なので釦を入れた後、iPhone の道は headless の窓の初めの値（短い）で出る見込み。旗が true になってからの話（今の v1660 は旗 false なので長いだけ）。

## 5. 試しの台本
`tameshi.js`（使い方は頭の説明）。1838 の後、釦を入れてから回す。
- 先の空回し（v1660・釦の前）：`botan` は設定が開き組の釦 4 を数えた（釦が無いので残りは だめ・見込みどおり）。`onaji mae-nagai 0 3 --html koushu-handan.html` は 3 手で 24 秒・exit 0。1,000 手×4 側は手元の 3 分を超えるので雲で区切って回す（作法35）。
