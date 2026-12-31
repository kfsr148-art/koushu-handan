#!/usr/bin/env node
// w2007-akashi/tameshi.js（紙 2007 する事 4 の作り値）。node tameshi.js で全部を流し、合格の数を出す。
// 覚えのファイルは os.tmpdir() の下の使い捨ての所にだけ書く（本物の ~/.claude には書かない）。
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), cp = require('child_process');
const { kiru, michiKazu } = require('./akashi.js');

const kata = (r) => ['止まり：',
  r.nani !== undefined ? `- 何：${r.nani}` : '', r.ji !== undefined ? `- 出た字：${r.ji}` : '',
  r.michi !== undefined ? `- 試した道：${r.michi}` : '', r.tsugi !== undefined ? `- 次：${r.tsugi}` : '',
  r.tarinai !== undefined ? `- 足りない：${r.tarinai}` : '', r.kotowari !== undefined ? `- 断り：${r.kotowari}` : '',
  r.dare !== undefined ? `- 誰の許し：${r.dare}` : '', '', 'MARK: TOCHUU'].filter(x => x !== '').join('\n');
const ZEN = {
  nani: 'push-mine.ps1 で押せない（する事 6）',
  ji: '「error: failed to push some refs to origin」',
  michi: 'push-mine.ps1 を打ち直す ×5',
  tsugi: '16:40 に push-mine.ps1 をもう一度',
  tarinai: 'main が進むのが止まる事（ほかの紙の押しが済む事）',
};
const nuki = (k) => { const r = Object.assign({}, ZEN); delete r[k]; return r; };
const KOTO = { nani: 'git stash push が打てない', ji: '```\n止めました（ぶつかりの見張り）：ほかの働き手の書きかけを巻き込みます\n```', kotowari: 'ぶつかりの見張り', dare: '本人（見張りを直すか、待つかを決める）' };

const C = [];
const t = (na, f) => C.push([na, f]);
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ''} 出た ${JSON.stringify(a)}・はず ${JSON.stringify(b)}`); };

t('五つ揃い → 通す', () => { const r = kiru(kata(ZEN)); eq(r.kotae, 'tosu'); eq(r.kake, []); });
for (const k of ['nani', 'ji', 'michi', 'tsugi', 'tarinai'])
  t(`${k} が無い → 一回目は書き足し（欄の名を出す）`, () => { const r = kiru(kata(nuki(k))); eq(r.kotae, 'kakitashi'); eq(r.kake, [k]); });
t('欄は在るが中が空（「- 次：」だけ）→ 書き足し', () => { const r = kiru(kata(Object.assign({}, ZEN, { tsugi: '' }))); eq(r.kotae, 'kakitashi'); eq(r.kake, ['tsugi']); });
t('二つ欠け・二回目 → 止めずに欠けの名を付けて通す', () => { const r = kiru(kata(nuki('michi')).replace(/- 次：.*\n/, ''), 1); eq(r.kotae, 'tosu-kake'); eq(r.kake, ['michi', 'tsugi']); if (!/試した道と回数・次/.test(r.ichigyo)) throw new Error(r.ichigyo); });
t('断られた止まり・揃い（道も次も無い）→ 通す', () => { const r = kiru(kata(KOTO)); eq(r.kotae, 'tosu'); });
t('断られた止まり・誰の許しが無い → 書き足し・「別の道を試せ」と言わない', () => {
  const r = kiru(kata(Object.assign({}, KOTO, { dare: undefined })));
  eq(r.kotae, 'kakitashi'); eq(r.kake, ['dare']);
  if (/試せ|試して|別の道を/.test(r.ichigyo.replace('別の道は試さない', ''))) throw new Error(r.ichigyo);
  if (!/別の道は試さない/.test(r.ichigyo)) throw new Error(r.ichigyo);
});
t('断られた止まり・出た字が無い → 書き足し（出た字）', () => { const r = kiru(kata(Object.assign({}, KOTO, { ji: undefined }))); eq(r.kake, ['ji']); });
t('出た字が次の行の ``` の中に続く → 在る', () => { const r = kiru(kata(Object.assign({}, ZEN, { ji: '\n```\nfatal: unable to access\n```' }))); eq(r.kotae, 'tosu'); eq(r.tsuke, []); });
t('裏の無い言い分 → 通すが「確かめていない」を付ける', () => { const r = kiru(kata(Object.assign({}, ZEN, { nani: 'たぶん鍵が残っているはずです' }))); eq(r.kotae, 'tosu'); eq(r.tsuke, ['何（確かめていない）']); });
t('裏の在る推し（道が書いてある）→ 印を付けない', () => { const r = kiru(kata(Object.assign({}, ZEN, { nani: 'index.lock が残っているはずです（12:01 の打ち切り）' }))); eq(r.tsuke, []); });
t('囲みの無い出た字（言い換えかもしれない）→「確かめていない」', () => { const r = kiru(kata(Object.assign({}, ZEN, { ji: '押しが断られたと出た' }))); eq(r.tsuke, ['出た字（確かめていない）']); });
t('名を変えただけの同じやり直しは一回', () => { eq(michiKazu('kumo-run.ps1 で起こす（印 w1924-1） ×1／kumo-run.ps1 で起こす（印 w1924-2） ×1').kazu, 1); });
t('題だけ変えた commit の打ち直しは一回', () => { eq(michiKazu('git commit -m "紙 1 の一" ×1／git commit -m "紙 1 の二" ×1').kazu, 1); });
t('写しの名だけ違うファイルを走らせる → 一回', () => { eq(michiKazu('node kurabe.js ×1／node kurabe2.js ×1').kazu, 1); });
t('違う道は別に数える', () => { eq(michiKazu('push-mine.ps1 を打ち直す ×2／gh run list で見る ×1').kazu, 3); });
t('同じ道の回数は多い方（重ねて数えない）', () => { eq(michiKazu('push-mine.ps1 ×3／push-mine.ps1 ×3').kazu, 3); });
t('打ち直していない ×0 は道の欄が在る', () => { const r = kiru(kata(Object.assign({}, ZEN, { michi: '打ち直していない ×0' }))); eq(r.kotae, 'tosu'); });
t('決まった形の無い今までの返り・揃い → 通す', () => {
  const s = '## 止まった所\n- push-mine.ps1 で押せませんでした。\n```\nerror: failed to push\n```\n- 5 回打ち直しました。\n- 次の手：16:40 にもう一度。\n- 本人にしてもらう事は無く、main が進むのが止まるのが要ります。\nMARK: TOCHUU';
  eq(kiru(s).kotae, 'tosu');
});
t('決まった形の無い今までの返り・道も次も無い → 書き足し', () => { const s = '## 止まった所\n押せませんでした。\n```\nerror: failed to push\n```\nMARK: TOCHUU'; const r = kiru(s); eq(r.kotae, 'kakitashi'); });

// 書き足しの空回りが無いか：CLI を覚えつきで同じ返りに三回当てる（一回目だけ 3＝書き足し、二回目と三回目は 0＝通す）
t('覚えつきの CLI：書き足しは一回だけ・空回り 0', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'akashi-'));
  const f = path.join(d, 'kaeri.md'); fs.writeFileSync(f, kata(nuki('tsugi')));
  const jou = path.join(d, 'jou');
  fs.mkdirSync(jou);
  const run = () => cp.spawnSync(process.execPath, [path.join(__dirname, 'akashi.js'), 'miru', f, '--jou', jou, '--kagi', 'w9999'], { encoding: 'utf8', timeout: 10000 });
  const a = run(), b = run(), c = run();
  eq([a.status, b.status, c.status], [3, 0, 0]);
  if (!/欠け：次/.test(b.stdout)) throw new Error(b.stdout);
});

let ok = 0; const t0 = Date.now();
for (const [na, f] of C) { try { f(); ok++; console.log('合格 ' + na); } catch (e) { console.log('落ち ' + na + '：' + e.message); } }
console.log(`合格 ${ok}／${C.length}（${Date.now() - t0} ms）`);
process.exit(ok === C.length ? 0 : 1);
