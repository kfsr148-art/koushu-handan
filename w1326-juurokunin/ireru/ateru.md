# w1326-juurokunin/ireru：同時の試しを一つの道具（16人・二回）で回す決めを、台が読む雛形へ入れる

## 先に要る物
- `w1326-juurokunin/juurokunin.js`（分け・その一）が main に在ること。無いうちは当てない（雛形が無い道具を指してしまう）。

## 違い
- `nidaime-shigoto.ps1.patch`：働き手への頼み書きの雛形（`$rulesOnaji`）に一文 `$rulesDoji` を足す。二台とも同じ雛形から頼み書きを作るので、この一か所で一代目・二代目の両方に効く。
- `.claude/skills/mawashi/SKILL.md` の作法52 六：main に入っているので、引けば両方に届く（当てる物は無い）。
- `mae/`：直す前の字（控え）。

## 当て方（一行・PowerShell）
```
Set-Location "$HOME/.claude"; Copy-Item nidaime-shigoto.ps1 nidaime-shigoto.ps1.mae-w1326; git -c core.autocrlf=false apply --check <clone>/w1326-juurokunin/ireru/nidaime-shigoto.ps1.patch; if ($?) { git -c core.autocrlf=false apply <clone>/w1326-juurokunin/ireru/nidaime-shigoto.ps1.patch; $e=$null; [void][System.Management.Automation.Language.Parser]::ParseFile("$HOME/.claude/nidaime-shigoto.ps1",[ref]$null,[ref]$e); if ($e.Count) { Copy-Item nidaime-shigoto.ps1.mae-w1326 nidaime-shigoto.ps1 -Force; 'modoshita' } else { 'ateta' } }
```
- `<clone>` は koushu-handan の写しの道。写し→当てる→構文検査→通らなければ戻す（作法27）。`--check` が落ちたら当てずに止まり、その台の雛形の字を見て手で足す。
- 当てた後の見え方：`Select-String -Path "$HOME/.claude/nidaime-shigoto.ps1" -Pattern 'rulesDoji'` が二行出る。
- `-c core.autocrlf=false`：この機械の git は `core.autocrlf=true`（Program Files の gitconfig）で、repo の外の `git apply` が全行を CRLF に書き替える。付けると LF のまま当たる（写しで当てて、手で直した物と一字も違わないのを cmp で見た）。
- 違いの前後の字は2行（`diff -U2`）。すぐ後ろの `$rulesWake` の長い一行は紙ごとに変わる（w1302 の「48枚」など）ので、前後の字に入れない（入れた前の版は 2027-01-02 の雛形に当たらなかった）。

## 写しの列での通し（2027-01-02）
- 当てた写しの雛形：`$rulesDoji` 二行・PowerShell の構文の誤り 0。
- その決めの通りに `node w1326-juurokunin/juurokunin.js --kakari ~/.claude/kakari.js --kata doji --na wake2-tooshi` を一回：16人×二回、二回とも二重取り0・残り0・印残り0・重さの落ち0・回し続け0（取れた 53・53）。結果は `w1326-juurokunin/kekka-wake2-tooshi-*.md`。
