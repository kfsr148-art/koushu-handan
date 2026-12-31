#!/usr/bin/env node
'use strict';
// itsutsu.js（紙 2012）：掘り出しの五つ（w2005-wa・w2006-saikaku・w2007-akashi・w2010-kimari・w2011-nokori）を、二代目の今在る道から呼ぶ一本。
//   置き場：<Root>/itsutsu/（この台本と五つの台本を並べて置く・<Root> は ~/.claude）。新しい常駐は足さない。
//   五つとも知らせと記録だけ。待ち・仕事を止める・消す・許す物は足さない（2007 の書き足しは一つの手番に一回まで）。
//
//   呼ばれ方（ireru.js が今在る三つの台本へ一行ずつ足す）：
//     maeTe(入れた JSON, butsukari の stdout) … PreToolUse（hooks-w1166/tome-kiroku.js matome）が、butsukari が通した時だけ呼ぶ。w2010 kimari の知らせを足す
//     tomari(Stop の JSON)                    … Stop（hooks-w1811/tome-issho.js）が、issho が止めなかった時だけ呼ぶ。答えの終わりが MARK: TOCHUU なら w2007 akashi で一回だけ書き足しを頼む
//     node itsutsu.js iki                      … nidaime-iki.ps1（head と naka）が隠して起こし、待たない。w2005 wa と空回り・w2006 saikaku・w2011 nokori を見る
//     node itsutsu.js kazoe [--md]             … 入れてからの知らせの数と空振りの数を数える（30 分目は iki が自分で数えて kekka/ に上げる）
//     node itsutsu.js put <ファイル> <倉の道>  … koushu-state の枝 nidaime へ一枚上げる（gh api・ITSUTSU_FAKE_PUT=<dir> なら其処へ書くだけ）
//
//   書く物（全部 <Root>/itsutsu/ の中）：kiroku.tsv（一行＝刻\t種\t事\t鍵\t字）・itsutsu-iki.json（iki.json の itsutsu に載る）・
//     各々の覚え（wa-jou.json・kara-jou.json・saikaku-*.json・nokori-jou.json・akashi/<窓>.kai・kimari/…）・iki.lock・jotai.json。
//   秘密：家の道は ~ に替える。知らせの字は数・紙の名・commit・道具の名だけ。
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');

const DIR = __dirname;
const ROOT = process.env.ITSUTSU_ROOT || path.dirname(DIR);
const HOME = path.dirname(ROOT);
const KIROKU = path.join(DIR, 'kiroku.tsv');
const SHU = ['wa', 'karamawari', 'saikaku', 'akashi', 'kimari', 'nokori'];
const SHU_JP = { wa: '2005 待ちの輪', karamawari: '2005 空回り', saikaku: '2006 流し直し', akashi: '2007 止まりの欄', kimari: '2010 決まりの変わり目', nokori: '2011 作業場の残り' };
const FLOOR_MS = 8.5 * 60 * 1000;      // iki の一回と次の間（呼ぶ側は 5〜10 分おき）
const LOCK_KIRE = 15 * 60 * 1000;      // iki.lock が落ちた人の物とみる
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function basho() {
  let b = {}; try { b = JSON.parse(fs.readFileSync(path.join(DIR, 'basho.json'), 'utf8')); } catch (e) { }
  const M = path.join(HOME, 'Desktop', 'mahjong');
  return Object.assign({
    state: path.join(M, 'koushu-state'), stateRef: 'origin/nidaime', stateDir: null,
    handan: path.join(M, 'koushu-handan'), mainRef: 'origin/main',
    projects: path.join(ROOT, 'projects'), nokori: {}, karaMin: 15, kekkaHi: 1,
  }, b);
}
const mask = s => String(s == null ? '' : s).split(HOME).join('~').split(HOME.replace(/\\/g, '/')).join('~').replace(/[\t\r\n]+/g, ' ');
const toki = (d = new Date()) => { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
const sha = s => crypto.createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const safe = s => String(s || '-').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80) || '-';

// 記録は一回の appendFileSync（追い書き）で一行。何人同時でも行は混ざらない（12 人同時の試しで見る）
function kiroku(shu, koto, kagi, ji) {
  try { fs.mkdirSync(DIR, { recursive: true }); fs.appendFileSync(KIROKU, [toki(), shu, koto, safe(kagi), mask(ji).slice(0, 300)].join('\t') + '\n', 'utf8'); } catch (e) { }
}
function yomuKiroku() {
  let s = ''; try { s = fs.readFileSync(KIROKU, 'utf8'); } catch (e) { }
  const a = s.split('\n'); a.pop();
  return a.map(l => l.split('\t')).filter(c => c.length >= 5).map(c => ({ at: c[0], shu: c[1], koto: c[2], kagi: c[3], ji: c[4] }));
}
// 写しに書いてから名を替える（Windows で読まれている間の rename は少し待って打ち直す）
function oku(f, s) {
  const t = f + '.' + process.pid + '.' + Math.random().toString(36).slice(2, 8) + '.tmp';
  fs.writeFileSync(t, s);
  for (let k = 0; ; k++) {
    try { fs.renameSync(t, f); return true; } catch (e) {
      if ((e.code !== 'EPERM' && e.code !== 'EBUSY' && e.code !== 'EACCES') || k >= 200) { try { fs.unlinkSync(t); } catch (e2) { } return false; }
      sleep(2 + Math.floor(Math.random() * 5));
    }
  }
}
const yomuJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };

// ---------------- w2010 kimari（PreToolUse） ----------------
function mitai(b) {
  const out = [];
  const add = f => { try { if (fs.statSync(f).isFile()) out.push(f); } catch (e) { } };
  add(path.join(ROOT, 'settings.json')); add(path.join(ROOT, 'CLAUDE.md'));
  for (const d of ['hooks-w1166', 'hooks-w1811']) { try { for (const n of fs.readdirSync(path.join(ROOT, d)).sort()) if (/\.js$/.test(n)) add(path.join(ROOT, d, n)); } catch (e) { } }
  add(path.join(b.handan, 'CLAUDE.md'));
  try { for (const n of fs.readdirSync(path.join(b.handan, '.claude', 'skills')).sort()) add(path.join(b.handan, '.claude', 'skills', n, 'SKILL.md')); } catch (e) { }
  try { for (const n of fs.readdirSync(path.join(b.handan, '.claude', 'agents')).sort()) if (/\.md$/.test(n)) add(path.join(b.handan, '.claude', 'agents', n)); } catch (e) { }
  return out;
}
function maeTe(inp, so) {
  try {
    const s = String(so || '').trim();
    let bj = null;
    if (s) {   // butsukari が何か決めを出した時は口を出さない（字はそのまま返す）
      try { bj = JSON.parse(s); } catch (e) { return so; }
      const h = bj && bj.hookSpecificOutput;
      if (!bj || typeof bj !== 'object' || bj.decision || (h && h.permissionDecision)) return so;
    }
    const j = JSON.parse(String(inp || '').replace(/^\uFEFF/, ''));
    const b = basho();
    const K = require(path.join(DIR, 'kimari.js'));
    const out = K.hookOut(j, { dir: path.join(DIR, 'kimari'), mitai: mitai(b) });
    if (!out) return so;
    const add = JSON.parse(out).hookSpecificOutput.additionalContext;
    kiroku('kimari', 'shirase', j.session_id, (add.split('\n')[0] || '') + ' ' + (add.match(/#\d+/g) || []).join(','));
    if (!bj) return out;
    const h = bj.hookSpecificOutput = Object.assign({ hookEventName: 'PreToolUse' }, bj.hookSpecificOutput || {});
    h.additionalContext = h.additionalContext ? h.additionalContext + '\n\n' + add : add;
    return JSON.stringify(bj);
  } catch (e) { kiroku('kimari', 'ochita', '-', e.message); return so; }
}

// ---------------- w2007 akashi（Stop） ----------------
const KATA = '止まり：\n- 何：<何が止まっているか>\n- 出た字：<出た字そのもの。``` か 「」 で囲む>\n- 試した道：<道> ×<回数>／<道> ×<回数>（打ち直していなければ「打ち直していない ×0」）\n- 次：<次に試す物> か <HH:MM>\n- 足りない：<誰の手・どの許し・どの答え>\n（断られた時は「試した道」「次」の代わりに「- 断り：<断った物>」「- 誰の許し：<本人 など>」）';
function tomari(j) {
  try {
    const msg = String((j && j.last_assistant_message) || '');
    const last = msg.trim().split('\n').filter(x => x.trim()).pop() || '';
    if (last.trim() !== 'MARK: TOCHUU') return null;
    const sid = j.session_id; if (!sid) return null;
    const A = require(path.join(DIR, 'akashi.js'));
    const jd = path.join(DIR, 'akashi'); fs.mkdirSync(jd, { recursive: true });
    const jf = path.join(jd, safe(sid) + '.kai');
    const r = A.kiru(msg, fs.existsSync(jf) ? 1 : 0);
    if (r.kotae === 'kakitashi') {
      try { fs.writeFileSync(jf, toki() + '\t' + r.kake.join(','), { flag: 'wx' }); }
      catch (e) { if (e.code === 'EEXIST') { kiroku('akashi', 'tosu-kake', sid, 'ほかの見が先に書き足しを頼んだ'); return null; } throw e; }
      kiroku('akashi', 'shirase', sid, 'kake=' + r.kake.join(','));
      return { decision: 'block', reason: r.ichigyo + '\n（紙 2012・w2007-akashi：一つの止まりに一回だけ。次はこのまま通す。返りの終わり近くに次の形で書き、最後の行は MARK: TOCHUU のまま）\n' + KATA };
    }
    kiroku('akashi', r.kotae === 'tosu-kake' ? 'tosu-kake' : 'tosu', sid, 'kake=' + r.kake.join(','));
    return null;
  } catch (e) { kiroku('akashi', 'ochita', '-', e.message); return null; }
}

// ---------------- 錠（iki） ----------------
function jouToru(f) {
  for (let k = 0; k < 2; k++) {
    try { const fd = fs.openSync(f, 'wx'); fs.writeSync(fd, process.pid + ' ' + Date.now()); fs.closeSync(fd); return () => { try { fs.unlinkSync(f); } catch (e) { } }; }
    catch (e) {
      if (e.code !== 'EEXIST' && e.code !== 'EPERM') throw e;
      try { if (Date.now() - fs.statSync(f).mtimeMs > LOCK_KIRE) { const g = f + '.kire.' + process.pid; fs.renameSync(f, g); fs.unlinkSync(g); continue; } } catch (e2) { }
      return null;
    }
  }
  return null;
}
function git(repo, args, input) {
  const r = cp.spawnSync('git', ['-C', repo].concat(args), { encoding: 'utf8', input, maxBuffer: 1 << 28, windowsHide: true, timeout: 60000 });
  return { ok: r.status === 0, out: r.stdout || '', err: r.stderr || '' };
}

// ---------------- iki の中の四つ ----------------
function miWa(b) {
  const W = require(path.join(DIR, 'machi-wa.js'));
  const st = b.stateDir ? W.dirStore(b.stateDir) : W.gitStore(b.state, b.stateRef);
  const r = W.waMiru(st, { jou: path.join(DIR, 'wa-jou.json') });
  for (const w of r.wa) if (r.atarashii.includes(w.kagi)) kiroku('wa', 'shirase', w.kagi, w.gyou);
  kiroku('wa', 'mita', '-', '線 ' + r.sen + '・輪 ' + r.wa.length);
  return { sen: r.sen, wa: r.wa.map(w => w.kagi) };
}
function karaFiles(b, minutes) {
  const out = [], lim = Date.now() - minutes * 60000;
  const walk = (d, dep) => {
    let ns = []; try { ns = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const n of ns) {
      const p = path.join(d, n.name);
      if (n.isDirectory()) { if (dep < 3) walk(p, dep + 1); }
      else if (n.name.endsWith('.jsonl')) { try { if (fs.statSync(p).mtimeMs >= lim) out.push(p); } catch (e) { } }
    }
  };
  walk(b.projects, 0);
  return out;
}
// 記録の尻（KARA_SHIRI バイト・行の頭から）だけを読む：見るのは近い分だけ（本物の記録を丸ごと読むと一回 19 秒掛かった）。
//   鍵は「記録の名＋空回りの頭の刻＋手の並び」（読む所の頭が動いても同じ空回りは同じ鍵）。
const KARA_SHIRI = 1 << 20;
function karaHits(W, f) {
  let p = f;
  const st = fs.statSync(f);
  if (st.size > KARA_SHIRI) {
    const fd = fs.openSync(f, 'r'), b = Buffer.alloc(KARA_SHIRI);
    try { fs.readSync(fd, b, 0, KARA_SHIRI, st.size - KARA_SHIRI); } finally { fs.closeSync(fd); }
    const i = b.indexOf(10);
    p = path.join(DIR, 'kara-shiri-' + process.pid + '.jsonl');
    fs.writeFileSync(p, b.subarray(i + 1));
  }
  try {
    const steps = W.te(p, false);
    return W.karamawari(steps, 3, 300, 4).map(h => ({ kagi: sha(path.basename(f) + '|' + (steps[h.at] ? steps[h.at].t : h.at) + '|' + h.te.join('>')), h }));
  } finally { if (p !== f) { try { fs.unlinkSync(p); } catch (e) { } } }
}
function miKara(b) {
  const W = require(path.join(DIR, 'machi-wa.js'));
  const jf = path.join(DIR, 'kara-jou.json');
  const jou = yomuJson(jf, { v: 1, mita: {} }); const ima = Date.now();
  let n = 0, files = karaFiles(b, b.karaMin);
  for (const f of files) {
    for (const { kagi, h } of karaHits(W, f)) {
      n++;
      if (jou.mita[kagi]) continue;
      jou.mita[kagi] = { at: ima, f: path.relative(b.projects, f) };
      kiroku('karamawari', 'shirase', kagi, '空回り：' + h.te.join('→') + ' を ' + h.kai + ' 回（一回り ' + h.ichimawari + ' 秒・記録 ' + path.basename(f).slice(0, 8) + '）');
    }
  }
  for (const k of Object.keys(jou.mita)) if (ima - jou.mita[k].at > 2 * 86400000) delete jou.mita[k];
  oku(jf, JSON.stringify(jou));
  kiroku('karamawari', 'mita', '-', '記録 ' + files.length + '・空回り ' + n);
  return { files: files.length, hits: n };
}
// 済んだ紙（kekka/*.md の近い日の分）を一つの置き場に出す（同じ名は上書き）
function kekkaDase(b, out) {
  fs.mkdirSync(out, { recursive: true });
  const names = [];
  if (b.stateDir) {
    const d = path.join(b.stateDir, 'kekka');
    for (const n of fs.readdirSync(d).filter(n => n.endsWith('.md'))) { fs.writeFileSync(path.join(out, n), fs.readFileSync(path.join(d, n))); names.push(n); }
    return names;
  }
  const lg = git(b.state, ['log', '--since=' + b.kekkaHi + '.days', '--name-only', '--format=', b.stateRef, '--', 'kekka/']);
  const ps = [...new Set(lg.out.split('\n').map(s => s.trim()).filter(p => /^kekka\/[^/]+\.md$/.test(p)))];
  for (const p of ps) {
    const r = cp.spawnSync('git', ['-C', b.state, 'show', b.stateRef + ':' + p], { maxBuffer: 1 << 26, windowsHide: true, timeout: 30000 });
    if (r.status === 0) { fs.writeFileSync(path.join(out, path.basename(p)), r.stdout); names.push(path.basename(p)); }
  }
  return names;
}
async function miSaikaku(b, jotai, force) {
  const M = git(b.handan, ['rev-parse', '--verify', b.mainRef + '^{commit}']).out.trim();
  if (!M) throw new Error('main が読めない');
  if (!force && jotai.saikakuMain === M) { kiroku('saikaku', 'mita', '-', 'main は進んでいない ' + M.slice(0, 9)); return { main: M.slice(0, 9), nagashita: false }; }
  const S = require(path.join(DIR, 'saikaku.js'));
  const kd = path.join(DIR, 'saikaku-kekka');
  const names = new Set(kekkaDase(b, kd));
  const items = S.tsukuru(kd).filter(x => names.has(x.na));
  const kf = path.join(DIR, 'saikaku-kioku.json');
  const kioku = yomuJson(kf, {});
  const { rows } = await S.saikaku(items, b.handan, M, kioku, 8);
  oku(kf, JSON.stringify(kioku) + '\n');
  const jf = path.join(DIR, 'saikaku-mita.json'); const mita = yomuJson(jf, { v: 1, kuzure: {} });
  let n = 0;
  for (const r of rows.filter(r => r.kekka === 'kuzure')) {
    n++; const kagi = sha(r.na + '|' + (r.cmd || ''));
    if (mita.kuzure[kagi]) continue;
    mita.kuzure[kagi] = { na: r.na, at: Date.now(), main: M };
    kiroku('saikaku', 'shirase', kagi, S.shiraseLine(r));
  }
  oku(jf, JSON.stringify(mita));
  jotai.saikakuMain = M;
  const k = S.kazoe(rows);
  kiroku('saikaku', 'mita', '-', 'main ' + M.slice(0, 9) + '・紙 ' + rows.length + '・崩れ ' + n + '・合う ' + (k.au || 0));
  return { main: M.slice(0, 9), nagashita: true, kami: rows.length, kuzure: n };
}
async function miNokori(b) {
  const N = require(path.join(DIR, 'nokori.js'));
  const res = await N.kazoe(Object.assign({}, b.nokori || {}));
  const s = N.shirase(res, path.join(DIR, 'nokori-jou.json'));
  if (s.line) kiroku('nokori', 'shirase', 'n' + res.wasure, s.line);
  kiroku('nokori', 'mita', '-', '忘れ物 ' + res.wasure + '・' + (res.byou || 0).toFixed(1) + ' 秒');
  return { wasure: res.wasure };
}

// ---------------- 数える（知らせの数と空振りの数） ----------------
// 空振り＝知らせたが、見直すと裏が無い物（種ごとの見直し方は README の「30 分目」）
async function kazoe(o = {}) {
  const ireta = yomuJson(path.join(DIR, 'ireta.json'), null);
  const kara = o.kara || (ireta && ireta.at) || '0000';
  const ks = yomuKiroku().filter(x => x.at >= kara);
  const b = basho();
  const out = {};
  for (const s of SHU) {
    const xs = ks.filter(x => x.shu === s);
    out[s] = { shirase: xs.filter(x => x.koto === 'shirase').length, mita: xs.filter(x => x.koto !== 'shirase').length, ochita: xs.filter(x => x.koto === 'ochita').length, sora: 0, soraWake: '' };
  }
  if (o.minaoshi !== false) {
    // wa：今の見で、その輪がもう無い
    try {
      const W = require(path.join(DIR, 'machi-wa.js'));
      const st = b.stateDir ? W.dirStore(b.stateDir) : W.gitStore(b.state, b.stateRef);
      const ima = new Set(W.waMiru(st, {}).wa.map(w => w.kagi));
      out.wa.sora = ks.filter(x => x.shu === 'wa' && x.koto === 'shirase' && !ima.has(x.kagi)).length; out.wa.soraWake = '今の見で輪がもう無い（解けたか空振り）';
    } catch (e) { out.wa.soraWake = '見直せない：' + mask(e.message); }
    // karamawari：記録を読み直して、同じ空回りがもう見えない
    try {
      const W = require(path.join(DIR, 'machi-wa.js')); const jou = yomuJson(path.join(DIR, 'kara-jou.json'), { mita: {} });
      let sora = 0;
      for (const x of ks.filter(x => x.shu === 'karamawari' && x.koto === 'shirase')) {
        const m = jou.mita[x.kagi]; const f = m && path.join(b.projects, m.f);
        if (!f || !fs.existsSync(f) || !karaHits(W, f).some(h => h.kagi === x.kagi)) sora++;
      }
      out.karamawari.sora = sora; out.karamawari.soraWake = '記録を読み直すと同じ空回りが無い';
    } catch (e) { out.karamawari.soraWake = '見直せない：' + mask(e.message); }
    // saikaku：今の main で、その紙だけ覚え無しで流し直すと崩れでない
    try {
      const xs = ks.filter(x => x.shu === 'saikaku' && x.koto === 'shirase');
      if (xs.length) {
        const S = require(path.join(DIR, 'saikaku.js')); const mita = yomuJson(path.join(DIR, 'saikaku-mita.json'), { kuzure: {} });
        const M = git(b.handan, ['rev-parse', '--verify', b.mainRef + '^{commit}']).out.trim();
        const items = S.tsukuru(path.join(DIR, 'saikaku-kekka'));
        let sora = 0;
        for (const x of xs) { const m = mita.kuzure[x.kagi]; const it = m && items.filter(i => i.na === m.na); if (!it || !it.length) { sora++; continue; } const { rows } = await S.saikaku(it, b.handan, M, null, 4); if (!rows.some(r => r.kekka === 'kuzure')) sora++; }
        out.saikaku.sora = sora;
      }
      out.saikaku.soraWake = '今の main で覚え無しに流し直すと崩れでない';
    } catch (e) { out.saikaku.soraWake = '見直せない：' + mask(e.message); }
    // nokori：今数え直すと、増えた分が消えている（前の数以下）
    try {
      const xs = ks.filter(x => x.shu === 'nokori' && x.koto === 'shirase');
      if (xs.length) {
        const N = require(path.join(DIR, 'nokori.js')); const res = await N.kazoe(Object.assign({}, b.nokori || {}));
        out.nokori.sora = xs.filter(x => { const m = /前 (\d+) 件/.exec(x.ji); return m && res.wasure <= Number(m[1]); }).length;
      }
      out.nokori.soraWake = '今数え直すと増えた分が無い（片付いたか一時の物）';
    } catch (e) { out.nokori.soraWake = '見直せない：' + mask(e.message); }
  }
  // akashi：書き足しを頼んだのに、二回目も同じ欄が欠けた（無駄になった一手番）
  const ak = ks.filter(x => x.shu === 'akashi');
  out.akashi.sora = ak.filter(x => x.koto === 'shirase' && ak.some(y => y.koto === 'tosu-kake' && y.kagi === x.kagi && y.at >= x.at && y.ji === x.ji)).length;
  out.akashi.soraWake = '書き足しを頼んだ後も同じ欄が欠けたまま';
  // kimari：同じ窓に同じ番号を二度渡した（watashi.log）
  try {
    let s = ''; try { s = fs.readFileSync(path.join(DIR, 'kimari', 'watashi.log'), 'utf8'); } catch (e) { }
    const seen = new Set(); let d = 0;
    const kt = Math.floor(Date.parse(kara) / 1000) || 0;
    for (const l of s.split('\n')) { const c = l.split('\t'); if (c.length < 3 || Number(c[0]) < kt) continue; for (const no of c[2].split(',')) { const k = c[1] + '#' + no; if (seen.has(k)) d++; seen.add(k); } }
    out.kimari.sora = d; out.kimari.soraWake = '同じ窓へ同じ行を二度渡した';
  } catch (e) { out.kimari.soraWake = '見直せない'; }
  return { kara, ima: toki(), kazu: out };
}
function kazoeMd(k, dai) {
  const L = ['# ' + dai, '', '- 数えた刻：' + k.ima + '（入れた刻 ' + k.kara + ' から）', '- 数えた台本：`~/.claude/itsutsu/itsutsu.js kazoe`（紙 2012）', '',
    '| 五つ | 知らせ | うち空振り | 見た回（知らせ無し） | 落ちた | 空振りの見方 |', '|---|---|---|---|---|---|'];
  for (const s of SHU) { const x = k.kazu[s]; L.push(`| ${SHU_JP[s]} | ${x.shirase} | ${x.sora} | ${x.mita - x.ochita} | ${x.ochita} | ${x.soraWake} |`); }
  return L.join('\n') + '\n';
}

// ---------------- 上げる（koushu-state の枝 nidaime） ----------------
function put(file, dest, msg) {
  const text = fs.readFileSync(file);
  const fake = process.env.ITSUTSU_FAKE_PUT;
  if (fake) { const p = path.join(fake, dest); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); return { ok: true, fake: true }; }
  const repo = 'kfsr148-art/koushu-state', br = 'nidaime';
  const g = a => cp.spawnSync('gh', a, { encoding: 'utf8', windowsHide: true, timeout: 30000 });
  const s = g(['api', 'repos/' + repo + '/contents/' + dest + '?ref=' + br, '--jq', '.sha']);
  const body = { message: msg || ('itsutsu ' + dest), branch: br, content: text.toString('base64') };
  if (s.status === 0 && s.stdout.trim()) body.sha = s.stdout.trim();
  const tmp = path.join(DIR, 'put-' + process.pid + '.json'); fs.writeFileSync(tmp, JSON.stringify(body));
  let r; try { r = g(['api', '-X', 'PUT', 'repos/' + repo + '/contents/' + dest, '--input', tmp]); } finally { try { fs.unlinkSync(tmp); } catch (e) { } }
  return { ok: r.status === 0, err: r.status === 0 ? '' : mask(String(r.stderr || '').slice(0, 200)) };
}

// ---------------- iki（一回） ----------------
async function iki(o = {}) {
  fs.mkdirSync(DIR, { recursive: true });
  try { fs.writeFileSync(path.join(DIR, 'yobareta.txt'), toki() + '\n'); } catch (e) { }   // 呼ばれた刻（nidaime-iki.ps1 から起きたかを見るため・上書き）
  const hazusu = jouToru(path.join(DIR, 'iki.lock'));
  if (!hazusu) return { skip: 'jou' };
  try {
    const jf = path.join(DIR, 'jotai.json');
    const jotai = yomuJson(jf, { v: 1 });
    if (!o.force && jotai.at && Date.now() - jotai.at < FLOOR_MS) return { skip: 'mada' };
    const b = basho(), kekka = {}, t0 = Date.now();
    const hito = async (na, f) => { const t = Date.now(); try { kekka[na] = await f(); } catch (e) { kekka[na] = { ochita: mask(e.message).slice(0, 120) }; kiroku(na, 'ochita', '-', e.message); } kekka[na].ms = Date.now() - t; };
    await hito('wa', () => miWa(b));
    await hito('karamawari', () => miKara(b));
    await hito('saikaku', () => miSaikaku(b, jotai, o.force));
    await hito('nokori', () => miNokori(b));
    jotai.at = Date.now(); jotai.ms = Date.now() - t0;
    oku(jf, JSON.stringify(jotai));
    // iki.json の itsutsu（nidaime-iki.ps1 が載せる）：入れてからの知らせの数と、終わりの五つの知らせ
    const k = await kazoe({ minaoshi: false });
    const ks = yomuKiroku().filter(x => x.koto === 'shirase');
    const sheet = { v: 1, at: toki(), ms: jotai.ms, kazu: {}, shirase: ks.slice(-5).map(x => (x.at.slice(5, 16).replace('T', ' ') + ' ' + x.shu + ' ' + x.ji).slice(0, 140)) };
    for (const s of SHU) sheet.kazu[s] = k.kazu[s].shirase;
    oku(path.join(DIR, 'itsutsu-iki.json'), JSON.stringify(sheet) + '\n');
    // 入れて 30 分を過ぎた最初の一回で、知らせの数と空振りの数を数えて kekka/ に上げる（上げられたら二度は上げない）
    const ireta = yomuJson(path.join(DIR, 'ireta.json'), null);
    const okutta = path.join(DIR, '30fun-okutta.txt');
    if (ireta && ireta.at && !ireta.modoshita && Date.now() - Date.parse(ireta.at) >= 30 * 60000 && !fs.existsSync(okutta)) {
      const md = path.join(DIR, '30fun.md');
      fs.writeFileSync(md, kazoeMd(await kazoe({}), '紙 2012：五つを入れて 30 分目の知らせと空振り（二代目）'));
      const dest = 'kekka/itsutsu-2012-30fun-' + toki().replace(/[-:]/g, '').replace('T', '-').slice(0, 13) + '.md';
      const r = put(md, dest, 'itsutsu 30fun');
      kiroku('ireru', r.ok ? 'okutta' : 'ochita', '30fun', dest + (r.err ? ' ' + r.err : ''));
      if (r.ok) fs.writeFileSync(okutta, dest + '\n');
    }
    return { kekka, ms: jotai.ms };
  } finally { hazusu(); }
}

module.exports = { maeTe, tomari, iki, kazoe, kazoeMd, put, mitai, basho, kiroku, yomuKiroku, DIR, KATA };

if (require.main === module) {
  const a = process.argv.slice(2);
  (async () => {
    if (a[0] === 'iki') { const r = await iki({ force: a.includes('--force') }); if (a.includes('--json')) process.stdout.write(JSON.stringify(r) + '\n'); }
    else if (a[0] === 'kazoe') { const k = await kazoe({ minaoshi: !a.includes('--minaoshi-nashi') }); process.stdout.write(a.includes('--md') ? kazoeMd(k, '紙 2012：五つの知らせと空振り') : JSON.stringify(k) + '\n'); }
    else if (a[0] === 'put' && a[1] && a[2]) { const r = put(a[1], a[2], a[3]); process.stdout.write(JSON.stringify(r) + '\n'); if (!r.ok) process.exitCode = 1; }
    else { process.stderr.write('使い方：node itsutsu.js iki [--force] | kazoe [--md] | put <ファイル> <倉の道>\n'); process.exitCode = 2; }
  })().catch(e => { try { kiroku('iki', 'ochita', '-', e.message); } catch (e2) { } process.exitCode = 3; });
}
