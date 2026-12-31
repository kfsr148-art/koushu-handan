#!/usr/bin/env node
'use strict';
// tameshi.js（紙 2012 する事 5）：二代目の家の写しで、入る・二度・戻る・途中で止まる・字が違う（と SHA256 違い）・五つが動く、を通す。
//   node w2012-matome/tameshi.js [ireru|modoru|tochuu|chigau|sha|ugoku|ugoku2]（無ければ全部）。一つでも NG なら終わりの番号 1。
//   写しは %TEMP%\w2012-* に作る。本物の ~/.claude は読むだけ（写す元）。子の USERPROFILE・HOME は写し。
const fs = require('fs'), path = require('path'), cp = require('child_process');
const IE = require('./ie.js');
let ok = 0, ng = 0;
const miru = (na, c, x) => { if (c) ok++; else ng++; console.log((c ? 'ok  ' : 'NG  ') + na + (x ? '　' + String(x).replace(/\s+/g, ' ').slice(0, 300) : '')); };
const node = (ie, args, input, env) => cp.spawnSync(process.execPath, args, { input, encoding: 'utf8', env: Object.assign({}, ie.env, env || {}), cwd: ie.f.W, windowsHide: true, timeout: 60000 });
const miruKata = ie => node(ie, [path.join(ie.S, 'w2012-matome', 'ireru.js'), 'miru', '--root', ie.C]).stdout.split('\n').filter(Boolean).map(l => l.split('\t')[1]).join(',');
const same = (a, b) => a.every((x, i) => x === b[i]);
const none = (a, b) => a.every((x, i) => x !== b[i]);
const j = f => JSON.parse(fs.readFileSync(f, 'utf8'));

function tIreru() {
  const ie = IE.tsukuru('ireru'), mae = IE.kao(ie.C);
  let r = IE.ireru31(ie);
  const ato = IE.kao(ie.C);
  miru('入る：終わりの番号 0・三つとも変わる', r.code === 0 && none(mae, ato), r.code + ' ' + r.out.slice(-200));
  miru('入る：三つとも入れた後の形（ato）', miruKata(ie) === 'ato,ato,ato', miruKata(ie));
  miru('入る：九つの台本が itsutsu に在る', ['itsutsu.js', 'ireru.js', 'machi-wa.js', 'saikaku.js', 'kime.json', 'kensan.js', 'akashi.js', 'kimari.js', 'nokori.js'].every(n => fs.existsSync(path.join(ie.C, 'itsutsu', n))));
  miru('入る：前の字を三つ控えた', fs.readdirSync(path.join(ie.C, 'itsutsu', 'mae')).length === 3);
  const at1 = j(path.join(ie.C, 'itsutsu', 'ireta.json')).at;
  miru('入る：足した二つの .js が node --check を通る', ['hooks-w1166/tome-kiroku.js', 'hooks-w1811/tome-issho.js'].every(f => node(ie, ['--check', path.join(ie.C, f)]).status === 0));
  const ps = cp.spawnSync('powershell.exe', ['-NoProfile', '-Command', "$e=$null;[void][System.Management.Automation.Language.Parser]::ParseFile('" + path.join(ie.C, 'nidaime-iki.ps1') + "',[ref]$null,[ref]$e);$e.Count"], { encoding: 'utf8', windowsHide: true });
  miru('入る：nidaime-iki.ps1 の構文の誤り 0', ps.stdout.trim() === '0', ps.stdout.trim());
  miru('入る：nidaime-iki.ps1 は ASCII だけのまま', !/[^\x00-\x7f]/.test(fs.readFileSync(path.join(ie.C, 'nidaime-iki.ps1'), 'latin1')));
  miru('入る：結果の md を書いた（上げる先は偽の送り手）', fs.readdirSync(path.join(ie.C, 'itsutsu')).some(n => /^ireru-kekka-.*\.md$/.test(n)));
  r = IE.ireru31(ie, ['-NoPut']);
  miru('二度：終わりの番号 0・「もう入っている」・字も入れた刻も変わらない', r.code === 0 && /もう入っている（二度目/.test(r.out) && same(ato, IE.kao(ie.C)) && j(path.join(ie.C, 'itsutsu', 'ireta.json')).at === at1, r.out.slice(-160));
}
function tModoru() {
  const ie = IE.tsukuru('modoru'), mae = IE.kao(ie.C);
  let r = IE.ireru31(ie, ['-NoPut']);
  const ato = IE.kao(ie.C);
  r = IE.ireru31(ie, ['-Modosu', '-NoPut']);
  miru('戻る：終わりの番号 0・三つとも前の字', r.code === 0 && same(mae, IE.kao(ie.C)), r.out.slice(-160));
  r = IE.ireru31(ie, ['-Modosu', '-NoPut']);
  miru('戻る二度：「もう前の字」・変わらない', r.code === 0 && /もう前の字（何も変えていない）/.test(r.out) && same(mae, IE.kao(ie.C)));
  miru('戻った後：ireta.json に戻した刻', !!j(path.join(ie.C, 'itsutsu', 'ireta.json')).modoshita);
  r = IE.ireru31(ie, ['-NoPut']);
  miru('戻した後にまた入る', r.code === 0 && same(ato, IE.kao(ie.C)) && !j(path.join(ie.C, 'itsutsu', 'ireta.json')).modoshita);
}
function tTochuu() {
  const ie = IE.tsukuru('tochuu'), mae = IE.kao(ie.C);
  let r = IE.ireru31(ie, ['-NoPut'], { ITSUTSU_TOMERU: '1' });
  miru('途中で止まる：一つ書いた所で止まる（9）', r.code === 9 && miruKata(ie) === 'ato,mae,mae', r.code + ' ' + miruKata(ie));
  r = IE.ireru31(ie, ['-NoPut']);
  const ato = IE.kao(ie.C);
  miru('途中から打ち直す：残り二つを入れる', r.code === 0 && miruKata(ie) === 'ato,ato,ato' && /入れた 2 つ・もう入っていた 1 つ/.test(r.out), r.out.slice(-120));
  r = IE.ireru31(ie, ['-Modosu', '-NoPut'], { ITSUTSU_TOMERU: '2' });
  miru('戻す途中で止まる：二つ戻した所で止まる（9）', r.code === 9 && miruKata(ie) === 'mae,mae,ato', miruKata(ie));
  r = IE.ireru31(ie, ['-Modosu', '-NoPut']);
  miru('戻すのを打ち直す：三つとも前の字', r.code === 0 && same(mae, IE.kao(ie.C)));
  miru('途中で止まっても前の字の控えは一つずつ', fs.readdirSync(path.join(ie.C, 'itsutsu', 'mae')).length === 3 && !same(ato, mae));
}
function tChigau() {
  let ie = IE.tsukuru('chigau');
  fs.appendFileSync(path.join(ie.C, 'hooks-w1811', 'tome-issho.js'), '// ほかの手の書き足し\r\n');
  let mae = IE.kao(ie.C);
  let r = IE.ireru31(ie, ['-NoPut']);
  miru('字が違う：終わりの番号 4・三つとも変えない', r.code === 4 && same(mae, IE.kao(ie.C)), r.out.slice(-200));
  miru('字が違う：五つの台本も置かない（itsutsu.js が無い）', !fs.existsSync(path.join(ie.C, 'itsutsu', 'itsutsu.js')));
  ie = IE.tsukuru('chigau2');
  r = IE.ireru31(ie, ['-NoPut']);
  fs.appendFileSync(path.join(ie.C, 'nidaime-iki.ps1'), '# another hand\r\n');
  mae = IE.kao(ie.C);
  r = IE.ireru31(ie, ['-Modosu', '-NoPut']);
  miru('入れた後にほかの手で変わった：戻さずに止める（4）', r.code === 4 && same(mae, IE.kao(ie.C)), r.out.slice(-160));
}
function tSha() {
  let ie = IE.tsukuru('sha'), mae, r;
  fs.appendFileSync(path.join(ie.S, 'w2007-akashi', 'akashi.js'), '// x\n');
  mae = IE.kao(ie.C);
  r = IE.ireru31(ie, ['-NoPut']);
  miru('SHA256 が違う：終わりの番号 5・何も変えない', r.code === 5 && same(mae, IE.kao(ie.C)) && !fs.existsSync(path.join(ie.C, 'itsutsu', 'akashi.js')), r.out.slice(-160));
}
function tUgoku() {
  const ie = IE.tsukuru('ugoku');
  IE.ireru31(ie, ['-NoPut']);
  const D = path.join(ie.C, 'itsutsu');
  // 2010 kimari（PreToolUse）
  const pre = sid => node(ie, [path.join(ie.C, 'hooks-w1166', 'tome-kiroku.js'), 'matome', path.join(ie.C, 'hooks-w1166', 'butsukari.js'), path.join(ie.C, 'hooks-w1166', 'kan-no-shiri.js')],
    JSON.stringify({ session_id: sid, hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'echo hi' }, cwd: ie.f.W }));
  let r = pre('s1');
  miru('2010：初めての窓には渡さない（通す・字無し）', r.status === 0 && !/additionalContext/.test(r.stdout), r.status + ' ' + r.stdout + r.stderr);
  node(ie, [path.join(D, 'kimari.js'), 'kaku', '--dir', path.join(D, 'kimari'), '--dai', '一代目', '--sid', 'hoka', '--mono', 'CLAUDE.md', '--youten', '作法 2 を変えた（許しの字）']);
  r = pre('s1');
  let o = {}; try { o = JSON.parse(r.stdout); } catch (e) { }
  const ac = (o.hookSpecificOutput || {}).additionalContext || '';
  miru('2010：まだ見ていない行を一度渡す・添え書きつき・決めは出さない', r.status === 0 && /#1 /.test(ac) && /本人の許しではない/.test(ac) && !(o.hookSpecificOutput || {}).permissionDecision, ac.slice(0, 120));
  r = pre('s1');
  miru('2010：二度は渡さない', r.status === 0 && !/additionalContext/.test(r.stdout));
  fs.appendFileSync(path.join(ie.C, 'settings.json'), ' ');
  r = pre('s1');
  miru('2010：控え無しで変わった settings.json を一度知らせる', /控え無しで変わった/.test(r.stdout), r.stdout.slice(0, 160));
  // 2007 akashi（Stop）
  const stop = (sid, msg) => node(ie, [path.join(ie.C, 'hooks-w1811', 'tome-issho.js')], JSON.stringify({ session_id: sid, hook_event_name: 'Stop', stop_hook_active: false, last_assistant_message: msg, cwd: ie.f.W }));
  const kake = '調べた。まだ途中。\nMARK: TOCHUU';
  r = stop('s2', kake);
  miru('2007：欄の欠けた止まりに一回だけ書き足しを頼む', /"decision":"block"/.test(r.stdout) && /書き足して/.test(r.stdout), r.stdout.slice(0, 160));
  r = stop('s2', kake);
  miru('2007：二回目は止めない（欠けつきで通す）', !/"decision":"block"/.test(r.stdout), r.stdout.slice(0, 120));
  const soroi = '止まり：\n- 何：push が通らない\n- 出た字：「exit 5」\n- 試した道：push-mine.ps1 ×1\n- 次：19:30\n- 足りない：本人の許し\nMARK: TOCHUU';
  r = stop('s3', soroi);
  miru('2007：五つ揃いは止めない', !/"decision":"block"/.test(r.stdout), r.stdout.slice(0, 120));
  r = stop('s4', '済んだ。\nMARK: OWARI');
  miru('2007：TOCHUU でない終わりは見ない', !/"decision":"block"/.test(r.stdout) && !fs.existsSync(path.join(D, 'akashi', 's4.kai')));
  // 2005・2006・2011（iki）
  r = node(ie, [path.join(D, 'itsutsu.js'), 'iki', '--force', '--json']);
  let k = {}; try { k = JSON.parse(r.stdout).kekka; } catch (e) { }
  miru('2005：輪 3001⇄3002 を見つける', k.wa && k.wa.wa && k.wa.wa.join() === '3001-3002', JSON.stringify(k.wa));
  miru('2005：空回り（同じ手 4 回）を見つける', k.karamawari && k.karamawari.hits === 1, JSON.stringify(k.karamawari));
  miru('2006：消えた hello の崩れを一つ', k.saikaku && k.saikaku.kuzure === 1, JSON.stringify(k.saikaku));
  miru('2011：作業場の残りを数える（はじめは知らせない）', k.nokori && k.nokori.wasure >= 1, JSON.stringify(k.nokori));
  fs.writeFileSync(path.join(ie.f.W, 'kakikake2.txt'), 'y\n');
  r = node(ie, [path.join(D, 'itsutsu.js'), 'iki', '--force', '--json']);
  const ks = fs.readFileSync(path.join(D, 'kiroku.tsv'), 'utf8').split('\n').filter(Boolean).map(l => l.split('\t')).filter(c => c[2] === 'shirase');
  const n = s => ks.filter(c => c[1] === s).length;
  miru('二回目の見：増えた残りを一度知らせ、輪・空回り・崩れは二度鳴らさない', n('wa') === 1 && n('karamawari') === 1 && n('saikaku') === 1 && n('nokori') === 1, ['wa', 'karamawari', 'saikaku', 'nokori', 'akashi', 'kimari'].map(s => s + ' ' + n(s)).join('・'));
  r = node(ie, [path.join(D, 'itsutsu.js'), 'iki', '--json']);
  miru('8.5 分の床：すぐの三回目は見ない', /"skip":"mada"/.test(r.stdout), r.stdout);
  const sh = j(path.join(D, 'itsutsu-iki.json'));
  miru('itsutsu-iki.json：数と終わりの知らせ', sh.kazu.wa === 1 && sh.kazu.nokori === 1 && sh.shirase.length === 5, JSON.stringify(sh.kazu));
}
function tUgoku2() {
  const ie = IE.tsukuru('ugoku2');
  IE.ireru31(ie, ['-NoPut']);
  const D = path.join(ie.C, 'itsutsu');
  let r;
  const stop = (sid, msg) => node(ie, [path.join(ie.C, 'hooks-w1811', 'tome-issho.js')], JSON.stringify({ session_id: sid, hook_event_name: 'Stop', stop_hook_active: false, last_assistant_message: msg, cwd: ie.f.W }));
  stop('s2', '調べた。まだ途中。\nMARK: TOCHUU'); stop('s2', '調べた。まだ途中。\nMARK: TOCHUU');
  node(ie, [path.join(D, 'itsutsu.js'), 'iki', '--force']);
  // nidaime-iki.ps1（写し）から：itsutsu を載せ、itsutsu.js を隠して起こす
  const fake = path.join(ie.T, 'fake-gh.ps1'); fs.writeFileSync(fake, 'exit 1\r\n');
  const y0 = fs.readFileSync(path.join(D, 'yobareta.txt'), 'utf8');
  const t0 = Date.now();
  r = cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ie.C, 'nidaime-iki.ps1'), '-Root', ie.C, '-NoTitle', '-MitaGh', fake, '-MitaSec', '2'], { encoding: 'utf8', env: ie.env, windowsHide: true, timeout: 50000 });
  const ikiMs = Date.now() - t0;
  let ij = {}; try { ij = j(path.join(ie.C, 'iki', 'iki.json')); } catch (e) { }
  miru('nidaime-iki.ps1：iki.json に itsutsu が載る', ij.itsutsu && ij.itsutsu.kazu && ij.itsutsu.kazu.wa === 1, JSON.stringify(ij.itsutsu || null).slice(0, 120) + ' ' + ikiMs + ' ms');
  let y1 = y0; for (let i = 0; i < 80 && y1 === y0; i++) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100); try { y1 = fs.readFileSync(path.join(D, 'yobareta.txt'), 'utf8'); } catch (e) { } }
  miru('nidaime-iki.ps1：itsutsu.js iki を隠して起こした（待たない）', y1 !== y0, y0.trim() + ' → ' + y1.trim());
  // 数える（空振り）と 30 分目
  r = node(ie, [path.join(D, 'itsutsu.js'), 'kazoe']);
  let kz = {}; try { kz = JSON.parse(r.stdout).kazu; } catch (e) { }
  miru('数える：輪は今も在るので空振り 0・書き足しても欠けたままの止まり 1・二度渡し 0', kz.wa && kz.wa.sora === 0 && kz.akashi.sora === 1 && kz.kimari.sora === 0 && kz.saikaku.sora === 0, JSON.stringify(kz).slice(0, 200));
  const irf = path.join(D, 'ireta.json'), ir = j(irf);
  const p = n => String(n).padStart(2, '0'), d = new Date(Date.now() - 31 * 60000);
  ir.at = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  fs.writeFileSync(irf, JSON.stringify(ir));
  node(ie, [path.join(D, 'itsutsu.js'), 'iki', '--force']);
  const put = path.join(ie.T, 'put', 'kekka');
  const ps = fs.existsSync(put) ? fs.readdirSync(put).filter(n => /^itsutsu-2012-30fun-/.test(n)) : [];
  miru('30 分目：数えて kekka/ へ一枚上げる（偽の送り手）', ps.length === 1 && /\| 2005 待ちの輪 \| 1 \| 0 \|/.test(fs.readFileSync(path.join(put, ps[0]), 'utf8')), ps.join());
  node(ie, [path.join(D, 'itsutsu.js'), 'iki', '--force']);
  miru('30 分目：二度は上げない', fs.readdirSync(put).filter(n => /^itsutsu-2012-30fun-/.test(n)).length === 1);
}

const ban = { ireru: tIreru, modoru: tModoru, tochuu: tTochuu, chigau: tChigau, sha: tSha, ugoku: tUgoku, ugoku2: tUgoku2 };
const sel = process.argv.slice(2).filter(a => ban[a]);
for (const s of (sel.length ? sel : Object.keys(ban))) ban[s]();
console.log('合格 ' + ok + '／' + (ok + ng));
process.exitCode = ng ? 1 : 0;
