# 枠 四百七十七 段四 本体へ入れる設計（読むだけの下調べ・本体は未変更）

下請け（Plan）が koushu-handan.html を読んで出した案の要。行番号は今の本体（ADV_TONE は 2120〜3673）。

## 1. 場面の当て先
- 攻め：kokushi 3796・yakuman 3797・chiitoi 3798-3803・toitoi 3804・tanyao 3805・ikk 3806・neko 3807・tsujo-w-* 3813・tsujo-cut 3808-3812・some/yakuhai/nashi は sceneAdvice 2095 系。
- 守り：kyu〜pair 3825-3832・cutkeep 3836-3845・chi-t/chi-f 3846-3848・nito 3849・jihai 3850・ukai 3851・sobat 3853・jihaio 3854・sen 3855。advd-riichi/r2（3859-3860）は本人の決めで出さない。
- 新しい14場面（chanta・ipeko・pinfu・yakuhai1/2・shosangen・daisangen・tsuiso・shosushi・daisushi・churen・ryuiso・chinroto・warui）は advFacts と ADV_WORD_ENGINE.feats で見分けられる（analyze() は変えない）。
- 本人の決めが要る所：①古い yakuhai と新しい yakuhai1 は同じ条件（どちらか一つ）②場風は analyze が持たない（v1471 から）③warui の敷居 ④adva-yk-2・advd-dr-1・暗槓の一文を残すか。

## 2. 置き方
- 書いた文の表 ADV_W477（方言→人格→場面→[案1,案2]）を ADV_TEXT（2119）の後に一行。約1.1MB（本体 11.6MB の +9.5%）。ADV_TONE の外に置き advice-tone-core.js に写さない。
- 部品は {lit:true, w:true, nc:true}。方言の層・fx・つなぎ・口癖を通さない。advTalk の締めの口癖・advMix の書き替えには守りを足す（advice-tone-core.js も同じに）。

## 3. 声の見込み（本人の決めが要る）
- 入れ物で切った断片が **約7,014本・約25万字・約13時間**。今の声 29,785本 ≒ 850MB（1本 約28.5KB）から見て **約200MB 増え、公開の荷は約1,050MB（上限 1GB を越える）**。
- 越えないための道：(甲) 書いた文に替わって使われなくなる古い助言の声（advx-* の部品）を公開の荷から外す（台帳 voice-used を作り直せば自動で外れる。減る量は作ってから測る）／(乙) 声は標準だけ先に作り、方言は字だけ／(丙) 声の作りを分けて二回にする。
- 声ができるまでは ADV_W477_VOICE=false で書いた文は声なし（欠けの知らせを出さない）。

## 4. 手順
版の三箇所 → 表の一行 → 場面の見分け（advWScene）→ advWLines／advWParts → 長さの詰め（全部 → chi を外す → 一言を外す → sen を外す）→ 百語の一行は文に書いた語を除く → adviceFor で旗の後ろに切り替え → 構文検査 → serifu-extract → 雲の check-fast。
壊れうる検査：④（ADV_TONE の写し・声の台帳・孤児の声）・⑤（使われなくなる関数）・⑫（入れ物は replace(/\{n\}/g…) の字面で）・⑦（長い文の溢れ）。
