#!/usr/bin/env node
'use strict';
// deny.js — 紙 2028 する事 1：settings.json の permissions.deny に、窓の Edit・Write（Edit の決まりは Write・MultiEdit・NotebookEdit にも効く）で
//   設定のファイル（.claude/settings*.json・karuku-settings.json）を書くのを止める行を足す。ireru.ps1 から呼ぶ。本人の貼る一行の中でだけ走る。
//   使い方：node deny.js miru <settings.json>        → 足す行のうち、もう在る数と無い数を出す（書かない）
//           node deny.js ireru <settings.json> <new>  → 無い行だけを足した字を <new> に書く（元のファイルは書かない・置き換えは ireru.ps1 が控えを取ってから）
//           node deny.js nuku <settings.json> <new>   → DENY の行だけを抜いた字を <new> に書く（-Modosu 用。deny が空になれば deny の鍵ごと外す＝足す前の字）
//   足すのは DENY の行だけ。ほかの鍵・行・並び・字は変えない（JSON.parse → 足す → JSON.stringify(…, null, 2) ＋改行。
//   読んだ字がその形でなければ、形が崩れるので書かずに終わりの番号 3）。読めない JSON は 2。
//   Bash から書く道（node・PowerShell の Set-Content・cp など）は止まらない（> ・>>・tee の先は公式の頁では Edit の決まりが効く）。README に書いた。
const fs = require('fs');
const DENY = [
  'Edit(~/.claude/settings*.json)',
  'Edit(//**/.claude/settings*.json)',
  'Edit(//**/karuku-settings.json)'
];
const [mode, src, dst] = process.argv.slice(2);
let s, o;
try { s = fs.readFileSync(src, 'utf8'); o = JSON.parse(s.replace(/^\uFEFF/, '')); } catch (e) { console.log('yomenai ' + e.message); process.exit(2); }
if (!o || typeof o !== 'object' || Array.isArray(o)) { console.log('yomenai not an object'); process.exit(2); }
const p = o.permissions;
if (p !== undefined && (typeof p !== 'object' || Array.isArray(p))) { console.log('yomenai permissions is not an object'); process.exit(2); }
const d = p && p.deny;
if (d !== undefined && !Array.isArray(d)) { console.log('yomenai permissions.deny is not an array'); process.exit(2); }
const aru = DENY.filter(x => (d || []).includes(x));
const nai = DENY.filter(x => !(d || []).includes(x));
if (mode === 'miru') { console.log(`aru ${aru.length} nai ${nai.length}`); for (const x of DENY) console.log((aru.includes(x) ? 'aru\t' : 'nai\t') + x); process.exit(0); }
if ((mode !== 'ireru' && mode !== 'nuku') || !dst) { console.log('usage: deny.js miru|ireru|nuku <settings.json> [<new>]'); process.exit(1); }
if (JSON.stringify(o, null, 2) + '\n' !== s) { console.log('katachi-chigau the file is not in the 2-space form: not written'); process.exit(3); }
if (mode === 'nuku') {
  if (!aru.length) { console.log('nai 0 taken'); process.exit(0); }
  const nokori = d.filter(x => !DENY.includes(x));
  if (nokori.length) o.permissions.deny = nokori; else delete o.permissions.deny;
  fs.writeFileSync(dst, JSON.stringify(o, null, 2) + '\n', 'utf8');
  console.log('taken ' + aru.length);
  process.exit(0);
}
if (!nai.length) { console.log('mou-aru 0 added'); process.exit(0); }
o.permissions = o.permissions || {};
o.permissions.deny = (o.permissions.deny || []).concat(nai);
const t = JSON.stringify(o, null, 2) + '\n';
// 読み直し：足した行のほかは同じか（deny を元に戻すと元の字になるか）
const back = JSON.parse(t);
back.permissions.deny = d === undefined ? undefined : d;
if (d === undefined) delete back.permissions.deny;
if (p === undefined && Object.keys(back.permissions).length === 0) delete back.permissions;
if (JSON.stringify(back, null, 2) + '\n' !== s) { console.log('kurabe-chigau: not written'); process.exit(4); }
fs.writeFileSync(dst, t, 'utf8');
console.log('added ' + nai.length);
for (const x of nai) console.log('+\t' + x);
