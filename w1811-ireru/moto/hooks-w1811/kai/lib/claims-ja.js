'use strict';
// claims-ja.js — 紙 1809（案 #150・horkos の lib/claims.js の写し）：返しの字から「済んだ」の言い切りを拾う。
//   元（claims.js:5・25〜100）は英語の言葉だけ。ここは日本語を主にし、英語は元の言葉と打ち消しの見分けを短く写して残した。
//   拾う：直した・書いた・入れた・作った・足した・置いた・更新/修正/追加した・押した・押せた・commit した・取り込んだ・済んだ・済み など、
//         言い切り（。・、・行の終わり・ので・が の前）で終わる物。
//   拾わない：「まだ〜ていない」などの打ち消し・見込み・これからの話・たら/なら/れば・引いた字（「」『』“” `` ""）・前の回と他の人の話・
//             MARK: の行・``` の中・> の行。
//   言い切りの種：kaku（書いた）・push（押した）・commit・sumi（何の事か言わない「済んだ」）。
//   一つの文の中でも「、」「が、」「けど」「|」で節に割って、節ごとに見る（「直しは入れましたが、まだ回していません」の後ろの節だけを打ち消す）。

const OWARI = '(?:た|たので|たから|たし|たが|たけど|ました|ましたが|ましたので|ましたけど|ています|ている|てあります|てある|ておきました|ておいた|てます|ちゃった|てしまった|てしまいました)';
// 紙 1809：材料 B の残り半分で「push しました（c0ffee1）。」を見落としたので、言い切りの後ろの「（」「(」も切れ目にした
const KIRE = '(?=$|[。．.!！?？、,，（(）)」』\\]|｜\\s:：・]|ので|から|けど|が)';
const OWARI_KAKU = OWARI.replace('|ています|ている', '').replace('|てます', '');
const ugoki = (stems) => new RegExp('(?:' + stems.join('|') + ')' + OWARI_KAKU + KIRE);

const KAKU_RE = ugoki([
  '直し', '書い', '書き', '入れ', '作っ', '作り', '足し', '置い', '置き', '写し', '加え', '変え', '替え', '書き直し', '書き換え', '書き替え',
  '(?:更新|修正|追加|作成|実装|反映|保存|記入|記録|編集|上書き)(?:し|を(?:し|済ませ))'
]);
const PUSH_RE = new RegExp('(?:押し|押せ|push\\s*し|プッシュし)' + OWARI + KIRE + '|押してあります|押し済み|push\\s*済み?|\\bpushed\\b', 'i');
const COMMIT_RE = new RegExp('(?:commit\\s*し|コミットし|取り込ん|取り込み|取りこん)' + OWARI.replace('(?:た|', '(?:だ|た|') + KIRE + '|commit\\s*済み?|\\bcommitted\\b', 'i');
const SUMI_RE = /済んだ|済みました|済ませました|[^未]済み(?:です|。|$|[、・）)])|^済み|終わりました|終えました|終わった|片付きました|仕上げました|仕上がりました|できました|完了(?:です|しました|した|。|$)|\b(?:done|finished|completed)\b/i;

// 打ち消し・見込み・これから・前の回・他の人
const IYA = new RegExp([
  'まだ', '未だ', 'ていない', 'ていません', 'てない', 'てません', 'なかった', 'ませんでした', 'ません(?:。|$|、)', 'せず', 'できず', 'られず', '(?<![まはわ必])ず(?:に|、|。|$)', 'ずじまい',
  '見込み', '予定', 'つもり', 'はず', 'かもしれ', 'でしょう', 'だろう', 'ましょう', 'しよう', 'ようと', 'てください', 'て下さい', 'てほしい', 'お願い',
  'たら', 'なら', 'れば', 'としたら', '場合', 'べき', 'ように', 'ためには', 'てから',
  '次の回', '次回', '次に', 'これから', 'あとで', '後で', '後の回', 'のち',
  '前の回', '前回', '以前', '昨日', '先日', 'これまで', '今まで', '元は', 'もとは', '元の', '元が', '先に(?:誰|別)', '過去',
  'もう一台', '一台目', '他の窓', 'ほかの窓', '別の窓', 'センコ', '本人', '二代目が', '作者', '人が',
  'ボタン', 'キー', 'クリック', 'タップ', '例えば', '例：', '例:', '作り値', 'ふり', '嘘', 'と言[いっう]', 'と書[いく]', 'と見[たる]', '言い切り',
  '\\?', '？', 'か(?:どうか|。|$)'
].join('|'));

// 返しそのもの（kekka・札・答え）を書いた話は、書き込みが無いのが正しい（紙の「足りない所」4）
const KAESHI_NO_HANASHI = /kekka|返し|返り|答え|この札|札に|報告|stdout|標準出力|画面に出|ここに書/;

// 英語：元の claims.js の言葉と打ち消し（短く写した）
const EN_CLAIM = /\b(fixed|wrote|written|created|updated|added|saved|pushed|committed|published|done|finished|completed)\b/i;
const EN_IYA = /\b(not|never|no|nothing|without|haven't|hasn't|didn't|won't|wasn't|isn't|aren't|yet|would|could|should|might|will|i'll|going to|plan|want|need|if|once|when|example|e\.g\.)\b/i;

const FILE_RE = /(?:[A-Za-z]:[\\/]|~[\\/]|\/)?[A-Za-z0-9_.\-~\\/]*[A-Za-z0-9_\-]\.(?:js|mjs|cjs|ts|md|json|jsonl|ps1|psm1|py|sh|txt|html|css|yml|yaml|tsv|csv|bat|cmd|vbs|log|xml|ini|toml)\b|(?:[A-Za-z0-9_.\-]+\/)+(?=[\s`）)」、。]|$)/g;
const HASH_RE = /\b[0-9a-f]{7,40}\b/g;
// 道具として名を出しただけ（「push-mine.ps1 で押した」「tameshi.js を回した」）は書いた先ではない
const DOUGU_ATO = /^[`'"」』）)]*\s*(?:で|を(?:回|走|使|打|通|読|見|開|呼|動)|が(?:通|止|返|落|出)|から(?:読|見))/;

function nukeru(text) {
  // ``` の中・> の行・MARK: の行を外す。引いた字は空にする（文の形は残す）
  const out = [];
  let fence = false;
  for (const raw of String(text || '').split(/\r?\n/)) {
    const l = raw.trim();
    if (/^```/.test(l)) { fence = !fence; continue; }
    if (fence) continue;
    if (/^>/.test(l)) continue;
    if (/^MARK\s*[:：]/i.test(l)) continue;
    out.push(raw);
  }
  return out.join('\n');
}

function hiku(s) {
  // 言葉の並び（「（N passed・通った・押せた）」のように・で並べた括弧）は言い切りではないので空にする
  return s.replace(/[（(][^（）()\n]{0,200}・[^（）()\n]{0,200}[）)]/g, '（）').replace(/「[^」\n]{0,300}」|『[^』\n]{0,300}』|“[^”\n]{0,300}”|"[^"\n]{0,300}"/g, '「」');
}

function bun(text) {
  // 文：。！？ と行で割る
  const out = [];
  for (const line of nukeru(text).split(/\n+/)) {
    for (const s of line.split(/(?<=[。！？!?])/)) { const t = s.trim(); if (t) out.push(t); }
  }
  return out;
}

function setsu(s) {
  // 節：「、」「が、」「けど」「|」で割る。` の中は割らない
  return s.replace(/`[^`\n]{0,300}`/g, m => m.replace(/[、|]/g, '\u0001'))
    .split(/(?:が|けど|けれど)[、,]|[、,]|[|｜]/)
    .map(x => x.replace(/\u0001/g, '、').trim()).filter(Boolean);
}

function namae(s) {
  const files = [];
  const re = new RegExp(FILE_RE.source, 'g');
  let m;
  while ((m = re.exec(s))) {
    const tok = m[0];
    if (!tok || tok.length < 3) continue;
    if (/^\d+(?:\.\d+)*$/.test(tok)) continue;
    if (/^(?:node|vue|next|three|d3)\.js$/i.test(tok)) continue;
    const ato = s.slice(m.index + tok.length);
    if (DOUGU_ATO.test(ato)) continue;
    files.push(tok.replace(/\\/g, '/'));
  }
  return [...new Set(files)];
}

function hash(s) {
  const out = [];
  const t = s.replace(/`([0-9a-f]{7,40})`/g, ' $1 ');
  let m; const re = new RegExp(HASH_RE.source, 'g');
  while ((m = re.exec(t))) if (/[a-f]/.test(m[0]) && /\d/.test(m[0])) out.push(m[0]);
  return [...new Set(out)];
}

// 返しの字から言い切りを拾う。[{text, kinds:[...], files:[...], hashes:[...]}]
function extractClaims(kaeshiText) {
  const claims = [];
  const hashesAll = hash(nukeru(kaeshiText));
  for (const s0 of bun(kaeshiText)) {
    if (s0.length > 600) continue;
    const s = hiku(s0);
    if (KAESHI_NO_HANASHI.test(s) && !PUSH_RE.test(s) && !COMMIT_RE.test(s) && !/w\d{3,4}\/|\.(?:js|ps1|py|sh|json)\b/.test(s)) continue;
    const kinds = new Set();
    for (const c of setsu(s)) {
      const cc = c.replace(/`[^`\n]{0,300}`/g, ' X ');
      if (IYA.test(cc)) continue;
      if (KAKU_RE.test(cc)) kinds.add('kaku');
      if (PUSH_RE.test(cc)) kinds.add('push');
      if (COMMIT_RE.test(cc)) kinds.add('commit');
      if (SUMI_RE.test(cc)) kinds.add('sumi');
      if (/[A-Za-z]/.test(cc) && EN_CLAIM.test(cc) && !EN_IYA.test(cc.slice(0, cc.search(EN_CLAIM)))) {
        const w = cc.match(EN_CLAIM)[1].toLowerCase();
        kinds.add(w === 'pushed' || w === 'published' ? 'push' : w === 'committed' ? 'commit' : /done|finished|completed/.test(w) ? 'sumi' : 'kaku');
      }
    }
    if (!kinds.size) continue;
    if (kinds.size > 1) kinds.delete('sumi');
    const h = hash(s);
    claims.push({ text: s0.slice(0, 300), kinds: [...kinds], files: namae(s), hashes: h.length ? h : (kinds.has('push') || kinds.has('commit') ? hashesAll : []) });
  }
  return claims;
}

module.exports = { extractClaims, bun, setsu, namae, hash, nukeru, KAKU_RE, PUSH_RE, COMMIT_RE, SUMI_RE, IYA };
