#!/usr/bin/env node
// 紙 1984 する事 4・同：kami-matsu.js を写しの置き場（KAMI_MATSU_STORE＝%TEMP% の dir）で試す。本物の gh・~/.claude は使わない。
//   node tameshi26.js <kami-matsu.js の道>  → 一件ごとに ok/NG、同時の試しの数、終わりの数（NG があれば 1）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const KM = path.resolve(process.argv[2] || path.join(__dirname, '..', 'ato', 'kami-matsu.js'));
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'w1984-'));
let ng = 0; const lines = [];
const say = (ok, what, got) => { const l = (ok ? 'ok ' : 'NG ') + what + (got ? '  ' + JSON.stringify(got) : ''); lines.push(l); console.log(l); if (!ok) ng++; };
const W = (p, t) => { fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), t); };
const run = (cmd, name, text, env = {}, lists = true) => {
  const tf = path.join(root, 'kami-' + name + '.' + process.hrtime.bigint() + '.md'); fs.writeFileSync(tf, text);
  const a = [KM, cmd, name, tf]; if (lists) a.push(path.join(root, 'ls.txt'), path.join(root, 'lk.txt'));
  const t0 = Date.now();
  const r = cp.spawnSync(process.execPath, a, { encoding: 'utf8', env: Object.assign({}, process.env, { KAMI_MATSU_STORE: path.join(root, 'st'), KAKARI_ME: 'nidaime', KAMI_MATSU_DERU: path.join(root, 'deru.json') }, env) });
  let j = null; try { j = JSON.parse(r.stdout.trim().split('\n').pop()); } catch (e) { j = { raw: r.stdout + r.stderr }; }
  j._code = r.status; j._ms = Date.now() - t0; return j;
};
const lists = (sg, kk) => { fs.writeFileSync(path.join(root, 'ls.txt'), sg.join('\r\n') + '\r\n'); fs.writeFileSync(path.join(root, 'lk.txt'), kk.join('\r\n') + '\r\n'); };
const kekka = (n, last) => W('st/kekka/' + n, 'answer\n\n' + last + '\n');
const deru = () => { try { return JSON.parse(fs.readFileSync(path.join(root, 'deru.json'), 'utf8')); } catch (e) { return {}; } };

// ---- 1 同じ道の紙 2 枚 ----
const pA = '# a\n- 触：parts/koushu-handan/x.js, voice-user-dict.json\n', pB = '# b\n- 触：`voice-user-dict.json`\n';
let a = run('toru', '2001-a.md', pA), b = run('toru', '2002-b.md', pB);
say(a.ok && a.michi.length === 2, '1 same path: A takes both paths', a);
say(b.matsu === 'sawari' && b.mochi.kami === '2001-a.md' && b._code === 3, '1 same path: B waits (held by A)', b);
const b2 = run('toru', '2002-b.md', pB, { KAKARI_ME: 'ichidai' });
say(b2.matsu === 'sawari', '1 same path: B on the other machine waits too', b2);
const ha = run('hanasu', '2001-a.md', pA);
say(ha.ok && ha.n === 2, '1 A done: its marks go free', ha);
b = run('toru', '2002-b.md', pB);
say(b.ok, '1 after A: B takes it', b);
run('hanasu', '2002-b.md', pB);
// 大小・\ の揃え
const c1 = run('toru', '2003-c.md', '- 触：Parts\\Koushu-Handan\\X.js\n'), c2 = run('toru', '2004-d.md', '- 触: ./parts/koushu-handan/x.js/\n');
say(c1.ok && c2.matsu === 'sawari', '1 same path written two ways (\\ / case / ./) is one path', [c1, c2]);
run('hanasu', '2003-c.md', '- 触：Parts\\Koushu-Handan\\X.js\n');

// ---- 2 違う道 2 枚 ----
a = run('toru', '2011-e.md', '- 触：tools/a.js\n'); b = run('toru', '2012-f.md', '- 触：tools/b.js\n');
say(a.ok && b.ok, '2 different paths: both are taken', [a, b]);
run('hanasu', '2011-e.md', '- 触：tools/a.js\n'); run('hanasu', '2012-f.md', '- 触：tools/b.js\n');
// 二つの道の片方だけ持たれている → 取った分を戻す（半分だけ持たない）
a = run('toru', '2013-g.md', '- 触：z/2.txt\n'); b = run('toru', '2014-h.md', '- 触：z/1.txt, z/2.txt\n');
const c = run('toru', '2015-i.md', '- 触：z/1.txt\n');
say(a.ok && b.matsu === 'sawari' && c.ok, '2 half held: B gives back z/1 it took, C takes z/1', [a, b, c]);
run('hanasu', '2013-g.md', '- 触：z/2.txt\n'); run('hanasu', '2015-i.md', '- 触：z/1.txt\n');

// ---- 3 途中で落ちる紙（印が切れたら待ちが解ける） ----
const now = Math.floor(Date.now() / 1000);
a = run('toru', '2021-j.md', '- 触：ochiru.txt\n', { KAMI_MATSU_NOW: String(now) });
b = run('toru', '2022-k.md', '- 触：ochiru.txt\n', { KAMI_MATSU_NOW: String(now + 60) });
const b3 = run('toru', '2022-k.md', '- 触：ochiru.txt\n', { KAMI_MATSU_NOW: String(now + 5401) });
say(a.ok && b.matsu === 'sawari' && b3.ok, '3 a worker falls (no hanasu): B waits at +60 s, takes at +5401 s (mark ran out)', [a, b, b3]);
const aj = run('toru', '2021-j.md', '- 触：ochiru.txt\n', { KAMI_MATSU_NOW: String(now + 5402) });
say(aj.matsu === 'sawari', '3 the fallen paper, taken again later, now waits for B', aj);
const hk = run('hanasu', '2021-j.md', '- 触：ochiru.txt\n');
const kb = JSON.parse(fs.readFileSync(path.join(root, 'st', require(KM).fileOf('ochiru.txt')), 'utf8'));
say(hk.ok && hk.n === 0 && kb.kami === '2022-k.md' && !kb.free, '3 hanasu of A does not free B\'s mark', [hk, kb]);

// ---- 4 続き 3 枚の鎖 3001 → 3002 → 3003 ----
const t1 = '# 1\n', t2 = '# 2\n- 続：3001\n', t3 = '# 3\n- 続：3002\n';
W('st/shigoto/3001-ichi.md', t1); W('st/shigoto/3002-ni.md', t2); W('st/shigoto/3003-san.md', t3);
lists(['3001-ichi.md', '3002-ni.md', '3003-san.md'], []);
let m2 = run('miru', '3002-ni.md', t2), m3 = run('miru', '3003-san.md', t3), m1 = run('miru', '3001-ichi.md', t1);
say(m1.ok && m1.nashi && m2.why === 'mada' && m3.why === 'mada', '4 chain: 3001 free, 3002 and 3003 wait', [m1, m2, m3]);
kekka('3001-ichi.md', 'MARK: OWARI'); lists(['3001-ichi.md', '3002-ni.md', '3003-san.md'], ['3001-ichi.md']);
m2 = run('miru', '3002-ni.md', t2); m3 = run('miru', '3003-san.md', t3);
say(m2.ok && m3.why === 'mada', '4 chain: 3001 OWARI -> 3002 is taken, 3003 still waits', [m2, m3]);
kekka('3002-ni.md', 'MARK: TOCHUU'); W('st/shigoto/3002-ni-tsuzuki-1.md', '# tsuzuki: 3002-ni.md\n');
lists(['3001-ichi.md', '3002-ni.md', '3003-san.md'], ['3001-ichi.md', '3002-ni.md']);
m3 = run('miru', '3003-san.md', t3);
say(m3.matsu === 'tsuzuki' && m3.why === 'tochuu' && deru()['3003-san.md'] && deru()['3003-san.md'].why === 'tochuu', '4 chain: 3002 TOCHUU -> 3003 not taken, iki gets "tochuu"', [m3, deru()]);
lists(['3001-ichi.md', '3002-ni.md', '3003-san.md', '3002-ni-tsuzuki-1.md'], ['3001-ichi.md', '3002-ni.md']);
m3 = run('miru', '3003-san.md', t3);
say(m3.matsu === 'tsuzuki' && m3.why === 'mada' && deru()['3003-san.md'], '4 chain: the rest paper of 3002 waits in the list -> 3003 waits, iki still shows it', [m3, deru()]);
kekka('3002-ni-tsuzuki-1.md', 'MARK: OWARI');
lists(['3001-ichi.md', '3002-ni.md', '3003-san.md', '3002-ni-tsuzuki-1.md'], ['3001-ichi.md', '3002-ni.md', '3002-ni-tsuzuki-1.md']);
m3 = run('miru', '3003-san.md', t3);
say(m3.ok && !deru()['3003-san.md'], '4 chain: the rest paper OWARI -> 3003 is taken, iki entry goes away', [m3, deru()]);
const mw = run('miru', 'w3004-yon.md', '- 続：w3001\n');
say(mw.ok, '4 w-number form (w3004 / w3001) reads the same', mw);

// ---- 5 輪と無い番号 ----
const ta = '- 続：4002\n', tb = '- 続：4001\n';
W('st/shigoto/4001-a.md', ta); W('st/shigoto/4002-b.md', tb);
lists(['4001-a.md', '4002-b.md'], []);
const wa1 = run('miru', '4001-a.md', ta), wa2 = run('miru', '4002-b.md', tb);
say(wa1.why === 'wa' && wa2.why === 'wa' && deru()['4001-a.md'] && deru()['4002-b.md'], '5 loop A<->B: both named in iki (wa)', [wa1, wa2, deru()]);
const ws = run('miru', '4003-c.md', '- 続：4003\n');
say(ws.why === 'wa', '5 a paper that waits on itself: wa', ws);
const nn = run('miru', '4004-d.md', '- 続：9999\n');
say(nn.why === 'nai' && deru()['4004-d.md'].why === 'nai', '5 a number that is nowhere: nai, named in iki', [nn, deru()]);
const nl = run('miru', '4005-e.md', '# no lines\n');
say(nl.ok && nl.nashi && nl._ms < 1500, '6 a paper without the two lines: taken as before', nl);
const nls = run('miru', '4006-f.md', '- 続：3001\n', {}, false);
say(nls.dame && nls._code === 2, '6 lists not readable: dame (not taken this run, nothing written)', nls);

// ---- 同：12 人同時で二回・16 人で一回 ----
// 紙 24 枚：道は 6 本（同じ道の紙が 4 枚ずつ）。各人は名の順でなく自分の順で全部を見て、取れた紙を「動かし」（印を持ったまま少し待つ）、済んだら放す。
//   重なり：同じ道の紙が同時に動いた数を、各道の「今動いている紙」の数で数える（0 であるべき）。二重取り：同じ紙を二人が取った数（0 であるべき）。
const doukyo = (n, round, mix) => {
  const sd = path.join(root, 'dou-' + round); fs.mkdirSync(sd, { recursive: true });
  const papers = []; for (let i = 0; i < 24; i++) papers.push({ name: (5000 + round * 100 + i) + '-p.md', text: '- 触：dou/' + (i % 6) + '.txt\n' });
  fs.writeFileSync(path.join(sd, 'papers.json'), JSON.stringify(papers));
  const kid = `
const fs=require('fs'),path=require('path'),km=require(${JSON.stringify(KM)});
const sd=${JSON.stringify(sd)}, me=process.argv[2], who=process.argv[3];
const st=km.dirStore(${JSON.stringify(path.join(root, 'st'))});
const papers=JSON.parse(fs.readFileSync(path.join(sd,'papers.json'),'utf8'));
const sl=ms=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms);
const start=Number(process.argv[4]); while(Date.now()<start){}
const ord=papers.map((p,i)=>[(i*7+Number(me)*5)%papers.length,p]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
const log=[]; let ms=0, mt=0; const T0=Date.now();
for(let pass=0;pass<3;pass++) for(const p of ord){
  if(fs.existsSync(path.join(sd,'sumi-'+p.name))) continue;
  // 紙の取りの錠を先に（本物と同じ順：nidaime-shigoto.ps1 は New-Mark（台の中の錠）の後に Invoke-Claim → 触）。二人目はここで弾かれる
  try{fs.mkdirSync(path.join(sd,'run-'+p.name));}catch(e){ fs.appendFileSync(path.join(sd,'nijuu.txt'),p.name+'\\n'); continue; }
  const t0=Date.now(); const r=km.toru(st,p.name,km.readHead(p.text),who); ms+=Date.now()-t0;
  if(!r.ok){ mt++; fs.rmdirSync(path.join(sd,'run-'+p.name)); continue; }
  if(fs.existsSync(path.join(sd,'sumi-'+p.name))){ fs.appendFileSync(path.join(sd,'futatabi.txt'),p.name+'\\n'); }
  const m=p.text.replace(/^.*：/,'').trim(), mf=path.join(sd,'ugoku-'+m.replace(/\\W/g,'_'));
  fs.appendFileSync(mf,'+'+p.name+'\\n');
  const cur=fs.readFileSync(mf,'utf8').split('\\n').filter(Boolean); let c=0; for(const l of cur) c+= l[0]==='+'?1:-1;
  if(c>1) fs.appendFileSync(path.join(sd,'kasanari.txt'),m+' '+c+'\\n');
  sl(30+Math.floor(Math.random()*40));
  fs.appendFileSync(mf,'-'+p.name+'\\n');
  fs.writeFileSync(path.join(sd,'sumi-'+p.name),me);
  km.hanasu(st,p.name,km.readHead(p.text),who);
  log.push(p.name);
}
process.stdout.write(JSON.stringify({me,who,n:log.length,ms,mt,wall:Date.now()-T0})+'\\n');`;
  fs.writeFileSync(path.join(sd, 'kid.js'), kid);
  const start = Date.now() + 1500, kids = [];
  for (let i = 0; i < n; i++) kids.push(cp.spawn(process.execPath, [path.join(sd, 'kid.js'), String(i), mix && i >= 12 ? 'ichidai' : 'nidaime', String(start)], { stdio: ['ignore', 'pipe', 'pipe'] }));
  return Promise.all(kids.map(k => new Promise(res => { let o = ''; k.stdout.on('data', d => o += d); k.on('close', () => { try { res(JSON.parse(o.trim())); } catch (e) { res({ raw: o }); } }); }))).then(rs => {
    const rd = f => { try { return fs.readFileSync(path.join(sd, f), 'utf8').split('\n').filter(Boolean); } catch (e) { return []; } };
    const kas = rd('kasanari.txt'), nij = rd('nijuu.txt'), fut = rd('futatabi.txt'), sumi = papers.filter(p => fs.existsSync(path.join(sd, 'sumi-' + p.name))).length;
    const tot = rs.reduce((s, r) => s + (r.n || 0), 0);
    say(kas.length === 0 && fut.length === 0 && tot === 24 && sumi === 24, `dou round ${round}: ${n} at once${mix ? ' (12 second + 4 first)' : ''}: same path ran together ${kas.length}, taken twice ${fut.length}, papers run ${tot}/24 (each once: ${sumi})`, rs.map(r => r.n + "/w" + r.mt + "/" + r.wall + "ms"));
    say(true, `dou round ${round}: a 2nd taker stopped by the paper lock ${nij.length} (before the path mark, as in the real order)`);
  });
};
(async () => {
  await doukyo(12, 1, false); await doukyo(12, 2, false); await doukyo(16, 3, true);
  // 無駄：取りの一回で増える秒（行の無い紙は呼ばれない＝0。行の在る紙の toru / miru を 10 回ずつ）
  const tm = []; for (let i = 0; i < 10; i++) { tm.push(run('toru', '6000-t.md', '- 触：muda.txt\n')._ms); run('hanasu', '6000-t.md', '- 触：muda.txt\n'); }
  const mm = []; for (let i = 0; i < 10; i++) mm.push(run('miru', '3003-san.md', t3)._ms);
  const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
  say(true, `muda: local store, node start included: toru median ${med(tm)} ms, miru median ${med(mm)} ms (gh store: one gh read + one put + one read per path; miru: one read per kekka of the number)`);
  console.log(ng ? 'NG ' + ng : 'all ok (' + lines.length + ')');
  process.exitCode = ng ? 1 : 0;
})();
