#!/usr/bin/env node
// 紙 2006：前に済んだ紙の「確かめ／出るはず」を、一番新しい main に向けてもう一回流す（読むだけ・直しも取り消しもしない）。
//
// 今の見方（紙 1982）：nidaime-shigoto.ps1 の Test-Kensan が、返りが来た時に一度だけ kensan.js を
//   その時の写しで走らせ、iki/kensan.jsonl に一行書く。後で main が進んでも誰も見直さない。ここはその見直し。
//
// 使い方：
//   node saikaku.js --tsukuru <返りの置き場>  > kami.json      返り（kekka/*.md）から 名・済んだ刻・確かめ・出るはず を抜く
//   node saikaku.js --kami kami.json --dir <写し> [--main origin/main] [--json] [--kioku <file>] [--jotai <file>] [--shirase <file>]
//     --kioku  ：前の刻の main での結果（崩れようのない分）を覚えて、流し直しを減らす
//     --jotai  ：前に見た main の commit を覚え、進んでいなければ何もしない（まとめて一回だけ流す形）
//     --shirase：崩れの一行を足す先（無ければ画面だけ）。外へは送らない。
// 終わりの番号：崩れ無し 0・崩れ在り 1・使い方の誤り 3
//
// 一枚ずつの見方：
//   1. 形が無い（確かめ／出るはず が無い）・走らせない（kensan.js の一覧に無い命令）は流さず数だけ数える。
//   2. 命令の中の commit（HEAD・origin/main・固定の番号）を、見る main の commit に読み替える（kime.json の yomikae）。
//      出た字の頭に付く「<読み替えた commit>:」は元の書き方に戻してから照らす（git grep の頭の字で崩れと数えない）。
//      commit そのものを見る命令（git show <番号>・git log <番号>）は読み替えず、その commit が main に在るかを見る。
//   3. 済んだ刻の main（前）と一番新しい main（今）の両方で流す。前に合わない物は「前から合わない」。
//   4. 前は合って今は合わない物のうち、kime.json の atarimae に当たる物は「当たり前に替わった」、
//      それ以外は「崩れ」。崩れは前から今までの main の commit を二つに割って辿り、最初に合わなくなった commit を出す。
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');

function loadKensan() {
  const cand = [process.env.KENSAN_JS, path.join(os.homedir(), '.claude', 'kensan.js'), path.join(__dirname, 'kensan.js')].filter(Boolean);
  for (const c of cand) { try { if (fs.existsSync(c)) return require(c); } catch { } }
  throw new Error('kensan.js が見つからない（KENSAN_JS で場所を渡す）');
}
const KS = loadKensan();
const KIME = JSON.parse(fs.readFileSync(path.join(__dirname, 'kime.json'), 'utf8'));

let RUNS = 0;   // 流した命令の数（流し直しの回数を数える）
const ENV = Object.assign({}, process.env, { GIT_PAGER: 'cat', PAGER: 'cat', GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' });
function run(exe, args, dir) {
  RUNS++;
  const r = cp.spawnSync(exe, args, { cwd: dir, shell: false, timeout: 20000, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024, env: ENV });
  return { code: r.error ? -1 : r.status, out: r.stdout || '', err: (r.stderr || '') + (r.error ? String(r.error.message) : '') };
}
function git(dir, args) { return run('git', ['--no-pager', ...args], dir); }
// 同時に流す版（紙ごとの命令を並べて起こす。一本 0.2 秒ほどかかるので、一本ずつだと 10 秒を越える）
function runA(exe, args, dir) {
  RUNS++;
  return new Promise(res => {
    let out = '', err = '', done = false;
    const p = cp.spawn(exe, args, { cwd: dir, shell: false, windowsHide: true, env: ENV });
    const tm = setTimeout(() => { if (!done) { err += '20 秒で切った'; try { p.kill(); } catch { } } }, 20000);
    p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8');
    p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { err += d; });
    p.on('error', e => { err += e.message; });
    p.on('close', code => { done = true; clearTimeout(tm); res({ code: code === null ? -1 : code, out, err }); });
  });
}
function gitA(dir, args) { return runA('git', ['--no-pager', ...args], dir); }

const revCache = new Map();
function commitOf(dir, tok) {
  const k = dir + '\0' + tok;
  if (revCache.has(k)) return revCache.get(k);
  let v = null;
  if (/^[^-][^\s:]*$/.test(tok)) { const r = git(dir, ['rev-parse', '--verify', '-q', tok + '^{commit}']); if (r.code === 0) v = r.out.trim(); }
  revCache.set(k, v); return v;
}
// 番号らしい字を全部まとめて一度で解く（git cat-file --batch-check 一本）
function tokeAll(dir, toks, kioku) {
  const want = [...new Set(toks)].filter(t => /^[0-9a-f]{7,40}$/i.test(t) && !revCache.has(dir + '\0' + t));
  const left = [];
  for (const t of want) { const c = kioku ? kioku['rev|' + t] : undefined; if (c !== undefined) revCache.set(dir + '\0' + t, c); else left.push(t); }
  if (!left.length) return;
  RUNS++;
  const r = cp.spawnSync('git', ['--no-pager', 'cat-file', '--batch-check=%(objectname) %(objecttype)'], { cwd: dir, input: left.map(t => t + '^{commit}').join('\n') + '\n', encoding: 'utf8', windowsHide: true, env: ENV, timeout: 20000 });
  const lines = (r.stdout || '').split(/\r?\n/);
  left.forEach((t, i) => {
    const m = (lines[i] || '').match(/^([0-9a-f]{40}) commit$/);
    const v = m ? m[1] : null;
    revCache.set(dir + '\0' + t, v);
    if (kioku && v) kioku['rev|' + t] = v;   // 解けた番号は替わらない（解けない物は後で入るかもしれないので覚えない）
  });
}
// main の一筋（新しい順）を一度だけ読む：[{h, t(秒)}]。ancestor は一筋の中の位置で見る（無ければ merge-base）
let SUJI = null;
function suji(dir, M) {
  if (SUJI && SUJI.M === M) return SUJI;
  const r = git(dir, ['rev-list', '--first-parent', '--format=%H %ct', '--no-commit-header', M]);
  let list = r.out.split(/\r?\n/).filter(Boolean).map(l => { const [h, t] = l.split(' '); return { h, t: +t }; });
  if (r.code !== 0) {   // --no-commit-header の無い git
    const r2 = git(dir, ['log', '--first-parent', '--format=%H %ct', M]);
    list = r2.out.split(/\r?\n/).filter(Boolean).map(l => { const [h, t] = l.split(' '); return { h, t: +t }; });
  }
  const at = new Map(list.map((x, i) => [x.h, i]));
  SUJI = { M, list, at }; return SUJI;
}
function isAnc(dir, h, of, M) {   // h は of の先祖（of 自身も含む）か
  const S = suji(dir, M);
  if (S.at.has(h) && S.at.has(of)) return S.at.get(h) >= S.at.get(of);
  return git(dir, ['merge-base', '--is-ancestor', h, of]).code === 0;
}
const MOVING = new Set(KIME.yomikae.ugoku);
function isMoving(tok) { return MOVING.has(tok); }
function isHash(dir, tok) { return /^[0-9a-f]{7,40}$/i.test(tok) && !!commitOf(dir, tok); }

// 命令を読み替える。返り：{ mode, argv(git の手・--no-pager 抜き), revs:[元の字], hashes:[固定の番号], why }
//   mode：naka（中身を見る・読み替えた）・mono（commit そのもの・main に在るか）・atama（main の頭で替わる）・node・yomenai
const GREP_VAL = new Set(['-e', '-f', '-A', '-B', '-C', '-m', '--max-depth', '--max-count', '--context', '--after-context', '--before-context', '--threads']);
function yomikae(argv, dir, T) {
  const prog = argv[0].toLowerCase().replace(/\.exe$/, '');
  if (prog === 'node') return { mode: 'node', file: argv[2], revs: [], hashes: [] };
  let i = 1; while (argv[i] === '--no-pager') i++;
  const sub = argv[i]; const rest = argv.slice(i + 1);
  const dd = rest.indexOf('--');
  const head = dd >= 0 ? rest.slice(0, dd) : rest; const tail = dd >= 0 ? rest.slice(dd) : [];
  const revs = [], hashes = [];
  const swap = tok => {   // 一つの字を読み替える（X:path の X も）
    const m = tok.match(/^([^:]+):(.*)$/);
    const base = m ? m[1] : tok;
    if (isMoving(base) || isHash(dir, base)) { revs.push(base); if (!isMoving(base)) hashes.push(base); return (m ? T + ':' + m[2] : T); }
    return null;
  };
  if (sub === 'grep') {
    let pat = rest.some(a => a === '-e' || a === '-f') ? 1 : 0; const out = [];
    let added = false;
    for (let k = 0; k < head.length; k++) {
      const a = head[k];
      if (a.startsWith('-')) { out.push(a); if (GREP_VAL.has(a)) out.push(head[++k]); continue; }
      if (!pat) { pat = 1; out.push(a); continue; }
      const s = swap(a); out.push(s || a);
    }
    if (!revs.length) { out.push(T); added = true; }   // 写しの中（作業の木）を見ていた → 読み替えた commit を見る
    return { mode: 'naka', argv: ['grep', ...out, ...tail], revs: added ? [''] : revs, hashes };
  }
  if (sub === 'ls-tree' || sub === 'blame') {
    const out = []; let done = false;
    for (const a of head) { if (!done && !a.startsWith('-')) { const s = swap(a); if (s) { out.push(s); done = true; continue; } } out.push(a); }
    if (!done) { if (sub === 'ls-tree') return { mode: 'yomenai', why: 'ls-tree の木が読めない', revs, hashes }; out.push(T); revs.push(''); }
    return { mode: 'naka', argv: [sub, ...out, ...tail], revs, hashes };
  }
  if (sub === 'ls-files') {
    if (head.some(a => a.startsWith('-'))) return { mode: 'yomenai', why: 'ls-files の手が読み替えられない', revs, hashes };
    const paths = [...head, ...tail.filter(a => a !== '--')];
    return { mode: 'naka', argv: ['ls-tree', '-r', '--name-only', T, '--', ...paths], revs: [''], hashes };
  }
  if (sub === 'show' || sub === 'cat-file' || sub === 'rev-parse') {
    const out = []; let naka = false, atama = false, mono = false;
    for (const a of head) {
      if (a.startsWith('-')) { out.push(a); continue; }
      if (a.includes(':')) { const s = swap(a); if (s) { naka = true; out.push(s); continue; } }
      if (isMoving(a)) { atama = true; out.push(T); revs.push(a); continue; }
      if (isHash(dir, a)) { mono = true; hashes.push(a); out.push(a); continue; }
      out.push(a);
    }
    const mode = atama ? 'atama' : naka ? 'naka' : mono ? 'mono' : 'yomenai';
    return { mode, argv: [sub, ...out, ...tail], revs, hashes, why: mode === 'yomenai' ? sub + ' の見る物が読めない' : '' };
  }
  if (['log', 'rev-list', 'shortlog', 'describe', 'diff'].includes(sub)) {
    const out = []; let atama = false, any = false;
    for (const a of head) {
      if (a.startsWith('-')) { out.push(a); continue; }
      const parts = a.split(/(\.\.\.?)/);
      const nx = parts.map(p => { if (p === '..' || p === '...') return p; if (isMoving(p)) { atama = true; any = true; revs.push(p); return T; } if (isHash(dir, p)) { any = true; hashes.push(p); } return p; });
      out.push(nx.join(''));
    }
    if (!any && sub !== 'diff') { atama = true; out.push(T); revs.push(''); }
    if (!any && sub === 'diff') return { mode: 'yomenai', why: 'git diff の作業の木は読み替えられない', revs, hashes };
    return { mode: atama ? 'atama' : 'mono', argv: [sub, ...out, ...tail], revs, hashes };
  }
  return { mode: 'yomenai', why: 'git ' + sub + ' は読み替えない', revs, hashes };
}

// kensan.js と同じ照らし方（出た字・終わりの番号・出るはず）
function teraasu(want, code, out, err, isGrep) {
  out = out.trim();
  if (want === '通る' || want === '落ちる') return { ok: (code === 0) === (want === '通る'), why: '終わりの番号 ' + code };
  const emptyOk = code === 1 && !out && !err.trim() && isGrep;
  if (code !== 0 && !emptyOk) return { ok: false, why: '命令が落ちた（番号 ' + code + '）：' + err.trim().slice(0, 120) };
  if (/^\d+$/.test(want)) {
    const lines = out ? out.split(/\r?\n/).map(s => s.trim()).filter(Boolean) : [];
    const n = lines.length === 1 && /^\d+$/.test(lines[0]) ? +lines[0] : lines.length;
    return { ok: n === +want, why: '出た数 ' + n, n };
  }
  const ok = out.includes(want);
  const m = out.match(/:(\d+)\s*$/);
  return { ok, why: ok ? '字が在る' : '字が無い', n: m ? +m[1] : undefined };
}

function tmpName(file) { return path.join(os.tmpdir(), 'saikaku-' + process.pid + '-' + Math.random().toString(36).slice(2) + path.extname(file || '.js')); }

// 一つの commit T で一枚を流す（M は一番新しい main・先祖を一筋で見るため）
async function nagasu(item, dir, T, M) {
  const argv = KS.split(item.cmd);
  const y = yomikae(argv, dir, T);
  if (y.mode === 'yomenai') return { kekka: 'yomenai', why: y.why, y };
  if (y.mode === 'node') {
    const r = await gitA(dir, ['show', T + ':' + y.file]);
    if (r.code !== 0) return { kekka: 'awanai', why: y.file + ' が main に無い', y };
    const tf = tmpName(y.file); fs.writeFileSync(tf, r.out, 'utf8');
    const c = await runA(process.execPath, ['--check', tf], dir); try { fs.unlinkSync(tf); } catch { }
    const t = teraasu(item.want, c.code, '', c.err, false);
    return { kekka: t.ok ? 'au' : 'awanai', why: t.why, y };
  }
  if (y.mode === 'mono') {
    for (const h of y.hashes) if (!isAnc(dir, commitOf(dir, h), T, M)) return { kekka: 'awanai', why: h + ' が main に無い', y };
  }
  const r = await gitA(dir, y.argv);
  let out = r.out;
  for (const o of y.revs) out = out.split(T + ':').join(o ? o + ':' : '');
  const t = teraasu(item.want, r.code, out, r.err, y.argv[0] === 'grep');
  return { kekka: t.ok ? 'au' : 'awanai', why: t.why, n: t.n, y };
}

function atarimae(item, y, mae, ima) {
  const A = KIME.atarimae;
  if (y.mode === 'atama') return '命令が main の頭で替わる（' + y.argv[0] + '）';
  const s = item.cmd + ' ' + item.want;
  for (const f of A.ban_no_file) if (s.includes(f)) return '版の置き場 ' + f;
  for (const w of A.ban_no_ji) if (s.includes(w)) return '版の字 ' + w;
  for (const re of A.ban_no_katachi) if (new RegExp(re).test(item.want)) return '出るはずが版の形';
  if (A.kazu_ga_fueta && typeof mae.n === 'number' && typeof ima.n === 'number' && ima.n > mae.n) return '数が増えた（' + mae.n + '→' + ima.n + '・消えた行は無い）';
  return '';
}

function maeNoMain(dir, M, item) {
  // 済んだ刻（日本の刻）より前の main の頭。命令の固定の番号が main に在りそれより後なら、そちらを前にする。
  const S = suji(dir, M);
  let base = null;
  if (item.toki) {
    const lim = Math.floor(new Date(item.toki.replace(' ', 'T') + ':59+09:00').getTime() / 1000);
    const x = S.list.find(c => c.t <= lim); base = x ? x.h : (S.list.length ? S.list[S.list.length - 1].h : null);   // 一番初めより前なら一番初め
  }
  for (const tok of KS.split(item.cmd) || []) {
    const b = String(tok).split(':')[0];
    if (!/^[0-9a-f]{7,40}$/i.test(b)) continue;
    const h = commitOf(dir, b); if (!h) continue;
    if (!isAnc(dir, h, M, M)) continue;
    if (!base || !isAnc(dir, h, base, M)) base = h;
  }
  return base;
}

async function tadoru(item, dir, base, M) {
  // 前（合う）から今（合わない）までの main の一筋を二つに割って、最初に合わなくなった commit を探す
  const S = suji(dir, M);
  let list;
  if (S.at.has(base)) list = S.list.slice(0, S.at.get(base)).map(x => x.h).reverse();
  else list = git(dir, ['rev-list', '--first-parent', '--reverse', base + '..' + M]).out.split(/\r?\n/).filter(Boolean);
  let lo = 0, hi = list.length - 1;   // list[hi] は合わない（今）
  while (lo < hi) { const mid = (lo + hi) >> 1; if ((await nagasu(item, dir, list[mid], M)).kekka === 'au') lo = mid + 1; else hi = mid; }
  const c = list[hi]; if (!c) return null;
  const s = (await gitA(dir, ['log', '-1', '--format=%h\t%s', c])).out.trim().split('\t');
  return { commit: s[0], dai: (s[1] || '').slice(0, 50) };
}

async function ichimai(it, dir, M, kioku) {
  const row = { na: it.na, toki: it.toki, cmd: it.cmd, want: it.want };
  if (!it.cmd || !it.want) { row.kekka = 'katanashi'; return row; }
  const [ok, why] = KS.allowed(it.cmd);
  if (!ok) { row.kekka = 'hashiranai'; row.why = why; return row; }
  const base = maeNoMain(dir, M, it);
  if (!base) { row.kekka = 'yomenai'; row.why = '済んだ刻の main が無い'; return row; }
  const kk = it.na + '|' + base;
  let mae = kioku && kioku[kk];
  if (!mae) { const m = await nagasu(it, dir, base, M); mae = { kekka: m.kekka, why: m.why, n: m.n }; if (kioku) kioku[kk] = mae; }
  row.mae = base.slice(0, 9);
  if (mae.kekka === 'yomenai') { row.kekka = 'yomenai'; row.why = mae.why; return row; }
  if (mae.kekka !== 'au') {   // 済んだ刻の main では合わない：今合えば「後から main に入った」で合う、今も合わなければ前から
    const ima0 = base === M ? mae : await nagasu(it, dir, M, M);
    if (ima0.kekka === 'au') { row.kekka = 'au'; row.why = '済んだ刻の main には無く後から入った'; return row; }
    row.kekka = 'maekara'; row.why = mae.why; return row;
  }
  const ima = base === M ? Object.assign({ y: yomikae(KS.split(it.cmd), dir, M) }, mae) : await nagasu(it, dir, M, M);
  if (ima.kekka === 'au') { row.kekka = 'au'; return row; }
  const at = atarimae(it, ima.y, mae, ima);
  if (at) { row.kekka = 'atarimae'; row.why = at + '・' + ima.why; return row; }
  row.kekka = 'kuzure'; row.why = ima.why;
  row.doko = await tadoru(it, dir, base, M);
  return row;
}

async function saikaku(items, dir, mainRef, kioku, nami) {
  const M = git(dir, ['rev-parse', '--verify', mainRef + '^{commit}']).out.trim();
  if (!M) throw new Error(mainRef + ' が読めない');
  suji(dir, M);
  const toks = [];
  for (const it of items) if (it.cmd) for (const a of KS.split(it.cmd) || []) for (const p of String(a).split(/:|\.\.\.?/)) toks.push(p);
  tokeAll(dir, toks, kioku);
  // 紙ごとに同時に流す（nami 本ずつ）。並びは元のまま返す。
  const rows = new Array(items.length); let next = 0;
  const w = async () => { while (next < items.length) { const i = next++; rows[i] = await ichimai(items[i], dir, M, kioku); } };
  await Promise.all(Array.from({ length: Math.max(1, nami || 8) }, w));
  return { M, rows };
}

const NA = { au: '合う', kuzure: '崩れ', atarimae: '当たり前に替わった', maekara: '前から合わない', katanashi: '形が無い', hashiranai: '走らせない', yomenai: '読み替えられない' };
function kazoe(rows) { const k = {}; for (const n of Object.keys(NA)) k[n] = 0; for (const r of rows) k[r.kekka]++; return k; }
function shiraseLine(r) {
  return '崩れ：' + r.na + '（' + (r.toki || '?') + ' 済み）の確かめ「' + r.cmd + '」が ' + (r.doko ? r.doko.commit + '「' + r.doko.dai + '」' : '?') + ' から合わない（' + r.why + '）';
}

function tsukuru(dirK) {
  const out = [];
  for (const f of fs.readdirSync(dirK).filter(f => f.endsWith('.md')).sort()) {
    const t = fs.readFileSync(path.join(dirK, f), 'utf8');
    const m = t.match(/^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}) \/ machine/m);
    const { cmd, want } = KS.extract(t);
    out.push({ na: f, toki: m ? m[1] : null, cmd: cmd || null, want: want || null });
  }
  return out;
}

if (require.main === module) (async () => {
  const a = process.argv.slice(2);
  const opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  if (opt('--tsukuru')) { process.stdout.write(JSON.stringify(tsukuru(opt('--tsukuru')), null, 1) + '\n'); process.exit(0); }
  const kf = opt('--kami'), dir = opt('--dir');
  if (!kf || !dir) { console.error('使い方：node saikaku.js --kami <kami.json> --dir <写し> [--main origin/main] [--json] [--kioku f] [--jotai f] [--shirase f] [--nami N]'); process.exit(3); }
  const mainRef = opt('--main') || 'origin/main';
  const t0 = Date.now();
  const jf = opt('--jotai');
  if (jf) {
    const M = git(dir, ['rev-parse', '--verify', mainRef + '^{commit}']).out.trim();
    let last = ''; try { last = fs.readFileSync(jf, 'utf8').trim(); } catch { }
    if (M && last === M) { console.log('main は進んでいない（' + M.slice(0, 9) + '）・流さない'); process.exit(0); }
    // まとめて一回だけ：同じ時に何枚済んでも、流すのは錠を取れた一人だけ（錠が 120 秒より古ければ落ちた人の錠と見て取り直す）
    const lk = jf + '.lock';
    let got = false;
    for (let i = 0; i < 2 && !got; i++) {
      try { fs.writeFileSync(lk, String(process.pid), { flag: 'wx' }); got = true; }
      catch { try { if (Date.now() - fs.statSync(lk).mtimeMs > 120000) fs.unlinkSync(lk); else break; } catch { } }
    }
    if (!got) { console.log('ほかの人が流している（' + lk + '）・流さない'); process.exit(0); }
    process.on('exit', () => { try { if (fs.readFileSync(lk, 'utf8') === String(process.pid)) fs.unlinkSync(lk); } catch { } });
  }
  const items = JSON.parse(fs.readFileSync(kf, 'utf8'));
  const kio = opt('--kioku'); let kioku = null;
  if (kio) { try { kioku = JSON.parse(fs.readFileSync(kio, 'utf8')); } catch { kioku = {}; } }
  const { M, rows } = await saikaku(items, dir, mainRef, kioku, +(opt('--nami') || 8));
  const ms = Date.now() - t0;
  // 覚えと状態は、何人同時でも壊れないように：今の中身と合わせ、写しに書いてから名を替える（替えられなければ覚えないだけ）
  const kaku = (f, s) => { for (let i = 0; i < 10; i++) { const t = f + '.' + process.pid + '.' + i + '.kaki'; try { fs.writeFileSync(t, s, 'utf8'); fs.renameSync(t, f); return true; } catch { try { fs.unlinkSync(t); } catch { } Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20 + Math.floor(Math.random() * 50)); } } return false; };
  if (kio) { let disk = {}; try { disk = JSON.parse(fs.readFileSync(kio, 'utf8')); } catch { } kaku(kio, JSON.stringify(Object.assign(disk, kioku)) + '\n'); }
  if (jf) kaku(jf, M + '\n');
  const k = kazoe(rows);
  const lines = rows.filter(r => r.kekka === 'kuzure').map(shiraseLine);
  if (opt('--shirase') && lines.length) fs.appendFileSync(opt('--shirase'), lines.join('\n') + '\n', 'utf8');
  if (a.includes('--json')) console.log(JSON.stringify({ main: M.slice(0, 9), kazu: k, runs: RUNS, ms, rows }));
  else {
    for (const r of rows) console.log([NA[r.kekka], r.na, r.mae || '', r.why || '', r.doko ? r.doko.commit : ''].join('\t'));
    for (const l of lines) console.log(l);
    console.log('main ' + M.slice(0, 9) + '・紙 ' + rows.length + '・' + Object.keys(NA).map(n => NA[n] + ' ' + k[n]).join('・') + '・流した命令 ' + RUNS + '・' + ms + ' ms');
  }
  process.exit(k.kuzure ? 1 : 0);
})().catch(e => { console.error('落ちた：' + e.message); process.exit(3); });
module.exports = { saikaku, yomikae, nagasu, kazoe, tsukuru, shiraseLine, runs: () => RUNS };
