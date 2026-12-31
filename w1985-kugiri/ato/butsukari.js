// butsukari.js — 紙 1827（案 #154）：同じ一つの clone で働く働き手どうしのぶつかりを、起きる前に止める見張り（写し・まだ入れない）
//   考え方だけ借りた元：wshallwshall/claude-multisession（MIT）の scripts/hooks/collision_gate.ps1・worktree_gate.ps1。
//   元と違う所：窓の見分けに Claude の内側のファイル（sessions の pid）を使わない。働き手の番号（nidaime-jobs の枠）・会話の番号と、
//   その働き手が最後に道具を使った刻（生きている刻）で見分ける。worktree は使わない（全員が同じ clone）。
//
//   使い方（hook として。入れるのは後の一枚）：
//     PreToolUse  Write|Edit|MultiEdit|NotebookEdit|Bash|PowerShell → node butsukari.js pre
//     PostToolUse Bash|PowerShell                                   → node butsukari.js post   （自分の commit で札を外す）
//     node butsukari.js miru [道]   … 今の札を並べる（読むだけ）
//   断る時は stdout に hookSpecificOutput の deny（exit 0）。中で落ちた時は通し（exit 0）、記録に「見られなかった」を一行。
//
//   札：<置き場>/fuda/<道の sha1 16 字>.json（中身 {o:持ち主, w:働き手, s:会話の頭 4 字, p:道, t:初めの刻}）。
//     作るのは 'wx'（無い時だけ作る・NTFS で一つだけが勝つ）。触り直すと mtime を今にする。外すのは持ち主の commit か、刻切れの横取り。
//   生きている刻：<置き場>/iki/<持ち主>.json の mtime（持ち主が道具を使うたびに今にする）。
//   外れる刻：持ち主が 30 分動かない／札の最後の触りから 90 分／commit 済み（git で手つかずに見え、札の最後の触りが 2 分より古い）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), cp = require('child_process');

const DIR = process.env.BUTSUKARI_DIR || path.join(os.homedir(), '.claude', 'butsukari');
const NOW = () => (process.env.BUTSUKARI_NOW ? Number(process.env.BUTSUKARI_NOW) : Date.now());
const IKI_MS = 30 * 60e3, FUDA_MS = 90 * 60e3, KAITA_MS = 2 * 60e3;
const WIN = process.platform === 'win32';
const FAIL = process.env.BUTSUKARI_OTOSU === '1'; // 試しで「中で落ちた」を起こす

function kiroku(m) {
  try { fs.mkdirSync(DIR, { recursive: true }); fs.appendFileSync(path.join(DIR, 'kiroku.log'), new Date(NOW()).toISOString() + '\t' + m + '\n'); } catch (e) { }
}
function nemu(ms) { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (e) { } }
function hm(t) { const d = new Date(t); const p = n => String(n).padStart(2, '0'); return p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }

// ---- 道 ----
function seiki(p, cwd) { // 比べるための形：絶対・前向き斜線・Windows は小文字
  let s = String(p || '');
  if (/^\/[a-zA-Z]\//.test(s) && WIN) s = s[1] + ':' + s.slice(2); // /c/Users → c:/Users（Git Bash）
  if (s.startsWith('~/') || s === '~') s = path.join(os.homedir(), s.slice(1));
  s = path.resolve(cwd || process.cwd(), s).replace(/\\/g, '/');
  if (WIN) s = s.toLowerCase();
  return s.replace(/\/+$/, '');
}
function fudaNa(key) { return crypto.createHash('sha1').update(key).digest('hex').slice(0, 16) + '.json'; }

// ---- 誰か ----
function dareka(h) {
  const sid = String(h.session_id || process.env.BUTSUKARI_SID || 'nashi');
  const src = String(h.transcript_path || '') + ' ' + String(h.cwd || '');
  const m = src.match(/nidaime-jobs[-\\/]+([0-9]{1,5}[a-z]?)-/i);
  const waku = process.env.BUTSUKARI_WAKU || (m ? 'w' + m[1] : 'mado');
  const o = (waku + '-' + sid.replace(/[^A-Za-z0-9]/g, '').slice(0, 12)).toLowerCase();
  return { o, waku, s4: sid.replace(/[^A-Za-z0-9]/g, '').slice(0, 4) };
}
function ikiTsukeru(me) {
  const d = path.join(DIR, 'iki'); fs.mkdirSync(d, { recursive: true });
  const f = path.join(d, me.o + '.json');
  const t = new Date(NOW());
  try { fs.utimesSync(f, t, t); } catch (e) { fs.writeFileSync(f, JSON.stringify({ w: me.waku, s: me.s4 })); fs.utimesSync(f, t, t); }
}
// 紙 1992（#154）：持ち主は「枠＋会話」なので、同じ紙（同じ枠）の止まった前の走り（時間切れで落ちた会話）を「ほかの働き手」と見て止めていた（12-30 の 3 回）。
//   二代目の枠（nidaime-jobs の番号）が同じ札は自分の物と見る（一つの枠を同じ機で同時に二つ走らせる事は無い）。窓（mado）は今まで通り会話で見分ける。
function jibun(j, me) { return j.o === me.o || (me.waku !== 'mado' && /^w[0-9]/.test(me.waku) && j.w === me.waku); }
function ikiMs(o) { try { return fs.statSync(path.join(DIR, 'iki', o + '.json')).mtimeMs; } catch (e) { return 0; } }

// ---- 札 ----
function yomuFuda(f) { // 作った直後の空読みに備えて数回
  for (let i = 0; i < 5; i++) {
    let st; try { st = fs.statSync(f); } catch (e) { return null; }
    try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); j.m = st.mtimeMs; j.f = f; return j; } catch (e) { if (e.code === 'ENOENT') return null; nemu(15); }
  }
  let st; try { st = fs.statSync(f); } catch (e) { return null; }
  return { o: '?', w: '?', s: '?', p: '?', t: st.mtimeMs, m: st.mtimeMs, f, yomenai: true };
}
function zenbu() {
  const d = path.join(DIR, 'fuda'); let ns = [];
  try { ns = fs.readdirSync(d).filter(n => /^[0-9a-f]{16}\.json$/.test(n)); } catch (e) { return []; }
  return ns.map(n => yomuFuda(path.join(d, n))).filter(Boolean);
}
// 生きている札か（git の見はまだ）
function ikiteru(j) {
  const n = NOW();
  if (j.yomenai) return n - j.m < 5e3;
  if (n - j.m > FUDA_MS) return false;
  if (n - ikiMs(j.o) > IKI_MS) return false;
  return true;
}
function yokodori(j) { // 刻切れの札を外す（rename は一人だけ勝つ）
  const tmp = j.f + '.kire.' + process.pid + '.' + crypto.randomBytes(3).toString('hex');
  for (let i = 0; i < 4; i++) {
    try { fs.renameSync(j.f, tmp); try { fs.unlinkSync(tmp); } catch (e) { } return true; } catch (e) { if (e.code === 'ENOENT') return true; nemu(10 + i * 10); }
  }
  return false;
}

// ---- git ----
function git(cwd, args) {
  const r = cp.spawnSync('git', ['-C', cwd].concat(args), { encoding: 'utf8', timeout: 8000, windowsHide: true });
  if (r.error || r.status !== 0) return null;
  return r.stdout;
}
function topOf(dir) {
  let d = dir;
  for (let i = 0; i < 40; i++) {
    try { if (fs.existsSync(path.join(d, '.git'))) return seiki(d); } catch (e) { }
    const up = path.dirname(d); if (up === d) break; d = up;
  }
  return null;
}
// 札の中で、git から見て書きかけ（変わった・新しい）の物だけ残す。git が読めなければ全部を書きかけと見る（止める側）。
function kakikakeDake(list) {
  if (process.env.BUTSUKARI_DIRTY === 'all') return list;
  const byTop = {};
  for (const j of list) {
    const top = topOf(path.dirname(j.p));
    if (!top) { (byTop[''] = byTop[''] || []).push(j); continue; }
    (byTop[top] = byTop[top] || []).push(j);
  }
  const out = [];
  for (const top of Object.keys(byTop)) {
    const js = byTop[top];
    if (!top) { out.push(...js); continue; }
    const rel = js.map(j => path.relative(top, j.p).replace(/\\/g, '/'));
    const s = git(top, ['status', '--porcelain', '--untracked-files=all', '--'].concat(rel));
    if (s === null) { out.push(...js); continue; }
    const dirty = new Set(s.split('\n').filter(Boolean).map(l => { let x = l.slice(3); if (x.includes(' -> ')) x = x.split(' -> ')[1]; x = x.replace(/^"|"$/g, ''); return seiki(path.join(top, x)); }));
    for (const j of js) {
      if (dirty.has(j.p)) out.push(j);
      else if (NOW() - j.m < KAITA_MS) out.push(j); // 札に触った直後で、まだ書いていないだけ
    }
  }
  return out;
}
function hokaNoKakikake(me, inTop) { // 別の生きている働き手の書きかけ（inTop の中だけ）
  const c = zenbu().filter(j => !jibun(j, me) && ikiteru(j) && (!inTop || j.p === inTop || j.p.startsWith(inTop + '/')));
  return c.length ? kakikakeDake(c) : [];
}

// ---- 断りの字 ----
function deny(why) {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: why } }));
}
function dareNo(js) {
  return js.slice(0, 4).map(j => `${path.basename(j.p)}（働き手 ${j.w}・会話 ${j.s}… が ${hm(j.m)} に触った・まだ commit 前）`).join('、') + (js.length > 4 ? ` ほか ${js.length - 4} 件` : '');
}
const TSUGI = '次の手：別のファイルから進める／数分後にもう一度（相手の commit で外れる・相手が 30 分動かなければ外れる・長くても 90 分）。自分のファイルだけ名指しで add・commit するのは止めない。';

// ---- 書き込み ----
function kakikomi(h, me) {
  const ti = h.tool_input || {};
  const raw = ti.file_path || ti.notebook_path || ti.path;
  if (!raw) return;
  const p = seiki(raw, h.cwd);
  const d = path.join(DIR, 'fuda'); fs.mkdirSync(d, { recursive: true });
  const f = path.join(d, fudaNa(p));
  for (let kai = 0; kai < 4; kai++) {
    let fd = null;
    try { fd = fs.openSync(f, 'wx'); } catch (e) { if (e.code !== 'EEXIST') throw e; }
    if (fd !== null) { // 札が取れた
      try { fs.writeSync(fd, JSON.stringify({ o: me.o, w: me.waku, s: me.s4, p, t: NOW() })); } finally { fs.closeSync(fd); }
      const t = new Date(NOW()); try { fs.utimesSync(f, t, t); } catch (e) { }
      return;
    }
    const j = yomuFuda(f);
    if (!j) continue; // 間に外れた
    if (jibun(j, me)) { const t = new Date(NOW()); try { fs.utimesSync(f, t, t); } catch (e) { } return; }
    if (ikiteru(j) && kakikakeDake([j]).length) {
      kiroku(`tometa\tkakikomi\t${me.waku}\t<-${j.w}`);
      deny(`止めました（紙 1827 ぶつかりの見張り）：${dareNo([j])}。このファイルへ書くと、相手の書きかけと混ざるか消えます。${TSUGI}`);
      return 'deny';
    }
    yokodori(j); // 刻切れ・commit 済み → 外して取り直す
  }
  kiroku(`mirarenakatta\tkakikomi\t${me.waku}\t札が取れない`);
}

// ---- 命令を語に割る（引用・ヒアドキュメントを解く） ----
function wakeru(cmd) {
  let s = String(cmd || '');
  // ヒアドキュメント・here-string の中身は「書く字」なので外す
  s = s.replace(/<<-?[ \t]*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1[^\n]*\n[\s\S]*?\n[ \t]*\2[ \t]*(?=\r?\n|$)/g, m => m.slice(0, m.indexOf('\n')));
  s = s.replace(/@(['"])\r?\n[\s\S]*?\r?\n\1@/g, "''");
  const segs = []; let cur = [], tok = null, i = 0;
  const push = () => { if (tok !== null) { cur.push(tok); tok = null; } };
  const end = () => { push(); if (cur.length) segs.push(cur); cur = []; };
  while (i < s.length) {
    const c = s[i];
    if (c === "'") { const k = s.indexOf("'", i + 1); tok = (tok || '') + s.slice(i + 1, k < 0 ? s.length : k); i = k < 0 ? s.length : k + 1; continue; }
    if (c === '"') {
      let k = i + 1, v = '';
      while (k < s.length && s[k] !== '"') { if ((s[k] === '\\' || s[k] === '`') && s[k + 1] === '"') { v += '"'; k += 2; continue; } v += s[k++]; }
      tok = (tok || '') + v; i = k + 1; continue;
    }
    if (c === '$' && s[i + 1] === '(') { end(); i += 2; continue; }
    if (c === ';' || c === '|' || c === '&' || c === '\n' || c === '\r' || c === '(' || c === ')' || c === '{' || c === '}') { end(); i++; continue; }
    if (c === ' ' || c === '\t') { push(); i++; continue; }
    if (c === '\\' && s[i + 1] === '\n') { i += 2; continue; }
    tok = (tok || '') + c; i++;
  }
  end();
  return segs;
}

// ---- 巻き込む git の見分け ----
// 返り：null（通す）／{ kind:'zenbu' }（その clone のほかの書きかけが在れば止める）／{ kind:'michi', specs:[…], meishi }（道が覆うほかの書きかけが在れば止める）／{ kind:'index' }
function gitMiwake(args) {
  const verb = args[0]; const rest = args.slice(1);
  const flags = rest.filter(a => a.startsWith('-'));
  const dd = rest.indexOf('--');
  const nonflag = (dd >= 0 ? rest.slice(0, dd) : rest).filter(a => !a.startsWith('-'));
  const after = dd >= 0 ? rest.slice(dd + 1) : [];
  if (rest.includes('-h') || rest.includes('--help')) return null;
  switch (verb) {
    case 'add': {
      if (flags.some(a => /^(-A|--all|-u|--update|--no-ignore-removal)$/.test(a) || /^-[a-zA-Z]*[Au]/.test(a) && !a.startsWith('--'))) return { kind: 'zenbu', why: 'git add ' + flags.join(' ') };
      const specs = nonflag.concat(after);
      return specs.length ? { kind: 'michi', specs, meishi: true, why: 'git add ' + specs.join(' ') } : null;
    }
    case 'commit': {
      let a = false, paths = [];
      const VAL = /^(-m|-F|-C|-c|-t|--author|--date|--message|--file|--template|--fixup|--squash|--reuse-message|--reedit-message|--trailer|--cleanup|-S|--gpg-sign)$/;
      for (let k = 0; k < rest.length; k++) {
        const x = rest[k];
        if (x === '--') { paths = paths.concat(rest.slice(k + 1)); break; }
        if (x === '-a' || x === '--all') { a = true; continue; }
        if (VAL.test(x)) { k++; continue; }
        if (/^--/.test(x)) continue;
        if (/^-[A-Za-z]+/.test(x)) { for (const ch of x.slice(1)) { if (ch === 'a') a = true; if ('mFCct'.includes(ch)) { if (x.endsWith(ch)) k++; break; } } continue; }
        paths.push(x);
      }
      if (a) return { kind: 'zenbu', why: 'git commit -a' };
      if (paths.length) return null; // 名指しの commit は通す
      return { kind: 'index', why: 'git commit（名指し無し）' };
    }
    case 'stash': {
      const sub = nonflag[0];
      if (sub && /^(list|show|drop|clear|branch|create|store)$/.test(sub)) return null;
      if (after.length) return { kind: 'michi', specs: after, meishi: false, why: 'git stash -- ' + after.join(' ') };
      return { kind: 'zenbu', why: 'git stash' + (sub ? ' ' + sub : '') };
    }
    case 'switch': return { kind: 'zenbu', why: 'git switch（枝の切り替え）' };
    case 'checkout': {
      if (dd >= 0) return after.length ? { kind: 'michi', specs: after, meishi: false, why: 'git checkout -- ' + after.join(' ') } : null;
      if (flags.some(a => /^(-b|-B|--orphan|--detach|-f|--force|-m|--merge)$/.test(a))) return { kind: 'zenbu', why: 'git checkout ' + flags.join(' ') };
      if (!nonflag.length) return null;
      return { kind: 'checkout?', specs: nonflag, why: 'git checkout ' + nonflag.join(' ') };
    }
    case 'restore': {
      const specs = nonflag.concat(after);
      return specs.length ? { kind: 'michi', specs, meishi: false, why: 'git restore ' + specs.join(' ') } : null;
    }
    case 'reset': {
      if (flags.some(a => /^--(hard|merge|keep)$/.test(a))) return { kind: 'zenbu', why: 'git reset ' + flags.join(' ') };
      return null;
    }
    case 'clean': {
      if (flags.some(a => /^(-n|--dry-run)$/.test(a) || /^-[a-z]*n/.test(a))) return null;
      return { kind: 'zenbu', why: 'git clean' };
    }
  }
  return null;
}
const TORU = /^(git-heavy\.sh|push-mine\.ps1)$/i;
function meirei(h, me) {
  const cmd = (h.tool_input || {}).command;
  if (!cmd || !/\bgit\b/.test(cmd)) return;
  let dir = h.cwd || process.cwd();
  for (const seg of wakeru(cmd)) {
    if (seg.some(t => TORU.test(path.basename(t.replace(/\\/g, '/'))))) continue; // git-heavy.sh・push-mine.ps1 は通す
    // cd・Set-Location・pushd は次の段の置き場を変える
    if (/^(cd|Set-Location|sl|pushd|chdir)$/i.test(seg[0])) { const to = seg.slice(1).filter(a => !/^-/.test(a))[0]; if (to) dir = seiki(to, dir); continue; }
    let k = seg.findIndex(t => /^git(\.exe)?$/i.test(path.basename(t.replace(/\\/g, '/'))));
    if (k < 0) continue;
    if (k > 0 && !/^(timeout|env|command|exec|nice|time|sudo)$/i.test(seg[0])) continue; // echo git … など、git が引数でしかない
    let gdir = dir; k++;
    while (k < seg.length && seg[k].startsWith('-')) {
      if (seg[k] === '-C') { gdir = seiki(seg[k + 1], gdir); k += 2; continue; }
      if (seg[k] === '-c' || seg[k] === '--git-dir' || seg[k] === '--work-tree') { k += 2; continue; }
      k++;
    }
    const args = seg.slice(k);
    if (!args.length) continue;
    const r = gitMiwake(args);
    if (!r) continue;
    const top = topOf(gdir.replace(/\//g, path.sep));
    if (!top) continue;
    const hoka = hokaNoKakikake(me, top);
    if (!hoka.length) continue;
    let hit = [];
    if (r.kind === 'zenbu') hit = hoka;
    else if (r.kind === 'index') {
      const s = git(top, ['diff', '--cached', '--name-only']);
      const st = new Set((s || '').split('\n').filter(Boolean).map(x => seiki(path.join(top, x))));
      hit = hoka.filter(j => st.has(j.p));
      if (hit.length) r.why += '：ほかの働き手の add 済みの書きかけが入っている';
    } else {
      let specs = r.specs, meishi = r.meishi;
      if (r.kind === 'checkout?') { // 道か枝か：在る道なら道、ほかは枝の切り替え
        if (specs.every(x => fs.existsSync(path.resolve(gdir, x)))) meishi = false; else { hit = hoka; specs = []; r.why += '（枝の切り替え）'; }
      }
      for (const x of specs) {
        const sp = seiki(x, gdir);
        const glob = /[*?[]/.test(x) || x.startsWith(':');
        for (const j of hoka) {
          if (glob) { if (x.startsWith(':') || globRe(sp).test(j.p)) hit.push(j); continue; }
          if (j.p === sp) { if (!meishi) hit.push(j); continue; }
          if (j.p.startsWith(sp + '/')) hit.push(j);
        }
      }
    }
    if (hit.length) {
      hit = [...new Map(hit.map(j => [j.p, j])).values()];
      kiroku(`tometa\tgit\t${me.waku}\t${r.why.split(' ').slice(0, 2).join(' ')}\t<-${[...new Set(hit.map(j => j.w))].join(',')}`);
      deny(`止めました（紙 1827 ぶつかりの見張り）：「${r.why}」は、ほかの働き手の書きかけを巻き込みます：${dareNo(hit)}。自分の書いたファイルを名指しで git add <道>・git commit -m … -- <道> にしてください（重い git は git-heavy.sh）。${TSUGI}`);
      return 'deny';
    }
  }
}
function globRe(sp) { return new RegExp('^' + sp.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/\u0000/g, '.*') + '(/.*)?$'); }

// ---- commit の後：自分の札で、git から見て手つかずになった物を外す ----
function atoCommit(h, me) {
  const cmd = String((h.tool_input || {}).command || '');
  if (!/\bcommit\b/.test(cmd) && !/git-heavy|push-mine/.test(cmd)) return;
  const mine = zenbu().filter(j => jibun(j, me));   // 紙 1992：同じ枠の前の走りの札も、自分の commit で外す
  if (!mine.length) return;
  const save = process.env.BUTSUKARI_DIRTY; delete process.env.BUTSUKARI_DIRTY;
  const keep = new Set(kakikakeDake(mine.map(j => Object.assign({}, j, { m: 0 }))).map(j => j.p));
  if (save !== undefined) process.env.BUTSUKARI_DIRTY = save;
  let n = 0;
  for (const j of mine) if (!keep.has(j.p)) { try { fs.unlinkSync(j.f); n++; } catch (e) { } }
  if (n) kiroku(`hazushita\tcommit\t${me.waku}\t${n}`);
}

function main() {
  const mode = process.argv[2] || 'pre';
  if (mode === 'miru') {
    for (const j of zenbu()) console.log([ikiteru(j) ? 'iki' : 'kire', j.w, j.s, hm(j.m), j.p].join('\t'));
    return;
  }
  let h;
  try { h = JSON.parse(fs.readFileSync(0, 'utf8') || 'null'); } catch (e) { kiroku('mirarenakatta\tpayload\t-\t読めない'); return; }
  if (!h) { kiroku('mirarenakatta\tpayload\t-\t空'); return; }
  try {
    if (FAIL) throw new Error('試しの落とし');
    const me = dareka(h);
    ikiTsukeru(me);
    const tool = String(h.tool_name || '');
    if (mode === 'post') { if (/^(Bash|PowerShell)$/.test(tool)) atoCommit(h, me); return; }
    if (/^(Write|Edit|MultiEdit|NotebookEdit)$/.test(tool)) kakikomi(h, me);
    else if (/^(Bash|PowerShell)$/.test(tool)) meirei(h, me);
  } catch (e) {
    kiroku(`mirarenakatta\t${mode}\t${String(h.tool_name || '-')}\t${String(e && e.message || e).slice(0, 80)}`);
  }
}
if (require.main === module) main();
module.exports = { wakeru, gitMiwake, seiki };
