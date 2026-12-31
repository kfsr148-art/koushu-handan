#!/usr/bin/env node
// tameshi.js（紙 2005 する事 4）：作り値で machi-wa.js を流す。置き場は os.tmpdir() の下の写しだけ（本物の列・札・~/.claude は読まない・書かない）。
//   二者の輪・三者の輪・一代目と二代目にまたがる輪・輪でない長い待ち・数えない物（黙っている・外した・切れた）・二度鳴らさない・正しい繰り返し。
//   使い方：node w2005-wa/tameshi.js   … 一件ずつ「ok／NG」と、終わりに「合格 N／N」。一つでも NG なら終わりの数 1。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const M = require('./machi-wa.js');

const NOW = 1800000000;
let ok = 0, ng = 0;
const miru = (na, cond, extra) => { if (cond) ok++; else ng++; process.stdout.write((cond ? 'ok  ' : 'NG  ') + na + (extra ? '　' + extra : '') + '\n'); };

function okiba() {
  const r = fs.mkdtempSync(path.join(os.tmpdir(), 'machi-wa-'));
  for (const d of ['shigoto', 'kekka', 'narabi/kami-in', 'narabi/kami-matsu/michi', 'narabi/machi']) fs.mkdirSync(path.join(r, d), { recursive: true });
  const kaku = (p, s) => fs.writeFileSync(path.join(r, p), typeof s === 'string' ? s : JSON.stringify(s));
  const kami = (name, lines) => kaku('shigoto/' + name, '# 紙\n\n' + lines.map(l => '- ' + l + '\n').join('') + '\n本文\n');
  const kekka = (name, mark) => kaku('kekka/' + name, '答え\nMARK: ' + mark + '\n');
  const michi = (m, kamiNa, dai, extra) => kaku(M.michiFile(m), Object.assign({ v: 1, michi: m, kami: kamiNa, dai, at: NOW - 60 }, extra || {}));
  const kamiIn = (kamiNa, dai, extra) => kaku('narabi/kami-in/' + kamiNa + '.json', Object.assign({ v: 1, kami: kamiNa, dai, at: NOW - 60, kire: 5400 }, extra || {}));
  const fuda = files => kaku('narabi/kakari.json', { v: 1, files });
  const machi = (na, rec) => kaku('narabi/machi/' + na + '.json', Object.assign({ v: 1, at: NOW - 30 }, rec));
  const narabi = items => kaku('narabi/narabi.json', { v: 1, items });
  return { r, kaku, kami, kekka, michi, kamiIn, fuda, machi, narabi };
}
const hashiru = (o, extra) => M.waMiru(M.dirStore(o.r), Object.assign({ now: NOW }, extra || {}));
const kagi = r => r.wa.map(w => w.kagi).join(' ');
const F = (by, waku) => ({ by, waku: String(waku), at: NOW - 100, until: NOW + 2000 });

// 1 二者の輪（続どうし）
{
  const o = okiba();
  o.kami('3001-a.md', ['続：3002']); o.kami('3002-b.md', ['続：3001']);
  const r = hashiru(o);
  miru('二者の輪（続→続）', kagi(r) === '3001-3002', r.wa.map(w => w.gyou).join(' / '));
}
// 2 三者の輪（書き物の札の待ち）
{
  const o = okiba();
  o.fuda({ 'a/f1.js': F('nidaime', 3012), 'a/f2.js': F('nidaime', 3013), 'a/f3.js': F('nidaime', 3011) });
  o.machi('n-3011', { dai: 'nidaime', waku: '3011', on: { fuda: ['a/f1.js'] } });
  o.machi('n-3012', { dai: 'nidaime', waku: '3012', on: { fuda: ['a\\f2.js'] } });
  o.machi('n-3013', { dai: 'nidaime', waku: '3013', on: { fuda: ['./a/f3.js'] } });
  const r = hashiru(o);
  miru('三者の輪（札→札→札）', kagi(r) === '3011-3012-3013' && r.wa[0].michi.length === 4, r.wa.map(w => w.gyou).join(' / '));
}
// 3 一代目と二代目にまたがる輪（札）＋ 輪へ流れ込むだけの紙（触）は輪に入れない
{
  const o = okiba();
  o.narabi([{ waku: '3021', taken: { by: 'ichidai', at: NOW - 900 } }, { waku: '3022', taken: { by: 'nidaime', at: NOW - 900 } }]);
  o.fuda({ 'b/x.js': F('ichidai', 3021), 'b/y.js': F('nidaime', 3022) });
  o.machi('i-3021', { dai: 'ichidai', waku: '3021', on: { fuda: ['b/y.js'] } });
  o.machi('n-3022', { dai: 'nidaime', waku: '3022', on: { fuda: ['b/x.js'] } });
  o.kami('w3021-ichi.md', ['触：w3021-michi']); o.michi('w3021-michi', 'w3021-ichi.md', 'ichidai');
  o.kami('3023-matsu.md', ['触：w3021-michi']);
  const r = hashiru(o);
  const g = r.wa[0] ? r.wa[0].gyou : '';
  miru('一代目と二代目にまたがる輪', kagi(r) === '3021-3022' && /一代目/.test(g) && /二代目/.test(g), g);
  miru('輪へ流れ込むだけの紙（3023→3021）は輪に入れない', r.sen === 3 && !/3023/.test(kagi(r)));
}
// 4 輪でない長い待ち（続の鎖 4 段＋35 分前からの札の待ち）
{
  const o = okiba();
  o.kami('3031-a.md', ['続：3032']); o.kami('3032-b.md', ['続：3033']); o.kami('3033-c.md', ['続：3034']); o.kami('3034-d.md', []);
  o.fuda({ 'c/z.js': F('nidaime', 3034) });
  o.machi('i-3035', { dai: 'ichidai', waku: '3035', at: NOW - 35 * 60, on: { fuda: ['c/z.js'] } });
  const r = hashiru(o);
  miru('輪でない長い待ち（鎖 4 段・35 分の待ち）は知らせない', r.wa.length === 0 && r.sen === 4, '線 ' + r.sen);
}
// 5 数えない物：終わった番号への続・TOCHUU の続きが OWARI・外した札の待ち・切れた印・free の印・生きている刻が古いだけ
{
  const o = okiba();
  o.kami('3041-a.md', ['続：3042']); o.kami('3042-b.md', ['続：3041']); o.kekka('3042-b.md', 'OWARI');
  o.kami('3043-a.md', ['続：3044']); o.kami('3044-b.md', []); o.kekka('3044-b.md', 'TOCHUU');
  o.kami('3044-b-tsuzuki-1.md', ['続：3043']); o.kekka('3044-b-tsuzuki-1.md', 'OWARI');
  o.fuda({ 'd/p.js': F('nidaime', 3046), 'd/q.js': F('ichidai', 3045) });
  o.machi('i-3045', { dai: 'ichidai', waku: '3045', on: { fuda: ['d/p.js'] } });
  o.machi('n-3046', { dai: 'nidaime', waku: '3046', on: { fuda: ['d/q.js'] }, owari: NOW - 5 });
  o.kami('3047-a.md', ['触：m1']); o.michi('m1', '3048-b.md', 'nidaime', { at: NOW - 6000 }); o.kami('3048-b.md', ['触：m2']); o.michi('m2', '3047-a.md', 'ichidai', { free: 1 });
  o.narabi([{ waku: '3049', taken: { by: 'nidaime', at: NOW - 99999 } }]);
  const r = hashiru(o);
  miru('数えない物（終わった続・続きの OWARI・外した待ち・切れた印・free・黙っているだけ）', r.wa.length === 0, '線 ' + r.sen + ' 輪 ' + kagi(r));
}
// 6 二度鳴らさない（覚え＋出し物）・消えた輪は覚えから外し、また出たら鳴らす
{
  const o = okiba(), jou = path.join(o.r, 'jou.json'), deru = path.join(o.r, 'deru.json');
  fs.writeFileSync(deru, JSON.stringify({ '2001-ichi.md': { why: 'tochuu', n: '2000', at: NOW } }));
  o.fuda({ 'e/a.js': F('nidaime', 3051), 'e/b.js': F('ichidai', 3052) });
  o.machi('n-3051', { dai: 'nidaime', waku: '3051', on: { fuda: ['e/b.js'] } });
  o.machi('i-3052', { dai: 'ichidai', waku: '3052', on: { fuda: ['e/a.js'] } });
  const r1 = hashiru(o, { jou, deru }), r2 = hashiru(o, { jou, deru });
  const d = JSON.parse(fs.readFileSync(deru, 'utf8'));
  miru('一回目は鳴らす・二回目は鳴らさない', r1.atarashii.join() === '3051-3052' && r2.atarashii.length === 0 && r2.wa.length === 1);
  miru('出し物は kami-matsu の形で一つだけ・ほかの出し物は残す', d['wa:3051-3052'] && d['wa:3051-3052'].why === 'wa' && d['2001-ichi.md'] && Object.keys(d).length === 2, JSON.stringify(d['wa:3051-3052']));
  o.machi('i-3052', { dai: 'ichidai', waku: '3052', on: { fuda: ['e/a.js'] }, owari: NOW - 1 });   // 札が取れた（待ちが終わった）
  const r3 = hashiru(o, { jou, deru }); const d3 = JSON.parse(fs.readFileSync(deru, 'utf8'));
  o.machi('i-3052', { dai: 'ichidai', waku: '3052', on: { fuda: ['e/a.js'] } });                   // また待った
  const r4 = hashiru(o, { jou, deru });
  miru('輪が解けたら出し物も覚えも外す・また出たら鳴らす', r3.wa.length === 0 && !d3['wa:3051-3052'] && r4.atarashii.join() === '3051-3052');
}
// 7 自分を待つ紙（続：自分の番号）
{
  const o = okiba(); o.kami('3061-a.md', ['続：3061']);
  const r = hashiru(o);
  miru('自分を待つ紙（一人の輪）', kagi(r) === '3061', r.wa.map(w => w.gyou).join(''));
}
// 8 空回りと正しい繰り返し
{
  const S = (t, sig) => ({ t, sig, name: sig.split('|')[0] });
  const k = st => M.karamawari(st, 3, 300, 4);
  const same3 = [S(0, 'Bash|a|x'), S(10, 'Bash|a|x'), S(20, 'Bash|a|x')];
  miru('同じ手・同じ返り 3 回・10 秒おき → 空回り', k(same3).length === 1);
  miru('同じ手・同じ返り 2 回だけ → 知らせない', k(same3.slice(0, 2)).length === 0);
  miru('同じ手でも返りが毎回違う（進んでいる）→ 知らせない', k([S(0, 'Bash|a|1'), S(5, 'Bash|a|2'), S(10, 'Bash|a|3'), S(15, 'Bash|a|4'), S(20, 'Bash|a|5')]).length === 0);
  miru('同じ手・同じ返り 3 回でも一回り 400 秒 → 知らせない', k([S(0, 'Bash|a|x'), S(400, 'Bash|a|x'), S(800, 'Bash|a|x')]).length === 0);
  miru('二手の回り（読む→直す）を 3 回・同じ返り → 空回り（形 2）', (() => { const h = k([S(0, 'Read|f|1'), S(5, 'Edit|f|e'), S(10, 'Read|f|1'), S(15, 'Edit|f|e'), S(20, 'Read|f|1'), S(25, 'Edit|f|e')]); return h.length === 1 && h[0].kata === 2 && h[0].kai === 3; })());
  miru('間に別の手が挟まる繰り返し（直して試す）→ 知らせない', k([S(0, 'Bash|t|ng'), S(5, 'Edit|f|1'), S(10, 'Bash|t|ng'), S(15, 'Edit|f|2'), S(20, 'Bash|t|ng'), S(25, 'Edit|f|3')]).length === 0);
  // 記録のファイルから読む形（tool_use と tool_result の組）
  const r = fs.mkdtempSync(path.join(os.tmpdir(), 'machi-wa-k-')), f = path.join(r, 'a.jsonl');
  const L = []; for (let i = 0; i < 4; i++) { const ts = new Date((NOW + i * 20) * 1000).toISOString(); L.push(JSON.stringify({ type: 'assistant', timestamp: ts, message: { content: [{ type: 'tool_use', id: 't' + i, name: 'Bash', input: { command: 'node x.js' } }] } })); L.push(JSON.stringify({ type: 'user', timestamp: ts, message: { content: [{ type: 'tool_result', tool_use_id: 't' + i, content: i === 0 ? 'done 5/9' : 'done 9/9' }] } })); }
  fs.writeFileSync(f, L.join('\n') + '\n');
  const h = M.karamawari(M.te(f, false), 3, 300, 4), hn = M.karamawari(M.te(f, true), 3, 300, 4);
  miru('記録から：進んだ一回を除いた同じ返り 3 回だけを空回りに（返りを見ないと 4 回）', h.length === 1 && h[0].kai === 3 && h[0].at === 1 && hn[0].kai === 4);
}
process.stdout.write('合格 ' + ok + '／' + (ok + ng) + '\n');
if (ng) process.exitCode = 1;
