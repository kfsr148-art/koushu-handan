// jou.js — 枠 1168（12-29 センコ）：同じ過ちを止める錠の「数の置き場」。一代目と二代目で同じ一本（~/.claude/jou.js）。
//   錠：a＝ア（押した commit が main に無ければ済みにしない・kakari.js）／u＝ウ（24時間に三回落ちた種類は訳が無いと走らせない・kumo-set.ps1）／
//       e＝エ（改行の形だけ変わったファイルは commit させない・.githooks/pre-commit）／o＝オ（検査を飛ばす・hooksPath・force・push-mine を通らない押し・block-wait.js）。
//   決め（枠の字）：要る仕事を錠が二件止めたら、その錠は自分で外れる。外れた印は台本が書き戻さない。オだけは外れない。
//     ＊一件＝止めた仕事一つ（同じ鍵＝同じ枠・同じ種類・同じファイルの組は何度止めても一件）。
//     ＊外れた印（off:true）を書くのはここの tomete だけで、off を偽へ戻す道はどこにも無い。ファイルが読めない時（壊れた）も外れたままと見て、上書きしない（掛け直らない側）。
//     ＊掛け直すのは、本人の新しい枠でそのファイルを手で外した時だけ。
//   置き場（1772 の4）：JOU_DIR があればそこ。無ければ ~/.claude/hooks-w1166（二代目の錠の台本の隣）が在ればそこ、無ければこのファイルの隣（一代目は ~/.claude）。
//     ファイルは jou-<錠>.json＝{n, off, offAt, keys:[…], log:[…]}。入れ込み（ichi-ireru・jou-ireru）は名を挙げたファイルしか置かないので上書きされない。
//   使い方：node jou.js on <錠>（掛かっていれば終了 0・外れていれば 10）／node jou.js tomete <錠> <鍵> [訳]（JSON）／node jou.js list
//           node jou.js ochi-miru <ochita の置き場> <workflow> <題>（ウ：同じ種類の 24 時間の落ちの数・JSON）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const LIMIT = 2, NEVER_OFF = { o: 1 }, NAMES = { a: 'ア', u: 'ウ', e: 'エ', o: 'オ' }, DAY = 86400;
const nowS = () => Number(process.env.JOU_NOW) || Math.floor(Date.now() / 1000);
function dir() {
  if (process.env.JOU_DIR) return process.env.JOU_DIR;
  const h = path.join(process.env.JOU_HOME || os.homedir(), '.claude', 'hooks-w1166');
  try { if (fs.statSync(h).isDirectory()) return h; } catch (e) { }
  return __dirname;
}
const fileOf = n => path.join(dir(), 'jou-' + n + '.json');
// 読む：無い＝{n:0} 掛かっている／読めない・壊れた＝null（外れたままと見る）
function read(n) {
  let t;
  try { t = fs.readFileSync(fileOf(n), 'utf8'); } catch (e) { return e && e.code === 'ENOENT' ? { n: 0, off: false, keys: [], log: [] } : null; }
  try { const j = JSON.parse(t.replace(/^\uFEFF/, '')); if (!j || typeof j !== 'object') return null; j.keys = Array.isArray(j.keys) ? j.keys : []; j.log = Array.isArray(j.log) ? j.log : []; j.n = Number(j.n) || 0; return j; } catch (e) { return null; }
}
function write(n, j) {
  const f = fileOf(n), tmp = f + '.tmp-' + process.pid;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(j, null, 1) + '\n');
  fs.renameSync(tmp, f);
}
function isOn(n) {
  if (NEVER_OFF[n]) return true;
  const j = read(n);
  return !!(j && !j.off);
}
// 止めた一件を数える。返す物：{on（この後も掛かっているか）, n, off, dup, justOff}
function tomete(n, key, why) {
  const k = String(key || '-').slice(0, 120), t = nowS();
  if (NEVER_OFF[n]) {
    // オは数えない（外れない）。記録だけ残す
    try { fs.appendFileSync(path.join(dir(), 'jou-' + n + '.log'), t + '\t' + k + '\t' + String(why || '').replace(/[\r\n\t]+/g, ' ').slice(0, 200) + '\n'); } catch (e) { }
    return { on: true, n: 0, never: true };
  }
  const j = read(n);
  if (!j) return { on: false, off: true, broken: true };      // 読めない＝外れたまま（書かない）
  if (j.off) return { on: false, off: true, n: j.n };          // 外れた後は何も書かない
  if (j.keys.indexOf(k) >= 0) return { on: true, n: j.n, dup: true };
  j.keys.push(k); j.n += 1;
  j.log.push({ at: t, key: k, why: String(why || '').replace(/[\r\n\t]+/g, ' ').slice(0, 200) });
  let justOff = false;
  if (j.n >= LIMIT) { j.off = true; j.offAt = t; justOff = true; }
  write(n, j);
  return { on: !j.off, n: j.n, off: !!j.off, justOff };
}
// 錠の字の尻：何件目か・外れたか
function shiri(n, r) {
  if (NEVER_OFF[n]) return '（錠' + NAMES[n] + 'は外れません）';
  if (r && r.justOff) return '（錠' + NAMES[n] + 'が止めた ' + r.n + ' 件目。二件止めたので、この錠はここで外れました。次からは止めません・掛け直りません）';
  if (r && r.off) return '（錠' + NAMES[n] + 'は外れている・数えていない）';
  if (r && r.dup) return '（錠' + NAMES[n] + '：同じ物なので数は ' + r.n + ' 件のまま・' + LIMIT + ' 件で外れる）';
  return '（錠' + NAMES[n] + 'が止めた ' + (r ? r.n : '?') + ' 件目・' + LIMIT + ' 件で外れる）';
}

// ---- ウ：同じ種類の落ち（ochita.json を写し取って 24 時間の履歴にする） ----
//   ochita.json は同じ（種類・番号）を一行に畳み、成功で消すので、それだけでは三回が数えられない。
//   kumo-set が呼ばれるたびに今ある行を jou-u-ochi.json へ写す（at・key・run が同じ行は一度だけ）。
const SKIP_KEYS = { bango: 1, heiretsu: 1, todoke: 1 };
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').replace(/[0-9]+/g, '#').trim().slice(0, 80);
function kindOfRow(x) {
  if (/^local/.test(String(x.key))) return 'local:' + norm(String(x.run || '').replace(/^local:/, '').replace(/^local-done-/, ''));
  return norm(x.key) + ':' + norm(x.subj);
}
function kindOfCall(wf, subj) {
  const w = String(wf || 'job.yml');
  if (/^local:/.test(w)) return 'local:' + norm(path.basename(w.slice(6)).replace(/\.txt$/i, '').replace(/^local-done-/, ''));
  return norm(w) + ':' + norm(subj);
}
function ochiMiru(home, wf, subj) {
  const t = nowS(), hf = path.join(dir(), 'jou-u-ochi.json');
  let rows = []; try { rows = JSON.parse(fs.readFileSync(path.join(home, 'ochita.json'), 'utf8').replace(/^\uFEFF/, '')); } catch (e) { rows = []; }
  let hist = []; try { hist = JSON.parse(fs.readFileSync(hf, 'utf8')); } catch (e) { hist = []; }
  if (!Array.isArray(hist)) hist = [];
  const seen = {}; hist = hist.filter(h => t - h.at < DAY); hist.forEach(h => { seen[h.at + '|' + h.key + '|' + h.run] = 1; });
  for (const x of (Array.isArray(rows) ? rows : [])) {
    if (!x || SKIP_KEYS[x.key] || !(t - x.at < DAY)) continue;
    const id = x.at + '|' + x.key + '|' + x.run; if (seen[id]) continue; seen[id] = 1;
    hist.push({ at: x.at, key: String(x.key), run: String(x.run || ''), kind: kindOfRow(x) });
  }
  try { fs.mkdirSync(path.dirname(hf), { recursive: true }); fs.writeFileSync(hf, JSON.stringify(hist.slice(-200))); } catch (e) { }
  const kind = kindOfCall(wf, subj), hit = hist.filter(h => h.kind === kind);
  return { kind, n: hit.length, at: hit.map(h => h.at) };
}

const asc = o => JSON.stringify(o).replace(/[\u0080-\uffff]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
module.exports = { asc, isOn, tomete, shiri, read, dir, ochiMiru, kindOfCall, kindOfRow, LIMIT, NAMES };
if (require.main === module) {
  const a = process.argv.slice(2);
  try {
    if (a[0] === 'on' && a[1]) process.exitCode = isOn(a[1]) ? 0 : 10;
    // JSON は ASCII だけで出す（PowerShell 5.1 が字の形を取り違えても \u で戻る）
    else if (a[0] === 'tomete' && a[1]) { const r = tomete(a[1], a[2], a[3]); r.shiri = shiri(a[1], r); console.log(asc(r)); }
    else if (a[0] === 'ochi-miru' && a[1]) console.log(asc(ochiMiru(a[1], a[2], a[3])));
    else if (a[0] === 'list') { for (const n of Object.keys(NAMES)) { const j = NEVER_OFF[n] ? null : read(n); console.log(n + '\t' + NAMES[n] + '\t' + (NEVER_OFF[n] ? '外れない' : !j ? '読めない（外れたまま）' : j.off ? '外れた ' + j.n + ' 件' : '掛かっている ' + j.n + ' 件')); } console.log('置き場\t' + dir()); }
    else { console.error('使い方は頭の注釈'); process.exitCode = 2; }
  } catch (e) { console.error('jou: ' + String(e && e.message || e).split('\n')[0]); process.exitCode = 2; }
}
