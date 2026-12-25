#!/usr/bin/env node
/* w706-kazoe-fix.js — 枠 706：方言どうし同じ字（判定の一言）と、語尾が二文続く文（ADV_W477）の「直しの組」を作り、写しに当てて数え直す。本体は書き替えない。
   使い方： node tools/w706-kazoe-fix.js          … reports/w706-fix-onaji.json・reports/w706-fix-gobi.json を書く
            node tools/w706-kazoe-fix.js --check  … 上の二つを本体の写し（%TEMP%/koushu-w706fix-*）へ当て、onaji・gobi・furui を写しへ回して数を出し、写しを消す
   組の形：[{ where, old, new, why }]。old は本体の中で一つだけ当たる字（判定の一言は同じ字が方言の数だけあるので、前後の字を足して一つにする）。
           一つの行で窓が重なる直しは一つの組にまとめる（where は道の並び）。どの組も互いに重ならないので、当てる順は問わない。
   where の数は 0 始まり（["DIALECT_WORDS","miyazaki","byTone","ichihime","v","d",0] は宮崎の一姫の v.d の 1 本目）。 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const HTML = path.join(ROOT, 'koushu-handan.html');

/* ---------- 一、方言どうし同じ字（判定の一言）：[方言, 人格, 道（人格の下）, 替える字, 訳] ---------- */
const ONAJI = [
  ['miyazaki', 'strategist', ['r', 'variants', 2, 'sub'], '横向きでのみ働く陣っちゃ、なにとぞ', '宮崎の軍師の r の他の sub と同じ「っちゃ」で結ぶ'],
  ['hakata', 'strategist', ['r', 'variants', 2, 'sub'], '横向きでのみ働く陣ばい、なにとぞ', '博多の軍師の r の他の sub と同じ「ばい」で結ぶ'],
  // お嬢様 v.dere.ph[2]
  ['miyazaki', 'lady', ['v', 'dere', 'ph', 2], 'ふふっ、役満だなんて……。あなたと見るこの景色、一生忘れませんっちゃ。', '宮崎のお嬢様は「〜ますっちゃ」'],
  ['hakata', 'lady', ['v', 'dere', 'ph', 2], 'ふふっ、役満だなんて……。あなたと見るこの景色、一生忘れませんばい。', '博多のお嬢様は「〜ばい」'],
  ['osaka', 'lady', ['v', 'dere', 'ph', 2], 'ふふっ、役満やなんて……。あなたと見るこの景色、一生忘れませんのやわ。', '大阪のお嬢様は「〜のやわ」'],
  ['kyoto', 'lady', ['v', 'dere', 'ph', 2], 'ふふっ、役満やなんて……。あなたと見るこの景色、一生忘れしまへんえ。', '京都のお嬢様は「〜え」'],
  ['aomori', 'lady', ['v', 'dere', 'ph', 2], 'ふふっ、役満だなんて……。あなたと見るこの景色、一生忘れませんびょん。', '青森のお嬢様は「〜びょん」'],
  ['okinawa', 'lady', ['v', 'dere', 'ph', 2], 'ふふっ、役満だなんて……。あなたと見るこの景色、一生忘れませんさー。', '沖縄のお嬢様は「〜さー」'],
  // お嬢様 v.taunt.ph[1]
  ['miyazaki', 'lady', ['v', 'taunt', 'ph', 1], '役満の芽ですって。当然ですっちゃ、わたくしが見ているのですもの。逃したら承知しませんわよ。', '宮崎の「ですっちゃ」を真ん中に'],
  ['hakata', 'lady', ['v', 'taunt', 'ph', 1], '役満の芽ですって。当然ですばい、わたくしが見ているのですもの。逃したら承知しませんわよ。', '博多の「ですばい」を真ん中に'],
  ['osaka', 'lady', ['v', 'taunt', 'ph', 1], '役満の芽ですって。当然ですわ、わたくしが見てるんやもの。逃したら承知しまへんわよ。', '大阪の「〜やもの・しまへん」'],
  ['kyoto', 'lady', ['v', 'taunt', 'ph', 1], '役満の芽ですって。当然どすえ、わたくしが見ているのどすもの。逃したら承知しまへんえ。', '京都の「どすえ・しまへんえ」'],
  ['aomori', 'lady', ['v', 'taunt', 'ph', 1], '役満の芽ですって。当然ですびょん、わたくしが見ているのですもの。逃したら承知しませんわよ。', '青森の「ですびょん」を真ん中に'],
  ['okinawa', 'lady', ['v', 'taunt', 'ph', 1], '役満の芽ですって。当然ですさー、わたくしが見ているのですもの。逃したら承知しませんわよ。', '沖縄の「ですさー」を真ん中に'],
  // お嬢様 v.taunt.ph[4]
  ['miyazaki', 'lady', ['v', 'taunt', 'ph', 4], '役満、確かに見えましたっちゃ。……お礼なら結構よ。見えて当然ですもの。', '宮崎の「〜っちゃ」'],
  ['hakata', 'lady', ['v', 'taunt', 'ph', 4], '役満、確かに見えましたばい。……お礼なら結構よ。見えて当然ですもの。', '博多の「〜ばい」'],
  ['osaka', 'lady', ['v', 'taunt', 'ph', 4], '役満、確かに見えましたのやわ。……お礼なら結構よ。見えて当然ですもん。', '大阪の「のやわ・もん」'],
  ['kyoto', 'lady', ['v', 'taunt', 'ph', 4], '役満、確かに見えましたえ。……お礼なら結構どす。見えて当然どすもの。', '京都の「え・どす」'],
  ['aomori', 'lady', ['v', 'taunt', 'ph', 4], '役満、確かに見えましたびょん。……お礼なら結構よ。見えて当然ですもの。', '青森の「〜びょん」'],
  ['okinawa', 'lady', ['v', 'taunt', 'ph', 4], '役満、確かに見えましたさー。……お礼なら結構よ。見えて当然ですもの。', '沖縄の「〜さー」'],
  // お嬢様 v.taunt.dr[2]
  ['miyazaki', 'lady', ['v', 'taunt', 'dr', 2], 'やれやれ、国士配牌に気づいてもいらっしゃらんかったっちゃ？ わたくしがおらんと、どうなることやら。', '宮崎の「〜んかった・おらんと」'],
  ['hakata', 'lady', ['v', 'taunt', 'dr', 2], 'やれやれ、国士配牌に気づいてもいらっしゃらんかったとね？ わたくしがおらんやったら、どげんなることやら。', '博多の「とね・どげん」'],
  ['osaka', 'lady', ['v', 'taunt', 'dr', 2], 'やれやれ、国士配牌に気づいてもいらっしゃらへんかったの？ わたくしがおらんかったら、どないなることやら。', '大阪の「へんかった・どない」'],
  ['kyoto', 'lady', ['v', 'taunt', 'dr', 2], 'やれやれ、国士配牌に気づかはらへんかったんどすか？ わたくしがおらなんだら、どうなることやら。', '京都の「はらへん・どすか・おらなんだ」'],
  ['aomori', 'lady', ['v', 'taunt', 'dr', 2], 'やれやれ、国士配牌に気づいてもいらっしゃらねがったの？ わたくしがいねば、どうなることやらびょん。', '青森の「ねがった・いねば・びょん」'],
  ['okinawa', 'lady', ['v', 'taunt', 'dr', 2], 'やれやれ、国士配牌に気づいてもいらっしゃらなかったの？ わたくしがいなければ、どうなることやらさー。', '沖縄の「さー」で結ぶ'],
  ['bushi', 'lady', ['v', 'taunt', 'dr', 2], 'やれやれ、国士配牌に気づいてもおられなんだの？ わたくしがおらねば、どうなることやら。', '武士の「なんだ・おらねば」'],
  // マダム v.dere.ph[2]
  ['miyazaki', 'french', ['v', 'dere', 'ph', 2], 'ふふっ、役満だなんて……トレビアン。あなたと見るこの景色、一生忘れんっちゃ。', '宮崎のマダムは「〜っちゃ」'],
  ['hakata', 'french', ['v', 'dere', 'ph', 2], 'ふふっ、役満だなんて……トレビアン。あなたと見るこの景色、一生忘れんばい。', '博多のマダムは「〜ばい」'],
  ['osaka', 'french', ['v', 'dere', 'ph', 2], 'ふふっ、役満やなんて……トレビアン。あなたと見るこの景色、一生忘れへんわ。', '大阪の「へん」'],
  ['kyoto', 'french', ['v', 'dere', 'ph', 2], 'ふふっ、役満やなんて……トレビアン。あなたと見るこの景色、一生忘れへんえ。', '京都の「へんえ」'],
  ['aomori', 'french', ['v', 'dere', 'ph', 2], 'ふふっ、役満だなんて……トレビアン。あなたと見るこの景色、一生忘れねびょん。', '青森の「ね・びょん」'],
  ['okinawa', 'french', ['v', 'dere', 'ph', 2], 'ふふっ、役満だなんて……トレビアン。あなたと見るこの景色、一生忘れないさー。', '沖縄の「さー」'],
  // マダム v.taunt.ph[1]
  ['miyazaki', 'french', ['v', 'taunt', 'ph', 1], '役満の芽ですって。当然っちゃ、わたしが見ちょるのですもの。', '宮崎の「っちゃ・ちょる」'],
  ['hakata', 'french', ['v', 'taunt', 'ph', 1], '役満の芽ですって。当然ばい、わたしが見よるっちゃけん。', '博多の「ばい・よる・けん」'],
  ['aomori', 'french', ['v', 'taunt', 'ph', 1], '役満の芽ですって。当然だびょん、わたしが見てるんだもの。', '青森の「だびょん」'],
  ['okinawa', 'french', ['v', 'taunt', 'ph', 1], '役満の芽ですって。当然さー、わたしが見ているのですもの。', '沖縄の「さー」'],
  // マダム v.taunt.dr[2]
  ['miyazaki', 'french', ['v', 'taunt', 'dr', 2], 'オーララ、国士配牌に気づいちょらんかったと？ わたくしがおらんと、どうなることやらっちゃ。', '宮崎の「ちょらん・っちゃ」'],
  ['hakata', 'french', ['v', 'taunt', 'dr', 2], 'オーララ、国士配牌に気づいとらんかったとね？ わたくしがおらんやったら、どげんなることやら。', '博多の「とらん・とね・どげん」'],
  ['osaka', 'french', ['v', 'taunt', 'dr', 2], 'オーララ、国士配牌に気づいてへんかったん？ わたくしがおらんかったら、どないなることやら。', '大阪の「へんかったん・どない」'],
  ['kyoto', 'french', ['v', 'taunt', 'dr', 2], 'オーララ、国士配牌に気づいてはらへんかったん？ わたくしがおらなんだら、どないなることやろなあ。', '京都の「はらへん・やろなあ」'],
  ['aomori', 'french', ['v', 'taunt', 'dr', 2], 'オーララ、国士配牌に気づいでねがったの？ わたくしがいねば、どうなることやらびょん。', '青森の「ねがった・びょん」'],
  ['okinawa', 'french', ['v', 'taunt', 'dr', 2], 'オーララ、国士配牌に気づいてなかったさー？ わたくしがいなければ、どうなることやらさー。', '沖縄の「さー」'],
  ['bushi', 'french', ['v', 'taunt', 'dr', 2], 'オーララ、国士配牌に気づいておられなんだか？ わたくしがおらねば、いかがなることやら。', '武士の「なんだか・いかが」'],
  // 一姫 v.a[2]
  ['miyazaki', 'ichihime', ['v', 'a', 2], '攻めるっちゃがにゃ！ 勝てるにゃ、いっけー！', '宮崎の一姫は「っちゃがにゃ」（v.a[0] と同じ）'],
  ['hakata', 'ichihime', ['v', 'a', 2], '攻めるとよにゃ！ 勝てるけん、いっけー！', '博多の一姫は「とよにゃ・けん」'],
  ['osaka', 'ichihime', ['v', 'a', 2], '攻めるでにゃ！ 勝てるで、いっけー！', '大阪の一姫は「でにゃ」'],
  ['kyoto', 'ichihime', ['v', 'a', 2], '攻めるえにゃ！ 勝てるえ、いっけー！', '京都の一姫は「えにゃ」'],
  ['aomori', 'ichihime', ['v', 'a', 2], '攻めるべにゃ！ 勝てるにゃ、いっけー！', '青森の一姫は「べにゃ」'],
  ['okinawa', 'ichihime', ['v', 'a', 2], '攻めるやんにゃ！ 勝てるさー、いっけー！', '沖縄の一姫は「やんにゃ・さー」'],
  ['bushi', 'ichihime', ['v', 'a', 2], '攻めるにゃ！ 勝てるにゃ、いざ参れー！', '武士の一姫は「いざ参る」（v.a[1] と同じ言い方）'],
  // 一姫 v.a[4]
  ['miyazaki', 'ichihime', ['v', 'a', 4], '攻めて速攻、ごはんにありつくっちゃがにゃ！', '宮崎の「っちゃがにゃ」'],
  ['hakata', 'ichihime', ['v', 'a', 4], '攻めて速攻、ごはんにありつくとよにゃ！', '博多の「とよにゃ」'],
  ['osaka', 'ichihime', ['v', 'a', 4], '攻めて速攻、ごはんにありつくでにゃ！', '大阪の「でにゃ」'],
  ['kyoto', 'ichihime', ['v', 'a', 4], '攻めて速攻、ごはんにありつくえにゃ！', '京都の「えにゃ」'],
  ['aomori', 'ichihime', ['v', 'a', 4], '攻めて速攻、ごはんさありつくべにゃ！', '青森の「さ・べにゃ」'],
  ['okinawa', 'ichihime', ['v', 'a', 4], '攻めて速攻、いゆにありつくやんにゃ！', '沖縄の一姫の「いゆ（魚）」（dere.d と同じ）'],
  ['bushi', 'ichihime', ['v', 'a', 4], '攻めて一番槍、兵糧にありつくにゃ！', '武士の「一番槍・兵糧」'],
  // 一姫 v.d[0]
  ['miyazaki', 'ichihime', ['v', 'd', 0], '引いちょくにゃ', '宮崎の「ちょく」'],
  ['hakata', 'ichihime', ['v', 'd', 0], '引いとくけんにゃ', '博多の「けん」'],
  ['osaka', 'ichihime', ['v', 'd', 0], '引いとくわにゃ', '大阪の一姫は「わにゃ」（dere.d と同じ）'],
  ['kyoto', 'ichihime', ['v', 'd', 0], '引いとくえにゃ', '京都の「えにゃ」'],
  ['okinawa', 'ichihime', ['v', 'd', 0], '引いとくやんにゃ', '沖縄の「やんにゃ」'],
  // 一姫 v.d[1]
  ['miyazaki', 'ichihime', ['v', 'd', 1], 'ここは引くっちゃにゃ', '宮崎の「っちゃ」'],
  ['hakata', 'ichihime', ['v', 'd', 1], 'ここは引くとよにゃ', '博多の「とよ」'],
  ['osaka', 'ichihime', ['v', 'd', 1], 'ここは引きやにゃ', '大阪の「や」'],
  ['kyoto', 'ichihime', ['v', 'd', 1], 'ここは引きどすにゃ', '京都の「どす」'],
  ['aomori', 'ichihime', ['v', 'd', 1], 'ここは引ぐべにゃ', '青森の「ぐ・べ」'],
  ['okinawa', 'ichihime', ['v', 'd', 1], 'ここは引きやんにゃ', '沖縄の「やん」'],
  // 一姫 v.d[2]
  ['miyazaki', 'ichihime', ['v', 'd', 2], 'むりせず引くにゃ、あぶないっちゃがにゃ', '宮崎の「っちゃが」'],
  ['hakata', 'ichihime', ['v', 'd', 2], 'むりせず引くにゃ、あぶなかとよにゃ', '博多の「なか・とよ」（ed[0] と同じ言い方）'],
  ['osaka', 'ichihime', ['v', 'd', 2], 'むりせんと引くにゃ、あぶないでにゃ', '大阪の「せんと・で」'],
  ['kyoto', 'ichihime', ['v', 'd', 2], 'むりせんと引くにゃ、あぶないえにゃ', '京都の「せんと・え」'],
  ['aomori', 'ichihime', ['v', 'd', 2], 'むりせず引ぐにゃ、あぶねにゃ', '青森の「ぐ・ね」'],
  ['okinawa', 'ichihime', ['v', 'd', 2], 'むりせず引くにゃ、あぶないやんにゃ', '沖縄の「やん」'],
  // 一姫 v.d[3]
  ['miyazaki', 'ichihime', ['v', 'd', 3], '攻めんにゃ、しっぽ巻いて引くっちゃがにゃ', '宮崎の「ん・っちゃが」'],
  ['hakata', 'ichihime', ['v', 'd', 3], '攻めんとよにゃ、しっぽ巻いて引くにゃ', '博多の「んとよ」'],
  ['okinawa', 'ichihime', ['v', 'd', 3], '攻めないにゃ、しっぽ巻いて引くやんにゃ', '沖縄の「やん」'],
  ['osaka', 'ichihime', ['v', 'd', 3], '攻めへんにゃ、しっぽ巻いて引くでにゃ', '大阪の「で」（京都と分ける）'],
  ['kyoto', 'ichihime', ['v', 'd', 3], '攻めしまへんにゃ、しっぽ巻いて引くえにゃ', '京都の「しまへん・え」（大阪と分ける）'],
  // 一姫 v.d[4]
  ['miyazaki', 'ichihime', ['v', 'd', 4], '引いて次を狙うっちゃにゃ、かしこいにゃ', '宮崎の「っちゃ」'],
  ['hakata', 'ichihime', ['v', 'd', 4], '引いて次を狙うとよにゃ、かしこかにゃ', '博多の「とよ・かしこか」'],
  ['osaka', 'ichihime', ['v', 'd', 4], '引いて次を狙うでにゃ、かしこいにゃ', '大阪の「で」'],
  ['kyoto', 'ichihime', ['v', 'd', 4], '引いて次を狙うえにゃ、かしこいにゃ', '京都の「え」'],
  ['okinawa', 'ichihime', ['v', 'd', 4], '引いて次を狙うやんにゃ、かしこいにゃ', '沖縄の「やん」'],
  // 一姫 v.dere.ph[0]
  ['miyazaki', 'ichihime', ['v', 'dere', 'ph', 0], '役満にゃー！ ご主人すごいっちゃがにゃ、だいすきにゃ！ 一姫全力で応援するにゃ！', '宮崎の「っちゃが」'],
  ['hakata', 'ichihime', ['v', 'dere', 'ph', 0], '役満にゃー！ ご主人すごかとよにゃ、だいすきにゃ！ 一姫全力で応援するけんにゃ！', '博多の「すごか・とよ・けん」'],
  ['osaka', 'ichihime', ['v', 'dere', 'ph', 0], '役満にゃー！ ご主人めっちゃすごいにゃ、だいすきやにゃ！ 一姫全力で応援するでにゃ！', '大阪の「めっちゃ・や・で」'],
  ['kyoto', 'ichihime', ['v', 'dere', 'ph', 0], '役満にゃー！ ご主人すごいどすにゃ、だいすきえにゃ！ 一姫全力で応援するえにゃ！', '京都の「どす・え」'],
  ['aomori', 'ichihime', ['v', 'dere', 'ph', 0], '役満にゃー！ ご主人すごいびょんにゃ、だいすきだにゃ！ 一姫全力で応援するべにゃ！', '青森の「びょん・だ・べ」'],
  ['okinawa', 'ichihime', ['v', 'dere', 'ph', 0], '役満にゃー！ ご主人でーじすごいにゃ、だいすきやんにゃ！ 一姫全力で応援するにゃ！', '沖縄の「でーじ・やん」'],
  ['bushi', 'ichihime', ['v', 'dere', 'ph', 0], '役満にゃー！ ご主人あっぱれにゃ、だいすきにゃ！ 一姫全力で加勢するにゃ！', '武士の「あっぱれ・加勢」'],
  // 一姫 v.dere.ph[2]
  ['miyazaki', 'ichihime', ['v', 'dere', 'ph', 2], '役満、ぜったい逃さんっちゃがにゃ！ ご主人のために、一姫集中するにゃ！', '宮崎の「さん・っちゃが」'],
  ['hakata', 'ichihime', ['v', 'dere', 'ph', 2], '役満、ぜったい逃さんとよにゃ！ ご主人のために、一姫集中するけんにゃ！', '博多の「さん・とよ・けん」'],
  ['osaka', 'ichihime', ['v', 'dere', 'ph', 2], '役満、ぜったい逃さへんにゃ！ ご主人のために、一姫集中するでにゃ！', '大阪の「へん・で」'],
  ['kyoto', 'ichihime', ['v', 'dere', 'ph', 2], '役満、ぜったい逃さしまへんにゃ！ ご主人のために、一姫集中するえにゃ！', '京都の「しまへん・え」'],
  ['aomori', 'ichihime', ['v', 'dere', 'ph', 2], '役満、ぜったい逃さねにゃ！ ご主人のために、一姫集中するべにゃ！', '青森の「ね・べ」'],
  ['okinawa', 'ichihime', ['v', 'dere', 'ph', 2], '役満、ぜったい逃さないにゃ！ ご主人のために、一姫集中するやんにゃ！', '沖縄の「やん」'],
  ['bushi', 'ichihime', ['v', 'dere', 'ph', 2], '役満、ぜったい逃さぬにゃ！ ご主人のために、一姫一意専心にゃ！', '武士の「ぬ・一意専心」'],
  // 一姫 v.dere.ph[3]
  ['miyazaki', 'ichihime', ['v', 'dere', 'ph', 3], 'しっぽぶんぶん止まらんっちゃがにゃ！ 役満にゃ、ご主人いくにゃー！', '宮崎の「らん・っちゃが」'],
  ['hakata', 'ichihime', ['v', 'dere', 'ph', 3], 'しっぽぶんぶん止まらんとよにゃ！ 役満にゃ、ご主人いくばいにゃー！', '博多の「らん・とよ・ばい」'],
  ['osaka', 'ichihime', ['v', 'dere', 'ph', 3], 'しっぽぶんぶん止まらへんにゃ！ 役満やにゃ、ご主人いくでにゃー！', '大阪の「へん・や・で」'],
  ['kyoto', 'ichihime', ['v', 'dere', 'ph', 3], 'しっぽぶんぶん止まらへんえにゃ！ 役満どすにゃ、ご主人いきよしにゃー！', '京都の「へんえ・どす・よし」（ae[0] の「いきよし」と同じ）'],
  ['aomori', 'ichihime', ['v', 'dere', 'ph', 3], 'しっぽぶんぶん止まらねにゃ！ 役満だにゃ、ご主人いぐにゃー！', '青森の「ね・だ・いぐ」'],
  ['okinawa', 'ichihime', ['v', 'dere', 'ph', 3], 'しっぽぶんぶん止まらないにゃ！ 役満にゃ、ご主人、だー、いくにゃー！', '沖縄の「だー」（dere.a[4] と同じ掛け声）'],
  ['bushi', 'ichihime', ['v', 'dere', 'ph', 3], 'しっぽぶんぶん止まらぬにゃ！ 役満にゃ、ご主人いざ参るにゃー！', '武士の「ぬ・いざ参る」'],
  // 一姫 v.dere.dr[0]
  ['miyazaki', 'ichihime', ['v', 'dere', 'dr', 0], '国士無双にゃ！ ご主人とめざす夢の一本道、一姫わくわくっちゃがにゃ！', '宮崎の「っちゃが」'],
  ['hakata', 'ichihime', ['v', 'dere', 'dr', 0], '国士無双にゃ！ ご主人とめざす夢の一本道、一姫わくわくするとよにゃ！', '博多の「とよ」'],
  ['osaka', 'ichihime', ['v', 'dere', 'dr', 0], '国士無双にゃ！ ご主人とめざす夢の一本道、一姫わくわくやにゃ！', '大阪の「や」'],
  ['kyoto', 'ichihime', ['v', 'dere', 'dr', 0], '国士無双にゃ！ ご主人とめざす夢の一本道、一姫わくわくどすにゃ！', '京都の「どす」'],
  ['aomori', 'ichihime', ['v', 'dere', 'dr', 0], '国士無双にゃ！ ご主人とめざす夢の一本道、一姫わくわくだにゃ！', '青森の「だ」'],
  ['okinawa', 'ichihime', ['v', 'dere', 'dr', 0], '国士無双にゃ！ ご主人とめざす夢の一本道、一姫わくわくやんにゃ！', '沖縄の「やん」'],
  ['bushi', 'ichihime', ['v', 'dere', 'dr', 0], '国士無双にゃ！ ご主人と目指す夢の一本道、一姫武者震いにゃ！', '武士の「武者震い」'],
  // 一姫 v.dere.dr[2]
  ['miyazaki', 'ichihime', ['v', 'dere', 'dr', 2], '国士無双、ぜったい完成させるっちゃがにゃ！ ご主人の夢は、一姫の夢にゃ！', '宮崎の「っちゃが」'],
  ['hakata', 'ichihime', ['v', 'dere', 'dr', 2], '国士無双、ぜったい完成させるとよにゃ！ ご主人の夢は、一姫の夢ばいにゃ！', '博多の「とよ・ばい」'],
  ['osaka', 'ichihime', ['v', 'dere', 'dr', 2], '国士無双、ぜったい完成させるでにゃ！ ご主人の夢は、一姫の夢やにゃ！', '大阪の「で・や」'],
  ['kyoto', 'ichihime', ['v', 'dere', 'dr', 2], '国士無双、ぜったい完成させるえにゃ！ ご主人の夢は、一姫の夢どすにゃ！', '京都の「え・どす」'],
  ['aomori', 'ichihime', ['v', 'dere', 'dr', 2], '国士無双、ぜったい完成させるべにゃ！ ご主人の夢は、一姫の夢だにゃ！', '青森の「べ・だ」'],
  ['okinawa', 'ichihime', ['v', 'dere', 'dr', 2], '国士無双、ぜったい完成させるにゃ！ ご主人の夢は、一姫の夢やんにゃ！', '沖縄の「やん」'],
  ['bushi', 'ichihime', ['v', 'dere', 'dr', 2], '国士無双、必ずや完成させるにゃ！ ご主人の夢は、一姫の夢にござるにゃ！', '武士の「必ずや・にござる」（r.variants[0].sub と同じ）'],
  // 一姫 v.dere.dr[4]
  ['miyazaki', 'ichihime', ['v', 'dere', 'dr', 4], '夢のドラネコ手っちゃがにゃ！ アガったらごほうび、いっぱいなでてにゃ？', '宮崎の「っちゃが」'],
  ['hakata', 'ichihime', ['v', 'dere', 'dr', 4], '夢のドラネコ手ばいにゃ！ アガったらごほうび、いっぱいなでてくれんね？', '博多の「ばい・くれんね」'],
  ['osaka', 'ichihime', ['v', 'dere', 'dr', 4], '夢のドラネコ手やにゃ！ アガったらごほうび、いっぱいなでてや？', '大阪の「や」'],
  ['kyoto', 'ichihime', ['v', 'dere', 'dr', 4], '夢のドラネコ手どすにゃ！ アガったらごほうび、いっぱいなでておくれやす？', '京都の「どす・おくれやす」'],
  ['aomori', 'ichihime', ['v', 'dere', 'dr', 4], '夢のドラネコ手だにゃ！ アガったらごほうび、いっぱいなでてけろにゃ？', '青森の「だ・けろ」（dere.a[2] と同じ）'],
  ['okinawa', 'ichihime', ['v', 'dere', 'dr', 4], '夢のドラネコ手やんにゃ！ アガったらごほうび、いっぱいなでてにゃ？', '沖縄の「やん」'],
  ['bushi', 'ichihime', ['v', 'dere', 'dr', 4], '夢のドラネコ手にゃ！ アガったら褒美に、いっぱいなでてにゃ？', '武士の「褒美」（dere.a[2] と同じ）'],
  // 一姫 r.variants[1].sub（幼児はそのまま残す）
  ['miyazaki', 'ichihime', ['r', 'variants', 1, 'sub'], 'よこむきで、まっちょるにゃ', '宮崎の「ちょる」。幼児は元のまま'],
  ['hakata', 'ichihime', ['r', 'variants', 1, 'sub'], 'よこむきで、まっとるけんにゃ', '博多の「とる・けん」'],
  ['osaka', 'ichihime', ['r', 'variants', 1, 'sub'], 'よこむきで、まってるでにゃ', '大阪の「で」'],
  ['kyoto', 'ichihime', ['r', 'variants', 1, 'sub'], 'よこむきで、まってるえにゃ', '京都の「え」'],
  ['aomori', 'ichihime', ['r', 'variants', 1, 'sub'], 'よこむきで、まってるびょんにゃ', '青森の「びょん」（r.variants[0].sub と同じ）'],
  // 一姫 r.variants[2].sub（幼児はそのまま）
  ['miyazaki', 'ichihime', ['r', 'variants', 2, 'sub'], 'たのむっちゃ……よこむき、にゃ', '宮崎の「っちゃ」。幼児は元のまま'],
  ['hakata', 'ichihime', ['r', 'variants', 2, 'sub'], 'たのむばい……よこむき、にゃ', '博多の「ばい」'],
  ['osaka', 'ichihime', ['r', 'variants', 2, 'sub'], 'たのむわ……よこむき、にゃ', '大阪の「わ」'],
  ['kyoto', 'ichihime', ['r', 'variants', 2, 'sub'], 'たのみますえ……よこむき、にゃ', '京都の「ますえ」'],
  ['aomori', 'ichihime', ['r', 'variants', 2, 'sub'], 'たのむびょん……よこむき、にゃ', '青森の「びょん」'],
  ['bushi', 'ichihime', ['r', 'variants', 2, 'sub'], '頼み申す……よこむき、にゃ', '武士の「頼み申す」'],
  // 一姫 r.variants[3].main（青森＝幼児。青森を替える）
  ['aomori', 'ichihime', ['r', 'variants', 3, 'main'], 'また たてかにゃ……。よこにするって、へってらにゃ。ごはんまえに、よこに', '津軽の「へる（言う）・てら」。幼児は元のまま'],
  // 一姫 r.variants[3].sub（宮崎・博多＝幼児。幼児はそのまま）
  ['miyazaki', 'ichihime', ['r', 'variants', 3, 'sub'], 'よこむきせんよーにゃ。なんかいもいうちょるにゃ', '宮崎の「ちょる」'],
  ['hakata', 'ichihime', ['r', 'variants', 3, 'sub'], 'よこむきせんよーにゃ。なんべんも言いよるばいにゃ', '博多の「よる・ばい」'],
  // 一姫 r.variants[4].main（新しい字に「ヨシ」は入れない。沖縄・幼児は元のまま）
  ['miyazaki', 'ichihime', ['r', 'variants', 4, 'main'], '画面を横に。よこにしたら、速攻でいくっちゃがにゃ！', '宮崎の「っちゃが」。ヨシは現場猫の言葉なので新しい字に入れない'],
  ['hakata', 'ichihime', ['r', 'variants', 4, 'main'], '画面を横に。よこにしたら、速攻でいくけんにゃ！', '博多の「けん」。ヨシは入れない'],
  ['osaka', 'ichihime', ['r', 'variants', 4, 'main'], '画面を横に。よこにしたら、速攻でいくでにゃ！', '大阪の「で」。ヨシは入れない'],
  ['kyoto', 'ichihime', ['r', 'variants', 4, 'main'], '画面を横に。よこにしはったら、速攻でいくえにゃ！', '京都の「はったら・え」。ヨシは入れない'],
  ['aomori', 'ichihime', ['r', 'variants', 4, 'main'], '画面を横に。よこにしたら、速攻でいぐべにゃ！', '青森の「いぐべ」。ヨシは入れない'],
  ['bushi', 'ichihime', ['r', 'variants', 4, 'main'], '画面を横に。よこにしたら、一番槍でいくにゃ！', '武士の「一番槍」。ヨシは入れない'],
  // 一姫 ae[3]・ed[3]（大阪＝京都。京都を替える。ヨシは入れない）
  ['kyoto', 'ichihime', ['ae', 3], '迷わしまへんにゃ！ 攻めるって決めたえにゃ。一姫についてきよしにゃ！', '京都の「しまへん・え・よし」で大阪と分ける。ヨシは入れない'],
  ['kyoto', 'ichihime', ['ed', 3], '迷わしまへんにゃ！ 引くって決めたえにゃ。かしこう次を狙うえにゃ！', '京都の「しまへん・え・かしこう」で大阪と分ける。ヨシは入れない']
];

/* ---------- 二、語尾が二文続く（ADV_W477）：[方言, 人格, 場面, 案(0始まり), 替える字, 訳] ---------- */
const GOBI = [
  ['osaka', 'french', 'jihai', 0, '{keep}は対子やさかい、最後まで抱えておきまっせ。寝る子は育つと言いますやろ、この対子もきっと育ってくれますわ。', '二文目の「まっせ」を「ますわ」へ（大阪のマダムの言い方）'],
  ['bushi', 'french', 'ukai', 0, '無念、ドラが浮いてまいりました。定石どおり、先に切ります。是非に及ばず、身軽になって前へ出ましょうぞ。', '三文目の「ます」を「ましょうぞ」へ（武士の言い方）'],
  ['bushi', 'sensei', 'kokushi', 1, '国士の芽でござる。数えてみましょう、十三種のうち{n}種がそろっており申す。一歩ずつ、真ん中の牌から切って{turn}巡目までに聴牌を目指しなされ。', '二文目の「ござる」を「おり申す」へ'],
  ['yoji', 'blunt', 'cutkeep', 0, 'まじゅ、こぼれ豆の{cut}をしゅてて、お守りの{keep}は大事に残ちておくのだ。', '標準と同じ一文の形（しゅてて、〜のだ）へ戻す'],
  ['yoji', 'blunt', 'cutkeep', 1, '「こりちゅはいから切れ」と言うのだ。まじゅ{cut}をしゅてる。{keep}は残ちて、いちの上にもしゃんねんなのだ。', '真ん中の文を標準と同じ言い切り（しゅてる。）へ。のだ が三つ続くのを切る'],
  ['yoji', 'butler', 'chi-t', 1, 'といちゅは、同じ牌を2かいちゅづけて切れる牌。降りる折には、にまいがしゃねの盾。ましゃに「能ある鷹はちゅめを隠しゅ」のかまえでごじゃいましゅ。', '二文目を標準と同じ「盾。」の言い止めへ'],
  ['yoji', 'butler', 'cutkeep', 1, '「こりちゅはいから切れ」、まじゅ浮き牌の片手袋、{cut}をおしゅてなしゃいましぇ。{keep}はお残ちになるのがよろちいかと。', '二文目を執事の「〜がよろしいかと」へ（標準の一文にまとめると52字で長さに掛かる）'],
  ['yoji', 'french', 'cutkeep', 1, '「こりちゅはいから切れ」と申ちましゅの。どぅーしゅまん、まじゅ浮き牌のガルニチュールの{cut}をおしゅてなしゃいな。{keep}は残ちておきましゅの。', '三文目を標準と同じ「おきますの」へ'],
  ['yoji', 'french', 'yakuhai', 1, '{lab}のといちゅがありましゅの。マルシェはあしゃが勝負でしゅわ。出たらためらわじゅ鳴きなしゃいな、{turn}巡目までに一向聴へ参りましょう、ウィ。', '終わりの「参りましゅわ」を「参りましょう」へ（幼児の「なしゃいな、」は篩が文の切れ目と見ないため）'],
  ['yoji', 'ichihime', 'cutkeep', 0, 'まじゅ、迷子の{cut}はぽいっ！ {keep}は、ちっぽのちたに隠ちておくにゃ。', '一文目を「ぽいっ！」の言い止めへ（一姫は語尾がいつも にゃ。標準の一文にまとめると41字で長さに掛かる）'],
  ['yoji', 'ichihime', 'cutkeep', 1, 'ましゃに「こりちゅはいから切れ」！ まじゅ{cut}を手放ちて、{keep}は残ちて、猫をかぶるにゃ。', '標準と同じ「まさに「…」！ 〜手放して、〜にゃ」へ。にゃ が三つ続くのを切る'],
  ['yoji', 'ichihime', 'ikk', 0, '「配牌一向聴は天の恵み」と言う通りの手！ 受けの広い方を残ちて、猫パンチみたいに速く、{turn}巡目までに聴牌を取るにゃ。', '一文目を標準と同じ「と言う通りの手！」へ（一姫は語尾がいつも にゃ なので、一文目を言い止めにする）'],
  ['yoji', 'ichihime', 'shape', 1, '「愚形を嫌え」と言って、穴あきや行き止まりで形が悪くて、伸びにくい手だにゃ。', '標準と同じ「と言って、」の一文へ'],
  ['yoji', 'ichihime', 'tsujo-w-butler', 0, '「ドラ持ち」と言って、右手を上げた招き猫みたいに打点の高い手だにゃ！ばぶ。', '標準と同じ「と言って、」の一文へ（ばぶ。は残す）'],
  ['yoji', 'ichihime', 'tsujo-w-strategist', 0, '「受け入れが広い」と言って、有効牌がしぇんきゃくばんらいの手だにゃ。上がりをいただきましゅ、と言えるから。', '同じ幼児の一姫の訳の文と同じ「と言って、」の一文へ'],
  ['yoji', 'lady', 'jihai', 0, '{keep}はといちゅでしゅから、隠忍自重、しゃいごまでにぎにぎ抱えておきましゅの。「沈黙は金」とは、よく言ったものでしゅわ。', '一文目を標準と同じ「おきますの」へ（二文目の「よく言ったものですわ」はお嬢様の決まり文句なので残す）'],
  ['yoji', 'lady', 'tsujo-w-blunt', 0, '「両面を残しぇ」とは、よく言ったものでしゅわ。良い形がしょろって、序破急の急まで見えていましゅの。', '二文目を標準と同じ「見えていますの」へ'],
  ['yoji', 'lady', 'tsujo-w-sensei', 0, '濃茶のように練るほど濃くなる、しょめの形が見えていましゅの。「一色はしゃんしょくにましゃる」とは、よく言ったものでしゅわ。', '一文目を標準と同じ「見えていますの」へ（決まり文句の二文目は残す）'],
  ['yoji', 'lady', 'yakuman', 0, '役満の芽が見えていましゅの。「人事をちゅくちて天命を待ちゅ」とは、よく言ったものでしゅわ。役にちゅかう牌を残ちて、{turn}巡目までに聴牌をめじゃちましゅの。', '一文目を標準と同じ「見えていますの」へ（決まり文句の二文目は残す）'],
  ['yoji', 'sensei', 'shape', 0, '一夜漬けの答案のように形が悪くて、ちゅながりの弱い所ばかりでしゅね。ここは「しゃわらぬ神に祟りなち」の場面でしゅ。', '一文目を標準と同じ「ですね」へ'],
  ['yoji', 'sensei', 'tsujo-w-lady', 0, '守りにちゅかえる牌がしゅくない手でしゅ。ここは「こけちゅに入らじゅんば虎子を得じゅ」の場面でしゅよ。', '二文目を標準と同じ「ですよ」へ'],
  ['yoji', 'strategist', 'far', 1, '「しゃんしゃんてんは見切り所」だ。しぇっこーのちらしぇでは、上がりまで遠いじょ。', '二文目を標準と同じ「遠いぞ」の幼児の字（じょ）へ'],
  ['yoji', 'strategist', 'pair', 1, 'といちゅが多い。二段構えの守りがちける、「治にいて乱をわしゅれじゅ」の構えだ。', '二文目と三文目を標準と同じ「敷ける、「…」の構えだ」の一文へ']
];

/* ---------- 位置を探す ---------- */
function countOf(h, s) { let n = 0, i = 0; while ((i = h.indexOf(s, i)) >= 0) { n++; i += 1; } return n; }
function dialectBlock(h, d) {
  const a = h.indexOf('const DIALECT_WORDS = {'); if (a < 0) throw new Error('DIALECT_WORDS が無い');
  const s = h.indexOf('\n    ' + d + ': {', a); if (s < 0) throw new Error('方言の塊が無い：' + d);
  const m = /\n    [a-z]+: \{|\n  \};/g; m.lastIndex = s + 5; const n = m.exec(h); return [s, n ? n.index : h.length];
}
function personaBlock(h, blk, p) {
  const s = h.indexOf('\n        ' + p + ': {', blk[0]); if (s < 0 || s > blk[1]) throw new Error('人格の塊が無い：' + p);
  const m = /\n        [a-z]+: \{/g; m.lastIndex = s + 5; const n = m.exec(h); return [s, n && n.index < blk[1] ? n.index : blk[1]];
}
function getPath(o, ks) { return ks.reduce((a, k) => (a == null ? a : a[k]), o); }
function objOf(h, name) { const a = h.indexOf('const ' + name + ' = {'); let dp = 0, i = h.indexOf('{', a); for (; i < h.length; i++) { if (h[i] === '{') dp++; else if (h[i] === '}') { dp--; if (!dp) break; } } return Function('return ' + h.slice(h.indexOf('{', a), i + 1))(); }
/* 一つの葉の [始め, 終わり)（引用符の中だけ）を探す。同じ字が人格の塊の中に二つ以上あれば、鍵の名から絞る */
function leafSpan(h, d, p, ks, oldText) {
  const blk = personaBlock(h, dialectBlock(h, d), p); const lit = "'" + oldText + "'"; const hits = [];
  let i = blk[0]; while ((i = h.indexOf(lit, i)) >= 0 && i < blk[1]) { hits.push(i); i += 1; }
  if (hits.length !== 1) throw new Error('葉が一つに絞れない（' + hits.length + '）：' + d + ' ' + p + ' ' + ks.join('.'));
  return [hits[0] + 1, hits[0] + 1 + oldText.length];
}
/* 窓を左右へ広げて、本体の中で一つだけ当たる長さにする（行は越えない） */
function uniqueWindow(h, s, e) {
  let ls = h.lastIndexOf('\n', s) + 1, le = h.indexOf('\n', e) < 0 ? h.length : h.indexOf('\n', e);
  let a = s, b = e; if (le > e && h[le - 1] === '\r') le--;   // 行末の CR は窓に入れない（Edit の道具で当てやすく）
  for (let step = 0; countOf(h, h.slice(a, b)) > 1; step++) {
    if (a <= ls && b >= le) throw new Error('行の中で一つに絞れない');
    if (step % 2 === 0 && a > ls) a = Math.max(ls, a - 6); else if (b < le) b = Math.min(le, b + 6); else a = Math.max(ls, a - 6);
  }
  return [a, b];
}

function build(h) {
  const DW = objOf(h, 'DIALECT_WORDS');
  /* 一、同じ字 */
  const spans = ONAJI.map(([d, p, ks, nw, why]) => {
    const old = getPath(DW[d].byTone[p], ks); if (typeof old !== 'string') throw new Error('道が無い：' + d + ' ' + p + ' ' + ks.join('.'));
    const [s, e] = leafSpan(h, d, p, ks, old); const [a, b] = uniqueWindow(h, s, e);
    return { where: ['DIALECT_WORDS', d, 'byTone', p].concat(ks), s, e, a, b, nw, why };
  }).sort((x, y) => x.a - y.a);
  /* 重なる窓はまとめる */
  const groups = [];
  spans.forEach(sp => { const g = groups[groups.length - 1]; if (g && sp.a < g.b) { g.items.push(sp); g.b = Math.max(g.b, sp.b); } else groups.push({ a: sp.a, b: sp.b, items: [sp] }); });
  const onaji = groups.map(g => {
    let nw = '', cur = g.a; g.items.slice().sort((x, y) => x.s - y.s).forEach(it => { nw += h.slice(cur, it.s) + it.nw; cur = it.e; }); nw += h.slice(cur, g.b);
    const old = h.slice(g.a, g.b);
    return g.items.length === 1 ? { where: g.items[0].where, old, new: nw, why: g.items[0].why }
      : { where: g.items.map(x => x.where), old, new: nw, why: g.items.map(x => x.where.slice(1, 2).concat(x.where.slice(4)).join('.') + '：' + x.why).join('／') };
  });
  /* 二、語尾（ADV_W477 は一行の JSON。文の字そのものが一つだけ当たるかを見る） */
  const L = require('./w706-kazoe-lib.js'); const W = L.loadW477(h);
  const gobi = GOBI.map(([d, p, s, k, nw, why]) => {
    const old = W[d][p][s][k]; const q = JSON.stringify(old); let o = q;
    if (countOf(h, o) !== 1) { const st = h.indexOf('const ADV_W477 = '); const i = h.indexOf(q, st); const [a, b] = uniqueWindow(h, i, i + q.length); o = h.slice(a, b); }
    const n = o.replace(q, () => JSON.stringify(nw));
    return { where: ['ADV_W477', d, p, s, k], old: o, new: n, why };
  });
  return { onaji, gobi };
}

function apply(h, list) {
  list.forEach((x, i) => { const n = countOf(h, x.old); if (n !== 1) throw new Error('当たりが ' + n + '：' + i + ' ' + JSON.stringify(x.where)); h = h.replace(x.old, () => x.new); });
  return h;
}

const h0 = fs.readFileSync(HTML, 'utf8');
if (!process.argv.includes('--check')) {
  const r = build(h0);
  /* 全部を元の本体に当てて、どの組も一つずつ当たり、互いに壊さないかを見る */
  apply(h0, r.onaji.concat(r.gobi));
  fs.writeFileSync(path.join(ROOT, 'reports', 'w706-fix-onaji.json'), JSON.stringify(r.onaji, null, 1) + '\n', 'utf8');
  fs.writeFileSync(path.join(ROOT, 'reports', 'w706-fix-gobi.json'), JSON.stringify(r.gobi, null, 1) + '\n', 'utf8');
  console.log('同じ字の直し ' + ONAJI.length + ' 葉 → 組 ' + r.onaji.length + '（reports/w706-fix-onaji.json）／語尾の直し ' + r.gobi.length + ' 文（reports/w706-fix-gobi.json）');
} else {
  const on = JSON.parse(fs.readFileSync(path.join(ROOT, 'reports', 'w706-fix-onaji.json'), 'utf8'));
  const go = JSON.parse(fs.readFileSync(path.join(ROOT, 'reports', 'w706-fix-gobi.json'), 'utf8'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w706fix-'));
  try {
    const copy = path.join(dir, 'koushu-handan.html'); fs.writeFileSync(copy, apply(h0, on.concat(go)), 'utf8');
    const env = Object.assign({}, process.env, { W706_HTML: copy, W706_OUT: dir });
    const run = (f, args) => cp.execFileSync(process.execPath, [path.join(__dirname, f)].concat(args || []), { env, timeout: 120000, killSignal: 'SIGKILL', encoding: 'utf8' });
    console.log('--- 写し：' + dir); console.log(run('w706-kazoe-onaji.js', [copy])); console.log(run('w706-kazoe-gobi.js').split('\n').slice(0, 1).join('\n')); console.log(run('w706-kazoe-furui.js'));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); console.log('写しを消した：' + !fs.existsSync(dir)); }
}
