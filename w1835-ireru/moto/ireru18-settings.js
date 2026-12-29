// 紙 1835：ireru18.ps1 の手伝い。ireru17 の後の形の settings.json（ireru15-settings.js make の出した形）に、三つの見張りを足す／外す。
//   足す物（どれも並びの一番後ろ。今ある物は消さず、順も変えない）：
//     PreToolUse  Write|Edit|MultiEdit|NotebookEdit|Bash|PowerShell → tome-kiroku.js matome butsukari.js kan-no-shiri.js
//                 （紙 1835 の 5 で一つにまとめた形：Bash・PowerShell は kan-no-shiri.js の check を同じ中で先に見て、通したら butsukari.js pre。
//                   w1827/README.md の終わりの PreToolUse と、w1828/README.md の Bash|PowerShell の一本を合わせた物）
//     PostToolUse Bash|PowerShell                                   → tome-kiroku.js #154-butsukari-post butsukari.js post
//   替える物：Stop の issho.js を呼ぶ一つ（紙 1811 の囲い）の最後の args を hooks-w1811/tome-issho.js に（Stop の行は増やさない）・statusMessage に #172。
//   node ireru18-settings.js make18  <ireru17 の後の settings.json> <書き出す先>
//   node ireru18-settings.js check18 <ireru17 の後の settings.json> <後の settings.json>   … 替わったのが上の所だけか
//   node ireru18-settings.js hazusu18 <settings.json> <書き出す先>                         … 足した三つを外し、Stop を issho.js に戻した形
//   node ireru18-settings.js nuku [<家の道>]   … 取り外しの一行：家（既定 ~/.claude）の settings.json と hooks-w1811/issho.js を控えてから、
//                                               足した三つだけを外し issho.js を紙 1811 の字（issho-w1811.js）に戻す。ファイルは消さない
//   終わりの番号：0＝よい／1＝違う（訳を一行 stderr に）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const H = 'C:/Users/kokoa/.claude';
const ISSHO = H + '/hooks-w1811/issho.js';
const TI = H + '/hooks-w1811/tome-issho.js';
const TOME = H + '/hooks-w1166/tome-kiroku.js';
const BK = H + '/hooks-w1166/butsukari.js';
const KNS = H + '/hooks-w1166/kan-no-shiri.js';
const ST17 = '証の見張り（#150・#151）', ST18 = '証の見張り（#150・#151・#172）';
const W1811_ISSHO_SHA = '030bc7ebcedb154e8986784a44dc94335cee1ea8324c8b9acd9b2b7c0127ed8d';
const hk = (args, msg) => ({ type: 'command', command: 'node', args, timeout: 10, statusMessage: msg });
const PRE_BK = { matcher: 'Write|Edit|MultiEdit|NotebookEdit|Bash|PowerShell', hooks: [hk([TOME, 'matome', BK, KNS], 'ぶつかり・管の尻の見張り（#154・#235）')] };
const POST_BK = { matcher: 'Bash|PowerShell', hooks: [hk([TOME, '#154-butsukari-post', BK, 'post'], 'ぶつかりの札外し（#154）')] };
const ASHITA = [PRE_BK, POST_BK].map(e => JSON.stringify(e));

function die(m) { process.stderr.write(m + '\n'); process.exit(1); }
const katachi = o => JSON.stringify(o, null, 2) + '\n';
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
function yomu(p) {
  let txt; try { txt = fs.readFileSync(p, 'utf8'); } catch (e) { die('読めない：' + p); }
  if (txt.charCodeAt(0) === 0xFEFF) die('settings.json に BOM がある（考えていない形）');
  let o; try { o = JSON.parse(txt); } catch (e) { die('JSON として読めない：' + p); }
  if (katachi(o) !== txt) die('settings.json の字の形が JSON.stringify(…, null, 2) と違う（考えていない形）：' + p);
  if (!o.hooks || typeof o.hooks !== 'object') die('settings.json に hooks が無い');
  return o;
}
const yobu = (e, p) => !!(e && Array.isArray(e.hooks) && e.hooks.some(h => h && Array.isArray(h.args) && h.args.includes(p)));
const ashita = e => ASHITA.includes(JSON.stringify(e));
function stopNo(o, p) {
  const st = o.hooks.Stop;
  if (!Array.isArray(st)) die('settings.json の Stop が並びではない');
  const i = st.map((e, n) => (yobu(e, p) ? n : -1)).filter(n => n >= 0);
  if (i.length !== 1) die('settings.json の Stop に ' + path.basename(p) + ' を呼ぶ物がちょうど一つではない');
  const e = st[i[0]];
  if (e.hooks.length !== 1 || e.hooks[0].args[e.hooks[0].args.length - 1] !== p) die('Stop の ' + path.basename(p) + ' の形が考えていない形');
  return e.hooks[0];
}
function make18(o17) {
  const c = JSON.parse(JSON.stringify(o17));
  for (const ev of ['PreToolUse', 'PostToolUse']) {
    if (c.hooks[ev] !== undefined && !Array.isArray(c.hooks[ev])) die('settings.json の ' + ev + ' が並びではない');
    if ((c.hooks[ev] || []).some(e => yobu(e, TOME) || yobu(e, BK) || yobu(e, KNS))) die('settings.json の ' + ev + ' にもう足した見張りがある');
  }
  c.hooks.PreToolUse = (c.hooks.PreToolUse || []).concat([PRE_BK]);
  c.hooks.PostToolUse = (c.hooks.PostToolUse || []).concat([POST_BK]);
  const h = stopNo(c, ISSHO);
  h.args[h.args.length - 1] = TI;
  if (h.statusMessage === ST17) h.statusMessage = ST18;
  return c;
}
function hazusu18(o) {
  const c = JSON.parse(JSON.stringify(o));
  for (const ev of ['PreToolUse', 'PostToolUse']) {
    const a = c.hooks[ev] || [];
    const nokori = a.filter(e => !ashita(e));
    if (a.filter(e => yobu(e, TOME) || yobu(e, BK) || yobu(e, KNS)).length !== a.length - nokori.length) die(ev + ' に足した形と違う見張りの物がある（手で直された？）');
    if (nokori.length) c.hooks[ev] = nokori; else delete c.hooks[ev];
  }
  const h = stopNo(c, TI);
  h.args[h.args.length - 1] = ISSHO;
  if (h.statusMessage === ST18) h.statusMessage = ST17;
  return c;
}
const [, , mode, p1, p2] = process.argv;
if (mode === 'make18') { fs.writeFileSync(p2, katachi(make18(yomu(p1))), 'utf8'); process.exit(0); }
if (mode === 'check18') {
  const a = yomu(p1), b = yomu(p2);
  if (JSON.stringify(make18(a)) !== JSON.stringify(b)) die('settings.json の、足した三つと Stop の issho の一つのほかにも変わった所がある');
  // 念のため：前の物が同じ順で頭に残っているか・外すと ireru17 の後の形に戻るか
  for (const ev of ['PreToolUse', 'PostToolUse', 'Stop']) {
    const x = a.hooks[ev] || [], y = b.hooks[ev] || [];
    if (ev !== 'Stop' && x.some((e, i) => JSON.stringify(e) !== JSON.stringify(y[i]))) die('今ある ' + ev + ' の物が残っていないか、順が変わった');
  }
  if (katachi(hazusu18(b)) !== katachi(a)) die('外した形が ireru17 の後の形に戻らない');
  process.exit(0);
}
if (mode === 'hazusu18') { fs.writeFileSync(p2, katachi(hazusu18(yomu(p1))), 'utf8'); process.exit(0); }
if (mode === 'nuku') {
  const ie = p1 || path.join(os.homedir(), '.claude');
  const sf = path.join(ie, 'settings.json'), isf = path.join(ie, 'hooks-w1811', 'issho.js'), mf = path.join(ie, 'hooks-w1811', 'issho-w1811.js');
  const o = yomu(sf);
  const out = katachi(hazusu18(o));
  if (!fs.existsSync(mf) || sha(mf) !== W1811_ISSHO_SHA) die('hooks-w1811/issho-w1811.js が無いか字が違う（何も変えていない）');
  const d0 = new Date(), p0 = n => String(n).padStart(2, '0'); const st = `${d0.getFullYear()}${p0(d0.getMonth() + 1)}${p0(d0.getDate())}-${p0(d0.getHours())}${p0(d0.getMinutes())}${p0(d0.getSeconds())}`;
  const bs = sf + '.bak-w1835-nuku-' + st, bi = isf + '.bak-w1835-nuku-' + st;
  fs.copyFileSync(sf, bs); if (fs.existsSync(isf)) fs.copyFileSync(isf, bi);
  const tmp = sf + '.w1835-nuku.new'; fs.writeFileSync(tmp, out, 'utf8'); fs.renameSync(tmp, sf);
  fs.copyFileSync(mf, isf);
  if (fs.readFileSync(sf, 'utf8') !== out || sha(isf) !== W1811_ISSHO_SHA) die('外したが確かめが合わない（控え ' + path.basename(bs) + ' から手で戻す）');
  process.stdout.write('外した：#154・#235 と #172（issho.js を紙 1811 の字に）。控えは ' + path.basename(bs) + '\n');
  process.exit(0);
}
die('使い方：make18・check18・hazusu18・nuku');
