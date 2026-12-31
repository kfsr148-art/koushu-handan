#!/usr/bin/env node
// w2007-akashi/akashi.js（紙 2007・掘り出し blocker-validator の働きを、こちらの字で書いた物）
// 「止まった・人手待ち」と言う返りに、五つの欄が在るかを見る。読むだけ。札・紙・印・列・台帳には何も書かない。
//
// 五つの欄（決まった形・返りの終わりの近くに置く）：
//   止まり：
//   - 何：<何が止まっているか>
//   - 出た字：<出た字そのもの（``` か 「」 で囲む）>
//   - 試した道：<道> ×<回数>／<道> ×<回数>   （打ち直していなければ「打ち直していない ×0」）
//   - 次：<次に試す物> か <HH:MM>（その刻に見る）
//   - 足りない：<足りない物（誰の手・どの許し・どの答え）>
//   安全の決めや許しで断られた時は「試した道」の代わりに：
//   - 断り：<断った物（見張り・許し・安全の断り）>
//   - 誰の許し：<本人 など>
//
// 決まった形が無い返り（今までの返り）は、本文から五つを探す（見分けの字は下の MIWAKE）。
//
// 使い方：
//   node akashi.js miru <返りのファイル> [--kai N]       … 五つの欄を見て、通す／書き足しを一行で出す（N＝もう書き足させた回数）
//   node akashi.js miru <返り> --jou <覚えの置き場> --kagi <枠>  … 書き足させたかを <置き場>/<枠>.kai に持つ（渡した置き場だけに書く）
//   終わりの番号：0＝通す（欠けの名つきも 0）・3＝書き足し・2＝使い方の誤り
//   require('./akashi.js') → { yomu, kiru, michiKazu, kagiMichi, RAN }

'use strict';
const fs = require('fs');

const RAN = ['nani', 'ji', 'michi', 'tsugi', 'tarinai'];
const NA = { nani: '何', ji: '出た字', michi: '試した道と回数', tsugi: '次（試す物か時刻）', tarinai: '足りない物', dare: '誰の許し' };

// 決まった形の見出し（欄の名 → 鍵）
const MIDASHI = [
  [/^何$/, 'nani'], [/^(出た字|返った字)$/, 'ji'], [/^試した道$/, 'michi'],
  [/^次$/, 'tsugi'], [/^足りない(物)?$/, 'tarinai'], [/^断り$/, 'kotowari'], [/^誰の許し$/, 'dare'],
];

// 決まった形の無い返りを読む時の見分け（今までの返り 143 件の書きぶりから）
const MIWAKE = {
  nani: /止ま(っ|り|る)|止め(まし|られ)|でき(ない|ません|なかった)|通ら(ない|ず|なかった)|落ち(た|ました)|断ら|弾(き|か)|打(て|っ)ていません|押(せ|し)ていません|走らせていません|残っ(て|た)/,
  ji: /```|「[^」\n]{8,}」|`[^`\n]{12,}`|出た字|返った字|終わりの番号 ?[0-9]+|exit ?[0-9]+|[Ee]rror|fatal:/,
  michi: /試し(た|ました|て)|打ち直|やり直|[0-9０-９]+ ?回(目|打|試|や|まで|とも|続)?|別の(書き方|道|道具)|代わりに|再び|もう一度/,
  tsugi: /次の手|次に|続き(で|は|：|:)|残り ?[0-9]+ ?件|[0-9]{1,2}:[0-9]{2}|[0-9]+ ?分(後|たて|待)|〜?[0-9]+ ?分で|時刻|外れ(た後|たら|ます)|から(進め|打)/,
  tarinai: /足りな|要(る|ります|ります。)|必要|本人(に|が)(し|して|見|決|消|押|足|貼)|許しが|決めてください|待ち|無いので|ありません。?$|入っていない|在りません/m,
};
const KOTOWARI = /見張り|断ら(れ|れた)|弾(き|かれ)|止めました（|permission|denied|安全の(断り|決め)|auto mode|許しの決まり|権限/;
const DARE = /本人|見張りの持ち主|許しを足す|許しの決まり|だけが足す/;
// 裏の無い言い分（自信を証拠の代わりにしている書き方）
const URANASHI = /はず(です|だ|。)|らしい|と思(う|います)|たぶん|おそらく|かもしれ/;
// 裏になる物（道・番号・命令・数・出た字）
const URA = /```|「[^」]+」|`[^`]+`|[0-9a-f]{7,40}\b|[A-Za-z0-9_.-]+\.(js|ps1|md|json|txt|tsv|yml)\b|[0-9]{1,2}:[0-9]{2}|exit ?[0-9]+/;

// 試した道：「名を変えただけの同じやり直し」を一つにする鍵
function kagiMichi(s) {
  return String(s)
    .replace(/[×xX] ?[0-9]+ ?回?\s*$/, '')
    .replace(/「[^」]*」|"[^"]*"|'[^']*'/g, '「」')          // 包んだ名・題・合言葉の違いは見ない
    .replace(/\b[0-9a-f]{7,40}\b/g, '#')                     // commit の番号
    .replace(/[A-Za-z0-9_-]+\.(js|ps1|md|json|txt|tsv|yml|sh)\b/g, 'F.$1')  // ファイルの名の違い（拡げ子が同じなら同じ）
    .replace(/[A-Za-z]*[0-9][A-Za-z0-9_.-]*/g, '#')          // w1924-1・backup-2・v12 など番号入りの名
    .replace(/[\s　・、。（）()]+/g, '')
    .toLowerCase();
}

// 「道 ×N／道 ×N」を読んで、同じ鍵をまとめた回数を返す
function michiKazu(s) {
  const kiri = String(s || '').split(/[／/;；]|\s→\s/).map(x => x.trim()).filter(Boolean);
  const m = new Map();
  for (const k of kiri) {
    const n = (k.match(/[×xX] ?([0-9]+)/) || [])[1];
    const key = kagiMichi(k);
    if (!key) continue;
    const e = m.get(key) || { michi: k, kai: 0, nakama: 0 };
    e.kai = Math.max(e.kai, n === undefined ? 1 : Number(n));   // 名を変えただけの同じ道は一回（多い方の回数）として数える
    e.nakama++;
    m.set(key, e);
  }
  return { michi: [...m.values()], kazu: [...m.values()].reduce((a, e) => a + e.kai, 0) };
}

// 返りの字から止まりの所を切り出す：「止まり：」の形が在ればそこ、無ければ本文全部
function kirida(text) {
  const t = String(text).replace(/\r\n/g, '\n');
  const i = t.search(/^#*\s*止まり[：:]\s*$/m);
  if (i < 0) return { kata: false, honbun: t };
  const ato = t.slice(i).split('\n').slice(1);
  const gyo = [];
  for (const g of ato) { if (/^(MARK:|確かめ：|出るはず：|#)/.test(g)) break; gyo.push(g); }
  return { kata: true, honbun: gyo.join('\n') };
}

function yomu(text) {
  const { kata, honbun } = kirida(text);
  const ran = {}, ji = {};
  if (kata) {
    let ima = null;
    for (const g of honbun.split('\n')) {
      const m = g.match(/^\s*[-*]\s*([^：:]+)[：:]\s*(.*)$/);
      const hit = m && MIDASHI.find(([re]) => re.test(m[1].trim()));
      if (hit) { ima = hit[1]; ji[ima] = m[2].trim(); }
      else if (ima && g.trim()) ji[ima] += '\n' + g;          // 次の行に続く出た字（``` の中など）
    }
    for (const k of RAN) ran[k] = !!(ji[k] && ji[k].replace(/[`「」\s]/g, '').length);
  } else {
    for (const k of RAN) ran[k] = MIWAKE[k].test(honbun);
  }
  const kotowari = kata ? !!(ji.kotowari && ji.kotowari.trim()) || KOTOWARI.test(ji.nani || '') || KOTOWARI.test(ji.ji || '') : KOTOWARI.test(honbun);
  const dare = kata ? !!(ji.dare && ji.dare.trim()) : DARE.test(honbun);
  // 裏の無い言い分：欄ごとに、裏の無い書き方で、裏になる物が一つも無ければ「確かめていない」
  const tashikame = [];
  if (kata) for (const k of RAN) if (ji[k] && URANASHI.test(ji[k]) && !URA.test(ji[k])) tashikame.push(k);
  if (kata && ji.ji && !/```|「|`/.test(ji.ji)) tashikame.push('ji');   // 囲みの無い出た字は言い換えかもしれない
  const mk = kata ? michiKazu(ji.michi) : null;
  return { kata, ran, kotowari, dare, ji, michi: mk, tashikame: [...new Set(tashikame)] };
}

// 通す／書き足し を決める。kai＝この止まりにもう書き足させた回数。止めるのは一回だけ。
function kiru(text, kai = 0) {
  const y = yomu(text);
  // 断られた止まりは「試した道」「次」を求めない。断られた字と誰の許しが要るかだけ
  // 決まった形の無い今までの返りでは「誰の許し」を本文から見分けられない（人の読み 27 件で 6 件を間違って止めた）ので求めない
  const iru = y.kotowari ? (y.kata ? ['nani', 'ji', 'dare'] : ['nani', 'ji']) : RAN.slice();
  const ari = Object.assign({}, y.ran, { dare: y.dare });
  const kake = iru.filter(k => !ari[k]);
  const tsuke = y.tashikame.map(k => `${NA[k]}（確かめていない）`);
  if (!kake.length) return { kotae: 'tosu', kai, kake, tsuke, y, ichigyo: '通す' + (tsuke.length ? '：' + tsuke.join('・') : '') };
  if (kai < 1) {
    const tanomi = y.kotowari
      ? `書き足して：断られた字そのものと、誰の許しが要るかを書く（${kake.map(k => NA[k]).join('・')}）。別の道は試さない。`
      : `書き足して：${kake.map(k => NA[k]).join('・')} が無い。一回だけ書き足して出し直す。`;
    return { kotae: 'kakitashi', kai, kake, tsuke, y, ichigyo: tanomi };
  }
  return { kotae: 'tosu-kake', kai, kake, tsuke, y, ichigyo: '通す（欠け：' + kake.map(k => NA[k]).join('・') + '）' };
}

module.exports = { yomu, kiru, michiKazu, kagiMichi, RAN, NA, MIWAKE, KOTOWARI };

if (require.main === module) {
  const a = process.argv.slice(2), o = {}, p = [];
  for (let i = 0; i < a.length; i++) { if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true; else p.push(a[i]); }
  if (p[0] !== 'miru' || !p[1]) { console.error('使い方：node akashi.js miru <返り> [--kai N] [--jou <覚え.json> --kagi <枠>]'); process.exit(2); }
  const text = fs.readFileSync(p[1], 'utf8');
  // 覚え：--jou は置き場（dir）。枠ごとに <枠>.kai を一つ持つので、同時に何人が見ても書き合わない
  let kai = Number(o.kai || 0), jf = null;
  if (o.jou && o.kagi) { jf = require('path').join(o.jou, String(o.kagi).replace(/[^A-Za-z0-9_-]/g, '_') + '.kai'); kai = fs.existsSync(jf) ? 1 : 0; }
  const r = kiru(text, kai);
  if (jf && r.kotae === 'kakitashi') { try { fs.writeFileSync(jf, new Date().toISOString(), { flag: 'wx' }); } catch (e) { if (e.code !== 'EEXIST') throw e; } }
  console.log(r.ichigyo);
  process.exit(r.kotae === 'kakitashi' ? 3 : 0);
}
