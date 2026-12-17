#!/usr/bin/env node
// 枠 882・883・884（2026-12-17）：「掘り出し」。返事パネルの釦を本人が押した時だけ、雲（horidashi.yml）で走る。
//   台本だけで掘る（Claude を呼ばない＝使用量を食わない）。決まった刻の走りは無い。
//   一、掘り先の帳 tools/horidashi-sources.json の「使う」掘り先から新しい物を取る。
//   二、今の困り事（止まり・遅れ・落ち・異変・使用量）の言葉に当たる物だけ拾い、何に効くかを一行添える。
//   三、毎回の記録 reports/horidashi/<刻>.json に、掘り先ごとの「取れた数・当たった数・落ち」を残す。
//   四、次の回の掘り方は前の回までの記録で直す：二回続けて当たり 0（か取れない）の掘り先は外す。控えの掘り先を毎回一つ試す。
//       当たった掘り先は先に掘り、上限の数も一つ広げる。直した事は記録の「直し」に書く。
//   使い方：node tools/horidashi.js [--dry]（--dry は書かない）。HD_FAKE=<json のファイル> で取りを作り物に替えて試せる。
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(__dirname, 'horidashi-sources.json');
const OUT = path.join(ROOT, 'reports', 'horidashi');
const DRY = process.argv.includes('--dry');
const FAKE = process.env.HD_FAKE ? JSON.parse(fs.readFileSync(process.env.HD_FAKE, 'utf8')) : null;
const TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '';
const DAYS = 21;   // これより古い物は拾わない

// 困り事の言葉（英語と日本語）。line は知らせに添える一行の頭。
const TROUBLES = [
  { key: '止まり', line: '止まりに効きそう', words: ['hang', 'stuck', 'freeze', 'frozen', 'deadlock', 'timeout', 'time out', 'resume', 'recover', 'watchdog', 'stall', '止ま', '固ま', '再開', '復帰'] },
  { key: '遅れ', line: '遅れに効きそう', words: ['faster', 'speed', 'slow', 'latency', 'parallel', 'concurren', 'subagent', 'sub-agent', 'background', 'worktree', 'cache', '並列', '高速', '速く', '遅い', 'サブエージェント'] },
  { key: '落ち', line: '落ちに効きそう', words: ['crash', 'fail', 'error', 'flaky', 'retry', 'bug fix', 'fixed', 'regression', 'test', 'verify', 'debug', '落ち', 'エラー', '失敗', 'デバッグ', '検証'] },
  { key: '異変', line: '異変の知らせに効きそう', words: ['notif', 'alert', 'monitor', 'hook', 'status line', 'statusline', 'observab', 'log', 'dashboard', '通知', '監視', 'フック', 'ログ'] },
  { key: '使用量', line: '使用量に効きそう', words: ['token', 'usage', 'cost', 'context', 'compact', 'budget', 'rate limit', 'トークン', '使用量', 'コンテキスト', '節約'] },
  { key: '調べ', line: '調べ方に効きそう', words: ['research', 'deep dive', 'deepdive', 'primary source', 'citation', 'リサーチ', '調査', '一次情報', '出典'] }   /* 1 回目の記録で agent・skill などの広い言葉が 8 件とも「調べ方」に当たったので外した */
];
const MUST = ['claude', 'agent', 'skill', 'mcp', 'llm', 'エージェント', 'スキル'];   // どれかが無い物は拾わない

function readJson(f, d) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } }
function stamp(d) { const z = n => String(n).padStart(2, '0'); return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()); }

// 前の回までの記録（古い順）
function history() {
  if (!fs.existsSync(OUT)) { return []; }
  return fs.readdirSync(OUT).filter(f => /^[0-9]{8}-[0-9]{4}\.json$/.test(f)).sort().map(f => readJson(path.join(OUT, f), null)).filter(Boolean);
}

// 掘り方を決める（ここが「毎回直す」所）
// 枠 888（2026-12-17・本人「掘り出しはまだ1回しか押していないのに、ずっと続けて来ている」）：窓が確かめのために起こした回は、掘り先を外す数え（二回続けて当たり 0）に入れない。
//   一言で絞った回（word がある回）の当たりは、その一言の記録にだけ残し、外す数えにも先に掘る数えにも入れない（16:06 の一言「止まり」の回で、絞ったせいの当たり 0 で五つの掘り先が外れた）
const NOCOUNT = new Set(['20261217-0603', '20261217-0615', '20261217-0657', '20261217-0659', '20261217-0706']);   // 今日の窓の確かめの走り（本人が押したのは 0555 の一回）
function counts(h) { return !h.word && !h.nocount && !NOCOUNT.has(String(h.at || '').slice(0, 16).replace(/[-:]/g, '').replace('T', '-')); }
function plan(sources, hist) {
  const st = {};
  sources.forEach(s => { st[s.id] = { runs: [], hitsAll: 0 }; });
  hist.forEach(h => Object.keys(h.sources || {}).forEach(id => { if (st[id]) { if (counts(h)) { st[id].runs.push(h.sources[id]); } if (!h.word) { st[id].hitsAll += (h.sources[id].hits || 0); } } }));
  hist = hist.filter(counts);
  const naoshi = [], use = [];
  const last = hist.length ? hist[hist.length - 1] : null;
  sources.forEach(s => {
    const r = st[s.id].runs;
    const dead = r.length >= 2 && r.slice(-2).every(x => !x.ok || (x.hits || 0) === 0);
    const tried = r.length > 0;
    if (s.reserve && !tried) { return; }   // 控えは下で一つだけ試す
    if (dead) { if (last && last.sources[s.id] && !(last.plan || []).some(p => p.id === s.id && p.out)) { naoshi.push('外した：' + s.name + '（二回続けて当たり 0 か取れない）'); } return; }
    const boost = st[s.id].hitsAll > 0;
    use.push({ id: s.id, limit: (s.limit || 20) + (boost ? Math.min(10, st[s.id].hitsAll) : 0), boost: boost });
  });
  const untried = sources.filter(s => s.reserve && st[s.id].runs.length === 0);
  if (untried.length) { use.push({ id: untried[0].id, limit: untried[0].limit || 20, boost: false, trial: true }); naoshi.push('試す：' + untried[0].name + '（控えから一つ）'); }
  use.sort((a, b) => (b.boost - a.boost) || ((st[b.id].hitsAll) - (st[a.id].hitsAll)));
  use.filter(u => u.boost).forEach(u => naoshi.push('先に掘る：' + sources.find(s => s.id === u.id).name + '（前に当たり ' + st[u.id].hitsAll + '・上限 ' + u.limit + '）'));
  // 外した印を記録に残すため、外した物も out で並べる
  const out = sources.filter(s => !use.some(u => u.id === s.id) && st[s.id].runs.length > 0).map(s => ({ id: s.id, out: true }));
  return { use: use, out: out, naoshi: naoshi };
}

async function get(url, json) {
  const h = { 'User-Agent': 'horidashi-script', 'Accept': json ? 'application/json' : 'application/rss+xml, application/atom+xml, text/xml, */*' };
  if (TOKEN && /^https:\/\/api\.github\.com\//.test(url)) { h.Authorization = 'Bearer ' + TOKEN; }
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 20000);
  try { const r = await fetch(url, { headers: h, signal: ac.signal }); if (!r.ok) { throw new Error('HTTP ' + r.status); } return json ? await r.json() : await r.text(); } finally { clearTimeout(t); }
}
function untag(s) { return String(s || '').replace(/<!\[CDATA\[([^]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); }
function feedItems(xml) {
  const out = [];
  const blocks = xml.match(/<item[\s>][^]*?<\/item>/g) || xml.match(/<entry[\s>][^]*?<\/entry>/g) || [];
  blocks.forEach(b => {
    const t = (/<title[^>]*>([^]*?)<\/title>/.exec(b) || [])[1];
    let l = (/<link[^>]*href="([^"]+)"/.exec(b) || [])[1] || (/<link>([^]*?)<\/link>/.exec(b) || [])[1];
    const d = (/<(?:pubDate|published|updated|dc:date)>([^]*?)</.exec(b) || [])[1];
    const s = (/<(?:description|summary|content)[^>]*>([^]*?)<\/(?:description|summary|content)>/.exec(b) || [])[1];
    out.push({ title: untag(t), url: untag(l), at: d ? new Date(untag(d)).getTime() : 0, text: untag(s).slice(0, 600) });
  });
  return out;
}
// 掘り先の形ごとの取り方
async function fetchSource(s) {
  if (FAKE) { if (FAKE[s.id] === 'fail') { throw new Error('作り物の落ち'); } return FAKE[s.id] || []; }
  const since = new Date(Date.now() - DAYS * 86400000).toISOString().slice(0, 10);
  const url = s.url.replace(/\{since\}/g, since);
  if (s.kind === 'rss') { return feedItems(await get(url, false)); }
  if (s.kind === 'github-releases') {
    return (await get(url, true)).map(r => ({ title: (r.name || r.tag_name || ''), url: r.html_url, at: new Date(r.published_at || r.created_at).getTime(), text: String(r.body || '').slice(0, 4000) }));
  }
  if (s.kind === 'github-search') {
    return ((await get(url, true)).items || []).map(r => ({ title: r.full_name + '：' + (r.description || ''), url: r.html_url, at: new Date(r.pushed_at || r.updated_at || r.created_at).getTime(), text: (r.description || '') + ' ' + (r.topics || []).join(' '), stars: r.stargazers_count || 0 }));
  }
  if (s.kind === 'hn') {
    return ((await get(url, true)).hits || []).map(h => ({ title: h.title || h.story_title || '', url: h.url || ('https://news.ycombinator.com/item?id=' + h.objectID), at: (h.created_at_i || 0) * 1000, text: String(h.story_text || '').slice(0, 600), points: h.points || 0 }));
  }
  if (s.kind === 'reddit') {
    return (((await get(url, true)).data || {}).children || []).map(c => c.data).map(d => ({ title: d.title, url: 'https://www.reddit.com' + d.permalink, at: d.created_utc * 1000, text: String(d.selftext || '').slice(0, 600), points: d.score || 0 }));
  }
  if (s.kind === 'npm') {
    return ((await get(url, true)).objects || []).map(o => o.package).map(p => ({ title: p.name + '：' + (p.description || ''), url: (p.links && (p.links.repository || p.links.npm)) || ('https://www.npmjs.com/package/' + p.name), at: new Date(p.date).getTime(), text: (p.description || '') + ' ' + (p.keywords || []).join(' ') }));
  }
  throw new Error('形が分からない：' + s.kind);
}
// 一件を困り事に当てる。当たった困り事（重いのから）を返す
// 枠 886：英語の言葉は切れ目で見る（前は install の中の stall、change の中の hang に当たっていた・置き場の一番上を当てて分かった）。日本語はそのまま含むかで見る
function has(hay, w) { w = w.toLowerCase(); if (/^[a-z]/.test(w)) { return new RegExp('(^|[^a-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(hay); } return hay.includes(w); }
function match(it, weights) {
  const hay = (it.title + ' ' + it.text).toLowerCase();
  if (!MUST.some(w => has(hay, w))) { return null; }
  const hits = TROUBLES.map(t => ({ t: t, n: t.words.filter(w => has(hay, w)).length })).filter(x => x.n > 0);
  if (!hits.length || hits.reduce((a, x) => a + x.n, 0) < 2) { return null; }   // 言葉一つだけの当たりは拾わない（ただ skill と書いてあるだけの物など）
  hits.sort((a, b) => (b.n * (weights[b.t.key] || 1)) - (a.n * (weights[a.t.key] || 1)));
  return { trouble: hits[0].t, score: hits.reduce((a, x) => a + x.n * (weights[x.t.key] || 1), 0) + Math.min(3, Math.log10(1 + (it.stars || it.points || 0))), words: hits[0].t.words.filter(w => has(hay, w)).slice(0, 3) };
}
// 今の困り事の重み：直近 3 日の reports/*.md（札の写し）に出た言葉の数
function troubleWeights() {
  const w = {}; TROUBLES.forEach(t => { w[t.key] = 1; });
  const dir = path.join(ROOT, 'reports'), lim = Date.now() - 3 * 86400000;
  let txt = '';
  try { fs.readdirSync(dir).filter(f => /\.md$/.test(f)).forEach(f => { const p = path.join(dir, f); try { if (fs.statSync(p).mtimeMs > lim) { txt += fs.readFileSync(p, 'utf8').slice(0, 20000); } } catch (e) { } }); } catch (e) { }
  const cnt = { '止まり': /止ま|固ま|stuck/g, '遅れ': /遅れ|遅い|待ち/g, '落ち': /落ち|失敗|FAIL/g, '異変': /異変|知らせ|鳴/g, '使用量': /使用量|週の|%/g, '調べ': /調べ|芋づる/g };
  Object.keys(cnt).forEach(k => { const n = (txt.match(cnt[k]) || []).length; w[k] = 1 + Math.min(2, n / 50); });
  return w;
}

// 枠 887（2026-12-17）：本人がパネルの欄に打った一言（HD_WORD）。空なら今まで通り。困り事の名（止まり・遅れ・落ち・異変・使用量・調べ）ならその言葉の組で、ほかはその字そのもので絞る（当たった物だけ拾う）。一言は記録に残し、前の一言ごとの拾えた数を毎回出す
const WORD = String(process.env.HD_WORD || '').replace(/[\u0000-\u001f<>"'`$\\]/g, '').trim().slice(0, 20);
function wordHit(it) { if (!WORD) { return true; } const t = TROUBLES.find(x => x.key === WORD || x.key === WORD.replace(/^調べ方$/, '調べ')); const ws = t ? t.words : [WORD]; const hay = (it.title + ' ' + it.text).toLowerCase(); return ws.some(w => has(hay, w)); }
async function main() {
  const sources = readJson(SRC, []);
  const hist = history();
  const seen = new Set(); hist.forEach(h => (h.picks || []).forEach(p => seen.add(p.url)));
  const p = plan(sources, hist);
  if (process.argv.includes('--plan')) { console.log(JSON.stringify({ use: p.use.map(u => u.id + '（上限 ' + u.limit + '）'), out: p.out.map(o => o.id), naoshi: p.naoshi }, null, 1)); return; }   /* 枠 888：掘らずに記録だけ読んで掘り方を見る（知らせも記録も出さない） */
  const weights = troubleWeights();
  const now = new Date(), rec = { at: now.toISOString(), run: hist.length + 1, plan: p.use.map(u => ({ id: u.id, limit: u.limit, trial: !!u.trial, boost: u.boost })).concat(p.out), naoshi: p.naoshi, word: WORD, weights: weights, sources: {}, picks: [] };
  const cutoff = Date.now() - DAYS * 86400000;
  let cands = [];
  for (const u of p.use) {
    const s = sources.find(x => x.id === u.id);
    const r = { name: s.name, ok: true, fetched: 0, fresh: 0, hits: 0 };
    try {
      const items = (await fetchSource(s)).filter(it => it.title && it.url);
      r.fetched = items.length;
      const fresh = items.filter(it => !it.at || it.at >= cutoff).filter(it => !seen.has(it.url)).slice(0, WORD ? u.limit * 2 : u.limit).filter(wordHit);   /* 一言がある時は倍まで見て、一言に当たる物だけ残す */
      r.fresh = fresh.length;
      fresh.forEach(it => { let m = match(it, weights); const wt = WORD ? TROUBLES.find(x => x.key === WORD || x.key === WORD.replace(/^調べ方$/, '調べ')) : null; if (m && wt && m.trouble.key !== wt.key) { const hay = (it.title + ' ' + it.text).toLowerCase(); m = { trouble: wt, words: wt.words.filter(w => has(hay, w)).slice(0, 3), score: m.score }; }   /* 枠 887：一言が困り事の名の時は、その困り事として出す（試しの 1 回目で、止まりで拾った物が「落ち」と出た） */ if (!m && WORD && !TROUBLES.some(x => x.key === WORD)) { m = { trouble: { key: '一言', line: '「' + WORD + '」に当たる' }, words: [WORD], score: 2 }; } if (m) { cands.push({ src: s.id, srcName: s.name, title: it.title.slice(0, 120), url: it.url, trouble: m.trouble.key, line: m.trouble.line + '（' + m.words.join('・') + '）', score: m.score }); } });
    } catch (e) { r.ok = false; r.err = String(e.message || e).slice(0, 80); }
    rec.sources[u.id] = r;
  }
  const byUrl = new Map(); cands.forEach(c => { if (!byUrl.has(c.url) || byUrl.get(c.url).score < c.score) { byUrl.set(c.url, c); } });
  cands = Array.from(byUrl.values()).sort((a, b) => b.score - a.score);
  cands.forEach(c => { rec.sources[c.src].hits++; });   /* 当たりは上の 8 件に入ったかでなく、当たった数で数える（1 回目は上 8 件だけ数えて、ほかの掘り先が 0 に見えた） */
  const per = {}; cands = cands.filter(c => { per[c.src] = (per[c.src] || 0) + 1; return per[c.src] <= 3; }).slice(0, 8);   /* 一つの掘り先から 3 件まで */
  rec.picks = cands;
  const name = stamp(now);
  const md = ['# 掘り出し ' + now.toISOString().slice(0, 16).replace('T', ' ') + '（UTC・' + rec.run + ' 回目）', '',
    '一言：' + (WORD ? '「' + WORD + '」（この言葉に当たる物だけ拾った）' : '無し（今まで通りに掘った）'), '',
    '## 拾った物（' + cands.length + ' 件）', ''].concat(cands.length ? cands.map(c => '- ' + c.title + '（' + c.srcName + '）— ' + c.line + '\n  ' + c.url) : ['無し：掘った ' + p.use.length + ' か所の新しい物に、今の困り事の言葉に当たる物が無かった']).concat(['',
    '## 掘り方（この回）', ''], p.use.map(u => '- ' + sources.find(s => s.id === u.id).name + '：取れた ' + rec.sources[u.id].fetched + '・新しい ' + rec.sources[u.id].fresh + '・当たり ' + rec.sources[u.id].hits + (rec.sources[u.id].ok ? '' : '・落ち（' + rec.sources[u.id].err + '）') + (u.trial ? '（控えから試し）' : '')), ['',
    '## 一言の記録（前の回まで・効いた言葉と空振りの言葉）', ''], (function () { const ws = hist.filter(h => h.word).map(h => '- 「' + h.word + '」：拾えた ' + (h.picks || []).length + ' 件' + ((h.picks || []).length ? '（効いた）' : '（空振り）')); return ws.length ? ws : ['- まだ無し']; })(), ['',
    '## 前の回からの直し', ''], p.naoshi.length ? p.naoshi.map(x => '- ' + x) : ['- 無し（' + (hist.length ? '外す・足す当ては無かった' : '一回目なので帳のまま') + '）'], ['']).join('\n');
  const note = (WORD ? ['一言「' + WORD + '」で掘った'] : []).concat(cands.length ? cands.slice(0, 5).map(c => '・' + c.title.slice(0, 60) + ' — ' + c.line) : [WORD ? '無し（「' + WORD + '」に当たる新しい物が無かった）' : '無し（今の困り事に当たる新しい物が無かった）']).concat(p.naoshi.length ? ['直し：' + p.naoshi.join('／')] : []).join('\n');
  if (!DRY) {
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, name + '.json'), JSON.stringify(rec, null, 1));
    fs.writeFileSync(path.join(OUT, name + '.md'), md);
    fs.writeFileSync(path.join(process.env.RUNNER_TEMP || OUT, 'horidashi-note.txt'), note);
  }
  console.log(md);
  console.log('---知らせ---\n' + note);
}
main().catch(e => { console.error('掘り出しが落ちた：' + e.message); process.exit(1); });
