#!/usr/bin/env node
// 紙 2016（w2016-atari）：確かめの当たりを紙の種ごとに数える。読むだけ（書くのは --tasu の表一つだけ）。
//
// 使い方：
//   node atari.js [--kiroku <置き場>] [--jobs <紙の場>] [--kekka <返りの場>] [--json]
//        数える：<置き場>/kensan.jsonl の行ごとに、紙の種（読むだけ・台本を作る・まとめて入れる・調べる・分からない）を
//        <紙の場>/<名>/prompt.txt の紙の頭から決め、合う・合わない・形が無い・走らせない を種ごとに数える。
//   node atari.js --wake --dir <clone> [--kensan <kensan.js>]
//        合わない一件ずつ、返りの「確かめ」を今の <clone> で kensan.js の judge で走らせ直し、
//        古い手元（今は合う）・確かめの形の間違い（出た字の中に出るはずの値がそのまま在るが kensan の照らし方では合わない）・
//        紙の言い過ぎ（今も合わず、出た字にも無い）に分ける。
//   node atari.js --tasu <表.tsv>
//        日ごとの表に、まだ無い日（今日より前の日だけ・その日は締まっている）の行を種ごとに足す。
//        今の表＋足す行を写しに書いて名を替える（何人同時でも同じ中身になる・前の行は書き直さない）。
//   node atari.js --nanoka <表.tsv> [--made YYYY-MM-DD]
//        <made>（既定は昨日）までの 7 日と、その前の 7 日の、種ごとの合わない割合を並べる。
//
// 種の決め方（紙の一行目の題と「- 動：」の行だけを見る・上から順に当てる）：
//   読むだけ     題か動の行に「読むだけ」
//   調べる       題に「調べ」
//   まとめて入れる 題に「入れ」「貼る」「置いて」「片付け」
//   台本を作る   ほか（紙は在る）
//   分からない   紙が見つからない
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');

const HOME = os.homedir();
const KEKKA = ['合う', '合わない', '形が無い', '走らせない'];
const SHU = ['読むだけ', '台本を作る', 'まとめて入れる', '調べる', '分からない'];
const pad = n => String(n).padStart(2, '0');
const hiOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

// jsonl を読む。終わりに改行の無い行は書きかけ（数えない・壊れたにも数えない）。改行で閉じた行が読めなければ壊れた行。
function yomu(jl) {
  let t = ''; try { t = fs.readFileSync(jl, 'utf8'); } catch { return { rows: [], kowareta: 0, kakikake: 0 }; }
  const parts = t.split('\n'); const last = parts.pop();
  const rows = []; let kowareta = 0;
  for (const l of parts) {
    if (!l.trim()) continue;
    let r; try { r = JSON.parse(l); } catch { kowareta++; continue; }
    if (!r || !r.hi || !KEKKA.includes(r.kekka)) { kowareta++; continue; }
    rows.push(r);
  }
  return { rows, kowareta, kakikake: last && last.trim() ? 1 : 0 };
}

function kamiOf(jobs, na) {
  const base = String(na || '').replace(/\.md$/, '');
  if (!base || /[\\/]|\.\./.test(base)) return null;
  try {
    const t = fs.readFileSync(path.join(jobs, base, 'prompt.txt'), 'utf8');
    const i = t.indexOf('----- paper -----');
    return i >= 0 ? t.slice(i + 17) : t;
  } catch { return null; }
}
function shuOf(kami) {
  if (kami == null) return '分からない';
  const lines = kami.split(/\r?\n/);
  const dai = lines.find(l => /^#\s/.test(l)) || '';
  const dou = lines.find(l => /^-\s*動[：:]/.test(l)) || '';
  if (/読むだけ/.test(dai) || /読むだけ/.test(dou)) return '読むだけ';
  if (/調べ/.test(dai)) return '調べる';
  if (/入れ|貼る|置いて|片付け/.test(dai)) return 'まとめて入れる';
  return '台本を作る';
}
function kaeriOf(jobs, kekka, na) {
  const base = String(na || '').replace(/\.md$/, '');
  if (!base || /[\\/]|\.\./.test(base)) return null;
  for (const f of [path.join(jobs, base, 'out.txt'), kekka ? path.join(kekka, base + '.md') : null]) {
    if (!f) continue;
    try { return fs.readFileSync(f, 'utf8'); } catch { }
  }
  return null;
}

function hako() { const o = {}; for (const k of KEKKA) o[k] = 0; o.kei = 0; return o; }
function kazoe(opt) {
  const { rows, kowareta, kakikake } = yomu(path.join(opt.kiroku, 'kensan.jsonl'));
  const shuCache = {};
  const zen = {}, hi = {};
  for (const r of rows) {
    const s = shuCache[r.na] || (shuCache[r.na] = shuOf(kamiOf(opt.jobs, r.na)));
    r.shu = s;
    (zen[s] || (zen[s] = hako()))[r.kekka]++; zen[s].kei++;
    const h = hi[r.hi] || (hi[r.hi] = {});
    (h[s] || (h[s] = hako()))[r.kekka]++; h[s].kei++;
  }
  return { gyou: rows.length, kowareta, kakikake, zen, hi, rows };
}

// 合わないを一件ずつ分ける
function wake(rows, opt) {
  const ks = require(path.resolve(opt.kensan));
  const out = [];
  for (const r of rows.filter(x => x.kekka === '合わない')) {
    const t = kaeriOf(opt.jobs, opt.kekka, r.na);
    if (t == null) { out.push({ na: r.na, shu: r.shu, wake: '分からない', why: '返りが見つからない' }); continue; }
    const res = ks.judge(t, opt.dir);
    let w, why;
    if (res.kekka === '合う') { w = '古い手元'; why = '今の手元で走らせ直すと合う（' + res.why + '）'; }
    else {
      const ex = ks.extract(t); const want = (ex.want || '').trim();
      const a = ks.allowed(ex.cmd || '');
      let got = '';
      if (a[0]) {
        const cp = require('child_process');
        const p = cp.spawnSync(a[2], a[3], { cwd: opt.dir, shell: false, timeout: 20000, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024, env: Object.assign({}, process.env, { GIT_PAGER: 'cat', PAGER: 'cat', GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' }) });
        got = (p.stdout || '').trim();
      }
      const lines = got ? got.split(/\r?\n/).map(s => s.trim()).filter(Boolean) : [];
      const katachi = /^\d+$/.test(want)
        ? lines.some(l => l.split(':').pop() === want)          // git grep -c <rev> -- <道> は「rev:道:数」と出る
        : (want && got.includes(want.replace(/\s+/g, ' ')));
      if (katachi) { w = '確かめの形の間違い'; why = '出た字「' + lines.slice(0, 2).join(' / ').slice(0, 120) + '」に ' + want + ' が在るが、kensan の照らし方（' + res.why + '）では合わない'; }
      else { w = '紙の言い過ぎ'; why = '今も合わない（' + res.why + '）・出た字「' + lines.slice(0, 2).join(' / ').slice(0, 120) + '」'; }
    }
    out.push({ na: r.na, shu: r.shu, hi: r.hi, toki: r.toki, wake: w, why, cmd: res.cmd, want: res.want });
  }
  return out;
}

// 日ごとの表（tsv）：hi shu 合う 合わない 形が無い 走らせない 計
const HEAD = 'hi\tshu\tau\tawanai\tkatanashi\thashiranai\tkei';
function hyouYomu(f) {
  let t = ''; try { t = fs.readFileSync(f, 'utf8'); } catch { return { lines: [], hi: new Set() }; }
  const lines = t.split(/\r?\n/).filter(l => l.trim() && l !== HEAD);
  return { lines, hi: new Set(lines.map(l => l.split('\t')[0])) };
}
function tasu(hyou, opt, kyou) {
  kyou = kyou || hiOf(new Date());
  const h = hyouYomu(hyou);
  // 足す日が無ければ紙は読まない（記録のたびに呼ばれるので軽く）
  if (!yomu(path.join(opt.kiroku, 'kensan.jsonl')).rows.some(r => r.hi < kyou && !h.hi.has(r.hi))) return 0;
  const k = kazoe(opt);
  const add = [];
  for (const d of Object.keys(k.hi).sort()) {
    if (d >= kyou || h.hi.has(d)) continue;
    for (const s of SHU) { const b = k.hi[d][s]; if (b) add.push([d, s, b['合う'], b['合わない'], b['形が無い'], b['走らせない'], b.kei].join('\t')); }
  }
  if (!add.length) return 0;
  const tmp = hyou + '.' + process.pid + '.' + Date.now() + '.kaki';
  fs.mkdirSync(path.dirname(path.resolve(hyou)), { recursive: true });
  fs.writeFileSync(tmp, [HEAD].concat(h.lines, add).join('\n') + '\n', 'utf8');
  fs.renameSync(tmp, hyou);
  return add.length;
}
function nanoka(hyou, made) {
  const { lines } = hyouYomu(hyou);
  const d0 = made ? new Date(made + 'T12:00:00') : new Date(Date.now() - 864e5);
  const back = n => hiOf(new Date(d0.getTime() - n * 864e5));
  const ato = [back(6), back(0)], mae = [back(13), back(7)];
  const sum = (lo, hi) => { const o = {}; for (const l of lines) { const c = l.split('\t'); if (c[0] < lo || c[0] > hi) continue; const b = o[c[1]] || (o[c[1]] = { awanai: 0, kei: 0 }); b.awanai += +c[3]; b.kei += +c[6]; } return o; };
  const A = sum(...ato), M = sum(...mae);
  return SHU.filter(s => A[s] || M[s]).map(s => {
    const r = b => b && b.kei ? b.awanai / b.kei : null;
    const ra = r(A[s]), rm = r(M[s]);
    return { shu: s, mae: M[s] || { awanai: 0, kei: 0 }, ato: A[s] || { awanai: 0, kei: 0 }, hetta: ra == null || rm == null ? '比べられない' : ra < rm ? '減った' : ra > rm ? '増えた' : '同じ' };
  });
}

function hyouMd(k) {
  const L = ['| 種 | 合う | 合わない | 形が無い | 走らせない | 計 | 合わない割合 |', '|---|---|---|---|---|---|---|'];
  const all = hako();
  for (const s of SHU) {
    const b = k.zen[s]; if (!b) continue;
    for (const x of KEKKA.concat('kei')) all[x] += b[x];
    L.push(`| ${s} | ${b['合う']} | ${b['合わない']} | ${b['形が無い']} | ${b['走らせない']} | ${b.kei} | ${Math.round(100 * b['合わない'] / b.kei)}% |`);
  }
  L.push(`| 計 | ${all['合う']} | ${all['合わない']} | ${all['形が無い']} | ${all['走らせない']} | ${all.kei} | ${all.kei ? Math.round(100 * all['合わない'] / all.kei) : 0}% |`);
  return L.join('\n');
}

if (require.main === module) {
  const a = process.argv.slice(2);
  const opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const o = {
    kiroku: opt('--kiroku') || path.join(HOME, '.claude', 'iki'),
    jobs: opt('--jobs') || path.join(HOME, '.claude', 'nidaime-jobs'),
    kekka: opt('--kekka'),
    dir: opt('--dir') || process.cwd(),
    kensan: opt('--kensan') || path.join(HOME, '.claude', 'kensan.js'),
  };
  const t0 = Date.now();
  if (opt('--tasu')) { const n = tasu(opt('--tasu'), o, opt('--kyou')); console.log('足した行 ' + n); process.exit(0); }
  if (opt('--nanoka')) { console.log(JSON.stringify(nanoka(opt('--nanoka'), opt('--made')), null, 1)); process.exit(0); }
  const k = kazoe(o);
  const res = { gyou: k.gyou, kowareta: k.kowareta, kakikake: k.kakikake, zen: k.zen, hi: k.hi };
  if (a.includes('--wake')) res.wake = wake(k.rows, o);
  res.byou = (Date.now() - t0) / 1000;
  if (a.includes('--json')) { console.log(JSON.stringify(res)); process.exit(0); }
  console.log(`行 ${k.gyou}・壊れた行 ${k.kowareta}・書きかけ ${k.kakikake}・${res.byou} 秒`);
  console.log(hyouMd(k));
  if (res.wake) for (const w of res.wake) console.log(`- ${w.na}（${w.shu}）：${w.wake}｜${w.why}`);
}
module.exports = { yomu, shuOf, kamiOf, kazoe, wake, tasu, nanoka, hyouMd, SHU, KEKKA };
