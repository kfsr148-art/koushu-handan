// kan-no-shiri.js — PreToolUse（Bash｜PowerShell）：管の尻の番号を見て先へ進む命令を、走らせる前に止める（紙 1828・案 #235）
//   元：jefftanlearn-eng/claude-guard-hooks の hooks/pre_pipe_exitcode.py（MIT・Copyright (c) 2026 Verisance Corporation Sdn. Bhd.）の決まりを node に写した。
//   ＊stdin に hook の JSON（tool_name・tool_input.command）。止める時は stderr に訳と直し方を書いて exit 2。
//   ＊中で落ちた時は通し（exit 0）、記録（KNS_LOG か、このファイルの隣の kan-no-shiri.log）に一行残す。
//   こちらに合わせた所（紙 1828 の 2〜4）：
//   ・Bash（Git Bash・pipefail は切れている）：元の決まりのまま。先へ進む手に push-mine.ps1・git-heavy.sh・gh workflow run・gh api -X PUT を足した。
//     $? は二重引用の中でも展開されるので、二重引用の中の $? も拾う（元は見落としていた）。ヒアドキュメントの中身は書く字なので見ない。
//   ・PowerShell 5.1：12-30 に一回ずつ走らせて測った。| Select-Object・| Out-Host・| sort（Sort-Object）・| Tee-Object の後は
//     $LASTEXITCODE も $? も前の命令の番号を指す（見間違いは起きない）ので通す。外の exe（more・more.com・sort.exe・tail.exe など）が尻の時だけ
//     $LASTEXITCODE がその exe の 0 に替わる。$? はどの形でも正しかった。よって PowerShell は「尻が外の exe ＋ 次の文で $LASTEXITCODE」だけを止める。
'use strict';
const fs = require('fs'), path = require('path');

// 尻に来るとほぼいつも 0 を返す見せるだけの物（grep・jq・awk・sed は番号に意味があるので外す・元と同じ）
const SWALLOWERS = new Set(['head', 'tail', 'tee', 'cat', 'cut', 'tr', 'nl', 'rev', 'column', 'fmt', 'sort', 'uniq', 'wc', 'less', 'more']);
// PowerShell で $LASTEXITCODE を塗り替える外の exe（more は more.com を呼ぶ関数・sort／cat／tee は cmdlet の別名なので入れない）
const PS_NATIVE = new Set(['more', 'more.com', 'sort.exe'].concat([...SWALLOWERS].map(s => s + '.exe')));

const GIT = String.raw`git(?:\.exe)?(?:\s+-[Cc]\s+\S+|\s+--(?:git-dir|work-tree)(?:=\S+|\s+\S+)|\s+--no-pager)*\s+`;
const CONSEQUENTIAL = new RegExp(
  String.raw`(?:^|[\s(/\\])(?:` +
  GIT + String.raw`(?:commit|push|merge|tag|rebase|reset|clean|cherry-pick)\b` +
  String.raw`|push-mine\.ps1|git-heavy\.sh` +
  String.raw`|gh\s+(?:pr\s+merge|release\s+create|workflow\s+run)\b` +
  String.raw`|gh\s+api\b[^;&|\n]*?(?:-X\s*|--method[\s=]+)PUT\b` +
  String.raw`|(?:npm|pnpm|yarn)\s+publish\b|twine\s+upload\b|cargo\s+publish\b|docker\s+push\b|kubectl\s+apply\b|terraform\s+apply\b` +
  String.raw`|rm\s+-\w|mv\s)`, 'i');
const AWARE = /set\s+-[a-zA-Z]*o\s+pipefail|-o\s+pipefail|PIPESTATUS|pipestatus/;

function logLine(m) {
  try {
    const f = process.env.KNS_LOG || path.join(__dirname, 'kan-no-shiri.log');
    const d = new Date(), p = n => String(n).padStart(2, '0');
    fs.appendFileSync(f, `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}\t${m}\n`);
  } catch (e) { }
}

// 引用の中の字を X に替える（長さは変えない）。onlySingle の時は一重引用だけ（二重引用の中は $? が展開されるので見る用）。
function mask(cmd, ps, onlySingle) {
  let out = '', q = null;
  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i];
    if (q) {
      if (q === '"' && !ps && ch === '\\' && i + 1 < cmd.length) { out += onlySingle ? ch + cmd[i + 1] : 'XX'; i++; continue; }
      if (q === '"' && ps && ch === '`' && i + 1 < cmd.length) { out += onlySingle ? ch + cmd[i + 1] : 'XX'; i++; continue; }
      if (ch === q) { out += ch; q = null; continue; }
      out += (ch === '\n') ? '\n' : ((onlySingle && q === '"') ? ch : 'X');
      continue;
    }
    if (!ps && ch === '\\' && i + 1 < cmd.length) { out += ch + cmd[i + 1]; i++; continue; }
    if (ch === '"' || ch === "'") { q = ch; out += ch; continue; }
    out += ch;
  }
  return out;
}

// 書く字（ヒアドキュメント・ヒア文字列・註）を、長さを変えずに空白へ替える。殻へ流すヒアドキュメントは中身も見る。
function blank(s) { return s.replace(/[^\n]/g, ' '); }
function stripText(cmd, ps) {
  let t = cmd;
  if (ps) {
    t = t.replace(/@(['"])\r?\n[\s\S]*?\r?\n\1@/g, m => '@' + m[1] + blank(m.slice(2, -2)) + m[1] + '@');
    t = t.replace(/<#[\s\S]*?#>/g, blank);
  } else {
    t = t.replace(/<<-?[ \t]*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1([^\n]*)\n([\s\S]*?\n)[ \t]*\2[ \t]*(?=\r?\n|$)/g, (m, q, w, rest, body, off, all) => {
      const lineStart = all.lastIndexOf('\n', off) + 1;
      const before = all.slice(lineStart, off);
      if (/(^|[\s|;&(])(ba|z|da)?sh(\.exe)?\b|\beval\b|\bsource\b/.test(before + ' ' + rest)) return m;
      const head = m.slice(0, m.indexOf('\n') + 1);
      return head + blank(m.slice(head.length));
    });
  }
  return t;
}
function stripComments(s) {
  return s.split('\n').map(ln => { const m = /(^|\s)#/.exec(ln); return m ? ln.slice(0, m.index + m[1].length) + blank(ln.slice(m.index + m[1].length)) : ln; }).join('\n');
}

// s を正規表現の区切りで割り、同じ位置で t も割る（s と t は同じ長さ）
function splitBoth(s, t, re) {
  const out = []; let last = 0, m; const g = new RegExp(re.source, 'g');
  while ((m = g.exec(s))) { out.push([s.slice(last, m.index), t.slice(last, m.index)]); last = m.index + m[0].length; if (m[0].length === 0) g.lastIndex++; }
  out.push([s.slice(last), t.slice(last)]);
  return out;
}

// 記録に当てて誤りと分けた二つ（12-30）：
//   ・尻がファイルへ書く（`| cat - f > /tmp/x && mv …`）：尻は見せる手ではなく作る手で、尻自身の番号に意味がある（tee と /dev/null・$null は除く）。
//   ・管の頭が見るだけの手（`git diff --stat | tail -3 && git commit`・`git status -sb | head -1 && …`）：頭は試しではなく、落ちても見間違いにならない。
const VIEW = new RegExp(String.raw`^(?:` + GIT + String.raw`(?:diff|log|show|status|ls-files|ls-tree|branch|rev-parse|remote)\b|(?:ls|echo|printf|pwd|date|find|wc|cat)\b)`, 'i');
function frontIsView(pipeline) {
  let f = pipeline.split(/(?<!\|)\|(?![|&])/)[0].trim();
  for (; ;) {
    const g = f.replace(/^\(+\s*/, '').replace(/^[A-Za-z_][A-Za-z0-9_]*=\S*\s+/, '').replace(/^timeout\s+(?:-\S+\s+)*[0-9.]+[smh]?\s+/, '');
    if (g === f) break; f = g;
  }
  return VIEW.test(f);
}
function tailWritesFile(pipeline) {
  const stages = pipeline.split(/(?<!\|)\|(?![|&])/);
  const t = stages[stages.length - 1];
  return /(^|[^0-9&>])>{1,2}\s*(?!&|\/dev\/null\b|\$null\b)[^\s;&|]/.test(t);
}
function lastStage(pipeline) {
  const stages = pipeline.split(/(?<!\|)\|(?![|&])/);
  if (stages.length < 2) return null;
  if (frontIsView(pipeline)) return null;
  let tok = stages[stages.length - 1].trim().split(/\s+/);
  if (tok[0] !== 'tee' && tailWritesFile(pipeline)) return null;
  while (tok.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tok[0])) tok = tok.slice(1);
  if (!tok.length || !tok[0]) return null;
  if (tok[0] === '&' && tok.length > 1) tok = tok.slice(1);   // PowerShell の & 'C:/…/tail.exe'
  return tok[0].replace(/^['"]|['"]$/g, '').split(/[\\/]/).pop();
}

// 止める時は { rule, sw, act } を、通す時は null を返す（紙 1994：元の check の決めそのまま。all の時は当たりを全部の配列で返す）
function kenmi(cmd, tool, all) {
  const hits = [];
  const ps = /^powershell$/i.test(String(tool || ''));
  const raw = stripText(String(cmd || ''), ps);
  const st = stripComments(mask(raw, ps, false));     // 形を見る用（引用の中は全部 X）
  const dl = stripComments(mask(raw, ps, true));      // $? ／ $LASTEXITCODE を見る用（二重引用の中は残す）
  if (!ps) {
    if (AWARE.test(st)) return null;
    const stmts = splitBoth(st, dl, /[;\n]/);
    for (const [s] of stmts) {
      const parts = s.split(/&&|\|\|/);
      for (let i = 0; i < parts.length - 1; i++) {
        const sw = lastStage(parts[i]);
        if (!sw || !SWALLOWERS.has(sw)) continue;
        const m = CONSEQUENTIAL.exec(parts.slice(i + 1).join(' '));
        if (m) { const h = { rule: 'and', sw, act: m[0].replace(/^[\s(/\\]+/, '').trim() }; if (!all) return h; hits.push(h); }
      }
    }
    for (let i = 0; i + 1 < stmts.length; i++) {
      const prev = stmts[i][0].split(/&&|\|\|/).pop();
      const sw = lastStage(prev);
      if (sw && SWALLOWERS.has(sw) && /\$\?/.test(stmts[i + 1][1])) { const h = { rule: 'status', sw, act: '$?', stage: prev }; if (!all) return h; hits.push(h); }
    }
    return all ? hits : null;
  }
  const stmts = splitBoth(st, dl, /[;\n]/);
  for (let i = 0; i + 1 < stmts.length; i++) {
    const sw = lastStage(stmts[i][0]);
    if (sw && PS_NATIVE.has(sw.toLowerCase()) && /\$LASTEXITCODE\b/i.test(stmts[i + 1][1])) { const h = { rule: 'lec', sw, act: '$LASTEXITCODE' }; if (!all) return h; hits.push(h); }
  }
  return all ? hits : null;
}

// 紙 1994（紙 1989 の続き・12-31 本人の頼み）：`… | tail`／`| head` の後の文で `$?` を見る形だけ、頭に `set -o pipefail; ` を足せば意味が合う。
//   足せる時は { command, sw } を、足せない時は { naze } を返す。直した命令を返すのは block-wait.js 一本（ここは決めだけ・block-wait.js がこれを引く）。
//   足さない形（止める側）：PowerShell／当たりに `&&`・`||` の形（rule and）が混じる／尻が tail・head 以外／
//   `head` が先に閉じて前の手が 141 になりうる（`head -n -K`・`head -c -K` の読み切る形だけ許す）／管のどこかに当たり無し・違い有りを 1 で返す手（grep 一族・diff・cmp・test）／
//   `set -e`・errexit・trap（pipefail で途中で抜ける）／逆引用（`）の中の管。
const ICHI_GA_KOTAE = new Set(['grep', 'egrep', 'fgrep', 'zgrep', 'rg', 'ag', 'ack', 'diff', 'cmp', 'test', '[', '[[', 'expr', 'yes']);
function kanNoTe(seg) {   // 管の一段の頭の名（前の X=… ・timeout N・! を外す）
  let f = seg.trim();
  for (; ;) { const g = f.replace(/^[({!]+\s*/, '').replace(/^[A-Za-z_][A-Za-z0-9_]*=\S*\s+/, '').replace(/^timeout\s+(?:-\S+\s+)*[0-9.]+[smh]?\s+/, ''); if (g === f) break; f = g; }
  const t = f.split(/\s+/);
  return { na: (t[0] || '').replace(/^['"]|['"]$/g, '').split(/[\\/]/).pop().replace(/\.exe$/i, ''), args: t.slice(1) };
}
function pipefailTasu(cmd, tool) {
  if (/^powershell$/i.test(String(tool || ''))) return { naze: 'PowerShell' };
  const c = String(cmd || '');
  const hits = kenmi(c, tool, true);
  if (!hits || !hits.length) return { naze: '当たり無し' };
  if (hits.some(h => h.rule !== 'status')) return { naze: '`&&`・`||` の形が混じる' };
  if (hits.some(h => h.sw !== 'tail' && h.sw !== 'head')) return { naze: '尻が tail・head 以外' };
  const st = stripComments(mask(stripText(c, false), false, false));
  if (/`/.test(st)) return { naze: '逆引用の中の管' };
  if (/(^|[;&|\n(\s])set\s+-[a-zA-Z]*e|errexit|(^|[;&|\n(\s])trap\s/.test(st)) return { naze: 'set -e・trap' };
  // 管を持つ文の段を全部見る（足すと命令の中の全部の管に効くので、当たりの管だけでなく全部）
  for (const s of st.split(/&&|\|\||[;\n&()]/)) {
    const stages = s.split(/(?<!\|)\|(?![|&])/);
    if (stages.length < 2) continue;
    for (let i = 0; i < stages.length; i++) {
      const { na, args } = kanNoTe(stages[i]);
      if (ICHI_GA_KOTAE.has(na)) return { naze: '管に ' + na + '（当たり無し・違い有りを 1 で返す）' };
      if (na === 'head') {
        const a = args.join(' ');
        if (!/(^|\s)-[nc]\s*-[0-9]+(\s|$)|--(lines|bytes)=-[0-9]+/.test(a)) return { naze: 'head が先に閉じる（141）' };
      }
      if (na === 'tail' && /(^|\s)-[a-zA-Z]*[fF]|--follow/.test(args.join(' '))) return { naze: 'tail -f は終わらない' };
    }
  }
  return { command: 'set -o pipefail; ' + c, sw: hits.map(h => h.sw).join('・') };
}

// 紙 1994：足せる形（pipefailTasu が command を返す）は block-wait.js が直して通すので、ここでは止めない（二つの組の答えを食い違わせない）
function check(cmd, tool) {
  const r = kenmi(cmd, tool, false);
  if (!r) return null;
  if (r.rule === 'status') { let t = null; try { t = pipefailTasu(cmd, tool); } catch (e) { t = null; } if (t && t.command) return null; }
  return r;
}

function message(r) {
  if (r.rule === 'and') return '弾きました（管の尻：管が `' + r.sw + '` で終わるので、`&&`／`||` が見るのは `' + r.sw + '` の番号（ほぼいつも 0）。前の試しが落ちても `' + r.act + '` が走る）。紙 1828・案 #235。\n直し方：頭に `set -o pipefail; ` を付けて打ち直す。\n';
  if (r.rule === 'status') return '弾きました（管の尻：次の文の `$?` が持つのは管の尻 `' + r.sw + '` の番号で、量りたい命令の番号ではない）。紙 1828・案 #235。\n直し方：頭に `set -o pipefail; ` を付けて打ち直す。\n';
  return '弾きました（管の尻：PowerShell で管の尻が外の exe `' + r.sw + '` なので、次の文の `$LASTEXITCODE` は `' + r.sw + '` の番号（ほぼいつも 0）に替わっている）。紙 1828・案 #235。\n直し方：管を外して打ち直す（`試し; if ($LASTEXITCODE -eq 0) { … }`）。\n';
}

module.exports = { check, message, kenmi, pipefailTasu };

if (require.main === module) {
  let buf = '', done = false;
  const fin = () => {
    if (done) return; done = true;
    try {
      if (!buf.trim()) { process.exit(0); }
      const j = JSON.parse(buf.replace(/^\uFEFF/, ''));
      const tool = String(j.tool_name || '');
      if (tool !== 'Bash' && tool !== 'PowerShell') process.exit(0);
      const c = j.tool_input && j.tool_input.command;
      if (typeof c !== 'string' || !c) process.exit(0);
      const r = check(c, tool);
      if (!r) process.exit(0);
      process.stderr.write(message(r));
      process.exit(2);
    } catch (e) {
      logLine('中で落ちたので通した：' + String(e && e.message || e).slice(0, 200).replace(/[\r\n\t]+/g, ' '));
      process.exit(0);
    }
  };
  const tm = setTimeout(fin, 1500);
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', d => { buf += d; });
  process.stdin.on('end', () => { clearTimeout(tm); fin(); });
  process.stdin.on('error', () => { clearTimeout(tm); fin(); });
}
