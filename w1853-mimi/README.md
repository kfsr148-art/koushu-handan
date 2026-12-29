# w1853-mimi：耳打ちの声の読み違いを全部拾う突き合わせ（紙 1853・2026-12-30）

## 何と何を比べるか
- 声を作る道具が出したカナ：`reports/voice-kana.tsv` の三つ目の欄（VOICEVOX のカナ）。
- 書いた者が付けた読み：声の台本の読み（耳打ちは `voice-plan/w1825-add.txt`＝`voice-advice-mimi.js` が `w1825-mimi/tooru.tsv` の kana の欄を本体と同じ切り方で割った物）。
- 読みの字には漢字が混じるので、漢字は VOICEVOX とは別の道具（SudachiPy・辞書 sudachidict_core）で読む（`yomu.py`）。同じ道具で作った読みどうしは比べない。
- 比べる形は `tools/voice-yomi-gate.js` の canon()。助詞の は・へ・を は ワ・エ・オ。違いが ハ⇔ワ・ヘ⇔エ だけの物は機械で「揺れ」にする（読みの関門と同じ許し）。

## 回し方
```
python -m pip install --target <置き場> sudachipy sudachidict_core     # 一度だけ（リポジトリの外へ）
node w1853-mimi/tsukiawase.js --sudachi <置き場>                       # 耳打ちの 1,752 本 → w1853-mimi/chigai.tsv
node w1853-mimi/tsukiawase.js --sudachi <置き場> --daihon voice-plan/w1825-add.txt --daihon w1853-mimi/naoshi.txt   # 作り直した後（直した読みで比べる）
```
- 続きの九枚（`w1840-mimi2/kaeri/`）の声を作った後は、その声の台本（`名<TAB>読み`）を `--daihon` に渡す。雲の voice-m4a が差し替えた `reports/voice-kana.tsv` と突き合わせ、`--out` と `--wake` をその紙の置き場に替える。
- 終了 1：読み違い・まだ分けていない違い・声のカナが無い名のどれかが在る。0：全部無い。

## 紙 1853 の数（直す前・2026-12-30）
- 台本 1,752 本・声のカナが無い 0・同じ 1,508・違う 244。
- 違う 244 の分け（`wake.tsv`）：**読み違い 111**・揺れ 133（助詞のハ/ワ・ヘ/エ 48・別の道具の読みがずれた／両方在る読み 85）。
- 読み違い 111 本の直した読み：`naoshi.txt`（`voice-plan/redo.txt` の末尾にも同じ行）。字は変えず、読みの語だけカタカナにした。
- 作り直すまで、その声を使う行を表から外した（`w1842-mimi/hazusu.tsv` に 107 行を足す。french・kyoto・エ の 3 番だけは、外すと組の替の行が無くなるので残した＝advy-44c56afb「出さしまへん」がデサシ）。
