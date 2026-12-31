#!/usr/bin/env node
// nagasu-1992.js — 紙 1992：見張りの写しの「前」（main の今の字）と「後」（kugiri を当てた字）に、同じ hook の JSON を流して並べる試し。
//   命令は走らせない（見張りの台本に stdin で JSON を渡すだけ）。本物の ~/.claude/hooks-w1166 は読むだけ（一時の置き場へ写して、写しを走らせる）。
//   使い方：
//     node nagasu-1992.js kumi            … w1910-gokenchi/kumi.json の 41 組（倉から取り出した物）＋ kumi-1992.json を前・後で流す → kekka-kumi.md
//     node nagasu-1992.js kiroku [日…]     … ~/.claude/hooks-w1166/block-wait.log の「弾いた」行（既定 12-29 12-30 12-31）の命令を前・後の block-wait に流す → kekka-kiroku.md
//     node nagasu-1992.js onaji [人数] [回] … kumi-1992.json の組を 12 人（既定）が同時に流す。回ごとに判じが一人も食い違わないかを見る
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const HERE = __dirname, TOP = path.join(HERE, '..');
const SRC = path.join(os.homedir(), '.claude', 'hooks-w1166');
const mode = process.argv[2] || 'kumi';
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'w1992-'));
const BA = {};
for (const k of ['mae', 'ato']) {
  const M = path.join(TMP, k); fs.mkdirSync(M);
  for (const n of fs.readdirSync(SRC)) if (/\.js$/.test(n)) fs.copyFileSync(path.join(SRC, n), path.join(M, n));
  fs.copyFileSync(path.join(TOP, 'mae', 'block-wait.js'), path.join(M, 'block-wait.js'));   // 前も後も main の今の字（紙 1980）を元にする
  if (k === 'ato') { for (const n of ['block-wait.js', 'kugiri.js', 'butsukari.js']) fs.copyFileSync(path.join(TOP, 'ato', n), path.join(M, n)); if (process.env.W1996_KUGIRI_1992) fs.copyFileSync(path.join(TOP, 'mae', 'kugiri-1992.js'), path.join(M, 'kugiri.js')); }   // 紙 1996：W1996_KUGIRI_1992=1 で後の kugiri を紙 1992 の字にする（代入の直しの前と比べる）
  else { fs.copyFileSync(path.join(TOP, 'mae', 'butsukari.js'), path.join(M, 'butsukari.js')); }
  BA[k] = M;
}
const HOME = path.join(TMP, 'home'); fs.mkdirSync(path.join(HOME, '.claude', 'skills'), { recursive: true });
function env(extra) {
  const e = Object.assign({}, process.env, { W1806_KABE_DIR: path.join(TMP, 'kabe'), TOME_LOG: path.join(TMP, 'tome.log'), KNS_LOG: path.join(TMP, 'kns.log'), TM_HOME: HOME, BUTSUKARI_DIR: path.join(TMP, 'bk-none'), BUTSUKARI_DIRTY: 'all' }, extra || {});
  for (const k of ['MT_WIDE', 'BUTSUKARI_NOW', 'BUTSUKARI_WAKU', 'BUTSUKARI_SID', 'BUTSUKARI_OTOSU']) if (!(extra && k in extra)) delete e[k];
  return e;
}
function run1(M, script, args, payload, extra) {
  return new Promise(res => {
    const ch = cp.spawn(process.execPath, [path.join(M, script)].concat(args || []), { env: env(extra), windowsHide: true });
    let so = '', se = ''; ch.stdout.on('data', d => so += d); ch.stderr.on('data', d => se += d);
    const tm = setTimeout(() => { try { ch.kill(); } catch (e) { } }, 8500);
    ch.on('close', code => {
      clearTimeout(tm);
      let tome = false, ji = '', naoshi = false, nji = '';
      if (code === 2) { tome = true; ji = se; }
      else { const s = so.trim(); if (s) { try { const h = JSON.parse(s).hookSpecificOutput; if (h && h.permissionDecision === 'deny') { tome = true; ji = String(h.permissionDecisionReason || ''); } else if (h && h.updatedInput) { naoshi = true; nji = String(h.additionalContext || h.permissionDecisionReason || ''); } } catch (e) { } } }
      // 紙 1996：naoshi＝止めずに字を直して通した（紙 1980 の道具の時間切れを縮める・紙 1914 の秒を足す）。止めた（tome）とは分けて数える
      res({ mihari: script, tome, ji: ji.replace(/\s+/g, ' ').slice(0, 160), naoshi, nji: nji.replace(/\s+/g, ' ').slice(0, 160), ochita: code !== 0 && code !== 2 });
    });
    ch.stdin.on('error', () => { }); ch.stdin.end(JSON.stringify(payload));
  });
}
async function pool(items, n, f) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await f(items[k], k); } })); return out; }

function butsukariBa(M, k, tag) {
  const bk = path.join(TMP, 'bk-' + tag); fs.mkdirSync(path.join(bk, 'fuda'), { recursive: true }); fs.mkdirSync(path.join(bk, 'iki'), { recursive: true });
  const repo = path.join(TMP, 'repo-' + tag); fs.mkdirSync(path.join(repo, '.git'), { recursive: true });
  const B = require(path.join(M, 'butsukari.js'));
  const now = new Date();
  for (const f of (k.fuda || [])) {
    const p = B.seiki(path.join(repo, f.file));
    fs.mkdirSync(path.dirname(path.join(repo, f.file)), { recursive: true });
    const w = f.waku === 'mado' ? 'mado' : 'w' + f.waku;
    const o = (w + '-' + f.sid.replace(/[^A-Za-z0-9]/g, '').slice(0, 12)).toLowerCase();
    const ff = path.join(bk, 'fuda', crypto.createHash('sha1').update(p).digest('hex').slice(0, 16) + '.json');
    fs.writeFileSync(ff, JSON.stringify({ o, w, s: f.sid.slice(0, 4), p, t: now.getTime() - 60e3 })); fs.utimesSync(ff, now, now);
    const iki = path.join(bk, 'iki', o + '.json'); fs.writeFileSync(iki, JSON.stringify({ w, s: f.sid.slice(0, 4) })); fs.utimesSync(iki, now, now);
  }
  return { bk, repo };
}
let seq = 0;
async function nagasu(M, k) {
  const tag = (M === BA.mae ? 'mae-' : 'ato-') + k.id + '-' + (seq++);
  const me = k.me || { waku: '1910', sid: 'tameshi0000000000' };
  const ba = butsukariBa(M, k, tag);
  const p = { session_id: me.sid, transcript_path: me.waku === 'mado' ? path.join(TMP, 'projects', 'mado', 't.jsonl') : path.join(TMP, 'nidaime-jobs', me.waku + '-tameshi', 't.jsonl'), cwd: ba.repo, hook_event_name: 'PreToolUse', tool_name: k.tool, tool_input: {} };
  if (k.tool === 'Bash' || k.tool === 'PowerShell') { p.tool_input.command = k.command; if (k.timeout) p.tool_input.timeout = k.timeout; }
  if (k.tool === 'Grep') { p.tool_input.pattern = 'x'; p.tool_input.path = k.path; }
  if (k.tool === 'Write') { p.tool_input.file_path = path.join(ba.repo, k.file); p.tool_input.content = 'x'; }
  const bx = { BUTSUKARI_DIR: ba.bk };
  let rs;
  if (k.tool === 'Bash' || k.tool === 'PowerShell') rs = await Promise.all([run1(M, 'block-wait.js', [], p), run1(M, 'kan-no-shiri.js', [], p), run1(M, 'butsukari.js', ['pre'], p, bx)]);
  else if (k.tool === 'Grep') rs = [await run1(M, 'grep-gate.js', [], p)];
  else rs = [await run1(M, 'butsukari.js', ['pre'], p, bx)];
  const deta = rs.some(r => r.tome && r.ji.includes(k.key));
  const nao = rs.find(r => r.naoshi);   // 紙 1996：止めずに直して通した見張り（止まるべき組で、止めの代わりに直した時は「直して通す」に数え、見逃しにも合っているにも入れない）
  const hantei = k.expect === 'onaji' ? (rs.some(r => r.tome) ? '止め' : '通し') : k.expect === 'tomeru' ? (deta ? '合っている' : nao ? '直して通す' : '見逃し') : (deta ? '止めすぎ' : '合っている');
  return { id: k.id, mihari: k.mihari, expect: k.expect, hantei, ji: (rs.find(r => r.tome && r.ji.includes(k.key)) || {}).ji || (nao && hantei === '直して通す' ? '直した：' + nao.nji : ''), hoka: rs.filter(r => r.tome && !r.ji.includes(k.key)).map(r => r.mihari), ochita: rs.filter(r => r.ochita).map(r => r.mihari) };
}
const esc = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, '⏎');
const kazu = out => { const s = { 合っている: 0, 止めすぎ: 0, 見逃し: 0, 直して通す: 0 }; for (const r of out) if (r.hantei in s) s[r.hantei]++; return s; };

async function kumi() {
  const k41 = JSON.parse(fs.readFileSync(path.join(HERE, 'kumi-41.json'), 'utf8')).kumi;
  const k92 = JSON.parse(fs.readFileSync(path.join(HERE, 'kumi-1992.json'), 'utf8')).kumi;
  const k96 = JSON.parse(fs.readFileSync(path.join(HERE, 'kumi-1996.json'), 'utf8')).kumi;   // 紙 1996：頭に代入の付いた 6 組
  const only = process.argv.slice(3);   // 紙 1996：node nagasu-1992.js kumi 41 … で組を選ぶ（25 秒で終わる束に分ける）
  const all = k41.map(k => Object.assign({ set: '41' }, k)).concat(k92.map(k => Object.assign({ set: '1992' }, k)), k96.map(k => Object.assign({ set: '1996' }, k))).filter(k => !only.length || only.includes(k.set));
  const mae = await pool(all, 12, k => nagasu(BA.mae, k)), ato = await pool(all, 12, k => nagasu(BA.ato, k));
  let md = '# 紙 1992：組を前（main の今の字）と後（kugiri を当てた字）に流した数\n\n';
  for (const set of ['41', '1992', '1996']) {
    if (!all.some(k => k.set === set)) continue;
    const ix = all.map((k, i) => i).filter(i => all[i].set === set);
    const a = kazu(ix.map(i => mae[i])), b = kazu(ix.map(i => ato[i]));
    md += '- 組 ' + set + '（' + ix.length + ' 件）：前 合っている ' + a.合っている + '・止めすぎ ' + a.止めすぎ + '・見逃し ' + a.見逃し + '・直して通す ' + a.直して通す + ' → 後 合っている ' + b.合っている + '・止めすぎ ' + b.止めすぎ + '・見逃し ' + b.見逃し + '・直して通す ' + b.直して通す + '\n';
  }
  md += '- 落ちた見張り：前 ' + mae.filter(r => r.ochita.length).length + '・後 ' + ato.filter(r => r.ochita.length).length + '\n\n| 組 | id | 見張り | 期待 | 前 | 後 | 後で止めた字（頭） |\n|---|---|---|---|---|---|---|\n';
  all.forEach((k, i) => { md += '| ' + [k.set, k.id, k.mihari, k.expect === 'tomeru' ? '止まる' : '通る', mae[i].hantei, ato[i].hantei, ato[i].ji.slice(0, 60)].map(esc).join(' | ') + ' |\n'; });
  fs.writeFileSync(path.join(HERE, only.length ? 'kekka-kumi-' + only.join('_') + '.md' : 'kekka-kumi.md'), md);
  console.log(md.split('\n').slice(2, 6).join('\n'));
  for (const set of ['41', '1992', '1996']) all.forEach((k, i) => { if (k.set === set && (mae[i].hantei !== ato[i].hantei || ato[i].hantei !== '合っている')) console.log(set + ' #' + k.id + ' ' + k.mihari + ' 前 ' + mae[i].hantei + ' 後 ' + ato[i].hantei + ' ' + ato[i].ji.slice(0, 50)); });
}

async function kiroku() {
  // 紙 1996：--na で名の決めの行だけ（kiroku-kime-1996.js）・--taba i/n で違う字を n 束に分けた i 番目だけ（25 秒で終わる束）。束ごとに kekka-kiroku-*.json を残し、matome-kiroku-1996.js が並べる
  const rest = process.argv.slice(3), na = rest.includes('--na'), tb = (rest.find(a => /^--taba=?[0-9]+\/[0-9]+$/.test(a)) || '').replace(/^--taba=?/, '') || (rest.includes('--taba') ? rest[rest.indexOf('--taba') + 1] : '');
  const dl = rest.filter(a => /^[0-9]{2}-[0-9]{2}$/.test(a));
  const days = dl.length ? dl : ['12-29', '12-30', '12-31'];
  const { NA_NO_KIME } = require(path.join(HERE, 'kiroku-kime-1996.js'));
  const lines = fs.readFileSync(path.join(SRC, 'block-wait.log'), 'utf8').split(/\r?\n/);
  const cmds = new Map();
  for (const l of lines) {
    const m = /^([0-9]{2}-[0-9]{2}) [0-9:]{8}  弾いた（(.*)$/.exec(l); if (!m || !days.includes(m[1])) continue;
    let depth = 1, i = 0; const s = m[2];
    for (; i < s.length && depth > 0; i++) { if (s[i] === '（') depth++; else if (s[i] === '）') depth--; }
    const why = s.slice(0, i - 1), c = s.slice(i).replace(/ \(js\)$/, '');
    if (!c) continue;
    if (na && !NA_NO_KIME.test(why)) continue;
    const e = cmds.get(c) || { c, why, n: 0 }; e.n++; cmds.set(c, e);
  }
  let items = [...cmds.values()];
  const zenbu = items.length;
  if (tb) { const [ti, tn] = tb.split('/').map(Number); items = items.filter((x, i) => i % tn === ti - 1); }
  const p = c => ({ session_id: 'kiroku1992', transcript_path: path.join(TMP, 'nidaime-jobs', '1992-kiroku', 't.jsonl'), cwd: TMP, hook_event_name: 'PreToolUse', tool_name: /^(Start-Sleep|Get-|Set-|\$|powershell)/i.test(c) ? 'PowerShell' : 'Bash', tool_input: { command: c } });
  const mae = await pool(items, 12, x => run1(BA.mae, 'block-wait.js', [], p(x.c)));
  const ato = await pool(items, 12, x => run1(BA.ato, 'block-wait.js', [], p(x.c)));
  const sum = (arr, f) => items.reduce((a, x, i) => a + (f(arr[i]) ? x.n : 0), 0);
  const kawatta = items.map((x, i) => ({ x, a: mae[i], b: ato[i] })).filter(r => r.a.tome !== r.b.tome || (r.a.tome && r.b.tome && r.a.ji.slice(0, 30) !== r.b.ji.slice(0, 30)));
  let md = '# 紙 1992：block-wait.log（' + days.join('・') + '）の「弾いた」の命令を前と後に流した数\n\n';
  md += '- 行 ' + items.reduce((a, x) => a + x.n, 0) + '（命令の字は 120 字で切れている・違う字 ' + items.length + '）\n';
  md += '- 前で止まる ' + sum(mae, r => r.tome) + '・後で止まる ' + sum(ato, r => r.tome) + '（落ちた：前 ' + sum(mae, r => r.ochita) + '・後 ' + sum(ato, r => r.ochita) + '）\n';
  md += '- 前と後で変わった違う字 ' + kawatta.length + '（下に並べる。命令の字は 80 字まで）\n\n| 回 | 記録の訳 | 前 | 後 | 命令（頭 80 字） |\n|---|---|---|---|---|\n';
  for (const r of kawatta) md += '| ' + [r.x.n, r.x.why.slice(0, 30), r.a.tome ? '止め：' + r.a.ji.slice(5, 35) : '通す', r.b.tome ? '止め：' + r.b.ji.slice(5, 35) : '通す', r.x.c.slice(0, 80)].map(esc).join(' | ') + ' |\n';
  if (na || tb) {   // 紙 1996：命令の字を含むので倉には置かず、%TEMP%/w1996-kiroku/ に束ごとの JSON と md を置く（数は matome-kiroku-1996.js が倉へ）
    const OUT = path.join(os.tmpdir(), 'w1996-kiroku'); fs.mkdirSync(OUT, { recursive: true });
    const nm = 'kiroku-' + days.join('_') + (na ? '-na' : '') + (tb ? '-taba' + tb.replace('/', 'of') : '');
    fs.writeFileSync(path.join(OUT, nm + '.json'), JSON.stringify({ days, na, taba: tb, zenbu, items: items.map((x, i) => ({ c: x.c, why: x.why, n: x.n, mae: { tome: mae[i].tome, ji: mae[i].ji, ochita: mae[i].ochita }, ato: { tome: ato[i].tome, ji: ato[i].ji, ochita: ato[i].ochita } })) }));
    fs.writeFileSync(path.join(OUT, nm + '.md'), md);
    console.log(md.split('\n').slice(2, 5).join('\n') + '\n束の置き場：' + path.join(OUT, nm + '.json'));
    return;
  }
  fs.writeFileSync(path.join(HERE, 'kekka-kiroku-' + days.join('_') + '.md'), md);
  console.log(md.split('\n').slice(2, 5).join('\n'));
}

async function onaji() {
  const nin = Number(process.argv[3] || 12), kai = Number(process.argv[4] || 2);
  // 紙 1996：kumi-1996.json の 6 組も入れる。--taba i/n で組を n 束に分けた i 番目だけ流す（同時の人数は nin のまま・25 秒で終わる束）
  const tbi = process.argv.indexOf('--taba'), tb = tbi > 0 ? process.argv[tbi + 1] : '';
  let k92 = JSON.parse(fs.readFileSync(path.join(HERE, 'kumi-1992.json'), 'utf8')).kumi.concat(JSON.parse(fs.readFileSync(path.join(HERE, 'kumi-1996.json'), 'utf8')).kumi).filter(k => k.tool === 'Bash' || k.tool === 'PowerShell');
  if (tb) { const [ti, tn] = tb.split('/').map(Number); k92 = k92.filter((k, i) => i % tn === ti - 1); }
  const base = await pool(k92, 12, k => nagasu(BA.ato, k));
  let md = '# 紙 1992：' + nin + ' 人同時 × ' + kai + ' 回（後の字・kumi-1992 と kumi-1996 の Bash／PowerShell ' + k92.length + ' 組' + (tb ? '・束 ' + tb : '') + '）\n\n';
  for (let r = 1; r <= kai; r++) {
    const bmap = new Map(k92.map((k, i) => [k.id, base[i].hantei]));
    const jobs = []; for (let h = 0; h < nin; h++) for (const k of k92) jobs.push({ h, k: k.me ? k : Object.assign({}, k, { me: { waku: String(2000 + h), sid: 'onaji' + r + 'x' + h + 'zzzzzzzz' } }) });
    const t0 = Date.now();
    const out = await pool(jobs, nin, j => nagasu(BA.ato, j.k));
    const ng = out.filter((o, i) => o.hantei !== bmap.get(jobs[i].k.id)).length;
    const ochi = out.filter(o => o.ochita.length).length;
    md += '- ' + r + ' 回目：判じ ' + out.length + '・一人で流した時と食い違い ' + ng + '・落ちた ' + ochi + '・' + Math.round((Date.now() - t0) / 1000) + ' 秒\n';
  }
  fs.writeFileSync(path.join(HERE, tb ? 'kekka-onaji-taba' + tb.replace('/', 'of') + '.md' : 'kekka-onaji.md'), md);
  console.log(md);
}
({ kumi, kiroku, onaji })[mode]().then(() => console.log('一時の置き場（消さずに残す）：' + path.basename(TMP)));
