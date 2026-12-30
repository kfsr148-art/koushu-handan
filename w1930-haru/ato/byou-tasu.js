// byou-tasu.js — 紙 1914（紙 1871 を前へ出す）：読むだけの遅い命令に timeout の前置きが無い一手を、弾かずに頭へ `timeout 30` を足して通す決め。
//   block-wait.js が mae-timeout.js の check() で当たった時だけ require で引く（見張りの隣に置く）。
//   返り：{ command, timeout, n, names[] }（足せる時）か null（足せない時＝block-wait は今まで通り弾く）。
//   足すのは次の全部が揃う時だけ（言い切れない形は全部 null）：
//     1) check() の当たりが全部「（前置き無し）」の種（timeout の和・timeout N が 55 秒を越える、は足さない）。
//     2) 命令の字に、ヒアドキュメント（<<）・here-string（@' @"）・置き換え（$( ` ）・括弧（( ) { }）・単独の &（裏回し）・|&・
//        行の継ぎ（\ 改行）・# の書き置き が無い。つなぎは ; && || | 改行 だけ。
//     3) 当たった命令が、つなぎの直ぐ後の一語目そのもの（頭に X=1・env・time・!・do・then などが付かない）。繰り返し・if の形は足さない。
//     4) 足す数 k は 3 まで。N は k=1 なら 30、k が 2・3 なら 30 を k で割った秒（前面の一手は 30 秒まで・作法35）。
//     5) 道具の時間切れは 60 秒に揃える（書かない時も、短く書いてある時も 60000 にする。60 秒を越える物は block-wait の前の決めが弾く）。
//     6) 足した後の字を check() にもう一度掛けて当たらない事。足した字を抜くと元の字に一字違わず戻る事。
//   書き込みの git・押し・取り込みは mae-timeout.js の READ_GIT（狭い版は status・log・ls-tree だけ）に入らないので、ここへは来ない。
'use strict';
const path = require('path');
const MT = require(path.join(__dirname, 'mae-timeout.js'));
const N1 = 30, KMAX = 3, NMIN = 10, TOOL_MS = 60000;
const KW = /^(for|while|until|select|do|done|then|else|elif|if|fi|case|esac|function|time|command|exec|nohup|env|builtin|!|\[\[|\]\]|coproc)$/;

// つなぎで切った一つずつの命令の頭の位置（足す所）。言い切れない字が在れば null
function kiru(c) {
  const segs = []; let start = 0, q = '', wordStart = true;
  const push = (end) => { segs.push({ at: start, text: c.slice(start, end) }); };
  for (let i = 0; i < c.length; i++) {
    const ch = c[i], nx = c[i + 1];
    if (q === "'") { if (ch === "'") q = ''; wordStart = false; continue; }
    if (q === '"') {
      if (ch === '\\') { i++; continue; }
      if (ch === '`' || (ch === '$' && nx === '(')) return null;
      if (ch === '"') q = '';
      continue;
    }
    if (ch === "'" || ch === '"') { q = ch; wordStart = false; continue; }
    if (ch === '\\') { if (nx === '\n' || nx === '\r' || nx === undefined) return null; i++; wordStart = false; continue; }
    if ('(){}`'.indexOf(ch) >= 0) return null;
    if (ch === '$' && nx === '(') return null;
    if (ch === '<' && (nx === '<' || nx === '(')) return null;
    if (ch === '>' && nx === '(') return null;
    if (ch === '@' && (nx === "'" || nx === '"')) return null;
    if (ch === '#' && wordStart) return null;
    if (ch === '&') {
      if (nx === '&') { push(i); i++; start = i + 1; wordStart = true; continue; }
      if (c[i - 1] === '>' || nx === '>') { wordStart = false; continue; }   // 2>&1・&> は向け先
      return null;                                                           // 単独の & は裏回し
    }
    if (ch === '|') {
      if (nx === '&') return null;
      push(i); if (nx === '|') i++; start = i + 1; wordStart = true; continue;
    }
    if (ch === ';' || ch === '\n' || ch === '\r') {
      if (ch === ';' && nx === ';') return null;   // case の ;;
      push(i); start = i + 1; wordStart = true; continue;
    }
    wordStart = /\s/.test(ch);
  }
  if (q) return null;
  push(c.length);
  return segs;
}

// c：命令の字、tl：道具の timeout（ミリ秒・無ければ 0）、mt：check() の返り、opt：{ narrow }
function tasu(c, tl, mt, opt) {
  c = String(c || '');
  const narrow = !!(opt && opt.narrow);
  if (!mt || !Array.isArray(mt.hits) || !mt.hits.length) return null;
  if (!mt.hits.every(h => /（前置き無し）$/.test(h))) return null;
  if (/\r/.test(c)) return null;
  const segs = kiru(c); if (!segs) return null;
  const ins = [], names = [];
  for (const sg of segs) {
    const toks = MT.segments(sg.text.replace(/>&/g, '> ').replace(/&>/g, '> '));   // 2>&1・&> の & は mae-timeout の切り方では切れ目になるので、ここでは向け先として読む
    if (toks.length > 1) return null;          // 一つの命令の中に切れ目がまだ在る（ここで切った形と違う）
    if (!toks.length) continue;
    const t = toks[0];
    if (KW.test(t[0])) return null;            // 繰り返し・if・前に付く語の形は足さない
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(t[0])) { if (t.length > 1 && MT.slowName(t.slice(t.findIndex(x => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(x))))) return null; continue; }
    if (path.basename(t[0]) === 'timeout' || /[\\\/]timeout(\.exe)?$/.test(t[0])) continue;   // もう前置きが在る
    const nm = MT.slowName(t);
    if (!nm || (narrow && !/^(git (status|log|ls-tree)|grep -r|ls -t|ls -R)$/.test(nm))) continue;
    const lead = /^\s*/.exec(sg.text)[0].length;
    ins.push(sg.at + lead); names.push(nm);
  }
  const k = ins.length;
  if (!k || k > KMAX) return null;
  const n = k === 1 ? N1 : Math.floor(N1 / k);
  if (n < NMIN) return null;
  const pre = 'timeout ' + n + ' ';
  let c2 = c; for (const at of ins.slice().sort((a, b) => b - a)) c2 = c2.slice(0, at) + pre + c2.slice(at);
  if (Number(tl) > TOOL_MS) return null;
  const tl2 = TOOL_MS;   // 道具の時間切れは 60 秒に揃える（書いてない時も、60 秒より短く書いてある時も 60 秒にする）
  // 確かめ：足した字を抜くと元に戻る・足した後は check() に当たらない
  let back = c2; for (const at of ins.slice().sort((a, b) => a - b).map((a, i) => a + i * pre.length).reverse()) { if (back.slice(at, at + pre.length) !== pre) return null; back = back.slice(0, at) + back.slice(at + pre.length); }
  if (back !== c) return null;
  if (MT.check(c2, tl2, { narrow })) return null;
  return { command: c2, timeout: tl2, n, names };
}
module.exports = { tasu, kiru };
