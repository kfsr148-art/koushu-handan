// han-1256.js (w1256) — rows98.txt の 98 件に判を付けて han-98.md を書く（読むだけの表から作る）
'use strict';
const fs = require('fs'), path = require('path');
const D = path.join(__dirname, '..');
const rows = fs.readFileSync(path.join(D, 'rows98.txt'), 'utf8').split(/\r?\n/).filter(Boolean).map(l => l.split('|').map(s => s.trim()));
const KESU = { 3: 'job-sync.js', 11: 'idle-wake.js・snap-ring.js', 18: 'card-gate.js', 19: 'card-gate.js', 20: 'card-gate.js', 23: 'git-push.ps1', 25: 'job-sync.js', 26: 'job-sync.js（kakari.js の床は残した・下）', 27: 'helper-watch.js', 28: 'tsumari-ban.js', 29: 'helper-watch.js', 30: 'helper-watch.js', 31: 'git-push.ps1', 33: 'job-sync.js（kakari.js の床は残した・下）', 34: 'job-sync.js', 35: 'turn-mark.js・job-sync.js', 38: 'push-plan.ps1', 39: 'push-plan.ps1', 40: 'push-plan.ps1', 41: 'job-sync.js', 42: 'job-sync.js', 44: 'tsumari-ban.js', 45: 'tsumari-ban.js', 46: 'tsumari-ban.js', 47: 'tsumari-ban.js', 48: 'bridge-pick.js', 49: 'hotspots-card.js', 50: 'naoshi-add.js・naoshi-bag-hook.js', 51: 'naoshi-bag-hook.js', 52: 'digest-make.js', 53: 'usage-ledger.js', 54: 'usage-ledger.js', 55: 'usage-ledger.js', 56: 'human-op.js', 69: 'skills/caveman/SKILL.md', 71: 'kumo-set.ps1', 72: 'ochita.js', 76: 'yt-shinchaku.js', 77: 'yt-shinchaku.js', 78: 'yt-shinchaku.js', 79: 'bridge-ledger.js', 80: 'bridge-ledger.js', 81: 'frame-owner.js', 83: 'kurabe-check.js', 84: 'tashikame-make.js', 85: 'job-sync.js' };
const MAMORI = { 64: 'block-wait.js は前面の一手の門（hook の見張り）', 68: 'stop-continue.js は Stop の hook（見張り）', 98: '近い字は denial-scan.js の「同じ tool_use_id の断りは一度だけ」＝許しの断りを拾う見張り' };
const naiWhy = b => /CLAUDE/.test(b) ? 'この台の ~/.claude に CLAUDE.md が無い（koushu-handan の CLAUDE.md の作法）'
  : /koushu-handan\/|horidashi|voice-yomi|panel|shireitou/.test(b) ? '~/.claude の外（koushu-handan の本体・パネル・tools・.claude/agents）'
  : /koushu-state/.test(b) ? '~/.claude の外（koushu-state/tools）'
  : /uxplay/.test(b) ? 'この台に uxplay-extra が無い'
  : '~/.claude の台本で字が当たらない（表でも不明）';
const out = ['# 紙 w1256：98 件の判（二代目の台）', '', '| # | 表 | 枠 | 足された字 | 表の場所 | 判 | どこ・訳 |', '|---|---|---|---|---|---|---|'];
const n = { '消した': 0, 'この台に無い': 0, '守りなので残した': 0 };
rows.forEach((c, i) => {
  const k = i + 1; let h, w;
  if (KESU[k]) { h = '消した'; w = KESU[k]; } else if (MAMORI[k]) { h = '守りなので残した'; w = MAMORI[k]; } else { h = 'この台に無い'; w = naiWhy(c[6]); }
  n[h]++;
  out.push('| ' + k + ' | ' + c[1] + ' | ' + c[2] + ' | ' + c[3] + ' | ' + c[6].replace(/\|/g, '／') + ' | ' + h + ' | ' + w + ' |');
});
out.push('', '数：消した ' + n['消した'] + '・この台に無い ' + n['この台に無い'] + '・守りなので残した ' + n['守りなので残した'] + '（計 ' + rows.length + '）');
fs.writeFileSync(path.join(D, 'han-98.md'), out.join('\n') + '\n');
console.log(out[out.length - 1]);
