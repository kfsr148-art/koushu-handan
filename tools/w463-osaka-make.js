'use strict';
// 標準の文 → ④大阪。人格ごとの語尾の決め（reports/kuchou-*.md の ④大阪の節）で文末を替え、あとで手直し（over.json）を当てる。
const fs = require('fs');
const path = require('path');
const ROOT = 'C:/Users/user/Desktop/mahjong/koushu-handan';
const SRC = require(ROOT + '/reports/y1201-w458-std.json');
const OVER_P = path.join(__dirname, 'w463-osaka-over.json');
const OVER = fs.existsSync(OVER_P) ? JSON.parse(fs.readFileSync(OVER_P, 'utf8')) : {};

/* 動詞の活用（辞書形 → 連用形・テ形） */
const ICHI_KANJI = ['見る', '出る', '寝る', '居る', '着る'];
const GODAN_RU_KANA = ['入る', '帰る', '走る', '要る', '知る', '減る', '限る', '混じる', '握る', '散る', '参る', '茂る', '滑る', 'しゃべる', '切る', '張る'];
const E_I = 'えけせてねへめれげぜでべぺいきしちにひみりぎじぢびぴ';
function isIchidan(v) {
  if (!/る$/.test(v)) return false;
  if (ICHI_KANJI.some(k => v.endsWith(k))) return true;
  if (GODAN_RU_KANA.some(k => v.endsWith(k))) return false;
  const p = v.slice(-2, -1);
  return E_I.indexOf(p) >= 0;
}
const U2I = { う: 'い', く: 'き', ぐ: 'ぎ', す: 'し', つ: 'ち', ぬ: 'に', ぶ: 'び', む: 'み', る: 'り' };
function renyo(v) { if (v === 'する') return 'し'; if (/する$/.test(v)) return v.slice(0, -2) + 'し'; if (/来る$/.test(v)) return v.slice(0, -1); if (isIchidan(v)) return v.slice(0, -1); const l = v.slice(-1); return U2I[l] ? v.slice(0, -1) + U2I[l] : null; }
function teForm(v) {
  if (v === 'する') return 'して'; if (/する$/.test(v)) return v.slice(0, -2) + 'して';
  if (isIchidan(v)) return v.slice(0, -1) + 'て';
  const s = v.slice(0, -1), l = v.slice(-1);
  if (v === '行く') return '行って';
  return { う: s + 'って', つ: s + 'って', る: s + 'って', く: s + 'いて', ぐ: s + 'いで', す: s + 'して', ぬ: s + 'んで', ぶ: s + 'んで', む: s + 'んで' }[l] || null;
}
// 連用形 → テ形（ます形の頭から）
function renyoToTe(r) {
  if (/し$/.test(r)) return r + 'て';
  if (/[りちい]$/.test(r)) { // 五段 る・つ・う、ただし一段の「い」末（用い）は少ない
    if (/置き$/.test(r)) return r.slice(0, -1) + 'いて';
    return r.slice(0, -1) + 'って';
  }
  if (/き$/.test(r)) return r.slice(0, -1) + 'いて';
  if (/ぎ$/.test(r)) return r.slice(0, -1) + 'いで';
  if (/[みびに]$/.test(r)) return r.slice(0, -1) + 'んで';
  return r + 'て'; // 一段（進め・揃え・抱え・降り…）
}
function teToToku(te) { return te.replace(/て$/, 'と').replace(/で$/, 'ど'); }
const ICHI_RENYO_RI = ['降り', '借り', '足り', '浴び', '生き', '起き', '落ち', '過ぎ', '用い'];
function renyoToTe2(r) { if (ICHI_RENYO_RI.some(k => r.endsWith(k))) return r + 'て'; return renyoToTe(r); }

/* 鍵（自前の篩と同じ決め） */
function bare(s) { return String(s).replace(/[。！？!?…\s]+$/, ''); }

/* ---------- 人格ごとの文末の替え ----------
   conv(unit, ctx) → 替えた unit。unit は「。」か「、」までの節（記号は外してある）。ctx.prev＝前の節の大阪の鍵、ctx.first＝話の頭の節。 */
const P = {};

// 執事（船場の番頭・手代）：言い切り・読み＝まっせ／訳＝だす・でおます／止め・頼み＝なはれ／誘い＝標準
P['執事'] = function (u, ctx) {
  let m;
  if ((m = /^(.*?)うございます$/.exec(u))) return [m[1] + 'うおます', 'おます'];                       // 形容詞ウ音便＋おます
  if ((m = /^(.*)でございます$/.exec(u))) {
    if (ctx.first && ctx.variant === 1 && ctx.prev !== 'まっせ') return [m[1] + 'でござりまっせ', 'まっせ'];
    if (ctx.prev !== 'だす') return [m[1] + 'だす', 'だす'];
    return [m[1] + 'でおます', 'おます'];
  }
  if ((m = /^(.*)ございます$/.exec(u))) return [m[1] + 'ござりまっせ', 'まっせ'];
  if ((m = /^(.*)なさいませ$/.exec(u))) return [m[1] + 'なはれ', 'なはれ'];
  if (/申します$/.test(u)) return [u, 'ます'];
  if ((m = /^(.*)ます$/.exec(u))) { if (ctx.prev === 'まっせ') return [u, 'ます']; return [m[1] + 'まっせ', 'まっせ']; }
  if (/ましょう$/.test(u)) return [u, 'ましょう'];
  return [u, null];
};

// 軍師（算盤勘定役・わし）：言い切り・訳＝や／読み＝やろ／指図＝連用形＋や／宣言・様子＝わ
const IMP = { れ: 'り', せ: 'し', け: 'き', て: 'ち', め: 'み', げ: 'ぎ', え: 'い', べ: 'び' };
P['軍師'] = function (u, ctx) {
  let m;
  if ((m = /^(.*)ておけ$/.exec(u))) return [m[1] + 'ときや', '連用や'];
  if ((m = /^(.*)でおけ$/.exec(u))) return [m[1] + 'どきや', '連用や'];
  if ((m = /^(.*?)([一-龥ぁ-ん]*?)(る|す|く|う|つ|む|ぶ|ぐ)といい$/.exec(u))) {
    const v = m[2] + m[3]; const r = renyo(v);
    if (r) return [m[1] + r + 'や', '連用や'];
  }
  if ((m = /^(.*)のがいい$/.exec(u))) return [u, null];
  if ((m = /^(.*)(進め|揃え|そろえ|抱え|固め|決め|止め|集め|入れ替え|据え|組み直)よ$/.exec(u))) return [m[1] + m[2] + 'や', '連用や'];
  if ((m = /^(.*)(切り捨て|捨て|降り|見|下げ)よ$/.exec(u))) return [m[1] + m[2] + 'や', '連用や'];
  if ((m = /^(.*[一-龥])([れせけてめげえべ])$/.exec(u)) && /(取|切|残|押|置|持|回|作|守|狙|待|進|鳴|流|下|使|揃|直|足|張|渡|返|通|組|払|外|攻|戻|探|残)$/.test(m[1])) return [m[1] + IMP[m[2]] + 'や', '連用や'];
  if ((m = /^(.*)だぞ$/.exec(u))) return ctx.prev === 'や' ? [m[1], '体言'] : [m[1] + 'や', 'や'];
  if ((m = /^(.*)だ$/.exec(u)) && !/[んたまいく]だ$/.test(u)) return ctx.prev === 'や' ? [m[1], '体言'] : [m[1] + 'や', 'や'];
  if ((m = /^(.*)ぞ$/.exec(u))) return ctx.prev === 'わ' ? [m[1], 'plain'] : [m[1] + 'わ', 'わ'];
  return [u, null];
};

// ずんだ（道頓堀の小僧・ぼく）：言い切り・読み・訳＝ねん（んや）／誘い＝ろか／止め・頼み＝連用形＋な
P['ずんだ'] = function (u, ctx) {
  let m;
  if ((m = /^(.*)なのだ$/.exec(u))) return ctx.prev === 'ねん' ? [m[1] + 'なんや', 'んや'] : [m[1] + 'やねん', 'ねん'];
  if (ctx.last && ctx.variant === 2 && (m = /^(.*?)(目指す|残す|切る|流す|回す|進める|付ける|とっておく|残しておく)のだ$/.exec(u))) { const r = renyo(m[2]); if (r) return [m[1] + r + 'な', 'な']; }
  if ((m = /^(.*)のだ$/.exec(u))) return ctx.prev === 'ねん' ? [m[1] + 'んや', 'んや'] : [m[1] + 'ねん', 'ねん'];
  return [u, null];
};

// お嬢様（老舗のいとはん・わたくし）：体言＝でごわす／無い＝ごわへん／訳のつなぎ＝ごあっさかい／命令＝お〜やす／動詞・誘い＝標準
P['お嬢様'] = function (u, ctx) {
  let m;
  if ((m = /^(.*[いく])ですわ$/.exec(u))) return [m[1] + 'です', 'です'];
  if ((m = /^(.*)(ありません|ございません)(わ|の)?$/.exec(u))) return [m[1] + 'ごわへん', 'ごわへん'];
  if ((m = /^(.*)(?:なん)?です(?:わ|の|のよ)?$/.exec(u)) && !/[いくしたな]です/.test(u.slice(-4))) return ctx.prev === 'ごわす' ? [m[1] + 'です', 'です'] : [m[1] + 'でごわす', 'ごわす'];
  if ((m = /^(.*)ですもの$/.exec(u))) return [m[1] + 'でごあっさかい', 'さかい'];
  if ((m = /^(.*)ませんの$/.exec(u))) return [m[1] + 'ません', 'ません'];
  if ((m = /^(.*)ますの$/.exec(u))) return [m[1] + 'ます', 'ます'];
  if ((m = /^(.*)ますもの$/.exec(u))) return [m[1] + 'ますさかい', 'さかい'];
  if ((m = /^(.*)(?:[ぁ-ん]?)あそばせ$/.exec(u))) {
    let x = m[1];
    if (!/お[^、。]*$/.test(x)) return [u, 'あそばせ'];
    return [x + 'やす', 'やす'];
  }
  return [u, null];
};

// マダム（たこ焼き屋のおかみ・うち）：動詞の丁寧＝まっせ／頼み・止め＝〜とくなはれ／誘い＝まひょ／訳＝やさかい
P['マダム'] = function (u, ctx) {
  let m;
  if ((m = /^(.*?)(目指し|進め|参り)なさいな$/.exec(u))) return [m[1] + m[2] + 'まひょ', 'まひょ'];
  if ((m = /^(.*)ておきなさいな$/.exec(u))) return [m[1].replace(/っ$/, 'っ') + 'とくなはれ', 'なはれ'];
  if ((m = /^(.*)でおきなさいな$/.exec(u))) return [m[1] + 'どくなはれ', 'なはれ'];
  if ((m = /^(.*?)お([一-龥][ぁ-ん]?)なさいな$/.exec(u))) { const te = renyoToTe2(m[2]); return [m[1] + teToToku(te) + 'くなはれ', 'なはれ']; }
  if ((m = /^(.*)なさいな$/.exec(u))) { const te = renyoToTe2(m[1]); return [teToToku(te) + 'くなはれ', 'なはれ']; }
  if ((m = /^(.*)ません(?:の|わ|のよ|わよ)$/.exec(u))) return [m[1] + 'ません', 'ません'];
  if ((m = /^(.*)ます(?:の|わ|のよ|わよ)?$/.exec(u))) return ctx.prev === 'まっせ' ? [m[1] + 'ます', 'ます'] : [m[1] + 'まっせ', 'まっせ'];
  if ((m = /^(.*)(?:なん)?です(?:の|わ|のよ|わよ)?$/.exec(u))) {
    if (/[いく]$/.test(m[1])) return [m[1] + 'わ', 'わ'];
    if (ctx.first && ctx.variant === 2) return [m[1] + 'です', 'です'];
    return ctx.prev === 'やわ' ? [m[1] + 'です', 'です'] : [m[1].replace(/(の|ん)$/, 'ん') + 'やわ', 'やわ'];
  }
  if ((m = /^(.*)(?:なのよ|のよ|よ)$/.exec(u))) {
    const mm = /^(.*?)([一-龥ぁ-ん]*?)(る|す|く|う|つ|む|ぶ|ぐ)$/.exec(m[1]);
    if (mm) { const r = renyo(mm[2] + mm[3]); if (r) return [mm[1] + r + 'まっせ', 'まっせ']; }
    if (/[いく]$/.test(m[1])) return [m[1] + 'わ', 'わ'];
    return [m[1] + 'やわ', 'やわ'];
  }
  if ((m = /^(.*)わね$/.exec(u))) return [m[1] + 'わ', 'わ'];
  return [u, null];
};

// 一姫（新世界の猫娘）：言い切り＝やわにゃ／読み＝でにゃ／頼み＝てえなにゃ／訳＝やさかい
P['一姫'] = function (u, ctx) {
  let m;
  if ((m = /^(.*)だにゃ$/.exec(u))) return [m[1] + 'やわにゃ', 'にゃ'];
  if ((m = /^(.*?)([一-龥ぁ-ん]*?)(目指す|進める|残す|切る|揃える|そろえる|抱える|入れ替える|回す|鳴く|流す|集める|置く|固める|押す|しまう|取っておく|とっておく|作る|下げる|降りる)にゃ$/.exec(u))) {
    const te = teForm(m[3]); if (ctx.variant === 2 && ctx.last) return [m[1] + m[2] + m[3] + 'わにゃ', 'にゃ']; if (te) return [m[1] + m[2] + te + 'えなにゃ', 'にゃ'];
  }
  if ((m = /^(.*)にゃ$/.exec(u))) {
    if (/(ない|いい|多い|少ない|遠い|近い|高い|安い|る|す|く|う|つ|た)$/.test(m[1])) return [m[1] + (ctx.alt ? 'でにゃ' : 'わにゃ'), 'にゃ'];
  }
  return [u, null];
};

// 先生（寺子屋の師匠・先生）：止め・指図＝なはれ／訳の間＝やさかい／ほか標準
P['先生'] = function (u, ctx) {
  let m;
  if ((m = /^(.*)抱えなさい$/.exec(u))) return [m[1] + '抱えておきなはれ', 'なはれ'];
  if ((m = /^(.*)なさい$/.exec(u))) return [m[1] + 'なはれ', 'なはれ'];
  return [u, null];
};

/* 節の中の言い換え（人格ごと） */
function inner(p, t) {
  if (p === 'ずんだ') { t = t.replace(/ボク/g, 'ぼく').replace(/なのだ、/g, 'やねん、').replace(/だから、/g, 'やから、').replace(/のだから/g, 'ねんから'); }
  if (['ずんだ', '軍師', '一姫'].includes(p)) t = t.replace(/ている/g, 'てる').replace(/でいる/g, 'でる');
  if (p === '軍師') t = t.replace(/だから、/g, 'やよって、').replace(/だが、/g, 'やけど、');
  if (p === '一姫') t = t.replace(/だから/g, 'やさかい').replace(/だにゃ、/g, 'やわにゃ、');
  if (p === '先生' || p === 'マダム') t = t.replace(/(です|だ)から、/g, 'やさかい、');
  if (p === '先生') t = t.replace(/([るいすくた])ので、/g, '$1さかい、');
  if (p === 'お嬢様') t = t.replace(/ですから、/g, 'でごあっさかい、');
  if (p === '執事') t = t.replace(/(でございます|です)から、/g, 'だすよってに、');
  if (p === '執事') {
    t = t.replace(/招待状の無い方/g, '紹介の無い方').replace(/銀器のそろわぬ食卓/g, '品のそろわぬ店先').replace(/テーブルの両端だけに銀器を置く/g, '棚の両端だけに品を置く').replace(/銀器を磨き終えた後/g, '帳面を締め終えた後').replace(/磨いた銀器/g, '磨いた看板').replace(/大切な銀器/g, '大切な帳面').replace(/備えの銀器のように/g, '蔵の備えのように').replace(/銀器の柄/g, '品の柄').replace(/揃いの銀器をしまう/g, '揃いの品を蔵へしまう')
      .replace(/銀器/g, '品').replace(/テーブルのセッティング/g, '店先の品出し').replace(/テーブル/g, '店先').replace(/食卓/g, '店先').replace(/食事の段どり/g, '店の段どり').replace(/招待客/g, 'お得意様').replace(/執事の心得/g, '手代の心得');
  }
  if (p === 'マダム') {
    t = t.replace(/、ウィ(?=[。！？])/g, '').replace(/^(トレビアン|セ・トレ・ボン|ノン)、/g, '').replace(/(。)(トレビアン|セ・トレ・ボン|ノン)、/g, '$1');
  }
  return t;
}

/* 節に割る：。！？で文、さらに文の中の「言い切り＋、」で節 */
const SPL = {
  '執事': /(でございます|ございます|なさいませ|ます|ましょう)、/g,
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
      const [nb, key] = P[p](u.body, { prev, first: idx === 0, alt: idx % 2 === 1, variant: it.variant, last: si === ss.length - 1 });
      out += nb + u.sep; prev = key || bare(nb).slice(-2); idx++;
    });
  });
  return out;
}

const res = SRC.map((it, i) => {
  const id = it.side + '|' + it.scene + '|' + it.personaKey + '|' + it.variant;
  const auto = convert(it);
  const text = OVER[id] != null ? OVER[id] : auto;
  return Object.assign({}, it, { dialect: 'osaka', std: it.text, text, auto: undefined, id: undefined });
});
res.forEach(r => { delete r.auto; delete r.id; if (r.persona === 'マダム') r.text = r.text.replace(/なのやわ/g, 'なんやわ').replace(/のやわ/g, 'んやわ'); });
const outP = process.argv[2] || ROOT + '/reports/y1202-w463-osaka.json';
fs.writeFileSync(outP, JSON.stringify(res, null, 1));
if (process.argv.includes('--dump')) {
  const who = process.argv[process.argv.indexOf('--dump') + 1];
  SRC.forEach((it, i) => { if (!who || it.persona === who) console.log(it.side + '|' + it.scene + '|' + it.personaKey + '|' + it.variant + '\t' + res[i].text); });
}
module.exports = { renyo, teForm };
