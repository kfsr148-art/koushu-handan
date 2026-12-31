#!/bin/bash
# 紙 2002：local-run.ps1 は引数を渡せないので、hashiru29.sh ireru を呼ぶだけの包み
bash "$(cd "$(dirname "$0")" && pwd)/hashiru29.sh" ireru
