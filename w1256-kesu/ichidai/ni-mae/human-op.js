// human-op.js — 本人にしかできない操作を、枠の受け取りの時点で見つけて、パネルに一行を出し、ntfy で一度だけ鳴らす（2026-12-09・枠 565 二・三）
//
// 訳：枠 562（settings.json に許しを足す支度）を窓が作法50 で断って札に書いただけで、本人は 10 時まで知らなかった。
//   窓は今後も自分で許しを足さない（作法50 のまま）。その代わり、本人にしかできない操作が枠にあれば、受け取りの時点で本人に一行で頼む。
//
// 受け取りの所は二つ：
//   ・橋の枠 … bridge-pick.js（窓が必ず走らせる）。出す JSON の各枠に humanOp を足し、見つけたら open を呼ぶ。
//   ・手で貼った枠 … frame-work.ps1（台帳に立てる所）。node human-op.js open --src hand --at <枠の印> --file <本文>
// 出す所：~/.claude/human-op-open.json（{items:[{key, frame, line, at, atSec, src, op}]}）。panel-view.js が読み、
//   state.json の panelView.humanOp と panelView.red の一番上に載せる（見張りが state.json を書くたび＝15秒おき）。
// 鳴らす所：push-plan.ps1 の Send-PushNtfy（枠 558 の関門・ただ一つの送り口）。題は「🙋 オヌシが黒い窓に一行打つ：枠N」。
//   ＊同じ枠（key＝n:<番号>、番号が無ければ h:<枠の印>）は二度鳴らさない・二度出さない（human-op-log.tsv の open の行で見る）。
// 消す所（sweep・panel-view.js が呼ぶ）：
//   ①窓が job-sync card-out した（job-sync.log の card-out の行が、出した刻より後で、その枠の名を含む）
//   ②控えの枠の台帳の行が済（orders-open.tsv）
//   ③本人の新しい指示（last-order.txt の刻が出した刻より後）に、その一行の頭が入った
//   消したら human-op-log.tsv に一行（drop）。
// 作り値（作法14）：HUMAN_OP_HOME＝置き場（既定はこのファイルの所）。HUMAN_OP_HOME を変えた時は PUSH_FAKE_SEND が無ければ送らない。
//   HUMAN_OP_PUSHPLAN＝push-plan.ps1 の道。HUMAN_OP_NOW＝今の刻（epoch 秒）。送りの作り値は push-plan.ps1 の PUSH_FAKE_SEND 等をそのまま使う。
// ＊作法34：正規表現に \d \s \w を使わない。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const DEF_HOME = process.env.HUMAN_OP_HOME || __dirname;
const PUSH_PLAN = process.env.HUMAN_OP_PUSHPLAN || 'C:/Users/kokoa/.claude/push-plan.ps1';
const TAB = String.fromCharCode(9), NL = String.fromCharCode(10);

// ---- 見つけ方（純粋）----
// 語：本人にしかできない操作（許しを足す・settings.json や設定を変える・ログイン・本人の確かめが要る物）
// 2026-12-09 窓の差し戻し（枠 567・568 で誤って立った）：語があるだけでは数えない。語の後ろ 20字（「・」の手前まで）に「足す・変える・入れる・押す・ログインする」等の
//   変える形（今からする形。「入れた」「した」の過ぎた形は数えない）がある時だけ。許しは語そのものに動きを含む（「許しを足す」）。
//   ログイン・UAC・二段階・パスワードは「する・して・し直す・が要る・が必要」も数える。
const VERB = /(足す|足して|加える|加えて|追加する|追加して|書き足す|書き足して|の書き足し|書き換える|書き換えて|の書き換え|変える|変えて|入れる|入れて|有効にする|有効にして|オンにする|オンにして|押す|押して|押しても|打つ|打って|入力する|入力して)/;
const NEED = /^[ 　]*(する|して|し直|を?入れ|が要る|が必要|を求め)/;
const KW = [
  { re: /settings(?:[.]local)?[.]json/i, op: 'settings.json' },
  { re: /permission/i, op: 'permission' },
  { re: /auto[ ]?mode/i, op: 'autoMode' },
  { re: /許し[をに]?[^。、・\n]{0,8}?(?:足|加え|追加|入れ)|許可を?[^。、・\n]{0,6}?(?:足|加え|追加)/, op: '許し', self: true },
  { re: /ログイン|(?:^|[^A-Za-z])log[- ]?in(?![A-Za-z])/i, op: 'ログイン', need: true },
  { re: /UAC/, op: 'UAC', need: true },
  { re: /二段階/, op: '二段階', need: true },
  { re: /パスワード/, op: 'パスワード', need: true }
];
// 打ち消し（語の後ろ 24字の中）：「settings.json は読まない」「許しを足さない」
const NEG = /(ない|ません|せず|さず|禁|不要|要らない|やめ|無用|無い|無し)/;
// 過ぎた形（許しの語のすぐ後ろ）：「許しを入れた」「足した」
const PAST = /^(た|した|された|れた|てある|ている|てた)/;
// 語を論じているだけの段（例の並べ・見分けの話・本人がもう頼んでいる・確かめるだけ）
const META = /(札の頭|札に(?:書|出)|無いか|ないか|見つけ|検出|かどうか|本人の頼みとして|キーワード|の語|の字|見出し|確かめ|読む|写さ)/;
// 備えと試しの節（落ち方と試し・やらない事・済みの条件・調べた事・今日の形）は、その行の終わりまで数えない
const SECTION_CUT = /(落ち方と試し|落ち方|やらない事|済みの条件|調べた事|今日の形)[ 　]*[：:（(]/;
// 枠 960（2026-12-22）：元を引いて説明している行（頁の道・公の頁・外の報告）は事実の行。設定の名が出ても本人への頼みとして拾わない（11:54 に公の頁の説明「いつも許すには本人が autoMode.allow に足す」を頼みと取り違えた）
const CITE = /(https?:\/\/|公の頁|公式の頁|外の報告)/;
function cutSections(text) { return String(text || '').split(/\r?\n/).map(l => { if (CITE.test(l)) { return ''; } const m = SECTION_CUT.exec(l); return m ? l.slice(0, m.index) : l; }).join('\n'); }
// 括弧・鉤括弧の中身は見分けに使わない（例の並べ・過ぎた話が多い）。中身は印（U+E000 n U+E001）に預け、頼む一行を組む時に戻す。
function stripQuoted(s, bag) {
  let t = String(s || ''), prev; bag = bag || [];
  const keep = m => { bag.push(m); return '\uE000' + (bag.length - 1) + '\uE001'; };
  for (let k = 0; k < 6; k++) {
    prev = t;
    t = t.replace(/（[^（）]*）/g, keep).replace(/[(][^()]*[)]/g, keep).replace(/「[^「」]*」/g, keep).replace(/『[^『』]*』/g, keep).replace(/`[^`]*`/g, keep);
    if (t === prev) { break; }
  }
  return t;
}
function restoreQuoted(t, bag) { for (let k = 0; k < 8 && /\uE000/.test(t); k++) { t = t.replace(/\uE000([0-9]+)\uE001/g, (m, n) => bag[Number(n)] || ''); } return t; }
function detect(text) {
  const bag = [], segs = stripQuoted(cutSections(text), bag).split(/[。\n；;]/);
  for (const seg0 of segs) {
    const seg = seg0.trim(); if (!seg) { continue; }
    if (META.test(seg)) { continue; }
    for (const k of KW) {
      const m = k.re.exec(seg); if (!m) { continue; }
      const rest = seg.slice(m.index + m[0].length);
      // 打ち消しは語の後ろ 24字（「・」の手前まで）だけを見る
      if (NEG.test(rest.slice(0, 24).split('・')[0])) { continue; }
      if (k.self) { if (PAST.test(rest)) { continue; } }
      else if (!(VERB.test(rest.slice(0, 20).split('・')[0]) || (k.need && NEED.test(rest)))) { continue; }
      return { op: k.op, seg: restoreQuoted(seg, bag) };
    }
  }
  return null;
}
// 頼む一行：「枠562の「本人が settings.json に autoMode の許しを足す支度」を、本人の頼みとしてやって」
function whatOf(seg) {
  let w = String(seg || '').replace(/^[ 　]*(?:枠[ 　]*[0-9０-９〇一二三四五六七八九十百]+[ 　]*[：:の]?)?[ 　]*/, '')
    .replace(/^[ 　]*(?:[一二三四五六七八九十]+[：:、]|[①-⑳]|[0-9]+[.)．：:])[ 　]*/, '').replace(/[ 　]+/g, ' ').trim();
  for (let k = 0; k < 3; k++) { w = w.replace(/^[ 　]*【[^】]*】[ 　]*/, '').replace(/^[ 　]*(?:[一二三四五六七八九十]+[：:、]|[①-⑳]|[0-9]+[.)．：:])[ 　]*/, ''); }
  w = w.replace(/^本人が[ 　]*/, '').replace(/[ 　]*（[^（）]*）$/, '');
  if (w.length > 44) { w = w.slice(0, 43) + '…'; }
  return w;
}
function frameNoOf(text) { const m = /枠[ 　]*([0-9]+)/.exec(String(text || '').slice(0, 120)); return m ? Number(m[1]) : null; }
function labelOf(no, at) { if (no !== null && no !== undefined && no !== '') { return '枠' + no; } const m = /([0-9]{2}):([0-9]{2})/.exec(String(at || '').slice(11)); return m ? ('枠（' + m[1] + ':' + m[2] + ' 受領）') : '枠'; }
function lineOf(label, seg) { return label + 'の「' + whatOf(seg) + '」を、本人の頼みとしてやって'; }

// ---- 置き場 ----
function P(home, f) { return path.join(home || DEF_HOME, f); }
function nowSec() { return Number(process.env.HUMAN_OP_NOW) || Math.floor(Date.now() / 1000); }
function stamp(sec) { const d = new Date(sec * 1000 + 9 * 3600 * 1000), p = n => String(n).padStart(2, '0'); return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate()) + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds()); }
function jst(s) { const t = Date.parse(String(s || '').trim().replace(' ', 'T') + '+09:00'); return t > 0 ? Math.floor(t / 1000) : 0; }
function readOpen(home) { try { const o = JSON.parse(fs.readFileSync(P(home, 'human-op-open.json'), 'utf8').replace(/^\uFEFF/, '')); return (o && Array.isArray(o.items)) ? o : { items: [] }; } catch (e) { return { items: [] }; } }
function writeOpen(home, o) { const f = P(home, 'human-op-open.json'), t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(o)); fs.renameSync(t, f); }
function log(home, ev, key, txt) { try { fs.appendFileSync(P(home, 'human-op-log.tsv'), [stamp(nowSec()), ev, key, String(txt || '').replace(/[\t\r\n]+/g, ' ')].join(TAB) + NL); } catch (e) { } }
function opened(home, key) { try { return fs.readFileSync(P(home, 'human-op-log.tsv'), 'utf8').split(NL).some(l => { const c = l.split(TAB); return c[1] === 'open' && c[2] === key; }); } catch (e) { return false; } }

// ---- 鳴らす（Send-PushNtfy・枠 558 の関門）----
function push(home, title, body) {
  const testHome = !!process.env.HUMAN_OP_HOME;
  if (testHome && !process.env.PUSH_FAKE_SEND) { log(home, 'push', '-', '試しの置き場なのに偽の送り手が無いので送らない：' + title); return 'nofake'; }
  const ps = "$ErrorActionPreference='Continue'; . '" + PUSH_PLAN.replace(/'/g, "''") + "'; " +
    "$t=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:HO_T64)); $b=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:HO_B64)); " +
    "$r = Send-PushNtfy -Title $t -Body $b -From 'human-op'; Write-Output ('code=' + $r)";
  const env = Object.assign({}, process.env, { HO_T64: Buffer.from(title, 'utf8').toString('base64'), HO_B64: Buffer.from(body, 'utf8').toString('base64') });
  try {
    const r = cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ps], { env: env, encoding: 'utf8', timeout: 40000, killSignal: 'SIGKILL', windowsHide: true });
    const m = /code=([^\r\n]*)/.exec(String(r.stdout || '')); const code = m ? m[1].trim() : ('応答なし' + (r.error ? '（' + r.error.code + '）' : ''));
    log(home, 'push', '-', code + '：' + title); return code;
  } catch (e) { log(home, 'push', '-', '送れない：' + e.message); return 'err'; }
}

// ---- 開く（受け取りの所から）----
// o = {text, no, at, src}。見つけなければ null。見つけたら item（added＝今回開いたか）。
function open(o, home) {
  home = home || DEF_HOME;
  const hit = detect(o.text); if (!hit) { return null; }
  const no = (o.no !== null && o.no !== undefined) ? o.no : frameNoOf(o.text);
  const at = o.at || stamp(nowSec());
  const key = (no !== null && no !== undefined) ? ('n:' + no) : ('h:' + at);
  const label = labelOf(no, at), line = lineOf(label, hit.seg);
  if (opened(home, key)) { return { key: key, frame: label, line: line, op: hit.op, added: false }; }
  const now = nowSec();
  const item = { key: key, frame: label, line: line, at: stamp(now), atSec: now, recAt: at, src: o.src || '', op: hit.op };
  const cur = readOpen(home); cur.items = cur.items.filter(x => x.key !== key); cur.items.unshift(item);
  writeOpen(home, cur);
  log(home, 'open', key, line);
  item.push = push(home, '🙋 オヌシが黒い窓に一行打つ：' + label, line + NL + '（枠の受け取りで、本人にしかできない操作「' + hit.op + '」を見つけた。窓は自分で許しを足さない＝作法50）');
  item.added = true;
  return item;
}

// ---- 消す（panel-view.js が state.json を書くたびに呼ぶ）----
function norm(s) { return String(s || '').replace(/[ 　\t\r\n「」]/g, ''); }
function frameRe(it) { const m = /^n:([0-9]+)$/.exec(it.key || ''); return m ? new RegExp('枠[ 　]*' + m[1] + '(?![0-9])') : null; }
function sweep(home, now) {
  home = home || DEF_HOME; now = now || nowSec();
  const cur = readOpen(home); if (!cur.items.length) { return cur.items; }
  let jlog = [], orders = [], lo = null;
  try { jlog = fs.readFileSync(P(home, 'job-sync.log'), 'utf8').split(NL).map(l => l.split(TAB)).filter(c => c[1] === 'card-out'); } catch (e) { }
  try { orders = fs.readFileSync(P(home, 'orders-open.tsv'), 'utf8').split(NL).map(l => l.replace(/\r$/, '').split(TAB)).filter(c => c.length >= 4); } catch (e) { }
  try { const ls = fs.readFileSync(P(home, 'last-order.txt'), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/); lo = { at: jst(ls[0]), text: ls.slice(1).join(NL) }; } catch (e) { }
  const keep = [];
  for (const it of cur.items) {
    const re = frameRe(it), t0 = Number(it.atSec) || 0;
    let why = '';
    // ① card-out：出した刻より後の card-out の行が、その枠の名（枠 N）か枠の印を含む
    if (!why && jlog.some(c => jst(c[0]) >= t0 && ((re && re.test(c.slice(2).join(' '))) || (it.recAt && c.slice(2).join(' ').indexOf(it.recAt) >= 0)))) { why = 'card-out'; }
    // ② 台帳の行が済：手の枠は枠の印（受領の刻）の行、橋の枠は「枠 N」を含む行
    if (!why && orders.some(c => /^済/.test(String(c[c.length - 1]).trim()) && ((it.recAt && c[0] === it.recAt) || (re && re.test(c[1] + ' ' + c[2]) && jst(c[0]) > t0 - 3 * 86400)))) { why = '台帳の行が済'; }
    // ③ 本人の新しい指示にその一行の頭が入った
    if (!why && lo && lo.at > t0) { const h = norm(it.line).slice(0, 10); if (h && norm(lo.text).indexOf(h) >= 0) { why = '本人の指示に一行の頭'; } }
    // 枠 960：本人が鉤括弧の中身（頼む事そのもの）だけを打った時も消す。結果（出来た・断られた・要らなかった）は窓が札に書く。赤は残し続けない
    if (!why && lo && lo.at > t0) { const w = norm((/の「(.*)」を、本人の頼みとして/.exec(String(it.line || '')) || [])[1] || '').replace(/…$/, '').slice(0, 12); if (w.length >= 6 && norm(lo.text).indexOf(w) >= 0) { why = '本人が頼みの中身を打った（結果は窓の札に）'; } }
    if (why) { log(home, 'drop', it.key, why + '：' + it.line); } else { keep.push(it); }
  }
  if (keep.length !== cur.items.length) { cur.items = keep; try { writeOpen(home, cur); } catch (e) { } }
  return keep;
}
// panel-view.js から：消してから、残りを出す（一番上＝新しい順）
// 枠 594：notBefore（epoch 秒）が今より先の行はまだ出さない（その刻になったら出す）。無い行は今まで通りすぐ出す
function view(o) { const home = (o && o.home) || DEF_HOME, now = (o && o.now) || nowSec(); try { return sweep(home, o && o.now).filter(x => !(Number(x.notBefore) > now)).map(x => ({ key: x.key, frame: x.frame, line: x.line, at: x.at, atSec: x.atSec, op: x.op })); } catch (e) { return readOpen(home).items; } }   // 枠 606：key も出す（パネルの白枠の「済んだ」が hop-done <key> で送り、yoshi-btn-recv.js が drop --key で落とす）

module.exports = { detect, lineOf, labelOf, frameNoOf, open, sweep, view, stripQuoted };

if (require.main === module) {
  const a = process.argv.slice(2), opt = {};
  for (let i = 1; i < a.length; i++) { if (/^--/.test(a[i])) { opt[a[i].slice(2)] = (a[i + 1] && !/^--/.test(a[i + 1])) ? a[++i] : true; } }
  const cmd = a[0];
  if (cmd === 'open') {
    let text = ''; try { text = fs.readFileSync(opt.file, 'utf8').replace(/^\uFEFF/, ''); } catch (e) { process.stdout.write('{"error":"読めない"}'); process.exit(2); }
    const r = open({ text: text, no: (opt.no !== undefined && opt.no !== true) ? Number(opt.no) : null, at: opt.at || '', src: opt.src || '' });
    process.stdout.write(JSON.stringify(r)); process.exit(0);
  } else if (cmd === 'detect') {
    let text = ''; try { text = fs.readFileSync(opt.file, 'utf8').replace(/^\uFEFF/, ''); } catch (e) { process.exit(2); }
    process.stdout.write(JSON.stringify(detect(text)));
  } else if (cmd === 'sweep' || cmd === 'show') {
    process.stdout.write(JSON.stringify(cmd === 'sweep' ? sweep() : readOpen().items));
  } else if (cmd === 'put') {
    // 枠 594：窓が白枠に手を一つ出す。--from "YYYY-MM-DD HH:mm" でその刻から出す。--same が同じ行（同じ確かめ）は前の行を消して一つにする
    if (!opt.key || !opt.line) { process.stdout.write('{"error":"--key と --line が要る"}'); process.exit(2); }
    const now = Number(process.env.HUMAN_OP_NOW) || nowSec(), cur = readOpen();
    const item = { key: String(opt.key), frame: String(opt.frame || opt.key), line: String(opt.line), at: stamp(now), atSec: now, recAt: String(opt.key), src: 'window', op: String(opt.op || '本人の手') };
    if (opt.from && opt.from !== true) { const t = jst(String(opt.from).length <= 16 ? opt.from + ':00' : opt.from); if (!t) { process.stdout.write('{"error":"--from が読めない"}'); process.exit(2); } item.notBefore = t; item.from = String(opt.from); }
    if (opt.same && opt.same !== true) item.same = String(opt.same);
    const gone = cur.items.filter(x => x.key === item.key || (item.same && x.same === item.same));
    gone.forEach(x => { if (x.key !== item.key) log(DEF_HOME, 'drop', x.key, '同じ手を ' + item.frame + ' が出し直した：' + x.line); });
    cur.items = [item].concat(cur.items.filter(x => gone.indexOf(x) < 0)); writeOpen(DEF_HOME, cur); log(DEF_HOME, 'open', item.key, (item.from ? '（' + item.from + ' から）' : '') + item.line);
    process.stdout.write(JSON.stringify({ put: item.key, replaced: gone.filter(x => x.key !== item.key).map(x => x.key) }));
  } else if (cmd === 'drop') {
    const cur = readOpen(), it = cur.items.find(x => x.key === opt.key); if (!it) { process.stdout.write('{"dropped":0}'); process.exit(0); }
    cur.items = cur.items.filter(x => x !== it); writeOpen(DEF_HOME, cur); log(DEF_HOME, 'drop', it.key, String(opt.why || '窓が落とした') + '：' + it.line); process.stdout.write('{"dropped":1}');
  } else if (cmd === 'clear') {
    const cur = readOpen(); cur.items.forEach(it => log(DEF_HOME, 'drop', it.key, '手で空にした：' + it.line)); writeOpen(DEF_HOME, { items: [] }); process.stdout.write('{"cleared":' + cur.items.length + '}');
  } else {
    process.stdout.write('使い方：node human-op.js open --file <本文> [--no N] [--at "YYYY-MM-DD HH:mm:ss"] [--src hand|bridge]｜detect --file F｜put --key K --line L [--frame F] [--from "YYYY-MM-DD HH:mm"] [--same S]｜drop --key K [--why W]｜sweep｜show｜clear' + NL); process.exit(2);
  }
}
