# 紙 w1311-kazoenai-ire-wake-1：一代目の ~/.claude/kakari.js に ireru1310.js で直しを入れる（枠 1311 の分け 1）

- 元の紙：w1311-kazoenai-ire.md（koushu-state の nidaime:shigoto/）
- 本人の言葉（1-2 12:18・声）：「うん、ニンニクで。」（1310 の直しを1台目が自分で入れる仕事を 1311 として列に入れる事への答え）
- 本人の言葉（1-1 12:54）：「両方は両方だろうが。」
- 決め：「余計なもん足すなよ」

## する事
1. `git -C C:/Users/user/Desktop/mahjong/koushu-handan show origin/main:w1310-korekara-michi/ireru1310.js` と同じ所の README を読む。
2. 入れる前の字の控えを残す（台本が残さなければ先に C:/Users/user/.claude/kakari.js.w1311-mae に写す）。
3. --dry が在ればまず --dry で見て、この台（一代目）で走らせて入れる。STOP・FAIL なら書かずに止まる。
4. node --check C:/Users/user/.claude/kakari.js。二度目は ALREADY になるのを見る。
5. 入れた字が二代目の字（雲で 10/10 だった字・w1310-korekara-michi/ の ato）と一字も違わないかを見る。違えば違いの行を返す。

## 触る物
- C:/Users/user/.claude/kakari.js とその控え kakari.js.w1311-mae（ireru1310.js が書く物）
- ~/.claude/idle-wake.js は読むだけ

## 守る事
- settings・hook・許し・門・署名・stable タグに触らない。ファイルを消さない。git の書き込みをしない。
