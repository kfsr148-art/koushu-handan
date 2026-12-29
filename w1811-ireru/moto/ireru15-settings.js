// 紙 1811：ireru15.ps1 の手伝い（紙 1808 の ireru14-settings.js を広げた物）。
//   settings.json の PreToolUse の二つの args を kakoi.json の形に替え、Stop の終わりに kakoi-stop.json の hook を一つだけ足す／替わったのがそこだけかを見る。
//   今ある Stop の物は消さず、順も変えない（足すのは並びの一番後ろ）。字の形は JSON.stringify(…, null, 2) ＋改行（今の settings.json と同じ形の時だけ扱う）。
//   node ireru15-settings.js make   <settings.json> <kakoi.json> <kakoi-stop.json> <書き出す先>
//   node ireru15-settings.js check  <前の settings.json> <後の settings.json> <kakoi.json> <kakoi-stop.json>
//   node ireru15-settings.js hazusu <settings.json> <書き出す先>   … 足した Stop（hooks-w1811/issho.js を呼ぶ物）だけを外した形を書く
//   終わりの番号：0＝よい／1＝違う（訳を一行 stderr に）
'use strict';
const fs = require('fs');
const BW = 'C:/Users/kokoa/.claude/hooks-w1166/block-wait.js';
const GG = 'C:/Users/kokoa/.claude/hooks-w1166/grep-gate.js';
const ISSHO = 'C:/Users/kokoa/.claude/hooks-w1811/issho.js';
function die(m) { process.stderr.write(m + '\n'); process.exit(1); }
const katachi = o => JSON.stringify(o, null, 2) + '\n';
function yomu(p) {
  let txt; try { txt = fs.readFileSync(p, 'utf8'); } catch (e) { die('読めない：' + p); }
  if (txt.charCodeAt(0) === 0xFEFF) die('settings.json に BOM がある（考えていない形）');
  let o; try { o = JSON.parse(txt); } catch (e) { die('JSON として読めない：' + p); }
  return { txt, o };
}
function readKakoi(p) {
  const k = JSON.parse(fs.readFileSync(p, 'utf8'));
  const a = k.args_block_wait, b = k.args_grep_gate;
  if (!Array.isArray(a) || !Array.isArray(b) || a[a.length - 1] !== BW || b[b.length - 1] !== GG) die('kakoi.json の形が違う');
  return { [BW]: a, [GG]: b };
}
function readStop(p) {
  const k = JSON.parse(fs.readFileSync(p, 'utf8')).hook;
  if (!k || k.type !== 'command' || !Array.isArray(k.args) || k.args[k.args.length - 1] !== ISSHO || typeof k.timeout !== 'number' || k.timeout > 15) die('kakoi-stop.json の形が違う');
  return k;
}
const yobu = e => !!(e && Array.isArray(e.hooks) && e.hooks.some(h => h && Array.isArray(h.args) && h.args.includes(ISSHO)));
// PreToolUse の中で args が [道] だけの hook を探す（ちょうど一つずつ）
function findArgs(s, path) {
  const out = [];
  for (const [i, e] of (((s.hooks || {}).PreToolUse) || []).entries())
    for (const [j, h] of ((e && e.hooks) || []).entries())
      if (h && Array.isArray(h.args) && h.args.length === 1 && h.args[0] === path) out.push([i, j]);
  return out;
}
function tsukuru(before, K, S) {
  const c = JSON.parse(JSON.stringify(before));
  for (const path of [BW, GG]) {
    const f = findArgs(c, path);
    if (f.length !== 1) die('settings.json の中に ' + path + ' だけの args がちょうど一つではない');
    const [i, j] = f[0];
    c.hooks.PreToolUse[i].hooks[j].args = K[path];
  }
  if (c.hooks.Stop !== undefined && !Array.isArray(c.hooks.Stop)) die('settings.json の Stop が並びではない');
  if ((c.hooks.Stop || []).some(yobu)) die('settings.json の Stop にもう issho.js がある');
  c.hooks.Stop = (c.hooks.Stop || []).concat([{ hooks: [S] }]);
  return c;
}
const [, , mode, p1, p2, p3, p4] = process.argv;
if (mode === 'make') {
  const { txt, o } = yomu(p1);
  if (katachi(o) !== txt) die('settings.json の字の形が JSON.stringify(…, null, 2) と違う（考えていない形）');
  if (!o.hooks || typeof o.hooks !== 'object') die('settings.json に hooks が無い');
  fs.writeFileSync(p4, katachi(tsukuru(o, readKakoi(p2), readStop(p3))), 'utf8');
  process.exit(0);
}
if (mode === 'check') {
  const a = yomu(p1), b = yomu(p2);
  if (katachi(b.o) !== b.txt) die('後の settings.json の字の形が違う');
  const want = tsukuru(a.o, readKakoi(p3), readStop(p4));
  if (JSON.stringify(want) !== JSON.stringify(b.o)) die('settings.json の args の二つと Stop の一つのほかにも変わった所がある');
  // 念のため：前の Stop の物が同じ順で頭に残っているか
  const sa = a.o.hooks.Stop || [], sb = b.o.hooks.Stop || [];
  if (sb.length !== sa.length + 1 || sa.some((e, i) => JSON.stringify(e) !== JSON.stringify(sb[i])) || !yobu(sb[sb.length - 1])) die('今ある Stop の物が残っていないか、順が変わった');
  process.exit(0);
}
if (mode === 'hazusu') {
  const { o } = yomu(p1);
  const st = (o.hooks || {}).Stop;
  if (!Array.isArray(st) || st.filter(yobu).length !== 1) die('settings.json の Stop に issho.js を呼ぶ物がちょうど一つではない');
  const nokori = st.filter(e => !yobu(e));
  if (nokori.length) o.hooks.Stop = nokori; else delete o.hooks.Stop;
  fs.writeFileSync(p2, katachi(o), 'utf8');
  process.exit(0);
}
die('使い方：make か check か hazusu');
