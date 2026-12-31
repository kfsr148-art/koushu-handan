#!/bin/bash
# 紙 2002：local-run.ps1 は引数を渡せないので、hashiru29.sh too <回…> を呼ぶだけの包み（止まった二代目・空きの在る二代目・16 人同時を二回）
bash "$(cd "$(dirname "$0")" && pwd)/hashiru29.sh" too tomari aki juuroku juuroku
