// tashikame-make.js — 枠ごとの「鈴・受領・始まり・札」の刻を一枚に書く（枠 974・2026-12-22 センコ）。
//   書く：<repo>/senko-tashikame.md（git-push.ps1 が state.json・notices.json を押す時に呼び、koushu-state の senko/tashikame.md へ運ぶ）。
//   パネルの「くわしく」は Pages の senko/tashikame.md を読むだけ（panel.html v368）。
//   並べる枠：未了の枠（札の記録が無い）と、直近一日に札が出た枠。一枠一行。分からない所は「記録なし」（推し量って埋めない）。
//   元（どこから取ったか）：
//     鈴   … orders-open.tsv の行（頭「（橋）枠 N」）の枠の印で、frames-in.jsonl に senko-bell の行が同じ刻にある物。または frame-flow.tsv の枠の印が senko-bell の刻と同じ物。
//     受領 … uketori-anchors.tsv（窓が橋の見出しの下へ「受領」を書いた刻・turn-mark.js が書く）。見出しの id と枠の番号は bridge-pick-last.json の recvHeads・openHeads で結ぶ。
//     始まり … frame-flow.tsv の一番早い frame-in（job-sync.js frame-in の記録）。
//     札   … bridge-cards.log（橋に札を書いた刻・分まで）の一番早い物。無ければ frame-flow.tsv の card-out。
//     受け取ったかの判じ … uketori.js（枠 969）をそのまま使う（received・pending）。ここで二重に作らない。
//   鈴から 5 分たっても受けていない鈴（uketori.pending の bell）には、本人が黒い窓に打てる一行を付ける。順は橋の枠の「順：」の行（bridge-pick-last.json の openHeads[].lines）から。
//   作り値：TS_HOME（~/.claude の代わり）・TS_NOW（今・epoch 秒）・TS_OUT（書き先の道）。uketori.js にも同じ HOME・NOW を渡す。
//   単独で：node tashikame-make.js [<repo>] [--print]  … --print は書かずに標準出力へ
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const TAB = String.fromCharCode(9), NL = String.fromCharCode(10);
const HOME = process.env.TS_HOME || path.join(os.homedir(), '.claude');
const pad = n => String(n).padStart(2, '0');
const parseTs = s => { const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2})(?::([0-9]{2}))?/.exec(String(s || '')); return m ? Math.floor(new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)).getTime() / 1000) : 0; };
const fmt = (t, sec) => { if (!t) { return '記録なし'; } const d = new Date(t * 1000); return pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + (sec === false ? '' : ':' + pad(d.getSeconds())); };
const full = t => { const d = new Date(t * 1000); return d.getFullYear() + '-' + fmt(t); };
function tail(f, bytes) { try { const p = path.join(HOME, f), fd = fs.openSync(p, 'r'), st = fs.fstatSync(fd), n = Math.min(bytes, st.size), b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, st.size - n); fs.closeSync(fd); return b.toString('utf8').replace(/^\uFEFF/, ''); } catch (e) { return ''; } }
const rj = f => { try { return JSON.parse(fs.readFileSync(path.join(HOME, f), 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return null; } };
const idNo = id => { const m = /([0-9]+)$/.exec(String(id || '')); return m ? m[1] : ''; };
// 頭の「枠 950〜957」「枠 961・962」「枠 973」から番号を拾う
function nosOf(head) {
  const m = /枠 ?([0-9]{3,4}(?:[〜~・][0-9]{3,4})*)/.exec(String(head || '').replace(/・枠 ?/g, '・')); if (!m) { return []; }
  const out = []; m[1].split('・').forEach(p => { const r = /^([0-9]+)[〜~]([0-9]+)$/.exec(p); if (r && +r[2] >= +r[1] && +r[2] - +r[1] <= 20) { for (let i = +r[1]; i <= +r[2]; i++) { out.push(String(i)); } } else if (/^[0-9]+$/.test(p)) { out.push(p); } });
  return out;
}
const nameOf = head => String(head || '').replace(/^(（橋）)+/, '').replace(/・枠 ?/g, '・').replace(/^（枠）.*$/, '').replace(/^枠 ?[0-9〜~・]+(（[^）]*）)?[：:]?/, '').trim().slice(0, 40);
// 「順：」の行の中身（無ければ ''）
function junOf(lines) { const l = (Array.isArray(lines) ? lines : []).map(String).find(x => /^[ 　]*順[：:]/.test(x)); return l ? l.replace(/^[ 　]*順[：:][ 　]*/, '').split(/[。．]/)[0].trim() : ''; }   // 裏取り 2 回目の続き：「順：」の行の最初の一文だけ（本物の行は「969 と 973 の後。969 の…」と続くため）
function typeLine(no, jun) { return '橋に枠 ' + no + ' がある。受領を書いて、' + (jun ? jun + 'に進めて' : '進めて（順の行は記録なし）'); }

function build(now) {
  const UK = require(path.join(__dirname, 'uketori.js'));
  const L = UK.load(HOME, now);
  L.noHold = true;   // 裏取り 1 回目の直し（枠 974）：読むだけの一枚なので uketori-held.tsv へ書き足さない（uketori.js の L.noHold の口）
  const F = {};   // 番号 → {no, name, bell, recv, start, card, cardSrc, step, rowMark}
  const fr = no => (F[no] = F[no] || { no: no, name: '', bell: 0, recv: 0, start: 0, card: 0, cardSrc: '', step: '', mark: '' });
  // 鈴の刻（senko-bell の行）
  const bells = new Set(); tail('frames-in.jsonl', 1200000).split(/\r?\n/).forEach(l => { if (l.indexOf('"senko-bell"') < 0) { return; } const m = /"at":"([0-9-]+ [0-9:]+)"/.exec(l); if (m) { bells.add(m[1]); } });
  tail('inbox.txt', 150000).split(/\r?\n/).forEach(l => { const m = /^\[.\] ([0-9-]+ [0-9:]+)[ ]+橋（合図 [0-9]{2}:[0-9]{2}）/.exec(l); if (m) { bells.add(m[1]); } });
  // 台帳（orders-open.tsv）：頭「（橋）枠 N」の行
  L.ledger.forEach(c => { const t = parseTs(c[0]); if (!t || now - t > 4 * 86400) { return; } if (!/^（橋）/.test(String(c[2] || ''))) { return; } nosOf(c[2]).forEach(no => { const f = fr(no); if (!f.name) { f.name = nameOf(c[2]); } f.mark = f.mark || c[0]; f.open = /^未了/.test(String(c[3] || '')); f.ledgerSt = String(c[3] || ''); f.closed = /^(済|取下|該当せず)/.test(String(c[3] || '')) ? String(c[3]).slice(0, 16) : ''; if (bells.has(c[0]) && !f.bell) { f.bell = t; } }); });
  // 裏取り 2 回目の直し（枠 974）：鈴の刻は枝 senko の bell.txt の刻（senko-bells.tsv の 2 列目・センコが書いた刻・分まで）。1 列目（VAIO が受けた刻）は括弧で並べる。一つの枠に鈴が幾つもあれば一番早い物と数
  tail('senko-bells.tsv', 200000).split(/\r?\n/).forEach(l => { const c = l.split(TAB); const tv = parseTs(c[0]); if (!tv || now - tv > 4 * 86400) { return; } const m = /^([0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9x]{2})[ ]+(?:【[^】]*】)?枠 ?([0-9]{3,4})/.exec(String(c[1] || '')); if (!m) { return; } const f = fr(m[2]); f.bellN = (f.bellN || 0) + 1; if (!f.bellTxt || tv < f.bellVaio) { f.bellTxt = m[1]; f.bellVaio = tv; } });
  // frame-flow.tsv：始まり・段・札（card-out）
  tail('frame-flow.tsv', 600000).split(/\r?\n/).forEach(l => {
    const c = l.split(TAB); const t = parseTs(c[0]); if (!t || now - t > 4 * 86400 || !/^[0-9]{3,4}$/.test(String(c[2] || ''))) { return; }
    const f = fr(c[2]); if (!f.name) { f.name = nameOf(c[7]); } if (c[3] && !f.mark) { f.mark = c[3]; } if (c[3] && bells.has(c[3]) && !f.bell) { f.bell = parseTs(c[3]); }
    if (c[1] === 'frame-in' && (!f.start || t < f.start)) { f.start = t; }
    if (c[1] === 'card-out' && !f.flowCard) { f.flowCard = t; }
    if (c[5]) { f.step = c[5]; f.stepAt = t; }
  });
  // 札（bridge-cards.log）：一番早い物
  tail('bridge-cards.log', 200000).split(/\r?\n/).forEach(l => { const c = l.split(TAB); const t = parseTs(c[0]); const m = /^(?:枠 ?)?([0-9]{3,4})$/.exec(String(c[1] || '').trim()); if (!t || !m || now - t > 4 * 86400) { return; } const f = fr(m[1]); if (!f.card || t < f.card) { f.card = t; f.cardSrc = '橋'; } });
  Object.keys(F).forEach(no => { const f = F[no]; if (!f.card && f.flowCard) { f.card = f.flowCard; f.cardSrc = 'card-out'; } });
  // 受領（uketori-anchors.tsv）：見出しの id → 番号（bridge-pick-last.json）
  const pick = L.pick || {}, id2no = {};
  (pick.recvHeads || []).concat(pick.openHeads || []).forEach(h => { if (h && h.id && h.no !== null && h.no !== undefined) { id2no[idNo(h.id)] = String(h.no); } });
  (pick.openHeads || []).forEach(h => { if (h && h.no !== null && h.no !== undefined) { const f = fr(String(h.no)); if (!f.name) { f.name = nameOf(h.head); } f.inPick = true; } });
  // 受けていない鈴（uketori.pending）のうち、橋の読みより前の物がちょうど一つなら、その読みで受領の無かった枠の鈴はそれ（二つ以上なら決めずに「記録なし」）
  const pendBells = UK.pending(null, null, L).filter(p => p.kind === 'bell');
  const before = pendBells.filter(p => p.t0 <= Number(pick.at || 0));
  if (before.length === 1) { (pick.openHeads || []).forEach(h => { if (h && h.no !== null && h.no !== undefined) { const f = fr(String(h.no)); if (!f.bell) { f.bell = before[0].t0; } if (!f.mark) { f.mark = full(before[0].t0); } } }); }
  L.anchors.forEach(a => { const no = id2no[a.id]; if (!no || a.at > now) { return; } const f = fr(no); if (!f.recv || a.at < f.recv) { f.recv = a.at; } });
  // 並べる枠：札が無い（未了）＋直近一日に札が出た
  const rows = Object.keys(F).map(k => F[k]).filter(f => f.name || f.bell || f.start || f.card || f.recv);
  //   裏取り 1 回目の直し（枠 974）：台帳で閉じた枠（済・取下・該当せず）は札が無くても「未了」「進行中」にしない。直近一日に動きがあれば「済んだ枠」の側へ「台帳で閉じた」と出す
  const recent = f => (f.start && now - f.start <= 86400) || (f.bell && now - f.bell <= 86400) || (f.recv && now - f.recv <= 86400);
  const openRows = rows.filter(f => !f.card && !f.closed && (f.open || f.inPick || recent(f)));
  const doneRows = rows.filter(f => (f.card && now - f.card <= 86400) || (!f.card && f.closed && recent(f)));
  const stateOf = f => {
    if (f.card && f.open) { return '橋に札あり・台帳は「' + f.ledgerSt.slice(0, 12) + '」（食い違い）'; }   // 裏取り 2 回目の直し：どちらかを選ばず並べる（作法62）
    if (f.card) { return '札済'; }
    if (f.closed) { return '台帳で閉じた（' + f.closed + '）'; }
    if (f.start) { return '進行中' + (f.step ? '（段 ' + f.step + '）' : ''); }
    let ok = !!f.recv, by = '';
    if (!ok && f.mark) { try { const r = UK.received(f.mark, L, 'bell'); ok = r.ok; by = r.by; } catch (e) { } }
    if (ok) { return '受領済・未着手' + (f.recv ? '' : '（' + by.slice(0, 30) + '）'); }
    return '未受領' + (f.bell ? '（鈴から ' + Math.floor((now - f.bell) / 60) + '分）' : '');
  };
  // 裏取り 2 回目の直し（枠 974）：鈴＝bell.txt の刻（VAIO が受けた刻を括弧で）／札＝橋の札の刻と台帳の欄（終わりの札の刻）を並べ、合わなければ「食い違い」と出す
  const bellCell = f => f.bellTxt ? f.bellTxt.slice(5) + '（bell.txt・VAIO が受けた ' + fmt(f.bellVaio) + (f.bellN > 1 ? '・鈴 ' + f.bellN + ' 本の一番早い物' : '') + '）' : '記録なし' + (f.bell ? '（bell.txt の刻は記録なし・VAIO が受けた ' + fmt(f.bell) + '）' : '');
  const ledgerCard = f => { if (!f.ledgerSt) { return '台帳 記録なし'; } const m = /終わりの札 ([0-9]{2}:[0-9]{2})/.exec(f.ledgerSt); return '台帳 ' + (m ? '終わりの札 ' + m[1] : '「' + f.ledgerSt.slice(0, 12) + '」'); };
  const cardDiff = f => { const m = /終わりの札 ([0-9]{2}:[0-9]{2})/.exec(f.ledgerSt || ''); if (f.card && f.open) { return '（食い違い：橋に札・台帳は未了）'; } if (f.card && m && fmt(f.card, false).slice(6) !== m[1]) { return '（食い違い：刻が合わない）'; } if (!f.card && m) { return '（食い違い：橋の札は記録なし）'; } return ''; };
  const line = f => '- 枠 ' + f.no + ' ' + (f.name || '（名は記録なし）') + '｜鈴 ' + bellCell(f) + '｜受領 ' + fmt(f.recv) + '｜始まり ' + fmt(f.start) + '｜札 ' + (f.card ? (f.cardSrc === 'card-out' ? 'card-out ' : '橋 ') + fmt(f.card, f.cardSrc !== '橋') : '橋 記録なし') + '・' + ledgerCard(f) + cardDiff(f) + '｜今：' + stateOf(f);
  // 5 分を過ぎても受けていない鈴（uketori.pending の bell）→ 打つ一行
  const late = [];
  pendBells.filter(p => now - p.t0 >= 300).forEach(p => {
    const heads = (Number(pick.at) >= p.t0 ? (pick.openHeads || []) : []).filter(h => h && h.no !== null && h.no !== undefined && !(F[String(h.no)] && F[String(h.no)].recv));
    if (heads.length) { heads.forEach(h => { if (!late.some(x => x.no === String(h.no))) { late.push({ no: String(h.no), t: typeLine(h.no, junOf(h.lines)), bell: p.t0 }); } }); }
    else { late.push({ no: '', t: '橋に合図 ' + fmt(p.t0, false).slice(6) + ' の枠がある（番号は記録なし）。橋を全文で読んで、受領を書いて進めて', bell: p.t0 }); }
  });
  const byNo = (a, b) => Number(a.no) - Number(b.no);
  const out = ['# 枠ごとの刻の突き合わせ（枠 974）', '書いた刻：' + full(now),
    '元：鈴＝台帳 orders-open.tsv の行の印と frames-in.jsonl の senko-bell・受信箱の「橋（合図）」／受領＝uketori-anchors.tsv（橋の見出しの下に受領を書いた刻）／始まり＝frame-flow.tsv の最初の frame-in／札＝bridge-cards.log（分まで・無ければ frame-flow.tsv の card-out）／受けたかの判じ＝uketori.js。分からない所は「記録なし」。',
    '', '## 受領の無いまま 5 分を過ぎた枠（黒い窓にそのまま打つ一行）'].concat(late.length ? late.map(x => '- ' + x.t + '（鈴 ' + fmt(x.bell) + '）') : ['- なし'],
    ['', '## 未了の枠'], openRows.length ? openRows.sort(byNo).map(line) : ['- なし'],
    ['', '## 直近一日に済んだ枠'], doneRows.length ? doneRows.sort(byNo).map(line) : ['- なし']);
  return out.join(NL) + NL;
}
const norm = t => String(t || '').split(NL).filter(l => !/^書いた刻：/.test(l)).join(NL).replace(/（鈴から [0-9]+分）/g, '（鈴から #分）');
const stampOf = t => { const m = /^書いた刻：([0-9-]+ [0-9:]+)/m.exec(String(t || '')); return m ? parseTs(m[1]) : 0; };
module.exports = { build, nosOf, nameOf, junOf, typeLine };
if (require.main === module) {
  try { if (require(require('path').join(__dirname, 'role.js')).isSecond()) { process.stderr.write('二台目（machine-role.txt が second）なので鈴を読まない：tashikame-make.js\n'); process.exit(0); } } catch (e) { }   // 枠 1008：二台目は鈴を読まない。role.js が無い・読めない時は first（今のまま）
  const now = Number(process.env.TS_NOW) || Math.floor(Date.now() / 1000);
  const args = process.argv.slice(2), repo = args.find(a => !/^--/.test(a)) || 'C:/Users/kokoa/Desktop/mahjong/koushu-handan';
  // 裏取り 1 回目の直し（枠 974）：落ちたら <HOME>/tashikame-fail.log に一行（刻・どこで・訳）を書き、終了コード 1。git-push.ps1 は終了コードを見て git-push.log に一行書く
  const failLog = (where, e) => { const d = new Date(); try { fs.appendFileSync(path.join(HOME, 'tashikame-fail.log'), d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + TAB + where + TAB + String((e && e.message) || e).replace(/[\r\n\t]+/g, ' ').slice(0, 300) + NL); } catch (x) { } process.stderr.write('tashikame: ' + where + ': ' + ((e && e.message) || e) + NL); process.exit(1); };
  let txt = ''; try { txt = build(now); } catch (e) { failLog('組む', e); }
  if (args.indexOf('--print') >= 0) { process.stdout.write(txt); process.exit(0); }
  // 刻の行を除いた中身が前と同じで、前に書いてから 840 秒（digest-make.js と同じ）たっていなければ書かない
  const OUT = process.env.TS_OUT || path.join(repo, 'senko-tashikame.md');
  let old = ''; try { old = fs.readFileSync(OUT, 'utf8'); } catch (e) { }
  if (!(old && norm(old) === norm(txt) && now - stampOf(old) < 840)) { try { fs.writeFileSync(OUT, txt); } catch (e) { failLog('書く ' + OUT, e); } }
}
