#!/usr/bin/env node
/* w732-furui.js — 枠 732（棚 #25・#26・#35・#36）の数え。読むだけ（本体・声の台本は書き替えない）。w706 の台本は書き替えず、w706-kazoe-lib.js と w458-check.js を呼んで足す。
   使い方： node tools/w732-furui.js [本体の html] [--list]      （リポジトリ直下で。数秒。既定は koushu-handan.html。W706_HTML でも替えられる）
   数える物：
     一 #35 の場面の文（ADV_W477 の chanta・ipeko・pinfu・yakuhai・yakuhai1・yakuhai2・warui）の篩。型ごと・方言ごと（w706-kazoe-zero.js と同じ当て方＝L.fixedHits）
     二 測った数の一文が付いた形の文（#25・#26・#35）：場面の文（案1・案2）の後ろに ADV_W706_NUM の一文（[0]・[1]）を繋いだ文に篩を回す。
        本体では別の行に出るが、続けて読まれるので一つの文として見る。「長さ」は繋いだせいで必ず増えるので、済みの条件の型からは外して別に出す。
        「数の一文で増えた」＝繋いだ文の咎めのうち、場面の文だけの咎めに無い物。
     三 方言どうし同じ字（全部の人格×全部の方言）：ADV_W477 に本体と同じ道で num-<場面>-<i> を足した表で、同じ人格・同じ鍵・同じ案の文が、
        標準と違う字で二つ以上の方言で同じになる物（w706-kazoe-onaji.js の一と同じ決め。数の一文の行も入る）。参考に「標準と同じ字の方言」も数える。
     四 #36 二つの案に同じ色の語：同じ方言・人格・場面の 案1 と 案2 の両方に入っている、人格の語（y1201-w456）か方言の語（y1202-w461）の数（字の形は w706-kazoe-hyaku.js と同じ＝括弧を外し「／」で割り 3 字以上）。
   出す物： reports/w732-furui.tsv（数のまとめ）・reports/w732-hits.tsv（引っかかった物の一覧）。W706_OUT で置き場を替えられる。 */
'use strict';
const fs = require('fs'), path = require('path');
const L = require('./w706-kazoe-lib.js');
const argHtml = process.argv.slice(2).find(x => !/^--/.test(x));
const html = fs.readFileSync(argHtml || L.HTML, 'utf8');
function loadConst(name) {
  const i = html.indexOf('const ' + name + ' = '); if (i < 0) throw new Error(name + ' が見つからない');
  const e = html.indexOf('\n', i);
  return Function('return ' + html.slice(i + ('const ' + name + ' = ').length, e).replace(/;\s*$/, ''))();
}
const W477 = L.loadW477(html), NUM = loadConst('ADV_W706_NUM');
const G25 = ['shosangen', 'daisangen'], G26 = ['tsuiso', 'shosushi', 'daisushi', 'churen', 'ryuiso', 'chinroto'], G35 = ['chanta', 'ipeko', 'pinfu', 'yakuhai', 'yakuhai1', 'yakuhai2', 'warui'];
const GROUPS = [['#25', G25], ['#26', G26], ['#35', G35]];
const rows = L.rowsOf(W477); const stdBy = L.stdIndex(rows);
const S = [['数え', '件', '方言', '見た文', '引っかかった文', '型ごと（所の数）']];
const H = [['数え', '件', '方言', '人格', '場所', '型', '訳', '文']];
const cnt = (o, k, n) => { o[k] = (o[k] || 0) + (n || 1); };
const DIAL_ALL = L.DIALS.concat(['全部']);

/* 一 #35 の場面の文 */
const out1 = {};
GROUPS.forEach(g => {
  const sub = rows.filter(r => g[1].indexOf(r.scene) >= 0);
  DIAL_ALL.forEach(d => {
    const rs = d === '全部' ? sub : sub.filter(r => r.dial === d); let hit = 0; const ty = {};
    rs.forEach(r => {
      const hs = L.fixedHits(r, stdBy[r.persona + '|' + r.scene + '|' + r.variant]); if (hs.length) hit++;
      hs.forEach(h => { cnt(ty, h.type); if (d !== '全部') H.push(['一 場面の文', g[0], L.DIAL_JA[d], L.PERSONA_JA[r.persona], 'ADV_W477.' + r.dial + '.' + r.persona + '.' + r.scene + '[' + (r.variant - 1) + ']', h.type, h.why, r.text]); });
    });
    S.push(['一 場面の文', g[0], d === '全部' ? '全部' : L.DIAL_JA[d], rs.length, hit, JSON.stringify(ty)]);
    if (d === '全部') out1[g[0]] = { n: rs.length, hit, ty };
  });
});

/* 二 測った数の一文が付いた形 */
const NOT_COND = ['長さ'];   // 繋いだせいで増える型（済みの条件の型ではない）
const key = h => h.type + '｜' + h.why;
/* 二の二：数の一文は本体では別の行（場面の文の {turn} の線の後ろ・場面の役の名を頭で言う作り＝w706-bun-an.md）。その作りから必ず出る二つ
   「線の後ろに足した文」「頭の結論を後でもう一度」を外し、字の直しで消せる咎め（意味の重なり・守りの話・語尾の続き・指示語 等）だけを数える */
const LAYOUT = /^(線の後ろに足した文|頭の結論を後でもう一度)/;
const out2 = {};
GROUPS.forEach(g => {
  const all = { n: 0, hit: 0, ty: {}, add: {}, len: 0, b: {}, soloLen: 0 };
  DIAL_ALL.forEach(d => {
    if (d === '全部') { S.push(['二 数の一文付き', g[0], '全部', all.n, all.hit, JSON.stringify(all.ty) + ' 数の一文で増えた ' + JSON.stringify(all.add) + '（長さ ' + all.len + ' は別）']); out2[g[0]] = all; return; }
    const rs = rows.filter(r => r.dial === d && g[1].indexOf(r.scene) >= 0); let n = 0, hit = 0; const ty = {}, add = {};
    rs.forEach(r => {
      const nums = ((NUM[d] || {})[r.persona] || {})[r.scene] || []; const sn = ((NUM.std || {})[r.persona] || {})[r.scene] || [];
      const sr = stdBy[r.persona + '|' + r.scene + '|' + r.variant];
      const base = {}; L.fixedHits(r, sr).forEach(h => cnt(base, key(h)));
      nums.forEach((x, i) => {
        if (!x) return; n++;
        const cr = Object.assign({}, r, { text: r.text + x }); const cs = sr && sn[i] ? Object.assign({}, sr, { text: sr.text + sn[i] }) : sr;
        const hs = L.fixedHits(cr, cs).filter(h => NOT_COND.indexOf(h.type) < 0); all.len += L.fixedHits(cr, cs).length - hs.length;
        const b = Object.assign({}, base); const nw = hs.filter(h => { const k = key(h); if (b[k]) { b[k]--; return false; } return true; });
        nw.filter(h => !LAYOUT.test(h.why)).forEach(h => { cnt(all.b, h.type); H.push(['二の二 字で消せる咎め', g[0], L.DIAL_JA[d], L.PERSONA_JA[r.persona], 'ADV_W706_NUM.' + d + '.' + r.persona + '.' + r.scene + '[' + i + ']（場面の案' + r.variant + 'に付けて）', h.type, h.why, cr.text]); });
        const solo = L.fixedHits(Object.assign({}, r, { text: x }), sn[i] ? Object.assign({}, sr || r, { text: sn[i] }) : null).filter(h => h.type === '長さ'); if (r.variant === 1) all.soloLen += solo.length;
        if (hs.length) hit++; hs.forEach(h => cnt(ty, h.type)); nw.forEach(h => { cnt(add, h.type); H.push(['二 数の一文で増えた', g[0], L.DIAL_JA[d], L.PERSONA_JA[r.persona], 'ADV_W477.' + d + '.' + r.persona + '.' + r.scene + '[' + (r.variant - 1) + ']＋ADV_W706_NUM.' + d + '.' + r.persona + '.' + r.scene + '[' + i + ']', h.type, h.why, cr.text]); });
      });
    });
    S.push(['二 数の一文付き', g[0], L.DIAL_JA[d], n, hit, JSON.stringify(ty) + ' 数の一文で増えた ' + JSON.stringify(add)]);
    all.n += n; all.hit += hit; Object.keys(ty).forEach(k => cnt(all.ty, k, ty[k])); Object.keys(add).forEach(k => cnt(all.add, k, add[k]));
  });
});

/* 三 方言どうし同じ字（数の一文の行も入れた表） */
const T3 = JSON.parse(JSON.stringify(W477));
Object.keys(NUM).forEach(d => { const tb = T3[d]; if (!tb) return; Object.keys(NUM[d]).forEach(t => { if (!tb[t]) return; Object.keys(NUM[d][t]).forEach(sc => (NUM[d][t][sc] || []).forEach((x, i) => { if (x) tb[t]['num-' + sc + '-' + i] = [x]; })); }); });
let slots3 = 0, same3 = 0, sameStd3 = 0, numSame3 = 0; const ds = L.DIALS.filter(d => d !== 'std');
Object.keys(L.PERSONA_JA).forEach(p => Object.keys(T3.std[p] || {}).forEach(s => (T3.std[p][s] || []).forEach((base, k) => {
  slots3++; const m = {};
  ds.forEach(d => { const t = (((T3[d] || {})[p] || {})[s] || [])[k]; if (!t) return; if (t === base) { sameStd3++; H.push(['三 標準と同じ字（参考）', '', L.DIAL_JA[d], L.PERSONA_JA[p], s + '[' + k + ']', '', '', t]); } else (m[t] = m[t] || []).push(d); });
  Object.keys(m).forEach(t => { if (m[t].length > 1) { same3++; if (/^num-/.test(s)) numSame3++; H.push(['三 方言どうし同じ字', '', m[t].map(d => L.DIAL_JA[d]).join('・'), L.PERSONA_JA[p], s + '[' + k + ']', '', '', t]); } });
})));
S.push(['三 方言どうし同じ字', '全部', '方言8', slots3 + '枠×8', same3, '数の一文の行で ' + numSame3 + '・参考：標準と同じ字の方言 ' + sameStd3]);

/* 四 #36 二つの案に同じ色の語 */
function words(file) { try { return (JSON.parse(fs.readFileSync(path.join(L.ROOT, 'reports', file), 'utf8')).entries || []).map(e => e.word); } catch (e) { return []; } }
const forms = w => String(w).replace(/（[^）]*）/g, '').split('／').map(s => s.trim()).filter(s => s.length >= 3);
/* 合いの手（「、」「。」で終わる形：とー、・だー、・しむさ。等）は、前の字がかなか「ー」なら別の語の尾（じょーとー、の「とー、」）なので数えない */
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasForm = (t, f) => /[、。]$/.test(f) ? new RegExp('(?<![ぁ-んー])' + esc(f)).test(t) : t.indexOf(f) >= 0;
let pairs4 = 0, hit4 = 0, words4 = 0; const by4 = {};
L.DIALS.forEach(d => Object.keys(W477[d] || {}).forEach(p => {
  const ws = words('y1201-w456-' + p + '.json').concat(d === 'std' ? [] : words('y1202-w461-' + d + '.json'));
  Object.keys(W477[d][p]).forEach(s => {
    const a = W477[d][p][s]; if (!a || a.length < 2) return; pairs4++;
    const both = Array.from(new Set(ws.filter(w => forms(w).some(f => hasForm(a[0], f)) && forms(w).some(f => hasForm(a[1], f)))));
    if (both.length) { hit4++; words4 += both.length; cnt(by4, L.DIAL_JA[d]); H.push(['四 二つの案に同じ色の語', '#36', L.DIAL_JA[d], L.PERSONA_JA[p], 'ADV_W477.' + d + '.' + p + '.' + s + '[0]・[1]', '', both.join('・'), a[0] + ' ／ ' + a[1]]); }
  });
}));
S.push(['四 二つの案に同じ色の語', '#36', '全部', pairs4 + '組', hit4, '語の数 ' + words4 + ' ' + JSON.stringify(by4)]);

fs.writeFileSync(L.outPath('w732-furui.tsv'), L.tsv(S), 'utf8');
fs.writeFileSync(L.outPath('w732-hits.tsv'), L.tsv(H), 'utf8');
GROUPS.forEach(g => console.log('一 ' + g[0] + ' 場面の文：見た ' + out1[g[0]].n + '・引っかかった ' + out1[g[0]].hit + ' ' + JSON.stringify(out1[g[0]].ty)));
GROUPS.forEach(g => { const o = out2[g[0]]; console.log('二 ' + g[0] + ' 数の一文付き：見た ' + o.n + '・引っかかった ' + o.hit + ' ' + JSON.stringify(o.ty) + '・数の一文で増えた ' + JSON.stringify(o.add) + '（長さ ' + o.len + ' は数えない）'); });
GROUPS.forEach(g => { const o = out2[g[0]]; S.push(['二の二 字で消せる咎め', g[0], '全部', o.n, Object.values(o.b).reduce((a, b) => a + b, 0), JSON.stringify(o.b) + '・数の一文だけの長さ（40字越え）' + o.soloLen]); console.log('二の二 ' + g[0] + ' 作りから出る二つを外した咎め：' + JSON.stringify(o.b) + '・数の一文だけで40字を越える ' + o.soloLen); });
fs.writeFileSync(L.outPath('w732-furui.tsv'), L.tsv(S), 'utf8');
console.log('三 方言どうし同じ字：' + slots3 + '枠×方言8 で ' + same3 + ' 件（うち数の一文の行 ' + numSame3 + '）・参考 標準と同じ字 ' + sameStd3);
console.log('四 #36 二つの案に同じ色の語：' + pairs4 + '組のうち ' + hit4 + ' 組（語 ' + words4 + '）');
console.log('→ ' + L.outPath('w732-furui.tsv') + ' ・ ' + L.outPath('w732-hits.tsv'));
