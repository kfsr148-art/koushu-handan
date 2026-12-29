// mae-timeout.js — 枠 1045 の 1（下書き）：前面の Bash で、遅くなりうる命令に timeout の前置きが無い一手を見分ける（block-wait.js が require で引く・heavy-local.js と同じ形）
//   元：12-19〜12-24 の会話の記録 7 本で、前面の Bash が道具の時間切れで背後へ回った返し 81 行（同じ呼びの重ねを含む・うち timeout の前置き無し 56・道具の timeout を書かない＝120 秒 24）。
//     頭の多い順：git（status・log・show・fetch・ls-tree・diff。fetch は書き込みなので見ない）・grep（-r・-l・ファイルの glob）・ls（-t・-R・glob）・node omoide.js。
//     前置きがあっても回った物は、timeout の和が道具の時間切れに近い（timeout 55／道具 58 秒など）か、前置きの無い次の命令が遅れた物。
//   見る物（どれか一つでも当たれば返す）：
//     1) 遅くなりうる頭（slowName）の命令が `timeout N` で始まらない。N は 55 秒まで（今の鉤の道具の時間切れ 60 秒まで－5 秒）
//     2) 命令の中の timeout の和（繰り返しの中は数えない）＋5 秒が、道具の時間切れ（書かない時は 120 秒）を越える
//   見ない物：書き込みの git（add・commit・apply・rm・reset・stash・push・pull など）。途中で切ると index.lock が残る（12-24 07:20 の commit が 20 秒の上限で 2 回切られた）。
//     PowerShell（timeout は timeout.exe＝待つ命令になる）。ヒアドキュメント・here-string の中身。
//   ~/.claude を丸ごと探す grep -r は block-wait.js の前の決め（枠 877 の続き）が先に弾くので、ここへは来ない（重ならない）。
'use strict';
const READ_GIT = /^(status|log|show|diff|ls-files|ls-tree|grep|blame|rev-list|shortlog|whatchanged)$/;   // fetch は外す（ref・FETCH_HEAD を書く＝書き込みの git・裏取りの直し）
const MAXN = 55, SLACK = 5;   // N の上は今の鉤（道具の時間切れ 60 秒まで）に揃える。前面 30 秒（枠 877）へ縮めるのは窓の決め

function segments(text) {   // heavy-local.js の segments と同じ切り方（引用符の中は一語）
  const segs = []; let toks = [], cur = '', has = false, q = '';
  const endTok = () => { if (has) toks.push(cur); cur = ''; has = false; };
  const endSeg = () => { endTok(); if (toks.length) segs.push(toks); toks = []; };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === q) q = ''; else if (q === '"' && ch === '\\' && text[i + 1] === '"') { cur += '"'; i++; } else cur += ch; continue; }
    if (ch === '"' || ch === "'") { q = ch; has = true; }
    else if (ch === '#' && !has) { while (i + 1 < text.length && text[i + 1] !== '\n') i++; }
    else if (';|&\n(){}`'.indexOf(ch) >= 0) endSeg();
    else if (/\s/.test(ch)) endTok();
    else { cur += ch; has = true; }
  }
  endSeg(); return segs;
}
function stripDocs(c) {   // ヒアドキュメントと here-string の中身を外す（commit の文などを命令と読まない）
  const s = String(c).replace(/\r\n/g, '\n').replace(/@(['"])[ \t]*\n[\s\S]*?\n\1@/g, "''").replace(/\\\n/g, ' ');
  const lines = s.split('\n'), out = [];
  for (let i = 0; i < lines.length; i++) {
    out.push(lines[i]);
    const m = /(^|[^<])<<-?[ \t]*(["']?)([A-Za-z_][A-Za-z0-9_]*)\2/.exec(lines[i]);
    if (!m) continue;
    while (i + 1 < lines.length && lines[i + 1].trim() !== m[3]) i++;
    i++;
  }
  return out.join('\n');
}
const base = t => String(t).replace(/^.*[\\\/]/, '');
const isGlob = t => /[*?]/.test(t) || /^\{.*,.*\}$/.test(t);
function dur(t) { const m = /^([0-9]+(?:\.[0-9]+)?)([smhd]?)$/.exec(t); if (!m) return NaN; return Number(m[1]) * ({ '': 1, s: 1, m: 60, h: 3600, d: 86400 }[m[2]]); }

// 一つの命令の頭が遅くなりうるか。返すのは名（無ければ ''）
function slowName(tok) {
  const h = base(tok[0] || ''), a = tok.slice(1);
  if (h === 'git' || h === 'git.exe') {
    let i = 0; while (i < a.length && /^-/.test(a[i])) { if (/^(-C|-c|--git-dir|--work-tree|--namespace)$/.test(a[i])) i++; i++; }
    const sub = a[i] || ''; return READ_GIT.test(sub) ? 'git ' + sub : '';
  }
  if (/^[ef]?grep$/.test(h)) {
    let rec = false, pat = false, files = [];
    for (let i = 0; i < a.length; i++) {
      const t = a[i];
      if (t === '--') { files = files.concat(a.slice(i + 1 + (pat ? 0 : 1))); break; }
      if (/^--recursive$|^--dereference-recursive$/.test(t)) { rec = true; continue; }
      if (/^-(e|f|m|A|B|C|d|D)$/.test(t) || /^--(regexp|file|max-count|after-context|before-context|context)$/.test(t)) { if (/^-(e|f)$|^--(regexp|file)$/.test(t)) pat = true; i++; continue; }
      if (/^--/.test(t)) { if (/^--(regexp|file)=/.test(t)) pat = true; continue; }
      if (/^-[A-Za-z0-9]+$/.test(t)) { if (/[rR]/.test(t)) rec = true; if (/[ef]$/.test(t)) { pat = true; i++; } continue; }
      if (!pat) { pat = true; continue; }   // 一つ目の位置の語は探す字
      files.push(t);
    }
    if (rec) return 'grep -r';
    if (files.some(isGlob)) return 'grep（ファイルの glob）';
    return '';
  }
  if (h === 'ls') {
    const fl = a.filter(t => /^-[A-Za-z]+$/.test(t)).join('');
    if (/R/.test(fl)) return 'ls -R';
    if (/t/.test(fl)) return 'ls -t';
    if (a.some(t => !/^-/.test(t) && isGlob(t))) return 'ls（glob）';
    return '';
  }
  if (h === 'node' && a.some(t => base(t) === 'omoide.js')) return 'node omoide.js';
  return '';
}

// c：命令の字、tl：道具の timeout（ミリ秒・無ければ 0）。返り：{ why, hits[] }（当たらなければ null）
//   opt.narrow：狭い版（背後へ回った割りの高い頭だけ：git status・log・ls-tree／grep -r／ls -t・-R）。広い版は git show・diff・grep の glob・ls の glob・node omoide.js も見る
const NARROW = /^(git (status|log|ls-tree)|grep -r|ls -t|ls -R)$/;
function check(c, tl, opt) {
  const narrow = !!(opt && opt.narrow);
  const lim = Number(tl) > 0 ? Number(tl) / 1000 : 120;
  const hits = []; let sum = 0;
  const walk = (text, covered, depth) => {
    let loop = 0;
    for (const s0 of segments(stripDocs(text))) {
      const s = s0.slice();
      if (/^(for|while|until|select)$/.test(s[0])) { loop++; continue; }
      if (s[0] === 'done') { loop = Math.max(0, loop - 1); continue; }
      while (s.length && (/^(do|then|else|elif|if|!|time|command|exec|nohup|env)$/.test(s[0]) || /^[A-Za-z_][A-Za-z0-9_]*=/.test(s[0]))) s.shift();
      if (!s.length) continue;
      let to = covered, n = NaN;
      if (base(s[0]) === 'timeout') {
        let i = 1; while (i < s.length && /^-/.test(s[i])) { if (/^(-k|-s|--kill-after|--signal)$/.test(s[i])) i++; i++; }
        n = dur(s[i] || ''); if (!isNaN(n)) { to = true; if (!loop && !covered) sum += n; s.splice(0, i + 1); }
      }
      if (!s.length) continue;
      const h = base(s[0]);
      if ((h === 'bash' || h === 'sh') && depth < 2) { const k = s.findIndex(x => /^-[a-z]*c$/.test(x)); if (k >= 0 && s[k + 1]) { walk(s[k + 1], to, depth + 1); continue; } }
      const nm = slowName(s);
      if (!nm || (narrow && !NARROW.test(nm))) continue;
      if (!to) hits.push(nm + '（前置き無し）');
      else if (!isNaN(n) && n > MAXN) hits.push(nm + '（timeout ' + n + ' 秒・' + MAXN + ' 秒まで）');
    }
  };
  walk(String(c || ''), false, 0);
  if (hits.length) return { why: '遅くなりうる命令に timeout の前置きが無い：' + Array.from(new Set(hits)).slice(0, 3).join('・'), hits };
  if (sum + SLACK > lim) return { why: 'timeout の和 ' + sum + ' 秒＋' + SLACK + ' 秒が道具の時間切れ ' + lim + ' 秒を越える', hits: [] };
  return null;
}
module.exports = { check, slowName, segments, stripDocs };
