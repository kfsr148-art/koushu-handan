// 紙 1944：当て直した乙（v1665 の上）が「前の乙（v1659 の上・w1137-8 の otsu-v1660.patch）＋main の v1659→v1665 の変わり」と同じかを見る。
// 行の数が違っても見られるよう、前の乙が変えた行を「土台の字→乙の字」の対で引き、main の行に当てて「あるべき字」を作る。
// 両方が変えた行（main の行が土台の行と違い、乙もその行を変えた）は JSON の葉ごとに比べ、両方が変えた葉は main の字を残す決め。
// 使い方: node same4.js <新しい乙の写し> <前の乙を当てた土台のファイルの置き場> <file>
'use strict';
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const [KH, OLD, F] = process.argv.slice(2);
const show = rev => execFileSync('git', ['-C', KH, 'show', rev + ':' + F], { maxBuffer: 1 << 30 }).toString('utf8').replace(/\r\n/g, '\n').split('\n');
const B = show('f2a810942'), M = show('6f58bdd3ed3f8061ef49e3dc5ab0f0fc903fbf15');
const O = fs.readFileSync(path.join(OLD, F), 'utf8').replace(/\r\n/g, '\n').split('\n'), N = fs.readFileSync(path.join(KH, F), 'utf8').replace(/\r\n/g, '\n').split('\n');
if (B.length !== O.length) { console.log('前の乙と土台の行の数が違う', B.length, O.length); process.exit(1); }
const map = new Map(); let oc = 0;
for (let i = 0; i < B.length; i++) if (B[i] !== O[i]) { oc++; if (map.has(B[i]) && map.get(B[i]) !== O[i]) { console.log('同じ土台の行に違う乙', i + 1); process.exit(1); } map.set(B[i], O[i]); }
const leaves = (o, p, out) => { if (o && typeof o === 'object') { for (const k of Object.keys(o)) leaves(o[k], p.concat(k), out); } else out.set(p.join('\u0001'), o); return out; };
const lit = ln => { const m = ln.match(/^\s*const (\w+) = (\{.*\});(\s*\/\/.*)?\s*$/); return m ? JSON.parse(m[2]) : null; };
// main が変えた行の中で、乙が変えた土台の行に当たる物を探す（行の番号は main の変わりでずれる）
const bIdx = new Map(); B.forEach((l, i) => { if (map.has(l)) bIdx.set(i, l); });
const Bset = new Set(B);
let hit = 0, used = new Set();
if (M.length !== N.length) { console.log('main と新しい乙の行の数が違う', M.length, N.length); process.exit(1); }
let ok = 0, bad = 0, both = 0, bothLeaf = 0;
for (let i = 0; i < M.length; i++) {
  let want = null;
  if (map.has(M[i])) { want = map.get(M[i]); hit++; used.add(M[i]); }
  else if (Bset.has(M[i])) { want = M[i]; }
  else {
    // main が新しく書いた行か、書き替えた行。乙の変えた土台の行のうち、同じ名の const の行なら葉で比べる
    const lm = lit(M[i]);
    if (lm) {
      const name = M[i].match(/^\s*const (\w+) =/)[1];
      const src = [...map.keys()].find(b => b.match(/^\s*const (\w+) =/) && b.match(/^\s*const (\w+) =/)[1] === name);
      if (src) {
        both++; used.add(src);
        const lb = leaves(lit(src), [], new Map()), lo = leaves(lit(map.get(src)), [], new Map()), lmm = leaves(lm, [], new Map()), ln = leaves(lit(N[i]), [], new Map());
        let e = 0, bl = 0;
        for (const k of new Set([...lb.keys(), ...lo.keys(), ...lmm.keys(), ...ln.keys()])) {
          const b = lb.get(k), o = lo.get(k), m = lmm.get(k);
          let w; if (o !== b && m !== b) { bl++; w = m; } else if (o !== b) w = o; else w = m;
          if (ln.get(k) !== w) e++;
        }
        bothLeaf += bl;
        console.log('両方が変えた行', i + 1, name, '両方が変えた葉', bl, '葉の食い違い', e);
        if (e) bad++; else ok++;
        continue;
      }
    }
    want = M[i];
  }
  if (N[i] === want) ok++; else { bad++; console.log('違う行', i + 1, N[i].slice(0, 80)); }
}
const unused = [...map.keys()].filter(k => !used.has(k)).length;
console.log(F, '行', M.length, '前の乙が変えた行', oc, 'main で当たった', hit, '両方が変えた行', both, '両方が変えた葉', bothLeaf, '当たらなかった乙の行', unused, '合う', ok, '違う', bad);
process.exitCode = (bad || unused) ? 1 : 0;
