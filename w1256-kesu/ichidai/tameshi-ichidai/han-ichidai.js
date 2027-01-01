// han-ichidai.js (w1281 段3) — han-98.md の 98 件を、一代目の本物 ~/.claude の字で一件ずつ見る。読むだけ（本物は読むだけ・書くのは han-ichidai.tsv だけ）。
//   node han-ichidai.js   → 件ごとに「消えた／元から無い／残る（道:行）／守りで残る」を han-ichidai.tsv に書いて数を出す
//   消した 46 件：その決めの字（二代目の ni-mae で消した字から取った印）を、一代目の消す前（ichidai/mae）と本物（~/.claude）で grep。
//     mae にあって本物に無い＝消えた／mae にも無い＝元から無い（一代目は前から持っていない）／本物にある＝残る
//   この台に無い 49 件：CLAUDE＝~/.claude/CLAUDE.md が在るか・外の道＝その名の台本が ~/.claude に在るか・不明＝印の字を ~/.claude の .js/.ps1/.md 全部で grep
//   守り 3 件：本物に残っているか（残るのが判の通り）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const D = path.join(__dirname, '..'), H = path.join(os.homedir(), '.claude');
const rd = p => { try { return fs.readFileSync(p, 'utf8').replace(/\r/g, ''); } catch (e) { return null; } };
const real = n => n === 'caveman-SKILL.md' ? path.join(H, 'skills', 'caveman', 'SKILL.md') : path.join(H, n);
const hits = (txt, re) => { if (txt == null) { return null; } const o = []; txt.split('\n').forEach((l, i) => { if (re.test(l)) { o.push(i + 1); } }); return o; };
// 件 → [[台本, 印の正規表現], ...]
const K = {
  3: [['job-sync.js', /recentActuals|medianMin|mikomi-hint/]],
  11: [['idle-wake.js', /snap-ring/], ['snap-ring.js', /SR_KEEP|直近6枚|5分おき/]],
  18: [['card-gate.js', /使用量の見込み/]],
  19: [['card-gate.js', /保留|先送り|推しが「後で」/]],
  20: [['card-gate.js', /後ろに字を付けない|\(ヨシを送る\|直して\|後で\|やめる\)\[ \\t　\]\*\$/]],
  23: [['git-push.ps1', /最大5回|\$i -le 5|120秒/]],
  25: [['job-sync.js', /SLOTS/]],
  26: [['job-sync.js', /MEM_MIN|1\.5 \* 1024/]],
  27: [['helper-watch.js', /stripRedo|出し直し ' \+ n|helper-redo/]],
  28: [['tsumari-ban.js', /NOW - p\.t0 >= 180|受領3分/]],
  29: [['helper-watch.js', /二度落ちた|fails\.length >= 2/]],
  30: [['helper-watch.js', /resetAt|HW_FREE|FREE < MEM_MIN/]],
  31: [['git-push.ps1', /Pow\(2|3・6・12・24/]],
  33: [['job-sync.js', /SLOTS|1\.5GB|MEM_MIN/]],
  34: [['job-sync.js', /die\(7|20分を超える枠は/]],
  35: [['turn-mark.js', /step-clock|段が10分を超えた/], ['job-sync.js', /10分を超えた時の割り直し/]],
  38: [['push-plan.ps1', /PUSH_HUMAN_RE|本人の手が要る物/]],
  39: [['push-plan.ps1', /Step-WinStallGate|PUSH_REVIVE_GAP|win-stall-hold/]],
  40: [['push-plan.ps1', /Test-WinDup30|PUSH_DUP_SEC|30分の間引き/]],
  41: [['job-sync.js', /見込み20分以下/]],
  42: [['job-sync.js', /2分を過ぎ/]],
  44: [['tsumari-ban.js', /② 急ぎ|急ぎ.{0,20}3分/]],
  45: [['tsumari-ban.js', /③ 空回り|spinInfo/]],
  46: [['tsumari-ban.js', /④ 受領3分|受領3分超/]],
  47: [['tsumari-ban.js', /tsumari-draft|一日に三度/]],
  48: [['bridge-pick.js', /HO\.open|ntfy で一度だけ鳴らす|human-op-open/]],
  49: [['hotspots-card.js', /枠 566|「直した」commit だけ/]],
  50: [['naoshi-add.js', /最大5件|slice\(0, 5\)|slice\(0, 30\)/], ['naoshi-bag-hook.js', /30行まで|lines\.slice\(0, 30\)/]],
  51: [['naoshi-bag-hook.js', /naoshi-bag-seen|GAP|30分に一度/]],
  52: [['digest-make.js', /digestNorm|digestStampSec|15分に一度/]],
  53: [['usage-ledger.js', /7 \* 864e5|7日より古い|生・7日/]],
  54: [['usage-ledger.js', /--budget|budgetEnd = t0/]],
  55: [['usage-ledger.js', /trouble\.md|3日続けて/]],
  56: [['human-op.js', /notBefore/]],
  69: [['caveman-SKILL.md', /本人が読む札・枠・パネル・知らせ・報告には使わない|短くしすぎない/]],
  71: [['kumo-set.ps1', /枠 918|runid'\] = 'local:/]],
  72: [['ochita.js', /24時間|後で成功した時|seen\[w\]/]],
  76: [['yt-shinchaku.js', /baseline|st\.since|始めた日より前/]],
  77: [['yt-shinchaku.js', /YT_DAILY_MAX|MAX2|d\.kicked|一日に起こす本数/]],
  78: [['yt-shinchaku.js', /sentDays|一通にまとめ/]],
  79: [['bridge-ledger.js', /isTashi|--tashi|二度目の鈴/]],
  80: [['bridge-ledger.js', /書かずに止めた|sp\.err|何も書かずに止まる/]],
  81: [['frame-owner.js', /theirs|同じ書き物に触る枠だけ並べ|kind: 'same'/]],
  83: [['kurabe-check.js', /Get-PatrolBellNo|雲の見回りの鈴でない|見回り-\[0-9\]/]],
  84: [['tashikame-make.js', /junOf|typeLine|5 分を過ぎ/]],
  85: [['job-sync.js', /uraStop|3 回で止める|3 回続けて/]]
};
const MAMORI = { 64: ['block-wait.js', /枠 877|N秒|秒/], 68: ['stop-continue.js', /残り|待ち/], 98: ['denial-scan.js', /tool_use_id/] };
const FUMEI = { 2: /ゲージ/, 91: /番地.{0,30}読み直/, 92: /同じ記録.{0,10}二度/, 95: /03:00|3:15/, 96: /同じ止まりは二度/ };
// 外の道の名（~/.claude に同じ名の台本が在るか）
const SOTO = { 10: 'panel-core.js', 14: 'senko-watch.js', 15: 'senko-watch.js', 21: 'phone-gate.js', 24: 'panel.html', 36: 'shireitou.md', 37: 'voice-yomi-gate.js', 43: 'shireitou.md', 67: 'horidashi.js', 70: 'horidashi.js', 89: 'panel-view.js', 90: 'panel-view.js', 93: 'panel-view.js', 94: 'panel-view.js', 97: 'panel-core.js' };
const rows = rd(path.join(D, '..', 'han-98.md')).split('\n').filter(l => /^\| [0-9]+ \|/.test(l)).map(l => l.split('|').map(s => s.trim()));
const allTxt = (() => { const o = []; fs.readdirSync(H).filter(n => /\.(js|ps1|md)$/.test(n)).forEach(n => { const t = rd(path.join(H, n)); if (t) { o.push([n, t]); } }); return o; })();
const out = ['#\t判\t一代目の見\tどこ'];
const n = {};
const add = (k, h, see, where) => { n[see] = (n[see] || 0) + 1; out.push(k + '\t' + h + '\t' + see + '\t' + where); };
rows.forEach(c => {
  const k = Number(c[1]), h = c[6];
  if (h === '消した') {
    const parts = (K[k] || []).map(([f, re]) => { const m = hits(rd(path.join(D, 'mae', f)), re), r = hits(rd(real(f)), re); return { f, m, r }; });
    if (!parts.length) { add(k, h, '印なし', ''); return; }
    const left = parts.filter(p => p.r && p.r.length);
    if (left.length) { add(k, h, '残る', left.map(p => p.f + ':' + p.r.join(',')).join('・')); return; }
    const was = parts.filter(p => p.m && p.m.length);
    add(k, h, was.length ? '消えた' : '元から無い', parts.map(p => p.f + '（前 ' + (p.m ? p.m.length : '無') + '・今 0）').join('・'));
  } else if (h === '守りなので残した') {
    const [f, re] = MAMORI[k]; const r = hits(rd(path.join(H, f)), re);
    add(k, h, r && r.length ? '守りで残る' : '守りの台本が無い', f + (r ? ':' + r.slice(0, 3).join(',') : '（無い）'));
  } else {
    if (/^CLAUDE/.test(c[5])) { const e = fs.existsSync(path.join(H, 'CLAUDE.md')); add(k, h, e ? '残る' : '元から無い', '~/.claude/CLAUDE.md ' + (e ? '在る' : '無い')); }
    else if (SOTO[k]) { const e = fs.existsSync(path.join(H, SOTO[k])); add(k, h, e ? '残る' : '元から無い', '~/.claude/' + SOTO[k] + ' ' + (e ? '在る' : '無い')); }
    else if (FUMEI[k]) { const g = []; allTxt.forEach(([f, t]) => { const r = hits(t, FUMEI[k]); if (r.length) { g.push(f + ':' + r.slice(0, 3).join(',')); } }); add(k, h, g.length ? '残る' : '元から無い', g.length ? g.slice(0, 4).join('・') : '印 ' + FUMEI[k].source + ' は ~/.claude の .js/.ps1/.md に 0'); }
    else { add(k, h, '印なし', c[5]); }
  }
});
fs.writeFileSync(path.join(__dirname, 'han-ichidai.tsv'), out.join('\n') + '\n');
console.log(Object.keys(n).map(x => x + ' ' + n[x]).join('・') + '（計 ' + rows.length + '）');
out.filter(l => /\t(残る|印なし|守りの台本が無い)\t/.test(l)).forEach(l => console.log(l));
