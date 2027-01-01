// card-gate.js — 札を出してよいかを決める所は、ここ一つ（2026-11-19 13:35 本人の枠「『終わりました』が早すぎる。作りを直す」）。
//   札の種類は段の台帳 ~/.claude/job-steps.txt から決める。
//   ＊🪟（異常）はいつでも出す。
//   ＊[ ] か [雲] が残る間は、それ以外の札（✅ 終わりました・🔎・💬 窓の返事・🕒・😽…）を出さない。パネルの「いま：」の行だけが動く。
//   ＊🙋（ヨシ待ち）は、残りの先頭が [決]（本人の決め待ち）の時だけ出す。
//   ＊最後の段が済んだ時（[ ] も [雲] も無い）だけ、まとめの札を一枚出す。
//   ＊本人に頼まれた調べの札（📋）は、頼まれた物なので止めない。
//   使い方：node card-gate.js <札の題>  → 出してよければ何も出さず終了コード0、止める時は訳を一行出して終了コード3
'use strict';
const fs = require('fs');
const STEPS = process.env.CG_STEPS || 'C:/Users/kokoa/.claude/job-steps.txt';
function gate(title) {
  title = String(title || '');
  // 2026-11-20：雲の走りが落ちた（☁️）は異常の知らせなので、段の台帳に残りがあっても止めない（前は『段の台帳に残りがある』で捨てられ、検査が落ちても札が出なかった）
  if (/^🪟/.test(title) || /^📋/.test(title) || /^☁/.test(title)) { return ''; }
  // 枠 728：札の枠の台帳（job-steps/<名>.txt・名は控えの「枠:」の刻の数字）を読む。一つも無ければ今どおり写し（STEPS）を読む
  let texts = frameLedgers();
  if (!texts) { let txt = ''; try { txt = fs.readFileSync(STEPS, 'utf8'); } catch (e) { return ''; } texts = [txt]; }
  const pend = []; texts.forEach(txt => txt.split(/\r?\n/).forEach(l => { const m = /^\[( |雲|決|下)\]\s*(.*)$/.exec(l.trim());   /* 枠 1002：[下]＝下請けが作っている段も残り */ if (m) { pend.push({ k: m[1], t: m[2], src: txt }); } }));
  const first = pend[0] || null;
  if (/^🙋/.test(title)) { if (!(first && first.k === '決') && askCardOk()) { return ''; } return (first && first.k === '決') ? '' : ('段の台帳の先頭が本人の決め待ち（[決]）でない' + (first ? '（先頭「' + first.t.slice(0, 30) + '」）' : '')); }
  const left = pend.filter(r => r.k === ' ' || r.k === '雲' || r.k === '下').filter(r => sameFrame(r.t, r.src));
  if (left.length) { return '段の台帳に残りがある（' + left.length + '段・次「' + left[0].t.slice(0, 30) + '」）'; }
  return '';
}
// 2026-11-21 枠 四十四（三十九・甲）：数える段を「今の控えの枠の段」だけにしぼる。
//   今の枠＝控え（work-note.txt・CG_NOTE）の「枠:」の刻。段の枠＝①段の字に在る刻（YYYY-MM-DD HH:MM:SS）／②段の頭の「枠 N：」の番号を台帳（orders-open.tsv・CG_LEDGER）の「（橋）枠 N（」の行で刻に引いた物／
//   ③どちらも無い段は、仕事の枠（「仕事:」の行の番号か刻。無ければ頭の「枠:」の刻から、①②で他の段が名乗った刻を除いた物）。
//   ＊段の枠が今の枠と一つでも重なれば数える。重ならなければ別の枠の段として数えない（他の枠の段が残っていても ✅ を出してよい）。
//   ＊後方互換：控えに「枠:」が無い・段の枠が分からない（番号が台帳に無い・仕事の枠も無い）時は、今までどおり数える（止める側に倒す）。
//   ＊控えの「枠:」に二つの枠を書いていれば、二つとも済むまで止まる（ledger-close.js が控えの「枠:」の枠をまとめて済にするので、札と台帳の一対一を崩さない）。
const NOTE = process.env.CG_NOTE || 'C:/Users/kokoa/.claude/work-note.txt';
const LEDGER = process.env.CG_LEDGER || 'C:/Users/kokoa/.claude/orders-open.tsv';
const NUM = '[0-9一二三四五六七八九十百]+', TS = /20[0-9]{2}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}/g;
let ctx = null;
function nosOf(s) { const m = new RegExp('枠[ 　]*(' + NUM + '(?:[・、]' + NUM + ')*)').exec(s || ''); return m ? m[1].split(/[・、]/) : []; }
function context(txt) {
  if (ctx && ctx.txt === txt) { return ctx; }
  let note = ''; try { note = fs.readFileSync(NOTE, 'utf8').replace(/^\uFEFF/, ''); } catch (e) { }
  const cur = new Set(((/^枠:[ 　]*(.+)$/m.exec(note) || [])[1] || '').split(/[・,、]/).map(s => s.trim()).filter(s => /^20[0-9]{2}-/.test(s)));
  const byNo = {}; try { fs.readFileSync(LEDGER, 'utf8').split(/\r?\n/).forEach(l => { const c = l.split('\t'); if (c.length < 4) { return; } const m = new RegExp('^（橋）枠[ 　]*(' + NUM + '(?:[・、]' + NUM + ')*)（').exec(c[2] || ''); if (m) { m[1].split(/[・、]/).forEach(n => { (byNo[n] = byNo[n] || new Set()).add(c[0]); }); } }); } catch (e) { }
  const own = t => { const s = new Set(t.match(TS) || []); const head = new RegExp('^(枠[ 　]*' + NUM + '(?:[・、]' + NUM + ')*)[ 　]*[：:]').exec(t); let unknown = false; if (head) { nosOf(head[1]).forEach(n => { if (byNo[n]) { byNo[n].forEach(x => s.add(x)); } else { unknown = true; } }); } return { s: s, tagged: s.size > 0 || !!head, unknown: unknown }; };
  const lines = txt.split(/\r?\n/).map(l => l.trim());
  const claimed = new Set(); lines.forEach(l => { const m = /^\[( |雲|決|x)\]\s*(.*)$/.exec(l); if (m) { own(m[2]).s.forEach(x => claimed.add(x)); } });
  const jobLine = (lines.find(l => /^仕事:/.test(l)) || '').replace(/^仕事:[ 　]*/, '');
  let job = own(jobLine).s;
  if (!job.size) { job = new Set(((lines.find(l => /^枠:/.test(l)) || '').replace(/^枠:[ 　]*/, '')).split(/[・,、]/).map(s => s.trim()).filter(s => /^20[0-9]{2}-/.test(s) && !claimed.has(s))); }
  ctx = { txt: txt, cur: cur, own: own, job: job };
  return ctx;
}
// 枠 728：札の枠＝控えの「枠:」の刻（二つなら二つとも）。刻「2026-12-15 06:13:54」→ 台帳 job-steps/20261215-061354.txt（置き場は STEPS と同じ所・CG_STEPS_DIR で差し替え）。
//   一つも無ければ null（呼び手は今どおり写しを読む）。
function frameLedgers() {
  let note = ''; try { note = fs.readFileSync(NOTE, 'utf8').replace(/^﻿/, ''); } catch (e) { return null; }
  const marks = ((/^枠:[ 　]*(.+)$/m.exec(note) || [])[1] || '').split(/[・,、]/).map(s => s.trim()).filter(s => /^20[0-9]{2}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$/.test(s));
  const dir = process.env.CG_STEPS_DIR || require('path').join(require('path').dirname(STEPS), 'job-steps');
  const out = [];
  marks.forEach(s => { const d = s.replace(/[^0-9]/g, ''); try { out.push(fs.readFileSync(require('path').join(dir, d.slice(0, 8) + '-' + d.slice(8) + '.txt'), 'utf8').replace(/^﻿/, '')); } catch (e) { } });
  return out.length ? out : null;
}
function sameFrame(t, txt) {
  const c = context(txt);
  if (!c.cur.size) { return true; }                // 控えに「枠:」が無い → 今までどおり
  const o = c.own(t);
  if (o.unknown) { return true; }                  // 番号が台帳に無い → 止める側
  const s = o.tagged ? o.s : c.job;
  if (!s.size) { return true; }                    // 段の枠が分からない → 止める側
  for (const x of s) { if (c.cur.has(x)) { return true; } }
  return false;
}
// 2026-11-20 本人の枠：関門が止めた札のうち、済んだ仕事の中身のある札（✅ 終わりました・✅ 戻りました（再起動）・😽）は捨てない。
//   ＊控え（card-outbox.jsonl）へ「held（関門待ち）」で足す。見張り（watch-notify.ps1 の Flush-Quick）が、関門が開いた回（段の台帳が畳まれた後）にまとめて出す。
//   ＊わざと載せない物（途中の札＝🕒・⏳・🔗 など、🪟以外の途中の知らせ）は今のまま捨てる。ここは ✅・😽 の題だけ。
//   使い方：node card-gate.js --park <札の題> <本文のファイル>  → 置いたら parked と出す。置かない題なら skip と出す。
function parks(title) { return /^(✅|😽)/.test(String(title || '')); }
function park(title, body, file) {
  if (!parks(title)) { return 'skip'; }
  const FILE = file || process.env.CO_FILE || 'C:/Users/kokoa/.claude/card-outbox.jsonl';
  const at = Math.floor(Date.now() / 1000), id = 'c' + at + '-h' + Math.floor(Math.random() * 99999);
  fs.appendFileSync(FILE, JSON.stringify({ t: 'add', id: id, at: at, title: Buffer.from(String(title), 'utf8').toString('base64'), body: Buffer.from(String(body || ''), 'utf8').toString('base64'), state: 'done', held: true }) + '\n');
  return 'parked';
}
// 2026-11-30 枠 四百三十八（棚54）：問いの札の形の確かめは、ここ一つ（job-sync.js の --ask・watch-notify.ps1 の印の関所・この関門が同じ物を呼ぶ）。
//   足りない物の名を配列で返す（空なら揃っている）。「問い：（一文）」「推し：ヨシを送る|直して|後で|やめる」・推しが直しての時は「直しの案：」。
function askMissing(ask) {
  const s = String(ask || '').replace(/\r/g, ''), miss = [];
  const q = /^[ \t　]*問い[:：][ \t　]*([^ \t　\n].*)$/m.exec(s);
  if (!q) { miss.push('「問い：…」の行（平たい一文）'); }
  else if (/。[ \t　]*[^ \t　」』）)]/.test(q[1])) { miss.push('「問い：」は一文だけ（「。」の後に字が続いている）'); }
  // 枠 四百四十二：推しの形は一つ。「推し：<釦の名>」だけの行（後ろに字を付けない）。訳や「ヨシを送ると何になるか」は別の行（「推しの訳：…」など）に書く。
  const o = /^[ \t　]*推し[:：][ \t　]*(ヨシを送る|直して|後で|やめる)[ \t　]*$/m.exec(s);
  if (!o) { miss.push('「推し：ヨシを送る／直して／やめる」の行（釦の名だけ・後ろに字を付けない。訳は別の行「推しの訳：…」に書く）'); }
  else if (o[1] === '直して' && !/^[ \t　]*直しの案[:：][ \t　]*[^ \t　\n]/m.test(s)) { miss.push('「直しの案：…」の行（推しが直しての時は要る）'); }
  // 枠 四百四十一：決めを先送りする推し（後で・保留）の問いは立てない。決めてほしい事そのものを、選べる形の問いに作り直す
  else if (o[1] === '後で') { miss.push('推しが「後で」の問いは立てない（決めてほしい事そのものを「選び：甲＝…／乙＝…」の行で選べる形にし、推しを一つ「推し：ヨシを送る」と書き、別の行に「ヨシを送ると甲になる」と書く。見てほしい見本は問いの札の中に並べる）'); }
  if (/^[ \t　]*推し[:：][ \t　]*(保留|先送り|未定|あとで|今は決めない)/m.test(s)) { miss.push('推しが決めの先送り（保留など）の問いは立てない（選べる形に作り直す）'); }
  // 枠 四百四十：その仕事をやった時の使用量の見込み（node ~/.claude/use-estimate.js が出す一行）が無い問いは立てない
  if (!/^[ \t　]*使用量の見込み[:：].*週[ ]*[0-9.]+[ ]*[%％]/m.test(s)) { miss.push('「使用量の見込み：…」の行（node ~/.claude/use-estimate.js --min <見込み分> か --week <週％> の出す一行）'); }
  return miss;
}
// 🙋 の札を、段の台帳に関わらず出してよいか：本文（CG_BODYFILE）に開いている印（yoshi-open.tsv）があり、問いと推しが揃っている時だけ。
//   ＊前は、段が全部済んだ後（先頭に [決] が無い）の問いの札を全部止めて捨てていた（card-gate.log に145回）。印だけが立ち、問いと推しが画面に出なかった元。
function askCardOk() {
  try {
    const bf = process.env.CG_BODYFILE; if (!bf) { return false; }
    const body = fs.readFileSync(bf, 'utf8').replace(/^\uFEFF/, '');
    // 枠 四百四十二：出す時は形を見直さない。形の確かめは立てる時（job-sync の --ask・ask-remake）に済んでいる。
    //   ここで形を理由に捨てると、印だけ立って札が無い（パネルに「この印の札はまだ画面にありません」・白枠なし）になる。
    const open = fs.readFileSync(process.env.CG_OPEN || 'C:/Users/kokoa/.claude/yoshi-open.tsv', 'utf8').split(/\r?\n/).map(l => l.replace(/^\uFEFF/, '').split('\t')[0].trim()).filter(m => /^y[0-9]{4}-/.test(m));
    return open.some(m => body.indexOf(m) >= 0);
  } catch (e) { return false; }
}
module.exports = { gate, parks, park, askMissing, askCardOk };
if (require.main === module && process.argv[2] === '--ask-check') { let b = ''; try { b = fs.readFileSync(process.argv[3], 'utf8').replace(/^\uFEFF/, ''); } catch (e) { process.stdout.write('ERR'); process.exit(2); } const m = askMissing(b); process.stdout.write(m.join('／')); process.exit(m.length ? 3 : 0); }
if (require.main === module && process.argv[2] === '--park') { let b = ''; try { b = fs.readFileSync(process.argv[4], 'utf8').replace(/^\uFEFF/, ''); } catch (e) { } process.stdout.write(park(process.argv[3], b)); process.exit(0); }
if (require.main === module) { const why = gate(process.argv.slice(2).join(' ')); if (why) { process.stdout.write(why); process.exit(3); } process.exit(0); }
