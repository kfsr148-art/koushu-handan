// hotspots-card.js — 直しの溜まり場の印・片方だけの知らせを札にする（2026-11-26・橋の枠 三百四十五）。
//   koushu-state の雲の走り（hotspots.yml）が senko/hotspot-alerts.json に出した物を、公開の Pages から読み、まだ札にしていない物だけ札にする（同じ物は一度だけ）。
//   ＊三度目の印：その部分と三度の直しの訳を札の頭に出す。片方だけ：「A は変わったが B は変わっていない」を一言。
//   ＊（2026-12-09・枠 566 二）三度目は「直した」commit だけで数える（足した commit は数えない・判じ方は koushu-handan の tools/hotspots.js の頭）。n＝直した数・nAll＝全部。
//   ＊beats-check.js が2分おきに（一時間に一度だけ実際に読む）切り離して呼ぶ。窓は起こさない。札は notify-record.ps1（-Gated）。
//   作り値：HC_HOME・HC_FETCH（alerts の代わりに読む json の道）・HC_NOCARD・HC_NOW
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), https = require('https');
const HOME = process.env.HC_HOME || path.join(os.homedir(), '.claude');
const NOW = Number(process.env.HC_NOW) || Math.floor(Date.now() / 1000);
const NL = String.fromCharCode(10), TAB = String.fromCharCode(9);
const P = f => path.join(HOME, f);
const rd = f => { try { return fs.readFileSync(P(f), 'utf8').replace(/^﻿/, ''); } catch (e) { return ''; } };
const log = m => { try { fs.appendFileSync(P('hotspots-card.log'), new Date(NOW * 1000).toLocaleString('sv-SE') + TAB + m + NL); } catch (e) { } };
function get() {
  if (process.env.HC_FETCH) { return Promise.resolve(JSON.parse(fs.readFileSync(process.env.HC_FETCH, 'utf8'))); }
  return new Promise(res => {
    const rq = https.get('https://kfsr148-art.github.io/koushu-state/senko/hotspot-alerts.json?_=' + NOW, { timeout: 15000, headers: { 'Cache-Control': 'no-cache', 'User-Agent': 'hotspots-card' } }, r => { let b = ''; r.on('data', d => { b += d; }); r.on('end', () => { try { res(r.statusCode === 200 ? JSON.parse(b) : null); } catch (e) { res(null); } }); });
    rq.on('error', () => res(null)); rq.on('timeout', () => { rq.destroy(); res(null); });
  });
}
function card(title, body) {
  if (process.env.HC_NOCARD) { log('（札にしない）' + title); return; }
  const bf = path.join(os.tmpdir(), 'koushu-hc-' + NOW + '-' + Math.floor(Math.random() * 1e6) + '.txt'); fs.writeFileSync(bf, body + NL, 'utf8');
  cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', P('notify-record.ps1'), '-TitleB64', Buffer.from(title, 'utf8').toString('base64'), '-BodyFile', bf, '-Gated'], { encoding: 'utf8', timeout: 150000, windowsHide: true });
  try { fs.unlinkSync(bf); } catch (e) { }
}
async function main() {
  const last = Number(rd('hotspots-card-last.txt').trim()) || 0;
  if (NOW - last < 3600 && !process.env.HC_FETCH) { return; }   // 雲は6時間おきなので、読むのは一時間に一度
  try { fs.writeFileSync(P('hotspots-card-last.txt'), String(NOW)); } catch (e) { }
  const al = await get(); if (!al) { log('alerts が読めなかった'); return; }
  const done = new Set(rd('hotspots-carded.txt').split(NL).filter(Boolean));
  const keep = [];
  // 一度の掃除で札は一通だけ（初回に三十件・二十件が一度に出て、まとめて写すが埋まるのを避ける）。新しい物の数と、多い順の先頭の数件を並べる
  const t3 = (al.third || []).filter(o => !done.has('third|' + o.key)), o1 = (al.oneSided || []).filter(o => !done.has('one|' + o.key));
  if (t3.length || o1.length) {
    const L = [];
    if (t3.length) { L.push('同じ部分の直しが三度目（直近3日）：' + t3.length + ' 件。多い順の先頭：'); t3.sort((x, y) => y.n - x.n).slice(0, 6).forEach(o => L.push('・' + o.file + '｜' + o.part + '｜30日で直し ' + o.n + ' 回' + (typeof o.nAll === 'number' ? '（全部 ' + o.nAll + '）' : '') + '｜直しの訳：' + (o.why || []).map(w => String(w).slice(0, 36)).join(' ／ '))); }
    if (o1.length) { L.push('', '一緒に変わる組の片方だけ変わった直し（直近3日）：' + o1.length + ' 件。先頭：'); o1.slice(0, 6).forEach(o => L.push('・' + String(o.s).slice(0, 50) + '（' + o.sha + '）：' + o.changed + ' は変わったが ' + o.missing + ' は変わっていない（いつもは ' + o.conf + '%）')); }
    // 枠 934：三度目の部品に一枚（docs/buhin/）が無ければ、窓の受信箱に「一枚を作る」を一行だけ入れる。在れば札に置き場を出す。片方だけの組は、同じ組が三度目になった時だけ
    try {
      const BI = require(path.join(__dirname, 'buhin-ichimai.js')), want = [], have = [];
      t3.forEach(o => { const x = BI.find(o.file, o.part); (x ? have : want).push(x ? o.part + '＝' + x.md : o.file + '｜' + o.part); });
      o1.forEach(o => { const c = Array.from(done).filter(k => k.startsWith('one|') && k.endsWith('｜' + o.missing)).length + 1; if (c < 3) { return; } const x = BI.find(o.missing, '組'); if (x) { have.push(o.missing + '＝' + x.md); } });
      if (have.length) { L.push('', '先に読む一枚：' + Array.from(new Set(have)).join('／')); }
      const w = Array.from(new Set(want)).slice(0, 3);
      if (w.length) {
        L.push('', '一枚がまだ無い部品：' + w.join('／') + '（窓の受信箱に「一枚を作る」を入れた）');
        fs.appendFileSync(P('inbox.txt'), '[ ] ' + new Date(NOW * 1000).toLocaleString('sv-SE') + '  【一枚を作る・溜まり場の知らせ（枠 934）】直しが三度目の部品：' + w.join('／') + '。やり方帳（reports/yarikata.md）の「部品の一枚」の手順で docs/buhin/ に一枚ずつ作る。以上' + NL);
      }
    } catch (e) { log('一枚の引きでこけた：' + String(e && e.message || e).slice(0, 80)); }
    L.push('', '一覧は senko/hotspots.md と senko/cochange.md。');
    card('🔁 直しの溜まり場の知らせ（三度目 ' + t3.length + '・片方だけ ' + o1.length + '）', L.join(NL));
    t3.forEach(o => keep.push('third|' + o.key)); o1.forEach(o => keep.push('one|' + o.key));
  }
  keep.forEach(k => { try { fs.appendFileSync(P('hotspots-carded.txt'), k + NL); } catch (e) { } });
  log('札 ' + keep.length + ' 件');
}
main().catch(e => log('例外：' + String(e && e.message || e).slice(0, 80)));
