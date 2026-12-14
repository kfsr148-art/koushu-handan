#!/usr/bin/env node
/* w706-kazoe-zero.js — 枠 706（#25・#26・#35）：篩の 0 件を「何を何件見て 0 件か」の数で示す／声の食い違い（文と声の台本の字が違う所）を数え直す。読むだけ。
   使い方： node tools/w706-kazoe-zero.js [--list]      （リポジトリ直下で。数秒）
   読む物： koushu-handan.html の ADV_W477（6048文）／tools/w458-check.js（篩）／voice-advice-dial.json（声の台本：声の名→字）／voice-used.txt（公開の台帳）／voice/advy/ と reports/voice-m4a-out の .m4a の名
   出す物： reports/w706-kazoe-zero.tsv（件ごと×方言ごと：見た文の数・篩の型ごとの件数・測った数の一文のある文の数・声の欠け）
            reports/w706-kazoe-voice.tsv（声が揃っていない部品の一覧：方言・人格・場面・案・部品の字・訳）
   件の場面：#25＝shosangen・daisangen／#26＝tsuiso（字一色）・shosushi・daisushi（四喜和）・churen・ryuiso・chinroto／#35＝chanta・ipeko・pinfu・yakuhai・yakuhai1・yakuhai2・warui（悪い配牌）
   声の見方：本体 advWSegs と同じ切り方。文を {n}{m}{turn}{cut}{yomi}{lab}{lab2}{keep} で切り、字のある切れ端ごとに声の名 advy-<advHash(字)> を作る。
     台本に無い／台本の字が切れ端と違う／公開の台帳（voice-used.txt）に無い／.m4a が無い、のどれかを「揃っていない」と数える。入れ物の声（{n} など）は数えない。 */
'use strict';
const fs = require('fs'), path = require('path');
const L = require('./w706-kazoe-lib.js');
const W = require('./w458-check.js');
const GROUPS = [['#25 三元', ['shosangen', 'daisangen']], ['#26 役満', ['tsuiso', 'shosushi', 'daisushi', 'churen', 'ryuiso', 'chinroto']], ['#35 特殊な形', ['chanta', 'ipeko', 'pinfu', 'yakuhai', 'yakuhai1', 'yakuhai2', 'warui']]];
const MEAS = /(約[0-9０-９,，.]+点|[0-9０-９]+(\.[0-9]+)?[％%]|[0-9０-９]+割|[0-9０-９]+pt)/;   // 測った数の一文
function advHash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ('00000000' + h.toString(16)).slice(-8); }
const dial = JSON.parse(fs.readFileSync(path.join(L.ROOT, 'voice-advice-dial.json'), 'utf8'));
const used = new Set(fs.readFileSync(path.join(L.ROOT, 'voice-used.txt'), 'utf8').split(/\r?\n/).map(s => s.trim().replace(/\.(m4a|wav\.wav|wav)$/, '')).filter(Boolean));
/* 声の置き場：voice/advy/<名の頭の一字>/<名>.m4a（公開の分）と reports/voice-m4a-out（雲が返した直後の分）。直下には無い */
const disk = new Set();
function addDir(d) { try { fs.readdirSync(d).filter(f => /\.m4a$/.test(f)).forEach(f => disk.add(f.slice(0, -4))); } catch (e) { /* 無ければ飛ばす */ } }
try { fs.readdirSync(path.join(L.ROOT, 'voice', 'advy')).forEach(x => addDir(path.join(L.ROOT, 'voice', 'advy', x))); } catch (e) { /* 無ければ飛ばす */ }
addDir(path.join(L.ROOT, 'reports', 'voice-m4a-out'));
function pieces(text) { return String(text).split(/(\{(?:n|m|turn|cut|yomi|lab|lab2|keep)\})/).filter(p => p && !/^\{[a-z0-9]+\}$/.test(p) && /[^\s、。！？「」『』（）…・ー,.!?]/.test(p)); }
function voiceMiss(text) {
  const out = [];
  pieces(text).forEach(p => {
    const nm = 'advy-' + advHash(p);
    if (!Object.prototype.hasOwnProperty.call(dial, nm)) out.push([p, '台本に無い']);
    else if (dial[nm] !== p) out.push([p, '台本の字が違う（' + dial[nm].slice(0, 20) + '）']);
    else if (!used.has(nm)) out.push([p, '公開の台帳に無い']);
    else if (!disk.has(nm)) out.push([p, '.m4a が無い']);
  });
  return out;
}
const rows = L.rowsOf(L.loadW477()); const stdBy = L.stdIndex(rows);
const T = [['件', '方言', '見た文の数', '引っかかった文', '篩の型ごと', '測った数の一文のある文', '見た部品（字のある切れ端）', '声が揃っていない部品', '内訳']];
const V = [['件', '方言', '人格', '場面', '案', '部品の字', '訳']];
const tot = {};
GROUPS.forEach(g => {
  const sub = rows.filter(r => g[1].indexOf(r.scene) >= 0);
  L.DIALS.concat(['全部']).forEach(d => {
    const rs = d === '全部' ? sub : sub.filter(r => r.dial === d);
    let hit = 0, meas = 0, parts = 0, miss = 0; const ty = {}, why = {};
    rs.forEach(r => {
      const hs = L.fixedHits(r, stdBy[r.persona + '|' + r.scene + '|' + r.variant]); if (hs.length) hit++; hs.forEach(h => { ty[h.type] = (ty[h.type] || 0) + 1; });
      if (MEAS.test(r.text)) meas++;
      parts += pieces(r.text).length;
      voiceMiss(r.text).forEach(m => { miss++; why[m[1].replace(/（.*/, '')] = (why[m[1].replace(/（.*/, '')] || 0) + 1; if (d !== '全部') V.push([g[0], L.DIAL_JA[r.dial], L.PERSONA_JA[r.persona], r.scene, r.variant, m[0], m[1]]); });
    });
    T.push([g[0] + '（' + g[1].join('・') + '）', d === '全部' ? '全部' : L.DIAL_JA[d], rs.length, hit, JSON.stringify(ty), meas, parts, miss, JSON.stringify(why)]);
  });
});
fs.writeFileSync(L.outPath('w706-kazoe-zero.tsv'), L.tsv(T), 'utf8');
fs.writeFileSync(L.outPath('w706-kazoe-voice.tsv'), L.tsv(V), 'utf8');
T.slice(1).filter(r => r[1] === '全部').forEach(r => console.log(r[0] + '：見た文 ' + r[2] + '・篩に引っかかった ' + r[3] + ' ' + r[4] + '・測った数の一文 ' + r[5] + '・部品 ' + r[6] + '・声が揃っていない ' + r[7] + ' ' + r[8]));
const all = rows; let pa = 0, pm = 0; all.forEach(r => { pa += pieces(r.text).length; pm += voiceMiss(r.text).length; });
console.log('参考（ADV_W477 の全部）：文 ' + all.length + '・部品 ' + pa + '・声が揃っていない ' + pm);
console.log('→ reports/w706-kazoe-zero.tsv ・ reports/w706-kazoe-voice.tsv（' + (V.length - 1) + '行）');
if (process.argv.includes('--list')) V.slice(1, 41).forEach(r => console.log(r.join(' ｜ ')));
