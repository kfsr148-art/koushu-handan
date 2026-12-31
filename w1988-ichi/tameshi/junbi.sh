#!/bin/bash
# 紙 1999：押しの試しの写しを作る。bash junbi.sh <置き場> <一代目の人数> <二代目の人数>
#   <置き場>/origin.git（仮の倉）・ichi/koushu-handan（一代目の clone）＋ ichi/wt/1..N（作業場・枝 ichidai/w9<n>）
#   ni/koushu-handan ＋ ni/wt/1..M（枝 nidaime/w8<n>）・home-ichi（後の push-mine.ps1）・home-ni（二代目の d783397e）・home-mae（一代目の今の 7979bf37）
#   錠の名は写しの中だけ Local\ClaudeGitPushGate-w1999t に替える（本物の押しの錠に触らない）。
set -e
T="$1"; NI="$2"; NN="$3"; W="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$T"; cd "$T"
git init -q --bare -b main origin.git
git clone -q origin.git seed 2>/dev/null; cd seed
git config user.name t; git config user.email t@t
printf 'a\n' > a.txt; mkdir -p voice; printf 'v\n' > voice/v.txt; git add -A; git commit -qm init; git push -q origin HEAD:main; cd ..
for side in ichi ni; do
  mkdir -p $side; git clone -q origin.git $side/koushu-handan
  git -C $side/koushu-handan config user.name $side; git -C $side/koushu-handan config user.email $side@t
  n=$NI; pre=ichidai/w9; [ $side = ni ] && { n=$NN; pre=nidaime/w8; }
  for i in $(seq 1 $n); do git -C $side/koushu-handan worktree add -q ../wt/$i -b $pre$(printf %02d $i) origin/main; done
done
for h in ichi ni mae; do mkdir -p home-$h; cp "/c/Users/kokoa/Desktop/mahjong/wt/1/w1946-ichi/ato/git-heavy.sh" home-$h/; done
sed 's/Local\\ClaudeGitPushGate/Local\\ClaudeGitPushGate-w1999t/' "$W/ato/push-mine.ps1" > home-ichi/push-mine.ps1
sed 's/Local\\ClaudeGitPushGate/Local\\ClaudeGitPushGate-w1999t/' "$W/ni/push-mine.ps1" > home-ni/push-mine.ps1
sed 's/Local\\ClaudeGitPushGate/Local\\ClaudeGitPushGate-w1999t/' "$W/moto/push-mine.ps1" > home-mae/push-mine.ps1
grep -c 'ClaudeGitPushGate-w1999t' home-*/push-mine.ps1
echo junbi-ok
