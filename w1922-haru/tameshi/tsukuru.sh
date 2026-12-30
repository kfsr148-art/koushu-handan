#!/bin/bash
# tsukuru.sh <name> — 紙 1905 の写しを一つ作る（紙 1922：~/research/w1922-utsushi/<name>/・倉の外）。
#   home/.claude/ … 直した push-mine.ps1・sagyouba.ps1、本物の写しの git-heavy.sh・secret-gate.js、kakari.js の偽（oseru は KAKARI_STUB の番号を返す）
#     写しの二つだけ錠の名を替える（本物の押しの錠 Local\ClaudeGitPushGate をこの機の本物の紙と取り合わないため）。
#   toi.git      … 偽の遠く（bare）。tane から作る小さな倉（本物の .githooks・root の html と .js・parts・tools・.claude・reports・voice・docs）
#   koushu-handan … 二代目の clone の写し（作業場 wt/1〜12 の元）。mouichidai/koushu-handan … もう一台の写し（先を越す種）
set -e
#   w1911：写しの場所は ~/research/w1911-utsushi/、錠の名は w1911-tameshi-*。sagyouba.ps1 も押しの錠の名を持つので両方を替える。
#   w1922：写しの場所は ~/research/w1922-utsushi/、錠の名は w1922-tameshi-*。元は入れる字（push-mine＝w1912-haru/ato・sagyouba＝w1922-haru/ato の 12 の形）。
#     元の倉はこの台本の在る作業場（push-mine は HEAD の字を git show で・sagyouba は作業場の字・どちらも LF）。.githooks も同じ作業場から。
SRC=$(cd "$(dirname "$0")/../.." && pwd)
R="C:/Users/kokoa/research/w1922-utsushi/$1"
[ ! -e "$R" ] || { echo "もう在る：$R"; exit 1; }
mkdir -p "$R/home/.claude" "$R/kekka"; cd "$R"
git -C "$SRC" show HEAD:w1912-haru/ato/push-mine.ps1 > home/.claude/push-mine.ps1
cp "$SRC/w1922-haru/ato/sagyouba.ps1" home/.claude/sagyouba.ps1   # 作業場の字（LF・commit の前でも使える）
cp "$HOME/.claude/git-heavy.sh" "$HOME/.claude/secret-gate.js" home/.claude/
sed -i 's/Local\\ClaudeGitPushGate/Local\\w1922-tameshi-push/' home/.claude/push-mine.ps1 home/.claude/sagyouba.ps1
sed -i 's/Local\\NidaimeSagyouba/Local\\w1922-tameshi-sgb/' home/.claude/sagyouba.ps1
grep -c 'w1922-tameshi-push' home/.claude/push-mine.ps1 >/dev/null && grep -c 'w1922-tameshi-push' home/.claude/sagyouba.ps1 >/dev/null && grep -c 'w1922-tameshi-sgb' home/.claude/sagyouba.ps1 >/dev/null
grep -q 'int\]\$N = 12' home/.claude/sagyouba.ps1 || { echo "sagyouba.ps1 が 12 の形でない"; exit 1; }
if grep -q 'ClaudeGitPushGate\|NidaimeSagyouba' home/.claude/push-mine.ps1 home/.claude/sagyouba.ps1; then echo "本物の錠の名が残った"; exit 1; fi
cat > home/.claude/kakari.js <<'EOF'
// 紙 1905 の写しの偽：oseru は KAKARI_STUB の番号を返す（既定 0＝自分の印が在る）
process.exit(Number(process.env.KAKARI_STUB || 0));
EOF
G() { git -c user.name=tameshi -c user.email=tameshi@example.invalid -c core.autocrlf=false "$@"; }
mkdir tane; cd tane; G init -q -b main
cp -r "$SRC/.githooks" .
mkdir -p tools parts .claude/skills reports voice docs
printf '<html data-ver="1"><body><script>var a = 1;</script></body></html>\n' > koushu-handan.html
echo 1 > ver.txt
echo 'console.log(1);' > ichi.js
echo 'module.exports = 1;' > tools/t.js
echo 'parts' > parts/README.md
echo 'skill' > .claude/skills/s.md
for i in $(seq 1 12); do echo "kana $i"; done > reports/voice-kana.tsv
for i in $(seq 1 5); do echo "v$i" > "voice/v$i.txt"; done
echo 'doc' > docs/d.md
G add -A; G commit -q -m tane; cd ..
G clone -q --bare tane toi.git
for c in koushu-handan mouichidai/koushu-handan; do
  G clone -q toi.git "$c"
  git -C "$c" config core.hooksPath .githooks
  git -C "$c" config core.autocrlf false
  git -C "$c" config user.name tameshi
  git -C "$c" config user.email tameshi@example.invalid
done
echo "作った：$R（toi $(git -C toi.git rev-parse --short main)）"
