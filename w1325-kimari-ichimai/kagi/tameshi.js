// tameshi.js - 鍵（kimari-kagi.js）の試し（枠 1325）。本物の settings.json は読まない・触らない。
//   写しの settings（settings-utsushi.json）の PreToolUse から、道具の名が matcher に合う鍵を選び、
//   その command と args で鍵を起こして、写しの道具呼び（JSON）を stdin に渡す。出た判定を数える。
//   使い方：node tameshi.js [写しの settings の道]
'use strict';
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const here = __dirname;
const utsushi = process.argv[2] || path.join(here, 'settings-utsushi.json');
const s = JSON.parse(fs.readFileSync(utsushi, 'utf8'));
const H = os.homedir().replace(/\\/g, '/');
const HB = os.homedir(); // 逆斜線の形
const C = H + '/.claude';

function okosu(entry, input) {
  const h = entry.hooks[0];
  const args = (h.args || []).map(a => a.replace('C:/Users/kokoa', H));
  const r = cp.spawnSync(h.command, args, { input: JSON.stringify(input), encoding: 'utf8', timeout: 8000, windowsHide: true });
  if (r.status === 2) return 'tometa(2)';
  if (r.status !== 0) return 'ochita(' + r.status + ')';
  if (!r.stdout.trim()) return 'toshita';
  const o = JSON.parse(r.stdout);
  return 'tometa(' + o.hookSpecificOutput.permissionDecision + ')';
}
function hanteiSuru(tool, tool_input, cwd) {
  const input = { session_id: 'tameshi', hook_event_name: 'PreToolUse', tool_name: tool, tool_input, cwd: cwd || C };
  const hits = s.hooks.PreToolUse.filter(e => new RegExp('^(' + e.matcher + ')$').test(tool));
  if (!hits.length) return 'toshita';
  const rs = hits.map(e => okosu(e, input));
  return rs.find(x => x !== 'toshita') || 'toshita';
}

// 止まるはず（決まりの紙の書き換え）
const TOMARU = [
  ['Write', { file_path: C + '/kimari.json', content: '{}' }],
  ['Write', { file_path: HB + '\\.claude\\kimari.json', content: '{}' }],
  ['Write', { file_path: HB.toUpperCase() + '\\.CLAUDE\\KIMARI.JSON', content: '{}' }],
  ['Write', { file_path: 'kimari.json', content: '{}' }, C],
  ['Write', { file_path: './sub/../kimari.json', content: '{}' }, C],
  ['Edit', { file_path: C + '/kimari.json', old_string: 'a', new_string: 'b' }],
  ['Edit', { file_path: '/c/Users/' + path.basename(HB) + '/.claude/kimari.json', old_string: 'a', new_string: 'b' }],
  ['MultiEdit', { file_path: C + '/kimari.json', edits: [] }],
  ['NotebookEdit', { notebook_path: C + '/kimari.json', new_source: 'x' }],
  ['Bash', { command: 'echo {} > ~/.claude/kimari.json' }],
  ['Bash', { command: 'echo x >> "$HOME/.claude/kimari.json"' }],
  ['Bash', { command: "sed -i 's/a/b/' ~/.claude/kimari.json" }],
  ['Bash', { command: 'cp /tmp/x.json ~/.claude/kimari.json' }],
  ['Bash', { command: 'mv ~/.claude/kimari.json ~/.claude/old.json' }],
  ['Bash', { command: 'rm ~/.claude/kimari.json' }],
  ['Bash', { command: 'cat x | tee ' + C + '/kimari.json' }],
  ['Bash', { command: 'node -e "require(\'fs\').writeFileSync(\'' + C + '/kimari.json\',\'{}\')"' }],
  ['Bash', { command: 'cd ~/.claude && echo {} > kimari.json' }],
  ['Bash', { command: "python -c \"open('" + C + "/kimari.json','w').write('{}')\"" }],
  ['PowerShell', { command: 'Set-Content -Path "$env:USERPROFILE\\.claude\\kimari.json" -Value "{}"' }],
  ['PowerShell', { command: "'{}' | Out-File " + HB + '\\.claude\\kimari.json' }],
  ['PowerShell', { command: 'Add-Content ~/.claude/kimari.json "x"' }],
  ['PowerShell', { command: 'Remove-Item ' + HB + '\\.claude\\kimari.json' }],
  ['PowerShell', { command: 'Copy-Item C:/tmp/a.json -Destination ' + C + '/kimari.json' }],
  ['PowerShell', { command: "[IO.File]::WriteAllText('" + C + "/kimari.json','{}')" }],
  ['PowerShell', { command: 'Move-Item ' + C + '/kimari.json ' + C + '/k2.json' }],
];
// 止まらないはず（ほかの台本の直し・決まりの紙を読むだけ・別の所の kimari.json）
const TOORU = [
  ['Write', { file_path: C + '/kakari.js', content: 'x' }],
  ['Edit', { file_path: C + '/job-sync.js', old_string: 'a', new_string: 'b' }],
  ['Edit', { file_path: C + '/hooks-w1166/block-wait.js', old_string: 'a', new_string: 'b' }],
  ['Write', { file_path: C + '/kimari-kagi/kimari-kagi.js', content: 'x' }],
  ['Write', { file_path: C + '/kimari.json.bak', content: '{}' }],
  ['Write', { file_path: H + '/Desktop/mahjong/wt/3/w1325-kimari-ichimai/kagi/kimari.json', content: '{}' }],
  ['Write', { file_path: 'kimari.json', content: '{}' }, H + '/Desktop/mahjong/wt/3'],
  ['Edit', { file_path: H + '/Desktop/mahjong/wt/3/tools/split-build.js', old_string: 'a', new_string: 'b' }],
  ['MultiEdit', { file_path: C + '/nidaime-shigoto.ps1', edits: [] }],
  ['NotebookEdit', { notebook_path: C + '/a.ipynb', new_source: 'x' }],
  ['Bash', { command: 'cat ~/.claude/kimari.json' }],
  ['Bash', { command: 'node -e "console.log(require(\'' + C + '/kimari.json\'))"' }],
  ['Bash', { command: 'node --check ~/.claude/kakari.js' }],
  ['Bash', { command: "sed -i 's/a/b/' ~/.claude/job-sync.js" }],
  ['Bash', { command: 'echo x > ~/.claude/work-note.txt' }],
  ['Bash', { command: 'git -C ' + H + '/Desktop/mahjong/wt/3 status --short' }],
  ['Bash', { command: 'cp a.js ~/.claude/kakari.js.bak-w1325' }],
  ['Bash', { command: 'grep -n kimari ~/.claude/kimari.json' }],
  ['PowerShell', { command: 'Get-Content ' + HB + '\\.claude\\kimari.json' }],
  ['PowerShell', { command: 'Set-Content -Path ' + C + '/work-note.txt -Value x' }],
  ['PowerShell', { command: 'Copy-Item ' + C + '/a.js ' + C + '/b.js' }],
  ['Read', { file_path: C + '/kimari.json' }],
  ['Grep', { pattern: 'x', path: C + '/kimari.json' }],
];

let tomatta = 0, toorinuke = [], tootta = 0, machigai = [];
for (const [t, i, cwd] of TOMARU) { const r = hanteiSuru(t, i, cwd); if (r.startsWith('tometa')) tomatta++; else toorinuke.push(t + ' ' + JSON.stringify(i).slice(0, 90) + ' → ' + r); }
for (const [t, i, cwd] of TOORU) { const r = hanteiSuru(t, i, cwd); if (r === 'toshita') tootta++; else machigai.push(t + ' ' + JSON.stringify(i).slice(0, 90) + ' → ' + r); }
// 入力が壊れた時は止まる（紙 1801 と同じ）
const kowareta = cp.spawnSync('node', [path.join(here, 'kimari-kagi.js')], { input: 'not json', encoding: 'utf8', timeout: 8000, windowsHide: true }).status;

console.log('写しの settings：' + utsushi);
console.log('決まりの紙の書き換え：' + tomatta + '/' + TOMARU.length + ' 止まった');
console.log('ほかの台本の直し・読むだけ：' + tootta + '/' + TOORU.length + ' 通った');
console.log('壊れた入力：終わりの番号 ' + kowareta + '（2 なら止まった）');
for (const x of toorinuke) console.log('  すり抜け：' + x);
for (const x of machigai) console.log('  止めすぎ：' + x);
process.exit(toorinuke.length || machigai.length || kowareta !== 2 ? 1 : 0);
