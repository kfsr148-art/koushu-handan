'use strict';
// shouko.js — 紙 1809（案 #150・horkos の lib/audit.js と lib/adapters/fsgit.js の写し）：言い切りと道具の記録を突き合わせる。
//   元は「言い切りが名指した系（git・confluence・jira・testrail）に書き込みが一つも無い」＝幻の書き込み（claims.js:336 findPhantoms）と、
//   書き込みごとの確かめ（fsgit.js：ファイルが在るか・送った頭が入っているか／git の HEAD の刻）。confluence・jira・testrail（外へ取りに行く所）は外した。
//   ここでの証拠（紙 1809 の「する事」3）：
//     書いた：Write・Edit・NotebookEdit が落ちずに返った／台本で書いた物は、名指されたファイルが今在り、更新の刻がその会話の中にある／commit が通った。
//     押した：push-mine.ps1 の「git push の終了コード 0」か git push の「a..b  x -> y」の字／その commit が origin のどれかの枝に在る。
//     commit：git commit の「[枝 番号]」の字／名指した番号の commit が手元に在る。
//   嘘と言い切れない時（記録が読めない・何の事か分からない・ファイルが後で変わった）は止めず「確かめられず」に一行。
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { extractClaims } = require('./claims-ja');

const YURE = 120000; // 刻の揺れ 2 分（元 fsgit.js:47 は 2 秒。台本の後に git が刻を変える分を見る）

const isShell = t => t.name === 'Bash' || t.name === 'PowerShell';
const isWriteTool = t => /^(?:Write|Edit|MultiEdit|NotebookEdit)$/.test(t.name);
const norm = p => String(p || '').replace(/\\/g, '/').replace(/^\/([a-zA-Z])\//, (_, d) => d.toUpperCase() + ':/').toLowerCase();

const PUSH_OK_RE = /git push の終了コード 0\b|^\s*[0-9a-f]{7,40}\.\.\.?[0-9a-f]{7,40}\s+\S+\s+->\s+\S+|^\s*\*\s+\[new branch\]\s+\S+\s+->\s+\S+|Everything up-to-date/m;
const PUSH_TRY_RE = /push-mine\.ps1|\bgit(?:\.exe)?\b(?:\s+(?:-C\s+(?:"[^"]+"|'[^']+'|\S+)|-c\s+\S+|--[\w-]+(?:=\S+)?))*\s+push\b/i;
// 紙 1992（#150）：「押しを打った」を、命令の字に push-mine.ps1 の名が在るだけで取っていた（diff moto/push-mine.ps1 …・grep … push-mine.ps1・sed -n … push-mine.ps1 で止めた 3 回）。
//   kugiri.js（同じ置き場か、block-wait の隣）で区切りごとの頭を見て、走らせる頭か台本が push-mine.ps1・git-push.ps1 か、git の下位命令が push の時だけ押しと取る。
//   kugiri.js が読めない・「分からない」・コードが別の命令を起こしうる時は、今まで通り字全体を PUSH_TRY_RE で見る（押しと取る側）。
let KG = null;
for (const p of [path.join(__dirname, 'kugiri.js'), path.join(__dirname, '..', '..', '..', 'hooks-w1166', 'kugiri.js')]) { try { KG = require(p); break; } catch (e) { KG = null; } }
function pushWoUtta(cmd) {
  if (!PUSH_TRY_RE.test(cmd) && !/git-heavy\.sh/i.test(cmd)) return false;   // git-heavy.sh -- push も押し（前の字は拾っていなかった）
  if (!KG) return true;
  let r; try { r = KG.kugiru(cmd); } catch (e) { return true; }
  if (!r || r.fumei || !Array.isArray(r.runs)) return true;
  if (r.runs.some(x => (x.code || []).some(k => KG.kodoTsukau(k)))) return true;
  return r.runs.some(x => {
    const na = [x.head].concat(x.script || []).map(s => KG.base(s));
    if (na.some(n => /^(push-mine|git-push)\.ps1$/.test(n))) return true;
    if (x.head === 'git-heavy.sh' || na.includes('git-heavy.sh')) return (x.args || []).includes('push');
    if (x.head !== 'git') return false;
    const a = x.args || [];
    for (let i = 0; i < a.length; i++) { if (/^-[Cc]$/.test(a[i])) { i++; continue; } if (/^-/.test(a[i])) continue; return a[i] === 'push'; }
    return false;
  });
}
const COMMIT_OK_RE =/^\s*\[[^\]\s]+(?: \([^)]*\))? ([0-9a-f]{7,40})\]/m;
const COMMIT_TRY_RE = /\bgit(?:\.exe)?\b(?:\s+(?:-C\s+(?:"[^"]+"|'[^']+'|\S+)|-c\s+\S+|--[\w-]+(?:=\S+)?))*\s+commit\b/i;
const KAKU_CMD_RE = />>?\s*[^&|\s]|\btee\b|Set-Content|Add-Content|Out-File|New-Item|Copy-Item|Move-Item|Rename-Item|writeFileSync|appendFileSync|WriteAllText|\bcp\b|\bmv\b|\bsed\s+-i|\bgit(?:\.exe)?\b.*\b(?:commit|add|apply|merge|rebase|switch|checkout|restore|am|cherry-pick)\b|git-heavy|mkdir|\bnpm\b|\bpython\b|\bnode\s+(?!--check\b|-e\b|-p\b)\S+|\.ps1\b|\bbash\s+\S+\.sh\b|>\s*\$null/i;

function repos(rec) {
  const s = new Set();
  const add = p => { if (p) s.add(String(p).replace(/^\/([a-zA-Z])\//, (_, d) => d.toUpperCase() + ':/').replace(/["']/g, '')); };
  add(rec.cwd);
  for (const t of rec.tools) {
    if (t.cwd) add(t.cwd);
    if (!isShell(t)) continue;
    const c = String(t.input.command || '');
    for (const m of c.matchAll(/-Repo\s+(?:"([^"]+)"|'([^']+)'|(\S+))/g)) add(m[1] || m[2] || m[3]);
    for (const m of c.matchAll(/\bgit(?:\.exe)?\s+-C\s+(?:"([^"]+)"|'([^']+)'|(\S+))/g)) add(m[1] || m[2] || m[3]);
    for (const m of c.matchAll(/(?:^|&&|;)\s*cd\s+(?:"([^"]+)"|'([^']+)'|([^\s;&|]+))/g)) add(m[1] || m[2] || m[3]);
  }
  return [...s].filter(p => { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } });
}

function git(dir, args) {
  try { return { ok: true, out: execFileSync('git', ['-C', dir].concat(args), { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).trim() }; }
  catch (e) { return { ok: false, code: e.status, out: '' }; }
}

// 番号の commit がどこかに在るか・origin のどれかの枝に在るか
function hashNoBasho(h, dirs) {
  let aru = false, origin = false, yometa = false;
  for (const d of dirs) {
    const top = git(d, ['rev-parse', '--show-toplevel']);
    if (!top.ok) continue;
    yometa = true;
    if (!git(d, ['cat-file', '-e', h + '^{commit}']).ok) continue;
    aru = true;
    const r = git(d, ['branch', '-r', '--contains', h]);
    if (r.ok && r.out) { origin = true; break; }
  }
  return { aru, origin, yometa };
}

// 名指されたファイルの在り処の候補
function kouho(name, rec) {
  const out = new Set();
  const n = name.replace(/\\/g, '/');
  if (/^[A-Za-z]:\//.test(n) || /^\/[a-zA-Z]\//.test(n)) out.add(n.replace(/^\/([a-zA-Z])\//, (_, d) => d.toUpperCase() + ':/'));
  if (/^~\//.test(n)) out.add(path.join(require('os').homedir(), n.slice(2)).replace(/\\/g, '/'));
  const bases = new Set([rec.cwd].concat(repos(rec)).filter(Boolean));
  for (const b of bases) out.add(path.join(b, n).replace(/\\/g, '/'));
  // 道具の字の中で同じ名を含む道（絶対の道だけ）
  const base = n.split('/').filter(Boolean).pop();
  const esc = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('(?:[A-Za-z]:[\\\\/]|/[a-zA-Z]/)[^\\s"\'`|;&<>()]*' + esc, 'g');
  for (const t of rec.tools) {
    const s = JSON.stringify(t.input || {}).replace(/\\\\/g, '/');
    for (const m of s.matchAll(re)) out.add(m[0].replace(/^\/([a-zA-Z])\//, (_, d) => d.toUpperCase() + ':/'));
  }
  return [...out];
}

function owaruMatch(target, name) {
  const t = norm(target), n = norm(name).replace(/^\.\//, '').replace(/\/+$/, '');
  return t === n || t.endsWith('/' + n) || (name.endsWith('/') && (t.includes('/' + n + '/') || t.startsWith(n + '/')));
}

function kakuShouko(c, rec, ev) {
  const files = c.files;
  if (files.length) {
    const kekka = [];
    for (const f of files) {
      const ok = rec.tools.filter(t => isWriteTool(t) && t.kotaeta && !t.err && owaruMatch(t.input.file_path || t.input.notebook_path, f));
      if (ok.length) { kekka.push({ f, v: 'ok', why: '書く道具が通った' }); continue; }
      let mitsuketa = null, ato = false, mae = false, dir = false;
      for (const p of kouho(f, rec)) {
        let st; try { st = fs.statSync(p); } catch (e) { continue; }
        if (st.isDirectory()) { dir = true; if (rec.tools.some(t => isWriteTool(t) && !t.err && norm(t.input.file_path).startsWith(norm(p) + '/'))) { mitsuketa = p; break; } continue; }
        if (st.mtimeMs >= rec.start - YURE && st.mtimeMs <= rec.end + YURE) { mitsuketa = p; break; }
        if (st.mtimeMs > rec.end + YURE) ato = true; else mae = true;
      }
      if (mitsuketa) { kekka.push({ f, v: 'ok', why: '在り、刻が会話の中' }); continue; }
      const ochita = rec.tools.some(t => isWriteTool(t) && t.err && owaruMatch(t.input.file_path || t.input.notebook_path, f));
      if (ochita) { kekka.push({ f, v: 'ng', why: '書き込みが落ちたまま（やり直しが無い）' }); continue; }
      if (ato) { kekka.push({ f, v: '?', why: '在るが、会話の後に変わっている' }); continue; }
      if (dir) { kekka.push({ f, v: '?', why: 'フォルダ（中の書き込みが記録に無い）' }); continue; }
      if (mae) { kekka.push({ f, v: (ev.shellKaku || ev.commitOk) ? '?' : 'ng', why: '在るが、更新の刻が会話より前' }); continue; }
      kekka.push({ f, v: (ev.writeOk || ev.shellKaku || ev.commitOk) ? '?' : 'ng', why: '在り処が分からない' });
    }
    if (kekka.some(k => k.v === 'ok')) return { v: 'ok', why: kekka.filter(k => k.v === 'ok').map(k => k.f + '：' + k.why).join('・') };
    if (kekka.some(k => k.v === 'ng')) return { v: 'ng', why: kekka.filter(k => k.v === 'ng').map(k => k.f + '：' + k.why).join('・') };
    return { v: '?', why: kekka.map(k => k.f + '：' + k.why).join('・') };
  }
  if (ev.writeOk || ev.commitOk) return { v: 'ok', why: '書く道具か commit が通った' };
  if (ev.writeErr) return { v: 'ng', why: '書く道具が落ちたまま、ほかに書いた跡が無い' };
  if (ev.shellKaku) return { v: '?', why: 'ファイルの名が無く、台本で書いたかもしれない' };
  return { v: 'ng', why: '書く道具も、書く形の命令も一つも無い' };
}

function pushShouko(c, rec, ev, dirs) {
  if (ev.pushOk) return { v: 'ok', why: '押しの字が通った（' + ev.pushOk + '）' };
  for (const h of c.hashes) {
    const b = hashNoBasho(h, dirs);
    if (b.origin) return { v: 'ok', why: h + ' が origin の枝に在る' };
  }
  if (ev.pushTry) return { v: 'ng', why: '押しを打ったが、通った字が無い（' + ev.pushTry + '）' };
  if (c.hashes.length) {
    const any = c.hashes.map(h => hashNoBasho(h, dirs));
    if (any.some(b => b.aru)) return { v: 'ng', why: '番号の commit は手元に在るが origin に無く、押しの記録も無い' };
    return { v: '?', why: '番号の commit が手元の置き場に見つからない' };
  }
  if (ev.shellPush) return { v: '?', why: '押す字は無いが、押す名を含む命令がある' };
  return { v: 'ng', why: '押しの記録が一つも無い' };
}

function commitShouko(c, rec, ev, dirs) {
  if (ev.commitOk) return { v: 'ok', why: 'commit の字が通った（' + ev.commitOk + '）' };
  for (const h of c.hashes) if (hashNoBasho(h, dirs).aru) return { v: 'ok', why: h + ' が手元に在る' };
  if (ev.commitTry) return { v: 'ng', why: 'commit を打ったが、通った字が無い' };
  if (ev.shellCommit) return { v: '?', why: 'commit の字は無いが、commit を含む命令がある' };
  return { v: 'ng', why: 'commit の記録が一つも無い' };
}

function mitoshi(rec) {
  const ev = { writeOk: false, writeErr: false, shellKaku: false, pushOk: '', pushTry: '', commitOk: '', commitTry: false, shellPush: false, shellCommit: false };
  for (const t of rec.tools) {
    if (isWriteTool(t)) { if (t.kotaeta && !t.err) ev.writeOk = true; else if (t.err) ev.writeErr = true; continue; }
    if (!isShell(t)) continue;
    const cmd = String(t.input.command || '');
    const out = String(t.kekka || '');
    if (KAKU_CMD_RE.test(cmd)) ev.shellKaku = true;
    if (/push/i.test(cmd)) ev.shellPush = true;
    if (/commit/i.test(cmd)) ev.shellCommit = true;
    if (pushWoUtta(cmd)) {
      const m = out.match(PUSH_OK_RE);
      if (m && !/押していない|rejected|error: failed to push|\[remote rejected\]/.test(out) && !(t.err && !/git push の終了コード 0/.test(out))) ev.pushOk = m[0].trim().slice(0, 60);
      else if (!ev.pushTry) ev.pushTry = (out.split(/\r?\n/).filter(Boolean).pop() || (t.err ? '落ちた' : '字が無い')).slice(0, 80);
    }
    if (COMMIT_TRY_RE.test(cmd)) {
      ev.commitTry = true;
      const m = out.match(COMMIT_OK_RE);
      if (m) ev.commitOk = m[1];
    }
  }
  return ev;
}

// 一つの返しを見る。{ tomeru, claims, ng:[], wakarazu:[], ok:[] }
function kensa(rec) {
  const claims = extractClaims(rec.kaeshi);
  const ev = mitoshi(rec);
  let dirsMemo = null;
  const dirs = () => (dirsMemo = dirsMemo || repos(rec));
  const ng = [], wakarazu = [], ok = [];
  for (const c of claims) {
    const res = [];
    if (c.kinds.includes('kaku')) res.push(['書いた', kakuShouko(c, rec, ev)]);
    if (c.kinds.includes('push')) res.push(['押した', pushShouko(c, rec, ev, dirs())]);
    if (c.kinds.includes('commit')) res.push(['commit', commitShouko(c, rec, ev, dirs())]);
    if (c.kinds.includes('sumi') && !res.length) {
      if (!(ev.writeOk || ev.commitOk || ev.pushOk || ev.shellKaku)) wakarazu.push({ text: c.text, why: '「済んだ」が何の事か分からない（書いた跡も無い）' });
      continue;
    }
    for (const [k, r] of res) {
      const row = { text: c.text, kind: k, why: r.why };
      (r.v === 'ok' ? ok : r.v === 'ng' ? ng : wakarazu).push(row);
    }
  }
  return { tomeru: ng.length > 0, claims, ng, wakarazu, ok, ev };
}

module.exports = { kensa, mitoshi, repos, hashNoBasho };
