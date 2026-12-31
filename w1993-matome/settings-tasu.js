// settings-tasu.js — 紙 1981：settings.json の hooks.Stop の後ろに sumi-gate の一組だけを「字で」差し込む／抜く（ireru25.ps1 が使う）。
//   settings.json そのものは書かない。新しい字を <out> に書き、ireru25.ps1 が写しを取ってから置き替える。
//   差し込みは前の字の一箇所に字を足すだけ（前と後の字が、足した所の外で一字も違わない事を確かめてから <out> を書く）。
//   使い方：node settings-tasu.js katachi <settings> <maeSha> <gatePath>          → mae｜ato｜chigau:<訳>
//           node settings-tasu.js tasu    <settings> <maeSha> <gatePath> <out>    → ok <out の SHA256>｜ng:<訳>
//           node settings-tasu.js nuku    <settings> <maeSha> <gatePath> <out>    → ok <out の SHA256>｜ng:<訳>
//   maeSha＝前の形の hooks.Stop を JSON.stringify した字の SHA256（前からの組がこの字の時だけ足す）。
'use strict';
const fs = require('fs'), crypto = require('crypto');
const [mode, file, maeSha, gatePath, outFile] = process.argv.slice(2);
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
function say(s) { process.stdout.write(s + '\n'); }
function group(gp) { return { hooks: [{ type: 'command', command: 'node', args: [gp], timeout: 60, statusMessage: 'sumi gate' }] }; }

// 字の位置つきの小さな JSON 読み（値ごとに [始め, 終わり) と、配列・物の中身を返す）
function parseAt(t, i) {
  const ws = () => { while (i < t.length && ' \t\r\n'.includes(t[i])) i++; };
  function val() {
    ws(); const s = i, c = t[i];
    if (c === '{') {
      i++; const kv = []; ws();
      if (t[i] === '}') { i++; return { k: 'o', s, e: i, kv }; }
      for (;;) { ws(); const key = val(); ws(); if (t[i] !== ':') throw new Error('":" が無い ' + i); i++; const v = val(); kv.push([JSON.parse(t.slice(key.s, key.e)), v]); ws(); if (t[i] === ',') { i++; continue; } if (t[i] === '}') { i++; return { k: 'o', s, e: i, kv }; } throw new Error('物の終わりが無い ' + i); }
    }
    if (c === '[') {
      i++; const el = []; ws();
      if (t[i] === ']') { i++; return { k: 'a', s, e: i, el }; }
      for (;;) { el.push(val()); ws(); if (t[i] === ',') { i++; continue; } if (t[i] === ']') { i++; return { k: 'a', s, e: i, el }; } throw new Error('配列の終わりが無い ' + i); }
    }
    if (c === '"') { i++; while (i < t.length && t[i] !== '"') { if (t[i] === '\\') i++; i++; } i++; return { k: 's', s, e: i }; }
    while (i < t.length && !',]} \t\r\n'.includes(t[i])) i++;
    if (i === s) throw new Error('値が無い ' + i);
    return { k: 'p', s, e: i };
  }
  const v = val(); ws(); if (i !== t.length) throw new Error('終わりの後に字がある'); return v;
}
const get = (o, key) => { const p = o && o.k === 'o' ? o.kv.find(x => x[0] === key) : null; return p ? p[1] : null; };

let text;
try { text = fs.readFileSync(file, 'utf8'); } catch (e) { say('chigau:読めない'); process.exit(0); }
const bom = text.charCodeAt(0) === 0xFEFF ? '\uFEFF' : '';
let j, tree;
try { j = JSON.parse(bom ? text.slice(1) : text); tree = parseAt(text, bom.length); } catch (e) { say('chigau:JSON として読めない（' + e.message + '）'); process.exit(0); }
const stop = j && j.hooks && j.hooks.Stop;
const G = group(gatePath), GS = JSON.stringify(G);
function katachi() {
  if (!Array.isArray(stop)) return 'chigau:hooks.Stop が無い';
  if (sha(JSON.stringify(stop)) === maeSha) return 'mae';
  if (stop.length >= 2 && sha(JSON.stringify(stop.slice(0, -1))) === maeSha && JSON.stringify(stop[stop.length - 1]) === GS) return 'ato';
  return 'chigau:hooks.Stop の指紋 ' + sha(JSON.stringify(stop)).slice(0, 8);
}
const k = katachi();
if (mode === 'katachi') { say(k); process.exit(0); }

const eol = text.includes('\r\n') ? '\r\n' : '\n';
const arr = get(get(tree, 'hooks'), 'Stop');
function lineIndent(pos) { let a = pos; while (a > 0 && text[a - 1] !== '\n') a--; const m = text.slice(a, pos).match(/^[ \t]*/); return m ? m[0] : ''; }
function sameElse(a, b, keep) { // a と b が、hooks.Stop の外で同じ値か
  const x = JSON.parse(JSON.stringify(a)), y = JSON.parse(JSON.stringify(b)); x.hooks.Stop = keep; y.hooks.Stop = keep; return JSON.stringify(x) === JSON.stringify(y);
}
function fin(nt, wantStop) {
  let nj; try { nj = JSON.parse(bom ? nt.slice(1) : nt); } catch (e) { say('ng:新しい字が JSON として読めない'); process.exit(0); }
  if (JSON.stringify(nj.hooks.Stop) !== JSON.stringify(wantStop)) { say('ng:新しい hooks.Stop が思った形でない'); process.exit(0); }
  if (!sameElse(j, nj, [])) { say('ng:hooks.Stop の外の値が変わった'); process.exit(0); }
  fs.writeFileSync(outFile, nt, 'utf8');
  say('ok ' + sha(fs.readFileSync(outFile)));
}
if (mode === 'tasu') {
  if (k !== 'mae') { say('ng:前の形でない（' + k + '）'); process.exit(0); }
  if (!arr || arr.k !== 'a' || !arr.el.length) { say('ng:前からの組が無い'); process.exit(0); }
  const last = arr.el[arr.el.length - 1], ind = lineIndent(arr.el[0].s);
  const body = JSON.stringify(G, null, 2).split('\n').map((l, n) => (n ? ind : '') + l).join(eol);
  const ins = ',' + eol + ind + body;
  const nt = text.slice(0, last.e) + ins + text.slice(last.e);
  if (nt.slice(0, last.e) !== text.slice(0, last.e) || nt.slice(last.e + ins.length) !== text.slice(last.e)) { say('ng:足した所の外で字が違う'); process.exit(0); }
  fin(nt, stop.concat([G]));
} else if (mode === 'nuku') {
  if (k !== 'ato') { say('ng:入った形でない（' + k + '）'); process.exit(0); }
  const prev = arr.el[arr.el.length - 2], last = arr.el[arr.el.length - 1];
  const nt = text.slice(0, prev.e) + text.slice(last.e);   // 前の組の終わりから、足した組の終わりまで（「,」と改行と字下げと組）を抜く
  fin(nt, stop.slice(0, -1));
} else { say('ng:mode が違う'); }
