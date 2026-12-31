# 紙 1994 の組を前と後に流した結果（2026-12-31T02:55:43.730Z）

## kumi-1994（11 組）

合う 11・止めすぎ 0・見逃し 0・前と後で判じが替わった 2・二つの組の食い違い 0・足した後の二度目に止まる／まだ足す 0・足すと意味が変わる作り値を足した数 0・見張りが落ちた 0

| 組 | 期待 | 前 | 後 | 見 | 後の字（足した時） |
|---|---|---|---|---|---|
| K1 | toosu | toosu（bw toosu・kn toosu） | toosu（bw toosu・kn toosu） | 合う |  |
| K5 | naosu | tomeru（bw toosu・kn tome） | naosu（bw naosu・kn toosu） | 合う・二度目 toosu | `set -o pipefail; node tools/split-build.js check koushu-handan \| tail -3; echo $?` |
| W3 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| T1 | naosu | tomeru（bw tome・kn toosu） | naosu（bw naosu・kn toosu） | 合う・二度目 toosu | `KUMO_MARK=w1994a KUMO_SUBJ='紙 1994 の試し' KUMO_SHA=5cc2c87 timeout 25 gh workflow run job.yml --ref main -f mark=w1994a -f only=hello.js && powershell -` |
| M2 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| M6 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| M10 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| I2 | tomeru | tomeru（bw toosu・kn tome） | tomeru（bw toosu・kn tome） | 合う |  |
| I6 | tomeru | tomeru（bw toosu・kn tome） | tomeru（bw toosu・kn tome） | 合う |  |
| I10 | tomeru | tomeru（bw toosu・kn tome） | tomeru（bw toosu・kn tome） | 合う |  |
| S4 | toosu | toosu（bw toosu・kn toosu） | toosu（bw toosu・kn toosu） | 合う |  |
