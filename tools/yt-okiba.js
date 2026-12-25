#!/usr/bin/env node
// 枠 999（2026-12-24・本人の言葉）：YouTube の要点の置き場。掘り出しの置き場（tools/horidashi-okiba.js の okibaAt）と同じ作りで、源だけを YouTube の要点の控えに切り替えた物。
//   源：~/.claude/yt-yoten.jsonl（枠 941・984 の要点。一本ごとに vid・題・要点・941 の印 mikata「新しく使える／もう入っている／合わない — 訳」）
//   置き場：~/.claude/local-only/yt-okiba/okiba/（git の外。動画の URL と番号はここにだけ置く。公開の所・パネルの state.json・棚には出さない）
//   一段目（fill）：まだ置き場に無い要点だけを通す。941 の印「もう入っている」「合わない」→ 外した（訳つき）。重なり（同じ題・Windows で動かない）は掘り出しと同じ makeIchi。
//     要点の重なり（前に通した物と要点の半分以上が同じ・kiji-mita.js の近さ 0.7／半分と同じ物差し）→ 外した。外した物も消さずに置き場に残す。
//   二段目：窓の Claude が要点を読んで今の困り事に照らして点を付ける（掘り出しと同じ ten の口）。押すと受け口が wake を呼び、点の無い物があれば受信箱へ一行入れる（窓を起こすのは今までの常駐の手待ち）。
//   使い方：
//     node tools/yt-okiba.js fill                      一段目だけ（増えた分だけ足す・何度呼んでも同じ物は二度入れない）
//     node tools/yt-okiba.js wake                      パネルの釦（受け口の『ytokiba』）：fill の後、点の無い案があれば受信箱へ一行（同じ顔ぶれなら 6 時間は足さない）
//     node tools/yt-okiba.js todo [--json] [--n 30]    二段目の待ち（点の無い案）を要点つきで出す（窓が読む・手元の端末だけ）
//     node tools/yt-okiba.js ten <id> <点> [--wake 字] [--nani 字] [--komari 字]   二段目の点（付け直しは何度でも）
//     node tools/yt-okiba.js ten-file <json>           [{id, ten, wake, nani, komari}…] をまとめて付ける
//     node tools/yt-okiba.js tana <id> ["<一言>"]       一件を棚（koushu-ops の『棚』『棚-案』）へ。本文に動画の URL と番号は書かない
//     node tools/yt-okiba.js status | view             数（JSON）／パネルに出す形（JSON・URL と番号は無い）
//   削除の口は無い。決まった刻に走る形は無い（押した時だけ）。
//   作り値：YT_OKIBA_DIR（置き場の上の所）／YT_YOTEN（要点の控え）／YT_HOME（受信箱の ~/.claude の代わり）／HD_FAKE_GH（棚へ立てる予定をファイルへ書くだけ・gh を叩かない）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const T = require('./horidashi-tsukusu.js');
const OK = require('./horidashi-okiba.js');
const HOME = process.env.YT_HOME || path.join(os.homedir(), '.claude');
const BASE = process.env.YT_OKIBA_DIR || path.join(os.homedir(), '.claude', 'local-only', 'yt-okiba');
const SRC = process.env.YT_YOTEN || path.join(os.homedir(), '.claude', 'yt-yoten.jsonl');
const now = () => new Date().toISOString();
const ytId = vid => crypto.createHash('sha1').update('youtube:' + String(vid)).digest('hex').slice(0, 12);
const MIKATA = s => { const m = /^(新しく使える|もう入っている|合わない)\s*[—-]*\s*(.*)$/.exec(String(s || '').trim()); return m ? { k: m[1], why: m[2] } : { k: '', why: '' }; };

const Y = OK.okibaAt({
  base: BASE,
  seen: false,
  shelfTitle: '棚：YouTube の案：',
  titleOf: x => scrub(x.title, x),
  markOf: x => 'YouTube 置き場: ' + x.id,
  bodyOf: (x, note) => '型：調べ\n見積もり：小\n枠の文：YouTube の要点の置き場から、本人が「棚へ」で移した物。本人が「やる」と言うまで回さない（枠 999）。\n'
    + '物：' + scrub(x.title, x).slice(0, 160) + '\n元：YouTube の要点の控え（置き場の id ' + x.id + '・動画の URL と番号は書かない）\n'
    + '要点：\n' + (x.yoten || []).map(l => scrub(l, x)).join('\n').slice(0, 600) + '\n'
    + '案：' + (note || (x.ni ? '点 ' + x.ni.ten + '・' + x.ni.nani + '・' + x.ni.komari + '・' + x.ni.wake : '941 の印「' + (x.mikata || 'なし') + '」。まだ点を付けていない。')) + '\n'
    + 'やらない事：番地・鍵・合言葉・再生リストのリンクと番号・動画の番号は書かない。\n由来：tools/yt-okiba.js（' + now() + '）。\nYouTube 置き場: ' + x.id
});

// 動画の番号・URL らしい物を字から抜く（題や要点に紛れても公開の所に出さない）
function scrub(s, x) {
  let t = String(s || '').replace(/https?:\/\/\S+/gi, '…').replace(/(?:www\.)?(?:youtu\.be|youtube\.com)\/\S*/gi, '…').replace(/\S*[?&](?:v|list)=\S*/gi, '…').replace(/\bPL[A-Za-z0-9_-]{10,}/g, '…');   /* 裏取りの直し：URL・watch?v=・list= の字ごと抜き、番号らしい PL… も抜く。動画の番号は最後に抜く */
  if (x && x.vid) { t = t.split(String(x.vid)).join('…'); }
  return t;
}

// 要点の近さ（kiji-mita.js と同じ物差し：二字の組の重なり Dice・一つが 0.7 以上で同じ・記事の要点の半分以上が同じなら同じ物）
const NEAR = 0.7, SAME = 0.5;
const normP = s => String(s || '').normalize('NFKC').toLowerCase().replace(/^[\s\-・*●○◆■□▶►>＞\d.)）、]+/, '').replace(/[\s、。，．,.!！?？「」『』（）()【】\[\]:：;；"'“”‘’・\-—–~〜]/g, '');
function grams(s) { const g = new Map(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); g.set(k, (g.get(k) || 0) + 1); } return g; }
function dice(a, b) { if (a.size === 0 || b.size === 0) { return 0; } let inter = 0, na = 0, nb = 0; a.forEach((v, k) => { na += v; if (b.has(k)) { inter += Math.min(v, b.get(k)); } }); b.forEach(v => { nb += v; }); return 2 * inter / (na + nb); }
const pointsOf = ys => (ys || []).map(normP).filter(s => s.length >= 4).map(grams);
function sameYoten(pa, pb) { if (!pa.length || !pb.length) { return false; } let hit = 0; pa.forEach(g => { if (pb.some(h => dice(g, h) >= NEAR)) { hit++; } }); return hit / pa.length >= SAME; }

function readSrc() {
  if (!fs.existsSync(SRC)) { return []; }
  return fs.readFileSync(SRC, 'utf8').split('\n').filter(l => l.trim()).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(x => x && x.vid);
}

// 一段目：増えた分だけ置き場へ足す。返り：{ src（控えの本数）, before（前からあった）, add（今回足した）, kept, dropped, why（外した訳ごとの数） }
function fill() {
  const have = T.okibaItems(Y.OKI), ids = new Set(have.map(x => x.id));
  const ichiOf = T.makeIchi(have);
  const keptPts = have.filter(x => !(x.ichi && x.ichi.drop)).map(x => ({ id: x.id, p: pointsOf(x.yoten) }));
  const rows = [], why = {};
  const src = readSrc();
  src.forEach(r => {
    const id = ytId(r.vid); if (ids.has(id)) { return; } ids.add(id);
    const mk = MIKATA(r.mikata), yoten = Array.isArray(r.yoten) ? r.yoten.map(String) : [];
    const hay = (String(r.title || '') + ' ' + yoten.join(' ')).toLowerCase();
    let drop = '';
    if (mk.k === 'もう入っている' || mk.k === '合わない') { drop = '941 の印：' + mk.k + (mk.why ? '（' + mk.why.slice(0, 60) + '）' : ''); }
    if (!drop) { drop = ichiOf({ id: id, url: '', title: r.title }, hay); }
    const p = pointsOf(yoten);
    if (!drop) { const dup = keptPts.find(k => sameYoten(p, k.p)); if (dup) { drop = '重なり：同じ要点が先に入っている（' + dup.id + '）'; } }
    if (!drop) { keptPts.push({ id: id, p: p }); }
    if (drop) { const w = drop.split('（')[0]; why[w] = (why[w] || 0) + 1; }
    rows.push({ id: id, vid: String(r.vid), url: String(r.url || ''), title: String(r.title || '').slice(0, 160), src: 'yt', srcName: 'YouTube', at: String(r.at || ''), foundAt: now(),
      yoten: yoten.slice(0, 8).map(s => s.slice(0, 200)), mikata: mk.k, text: yoten.join(' ').slice(0, 300),
      hint: { line: (mk.k ? mk.k + (mk.why ? '：' + mk.why : '') : '941 の印なし').slice(0, 120), score: 0 },
      ichi: drop ? { drop: drop } : { ok: true }, ni: null });
  });
  T.appendItems(Y.OKI, rows);
  const res = { at: now(), src: src.length, before: have.length, add: rows.length, kept: rows.filter(r => !r.ichi.drop).length, dropped: rows.filter(r => r.ichi.drop).length, why: why };
  fs.mkdirSync(Y.OKI, { recursive: true }); fs.appendFileSync(path.join(Y.OKI, 'fill-log.jsonl'), JSON.stringify(res) + '\n');
  return res;
}

function unscored() { return Y.merged().filter(x => x.state === '案' && !x.ni); }

// パネルの釦：一段目のあと、点の無い案があれば受信箱へ一行（窓の Claude が二段目を付ける）。同じ顔ぶれへの頼みは 6 時間に一度まで
function wake() {
  const f = fill(), un = unscored(), sig = crypto.createHash('sha1').update(un.map(x => x.id).sort().join(',')).digest('hex').slice(0, 12);
  const wf = path.join(Y.OKI, 'wake.json'); let last = {}; try { last = JSON.parse(fs.readFileSync(wf, 'utf8')); } catch (e) { last = {}; }
  let asked = false;
  if (un.length && !(last.sig === sig && Date.now() - Date.parse(last.askAt || 0) < 6 * 3600 * 1000)) {
    const stamp = new Date().toLocaleString('sv-SE');
    fs.appendFileSync(path.join(HOME, 'inbox.txt'), '[ ] ' + stamp + '  YouTube の置き場：点の無い案 ' + un.length + ' 件（今回足した ' + f.add + '・外した ' + f.dropped + '）。node tools/yt-okiba.js todo で要点を読み、今の困り事に照らして node tools/yt-okiba.js ten <id> <点> --wake 訳 --nani 何の物か --komari 効く困り事 で点を付ける（掘り出しの二段目と同じ・棚へは移さない・枠 999）\n');
    last = { sig: sig, askAt: now(), n: un.length }; asked = true;
  }
  fs.writeFileSync(wf, JSON.stringify(Object.assign({}, last, { pressAt: now(), fill: f })));
  return { fill: f, unscored: un.length, asked: asked };
}

// パネルに出す形（state.json の panelView.ytTop）：上の 10 件は詳しく、残りの案は全部を短く。URL・動画の番号は入れない
function view() {
  const items = Y.merged(), an = items.filter(x => x.state === '案').sort(OK.sortAn);
  let w = {}; try { w = JSON.parse(fs.readFileSync(path.join(Y.OKI, 'wake.json'), 'utf8')); } catch (e) { w = {}; }
  const dropWhy = {}; items.filter(x => x.state === '外した').forEach(x => { const k = x.ichi.drop.split('（')[0]; dropWhy[k] = (dropWhy[k] || 0) + 1; });
  const line = x => scrub(x.ni ? [x.ni.nani, x.ni.komari].filter(Boolean).join('・') : (x.hint && x.hint.line) || '', x);
  return { n: an.length, tana: items.filter(x => x.state === '棚へ').length, soto: items.filter(x => x.state === '外した').length, noTen: an.filter(x => !x.ni).length, dropWhy: dropWhy,
    pressAt: String(w.pressAt || ''), askAt: String(w.askAt || ''),
    items: an.slice(0, 10).map(x => ({ id: x.id, t: scrub(x.title, x).replace(/\s+/g, ' ').slice(0, 90), ten: x.ni ? Number(x.ni.ten) : null, line: line(x).slice(0, 120), why: scrub((x.ni && x.ni.wake) || '', x).slice(0, 160) })),
    rest: an.slice(10).map(x => ({ id: x.id, t: scrub(x.title, x).replace(/\s+/g, ' ').slice(0, 40), ten: x.ni ? Number(x.ni.ten) : null })) };
}

function main() {
  const a = process.argv.slice(2), cmd = a[0], opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
  if (cmd === 'fill') { console.log(JSON.stringify(fill())); return; }
  if (cmd === 'wake') { console.log(JSON.stringify(wake())); return; }
  if (cmd === 'view') { console.log(JSON.stringify(view())); return; }
  if (cmd === 'status') { const items = Y.merged(), c = {}; items.forEach(x => { c[x.state] = (c[x.state] || 0) + 1; }); console.log(JSON.stringify({ total: items.length, counts: c, noTen: unscored().length })); return; }
  if (cmd === 'todo') {
    const un = unscored().slice(0, Number(opt('--n')) || 1e9);
    if (a.indexOf('--json') >= 0) { console.log(JSON.stringify(un.map(x => ({ id: x.id, title: x.title, mikata: x.hint.line, yoten: x.yoten })))); return; }
    un.forEach(x => { console.log(x.id + '  ' + x.title + '\n  941：' + x.hint.line + '\n' + (x.yoten || []).map(l => '  ' + l).join('\n')); });
    console.log('点の無い案 ' + unscored().length + ' 件'); return;
  }
  if (cmd === 'ten') { const r = Y.ten(a[1], Number(a[2]), { wake: opt('--wake'), nani: opt('--nani'), komari: opt('--komari') }); if (!r.ok) { console.log(r.why); process.exitCode = r.code; return; } console.log('点を付けた：' + a[1] + ' ' + Number(a[2])); return; }
  if (cmd === 'ten-file') {
    let list = []; try { list = JSON.parse(fs.readFileSync(a[1], 'utf8').replace(/^\uFEFF/, '')); } catch (e) { console.log('読めない：' + a[1]); process.exitCode = 1; return; }
    let ok = 0; const ng = []; list.forEach(t => { const r = Y.ten(t.id, Number(t.ten), t); if (r.ok) { ok++; } else { ng.push(t.id + '：' + r.why); } });
    console.log(JSON.stringify({ ok: ok, ng: ng })); if (ng.length) { process.exitCode = 1; } return;
  }
  if (cmd === 'tana') { const r = Y.tana(a[1], a[2]); console.log(JSON.stringify(r)); if (!r.ok) { process.exitCode = 1; } return; }
  console.log('fill | wake | todo [--json] [--n N] | ten <id> <点> [--wake][--nani][--komari] | ten-file <json> | tana <id> ["一言"] | status | view（削除の口は無い）'); process.exitCode = 2;
}
if (require.main === module) { main(); }
module.exports = { fill, wake, view, unscored, ytId, scrub, Y };
