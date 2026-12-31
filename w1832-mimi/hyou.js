#!/usr/bin/env node
/* hyou.js — 耳打ちの表 ADV_MIMI（紙 1832）を w1825-mimi/tooru.tsv の 1,089 行から作る（紙 1842：w1842-mimi/hazusu.tsv の行は外す）。
   紙 1974：w1840-mimi2/kaeri/ の続き（標準と七方言・幼児 yoji は入れない）を足し、場面を 27（ア〜ナ・エは E1〜E7）にした。
   紙 1979：w1868-mimi3/kaeri/ の九枚（よく出る手）と w1840-mimi2/kaeri/yoji.tsv（幼児の続き）を足した（w1979-mimi3/kazoe.js・hazusu.tsv）。
     今のエの行は E7 に入れる（w1840-mimi2/bamen2.js の決め・kaeri の E7 の番号は今のエの続き）。声の無い名を使う行は w1974-mimi2/hazusu.tsv で外す。
   形：{方言:{人格:{場面:[文…]}}}。文＝tmpl（［牌］を {cut}／{keep} にした字）。固の行だけ ["p1", tmpl]（その牌が切る牌＝エは残す牌と同じ時だけ出す）。
     牌の無い固の行（チ 九種九牌）は字のまま（いつでも出す）。
   使い方  node w1832-mimi/hyou.js          … 行を一行で出す（stdout）
           node w1832-mimi/hyou.js --check  … 部品 40-advice-text.js.part の ADV_MIMI の一行がこれと一字も違わないか（違えば終了 1） */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const readTsv = p => { const L = fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean), H = L.shift().split('\t'); return L.map(l => { const c = l.split('\t'), o = {}; H.forEach((k, i) => { o[k] = c[i] === undefined ? '' : c[i]; }); return o; }); };
const allRows = readTsv(path.join(ROOT, 'w1825-mimi', 'tooru.tsv'));
/* 紙 1842：声の違いが見つかった片を使う行は w1842-mimi/hazusu.tsv に並べて表から外す（tooru.tsv と声の台本は変えない）。一つの行に当たらない鍵は誤り */
const rowKey = r => r.persona + '|' + r.dial + '|' + r.scene + '|' + r.no;
const keysOf = p => new Set(fs.existsSync(p) ? fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean).slice(1).map(l => l.split('\t').slice(0, 4).join('|')) : []);
const hazusu = keysOf(path.join(ROOT, 'w1842-mimi', 'hazusu.tsv'));
hazusu.forEach(k => { if (allRows.filter(r => rowKey(r) === k).length !== 1) throw new Error('外す行が tooru.tsv の一行に当たらない ' + k); });
const rows0 = allRows.filter(r => !hazusu.has(rowKey(r)));
/* 紙 1974：続きの行（w1974-mimi2/kazoe.js と同じ読み）。声の無い名を使う行は w1974-mimi2/hazusu.tsv で外す */
const K = require(path.join(ROOT, 'w1974-mimi2', 'kazoe.js'));
const zokuAll = K.rows();
const hazusu2 = keysOf(path.join(ROOT, 'w1974-mimi2', 'hazusu.tsv'));
hazusu2.forEach(k => { if (zokuAll.filter(r => rowKey(r) === k).length !== 1) throw new Error('外す行が kaeri の一行に当たらない ' + k); });
const zoku = zokuAll.filter(r => !hazusu2.has(rowKey(r)));
/* 紙 1979：よく出る手の耳打ち（w1868-mimi3/kaeri の九枚）と幼児の続き（w1840-mimi2/kaeri/yoji.tsv）を足す（w1979-mimi3/kazoe.js と同じ読み）。
   声の無い名を使う行は w1979-mimi3/hazusu.tsv で外す（鍵は 元|人格|方言|場面|番号） */
const K3 = require(path.join(ROOT, 'w1979-mimi3', 'kazoe.js'));
const zoku3All = K3.rows();
const keysOf3 = p => new Set(fs.existsSync(p) ? fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean).slice(1).map(l => l.split('\t').slice(0, 5).join('|')) : []);
const hazusu3 = keysOf3(path.join(ROOT, 'w1979-mimi3', 'hazusu.tsv'));
hazusu3.forEach(k => { if (zoku3All.filter(r => K3.rowKey(r) === k).length !== 1) throw new Error('外す行が w1979-mimi3 の元の一行に当たらない ' + k); });
const zoku3 = zoku3All.filter(r => !hazusu3.has(K3.rowKey(r)));
const DIALS = ['std', 'osaka', 'kyoto', 'hakata', 'miyazaki', 'aomori', 'okinawa', 'bushi', 'yoji'];
const TONES = ['butler', 'strategist', 'blunt', 'lady', 'french', 'ichihime', 'sensei'];
const SCENES = ['ア', 'イ', 'ウ', 'E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'オ', 'カ', 'キ', 'ク', 'ケ', 'コ', 'サ', 'シ', 'ス', 'セ', 'ソ', 'タ', 'チ', 'ツ', 'テ', 'ト', 'ナ'];
const OLD6 = ['ア', 'イ', 'ウ', 'エ', 'オ', 'カ'];
const sceneOf = r => (r.scene === 'エ' ? 'E7' : r.scene);
const rows = rows0.concat(zoku, zoku3);
const seen = new Set(); rows.forEach(r => { const k = r.persona + '|' + r.dial + '|' + sceneOf(r) + '|' + r.tmpl; if (seen.has(k)) throw new Error('同じ組に同じ文が二つ ' + k); seen.add(k); });   // 番号は今の行と続きで重なる所がある（今の行が欠けた組）ので、字で見る
const T = {};
DIALS.forEach(d => { T[d] = {}; TONES.forEach(t => { T[d][t] = {}; SCENES.forEach(s => { T[d][t][s] = []; }); }); });
rows.slice().sort((x, y) => DIALS.indexOf(x.dial) - DIALS.indexOf(y.dial) || TONES.indexOf(x.persona) - TONES.indexOf(y.persona) || SCENES.indexOf(sceneOf(x)) - SCENES.indexOf(sceneOf(y)) || (+x.no) - (+y.no)).forEach(r => {
  const s = sceneOf(r);
  if (!T[r.dial] || !T[r.dial][r.persona] || !T[r.dial][r.persona][s]) throw new Error('知らない組 ' + r.dial + ' ' + r.persona + ' ' + r.scene);
  T[r.dial][r.persona][s].push(r.kae === '固' && r.pai ? [r.pai, r.tmpl] : r.tmpl);
});
const line = '  const ADV_MIMI = ' + JSON.stringify(T) + ';   // 紙 1832・1974・1979：耳打ち（w1825-mimi/tooru.tsv の ' + allRows.length.toLocaleString('en-US') + ' 行から w1842-mimi/hazusu.tsv の ' + hazusu.size + ' 行を外した ' + rows0.length.toLocaleString('en-US') + ' 行＋w1840-mimi2/kaeri の ' + zokuAll.length.toLocaleString('en-US') + ' 行から w1974-mimi2/hazusu.tsv の ' + hazusu2.size + ' 行を外した ' + zoku.length.toLocaleString('en-US') + ' 行＋w1868-mimi3/kaeri と w1840-mimi2/kaeri/yoji の ' + zoku3All.length.toLocaleString('en-US') + ' 行から w1979-mimi3/hazusu.tsv の ' + hazusu3.size + ' 行を外した ' + zoku3.length.toLocaleString('en-US') + ' 行＝' + rows.length.toLocaleString('en-US') + ' 行・27 場面・w1832-mimi/hyou.js が作る・手で直さない）';
module.exports = { line, rows, T, allRows, hazusu, rowKey, zoku, zokuAll, hazusu2, zoku3, zoku3All, hazusu3, SCENES, DIALS, TONES, sceneOf };
if (require.main === module) {
  if (process.argv.includes('--check')) {
    const part = fs.readFileSync(path.join(ROOT, 'parts', 'koushu-handan', '40-advice-text.js.part'), 'utf8').split(/\r?\n/);
    const got = part.filter(l => l.startsWith('  const ADV_MIMI = '));
    const n = rows.length, empty = [];
    /* 替の行が無い組：今の六場面は九つの方言ぜんぶ、続きの場面は yoji のほか（yoji の続きはこの紙では入れない）。E1〜E6 は yoji では E7（今のエ）へ落ちる
       紙 1979：幼児の続きを入れたので、yoji も 27 場面ぜんぶに替の行が要る */
    DIALS.forEach(d => TONES.forEach(t => SCENES.forEach(s => {
      const need = true;
      if (need && !T[d][t][s].some(x => typeof x === 'string')) empty.push(d + '|' + t + '|' + s);
    })));
    const ok = got.length === 1 && got[0] === line && !empty.length;
    console.log('行 ' + n + '（今 ' + rows0.length + '＋続き ' + zoku.length + '＋よく出る手と幼児の続き ' + zoku3.length + '）／部品の ADV_MIMI の行 ' + got.length + '本・' + (got[0] === line ? '表と同じ' : '表と違う') + '／替の行が無い組 ' + empty.length + (empty.length ? '（' + empty.slice(0, 8).join(' ') + '）' : ''));
    process.exit(ok ? 0 : 1);
  }
  process.stdout.write(line + '\n');
}
