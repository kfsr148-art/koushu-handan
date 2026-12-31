// kugiri.js — 紙 1985（案 #400）：命令を区切り（; && || | & 改行・( ) { }・$( )・<( )）ごとに分け、本当に走らせる頭だけを並べる。
//   使う所：hooks-w1166/block-wait.js（名の決め）・hooks-w1811/kai/lib/shouko.js（押した・commit の証）。字は走らせない（読むだけ）。
//   考え方の元：https://dev.to/ji_ai/claude-code-pretooluse-hook-80-of-91-secret-blocks-were-false-alarms-2hg4
//     （命令の字全体を grep すると 91 回の止めの 80 回が間違い。引用を一つの語に保ち ; | & で分けて、頭の動詞を見る。ヒアドキュメントの中身は
//      python3・node に渡す時を除いて外す）。すり抜けた形（readFileSync で中から読む・名の違う鍵のファイル）は、下の (5)(7)(8) で受ける。
//   決め：
//     (1) 引用の中（'…'・"…"）は一つの語。"…" の中に $( か ` が在れば、中で走るので「分からない」（fumei）。
//     (2) ヒアドキュメントの中身：頭が殻（bash・sh・powershell・pwsh・cmd・eval・source）なら中身を命令として分け直す。
//         頭が node・python なら中身は「コード」（code）。ほかの頭（cat > f など）なら書く字なので見ない。閉じていない物は fumei。
//     (3) 頭の前置き（timeout N・env・command・exec・nice・nohup・time・sudo・stdbuf・xargs・& ・call・NAME=値）は外して次の語を頭にする。
//     (4) 殻に字で渡す形（bash -c '…'・sh -c・powershell -Command '…'・cmd /c '…'・eval '…'・Invoke-Expression '…'）は、その字を分け直す。
//     (5) node -e／-p／python -c の字と、node -・python - に流すヒアドキュメントは code。code に別の命令を起こす字（child_process・execSync・
//         spawn・subprocess・os.system など）が在れば、呼ぶ側は code の字全体を今までの決めで見る（kodoTsukau）。
//     (6) 頭が分からない形は fumei：頭が変数（$x）・頭が引用の中に $ ・閉じていない引用・管の先が殻か node・python で字を受けるだけ（echo … | bash）・
//         <<< を殻・node・python に渡す・中身を走らせる包み（Start-Process・Invoke-Command・wsl・ssh・find -exec・watch・parallel など）。
//     (7) fumei の時、呼ぶ側は今まで通り命令の字全体で見る（止める側に倒す）。この台本が読めない・落ちた時も同じ。
//     (8) 頭の名は道を外した名（小文字・.exe を外す）。node・python の頭は、走らせる台本（最初の - で始まらない語・-r／--require／--import の値も）を
//         script に並べる。npm run X・npx X・npm exec X は X を script に並べる。
'use strict';
const path = require('path');

const SHELL = /^(bash|sh|zsh|dash|ksh|ash|powershell|pwsh|cmd)$/;
const INTERP = /^(node|nodejs|python|python3|python2|py|deno|bun|ruby|perl|php)$/;
const MAE = /^(timeout|env|command|exec|nice|nohup|time|sudo|stdbuf|ionice|xargs|&|call|builtin|noglob|if|then|else|elif|do|while|until|!)$/;
const KURUMU = /^(start-process|saps|start|invoke-command|icm|start-job|sajb|start-threadjob|wsl|ssh|su|runas|setsid|watch|parallel|script|flock|chroot|unbuffer|busybox|doas|pkexec|at|batch|crontab|schtasks|register-scheduledtask|new-scheduledtaskaction|wt|conhost|mintty|winpty|start-sleep-wrapper)$/;
const SPAWN = /child_process|\bexecSync\b|\bexecFileSync\b|\bspawnSync\b|\bspawn\s*\(|\bexec\s*\(|\bexecFile\s*\(|\bfork\s*\(|\bsubprocess\b|\bos\.system\b|\bos\.popen\b|\bPopen\b|\bos\.exec|\bos\.spawn|Bun\.spawn|Deno\.(run|Command)|\bsystem\s*\(|`[^`]*`|\bshell_exec\b|\bpassthru\b|\bproc_open\b|Start-Process|Invoke-Expression|\biex\b|ProcessStartInfo|\bShell\s*\(/;

class Fumei extends Error { constructor(why) { super(why); this.fumei = true; } }

function base(w) { return String(w || '').replace(/\\/g, '/').split('/').pop().replace(/\.exe$/i, '').toLowerCase(); }

// 字を語と区切りに割る。返り：[{ t:'w', v, q（引用を含む）, dollar（引用の外か "…" の中の $）}…, { t:'sep', v }, { t:'here', op, tag, body, quoted }]
function lex(s) {
  const out = []; let i = 0, cur = null;
  const flush = () => { if (cur) { out.push(cur); cur = null; } };
  const w = () => (cur = cur || { t: 'w', v: '', q: false, dollar: false, lead: '', leadOwari: false });   // 紙 1996：lead＝語の頭の、引用の外の字（NAME='値' の NAME= を見る）
  const pendingHere = [];
  while (i < s.length) {
    const c = s[i];
    if (c === '\\' && (s[i + 1] === '\n' || (s[i + 1] === '\r' && s[i + 2] === '\n'))) { i += s[i + 1] === '\r' ? 3 : 2; continue; }   // 継ぎ
    if (c === '\n' || c === '\r') {
      flush(); out.push({ t: 'sep', v: '\n' }); i++;
      if (c === '\r' && s[i] === '\n') i++;
      // ヒアドキュメントの中身をこの行の後から読む
      while (pendingHere.length) {
        const h = pendingHere.shift();
        const lines = []; let found = false;
        while (i <= s.length) {
          let e = s.indexOf('\n', i); if (e < 0) e = s.length;
          let line = s.slice(i, e); if (line.endsWith('\r')) line = line.slice(0, -1);
          i = e + 1;
          const chk = h.dash ? line.replace(/^\t+/, '') : line;
          if (chk.trim() === h.tag) { found = true; break; }
          lines.push(line);
          if (e >= s.length) break;
        }
        if (!found) throw new Fumei('閉じていないヒアドキュメント');
        h.node.body = lines.join('\n');
        if (i > s.length) i = s.length;
      }
      continue;
    }
    if (c === ' ' || c === '\t') { flush(); i++; continue; }
    if (c === "'") { const k = s.indexOf("'", i + 1); if (k < 0) throw new Fumei('閉じていない引用'); w(); cur.v += s.slice(i + 1, k); cur.q = true; i = k + 1; continue; }
    if (c === '"') {
      let k = i + 1, v = '';
      for (; k < s.length; k++) {
        const d = s[k];
        if (d === '\\' && /["\\$`]/.test(s[k + 1] || '')) { v += s[k + 1]; k++; continue; }   // "…" の中で \ が効くのは \" \\ \$ \` だけ（C:\Users はそのまま）
        if (d === '`' && s[k + 1] === '"') { v += '"'; k++; continue; }   // PowerShell の `"
        if (d === '"') break;
        if (d === '$' && /[A-Za-z_{(]/.test(s[k + 1] || '')) { w(); cur.dollar = true; if (s[k + 1] === '(') throw new Fumei('"…" の中の $(…)'); }
        if (d === '`' && !/["$`0abefnrtv]/.test(s[k + 1] || '')) throw new Fumei('"…" の中の裏引用');
        v += d;
      }
      if (k >= s.length) throw new Fumei('閉じていない引用');
      w(); cur.v += v; cur.q = true; i = k + 1; continue;
    }
    if (c === '@' && (s[i + 1] === "'" || s[i + 1] === '"') && /\r?\n/.test(s.slice(i + 2, i + 4))) {   // PowerShell の here-string
      const q = s[i + 1]; const re = new RegExp('\\r?\\n' + q + '@'); const rest = s.slice(i + 2); const m = re.exec(rest);
      if (!m) throw new Fumei('閉じていない here-string');
      const body = rest.slice(0, m.index).replace(/^\r?\n/, '');
      if (q === '"' && /\$\(/.test(body)) throw new Fumei('here-string の中の $(…)');
      flush(); out.push({ t: 'w', v: body, q: true, dollar: q === '"' && /\$[A-Za-z_{]/.test(body), herestr: true }); i += 2 + m.index + m[0].length; continue;
    }
    if (c === '<' && s[i + 1] === '<' && s[i + 2] === '<') { flush(); out.push({ t: 'herestring' }); i += 3; continue; }
    if (c === '<' && s[i + 1] === '<') {
      let k = i + 2, dash = false; if (s[k] === '-') { dash = true; k++; }
      while (s[k] === ' ' || s[k] === '\t') k++;
      const m = /^(['"]?)([A-Za-z_][A-Za-z0-9_.-]*)\1/.exec(s.slice(k));
      if (!m) throw new Fumei('読めない <<');
      flush(); const node = { t: 'here', tag: m[2], quoted: !!m[1], body: null, dash }; out.push(node); pendingHere.push({ tag: m[2], dash, node }); i = k + m[0].length; continue;
    }
    if (c === '$' && s[i + 1] === '(' && s[i + 2] !== '(') { flush(); out.push({ t: 'sep', v: '$(' }); i += 2; continue; }
    if (c === '`') { // 殻の裏引用（PowerShell の継ぎ ` 改行 は継ぎ）
      if (s[i + 1] === '\n' || s[i + 1] === '\r') { i += s[i + 1] === '\r' ? 3 : 2; continue; }
      const k = s.indexOf('`', i + 1); if (k < 0) throw new Fumei('閉じていない裏引用');
      flush(); out.push({ t: 'sep', v: '$(' }); for (const x of lex(s.slice(i + 1, k))) out.push(x); out.push({ t: 'sep', v: ')' }); i = k + 1; continue;
    }
    if ((c === '<' || c === '>') && s[i + 1] === '(') { flush(); out.push({ t: 'sep', v: '$(' }); i += 2; continue; }
    if (c === '&' && s[i + 1] === '&') { flush(); out.push({ t: 'sep', v: '&&' }); i += 2; continue; }
    if (c === '|' && s[i + 1] === '|') { flush(); out.push({ t: 'sep', v: '||' }); i += 2; continue; }
    if (c === '|') { flush(); out.push({ t: 'sep', v: '|' }); i += s[i + 1] === '&' ? 2 : 1; continue; }
    if (c === '>' || c === '<') { // 向け替え：> f・2>&1・>&2・&> f（字は語に入れず、向け先の語は外す）
      let k = i + 1; if (s[k] === '>' || s[k] === '|') k++; if (s[k] === '&') { k++; while (/[0-9-]/.test(s[k] || '')) k++; }
      const num = cur && /^[0-9]+$/.test(cur.v) && !cur.q; if (num) cur = null; else flush();
      out.push({ t: 'redir', v: s.slice(i, k) }); i = k; continue;
    }
    if (c === '&') { if (s[i + 1] === '>') { flush(); out.push({ t: 'redir', v: '&>' }); i += 2; if (s[i] === '>') i++; continue; } flush(); out.push({ t: 'sep', v: '&' }); i++; continue; }
    if (c === '$' && s[i + 1] === '{') { const k = s.indexOf('}', i + 2); if (k < 0) throw new Fumei('閉じていない ${'); w(); cur.v += s.slice(i, k + 1); cur.dollar = true; cur.leadOwari = true; i = k + 1; continue; }   // ${x}
    if (c === ';' || c === '(' || c === ')' || c === '{' || c === '}') { flush(); out.push({ t: 'sep', v: c }); i++; continue; }
    if (c === '#' && !cur) { const k = s.indexOf('\n', i); i = k < 0 ? s.length : k; continue; }   // 書き添え
    if (c === '$') { w(); cur.dollar = true; }
    w(); cur.v += c; if (!cur.q && !cur.leadOwari) cur.lead += c; i++;
  }
  flush();
  if (pendingHere.length) throw new Fumei('閉じていないヒアドキュメント');
  return out;
}

// 語の並びを段（区切りの間）に割る。段＝{ words:[{v,q,dollar}], here:[…], herestring:bool, pipeIn:bool, pipeOut:bool }
function dan(toks) {
  const segs = []; let cur = null, prevPipe = false;
  const start = () => (cur = cur || { words: [], here: [], herestring: false, pipeIn: prevPipe, pipeOut: false });
  let skipNext = false;
  for (const t of toks) {
    if (t.t === 'sep') {
      if (cur) { cur.pipeOut = t.v === '|'; segs.push(cur); cur = null; }
      prevPipe = t.v === '|';
      continue;
    }
    start();
    if (t.t === 'redir') { skipNext = !/&[0-9-]*$/.test(t.v); continue; }
    if (t.t === 'here') { cur.here.push(t); continue; }
    if (t.t === 'herestring') { cur.herestring = true; continue; }
    if (skipNext) { skipNext = false; continue; }   // 向け先の語（> f の f）は頭にも引数にもしない
    cur.words.push(t);
  }
  if (cur) segs.push(cur);
  return segs;
}

const NODE_VAL = /^(-r|--require|--import|--loader|--experimental-loader)$/;
const NODE_SKIPVAL = /^(--max-old-space-size|--stack-size|--input-type|--title|--env-file|--inspect-port|-C|--conditions)$/;

// 一つの段を見る。返り：{ runs:[{head, args, script:[], code:[]}], sub:[字…（分け直す字）] }
function miru(seg, depth, mae) {
  mae = mae || [];   // 紙 1992：外した前置き（while・until・do・timeout:<値> など）をここへ並べる（呼ぶ側が待つループ・長い timeout を見る）
  let ws = seg.words.slice();
  while (ws.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(ws[0].lead || '')) ws.shift();   // NAME=値（紙 1996：値が引用 NAME='a b'・NAME="$x" でも、NAME= が引用の外なら代入）
  if (!ws.length) return { runs: [], sub: [] };
  // 前置きを外す
  for (let guard = 0; guard < 12 && ws.length; guard++) {
    const h = base(ws[0].v);
    if (ws[0].dollar) throw new Fumei('頭が変数');
    if (!MAE.test(h)) break;
    ws.shift();
    mae.push(h);
    if (h === 'timeout') { while (ws.length && /^-/.test(ws[0].v)) { const f = ws.shift().v; if (/^(-s|-k|--signal|--kill-after)$/.test(f)) ws.shift(); } if (ws.length && /^[0-9.]+[smhd]?$/.test(ws[0].v)) mae.push('timeout:' + ws.shift().v); }
    else if (h === 'env') { while (ws.length && (/^-/.test(ws[0].v) || /^[A-Za-z_][A-Za-z0-9_]*=/.test(ws[0].v))) { const f = ws.shift().v; if (/^(-u|-C|--unset|--chdir)$/.test(f)) ws.shift(); } }
    else if (h === 'nice' || h === 'ionice' || h === 'stdbuf') { while (ws.length && /^-/.test(ws[0].v)) { const f = ws.shift().v; if (/^(-n|-c|-p|--adjustment)$/.test(f)) ws.shift(); } }
    else if (h === 'xargs') { while (ws.length && /^-/.test(ws[0].v)) { const f = ws.shift().v; if (/^(-I|-n|-P|-L|-d|-E|-s|-a)$/.test(f)) ws.shift(); } }
    else if (h === 'sudo' || h === 'command' || h === 'exec' || h === 'time') { while (ws.length && /^-/.test(ws[0].v)) ws.shift(); }
  }
  if (!ws.length) return { runs: [], sub: [] };
  if (ws[0].dollar) throw new Fumei('頭が変数');
  const head = base(ws[0].v), args = ws.slice(1);
  const av = args.map(a => a.v);
  const run = { head, args: av, script: [], code: [] };
  const sub = [];
  if (KURUMU.test(head)) throw new Fumei('中身を走らせる包み：' + head);
  if (head === 'find' && av.some(a => /^-(exec|execdir|ok|okdir)$/.test(a))) throw new Fumei('find -exec');
  if ((head === 'git' && av.includes('-c') && av.some(a => /^alias\./i.test(a))) ) throw new Fumei('git の -c alias');
  // 殻
  if (SHELL.test(head) || head === 'eval' || head === 'invoke-expression' || head === 'iex' || head === 'source' || head === '.') {
    if (head === 'eval' || head === 'invoke-expression' || head === 'iex') {
      if (args.some(a => a.dollar)) throw new Fumei('eval に変数');
      if (!args.length) throw new Fumei('eval に字が無い');
      sub.push(av.join(' '));
    } else if (head === 'source' || head === '.') {
      run.script.push(...av.slice(0, 1));
    } else if (head === 'cmd') {
      const k = av.findIndex(a => /^\/[ck]$/i.test(a)); if (k >= 0) { sub.push(av.slice(k + 1).join(' ')); } else if (seg.pipeIn || seg.herestring || seg.here.length) throw new Fumei('cmd が字を受ける');
    } else if (head === 'powershell' || head === 'pwsh') {
      let k = 0, got = false;
      for (; k < av.length; k++) {
        const a = av[k];
        if (/^-(e|ec|enc|encodedcommand)$/i.test(a)) throw new Fumei('powershell -EncodedCommand');
        if (/^-(c|command)$/i.test(a)) { if (av[k + 1] === '-') throw new Fumei('powershell -Command -'); sub.push(av.slice(k + 1).join(' ')); got = true; break; }
        if (/^-(f|file)$/i.test(a)) { run.script.push(av[k + 1] || ''); got = true; break; }
        if (/^-(executionpolicy|ep|windowstyle|w|configurationname|workingdirectory|wd|outputformat|of|inputformat|if|version|v|psconsolefile)$/i.test(a)) { k++; continue; }
        if (/^-/.test(a)) continue;
        sub.push(av.slice(k).join(' ')); got = true; break;   // 印の無い字は -Command
      }
      if (!got && (seg.pipeIn || seg.herestring)) throw new Fumei('powershell が字を受ける');
      for (const h of seg.here) sub.push(h.body);
    } else {
      let k = 0, got = false;
      for (; k < av.length; k++) {
        const a = av[k];
        if (a === '-c' || /^-[a-zA-Z]*c[a-zA-Z]*$/.test(a) && !/^--/.test(a)) { if (args[k + 1] && args[k + 1].dollar && !args[k + 1].q) throw new Fumei('殻 -c に変数'); sub.push(av[k + 1] || ''); got = true; break; }
        if (a === '-s' || a === '-') { break; }
        if (/^-/.test(a)) continue;
        run.script.push(a); got = true; break;
      }
      if (!got && (seg.pipeIn || seg.herestring)) throw new Fumei('殻が管・<<< の字を受ける');
      if (!got) for (const h of seg.here) sub.push(h.body);
    }
    return { runs: [run], sub };
  }
  // node・python など
  if (INTERP.test(head)) {
    // 紙 1996：node --check／-c は構文を見るだけで台本を走らせない（-r・--require・--import・-e・-p が無い時だけ）。走らせる台本に並べない
    if (/^(node|nodejs)$/.test(head) && av.some(a => a === '--check' || a === '-c') && !av.some(a => /^(-r|--require|--import|--loader|--experimental-loader|-e|-p|--eval|--print|-pe)$|^--(require|import|loader|eval|print)=/.test(a))) { run.check = true; return { runs: [run], sub }; }
    let k = 0, got = false;
    for (; k < av.length; k++) {
      const a = av[k];
      if (/^(-e|-p|--eval|--print|-pe|-c)$/.test(a)) { run.code.push(av[k + 1] || ''); got = true; break; }
      if (/^--(eval|print)=/.test(a)) { run.code.push(a.replace(/^--[a-z]+=/, '')); got = true; break; }
      if (NODE_VAL.test(a)) { run.script.push(av[k + 1] || ''); k++; continue; }
      if (/^--(require|import|loader)=/.test(a)) { run.script.push(a.replace(/^--[a-z-]+=/, '')); continue; }
      if (NODE_SKIPVAL.test(a)) { k++; continue; }
      if (head.startsWith('py') && /^-m$/.test(a)) { run.script.push(av[k + 1] || ''); got = true; break; }
      if (a === '-') { break; }
      if (/^-/.test(a)) continue;
      if (args[k].dollar) throw new Fumei('台本の名が変数');
      run.script.push(a); got = true; break;
    }
    if (!got) {
      if (seg.here.length) for (const h of seg.here) { run.code.push(h.body); }
      else if (seg.pipeIn || seg.herestring) throw new Fumei(head + ' が管・<<< の字を受ける');
    }
    return { runs: [run], sub };
  }
  if (head === 'npm' || head === 'pnpm' || head === 'yarn' || head === 'bun') {
    const k = av.findIndex(a => /^(run|run-script|exec|x|dlx)$/.test(a));
    if (k >= 0 && av[k + 1]) run.script.push(av[k + 1]);
    else if (head === 'yarn' && av[0] && !/^-/.test(av[0])) run.script.push(av[0]);
  } else if (head === 'npx' || head === 'pnpx') { const a = av.find(x => !/^-/.test(x)); if (a) run.script.push(a); }
  return { runs: [run], sub };
}

// 命令の字 → { fumei:false, runs:[…] } ／ { fumei:true, why }
function kugiru(cmd, depth) {
  depth = depth || 0;
  if (depth > 6) return { fumei: true, why: '入れ子が深い' };
  try {
    const runs = [], mae = [];
    for (const seg of dan(lex(String(cmd || '')))) {
      const r = miru(seg, depth, mae);
      runs.push(...r.runs);
      for (const s of r.sub) { const x = kugiru(s, depth + 1); if (x.fumei) return x; runs.push(...x.runs); mae.push(...x.mae); }
    }
    return { fumei: false, runs, mae };
  } catch (e) {
    return { fumei: true, why: e && e.fumei ? e.message : '台本の中の誤り：' + (e && e.message) };
  }
}

// code が別の命令を起こしうるか（起こすなら、呼ぶ側は code の字を今までの決めで見る）
function kodoTsukau(code) { return SPAWN.test(String(code || '')); }

module.exports = { kugiru, kodoTsukau, base };
