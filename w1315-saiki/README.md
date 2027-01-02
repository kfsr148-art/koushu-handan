# w1315-saiki：二代目の台へ w1307 の再起動の字を入れた（紙 w1315-saiki-ire・枠 1315）

- 入れた所：二代目の台の `~/.claude/nidaime-jibun-saiki.ps1`（予定表 ClaudeNidaimeJibunSaiki が毎分呼ぶ物・予定表は触っていない）。
- 前の字：SHA256 `ebaf1fa882d6…`（w1257 の字・`w1307-saiki/mae/jibun-saiki.ps1` と同じ字）。控え `~/.claude/nidaime-jibun-saiki.ps1.backup-w1315`。
- 入れた字：koushu-state の枝 nidaime の `nidaime-jibun-saiki-w1307.ps1`、SHA256 `caf64d373a4e…`（`w1307-saiki/README.md` の直した字と同じ値）。PowerShell の構文読みで誤り 0。

## 写しの家の早回し（`w1307-saiki/hayamawashi-1307.ps1`・同じ数え方・`-Na nidaime-jibun-saiki.ps1`・結果 `kekka-hayamawashi-1315.tsv`）

仕事が終わってから 0〜30・0〜60・0〜120・0〜180 分の間に掛かった再起動の数（偽の shutdown・本物の再起動は無し）。

| 場合 | 入れる前（ebaf1fa882d6） | 入れた後（caf64d373a4e） |
|---|---|---|
| H 回が速い | 1/1/1/1 | 1/1/1/1 |
| O 速い・重なった回が rc 1190 | 1/11/31/51 | 1/1/1/1 |
| N 1-2 の夜の形 | 1/3/7/11 | 0/1/1/1（42 分に一回） |
| I 100 分に次の仕事 | 1/1/1/2（30・130） | 1/1/1/2（30・130） |

8通りとも `w1307-saiki/kekka-hayamawashi-1307.tsv` の数と一致。

## 12人同時で二回（雲）

同じ字（改行だけ違う `b263f5888075`）で、雲の走り 53237857218（印 w1307-B・枝 cloud-out の `reports/cloud-w1307-B-20270102-024852.md` と `-024907.md`）が二回とも「restarts 2 (want 2, extra 0)」「ALL OK (2/2 rounds)」。字が同じなので走らせ直していない。
