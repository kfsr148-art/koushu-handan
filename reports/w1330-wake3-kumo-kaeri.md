# 枠 1330 分け3 の返り：雲 w1330-kumo（一代目の kakari.js 前後）

- 雲の走り：53298637656（cloud-out `reports/cloud-w1330-kumo-20270102-124132.md`）と 53298739901（同 `-124214.md`）。台本 `scratchpad/jobs/w1330-kumo.js`（main e01ed0d1fb）
- 六つの終了（二本とも同じ）：tameshi-ato1325=1・tameshi-ato=1・tsuushi-mae=0・tsuushi-ato=0・juuroku-mae=1・juuroku-ato=1

## 証拠の表（前＝mae／後＝ato）

| 見た物 | 走り 124132 前 | 124132 後 | 124214 前 | 124214 後 |
|---|---|---|---|---|
| 16人 二重取り（6回り） | 0 | 0 | 0 | 0 |
| 16人 残り doji/nidaime-ochi/ichidai-ochi 1回目 | 31/20/15 | 32/20/18 | 30/20/17 | 31/20/17 |
| 同 2回目 | 32/18/19 | 32/20/18 | 31/20/18 | 32/20/19 |
| 16人 印残り・重さで落ちた・回し続け | 0・0・0 | 0・0・0 | 0・0・0 | 0・0・0 |
| tameshi B 二重取り（二回） | 0・0 | 0・0 | 0・0 | 0・0 |
| tameshi B notDone（24枠のうち） | 24・24 | 24・24 | 24・24 | 24・24 |
| tameshi1325 の差（ato1325） | — | 0 | — | 0 |
| tameshi の差（ato・w1327 で決めた所） | — | 12 | — | 12 |
| tsuushi nukemichi の最初の分け | 1枚（wakenai） | 32枚 | 1枚（wakenai） | 32枚 |
| tsuushi sunao の最初の分け | 32枚 | 32枚 | 32枚 | 32枚 |
| tsuushi 済み（48時間） | 済まず | 済まず | 済まず | 済まず |

証拠の表（JSON）：`~/.claude/akashi/w1330-mittsu-ire-wake-3.json`（する事 8 つ・commit e01ed0d1fb・数・字）

## 済みにする所

- `node ~/.claude/kakari.js sumi 1330 --kami w1330-mittsu-ire-wake-3.md --akashi …` は `{"dame":true,"why":"自分の取った枠ではない"}`（終了 2）。
- 元：台帳（koushu-state 枝 nidaime の narabi/narabi.json）では、分け3はもう一代目が途中で返した後（tochuu・at 1798894231）で、`kamiSumi` に入っている。残りは続きの紙 `w1330-mittsu-ire-wake-3-tsuzuki-1.md` として列に在り、まだ誰も取っていない（taken null・hashiru 空）。
- 決め：押し込まない（別の道で済みにしない）。続きの紙は列のまま残し、取った台がこなす。訳：分け3はもう閉じていて、残り（分けた紙が残らない事の測り直し・tameshi A の当て方・無駄の数を雲で）は続きの紙に書かれている。

## 読み

- 二重取りは前後とも 0。16人の残りは前後でほぼ同じ（差は ±3 以内）。どちらも 0 でないのは、試しの道具が枠 1324 の証拠の表を渡さず済みが残りに戻るため（続きの紙の残り1と同じ見立て）。
- 分け方の直しは効いている：抜け道の仕事が前は分けずに1枚、後は32枚。
- tameshi A の落ちは前後で同じ（一代目の前の値 MEM_MIN 0 と二代目を見込んだ数が合わない・続きの紙の残り2）。

残り
1. 続きの紙 w1330-mittsu-ire-wake-3-tsuzuki-1.md（列で取られるのを待つ・この窓は取らない）
