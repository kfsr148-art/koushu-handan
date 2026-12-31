# 紙 2025：貼る一行を GitHub（ab37bee49）から写しの家で通した結果

写しの家 `%TEMP%\w2025-ie-gh-222713`（本物の台本・印・記録の写し）・`W2025_UTSUSHI` と偽の上げ先 `W2025_FAKE_PUT`。

| 手 | 結果 |
|---|---|
| 1 貼る | exit 0・前の字 451718467bb2 を控え、713d8e2263ae になった・kazoe.ps1 と ireta.txt を置いた・結果を偽の上げ先へ |
| 2 もう一度貼る | exit 0・already in: nothing changed |
| 3 SHA256 を一字違えた一行 | SHA256 ga chigau: nanimo kaete imasen（何も変えない） |
| 4 -Modosu | exit 0・前の字 451718467bb2 に戻った |
| 5 また貼る | exit 0・713d8e2263ae になった |

## 1 の結果の全文

```
# w2025 ireru.ps1 ireru / 2026-12-31 22:27:18 / commit ab37bee4930668f617419cfe1c4fcbc754b36c18

## before
- nidaime-jibun-saiki.ps1 now 451718467bb2 = MAE (as read in w2025)
- once mark nidaime-jibun-saiki-done.txt: '1798710707'
- last 3 rows of nidaime-jibun-saiki.log:
    2026-12-31 20:48:01	ugoite-iru	moved 0 min ago, matsu 1 (toreru 1 of 1), paper in hand 1
    2026-12-31 21:06:01	shigoto-nashi	no work, still 1 min
    2026-12-31 22:12:01	ugoite-iru	moved 24 min ago, matsu 1 (toreru 1 of 1), paper in hand 1

## SHA256
- ok w2025-saiki/nidaime-jibun-saiki.ps1 713d8e2263ae
- ok w2025-saiki/kazoe.ps1 804fae00874e
- parse: both ok

## ireru
- old text kept: w2025-saiki\mae\nidaime-jibun-saiki.ps1.20261231-222718-897 (451718467bb2)
- nidaime-jibun-saiki.ps1 is NEW now (713d8e2263ae)
- kazoe.ps1 and ireta.txt (2026-12-31 22:27:22) in w2025-saiki

## after
- nidaime-jibun-saiki.ps1 713d8e2263ae

exit 0
```
