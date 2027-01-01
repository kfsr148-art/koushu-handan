// kurabe-check.js — 枠 970（2026-12-22 本人「なんで比べないんだ」「それをやれよ」「今すぐやれよ」）：センコの鈴に、待ちの枠と比べた表（枝 senko の senko/kurabe.md）が付いているかを判じる所は、ここ一つ。
//   ＊呼び手：senko-peek.js（Check-SenkoBell が鈴の変わりを見て呼ぶ）。本当の鈴で、雲の見回りの鈴でない時だけ judge を当てる。黒い窓に本人が打った言葉はここを通らない。
//   ＊表の形（センコが鈴と同じ一回の書き込みで senko/kurabe.md に書く）：
//       送る枠: 970
//       鈴の刻: 2026-12-22 17:03
//       枠 958／同じ所を触る／後／inbox-watch.ps1 を両方が直す
//       枠 967／触らない／同時／触る書き物が重ならない
//     一行に一枠で「枠の番号／同じ所を触るか／前・後・一緒・同時のどれか／訳」。区切りは ／ か | （表の形の | 行も読む）。
//   ＊確かめる事：①表がある ②頭の「鈴の刻」が鈴の字の頭の刻（YYYY-MM-DD HH:MM）と同じ（前の表の使い回しを通さない） ③台帳（orders-open.tsv）の未了の枠（番号の読める行）が全部、形の揃った行で表にある。
//     未了の数え方は orders-count.js（isOpen・openRows・frameNo）をそのまま使う（二重に作らない）。後の枠が引き継いだ行（未了：引き継ぎ先／一件目と同じ）と、送る枠そのものは求めない。
//   ＊足りない時：kurabe-ng.json に { ok:false, at, bell, why, missing } を書く。パネルの赤い行（inbox-watch.ps1 の warn）と digest の頭がこれを読む。揃った時・見回りの鈴の時は { ok:true } に書き直す（消さない）。
//   ＊揃った時：棚 91（枠を受けた時に同じ所を触る枠と後先を台帳に書く）の一行を kurabe-tsunagari.tsv に足す（刻・送る枠・鈴の刻・行ごと「枠 N／触る／順／訳」）。
//   作り値：KURABE_HOME（~/.claude の置き場）・KURABE_OC（orders-count.js の道）で差し替える。
//   単独で：node kurabe-check.js <表のファイル> <鈴の字のファイル> [<台帳>] … 判じの JSON を標準出力へ（何も書かない）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const HOME = process.env.KURABE_HOME || process.env.SHADOW_HOME || path.join(os.homedir(), '.claude');
const OC = require(process.env.KURABE_OC || 'C:/Users/kokoa/Desktop/mahjong/koushu-handan/orders-count.js');
const ORDER_RE = /前|後|一緒|同時/;
const p2 = n => String(n).padStart(2, '0');
const stamp = () => { const d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()); };
// 刻の頭（YYYY-MM-DD HH:MM）。T でも空白でも読む
function bellTime(t) { const m = /([0-9]{4}-[0-9]{2}-[0-9]{2})[ T]([0-9]{2}:[0-9]{2})/.exec(String(t || '')); return m ? m[1] + ' ' + m[2] : ''; }
// 雲の見回りの鈴（inbox-watch.ps1 の Get-PatrolBellNo と同じ形）
function isPatrol(bellText) { return /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\+09:00 見回り-[0-9]{8}-[1-6]$/.test(String(bellText || '').replace(/^\uFEFF/, '').trim()); }
function parseTable(text) {
  const out = { send: [], time: '', rows: [], bad: [] };
  String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).forEach(line => {
    const s = line.trim(); if (!s) { return; }
    const hs = /^[#>*\- ]*送る枠[ 　]*[:：][ 　]*(.+)$/.exec(s);
    if (hs) { (hs[1].match(/[0-9〇零一二三四五六七八九十百千]+/g) || []).forEach(x => { const n = OC.toNum(x); if (n) { out.send.push(n); } }); return; }
    const ht = /^[#>*\- ]*鈴の刻[ 　]*[:：][ 　]*(.+)$/.exec(s);
    if (ht) { out.time = bellTime(ht[1]); return; }
    const cells = s.replace(/^\|/, '').replace(/\|$/, '').split(/[／|]/).map(c => c.trim());
    if (cells.length < 2) { return; }
    const m = /^(?:[-*・ ]*)(?:橋の)?(?:枠[ 　]*)?([0-9〇零一二三四五六七八九十百千]+)$/.exec(cells[0]);
    if (!m) { return; }   // 見出しの行・区切りの行（---）は読まない
    const no = OC.toNum(m[1]); if (!no) { return; }
    if (cells.length >= 4 && cells[1] && ORDER_RE.test(cells[2]) && cells[3]) { out.rows.push({ no: no, same: cells[1], order: cells[2], why: cells.slice(3).join('／') }); }
    else { out.bad.push(no); }
  });
  return out;
}
// 頭の一行の枠の番号を全部（枠 970 裏取り 1 回目の直し）：「枠 950〜957」は 950 から 957 まで（30 本まで・bridge-ledger.js の取り方と同じ）、「枠 961・962」は両方。
//   頭の形は orders-count.js の frameNo と同じ（frameNo が 0 の行は読まない・frameNo は変えない）。範囲の終わりと並びの二つ目からは算用数字だけを番号と見る（「・二重」「・三 段」の漢数字を読まない）。
//   並びは「961・962」も「948（12-22 08:0x センコ）・枠 949（…）」も読む（番号のすぐ後の括弧一つを飛ばし、区切りの後の「枠」は有っても無くてもよい）。後ろが区切り・括弧・コロン・空白・行末の時だけ番号と見る。
const NUM = '[0-9〇零一二三四五六七八九十百千]+', END = '(?![^・,、（(：: 　〜~～])';
const HEAD_RE = new RegExp('^(?:【[^】]*】)?[ 　]*(?:（橋）)*(?:橋の)?枠[ 　]*(' + NUM + ')(?:[ 　]*[〜~～][ 　]*([0-9]+)' + END + ')?');
const NEXT_RE = new RegExp('(?:[ 　]*[（(][^（）()]*[）)])?[ 　]*[・,、][ 　]*(?:枠[ 　]*)?([0-9]+)' + END + '(?:[ 　]*[〜~～][ 　]*([0-9]+)' + END + ')?', 'y');
function frameNos(item) {
  const first = OC.frameNo(item); if (!first) { return []; }
  const s = String(item || ''), k = s.indexOf('頭：'), t = k >= 0 ? s.slice(k + 2) : s, m = HEAD_RE.exec(t), o = [first];
  if (!m) { return o; }
  const add = (a, b) => { if (a && o.indexOf(a) < 0) { o.push(a); } if (b > a && b - a < 30) { for (let n = a + 1; n <= b; n++) { if (o.indexOf(n) < 0) { o.push(n); } } } };
  add(first, m[2] ? Number(m[2]) : 0);
  NEXT_RE.lastIndex = m[0].length;
  for (let x, i = 0; i < 30 && (x = NEXT_RE.exec(t)); i++) { add(Number(x[1]), x[2] ? Number(x[2]) : 0); }
  return o;
}
// 台帳の未了の枠の番号（orders-count.js の数え手で）。引き継ぎ先・一件目と同じの行は求めない
function openNos(ledgerRaw) {
  const o = [];
  OC.openRows(ledgerRaw).forEach(r => { if (/引き継ぎ先|^未了：一件目と同じ/.test(String(r.state || ''))) { return; } frameNos(r.item).forEach(n => { if (o.indexOf(n) < 0) { o.push(n); } }); });
  return o.sort((a, b) => a - b);
}
// 判じ：{ ok, why, missing, send, time, rows }。kurabeText が null＝表が無い
function judge(kurabeText, bellText, ledgerRaw) {
  if (kurabeText === null || kurabeText === undefined || !String(kurabeText).trim()) { return { ok: false, why: '比べ表（senko/kurabe.md）が無い', missing: openNos(ledgerRaw), send: [], time: '', rows: [] }; }
  const T = parseTable(kurabeText), bt = bellTime(bellText), why = [];
  if (!T.send.length) { why.push('表の頭に「送る枠:」が無い'); }
  if (!T.time) { why.push('表の頭に「鈴の刻:」が無い'); }
  else if (!bt) { why.push('鈴の字に刻（YYYY-MM-DD HH:MM）が無く、表の刻と合わせられない'); }
  else if (T.time !== bt) { why.push('表の刻 ' + T.time + ' が鈴の刻 ' + bt + ' と合わない（前の表の使い回し）'); }
  const have = T.rows.map(r => r.no);
  const missing = openNos(ledgerRaw).filter(n => have.indexOf(n) < 0 && T.send.indexOf(n) < 0);
  if (missing.length) { why.push('台帳の未了の枠が表に無い：' + missing.map(n => '枠 ' + n).join('・') + (T.bad.length ? '（形の崩れた行：' + T.bad.map(n => '枠 ' + n).join('・') + '）' : '')); }
  return { ok: why.length === 0, why: why.join('／'), missing: missing, send: T.send, time: T.time, rows: T.rows };
}
// 判じを控えへ書く（senko-peek.js から）。返すのは判じ
function record(r, bellText) {
  const bell = String(bellText || '').replace(/\r?\n/g, ' ').trim().slice(0, 160);
  try { fs.writeFileSync(path.join(HOME, 'kurabe-ng.json'), JSON.stringify(r.ok ? { ok: true, at: stamp(), bell: bell } : { ok: false, at: stamp(), bell: bell, why: r.why, missing: r.missing })); } catch (e) { }
  if (r.ok) {
    try { fs.appendFileSync(path.join(HOME, 'kurabe-tsunagari.tsv'), [stamp(), '送る枠 ' + r.send.join('・'), '鈴の刻 ' + r.time, r.rows.map(x => '枠 ' + x.no + '／' + x.same + '／' + x.order + '／' + x.why).join(' ｜ ')].join('\t').replace(/\r?\n/g, ' ') + '\n'); } catch (e) { }
  }
  try { fs.appendFileSync(path.join(HOME, 'kurabe-log.txt'), stamp() + '\t' + (r.ok ? 'ok' : 'ng') + '\t' + (r.why || '') + '\t' + bell + '\n'); } catch (e) { }
  return r;
}
// パネルの赤い行・digest の頭に出す一行（足りない時だけ。揃っていれば空）
function ngLine(home) {
  try { const j = JSON.parse(fs.readFileSync(path.join(home || HOME, 'kurabe-ng.json'), 'utf8')); if (j && j.ok === false) { return '【比べ表が足りない・鈴を返した ' + String(j.at || '').slice(5, 16) + '】' + (j.missing && j.missing.length ? '足りない枠：' + j.missing.map(n => '枠 ' + n).join('・') + '／' : '') + String(j.why || '') + '。センコは senko/kurabe.md を鈴と同じ一回で書き直す'; } } catch (e) { }
  return '';
}
module.exports = { judge, record, ngLine, parseTable, openNos, frameNos, bellTime, isPatrol };
if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === '--line') { process.stdout.write(ngLine()); }
  else {
    const rf = f => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return null; } };
    process.stdout.write(JSON.stringify(judge(rf(a[0]), rf(a[1]) || '', rf(a[2] || path.join(HOME, 'orders-open.tsv')) || '')));
  }
}
