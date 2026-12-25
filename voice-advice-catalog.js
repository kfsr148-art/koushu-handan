#!/usr/bin/env node
/* voice-advice-catalog.js — 全判定の助言の声の部品の一覧（2026-11-14・y1114-2218 のヨシ）
   ＊ここが部品の台帳。voice-advice.txt（録音台本）と、本体へ入れる表の字（ADV_TEXT）を、この一つから作る。
   ＊部品は「id → 画面に出す字」。録音では漢字の誤読を避けるため、読みを別に持つ物だけ SAY で上書きする。
   ＊牌の名（advt-*）と数字（advn-*）は別枠：牌は読みを持ち、数字は今ある 0〜13 の声を切り詰めて使う（録らない）。
   使い方  node voice-advice-catalog.js         … voice-advice.txt を書く＋本体へ入れる表を標準出力へ
           node voice-advice-catalog.js --check … 件数だけ見る */
'use strict';
const fs = require('fs'), path = require('path');
const T = {};   // id → 字
const SAY = {}; // id → 読み（録音用）
const add = (id, text, say) => { if (T[id]) throw new Error('重複 ' + id); T[id] = text; if (say) SAY[id] = say; };

/* 共通 */
add('adv-teiseki', '定石では、');
/* 攻め・ふつうの型 */
add('adva-head', '攻めなのだ。');
add('adva-from', 'から切るといいのだ。');
add('adva-weak', 'つながりの薄い牌から切るといいのだ。');
add('adva-w-butler', 'ドラがあって、打点が高いのだ。', 'ドラがあって、ダテンが高いのだ。');
add('adva-w-strategist', '受け入れが広いのだ。', 'うけいれが広いのだ。');
add('adva-w-blunt', '良い形がそろっているのだ。');
add('adva-w-lady', '守りに使える牌が少ないから、押すのだ。', 'まもりに使えるハイが少ないから、おすのだ。');
add('adva-w-french', '浮いた牌が少ないのだ。', 'ういたハイが少ないのだ。');
add('adva-w-ichihime', '対子が多くて、手が見えているのだ。', 'トイツが多くて、てが見えているのだ。');
add('adva-w-sensei', '染めの形が見えているのだ。', 'そめの形が見えているのだ。');
/* 攻め・特殊形（数字の声は 0〜13 を別に使う。前の部品・後の部品の間に数字が入る） */
add('adva-kok-a', '国士の芽なのだ。端の牌と字牌の十三種のうち、いま', 'コクシの芽なのだ。はしのハイとジハイの、じゅうさんしゅのうち、いま');
add('adva-kok-b', '種そろっているのだ。', 'しゅ、そろっているのだ。');
add('adva-kok-m', 'ただし、リーチが来たら降りるのだ。');
add('adva-kok-c', '真ん中の牌から切って、端の牌と字牌を残すといいのだ。', 'まんなかのハイから切って、はしのハイとジハイを残すといいのだ。');
add('adva-chi-a', '七対子の形なのだ。対子が', 'チートイツの形なのだ。トイツが');
add('adva-chi-b', '組あるのだ。', 'くみ、あるのだ。');
add('adva-chi-c', '対子は崩さずに、一枚の牌を入れ替えるといいのだ。', 'トイツはくずさずに、いちまいのハイを入れかえるといいのだ。');
add('adva-toi-a', '対々和の形なのだ。刻子が', 'トイトイホーの形なのだ。コーツが');
add('adva-toi-b', '組、対子が', 'くみ、トイツが');
add('adva-toi-c', '組あるのだ。', 'くみ、あるのだ。');
add('adva-toi-d', '順子になりそうな牌から切って、刻子と対子を残すといいのだ。', 'ジュンツになりそうなハイから切って、コーツとトイツを残すといいのだ。');
add('adva-ikk-a', 'あと一枚で聴牌なのだ。', 'あと、いちまいで、テンパイなのだ。');
add('adva-ikk-b', '受けの広い方を残して、まっすぐ押すのだ。何巡目まで、とは決めないのだ。', 'うけの広いほうを残して、まっすぐおすのだ。なんじゅんめまで、とは決めないのだ。');
add('adva-neko-a', 'つながらない牌が', 'つながらないハイが');
add('adva-neko-b', '枚あるのだ。', 'まい、あるのだ。');
add('adva-tan-a', '端の牌と字牌が', 'はしのハイとジハイが');
add('adva-tan-b', '枚しかないのだ。', 'まいしかないのだ。');
add('adva-tan-c', '端と字牌から切って、真ん中の牌で作るといいのだ。', 'はしとジハイから切って、まんなかのハイで作るといいのだ。');
add('adva-yak-a', '役満の芽が見えているのだ。', 'ヤクマンの芽が見えているのだ。');
add('adva-yak-b', 'その役に使う牌を残して、使わない牌から切るといいのだ。', 'そのやくに使うハイを残して、使わないハイから切るといいのだ。');
/* 攻め・他の場面（一文ずつ・定石） */
add('adva-s-nito', '七対子と対々の二兎なのだ。定石では、対子は崩さずに、七対子を先に見るのだ。', 'チートイツとトイトイの、にとなのだ。定石では、トイツは崩さずに、チートイツを先に見るのだ。');
add('adva-s-kasa', '形が重なりすぎているのだ。定石では、重なった一組を先に切って、受けを広げるのだ。', 'かたちが重なりすぎているのだ。定石では、重なったひとくみを先に切って、うけを広げるのだ。');
add('adva-s-nosafe', '速いが安全牌が無いのだ。定石では、このまま押すのだ。', 'はやいが、アンゼンパイが無いのだ。定石では、このままおすのだ。');
add('adva-s-ukai', 'ドラが浮いているのだ。定石では、ドラは持ち続けて、形を作るのだ。', 'ドラがういているのだ。定石では、ドラは持ち続けて、形を作るのだ。');
add('adva-s-soba', '定石では、ドラの近くの牌は残して、遠い牌から切るのだ。', '定石では、ドラの近くのハイは残して、遠いハイから切るのだ。');
add('adva-s-jihai', '定石では、字牌の対子は雀頭の候補に残して、押すのだ。', '定石では、ジハイのトイツはジャントウの候補に残して、おすのだ。');
/* 守り */
add('advd-head', '守りなのだ。');
add('advd-kyu', '九種九牌だから、流すのが基本なのだ。', 'きゅうしゅきゅうはいだから、ながすのが基本なのだ。');
add('advd-w-far', 'この手は、上がりまで遠いのだ。', 'このては、あがりまで遠いのだ。');
add('advd-w-cheap', '遠い上に、打点も安いのだ。', '遠いうえに、ダテンも安いのだ。');
add('advd-w-shape', '形が悪くて、まとまらないのだ。');
add('advd-w-honor', '字牌と端の牌が多くて、守れるのだ。', 'ジハイとはしのハイが多くて、守れるのだ。');
add('advd-w-few', '安全牌が少ないのだ。', 'アンゼンパイが少ないのだ。');
add('advd-w-pair', '対子が多くて、守りに回せるのだ。', 'トイツが多くて、守りに回せるのだ。');
add('advd-cut-a', 'まず', 'まず、');
add('advd-cut', 'から切るといいのだ。');
add('advd-and', 'と');
add('advd-keep', 'は残しておくのだ。');
add('advd-s-soba', '定石では、ドラの近くの牌から先に切るのだ。', '定石では、ドラの近くのハイから先に切るのだ。');
add('advd-s-jihai', 'は対子だから、最後まで抱えておくのだ。', 'は、トイツだから、さいごまで、かかえておくのだ。');
add('advd-s-nito', '定石では、二兎の対子は、安全牌に回すのだ。', '定石では、にとのトイツは、アンゼンパイに回すのだ。');
add('advd-s-ukai', '定石では、浮いたドラは持たずに切るのだ。', '定石では、ういたドラはもたずに切るのだ。');
add('advd-riichi', 'リーチが来たら、その人が捨てた牌から切るのだ。', 'リーチが来たら、そのひとが捨てたハイから切るのだ。');
add('advd-r2a', 'なければ');
add('advd-r2b', '、その次はスジなのだ。', 'その次はスジなのだ。');
add('advd-r2c', 'なければ、スジの牌を切るのだ。', 'なければ、スジのハイを切るのだ。');
/* 牌の名（34）。読みは麻雀の呼び方 */
const MAN = ['イーワン', 'リャンマン', 'サンマン', 'スーマン', 'ウーマン', 'ロクマン', 'チーマン', 'パーマン', 'キューマン'];
const PIN = ['イーピン', 'リャンピン', 'サンピン', 'スーピン', 'ウーピン', 'ロクピン', 'チーピン', 'パーピン', 'キューピン'];
const SOU = ['イーソー', 'リャンソー', 'サンソー', 'スーソー', 'ウーソー', 'ロクソー', 'チーソー', 'パーソー', 'キューソー'];
const KAN = '一二三四五六七八九';
for (let i = 0; i < 9; i++) {
  add('advt-m' + (i + 1), KAN[i] + '萬', MAN[i]);
  add('advt-p' + (i + 1), KAN[i] + '筒', PIN[i]);
  add('advt-s' + (i + 1), KAN[i] + '索', SOU[i]);
}
[['E', '東', 'トン'], ['S', '南', 'ナン'], ['W', '西', 'シャー'], ['N', '北', 'ペー'], ['P', '白', 'ハク'], ['F', '發', 'ハツ'], ['C', '中', 'チュン']].forEach(x => add('advt-' + x[0], x[1], x[2]));

/* 頭の一言・終わりの一言（144本・y1115-10）。文は voice-advice-open.js */
require('./voice-advice-open.js').all().forEach(x => add(x[0], x[1], x[2]));

/* 最初の「攻め／守り」の人格版（12本・y1115-20）。字は advice-tone-core.js の表と同じ */
const _tc = require('./advice-tone-core.js');
_tc.ADV_TONE_KEYS.filter(k => k !== 'blunt').forEach(k => { add('advh-' + k + '-a', _tc.ADV_TONE[k]['adva-head']); add('advh-' + k + '-d', _tc.ADV_TONE[k]['advd-head']); });

/* 助言の文を人格の口調（方言なし）で読む声（y1115-25）。文は voice-advice-persona.js */
require('./voice-advice-persona.js').all().forEach(x => add(x[0], x[1], x[2]));

/* v1506：新しい部品のずんだの字（人格の字は advice-tone-core.js の ADV_BLUNT_NEW）・長さの詰めの短い版（-s）・麻雀の言葉（advw-） */
const _PP = require('./voice-advice-persona.js'), _CC = require('./advice-tone-core.js');
const _YM = {}; [3, 6, 7, 8].forEach(n => { _YM['adva-t' + n] = ['', '', '', 'さん', '', '', 'ろく', 'なな', 'はち'][n] + 'じゅんめまでに、イーシャンテン、とどかなければ、まもりにまわるのだ。'; });
_YM['adva-tn'] = 'なんじゅんめまで、とは、決めないのだ。';
Object.keys(_CC.ADV_BLUNT_NEW).forEach(id => add(id, _CC.ADV_BLUNT_NEW[id], _YM[id] || _PP.say(_CC.ADV_BLUNT_NEW[id])));
Object.keys(_CC.ADV_SHORT_IDS).forEach(id => { if (_CC.ADV_SHORT_SRC[id]) { return; } const g = _CC.advGen(T[id]); add(id + '-s', g, _PP.say(g)); });

/* 枠 983（棚63）：シンプルの声の部品（中立・標準語）。字は本体の _simpleLine と一字も違わない切れ端。間に入る数は advn-<数>・牌の名は advt-<符号> */
add('advp-attack', '攻め。', 'せめ。');
add('advp-defend', '守り。', 'まもり。');
add('advp-oshi', '巡目まで押す。', 'じゅんめまで、おす。');
add('advp-sen', '6巡目までに字牌と端と対子を合わせて7枚。', 'ろくじゅんめまでに、ジハイと、はしと、トイツを、あわせて、ななまい。');
add('advp-order', 'の順に切る。', 'の、じゅんに、きる。');
add('advp-from', 'から切る。', 'から、きる。');
add('advt-m5r', '赤五萬', 'アカウーマン');   // 枠 1072：赤五の牌の名（字は赤五萬・声は赤の読み）
add('advt-p5r', '赤五筒', 'アカウーピン');
add('advt-s5r', '赤五索', 'アカウーソー');

module.exports = { T, SAY };
if (require.main === module) {
  const ids = Object.keys(T);
  if (process.argv.indexOf('--check') >= 0) { console.log('部品 ' + ids.length + '本（牌 ' + ids.filter(i => i.indexOf('advt-') === 0).length + '）'); process.exit(0); }
  const head = '# 全判定の助言の声の録音台本（v1484・y1114-2218）。voice-advice-catalog.js から作る。手で書き換えない。\n# VOICEVOX:ずんだもん。録音の読み（2列目）で渡す。出力は reports/voice-advice-out/<id>.wav.wav\n';
  fs.writeFileSync(path.join(__dirname, 'voice-advice.txt'), head + ids.map(i => i + '.wav.wav\t' + (SAY[i] || T[i])).join('\n') + '\n');
  console.log('部品 ' + ids.length + '本 → voice-advice.txt');
  console.log('// ADV_TEXT（本体へ入れる表）');
  console.log(JSON.stringify(T));
}
