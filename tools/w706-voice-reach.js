#!/usr/bin/env node
/* 枠 706・707・708（2026-12-14）：「声を一度」の下準備。本体が今呼びうる字の声（advy-<8桁>）のうち、声の無い名を数える。読むだけ。
   使い方（リポジトリ直下で）: node tools/w706-voice-reach.js [出し先の名→字.json（既定 reports/w706-voice-add.json）]   （数秒）
   ＊tools/w549-reach.js は advCompose を全部の組で回す（一方言 1〜2分・全部は雲）。ここは字の表を静かに総なめにする：
     1 書いた文（ADV_W477。ADV_W706_NUM を足した後の表＝ADV_W706_VOICE を true にした時に鳴る「num-」の行も入る）を本体の advWSegs と同じ切り方
       （{n}{m}{turn}{cut}{yomi}{lab}{lab2}{keep} で切り、句読点だけの切れ端は声なし）で部品に割る。入れ物の値のうち牌でも色でもない字（一盃口の lab）も足す。
     2 判定の一言：advHeadCands を 方言（標準＋8）×人格7×語り口（n・d・t）×攻守×旗（なし・際どい・役満手前・国士）で回し、advHeadNorm した字の名。
     3 大物手の一言（advBigLine）と面白みの一言（ADV_OMO）の字の名。
   ＊本体は tools/w507-enumh.js で読む（改行を LF にした写しを一時の入れ物に作って KH で渡す。写しは終わりに消す）。
   ＊「声の無い」＝ voice/ の下・直下・reports/voice-m4a-out のどこにも .m4a が無く、voice-used.txt にも無い名。
   ＊種類：測った数の一文（num-）／語尾（reports/w706-fix-gobi.json の new の行）／書いた文の替え（reports/w706-fix-36.json の new の行）／
     書いた文（その他）／判定の一言（無い名のうち reports/w706-fix-onaji.json の new の字を含む物は「判定の一言の替え」）／大物手・面白み。
   ＊つなぎ（advConn）・方言の層で変わる部品の道の字は数えない（それは w549-reach.js を雲で：scratchpad/jobs/w549-reach-all.js）。 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.resolve(__dirname, '..');
const OUT = process.argv[2] || path.join(ROOT, 'reports', 'w706-voice-add.json');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w706v-'));
const kh = path.join(tmp, 'kh.html');
fs.writeFileSync(kh, fs.readFileSync(process.env.W706_HTML || path.join(ROOT, 'koushu-handan.html'), 'utf8').replace(/\r\n/g, '\n'));
process.env.KH = kh;
let X;
try { X = require('./w507-enumh.js'); } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { } }
const VP = require('./voice-path.js');
const disk = VP.listVoices(ROOT);
try { fs.readdirSync(path.join(ROOT, 'reports', 'voice-m4a-out')).forEach(f => disk.set(f, 'out')); } catch (e) { }
const used = new Set(fs.readFileSync(path.join(ROOT, 'voice-used.txt'), 'utf8').split(/\r?\n/).map(s => s.trim().replace(/\.(m4a|wav\.wav|wav)$/, '')).filter(Boolean));
const plan = JSON.parse(fs.readFileSync(path.join(ROOT, 'voice-advice-dial.json'), 'utf8'));
const hasM4a = n => disk.has(n + '.m4a');
const J = f => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'reports', f), 'utf8')); } catch (e) { return []; } };
const unq = s => { try { return JSON.parse(s); } catch (e) { return s; } };
const GOBI = new Set(J('w706-fix-gobi.json').map(x => unq(x.new)));
const FIX36 = new Set(J('w706-fix-36.json').map(x => x.new));
/* 判定の一言の替え：new を ' で切った字のうち old に無い物（6字以上） */
const ONAJI = []; J('w706-fix-onaji.json').forEach(x => { const o = new Set(String(x.old).split("'")); String(x.new).split("'").forEach(p => { if (p.length >= 6 && !o.has(p)) ONAJI.push(p); }); });
const nm = t => X.advDialVoice(t);
const SPLIT = /(\{(?:n|m|turn|cut|yomi|lab|lab2|keep)\})/;
const hasChar = p => /[^\s、。！？「」『』（）…・ー,.!?]/.test(p);
const pieces = t => String(t).split(SPLIT).filter(p => p && !/^\{[a-z0-9]+\}$/.test(p) && hasChar(p));
const names = new Map();   // 名 → {text, kind}（最初に当たった種類）
const add = (t, kind) => { const n = nm(t); if (!names.has(n)) names.set(n, { text: t, kind }); return n; };
/* 1 書いた文 */
const W = X.ADV_W477; let rowsAll = 0, rowsNum = 0; const rowMiss = { num: 0, w: 0 }, rowList = [];
const isMiss = n => !hasM4a(n) && !used.has(n);
for (const d in W) for (const t in W[d]) for (const s in W[d][t]) (W[d][t][s] || []).forEach((tx, i) => {
  if (!tx) return; const num = /^num-/.test(s); rowsAll++; if (num) rowsNum++;
  const kind = num ? '測った数の一文' : GOBI.has(tx) ? '語尾' : FIX36.has(tx) ? '書いた文の替え' : '書いた文（その他）';
  const ns = pieces(tx).map(p => add(p, kind));
  if (ns.some(isMiss)) { rowMiss[num ? 'num' : 'w']++; rowList.push([d, t, s, i, kind]); }
});
/* 入れ物の値で牌でも色でもない字：一盃口の lab（色の名＋「の」＋漢数字三つ） */
const KAN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
['萬子', '筒子', '索子'].forEach(su => { for (let n = 1; n <= 7; n++) add(su + 'の' + KAN[n] + KAN[n + 1] + KAN[n + 2], '書いた文（入れ物）'); });
/* 2 判定の一言 */
const DIALS = ['', 'miyazaki', 'hakata', 'osaka', 'kyoto', 'aomori', 'okinawa', 'bushi', 'yoji'];
for (const dial of DIALS) for (const tone of X.ADV_TONE_KEYS) for (const m of ['n', 'd', 't']) for (let fl = 0; fl < 4; fl++) for (const at of [true, false]) {
  X.setTone(tone, dial, m === 'd' ? 'dere' : m === 't' ? 'tsun' : ''); X.setFlags(fl === 1, fl === 2, fl === 3);
  X.advHeadCands(at, tone, dial, m).forEach(h => { const n = add(h, ONAJI.some(o => h.indexOf(o.replace(/[。！？]$/, '')) >= 0) ? '判定の一言の替え' : '判定の一言'); const v = names.get(n); if (!v.at) v.at = (dial || 'std') + ':' + tone + ':' + m + ':' + fl; });
  if (fl === 0 && m === 'n') { const b = X.advBigLine(tone, dial, at); if (b) add(b, '大物手の一言'); }
}
/* 3 面白みの一言 */
for (const k in X.ADV_OMO) for (const s in X.ADV_OMO[k]) (X.ADV_OMO[k][s] || []).forEach(t => { if (t) add(t, '面白みの一言'); });
/* 数え */
const kinds = {}, miss = {}; let have = 0, usedNoFile = 0, fileNoUsed = 0, inPlan = 0;
for (const [n, v] of names) {
  const k = kinds[v.kind] = kinds[v.kind] || { names: 0, miss: 0, chars: 0 }; k.names++;
  const h = hasM4a(n), u = used.has(n);
  if (h && u) have++; else if (u) usedNoFile++; else if (h) fileNoUsed++;
  if (!h && !u && v.at) { const g = v.at.split(':'); k.by = k.by || {}; const b = g[0] + ':' + g[2]; k.by[b] = (k.by[b] || 0) + 1; }
  if (!h && !u) { k.miss++; k.chars += v.text.length; miss[n] = v.text; if (plan[n] === v.text) inPlan++; }
}
/* 書き出し（窓の足し 2026-12-14）：判定の一言は advTalk が方言の層で字を替えるので、ここの静かな名は本体の名と合わない（関門 w549-reach.js が正）。出さない。
   OUT＝書いた文の部品（替え・語尾）／OUT の -num＝測った数の一文（ADV_W706_VOICE を true にした時の advWSegs の部品） */
const S = {}, SN = {}; Object.keys(miss).sort().forEach(n => { const k = names.get(n).kind; if (k === '測った数の一文') SN[n] = miss[n]; else if (!/^判定の一言/.test(k)) S[n] = miss[n]; });
fs.writeFileSync(OUT, JSON.stringify(S));
fs.writeFileSync(OUT.replace(/\.json$/, '-num.json'), JSON.stringify(SN));
let ch = 0; Object.values(S).forEach(t => { ch += t.length; });
console.log(JSON.stringify({ names: names.size, have, usedNoFile, fileNoUsed, miss: Object.keys(S).length, missChars: ch, missInPlanAlready: inPlan, kinds, rowsAll, rowsNum, rowMiss }, null, 1));
fs.writeFileSync(path.join(os.tmpdir(), 'koushu-w706v-rows.json'), JSON.stringify(rowList));
