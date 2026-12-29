// heavy-local.js — 「手元で回してはいけない重い物（5分超・ヘッドレスのブラウザの走り）」の決めを一つに持つ（2026-11-27・橋の枠 三百七十八・作法40・41）。
//   ＊使う側：block-wait.js（PreToolUse の関所・命令を弾く）／stall-heavy.js（起こしても進まない時に手元の走りを止めて雲へ起こし直す）。
//   ＊ここは字を読んで判じるだけ（何も走らせない・何も止めない）。重い台本を足す・外す時は classify() だけを直す。
'use strict';
const fs = require('fs');

const STATE = 'kfsr148-art/koushu-state', HANDAN = 'kfsr148-art/koushu-handan';
const cloud = {
  advice: () => ({ repo: STATE, wf: 'advice-sample.yml', fields: ['force=true'] }),
  job: f => ({ repo: HANDAN, wf: 'job.yml', fields: ['only=' + f] }),
  own: wf => ({ repo: HANDAN, wf: wf, fields: [] }),
  battle: n => ({ repo: HANDAN, wf: 'battle.yml', fields: n ? ['games=' + n] : [] })
};

// 台本の道と引数 → 重ければ {name, cloud}（雲の道が決まらない物は cloud:null）。重くなければ null。
function classify(script, args) {
  const p = String(script || '').replace(/\\/g, '/').toLowerCase();
  if (!p || p.indexOf('.claude/') >= 0) return null;   // 見張り・関所の台本は対象外
  const file = p.split('/').pop();
  if (/\.(?!js$)[a-z0-9]+$/.test(file)) return null;
  const base = file.replace(/\.js$/, ''), a = (args || []).map(String), has = f => a.indexOf(f) >= 0;
  const hit = c => ({ name: base + '.js', cloud: c });
  const inJobs = /(^|\/)scratchpad\/jobs\//.test(p);
  if (inJobs) {
    if (base === 'check-fast') return hit(cloud.job('check-fast.js'));
    if (base === 'panel-check') return hit(cloud.job('panel-check.js'));
    if (/-rate$/.test(base) && has('--local')) return null;   // 手元の極小の試し
    if (/(^|-)aite[0-9]*(-|$)|^core-battle|^shinpan-omomi$|^v1513-big-check$|^advdup-(full|scan)-run$|-rate$/.test(base)) return hit(cloud.job(base + '.js'));
    return null;
  }
  if (base === 'advice-sample' || base === 'advice-shots') return hit(cloud.advice());
  if (base === 'check' || base === 'check-all' || base === 'check-fast') return hit(cloud.job('check-fast.js'));
  if (base === 'panel-check') return has('--static') ? null : hit(cloud.job('panel-check.js'));
  if (base === 'mitate-fold' || base === 'mitate-kazoe') return hit(cloud.own(base + '.yml'));
  if (base === 'core-battle') {   // 一局およそ7.7秒。30局まで（約4分）は通す
    const n = a.length ? Number(a[0]) : 1000;
    return n > 0 && n <= 30 ? null : hit(cloud.battle(n > 0 ? n : 0));
  }
  if (base === 'shot-all') return (has('--only') || has('--index-only')) ? null : hit(null);
  if (/(^|\/)reports\//.test(p) && /(^|-)aite[0-9]*(-|$)/.test(base)) return hit(null);
  return null;
}

// 命令の字を「区切りごとの語の並び」にする（引用の中の区切りは切らない・# の注釈は捨てる）
function segments(text) {
  const segs = []; let toks = [], cur = '', has = false, q = '';
  const endTok = () => { if (has) toks.push(cur); cur = ''; has = false; };
  const endSeg = () => { endTok(); if (toks.length) segs.push(toks); toks = []; };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === q) q = '';
      else if (q === '"' && ch === '\\' && text[i + 1] === '"') { cur += '"'; i++; }
      else cur += ch;
      continue;
    }
    if (ch === '"' || ch === "'") { q = ch; has = true; }
    else if (ch === '#' && !has) { while (i + 1 < text.length && text[i + 1] !== '\n') i++; }
    else if (';|&\n(){}`'.indexOf(ch) >= 0) endSeg();
    else if (/\s/.test(ch)) endTok();
    else { cur += ch; has = true; }
  }
  endSeg(); return segs;
}

// 行をまたぐ書き物（heredoc・here-string）は本文なので外す。殻（bash／pwsh）へ流し込む heredoc だけは命令として読む
function stripDocs(c) {
  let s = String(c).replace(/\r\n/g, '\n').replace(/@(['"])[ \t]*\n[\s\S]*?\n\1@/g, "''").replace(/[\\`]\n/g, ' ');
  const lines = s.split('\n'), out = [], run = [];
  for (let i = 0; i < lines.length; i++) {
    out.push(lines[i]);
    const m = /(^|[^<])<<-?[ \t]*(["']?)([A-Za-z_][A-Za-z0-9_]*)\2/.exec(lines[i]);
    if (!m) continue;
    const body = [];
    while (i + 1 < lines.length && lines[i + 1].trim() !== m[3]) body.push(lines[++i]);
    i++;
    if (/(^|[;&|][ ]*)(bash|sh|pwsh|powershell)([ ]+-[A-Za-z]+)*[ ]*<</.test(lines[i - body.length - 1] || '')) run.push(body.join('\n'));
  }
  return { text: out.join('\n'), run: run };
}

const baseName = t => String(t || '').replace(/\\/g, '/').split('/').pop().toLowerCase().replace(/\.(exe|cmd)$/, '');

// node の語の並び（node より後ろ）→ 走る台本と引数。--check・-e などは台本を走らせないので null
function nodeScript(rest) {
  for (let i = 0; i < rest.length; i++) {
    const t = rest[i];
    if (/^(--check|-c|-e|--eval|-p|--print|-v|--version)$/.test(t)) return null;
    if (/^(-r|--require|--import)$/.test(t)) { i++; continue; }
    if (t[0] === '-') continue;
    return { script: t, args: rest.slice(i + 1) };
  }
  return null;
}

function fromSegment(tok, depth, readFile) {
  let i = 0;
  while (i < tok.length) {
    const t = tok[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(t) || /^(time|nohup|exec|env|then|do|else|elif|if|!|nice)$/.test(t)) { i++; continue; }
    if (/^\$[A-Za-z_:][A-Za-z0-9_:]*$/.test(t) && tok[i + 1] === '=') { i += 2; continue; }
    if (t === 'timeout') { i++; while (i < tok.length && /^(-|[0-9])/.test(tok[i])) i++; continue; }
    break;
  }
  if (i >= tok.length) return null;
  const head = tok[i], h = baseName(head), rest = tok.slice(i + 1), sub = s => scan(s, depth + 1, readFile);
  // local-run.ps1 は手元で切り離して走らせる道。渡す台本の中身も読む
  const viaLocal = words => {
    for (let k = 0; k < words.length; k++) {
      let r = /\s/.test(words[k]) ? sub(words[k]) : null;
      if (!r && /^-script$/i.test(words[k]) && words[k + 1] && readFile) { const body = readFile(words[k + 1]); if (body) r = sub(body); }
      if (!r) { const c = classify(words[k], words.slice(k + 1)); if (c && /\.js$/i.test(words[k])) r = c; }
      if (r) return r;
    }
    return null;
  };
  if (h === 'node') { const n = nodeScript(rest); return n ? classify(n.script, n.args) : null; }
  if (h === 'local-run.ps1') return viaLocal(rest);
  if (h === 'bash' || h === 'sh') { const k = rest.findIndex(x => /^-[a-z]*c$/.test(x)); return k >= 0 && rest[k + 1] ? sub(rest[k + 1]) : null; }
  if (h === 'powershell' || h === 'pwsh') {
    const f = rest.findIndex(x => /^-(f|file)$/i.test(x));
    if (f >= 0) return baseName(rest[f + 1]) === 'local-run.ps1' ? viaLocal(rest.slice(f + 2)) : null;
    const k = rest.findIndex(x => /^-(c|command)$/i.test(x));
    return k >= 0 ? sub(rest.slice(k + 1).join(' ')) : null;
  }
  if (h === 'cmd') { const k = rest.findIndex(x => /^\/+c$/i.test(x)); return k >= 0 ? sub(rest.slice(k + 1).join(' ')) : null; }
  if (h === 'invoke-expression' || h === 'iex') return sub(rest.join(' '));
  if (h === 'start-process' || h === 'start' || h === 'saps') {
    if (!rest.some(x => baseName(x) === 'node')) return null;
    const words = rest.join(' ').split(/[ ,]+/).filter(Boolean);
    const k = words.findIndex(x => /\.js$|(^|[\\\/])check(-all)?$/i.test(x));
    return k >= 0 ? classify(words[k], words.slice(k + 1)) : null;
  }
  if (/[\\\/]/.test(head) && /\.js$/i.test(head)) return classify(head, rest);   // ./check-all.js の直の起こし
  return null;
}

function scan(cmd, depth, readFile) {
  if (depth > 3) return null;
  const d = stripDocs(cmd), segs = segments(d.text.replace(/\(Get-Command[ ]+node(\.exe)?\)\.(Source|Path)/gi, 'node'));
  for (const s of segs) { while (s.length > 1 && /^(do|then|else)$/.test(s[0])) s.shift(); }
  for (const s of segs) { const r = fromSegment(s, depth, readFile); if (r) return r; }
  for (const b of d.run) { const r = scan(b, depth + 1, readFile); if (r) return r; }
  // ヘッドレスのブラウザを繰り返し起こす形（一回だけの小さな試しは通す）
  const isBrowser = x => /^(msedge|chrome|chromium|chromium-browser|google-chrome|\$edge|\$browser|\$chrome)$/.test(baseName(x));
  const drives = segs.some(s => s.some(isBrowser) && s.some(x => /^["']?--headless/.test(x)) && (isBrowser(s[0]) || /^(start-process|start|saps|timeout)$/i.test(s[0]) || (s[1] === '=' && isBrowser(s[2]))));
  if (drives && segs.some(s => /^(for|foreach|while|foreach-object|%|xargs)$/i.test(s[0]))) return { name: 'ヘッドレスのブラウザの繰り返し', cloud: null };
  return null;
}

function readLocal(f) {
  try {
    const w = String(f).replace(/^\/([a-z])\//i, '$1:/');
    return fs.statSync(w).size < 200000 ? fs.readFileSync(w, 'utf8') : '';
  } catch (e) { return ''; }
}
function heavyCommand(cmd, readFile) { return scan(String(cmd || ''), 0, readFile || readLocal); }

// 雲で回す一行（雲の走りは kumo-set の登録を同じ命令に付けないと関所が弾くので、続けて書く）
function runLine(c) { return 'gh workflow run ' + c.wf + ' -R ' + c.repo + c.fields.map(f => ' -f ' + f).join(''); }
function cloudAdvice(hit) {
  if (!hit.cloud) return '雲の道がまだ無い物：台本を scratchpad/jobs/ に置いて押すか、gh workflow run job.yml -R ' + HANDAN + ' -f only=<台本の名>';
  const c = hit.cloud;
  return '雲で回す一行：' + runLine(c) + '\n'
    + '（先に gh run list --workflow ' + c.wf + ' -R ' + c.repo + ' で同じ印（同じ仕事）が queued／in_progress に無いことを確かめる＝作法37。別の仕事が走っていても起こす（枠 992）。同じ命令の後ろに登録を付ける：; powershell -File ~/.claude/kumo-set.ps1 -State waiting -Mark <印> -Subj <題> -Sha <commit> -Workflow ' + c.wf + (c.repo === STATE ? ' -Repo ' + STATE : '') + ' -Eta HH:mm -Next <続きの指示>）';
}

module.exports = { classify, segments, nodeScript, heavyCommand, cloudAdvice, runLine, cloud, baseName };
