# 紙 w1327-juuroku-wake-wake-3（枠 1327 分け 3）：写しの列で通しで回して測る

- 試す字：前＝`../../w1327-juuroku-wake-wake-1/mae/kakari.js`（`~/.claude/kakari.js.bak-w1327` と同じ字）、後＝`ato/kakari.js`（分け 5 の後の二代目の `~/.claude/kakari.js`・32枚）。
- 台：`tsuushi1327.js`。写しの列（kakari.js の `dirStore`・一時の置き場）だけ。本物の列・gh・ntfy には触らない。
  - `--part A`：早回し。16 人（一代目 4・二代目 12）、刻は 1 分ずつ（KAKARI_NOW）。仕事 60・480・1920 分。30分・1時間・2時間の様子（紙/済/走/空き/止まり）と終わるまでの分、最初の分けの枚数・一番長い紙・一番短い紙、代の深さ（紙が増え続けないか）。
    - ふるまい sunao＝取ったら32枚に同じ量・30分持ったら残りを32枚（断られたら wakenai）。nukemichi＝台本が通す一番楽な道（wakenai → 2枚 → 32枚で一枚だけ比3倍）・30分では分けない。前と後で同じふるまい・同じ数え方。
  - `--part B`：16 人＝16 の node の子を同時に、二回。4 枠を取る→（31枚・比4倍の悪い分けを先に試す）→32枚に分けて戻す→紙を済みにする。二重取り・32枚でない分けが通った数・悪い分けが通った数・残った紙・置きっぱなしの紙。
- 雲：`.github/workflows/w1327-tsuushi.yml`（台本を押すと走り、`kekka-kumo-r<run_id>.md` を返す）。
- 手元（二代目）：`kekka-B-ato-nidaime-tebura.md`・`kekka-B-mae-nidaime-tebura.md`（B だけ・A は手元では 30 秒を超えるので雲）。
