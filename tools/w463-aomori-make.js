'use strict';
// 枠 四百六十三：標準の文 → ⑥青森（津軽）。人格ごとの語尾の決め（reports/kuchou-*.md の ⑥青森の節）で文末を替え、
// あとで手直し（tools/w463-aomori-over.json）を当てる。
//   使い方： node tools/w463-aomori-make.js [出力の道] [--dump 人格]
// 決め（⑥青森の節）：
//   執事＝乙（7種とも標準の丁寧語のまま・色なし）＝標準の字のまま。
//   軍師＝言い切り だ／読み びょん／誘い・宣言 べ／止め・指図 標準（元なし）／訳 動詞＋はんで（名詞＋だはんで は元なし＝標準）。
//   ずんだ＝言い切り だ／読み びょん／誘い・決意 べ／ている・と言う＋のだ は元なし＝標準／訳 だはんで。一人称 ボク のまま。
//   お嬢様＝ごす・ねし だけ（体言＋でごす・動詞終止形＋でごす・形容詞語幹＋ごす）。命令・誘い・打ち消し は標準。ね は付けない。
//   マダム＝名詞の言い切り でごす／動詞の言い切り ねさ・ねは／誘い・止め・頼み 標準／訳 ですから（標準）。仏語の色は外す。
//   一姫＝名詞 だにゃ（標準と同じ）／ている＝テラ形＋にゃ／誘い・決め べにゃ／訳 だはんで。
//   先生＝言い切り・訳の終わり です（標準）／警告 〜でごし／止め・指図 連用形＋へ／訳の間 だはんで。誘い 標準。
const fs = require('fs');
const path = require('path');
const ROOT = 'C:/Users/user/Desktop/mahjong/koushu-handan';
const SRC = require(ROOT + '/reports/y1201-w458-std.json');
const OVER_P = path.join(__dirname, 'w463-aomori-over.json');
const OVER = fs.existsSync(OVER_P) ? JSON.parse(fs.readFileSync(OVER_P, 'utf8')) : {};

function bare(s) { return String(s).replace(/[。！？!?…\s]+$/, ''); }

/* ます形の頭（連用形）→ 終止形 */
const R2U = { い: 'う', き: 'く', ぎ: 'ぐ', し: 'す', ち: 'つ', に: 'ぬ', び: 'ぶ', み: 'む', り: 'る' };
const ICHIDAN_R = ['進め', '揃え', 'そろえ', '抱え', '固め', '決め', '止め', '集め', '入れ替え', '付け', '見え', '下げ', '降り', '捨て', '覚え', '切れ', '回せ', '守れ', '残せ', '作れ', '上がれ', '狙え', '使え', '通せ', '見', '考え', '数え', '備え', '与え', '整え', '控え', '変え', '替え', '分け', '寄せ', '育て', '受け', '続け', '構え', '押せ', 'でき', '生き', '足り', '重ね', '始め', '並べ', '換え', '取れ', '入れ', '鳴け', '迎え', '待て', '流せ', '抜け', '避け', '仕上げ', '逃げ', '向け', '退け', '組め', 'まとめ', '見せ', '比べ', '揃え'];
function shushi(r) {
  if (/[てで]い$/.test(r) || /(すぎ|過ぎ)$/.test(r)) return r + 'る';
  if (/し$/.test(r) && /(申|目指|残|回|押|流|指|渡|外|通|返|出|直|探|離|戻|示|足|増|減|渡|崩|倒|試|移|話|消|隠|貸|生か|活か|動か|伸ば|延ば|伸|延|残|お残|出|手放|渡|越|下ろ|降ろ|鳴ら|減ら|増や|散ら|任|冷や|干|乾か|透か)し$/.test(r)) return r.slice(0, -1) + 'す';
  if (/し$/.test(r)) return r.slice(0, -1) + 'する'; // 〜し＝する（用意し・整理し）
  if (ICHIDAN_R.some(k => r.endsWith(k)) && !/(切り|取り|残り|守り|参り|入り|回り|成り|なり|あり|おり|作り|乗り|張り|頼り|走り|握り|仕切り|振り|揃い|そろい|使い|狙い|払い|吸い|追い|拾い|言い|思い|買い|向かい)$/.test(r)) return r + 'る';
  const l = r.slice(-1);
  if (R2U[l]) return r.slice(0, -1) + R2U[l];
  return r + 'る';
}
/* 連用形のままで命令の「へ」に付く形（先生） */
function heForm(r) { return r.replace(/聞き$/, '聞ぎ') + 'へ'; }

const P = {};

// 執事：乙＝標準のまま
P['執事'] = function (u) { return [u, null]; };

// 軍師
const DECL = /(取る|進める|進む|目指す|押す|鳴く|切る|残す|狙う|攻める|染める|回す|降りる|流す|固める|抱える|揃える|そろえる|作る|待つ|渡る|守る|退く|下げる|整える|仕掛ける)$/;
P['軍師'] = function (u, ctx) {
  let m;
  if ((m = /^(.*)だぞ$/.exec(u))) return ctx.prev === 'だ' ? [u, 'ぞ'] : [m[1] + 'だ', 'だ'];
  if ((m = /^(.*)(て|で)いるぞ$/.exec(u))) return [m[1] + m[2] + 'ら', 'ら'];
  if ((m = /^(.*)ぞ$/.exec(u)) && DECL.test(m[1])) return [m[1] + 'べ', 'べ'];
  if ((m = /^(.*)にするぞ$/.exec(u))) return [m[1] + 'にするべ', 'べ'];
  if ((m = /^(.*)(なる|上がる|物を言う|守れる|立つ|付く)ぞ$/.exec(u))) return [m[1] + m[2] + 'びょん', 'びょん'];
  if ((m = /^(.*[るいぬ])ぞ$/.exec(u))) return [m[1], 'plain'];
  if ((m = /^(.*)(て|で)いる$/.exec(u))) return [m[1] + m[2] + 'ら', 'ら'];
  return [u, null];
};

// ずんだ
const ACTV = /(目指す|残す|切る|流す|回す|進める|付ける|とっておく|残しておく|ておく|でおく|抱える|揃える|そろえる|集める|入れ替える|鳴く|押す|狙う|守る|待つ|固める|下げる|降りる|染める|ためる|しまう|持つ|置く|作る|使う|取る|仕掛ける|構える|外す|選ぶ|渡る|運ぶ|考える|数える)$/;
P['ずんだ'] = function (u, ctx) {
  let m;
  if ((m = /^(.*)なのだ$/.exec(u))) return ctx.prev === 'だ' ? [u, 'のだ'] : [m[1] + 'だ', 'だ'];
  if ((m = /^(.*)のだ$/.exec(u)) && ACTV.test(m[1]) && !/(て|で)いる$/.test(m[1])) return [m[1] + 'べ', 'べ'];
  if ((m = /^(.*)(になる|守れる|回せる|くれる|上がる)のだ$/.exec(u))) return ctx.prev === 'びょん' ? [u, 'のだ'] : [m[1] + m[2] + 'びょん', 'びょん'];
  return [u, null];
};

// お嬢様
P['お嬢様'] = function (u, ctx) {
  let m;
  if (/(ません|ましょう|あそばせ|ですもの|ますもの)(わ|の)?$/.test(u)) return [u.replace(/ませんの$/, 'ません'), null];
  if ((m = /^(.*?)(多|少な|美し|強|弱|高|安|遠|近|早|速|広|狭|嬉し|楽し|惜し|頼もし|心強|危な|怖|硬|固|堅|重|軽|細|太|長|短|厚|薄|良|よろし)い(んです|です)(わ|の|のよ)?$/.exec(u))) {
    if (ctx.prev === 'ごす') return [m[1] + m[2] + 'いです', 'です'];
    return [m[1] + m[2] + 'ごす', 'ごす'];
  }
  if ((m = /^(.*)(?:なん)?です(?:わ|の|のよ)?$/.exec(u))) {
    if (/(い|ない|ぬ|た)$/.test(m[1]) || /んです/.test(u)) return [u.replace(/(です)(わ|の|のよ)$/, '$1'), 'です'];
    if (ctx.prev === 'ごす') return [m[1] + 'です', 'です'];
    return [m[1] + 'でごす', 'ごす'];
  }
  if ((m = /^(.*)ました(わ|の)?$/.exec(u))) { const r = m[1]; return [r + 'ましたねし', 'ねし']; }
  if ((m = /^(.*)ます(?:わ|の|のよ)?$/.exec(u))) {
    if (ctx.prev === 'ごす') return [m[1] + 'ます', 'ます'];
    return [shushi(m[1]) + 'でごす', 'ごす'];
  }
  return [u, null];
};

// マダム
P['マダム'] = function (u, ctx) {
  let m;
  if (/(なさいな|ましょう|ません(?:の|わ|のよ|わよ)?)$/.test(u)) return [u.replace(/ません(の|わ|のよ|わよ)$/, 'ません'), null];
  if ((m = /^(.*)(て|で)います(?:の|わ|のよ|わよ)?$/.exec(u))) { const e = ctx.prev === 'ねさ' ? 'ねは' : 'ねさ'; return [m[1] + m[2] + 'ら' + e, e]; }
  if ((m = /^(.*)ます(?:の|わ|のよ|わよ)?$/.exec(u))) { const e = ctx.prev === 'ねさ' ? 'ねは' : 'ねさ'; return [shushi(m[1]) + e, e]; }
  if ((m = /^(.*?)(い)(?:んです|です)?(?:の|わ|のよ|わよ)$/.exec(u)) && !/(ない手|い手)$/.test(m[1] + m[2])) { const e = ctx.prev === 'ねさ' ? 'ねは' : 'ねさ'; return [m[1] + m[2] + e, e]; }
  if ((m = /^(.*?)(?:なん)?です(?:の|わ|のよ|わよ)?$/.exec(u))) {
    if (/(い|ない|た)$/.test(m[1]) || /んです/.test(u)) return [u.replace(/(です)(の|わ|のよ|わよ)$/, '$1'), 'です'];
    if (ctx.prev === 'ごす') return [m[1] + 'です', 'です'];
    return [m[1] + 'でごす', 'ごす'];
  }
  if ((m = /^(.*)ものよ$/.exec(u))) return [m[1] + 'ものでごす', 'ごす'];
  if ((m = /^(.*)なのよ$/.exec(u))) return ctx.prev === 'ごす' ? [m[1] + 'です', 'です'] : [m[1] + 'でごす', 'ごす'];
  if ((m = /^(.*)(?:のが)(.*)よ$/.exec(u))) return [m[1] + 'のが' + m[2] + 'でごす', 'ごす'];
  if ((m = /^(.*)のよ$/.exec(u))) { const e = ctx.prev === 'ねさ' ? 'ねは' : 'ねさ'; return [m[1] + e, e]; }
  if ((m = /^(.*)わね$/.exec(u))) { const e = ctx.prev === 'ねさ' ? 'ねは' : 'ねさ'; return [m[1] + e, e]; }
  return [u, null];
};

// 一姫
const ACTI = /(やり直す|抱っこする|ためこむ|する|目指す|残す|切る|流す|回す|進める|付ける|とっておく|取っておく|ておく|でおく|抱える|揃える|そろえる|集める|入れ替える|鳴く|押す|狙う|固める|下げる|降りる|染める|しまう|持つ|置く|作る|取る|仕掛ける|構える|外す)$/;
P['一姫'] = function (u, ctx) {
  let m;
  if ((m = /^(.*)(て|で)いるにゃ$/.exec(u))) return [m[1] + m[2] + 'らにゃ', 'にゃ'];
  if ((m = /^(.*)にゃ$/.exec(u)) && ACTI.test(m[1])) return [m[1] + 'べにゃ', 'にゃ'];
  return [u, null];
};

// 先生
P['先生'] = function (u, ctx) {
  let m;
  if ((m = /^(.*)なさい$/.exec(u))) return [heForm(m[1]), 'へ'];
  if ((m = /^(.*)ますよ$/.exec(u))) return [shushi(m[1]) + 'でごし', 'ごし'];
  return [u, null];
};

/* 節の中の言い換え */
function inner(p, t) {
  if (p === '執事') return t;
  // 訳の「から」→「はんで」（丁寧でない三人と先生）
  if (p === 'ずんだ' || p === '一姫' || p === '先生') t = t.replace(/(なの|な)?(だ|です)から、/g, 'だはんで、');
  if (p === '軍師' || p === 'ずんだ' || p === '一姫') t = t.replace(/([るうくすつぬむぶぐいた])から、/g, '$1はんで、');
  if (p === 'ずんだ' || p === '一姫') t = t.replace(/(なの|な)?だから(?=[^、。「」]{2})/g, 'だはんで').replace(/(ある|なる|いる|切れる|できる|来る|ない)から(?=[^、。」]{2})/g, '$1はんで');
  if (p === '軍師') t = t.replace(/(ある|なる|いる|切れる|できる|来る|ない)から(?=[^、。」]{2})/g, '$1はんで');
  if (p === '先生') t = t.replace(/([るうくすついた])ので、/g, '$1はんで、').replace(/(あり|い|なり|でき)ますから、/g, (a, b) => shushi(b) + 'はんで、');
  if (p === 'マダム') {
    t = t.replace(/^(トレビアン|セ・トレ・ボン|ノン|ウィ)、/g, '').replace(/(。)(トレビアン|セ・トレ・ボン|ノン|ウィ)、/g, '$1').replace(/、ウィ(?=[。！？])/g, '').replace(/と申しましてね、/g, 'と申しまして、');
  }
  if (p === 'マダム') t = t.replace(/なんてトレビアンです/g, 'なんて見事です').replace(/シック/g, '粋').replace(/エレガント/g, '上品').replace(/ウィと言える/g, '喜んで迎えられる');
  if (p === 'お嬢様') t = t.replace(/^あら、/, '').replace(/(。)あら、/g, '$1');
  return t;
}

/* 節に割る（「、」でつないだ言い切りも一つの節） */
const SPL = {
  '執事': /(でございます)、/g,
  '軍師': /(だぞ|ぞ|(?<![たまいんくて])だ)、/g,
  'ずんだ': /(のだ)、/g,
  'お嬢様': /(ですわ|ますわ|ですの|ますの|あそばせ)、/g,
  'マダム': /(ですわ|ますわ|ですの|ますの|ますのよ|ですのよ|なさいな|わよ|のよ)、/g,
  '一姫': /(にゃ)、/g,
  '先生': /(なさい|です|ます|ましょう)、/g,
};
function toUnits(p, s) {
  const out = []; let last = 0, k; const re = SPL[p]; re.lastIndex = 0;
  const masked = s.replace(/「[^」]*」/g, m => '＿'.repeat(m.length));
  while ((k = re.exec(masked))) { const end = k.index + k[1].length; if (end - last >= 4 && s.length - (end + 1) >= 4) { out.push({ body: s.slice(last, end), sep: '、' }); last = end + 1; } }
  const tail = s.slice(last); const mm = /^(.*?)([。！？]*)$/.exec(tail); out.push({ body: mm[1], sep: mm[2] || '' });
  return out;
}

function convert(it) {
  const p = it.persona; let t = inner(p, it.text);
  const ss = t.split(/(?<=[。！？])/).filter(Boolean);
  let prev = null, idx = 0, out = '';
  ss.forEach((s, si) => {
    toUnits(p, s).forEach(u => {
      const [nb, key] = P[p](u.body, { prev, first: idx === 0, variant: it.variant, last: si === ss.length - 1 });
      out += nb + u.sep; prev = key || bare(nb).slice(-2); idx++;
    });
  });
  return out;
}

const res = SRC.map(it => {
  const id = it.side + '|' + it.scene + '|' + it.personaKey + '|' + it.variant;
  const text = OVER[id] != null ? OVER[id] : convert(it);
  return Object.assign({}, it, { dialect: 'aomori', std: it.text, text });
});
const outP = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : ROOT + '/reports/y1202-w463-aomori.json';
fs.writeFileSync(outP, JSON.stringify(res, null, 1));
if (process.argv.includes('--dump')) {
  const who = process.argv[process.argv.indexOf('--dump') + 1];
  SRC.forEach((it, i) => { if (!who || it.persona === who) console.log(it.side + '|' + it.scene + '|' + it.personaKey + '|' + it.variant + '\t' + (res[i].text === it.text ? '＝ ' : '') + res[i].text); });
}
module.exports = { shushi };
