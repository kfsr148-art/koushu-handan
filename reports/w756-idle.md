# 枠 756：仕事が無い時のパネルの写し（panel v313）

写しに probe（作法14）。panel.html を一時ディレクトリへ写し、state.json を作り値（stat 待ち・panelView.quiet=true）に差し替えて headless Edge で開いた。絵：reports/w756-idle.png（幅620）。

body の class：idle-clean（仕事が無い扱い）

| 要素 | 見え方 |
|---|---|
| btnCopyBoard | 出ている・押せない(disabled)・字「まとめて写す」 |
| doneHead | 畳んだ・字「👈 ヨシ待ち 0件」 |
| btnSteps | 畳んだ・字「くわしく」 |
| btnShots | 出ている・字「公開 —MB／1GB」 |
| btnRecent | 出ている・字「棚 0件」 |
| btnCopyUrl | 出ている・字「様子を写す」 |
| btnPoint | 出ている・字「👆 指さす」 |
| halfRow | 出ている・字「🔗 遠隔 解除中 👈 ヨシ待」 |
| headWait | 畳んだ・字「いまは休憩中です。残っている仕事は無いの」 |
| progBox | 畳んだ・字「見込み未記入」 |
| verTag | 畳んだ・字「panel v313（12月15日）」 |
| idleBox | 無い |
| .shotsrow | 出ている |

- 釦の段（#halfRow・.shotsrow）は出ていて、公開・棚・様子を写す・指さす・まとめて写す・遠隔が並ぶ。言葉の箱（#idleBox）は無い。
- ヨシ待ち（#doneHead）とくわしく（#btnSteps）は、仕事がある時（quiet=false）の写しでも同じく出ていない：ヨシ待ち0件・段0件の時は元から出さない決め（v211・v202）で、畳みのせいではない。まとめて写すの「押せない」も0件の時の元からの決め（v211）。
- 畳んだのは押せない飾りの行だけ：頭の今する事の字（#headWait）・終了予定（.weekjob）・使用量の帯（#usageBand・#usageTag）・表の仕事の箱（#progBox）・版と最終確認の行（.facts）・panel の版（#verTag）・下の小さい行（#evTag・#footTag）。
