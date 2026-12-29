#!/usr/bin/env node
/* shiage-kazoe.js — 耳打ちの仕上げ（1122〜1130 の九枚＋マダム×幼児 18）を数え直す（読むだけ・元の紙は変えない）
   使い方：node shiage-kazoe.js            … 数えて、直す前／直した後を並べて出す。shiage-gyou.tsv を書く
           node shiage-kazoe.js --list X   … X＝scene|tile|len|dup|wrong のひっかかった行を出す（直した後）
   入力：
     SRC の九枚（1122..1130-shiage-*.md。行の形「ア1｜字｜替/固｜印」。沖縄は頭に「- 」が付く）
     ./shiage-madam-yoji.tsv（この窓で作ったマダム×幼児の18行）
     ./shiage-naoshi.tsv（直し：dial persona id before after reason。before が字と一字も違わない時だけ当てる）
   声の長さの見積もり：
     読みは本体の voice-advice-persona.js の say()（声に渡す読み・画面の字は変えない）をそのまま通す。牌は ［］ を外して牌の名を
     置き、say() の後に残った牌の字は voice-advice-catalog.js の牌の読み（キューマン・トン 等）にする。
     この PC に読みの辞書（形態素の道具）が無いので、say() の後に残る漢字は 1 字＝2 拍で数える（多めに出る側）。
     話す速さは repo に拍の速さの決まりが無い（本体の advEst は「画面の字 1 字＝0.19 秒」）ので、7.5 拍／秒＋文の切れ（。！？）ごとに 0.12 秒
     （0.12 は advEst の文の切れの間）。7 秒を越えたら「長い」。 */
'use strict';
const fs = require('fs'), path = require('path');
const SRC = 'C:/Users/kokoa/.claude/nidaime-jobs/1132-shiage-kazoe/src';
const REPO = 'C:/Users/kokoa/Desktop/mahjong/koushu-handan';
const HERE = __dirname;
const { say } = require(path.join(REPO, 'voice-advice-persona.js'));

const PERSONA = { '執事': 'butler', 'マダム': 'french', 'お嬢様': 'lady', '軍師': 'strategist', 'ずんだ': 'blunt', '一姫': 'ichihime', '先生': 'sensei' };
const PKEYS = ['butler', 'french', 'lady', 'strategist', 'blunt', 'ichihime', 'sensei'];
const DIALS = ['std', 'osaka', 'kyoto', 'hakata', 'miyazaki', 'aomori', 'okinawa', 'bushi', 'yoji'];
const SCENES = ['ア', 'イ', 'ウ', 'エ', 'オ', 'カ'];
const ATTACK = 'アイウカ';

/* 牌の読み（voice-advice-catalog.js の牌の名 34 と同じ字） */
const KAN = '一二三四五六七八九';
const MAN = ['イーワン', 'リャンマン', 'サンマン', 'スーマン', 'ウーマン', 'ロクマン', 'チーマン', 'パーマン', 'キューマン'];
const PIN = ['イーピン', 'リャンピン', 'サンピン', 'スーピン', 'ウーピン', 'ロクピン', 'チーピン', 'パーピン', 'キューピン'];
const SOU = ['イーソー', 'リャンソー', 'サンソー', 'スーソー', 'ウーソー', 'ロクソー', 'チーソー', 'パーソー', 'キューソー'];
const TILE_YOMI = {};
for (let i = 0; i < 9; i++) { TILE_YOMI[KAN[i] + '萬'] = MAN[i]; TILE_YOMI[KAN[i] + '筒'] = PIN[i]; TILE_YOMI[KAN[i] + '索'] = SOU[i]; }
[['東', 'トン'], ['南', 'ナン'], ['西', 'シャー'], ['北', 'ペー'], ['白', 'ハク'], ['發', 'ハツ'], ['中', 'チュン']].forEach(function (x) { TILE_YOMI[x[0]] = x[1]; });

/* ---- 読む ---- */
function readSrc() {
  const out = [];
  fs.readdirSync(SRC).filter(function (f) { return /^11(2[2-9]|30)-shiage-.*\.md$/.test(f); }).sort().forEach(function (f) {
    const dial = f.replace(/^\d+-shiage-|\.md$/g, '');
    let pj = null;
    fs.readFileSync(path.join(SRC, f), 'utf8').split(/\r?\n/).forEach(function (l0) {
      if (l0.startsWith('## ')) { pj = l0.slice(3).trim(); return; }
      const l = l0.replace(/^- /, '');
      if (!/^[アイウエオカ]\d+｜/.test(l) || !PERSONA[pj]) { return; }
      const a = l.split('｜');
      const raw = a[1];
      out.push({ dial: dial, pj: pj, persona: PERSONA[pj], id: a[0], scene: a[0][0], kaeRaw: a[2] || '', kae: (a[2] || '').charAt(0),
        note: a.slice(3).join('｜'), motonashi: /元なし/.test(l), text: raw.replace(/（元なし）/g, '').trim(), textRaw: raw, src: f });
    });
  });
  return out;
}
function readTsv(name) {
  const p = path.join(HERE, name);
  if (!fs.existsSync(p)) { return []; }
  const L = fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(function (x) { return x.trim() && !x.startsWith('#'); });
  const head = L.shift().split('\t');
  return L.map(function (x) { const c = x.split('\t'); const o = {}; head.forEach(function (h, i) { o[h] = c[i] === undefined ? '' : c[i]; }); return o; });
}

/* ---- 調べ ---- */
const TILE_RE = /［([^］]+)］/g;
function tiles(t) { const r = []; let m; TILE_RE.lastIndex = 0; while ((m = TILE_RE.exec(t))) { r.push(m[1]); } return r; }
function tileFits(scene, tl) {
  if (!tl) { return false; }
  if (scene === 'ア') { return /^[東南西北]$/.test(tl); }
  if (scene === 'イ') { return /^[一九][萬筒索]$/.test(tl); }
  if (scene === 'ウ' || scene === 'オ') { return /^[二三四五六七八][萬筒索]$/.test(tl); }
  if (scene === 'エ') { return /^[東南西北白發中]$/.test(tl); }
  return !!TILE_YOMI[tl];   // カ：何でも（牌の名であること）
}
/* 場面の言葉。STRICT＝攻め／守りの芯の語だけ。BROAD＝人格の型の言い方（hyou の ②読み「押せば後悔」④止め「無理は／おやめ」・大物の一言）も入れる */
const ATK_STRICT = /攻め|進む|進め|進みま|前進|お進み|陣ば進|いきま|いくで|攻める|攻め上|せめ|しぇめ|押し|押す|押さ|押せ(?!ば)|行く|行き|行こ|行か|行ぐ|いぐべ|いけ|前へ|前に出|前さ|打って出|出陣|しゅしゅ|総がかり|勝負/;
const DEF_STRICT = /守り|退く|退か|退け|守る|守れ|守ろ|まもり|まもる|まもれ|引き(?!揚|払|潮|直|出|とり|取)|引く|引け|引げ|引ぐ|引こ|引い|ひき(?!とり|だ)|降り|おり(?!ゃ)|下が|辛抱|ろう城|ろうじょう|籠城|とじまり|みしぇじまい/;
const ATK_BROAD = /参り|張り込|前のめり|本気出/;
const DEF_BROAD = /押せば|無理は|無理を|おやめ|がまん|こらえ|控え|まいね|どくのだ|身を隠|お控/;
const BIG = /大物|褒美|賞状|大将|勝ちいくさ|どよめき|手ぇや|手っちゃ|おおもの|(いい|ええ|よか|良い|素敵な|お見事な|ふとか|ばりよか|ちかっぱよか|たげいい|しったげいい|てげいい)手|の手(だ|で|や|っちゃ|ぇ|！)|手(でごす|でありんす|だじゃ|だの|だね|やさ)|大当たり|満点|千両箱|上客|大入り|天下|ちむどんどん|どんだんず|カジキ|三段の手|学年一番|鳥肌|惚れ直|ほんめい|かちきり/;
function sceneWord(scene, t) {
  const s = t.replace(TILE_RE, '');
  const att = ATTACK.includes(scene);
  const strict = att ? ATK_STRICT.test(s) : DEF_STRICT.test(s);
  let broad = strict || (att ? ATK_BROAD.test(s) : DEF_BROAD.test(s));
  if (scene === 'カ' && BIG.test(s)) { broad = true; }
  return { strict: strict || (scene === 'カ' && BIG.test(s) && false), broad: broad };
}
/* 逆の向きの芯の語（攻めの場面に守り、守りの場面に攻め）。目で見る候補として出す */
const ATK_CORE = /攻め(?!ばしご)|せめ|しぇめ/;
const DEF_CORE = /守り|守る|守れ|まもり|まもる|まもれ/;
function wrongDir(scene, t) {
  const s = t.replace(TILE_RE, '');
  return ATTACK.includes(scene) ? DEF_CORE.test(s) && !/守らず|守りはいらん/.test(s) : ATK_CORE.test(s);
}
/* 読み（声に渡す字） */
function kana(t) {
  /* 牌は［］ごと牌の読みに替えてから say() に通す（一字の字牌「南」などを「みなみ」と読ませないため） */
  const s = t.replace(TILE_RE, function (m, x) { return TILE_YOMI[x] || x; });
  let k = say(s);
  KANA_FIX.forEach(function (p) { k = k.split(p[0]).join(p[1]); });
  return k;
}
/* say() の読みの取りこぼし（本体の YOMI の一字の置き換え「形→かたち」「点→てん」「出し→ダシ」が熟語の中にも掛かる）。
   この表の読みだけ直す（本体は変えない・shiage-naoshi.md に書き出す） */
const KANA_FIX = [['かたち見', 'かたみ'], ['人かたち', 'にんぎょう'], ['提ダシ', 'ていしゅつし'], ['ダシゃばる', 'でしゃばる'], ['配てんヒトテん', 'はいてんいってん']];
function kanaSlip(t) { const s = say(t.replace(TILE_RE, function (m, x) { return TILE_YOMI[x] || x; })); return KANA_FIX.some(function (p) { return s.indexOf(p[0]) >= 0; }); }
const SMALL = /[ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ]/;
function mora(k) {
  let n = 0;
  for (const ch of k) {
    if (/[ぁ-ゖァ-ヺー]/.test(ch)) { if (!SMALL.test(ch)) { n++; } }
    else if (/[一-龥々〆ヵヶ]/.test(ch)) { n += 2; }
    else if (/[0-9０-９]/.test(ch)) { n += 2; }
    else if (/[A-Za-zＡ-Ｚａ-ｚ]/.test(ch)) { n += 1; }
  }
  return n;
}
function secs(k) { return mora(k) / 7.5 + 0.12 * (k.match(/[。！？]/g) || []).length; }
function dupKey(t) { return t.replace(TILE_RE, '').replace(/[\s　]/g, ''); }

/* ---- 組み立て ---- */
function build(applyFix) {
  const rows = readSrc().map(function (r) { return Object.assign({}, r, { flag: 'そのまま', before: r.text }); });
  const fixes = readTsv('shiage-naoshi.tsv');
  const miss = [];
  if (applyFix) {
    fixes.forEach(function (fx) {
      const r = rows.find(function (x) { return x.dial === fx.dial && x.persona === fx.persona && x.id === fx.id; });
      if (!r || r.text !== fx.before) { miss.push(fx); return; }
      r.text = fx.after; r.flag = '直した'; r.reason = fx.reason;
      if (fx.kae) { r.kae = fx.kae; }
    });
  }
  readTsv('shiage-madam-yoji.tsv').forEach(function (m) {
    rows.push({ dial: 'yoji', pj: 'マダム', persona: 'french', id: m.scene + m.no, scene: m.scene, kae: m.kae, kaeRaw: m.kae, note: m.mark,
      motonashi: false, text: m.text, before: m.text, flag: '新（マダム×幼児）', src: 'shiage-madam-yoji.tsv' });
  });
  /* 番号（1..3）：紙の中の人格×場面ごとの並び順 */
  const cnt = {};
  rows.forEach(function (r) { const k = r.dial + '|' + r.persona + '|' + r.scene; cnt[k] = (cnt[k] || 0) + 1; r.no = cnt[k]; });
  rows.forEach(function (r) {
    const tl = tiles(r.text);
    r.tile = tl[0] || '';
    r.ntile = tl.length;
    r.tileOk = tl.length === 1 && tileFits(r.scene, tl[0]);
    const sw = sceneWord(r.scene, r.text); r.swStrict = sw.strict; r.swBroad = sw.broad;
    r.wrong = wrongDir(r.scene, r.text);
    r.kana = kana(r.text); r.mora = mora(r.kana); r.sec = secs(r.kana);
  });
  const seen = {};
  rows.forEach(function (r) { const k = dupKey(r.text); (seen[k] = seen[k] || []).push(r); });
  rows.forEach(function (r) { r.dup = seen[dupKey(r.text)].length > 1; });
  return { rows: rows, miss: miss, cnt: cnt };
}
function tally(rows) {
  const t = { n: rows.length, swStrictNo: 0, swBroadNo: 0, wrong: 0, tileNo: 0, tileNoFix: 0, fixN: 0, over7: 0, maxSec: 0, dup: 0, dupWithin: 0, dupAcross: 0 };
  const g = {};
  rows.forEach(function (r) {
    if (!r.swStrict) { t.swStrictNo++; } if (!r.swBroad) { t.swBroadNo++; } if (r.wrong) { t.wrong++; }
    if (!r.tileOk) { t.tileNo++; } if (r.kae === '固') { t.fixN++; if (!r.tileOk) { t.tileNoFix++; } }
    if (r.sec > 7) { t.over7++; } if (r.sec > t.maxSec) { t.maxSec = r.sec; }
    const k = dupKey(r.text); (g[k] = g[k] || []).push(r);
  });
  Object.keys(g).forEach(function (k) {
    const a = g[k]; if (a.length < 2) { return; }
    t.dup += a.length;
    const dials = new Set(a.map(function (x) { return x.dial; }));
    if (dials.size < a.length) { t.dupWithin++; } if (dials.size > 1) { t.dupAcross++; }
  });
  return t;
}
function line(r) { return [r.dial, r.pj, r.id, r.kae, r.sec.toFixed(1) + '秒', r.mora + '拍', r.text].join(' '); }

if (require.main === module) {
  const arg = process.argv.slice(2);
  const B = build(false), A = build(true);
  const src = B.rows.filter(function (r) { return r.src.endsWith('.md'); });
  const tb = tally(src), ta = tally(A.rows);
  if (arg[0] === '--list') {
    const w = arg[1];
    const pick = { scene: function (r) { return !r.swStrict; }, scenebroad: function (r) { return !r.swBroad; }, tile: function (r) { return !r.tileOk; },
      len: function (r) { return r.sec > 7; }, dup: function (r) { return r.dup; }, wrong: function (r) { return r.wrong; } }[w];
    const which = arg[2] === 'before' ? B.rows : A.rows;
    which.filter(pick).forEach(function (r) { console.log(line(r)); });
    process.exit(0);
  }
  /* 紙ごとの人格×場面の数の確かめ */
  const per = {};
  A.rows.forEach(function (r) { const k = r.dial + ' ' + r.pj; per[k] = (per[k] || 0) + 1; });
  const odd = Object.keys(per).filter(function (k) { return per[k] !== 18; });
  const notScene = Object.keys(A.cnt).filter(function (k) { return A.cnt[k] !== 3; });
  console.log('行の数：直す前 ' + tb.n + '（九枚）／直した後 ' + ta.n + '（九枚＋マダム×幼児 18）');
  console.log('人格×紙が18行でない組：' + (odd.length ? odd.join('・') : 'なし') + '／人格×場面が3行でない組：' + (notScene.length ? notScene.join('・') : 'なし'));
  console.log('当てた直し ' + A.rows.filter(function (r) { return r.flag === '直した'; }).length + '／当たらなかった直し ' + A.miss.length + (A.miss.length ? '：' + A.miss.map(function (m) { return m.dial + m.persona + m.id; }).join(' ') : ''));
  const T = [
    ['場面の言葉が無い（芯の語だけで見る）', 'swStrictNo'], ['場面の言葉が無い（人格の型・大物の一言も入れて見る）', 'swBroadNo'],
    ['逆の向きの芯の語がある（目で見る候補）', 'wrong'], ['牌が場面に合わない（替・固すべて）', 'tileNo'], ['固の行の数', 'fixN'], ['固の行で牌が場面に合わない', 'tileNoFix'],
    ['声の見積もりが 7 秒を越える', 'over7'], ['同じ字の組に入る行（牌を外して）', 'dup'], ['同じ字の組：同じ紙の中', 'dupWithin'], ['同じ字の組：紙をまたぐ', 'dupAcross']];
  console.log('\n| 調べ | 直す前（1116） | 直した後（1134） |\n|---|---|---|');
  T.forEach(function (x) { console.log('| ' + x[0] + ' | ' + tb[x[1]] + ' | ' + ta[x[1]] + ' |'); });
  console.log('| いちばん長い見積もり | ' + tb.maxSec.toFixed(1) + '秒 | ' + ta.maxSec.toFixed(1) + '秒 |');
  /* 表を書く */
  const head = ['persona', 'dial', 'scene', 'no', 'kae', 'text', 'kana', 'flag', 'before', 'mora', 'sec', 'checks'];
  const order = A.rows.slice().sort(function (a, b) {
    return DIALS.indexOf(a.dial) - DIALS.indexOf(b.dial) || PKEYS.indexOf(a.persona) - PKEYS.indexOf(b.persona) || SCENES.indexOf(a.scene) - SCENES.indexOf(b.scene) || a.no - b.no;
  });
  const out = [head.join('\t')].concat(order.map(function (r) {
    const ck = [];
    if (!r.swStrict) { ck.push(r.swBroad ? '場面語は型の言い方' : '場面語なし'); }
    if (r.wrong) { ck.push('逆の向きの語'); }
    if (!r.tileOk) { ck.push('牌が場面に合わない'); }
    if (r.sec > 7) { ck.push('7秒越え'); }
    if (r.dup) { ck.push('同じ字'); }
    if (kanaSlip(r.text)) { ck.push('say()の読みを直した'); }
    return [r.persona, r.dial, r.scene, r.no, r.kae, r.text, r.kana, r.flag, r.flag === '直した' ? r.before : '', r.mora, r.sec.toFixed(1), ck.join('・')].join('\t');
  }));
  fs.writeFileSync(path.join(HERE, 'shiage-gyou.tsv'), out.join('\n') + '\n', 'utf8');
  console.log('\nshiage-gyou.tsv に ' + order.length + ' 行を書いた');
}
module.exports = { build: build, tally: tally, kana: kana, mora: mora, secs: secs };
