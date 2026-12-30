# 紙 1896 の下書き：数を `panelView.omosa` に載せる手（この紙では入れない）

パネル（v416）は `state.json` の `panelView.omosa = { ichi, ni }` を読むだけです。どちらも `kazoe.js` の出す形 `{ v:1, at, dai, rows:[{ na, hi:{ "MM-DD": 数 } }] }`。
欄が無い間、パネルは「まだ数えていない」と出します。下の二つは、どちらもまだ入れていません（入れる時は別の紙）。

## 一、一代目：`panel-view.js` が `panelView.omosa` に載せる手

- 数えるのは重いので（この機の 7 日分で 8〜19 秒）、`panelView()` の中では走らせない。
- 見張りの呼び（`require.main` の時）だけ、控え `~/.claude/omosa-ichi.json` が 10 分より古ければ `kazoe.js` を切り離して起こす（detached・`--dai 1 --out ~/.claude/omosa-ichi.json`・30 秒で自分を切る）。`nidaimeView` の fetch を切り離して起こす形（panel-view.js 701〜718 行）と同じにする。
- `panelView()` は控えを読むだけにする。2台目の分は、`nidaimeView` が fetch 済みの手元の ref から `git show origin/nidaime:iki/omosa.json` で読む（網には出ない）。
- 形が違う物は捨てる（`v === 1`・`rows` は配列で 40 行まで・名は 12 字まで・数は 0 以上の整数）。両方とも無ければ欄を出さない（パネルは「まだ数えていない」）。

```js
// panel-view.js（下書き・入れていない）
function omosaOne(text) {
  try {
    const j = JSON.parse(String(text || '').replace(/^\uFEFF/, ''));
    if (!j || j.v !== 1 || !Array.isArray(j.rows) || !isFinite(Date.parse(j.at))) return null;
    const rows = j.rows.slice(0, 40).filter(r => r && typeof r.na === 'string' && r.na && r.hi && typeof r.hi === 'object')
      .map(r => { const hi = {}; for (const k of Object.keys(r.hi)) { const n = Number(r.hi[k]); if (/^[0-9]{2}-[0-9]{2}$/.test(k) && Number.isInteger(n) && n >= 0) hi[k] = n; } return { na: r.na.slice(0, 12), hi }; });
    return { v: 1, at: String(j.at), dai: j.dai === 2 ? 2 : 1, rows };
  } catch (e) { return null; }
}
function omosaView(home, git) {
  let ichi = null, ni = null;
  try { ichi = omosaOne(fs.readFileSync(path.join(home, 'omosa-ichi.json'), 'utf8')); } catch (e) { }
  ni = omosaOne(git(['show', 'origin/nidaime:iki/omosa.json']));
  return (ichi || ni) ? { ichi, ni } : null;
}
// panelView() の返す物に： omosa: omosaView(home, git) || undefined
```

- 足す試し（panel-check.js の静的な所）：控えが無い／形違い／2台目だけ／両方、の四つで `panelView().omosa` を見る。

## 二、二代目：数を枝 nidaime の `iki/omosa.json` に置く手

- `nidaime-iki.ps1` は巡ごとに `<Root>/iki/iki.json` を書き直して押している。同じ巡で、`iki/omosa.json` が 10 分より古い時だけ、次を一度起こす（30 秒の timeout）：
  `node <koushu-handan の写し>\w1896-omosa\kazoe.js --dai 2 --out <Root>\iki\omosa.json`
- できた `omosa.json` は、`iki.json` と同じ commit に名指しで add する（新しい押しは足さない）。数えるのに失敗した・30 秒を超えた時は前の `omosa.json` を残し、巡は止めない。
- 出る物は見張りの名・日・数・刻・台だけ（命令の字・会話の番号・道は入らない＝kazoe.js の決め）。押す前の `secret-gate.js` はそのまま通る。

```powershell
# nidaime-iki.ps1（下書き・入れていない）
$om = Join-Path $Root 'iki\omosa.json'
$old = -not (Test-Path -LiteralPath $om) -or (((Get-Date) - (Get-Item -LiteralPath $om).LastWriteTime).TotalMinutes -gt 10)
if ($old) {
  $kz = '<koushu-handan の写し>\w1896-omosa\kazoe.js'
  $p = Start-Process -FilePath node.exe -ArgumentList @($kz, '--dai', '2', '--out', ($om + '.tmp')) -WindowStyle Hidden -PassThru
  if ($p.WaitForExit(30000) -and $p.ExitCode -eq 0 -and (Test-Path -LiteralPath ($om + '.tmp'))) { Move-Item -LiteralPath ($om + '.tmp') -Destination $om -Force }
  else { try { $p.Kill() } catch { } }
}
# iki.json と同じ commit に： git -C $Root add -- iki/iki.json iki/omosa.json
```
