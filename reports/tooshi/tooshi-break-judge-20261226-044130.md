# 通しの確かめ（枠 1074・20261226-044130 UTC）

- 版：v1651（わざと壊した写し：judge）
- 結果：FAIL 1 件
- 掛かった分：11 秒（Claude の使用量は 0。雲の分だけ）

| 通し | 結果 | 秒 | 押した数 |
|---|---|---|---|
| kantei | FAIL | 10 | 5 |

```
INFO 写しをわざと壊した：judge
FAIL kantei：page.click: Timeout 5000ms exceeded.
Call log:
  - waiting for locator('#pickerBody .tile.pick[data-code="m3"]')
  -   locator resolved to <div data-num="3" data-red="0" data-label="3" data-code="m3" （押した順：公開の頁を開いてタイトルを待つ → タイトルの「配牌攻守判定」を押す → 盤が出るのを待つ → クリアを押す → 盤の牌 m3 を押す）
INFO kantei：写し reports/tooshi/tooshi-break-judge-20261226-044130-kantei.png
INFO kantei：外への取り寄せを断った ntfy.sh×3
INFO 一回に掛かった分：11 秒（通しごと：kantei 10）
```
