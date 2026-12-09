# 枠 589：白枠（本人が黒い窓に打つ一行）の写し

視野 390x844（mobile・倍率 3）。偽の state に長い行（153字・155字）を2件。外へは何も送らない（写しに probe・作法14）。
直す前＝git の HEAD の panel.html／直した後＝作業木の panel.html。
（HEAD が直した後と同じだったので、直す前は HEAD~1）

写し：reports/w589-shots/before.png（白枠の箱）・before-full.png（画面全体）・panel v304

## before（幅 390px）

| 行 | 字 | 行の高さ | 行数 | scrollWidth／clientWidth | 高さ | white-space | text-overflow | overflow | 全文 | 字数（出た／元） |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 14px | normal | 6 | 354／354 | 120px | normal | clip | visible | 出ている | 169／153 |
| 2 | 14px | normal | 6 | 354／354 | 120px | normal | clip | visible | 出ている | 171／155 |

写し：reports/w589-shots/after.png（白枠の箱）・after-full.png（画面全体）・panel v305

## after（幅 390px）

| 行 | 字 | 行の高さ | 行数 | scrollWidth／clientWidth | 高さ | white-space | text-overflow | overflow | 全文 | 字数（出た／元） |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 13px | 18.85px | 5 | 354／354 | 118px | normal | clip | visible | 出ている | 169／153 |
| 2 | 13px | 18.85px | 5 | 354／354 | 118px | normal | clip | visible | 出ている | 171／155 |

結果：全てPASS
