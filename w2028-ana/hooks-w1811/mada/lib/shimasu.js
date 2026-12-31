'use strict';
// shimasu.js — 紙 2028（案 291・github.com/yiyang774/scriptorium の「道具を一度も呼ばずに『〜します』で終わる手番を止める」の形だけを写した。
//   元の台本は走らせていない・mac の道の埋め込みは写していない）。#172（stop-mada.js）の二つ目の見方として呼ばれる。
//   止めるのは次の二つが揃った時だけ：
//     1. その番（最後の人の頼みの後・Stop の断りの続きも同じ番）に道具を一度も呼んでいない。
//     2. 返しの終わりの文（引いた字・``` の塊・> の行・表の行・MARK: の行を除いた最後の文）が「〜します」「〜していきます」
//        「〜を始めます」「進めます」「見ます」などの、これから手を動かすと言うだけの形で終わる。
//   止めない形：待ちます・お待ちします・お願いします・ください・思います・あります・います・なります・できます・分かります（様子や頼みの字）／
//   問い（〜しますか・〜しましょうか）／「しません」「しないでおきます」（しないと言う字）。作法23 の「断片を受領、続きを待ちます」は止めない。
//   読むだけ。書く所は無い（数と記録は stop-mada.js が持つ）。
const KOREKARA_OWARI = /(?:[てで](?:み|いき|おき)|し|始め|進め|取りかかり|取り掛かり|直し|調べ|見|読み|書き|作り|走らせ|回し|押し|入れ|確かめ|探し|試し|続け|移り|掛かり|かかり|起こし|足し|外し|置き|渡し|当て|数え|比べ|拾い|開き|写し|上げ|行い|送り|片付け|まとめ)ます(?:ね|ので|。|！|!|\s|$)*$/;
const TOMENAI = /待ち|お願い|ください|下さい|失礼|存じ|伺い|ござい/;

function owariNoBun(text) {
  const t = String(text || '').replace(/```[\s\S]*?```/g, '\n');
  const gyou = t.split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('>') && !s.startsWith('|') && !/^MARK:/.test(s) && !/^(?:確かめ|出るはず)[:：]/.test(s));
  if (!gyou.length) return '';
  const last = gyou[gyou.length - 1].replace(/「[^」\n]*」|『[^』\n]*』|`[^`\n]*`/g, ' ').replace(/\*\*/g, '');
  const bun = last.split(/(?<=[。！？!?])/).map(s => s.trim()).filter(Boolean);
  return bun.length ? bun[bun.length - 1] : '';
}

// ban：ban.js の wakeru の一つ（{ tools, kaeshi, dougu }）。kaeshi：返しの字（last_assistant_message があればそれ）
function miru(ban, kaeshi) {
  if (!ban || (ban.dougu || (ban.tools || []).length)) return { tomeru: false, why: 'dougu-ari' };
  const bun = owariNoBun(kaeshi);
  if (!bun) return { tomeru: false, why: 'kara' };
  if (/[か？?]\s*[。]?$/.test(bun) || /しましょう|ませんか/.test(bun)) return { tomeru: false, why: 'toi' };
  const m = bun.match(KOREKARA_OWARI);
  if (!m) return { tomeru: false, why: 'katachi-chigau' };
  if (TOMENAI.test(bun)) return { tomeru: false, why: 'tanomi' };   // 待ちます・お願いします・失礼します（様子・頼みの字）
  return { tomeru: true, bun };
}

module.exports = { miru, owariNoBun };
