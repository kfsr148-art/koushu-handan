#!/bin/bash
# nagasu.sh（紙 2012）：写しの家の試しを、紙 2012 で打った順に一度に回す（どの一手も 60 秒の内・一手ずつ打っても同じ）。
#   bash w2012-matome/nagasu.sh   （倉の頭で）
cd "$(dirname "$0")/.." || exit 2
rc=0
for g in ireru modoru tochuu chigau sha ugoku ugoku2; do timeout 55 node w2012-matome/tameshi.js "$g" || rc=1; done
for k in 1 2; do
  T=$(timeout 55 node w2012-matome/onaji.js junbi "$k") || { rc=1; continue; }
  timeout 55 node w2012-matome/onaji.js hashiru "$T" 12 || rc=1
  timeout 55 node w2012-matome/onaji.js miru "$T" || rc=1
done
timeout 55 node w2012-matome/hayasa.js 8 || rc=1
exit $rc
