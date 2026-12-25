// tools/x-text.js — 枠 890（2026-12-17）：動画の無い X の投稿の「文」を src.txt にする（x-honyaku.yml の音を取る段が動画を取れない時の道）。
//   20:40 の要点は、動画の無い投稿（見出しとリンクだけ）で「動画が取れない」と落ち、本人には要点も落ちた知らせも届かなかった。
//   使い方：node tools/x-text.js <X の投稿の URL>   → src.txt（投稿の文＋リンク先のページの頭）と lang.txt（「<言語> 1.00 0」）を書く。文が取れなければ終了 1。
//   読む先：fxtwitter の状態の API（鍵なし・公開の投稿だけ。動画の道と同じ）と、投稿の中の最初のリンク（x.com・t.co の先の x.com は除く）。リンク先は 2MB・20 秒まで・頭の 8000 字。
'use strict';
const fs = require('fs');
const UA = 'koushu-honyaku';
const u = String(process.argv[2] || '');
const id = (/\/status\/([0-9]{5,25})/.exec(u) || [])[1];
if (!id) { console.log('投稿の番号が無い'); process.exit(1); }

const ent = s => String(s || '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&mdash;/g, '—').replace(/&hellip;/g, '…')
  .replace(/&#([0-9]{1,6});/g, (m, n) => { try { return String.fromCodePoint(+n); } catch (e) { return ' '; } })
  .replace(/&#x([0-9a-f]{1,6});/gi, (m, n) => { try { return String.fromCodePoint(parseInt(n, 16)); } catch (e) { return ' '; } });
function htmlText(h) {
  const title = ent((/<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']*)["']/i.exec(h) || /<title[^>]*>([^<]*)<\/title>/i.exec(h) || [])[1] || '').trim();
  const desc = ent((/<meta[^>]+(?:property=["']og:description["']|name=["']description["'])[^>]*content=["']([^"']*)["']/i.exec(h) || [])[1] || '').trim();
  let b = h.replace(/<(script|style|noscript|svg|nav|header|footer|aside|form)[\s\S]*?<\/\1>/gi, ' ');
  const art = /<article[\s\S]*?<\/article>/i.exec(b); if (art && art[0].length > 500) { b = art[0]; }
  b = ent(b.replace(/<br\s*\/?>|<\/(p|div|li|h[1-6])>/gi, '\n').replace(/<[^>]+>/g, ' ')).replace(/[ \t\u3000]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  return { title, desc, body: b.slice(0, 8000) };
}
async function get(url, ms, max) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ja,en;q=0.8' }, redirect: 'follow', signal: AbortSignal.timeout(ms) });
  const buf = Buffer.from(await r.arrayBuffer()).subarray(0, max);
  return { ok: r.ok, url: r.url, type: String(r.headers.get('content-type') || ''), text: buf.toString('utf8') };
}
(async () => {
  let t = null;
  try { const r = await get('https://api.fxtwitter.com/status/' + id, 30000, 2e6); t = JSON.parse(r.text).tweet; } catch (e) { console.log('投稿が読めない（' + String(e.message).slice(0, 60) + '）'); process.exit(1); }
  if (!t) { console.log('投稿が無い（消えたか鍵つき）'); process.exit(1); }
  const text = String((t.raw_text && t.raw_text.text) || t.text || '').trim();
  const quote = t.quote ? String(t.quote.text || '').trim() : '';
  // 枠 937：X の「記事」だけの投稿は、文が t.co のリンク一つで、中身は article に入っている（リンク先は x.com の中なので下の道では読まない）
  const art = t.article || (t.quote && t.quote.article) || null;
  const artBody = art ? (((art.content || {}).blocks || []).map(b => String(b.text || '').trim()).filter(Boolean).join('\n') || String(art.preview_text || '').trim()).slice(0, 20000) : '';
  const bare = (text + quote).replace(/https?:\/\/[^\s<>"']+/g, '').trim();
  if (!text && !quote && !artBody) { console.log('投稿に文が無い'); process.exit(1); }
  const parts = ['【投稿】' + (t.author && t.author.name ? '（' + t.author.name + '）' : ''), text];
  if (quote) { parts.push('', '【引用している投稿】', quote); }
  if (artBody) { parts.push('', '【X の記事】' + String(art.title || '').trim(), artBody); console.log('記事を読んだ：' + artBody.length + '字'); }
  let linkBody = '';
  const links = (text + '\n' + quote).match(/https?:\/\/[^\s<>"']+/g) || [];
  const link = links.find(l => !/^https?:\/\/(www\.)?(x|twitter)\.com\//i.test(l));
  if (link) {
    try {
      const p = await get(link, 20000, 2e6);
      if (/^https?:\/\/(www\.)?(x|twitter)\.com\//i.test(p.url)) { console.log('リンクは X の中（読まない）'); }
      else if (p.ok && /html/i.test(p.type)) { const h = htmlText(p.text); linkBody = h.title + h.desc + h.body; parts.push('', '【リンク先】' + p.url, h.title, h.desc, '', h.body); console.log('リンク先を読んだ：' + h.body.length + '字'); }
      else { console.log('リンク先が読めない（' + (p.ok ? p.type.slice(0, 30) : '落ち') + '）'); }
    } catch (e) { console.log('リンク先が読めない（' + String(e.message).slice(0, 60) + '）'); }
  }
  if (!bare && !artBody && !linkBody.trim()) { console.log('投稿の中身がリンクだけで、その先も読めない'); process.exit(1); }   // 枠 937：リンク一つだけを訳す段へ渡さない
  fs.writeFileSync('src.txt', parts.filter(x => x !== undefined).join('\n').trim() + '\n');
  fs.writeFileSync('lang.txt', (String(t.lang || '?').slice(0, 5) || '?') + ' 1.00 0');
  console.log('投稿の文を使う：' + text.length + '字' + (link ? '・リンク 1' : ''));
})();
