// bridge-ledger.js — 「橋」の一言で立った台帳の行を、読んだ枠の頭の一行に直す／受領の無い枠が無ければ「該当せず」で閉じる（2026-11-20 枠 二）
//   frame-work.ps1 は、コードタブに「橋」だけが届くと、台帳に「頭：橋」の行（状態 未了：受領）を立てる。
//   窓が橋の文書を読んだら、この道具で行を直す：
//     node bridge-ledger.js <枠の印（台帳の受領時刻）> <受けた枠の頭の一行>   … 項目を「（橋）枠 一（…）」の頭の一行に替える（未了のまま・着手へ）
//     node bridge-ledger.js <枠の印> --none                                     … 受領の無い枠が一つも無かった → 状態を「該当せず：…」にして閉じる
//     node bridge-ledger.js --sweep                                             … 合図だけの行を閉じる（下の sweep）
//     node bridge-ledger.js --unsumi <行の刻> <訳>                              … 済の橋の行を「未了：済を外した（…）」に戻す（枠 983・行は消さない）
//   台帳の置き場は環境変数 BL_LEDGER で差し替えられる（作り値用）。該当の行が無い・複数ある時は何も書かず 1 で終わる。
// 2026-11-21 枠 四十四（三十九・甲）：合図だけの台帳の行（項目が「頭：橋（合図 …）」のまま未了）を、自動で「該当せず」に閉じる（sweep）。
//   閉じる条件：その行より後に受けた橋の行（項目が「（橋）…」か「頭：橋…」）のうち、どれかが既に閉じている（済／該当せず／時間切）。手で貼った枠の行は数えない（橋の文書を読んだ印にならない）。
//   ＊後に受けた行が閉じた＝窓はその行の刻より後に橋の文書を全文で読み終えている。その読みで、この合図の枠は受けられたか（受けていれば項目が「（橋）枠 …」に替わっている）、
//     受ける枠が無かった。項目が「頭：橋」のまま残るのは、bridge-ledger.js を呼び忘れた合図だけ。
//   ＊項目が「（橋）枠 …」に替わった行・手で貼った行は閉じない（枠の中身の済は ledger-close.js が札で結ぶ）。行は消さない（状態の字だけ替える）。
//   ＊呼ぶ所：この道具の毎回の書き込みの後・ledger-close.js の終わり（札が出て枠を済にした時）。
'use strict';
const fs = require('fs');
const FILE = process.env.BL_LEDGER || 'C:/Users/user/.claude/orders-open.tsv';
const BELL = process.env.BL_BELL || 'C:/Users/user/.claude/bell-noframe.json';   // 枠 556 五：鈴だけで枠なしの印（--none で書き、枠を受けた呼びで消す）
// 枠 983（棚 #123）：読みの控え（bridge-pick-last.json）・受領の印（uketori-anchors.tsv・uketori.js の load）・frames-in.jsonl を読む置き場。
//   BL_STATE があればそこ（job-sync.js の frame-in が台帳の写しを一時の置き場に置いて呼ぶ時は、本物の ~/.claude を渡す＝門（枠 960）は本物の読みで判ずる）。
//   無ければ前のまま：BL_LEDGER がある時は台帳の置き場（作り値）、無ければ空（＝この台本の置き場・uketori.js の既定）。
const STATE = process.env.BL_STATE || (process.env.BL_LEDGER ? require('path').dirname(FILE) : '');
function sweep(file) {
  file = file || FILE;
  let raw = ''; try { raw = fs.readFileSync(file, 'utf8'); } catch (e) { return 0; }
  const bom = raw.charCodeAt(0) === 0xFEFF ? '\uFEFF' : '', eolCR = raw.indexOf('\r\n') >= 0;
  const lines = raw.replace(/^\uFEFF/, '').split(/\r?\n/);
  const closedAt = []; lines.forEach(l => { const c = l.split('\t'); if (c.length >= 4 && /^20[0-9]{2}-/.test(c[0]) && /^(（橋）|.*頭：橋)/.test(c[2] || '') && /^(済|該当せず|時間切)/.test(c[3])) { closedAt.push(c[0]); } });
  let n = 0;
  lines.forEach((l, i) => {
    const c = l.split('\t');
    if (c.length < 4 || !/^20[0-9]{2}-/.test(c[0]) || !/^未了/.test(c[3]) || !/頭：橋（合図/.test(c[2])) { return; }
    const later = closedAt.filter(t => t > c[0]).sort()[0];
    if (!later) { return; }
    c[3] = '該当せず：合図だけ（後に受けた ' + later + ' の行が閉じた＝その後に橋の文書を読み終えている。前の字「' + c[3] + '」）';
    lines[i] = c.join('\t'); n++;
  });
  if (n) { fs.writeFileSync(file, bom + lines.join(eolCR ? '\r\n' : '\n')); }
  return n;
}
// 枠 946：鈴の字から「足し・直し」「もう受けた枠」を見分ける。どちらでもなければ ''（今まで通り鈴だけで枠なし）。
function bellKindOf(at, lines) {
  const toS = s => { const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})/.exec(String(s || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) / 1000 : 0; };
  const t0 = toS(at); if (!t0) { return ''; }
  let raw = ''; try { raw = fs.readFileSync(process.env.BL_BELLS || require('path').join(__dirname, 'senko-bells.tsv'), 'utf8'); } catch (e) { return ''; }
  let best = null;
  raw.replace(/^\uFEFF/, '').split(/\r?\n/).forEach(l => { const c = l.split('\t'); const t = toS(c[0]); if (t && Math.abs(t - t0) <= 120 && (!best || Math.abs(t - t0) < best.d)) { best = { d: Math.abs(t - t0), text: c.slice(1).join(' ') }; } });
  if (!best) { return ''; }
  const text = best.text.replace(/^[0-9-]+ [0-9:x]+[ ]*/, '');
  if (/枠[ ]*[0-9][0-9・ ]*[ ]*[（(]?(の)?(足し|直し|書き足し)|読み直して/.test(text)) { /* 「枠 N の足し」「枠 N 直し」「枠 N（足し）」「…読み直して」だけ（新しい枠の題の中の「直し」では見なさない） */ return '足し・直しの鈴（' + text.slice(0, 40) + '）＝新しい枠は無くて当たり前'; }
  const nums = ((/枠[ ]*([0-9]+(?:[ ]*・[ ]*[0-9]+)*)/.exec(text) || ['', ''])[1]).split(/[・ ]+/).filter(Boolean);   /* 「枠 652 2026-12-11 15:3x」の 2026 を枠の番号に取らない */
  if (!nums.length) { return ''; }
  const inRange = (s, n) => { let m; const re = /枠[ ]*([0-9]+)[ ]*[〜~～][ ]*([0-9]+)/g; while ((m = re.exec(s))) { if (+m[1] <= +n && +n <= +m[2]) { return true; } } return false; };   // 「枠 950〜957」の幅も受けた枠に数える
  const got = n => lines.some(l => { const c = l.split('\t'); return c.length >= 4 && c[0] <= at && (/^（橋）/.test(c[2] || '') && inRange(c[2], n) || new RegExp('^（橋）.*(枠[ ]*([0-9]+[・])*|同じ合図で[ ]*)' + n + '(?![0-9])')   /* 「枠 651：…（同じ合図で 652 も）」の 652 も受けた枠に数える */.test(c[2] || '')); });
  return nums.every(got) ? 'もう受けた枠（枠 ' + nums.join('・') + '）を名指した鈴＝前の読みで受けている' : '';
}
// 枠 966（2026-12-22）：一つの鈴で何枚の枠が届いても、台帳の橋の行を枠ごとに一本にする（「（橋）枠 961・962」「（橋）枠 950〜957」の一本にまとめない）。
//   頭の一行「枠 961・962（12-22 11:5x センコ）：961 何々・962 何々」を、枠ごとの「枠 961（12-22 11:5x センコ）：何々」に分ける。
//   一枚目は鈴の行（刻＝鈴の印）に、二枚目からは鈴の行のすぐ下に新しい行を足す。刻は鈴の印から一秒ずつ後ろの空いている刻（ほかの行と刻を重ねない）、
//   種類は「橋（文書の枠を読む）・同じ鈴 <鈴の印>」（ledger-close.js・orders-count.js・foot-stats.js が同じ鈴の組として読む）。
//   番号の数と中身の数が合わない（枠の番号のどれかに「N 何をするか」が無い）時は、何も書かずに止まる。
function splitHeads(arg) {
  const s = String(arg || '').replace(/^(（橋）[ 　]*)+/, '').replace(/[\t\r\n]+/g, ' ').trim();
  const m = /^枠[ 　]*([0-9]+)(?:[ 　]*[〜~～][ 　]*([0-9]+)|((?:[ 　]*[・,、][ 　]*[0-9]+)+))?[ 　]*(（[^（）]*）)?[ 　]*[：:]?[ 　]*([\s\S]*)$/.exec(s);
  if (!m) { return { heads: [{ no: '', head: s }] }; }
  const nums = [];
  if (m[2]) { for (let n = +m[1]; n <= +m[2] && nums.length < 30; n++) { nums.push(String(n)); } }
  else { nums.push(m[1]); (m[3] || '').split(/[・,、]/).map(x => x.trim()).filter(Boolean).forEach(x => nums.push(x)); }
  if (nums.length < 2) { return { heads: [{ no: nums[0], head: s }] }; }
  const paren = m[4] || '', body = m[5] || '', pos = [];
  nums.forEach(n => { const re = new RegExp('(^|[・、,])[ 　]*' + n + '[ 　]+'), r = re.exec(body); if (r) { pos.push({ n: n, at: r.index + r[1].length, from: r.index + r[0].length }); } });
  const miss = nums.filter(n => !pos.some(p => p.n === n));
  if (miss.length) { return { err: '枠 ' + miss.join('・') + ' の中身（「' + miss[0] + ' 何をするか」）が頭の一行から取れない', nums: nums }; }
  pos.sort((a, b) => a.at - b.at);
  const heads = pos.map((p, i) => ({ no: p.n, head: '枠 ' + p.n + paren + '：' + body.slice(p.from, i + 1 < pos.length ? pos[i + 1].at : body.length).replace(/[ 　・、,]+$/, '').trim() }));
  const empty = heads.filter(h => /：$/.test(h.head)); if (empty.length) { return { err: '枠 ' + empty.map(h => h.no).join('・') + ' の中身が空', nums: nums }; }
  return { heads: nums.map(n => heads.find(h => h.no === n)) };
}
// 頭の一行が名に使えるか（道・「--」の混ざり・番号の無い字は書かない）。使えれば ''、使えなければ訳
function badName(head) { const h = String(head || ''); return /[A-Za-z]:[\\/]|--/.test(h) ? '頭の一行に道か「--」が混ざっている' : !/^枠[ 　]*[0-9]+/.test(h.replace(/^(（橋）[ 　]*)+/, '')) ? '頭の一行が「枠 番号」で始まっていない（番号が取れない）' : !/[：:][ 　]*[^ 　]/.test(h) ? '頭の一行に「：何をするか」が無い' : ''; }
// 足し・直しの頭（「枠 960 の足し（…）：…」）＝新しい枠ではない（待ちの一本に数えない）
function isTashi(head) { return /^(（橋）[ 　]*)*枠[ 　]*[0-9]+[ 　]*(の)?[ 　]*(足し|直し|書き足し)/.test(String(head || '')); }
// 鈴の印から一秒ずつ後ろの、台帳に無い刻
function nextFreeStamp(at, lines, taken) {
  const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})$/.exec(String(at || '')); if (!m) { return ''; }
  const used = new Set(lines.map(l => l.split('\t')[0]).concat(taken || []));
  let t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  for (let k = 0; k < 600; k++) { t += 1000; const d = new Date(t), p = n => String(n).padStart(2, '0'), s = d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate()) + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds()); if (!used.has(s)) { return s; } }
  return '';
}
// 鈴の行 i を heads（splitHeads の返り）で名づけ、二枚目からの行を足す。state＝足す行の状態の字。返り：足した行の [{no, at}]
//   done＝既に札が出た枠の番号（ledger-close-partial.json の控え）。その枠の行は「済」にする（名を直す時の分け直しだけ）
function writeHeads(lines, i, at, heads, done, stateNew) {
  const c = lines[i].split('\t'), kind = String(c[1] || '橋（文書の枠を読む）').replace(/・同じ鈴 .*$/, ''), added = [], taken = [];
  const doneSt = no => '済（札が出ていた枠 ' + no + '（終わりの札の記録・ledger-close-partial.json）・枠 966 で一枠一本に分けた）';
  c[2] = '（橋）' + heads[0].head.slice(0, 120); if (done && done.indexOf(heads[0].no) >= 0 && /^未了/.test(c[3])) { c[3] = doneSt(heads[0].no); }
  lines[i] = c.join('\t');
  const extra = heads.slice(1).map(h => { const st = nextFreeStamp(at, lines, taken); taken.push(st); added.push({ no: h.no, at: st }); return [st, kind + '・同じ鈴 ' + at, '（橋）' + h.head.slice(0, 120), (done && done.indexOf(h.no) >= 0) ? doneSt(h.no) : stateNew].join('\t'); });
  lines.splice(i + 1, 0, ...extra);
  return added;
}
module.exports = { sweep, bellKindOf, splitHeads, badName, isTashi, nextFreeStamp, writeHeads };
if (require.main === module) {
  const at = process.argv[2], arg = process.argv.slice(3).join(' ').trim();
  if (at === '--sweep') { process.stdout.write('合図だけの行を ' + sweep() + ' 件「該当せず」で閉じた'); process.exit(0); }
  // 枠 969 裏取り 3 回目の直し：読みの控えを数えるのは、台帳の行の刻（鈴の印）より後に頁を読み（readAt）、頁の控えから組み（pages≥1）、最後の頁までつながった（complete）物だけ（--none も枠 960 の門も同じ縛り）
  const T0R = (m => m ? Math.floor(new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() / 1000) : Infinity)(/^([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})/.exec(String(at || '')));
  const pickBound = pk => !!pk && Number(pk.pages) >= 1 && pk.complete === true && Number(pk.readAt) >= T0R;
  if (!at || !arg) { process.stdout.write('使い方：node bridge-ledger.js <枠の印> <頭の一行|--none>'); process.exit(2); }
  let raw = ''; try { raw = fs.readFileSync(FILE, 'utf8'); } catch (e) { process.stdout.write('台帳が読めない'); process.exit(1); }
  const bom = raw.charCodeAt(0) === 0xFEFF ? '\uFEFF' : '', eolCR = raw.indexOf('\r\n') >= 0;
  const lines = raw.replace(/^\uFEFF/, '').split(/\r?\n/);
  // 枠 966（2026-12-22）：名の直し。node bridge-ledger.js --rename <行の刻> [--tashi] <頭の一行>
  //   打ち間違いで名が道や「--none C:/…」になった橋の行・一本にまとまった橋の行を、橋の見出しから取った「枠 N（…センコ）：何をするか」に直す（枠が二つ以上なら一枠一本に分ける）。
  //   --tashi＝足し・二度目の鈴の行：名を直し、状態を「該当せず：足し」にする（待ちの一本に数えない・行は消さない）。
  //   札が出た枠（ledger-close-partial.json の控え）は分けた行で「済」にする。書く前に台帳の写し（<台帳>.bak-<年月日>-<BL_BAK_TAG・既定 rename>）を一度だけ取る。橋の読みの門（枠 960）は通さない（直すのは前に受けた行）。
  if (at === '--rename') {
    const at2 = process.argv[3] || '', rest = process.argv.slice(4); let tashi = false, doneArg = [];
    while (rest.length && /^--(tashi|done)$/.test(rest[0])) { const f = rest.shift(); if (f === '--tashi') { tashi = true; } else { doneArg = String(rest.shift() || '').split(/[・,、]/).map(x => x.trim()).filter(x => /^[0-9]+$/.test(x)); } }   // --done 950,961＝札が出た枠（終わりの札の記録で確かめた番号）は分けた行で「済」
    const head = rest.join(' ').trim().replace(/^(（橋）[ 　]*)+/, '');
    if (!/^20[0-9]{2}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$/.test(at2) || !head) { process.stdout.write('使い方：node bridge-ledger.js --rename <行の刻 YYYY-MM-DD HH:mm:ss> [--tashi] <頭の一行>'); process.exit(2); }
    const bad = badName(head); if (bad) { process.stdout.write('書かずに止めた（枠 966）：' + bad + '。橋の見出しの番号と、何をするかの日本語で呼ぶ'); process.exit(1); }
    if (!tashi && isTashi(head)) { process.stdout.write('書かずに止めた（枠 966）：頭の一行が足し・直し。--tashi を付けて呼ぶ（待ちの一本に数えない）'); process.exit(1); }
    const idx = []; lines.forEach((l, i) => { const c = l.split('\t'); if (c.length >= 4 && c[0] === at2 && /^橋/.test(c[1] || '')) { idx.push(i); } });
    if (idx.length !== 1) { process.stdout.write('該当の橋の行が ' + idx.length + ' 件（一件のはず）'); process.exit(1); }
    const sp = tashi ? { heads: [{ no: '', head: head }] } : splitHeads(head); if (sp.err) { process.stdout.write('書かずに止めた（枠 966）：' + sp.err + '。「枠 N・M（…センコ）：N 何々・M 何々」の形で呼ぶ'); process.exit(1); }
    const later = lines.filter(l => { const c = l.split('\t'); return c.length >= 4 && new RegExp('・同じ鈴 ' + at2 + '$').test(c[1] || ''); }); if (later.length) { process.stdout.write('書かずに止めた（枠 966）：この行はもう分けてある（同じ鈴の行 ' + later.length + ' 本）'); process.exit(1); }
    let part = {}; try { part = JSON.parse(fs.readFileSync(process.env.BL_PART || require('path').join(require('path').dirname(FILE), 'ledger-close-partial.json'), 'utf8')); } catch (e) { }
    const done = (Array.isArray(part[at2]) ? part[at2].map(String) : []).concat(doneArg).filter((x, i, a) => a.indexOf(x) === i);
    const ymd = (d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'))(new Date()), bak = FILE + '.bak-' + ymd + '-' + (process.env.BL_BAK_TAG || 'rename');
    try { if (!fs.existsSync(bak)) { fs.copyFileSync(FILE, bak); } } catch (e) { process.stdout.write('写しが取れないので書かない：' + e.message); process.exit(1); }
    const c0 = lines[idx[0]].split('\t'), before = c0[2];
    let added = [];
    if (tashi) { c0[2] = '（橋）' + head.slice(0, 120); if (/^未了/.test(c0[3])) { c0[3] = '該当せず：足し（' + ((/^枠[ 　]*([0-9]+)/.exec(head) || [])[0] || '枠') + ' の足し＝新しい枠ではない・待ちの一本に数えない・枠 966 で名を直した。前の字「' + c0[3] + '」）'; } lines[idx[0]] = c0.join('\t'); }
    else { added = writeHeads(lines, idx[0], at2, sp.heads, done, /^未了：手を付けた/.test(c0[3]) ? c0[3] : '未了：受領（枠 966 で一枠一本に分けた）'); }
    fs.writeFileSync(FILE, bom + lines.join(eolCR ? '\r\n' : '\n'));
    process.stdout.write('名を直した（' + at2 + '）：「' + String(before).slice(0, 40) + '」→「' + lines[idx[0]].split('\t')[2].slice(0, 60) + '」' + (added.length ? '・同じ鈴の行を ' + added.length + ' 本足した（' + added.map(a => '枠 ' + a.no + '＝' + a.at).join('・') + '）' : '') + (done.length ? '・札の控えのある枠 ' + done.join('・') + ' は済' : '') + '・写し ' + require('path').basename(bak));
    process.exit(0);
  }
  // 枠 966（2026-12-23・本人の言葉 00:3x「959 と 962 は棚に戻した。待ちの一覧からも外して」）：棚へ戻した枠の行を閉じる。
  //   node bridge-ledger.js --shelf <行の刻> <棚の番号> <訳>  … 未了の橋の行だけ、状態を「棚へ：koushu-ops#N（訳）」にする（済にはしない・行は消さない）。写しを一度取る。
  if (at === '--shelf') {
    const at2 = process.argv[3] || '', no = String(process.argv[4] || '').replace(/^#/, ''), why = process.argv.slice(5).join(' ').trim();
    if (!/^20[0-9]{2}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$/.test(at2) || !/^[0-9]+$/.test(no) || !why) { process.stdout.write('使い方：node bridge-ledger.js --shelf <行の刻 YYYY-MM-DD HH:mm:ss> <棚の番号> <訳>'); process.exit(2); }
    const idx = []; lines.forEach((l, i) => { const c = l.split('\t'); if (c.length >= 4 && c[0] === at2 && /^橋/.test(c[1] || '')) { idx.push(i); } });
    if (idx.length !== 1) { process.stdout.write('該当の橋の行が ' + idx.length + ' 件（一件のはず）'); process.exit(1); }
    const c0 = lines[idx[0]].split('\t');
    if (!/^未了/.test(c0[3])) { process.stdout.write('書かずに止めた：未了の行ではない（今の状態「' + String(c0[3]).slice(0, 40) + '」）'); process.exit(1); }
    const ymd = (d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'))(new Date()), bak = FILE + '.bak-' + ymd + '-' + (process.env.BL_BAK_TAG || 'shelf');
    try { if (!fs.existsSync(bak)) { fs.copyFileSync(FILE, bak); } } catch (e) { process.stdout.write('写しが取れないので書かない：' + e.message); process.exit(1); }
    const before = c0[3]; c0[3] = '棚へ：koushu-ops#' + no + '（' + why.replace(/[\t\r\n]+/g, ' ').slice(0, 120) + '・前の字「' + String(before).slice(0, 40) + '」）'; lines[idx[0]] = c0.join('\t');
    fs.writeFileSync(FILE, bom + lines.join(eolCR ? '\r\n' : '\n'));
    process.stdout.write('棚へ閉じた（' + at2 + '）：' + String(c0[2]).slice(0, 40) + ' → ' + c0[3].slice(0, 60) + '・写し ' + require('path').basename(bak));
    process.exit(0);
  }
  // 枠 966（2026-12-23 裏取り 2 回目の直し）：新しい枠が入っていたのに「該当せず：合図だけ」で閉じた鈴の行を、その枠の行として開き直す（--rename で名を直した後に使う）。
  //   node bridge-ledger.js --reopen <行の刻> <訳>  … 状態が「該当せず：合図だけ」で、名が「（橋）枠 N（…）：…」の行だけ「未了：受領（訳）」に戻す。写しを一度取る。
  if (at === '--reopen') {
    const at2 = process.argv[3] || '', why = process.argv.slice(4).join(' ').trim();
    if (!/^20[0-9]{2}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$/.test(at2) || !why) { process.stdout.write('使い方：node bridge-ledger.js --reopen <行の刻 YYYY-MM-DD HH:mm:ss> <訳>'); process.exit(2); }
    const idx = []; lines.forEach((l, i) => { const c = l.split('\t'); if (c.length >= 4 && c[0] === at2 && /^橋/.test(c[1] || '')) { idx.push(i); } });
    if (idx.length !== 1) { process.stdout.write('該当の橋の行が ' + idx.length + ' 件（一件のはず）'); process.exit(1); }
    const c0 = lines[idx[0]].split('\t');
    if (!/^該当せず：合図だけ/.test(c0[3]) || !/^（橋）枠[ 　]*[0-9]+（/.test(c0[2] || '')) { process.stdout.write('書かずに止めた：「該当せず：合図だけ」で名が「（橋）枠 N（…）」の行ではない'); process.exit(1); }
    const ymd = (d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'))(new Date()), bak = FILE + '.bak-' + ymd + '-' + (process.env.BL_BAK_TAG || 'reopen');
    try { if (!fs.existsSync(bak)) { fs.copyFileSync(FILE, bak); } } catch (e) { process.stdout.write('写しが取れないので書かない：' + e.message); process.exit(1); }
    c0[3] = '未了：受領（' + why.replace(/[\t\r\n]+/g, ' ').slice(0, 120) + '・前の字「' + String(c0[3]).slice(0, 30) + '」）'; lines[idx[0]] = c0.join('\t');
    fs.writeFileSync(FILE, bom + lines.join(eolCR ? '\r\n' : '\n'));
    process.stdout.write('開き直した（' + at2 + '）：' + String(c0[2]).slice(0, 40) + '・写し ' + require('path').basename(bak));
    process.exit(0);
  }
  // 枠 983（棚 #121・案 A）：済になっているが、札の条件の行に合格でない行が残る枠（sumi-tsukiawase.js --joken）の行を、消さずに未了へ戻す。
  //   node bridge-ledger.js --unsumi <行の刻> <訳>  … 状態が「済」で始まり、名が「（橋）…」の橋の行だけ「未了：済を外した（訳・前の字「…」）」にする。
  //   前の字は状態の中に残す（行は消さない）。写しを一度取る。--shelf（未了の行だけ）・--reopen（該当せず：合図だけの行だけ）では済の行を戻せないので足した。
  if (at === '--unsumi') {
    const at2 = process.argv[3] || '', why = process.argv.slice(4).join(' ').trim();
    if (!/^20[0-9]{2}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$/.test(at2) || !why) { process.stdout.write('使い方：node bridge-ledger.js --unsumi <行の刻 YYYY-MM-DD HH:mm:ss> <訳>'); process.exit(2); }
    const idx = []; lines.forEach((l, i) => { const c = l.split('\t'); if (c.length >= 4 && c[0] === at2 && /^橋/.test(c[1] || '')) { idx.push(i); } });
    if (idx.length !== 1) { process.stdout.write('該当の橋の行が ' + idx.length + ' 件（一件のはず）'); process.exit(1); }
    const c0 = lines[idx[0]].split('\t');
    if (!/^済/.test(c0[3]) || !/^（橋）/.test(c0[2] || '')) { process.stdout.write('書かずに止めた：「済」で名が「（橋）…」の行ではない（今の状態「' + String(c0[3]).slice(0, 40) + '」）'); process.exit(1); }
    const ymd = (d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'))(new Date()), bak = FILE + '.bak-' + ymd + '-' + (process.env.BL_BAK_TAG || 'unsumi');
    try { if (!fs.existsSync(bak)) { fs.copyFileSync(FILE, bak); } } catch (e) { process.stdout.write('写しが取れないので書かない：' + e.message); process.exit(1); }
    const before = c0[3]; c0[3] = '未了：済を外した（' + why.replace(/[\t\r\n]+/g, ' ').slice(0, 120) + '・前の字「' + String(before).replace(/[\t\r\n]+/g, ' ').slice(0, 60) + '」）'; lines[idx[0]] = c0.join('\t');
    fs.writeFileSync(FILE, bom + lines.join(eolCR ? '\r\n' : '\n'));
    process.stdout.write('済を外した（' + at2 + '）：' + String(c0[2]).slice(0, 40) + ' → ' + c0[3].slice(0, 60) + '・写し ' + require('path').basename(bak));
    process.exit(0);
  }
  let hit = [];
  lines.forEach((l, i) => { const c = l.split('\t'); if (c.length >= 4 && c[0] === at && /頭：橋/.test(c[2])) { hit.push(i); } });
  // 枠 861（2026-12-17）：合図の行は常駐の巡回（Check-Frames→frame-work.ps1）が立てる。巡回の段が遅い（Publish-Status 54秒など）と窓が先に読み終え、
  //   ここが「0 件」で落ちて関門（枠 823）に二度三度止められた（09:26・10:03）。frames-in.jsonl に印があるのに行が無い時は、ここで frame-work.ps1 を一度呼んで読み直す。
  if (hit.length === 0 && !process.env.BL_LEDGER) {
    let fin = ''; try { fin = fs.readFileSync(require('path').join(__dirname, 'frames-in.jsonl'), 'utf8'); } catch (e) { }
    if (fin.indexOf(at) >= 0) {
      try { require('child_process').spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', require('path').join(__dirname, 'frame-work.ps1')], { timeout: 60000, killSignal: 'SIGKILL', windowsHide: true }); } catch (e) { }
      try { raw = fs.readFileSync(FILE, 'utf8'); } catch (e) { }
      lines.length = 0; raw.replace(/^\uFEFF/, '').split(/\r?\n/).forEach(l => lines.push(l));
      hit = []; lines.forEach((l, i) => { const c = l.split('\t'); if (c.length >= 4 && c[0] === at && /頭：橋/.test(c[2])) { hit.push(i); } });
    }
  }
  // 枠 983（棚 #124・裏取り 1 回目）：一つの鈴に枠が二つ以上あって二つ目の鈴の行が台帳に立たなかった時（12-23 09:42:09 の鈴＝枠 991）、ここが「0 件」で終わり、
  //   991 の行が無いまま引き継ぎの一枚が使った番号を次として出した。frames-in.jsonl にその刻の鈴（senko-bell）の記録がある時だけ、鈴の行をその刻の順の所に立てて続ける
  //   （名指しの枠の番号の門・二度目の鈴の決めは下でそのまま効く。門で止まれば台帳は書かない）
  if (hit.length === 0 && arg !== '--none' && /^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$/.test(at)) {
    let fin2 = ''; try { fin2 = fs.readFileSync(require('path').join(STATE || __dirname, 'frames-in.jsonl'), 'utf8'); } catch (e) { }
    const bellRec = fin2.split(/\r?\n/).some(l => l.indexOf('"at":"' + at + '"') >= 0 && l.indexOf('"session_id":"senko-bell"') >= 0);
    const already = lines.some(l => { const c = l.split('\t'); return c[0] === at || String(c[1] || '').indexOf('・同じ鈴 ' + at) >= 0; });   // その刻の行（名を替え済み・同じ鈴の足し）が一本でもあれば立てない（二度呼びで同じ枠の行を二本にしない）
    if (bellRec && !already) {
      const row = [at, '橋（文書の枠を読む）', '（枠）全文は orders-full.jsonl の ' + at + '・頭：橋（合図 ' + at.slice(11, 16) + '・鈴の行が無かったので bridge-ledger が立てた）', '未了：受領'].join('\t');
      let pos = lines.findIndex(l => { const c = l.split('\t'); return c.length >= 4 && /^20[0-9]{2}-/.test(c[0]) && c[0] > at; });
      if (pos < 0) { pos = lines.length; while (pos > 0 && lines[pos - 1] === '') { pos--; } }
      lines.splice(pos, 0, row); hit = [pos];
    }
  }
  if (hit.length !== 1) { process.stdout.write('該当の行が ' + hit.length + ' 件（橋の行は一件のはず）'); process.exit(1); }
  const c = lines[hit[0]].split('\t');
  // 枠 843（2026-12-17）：「該当せず」は、3分以内に bridge-pick.js が頁の控えを直に受けて（rev が揃い10分以内）受領の無い枠0件と出した時だけ。前の読みを混ぜた読みで 08:07・08:10・08:12 の鈴を閉じ、枠 841〜843 を見落とした
  if (arg === '--none' && !process.env.BL_NOGATE) {
    let pk = null; try { pk = JSON.parse(fs.readFileSync(require('path').join(STATE || __dirname, 'bridge-pick-last.json'), 'utf8')); } catch (e) { }   // 枠 969 裏取り 2 回目：作り値の時は台帳の置き場の読みの控え（本物を読まない）
    const okp = pk && Math.floor(Date.now() / 1000) - Number(pk.at) <= 180 && Number(pk.open) === 0 && pickBound(pk);   // 枠 969 裏取り 2 回目：最後の頁まで渡した読みだけ
    if (!okp) { process.stdout.write('該当せずで閉じない：3分以内の新しい読みが無い（bridge-pick.js に読みの道具の頁の控えを全部、直に渡して、受領の無い枠0件を出してから）' + (pk ? '（前の読み：' + new Date(pk.at * 1000).toLocaleTimeString('ja-JP') + '・受領の無い枠 ' + pk.open + '・頁 ' + pk.pages + '）' : '')); process.exit(6); }
  }
  // 枠 960（2026-12-22）：受けた記録は、窓が言い立てた字で書かない。頭の一行の枠の番号が、30分以内の bridge-pick.js の読みで「受領の無い枠」として橋に在った物だけ通す。
  //   道（C:/…）・「--」の混ざった字・番号の取れない字は書かずに止まる（11:45 の断りの命令は「（同じ全文の読みで受けた）…」と窓の言い分を台帳に書こうとした）。
  if (arg !== '--none' && !process.env.BL_NOGATE) {
    const BLD = STATE || __dirname;   // 枠 969：作り値の時は台帳の置き場の読みの控えを読む（本物を読まない）
    let pk = null; try { pk = JSON.parse(fs.readFileSync(require('path').join(BLD, 'bridge-pick-last.json'), 'utf8')); } catch (e) { }
    const seen = new Set(((pickBound(pk) && pk.openHeads) || []).map(x => String(x.no))), fresh = pickBound(pk) && Math.floor(Date.now() / 1000) - Number(pk.at) <= 1800;   // 裏取り 3 回目：openHeads も鈴の後に読んだ、つながった頁の読みだけ
    // 枠 969（★1）：受領を先に橋に書いてから読んだ枠は、読みで「受領のある枠」に入る。その見出しに窓が30分以内に受領を書いた記録（uketori-anchors.tsv）があれば、受けた枠として通す
    /* 裏取り 2 回目の直し：数える受領は、この台帳の行の刻（鈴の印）より後に書いた物だけ（前の鈴で受けた枠の名で、後の鈴の行を替えない） */ try { const t0r = (m => m ? Math.floor(new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() / 1000) : Infinity)(/^([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})/.exec(String(at || ''))), nowS = Math.floor(Date.now() / 1000), idn = s => ((/([0-9]+)$/.exec(String(s || '')) || [])[1] || ''); const an = new Set(fs.readFileSync(require('path').join(BLD, 'uketori-anchors.tsv'), 'utf8').split(/\r?\n/).map(l => l.split('\t')).filter(c => Number(c[0]) > 0 && nowS - Number(c[0]) <= 1800 && Number(c[0]) >= t0r).map(c => idn(c[1]))); ((pickBound(pk) && pk.recvHeads) || []).forEach(x => { if (x.id && an.has(idn(x.id))) { seen.add(String(x.no)); } }); } catch (e) { }
    const nums = []; { const m = /枠[ 　]*([0-9]+)(?:[ 　]*[〜~～][ 　]*([0-9]+))?((?:[ 　]*[・,、][ 　]*[0-9]+)*)/.exec(arg); if (m) { for (let n = +m[1]; n <= (m[2] ? +m[2] : +m[1]) && n - m[1] < 30; n++) { nums.push(String(n)); } (m[3] || '').split(/[・,、]/).map(x => x.trim()).filter(Boolean).forEach(x => nums.push(x)); } }
    // 枠 980：鈴の印を持つ受領が名指しの数だけ書けていれば（uketori.js の鈴の決め）、全文の読み（fresh・seen）を求めない
    let ukOk = false; try { const U = require(require('path').join(__dirname, 'uketori.js')), L = U.load(STATE || undefined); L.noHold = true; const r = U.received(at, L, 'bell', { gate: true }); ukOk = !!(r && r.ok && /受領が/.test(String(r.by || ''))); } catch (e) { }
    const why = /[A-Za-z]:[\\/]|--/.test(arg) ? '頭の一行に道か「--」が混ざっている' : !nums.length ? '頭の一行から枠の番号が取れない' : '';
    if (why) { process.stdout.write('書かずに止めた（枠 960）：' + why + '。橋を全文で読み bridge-pick.js に頁を渡してから、橋の見出しの番号で呼ぶ'); process.exit(1); }
  }
  // 枠 946（2026-12-22）：T1 の数え違い。足し・直しの鈴（「枠 N の足し」）と、もう受けた枠を名指した二度目の鈴は、新しい枠が無くて当たり前。
  //   鈴の字（senko-bells.tsv の刻が合図の刻から2分以内の行）で見分け、その時は「鈴だけで枠なし」の印（bell-noframe.json）を立てない。
  let bellKind = '';
  if (arg === '--none') { try { bellKind = bellKindOf(at, lines); } catch (e) { } }
  if (arg === '--none' && !bellKind) { try { bellKind = require('./uketori.js').earlyReceipt(at, STATE || null); } catch (e) { } }   // 枠 969：受領を先に書いた鈴・二度目の鈴（uketori.js の決め・その鈴の後の頁の控えの読みの見出しへの受領だけ・前の鈴より前の受領は数えない）は「鈴だけで枠なし」にしない
  if (arg === '--none') { c[3] = bellKind ? '該当せず：' + bellKind : '該当せず：橋の文書に、受領の無い枠が一つも無かった'; }
  let addedRows = [];
  if (arg === '--none') { lines[hit[0]] = c.join('\t'); }
  else {
    // 枠 966：一枠一本（splitHeads）・足しの頭は「該当せず：足し」・もう受けた枠を名指した二度目の鈴は足さない（待ちの一本に数えない）
    const bad = badName(arg); if (bad && !process.env.BL_NOGATE) { process.stdout.write('書かずに止めた（枠 966）：' + bad + '。橋の見出しの番号と、何をするかの日本語で呼ぶ'); process.exit(1); }
    if (isTashi(arg)) { c[2] = '（橋）' + arg.replace(/^(（橋）[ 　]*)+/, '').replace(/[\t\r\n]+/g, ' ').slice(0, 120); c[3] = '該当せず：足し（' + ((/枠[ 　]*([0-9]+)/.exec(arg) || [])[0] || '枠') + ' の足し＝新しい枠ではない・待ちの一本に数えない）'; lines[hit[0]] = c.join('\t'); }
    else {
      const sp = splitHeads(arg); if (sp.err) { process.stdout.write('書かずに止めた（枠 966）：' + sp.err + '。「枠 N・M（…センコ）：N 何々・M 何々」の形で呼ぶ'); process.exit(1); }
      const fno = it => { const m = /^（橋）[ 　]*枠[ 　]*([0-9]+)(?![0-9〜~～・])/.exec(String(it || '')); return m ? m[1] : ''; };
      const got = no => lines.find(l => { const x = l.split('\t'); return x.length >= 4 && x[0] < at && /^橋/.test(x[1] || '') && fno(x[2]) === no && !/^該当せず/.test(x[3]); });
      const fresh = sp.heads.filter(h => !h.no || !got(h.no)), dup = sp.heads.filter(h => h.no && got(h.no));
      if (!fresh.length) { c[2] = '（橋）' + sp.heads[0].head.slice(0, 120); c[3] = '該当せず：二度目の鈴（枠 ' + dup.map(h => h.no).join('・') + ' は ' + dup.map(h => got(h.no).split('\t')[0]).join('・') + ' の行で受けている・待ちの一本に数えない）'; lines[hit[0]] = c.join('\t'); }
      else { lines[hit[0]] = c.join('\t'); addedRows = writeHeads(lines, hit[0], at, fresh, null, '未了：受領'); }
      if (dup.length && fresh.length) { process.stdout.write('（枠 ' + dup.map(h => h.no).join('・') + ' はもう受けた行があるので足さない）'); }
    }
  }
  fs.writeFileSync(FILE, bom + lines.join(eolCR ? '\r\n' : '\n'));
  // 2026-12-09 枠 556 五：鈴だけで枠が無かった印（パネルの表の仕事の箱に赤・panel-view.js の redThree が6時間だけ出す）。新しい枠を受けた呼びでは印を消す。
  try { if (arg === '--none' && bellKind) { /* 印を立てない・前の印にも触らない */ } else if (arg === '--none') { const bm = /合図[ 　]*([0-9]{1,2}:[0-9]{2})/.exec(String(c[2] || '')), mm = /([0-9]{2}:[0-9]{2})/.exec(at); fs.writeFileSync(BELL, JSON.stringify({ at: Math.floor(Date.now() / 1000), mark: at, hm: bm ? bm[1] : (mm ? mm[1] : '') })); } else if (fs.existsSync(BELL)) { fs.unlinkSync(BELL); } } catch (e) { }
  if (arg !== '--none' && /置き場/.test(arg) && !process.env.BL_LEDGER) { try { require('./okiba.js').use(arg, ((/枠[ ]*[0-9]+/.exec(arg) || [''])[0] || '枠') + ' で取り出した'); } catch (e) { } }   // 枠 903：置き場の物を枠で取り出したら、受領の瞬間に数から外す
  let sw = 0; try { sw = sweep(); } catch (e) { }
  // 枠 962（2026-12-22）：橋の枠を受けた呼びでも、センコの引き継ぎの一枚を切り離して作り直す（前は frame-in と札でしか作らず、11:22 の一枚が 12:31 まで残って次の番号が古かった）
  if (!process.env.BL_LEDGER) { try { require('child_process').spawn(process.execPath, [require('path').join(__dirname, 'handover-make.js')], { detached: true, stdio: 'ignore', windowsHide: true, env: Object.assign({}, process.env, { HM_DELAY: '3' }) }).unref(); } catch (e) { } }
  process.stdout.write((arg === '--none' ? '台帳の行を「該当せず」で閉じた' : '台帳の行の項目を枠の頭の一行に替えた') + (addedRows.length ? '・同じ鈴の枠を一枠一本に分けた（' + addedRows.map(a => '枠 ' + a.no + ' の行の刻 ' + a.at).join('・') + '＝その枠の frame-in はこの刻で）' : '') + (sw ? '（合図だけの行も ' + sw + ' 件閉じた）' : ''));
}
