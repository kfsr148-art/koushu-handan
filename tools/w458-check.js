#!/usr/bin/env node
// 枠 四百五十八：tools/w454-check.js の写しに、本人の決め（y1201-1959 ②）の一つを足した篩。
//   足した所：攻めの場面のうち「いつまで」を受け持つ部品（ITSU_ATTACK の 23 場面）は、「やる事」の文の中に {turn}巡目まで（に／の）＋目当て（一向聴か聴牌。GOAL の表）を
//             一度だけ言う。型は十二番目の「いつまで（攻め）」。訳だけの部品（tsujo-w-*・tanyao）と守りの部品に {turn} があれば、同じ型で拾う。
//             攻めの文の「守りの話」（線の後付け）は、受け持つ部品の「{turn}巡目」だけ数えない。ほかの十一の型は w454 のまま。
// 枠 四百五十四：標準の助言の文（場面ごとの部品）を、枠 四百五十一とその決め足し・決め足し三・本人の決め（y1201-1827）で篩う。
//   使い方： node tools/w458-check.js <文のJSON> [--out <結果のJSON>] [--story] [--list]
//   入力  ： [{scene, persona, variant, text, side}] の配列（side は 攻め／守り。attack／defence も読む）
//   出力  ： 型ごとの件数（引っかかった文の数）と、引っかかった文の一覧。--story は場面をまたぐ重なり（組んだ時の話）も出す。
//   本体（koushu-handan.html）は読まない・触らない。字だけを見る。
//
// 型は十二（w454 の十一＋「いつまで（攻め）」）。字面の決まりで言い切れる物と、見当（ヒューリスティック）の物がある。
//   言い切れる物 ：ヨシ／呼び名（表にある語）／長さ／指示語（表にある語）／牌の読み（表にある形）／同じ語尾の連続（語尾の鍵の決めどおり）
//                  ／いつまで（攻め）のうち {turn} の数・「{turn}巡目まで（に／の）」の形・目当ての語が同じ文にあるか・巡目の話が二つ無いか
//   見当の物     ：線の後付け／意味の重なり／必ず入れる三つ／結論の言い直し／文の終わりの禁止（「〜な」は言い切れる。打ち消しの言い切りは見当）
//                  ／いつまで（攻め）のうち「{turn} の文に牌の動きがあるか」（動きの語の表 ACT で見る。後ろに足しただけの一文を拾うため）
//   見当の物は、拾いこぼし（言い換え・たとえの中の重なり）と拾いすぎの両方がある。0件は「字面の決まりに当たる物が無い」までしか言わない。
'use strict';
const fs = require('fs');

const TYPES = ['線の後付け', '意味の重なり', '必ず入れる三つ', '指示語', '同じ語尾の連続', '結論の言い直し', '文の終わりの禁止', '牌の読み', '呼び名', 'ヨシ', '長さ', 'いつまで（攻め）'];

/* ---------- 文の切り方 ---------- */
function maskQuote(t) { return String(t).replace(/「[^」]*」/g, '「◯」'); }          // 引いた麻雀の言葉の中は、多くの型で数えない
function sentences(t) { return String(t || '').split(/(?<=[。！？])/).map(x => x.trim()).filter(Boolean); }
function bare(s) { return String(s).replace(/[。！？!?…\s]+$/, ''); }
const PH_LEN = 4;                                                                    // {cut} などの入れ物は4字に数える（牌の名の長さの見当）
function slen(s) { return bare(s).replace(/\{[a-z0-9]+\}/g, 'x'.repeat(PH_LEN)).length; }

/* ---------- 場面の役目（必ず入れる三つ・結論の言い直しで使う） ----------
   wake＝訳だけを言う部品（どうする・何を・いつまで は別の部品が言う）／dou＝どうする／nani＝何を（牌）／itsu＝いつまで（巡目）。
   攻めの場面に「いつまで」の入れ物（巡目の数）は無い（本人の決め①で巡目の線を後ろに付けないため）。無い物は数えず、na に出す。 */
const WAKE_ATTACK = ['tsujo-w-butler', 'tsujo-w-strategist', 'tsujo-w-blunt', 'tsujo-w-lady', 'tsujo-w-french', 'tsujo-w-ichihime', 'tsujo-w-sensei', 'tanyao'];
const WAKE_DEFENCE = ['cheap', 'far', 'shape', 'honor', 'few', 'pair', 'chi-t', 'chi-f'];
const REQ = {};
WAKE_ATTACK.concat(WAKE_DEFENCE).forEach(s => { REQ[s] = { wake: true }; });
['kokushi', 'yakuman', 'chiitoi', 'toitoi', 'ikk', 'neko', 'some', 'yakuhai', 'chanta', 'ipeko', 'pinfu', 'yakuhai1', 'yakuhai2', 'warui',
  'shosangen', 'daisangen', 'tsuiso', 'shosushi', 'daisushi', 'churen', 'ryuiso', 'chinroto', 'tsujo-cut', 'cutkeep', 'nito', 'jihai', 'ukai', 'jihaio']
  .forEach(s => { REQ[s] = { dou: true, nani: true }; });
['nashi', 'kyu'].forEach(s => { REQ[s] = { dou: true }; });
['sobat', 'sen'].forEach(s => { REQ[s] = { dou: true, nani: true, itsu: true }; });
const DROPPED = ['riichi-keep', 'riichi-nokeep'];                                    // 本人の決め②：使わない二場面

/* 枠 四百五十八：攻めで「いつまで」を受け持つ部品（＝攻めの場面のうち、訳だけの部品 WAKE_ATTACK を除いた 23 場面）と、場面ごとの目当て。
   目当ては 一向聴 が既定。向聴0〜1（ikk）・役なしの早い手（nashi。向聴0〜2）・七対子（chiitoi。入れ替えの文は対子5組＝一向聴の時に出る）・
   国士（kokushi）・役満手前（yakuman）は 聴牌。守りの部品（warui・kyu など）と訳だけの部品は受け持たない。 */
const ITSU_ATTACK = ['kokushi', 'yakuman', 'chiitoi', 'toitoi', 'ikk', 'neko', 'tsujo-cut', 'some', 'yakuhai', 'nashi', 'chanta', 'ipeko', 'pinfu', 'yakuhai1', 'yakuhai2',
  'shosangen', 'daisangen', 'tsuiso', 'shosushi', 'daisushi', 'churen', 'ryuiso', 'chinroto'];
const GOAL = {}; ITSU_ATTACK.forEach(s => { GOAL[s] = '一向聴'; });
['kokushi', 'yakuman', 'chiitoi', 'ikk', 'nashi'].forEach(s => { GOAL[s] = '聴牌'; });
function ownsItsu(it) { return it.side === '攻め' && ITSU_ATTACK.indexOf(it.scene) >= 0; }

const ACT = /(切[らりるれっろ]|お切り|残[しすせそ]|お残し|鳴[いかきくけ]|お鳴き|押[しすせそ]|染め|流[しすせそ]|お流し|回[しすせ]|抱え|抱っこ|入れ替え|付け|お下げ|下げ[るよま]|そろえ|揃え|ためて|ためこ|ため[るま]|用意|集め|持[ちつ]|置[きくいけ]|取り置|取ってお|とってお|固め|崩さ|手放|しまってお|隠してお|進め|作[りるっ]|据え|立直|にする|にいたし|にしな|にしま|退かせ|組み直|ポン)/;
const TILE = /(\{cut\}|\{keep\}|\{lab2?\}|\{yomi\}|牌|対子|刻子|順子|ドラ|両面|雀頭|並び|字牌|色|組|發|ソーズ|マンズ|ピンズ|方)/;
const TURN = /(\{jun\}|\{turn\}|[0-9０-９]+|[一二三四五六七八九十]+)巡目/;

/* ---------- 一、線の後付け ---------- */
const DEF_TALK = /(降り[るたてまよ]|ベタオリ|オリ[るた]|守りに回|リーチが来|リーチには|放銃|振り込|安全牌|巡目)/;   // 攻めの文に付けない守りの話
function chkSen(it, ss, mq) {
  const out = [];
  if (DROPPED.indexOf(it.scene) >= 0) out.push('使わない場面（リーチを受けた時）');
  const mqA = ownsItsu(it) ? mq.replace(/\{turn\}巡目/g, '') : mq;                  // 枠 四百五十八：受け持つ部品の「{turn}巡目」は守りの話に数えない
  if (it.side === '攻め' && DEF_TALK.test(mqA)) out.push('攻めの文に守りの話：' + DEF_TALK.exec(mqA)[0]);
  const ms = ss.map(maskQuote);
  const lineIdx = ms.map((s, i) => (TURN.test(s) ? i : -1)).filter(i => i >= 0);
  if (lineIdx.length > 1) out.push('巡目の線が二つの文にある');
  lineIdx.forEach(i => { if (!ACT.test(ms[i])) out.push('線の数が「やる事」の文に入っていない'); });
  if (lineIdx.length) { const last = lineIdx[lineIdx.length - 1]; for (let j = last + 1; j < ms.length; j++) { if (!ACT.test(ms[j])) out.push('線の後ろに足した文：' + bare(ss[j]).slice(0, 16)); } }
  return out;
}

/* ---------- 二、意味の重なり（一つの文の中で、同じ要素を二度言う） ---------- */
const NAMES = /(九種九牌|七対子|対々和|三色|一色|一向聴|三向聴|二兎|三元牌|一盃口|小三元|大三元|字一色|小四喜|大四喜|九蓮宝燈|緑一色|清老頭|混一色|清一色|四喜|国士無双|一撃|二段構え|一粒|一人|一番|一つ|二つ|三つ)/g;
const KANJI_NUM = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
function normNum(x) { if (/^[一二三四五六七八九十]$/.test(x)) return String(KANJI_NUM[x]); if (x === '十三') return '13'; return x.replace(/[０-９]/g, c => String('０１２３４５６７８９'.indexOf(c))); }
const CUT_POS = /(切り捨て|切[りるれっろ](?!捨て)|切ら(?![ずなぬ])|お切り|(?<!切り)捨て[るよ]|お下げ|下げ[るよま]|手放[しすせ](?![なさ])|お帰り|退かせ)/g;
const CUT_NEG = /(抱える?な(?![いさ])|抱えず|持たず|残さず)/g;                         // 抱えるな・持たずに ＝ 切る話
const KEEP_POS = /(残[しすせそ](?!ず)|お残し|抱え(?!るな|ず|な[^い])|抱っこ|取り置|[取と]ってお(?:く|け|い|こ|き[まな])|手元に置|お持ち|しまってお|隠してお)/g;
const KEEP_NEG = /(切ら(ず|ない|ぬ)|崩さ(ず|ない|ぬ)|崩しません|手放さ(ず|ない|ぬ)|手放すな)/g;   // 切らず・崩さぬ ＝ 抱える話
const SAME_PAIRS = [
  ['二枚ずつ揃える／対子は崩さない', /二枚ずつ(そろ|揃)え/, /対子は崩さ|対子は残/],
  ['同じ牌を2回切れる／二度守れる', /2回続けて切れ/, /(二度|2回|二回)[もで]?守/],
  ['切る牌を名指しした後の「切って」', /(初手|切るの)は\{cut\}/, /を切って/]
];
function chkKasanari(it, ss, mq) {
  const out = [];
  const t = mq.replace(NAMES, '◆');
  const by = {};
  let m; const reQ = /(\{[nm]\}|[0-9０-９]+|十三|[一二三四五六七八九十])(巡目|枚(?!目)|組|種|回|度)/g;
  while ((m = reQ.exec(t))) { let unit = m[2] === '度' ? '回' : m[2]; const k = normNum(m[1]) + unit; by[k] = (by[k] || 0) + 1; }
  Object.keys(by).filter(k => by[k] >= 2).forEach(k => out.push('同じ数を二度：' + k));
  const cut = (t.match(CUT_POS) || []).length + (t.match(CUT_NEG) || []).length;
  const keep = (t.match(KEEP_POS) || []).length + (t.match(KEEP_NEG) || []).length;
  if (cut >= 2) out.push('切る話が' + cut + '回');
  if (keep >= 2) out.push('抱える話が' + keep + '回');
  const ph = {}; (it.text.match(/\{[a-z0-9]+\}/g) || []).forEach(p => { ph[p] = (ph[p] || 0) + 1; });
  Object.keys(ph).filter(p => ph[p] >= 3).forEach(p => out.push('同じ牌の名を三度：' + p));
  SAME_PAIRS.forEach(p => { if (p[1].test(t) && p[2].test(t)) out.push('同じ事を指す言い方の組：' + p[0]); });
  const q = /「([^」]{4,24})」/.exec(it.text);                                        // 引いた言葉の頭4字を、地の文でもう一度言う（今の篩の「二度言い」と同じ見方）
  if (q && it.text.replace(/「[^」]*」/g, '').indexOf(q[1].slice(0, 4)) >= 0) out.push('引いた言葉を地の文で繰り返す：' + q[1]);
  return out;
}

/* ---------- 三、必ず入れる三つ（その場面が受け持つ物だけ） ---------- */
function chkMitsu(it, ss, mq) {
  const r = REQ[it.scene]; const out = [];
  if (!r) return ['場面の役目の表に無い場面：' + it.scene];
  if (r.wake) return out;
  if (r.dou && !ACT.test(mq)) out.push('どうする が無い');
  if (r.nani && !(ACT.test(mq) && TILE.test(mq))) out.push('何を（牌）が無い');   // 牌の名は前の文にあってもよい（「{lab}の対子がある。出たら鳴く」）
  if (r.itsu && !TURN.test(mq)) out.push('いつまで（巡目）が無い');
  return out;
}
function naOf(it) { const r = REQ[it.scene] || {}; const na = []; if (r.wake) return ['訳だけの部品（三つは別の部品が言う）']; if (!r.itsu && !ownsItsu(it)) na.push('いつまで の入れ物が無い場面'); if (!r.nani) na.push('何を の牌が無い場面'); return na; }

/* ---------- 十二、いつまで（攻め）：枠 四百五十八 ----------
   受け持つ部品：{turn} がちょうど一度／「{turn}巡目まで（に・の・には）」の形／同じ文に目当ての語（GOAL の表。もう片方の語は不可）／
                 目当ての語は「　」の外で一度だけ／{turn} のほかに巡目の話が無い／{turn} の文に牌の動きがある（＝後ろに足しただけの一文でない）。
   受け持たない部品（訳だけの部品・守り）：{turn} があれば拾う。 */
const GOAL_VERB = /^(へと?|に|を|まで|が)?(お?進め|持ち込|届|目指|仕上げ|取[りるれっろ]|参り|間に合|する|し|いたし)[ぁ-んー]*/;   // 目当てのすぐ後ろの「〜へ進める・を目指す」は牌の動きに数えない
function chkItsu(it, ss, mq) {
  const out = []; const n = (it.text.match(/\{turn\}/g) || []).length;
  if (!ownsItsu(it)) { if (n) out.push('いつまで を受け持たない部品に {turn} がある'); return out; }
  if (n === 0) { out.push('いつまで（{turn}巡目まで）が無い'); return out; }
  if (n > 1) out.push('{turn} が' + n + '回');
  if (!/\{turn\}巡目まで(には|に|の)/.test(it.text)) out.push('「{turn}巡目まで（に／の）」の形でない');
  if (/(巡目|巡まで|[0-9０-９一二三四五六七八九十]巡)/.test(mq.replace(/\{turn\}巡目/g, ''))) out.push('巡目の話がもう一つある');
  const goal = GOAL[it.scene], other = goal === '聴牌' ? '一向聴' : '聴牌';
  const ms = ss.map(maskQuote); const idx = ms.map((s, i) => (s.indexOf('{turn}') >= 0 ? i : -1)).filter(i => i >= 0);
  if (idx.length !== 1) { out.push('{turn} が「　」の中か、二つの文にある'); return out; }
  const s = ms[idx[0]]; const gi = s.indexOf(goal), ti = s.indexOf('{turn}');
  if (gi < 0) { out.push('{turn} の文に目当て（' + goal + '）が無い'); return out; }
  if (s.indexOf(other) >= 0) out.push('{turn} の文に別の目当て（' + other + '）がある');
  if (mq.split(goal).length - 1 >= 2) out.push('目当て（' + goal + '）を二度言う');
  const a = Math.min(gi, ti), b = Math.max(gi + goal.length, ti + '{turn}'.length);
  const rest = s.slice(0, a) + s.slice(b).replace(GOAL_VERB, '');
  if (!ACT.test(rest)) out.push('{turn} の文に牌の動きが無い（後ろに足しただけの一文）：' + bare(s).slice(0, 16));
  return out;
}

/* ---------- 四、指示語 ---------- */
const SHIJI = /(それぞれ)|(それ|これ|(?<![ぁ-ん])あれ(?![ばど])|その|あの(?![ぁ-ん]{0,1}ね)|そこ|あそこ|ここ(?!ろ)|そちら|こちら|あちら|そういう|そうした|そうすれば|こういう|こうした|こ(?:の)(?!手|まま|配牌))/g;
function chkShiji(it, ss, mq) {
  const out = []; let m; SHIJI.lastIndex = 0;
  while ((m = SHIJI.exec(mq))) { if (!m[1]) out.push('指示語：' + m[2] + '（' + mq.slice(Math.max(0, m.index - 4), m.index + 8) + '）'); }
  return out;
}

/* ---------- 五、同じ語尾の連続 ----------
   語尾の鍵：文の終わりの記号と、終わりの合いの手（、ウィ 等）を外した後の終わり。
   「のだ」「にゃ」「ぞ」「だ（断定）」はそれぞれ一つの鍵。ほかは終わりの2字（です・ます・すわ・すの・さい・いな・ませ・ょう …）。
   「〜のだ、〜のだ。」のように言い切りを「、」でつないだ形も、二つの文として見る。 */
const TAIL_TAG = /、(ウィ|ノン|ね|よ)$/;
const SPLICE = /(のだ|にゃ|ですわ|ますわ|ですのよ|ますのよ|ですの|ますの|でございます|です|ます|ですもの|あそばせ|なさいな|なさいませ|なさい|ましょう|のよ|わよ|(?<![たまいんく])だ|ぞ)、/g;
function endKey(s) {
  let x = bare(s).replace(/[」』]+$/, '').replace(TAIL_TAG, '');
  if (/のだ$/.test(x)) return 'のだ';
  if (/にゃ$/.test(x)) return 'にゃ';
  if (/ぞ$/.test(x)) return 'ぞ';
  if (/だ$/.test(x)) return 'だ';
  return x.slice(-2);
}
function units(ss) {
  const out = [];
  ss.forEach(s => {
    const m = maskQuote(s); let last = 0, k; SPLICE.lastIndex = 0;
    while ((k = SPLICE.exec(m))) { const head = m.slice(last, k.index + k[1].length), rest = bare(m.slice(k.index + k[0].length)); if (rest.length >= 4 && head.length >= 4 && !/^(にゃにゃ|にゃ)$/.test(head) /* 頭の合いの手「にゃにゃ、」は文に数えない */) { out.push(head); last = k.index + k[0].length; } }
    out.push(m.slice(last));
  });
  return out;
}
function chkGobi(it, ss) {
  const out = []; const us = units(ss);
  for (let i = 1; i < us.length; i++) { const a = endKey(us[i - 1]), b = endKey(us[i]); if (a && a === b) out.push('「' + a + '」が続く：…' + bare(us[i - 1]).slice(-8) + '／…' + bare(us[i]).slice(-8)); }
  return out;
}

/* ---------- 六、結論の言い直し ---------- */
const CONC = ['国士', '役満', '七対子', '対々和', 'タンヤオ', '断么九', '聴牌', '混一色', 'チャンタ', '一盃口', '平和', '小三元', '大三元', '字一色', '小四喜', '大四喜', '九蓮宝燈', '緑一色', '清老頭', '九種九牌', '攻め', '守り'];
const STANCE_ATK = /(押[しすせそ]|攻め[るよまな]|前へ|前に出|勝負|育て|終わらせ|まっすぐ)/;
const STANCE_DEF = /(見切[るりれっ]|見送|退[くけ](?!口)|無理はし|爪をしま|降りる(?![時折])|降りましょう|降りなさい|降りよ|引き際|欲張|動かさぬ|守りに回(しなさい|すのがよう|せ。|すのだ。|すにゃ。|しましょう)|ご用心|用心|気をつけ|注意し|急げ)/;
function chkKetsuron(it, ss, mq) {
  const out = []; const ms = ss.map(maskQuote); const r = REQ[it.scene] || {};
  if (r.wake) { const re = it.side === '攻め' ? STANCE_ATK : STANCE_DEF; if (re.test(mq)) out.push('訳の部品で結論（どうする）を言う：' + re.exec(mq)[0]); }
  if (ms.length >= 2) CONC.forEach(w => { if (ms[0].indexOf(w) >= 0 && ms.slice(1).some(s => s.indexOf(w) >= 0)) out.push('頭の結論を後でもう一度：' + w); });
  return out;
}

/* ---------- 七、文の終わりの禁止 ---------- */
const KINSHI_NA = /((?<![よそ])うな|(?<!ま)すな|[るくぐつぬぶむ]な)$/;                 // 切るな・崩すな・手放すな（文の終わりと「、」の前）
const KINSHI_NEG = /(((?<!少)ない|ぬ)(こと|事)(だ|ね|です|よ|なのだ|にゃ|ですわ|ですの)?|てはいけ(ない|ません)|てはなら(ない|ぬ)|禁物(だ|よ|です|ですわ|ですの)?|(切ら|崩さ|手放さ|抱え|持た|追わ|鳴か|残さ|動かさ|終わらせ)(ない|ぬ|ず|ません)(の|のだ|にゃ|わ|わよ|ぞ|よ|ね|ですわ|ですの|んですの)?|(切り|崩し|手放し|追い|鳴き|持ち|残し)ません(わ|の|よ|わよ)?)$/;
function chkKinshi(it, ss) {
  const out = [];
  ss.map(maskQuote).forEach(s => {
    const b = bare(s).replace(TAIL_TAG, '');
    b.split('、').forEach((c, i, a) => { if (KINSHI_NA.test(c)) out.push('禁止の「な」で終わる' + (i < a.length - 1 ? '（「、」の前）' : '') + '：' + c.slice(-8)); });
    if (KINSHI_NEG.test(b)) out.push('打ち消しで言い切る：' + b.slice(-10));
  });
  return out;
}

/* ---------- 八、牌の読み ---------- */
const NUM = '[一二三四五六七八九1-9１-９]';
const YOMI_RANGE = new RegExp(NUM + '(?:[・と〜～ー]|から)' + NUM + '(?![枚組種回度つ人本巡向色])');        // 一と九・二から八・四・五・六・2〜8
const YOMI_SUIT = new RegExp(NUM + '(萬|筒|索|マン|ピン|ソー)');                                         // 一萬・7ソー（イーマン・チーソー と書く）
const YOMI_NUMPAI = new RegExp(NUM + 'の牌');
const BARE_CHI = /チー(?!マン|ピン|ソー|して|で鳴|する|を?し|で[はも]|と[はい])/;                              // 色の付かない「チー」
const CHI_AFTER_TILE = /(マン|ピン|ソー|萬|筒|索|東|南|西|北|白|發|中|\})を?チー/;                          // 牌の名のすぐ後ろの鳴きのチー
function chkYomi(it, ss, mq) {
  const out = []; const t = mq.replace(NAMES, '◆');
  let m;
  if ((m = YOMI_RANGE.exec(t))) out.push('数の牌を麻雀の読みで言っていない：' + t.slice(Math.max(0, m.index - 3), m.index + 8));
  if ((m = YOMI_SUIT.exec(t))) out.push('数＋色が麻雀の読みでない：' + m[0]);
  if ((m = YOMI_NUMPAI.exec(t))) out.push('数の牌を麻雀の読みで言っていない：' + m[0]);
  if (/(索子|萬子|筒子)/.test(t)) out.push('色の名が漢字（ソーズ・マンズ・ピンズ と書く）');
  if ((m = CHI_AFTER_TILE.exec(it.text))) out.push('牌の名のすぐ後ろに鳴きのチー：' + m[0]);
  else if ((m = BARE_CHI.exec(it.text))) out.push('色の付かない「チー」：' + it.text.slice(Math.max(0, m.index - 3), m.index + 6));
  return out;
}

/* ---------- 九、呼び名／十、ヨシ／十一、長さ ---------- */
const YOBINA = /(お客様|お客さま|ご主人(様|さま)?|モナミ|そなた|あなた|貴方|おぬし|お主|旦那(様|さま|さん)?|皆様|みなさん|みんな|諸君|マドモアゼル|ムッシュ)/;
function chkYobina(it) { const m = YOBINA.exec(it.text); return m ? ['呼び名：' + m[0]] : []; }
function chkYoshi(it) { const m = /(ヨシ|(^|[、。！？「\s])よし|よーし)/.exec(it.text); return m ? ['ヨシ：' + m[0]] : []; }
const MAX_SENT = 40, MAX_N = 3, SHORT4 = 24;
function chkNagasa(it, ss) {
  const out = [];
  ss.forEach(s => { const n = slen(s); if (n > MAX_SENT) out.push('一文が' + n + '字：' + bare(s).slice(0, 12) + '…'); });
  if (ss.length > 4) out.push('一場面に' + ss.length + '文');
  else if (ss.length === 4 && ss.some(s => slen(s) > SHORT4)) out.push('四文のうち' + SHORT4 + '字を越える文がある');
  return out;
}

const CHECKS = {
  '線の後付け': chkSen, '意味の重なり': chkKasanari, '必ず入れる三つ': chkMitsu, '指示語': chkShiji, '同じ語尾の連続': chkGobi, '結論の言い直し': chkKetsuron,
  '文の終わりの禁止': chkKinshi, '牌の読み': chkYomi, '呼び名': chkYobina, 'ヨシ': chkYoshi, '長さ': chkNagasa, 'いつまで（攻め）': chkItsu
};
function normSide(s) { return /攻|attack/i.test(String(s || '')) ? '攻め' : /守|defen/i.test(String(s || '')) ? '守り' : String(s || ''); }
function checkLine(raw) {
  const it = Object.assign({}, raw, { side: normSide(raw.side), text: String(raw.text || '') });
  const ss = sentences(it.text), mq = maskQuote(it.text); const hits = [];
  TYPES.forEach(k => { CHECKS[k](it, ss, mq).forEach(why => hits.push({ type: k, why })); });
  return hits;
}

/* ---------- 場面をまたぐ重なり（--story）：一人の一通りで、同じ話に並び得る部品どうし ----------
   守りは 訳（一つ）→ 切る牌と残す牌 → 対子の種 → ひと言（一つまで）→ 撤退の線、攻めの通常は 訳 → 切る牌 の順に積まれる（reports/advice-kumitate.md）。
   ここは十一の型とは別に数える（文の直しではなく、組む時にどちらを出すかの決めが要るため）。 */
const CO_DEF = { wake: ['cheap', 'far', 'shape', 'honor', 'few', 'pair'], body: ['cutkeep'], tane: ['chi-t', 'chi-f'], hito: ['nito', 'jihai', 'ukai', 'sobat', 'jihaio'], sen: ['sen'] };
const STORY_SAME = [
  ['pair', 'chi-t', '対子が多い→守りに回せる／対子は盾になる'], ['pair', 'chi-f', '対子が多い→守りに回せる／対子は安全牌の代わり'], ['pair', 'nito', '対子を守りに回す を二度'],
  ['chi-t', 'nito', '対子は盾／対子は安全牌に回す'], ['chi-f', 'nito', '対子は安全牌の代わり／対子は安全牌に回す'],
  ['cutkeep', 'jihai', '{keep}は残す／{keep}は最後まで抱える'], ['jihaio', 'sen', '字牌を最後まで抱える／字牌と端と対子を7枚'], ['honor', 'jihaio', '字牌が多くて守れる／字牌を抱える'],
  ['cutkeep', 'ukai', '切る牌を二つ名指し（{cut} と浮いたドラ）']
];
function slotOf(scene) { return Object.keys(CO_DEF).find(k => CO_DEF[k].indexOf(scene) >= 0) || ''; }
function storyCheck(items) {
  const out = []; const by = {};
  items.forEach(it => { const k = it.persona + '|' + it.variant; (by[k] = by[k] || {})[it.scene] = it; });
  Object.keys(by).forEach(k => {
    const g = by[k]; const sc = Object.keys(g);
    const quote = {};
    sc.forEach(s => { const q = /「([^」]+)」/.exec(g[s].text); if (q) (quote[q[1]] = quote[q[1]] || []).push(s); });
    Object.keys(quote).forEach(q => { const a = quote[q].filter(s => slotOf(s)); for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { if (slotOf(a[i]) !== slotOf(a[j])) out.push({ who: k, type: '同じ麻雀の言葉が二つの部品に', a: a[i], b: a[j], why: '「' + q + '」' }); } });
    STORY_SAME.forEach(p => { if (g[p[0]] && g[p[1]]) out.push({ who: k, type: '部品どうしが同じ話', a: p[0], b: p[1], why: p[2] }); });
  });
  return out;
}

function checkAll(items, opt) {
  const counts = {}, hitsN = {}; TYPES.forEach(k => { counts[k] = 0; hitsN[k] = 0; });
  const flagged = []; const na = {};
  items.forEach(raw => {
    const hs = checkLine(raw); const seen = {};
    hs.forEach(h => { hitsN[h.type]++; if (!seen[h.type]) { seen[h.type] = 1; counts[h.type]++; } });
    if (hs.length) flagged.push({ scene: raw.scene, persona: raw.persona, variant: raw.variant, side: normSide(raw.side), text: raw.text, hits: hs });
    naOf({ scene: raw.scene, side: normSide(raw.side) }).forEach(x => { na[x] = (na[x] || 0) + 1; });
  });
  const res = { total: items.length, flaggedLines: flagged.length, counts, hits: hitsN, na, flagged };
  if (opt && opt.story) { const st = storyCheck(items); res.story = { total: st.length, byType: st.reduce((o, x) => { o[x.type] = (o[x.type] || 0) + 1; return o; }, {}), byPair: st.reduce((o, x) => { const k = x.a + '＋' + x.b; o[k] = (o[k] || 0) + 1; return o; }, {}), items: st }; }
  return res;
}

module.exports = { TYPES, checkLine, checkAll, storyCheck, sentences, endKey, units, slen, REQ, DROPPED, ITSU_ATTACK, GOAL, ownsItsu };

if (require.main === module) {
  const a = process.argv.slice(2); const file = a.find(x => !/^--/.test(x));
  if (!file) { console.error('使い方： node tools/w458-check.js <文のJSON> [--out <結果のJSON>] [--story] [--list]'); process.exit(2); }
  const items = JSON.parse(fs.readFileSync(file, 'utf8'));
  const res = checkAll(Array.isArray(items) ? items : items.items || [], { story: a.indexOf('--story') >= 0 });
  const oi = a.indexOf('--out'); if (oi >= 0 && a[oi + 1]) fs.writeFileSync(a[oi + 1], JSON.stringify(res, null, 1));
  console.log('文の数 ' + res.total + '・引っかかった文 ' + res.flaggedLines);
  TYPES.forEach(k => console.log('  ' + k + '：' + res.counts[k] + '文（' + res.hits[k] + '所）'));
  Object.keys(res.na).forEach(k => console.log('  （数えない）' + k + '：' + res.na[k] + '文'));
  if (res.story) { console.log('場面をまたぐ重なり（別に数える）：' + res.story.total + '組'); Object.keys(res.story.byPair).forEach(k => console.log('  ' + k + '：' + res.story.byPair[k])); }
  if (a.indexOf('--list') >= 0) res.flagged.forEach(f => { console.log(f.scene + ' ' + f.persona + f.variant + '｜' + f.text); f.hits.forEach(h => console.log('    [' + h.type + '] ' + h.why)); });
  process.exit(res.flaggedLines ? 1 : 0);
}
