#!/usr/bin/env node
// tameshi1306.js - the test of paper w1306-okoshi-kotoba (copies only: the queue is a local store under a temp dir,
//   the clock is KAKARI_NOW / IW_NOW. The real queue, gh, ntfy, push and claude -p are not touched:
//   idle-wake.js runs with IW_ROOT=<temp root>, IW_NOSEND, IW_NORING, IW_NOUSAGE, IW_NOGH and a fake sender IW_SAY).
//   node tameshi1306.js <idle-wake.js> --part L                  the wake line: run a copy of idle-wake.js once with one paper
//                                                                 on the copy queue and read the line it writes into inbox.txt
//   node tameshi1306.js <idle-wake.js> --part A --step 30|60|120 the line end to end: a helper does only what the line says
//                                                                 (toru-na / mite / wakeru / wakenai, the commands taken out of
//                                                                 the line itself and run as the kakari.js command line), the clock
//                                                                 moved by the step; splits and reasons counted
//   node tameshi1306.js <idle-wake.js> --part S                  the waste: the same 10 jobs of w1302 (tameshi1302.js part S);
//                                                                 the form (mae: no mite / ato: mite) is what the line says
//   node tameshi1306.js <idle-wake.js> --part B --kai 1|2        12 workers at once (tameshi1302.js part B), after part L
//   --kakari <kakari.js>   the kakari.js to use (default: kakari-ichidai.js next to this file)
//   --work <dir>           where the temp dirs go (default: %TEMP%)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };
const IW0 = path.resolve(argv[0]);
const KJ0 = path.resolve(argOf('--kakari') || path.join(__dirname, 'kakari-ichidai.js'));
const HC0 = path.join(__dirname, 'heiretsu-check.js');
const T1302 = path.join(__dirname, '..', 'w1302-kanarazu', 'tameshi1302.js');
const part = argOf('--part') || 'L';
const work = path.resolve(argOf('--work') || os.tmpdir());
let ok = 0, ng = 0; const say = (c, m) => { if (c) ok++; else ng++; console.log((c ? 'OK   ' : 'NG   ') + m); };
const T0 = 1800000000;

function makeTmp() {
  const tmp = fs.mkdtempSync(path.join(work, 't1306-'));
  const bin = path.join(tmp, 'bin'), root = path.join(tmp, 'root'), store = path.join(tmp, 'store');
  fs.mkdirSync(bin); fs.mkdirSync(root);
  for (const d of ['narabi', 'shigoto', 'kekka', 'temachi', '_main']) fs.mkdirSync(path.join(store, d), { recursive: true });
  fs.copyFileSync(IW0, path.join(bin, 'idle-wake.js'));       // wake-one.js is not copied: the sender stays the no-op
  fs.copyFileSync(HC0, path.join(bin, 'heiretsu-check.js'));
  fs.copyFileSync(KJ0, path.join(bin, 'kakari.js'));
  fs.writeFileSync(path.join(root, 'inbox.txt'), '');
  fs.writeFileSync(path.join(tmp, 'say.js'), "require('fs').appendFileSync(require('path').join(__dirname,'said.txt'), process.argv.slice(2).join(' | ') + '\\n');\n");
  fs.writeFileSync(path.join(tmp, 'js.js'), "console.log('0');\n");
  return { tmp, bin, root, store };
}
const envOf = (T, now, who) => {
  const e = Object.assign({}, process.env);
  delete e.CLAUDE_CODE_ENTRYPOINT;   // idle-wake.js ends at once under an sdk entrypoint
  return Object.assign(e, {
    IW_ROOT: T.root, IW_NOW: String(now), IW_NOSEND: '1', IW_NORING: '1', IW_NOUSAGE: '1', IW_NOGH: '1', IW_WORKER_LIVE: '0', IW_BOOT: String(now - 3600),
    IW_SAY: path.join(T.tmp, 'say.js'), IW_JS: path.join(T.tmp, 'js.js'), IW_SHELF: '', IW_TPL: path.join(T.root, 'tanomi-hinagata.md'), SQ_FILE: path.join(T.root, 'sub-queue.tsv'),
    HEIRETSU_HOME: T.root, HEIRETSU_NOW: String(now),
    KAKARI_STORE: T.store, KAKARI_NOW: String(now), KAKARI_ME: who || 'ichidai', KAKARI_HOME: T.tmp, KAKARI_SAIYUSEN_DIR: T.tmp, KAKARI_FREE_MB: '8000', KAKARI_IKI_MAI_S: '0', KAKARI_NOFETCH: '1'
  });
};
const kakari = (T, now, who, args) => {
  const r = cp.spawnSync(process.execPath, [path.join(T.bin, 'kakari.js')].concat(args), { env: envOf(T, now, who), encoding: 'utf8', timeout: 20000, windowsHide: true });
  let o = {}; try { o = JSON.parse(String(r.stdout || '').trim().split(/\r?\n/).pop() || '{}'); } catch (e) { o = { raw: r.stdout, err: r.stderr }; }
  return o;
};
const putPaper = (T, w, name, text) => { fs.writeFileSync(path.join(T.store, 'shigoto', name), text); return kakari(T, T0, 'ichidai', ['ireru', w, '--kami', name]); };

// ---- L: the wake line ----
function wakeLine(T, w) {
  const r = cp.spawnSync(process.execPath, [path.join(T.bin, 'idle-wake.js')], { env: Object.assign(envOf(T, T0, 'ichidai'), { IW_RETSU: String(w) }), encoding: 'utf8', timeout: 25000, windowsHide: true });
  const lines = fs.readFileSync(path.join(T.root, 'inbox.txt'), 'utf8').split(/\r?\n/).filter(l => /手伝い [0-9]+ 本（[0-9]+ 人に足りない）で起こす：/.test(l));
  return { line: lines[lines.length - 1] || '', n: lines.length, status: r.status, said: fs.existsSync(path.join(T.tmp, 'said.txt')) ? fs.readFileSync(path.join(T.tmp, 'said.txt'), 'utf8') : '' };
}
// the kakari.js commands written in the line (node ~/.claude/kakari.js <cmd> <args>), the args up to「 を」「 で」「）」
function commandsOf(line) {
  const out = {}, re = /node ~\/\.claude\/kakari\.js (mite|wakeru|wakenai|toru-na) (.*?)(?= を| で|）|$)/g; let m;
  while ((m = re.exec(line))) { if (!out[m[1]]) out[m[1]] = m[1] + ' ' + m[2].trim(); }   // the command name and its args, as written
  return out;
}
const fill = (tpl, w, k, michi, why) => {
  const t = tpl.replace(/"<訳を一行>"/, '\u0000').split(/ +/).filter(x => x && x !== '…'), out = [];
  for (let i = 0; i < t.length; i++) {
    const v = t[i].replace(/…$/, '');
    if (v === '--kami' && /^<道>/.test(t[i + 1] || '')) { if (!out.includes('\u0001')) { out.push('\u0001'); } i++; continue; }
    out.push(v === '<枠>' ? String(w) : v === '<紙>' ? k : v === '\u0000' ? why : v);
  }
  const j = out.indexOf('\u0001'); if (j >= 0) { out.splice(j, 1, ...[].concat(...(michi || []).map(p => ['--kami', p]))); }
  return out;
};
function partL() {
  console.log('--- L the wake line of ' + IW0);
  const T = makeTmp();
  const ir = putPaper(T, '9601', 'w9601-j.md', '# job 9601\n- 触る：f-9601\n');
  say(ir.ireta === '9601', 'L paper 9601 is on the copy queue');
  const L = wakeLine(T, '9601');
  say(L.n === 1, 'L idle-wake.js wrote the helper wake line once (lines ' + L.n + ', exit ' + L.status + ')');
  say(/共通の列の紙 枠 9601：node ~\/\.claude\/kakari\.js toru-na 9601/.test(L.line), 'L the line hands paper 9601 to a helper (toru-na 9601)');
  console.log('     the line: ' + L.line);
  const c = commandsOf(L.line);
  const has = !!(c.mite && c.wakeru && c.wakenai);
  console.log('     commands in the line: ' + JSON.stringify(c));
  console.log('     the rule in the line: ' + (has ? 'yes' : 'no') + ' (必ず分ける: ' + /必ず分ける/.test(L.line) + ', 30分: ' + /30分/.test(L.line) + ')');
  console.log('     fake sender said: ' + (L.said.trim() ? L.said.trim().slice(0, 120) : '(nothing)'));
  return { T, L, c, has };
}

// ---- A: the line end to end ----
function partA(stepMin) {
  const { T, c, has } = partL();
  console.log('--- A step ' + stepMin + ' min (a helper does only what the line says)');
  say(has, 'A the line carries mite / wakeru / wakenai');
  if (!has) { return; }
  const S = stepMin * 60; let t = T0, nf = 0;
  const small = text => { const p = path.join(T.tmp, 'small-' + (++nf) + '.md'); fs.writeFileSync(p, text); return p; };
  const K = require(path.join(T.bin, 'kakari.js'));
  process.env.KAKARI_STORE = T.store; process.env.KAKARI_SAIYUSEN_DIR = T.tmp; process.env.KAKARI_HOME = T.tmp; process.env.KAKARI_FREE_MB = '8000'; process.env.KAKARI_IKI_MAI_S = '0'; process.env.KAKARI_NOFETCH = '1';
  const st = K.dirStore(T.store), item = w => JSON.parse(st.get('narabi/narabi.json').text).items.find(x => x.waku === String(w));
  const run = (who, tpl, w, k, michi, why) => kakari(T, t, who, fill(tpl, w, k, michi, why));
  // A1 paper 9601 (can be split): toru-na as the line says, then the first move mite -> hajime -> wakeru into 2
  let r = kakari(T, t, 'ichidai', ['toru-na', '9601']);
  say(r.waku === '9601', 'A1 toru-na 9601 (the line) -> taken');
  let m = run('ichidai', c.mite, '9601', 'w9601-j.md');
  say(m.suru === 'wakeru' && m.hajime === true, 'A1 the first move mite -> suru wakeru, hajime true');
  let w = run('ichidai', c.wakeru, '9601', 'w9601-j.md', [small('# 9601 a\n- 触る：f-9601-a\n'), small('# 9601 b\n- 触る：f-9601-b\n')]);
  say(w.waketa === '9601' && (w.kami || []).length === 2 && w.shu === 'toru', 'A1 wakeru (the line) -> 2 papers back on the queue (shu toru): ' + (w.kami || []).join(','));
  const pieces = w.kami || [];
  // A2 two helpers take the pieces; mite -> tsuzukeru; after the step (>= 30 min) -> sanjuppun -> the rest split again
  const p1 = kakari(T, t, 'ichidai', ['toru-na', '9601', '--kami', pieces[0]]), p2 = kakari(T, t, 'nidaime', ['toru-na', '9601', '--kami', pieces[1]]);
  say(p1.kami === pieces[0] && p2.kami === pieces[1], 'A2 the pieces are taken by two helpers (ichidai / nidaime)');
  m = run('ichidai', c.mite, '9601', pieces[0]);
  say(m.suru === 'tsuzukeru' && m.tsugiFun === 30, 'A2 mite on a piece just taken -> tsuzukeru (next in 30 min)');
  t += S;
  m = run('ichidai', c.mite, '9601', pieces[0]);
  say(m.suru === 'wakeru' && m.sanjuppun === true && m.motsuFun === stepMin, 'A2 after ' + stepMin + ' min: mite -> suru wakeru, sanjuppun true');
  w = run('ichidai', c.wakeru, '9601', pieces[0], [small('# 9601 a1\n'), small('# 9601 a2\n')]);
  say(w.waketa === '9601' && w.shu === '30', 'A2 the rest goes back as 2 papers (shu 30): ' + (w.kami || []).join(','));
  // A3 paper 9602 (can not be split): wakenai with the reason at the take, then at every 30 min look the reason again
  putPaper(T, '9602', 'w9602-hitotsu.md', '# job 9602\n- 触る：f-9602\n');
  r = kakari(T, t, 'ichidai', ['toru-na', '9602']);
  m = run('ichidai', c.mite, '9602', 'w9602-hitotsu.md');
  say(m.suru === 'wakeru' && m.hajime === true, 'A3 9602: the first move mite -> hajime');
  let n = run('ichidai', c.wakenai, '9602', 'w9602-hitotsu.md', null, '一つのファイルの一続きの直し');
  say(n.wakenai === '9602' && n.kazu === 1, 'A3 wakenai (the line) with the reason -> counted 1');
  let looks = 0; const rounds = Math.ceil(120 / stepMin);
  for (let i = 0; i < rounds; i++) { t += S; m = run('ichidai', c.mite, '9602', 'w9602-hitotsu.md'); if (m.suru === 'wakeru' && m.sanjuppun) { looks++; run('ichidai', c.wakenai, '9602', 'w9602-hitotsu.md', null, 'まだ一続き ' + i); } }
  const x2 = item('9602');
  say(looks === rounds && (x2.wakenai || []).length === 1 + looks, 'A3 over 2 hours: asked again ' + looks + ' times, reasons ' + (x2.wakenai || []).length);
  // A4 every piece done -> frame 9601 done; 9602 done
  t += 60; process.env.KAKARI_NOW = String(t);
  const x1 = item('9601'), left = (x1.kami || []).filter(k => !(x1.kamiSumi || []).includes(k));
  for (const k of left) { const who = k === pieces[1] ? 'nidaime' : 'ichidai'; if (k !== pieces[1]) { kakari(T, t, who, ['toru-na', '9601', '--kami', k]); } K.sumi(st, who, '9601', k); }
  K.sumi(st, 'ichidai', '9602', 'w9602-hitotsu.md');
  const y1 = item('9601'), y2 = item('9602');
  say(!!y1.sumi && !!y2.sumi, 'A4 frames 9601 (papers ' + y1.kami.length + ') and 9602 done');
  const kai = (y1.wakeKai || []).length + (y2.wakeKai || []).length;
  console.log('     splits ' + kai + ' (' + [].concat(y1.wakeKai || [], y2.wakeKai || []).map(q => q.shu).join(',') + ') / reasons ' + ((y1.wakenai || []).length + (y2.wakenai || []).length));
}

// ---- S / B: tameshi1302.js on the same kakari.js, the form from the line ----
function part1302(args) {
  const { has } = partL();
  const form = has ? 'ato' : 'mae';
  if (args[1] === 'S') { args = args.concat(['--form', form]); console.log('--- S the form from the line: ' + form); }
  const r = cp.spawnSync(process.execPath, [T1302, KJ0].concat(args, ['--work', work]), { encoding: 'utf8', timeout: 1500000, windowsHide: true });
  process.stdout.write(String(r.stdout || '')); process.stderr.write(String(r.stderr || ''));
  say(/ALL OK/.test(String(r.stdout || '')), 'tameshi1302.js ' + args.join(' ') + ' -> ' + (/ALL OK/.test(String(r.stdout || '')) ? 'ALL OK' : 'NG'));
}

if (part === 'L') { partL(); }
else if (part === 'A') { partA(Number(argOf('--step')) || 30); }
else if (part === 'S') { part1302(['--part', 'S']); }
else if (part === 'B') { part1302(['--part', 'B', '--kai', argOf('--kai') || '1']); }
console.log((ng ? 'NG ' : 'ALL OK ') + '(' + ok + '/' + (ok + ng) + ')');
