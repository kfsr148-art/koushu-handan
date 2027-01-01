// bridge-pick.js — 橋の文書（Claude Docs）の「窓へ（枠）」のうち、「受領」の行が無い枠を上から順に出す（2026-11-20 枠 一・二／枠 七の受け漏れで直し）
//   橋＝チャット側（センコ）と Code の窓が、写して運ばずにやりとりする文書（https://claude.ai/artifact/G1W6g2cmXr3vZcYk2Xbr4V）。
//   使い方（窓が「橋」の一言か合図を受けた時だけ）：Claude Docs の read で**文書の全文**（payload なし）を読み、本文（xml）をファイルに書いて渡す。
//     node bridge-pick.js <read の xml を書いたファイル>   → 受領の無い枠を JSON（[{id, head, no, lines}]）で標準出力へ。無ければ []
//   ＊**読むのは必ず全文**（`{"kind":"view","sinceRev":…}`・`atRev` の差分読みは使わない）。自分の書き込みの返す rev には、間に入った他人（センコ）の書き込みが含まれず、
//     そこからの差分読みは「変わっていない」と見えてしまう（21:39 に、rev 23 で書かれた枠 七を、sinceRev 25 の差分読みで見落とした）。差分の読み（`<gap` を含む xml）が渡されたら、
//     枠を数えずに {"error":"差分読み"} を出して終了コード 3 で止まる。枠の頭が一つも見つからない時も同じ（終了コード 4）。
//   ＊枠の頭＝「窓へ（枠）」の節の中の、「枠 〈番号〉」で始まる見出し（見出しの level は問わない・2 以上）。**番号は読まない**（漢数字でも算用数字でも十を超えても、文書の上から順に拾う）。
//     番号 no は参考に数へ直して添える（読めなければ null）。
//   ＊受領済み＝その枠の頭のすぐ下の段落が「受領」で始まる。
//   ＊「窓から（札）」など、ほかの節（level 1〜2 の見出しで、枠の頭でないもの）に入ったら枠に数えない。
//     ＊ただし 2026-11-22（枠 五十七 二）から、センコの形の頭「枠 〈番号〉（〈月-日 時:分〉 センコ…）」は、どの節にあっても枠に数える（札の節の中に書かれた枠 五十二〜五十七を拾えなかった）。
//   ＊受領済み・札なしの枠（札の見出し「枠 N」「枠 N〜M」「枠 N・M・K」の番号に入らない枠）は owed。CLI では標準エラーに {"owed":[…]} の一行、--json なら {open, owed} を標準出力へ。
'use strict';
const fs = require('fs');
function paragraphs(xml) {
  const out = [], re = /<paragraph id='([^']*)'([^>]*)>([\s\S]*?)<\/paragraph>/g;
  let m;
  while ((m = re.exec(xml))) {
    const attrs = m[2], hm = /heading='([0-9])'/.exec(attrs);
    const text = [...m[3].matchAll(/<text id='[^']*'>([\s\S]*?)<\/text>/g)].map(x => x[1].replace(/<[^>]+>/g, '')).join('')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    out.push({ id: m[1], level: hm ? Number(hm[1]) : 0, text: text });
  }
  return out;
}
const KANJI = { 〇: 0, 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function kanjiToNum(s) {
  s = String(s || '').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
  if (/^[0-9]+$/.test(s)) { return Number(s); }
  let total = 0, cur = 0, seen = false;
  for (const ch of s) {
    if (ch in KANJI) { cur = KANJI[ch]; seen = true; }
    else if (ch === '十') { total += (cur || 1) * 10; cur = 0; seen = true; }
    else if (ch === '百') { total += (cur || 1) * 100; cur = 0; seen = true; }
    else { return null; }
  }
  return seen ? total + cur : null;
}
const HEAD_RE = /^枠[ 　]*([0-9０-９〇零一二三四五六七八九十百]+)(?=$|[ 　（(・：:])/;
function frameHead(p) { if (p.level < 2) { return null; } const m = HEAD_RE.exec(p.text.trim()); return m ? m : null; }
// 2026-11-22 枠 五十七 二：枠 五十二〜五十七が「窓から（札）」の節の中（枠 五十一の札の後ろ）に書かれ、「窓へ（枠）」の節の中しか見ない形では一つも拾えなかった。
//   ＊センコの枠の頭の形「枠 〈番号〉（〈月-日 時:分〉 センコ…）」の見出しは、文書のどの節にあっても枠の頭とする（SENKO_RE）。
//   ＊札の見出し（「枠 N・日時（札…）」「枠 N〜M・…（札…）」）は枠の頭にしない（CARD_RE）。札の見出しの番号は、札が出た枠の番号として数える（cardNos）。
//   ＊「窓へ（枠）」の節の中では、今までどおり「枠 〈番号〉」で始まる見出しも枠の頭（形の違う古い頭のため）。
const SENKO_RE = /^枠[ 　]*([0-9０-９〇零一二三四五六七八九十百]+)[ 　]*[（(][ 　]*[0-9]{1,2}-[0-9]{1,2}[ 　]+[0-9]{1,2}:[0-9]{2}[ 　]*センコ/;
const CARD_RE = /[（(]札/;
// 2026-12-01 枠 四百四十七：枠 四百四十五の決め足し（「枠 四百四十五の決め足し（12-01 15:0x センコ）」）を、SENKO_RE が「枠 N（」の形しか見ないので拾えなかった。
//   同じ番号の決め足し・続きの頭（「枠 N の〈二〜十二字〉（… センコ…）」）も枠の頭とする。番号は元の枠と同じ N（札が出ていれば owed にならない）。
const ADD_RE = /^枠[ 　]*([0-9０-９〇零一二三四五六七八九十百]+)(?![0-9０-９〇零一二三四五六七八九十百])[ 　]*[^（(]{1,12}[（(][^）)]*センコ/;   // 枠 四百五十八：「枠 N への答え（… センコ）」も拾う（20:47 の四百五十四への答え・18:56 の四百五十への答えを拾い損ねた）。番号の後に何が付いても、括弧の中にセンコがあれば枠の頭
function isCard(p) { return p.level >= 2 && /^枠/.test(p.text.trim()) && CARD_RE.test(p.text); }
// 札の見出しから、札が出た枠の番号を全部取る（「枠 三十八〜四十二」「枠 四十三・四十九・四十五〜五十」「枠 三十三・三十五の一」「枠 二十・二十一（枠 十九の続き）」）
function cardNos(text) {
  let s = text.trim().replace(/[（(]札[\s\S]*$/, '');
  s = s.replace(/[（(][^）)]*[）)]/g, '');                                  // 括弧の中（途中・止まって訊く／枠 十九の続き）は数えない
  s = s.replace(/[・ 　]*[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}[\s\S]*$/, '').replace(/[・ 　]*[0-9]{1,2}:[0-9]{2}[\s\S]*$/, '');   // 札の刻から後ろ
  s = s.replace(/^枠[ 　]*/, '');
  const out = [], NUM = '[0-9０-９〇零一二三四五六七八九十百]+';
  for (let part of s.split(/[・、,，]/)) {
    part = part.replace(/^[ 　]*枠?[ 　]*/, '');
    const rg = new RegExp('^(' + NUM + ')[ 　]*[〜～~\\-－][ 　]*(?:枠[ 　]*)?(' + NUM + ')').exec(part);
    if (rg) { const a = kanjiToNum(rg[1]), b = kanjiToNum(rg[2]); if (a !== null && b !== null && b >= a && b - a < 100) { for (let k = a; k <= b; k++) { out.push(k); } } continue; }
    const one = new RegExp('^(' + NUM + ')').exec(part);
    if (one) { const a = kanjiToNum(one[1]); if (a !== null) { out.push(a); } }
  }
  return out;
}
function pick(xml) {
  const ps = paragraphs(xml), frames = [], carded = new Set();
  let inWin = false, cur = null;
  for (const p of ps) {
    if (isCard(p)) { cardNos(p.text).forEach(n => carded.add(n)); cur = null; continue; }
    const sh = p.level >= 2 ? (SENKO_RE.exec(p.text.trim()) || ADD_RE.exec(p.text.trim())) : null;   // 枠 四百四十七：「枠 N の決め足し（… センコ）」「枠 N の続き…（… センコ）」も枠の頭
    const fh = sh || (inWin ? frameHead(p) : null);
    if (fh) { cur = { id: p.id, head: p.text.trim(), no: kanjiToNum(fh[1]), lines: [], received: false }; frames.push(cur); continue; }
    if (p.level >= 1 && p.level <= 2) { inWin = /^窓へ（枠）/.test(p.text.trim()); cur = null; continue; }
    if (!cur) { continue; }
    if (p.level >= 3) { cur = null; continue; }   // 枠の頭でない小見出し＝枠の本文の終わり
    if (cur.lines.length === 0 && /^受領/.test(p.text.trim())) { cur.received = true; continue; }
    cur.lines.push(p.text);
  }
  // 2026-11-20 橋の枠 七：頭の行に「本人のヨシ：〈何への〉」があれば yoshi に取り出す（窓は本人のヨシとして受け、yoshi-grant.js で待ちを落とす）
  const yoshiOf = h => { const m = /本人のヨシ[：:][ 　]*([^）)]*)/.exec(h); return m ? m[1].trim() : null; };
  // 2026-11-22 枠 五十七 二：受領はあるのに札の無い枠（札の見出しの番号の範囲に入っていない枠）を owed に出す（窓が受けたまま札を出し忘れた枠に気づけるように）
  const owed = frames.filter(f => f.received && f.no !== null && !carded.has(f.no)).map(f => ({ id: f.id, head: f.head, no: f.no }));
  // 2026-12-09 枠 565 二：本人にしかできない操作（settings.json・許しを足す・ログイン・UAC 等）を、手を付ける前に見る（human-op.js の detect・純粋）。無ければ null。
  //   見つけた枠の白枠の控え（human-op-open.json）と一度だけの ntfy は、下の CLI の所で human-op.js の open が書く（pick 自体は書かない）。
  let HO = null; try { HO = require('./human-op.js'); } catch (e) { HO = null; }
  const humanOpOf = f => { if (!HO) { return null; } try { const h = HO.detect(f.head + String.fromCharCode(10) + f.lines.join(String.fromCharCode(10))); return h ? { op: h.op, line: HO.lineOf(HO.labelOf(f.no, ''), h.seg) } : null; } catch (e) { return null; } };
  // 枠 969：受領のある枠（番号と見出しの id）も返す。uketori.js と bridge-ledger.js（枠 960 の門）が、受領を先に書いてから読んだ枠を「受けた」と数えるのに使う
  return { all: frames.length, open: frames.filter(f => !f.received).map(f => ({ id: f.id, head: f.head, no: f.no, yoshi: yoshiOf(f.head), lines: f.lines, humanOp: humanOpOf(f) })), owed: owed, recv: frames.filter(f => f.received).map(f => ({ id: f.id, no: f.no })) };
}
module.exports = { pick, paragraphs, kanjiToNum, HEAD_RE, SENKO_RE, cardNos };
if (require.main === module) {
  const fl = process.argv.slice(2).filter(a => a !== '--json'), f = fl[0];
  let xml = ''; try { xml = (f && f !== '-') ? fs.readFileSync(f, 'utf8') : fs.readFileSync(0, 'utf8'); } catch (e) { process.stdout.write('{"error":"読めない"}'); process.exit(2); }
  // 枠 843（2026-12-17）：読みの道具の返し（ページごとの JSON の控え）を何枚でも直に渡せる。自分で繋ぎ、全部が同じ rev で、どれも10分以内に読んだ物でなければ断る（前の読みの控えを混ぜて枠 841〜843 を見落とし、鈴を三度「該当せず」で閉じた）
  let revs = [], readAt = Infinity, lastComplete = false, chainOk = true, prevNext = null, headOk = true, prevNum = undefined, chainIdOk = true;
  if (/^\s*\[\s*\{\s*"type"/.test(xml)) {
    let body = '';
    for (const g of fl) {
      let st = null; try { st = fs.statSync(g); } catch (e) { }
      let j = null; try { const t = JSON.parse(fs.readFileSync(g, 'utf8')).map(x => x.text).join('\n'); const i = t.indexOf('{"verdict"'); const u = t.slice(i); j = JSON.parse(u.slice(0, u.lastIndexOf('}}') + 2)); } catch (e) { process.stdout.write(JSON.stringify({ error: '読みの控えが読めない：' + g })); process.exit(2); }
      revs.push(Number(j.data.rev) || 0);
      // 枠 969 裏取り 2 回目の直し：頁の控えの一番古い mtime を readAt に控える（鈴より前に読んだ頁を鈴の後に渡しても、鈴の後に読んだ事にしない）
      readAt = Math.min(readAt, Math.floor(st.mtimeMs / 1000));
      // 枠 969 頁のつながり（裏取り 6 回目の推し・本物の 20 頁 rev 2513 で確かめた形）。決めは頁の控えの通し番号（data.selection[0].n と data.next.from）。complete は次の三つが揃った時だけ：
      //   一 頭の頁：一枚目の selection[0].n が 1 で、selection[0] が見出し（type heading）の「窓へ（枠）」（裏取り 7 回目：n は選んだ所の中の通し番号なので、n＝1 だけでは別の節や狭い所の読みを弾けない）。
      //      見出しは id（今は mtwtpzz7n17.40）でなく字で見る：上の pick() が枠の節を「窓へ（枠）」の字で見分けているのと揃え、見出しを書き直して id が替わっても動かないように
      //   〇 どの頁も <doc node='28483a62-dbd1'（橋の本文の節）の読みである事（違う node・node 無しは閉じる側）
      //   二 つながり：前の頁の data.next.from（数）が、次に渡した頁の selection[0].n と等しい（本物：315・722・1026・1451・1940・2389・2783・3282・3733）
      //   三 終わりの頁：最後に渡した頁に data.next が無く、data.complete が true で、selection の最後が見出し（type heading）の「窓から（札）」かつその n が data.hits と同じ（裏取り 8 回目：途中で終わる狭い読みを閉じる。本物 real10b の p10：hits 4047・最後 {n:4047, heading, 窓から（札）}）
      //      当たりの間の cap でない <gap> は決めに使わない：本物の 20 頁にも、頭の gap のほか頁の途中に cap でない gap（blocks 2・3・10 など）があり、要ると本物の読みが閉じるため
      //   selection の無い頁は数えない（閉じる側）。比べの控えとして、頁の中の初めの cap の gap の from（id）が次の頁の cap の gap より前の id にあるか（chainId）も残す（決めには使わない）
      { const x = String(j.data.xml || '').replace(/^<doc[^>]*>/, ''), idN = v => ((/([0-9]+)$/.exec(String(v || '')) || [])[1] || '');
        const sel = Array.isArray(j.data.selection) && j.data.selection.length ? Number(j.data.selection[0].n) : NaN, nx = j.data.next && j.data.next.from !== undefined ? Number(j.data.next.from) : null;
        if (!(sel > 0)) { chainOk = false; headOk = false; }
        if (!/^<doc[^>]*\bnode=['"]28483a62-dbd1['"]/.test(String(j.data.xml || ''))) { chainOk = false; headOk = false; }
        if (prevNum === undefined) { const s0 = (j.data.selection || [])[0] || {}; if (s0.type !== 'heading' || String(s0.text || '').trim() !== '窓へ（枠）') { chainOk = false; headOk = false; } }
        if (prevNum === undefined) { if (sel !== 1) { chainOk = false; headOk = false; } } else if (prevNum === null || prevNum !== sel) { chainOk = false; }
        const sl = Array.isArray(j.data.selection) && j.data.selection.length ? j.data.selection[j.data.selection.length - 1] : {};
        prevNum = nx; lastComplete = nx === null && j.data.complete === true && sl.type === 'heading' && String(sl.text || '').trim() === '窓から（札）' && Number(sl.n) > 0 && Number(sl.n) === Number(j.data.hits);
        const capAt = x.search(/<gap[^>]*?cap=['"]true['"]/), before = capAt < 0 ? x : x.slice(0, capAt), heads = [...before.matchAll(/<(?!gap)[A-Za-z]+[^>]*? id='([^']*)'/g)].map(m => idN(m[1]));
        if (prevNext !== null && (!prevNext || heads.indexOf(prevNext) < 0)) { chainIdOk = false; }
        const gm = /<gap[^>]*?cap=['"]true['"][^>]*?from=['"]([^'"]+)['"]|<gap[^>]*?from=['"]([^'"]+)['"][^>]*?cap=['"]true['"]/.exec(x), nf = gm ? (gm[1] || gm[2]) : '';
        prevNext = idN(nf); }
      body += String(j.data.xml || '').replace(/^<doc[^>]*>/, '').replace(/<\/doc>\s*$/, '').replace(/<gap[^>]*\/>/g, '');
    }
    if (revs.some(r => r !== revs[0])) { process.stdout.write(JSON.stringify({ error: '頁ごとの rev が揃っていない（' + revs.join('・') + '）。読んでいる間に書き込みがあった。全部を読み直せ' })); process.exit(5); }
    xml = '<doc node="28483a62-dbd1">' + body + '</doc>';
  }
  if (/<gap[ \/>]/.test(xml)) { process.stdout.write(JSON.stringify({ error: '差分読み（<gap を含む）。全文を読み直せ（payload なしの read）' })); process.exit(3); }
  const r = pick(xml);
  // 枠 565 二：本人の手が要る枠は、受け取りのこの時点で白枠の控え（human-op-open.json）に一行を書き、ntfy で一度だけ鳴らす（同じ枠は二度鳴らさない）。こけても枠の出力は今までどおり
  try { const HO = require('./human-op.js'); r.open.forEach(f => { if (f.humanOp) { HO.open({ text: f.head + String.fromCharCode(10) + f.lines.join(String.fromCharCode(10)), no: f.no, src: 'bridge' }); } }); } catch (e) { }
  if (r.all === 0) { process.stdout.write(JSON.stringify({ error: '枠の頭が一つも見つからない。全文の read か確かめよ' })); process.exit(4); }
  // 標準出力は今までどおり受領の無い枠の配列（読み手の形を変えない）。--json の時だけ {open, owed} を出す。
  // 枠 710：受領の無い枠の文（頭と本文）にある「棚N」「#N」を拾い、開いている棚の課題に印「棚-着手」を付ける（shelf-tag.js を切り離して走らせる・棚でない番号は付けない）
  try { const ST = require('./shelf-tag.js'), path = require('path'), cp = require('child_process'); r.open.forEach((f, i) => { const tx = f.head + '\n' + (f.lines || []).join('\n'); if (!ST.nums(tx).length) { return; } const tf = path.join(__dirname, 'shelf-tag-in-' + i + '.txt'); fs.writeFileSync(tf, tx); const c = cp.spawn(process.execPath, [path.join(__dirname, 'shelf-tag.js'), '枠 ' + (f.no === null ? '?' : f.no), '--text-file', tf], { detached: true, stdio: 'ignore', windowsHide: true }); c.unref(); }); } catch (e) { }
  // 枠 843：この読みの印（bridge-ledger.js --none はこれが3分以内・受領の無い枠0件・頁の控えから組んだ読みの時だけ通す）
  try { fs.writeFileSync(require('path').join(__dirname, 'bridge-pick-last.json'), JSON.stringify({ at: Math.floor(Date.now() / 1000), open: (r.open || []).length, openHeads: (r.open || []).map(x => ({ no: x.no, id: x.id, head: String(x.head || '').slice(0, 80), lines: (x.lines || []).map(String).filter(l => /^[ 　]*順[：:]/.test(l)).slice(0, 2).map(l => l.slice(0, 200)) })), recvHeads: (r.recv || []).slice(-60).map(x => ({ no: x.no, id: x.id })), revs: revs, pages: revs.length, checked: revs.length >= 1, readAt: revs.length ? readAt : 0, complete: revs.length >= 1 && lastComplete && chainOk, chain: chainOk, head: revs.length >= 1 && headOk, chainId: revs.length >= 1 && chainIdOk })); } catch (e) { }   // 枠 969 裏取りの直し：生の xml・標準入力の読み（新しいかを見ていない）は pages 0・checked false。uketori.js と bridge-ledger.js は pages≥1 の読みだけを「受けた」に数える。枠 969：見出しの id と受領のある枠も控える（uketori.js）。枠 974：openHeads に枠の「順：」の行だけを lines として控える（tashikame-make.js の打つ一行が使う）
  if (process.argv.indexOf('--json') >= 0) { process.stdout.write(JSON.stringify({ open: r.open, owed: r.owed })); process.exit(0); }
  process.stdout.write(JSON.stringify(r.open));
  // 受領済み・札なしの枠は、標準エラーへ一行（{"owed":[…]}）。無ければ何も出さない。窓はこの行が出たら、その枠の札を出す
  if (r.owed.length) { process.stderr.write('\n' + JSON.stringify({ owed: r.owed }) + '\n'); }
}
