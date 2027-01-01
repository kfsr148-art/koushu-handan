#!/usr/bin/env node
// tebanasu.js（紙 1259）：再起動がかかった台は、その台が持っている仕事を一回手放す。戻した仕事はクリアし、取った台はゼロから始める。
//   本人（1-1 09:41〜09:45）：「再起動かかった方は仕事をさ、一回手放すように作ってくんない？」「で、戻した仕事はさ、クリアさせて。」
//     「その作り途中であろうと、そういうのはもうゼロからスタートでいい。」
//   本人（1-1 09:48〜09:49）：「全部いいさ、そういう風に並べろって言ったろ。」「偏って取るなって言ってんのに1が取りすぎなんだよ。」「例外はダメ。」
//     → 手放した仕事に「前に持っていた台」の印は付けない。列の並びはそのまま（どちらの台も、空いた方が列の順に取る）。例外の道は作らない。
//
//   いつ：機械が立ち上がってから一回（立ち上がりの刻＝今 − os.uptime()）。済んだ立ち上がりは <Root>/tebanasu-boot.json に控え、同じ立ち上がりの間は何もしない。
//     呼ぶ所：nidaime-shigoto.ps1 の溜め（Slot 0）が働き手を起こす前／pick-resume.ps1（窓を立てる前）。どちらが先でも一回だけ（錠 <Root>/tebanasu.lock）。
//   手放す物（段ごとに済んだ所を控えに書く。落ちた段は次に呼ばれた時にそこから。全部済むまで「済み」にしない）：
//     hon    ：働き手の取り帳。nidaime-done.txt・nidaime-retry.txt に在って、nidaime-fin.txt にも kekka の一覧（nidaime-list-kekka.txt）にも無い紙
//              （＝この台が取って返りが無いまま再起動にかかった紙）を、二つの帳から外す（'#soto <名>' の行も）。次に取る働き手は取り直しでなく新しく取る
//              ＝前の out.txt を使わない（nidaime-shigoto.ps1 の (6) は取り直しの時だけ）・作業場は origin/main から切る（sagyouba.ps1）。
//              その紙の nidaime-jobs/<名>/ の控え（prompt.txt・out.txt・err.txt・partial.md・timeout.txt・out.txt.cut・out.txt.soto）は
//              nidaime-jobs/<名>/tebanashi-<刻>/ へ移す（消さない）。帳の前の字は <Root>/tebanashi/<刻>/ に写す。
//     mado   ：窓の段の台帳（job-steps.txt が在る台だけ）。job-sync.js と同じ錠（job-steps.txt.lock）の中で、job-steps.txt・work-note.txt と、
//              今の枠の枠ごとの台帳（job-steps/<枠の印の数字>….txt）を <Root>/tebanashi/<刻>/ へ移す（消さない）＝段の進みと途中の控えが空になる。
//              枠は orders-open.tsv（窓の列）に残るので、次に取る時は frame-in から。
//     narabi ：列（koushu-state 枝 nidaime の narabi/narabi.json）で、この台の印（taken.by＝この台・済んでいない・最優先の段でない）を外し、
//              走りの控え（hashiru）を空に、この台が取っていた部（bubun）の印も外す。項目に tebanashi {at, kara} を残し、kiroku に一行。
//              sha の前提（kakari.js の kawaru と同じ：ぶつかれば読み直す・12 回まで）。
//     fuda   ：書き物の札（narabi/kakari.json）のこの台の札を全部外す（kakari.js の hanasu）。
//     kamiin ：hon で外した紙の紙の印（kami-in.js hanasu）と触の印（kami-matsu.js hanasu・紙の字は置き場の shigoto/<名>）を外す。
//   使い方：node tebanasu.js            … 要る時だけ手放す。答えは一行の JSON。終わりの数：0＝済み（今回済ませた・前に済んでいた）／2＝落ちた段がある／3＝錠が取れない
//           node tebanasu.js --ima-wa-sumi … 今の立ち上がりを「済み」と控えるだけ（入れた時に一回。入れた途端に今の仕事を手放さないため）
//           node tebanasu.js --miru     … 読むだけ（今の立ち上がりと控え）
//   作り値（試しだけ）：TEBANASU_ROOT（帳の置き場・既定はこのファイルの所）・TEBANASU_NOW（今の epoch 秒）・TEBANASU_BOOT（立ち上がりの epoch 秒）・
//     KAKARI_STORE（列の手元の置き場）・KAKARI_ME・KAMI_IN_STORE・KAMI_MATSU_STORE（そのまま子へ渡る）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');

const HERE = __dirname;
const ROOT = process.env.TEBANASU_ROOT || HERE;
const nowS = () => Number(process.env.TEBANASU_NOW) || Math.floor(Date.now() / 1000);
const bootS = () => Number(process.env.TEBANASU_BOOT) || Math.floor(Date.now() / 1000 - os.uptime());
const BOOT_YURE = 300;   // 立ち上がりの刻の揺れ（時計の合わせ直し）。これより近ければ同じ立ち上がり
const MARK = path.join(ROOT, 'tebanasu-boot.json'), LOCK = path.join(ROOT, 'tebanasu.lock'), LOG = path.join(ROOT, 'tebanasu.log');
const P_NARABI = 'narabi/narabi.json';
const sleepMs = ms => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (e) { const t = Date.now() + ms; while (Date.now() < t) { } } };
const z = n => String(n).padStart(2, '0');
const stampOf = s => { const d = new Date(s * 1000); return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()); };
const hmOf = s => { const d = new Date(s * 1000); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()) + ':' + z(d.getSeconds()); };
function me() {
  if (process.env.KAKARI_ME) return process.env.KAKARI_ME;
  try { const w = fs.readFileSync(path.join(HERE, 'machine-role.txt'), 'utf8').trim().split(/\s+/)[0].toLowerCase(); return w === 'second' ? 'nidaime' : 'ichidai'; } catch (e) { return 'ichidai'; }
}
function logLine(s) { try { fs.appendFileSync(LOG, hmOf(nowS()) + '\t' + s + '\n'); } catch (e) { } }
function rdJson(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; } }
function wrAtomic(p, text) { const t = p + '.' + process.pid + '.tmp'; fs.writeFileSync(t, text); for (let i = 0; ; i++) { try { fs.renameSync(t, p); return; } catch (e) { if (i >= 5) throw e; sleepMs(40 * (i + 1)); } } }
function lines(p) { try { return fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).map(s => s.trim()).filter(Boolean); } catch (e) { return null; } }
function moveInto(src, dir) {   // 消さずに移す。移せなければ投げる
  fs.mkdirSync(dir, { recursive: true });
  let dst = path.join(dir, path.basename(src));
  for (let k = 2; fs.existsSync(dst); k++) dst = path.join(dir, path.basename(src) + '.' + k);
  for (let i = 0; ; i++) { try { fs.renameSync(src, dst); return dst; } catch (e) { if (i >= 5 || !/^(EPERM|EBUSY|EACCES)$/.test(e.code)) throw e; sleepMs(80 * (i + 1)); } }
}
function sameBoot(a, b) { return a > 0 && b > 0 && Math.abs(a - b) <= BOOT_YURE; }

// ---- 錠（wx で作る・古い錠は名を替えて退ける＝替えられた一人だけが取り直す） ----
function lockTake(lp, waitMs, staleMs) {
  const until = Date.now() + waitMs;
  for (;;) {
    try { const fd = fs.openSync(lp, 'wx'); try { fs.writeSync(fd, process.pid + '\t' + new Date().toISOString() + '\n'); } finally { fs.closeSync(fd); } return true; }
    catch (e) {
      if (!/^(EEXIST|EPERM|EBUSY|EACCES)$/.test(e.code)) throw e;
      let age = -1; try { age = Date.now() - fs.statSync(lp).mtimeMs; } catch (e2) { continue; }
      if (age > staleMs) { const gone = lp + '.stale-' + process.pid; try { fs.renameSync(lp, gone); try { fs.unlinkSync(gone); } catch (e3) { } } catch (e3) { } continue; }
      if (Date.now() > until) return false;
      sleepMs(100);
    }
  }
}
function lockFree(lp) { try { fs.unlinkSync(lp); } catch (e) { } }

// ---- hon：働き手の取り帳 ----
const JOB_FILES = ['prompt.txt', 'out.txt', 'err.txt', 'partial.md', 'timeout.txt', 'out.txt.cut', 'out.txt.soto'];
function danHon(mk, stamp) {
  const fDone = path.join(ROOT, 'nidaime-done.txt'), fRetry = path.join(ROOT, 'nidaime-retry.txt');
  const done = lines(fDone);
  if (done == null) return { nashi: true };                       // 働き手の帳の無い台
  const retry = lines(fRetry) || [], fin = new Set(lines(path.join(ROOT, 'nidaime-fin.txt')) || []);
  const kekka = new Set(lines(path.join(ROOT, 'nidaime-list-kekka.txt')) || []);
  const held = [...new Set(done.concat(retry.filter(s => s[0] !== '#')))].filter(n => /\.md$/i.test(n) && !fin.has(n) && !kekka.has(n));
  const kdir = path.join(ROOT, 'tebanashi', stamp);
  if (held.length) {
    fs.mkdirSync(kdir, { recursive: true });
    for (const f of [fDone, fRetry]) if (fs.existsSync(f)) fs.copyFileSync(f, path.join(kdir, path.basename(f) + '.mae'));
    const h = new Set(held);
    const keepD = done.filter(n => !h.has(n)), keepR = retry.filter(n => !h.has(n) && !(n.startsWith('#soto ') && h.has(n.slice(6).trim())));
    wrAtomic(fDone, keepD.length ? keepD.join('\r\n') + '\r\n' : '');
    if (fs.existsSync(fRetry)) wrAtomic(fRetry, keepR.length ? keepR.join('\r\n') + '\r\n' : '');
  }
  const utsushi = [];
  for (const n of held) {
    const jd = path.join(ROOT, 'nidaime-jobs', n.replace(/\.md$/i, ''));
    const there = JOB_FILES.map(f => path.join(jd, f)).filter(p => fs.existsSync(p));
    if (!there.length) continue;
    const to = path.join(jd, 'tebanashi-' + stamp);
    for (const p of there) moveInto(p, to);
    utsushi.push({ kami: n, n: there.length, to: path.relative(ROOT, to).replace(/\\/g, '/') });
  }
  mk.held = held;
  return { hanashita: held, utsushi };
}

// ---- mado：窓の段の台帳（job-sync.js と同じ錠・同じ読み方） ----
function frameBase(at) { const m = /^(20[0-9]{2})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})$/.exec(String(at || '').trim()); return m ? m[1] + m[2] + m[3] + '-' + m[4] + m[5] + m[6] : ''; }
function stepsHead(t) {
  const o = { job: '', at: '' };
  String(t || '').replace(/^\uFEFF/, '').split(/\r?\n/).forEach(l => { const s = l.trim(); let m; if ((m = /^仕事:[ 　]*(.*)$/.exec(s))) o.job = m[1].trim(); else if ((m = /^枠:[ 　]*(.*)$/.exec(s)) && !o.at) { const f = /20[0-9]{2}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}/.exec(m[1]); o.at = f ? f[0] : ''; } });
  return o;
}
function danMado(stamp) {
  const fSteps = path.join(ROOT, 'job-steps.txt');
  if (!fs.existsSync(fSteps)) return { nashi: true };
  const lp = fSteps + '.lock';
  if (!lockTake(lp, 10000, 30000)) throw new Error('job-steps.txt の錠が10秒取れない');
  try {
    const txt = fs.readFileSync(fSteps, 'utf8'), h = stepsHead(txt), kdir = path.join(ROOT, 'tebanashi', stamp), moved = [];
    const base = frameBase(h.at), LD = path.join(ROOT, 'job-steps');
    if (base) {
      let names = []; try { names = fs.readdirSync(LD); } catch (e) { names = []; }
      for (const n of names.filter(n => (n === base + '.txt' || (n.indexOf(base + '-') === 0 && /\.txt$/.test(n))))) {
        const o = stepsHead(fs.readFileSync(path.join(LD, n), 'utf8'));
        if (o.at === h.at && o.job === h.job) moved.push(moveInto(path.join(LD, n), kdir));
      }
    }
    moved.push(moveInto(fSteps, kdir));
    const fNote = path.join(ROOT, 'work-note.txt');
    if (fs.existsSync(fNote)) moved.push(moveInto(fNote, kdir));
    return { waku: h.at, shigoto: h.job.slice(0, 60), utsushita: moved.map(p => path.relative(ROOT, p).replace(/\\/g, '/')) };
  } finally { lockFree(lp); }
}

// ---- narabi・fuda：列の印と書き物の札（kakari.js の置き場をそのまま使う） ----
function kakariMod() { return require(path.join(HERE, 'kakari.js')); }
function storeOf(K) { return process.env.KAKARI_STORE ? K.dirStore(process.env.KAKARI_STORE) : K.ghStore(); }
function danNarabi(who) {
  const K = kakariMod(), st = storeOf(K), t = nowS();
  for (let i = 0; i < 12; i++) {
    const g = st.get(P_NARABI);
    if (!g) return { nashi: true };
    const d = JSON.parse(g.text), out = [], bb = [];
    for (const x of d.items || []) {
      const tier = x.tier != null ? Number(x.tier) : (x.sys ? 1 : 0);
      if (x.taken && x.taken.by === who && !x.sumi && tier < 3) {
        x.taken = null; x.hashiru = []; x.tebanashi = { at: t, kara: who };
        out.push(x.waku);
        d.kiroku = d.kiroku || []; d.kiroku.push({ at: t, ji: 'tebanashi', waku: x.waku, kara: who });
      }
      if (x.wake && !x.taken && !x.sumi && tier < 3 && (x.hashiru || []).some(h => h.by === who)) {   // 枠 1300：分けた枠は、この台が走らせていた紙だけを外す（ほかの台の紙はそのまま）
        x.hashiru = x.hashiru.filter(h => h.by !== who); x.tebanashi = { at: t, kara: who };
        out.push(x.waku);
        d.kiroku = d.kiroku || []; d.kiroku.push({ at: t, ji: 'tebanashi', waku: x.waku, kara: who });
      }
      for (const b of x.bubun || []) if (b.taken && b.taken.by === who && !b.sumi) { b.taken = null; bb.push(x.waku + '/' + b.id); }
    }
    if (!out.length && !bb.length) return { hanashita: [] };
    if (d.kiroku && d.kiroku.length > 200) d.kiroku.splice(0, d.kiroku.length - 200);
    const w = st.put(P_NARABI, JSON.stringify(d, null, 1) + '\n', g.sha);
    if (w === 'ok') return { hanashita: out, bubun: bb.length ? bb : undefined };
    if (w === 'dame') throw new Error('narabi.json を書けない');
    sleepMs(50 + Math.floor(Math.random() * 300));
  }
  throw new Error('narabi.json が 12 回ぶつかった');
}
function danFuda(who) { const K = kakariMod(), r = K.hanasu(storeOf(K), who, []); if (r && r.dame) throw new Error('kakari.json を書けない'); return { hanashita: (r && r.hanashita) || [] }; }

// ---- kamiin：紙の印・触の印 ----
function runNode(js, args) {
  const r = cp.spawnSync(process.execPath, [path.join(HERE, js)].concat(args), { encoding: 'utf8', timeout: 60000, windowsHide: true, env: process.env });
  let j = null; try { j = JSON.parse(String(r.stdout || '').trim().split(/\r?\n/).pop()); } catch (e) { j = null; }
  return { code: r.status, j };
}
function danKamiin(mk, stamp) {
  const held = mk.held || [], out = [];
  if (!held.length) return { hanashita: [] };
  const K = kakariMod(), st = storeOf(K);
  for (const n of held) {
    const o = { kami: n };
    if (fs.existsSync(path.join(HERE, 'kami-in.js'))) { const r = runNode('kami-in.js', ['hanasu', n]); if (r.code !== 0 && r.code !== 3) throw new Error('kami-in hanasu ' + n + ' 落ちた（' + r.code + '）'); o.kamiin = r.j && r.j.ok ? 'free' : r.j && r.j.nai ? 'nai' : r.j && r.j.hoka ? 'hoka' : '?'; }
    if (fs.existsSync(path.join(HERE, 'kami-matsu.js'))) {
      let g = null; try { g = st.get('shigoto/' + n); } catch (e) { throw new Error('shigoto/' + n + ' が読めない'); }
      if (g) {   // 触の行が無い紙は kami-matsu が {ok, nashi} を返すだけ
        const tf = path.join(ROOT, 'tebanashi', stamp, n + '.kami.txt'); fs.mkdirSync(path.dirname(tf), { recursive: true }); fs.writeFileSync(tf, g.text);
        const r = runNode('kami-matsu.js', ['hanasu', n, tf]); if (r.code !== 0) throw new Error('kami-matsu hanasu ' + n + ' 落ちた（' + r.code + '）');
        o.matsu = r.j && r.j.n != null ? r.j.n : 'ok';
      }
    }
    out.push(o);
  }
  return { hanashita: out };
}

// ---- 本体 ----
function main(argvIn) {   // 答え { o, code }（CLI が一行の JSON と終わりの数にする・試しは同じ所から直に呼ぶ）
  const a = argvIn || process.argv.slice(2), boot = bootS(), who = me();
  const out = (o, code) => ({ o, code });
  const mk0 = rdJson(MARK);
  if (a.includes('--miru')) return out({ boot, bootAt: hmOf(boot), mark: mk0, onaji: !!(mk0 && sameBoot(Number(mk0.boot), boot) && mk0.sumi) }, 0);
  if (mk0 && sameBoot(Number(mk0.boot), boot) && mk0.sumi) return out({ sumi: true, mae: true, boot, bootAt: hmOf(boot) }, 0);
  if (!lockTake(LOCK, 60000, 600000)) return out({ dame: true, why: 'tebanasu.lock が60秒取れない（ほかの呼び手が手放している最中）' }, 3);
  try {
    let mk = rdJson(MARK);
    if (mk && sameBoot(Number(mk.boot), boot) && mk.sumi) return out({ sumi: true, mae: true, boot, bootAt: hmOf(boot) }, 0);
    if (a.includes('--ima-wa-sumi')) { wrAtomic(MARK, JSON.stringify({ v: 1, boot, bootAt: hmOf(boot), sumi: nowS(), dan: {}, ireta: true }) + '\n'); logLine('ima-wa-sumi\tboot ' + hmOf(boot) + '（入れた時：今の立ち上がりでは手放さない）'); return out({ sumi: true, ireta: true, boot, bootAt: hmOf(boot) }, 0); }
    if (!mk || !sameBoot(Number(mk.boot), boot)) mk = { v: 1, boot, bootAt: hmOf(boot), hajime: nowS(), stamp: stampOf(nowS()), dan: {}, held: [] };
    const stamp = mk.stamp, res = {}, ochi = [];
    const DAN = [['hon', () => danHon(mk, stamp)], ['mado', () => danMado(stamp)], ['narabi', () => danNarabi(who)], ['fuda', () => danFuda(who)], ['kamiin', () => danKamiin(mk, stamp)]];
    for (const [k, fn] of DAN) {
      if (mk.dan[k]) continue;
      try { res[k] = fn(); mk.dan[k] = nowS(); }
      catch (e) { ochi.push(k + '：' + String(e && e.message || e).split('\n')[0]); if (k === 'hon') { wrAtomic(MARK, JSON.stringify(mk) + '\n'); break; } }
      wrAtomic(MARK, JSON.stringify(mk) + '\n');   // 段ごとに控える（落ちた段は次に呼ばれた時にそこから）
    }
    if (!ochi.length) { mk.sumi = nowS(); wrAtomic(MARK, JSON.stringify(mk) + '\n'); }
    const o = { tebanashita: !ochi.length, dai: who, boot, bootAt: hmOf(boot), res, ochi: ochi.length ? ochi : undefined };
    logLine((ochi.length ? 'ochita' : 'tebanashita') + '\t' + JSON.stringify({ boot: hmOf(boot), res, ochi: ochi.length ? ochi : undefined }));
    return out(o, ochi.length ? 2 : 0);
  } finally { lockFree(LOCK); }
}
if (require.main === module) { try { const r = main(); process.stdout.write(JSON.stringify(r.o) + '\n'); process.exitCode = r.code; } catch (e) { process.stdout.write(JSON.stringify({ dame: true, why: String(e && e.message || e).split('\n')[0] }) + '\n'); process.exitCode = 2; } }
module.exports = { main, sameBoot, stepsHead, frameBase };
