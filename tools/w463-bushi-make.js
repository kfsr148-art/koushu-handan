'use strict';
// 枠 四百六十三：標準の文 → ⑧武士。人格ごとの語尾の決め（reports/kuchou-*.md の ⑧武士の節）で文末を替え、
// あとで手直し（tools/w463-bushi-over.json）を当てる。使い方： node tools/w463-bushi-make.js
//   出力 reports/y1202-w463-bushi.json（元の欄＋dialect:"bushi"・std＝標準の文・text＝武士の文）
//   人物：執事＝家老（それがし・にござる／なされよ）、軍師＝軍配を握る参謀（それがし・でござる／が良い／ゆえ）、
//         ずんだ＝小姓（拙者・のでござる）、お嬢様＝姫君（わらわ・にございます／なさいませ）、
//         マダム＝武家の奥方様（わたくし・でございます／なさいな）、一姫＝町娘（連用形＋ねえにゃ）、先生＝剣術指南（身共・でござる／てござる／なされ）
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = JSON.parse(fs.readFileSync(path.join(ROOT, 'reports/y1201-w458-std.json'), 'utf8'));
const OVER_P = path.join(__dirname, 'w463-bushi-over.json');
const OVER = fs.existsSync(OVER_P) ? JSON.parse(fs.readFileSync(OVER_P, 'utf8')) : {};

/* ---------- 活用の手助け ---------- */
const SU_GODAN = '回残流申出渡外示落通戻直減足押崩伸延隠探放倒越写消返降話果';
const ICHI_I = ['降り', '借り', '足り', '浴び', '生き', '起き', '落ち', '過ぎ', '用い', '見', '居', '着'];
const I2U = { り: 'る', い: 'う', き: 'く', ぎ: 'ぐ', ち: 'つ', み: 'む', び: 'ぶ', に: 'ぬ' };
const I2A = { り: 'ら', い: 'わ', き: 'か', ぎ: 'が', ち: 'た', み: 'ま', び: 'ば', に: 'な', し: 'さ' };
function masuDict(st) {               // ます形の頭 → 辞書形
  if (/いたし$/.test(st)) return st.slice(0, -1) + 'す';
  if (/でき$/.test(st)) return st + 'る';
  if (/あり$/.test(st)) return st.slice(0, -1) + 'る';
  if (ICHI_I.some(k => st.endsWith(k))) return st + 'る';
  const l = st.slice(-1), p = st.slice(-2, -1);
  if (l === 'し') { if (SU_GODAN.indexOf(p) >= 0 || /手放$/.test(st.slice(0, -1))) return st.slice(0, -1) + 'す'; return st.slice(0, -1) + 'する'; }
  if (I2U[l]) return st.slice(0, -1) + I2U[l];
  return st + 'る';
}
function masuNeg(st) {                // ます形の頭 → 〜ぬ
  if (/でき$/.test(st)) return st + 'ぬ';
  if (/あり$/.test(st)) return st.slice(0, -2) + 'ござらぬ';
  if (ICHI_I.some(k => st.endsWith(k))) return st + 'ぬ';
  const l = st.slice(-1), p = st.slice(-2, -1);
  if (l === 'し') { if (SU_GODAN.indexOf(p) >= 0) return st.slice(0, -1) + 'さぬ'; return st.slice(0, -1) + 'せぬ'; }
  if (I2A[l]) return st.slice(0, -1) + I2A[l] + 'ぬ';
  return st + 'ぬ';
}
const U2I = { う: 'い', く: 'き', ぐ: 'ぎ', す: 'し', つ: 'ち', ぬ: 'に', ぶ: 'び', む: 'み', る: 'り' };
function adjU(a) {                    // 形容詞（〜い）→ 〜う（ございます の前）
  if (/いい$/.test(a)) return a.slice(0, -2) + 'よう';
  if (/良い$/.test(a)) return a.slice(0, -1) + 'う';
  if (/ない$/.test(a)) return a.slice(0, -2) + 'のう';
  if (/しい$/.test(a)) return a.slice(0, -2) + 'しゅう';
  return a.slice(0, -1) + 'う';
}
const ADJ = /(多い|少ない|強い|弱い|高い|安い|遠い|近い|早い|速い|悪い|良い|いい|広い|狭い|薄い|厚い|重い|軽い|細い|太い|硬い|堅い|固い|心細い|心強い|頼もしい|美しい|うれしい|嬉しい|大きい|小さい|すぎ|深い|浅い|固い|ほど遠い)$/;

/* ---------- 人格ごとの文末の替え：conv(節) → [替えた節, 鍵, 名詞の文か] ---------- */
const P = {};

// 執事＝家老：言い切り・訳＝にござる／止め・頼み＝なされよ／誘い＝標準（ましょう）／丁寧の「ます」は使わない（動詞は言い切り）
P['執事'] = function (u) {
  let m;
  if ((m = /^(.*)うございます$/.exec(u))) return [m[1] + 'うござる', 'ござる'];
  if ((m = /^(.*)でございます$/.exec(u))) return [m[1] + 'にござる', 'ござる', true];
  if ((m = /^(.*)ございます$/.exec(u))) return [m[1] + 'ござる', 'ござる'];
  if ((m = /^(.*)ございません$/.exec(u))) return [m[1] + 'ござらぬ', 'ぬ'];
  if ((m = /^(.*)なさいませ$/.exec(u))) return [m[1] + 'なされよ', 'なされよ'];
  if (/ましょう$/.test(u)) return [u, 'ましょう'];
  if ((m = /^(.*)ております$/.exec(u))) return [m[1] + 'ておる', 'おる'];
  if ((m = /^(.*)参りました$/.exec(u))) return [m[1] + '参った', 'た'];
  if ((m = /^(.*)揃いました$/.exec(u))) return [m[1] + '揃うた', 'た'];
  if ((m = /^(.*)ません$/.exec(u))) return [masuNeg(m[1]), 'ぬ'];
  if ((m = /^(.*)ます$/.exec(u))) { const d = masuDict(m[1]); return [d, d.slice(-1)]; }
  return [u, null];
};

// 軍師＝参謀：言い切り・読み・訳＝名詞＋でござる／指図＝〜が良い／止め・命令＝古風な命令形（〜よ・〜れ）はそのまま／訳のつなぎ＝ゆえ
P['軍師'] = function (u) {
  let m;
  if ((m = /^(.*)といい$/.exec(u))) return [m[1] + 'が良い', '良い'];
  if ((m = /^(.*)のがいい$/.exec(u))) return [m[1] + 'のが良い', '良い'];
  if ((m = /^(.*)だぞ$/.exec(u))) return [m[1] + 'でござる', 'ござる', true];
  if ((m = /^(.*[ぁ-んァ-ヶ一-龥々」}])だ$/.exec(u)) && !/[んたまいくてっ]だ$/.test(u)) return [m[1] + 'でござる', 'ござる', true];
  if ((m = /^(.*[らさかわたまばえけせてねべめれげ])ないぞ$/.exec(u)) && !/少な$/.test(m[1] + 'な')) return [m[1] + 'ぬ', 'ぬ'];
  if ((m = /^(.*)ぞ$/.exec(u))) return [m[1], m[1].slice(-1)];
  return [u, null];
};

// ずんだ＝小姓：のだ＝のでござる（なのだ＝なのでござる）。真ん中の体言止めはそのまま
P['ずんだ'] = function (u) {
  let m;
  if ((m = /^(.*)のだ$/.exec(u))) return [m[1] + 'のでござる', 'ござる'];
  return [u, null];
};

// お嬢様＝姫君：言い切り・訳＝にございます／読み＝なさいます／止め・頼み＝なさいませ／誘い＝ましょう。わ・の・もの・あそばせ は外す
function femNoun(u, cop) {            // 名詞・形容詞の文の終わり → 丁寧の形
  let m;
  if ((m = /^(.*)(?:が|は|も)?(?:無い|ない)ん?です(?:わ|の|のよ|もの|わよ)?$/.exec(u)) && /(が|は|も)(無い|ない)ん?です/.test(u)) { const k = /^(.*?)(無い|ない)ん?です/.exec(u); return [k[1] + 'ございません', 'せん']; }
  if ((m = /^(.*)(?:無い|ない)(?:のよ|わね)$/.exec(u)) && /(が|は|も)(無い|ない)/.test(u)) { const k = /^(.*?)(無い|ない)/.exec(u); return [k[1] + 'ございません', 'せん']; }
  if ((m = /^(.*)んです(?:わ|の|のよ|もの)?$/.exec(u))) {
    if (ADJ.test(m[1])) { const a = ADJ.exec(m[1]); return [m[1].slice(0, -a[0].length) + adjU(a[0]) + 'ございます', 'ます']; }
    return [m[1] + 'のでございます', 'ます'];
  }
  if ((m = /^(.*)です(?:わ|の|のよ|もの|わよ)?$/.exec(u)) || (m = /^(.*?)(?:なのよ|のよ|よ|わね|わ)$/.exec(u))) {
    const body = m[1];
    if (ADJ.test(body)) { const a = ADJ.exec(body); return [body.slice(0, -a[0].length) + adjU(a[0]) + 'ございます', 'ます']; }
    if (/(る|す|く|う|つ|む|ぶ|ぐ)$/.test(body) && /(のよ|わよ|わね|わ)$/.test(u)) return null;   // 動詞＋のよ は下で
    return [body.replace(/な$/, '') + cop + 'ございます', 'ます', true];
  }
  return null;
}
P['お嬢様'] = function (u) {
  let m;
  if ((m = /^(.*)ませ(?:ん)(?:わ|の|のよ|わよ)?$/.exec(u))) return [m[1].replace(/あり$/, 'ござい') + 'ません', 'せん'];
  if ((m = /^(.*)ます(?:わ|の|もの|のよ|わよ)?$/.exec(u))) return [m[1].replace(/あり$/, 'ござい') + 'ます', 'ます'];
  if ((m = /^(.*?)あそばせ$/.exec(u))) return [m[1] + 'なさいませ', 'ませ'];
  if (/ましょう$/.test(u)) return [u, 'ましょう'];
  const f = femNoun(u, 'に'); if (f) return f;
  return [u, null];
};

// マダム＝武家の奥方様：改まった丁寧語（でございます・ます・おります）／頼み＝なさいな／誘い＝ましょう。わ・の・のよ・ね は外す
P['マダム'] = function (u) {
  let m;
  if ((m = /^(.*)ませ(?:ん)(?:わ|の|のよ|わよ)?$/.exec(u))) return [m[1].replace(/あり$/, 'ござい') + 'ません', 'せん'];
  if ((m = /^(.*)ます(?:わ|の|のよ|わよ)?$/.exec(u))) return [m[1].replace(/あり$/, 'ござい') + 'ます', 'ます'];
  if (/なさいな$/.test(u)) return [u, 'なさいな'];
  if (/ましょう$/.test(u)) return [u, 'ましょう'];
  { const f0 = /です(?:わ|の|のよ|わよ|もの)?$|なのよ$|(?:い|[^るすくうつむぶぐ])(?:のよ|よ|わね)$/.test(u) ? femNoun(u, 'で') : null; if (f0) return f0; }
  if ((m = /^(.*?)([一-龥ぁ-ん]*?)(る|す|く|う|つ|む|ぶ|ぐ)(?:のよ|わよ|わ)$/.exec(u))) {
    const v = m[2] + m[3]; const l = v.slice(-1); let r;
    if (/[えけせてねへめれげぜでべぺ]る$/.test(v) || /(見る|居る)$/.test(v)) r = v.slice(0, -1); else r = v.slice(0, -1) + U2I[l];
    return [m[1] + r + 'ます', 'ます'];
  }
  const f = femNoun(u, 'で'); if (f) return f;
  return [u, null];
};

// 一姫＝町娘：言い切りは標準＋にゃ。止め・頼み（やる事の締め）は 五段の動詞の連用形＋ねえにゃ（一段は「ねえ」が打ち消しに聞こえるので標準のまま）
const ICHI_GODAN = ['目指す', '残す', '切る', '回す', '鳴く', '流す', '押す', '取っておく', 'とっておく', '残しておく', 'しまっておく', '置く', '持つ', '作る', 'しまう', '集めておく', '抱えておく', 'ためておく', 'ためこむ'];
P['一姫'] = function (u, ctx) {
  let m;
  if (ctx.last && ctx.doScene && (m = /^(.*?)(目指す|残しておく|取っておく|とっておく|しまっておく|集めておく|抱えておく|ためておく|残す|切る|回す|鳴く|流す|押す|置く|持つ|作る|しまう|ためこむ)にゃ$/.exec(u))) {
    const v = m[2]; const r = v.slice(0, -1) + U2I[v.slice(-1)];
    return [m[1] + r + 'ねえにゃ', 'にゃ'];
  }
  return [u, /にゃ$/.test(u) ? 'にゃ' : null];
};

// 先生＝剣術指南：言い切り・訳＝名詞＋でござる／付き合う・様子＝てござる（ています）／止め・指図＝なされ／読み・誘い＝標準
P['先生'] = function (u) {
  let m;
  if ((m = /^(.*)なさい$/.exec(u))) return [m[1] + 'なされ', 'なされ'];
  if ((m = /^(.*)([てで])います(?:よ)?$/.exec(u))) return [m[1] + m[2] + 'ござる', 'ござる', false, u];
  if ((m = /^(.*)です(?:よ|ね)?$/.exec(u))) {
    if (ADJ.test(m[1]) || /(ない|無い)$/.test(m[1])) return [m[1] + 'です', 'です'];
    return [m[1] + 'でござる', 'ござる', true, u];
  }
  return [u, null];
};

/* ---------- 節の中の言い換え ---------- */
function inner(p, t) {
  if (p === '執事') {
    t = t.replace(/([^、。]*?)ます(ので|から)、/g, (a, b) => masuDict(b) + 'ゆえ、');
    t = t.replace(/でございますから、/g, 'にござれば、').replace(/ですから、/g, 'ゆえ、').replace(/わたくし/g, 'それがし')
      .replace(/と申しまして、/g, 'と申して、').replace(/でございますが、/g, 'にござるが、').replace(/ございますが、/g, 'ござるが、')
      .replace(/招待状の無い方は、お通しできぬもの/g, '通行手形の無い者は、関所を通れぬもの')
      .replace(/揃いの銀器/g, '揃いの太刀').replace(/銀器/g, '太刀').replace(/テーブルのセッティング/g, '陣立て').replace(/セッティング/g, '陣立て')
      .replace(/テーブル/g, '床の間').replace(/食卓/g, '膳').replace(/招待客/g, '客人').replace(/執事の心得/g, '家老の心得').replace(/執事/g, '家老');
  }
  if (p === '軍師') {
    t = t.replace(/だから、/g, 'ゆえ、').replace(/なので、/g, 'ゆえ、').replace(/と言って、/g, 'と申して、').replace(/([てで])いる(?=[、。！ぞ])/g, '$1おる').replace(/([てで])いる(?=[^ぁ-ん])/g, '$1おる');
  }
  if (p === 'ずんだ') t = t.replace(/ボク/g, '拙者').replace(/ぼく/g, '拙者').replace(/だから、/g, 'でござるから、');
  if (p === 'お嬢様') t = t.replace(/わたくし/g, 'わらわ').replace(/^あら、/, '').replace(/(。)あら、/g, '$1').replace(/ですから、/g, 'にございますから、');
  if (p === 'マダム') {
    t = t.replace(/、ウィ(?=[。！？])/g, '').replace(/^(トレビアン|セ・トレ・ボン|ノン)、/g, '').replace(/(。)(トレビアン|セ・トレ・ボン|ノン)、/g, '$1')
      .replace(/申しましてね、/g, '申しまして、').replace(/ですから、/g, 'でございますから、');
  }
  if (p === '先生') t = t.replace(/ですから、/g, 'でござるから、');
  return t;
}

/* 節に割る（文の中の「言い切り＋、」） */
const SPL = {
  '執事': /(でございます|ございます|なさいませ|ます|ましょう)、/g,
  '軍師': /(だぞ|ぞ|(?<![たまいんくてっ])だ)、/g,
  'ずんだ': /(のだ)、/g,
  'お嬢様': /(ですわ|ますわ|ですの|ますの|あそばせ|ですもの|ますもの)、/g,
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
function sentences(t) { return String(t || '').split(/(?<=[。！？])/).map(x => x.trim()).filter(Boolean); }
const WAKE = ['tsujo-w-butler', 'tsujo-w-strategist', 'tsujo-w-blunt', 'tsujo-w-lady', 'tsujo-w-french', 'tsujo-w-ichihime', 'tsujo-w-sensei', 'tanyao', 'cheap', 'far', 'shape', 'honor', 'few', 'pair', 'chi-t', 'chi-f'];

function convert(e) {
  const p = e.persona; const ss = sentences(inner(p, e.text));
  const units = [];
  ss.forEach((s, si) => toUnits(p, s).forEach((u, ui, arr) => units.push(Object.assign(u, { lastOfText: si === ss.length - 1 && ui === arr.length - 1 }))));
  const out = []; let prevKey = null, prevIdx = -1;
  units.forEach((u, i) => {
    let r = P[p](u.body, { last: u.lastOfText, doScene: WAKE.indexOf(e.scene) < 0, variant: e.variant }) || [u.body, null];
    let [body, key, isNoun, orig] = r;
    if (key && key === prevKey) {                          // 同じ語尾が続く時のよけ方
      if (isNoun && p !== '先生' && p !== '執事') body = body.replace(/(にございます|でございます|でござる)$/, '');
      else if (orig) body = orig.replace(/(です|ます)(よ|ね)$/, '$1');                         // 先生：標準の です・ています に戻す
      else if (out[prevIdx] && out[prevIdx].noun && p !== '執事') out[prevIdx].body = out[prevIdx].body.replace(/(にございます|でございます|でござる)$/, '');
    }
    out.push({ body, sep: u.sep, noun: !!isNoun });
    prevKey = key; prevIdx = out.length - 1;
  });
  return out.map((u, i) => u.body + u.sep + (u.sep === '。' || u.sep === '！' || u.sep === '？' ? '' : '')).join('').replace(/([。！？])(?=[^\s」])/g, '$1');
}


/* お嬢様・マダム：ます（ございます）が二文続く所のよけ方 */
function femFix(p, text) {
  const ss = sentences(text); const isM = s => /(ございます|ます)。$/.test(s);
  for (let i = 1; i < ss.length; i++) {
    if (!(isM(ss[i - 1]) && isM(ss[i]))) continue;
    const a = ss[i - 1], b = ss[i];
    if (/と申します。$/.test(a) && (a.length + b.length) <= 44) { ss[i - 1] = a.replace(/と申します。$/, 'と申しまして、') + b; ss.splice(i, 1); i--; continue; }
    if (/(枚|組|種|ずつ|以上)も?ございます。$/.test(a)) { ss[i - 1] = a.replace(/も?ございます。$/, '。'); continue; }
    if (/ています。$/.test(a)) { ss[i - 1] = a.replace(/ています。$/, 'てまいりました。'); continue; }
    if (/ています。$/.test(b)) { ss[i] = b.replace(/ています。$/, 'てまいりました。'); continue; }
    if (i === ss.length - 1 && !/なさい(ませ|な)、/.test(b) && /(目指し|切り|抱え|残し|進め)ます。$/.test(b)) { ss[i] = b.replace(/ます。$/, p === 'お嬢様' ? 'なさいませ。' : 'なさいな。'); continue; }
  }
  return ss.join('');
}

const res = SRC.map(e => {
  const key = e.persona + '|' + e.scene + '|' + e.variant;
  let text = OVER[key] != null ? OVER[key] : convert(e);
  if (OVER[key] == null && (e.persona === 'お嬢様' || e.persona === 'マダム')) text = femFix(e.persona, text);
  if (OVER[key] == null && e.persona === 'ずんだ') text = sentences(text).map(x => (x.replace(/{[a-z0-9]+}/g, 'xxxx').length > 41 ? x.replace(/のでござる。$/, 'でござる。') : x)).join('');
  if (e.persona === '一姫' || e.persona === 'ずんだ') text = text.replace(/！(?=\S)/g, '！ ');
  return Object.assign({}, e, { dialect: 'bushi', std: e.text, text, overridden: OVER[key] != null });
});
fs.writeFileSync(path.join(ROOT, 'reports/y1202-w463-bushi.json'), JSON.stringify(res, null, 1));
console.log('文 ' + res.length + '・手直し ' + res.filter(x => x.overridden).length);
