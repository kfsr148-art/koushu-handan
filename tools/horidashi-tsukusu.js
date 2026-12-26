// 枠 997・998（2026-12-23・本人の決め）：掘り出しの「尽きるまで掘り続ける」切り替え（HD_TSUKUSU=1）。horidashi.js から呼ばれる。
//   切り替えを切った時（HD_TSUKUSU が無い）はここを通らない＝今までの 1 回の掘り方のまま。
//   一、1 回 8 件・一か所 3 件・21 日（DAYS）の縛りを外し、掘り先の帳の「deep」の掘り先を、2 頁目より後ろ・古い物へ遡って掘る。
//       掘り先ごとの「尽きた」：頁が空・次の頁が無い・API の底（日付の底・頁の天井）・前に掘り尽くした所まで来て新しい物が出なくなった。全部尽きたら終わり。
//   二、雲の走りは 10 分で切れる。HD_BUDGET_SEC（既定 420 秒）で自分から手を止め、そこまでを残す。次の脚（同じ押しの次の脚か次の押し）は hori/state.json の続きから掘る。
//       一頁ごとに置き場へ書き足し、state も一頁ごとに書き替える（途中で落ちても貯めた物を失わない）。
//   三、回数の制限に当たったら、制限が解ける刻まで待ってから続ける（走りの残りで足りない時は、その掘り先だけ次の脚へ回す）。くぐる取り方はしない。
//   四、止めの合図：reports/horidashi/hori/stop.json（at が今の掘りの始まりより後）。一頁ごとに見る。雲では 30 秒ごとに origin/main も見る。
//   五、置き場：reports/horidashi/okiba/items-NNNN.jsonl（雲だけが書き足す・500 件で次のファイル）。同じ URL は二度入れない（置き場・前の回の拾い・棚の写し shelf-seen.json を見る）。
//       仕分けの一段目（枠 998）：重なり（同じ倉・同じ題）と Windows で動かない物は「外した」に訳を付けて残す（消さない）。二段目の点は窓の Claude（horidashi-okiba.js ten）。
//       置き場を reports/horidashi/ のすぐ下に置かないのは、okiba.js sync がすぐ下の <刻>.json の拾いを全部棚へ立てるから（1000 件を棚へ立てないため）。
//   六、知らせは掘り終わった時に一度だけ（全部で何件・どこで尽きたか）。
//   作り値：HD_FAKE の掘り先 id に { gen, per, ... } を置くと作り物の頁を返す（本物を叩かない）。
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), cp = require('child_process');

const SHARD = 500;
// 枠 998 の直し（裏取り 4 回目）：HN の url の無い物（Ask HN など）は news.ycombinator.com/item?id=<番号> だけが物の印なので、その時だけ ?id= を残す（ほかの道の削り方は前のまま）
const HN_ITEM = /^(?:https?:\/\/)?(?:www\.)?news\.ycombinator\.com\/item\?(?:[^#]*&)?id=([0-9]+)/i;
const normUrl = u => { const s = String(u || '').trim().replace(/^git\+/, '').replace(/\.git$/, ''), hn = HN_ITEM.exec(s); if (hn) { return 'news.ycombinator.com/item?id=' + hn[1]; } return s.replace(/[#?].*$/, '').replace(/\/+$/, '').replace(/^https?:\/\/(www\.)?/i, '').toLowerCase(); };
const idOf = u => crypto.createHash('sha1').update(normUrl(u)).digest('hex').slice(0, 12);
const repoOf = u => ((/^github\.com\/([^/]+\/[^/]+)/.exec(normUrl(u)) || [])[1] || '');
const titleKey = t => { const k = String(t || '').replace(/^(Show|Ask|Tell) HN:\s*/i, '').replace(/^[^：:\s]*\/[^：:\s]*[：:]/, '').replace(/[\s\p{P}]+/gu, '').toLowerCase(); return k.length >= 12 ? k.slice(0, 40) : ''; };
// Windows で動かない物（枠 998 の一段目）。中身の字にこれがあれば外して訳を残す
const NOWIN = [['Mac だけ', /\b(macos[- ]only|mac[- ]only|for macos|macos app|mac app|menu ?bar app|apple silicon only|requires macos|applescript|raycast extension)\b|mac専用|macアプリ|macのみ/i],
  ['iPhone・iPad だけ', /\b(ios app|iphone app|ipad app|swiftui app|for ios)\b/i],
  ['Linux だけ', /\b(linux[- ]only|requires linux|systemd unit|wayland only)\b|linuxのみ/i]];

// 一言を語に分け、日本語・英語の同じ意味の言葉を足す（枠 997）
const SYN = [['トークン', 'token', 'tokens'], ['検証', '確かめ', '裏取り', 'verify', 'verification', 'validate'], ['使用量', '使う量', 'usage', 'consumption'], ['節約', '削減', 'save', 'saving', 'reduce'],
  ['圧縮', 'compress', 'compaction', 'compact'], ['止まり', '止まる', '固まる', 'hang', 'stuck', 'freeze'], ['遅い', '遅れ', 'slow', 'latency'], ['速く', '高速', 'fast', 'faster', 'speed'],
  ['並列', 'parallel', 'concurrent'], ['通知', '知らせ', 'notification', 'notify', 'alert'], ['監視', '見張り', 'monitor', 'watch'], ['調査', '調べ', 'research'], ['テスト', '検査', 'test', 'testing'],
  ['エラー', '落ち', 'error', 'crash'], ['記憶', 'メモリ', 'memory'], ['フック', 'hook', 'hooks'], ['スキル', 'skill', 'skills'], ['エージェント', '下請け', 'agent', 'agents', 'subagent'],
  ['キャッシュ', 'cache', 'caching'], ['画面', '見た目', 'screenshot', 'visual'], ['音声', '声', 'voice', 'speech', 'tts'], ['麻雀', 'mahjong'], ['文脈', 'コンテキスト', 'context']];
// 枠 1095：一言の中のよく出る英語の語と、2 字以下の英字だけの語は、当たりの語にも探し言葉にも使わない。
//   has() は英語の語の頭だけを見るので、「mahjong dashboard my」の my が myself・mysql・my-… の全部に当たり、12-25 08:21 の掘りの 32,286 件のうち 18,077 件（56%）が my だけで入った。
//   全部の語が外れる一言（「AI」だけ等）は、本人が打った字なので外さずに使う
const STOP_EN = new Set(['a', 'an', 'the', 'my', 'me', 'mine', 'i', 'you', 'your', 'we', 'our', 'us', 'it', 'its', 'he', 'she', 'they', 'them', 'their', 'is', 'am', 'are', 'was', 'were', 'be', 'been',
  'to', 'of', 'in', 'on', 'at', 'for', 'and', 'or', 'but', 'with', 'by', 'from', 'as', 'this', 'that', 'these', 'those', 'what', 'how', 'why', 'when', 'where', 'who', 'which',
  'can', 'do', 'does', 'did', 'not', 'no', 'so', 'if', 'up', 'out', 'get', 'got', 'use', 'using', 'vs', 'about', 'into', 'over', 'all', 'any', 'some', 'new', 'just', 'than', 'then', 'there', 'here', 'via']);
const weakPiece = x => /^[A-Za-z]+$/.test(x) && (x.length < 3 || STOP_EN.has(x.toLowerCase()));
function expandWord(word, troubles) {
  const w = String(word || '').trim(); if (!w) { return { pieces: [], terms: [], query: [] }; }
  let pieces = [];
  w.split(/[\s\u3000、,・／/]+/).filter(Boolean).forEach(p => (p.match(/[A-Za-z0-9_.+-]+|[^A-Za-z0-9_.+\-\s]+/g) || []).forEach(x => { if (pieces.indexOf(x) < 0) { pieces.push(x); } }));
  const strong = pieces.filter(x => !weakPiece(x)); if (strong.length) { pieces = strong; }
  const terms = pieces.slice(), query = pieces.slice();
  const jaHit = (g, p) => g.some(x => x === p || (/[^\x00-\x7f]/.test(x) && (x.indexOf(p) >= 0 || p.indexOf(x) >= 0)));
  pieces.forEach(p => {
    const lp = p.toLowerCase(), ja = /[^\x00-\x7f]/.test(p);
    SYN.filter(g => ja ? jaHit(g, p) : g.some(x => x.toLowerCase() === lp)).forEach(g => g.forEach(x => { if (terms.indexOf(x) < 0) { terms.push(x); } }));
    const t = (troubles || []).find(x => x.key === p); if (t) { t.words.forEach(x => { if (terms.indexOf(x) < 0) { terms.push(x); } }); }
    if (ja) { SYN.filter(gg => jaHit(gg, p)).forEach(g => { const en = g.find(x => /^[a-z]/i.test(x)); if (en && query.indexOf(en) < 0) { query.push(en); } }); }   /* 「トークン節約」のように続けて打った字は、当たった組ごとに英語を一つずつ探し言葉へ */
  });
  return { pieces: pieces, terms: terms, query: query.slice(0, 4) };
}

function readJson(f, d) { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return d; } }
function writeAtomic(f, s) { fs.mkdirSync(path.dirname(f), { recursive: true }); const t = f + '.tmp' + process.pid; fs.writeFileSync(t, s); fs.renameSync(t, f); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ymd = d => new Date(d).toISOString().slice(0, 10);

// 枠 999：仕分けの一段目を一つの関数に（掘り出しの run と YouTube の置き場 tools/yt-okiba.js が同じ物を使う・中身は枠 998 のまま）。
//   have＝置き場に前からある物（外した物は重なりの元に数えない）。返す関数 (物 {id, url, title}, 小文字の題＋本文) → 外す訳（空なら通す）。通した物は次の重なりの元に足す
function makeIchi(have) {
  const repos = new Map(), titles = new Map();
  have.forEach(x => { if (x.ichi && x.ichi.drop) { return; } const r = repoOf(x.url); if (r && !repos.has(r)) { repos.set(r, x.id); } const k = titleKey(x.title); if (k && !titles.has(k)) { titles.set(k, x.id); } });
  return (it, hay) => {
    const rp = repoOf(it.url), tk = titleKey(it.title);
    let drop = '';
    const nw = NOWIN.find(n => n[1].test(hay)); if (nw) { drop = 'Windows で動かない：' + nw[0]; }
    if (!drop && rp && repos.has(rp)) { drop = '重なり：同じ倉（' + rp + '）が先に入っている（' + repos.get(rp) + '）'; }
    if (!drop && tk && titles.has(tk)) { drop = '重なり：同じ題が先に入っている（' + titles.get(tk) + '）'; }
    if (!drop) { if (rp) { repos.set(rp, it.id); } if (tk) { titles.set(tk, it.id); } }
    return drop;
  };
}
// 置き場の読み（雲・窓の両方が使う）
function okibaFiles(dir) { if (!fs.existsSync(dir)) { return []; } return fs.readdirSync(dir).filter(f => /^items-[0-9]{4}\.jsonl$/.test(f)).sort(); }
function okibaItems(dir) { const out = []; okibaFiles(dir).forEach(f => fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach(l => { if (l.trim()) { try { out.push(JSON.parse(l)); } catch (e) { } } })); return out; }
function appendItems(dir, rows) {
  if (!rows.length) { return; }
  fs.mkdirSync(dir, { recursive: true });
  const files = okibaFiles(dir); let cur = files.length ? files[files.length - 1] : 'items-0001.jsonl';
  let n = files.length ? fs.readFileSync(path.join(dir, cur), 'utf8').split('\n').filter(l => l.trim()).length : 0;
  rows.forEach(r => {
    if (n >= SHARD) { cur = 'items-' + String(Number(cur.slice(6, 10)) + 1).padStart(4, '0') + '.jsonl'; n = 0; }
    fs.appendFileSync(path.join(dir, cur), JSON.stringify(r) + '\n'); n++;
  });
}

// 掘り先の形ごとの「一頁の取り方」と「次の頁」。返り：{ items, next（次の頁の印・null なら尽きた）, why（尽きた訳） }
// 枠 1095：札の読み。qiita は tags＝[{name}]、dev.to は tags＝"a, b" の字で tag_list＝["a","b"]（字に .map が無く d-devto が毎回落ちた）。並び・字・どちらも無い、のどれでも語の並びにする
function tagWords(a) {
  const pick = v => Array.isArray(v) ? v.map(t => (t && typeof t === 'object') ? t.name : t) : (typeof v === 'string' ? v.split(/[,\s]+/) : []);
  const out = pick(a.tag_list).concat(pick(a.tags)).map(t => String(t == null ? '' : t).trim()).filter(Boolean);
  return out.filter((t, i) => out.indexOf(t) === i);
}
function buildUrl(s, cur, q) { return s.url.replace(/\{q\}/g, () => encodeURIComponent(q)).replace(/\{page\}/g, () => String(cur.page || 1)).replace(/\{from\}/g, () => String(cur.from || 0)).replace(/\{after\}/g, () => encodeURIComponent(cur.after || '')).replace(/\{before\}/g, () => String(cur.before || 9999999999)); }
async function pageOf(s, cur, q, get, feedItems) {
  if (s.kind === 'gh-search-deep') {
    // 作った日の窓（to から span 日さかのぼる）ごとに、最大 10 頁（search の 1000 件の天井）。1000 件を超える窓は半分に割って取り直す
    const span = cur.span || s.span || 30, to = cur.to || ymd(Date.now() + 86400000), from = ymd(new Date(to).getTime() - span * 86400000), page = cur.page || 1;
    const url = s.url.replace(/\{q\}/g, () => encodeURIComponent(q).replace(/%20/g, '+')).replace(/\{created\}/g, () => from + '..' + ymd(new Date(to).getTime() - 86400000)).replace(/\{page\}/g, () => String(page));
    const j = await get(url, true), items = (j.items || []).map(r => ({ title: r.full_name + '：' + (r.description || ''), url: r.html_url, at: new Date(r.created_at || r.pushed_at).getTime(), text: (r.description || '') + ' ' + (r.topics || []).join(' '), stars: r.stargazers_count || 0 }));
    if (page === 1 && (j.total_count || 0) > 1000 && span > 1) { return { items: [], next: { to: to, span: Math.ceil(span / 2), page: 1 }, again: true }; }
    if (items.length >= 100 && page < 10) { return { items: items, next: { to: to, span: span, page: page + 1 } }; }
    if (from <= (s.floor || '2023-03-01')) { return { items: items, next: null, why: '底の日付（' + (s.floor || '2023-03-01') + '）まで来た' }; }
    return { items: items, next: { to: from, span: s.span || 30, page: 1 } };
  }
  if (s.kind === 'hn-deep') {
    const j = await get(buildUrl(s, cur, q), true), hits = j.hits || [];
    const items = hits.map(x => ({ title: x.title || x.story_title || '', url: x.url || ('https://news.ycombinator.com/item?id=' + x.objectID), at: (x.created_at_i || 0) * 1000, text: String(x.story_text || '').slice(0, 600), points: x.points || 0 }));
    if (!hits.length) { return { items: [], next: null, why: '頁が空（一番古い所まで来た）' }; }
    return { items: items, next: { before: Math.min.apply(null, hits.map(x => x.created_at_i || 0)) } };
  }
  if (s.kind === 'reddit-deep') {
    const d = (await get(buildUrl(s, cur, q), true)).data || {}, items = (d.children || []).map(c => c.data).map(x => ({ title: x.title, url: 'https://www.reddit.com' + x.permalink, at: x.created_utc * 1000, text: String(x.selftext || '').slice(0, 600), points: x.score || 0 }));
    return d.after ? { items: items, next: { after: d.after } } : { items: items, next: null, why: '次の頁が無い（reddit の一覧の天井は約 1000 件）' };
  }
  if (s.kind === 'zenn-api') {
    const j = await get(buildUrl(s, cur, q), true), items = (j.articles || []).map(a => ({ title: a.title, url: 'https://zenn.dev' + a.path, at: new Date(a.published_at).getTime(), text: 'claude ' + (a.topics || []).map(t => t.name || t).join(' '), points: a.liked_count || 0 }));
    return j.next_page ? { items: items, next: { page: j.next_page } } : { items: items, next: null, why: '次の頁が無い' };
  }
  if (s.kind === 'qiita-api' || s.kind === 'devto-api') {
    const arr = await get(buildUrl(s, cur, q), true), page = cur.page || 1;
    const items = (arr || []).map(a => ({ title: a.title, url: a.url, at: new Date(a.created_at || a.published_at).getTime(), text: String(a.description || '') + ' ' + tagWords(a).join(' '), points: a.likes_count || a.positive_reactions_count || 0 }));
    if (!items.length) { return { items: [], next: null, why: '頁が空' }; }
    if (s.maxPage && page >= s.maxPage) { return { items: items, next: null, why: 'API の頁の天井（' + s.maxPage + ' 頁）' }; }
    return { items: items, next: { page: page + 1 } };
  }
  if (s.kind === 'npm-deep') {
    const j = await get(buildUrl(s, cur, q), true), objs = j.objects || [], from = cur.from || 0;
    const items = objs.map(o => o.package).map(p => ({ title: p.name + '：' + (p.description || ''), url: (p.links && (p.links.repository || p.links.npm)) || ('https://www.npmjs.com/package/' + p.name), at: new Date(p.date).getTime(), text: (p.description || '') + ' ' + (p.keywords || []).join(' ') }));
    if (!objs.length || from + objs.length >= (j.total || 0)) { return { items: items, next: null, why: '全部の頁を見た（' + (j.total || 0) + ' 件）' }; }
    return { items: items, next: { from: from + objs.length } };
  }
  if (s.kind === 'gh-releases-deep') {
    const arr = await get(buildUrl(s, cur, q), true), page = cur.page || 1;
    const items = (arr || []).map(r => ({ title: (r.name || r.tag_name || ''), url: r.html_url, at: new Date(r.published_at || r.created_at).getTime(), text: String(r.body || '').slice(0, 4000) }));
    return items.length ? { items: items, next: { page: page + 1 } } : { items: [], next: null, why: '頁が空（一番古い版まで来た）' };
  }
  if (s.kind === 'rss-once') { return { items: feedItems(await get(buildUrl(s, cur, q), false)), next: null, why: 'RSS は新しい物だけ（遡れない）' }; }
  throw new Error('形が分からない：' + s.kind);
}
// 作り値の頁：{ gen: 全部の数, per: 一頁の数, start, step, failPage, limitPage, limitWaitMs, mac, dup, prefix }（本物を叩かない）
function fakePage(f, cur) {
  const page = cur.page || 1, per = f.per || 100, gen = f.gen || 0, start = f.start || Date.UTC(2026, 11, 22), step = f.step || 3600000;
  if (f.failPage === page && !cur.failed) { throw new Error('作り物の落ち'); }
  if (f.limitPage === page && !cur.limited) { const e = new Error('HTTP 429'); e.status = 429; e.waitMs = f.limitWaitMs || 1500; throw e; }
  const items = [], px = f.prefix || 'x';
  for (let i = (page - 1) * per; i < Math.min(gen, page * per); i++) {
    let title = 'claude agent tool ' + px + '-' + i, url = 'https://github.com/fake/' + px + '-' + i, text = 'claude token usage tool ' + px + '-' + i;
    if (f.mac && i % f.mac === 0) { title += ' (macOS only menu bar app)'; text += ' macos-only'; }
    if (f.dup && i % f.dup === 1 && i > 0) { url = 'https://github.com/fake/' + px + '-' + (i - 1) + '/releases/tag/v1'; }
    items.push({ title: title, url: url, at: start - i * step, text: text });
  }
  // 枠 998 の直し：hnNoUrl＝1 頁目に HN の url の無い物（Ask HN など・url は item?id=<番号>）をその数だけ足す
  if (f.hnNoUrl && page === 1) { for (let j = 0; j < f.hnNoUrl; j++) { items.push({ title: 'Ask HN: claude agent tool question ' + px + '-ask-' + j, url: 'https://news.ycombinator.com/item?id=' + (40000000 + j), at: start - j * step, text: 'claude token usage ask ' + px + '-' + j }); } }
  const next = page * per < gen ? { page: page + 1 } : null;
  return { items: items, next: next, why: next ? '' : '頁が空（作り物の全部 ' + gen + ' 件）' };
}

function hostOf(u) { return (/^https?:\/\/([^/]+)/.exec(u) || [])[1] || ''; }
// 枠 1095：掘り先の終わり方を分けて数える。tsukita＝尽きた／kireta＝途中で切れた（回数の制限）／kotowari＝断られた（401・403）／torenai＝取れない（落ちが 3 回）／kieta＝帳から消えた。
//   end の無い前の state（枠 1095 より前）の物は why の字から読む
const END_NAME = { tsukita: '尽きた', kireta: '途中で切れた', kotowari: '断られた', torenai: '取れない', kieta: '帳から消えた' };
function endOf(K) {
  if (K.end && END_NAME[K.end]) { return K.end; }
  const w = String(K.why || '');
  if (/回数の制限/.test(w)) { return 'kireta'; }
  if (/HTTP 40[13]|断られた/.test(w)) { return 'kotowari'; }
  if (/^取れない/.test(w)) { return 'torenai'; }
  if (/帳から消えた/.test(w)) { return 'kieta'; }
  return 'tsukita';
}
function endCounts(keys) {
  const c = { n: 0, tsukita: 0, kireta: 0, kotowari: 0, torenai: 0, kieta: 0 };
  Object.keys(keys || {}).forEach(k => { if (!keys[k].done) { return; } c.n++; c[endOf(keys[k])]++; });
  c.all = c.n > 0 && c.tsukita === c.n;
  return c;
}
function endLine(c) { return '掘り先 ' + c.n + ' のうち' + ['tsukita', 'kireta', 'kotowari', 'torenai', 'kieta'].filter(e => c[e]).map(e => END_NAME[e] + ' ' + c[e]).join('・'); }
function endShort(c) { return '尽きた ' + c.tsukita + '/' + c.n + ['kireta', 'kotowari', 'torenai', 'kieta'].filter(e => c[e]).map(e => '・' + END_NAME[e] + ' ' + c[e]).join(''); }

async function run(h) {
  const t0 = Date.now(), BUDGET = Number(process.env.HD_BUDGET_SEC || 420) * 1000, MAXPAGES = Number(process.env.HD_MAX_PAGES || 0), CRASH = Number(process.env.HD_FAKE_CRASH_AFTER || 0), CRASH_MID = Number(process.env.HD_FAKE_CRASH_MID || 0);
  const DEADLINE = t0 + BUDGET - 15000, FETCH_MS = Number(process.env.HD_FETCH_MS || 20000), legSkip = new Set();   // 手止めの刻と、取り一回の最悪の長さ（get の 20 秒）
  const BASE = process.env.HD_HORI_DIR || h.OUT, HORI = path.join(BASE, 'hori'), OKI = path.join(BASE, 'okiba'), SF = path.join(HORI, 'state.json');
  const sources = h.allSources.filter(s => s.deep && !s.off);
  const W = expandWord(h.WORD, h.TROUBLES);
  // 今の掘り：前の掘りが終わっていなければ続きから、終わっていれば新しく始める（前に掘り尽くした所は covered に残る）
  let st = readJson(SF, null);
  // 同じ押しの 2 脚目より後で、この押しの掘りがもう終わっていれば何もしない（新しい掘りを勝手に始めない）
  const PRESS = String(process.env.HD_PRESS || ''), LEG = Number(process.env.HD_LEG || 1), LEGS = Number(process.env.HD_LEGS || 0);
  //   枠 997 の直し：脚の順は決まっていない（脚 1 が脚 2 より後に回る事がある）。脚の番号でなく、この押しで掘ったか（st.press）で見る
  if (st && st.done && PRESS && st.press === PRESS) { console.log('尽きるまで掘る：この押しの掘りは済んでいる（' + st.why + '）・この脚（' + LEG + '）は何もしない'); return; }
  if (!st || st.done) {
    const covered = st ? st.covered || {} : {};
    st = { v: 1, runId: new Date().toISOString(), startedAt: new Date().toISOString(), word: h.WORD, terms: W.terms, query: W.query, legs: 0, done: false, notified: false, total: 0, newThisRun: 0, droppedThisRun: 0, covered: covered, keys: {} };
    // 一言がある時は、探せる掘り先の探し言葉を「qw（無ければ q）＋一言の語」にする。同じ形・同じ URL・同じ探し言葉になった物は一つにまとめる（同じ中身を二度掘らない）
    const same = new Set();
    sources.forEach(s => { const qs = s.url.indexOf('{q}') >= 0 ? (W.query.length ? W.query.map(t => ((s.qw != null ? s.qw : s.q || '') + ' ' + t).trim()) : [s.q || '']) : ['']; qs.forEach(q => { const sig = s.kind + '|' + s.url + '|' + q; if (same.has(sig)) { return; } same.add(sig); st.keys[s.id + '|' + q] = { src: s.id, q: q, cur: {}, pages: 0, got: 0, neu: 0, dropped: 0, done: false, why: '', fails: 0, top: 0 }; }); });
  } else if (h.WORD !== st.word) { console.log('前の掘り（一言「' + st.word + '」）が終わっていないので、その続きを掘る（今の一言「' + h.WORD + '」は次の掘りで使う）'); }
  st.legs++; st.legAt = new Date().toISOString(); st.press = PRESS || st.press || '';
  st.pressLegs = st.pressPress === PRESS ? (st.pressLegs || 0) + 1 : 1; st.pressPress = PRESS;   /* この押しで回った脚の数（順に関わらず数える） */
  const save = () => { st.updatedAt = new Date().toISOString(); if (!h.DRY) { writeAtomic(SF, JSON.stringify(st, null, 1)); } };
  save();
  // 二重に入れない：置き場・前の回の拾い・棚の写し
  const have = okibaItems(OKI), seen = new Set(have.map(x => normUrl(x.url)));
  h.hist.forEach(r => (r.picks || []).forEach(p => seen.add(normUrl(p.url))));
  const shelfIds = new Set((readJson(path.join(OKI, 'shelf-seen.json'), {}).ids || []));   /* 枠 997 の直し：棚の写しは URL でなく idOf の hash だけ（公開の所に棚の字を出さない） */
  const ichiOf = makeIchi(have);   /* 枠 999：一段目は makeIchi 一つ（YouTube の置き場 tools/yt-okiba.js も同じ物を使う） */
  st.total = have.length;
  // 止めの合図
  let lastStopLook = 0, stopped = '';
  const stopAt = () => {
    let raw = readJson(process.env.HD_STOP_FILE || path.join(HORI, 'stop.json'), null);
    if (!(raw && raw.at > st.startedAt) && process.env.GITHUB_ACTIONS && !h.FAKE && Date.now() - lastStopLook > 30000) {
      lastStopLook = Date.now();
      try { cp.execFileSync('git', ['fetch', '-q', 'origin', 'main'], { cwd: h.ROOT, timeout: 20000, stdio: 'ignore' }); raw = JSON.parse(cp.execFileSync('git', ['show', 'origin/main:' + path.relative(h.ROOT, path.join(HORI, 'stop.json')).replace(/\\/g, '/')], { cwd: h.ROOT, encoding: 'utf8', timeout: 10000, stdio: ['ignore', 'pipe', 'ignore'] })); } catch (e) { raw = null; }
    }
    return raw && raw.at && raw.at > st.startedAt ? raw.at : '';
  };
  const lastCall = {};
  let pagesThisLeg = 0;
  const live = () => Object.keys(st.keys).filter(k => !st.keys[k].done);
  while (live().length) {
    const sa = stopAt(); if (sa) { stopped = sa; break; }
    // 枠 997 の直し：手止めの刻（DEADLINE）を越えない。取り一回は最悪 FETCH_MS（get の 20 秒）かかるので、取りを始める前と眠る前に「眠り＋取り」が手止めの刻に収まるかを見る
    if (Date.now() + FETCH_MS > DEADLINE) { break; }
    if (MAXPAGES && pagesThisLeg >= MAXPAGES) { break; }
    // 待ちの明けていない掘り先・この脚では回さない掘り先は飛ばす。全部待ちなら、「眠り＋取り」が手止めの刻に収まる時だけ一番早い物まで待つ
    const ready = live().filter(k => !(st.keys[k].waitUntil > Date.now()) && !legSkip.has(k));
    if (!ready.length) {
      const waits = live().filter(k => !legSkip.has(k)).map(k => st.keys[k].waitUntil || 0);
      if (!waits.length) { break; }
      const soon = Math.min.apply(null, waits);
      if (soon + 300 + FETCH_MS <= DEADLINE) { await sleep(Math.max(0, soon - Date.now()) + 300); continue; }
      break;
    }
    ready.sort((a, b) => st.keys[a].pages - st.keys[b].pages);   // 頁の少ない掘り先から（偏らずに遡る）
    const key = ready[0], K = st.keys[key], s = sources.find(x => x.id === K.src);
    if (!s) { K.done = true; K.end = 'kieta'; K.why = '帳から消えた'; save(); continue; }
    const host = s.kind === 'gh-search-deep' ? 'gh-search' : hostOf(s.url), gap = s.gapMs || (host === 'gh-search' ? 2200 : 700);
    const gapLeft = (h.FAKE && !process.env.HD_FAKE_GAP) || !lastCall[host] ? 0 : Math.max(0, gap - (Date.now() - lastCall[host]));
    if (Date.now() + gapLeft + FETCH_MS > DEADLINE) { legSkip.add(key); K.lastErr = '間あけ ' + Math.round(gapLeft / 1000) + ' 秒＋取りが手止めの刻を越えるので次の脚へ回した'; save(); continue; }   /* 枠 997 の直し：qiita の 60 秒の間あけで 8 分の段を越えない */
    if (gapLeft) { await sleep(gapLeft); }
    lastCall[host] = Date.now();
    let pg;
    try {
      pg = h.FAKE ? (h.FAKE[s.id] ? fakePage(h.FAKE[s.id], K.cur) : { items: [], next: null, why: '作り値に無い' }) : await pageOf(s, K.cur, K.q, h.get, h.feedItems);
    } catch (e) {
      const status = e.status || Number((/HTTP ([0-9]+)/.exec(String(e.message)) || [])[1] || 0);
      if (status === 429 || (status === 403 && (e.waitMs || e.resetAt))) {   // 回数の制限：解ける刻まで待つ（くぐらない）。解ける刻の無い 403 は断り（落ちに数える）
        const wait = e.waitMs || (e.resetAt ? e.resetAt - Date.now() : 60000);
        K.waitUntil = Date.now() + Math.max(1000, wait); K.limits = (K.limits || 0) + 1; K.lastErr = '回数の制限（HTTP ' + status + '）・' + Math.round(wait / 1000) + ' 秒待つ';
        if (h.FAKE) { K.cur.limited = true; }
        if (K.limits >= 20) { K.done = true; K.end = 'kireta'; K.why = '途中で切れた：回数の制限が 20 回続いた（尽きていない・次の掘りでまた試す）'; }
        save(); continue;
      }
      K.fails++; K.lastErr = String(e.message || e).slice(0, 80); if (h.FAKE) { K.cur.failed = true; }
      // 枠 1095：解ける刻の無い 401・403 は断り。同じ掘りの中で取り直しても通らないので一度で「断られた」にする（前は 3 回取り直して「取れない」と数えた・reddit）
      if (status === 401 || status === 403) { K.done = true; K.end = 'kotowari'; K.why = '断られた（HTTP ' + status + '・取り直さない・次の掘りでまた試す）'; }
      else if (K.fails >= 3) { K.done = true; K.end = 'torenai'; K.why = '取れない（' + K.lastErr + '・3 回落ちた）'; }
      save(); continue;
    }
    if (pg.again) { K.cur = pg.next; save(); continue; }
    pagesThisLeg++; K.pages++; K.got += pg.items.length;
    const rows = []; let minAt = Infinity;
    pg.items.filter(it => it.title && it.url).forEach(it => {
      if (it.at) { minAt = Math.min(minAt, it.at); K.top = Math.max(K.top || 0, it.at); }
      const nu = normUrl(it.url); if (seen.has(nu) || shelfIds.has(idOf(it.url))) { if (shelfIds.has(idOf(it.url))) { K.onShelf = (K.onShelf || 0) + 1; } return; }
      const hay = (it.title + ' ' + (it.text || '')).toLowerCase();
      if (s.must && !h.MUST.some(w => h.has(hay, w))) { return; }
      if (W.terms.length && !W.terms.some(w => h.has(hay, w))) { return; }
      seen.add(nu);
      const m = h.match(it), id = idOf(it.url);
      const drop = ichiOf({ id: id, url: it.url, title: it.title }, hay);
      rows.push({ id: id, url: it.url, title: String(it.title).slice(0, 160), src: s.id, srcName: s.name, at: it.at ? new Date(it.at).toISOString() : '', foundAt: new Date().toISOString(), runId: st.runId, q: K.q, text: String(it.text || '').slice(0, 300), stars: it.stars || it.points || 0,
        hint: m ? { trouble: m.trouble.key, line: m.trouble.line + '（' + m.words.join('・') + '）', score: Math.round(m.score * 10) / 10 } : null,
        ichi: drop ? { drop: drop } : { ok: true }, ni: null });
    });
    if (!h.DRY) { appendItems(path.join(OKI), rows); }
    if (h.FAKE && CRASH_MID && pagesThisLeg >= CRASH_MID) { console.error('作り物の落ち（' + pagesThisLeg + ' 頁目の物を書き足した後・state を保つ前に手を離す）'); process.exit(4); }   /* 枠 998 の直し：書き足しと state の間の落ち（作り値だけ） */
    const nd = rows.filter(r => r.ichi.drop).length;
    K.neu += rows.length - nd; K.dropped += nd; st.newThisRun += rows.length - nd; st.droppedThisRun += nd; st.total += rows.length;
    K.zeroRun = rows.length ? 0 : (K.zeroRun || 0) + 1;
    const cov = st.covered[key];
    if (!pg.next) { K.done = true; K.end = 'tsukita'; K.why = pg.why || '尽きた'; }
    else if (s.newest && cov && cov.top && minAt < cov.top && K.zeroRun >= 1) {   /* 枠 997 の直し：新しい順に並ぶ掘り先（帳の newest:true）だけ。並ばない掘り先は頁の終わりまで掘る */ K.done = true; K.end = 'tsukita'; K.why = '前に掘り尽くした所（' + new Date(cov.top).toISOString().slice(0, 10) + ' より古い）まで来て、新しい物が出なくなった'; }
    else { K.cur = pg.next; }
    if (K.done) { st.covered[key] = { top: Math.max(K.top || 0, cov ? cov.top || 0 : 0), at: new Date().toISOString() }; }
    save();
    if (CRASH && pagesThisLeg >= CRASH) { console.error('作り物の落ち（' + pagesThisLeg + ' 頁で手を離す）'); process.exit(3); }
  }
  if (stopped) { st.done = true; st.why = '止めの合図（' + stopped + '）で止めた'; Object.keys(st.keys).forEach(k => { if (!st.keys[k].done) { st.keys[k].why = '止めた（置き場の物は残っている・次の掘りは頭から、二重には入らない）'; } }); }
  else if (!live().length) { const ec = endCounts(st.keys); st.ends = ec; st.why = ec.all ? '全部の掘り先が尽きた' : endLine(ec); st.done = true; }   /* 枠 1095：切れた・断られた・取れない掘り先があるのに「全部尽きた」と書いていた（npm の回数の制限・reddit の 403・dev.to の落ち） */
  const rest = live().length;
  let note = '';
  if (st.done && !st.notified) {
    const lines = Object.keys(st.keys).map(k => { const K = st.keys[k], s = sources.find(x => x.id === K.src); return '・' + (s ? s.name : K.src) + (K.q ? '「' + K.q + '」' : '') + '：' + K.pages + ' 頁・新しい ' + K.neu + '・外した ' + K.dropped + '・' + (K.done ? END_NAME[endOf(K)] + '（' + (K.why || '') + '）' : (K.why || '途中')); });
    note = (stopped ? '止めた' : (st.ends && !st.ends.all ? '掘り終わった（' + endShort(st.ends) + '）' : '掘り尽くした')) + '：置き場に全部で ' + st.total + ' 件（この掘りで新しい ' + st.newThisRun + ' 件・一段目で外した ' + st.droppedThisRun + ' 件・' + st.legs + ' 脚）' + (st.word ? '\n一言「' + st.word + '」（' + st.terms.join('・') + '）' : '') + '\n' + lines.join('\n');
    st.notified = true; st.noteAt = new Date().toISOString();
  } else if (!st.done && LEGS && st.pressLegs >= LEGS && st.pressNoted !== PRESS) {
    // 枠 997 の直し：この押しの脚を全部使っても尽きなかった。押しの終わりに一度だけ「まだ尽きていない」を出す（本人に止まったかが分かるように）
    const restNames = live().map(k => { const K = st.keys[k], s = sources.find(x => x.id === K.src); return '・' + (s ? s.name : K.src) + (K.q ? '「' + K.q + '」' : '') + '：' + K.pages + ' 頁まで・新しい ' + K.neu + (K.lastErr ? '・' + K.lastErr : ''); });
    note = 'まだ尽きていない：置き場に全部で ' + st.total + ' 件（この掘りで新しい ' + st.newThisRun + ' 件・' + st.legs + ' 脚）。続きは次の押しで掘る\n残りの掘り先 ' + restNames.length + '\n' + restNames.join('\n');
    st.pressNoted = PRESS;
  }
  save();
  console.log('尽きるまで掘る：' + (st.done ? '終わり（' + st.why + '）' : 'まだ続く（残りの掘り先 ' + rest + '・次の脚か次の押しで続きから）') + '・この脚 ' + pagesThisLeg + ' 頁・置き場 ' + st.total + ' 件');
  if (note) { console.log('---知らせ---\n' + note); if (!h.DRY) { fs.writeFileSync(path.join(process.env.RUNNER_TEMP || HORI, 'horidashi-note.txt'), note); } }
}
// 枠 997 の直し（裏取り 2 回目）：押しの締め。yml の締めのジョブ（dig-deep の後・脚が落ちても走る）が呼ぶ。
//   state.json を読み、この押しで「掘り終わり」も「まだ尽きていない」も知らせていなければ、一度だけ知らせの字を書く（送るのは yml）。
//   脚が node の前で落ちた・12 本目の脚が落ちた時に、本人に止まったかが分からないままにしないため。二重は pressNoted と notified で避ける。
//   使い方：node tools/horidashi-tsukusu.js shime（HD_PRESS＝押しの run_id・HD_LEGS_RESULT＝脚のジョブの結果・HD_HORI_DIR）。知らせの字は RUNNER_TEMP（無ければ hori）の horidashi-shime.txt。本物の ntfy は叩かない
function shime() {
  const BASE = process.env.HD_HORI_DIR || path.join(__dirname, '..', 'reports', 'horidashi'), HORI = path.join(BASE, 'hori'), SF = path.join(HORI, 'state.json');
  const PRESS = String(process.env.HD_PRESS || ''), RES = String(process.env.HD_LEGS_RESULT || ''), st = readJson(SF, null);
  const why = RES && RES !== 'success' ? '脚が落ちた（脚のジョブ：' + RES + '）' : '脚が足りない';
  let note = '';
  if (!st) { note = 'まだ尽きていない（' + why + '）：この押しでは一頁も掘れなかった（続きの印が無い）。もう一度押せば頭から掘る'; }
  else if (st.press !== PRESS) { note = 'まだ尽きていない（' + why + '）：この押しでは一頁も掘れなかった。置き場は前のまま ' + (st.total || 0) + ' 件・' + (st.done ? '前の掘りは終わっている' : '次の押しで続きから掘る'); }
  else if (st.done) { if (st.notified) { return { sent: false, why: 'この押しで掘り終わりを知らせ済み' }; } note = '掘り終わった：置き場に全部で ' + (st.total || 0) + ' 件（' + (st.why || '') + '）'; }
  else if (st.pressNoted === PRESS) { return { sent: false, why: 'この押しで「まだ尽きていない」を知らせ済み' }; }
  else { const rest = Object.keys(st.keys || {}).filter(k => !st.keys[k].done); note = 'まだ尽きていない（' + why + '）：置き場に全部で ' + (st.total || 0) + ' 件（' + (st.legs || 0) + ' 脚・この押しで回った脚 ' + (st.pressLegs || 0) + '）。続きは次の押しで掘る\n残りの掘り先 ' + rest.length + '：' + rest.join('・'); }
  fs.writeFileSync(path.join(process.env.RUNNER_TEMP || HORI, 'horidashi-shime.txt'), note);
  return { sent: true, note: note };
}
if (require.main === module) { if (process.argv[2] === 'shime') { console.log(JSON.stringify(shime())); } else { console.log('node tools/horidashi-tsukusu.js shime'); process.exitCode = 2; } }
module.exports = { run, shime, expandWord, normUrl, idOf, repoOf, okibaItems, okibaFiles, NOWIN, makeIchi, appendItems, titleKey, tagWords, endOf, endCounts, endLine };
