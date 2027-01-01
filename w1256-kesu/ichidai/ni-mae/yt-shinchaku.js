// yt-shinchaku.js — 枠 958（2026-12-22）：拾う先のチャンネルの新しい動画を一日一回拾い、要点と見分け（yt-yoyaku.yml）にかけ、
//   「新しく使える」と出た物だけを一日一通にまとめて知らせる。本人のアカウントでログインしない・チャンネル登録しない・鍵もお金も要らない。
//   新着の取り方：https://www.youtube.com/feeds/videos.xml?channel_id=<UC…>（鍵なし・新しい順に 15 本・ショートも入る）。
//     取れない時は ANDROID の browse で「アップロード」の並び（UU…）を読む（日付が無いので、初めて見た時の並びを「前からある物」として除く）。
//     どちらも取れないチャンネルは記録に「読めない」と残して次へ（落ちたまま止まらない・次の日にまた読む）。
//   拾う先の一覧：local-only/yt-channels.txt（一行一つ「UC…<TAB>名前<TAB>選んだ元」。# で始まる行は飛ばす＝外す時は頭に # を付けるか行を消す）。
//   始めた日より前の動画は拾わない：初めて回った刻を since に残し、それより前に出た物と、チャンネルを初めて読んだ時に既にあった物は拾わない。
//   一日に起こす本数の上限：YT_DAILY_MAX（既定 6）。残りは待ち行列に残して次の日へ。
//   見分けの物差しを今の作りに合わせる：koushu-handan の tools/yt-mikata-base.md の「合わせた枠：N」より後に済んだ枠（reports/w<番号>.md の題）を
//     雲へ渡す荷に足す（yt-fetch.js の YT_BASE_EXTRA）。物差しに無い枠で入った物を、また「新しく使える」と出さないため。
//   使い方：node yt-shinchaku.js            一日分（知らせ→拾う。予定表から朝に一回）
//           node yt-shinchaku.js --notify   届いた分の知らせだけ（予定表から拾った数時間後に一回。一日一通の決めは同じ）
//           node yt-shinchaku.js --plan     起こさず送らず、読めた本数・新しい本数・待ち行列だけ出す
//           node yt-shinchaku.js chan       使える 70 本がどのチャンネルの物かを調べ、拾う先の一覧を作る（25 秒で切る・続きは次に呼んだ時）
//           node yt-shinchaku.js feed <UC…> 一つのチャンネルの新着の一覧が取れるかだけ見る
//           node yt-shinchaku.js --use      日ごとに使った分（雲の要点の cost）を出す
//   試し（作り値・偽の送り手）：YT_HOME=<写しの場所> YT_SHIN_FEEDS=<UC….xml を置いた場所> YT_SHIN_FAKE=1 YT_SHIN_SEND_FILE=<書き先> YT_SHIN_NOW=<ISO の刻>
//     YT_SHIN_FAKE=1 の時は yt-fetch.js を起こさず、gh で荷も取らず、知らせは YT_SHIN_SEND_FILE に書くだけ（本物の ntfy を叩かない）。
//   ＊宛先の名・鍵は書かない（知らせの宛先は rc-ntfy-topic.txt から読むだけ）。再生リストのリンクはここに来ない。
//   ＊上限：チャンネル一つ 20 秒・動画を起こすのは全部で 8 分まで（予定表の時間の上限は 12 分）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const HOME = process.env.YT_HOME || path.join(os.homedir(), '.claude');
const LO = path.join(HOME, 'local-only');
const CHANNELS = path.join(LO, 'yt-channels.txt');
const STATE = path.join(LO, 'yt-shinchaku-state.json');
const DAYS = path.join(LO, 'yt-shinchaku-days.jsonl');
const VIDCH = path.join(LO, 'yt-vid-channel.json');
const LOCK = path.join(LO, 'yt-shinchaku.lock');
const LOG = path.join(HOME, 'yt-fetch.log');
const WORK = process.env.YT_WORK || 'C:/Users/kokoa/Desktop/mahjong/koushu-handan';
const FAKE = process.env.YT_SHIN_FAKE === '1';
const FEEDS = process.env.YT_SHIN_FEEDS || '';
const MAX = Math.max(1, Math.min(30, Number(process.env.YT_DAILY_MAX) || 6));
const PAR = 3, BUDGET = 480e3, FEED_MS = 20000;
// 枠 959（2026-12-22）：知らないチャンネルの検索（yt-sagasu.js・鍵が要る）。朝の回の頭に別の手で一回だけ回し、見つけた物は待ち行列に入る（上限と知らせは 958 と一つ）。
//   鍵が無い・切れた・回数が尽きた・落ちた・時間切れでも、ここ（新着）は止まらずに続ける。作り値では YT_SAGASU_FAKE_API がある時だけ回す。YT_SHIN_SAGASU=0 で回さない。
let SAGASU = null; try { SAGASU = require(path.join(__dirname, 'yt-sagasu.js')); } catch (e) { SAGASU = null; }
const sagasuNotice = () => { try { return SAGASU ? SAGASU.takeNotice() : ''; } catch (e) { return ''; } };
const sagasuDone = () => { try { if (SAGASU) SAGASU.doneNotice(); } catch (e) { } };
function runSagasu() {
  if (process.env.YT_SHIN_SAGASU === '0') return '回さない（YT_SHIN_SAGASU=0）';
  if (FAKE && !process.env.YT_SAGASU_FAKE_API) return '回さない（作り値で偽の検索が無い）';
  const f = path.join(__dirname, 'yt-sagasu.js'); if (!fs.existsSync(f)) return '回さない（yt-sagasu.js が無い）';
  try {
    const r = cp.spawnSync('node', [f], { encoding: 'utf8', timeout: 150000, windowsHide: true, env: process.env });
    if (r.error) return '止めた（' + (r.error.code || 'error') + '）・新着は続ける';
    const out = String(r.stdout || '').trim().split('\n').pop() || '';
    try { const j = JSON.parse(out); return j.why ? '検索しない：' + j.why : '検索 ' + (j.callsToday || 0) + ' 回目まで・見つけた ' + (j.found || 0) + ' 本・落とした ' + (j.dropped || 0) + ' 本' + (j.ngWhy ? '・' + j.ngWhy : ''); }
    catch (e) { return '読めない返し（' + out.slice(0, 60) + '）・新着は続ける'; }
  } catch (e) { return '落ちた・新着は続ける'; }
}
const nowMs = () => process.env.YT_SHIN_NOW ? Date.parse(process.env.YT_SHIN_NOW) : Date.now();
const dayOf = (ms) => new Date(ms).toLocaleDateString('sv-SE');
const stamp = () => new Date(nowMs()).toLocaleString('sv-SE');
const log = (s) => { try { fs.appendFileSync(LOG, stamp() + '\tshin ' + s + '\n'); } catch (e) { } };
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const writeJson = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o)); };
const ID = /^[A-Za-z0-9_-]{11}$/, CH = /^UC[A-Za-z0-9_-]{22}$/;
const KINDS = ['新しく使える', 'もう入っている', '合わない'];
// 使える＝見分けが「新しく使える」、または見分けの行が読めず（分からない）要点の中に「新しく使える」と書いてある物（yoten-tabane.md の 70 本と同じ数え方）
const usable = (r) => String(r.mikata || '').startsWith('新しく使える') || (!KINDS.some(k => String(r.mikata || '').startsWith(k)) && (r.yoten || []).join(' ').includes('新しく使える'));

async function get(url, ms) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms || FEED_MS);
  try { const r = await fetch(url, { signal: ac.signal, headers: { 'accept-language': 'ja' } }); return { status: r.status, text: await r.text() }; }
  finally { clearTimeout(t); }
}
const unxml = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&quot;/g, '"');

// 新着の一覧（RSS）。返す物：{ ok, how, items:[{vid,pub,title}], why }
async function feedRss(ch) {
  if (FEEDS) {   // 作り値：<FEEDS>/<UC…>.xml が無ければ「取れない」
    const f = path.join(FEEDS, ch + '.xml');
    if (!fs.existsSync(f)) return { ok: false, why: '作り値に無い（404 の代わり）' };
    return { ok: true, how: 'rss', items: parseRss(fs.readFileSync(f, 'utf8')) };
  }
  try {
    const r = await get('https://www.youtube.com/feeds/videos.xml?channel_id=' + ch);
    if (r.status !== 200) return { ok: false, why: 'rss ' + r.status };
    return { ok: true, how: 'rss', items: parseRss(r.text) };
  } catch (e) { return { ok: false, why: 'rss ' + String(e && e.name || e) }; }
}
function parseRss(x) {
  return String(x).split('<entry>').slice(1).map(e => ({
    vid: (/<yt:videoId>([^<]+)</.exec(e) || [])[1] || '', pub: (/<published>([^<]+)</.exec(e) || [])[1] || '',
    title: unxml((/<title>([^<]*)</.exec(e) || [])[1] || '') })).filter(i => ID.test(i.vid));
}
// 別の取り方：ANDROID の browse で「アップロード」の並び（UU…・日付なし・頭の 1 ページだけ）
async function feedAndroid(ch) {
  if (FEEDS) return { ok: false, why: '作り値では使わない' };
  try {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), FEED_MS);
    let j; try {
      j = await (await fetch('https://www.youtube.com/youtubei/v1/browse?prettyPrint=false', { method: 'POST', signal: ac.signal, headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ context: { client: { clientName: 'ANDROID', clientVersion: '20.10.38', hl: 'ja', gl: 'JP' } }, browseId: 'VLUU' + ch.slice(2) }) })).json();
    } finally { clearTimeout(t); }
    const items = []; (function w(o) { if (!o || typeof o !== 'object') return; const p = o.playlistVideoRenderer;
      if (p && p.videoId) { if (!items.some(i => i.vid === p.videoId)) items.push({ vid: p.videoId, pub: '', title: ((p.title && (p.title.runs || [])[0]) || {}).text || '' }); return; }
      for (const k in o) w(o[k]); })(j);
    return items.length ? { ok: true, how: 'android', items } : { ok: false, why: 'android 0 本' };
  } catch (e) { return { ok: false, why: 'android ' + String(e && e.name || e) }; }
}
async function feed(ch) {
  const a = await feedRss(ch); if (a.ok) return a;
  const b = await feedAndroid(ch); if (b.ok) { b.why = a.why; return b; }
  return { ok: false, why: a.why + '／' + b.why };
}

function readChannels() {
  if (!fs.existsSync(CHANNELS)) return [];
  return fs.readFileSync(CHANNELS, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim() && !/^\s*#/.test(l))
    .map(l => { const [id, name] = l.split('\t'); return { id: String(id || '').trim(), name: String(name || '').trim() }; }).filter(c => CH.test(c.id));
}
function readDb() {
  const f = path.join(HOME, 'yt-yoten.jsonl'); if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
}
// 二度起こさない：控えにある id・一本ずつ起こした id（yt-fetch.log の「起こした」）・再生リストの台本が起こした id・ここで拾った id
function doneSet(st) {
  const s = new Set(readDb().map(r => r.vid).filter(Boolean));
  try { String(fs.readFileSync(LOG, 'utf8')).split('\n').forEach(l => { const m = /\t起こした ([A-Za-z0-9_-]{11})-[0-9a-z]+/.exec(l); if (m) s.add(m[1]); }); } catch (e) { }
  Object.keys(readJson(path.join(LO, 'yt-list-state.json'), {})).forEach(k => s.add(k));
  Object.keys(st.picked).forEach(k => s.add(k));
  return s;
}

// 物差しに足す字：tools/yt-mikata-base.md の「合わせた枠：N」より後の reports/w<番号>.md の題（一行目）
function baseExtra() {
  try {
    const base = fs.readFileSync(path.join(WORK, 'tools', 'yt-mikata-base.md'), 'utf8');
    const n = Number((/合わせた枠：\s*([0-9]+)/.exec(base) || [])[1] || 0);
    const rows = fs.readdirSync(path.join(WORK, 'reports')).map(f => /^w([0-9]+)\.md$/.exec(f)).filter(m => m && Number(m[1]) > n)
      .sort((a, b) => Number(a[1]) - Number(b[1])).map(m => { const h = fs.readFileSync(path.join(WORK, 'reports', m[0]), 'utf8').split('\n')[0];
        return '- ' + h.replace(/^#+\s*/, '').trim().slice(0, 140); });
    return (rows.length ? '## 物差しの後に済んだ枠（ここに書いてある物も「もう入っている」と見る）\n' + rows.join('\n') + '\n' : '') + ideasExtra();
  } catch (e) { return ideasExtra(); }
}
// 枠 964（2026-12-22）：棚の「案」（koushu-ops の開いた課題・印『棚-案』）にある物は、もう知っていて今はやらないと決めた物。「新しく使える」と出さない。
//   見分けの荷に題を足し（雲の見分けが「もう入っている」と見る）、知らせでは案の本文に動画の番号がある物を外す。
//   棚の一覧は okiba.js の shelfList（gh で読むだけ）。作り値：YT_SHIN_SHELF_FILE＝棚の一覧の JSON。YT_SHIN_FAKE=1 でこれが無ければ空（gh を読まない）
let IDEAS = null;
function shelfIdeas() {
  if (IDEAS) return IDEAS;
  let L = [];
  try {
    if (process.env.YT_SHIN_SHELF_FILE) L = JSON.parse(fs.readFileSync(process.env.YT_SHIN_SHELF_FILE, 'utf8').replace(/^\uFEFF/, ''));
    else if (!FAKE) L = require(path.join(__dirname, 'okiba.js')).shelfList() || [];
  } catch (e) { L = []; }
  IDEAS = (L || []).filter(i => i.state === 'OPEN' && (i.labels || []).some(l => (l && l.name || l) === '棚-案'));
  return IDEAS;
}
function ideasExtra() {
  const t = shelfIdeas().map(i => '・' + String(i.title || '').replace(/^棚[：:][ ]*/, '').replace(/\s+/g, ' ').slice(0, 120));
  return t.length ? '## 棚の「案」にある物（もう知っていて、今はやらないと決めて寝かせてある。ここに当たる物は「新しく使える」と出さず「もう入っている」と見る）\n' + t.join('\n') + '\n' : '';
}
const inIdeas = (r) => !!r.vid && shelfIdeas().some(i => String(i.body || '').indexOf(r.vid) >= 0);

function kickOne(vid, extraFile) {
  if (FAKE) return Promise.resolve(true);
  return new Promise(res => {
    const c = cp.spawn('node', [path.join(HOME, 'yt-fetch.js'), 'https://www.youtube.com/watch?v=' + vid],
      { env: Object.assign({}, process.env, { YT_QUIET: '1', YT_BASE_EXTRA: extraFile || '' }), windowsHide: true }); let out = '';
    const k = setTimeout(() => { try { c.kill('SIGKILL'); } catch (e) { } }, 240000);
    c.stdout.on('data', d => { out += d; }); c.on('close', () => { clearTimeout(k); res(/^ok /.test(out)); }); c.on('error', () => { clearTimeout(k); res(false); });
  });
}

async function send(title, body) {
  if (FAKE) {
    const f = process.env.YT_SHIN_SEND_FILE; if (!f) return false;
    fs.appendFileSync(f, JSON.stringify({ at: stamp(), title, body }) + '\n'); return true;
  }
  const topic = fs.readFileSync(path.join(HOME, 'rc-ntfy-topic.txt'), 'utf8').replace(/^\uFEFF/, '').trim(); if (!topic) return false;
  try {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 30000);
    // ntfy へは題の一行だけ（本文は札へ・記憶 ntfy-title-only）。本文は local-only/yt-shinchaku-body.txt に置き、札がそこから写す
    try { fs.writeFileSync(path.join(HOME, 'local-only', 'yt-shinchaku-body.txt'), stamp() + '\n' + title + '\n\n' + body + '\n'); } catch (e) { }
    try { const r = await fetch('https://ntfy.sh/' + topic + '?tags=tv', { method: 'POST', body: title, signal: ac.signal }); return r.status === 200; }
    finally { clearTimeout(t); }
  } catch (e) { return false; }
}

function newState() { return { since: '', baseline: {}, queue: [], picked: {}, notified: {}, sentDays: {}, days: {} }; }

// 知らせ：拾った動画のうち控えに届いた物を見て、「新しく使える」がある日だけ一通（その日にもう送っていれば次の日へ回す）
async function notify(st, rec) {
  const today = dayOf(nowMs()), rows = readDb(), byVid = new Map(); rows.forEach(r => { if (r.vid) byVid.set(r.vid, r); });
  const arrived = Object.keys(st.picked).filter(v => !st.notified[v] && byVid.has(v));
  rec.arrived = arrived.length;
  const use0 = arrived.map(v => byVid.get(v)).filter(usable);
  const use = use0.filter(r => !inIdeas(r));   // 枠 964：棚の「案」にある動画は出さない
  rec.usable = use.length; rec.inShelfIdeas = use0.length - use.length;
  let cost = 0; arrived.forEach(v => { const u = byVid.get(v).use; if (u && typeof u.cost === 'number') cost += u.cost; });
  rec.cost = Math.round(cost * 10000) / 10000;
  const addLine = sagasuNotice();   // 枠 959：検索から拾う先に足したチャンネル（一日一通に書く）
  if (addLine && !use.length && !st.sentDays[today]) {   // 使える動画が無い日でも、足した事だけは一日一通で知らせる
    arrived.forEach(v => { st.notified[v] = today; });
    const ok0 = await send('YouTube の新着：拾う先にチャンネルを足した', addLine);
    if (ok0) { st.sentDays[today] = 'added'; sagasuDone(); rec.sent = '一通（足したチャンネルだけ）'; } else rec.sent = '送れなかった（次の回にまた送る）';
    return;
  }
  if (!arrived.length) { rec.sent = 'なし（届いた分が無い）'; return; }
  if (!use.length) { arrived.forEach(v => { st.notified[v] = today; }); rec.sent = 'なし（新しく使えるが 0 本）'; return; }
  if (st.sentDays[today]) { rec.sent = '次の日へ（今日はもう一通送った）'; return; }
  const title = 'YouTube の新着：新しく使える ' + use.length + ' 本（届いた ' + arrived.length + ' 本中）';
  const body = use.map(r => '・' + String(r.title || r.vid).replace(/\s+/g, ' ').trim() + '\n  ' + String(r.mikata || '（見分けは要点の中）') + '\n  ' + r.url).join('\n').slice(0, 3500)
    + (addLine ? '\n\n' + addLine : '') + '\n\n全部は senko/yoten.md（新着から）';
  const ok = await send(title, body);
  if (ok) { st.sentDays[today] = use.length; arrived.forEach(v => { st.notified[v] = today; }); if (addLine) sagasuDone(); rec.sent = '一通（' + use.length + ' 本）'; }
  else rec.sent = '送れなかった（次の回にまた送る）';
}

async function pick(st, rec, plan) {
  const now = nowMs(), today = dayOf(now), chans = readChannels();
  rec.channels = chans.length;
  if (!chans.length) { rec.pick = '拾う先が無い（local-only/yt-channels.txt）'; return; }
  const since = Date.parse(st.since);
  const done = doneSet(st), found = [], ng = [];
  let okN = 0;
  for (let i = 0; i < chans.length; i += 4) {
    const part = chans.slice(i, i + 4); const rs = await Promise.all(part.map(c => feed(c.id)));
    part.forEach((c, j) => {
      const r = rs[j];
      if (!r.ok) { ng.push(c.id + '（' + r.why + '）'); return; }
      okN++;
      const first = !st.baseline[c.id];
      if (first) { st.baseline[c.id] = r.items.map(x => x.vid).slice(0, 200); return; }   // 初めて読んだ時の並びは「前からある物」
      const bl = new Set(st.baseline[c.id]);
      r.items.forEach(x => {
        if (bl.has(x.vid) || done.has(x.vid)) return;
        if (x.pub && Date.parse(x.pub) < since) return;   // 始めた日より前
        if (st.queue.some(q => q.vid === x.vid)) return;
        found.push({ vid: x.vid, ch: c.id, pub: x.pub, title: x.title });
      });
      if (r.how === 'android') rec.android = (rec.android || 0) + 1;
    });
  }
  rec.feedsOk = okN; rec.feedsNg = ng.length; if (ng.length) { rec.ng = ng; log('読めない ' + ng.length + ' 本：' + ng.join('・')); }
  rec.found = found.length;
  found.sort((a, b) => String(a.pub).localeCompare(String(b.pub)));
  if (plan) { rec.queue = st.queue.length + found.length; return; }
  st.queue = st.queue.concat(found);
  // 起こしたのに 6 時間たっても控えに来ない物は一度だけ頭に戻す（二度目も来なければ飛ばす）
  const have = new Set(readDb().map(r => r.vid));
  Object.entries(st.picked).forEach(([v, p]) => {
    if (have.has(v) || p.gaveUp || p.requeued) return;
    if (now - p.at < 6 * 3600e3) return;
    if (p.tries >= 2) { p.gaveUp = true; log('二度起こしても控えに来ない ' + v + '（飛ばす）'); return; }
    p.requeued = true; st.queue.unshift({ vid: v, ch: p.ch, pub: p.pub || '', title: p.title || '', retry: true });
  });
  const d = st.days[today] = st.days[today] || { kicked: 0 };
  const take = st.queue.splice(0);
  let extraFile = '';
  const ex = baseExtra();
  if (ex && !FAKE) { extraFile = path.join(LO, 'yt-base-extra.txt'); fs.writeFileSync(extraFile, ex); }
  rec.baseExtra = ex ? ex.split('\n').filter(l => l.startsWith('- ')).length : 0;
  rec.shelfIdeas = ex ? ex.split('\n').filter(l => l.startsWith('・')).length : 0;   // 枠 964：荷に足した棚の「案」の数
  const t0 = Date.now(); let okK = 0, ngK = 0; const back = [];
  const lane = async () => { for (;;) {
    const x = take.shift(); if (!x) return;
    if (Date.now() - t0 > BUDGET) { back.push(x); continue; }
    const p = st.picked[x.vid];
    const ok = await kickOne(x.vid, extraFile);
    if (ok) { okK++; d.kicked++; st.picked[x.vid] = { day: today, at: nowMs(), ch: x.ch, pub: x.pub, title: x.title, tries: (p ? p.tries : 0) + 1 }; log('起こした（新着から）' + x.vid); }
    else { ngK++; back.push(x); log('起こせない（新着から）' + x.vid); }
    writeJson(STATE, st);
  } };
  await Promise.all(Array.from({ length: PAR }, lane));
  st.queue = back.concat(st.queue);   // 起こせなかった物・上限の残りは次の日へ
  rec.kicked = okK; rec.kickNg = ngK; rec.queue = st.queue.length; rec.cap = MAX;
}

async function runDay(mode) {
  const plan = mode === 'plan';
  if (!plan) {
    fs.mkdirSync(LO, { recursive: true });
    try { const s = fs.statSync(LOCK); if (Date.now() - s.mtimeMs < 15 * 60e3) return 'まだ前の回が走っている'; } catch (e) { }
  }
  // 枠 959：検索は錠を取る前に（yt-sagasu.js が行列へ足す時に同じ錠を取るため）。朝の回だけ・知らせだけの回と plan では回さない
  const sg = mode === 'day' ? runSagasu() : '';
  if (!plan) fs.writeFileSync(LOCK, String(process.pid));
  const rec = { at: stamp(), day: dayOf(nowMs()), mode };
  if (sg) rec.sagasu = sg;
  try {
    const st = Object.assign(newState(), readJson(STATE, {}));
    if (!st.since) { st.since = new Date(nowMs()).toISOString(); rec.first = true; }
    if (!plan && !FAKE) {   // 雲から届いた要点を先に取り込む
      try { const y = require('./yt-yoten.js'); y.pull(); y.build(); } catch (e) { log('取り込みで落ちた ' + String(e && e.message || e).slice(0, 100)); }
    }
    if (!plan) await notify(st, rec);
    if (mode !== 'notify') await pick(st, rec, plan);
    if (!plan) { writeJson(STATE, st); fs.appendFileSync(DAYS, JSON.stringify(rec) + '\n'); log('この回 ' + JSON.stringify(rec).slice(0, 400)); }
    return JSON.stringify(rec);
  } finally { if (!plan) { try { fs.unlinkSync(LOCK); } catch (e) { } } }
}

// 使える 70 本がどのチャンネルの物か（watch の頁の channelId）。25 秒で切り、調べた分は local-only/yt-vid-channel.json に残す
async function chan() {
  const t0 = Date.now(), m = readJson(VIDCH, {});
  const byVid = new Map(); readDb().forEach(r => { if (r.vid) byVid.set(r.vid, r); });
  const use = Array.from(byVid.values()).filter(usable);
  const todo = use.filter(r => !m[r.vid]);
  const one = async (r) => {
    try { const h = (await get('https://www.youtube.com/watch?v=' + r.vid, 15000)).text;
      const id = (/"channelId":"(UC[A-Za-z0-9_-]{22})"/.exec(h) || [])[1], nm = (/"ownerChannelName":"([^"]*)"/.exec(h) || /"author":"([^"]*)"/.exec(h) || [])[1];
      if (id) m[r.vid] = { ch: id, name: nm ? JSON.parse('"' + nm + '"') : '' }; } catch (e) { }
  };
  for (let i = 0; i < todo.length && Date.now() - t0 < 25000; i += 8) { await Promise.all(todo.slice(i, i + 8).map(one)); writeJson(VIDCH, m); }
  const left = use.filter(r => !m[r.vid]).length;
  const cnt = new Map(); use.forEach(r => { const x = m[r.vid]; if (!x) return; const c = cnt.get(x.ch) || { name: x.name, n: 0 }; c.n++; cnt.set(x.ch, c); });
  const sorted = Array.from(cnt.entries()).sort((a, b) => b[1].n - a[1].n);
  const out = ['使える ' + use.length + ' 本・チャンネルが分かった ' + (use.length - left) + ' 本・まだ ' + left + ' 本・チャンネル ' + sorted.length + ' 本'];
  sorted.forEach(([id, c]) => out.push(c.n + '\t' + id + '\t' + c.name));
  if (!left) {
    // 選び方：使える動画が 2 本以上のチャンネル。2 本以上が 3 つに満たなければ多い順に 5 つ
    let pickC = sorted.filter(([, c]) => c.n >= 2); if (pickC.length < 3) pickC = sorted.slice(0, 5);
    if (!fs.existsSync(CHANNELS) || process.argv.includes('--write')) {
      const L = ['# 拾う先のチャンネル（枠 958・yt-shinchaku.js が毎朝読む）。一行一つ「UC…<TAB>名前<TAB>選んだ元」。外す時は頭に # を付けるか行を消す。足す時は同じ形で一行。',
        '# 選び方：使える ' + use.length + ' 本（senko/yoten-tabane.md と同じ数え方）のチャンネルを数え、使える動画が 2 本以上のチャンネル（' + new Date().toLocaleString('sv-SE') + ' に組んだ）'];
      pickC.forEach(([id, c]) => L.push(id + '\t' + c.name + '\t使える ' + c.n + ' 本'));
      fs.writeFileSync(CHANNELS, L.join('\n') + '\n'); out.push('拾う先を書いた：' + pickC.length + ' 本 → local-only/yt-channels.txt');
    } else out.push('拾う先は既にある（作り直す時は chan --write）');
  }
  return out.join('\n');
}

async function feedOne(ch) {
  if (!CH.test(ch || '')) return 'チャンネルの番号の形が違う';
  const t = Date.now(), r = await feed(ch);
  return r.ok ? '取れた（' + r.how + '）' + r.items.length + ' 本・一番新しい ' + (r.items[0] ? r.items[0].vid + ' ' + r.items[0].pub : '無し') + '・' + (Date.now() - t) + 'ms'
    : '取れない ' + r.why + '・' + (Date.now() - t) + 'ms';
}

function useByDay() {
  const st = readJson(STATE, newState()), byVid = new Map(); readDb().forEach(r => { if (r.vid) byVid.set(r.vid, r); });
  const d = {}; Object.entries(st.picked || {}).forEach(([v, p]) => { const r = byVid.get(v); const x = d[p.day] = d[p.day] || { kicked: 0, arrived: 0, cost: 0, inTok: 0, outTok: 0 };
    x.kicked++; if (!r) return; x.arrived++; const u = r.use || {}; if (typeof u.cost === 'number') x.cost += u.cost;
    if (u.usage) { x.inTok += (u.usage.input_tokens || 0) + (u.usage.cache_read_input_tokens || 0) + (u.usage.cache_creation_input_tokens || 0); x.outTok += u.usage.output_tokens || 0; } });
  return Object.keys(d).sort().map(k => k + '\t起こした ' + d[k].kicked + '・届いた ' + d[k].arrived + '・cost $' + d[k].cost.toFixed(4) + '・入 ' + d[k].inTok + '・出 ' + d[k].outTok).join('\n') || '（まだ無い）';
}

if (require.main === module) {
  const a = process.argv[2] || '';
  const job = a === 'chan' ? chan() : a === 'feed' ? feedOne(process.argv[3]) : a === '--use' ? Promise.resolve(useByDay())
    : runDay(a === '--plan' ? 'plan' : a === '--notify' ? 'notify' : 'day');
  job.then(r => process.stdout.write(r + '\n'), e => { log('落ちた ' + String(e && e.message || e).slice(0, 160)); process.stdout.write('落ちた ' + (e && e.message || e) + '\n'); process.exitCode = 1; });
}
module.exports = { parseRss, usable, baseExtra };
