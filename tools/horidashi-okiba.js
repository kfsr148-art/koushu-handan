#!/usr/bin/env node
// 枠 997・998（2026-12-23）：尽きるまで掘った物の置き場（棚の案とは別の所）。何も消さない。削除の口は作らない。
//   置き場の物：reports/horidashi/okiba/items-NNNN.jsonl（雲の horidashi-tsukusu.js だけが書き足す）
//   印の記録：reports/horidashi/okiba/marks.jsonl（VAIO だけが書き足す・棚へ・点）。物と印を分けて、雲と VAIO が同じファイルを書かないようにした（押し合いで崩れない）
//   使い方：
//     node tools/horidashi-okiba.js build [--out <dir>] [--size 100]   一覧を頁に分けて書く（index.json と an-0001.json…・1000 件を超えても一頁ずつ開ける）
//     node tools/horidashi-okiba.js tana <id> ["<一言>"]             一件を棚（koushu-ops の『棚』『棚-案』）へ移し、案の一覧から外す（置き場の物は消さない）
//     node tools/horidashi-okiba.js ten <id> <点> [--wake 字] [--nani 字] [--komari 字]   二段目（窓の Claude）の点。付け直しは何度でも（前の点は記録に残る）
//     node tools/horidashi-okiba.js stop                              止めの合図を書く（hori/stop.json・押すのは窓）
//     node tools/horidashi-okiba.js status                            今何件・掘りの途中か終わりか・掘り先ごと（JSON）
//     node tools/horidashi-okiba.js shelf-seen <棚の一覧の json>      棚（gh issue list --json number,title,state,body）の写しから、掘り出しの物の課題だけを選び、その idOf の hash を shelf-seen.json へ（URL・本文は書かない・雲が二重に入れないため）
//   作り値：HD_HORI_DIR＝置き場の上の所（既定 reports/horidashi）／HD_FAKE_GH＝棚へ立てる予定をこのファイルへ書くだけ（gh を叩かない）
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const T = require('./horidashi-tsukusu.js');
const BASE = process.env.HD_HORI_DIR || path.join(__dirname, '..', 'reports', 'horidashi');
const OKI = path.join(BASE, 'okiba'), HORI = path.join(BASE, 'hori'), MARKS = path.join(OKI, 'marks.jsonl');
const SHELF_REPO = 'kfsr148-art/koushu-ops';
const now = () => new Date().toISOString();
function readJson(f, d) { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return d; } }
function marks() { if (!fs.existsSync(MARKS)) { return []; } return fs.readFileSync(MARKS, 'utf8').split('\n').filter(l => l.trim()).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean); }
function addMark(m) { fs.mkdirSync(OKI, { recursive: true }); fs.appendFileSync(MARKS, JSON.stringify(Object.assign({ at: now() }, m)) + '\n'); }
// 物と印を合わせる：state＝案／棚へ／外した（一段目）。ni＝二段目の今の点（niHist に前の点）
function merged() {
  const items = T.okibaItems(OKI), ms = marks(), by = new Map(items.map(x => [x.id, x]));
  items.forEach(x => { x.state = x.ichi && x.ichi.drop ? '外した' : '案'; x.niHist = []; });
  ms.forEach(m => { const x = by.get(m.id); if (!x) { return; }
    if (m.kind === '棚へ') { x.state = '棚へ'; x.tana = { no: m.no || 0, how: m.how || '', at: m.at }; }
    if (m.kind === '点') { const p = x.ni || {}; if (x.ni) { x.niHist.push(x.ni); } x.ni = { ten: m.ten, wake: m.wake || p.wake || '', nani: m.nani || p.nani || '', komari: m.komari || p.komari || '', at: m.at }; } });   /* 付け直しで書かなかった欄は前の点のまま */
  return items;
}
const light = x => ({ id: x.id, title: x.title, url: x.url, src: x.src, srcName: x.srcName, at: x.at, foundAt: x.foundAt, hint: x.hint, ni: x.ni, niN: (x.niHist || []).length, drop: x.ichi && x.ichi.drop || '', tana: x.tana || null });
function build(out, size) {
  const items = merged(), st = readJson(path.join(HORI, 'state.json'), null);
  const sortAn = (a, b) => ((b.ni ? b.ni.ten : -1) - (a.ni ? a.ni.ten : -1)) || (((b.hint && b.hint.score) || 0) - ((a.hint && a.hint.score) || 0)) || String(b.at).localeCompare(String(a.at));
  const groups = { an: items.filter(x => x.state === '案').sort(sortAn), tana: items.filter(x => x.state === '棚へ').sort((a, b) => String(b.tana.at).localeCompare(String(a.tana.at))), soto: items.filter(x => x.state === '外した').sort((a, b) => String(b.foundAt).localeCompare(String(a.foundAt))) };
  fs.mkdirSync(out, { recursive: true });
  const idx = { at: now(), total: items.length, pageSize: size, counts: {}, noTen: groups.an.filter(x => !x.ni).length, bySrc: {}, dropWhy: {}, hori: st ? { runId: st.runId, done: st.done, why: st.why || '', legs: st.legs, total: st.total, updatedAt: st.updatedAt, rest: Object.keys(st.keys || {}).filter(k => !st.keys[k].done).length } : null, groups: {} };
  items.forEach(x => { idx.bySrc[x.src] = (idx.bySrc[x.src] || 0) + 1; if (x.state === '外した') { const w = x.ichi.drop.split('（')[0]; idx.dropWhy[w] = (idx.dropWhy[w] || 0) + 1; } });
  Object.keys(groups).forEach(g => {
    const arr = groups[g], pages = [];
    idx.counts[{ an: '案', tana: '棚へ', soto: '外した' }[g]] = arr.length;
    for (let i = 0; i < arr.length; i += size) { const f = g + '-' + String(pages.length + 1).padStart(4, '0') + '.json'; fs.writeFileSync(path.join(out, f), JSON.stringify(arr.slice(i, i + size).map(light))); pages.push({ file: f, n: Math.min(size, arr.length - i) }); }
    // 前に書いた頁で、今は要らなくなった後ろの頁は空にする（消さない）
    for (let k = pages.length + 1; fs.existsSync(path.join(out, g + '-' + String(k).padStart(4, '0') + '.json')); k++) { fs.writeFileSync(path.join(out, g + '-' + String(k).padStart(4, '0') + '.json'), '[]'); }
    idx.groups[g] = { n: arr.length, pages: pages };
  });
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(idx, null, 1));
  return idx;
}
function gh(args, input) {
  // 作り値の一覧：前に作り値へ立てた物（create の行）を開いた課題として返す（gh を叩かない・一覧は記録に書かない）
  if (process.env.HD_FAKE_GH && args[1] === 'list') { const rows = fs.existsSync(process.env.HD_FAKE_GH) ? fs.readFileSync(process.env.HD_FAKE_GH, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []; return JSON.stringify(rows.map((r, i) => ({ n: 9001 + i, r: r })).filter(x => x.r.gh[1] === 'create').map(x => ({ number: x.n, title: x.r.gh[x.r.gh.indexOf('--title') + 1], body: x.r.input }))); }
  // 作り値の「25 秒で殺された」：課題は立った（記録に書く）が、返りが来ない
  if (process.env.HD_FAKE_GH && process.env.HD_FAKE_GH_KILL && args[1] === 'create') { fs.appendFileSync(process.env.HD_FAKE_GH, JSON.stringify({ at: now(), gh: args, input: input || '' }) + '\n'); const e = new Error('spawnSync gh ETIMEDOUT（作り物）'); e.code = 'ETIMEDOUT'; throw e; }
  if (process.env.HD_FAKE_GH) { fs.appendFileSync(process.env.HD_FAKE_GH, JSON.stringify({ at: now(), gh: args, input: input || '' }) + '\n'); return 'https://github.com/' + SHELF_REPO + '/issues/' + (9000 + fs.readFileSync(process.env.HD_FAKE_GH, 'utf8').split('\n').filter(Boolean).length); }
  return cp.execFileSync('gh', args, { encoding: 'utf8', input: input, timeout: 25000, killSignal: 'SIGKILL', windowsHide: true });
}
function tana(id, note) {
  const x = merged().find(i => i.id === id);
  if (!x) { return { ok: false, why: '置き場に無い id：' + id }; }
  if (x.state === '棚へ') { return { ok: true, id: id, no: x.tana.no, how: '前に移した（何もしない）' }; }
  const seen = (readJson(path.join(OKI, 'shelf-seen.json'), {}).ids || []);
  if (seen.indexOf(T.idOf(x.url)) >= 0) { addMark({ id: id, kind: '棚へ', no: 0, how: '棚に前からある（立てない）' }); return { ok: true, id: id, no: 0, how: '棚に前からある（立てない）' }; }
  const title = '棚：掘り出しの案：' + String(x.title).replace(/\s+/g, ' ').slice(0, 70);
  const body = '型：調べ\n見積もり：小\n枠の文：尽きるまで掘った置き場から、本人が「棚へ」で移した物。本人が「やる」と言うまで回さない（枠 998）。\n'
    + '物：' + String(x.title).slice(0, 160) + '\n元：' + String(x.url).replace(/^git\+/, '') + '\n'
    + '案：' + (note || (x.ni ? '点 ' + x.ni.ten + '・' + x.ni.nani + '・' + x.ni.komari + '・' + x.ni.wake : (x.hint ? '掘り出しの見立ては「' + x.hint.line + '」。' : '') + 'まだ点を付けていない。')) + '\n'
    + 'やらない事：番地・鍵・合言葉・再生リストのリンクは書かない。\n由来：tools/horidashi-okiba.js（' + now() + '）。\n掘り出し: ' + T.normUrl(x.url);
  // 枠 998 の直し（裏取り 4 回目）：前の押しで gh issue create が 25 秒で殺され、課題は立ったのに印が付かなかった時に、押し直して同じ物を二つ立てない。
  //   作る前に、棚の開いた課題の中に本文の「掘り出し: <normUrl>」の行が同じ物（＝同じ物の課題）があるかを見る。題は 70 字で切るので題ではなく印の行で比べる。あれば印だけ付けて立てない。
  //   一覧が取れない時は立てない（二つ立つより、押し直してもらう方を取る）
  const mark = '掘り出し: ' + T.normUrl(x.url);
  let list; try { list = JSON.parse(gh(['issue', 'list', '--repo', SHELF_REPO, '--label', '棚', '--state', 'open', '--limit', '1000', '--json', 'number,title,body'])); } catch (e) { return { ok: false, why: '棚の開いた課題を確かめられなかった（立てていない・印は付けていない）：' + String(e.message).slice(0, 80) }; }
  const already = (list || []).find(i => String(i.body || '').split('\n').some(l => l.trim() === mark));
  if (already) { addMark({ id: id, kind: '棚へ', no: already.number, how: '前の押しで立っていた（立て直さない）' }); return { ok: true, id: id, no: already.number, how: '前の押しで立っていた（立て直さない）' }; }
  let out; try { out = gh(['issue', 'create', '--repo', SHELF_REPO, '--label', '棚', '--label', '棚-案', '--title', title, '--body-file', '-'], body); } catch (e) { return { ok: false, why: '棚へ立てられなかった（印は付けていない）：' + String(e.message).slice(0, 80) }; }
  const no = Number((/issues\/([0-9]+)/.exec(String(out)) || [])[1] || 0);
  addMark({ id: id, kind: '棚へ', no: no, how: '新しく立てた' });
  return { ok: true, id: id, no: no, how: '新しく立てた' };
}
function main() {
  const a = process.argv.slice(2), cmd = a[0], opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
  if (cmd === 'build') { const out = opt('--out') || path.join(OKI, 'view'); const r = build(out, Number(opt('--size') || 100)); console.log(JSON.stringify({ out: out, total: r.total, counts: r.counts, pages: Object.keys(r.groups).map(g => g + ' ' + r.groups[g].pages.length + ' 頁') })); return; }
  if (cmd === 'tana') { const r = tana(a[1], a[2]); console.log(JSON.stringify(r)); if (!r.ok) { process.exitCode = 1; } return; }
  if (cmd === 'ten') {
    const ten = Number(a[2]); if (!a[1] || !isFinite(ten)) { console.log('ten <id> <点> [--wake 字] [--nani 字] [--komari 字]'); process.exitCode = 2; return; }
    if (!merged().some(i => i.id === a[1])) { console.log('置き場に無い id：' + a[1]); process.exitCode = 1; return; }
    addMark({ id: a[1], kind: '点', ten: ten, wake: opt('--wake').slice(0, 200), nani: opt('--nani').slice(0, 80), komari: opt('--komari').slice(0, 40) }); console.log('点を付けた：' + a[1] + ' ' + ten); return;
  }
  if (cmd === 'stop') { fs.mkdirSync(HORI, { recursive: true }); fs.writeFileSync(path.join(HORI, 'stop.json'), JSON.stringify({ at: now(), by: 'panel' })); console.log('止めの合図を書いた（押すと雲が次の頁の前に止まる）'); return; }
  if (cmd === 'status') {
    const st = readJson(path.join(HORI, 'state.json'), null), items = merged(), c = {}; items.forEach(x => { c[x.state] = (c[x.state] || 0) + 1; });
    console.log(JSON.stringify({ total: items.length, counts: c, hori: st ? { done: st.done, why: st.why || '', legs: st.legs, updatedAt: st.updatedAt, keys: Object.keys(st.keys).map(k => k + '：' + st.keys[k].pages + ' 頁・新しい ' + st.keys[k].neu + '・' + (st.keys[k].done ? st.keys[k].why : '途中')) } : null }, null, 1)); return;
  }
  if (cmd === 'shelf-seen') {
    // 枠 997 の直し：公開の所へ棚の字を出さない。掘り出しの物の課題（題が「棚：掘り出しの案：」で、本文の終わりに「掘り出し: 」の行がある物）だけを見て、URL は書かず idOf の hash だけ残す
    const list = readJson(a[1], []), ids = []; let skipped = 0;
    list.forEach(i => { const b = String(i.body || ''), m = /(?:^|\n)掘り出し: (\S+)\s*$/.exec(b); if (!/^棚：掘り出しの案：/.test(String(i.title || '')) || !m) { skipped++; return; } const id = T.idOf(m[1]); if (ids.indexOf(id) < 0) { ids.push(id); } });
    fs.mkdirSync(OKI, { recursive: true }); fs.writeFileSync(path.join(OKI, 'shelf-seen.json'), JSON.stringify({ v: 2, note: '棚にある掘り出しの物の idOf（URL は書かない・枠 997）', ids: ids }, null, 1)); console.log('棚の写し：掘り出しの物 ' + ids.length + ' 件（hash だけ）・見なかった課題 ' + skipped + ' 件'); return;
  }
  console.log('build [--out dir] [--size 100] | tana <id> ["一言"] | ten <id> <点> [--wake][--nani][--komari] | stop | status | shelf-seen <棚の json>（削除の口は無い）'); process.exitCode = 2;
}
if (require.main === module) { main(); }
module.exports = { merged, build, tana };
