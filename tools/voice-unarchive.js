#!/usr/bin/env node
/* tools/voice-unarchive.js — 紙 1965：保管（voice-archived.txt・枝 voice-archive）へ移した声を、雲の声づくりで作り直して使う表へ戻す
   ＊一覧 voice-plan/unarchive.txt：一行一名（advy-xxxxxxxx・.wav.wav／.m4a は付いても付かなくても良い・# は注）。
   ＊make（tools/voice-m4a.js）：一覧の名だけは、保管の表に在っても dial・parts の名簿に残して作る（unarcList を使う）。
   ＊collect（voice-m4a.yml）：node tools/voice-unarchive.js <集めた声の所>
       一覧の名のうち、この走りで声が出来て（集めた所の直下に 名.m4a が在り）置き場（voice/…）にも入った名だけを、
       voice-archived.txt から外し voice-used.txt に足す（声と表の書き換えを同じ commit に載せる・check.js が間で落ちない）。
       声の出来なかった名（読みの関門で外れた名も）・一覧に無い名は表に触らない。書き換えた名を一行ずつ出す。
   ＊ROOT は今いる所（collect の段は倉の根で呼ぶ）。--root <道> で替えられる（写しの倉での試しに使う）。 */
'use strict';
const fs = require('fs'), path = require('path');
const stemOf = s => s.trim().replace(/[.]wav[.]wav$/, '').replace(/[.]m4a$/, '');
function unarcList(root) {
  const p = path.join(root, 'voice-plan', 'unarchive.txt');
  if (!fs.existsSync(p)) { return new Set(); }
  return new Set(fs.readFileSync(p, 'utf8').split(/\r?\n/).map(s => s.trim()).filter(s => s && s[0] !== '#').map(stemOf));
}
function unarchive(root, collected) {
  const want = unarcList(root); const moved = [];
  if (!want.size) { return moved; }
  const arcP = path.join(root, 'voice-archived.txt'), usedP = path.join(root, 'voice-used.txt');
  if (!fs.existsSync(arcP) || !fs.existsSync(usedP)) { return moved; }
  const VR = require(path.join(root, 'pack-site.js')).voiceRel;
  want.forEach(n => { const f = n + '.m4a'; const rel = VR(f) || f; if (fs.existsSync(path.join(collected, f)) && fs.existsSync(path.join(root, rel))) { moved.push(f); } });
  if (!moved.length) { return moved; }
  const mv = new Set(moved);
  const arcTxt = fs.readFileSync(arcP, 'utf8'); const eolA = /\r\n/.test(arcTxt) ? '\r\n' : '\n';
  const arcK = arcTxt.split(/\r?\n/).filter(l => !mv.has(l.trim()));
  const usedTxt = fs.readFileSync(usedP, 'utf8'); const eolU = /\r\n/.test(usedTxt) ? '\r\n' : '\n';
  const usedL = usedTxt.split(/\r?\n/); const tail = usedL.length && usedL[usedL.length - 1] === '' ? usedL.pop() : null; const have = new Set(usedL.map(s => s.trim()));
  moved.filter(f => !have.has(f)).sort().forEach(f => { let i = usedL.findIndex(l => l.trim() > f); if (i < 0) { i = usedL.length; } usedL.splice(i, 0, f); });   // 並びは今のまま、足す名だけ順の所へ差し込む
  if (tail !== null) { usedL.push(tail); }
  fs.writeFileSync(arcP, arcK.join(eolA)); fs.writeFileSync(usedP, usedL.join(eolU));
  return moved;
}
module.exports = { unarcList, unarchive, stemOf };
if (require.main === module) {
  const a = process.argv.slice(2); const ri = a.indexOf('--root'); let root = process.cwd();
  if (ri >= 0) { root = path.resolve(a[ri + 1]); a.splice(ri, 2); }
  unarchive(root, path.resolve(a[0] || 'collected')).forEach(f => console.log(f));
}
