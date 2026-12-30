// 紙 1944：甲の名簿（meibo.tsv）の字を、声を作る前に全部カタカナの読みにする（紙 1870 の yomi.js と同じ決め）。
//   ＊元は say()（voice-advice-persona.js）を通した字。かなの語はそのままカタカナ、漢字・数・英字の残る語だけ SudachiPy（kire.py・紙 1870 と同じ辞書）で読む。
//   ＊麻雀の言葉（tools/voice-yomi-gate.js の MJ）は先に読みに替える（読みが幾つも在る言葉は一つ目。和了は後ろが り・る・れ・ら・ろ なら アガ）。
//   ＊助詞の は・へ・を は ワ・エ・オ。句読点は 、。！？ だけ残し（…・―は 、）、ほかの記号は落とす。
//   ＊決めの表 kime.tsv（名<TAB>語の番号<TAB>決めた読み<TAB>訳）があれば、その語の読みを上書きする。
//   使い方: node yomi1944.js <wt> <sudachi の置き場> [--tokens tokens.tsv] [--write daihon.txt]
//     --tokens：漢字・数・英字の語を一つずつ（名・番号・語・SudachiPy の読み・前後の字）書く（下請けに渡す表）
//     --write：台本（名.wav.wav<TAB>カタカナ）を書く。漢字・数・英字の残りが 0 でなければ書かない
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const [WT, SUD] = process.argv.slice(2);
const argv = process.argv.slice(2), opt = n => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const D = __dirname;
const gate = fs.readFileSync(path.join(WT, 'tools/voice-yomi-gate.js'), 'utf8');
const MJ = eval('(' + gate.match(/const MJ = (\{[\s\S]*?\n\});/)[1] + ')');
const KANJI = /[\u3400-\u9fff々〆ヶ]/, ODD = /[0-9０-９A-Za-zＡ-Ｚａ-ｚ%％]/;
const kata = s => s.replace(/[\u3041-\u3096]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
const rows = fs.readFileSync(path.join(D, 'meibo.tsv'), 'utf8').split('\n').filter(Boolean).map(l => { const c = l.split('\t'); return { name: c[0], dials: c[1], kind: c[2], text: c[3], say: c[4] }; });
const kime = new Map();
if (fs.existsSync(path.join(D, 'kime.tsv'))) fs.readFileSync(path.join(D, 'kime.tsv'), 'utf8').split('\n').filter(l => l && l[0] !== '#').forEach(l => { const c = l.split('\t'); kime.set(c[0] + '#' + c[1], c[2]); });
// 麻雀の言葉を先に読みに替える（長い語から）。替えた所は 〔読み〕 で包み、SudachiPy に切らせない
const mjKeys = Object.keys(MJ).sort((a, b) => b.length - a.length);
function preMJ(s) {
  let out = '', i = 0;
  while (i < s.length) {
    const k = mjKeys.find(k => s.startsWith(k, i));
    if (k) { const alts = MJ[k].split('/'); let r = alts[0]; if (k === '和了' && /^[りるれらろ]/.test(s.slice(i + k.length))) r = 'アガ'; out += '〔' + r + '〕'; i += k.length; continue; }
    out += s[i]; i++;
  }
  return out;
}
const src = rows.map(r => r.name + '\t' + preMJ(r.say).replace(/〔[^〕]*〕/g, m => m)).join('\n') + '\n';
const res = cp.execFileSync('python', ['-I', path.join(D, 'kire.py'), SUD], { input: src, maxBuffer: 1 << 28 }).toString('utf8');
const toks = new Map(); res.split('\n').filter(Boolean).forEach(l => { const i = l.indexOf('\t'); toks.set(l.slice(0, i), JSON.parse(l.slice(i + 1))); });
const tokRows = [], out = []; let left = 0, nTok = 0;
for (const r of rows) {
  const t = toks.get(r.name); if (!t) throw new Error('切れていない ' + r.name);
  // 〔…〕 は SudachiPy が記号と字に切るので、繋ぎ直す
  const ws = []; let inB = null;
  for (const [sf, rd, p1, p2] of t) {
    if (inB !== null) { if (sf === '〕') { ws.push({ sf: '〔' + inB + '〕', rd: inB, mj: true }); inB = null; } else inB += sf; continue; }
    if (sf === '〔') { inB = ''; continue; }
    ws.push({ sf, rd, p1, p2 });
  }
  let line = '';
  ws.forEach((w, i) => {
    let y;
    if (w.mj) y = w.rd;
    else if (/^[、。！？]$/.test(w.sf)) y = w.sf;
    else if (/^[…‥―─]+$/.test(w.sf)) y = '、';
    else if (/^[ー〜～]+$/.test(w.sf)) y = 'ー';   // 紙 1944：「すー」の ー を SudachiPy が記号に切るので、落とさず長音に残す
    else if (w.p1 === '補助記号' || w.p1 === '空白') y = '';
    else if (w.p1 === '助詞' && w.sf in { 'は': 1, 'へ': 1, 'を': 1 }) y = { 'は': 'ワ', 'へ': 'エ', 'を': 'オ' }[w.sf];
    else if (KANJI.test(w.sf) || ODD.test(w.sf)) {
      nTok++;
      const k = kime.get(r.name + '#' + i);
      y = k != null ? k : kata(w.rd);
      const ctx = ws.slice(Math.max(0, i - 4), i).map(x => x.sf).join('') + '【' + w.sf + '】' + ws.slice(i + 1, i + 5).map(x => x.sf).join('');
      tokRows.push([r.name, i, w.sf, kata(w.rd), ctx, r.dials]);
    }
    else y = kata(w.sf);
    line += y;
  });
  line = line.replace(/、+/g, '、').replace(/^、/, '').replace(/、([。！？])/g, '$1');
  if (KANJI.test(line) || ODD.test(line) || /[^ァ-ヴー、。！？]/.test(line)) left++;
  out.push([r.name, line]);
}
console.log('行', rows.length, '漢字・数・英字の語', nTok, '決めで上書き', kime.size, 'カタカナでない字が残る行', left);
if (opt('--tokens')) { fs.writeFileSync(path.join(D, opt('--tokens')), tokRows.map(x => x.join('\t')).join('\n') + '\n'); console.log('書いた', opt('--tokens'), tokRows.length); }
fs.writeFileSync(path.join(D, 'yomi-all.tsv'), out.map(x => x.join('\t')).join('\n') + '\n');
const bad = out.filter(x => KANJI.test(x[1]) || ODD.test(x[1]) || /[^ァ-ヴー、。！？]/.test(x[1]));
bad.slice(0, 10).forEach(x => console.log('残る', x[0], x[1].slice(0, 60)));
if (opt('--write')) { if (bad.length) { console.log('残りがあるので書かない'); process.exitCode = 1; } else { fs.writeFileSync(path.join(D, opt('--write')), out.map(x => x[0] + '.wav.wav\t' + x[1]).join('\n') + '\n'); console.log('書いた', opt('--write')); } }
