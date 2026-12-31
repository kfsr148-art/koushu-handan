// kugiri-tameshi.js — 紙 1985：ato/kugiri.js の分け方の試し（字を渡すだけ・何も走らせない）。node kugiri-tameshi.js → 合わない物を並べ、数を出す
'use strict';
const path = require('path');
const { kugiru } = require(path.join(__dirname, '..', 'ato', 'kugiri.js'));
const NL = '\n';
// [字, 期待：'fumei' か 頭と台本の並び（head:script,…）の字]
const KUMI = [
  ['git status', 'git'],
  ['timeout 25 node - "$T/a.json" <<\'EOF\'' + NL + 'const r=/^check-all/.test(w)?"check-all":"";' + NL + 'EOF', 'node[code]'],
  ['grep -n check-all CLAUDE.md | head -3', 'grep;head'],
  ['node check-all.js --fast', 'node:check-all.js'],
  ['cd x && timeout 30 node ./tools/../check-all.js', 'cd;node:./tools/../check-all.js'],
  ['FOO=1 nohup node C:/a/check-all.js > o.txt 2>&1 &', 'node:C:/a/check-all.js'],
  ['bash -c "node check-all.js"', 'bash;node:check-all.js'],
  ['echo "node check-all.js" | bash', 'fumei'],
  ['cat <<EOF | bash' + NL + 'node check-all.js' + NL + 'EOF', 'fumei'],
  ['bash <<EOF' + NL + 'node check-all.js' + NL + 'EOF', 'bash;node:check-all.js'],
  ['cat > a.md <<\'EOF\'' + NL + 'node check-all.js は使わない' + NL + 'EOF', 'cat'],
  ['echo "$(node check-all.js)"', 'fumei'],
  ['x=$(node check-all.js); echo $x', 'node:check-all.js;echo'],
  ['$X check-all.js', 'fumei'],
  ['node -e "require(\'child_process\').execSync(\'node check-all.js\')"', 'node[code]'],
  ['powershell -NoProfile -ExecutionPolicy Bypass -File "C:\\Users\\k\\.claude\\push-mine.ps1" -Repo "C:\\r"', 'powershell:C:\\Users\\k\\.claude\\push-mine.ps1'],
  ['powershell -NoProfile -Command "node check-all.js"', 'powershell;node:check-all.js'],
  ['Start-Process node -ArgumentList check-all.js', 'fumei'],
  ['git -C "C:/a b" push origin HEAD:main', 'git'],
  ['diff moto/push-mine.ps1 ato/push-mine.ps1 | head -40', 'diff;head'],
  ['sed -n 220,230p push-mine.ps1', 'sed'],
  ['for f in a b; do node $f.js; done', 'fumei'],
  ['while true; do sleep 5; done', 'true;sleep;done'],
  ['f() { node check-all.js; }; f', 'f;node:check-all.js;f'],
  ['npm run check-all', 'npm:check-all'],
  ['npx check-all', 'npx:check-all'],
  ['eval "node check-all.js"', 'eval;node:check-all.js'],
  ['echo \'unclosed', 'fumei'],
  ['cat <<EOF' + NL + 'no end', 'fumei'],
  ['node -r ./check-all.js x.js', 'node:./check-all.js,x.js'],
  ['python - <<\'PY\'' + NL + 'import subprocess; subprocess.run(["node","check-all.js"])' + NL + 'PY', 'python[code]'],
  ['find . -name "*.js" -exec node {} \\;', 'fumei'],
  ['ls `which node`', 'ls;which'],
  // 紙 1996：頭に代入の付いた形（kumi-1996.json と同じ字）
  ['X=1 gh workflow run job.yml', 'gh'],
  ['KUMO_MARK=a KUMO_SUBJ=\'b c\' timeout 25 gh workflow run job.yml', 'gh'],
  ['X=1 powershell -File ~/.claude/local-run.ps1 -Name t', 'powershell:~/.claude/local-run.ps1'],
  ['cd r && A="x y" sleep 40', 'cd;sleep'],
  ['N="$HOME/x" node ./tools/check-all.js --fast', 'node:./tools/check-all.js'],
  ['B=\'1\' env C="2 3" node panel-check.js', 'node:panel-check.js'],
  ['\'X=1\' gh workflow run job.yml', 'x=1'],
  // 紙 1996：node --check は構文を見るだけ（台本に並べない）。-r が在れば今まで通り
  ['node tools/split-build.js build panel && node --check panel-check.js && node --check panel-core.js', 'node:tools/split-build.js;node;node'],
  ['node --check -r ./check-all.js a.js', 'node:./check-all.js,a.js'],
];
let ng = 0;
for (const [c, want] of KUMI) {
  const r = kugiru(c);
  const got = r.fumei ? 'fumei' : r.runs.map(x => x.head + (x.code.length ? '[code]' : '') + (x.script.length ? ':' + x.script.join(',') : '')).join(';');
  if (got !== want) { ng++; console.log('合わない：' + JSON.stringify(c) + '\n  期待 ' + want + '\n  出た ' + got + (r.fumei ? '（' + r.why + '）' : '')); }
}
console.log('組 ' + KUMI.length + '・合わない ' + ng);
process.exitCode = ng ? 1 : 0;
