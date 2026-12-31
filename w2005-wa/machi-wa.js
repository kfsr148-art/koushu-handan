#!/usr/bin/env node
// machi-wa.js（紙 2005）：お互いに待ち合って動けない「待ちの輪」と、同じ手の「空回り」を、すぐ見つけて一行で知らせる。
//   知らせるだけ。札・紙・印・列には何も書かない（読むだけ）。黙っているだけの物（生きている刻が古いだけ）は止まりと数えない。
//   推して作った線は使わない。下の「書かれた線」だけで待ちの図を作る。
//
// 書かれた線（誰が誰を待つかが字で残っている所・紙 2005 する事 1）
//   ア 紙の「- 続：N」 ……… 返りの無い紙 P が、終わっていない番号 N の紙を待つ（P → N）。終わり＝kekka の終わりが MARK: OWARI
//                         （TOCHUU の返り X は X-tsuzuki-* の返りが OWARI なら終わり＝kami-matsu.js と同じ読み）。
//   イ 紙の「- 触：道」 ……… 返りが無く、まだ取られていない紙 P が、道 M を書いている。M の印（narabi/kami-matsu/michi/<指>.json）が
//                         生きていて持ち主が別の紙 Q なら P → Q（P が取られていない訳が M の印そのもの）。
//   ウ 書き物の札の待ち …… narabi/machi/<名>.json に待つ側が自分で書いた一行 { v:1, dai, waku, on:{ fuda:[道…] } | { waku:[N…] }, at, kire?, owari? }。
//                         fuda の道は narabi/kakari.json の生きた札（by・waku・until）の持ち主へ線を引く。owari が付いた物・at+kire を過ぎた物は数えない。
//                         （今は書く所がまだ無い。kakari.js fuda-matsu が待つ間にこの一行を書き、取れたら owari を付ける形を、三つそろえた貼る一行で入れる）
//   書かれていない所（線にしない）：作業場の錠（<Base>\<n>.tsukau は持ち主の pid だけで、待つ側は次の作業場を見に行く＝待たない）・
//     押しの錠（名前つきの Mutex Local\ClaudeGitPushGate・持ち主も待つ側もどこにも書かれない）・kakari.js fuda-matsu（待っている事を書かない）。
//
// 使い方
//   node machi-wa.js wa [--store <置き場の道> | --git <倉> [--ref origin/nidaime]] [--now <秒>] [--jou <覚えのファイル>] [--deru <出し物>] [--json]
//     … 輪を一行ずつ出す。--jou があれば前に知らせた輪は二度鳴らさない（消えた輪は覚えから外す）。
//       --deru は kami-matsu.js の出し物（nidaime-kami-matsu.json）と同じ形 { "wa:<鍵>": {why:'wa', n, at, wa:[…]} } で足す（今の知らせの道＝iki.json の kami_matsu）。
//   node machi-wa.js karamawari <jsonl か その入った dir …> [--risuto <一行一つの道のファイル>] [--n 3] [--sec 300] [--kata 4] [--json] [--naiyou-nashi]
//     … 同じ手（道具の名＋入れた字＋返った字）が n 回以上続けて繰り返し、一回りが sec 秒以内の所を出す。
//       --naiyou-nashi は返った字を見ない比べ（合わせ直しの比べ用）。
//   終わりの数：0＝読めた（輪・空回りが在っても 0）／2＝読めない
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');

// ---- 引数 ----
function args(a) {
  const o = { _: [] };
  for (let i = 0; i < a.length; i++) {
    const s = a[i];
    if (s.startsWith('--')) { const k = s.slice(2); const v = a[i + 1]; if (k === 'json' || k === 'naiyou-nashi' || v === undefined || v.startsWith('--')) o[k] = true; else { o[k] = v; i++; } }
    else o._.push(s);
  }
  return o;
}

// ---- 置き場（読むだけ） ----
function dirStore(root) {
  return {
    list(dir) { try { return fs.readdirSync(path.join(root, dir)).filter(n => !/\.(lock|tmp)$/.test(n)).sort(); } catch (e) { return []; } },
    get(p) { try { return fs.readFileSync(path.join(root, p), 'utf8'); } catch (e) { return null; } },
  };
}
// 倉の ref を git ls-tree と cat-file --batch で一度に読む（fetch はしない・呼ぶ側が先に取る）
function gitStore(repo, ref) {
  const ls = cp.spawnSync('git', ['-C', repo, 'ls-tree', '-r', ref, '--', 'shigoto', 'kekka', 'narabi'], { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true });
  if (ls.status !== 0) throw new Error('git ls-tree 落ちた');
  const blob = {}, dirs = {};
  for (const line of ls.stdout.split('\n')) {
    const m = /^[0-9]+ blob ([0-9a-f]+)\t(.+)$/.exec(line); if (!m) continue;
    blob[m[2]] = m[1]; const d = path.posix.dirname(m[2]); (dirs[d] = dirs[d] || []).push(path.posix.basename(m[2]));
  }
  const ids = [...new Set(Object.values(blob))];
  const cat = cp.spawnSync('git', ['-C', repo, 'cat-file', '--batch'], { input: ids.join('\n') + '\n', maxBuffer: 1 << 30, windowsHide: true });
  if (cat.status !== 0) throw new Error('git cat-file 落ちた');
  const buf = cat.stdout, text = {}; let pos = 0;
  while (pos < buf.length) {
    const nl = buf.indexOf(10, pos); if (nl < 0) break;
    const head = buf.slice(pos, nl).toString('utf8').split(' ');
    if (head[1] === 'missing') { pos = nl + 1; continue; }
    const size = Number(head[2]); text[head[0]] = buf.slice(nl + 1, nl + 1 + size).toString('utf8'); pos = nl + 1 + size + 1;
  }
  return { list: dir => (dirs[dir] || []).slice().sort(), get: p => (blob[p] && text[blob[p]] !== undefined ? text[blob[p]] : null) };
}

// ---- 紙の頭（kami-matsu.js と同じ読み・こちらの字で書き直した） ----
function atama(t) {
  const o = { sawari: [], tsuzuki: [] };
  for (const raw of String(t || '').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const m = /^\s*-\s*(触|続)\s*[：:]\s*(.*)$/.exec(raw); if (!m) continue;
    for (let v of m[2].split(/[,、，]/)) {
      v = v.trim().replace(/^`+|`+$/g, '').trim(); if (!v) continue;
      if (m[1] === '触') { const k = michiSoroe(v); if (k && !o.sawari.includes(k)) o.sawari.push(k); }
      else { const n = (/^w?0*([0-9]+)$/i.exec(v) || [])[1]; if (n && !o.tsuzuki.includes(n)) o.tsuzuki.push(n); }
    }
  }
  return o;
}
const michiSoroe = v => String(v).replace(/\\/g, '/').replace(/^(\.\/|~\/)+/, '').replace(/\/+$/, '').replace(/\/{2,}/g, '/').toLowerCase();
const michiFile = m => 'narabi/kami-matsu/michi/' + crypto.createHash('sha1').update(m).digest('hex').slice(0, 20) + '.json';
const bangou = name => { const m = /^w?0*([0-9]+)-/i.exec(String(name)); return m ? m[1] : ''; };
const fudaSoroe = p => String(p).replace(/\\/g, '/').replace(/^\.\//, '');
const json = t => { try { return t == null ? null : JSON.parse(String(t).replace(/^\uFEFF/, '')); } catch (e) { return undefined; } };
const owariKa = t => (String(t || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).pop() || '') === 'MARK: OWARI';

// ---- 待ちの図 ----
function zu(st, now) {
  const shigoto = st.list('shigoto').filter(n => /\.md$/i.test(n)), kekka = new Set(st.list('kekka'));
  const yomenai = [];
  const kekkaOwari = {}; for (const k of kekka) kekkaOwari[k] = owariKa(st.get('kekka/' + k));
  const base = k => k.replace(/\.md$/i, '');
  // 番号が終わったか：その番号の紙が全部返り、どの返りも OWARI か、TOCHUU なら続きの返りが OWARI
  const owattaBan = {};
  const banOwari = N => {
    if (N in owattaBan) return owattaBan[N];
    const sg = shigoto.filter(s => bangou(s) === N), kk = [...kekka].filter(k => bangou(k) === N);
    let r;
    if (!sg.length && !kk.length) r = null;   // 無い番号：待つ相手がいない（kami-matsu が nai で知らせる）
    else if (sg.some(s => !kekka.has(s))) r = false;
    else r = kk.every(k => kekkaOwari[k] || kk.some(o => o !== k && o.startsWith(base(k) + '-tsuzuki-') && kekkaOwari[o]));
    owattaBan[N] = r; return r;
  };
  // 誰がどの台で動いているか（書かれた物だけ）
  const dai = {}, ugoku = new Set();
  const narabi = json(st.get('narabi/narabi.json'));
  if (narabi === undefined) yomenai.push('narabi/narabi.json');
  for (const x of (narabi && narabi.items) || []) if (x.taken && !x.sumi) { ugoku.add(String(x.waku)); dai[String(x.waku)] = x.taken.by; }
  for (const f of st.list('narabi/kami-in')) {
    const j = json(st.get('narabi/kami-in/' + f)); if (j === undefined) { yomenai.push('narabi/kami-in/' + f); continue; }
    if (!j || j.free) continue; const N = bangou(j.kami); if (!N) continue;
    if (Number(j.at) + (Number(j.kire) || 5400) > now) { ugoku.add(N); dai[N] = j.dai; }
  }
  const sen = [];   // { kara, e, why, michi? }
  const ataSen = (kara, e, why, extra) => { if (kara && e) sen.push(Object.assign({ kara, e, why }, extra || {})); };
  // ア 続・イ 触
  for (const s of shigoto) {
    if (kekka.has(s)) continue;   // 返りの在る紙は待っていない
    const P = bangou(s); if (!P) continue;
    const h = atama(st.get('shigoto/' + s));
    for (const N of h.tsuzuki) if (banOwari(N) === false || N === P) ataSen(P, N, '続');
    if (ugoku.has(P)) continue;   // 取られて動いている紙は触で待っていない
    for (const M of h.sawari) {
      const j = json(st.get(michiFile(M))); if (j === undefined) { yomenai.push(michiFile(M)); continue; }
      if (!j || j.free || !(Number(j.at) + (Number(j.kire) || 5400) > now)) continue;
      const Q = bangou(j.kami); if (!Q || j.kami === s) continue;
      if (!dai[Q] && j.dai) dai[Q] = j.dai;
      ataSen(P, Q, '触', { michi: M });
    }
  }
  // ウ 書き物の札の待ち（待つ側が書いた一行）
  const kk = json(st.get('narabi/kakari.json')); if (kk === undefined) yomenai.push('narabi/kakari.json');
  const fudaOf = p => { const h = kk && kk.files && kk.files[fudaSoroe(p)]; return h && Number(h.until) > now ? h : null; };
  for (const f of st.list('narabi/machi')) {
    const j = json(st.get('narabi/machi/' + f)); if (j === undefined) { yomenai.push('narabi/machi/' + f); continue; }
    if (!j || j.owari || !(Number(j.at) + (Number(j.kire) || 2400) > now)) continue;
    const P = String(j.waku || ''); if (!P) continue; if (j.dai) dai[P] = j.dai;
    const on = j.on || {};
    for (const p of on.fuda || []) { const h = fudaOf(p); if (h && String(h.waku) !== P) { if (!dai[String(h.waku)]) dai[String(h.waku)] = h.by; ataSen(P, String(h.waku), '札', { michi: fudaSoroe(p) }); } }
    for (const N of on.waku || []) ataSen(P, String(N), '札');
  }
  return { sen, dai, yomenai };
}

// ---- 輪（強く繋がった組＝Tarjan） ----
function wa(sen) {
  const g = {}; for (const s of sen) { (g[s.kara] = g[s.kara] || new Set()).add(s.e); g[s.e] = g[s.e] || new Set(); }
  let idx = 0; const ix = {}, low = {}, on = new Set(), stack = [], kumi = [];
  const tsuyoku = v => {
    ix[v] = low[v] = idx++; stack.push(v); on.add(v);
    for (const w of g[v]) { if (!(w in ix)) { tsuyoku(w); low[v] = Math.min(low[v], low[w]); } else if (on.has(w)) low[v] = Math.min(low[v], ix[w]); }
    if (low[v] === ix[v]) { const c = []; let w; do { w = stack.pop(); on.delete(w); c.push(w); } while (w !== v); kumi.push(c); }
  };
  for (const v of Object.keys(g).sort()) if (!(v in ix)) tsuyoku(v);
  const out = [];
  for (const c of kumi) {
    if (c.length < 2 && !g[c[0]].has(c[0])) continue;
    const mem = new Set(c), start = c.slice().sort((a, b) => Number(a) - Number(b))[0];
    // 一つの輪の道（start から start へ・組の中だけ・幅で探す）
    const prev = {}, q = [start]; let hit = null;
    if (g[start].has(start)) hit = [start, start];
    while (!hit && q.length) { const v = q.shift(); for (const w of [...g[v]].sort()) { if (!mem.has(w)) continue; if (w === start) { const r = [v]; let u = v; while (u !== start) { u = prev[u]; r.unshift(u); } hit = r.concat([start]); break; } if (!(w in prev) && w !== start) { prev[w] = v; q.push(w); } } }
    const why = [...new Set(sen.filter(s => mem.has(s.kara) && mem.has(s.e)).map(s => s.why))];
    out.push({ kagi: c.slice().sort((a, b) => Number(a) - Number(b)).join('-'), michi: hit, nin: c.length, why });
  }
  return out.sort((a, b) => (a.kagi < b.kagi ? -1 : 1));
}
const daiNa = d => (d === 'ichidai' ? '一代目' : d === 'nidaime' ? '二代目' : '列');
const ichigyou = (w, dai) => '待ちの輪（' + w.nin + '）：' + w.michi.map((v, i) => 'w' + v + (i < w.michi.length - 1 ? '〔' + daiNa(dai[v]) + '〕' : '')).join(' → ') + '（' + w.why.join('・') + '）';

function waMiru(st, o) {
  const now = Number(o.now) || Math.floor(Date.now() / 1000);
  const z = zu(st, now), ws = wa(z.sen);
  let jou = { v: 1, wa: {} };
  if (o.jou) { const j = json(fs.existsSync(o.jou) ? fs.readFileSync(o.jou, 'utf8') : null); if (j && j.wa) jou = j; }
  const atarashii = ws.filter(w => !jou.wa[w.kagi]);
  const nokori = {}; for (const w of ws) nokori[w.kagi] = jou.wa[w.kagi] || { at: now };
  if (o.jou) kakiOki(o.jou, { v: 1, wa: nokori });
  if (o.deru) {
    const d = json(fs.existsSync(o.deru) ? fs.readFileSync(o.deru, 'utf8') : null); const dd = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
    for (const k of Object.keys(dd)) if (k.startsWith('wa:') && !nokori[k.slice(3)]) delete dd[k];
    for (const w of atarashii) dd['wa:' + w.kagi] = { why: 'wa', n: w.kagi.replace(/-/g, ','), at: now, wa: w.michi, machi: 'machi-wa' };
    kakiOki(o.deru, dd);
  }
  return { now, sen: z.sen.length, wa: ws.map(w => Object.assign({ gyou: ichigyou(w, z.dai) }, w)), atarashii: atarashii.map(w => w.kagi), yomenai: z.yomenai };
}
function kakiOki(f, o) { const t = f + '.' + process.pid + '.tmp'; fs.writeFileSync(t, JSON.stringify(o) + '\n'); fs.renameSync(t, f); }

// ---- 空回り ----
const hash = s => crypto.createHash('sha1').update(String(s)).digest('hex').slice(0, 16);
const resultJi = c => (typeof c === 'string' ? c : Array.isArray(c) ? c.map(x => (x && x.type === 'text' ? x.text : x && x.type ? '[' + x.type + ']' : '')).join('\n') : JSON.stringify(c));
function te(file, naiyouNashi) {
  const steps = [], byId = {};
  const text = fs.readFileSync(file, 'utf8');
  for (const line of text.split('\n')) {
    if (!line || (line.indexOf('"tool_use"') < 0 && line.indexOf('"tool_result"') < 0)) continue;
    let j; try { j = JSON.parse(line); } catch (e) { continue; }
    const c = j.message && Array.isArray(j.message.content) ? j.message.content : [];
    const t = Date.parse(j.timestamp) / 1000;
    for (const x of c) {
      if (x.type === 'tool_use') { const s = { t, name: x.name, in: hash(JSON.stringify(x.input)), out: '' }; byId[x.id] = s; steps.push(s); }
      else if (x.type === 'tool_result' && byId[x.tool_use_id]) byId[x.tool_use_id].out = hash((x.is_error ? 'E:' : '') + resultJi(x.content));
    }
  }
  return steps.map(s => ({ t: s.t, sig: s.name + '|' + s.in + (naiyouNashi ? '' : '|' + s.out), name: s.name }));
}
function karamawari(steps, n, sec, kata) {
  const hits = [];
  let i = 0;
  while (i < steps.length) {
    let got = null;
    for (let p = 1; p <= kata && !got; p++) {
      let k = 1;
      while (i + (k + 1) * p <= steps.length) {
        let same = true; for (let j = 0; j < p; j++) if (steps[i + k * p + j].sig !== steps[i + j].sig) { same = false; break; }
        if (!same) break; k++;
      }
      if (k < n) continue;
      // 一回り＝次の回りの頭までの秒（終わりの回りは自分の頭から尻まで）。どれも sec 以内
      let ok = true, maxR = 0;
      for (let r = 0; r < k; r++) {
        const a = steps[i + r * p].t, b = r < k - 1 ? steps[i + (r + 1) * p].t : steps[i + r * p + p - 1].t;
        const d = b - a; if (!(d <= sec)) { ok = false; break; } maxR = Math.max(maxR, d);
      }
      if (ok) got = { at: i, kata: p, kai: k, ichimawari: Math.round(maxR), te: steps.slice(i, i + p).map(s => s.name) };
    }
    if (got) { hits.push(got); i += got.kata * got.kai; } else i++;
  }
  return hits;
}
function jsonlOf(ps) {
  const o = [];
  for (const p of ps) { let s; try { s = fs.statSync(p); } catch (e) { continue; } if (s.isDirectory()) { for (const n of fs.readdirSync(p)) { const q = path.join(p, n); if (n.endsWith('.jsonl')) o.push(q); else { try { if (fs.statSync(q).isDirectory()) o.push(...jsonlOf([q])); } catch (e) { } } } } else o.push(p); }
  return o;
}

module.exports = { dirStore, gitStore, atama, zu, wa, waMiru, te, karamawari, michiFile, ichigyou };

if (require.main === module) {
  const o = args(process.argv.slice(2));
  try {
    if (o._[0] === 'wa') {
      const st = o.store ? dirStore(o.store) : gitStore(o.git || '.', o.ref || 'origin/nidaime');
      const r = waMiru(st, o);
      if (o.json) process.stdout.write(JSON.stringify(r) + '\n');
      else { for (const w of r.wa) process.stdout.write((r.atarashii.includes(w.kagi) ? '' : '（知らせ済み）') + w.gyou + '\n'); if (!r.wa.length) process.stdout.write('待ちの輪 0（線 ' + r.sen + '）\n'); }
    } else if (o._[0] === 'karamawari') {
      const n = Number(o.n) || 3, sec = Number(o.sec) || 300, kata = Number(o.kata) || 4;
      const ps = o._.slice(1).concat(o.risuto ? fs.readFileSync(o.risuto, 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean) : []);
      const files = jsonlOf(ps); let all = [], steps = 0;
      const t0 = Date.now(), osoi = [];
      for (const f of files) { const t1 = Date.now(); const s = te(f, !!o['naiyou-nashi']); steps += s.length; for (const h of karamawari(s, n, sec, kata)) all.push(Object.assign({ file: path.basename(f) }, h)); const ms = Date.now() - t1; if (ms > 500) osoi.push({ file: path.basename(f), ms, te: s.length }); }
      if (o.json) process.stdout.write(JSON.stringify({ files: files.length, steps, ms: Date.now() - t0, osoi, hits: all }) + '\n');
      else { for (const h of all) process.stdout.write('空回り：' + h.te.join('→') + ' を ' + h.kai + ' 回（一回り ' + h.ichimawari + ' 秒）\n'); process.stdout.write('空回り ' + all.length + '（記録 ' + files.length + '・手 ' + steps + '）\n'); }
    } else { process.stderr.write('使い方：node machi-wa.js wa|karamawari …\n'); process.exitCode = 2; }
  } catch (e) { process.stderr.write('読めない：' + e.message + '\n'); process.exitCode = 2; }
}
