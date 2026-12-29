# w1832-mimi：耳打ちを本体に組み込む（紙 1832・2026-12-30・旗は false のまま）

- 本体 v1660：`parts/koushu-handan/40-advice-text.js.part` に、旗 `const ADV_MIMI_ON = false;`（40:2398）・表 `  const ADV_MIMI = …`（40:83・一行）・関数 advMimiScene／advMimiSegs／advMimiOut／advMimi（40:2600〜2665）・adviceFor の入口の一行（40:2671）・advRefresh の一行（40:2098）を足した。今の部品・書いた文の表・旧の道は一つも消していない。旗が false の間は入口の if が飛ばされるだけ（字も声も今日のまま）。
- 表：`hyou.js` が `w1825-mimi/tooru.tsv` の 1,089 行だけから作る（`{方言:{人格:{場面:[文]}}}`・文は tmpl・固の 5 行だけ `[牌の符号, tmpl]`）。確かめ：`node w1832-mimi/hyou.js --check`。
- 場面：`w1813-mimi/bamen-kazoe.js` の classify と同じ式（カ＝doraValue 3 以上を一番先）。none の手は今の助言のまま。
- 字と声：同じ片（advWSegs と同じ切り方）から字（片の字をつなぐ）と声の並び（advy-<8桁>・advt-<符号>・間 0／0.07・opt）を作る。
- 選び：同じ方言・人格・場面で前に出した文を続けない（localStorage `koushu_adv_mm`）。同じ判定の中の言い直し（人格・方言の釦）では選び直さない。固の行は牌の符号が切る牌（エは残す牌）と同じ時だけ。
- 試し：`tameshi.js`（区切りの台本）・雲で全部回す `scratchpad/jobs/w1832-mimi-tameshi.js`・数は `kekka.md`。
- true にする一手：`true-ni-suru.md`。
