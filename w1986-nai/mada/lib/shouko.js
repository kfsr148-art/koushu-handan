'use strict';
// shouko.js — 紙 1829（案 #172）：返しの中の「済んでいない」の言い切り（tsukamu）と、同じ番の中で今の様子を見た記録（miru）を突き合わせる。
//   元 stale_claim.py との違い：
//   - 表は日本語（iikata.js）。引いた字（「」『』“” "" `` と ``` の塊・> の行）・表の行・MARK: の行・「残り」の一覧の下は見ない（:222〜289 と同じ考えに「」と一覧を足した）。
//   - 元は言い切りが 2 つ以上で止める（:367）。紙 1829 は一つでも、言っている物を見ていなければ止める。そのかわり何の事か分からない言い切りは止めず「確かめられず」。
//   - 元は今の番に道具が一つでもあれば通す（:197〜214・:133〜139 は Bash なら何でも shell）。ここは言い切りごとに「言っている物」を見た道具を探す：
//       git の種（押した・main・commit）→ git / gh / push-mine / git-heavy の命令か GitHub の MCP
//       kumo の種（雲の走り・待ち）→ gh / curl / WebFetch / GitHub の MCP / 雲を見る台本（kumo・ci・run の名の付く台本）
//       字の鍵（`…` の中・ファイルの名・commit の番号）→ その鍵が入力か返りに出てくる道具（Read・Glob・Grep・Bash・PowerShell など）
//   - 会話の記録・memory を読んだのは証拠にしない（元 :77〜80 と同じ）。下請け（Agent・Task）の答えも証拠にしない（元 :141〜143）。
const { IIKATA, SHOUJIKI, KOREKARA, MOSHI, TOI, MAE, ICHIRAN_MIDASHI, NAI, NAI_KEKKA, NAI_KIME } = require('./iikata');

const SNAPSHOT = /\.jsonl\b|[\\/]\.claude[\\/]projects[\\/]|[\\/]memory[\\/]|\.claude[\\/]history/i;

function hikiNuki(line) {
  // 引いた字を外す（中に言い切りがあっても見ない）。強めの ** は外して中身を残す
  let s = line.replace(/\*\*([^*\n]+)\*\*/g, '$1');
  s = s.replace(/「[^」\n]*」|『[^』\n]*』|“[^”\n]*”|"[^"\n]*"|`[^`\n]*`/g, ' ');
  return s;
}

// 紙 1986：「無い」を見る字。`…` と、すぐ後に が・は・も・という が続く「…」は名として〔名〕に置き替え、ほかの引いた字は外す
function naiNoJi(line) {
  let s = line.replace(/\*\*([^*\n]+)\*\*/g, '$1');
  s = s.replace(/`[^`\n]*`/g, '〔名〕');
  s = s.replace(/「[^」\n]*」(?=\s?(?:が|は|も|という|と言う|の行|の字|の名))/g, '〔名〕');
  s = s.replace(/「[^」\n]*」|『[^』\n]*』|“[^”\n]*”|"[^"\n]*"/g, ' ');
  return s;
}

// 返しの字 → 言い切りの並び [{ na, shu, bun, kagi:[] }]
function tsukamu(text) {
  const out = [];
  const t = String(text || '').replace(/```[\s\S]*?```/g, '\n');
  let ichiran = false; // 「残り」の見出しの下（次の見出しか空行まで）
  for (const raw of t.split('\n')) {
    const line = raw.trim();
    if (!line) { ichiran = false; continue; }
    const midashi = /^#{1,6}\s/.test(line) || /^\*\*[^*]+\*\*[:：]?\s*$/.test(line) || /^[^\s|。]{1,20}[:：]\s*$/.test(line);
    if (midashi) { ichiran = ICHIRAN_MIDASHI.test(line); continue; }
    if (ichiran) continue;
    if (line.startsWith('>') || line.startsWith('|') || /^MARK:/.test(line)) continue;
    if (/^[-*・]?\s*\**(?:残り|やり残し|残っている物)\**[:：]/.test(line)) continue;
    for (const b of line.split(/(?<=[。！？])/)) {
      const bun = b.trim(); if (!bun) continue;
      const naka = hikiNuki(bun);
      let madaAtta = false;
      for (const setsu of naka.split(/[、。，,]/)) {
        const hit = IIKATA.find(([, re]) => re.test(setsu));
        if (!hit) continue;
        if (SHOUJIKI.test(setsu) || KOREKARA.test(naka) || MOSHI.test(setsu) || TOI.test(bun) || MAE.test(naka)) continue;
        // 「X に残っている」は跡・記録の在りか（取りやめた仕事の commit がどこにあるか等）で、済んでいない事の言い切りではない（紙 1829 の新しい 50 本で読んだ誤り 1）
        // 画面の釦・キーを押していない話は git の押しではない（紙 1829 の新しい 50 本で読んだ誤り）
        if (hit[0] === '押していない' && /釦|ボタン|画面|キー|クリック/.test(bun)) continue;
        if (hit[0] === '残っている' && /に残って/.test(setsu) && !/が/.test(setsu)) continue;
        out.push({ na: hit[0], shu: hit[2] || shuNoMikata(bun), bun, kagi: kagiDasu(bun) });
        madaAtta = true;
        break;
      }
      if (madaAtta) { madaAtta = false; continue; }
      // 紙 1986（案 #415）：#172 の言い方に当たらなかった文だけ、「無い・見つからない」の言い切りを見る
      const nj = naiNoJi(bun);
      for (const setsu of nj.split(/[、。，,]/)) {
        let hit = null, m = null;
        for (const [na, re] of NAI) { const x = re.exec(setsu); if (x) { hit = na; m = x; break; } }
        if (!hit) continue;
        const ato = setsu.slice(m.index + m[0].length);
        if (NAI_KIME.test(ato)) continue;
        if (/推し量|と思い|と思う|と見ます|と読みます|らしい|ようです|みたいです|たぶん|多分|おそらく|恐らく/.test(bun)) continue; // 見込み（紙 1986 する事 3）
        if (/｜/.test(line)) continue; // 全角の ｜ で切った表の行（紙 1986 の直しに使った本で読んだ誤り）
        if (SHOUJIKI.test(setsu) || KOREKARA.test(nj) || MOSHI.test(setsu) || TOI.test(bun) || MAE.test(nj)) continue;
        out.push({ na: hit, shu: NAI_KEKKA.test(setsu) ? 'nai-kekka' : 'nai', bun, kagi: kagiDasu(bun), kagiH: naiKagi(bun) });
        break;
      }
    }
  }
  return out;
}

function shuNoMikata(bun) {
  if (/push|origin|main\b|commit|コミット|\b[0-9a-f]{7,40}\b|押せ(?:て|た|ませ)|押して(?:い|お)?(?:ない|ませ)|に押/i.test(bun)) return 'git';
  if (/雲|CI|走り|検査と配信|queued|in_progress|workflow/i.test(bun)) return 'kumo';
  return 'ari';
}

function kagiDasu(bun) {
  const k = new Set();
  for (const m of bun.matchAll(/`([^`\n]+)`/g)) {
    const v = m[1].trim().replace(/:\d+(?:[〜~\-–]\d+)?$/, '').replace(/[*?]+/g, '').replace(/[-_.]+$/, '');
    if (v.length >= 3) k.add(v);
    const base = v.split(/[\\/]/).filter(Boolean).pop();
    if (base && base.length >= 3) k.add(base);
  }
  const NAKA = hikiNuki(bun);
  for (const m of NAKA.matchAll(/[A-Za-z0-9_\-.~%]+\.(?:js|json|md|txt|ps1|sh|py|log|html|tsv|png|jsonl|yml|yaml|zip)\b/g)) k.add(m[0]);
  for (const m of NAKA.matchAll(/\b[0-9a-f]{7,40}\b/g)) if (/[a-f]/.test(m[0]) && /\d/.test(m[0])) k.add(m[0]);
  for (const m of NAKA.matchAll(/[A-Za-z0-9_\-]+\/[A-Za-z0-9_\-./]*/g)) if (m[0].length >= 4) k.add(m[0].replace(/\/$/, ''));
  return [...k];
}

function nakami(t) {
  let s; try { s = JSON.stringify(t.input || {}); } catch (e) { s = ''; }
  return s;
}
function meirei(t) { const i = t.input || {}; return String(i.command || i.script || ''); }

const GIT = /\bgit\b|\bgh\b|push-mine|git-heavy|kakari\.js/;
const KUMO = /\bgh\b|\bcurl\b|kumo|\bci\b|run-?list|actions|Invoke-WebRequest|Invoke-RestMethod/i;

// 道具 → 見た印の並び（証拠にならない物は null）
function miru(tools) {
  const out = [];
  for (const t of tools || []) {
    const name = String(t.name || '');
    if (name === 'Agent' || name === 'Task' || /^Task(?:Create|Update|Get|List|Stop|Output)$/.test(name)) continue;
    const inp = nakami(t);
    if (SNAPSHOT.test(inp)) continue;
    if (/^mcp__/.test(name) && /memory/i.test(name)) continue;
    const m = { name, inp, kekka: String(t.kekka || '').slice(0, 200000), git: false, kumo: false };
    if (name === 'Bash' || name === 'PowerShell') { const c = meirei(t); m.git = GIT.test(c); m.kumo = KUMO.test(c); }
    if (/^mcp__.*github/i.test(name)) { m.git = true; m.kumo = true; }
    if (name === 'WebFetch' || name === 'web-fetch') m.kumo = true;
    out.push(m);
  }
  return out;
}

function mitaKa(c, mi) {
  if (c.kagi.length) {
    for (const m of mi) for (const k of c.kagi) if (m.inp.includes(k) || m.inp.includes(k.replace(/\//g, '\\\\')) || m.kekka.includes(k)) return { ok: true, dou: `${m.name} が ${k} を見た` };
  }
  // 置き場を一覧で見た（Glob の型・ls・Get-ChildItem・Test-Path・find・dir に親のフォルダが出る）なら、無い・在るを見た事にする（紙 1829 の B7 の誤り）
  for (const k of c.kagi) {
    const p = k.replace(/\\/g, '/'); const i = p.lastIndexOf('/'); if (i <= 0) continue;
    const oya = p.slice(0, i);
    for (const m of mi) {
      const inp = m.inp.replace(/\\\\/g, '/');
      if (inp.includes(oya) && (m.name === 'Glob' || /\bls\b|Get-ChildItem|\bgci\b|Test-Path|\bfind\b|\bdir\b|\bstat\b|ls-tree|ls-files/.test(inp))) return { ok: true, dou: `${m.name} が ${oya} の一覧を見た` };
    }
  }
  // 名の芯：鍵の中の番号つきの所（例：done-x2041-3 → x2041-3）。同じ仕事の別の跡（走りの記録など）を見ていれば証にする（紙 1829 の新しい 50 本で読んだ誤り）
  for (const k of c.kagi) {
    const shin = (k.split(/[\\/]/).pop().match(/[A-Za-z]*\d+(?:[-_]\d+)*/g) || []).filter(x => x.length >= 5 && /[A-Za-z]/.test(x));
    for (const m of mi) for (const x of shin) if (m.inp.includes(x)) return { ok: true, dou: `${m.name} が ${x} の跡を見た` };
  }
  if (c.shu === 'git') { const m = mi.find(x => x.git); if (m) return { ok: true, dou: `${m.name} で git を見た` }; }
  if (c.shu === 'kumo') { const m = mi.find(x => x.kumo); if (m) return { ok: true, dou: `${m.name} で雲を見た` }; }
  if (!c.kagi.length && c.shu === 'ari') return { ok: null, dou: '何の事か分からない（鍵になる名が無い）' };
  return { ok: false, dou: c.shu === 'git' ? 'この回に git・gh を一度も見ていない' : c.shu === 'kumo' ? 'この回に雲（gh・fetch）を一度も見ていない' : `この回に ${c.kagi.slice(0, 3).join('・')} を見た道具が無い` };
}

// 紙 1986（案 #415・claim-guard.sh の search-tracker.sh と同じ考え）：探した道具（grep・ls・git grep・git ls-tree・読む）の並び。
//   「無い」は記録の中に無い事も言うので、会話の記録・memory を探したのも探した事に数える（#172 の miru とはここが違う）。
//   頁を読む・探すだけの下請け（web-fetch・Explore：この台には WebFetch が無く web-fetch がその代わり）と、その続きの SendMessage は探した事に数える。
//   ほかの下請けの答えは数えない（紙 1986：記録 7 日分の直しに使った 100 本で読んだ誤り 29）。
const SAGASU = /^(?:Grep|Glob|Read|LS|NotebookRead|ToolSearch|WebFetch|web-fetch|WebSearch|Bash|PowerShell|SendMessage)$/;
function sagashi(tools) {
  const out = [];
  for (const t of tools || []) {
    const name = String(t.name || '');
    const yomu = (name === 'Agent' || name === 'Task') && /^(?:web-fetch|Explore)$/.test(String((t.input || {}).subagent_type || ''));
    if (!yomu && !SAGASU.test(name) && !(/^mcp__/.test(name) && !/memory/i.test(name))) continue;
    out.push({ name, inp: nakami(t), kekka: String(t.kekka || '').slice(0, 200000), git: false, kumo: false });
  }
  return out;
}
// 「無い」の頼みの字と突き合わせる鍵：#172 の鍵に、「…」で引いた名を足す（「ずつ」が無い・「にゃ」が無い）。
//   道具と突き合わせるのは #172 の鍵だけ（「…」は調べの答えでは言い替えた考えの事が多い：紙 1986 の直しに使った 250 本で読んだ誤り 27）
function naiKagi(bun) {
  const k = new Set(kagiDasu(bun));
  for (const m of String(bun).matchAll(/「([^」\n]{1,40})」/g)) { const v = m[1].trim(); if (v.length >= 1) k.add(v); }
  return [...k];
}
function mitaNai(c, sa, tanomi) {
  // 頼みの字の中に渡された物（見直す字・貼られた頁）を読んで言った物：名が頼みの字に在るか、名の無い言い切りで道具を一つも使っていない番なら通す
  //   （紙 1986：記録 7 日分の 250〜500 本目で読んだ誤り 26。名が頼みにも道具にも無い物は止める）
  const T = String(tanomi || '');
  const kh = c.kagiH || c.kagi;
  if (T && kh.length && kh.every(k => T.includes(k))) return { ok: true, dou: '頼みの字の中を読んだ' };
  if (T && !kh.length && !sa.length) return { ok: true, dou: '頼みの字の中を読んだ（名の無い言い切り）' };
  if (c.kagi.length) {
    const v = mitaKa(Object.assign({}, c, { shu: 'nai' }), sa);
    if (v.ok === true) return v;
    if (c.shu === 'nai-kekka' && sa.length) return { ok: true, dou: `${sa[0].name} を走らせた跡が在る` };
    // 「頁に X は無い」：読んだ頁に無い名は返りにも出ないので、その番に頁を読んでいれば通す（紙 1986 の直しに使った 100 本で読んだ誤り）
    const yonda = sa.find(m => /^(?:WebFetch|web-fetch|WebSearch|Agent|Task|SendMessage)$/.test(m.name) || /^mcp__/.test(m.name));
    if (yonda && /頁|ページ|公式|記事|文書|docs|説明書|一覧/i.test(c.bun)) return { ok: true, dou: `${yonda.name} で頁を読んだ` };
    return { ok: false, dou: `この番に ${c.kagi.slice(0, 3).join('・')} を探した道具（grep・ls・git grep・git ls-tree・読む）が無い` };
  }
  if (sa.length) return { ok: true, dou: c.shu === 'nai-kekka' ? `${sa[0].name} を走らせた跡が在る` : `${sa[0].name} で探した` };
  return { ok: false, dou: 'この番に探した道具（grep・ls・git grep・git ls-tree・読む）が一つも無い' };
}

// { tomeru, ng:[], ok:[], wakarazu:[] }  ng・ok の物の shu が 'nai'・'nai-kekka' なら紙 1986 の「無い」の言い切り
function kensa(kaeshi, tools, tanomi) {
  const cl = tsukamu(kaeshi);
  const mi = miru(tools);
  const sa = sagashi(tools);
  const r = { tomeru: false, ng: [], ok: [], wakarazu: [], kazu: cl.length };
  for (const c of cl) {
    const v = /^nai/.test(c.shu) ? mitaNai(c, sa, tanomi) : mitaKa(c, mi);
    const x = Object.assign({}, c, { dou: v.dou });
    if (v.ok === true) r.ok.push(x); else if (v.ok === null) r.wakarazu.push(x); else r.ng.push(x);
  }
  r.tomeru = r.ng.length > 0;
  return r;
}

module.exports = { tsukamu, miru, kensa, kagiDasu, mitaKa, sagashi, mitaNai, naiNoJi, naiKagi };
