#!/usr/bin/env node
// 枠 555：声の読み違いを拾う物差し（voice-yomi-gate）。
//   入力：kana の tsv（1行＝名<TAB>声に渡した読みの字<TAB>VOICEVOX の audio_query のカナ。雲の voice-m4a kind=kana が
//         reports/voice-m4a-out/kana-all-s0〜9.tsv に出す形）と、voice-yomi-fix.json（声に渡す読みの直し表 [正規表現, 読み]）。
//   組み方（枠 555 の続き）：読みを決めて比べるのは「麻雀の言葉・直し表の言い回し・牌の名（九萬 等）・前後で決まる字（〜き所）・一字で立つ見張りの字（槓 引 攻 戦 守 押）」だけ。
//         ひらがな・かたかな（そのまま。助詞のハ/ワ・ヘ/エは揺れとして許す）／数字（読み揺れとして何でも許す）」に切り、
//         正規表現に組んで、カナ（アクセントの印 ' / _ 、 は落とす）と突き合わせる。長音（ー・オウ/オオ・エイ/エエ・同じ母音の重なり）と
//         促音（ッ）は両側から落として比べる。表に無い漢字は「判じられない」として数え、その所だけ何でも通す。
//   VOICEVOX も kuromoji も使わない（雲の検査に無いため）。
//   出力：--out に違いの tsv（名・字・今のカナ・正しいカナ・どの語）。1本でも違いがあれば終了1、無ければ0。
//   --self：作り値（わざと読みを外した行が落ち、正しい行が通る）を見せて終了0（見せられなければ1）。
//   例：node tools/voice-yomi-gate.js --kana 'reports/voice-m4a-out/kana-all-s*.tsv' --fix voice-yomi-fix.json --out reports/w555-yomi-kouho.tsv
'use strict';
const fs = require('fs');
const path = require('path');

/* ── 麻雀の言葉（最優先・この読みのどれかでなければ違い） ── */
const MJ = {
  和了: 'ホーラ/アガ', 么九牌: 'ヤオチューハイ/ヤオチューパイ', 么九: 'ヤオチュー', 断么九: 'タンヤオチュー/タンヤオ', 断么: 'タンヤオ',
  嵌張: 'カンチャン', 辺張: 'ペンチャン', 両面: 'リャンメン', 対子: 'トイツ', 刻子: 'コーツ', 順子: 'シュンツ/ジュンツ', 雀頭: 'ジャントー/アタマ',
  聴牌: 'テンパイ', 一向聴: 'イーシャンテン', 二向聴: 'リャンシャンテン/ニシャンテン', 三向聴: 'サンシャンテン', 向聴: 'シャンテン',
  立直: 'リーチ', 搭子: 'ターツ', 槓子: 'カンツ', 暗刻: 'アンコー', 明刻: 'ミンコー', 暗槓: 'アンカン', 明槓: 'ミンカン', 加槓: 'カカン',
  副露: 'フーロ', 門前: 'メンゼン', 面子: 'メンツ', 双碰: 'シャンポン', 単騎: 'タンキ', 役牌: 'ヤクハイ', 風牌: 'フォンパイ/カゼハイ/フーハイ/カザハイ',
  場風: 'バカゼ', 自風: 'ジカゼ', 老頭牌: 'ロートーハイ/ロートーパイ', 平和: 'ピンフ', 一盃口: 'イーペーコー', 二盃口: 'リャンペーコー',
  七対子: 'チートイツ/チートイ', 国士無双: 'コクシムソー', 国士: 'コクシ', 混一色: 'ホンイーソー/ホンイツ', 清一色: 'チンイーソー/チンイツ',
  字一色: 'ツーイーソー', 緑一色: 'リューイーソー', 対々和: 'トイトイホー', 対々: 'トイトイ', 三暗刻: 'サンアンコー', 四暗刻: 'スーアンコー',
  三色同順: 'サンショクドージュン', 一気通貫: 'イッキツーカン', 混全帯么九: 'ホンチャンタイヤオチュー', 純全帯么九: 'ジュンチャンタイヤオチュー',
  純全帯: 'ジュンチャンタイ', 小三元: 'ショーサンゲン', 大三元: 'ダイサンゲン', 小四喜: 'ショースーシー', 大四喜: 'ダイスーシー',
  九蓮宝燈: 'チューレンポートー', 清老頭: 'チンロートー', 混老頭: 'ホンロートー', 三元牌: 'サンゲンパイ/サンゲンハイ', 数牌: 'スーパイ/カズハイ',
  字牌: 'ジハイ', 中張牌: 'チュンチャンパイ', 九種九牌: 'キュウシュキュウハイ', 自摸: 'ツモ', 振聴: 'フリテン', 安牌: 'アンパイ',
  安全牌: 'アンゼンパイ', 現物: 'ゲンブツ', 海底: 'ハイテイ/カイテイ', 河底: 'ホーテイ', 嶺上開花: 'リンシャンカイホー', 嶺上: 'リンシャン', 槍槓: 'チャンカン',
  天和: 'テンホー', 地和: 'チーホー', 役満: 'ヤクマン', 跳満: 'ハネマン', 倍満: 'バイマン', 満貫: 'マンガン', 配牌: 'ハイパイ', 牌山: 'ハイヤマ',
  萬子: 'マンズ', 筒子: 'ピンズ', 索子: 'ソーズ', 連荘: 'レンチャン', 打点: 'ダテン', 点棒: 'テンボー', 巡目: 'ジュンメ', 有効牌: 'ユーコーハイ',
  孤立牌: 'コリツハイ', 浮き牌: 'ウキハイ', 鶴翼: 'カクヨク', 魚鱗: 'ギョリン', 東南西北: 'トンナンシャーペー', 南西北: 'ナンシャーペー',
  三元: 'サンゲン', 四喜: 'スーシー', 雀: 'ジャン/スズメ/ジャク', 二五八: 'リャンウーパー/ニーウーパー/ニーゴーパー/ニゴハチ/ニーゴーハチ', 喧嘩: 'ケンカ'
};
/* 一字だけで立つ時（前後が漢字でない時）に読みを決める字（枠 555 の続き：お引き→オビキ・戦→ソヨ・お守り→オモリ・槓が抜ける 等を拾う） */
const WATCH = { 槓: 'カン', 引: 'ヒ/ヒキ/イン', 攻: 'セ/セメ/コウ', 戦: 'イクサ/セン/タタカ', 守: 'マモ/マモリ/シュ/ス', 押: 'オ/オシ/オウ' };
/* 牌の名（九萬・五索 等）：数の読み＋マン/ソー/ピン */
const NUMR = ['イー/イチ/イッ', 'リャン/ニ/ニー', 'サン', 'スー/ヨン', 'ウー/ゴ/ゴー', 'ロー/ロク', 'チー/ナナ/シチ', 'パー/ハチ/ハッ', 'チュー/キュウ/ク'];
const TILE = { 萬: 'マン/ワン', 索: 'ソー/ゾー', 筒: 'ピン/ツツ' };
/* 前後の字で読みが決まる物（正規表現・この読みのどれかでなければ違い） */
const CTX = [
  ['(?<=[きりしみちい])所', 'ドコロ/トコロ'],
  ['(?<=[ぁ-ん])所(?=[ぁ-ん])', 'トコロ/ドコロ'],
  ['残(?=[さしすせそりるれろら])', 'ノコ'],
  ['打(?=[つちってとた])', 'ウ']
];

/* ── 漢字一字の読みの候補（音・訓の幹。連濁・促音は機械が足す） ── */
const KANJI_SRC = `事ジ/コト/ズ 一イチ/イツ/ヒト/ヒ/イー 手テ/シュ/ズ/タ 枚マイ 切キ/キリ/セツ/サイ 見ミ/ケン 上ウエ/ウワ/ア/アガ/ノボ/カミ/ジョウ/ショウ
攻セ/セメ/コウ 通ツウ/ツ/トオ/カヨ 人ヒト/ニン/ジン/リ/ト 引ヒ/ヒキ/イン 守マモ/マモリ/シュ/ス/モリ 無ム/ナ/ブ 普フ 申モウ/シン 主シュ/ヌシ/オモ/ス
三サン/ミ/ミッ 以イ 約ヤク 多タ/オオ 姫ヒメ/キ 押オ/オウ/オシ 二ニ/フタ/フツ/リャン 決キ/ケツ 回カイ/マワ/エ 勝カ/ショウ/マサ/カチ 色イロ/ショク/シキ/ソー
持モ/ジ/モチ 種シュ/タネ/クサ 配ハイ/クバ 待マ/タイ/マチ 出デ/ダ/シュツ/スイ 下シタ/シモ/モト/サ/クダ/オ/カ/ゲ/ゲン 組クミ/ク/ソ 夢ユメ/ム
方ホウ/カタ/エ 先サキ/セン/マズ 退タイ/シリゾ/ノ/ド/ヒ 広ヒロ/コウ 寄ヨ/キ/ヨリ 危アブ/キ/アヤ 中ナカ/チュウ/チュン/ジュウ/ウチ 際サイ/キワ
言イ/ゲン/ゴン/コト/ユ 双ソウ/フタ/ナラ 理リ/コトワリ 元ゲン/ガン/モト 集アツ/シュウ/ツド 遠トオ/エン/オン 暗アン/クラ 向ム/コウ/ムカ/ムキ 気キ/ケ
次ツギ/ジ/シ/ツ 後アト/ゴ/コウ/ウシ/ノチ/オク 抱ダ/カカ/イダ/ホウ 大ダイ/タイ/オオ/オ 最サイ/モット/モ 真マ/シン/マコト 五ゴ/イツ/ウー 時ジ/トキ
猫ネコ/ビョウ 緒ショ/チョ/オ 少スク/スコ/ショウ 来ク/キ/コ/ライ 狙ネラ/ソ 使ツカ/シ 道ミチ/ドウ/トウ 低ヒク/テイ 芽メ/ガ 四ヨン/ヨ/シ/スー 追オ/ツイ
前マエ/ゼン 高タカ/コウ 物モノ/ブツ/モツ 鳴ナ/メイ/ナキ 続ツヅ/ゾク 届トド 聞キ/ブン/モン 執シツ/シュウ/ト 伝ツタ/デン/テン/ツテ 信シン 作ツク/サク/サ
迷マヨ/メイ/マイ 刻コク/キザ/コ 客キャク/カク 数スウ/カズ/カゾ/ス 早ハヤ/ソウ/サッ 減ヘ/ゲン 崩クズ/ホウ 損ソン/ソコ 入イ/ハイ/ニュウ/イリ 槓カン
生セイ/ショウ/イ/ウ/ナマ/キ/ハ/オ 率リツ/ソツ/ヒキ 様サマ/ヨウ 当アタ/トウ/ア 度ド/タビ/タク 分ブン/フン/ブ/ワ 捨ス/シャ 面メン/オモ/ツラ 有ユウ/ア/ウ
効コウ/キ 姿スガタ/シ 即ソク 速ソク/ハヤ 値アタイ/チ/ネ 赤アカ/セキ 合ア/ゴウ/ガッ/カッ/アイ 立タ/リツ/リュウ/ダ 間アイダ/マ/カン/ケン 十ジュウ/ト/ジッ/ジュッ
本ホン/モト 進スス/シン 食タ/ショク/ク/ジキ 知シ/チ 付ツ/フ 逃ニ/トウ/ノガ 順ジュン 局キョク 負マ/フ/オ 成ナ/セイ/ジョウ 安ヤス/アン 丁チョウ/テイ
増フ/マ/ゾウ/ソウ 震フル/シン 程ホド/テイ 心ココロ/シン/ジン 並ナラ/ナミ/ヘイ 寧ネイ 悔クヤ/カイ/ク 薄ウス/ハク 正タダ/セイ/ショウ/マサ 場バ/ジョウ
取ト/シュ/トリ 然ゼン/ネン/シカ 足アシ/タ/ソク 小チイ/ショウ/コ/オ/サ 端ハシ/タン/ハ/ハタ 良ヨ/リョウ/イ 仕シ/ツカ 運ウン/ハコ 勇ユウ/イサ 構カマ/コウ
近チカ/キン 放ハナ/ホウ 材ザイ 日ヒ/ニチ/ジツ/カ/ニ 断ダン/タ/コトワ 怖コワ/フ/オソ 子コ/シ/ス/ツ/ネ 存ゾン/ソン 初ハジ/ショ/ハツ/ウイ/ソ
流ナガ/リュウ/ル 張ハ/チョウ/チャン 伸ノ/シン 全ゼン/マッタ/スベ 盾タテ/ジュン 読ヨ/ドク/トク/トウ 幸シアワ/コウ/サチ/サイワ 天テン/アマ/アメ 敵テキ/カタキ
備ソナ/ビ 重オモ/ジュウ/チョウ/カサ/エ 変カ/ヘン 禁キン 実ジツ/ミ 期キ/ゴ 参サン/マイ 口クチ/コウ/ク 滅メツ/ホロ 胸ムネ/キョウ 陣ジン 育ソダ/イク
悪ワル/アク/オ 補ホ/オギナ 軍グン 美ビ/ウツク/ミ 基キ/モト 過ス/カ/アヤマ 風カゼ/フウ/フ/カザ/フォン 指ユビ/サ/シ 頑ガン 渡ワタ/ト 師シ 銃ジュウ
対タイ/ツイ/トイ 我ワレ/ガ/ワ 判ハン/バン 橋ハシ/キョウ 長ナガ/チョウ 特トク 思オモ/シ 候コウ/ソウロウ 動ウゴ/ドウ 解ト/カイ/ゲ 違チガ/イ 者モノ/シャ
完カン 隣トナリ/トナ/リン 素ソ/ス/モト 今イマ/コン/キン 力チカラ/リョク/リキ 急イソ/キュウ 絶タ/ゼツ 覚オボ/カク/サ 嫌イヤ/キラ/ケン/ゲン 落オ/ラク
直ナオ/チョク/ジキ/タダ/ス 慢マン 替カ/タイ 裏ウラ/リ 行イ/ユ/コウ/ギョウ/オコナ/アン 所トコロ/ショ/ドコロ 揃ソロ 両リョウ/リャン 類ルイ 側ガワ/ソク/カワ/ソバ
惜オ/セキ 呼ヨ/コ 着ツ/キ/チャク 込コ 習ナラ/シュウ 代カ/ダイ/タイ/ヨ/シロ 必カナラ/ヒツ 顔カオ/ガン 自ジ/シ/ミズカ/オノ 確タシ/カク 興キョウ/コウ/オコ
奮フン/フル 何ナニ/ナン/カ 準ジュン 文ブン/モン/フミ 強ツヨ/キョウ/ゴウ/シ 温オン/アタタ/ヌク 迎ムカ/ゲイ 整トトノ/セイ 機キ/ハタ 善ゼン/ヨ 許ユル/キョ
応オウ/コタ/ノウ 策サク 八ハチ/ヤ/ヨウ/パー 字ジ/アザ 傷キズ/ショウ/イタ 現ゲン/アラワ 恵メグ/ケイ/エ 茶チャ/サ 名ナ/メイ/ミョウ 六ロク/ム/リュー 句ク
騒サワ/ソウ 笑ワラ/エ/ショウ 門モン/カド 得エ/トク/ウ 棒ボウ 女オンナ/ジョ/ニョ/メ 念ネン 戦タタカ/セン/イクサ 複フク 援エン 黙ダマ/モク 腕ウデ/ワン
果ハ/カ/ハタ 孤コ 乗ノ/ジョウ 示シメ/ジ/シ 外ソト/ガイ/ゲ/ハズ/ホカ 不フ/ブ 番バン 止ト/ヤ/シ 感カン 部ブ/ベ 浮ウ/フ 路ロ/ジ/ミチ 兵ヘイ/ヒョウ
白シロ/ハク/シラ/ビャク 利リ/キ 焦アセ/ショウ/コ 古フル/コ 他ホカ/タ 余アマ/ヨ 謝シャ/アヤマ 花ハナ/カ 用ヨウ/モチ 別ベツ/ワカ 限カギ/ゲン 万マン/バン
七シチ/ナナ/ナ/チー 旦タン/ダン 寝ネ/シン 弟オトウト/デ/テイ/ダイ 置オ/チ 満マン/ミ 疑ウタガ/ギ 教オシ/キョウ/オソ 会カイ/ア/エ 越コ/エツ 祈イノ/キ
金キン/カネ/カナ/コン 席セキ 豆マメ/トウ/ズ 那ナ 盤バン 巻マ/カン/マキ 空ソラ/クウ/ア/カラ 壁カベ/ヘキ 雪ユキ/セツ 承ショウ/ウケタマワ 魚ギョ/サカナ/ウオ
歩アル/ホ/ブ/アユ 振フ/シン 勢イキオ/セイ 雅ガ/ミヤビ 頼タノ/ライ/タヨ 痛イタ/ツウ 山ヤマ/サン 地チ/ジ 石イシ/セキ/シャク/コク 老ロウ/オ/フ 餅モチ/ヘイ
任マカ/ニン 頭アタマ/トウ/ズ/カシラ/ト 開ヒラ/ア/カイ 慎シン/ツツシ 優ユウ/ヤサ/スグ 務ム/ツト 意イ 価カ/アタイ 相アイ/ソウ/ショウ 器キ/ウツワ 返カエ/ヘン
険ケン/ケワ 寂サビ/ジャク/セキ/サミ 第ダイ 淑シュク 好ス/コウ/コノ/ヨ 失シツ/ウシナ 報ホウ/ムク 遅オソ/チ/オク 共トモ/キョウ 北キタ/ホク/ペー 城シロ/ジョウ
終オ/シュウ 欲ホ/ヨク 招マネ/ショウ 差サ 楽タノ/ラク/ガク 駄ダ 飛ト/ヒ 鍵カギ/ケン 達タツ/ダチ/タチ 隠カク/イン 賢カシコ/ケン 家イエ/カ/ケ/ヤ/ウチ 勘カン
連レン/ツ/ツラ 昔ムカシ/セキ/シャク 丸マル/ガン 音オト/オン/ネ/イン 千セン/チ 和ワ/ホー/ナゴ/ヤワ/オ 証ショウ 海ウミ/カイ 舞マ/ブ/マイ 台ダイ/タイ
泣ナ/キュウ 筋スジ/キン 由ユ/ユウ/ヨシ/ユイ 燃モ/ネン 絡カラ/ラク 導ミチビ/ドウ 光ヒカ/コウ/ヒカリ 裕ユウ 制セイ 清キヨ/セイ/チン/ショウ 内ウチ/ナイ/ダイ
探サガ/タン/サグ 練ネ/レン 神カミ/シン/ジン/カン 東ヒガシ/トウ/トン 旗ハタ/キ 雨アメ/ウ/アマ 段ダン 単タン 香カオ/コウ/カ/キョウ 能ノウ 覧ラン 死シ 晴ハ/セイ
拙セツ/ツタナ 案アン 慌アワ/コウ 狭セマ/キョウ/セバ 語ゴ/カタ 静シズ/セイ/ジョウ 済ス/サイ 御オ/ゴ/ギョ/オン 簡カン 堪タ/カン/コラ 打ウ/ダ/ブ 如ジョ/ニョ/ゴト
身ミ/シン 含フク/ガン 命イノチ/メイ/ミョウ 明アカ/メイ/ミョウ/ア/ミン 願ネガ/ガン 料リョウ 皿サラ 夜ヨル/ヤ/ヨ 瞬シュン/マタタ 乱ミダ/ラン 喧ケン 嘩カ 同オナ/ドウ
抑オサ/ヨク 話ハナシ/ハナ/ワ 虎トラ/コ 悲カナ/ヒ 計ケイ/ハカ 朝アサ/チョウ 飯メシ/ハン 耐タ/タイ 緑ミドリ/リョク/リュウ/ロク 送オク/ソウ 算サン 悩ナヤ/ノウ
書カ/ショ 格カク/コウ 銀ギン 焼ヤ/ショウ 座ザ/スワ 卓タク 答コタ/トウ 慣ナ/カン 巡ジュン/メグ 触サワ/フ/ショク 固カタ/コ 腹ハラ/フク 要ヨウ/イ/カナメ
宿シュク/ヤド 敷シ/フ 苦ク/クル/ニガ 忘ワス/ボウ 沈シズ/チン 締シ/テイ 転コロ/テン 味アジ/ミ 布ヌノ/フ 屋ヤ/オク 尽ツ/ジン 祟タタ/スイ 夫オット/フ/フウ/ブ
年トシ/ネン 曰イワ/エツ 懸カ/ケン/ケ 華ハナ/カ/ケ 百ヒャク/モモ 水ミズ/スイ 穴アナ/ケツ 精セイ/ショウ 背セ/ハイ/セイ/ソム 浜ハマ/ヒン 珍メズラ/チン 憂ウレ/ユウ/ウ
鉄テツ 討ウ/トウ 勧スス/カン 平タイ/ヒラ/ヘイ/ビョウ/ピン 片カタ/ヘン 帳チョウ/トバリ 刀カタナ/トウ 吹フ/スイ 嬉ウレ/キ 月ツキ/ゲツ/ガツ 控ヒカ/コウ 箱ハコ
遂ト/スイ 受ウ/ジュ 板イタ/バン/ハン 団ダン/トン 悟サト/ゴ 叩タタ/コウ 休ヤス/キュウ 従シタガ/ジュウ/ショウ 丈ジョウ/タケ 結ムス/ケツ/ユ 鳥トリ/チョウ
撃ゲキ/ウ 試タメ/シ/ココロ 王オウ 熱アツ/ネツ 肉ニク 宝タカラ/ホウ 折オ/セツ 福フク 絵エ/カイ 戸ト/コ 抜ヌ/バツ 傘カサ/サン 私ワタクシ/ワタシ/シ 将ショウ
袋フクロ/タイ 油アブラ/ユ 躍ヤク/オド 走ハシ/ソウ 揚ア/ヨウ 兜カブト/ト 景ケイ/ケ 踏フ/トウ 仲ナカ/チュウ 杯ハイ/サカズキ 横ヨコ/オウ 誰ダレ/スイ 毛ケ/モウ
想ソウ/ソ/オモ 帯オビ/タイ 支シ/ササ 伏フ/フク 品シナ/ヒン 離ハナ/リ 濃コ/ノウ 柄ガラ/エ/ヘイ/カラ 保タモ/ホ 火ヒ/カ 店ミセ/テン 体カラダ/タイ/テイ 皮カワ/ヒ
矢ヤ/シ 厳キビ/ゲン/ゴン/オゴソ 夕ユウ/セキ 奥オク/オウ 涙ナミダ/ルイ 活カツ/イ 紡ツム/ボウ 島シマ/トウ 蓄チク/タクワ 験ケン/ゲン 癖クセ/ヘキ 始ハジ/シ
馬ウマ/バ/マ 修シュウ/オサ/シュ 似ニ/ジ 爪ツメ/ツマ/ソウ 観カン/ミ 序ジョ 隅スミ/グウ 可カ 注チュウ/ソソ 印シルシ/イン 労ロウ 恥ハ/ハジ/チ 誇ホコ/コ 復フク
葉ハ/ヨウ 土ツチ/ド/ト 選エラ/セン 認ミト/ニン 幾イク/キ 載ノ/サイ 派ハ 深フカ/シン 己オノ/コ/キ 武ブ/ム/タケ 異イ/コト 残ノコ/ザン 弱ヨワ/ジャク 棚タナ
南ミナミ/ナン/ナ 伊イ 瞭リョウ 堂ドウ 恐オソ/キョウ 磨ミガ/マ 掛カ 及オヨ/キュウ 君キミ/クン 蔵クラ/ゾウ 捧ササ/ホウ 題ダイ 湯ユ/トウ 破ヤブ/ハ
治ナオ/オサ/ジ/チ 業ギョウ/ゴウ/ワザ 釣ツ 勉ベン 砂スナ/サ/シャ 留ト/リュウ/ル 鱗ウロコ/リン 鷹タカ/ヨウ 具グ 問ト/モン/トン 曇クモ/ドン 売ウ/バイ
居イ/キョ/オ 邪ジャ/ヨコシマ 垣カキ/エン 詰ツ/キツ 忍シノ/ニン
牌ハイ 萬マン/ワン 筒ツツ/トウ/ピン 索サク/ソウ 發ハツ 搭トウ/ター 聴チョウ/テン/キ 嵌カン/ハ 辺ヘン/アタ/ペン/ベ 碰ポン 騎キ 栄エイ/サカ/ロン 摸モ
荘ソウ/チャン 么ヤオ 九キュウ/ク/ココノ/チュー 盃ハイ/ペー/サカズキ 翼ヨク/ツバサ 鶴ツル/カク 喜ヨロコ/キ/シー 燈トウ 蓮レン 副フク 露ロ/ツユ 槍ソウ/ヤリ
嶺レイ/リン 兎ウサギ/ト 羊ヒツジ/ヨウ 鼠ネズミ/ソ 龍リュウ/タツ/リュー 竜リュウ/タツ 紳シン 士シ 豹ヒョウ 獣ジュウ/ケモノ 鳳ホウ/オオトリ 凰オウ ヶカ/コ/ケ
敢カン/アエ 當トウ 抹マツ 酒サケ/シュ/サカ 歌ウタ/カ 日ヒ 若ワカ/ジャク/モ 誘サソ/ユウ 寿コトブキ/ジュ/ス 束タバ/ソク 祝イワ/シュク 屈クツ 拾ヒロ/シュウ
語カタリ 堪コタ 行ユク 定ジョウ/テイ/サダ 目メ/モク/ボク/マ 照テ/ショウ 尻シリ 扱アツカ 曲マ/キョク/マガ 発ハツ/ホツ/ハッ 親オヤ/シン 河カワ/ガ/ホー/カ 眉マユ/ビ
況キョウ 加カ/クワ 益エキ/ヤク 謹キン/ツツシ 記キ/シル 表オモテ/ヒョウ/アラワ 統トウ/ス 的テキ/マト 短タン/ミジカ 根ネ/コン 拠キョ/コ 学ガク/マナ 誤ゴ/アヤマ
荷ニ/カ 敗ハイ/ヤブ 半ハン/ナカ 担タン/カツ/ニナ 怠タイ/オコタ/ナマ 矜キョウ 響ヒビ/キョウ 抗コウ 魅ミ 係カカリ/ケイ/カカ 血チ/ケツ 眺ナガ/チョウ 密ミツ/ヒソ
俯フ 瞰カン 秤ハカリ/ショウ/ビン 妥ダ 適テキ 愚グ/オロ 暇ヒマ/カ 常ジョウ/ツネ/トコ 嬢ジョウ 煮ニ/シャ 籠カゴ/コ/ロウ 杖ツエ/ジョウ 蒔マ/ジ 説セツ/ト/ゼイ
冷ツメ/ヒ/レイ/サ 港ミナト/コウ 堀ホリ/クツ 軽カル/ケイ/ガル 猶ユウ/ナオ 関カン/セキ/カカ 豪ゴウ 漁ギョ/リョウ/アサ 淡アワ/タン 稽ケイ 膳ゼン 右ミギ/ウ/ユウ 噛カ
盛モ/サカ/セイ/ジョウ 給キュウ/タマ 状ジョウ 簿ボ 紅ベニ/コウ/ク 貝カイ 欠カ/ケツ/ケッ 冴サ 産サン/ウ/ム 声コエ/セイ/ショウ/コワ 総ソウ 柳ヤナギ/リュウ 択タク
校コウ 眠ネム/ミン 困コマ/コン 漬ツ 首クビ/シュ 号ゴウ 卒ソツ 球キュウ/タマ 惚ホ/ボ/コツ 礎ソ/イシズエ 図ズ/ト/ハカ 傾カタム/ケイ 網アミ/モウ 易エキ/イ/ヤサ
殻カラ/カク 彼カレ/カノ/ヒ 狩カ/シュ 捕ト/ツカ/ホ 鬼オニ/キ 淹イ/エン 飲ノ/イン 遊アソ/ユウ/ユ 田タ/デン 論ロン 剣ケン/ツルギ 在ザイ/ア 撫ナ/ブ 請コ/ウ/セイ/シン
玉タマ/ギョク 甘アマ/カン 法ホウ/ホッ 青アオ/セイ 庭ニワ/テイ 鍋ナベ 画ガ/カク 鋒ホウ/ホコ 寡カ 錠ジョウ 叶カナ 雑ザツ/ゾウ 末スエ/マツ 扇オウギ/セン 懐フトコロ/カイ/ナツ
防フセ/ボウ 獲エ/カク 博ハク/バク 旅タビ/リョ 専セン/モッパ 胆タン/キモ 起オ/キ 却キャク 船フネ/セン/フナ 星ホシ/セイ 母ハハ/ボ/カア 避サ/ヒ 軸ジク 織オ/ショク/シキ
牡オス/ボ/カキ 奇キ 闇ヤミ 去サ/キョ/コ 射イ/シャ 考カンガ/コウ 護ゴ 太フト/タイ/タ 園エン/ソノ 儀ギ 木キ/モク/ボク/コ 暮ク/ボ 操ソウ/アヤツ/ミサオ 左ヒダリ/サ
為タメ/イ/ナ/シ 昇ノボ/ショウ 繁ハン/シゲ 甲コウ/カン/カ 斐ヒ 囲カコ/イ 冗ジョウ 談ダン 象ゾウ/ショウ 看カン 踊オド/ヨウ 性セイ/ショウ 技ギ/ワザ 寺テラ/ジ 窓マド/ソウ
鏡カガミ/キョウ 粋イキ/スイ 慮リョ 服フク 世ヨ/セ/セイ 未ミ/マ/イマ 科カ 議ギ 祭マツ/サイ 術ジュツ 商ショウ/アキナ 犬イヌ/ケン 筅セン 輪ワ/リン 功コウ/ク 狸タヌキ/リ
令レイ 徳トク 鼻ハナ/ビ 飾カザ/ショク 札フダ/サツ 積ツ/セキ 吉キチ/キツ/ヨシ 挑イド/チョウ 階カイ 質シツ/シチ/タチ 竹タケ/チク 紙カミ/シ 跳ハ/ト/チョウ 柔ヤワ/ジュウ/ニュウ
剛ゴウ 浪ロウ 借カ/シャク 雉キジ/チ 徹テツ 寸スン 肌ハダ/キ 脱ヌ/ダツ 冥メイ/ミョウ 細ホソ/コマ/サイ 縁エン/フチ/ヘリ/ユカリ 消ケ/キ/ショウ 才サイ 遭ア/ソウ 簾スダレ/レン
鹿シカ/ロク/カ 蛮バン 珠タマ/シュ/ジュ 帽ボウ 乾カワ/カン/ケン 凄スゴ/セイ 列レツ 斥セキ 助タス/スケ/ジョ 鬨トキ 鋭スルド/エイ 縦タテ/ジュウ 波ナミ/ハ 新アタラ/シン/ニイ/アラ
予ヨ 匹ヒキ/ヒツ 式シキ 稚チ 氷コオリ/ヒョウ/ヒ 沸ワ/フツ 菜ナ/サイ 仙セン 泰タイ 斬キ/ザン 充ジュウ/ア 冒ボウ/オカ 仮カリ/カ/ケ 縫ヌ/ホウ 途ト 璧ヘキ 殺コロ/サツ/サイ/セツ
研ケン/ト 究キュウ/キワ 卸オロ 詭キ 弾ダン/ヒ/タマ/ハズ 陰カゲ/イン 黒クロ/コク 反ハン/ソ/タン 凪ナギ/ナ 毎マイ 麗レイ/ウルワ 貸カ/タイ 巾キン/ハバ 潮シオ/チョウ 琉ル/リュウ
車クルマ/シャ 笹ササ 節フシ/セツ/セチ 毒ドク 湧ワ/ユウ 竿サオ/カン 眼メ/ガン/マナコ 樹ジュ/キ 微ビ/ホホ 挙ア/キョ 坤コン 擲テキ 夏ナツ/カ/ゲ 謖ショク 怪カイ/アヤ/ケ
岐キ 建タ/ケン/コン 閉ト/シ/ヘイ 肩カタ/ケン 墨スミ/ボク 賞ショウ 廟ビョウ 独ドク/ヒト 継ツ/ケイ 妙ミョウ 褒ホ 菓カ 息イキ/ソク/イ 紋モン 頂イタダ/チョウ 晒サラ 仰アオ/ギョウ/オオ
灯ヒ/トウ/アカリ 床トコ/ユカ/ショウ 杓シャク 鞄カバン 電デン 雁ガン/カリ 巣ス/ソウ 桃モモ/トウ 栗クリ 柿カキ 蠣カキ/レイ 米コメ/ベイ/マイ 岩イワ/ガン 遇グウ 霊レイ/リョウ/タマ
庄ショウ 剤ザイ 逆ギャク/サカ 館カン/ヤカタ 皆ミナ/カイ 帰カエ/キ 咲サ 級キュウ 豊ユタ/ホウ/トヨ 林ハヤシ/リン 災サイ/ワザワ 除ノゾ/ジョ 涯ガイ 伺ウカガ 国クニ/コク
轟トドロ/ゴウ 串クシ 暖アタタ/ダン 跡アト/セキ 混マ/コン/コ 採ト/サイ 尊トウト/タット/ソン 描エガ/カ/ビョウ 里サト/リ 模モ/ボ 室シツ/ムロ 望ノゾ/ボウ/モウ 砲ホウ
貴キ/タット/トウト 奴ヤツ/ド/ヤッコ 掃ハ/ソウ 愛アイ/メ/イト 戻モド/レイ 逸イツ/ソ 澄ス/チョウ 琴コト/キン 敬ケイ/ウヤマ 型カタ/ケイ 閣カク 鈴スズ/レイ/リン 庫コ/ク
炉ロ 卵タマゴ/ラン 収オサ/シュウ 煎セン/イ 滑スベ/ナメ/カツ/コツ 志シ/ココロザ 貫カン/ツラヌ/ヌキ 化カ/バ/ケ 裸ハダカ/ラ 縄ナワ/ジョウ 延ノ/エン 杵キネ 輜シ 挿サ/ソウ
献ケン/コン 履ハ/リ 界カイ 晩バン 握ニギ/アク 薪タキギ/マキ/シン 班ハン 植ウ/ショク 映ウツ/エイ/ハ 衆シュウ/シュ 貢ミツ/コウ/ク 払ハラ/フツ 塩シオ/エン 線セン 勤ツト/キン
抗アラガ 適カナ 鋏ハサミ 堅カタ/ケン 鰹カツオ 往オウ 快カイ/ココロヨ 麻マ/アサ 芋イモ 萩ハギ 比クラ/ヒ`;

function kata(s) { return String(s).replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60)); }
const KANJI = {};
KANJI_SRC.split(/\s+/).filter(Boolean).forEach(e => { const k = e[0]; const rs = e.slice(1).split('/').filter(Boolean); KANJI[k] = Array.from(new Set((KANJI[k] || []).concat(rs))); });
/* 幼児の読みの表（tools/w463-yoji-yomi.js の Y）の一字の読みも候補に足す（前後で決まる関数はあり得る形を全部足す） */
try {
  const W = require('./w463-yoji-yomi.js');
  Object.keys(W.Y).forEach(k => {
    const v = W.Y[k]; const rs = typeof v === 'function' ? Array.from(new Set(['', 'か', 'る', 'ろ', 'う', 'し', 'き', 'に', 'な', 'っ', '・'].flatMap(n => ['', 'え', 'り', 'め', '、'].map(p => v(n, p))))) : [v];
    if (k.length === 1) { KANJI[k] = Array.from(new Set((KANJI[k] || []).concat(rs.map(kata)))); }
  });
} catch (e) { /* 無くても動く */ }

/* ── カナの正規化（両側に当てる）：アクセントの印・記号を落とし、長音・促音を落とす ── */
const ROW = {};
[['ア', 'アカサタナハマヤラワガザダバパャァヮ'], ['イ', 'イキシチニヒミリギジヂビピィ'], ['ウ', 'ウクスツヌフムユルグズヅブプュゥヴ'], ['エ', 'エケセテネヘメレゲゼデベペェ'], ['オ', 'オコソトノホモヨロヲゴゾドボポョォ']]
  .forEach(([v, cs]) => { for (const c of cs) ROW[c] = v; });
ROW['ン'] = 'n';
function plain(s) {   // 片仮名だけにして、表記の揺れを寄せる（枠 556：ヴ・ヴァ行は VOICEVOX がバ行で書くので寄せる）
  return kata(s).replace(/[^ァ-ヴー]/g, '').replace(/ヴ([ァィェォ]?)/g, (m, v) => v ? 'バビベボ'['ァィェォ'.indexOf(v)] : 'ブ').replace(/[ァィゥェォ]/g, c => 'アイウエオ'['ァィゥェォ'.indexOf(c)]).replace(/ヲ/g, 'オ').replace(/ヅ/g, 'ズ').replace(/ヂ/g, 'ジ').replace(/ヵ/g, 'カ').replace(/ヶ/g, 'ケ').replace(/ッ/g, '');
}
function dropLong(prev, c) { if (!prev || prev === 'n') return false; if (c === 'ー') return true; if (!'アイウエオ'.includes(c)) return false; return c === prev || (c === 'ウ' && prev === 'オ') || (c === 'イ' && prev === 'エ'); }
function canon(s) {   // 今のカナ（VOICEVOX）→ 比べる形
  s = plain(s); let out = '', prev = null;
  for (const c of s) { if (dropLong(prev, c)) continue; if (c === 'ー') continue; out += c; prev = 'ャュョ'.includes(c) ? ROW[c] : (ROW[c] || prev); }
  return out;
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* 読み（片仮名）一つ → 正規表現。中の長音は落とし、頭が母音なら前の拍に溶けることがあるので「有っても無くても」にする */
function litRe(r) {
  const s = plain(r).replace(/ー/g, 'ー'); let out = '', prev = null, first = true;
  for (const c of s) {
    if (c === 'ー' || dropLong(prev, c)) { continue; }
    out += (first && 'アイウエオ'.includes(c)) ? '(?:' + c + ')?' : esc(c);
    first = false; prev = 'ャュョ'.includes(c) ? ROW[c] : (ROW[c] || prev);
  }
  return out;
}
const VOICED = { カ: 'ガ', キ: 'ギ', ク: 'グ', ケ: 'ゲ', コ: 'ゴ', サ: 'ザ', シ: 'ジ', ス: 'ズ', セ: 'ゼ', ソ: 'ゾ', タ: 'ダ', チ: 'ジ', ツ: 'ズ', テ: 'デ', ト: 'ド', ハ: 'バ/パ', ヒ: 'ビ/ピ', フ: 'ブ/プ', ヘ: 'ベ/ペ', ホ: 'ボ/ポ' };
function charAlts(rs, notFirst, notLast) {   // 一字の読みの候補に、連濁（二字目から）と促音（最後の字の前）を足す
  const out = new Set();
  rs.forEach(r => { r = plain(r); if (!r) return; out.add(r); if (notFirst && VOICED[r[0]]) VOICED[r[0]].split('/').forEach(v => out.add(v + r.slice(1))); if (notLast && /[チツクキ]$/.test(r) && r.length > 1) out.add(r.slice(0, -1)); });
  out.forEach(r => { if (notLast && /[チツクキ]$/.test(r) && r.length > 1) out.add(r.slice(0, -1)); });
  return Array.from(out);
}
const altRe = rs => { const u = Array.from(new Set(rs.map(litRe))); return u.length === 1 ? u[0] : '(?:' + u.join('|') + ')'; };
const DIGIT = /[0-9０-９][0-9０-９,，.．]*/y;

/* ── 字 → 切れ（{s:字, re:正規表現, show:正しいカナの見本, kind, strict, unknown, small}） ──
   strict（麻雀の言葉・直し表・前後で決まる字・一字で立つ見張りの字・牌の名）だけは読みを決めて比べる。
   それ以外の漢字・かな・数字は「何と読んでもよい」側に倒す（誤って配信を止めるより見逃しの方がまし・枠 555 の続き）。
   ただし、小さい ャュョ を大きく読んだ物（次局→ジキヨク・いぐびょん→イグビヨン）は、かな・漢字のどちらでも拾う。 */
const SMALL2BIG = { ャ: 'ヤ', ュ: 'ユ', ョ: 'ヨ' };
const toBig = s => s.replace(/[ャュョ]/g, c => SMALL2BIG[c]);
function products(lists, cap) {   // 一字ごとの候補の積（多すぎる時は null）
  let out = [''];
  for (const l of lists) { const nx = []; for (const p of out) for (const r of l) { nx.push(p + r); if (nx.length > cap) return null; } out = nx; }
  return out;
}
function build(text, fixes) {
  const t = String(text); const n = t.length; const fixed = new Array(n).fill(null);   // 位置 → {len, rs, kind}
  const mark = (i, len, rs, kind) => { for (let k = i; k < i + len; k++) if (fixed[k]) return; fixed[i] = { len, rs, kind }; for (let k = i + 1; k < i + len; k++) fixed[k] = { skip: true }; };
  // ① 麻雀の言葉（長い物から）
  const mjKeys = Object.keys(MJ).sort((a, b) => b.length - a.length);
  for (const k of mjKeys) { let i = t.indexOf(k); while (i >= 0) { mark(i, k.length, MJ[k].split('/'), 'mj'); i = t.indexOf(k, i + 1); } }
  // ② 直し表の言い回し（字に残っていたら、その読みでなければ違い）
  for (const f of fixes) { f.re.lastIndex = 0; let m; while ((m = f.re.exec(t))) { if (!m[0]) { f.re.lastIndex++; continue; } mark(m.index, m[0].length, [f.to], 'fix'); } }
  // ③ 牌の名（九萬・五索・一筒）
  { const re = /(?<![一-鿿])([一二三四五六七八九])([萬索筒])/g; let m; while ((m = re.exec(t))) { const rs = products([NUMR['一二三四五六七八九'.indexOf(m[1])].split('/'), TILE[m[2]].split('/')], 99); mark(m.index, 2, rs, 'tile'); } }
  // ④ 前後で読みが決まる一字
  for (const [p, r] of CTX) { const re = new RegExp(p, 'g'); let m; while ((m = re.exec(t))) mark(m.index, m[0].length, r.split('/'), 'ctx'); }
  const segs = []; let i = 0;
  const isK = c => /[一-鿿々〆ヶ]/.test(c);
  while (i < n) {
    const f = fixed[i];
    if (f && !f.skip) { const s = t.slice(i, i + f.len); segs.push({ s, kind: f.kind, strict: true, re: altRe(f.rs), show: plain(f.rs[0]) }); i += f.len; continue; }
    const c = t[i];
    if (isK(c)) {   // 漢字の続き（固まった所の手前まで）
      let j = i; while (j < n && isK(t[j]) && !(fixed[j] && j > i)) j++;
      const run = t.slice(i, j);
      if (run.length === 1 && WATCH[run]) { const rs = WATCH[run].split('/'); segs.push({ s: run, kind: 'watch', strict: true, re: altRe(rs), show: rs[0] }); i = j; continue; }
      const lists = []; let unk = false, show = '';
      for (let q = 0; q < run.length; q++) {
        const ch = run[q]; let rs = KANJI[ch];
        if (ch === '々' && q > 0) rs = KANJI[run[q - 1]];
        if (ch === '々' && q === 0) rs = null;
        if (!rs) { unk = true; lists.push(null); show += '〈' + ch + '〉'; continue; }
        lists.push(charAlts(rs, q > 0 || (i > 0 && /[ァ-ヺー]/.test(t[i - 1])), q < run.length - 1)); show += plain(rs[0]);
      }
      let small = null;
      if (!unk) { const ps = products(lists, 400); if (ps) { const c2 = Array.from(new Set(ps.map(canon))); if (c2.some(x => /[ャュョ]/.test(x))) small = { cands: c2, bigs: c2.filter(x => /[ャュョ]/.test(x)).map(x => canon(toBig(x))).filter(x => x.length >= 3) }; } }
      segs.push({ s: run, kind: 'kanji', strict: false, len: run.length * 6, show, unknown: unk, small }); i = j; continue;
    }
    /* 枠 556：片仮名の続き（字の中の片仮名語・直し表で片仮名に替えた語＝ケンカ 等）は、その片仮名がそのままカナに出ているかを見る（strict）。
       長音・促音・小書きの母音（ァィゥェォ）の揺れは両側を寄せて許し、頭の母音は前の拍に溶けてもよい（litRe）。一字だけの片仮名は見ない */
    if (/[ァ-ヺ]/.test(c)) {
      let j = i; while (j < n && /[ァ-ヺー]/.test(t[j]) && !(fixed[j] && j > i)) j++;
      const run = t.slice(i, j); const p = plain(run);
      if (p.replace(/ー/g, '').length >= 2) { segs.push({ s: run, kind: 'kata', strict: true, re: litRe(run), show: p }); i = j; continue; }
      segs.push({ s: run, kind: 'kana', strict: false, len: run.length * 2 + 2, show: p, smallList: [] }); i = j; continue;
    }
    if (/[ぁ-ゖー]/.test(c)) {   // 仮名の続き（平仮名）
      let j = i; while (j < n && /[ぁ-ゖー]/.test(t[j]) && !(fixed[j] && j > i)) j++;
      const run = t.slice(i, j); const p = plain(run);
      // 小さい ャュョ の拍を、前後一拍ずつ付けて切り出す（びょん→ビョン／大きく読めば ビヨン）
      const ms = []; for (const ch of p) { if ('ャュョ'.includes(ch) && ms.length) ms[ms.length - 1] += ch; else ms.push(ch); }
      const wins = [];
      ms.forEach((m, q) => { if (/[ャュョ]/.test(m)) { const w = canon(ms.slice(Math.max(0, q - 1), q + 2).join('')); const b = canon(toBig(w)); if (b.length >= 3 && b !== w) wins.push({ cands: [w], bigs: [b] }); } });
      segs.push({ s: run, kind: 'kana', strict: false, len: run.length * 2 + 2, show: p, smallList: wins }); i = j; continue;
    }
    DIGIT.lastIndex = i; const dm = DIGIT.exec(t);
    if (dm) { segs.push({ s: dm[0], kind: 'num', strict: false, len: 16, show: '〈' + dm[0] + '〉' }); i += dm[0].length; continue; }
    if (/[〜～＋+]/.test(c)) { segs.push({ s: c, kind: 'sym', strict: false, len: 4, show: '' }); i++; continue; }
    if (/[A-Za-zＡ-Ｚａ-ｚ%％×÷＝=&＆]/.test(c)) { let j = i; while (j < n && /[A-Za-zＡ-Ｚａ-ｚ%％×÷＝=&＆]/.test(t[j])) j++; segs.push({ s: t.slice(i, j), kind: 'latin', strict: false, len: 12, show: '〈' + t.slice(i, j) + '〉', unknown: true }); i = j; continue; }
    i++;   // 句読点・括弧・空白・絵文字などは読まない
  }
  return segs;
}

/* 決めた所（strict）だけを並べ、間は長さの上限つきの「何でも」でつなぐ */
function strictPieces(segs) {
  const pieces = []; let gap = 0;
  const flush = () => { if (gap) { pieces.push({ re: '[ァ-ヴ]{0,' + gap + '}?' }); gap = 0; } };
  segs.forEach((s, idx) => { if (s.strict) { flush(); pieces.push({ re: s.re, seg: idx }); } else gap += s.len; });
  flush(); return pieces;
}

function judge(text, kana, fixes) {
  const segs = build(text, fixes); const k = canon(kana);
  const show = segs.map(s => s.show).join('');
  const unknown = segs.filter(s => s.unknown).map(s => s.s);
  // ① 決めた所
  const pieces = strictPieces(segs);
  if (pieces.some(p => p.seg !== undefined) && !new RegExp('^' + pieces.map(p => p.re).join('') + '$').test(k)) {
    let word = '', sh = show;
    for (let q = 0; q < pieces.length; q++) {
      if (pieces[q].seg === undefined) continue;
      if (!new RegExp('^' + pieces.slice(0, q + 1).map(p => p.re).join('')).test(k)) { word = segs[pieces[q].seg].s; sh = segs[pieces[q].seg].show; break; }
    }
    if (!word) { const last = pieces.filter(p => p.seg !== undefined).pop(); word = segs[last.seg].s; sh = segs[last.seg].show; }
    return { ok: false, unknown, show: sh, word, why: '表の読みと違う' };
  }
  // ② 小さい ャュョ を大きく読んだ物
  for (const s of segs) {
    const ws = s.kind === 'kanji' ? (s.small ? [s.small] : []) : (s.smallList || []);
    for (const w of ws) {
      if (w.cands.some(c => k.includes(c))) continue;
      const b = w.bigs.find(x => k.includes(x));
      if (b) return { ok: false, unknown, show: w.cands.find(c => /[ャュョ]/.test(c)) || w.cands[0], word: s.s, why: '小さいャュョを大きく読んだ' };
    }
  }
  return { ok: true, unknown, show };
}

function loadFixes(p) {
  if (!p || !fs.existsSync(p)) return [];
  return JSON.parse(fs.readFileSync(p, 'utf8')).map(x => { try { return { re: new RegExp(x[0], 'g'), to: kata(x[1]) }; } catch (e) { return null; } }).filter(Boolean);
}
function expand(pat) {   // 簡単な * の当てはめ
  if (!/[*?]/.test(pat)) return fs.existsSync(pat) ? [pat] : [];
  const dir = path.dirname(pat), base = path.basename(pat);
  const re = new RegExp('^' + base.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => re.test(f)).sort().map(f => path.join(dir, f));
}

function run(rows, fixes) {
  const diffs = [], unk = {}; let ok = 0, empty = 0, withUnk = 0;
  for (const [name, text, kana] of rows) {
    if (!text || !kana) { empty++; continue; }
    const r = judge(text, kana, fixes);
    if (r.unknown.length) { withUnk++; r.unknown.forEach(u => { unk[u] = (unk[u] || 0) + 1; }); }
    if (r.ok) ok++; else diffs.push([name, text, String(kana).replace(/[\t\r\n]/g, ' '), r.show, r.word, r.why]);
  }
  return { diffs, unk, ok, empty, withUnk, total: rows.length };
}

function selfTest() {
  const fixes = loadFixes(path.join(__dirname, '..', 'voice-yomi-fix.json'));
  const cases = [   // [字, カナ, 通るべきか]
    ['嵌張で待つのだ。', "カンチャンデ/マ'ツノダ", true],
    ['嵌張で待つのだ。', "ハマチョオデ/マ'ツノダ", false],
    ['么九をいちまいずつ集めるにゃ。', "ヤオチュ'ーオ/イチマ'イズツ/アツメ'ルニャ", true],
    ['么九をいちまいずつ集めるにゃ。', "イチマ'イズツ/アツメ'ルニャ", false],
    ['和了まであと一歩です。', "ホ'ーラマデ/ア'ト/イ'ッポデ_ス", true],
    ['和了まであと一歩です。', "ワリョ'オマデ/ア'ト/イ'ッポデ_ス", false],
    ['これは対子です。', "コレワ/ト'イツデ_ス", true],
    ['これは対子です。', "コレワ/タ'イコデ_ス", false],
    ['3巡目までに一向聴を目指そう。', "サンジュ'ンメマデニ、イーシャ'ンテンオ/メザソ'オ", true],
    ['10巡目の立直は強い。', "ジュージュ'ンメノ/リ'ーチワ/ツヨ'イ", true],
    ['10巡目の立直は強い。', "ジュージュ'ンメノ/タチナ'オワ/ツヨ'イ", false],
    ['次局へ進むでござる。', "ジキョ'クエ/ススムデゴザ'ル", true],
    ['次局へ進むでござる。', "ジキヨ'クエ/ススムデゴザ'ル", false],
    ['そろそろいぐびょん。', "ソロソロ/イグビョ'ン", true],
    ['そろそろいぐびょん。', "ソロソロ/イグビヨ'ン", false],
    ['お引きを。', "オ'ヒキオ", true],
    ['お引きを。', "オ'ビキオ", false],
    ['今日は大人しく素人の家で七夕だ。', "キョ'オワ/オトナシク/シロウトノ/イエデ/タナバタダ", true],
    ['暗槓した方が槓しないより高い。', "アンカン'/シタ/ホ'オガ/カン'シナイヨリ/タカ'イ", true],
    ['暗槓した方が槓しないより高い。', "アンカン'/シタ/ホ'オガ/シナイヨリ/タカ'イ", false],
    /* 枠 556：片仮名の語（直し表で 喧嘩→ケンカ にした所・字の中のリーチ・ドラ）も見る */
    ['「金持ちケンカせず」と申します。', "カネモ_チケ'ンカ/セ'ズ、ト'/モオシマ'_ス", true],
    ['「金持ちケンカせず」と申します。', "カネモ_チゲ'ンカ/セ'ズ、ト'/モオシマ'_ス", false],
    ['ここでリーチだにゃ。', "ココデ/リ'イチダニャ", true],
    ['ここでリーチだにゃ。', "ココデ/リ'ッチダニャ", true],
    ['ここでリーチだにゃ。', "ココデ/リ'インダニャ", false],
    ['ドラを抱えるのだ。', "ド'ラオ/カカエ'ルノダ", true],
    ['ドラを抱えるのだ。', "ト'ラオ/カカエ'ルノダ", false],
    ['ウォーミングアップでござる。', "ウォ'ーミングアップデゴザ'ル", true],
    ['ホーラ率が下がるのでございます。', "ホオラ'リツガ/サガ'ル/ノデゴザイマ'_ス", true],
    ['ホーラ率が下がるのでございます。', "ホラ'リツガ/サガ'ル/ノデゴザイマ'_ス", true]
  ];
  let good = 0;
  cases.forEach(([t, k, want]) => { const r = judge(t, k, fixes); const pass = r.ok === want; if (pass) good++; console.log((pass ? 'よし ' : 'だめ ') + (want ? '通るはず ' : '落ちるはず') + ' ' + (r.ok ? '通った' : '落ちた（' + r.word + '／正しい ' + r.show + '）') + '  ' + t + ' ｜ ' + k); });
  console.log('作り値 ' + good + '/' + cases.length + ' が見込みどおり');
  return good === cases.length ? 0 : 1;
}

function main() {
  const a = process.argv.slice(2); const get = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (a.includes('--self')) process.exit(selfTest());
  const pats = []; a.forEach((x, i) => { if (x === '--kana' && a[i + 1]) pats.push(a[i + 1]); });
  if (!pats.length) { console.error('使い方: node tools/voice-yomi-gate.js --kana <tsv の型> [--fix voice-yomi-fix.json] [--out 出し先.tsv] | --self'); process.exit(2); }
  const files = Array.from(new Set(pats.flatMap(expand)));
  if (!files.length) { console.error('kana の tsv が見つからない: ' + pats.join(' ')); process.exit(2); }
  const fixes = loadFixes(get('--fix') || 'voice-yomi-fix.json');
  const rows = []; files.forEach(f => fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach(l => { if (l && l[0] !== '#') { const c = l.split('\t'); rows.push([c[0], c[1] || '', c.slice(2).join('\t')]); } }));
  const r = run(rows, fixes);
  /* 枠 555：--allow <名の一覧>。既知の残り（小さいャュョを大きく読む声・直し方が立たない物）だけを止めずに数える。新しい読み違いは今までどおり落とす */
  const allowF = get('--allow'); let allowed = 0;
  if (allowF && fs.existsSync(allowF)) { const A = new Set(fs.readFileSync(allowF, 'utf8').split(/\r?\n/).map(s => s.trim().replace(/[.](wav[.]wav|m4a)$/, '')).filter(s => s && s[0] !== '#')); const keep = r.diffs.filter(d => !A.has(String(d[0]).replace(/[.](wav[.]wav|m4a)$/, ''))); allowed = r.diffs.length - keep.length; r.diffs = keep; }
  if (allowed) console.log('既知の残り（--allow）で止めなかった ' + allowed + '本');
  const out = get('--out');
  if (out) { fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, '# 名\t字\t今のカナ\t正しいカナ\tどの語\t訳\n' + r.diffs.map(d => d.join('\t')).join('\n') + (r.diffs.length ? '\n' : '')); }
  console.log('読んだ ' + files.length + '本の tsv・' + r.total + '行／合う ' + r.ok + '／違い ' + r.diffs.length + '／カナ無し ' + r.empty + '／判じられない所を含む行 ' + r.withUnk);
  const byWord = {}; r.diffs.forEach(d => { byWord[d[4]] = (byWord[d[4]] || 0) + 1; });
  const top = (o, n) => Object.keys(o).sort((x, y) => o[y] - o[x]).slice(0, n).map(k => k + '×' + o[k]).join(' ');
  if (r.diffs.length) console.log('違いの多い語: ' + top(byWord, 30));
  const u = Object.keys(r.unk).length; if (u) console.log('判じられない語 ' + u + '種: ' + top(r.unk, 40));
  if (out) console.log('出した: ' + out);
  process.exit(r.diffs.length ? 1 : 0);
}

if (require.main === module) main();
module.exports = { build, judge, canon, run, loadFixes };
