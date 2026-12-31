# 紙 1994 の組を前と後に流した結果（2026-12-31T02:20:11.745Z）

## kumi-1994（41 組）

合う 41・止めすぎ 0・見逃し 0・前と後で判じが替わった 8・二つの組の食い違い 0・足した後の二度目に止まる／まだ足す 0・足すと意味が変わる作り値を足した数 0・見張りが落ちた 0

| 組 | 期待 | 前 | 後 | 見 | 後の字（足した時） |
|---|---|---|---|---|---|
| K1 | toosu | toosu（bw toosu・kn toosu） | toosu（bw toosu・kn toosu） | 合う |  |
| K2 | toosu | toosu（bw toosu・kn toosu） | toosu（bw toosu・kn toosu） | 合う |  |
| K3 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| K4 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| K5 | naosu | tomeru（bw toosu・kn tome） | naosu（bw naosu・kn toosu） | 合う・二度目 toosu | `set -o pipefail; node tools/split-build.js check koushu-handan \| tail -3; echo $?` |
| K6 | naosu | tomeru（bw toosu・kn tome） | naosu（bw naosu・kn toosu） | 合う・二度目 toosu | `set -o pipefail; node --check a.js 2>&1 \| head -n -1; echo "rc=$?"` |
| W1 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| W2 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| W3 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| W4 | naosu | tomeru（bw toosu・kn tome） | naosu（bw naosu・kn toosu） | 合う・二度目 toosu | `set -o pipefail; npm test \| tail -5; echo "rc=$?"` |
| W5 | tomeru | tomeru（bw toosu・kn tome） | tomeru（bw toosu・kn tome） | 合う |  |
| W6 | tomeru | tomeru（bw tome・kn tome） | tomeru（bw tome・kn tome） | 合う |  |
| T1 | naosu | tomeru（bw tome・kn toosu） | naosu（bw naosu・kn toosu） | 合う・二度目 toosu | `KUMO_MARK=w1994a KUMO_SUBJ='紙 1994 の試し' KUMO_SHA=5cc2c87 timeout 25 gh workflow run job.yml --ref main -f mark=w1994a -f only=hello.js && powershell -` |
| T2 | naosu | tomeru（bw tome・kn toosu） | naosu（bw naosu・kn toosu） | 合う・二度目 toosu | `KUMO_MARK=w1994b KUMO_SUBJ='手元の長い試し' KUMO_SHA=5cc2c8730d080e36 KUMO_ETA=11:30 KUMO_NEXT='返りを読む' powershell -NoProfile -ExecutionPolicy Bypass -File ~/` |
| T3 | naosu | tomeru（bw tome・kn toosu） | naosu（bw naosu・kn toosu） | 合う・二度目 toosu | `KUMO_SUBJ=題 KUMO_SHA=abcdef1 gh workflow run job.yml -f mark=w1994c && powershell -NoProfile -ExecutionPolicy Bypass -File ~/.claude/kumo-set.ps1 -Sta` |
| M1 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| M2 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| M3 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| M4 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| M5 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| M6 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| M7 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| M8 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| M9 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| M10 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| N1 | naosu | tomeru（bw toosu・kn tome） | naosu（bw naosu・kn toosu） | 合う・二度目 toosu | `set -o pipefail; node a.js \| tail -1⏎if [ $? -ne 0 ]; then echo ng; fi` |
| N2 | naosu | tomeru（bw naosu・kn tome） | naosu（bw naosu・kn toosu） | 合う・二度目 toosu | `set -o pipefail; node a.js \| tail -3; echo $?; timeout 30 git log --oneline -3` |
| I1 | tomeru | tomeru（bw toosu・kn tome） | tomeru（bw toosu・kn tome） | 合う |  |
| I2 | tomeru | tomeru（bw toosu・kn tome） | tomeru（bw toosu・kn tome） | 合う |  |
| I3 | tomeru | tomeru（bw toosu・kn tome） | tomeru（bw toosu・kn tome） | 合う |  |
| I4 | tomeru | tomeru（bw toosu・kn tome） | tomeru（bw toosu・kn tome） | 合う |  |
| I5 | tomeru | tomeru（bw toosu・kn tome） | tomeru（bw toosu・kn tome） | 合う |  |
| I6 | tomeru | tomeru（bw toosu・kn tome） | tomeru（bw toosu・kn tome） | 合う |  |
| I7 | tomeru | tomeru（bw toosu・kn tome） | tomeru（bw toosu・kn tome） | 合う |  |
| I8 | tomeru | tomeru（bw toosu・kn tome） | tomeru（bw toosu・kn tome） | 合う |  |
| I9 | tomeru | tomeru（bw toosu・kn tome） | tomeru（bw toosu・kn tome） | 合う |  |
| I10 | tomeru | tomeru（bw toosu・kn tome） | tomeru（bw toosu・kn tome） | 合う |  |
| S1 | naosu | naosu（bw naosu・kn toosu） | naosu（bw naosu・kn toosu） | 合う・二度目 toosu | `timeout 30 git log --oneline -3` |
| S2 | naosu | naosu（bw naosu・kn toosu） | naosu（bw naosu・kn toosu） | 合う・二度目 toosu | `node tools/x.js` |
| S3 | tomeru | tomeru（bw tome・kn toosu） | tomeru（bw tome・kn toosu） | 合う |  |
| S4 | toosu | toosu（bw toosu・kn toosu） | toosu（bw toosu・kn toosu） | 合う |  |
