#!/usr/bin/env node
/* hotspots.js — 直しの溜まり場と、一緒に変わる組（2026-11-26・橋の枠 三百四十五・本人の決め・数えて知らせるだけで何も直さない）。
   本体・パネル・口調表（advice-tone-core.js）の直しの記録（git の履歴）から、
     ①同じ部分（関数・節の単位）が何度直されたかを数え、多い順に senko/hotspots.md に並べる。30日のうちに同じ部分の直しが三度目になったら、
        その部分と三度の直しの訳（commit の題）を印にして hotspot-alerts.json に出す（VAIO が札の頭に出す）。
     ②いつも同じ直しで一緒に変わる組（ファイルの組）を拾って senko/cochange.md に表にし、直近3日の直しで片方だけ変わった物があれば hotspot-alerts.json に出す（VAIO が札で一言知らせる）。
   ＊読むだけ。雲で回す（koushu-state の hotspots.yml・履歴を全部取った koushu-handan の写しの上で）。VAIO では回さない（履歴が大きく、git が重い）。
   ＊部分の名は、差分の見出し（@@ … @@ の後ろ）に出る関数・const・window.xxx の行（diff の xfuncname を hotspots.yml が .git/info/attributes で当てる）。見つからない所は「（見出し無し）」。
   ＊（2026-12-09・枠 566 二）変わった訳を「足した」と「直した」に分け、**三度目の数え（印）は「直した」commit だけで数える**。行を足すたびに同じ関数へ手が入るのは溜まり場の印にしない。
     判じ方（commit の題の言葉だけで判じる・kind()）：
       ・題に直しの言葉があれば「直した」…… 直す・直し・直した・直る（直[すしさせっる]）・落ち・誤（誤り・誤って・誤判定）・戻す・戻し（戻[すしさ]）・壊れ・取り違え・漏れ・塞ぐ
         ＊直しの言葉に見えて直しでない字は先に外す：直近・直下・直後・直前・直接・取り直・撮り直・読み直・出し直・やり直し（「取り直しの番号」等）
       ・直しの言葉が無ければ「足した」…… 足す・出す・新しく・加える・増やす・入れる などを含む題も、どの言葉も無い題も「足した」（数えない側）
       ・両方あれば「直した」（直しを含む commit は数える）
     hotspots.md には部分ごとに「N 回（直した M・足した K）」を並べ、印（三度目以上）は直した M で付ける。hotspot-alerts.json の third の n は直した数（nAll＝全部・nAdd＝足した数）、why は直した三度の題。
   使い方  node tools/hotspots.js <履歴を持つ koushu-handan の置き場> <出し先の senko フォルダ> [--days 30] [--now <epoch 秒>]
           node tools/hotspots.js --kind "<commit の題>" …   … 題ごとに「直した／足した」を出すだけ（判じ方の確かめ） */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
const NOT_FIX = /直近|直下|直後|直前|直接|取り直|撮り直|読み直|出し直|やり直/g, FIX = /直[すしさせっる]|落ち|誤|戻[すしさ]|壊れ|取り違え|漏れ|塞/;
const kind = s => FIX.test(String(s || '').replace(NOT_FIX, '')) ? '直した' : '足した';   // 枠 566 二：判じ方は頭の注
if (a[0] === '--kind') { a.slice(1).forEach(s => console.log(kind(s) + '\t' + s)); process.exit(0); }
const REPO = path.resolve(a[0] || '.'), OD = path.resolve(a[1] || '.'), DAYS = Number(opt('--days')) || 30, NOW = Number(opt('--now')) || Math.floor(Date.now() / 1000);
const BODY = ['koushu-handan.html', 'panel.html', 'panel-core.js', 'advice-tone-core.js'];
const CO = ['koushu-handan.html', 'panel.html', 'panel-core.js', 'panel-view.js', 'panel-check.js', 'advice-tone-core.js', 'serifu.txt', 'serifu-adv.txt', 'ver.txt', 'panel-ver.txt', 'voice-advice-dial.json', 'voice-used.txt', 'widget-check.js', 'usage-widget.html', 'usage-widget-loader.js', 'check.js'];
const git = (args, ms) => cp.spawnSync('git', ['-C', REPO].concat(args), { encoding: 'utf8', maxBuffer: 1 << 30, timeout: ms || 600000 });
const z2 = n => (n < 10 ? '0' : '') + n;
const day = t => { const d = new Date((t + 9 * 3600) * 1000); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + ' ' + z2(d.getUTCHours()) + ':' + z2(d.getUTCMinutes()); };
const stamp = t => { const d = new Date((t + 9 * 3600) * 1000); return d.getUTCFullYear() + '-' + z2(d.getUTCMonth() + 1) + '-' + z2(d.getUTCDate()) + ' ' + z2(d.getUTCHours()) + ':' + z2(d.getUTCMinutes()); };
/* ① 同じ部分の直し */
const since30 = NOW - DAYS * 86400;
const r1 = git(['log', '--since=' + since30, '--no-merges', '--format=@@C%H%x09%ct%x09%s', '-p', '-U0', '--no-color', '--'].concat(BODY));
if (r1.status !== 0) { console.error('git log が落ちた：' + String(r1.stderr).slice(0, 200)); process.exit(3); }
const parts = {};   // 名 → { commits: Map(sha → {t, s}) }
let cur = null, file = '';
String(r1.stdout).split('\n').forEach(l => {
  if (l.startsWith('@@C')) { const c = l.slice(3).split('\t'), s0 = c.slice(2).join('\t') || ''; cur = { sha: c[0], t: Number(c[1]), s: s0.slice(0, 90), k: kind(s0) }; return; }
  if (l.startsWith('+++ b/')) { file = l.slice(6); return; }
  if (cur && l.startsWith('@@ ')) {
    const m = /^@@ [^@]*@@\s?(.*)$/.exec(l); let h = (m && m[1] || '').trim();
    const nm = /(function\s+[A-Za-z0-9_$]+|const\s+[A-Za-z_$][A-Za-z0-9_$]*|window\.[A-Za-z0-9_$]+|let\s+[A-Za-z_$][A-Za-z0-9_$]*|var\s+[A-Za-z_$][A-Za-z0-9_$]*)/.exec(h);
    h = nm ? nm[1] : (h ? h.slice(0, 30) : '（見出し無し）');
    const key = file + '｜' + h; const o = parts[key] || (parts[key] = { file: file, part: h, commits: new Map() });
    if (!o.commits.has(cur.sha)) { o.commits.set(cur.sha, { t: cur.t, s: cur.s, k: cur.k }); }
  }
});
const list = Object.values(parts).map(o => { const cs = [...o.commits.values()].sort((x, y) => x.t - y.t), fx = cs.filter(c => c.k === '直した'); return { file: o.file, part: o.part, n: o.commits.size, nFix: fx.length, nAdd: o.commits.size - fx.length, cs: cs, fx: fx }; }).filter(o => o.part !== '（見出し無し）' || o.n >= 3).sort((x, y) => y.n - x.n || x.part.localeCompare(y.part));
const third = list.filter(o => o.nFix >= 3 && o.fx[2].t >= NOW - 3 * 86400);   // 三度目の「直した」が直近3日に入った部分（枠 566 二：足した commit は数えない）
const H = ['# 直しの溜まり場（センコ用・数えて知らせるだけ）', '', '書いた刻：' + stamp(NOW) + '（日本時間）', '見る範囲：本体・パネル・口調表（' + BODY.join('・') + '）の直近 ' + DAYS + ' 日の直し（commit ' + new Set([].concat(...list.map(o => o.cs.map(c => c.t + c.s)))).size + ' 件の変わった部分を数えた）', '', '## 直しが多い部分（同じ部分に入った commit の数・多い順）', ''];
list.slice(0, 40).forEach(o => H.push('- ' + o.n + ' 回（直した ' + o.nFix + '・足した ' + o.nAdd + '）｜' + o.file + '｜' + o.part + (o.nFix >= 3 ? '｜直し三度目以上' : '') + '｜' + o.cs.slice(-3).map(c => day(c.t) + ' ［' + c.k + '］' + c.s.slice(0, 40)).join(' ／ ')));
H.push('', '## 三度目になった部分（直近3日に三度目の「直した」が入った物・足した commit は数えない）', '');
if (!third.length) { H.push('なし'); } else { third.forEach(o => H.push('- ' + o.file + '｜' + o.part + '｜直した ' + o.nFix + ' 回（全部 ' + o.n + '）｜三度の直しの訳：' + o.fx.slice(0, 3).map(c => day(c.t) + ' ' + c.s).join(' ／ '))); }
fs.mkdirSync(OD, { recursive: true });
fs.writeFileSync(path.join(OD, 'hotspots.md'), H.join('\n') + '\n', 'utf8');
/* ② 一緒に変わる組 */
const since90 = NOW - 90 * 86400;
const r2 = git(['log', '--since=' + since90, '--no-merges', '--name-only', '--format=@@C%H%x09%ct%x09%s', '--'].concat(CO));
const commits = []; let cc = null;
String(r2.stdout).split('\n').forEach(l => { if (l.startsWith('@@C')) { const c = l.slice(3).split('\t'); cc = { sha: c[0], t: Number(c[1]), s: (c.slice(2).join('\t') || '').slice(0, 90), files: new Set() }; commits.push(cc); } else if (cc && l.trim() && CO.indexOf(l.trim()) >= 0) { cc.files.add(l.trim()); } });
const cnt = {}, co = {};
commits.forEach(c => { const fs_ = [...c.files]; fs_.forEach(f => { cnt[f] = (cnt[f] || 0) + 1; fs_.forEach(g => { if (f !== g) { const k = f + '→' + g; co[k] = (co[k] || 0) + 1; } }); }); });
const pairs = Object.keys(co).map(k => { const [f, g] = k.split('→'); return { f: f, g: g, n: co[k], base: cnt[f], conf: co[k] / cnt[f] }; }).filter(p => p.base >= 5 && p.conf >= 0.7).sort((x, y) => y.conf - x.conf || y.base - x.base);
const C = ['# 一緒に変わる組（センコ用・数えて知らせるだけ）', '', '書いた刻：' + stamp(NOW) + '（日本時間）', '見る範囲：直近90日の commit ' + commits.length + ' 件・ファイル ' + CO.length + ' 本', '読み方：「A を直した commit の何割で B も直されたか」。5回以上直された A で7割以上の組だけ並べる。', '', '## いつも一緒に変わる組（A→B・割合・A の直しの数）', ''];
pairs.slice(0, 40).forEach(p => C.push('- ' + p.f + ' → ' + p.g + '｜' + Math.round(p.conf * 100) + '%（' + p.n + '／' + p.base + '）'));
const strong = pairs.filter(p => p.base >= 8 && p.conf >= 0.8);
const oneSided = [];
commits.filter(c => c.t >= NOW - 3 * 86400).forEach(c => { strong.forEach(p => { if (c.files.has(p.f) && !c.files.has(p.g)) { oneSided.push({ sha: c.sha.slice(0, 9), s: c.s, changed: p.f, missing: p.g, conf: Math.round(p.conf * 100), t: c.t }); } }); });
C.push('', '## 直近3日の直しで、片方だけ変わった物（A→B が8割以上の組で、A だけ変わった commit）', '');
if (!oneSided.length) { C.push('なし'); } else { oneSided.slice(0, 30).forEach(x => C.push('- ' + day(x.t) + ' ' + x.sha + ' ' + x.s + '｜' + x.changed + ' は変わったが ' + x.missing + ' は変わっていない（いつもは ' + x.conf + '% で一緒）')); }
fs.writeFileSync(path.join(OD, 'cochange.md'), C.join('\n') + '\n', 'utf8');
const alerts = { at: NOW, third: third.map(o => ({ key: o.file + '｜' + o.part + '｜' + o.fx[2].t, file: o.file, part: o.part, n: o.nFix, nAll: o.n, nAdd: o.nAdd, why: o.fx.slice(0, 3).map(c => c.s) })), oneSided: oneSided.map(x => ({ key: x.sha + '｜' + x.missing, sha: x.sha, s: x.s, changed: x.changed, missing: x.missing, conf: x.conf })) };
fs.writeFileSync(path.join(OD, 'hotspot-alerts.json'), JSON.stringify(alerts, null, 1), 'utf8');
console.log('部分 ' + list.length + '・三度目（直した） ' + third.length + '・足した commit ' + new Set(list.flatMap(o => o.cs.filter(c => c.k === '足した').map(c => c.t + c.s))).size + '・組 ' + pairs.length + '・片方だけ ' + oneSided.length + '・commit(30日) ' + new Set(list.flatMap(o => o.cs.map(c => c.t + c.s))).size + '・commit(90日) ' + commits.length);
