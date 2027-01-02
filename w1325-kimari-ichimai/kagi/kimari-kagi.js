// kimari-kagi.js - PreToolUse の鍵（枠 1325・紙 w1325-kimari-b-kagi）
//   決まりの紙 ~/.claude/kimari.json の書き換えだけを止める。ほかのファイル・台本の直しは一切止めない。
//   止め方は "ask"（本人の承認が無ければ通らない。承認を出す人がいない claude -p では通らない）。
//   見る道具：Write・Edit・MultiEdit・NotebookEdit（書く先の道）、Bash・PowerShell（命令の字）。
//   Bash・PowerShell は、命令の字に「決まりの紙を指す道」と「書く形」の両方がある時だけ止める。
//   読むだけ（cat・Get-Content・require で読む）は通す。
//   見えない物（止められない物）：別のファイルに書いた台本を走らせて中で書く・字を分けて組み立てる・リンク越し。
//   入力が読めない時は止める（紙 1801 と同じ：落ちた時は通さない）。
'use strict';
const os = require('os');
const path = require('path');

function ochita(what) {
  try { process.stderr.write('見張りが落ちた（kimari-kagi.js：' + String(what).replace(/[\r\n]+/g, ' ').slice(0, 200) + '）。この一手は止めました。\n'); } catch (e) { }
  process.exit(2);
}
process.on('uncaughtException', e => ochita('思わぬ誤り：' + (e && e.message)));

const HOME = String(process.env.KIMARI_KAGI_HOME || os.homedir()).replace(/\\/g, '/').replace(/\/+$/, '');
const MAMORU = (HOME + '/.claude/kimari.json').toLowerCase();

// 道を一つの形（前向き斜線・小文字・ドライブ字 c:/）に揃える。cwd があれば相対を解く。
function soroe(p, cwd) {
  let s = String(p || '').trim().replace(/^["']|["']$/g, '');
  if (!s) return '';
  s = s.replace(/\\/g, '/');
  s = s.replace(/^~(?=\/|$)/, HOME)
    .replace(/^\$\{?HOME\}?(?=\/|$)/i, HOME)
    .replace(/^\$env:(USERPROFILE|HOME)(?=\/|$)/i, HOME)
    .replace(/^%(USERPROFILE|HOME)%(?=\/|$)/i, HOME)
    .replace(/^\/([a-z])\//i, (m, d) => d + ':/')
    .replace(/^\/([a-z])$/i, (m, d) => d + ':/');
  const abs = /^[a-z]:\//i.test(s) || s.startsWith('/');
  if (!abs) {
    if (!cwd) return null; // 相対で cwd が分からない
    const c = soroe(cwd, '');
    if (!c) return null;
    s = c + '/' + s;
  }
  s = path.posix.normalize(s).replace(/\/+$/, '');
  return s.toLowerCase();
}

function mamoruMichi(p, cwd) {
  const s = soroe(p, cwd);
  if (s === null) return path.posix.basename(String(p).replace(/\\/g, '/')).toLowerCase() === 'kimari.json';
  return s === MAMORU;
}

// 命令の字の中から kimari.json を指す道を拾う。一つでも守る道に当たれば true。
function meireiNiAru(cmd, cwd) {
  const re = /[^\s'"`=<>|;&(),{}]*kimari\.json/gi;
  let m; let ataru = false;
  while ((m = re.exec(cmd))) {
    const tok = m[0];
    // 後ろに字が続く物（kimari.json.bak など）は別のファイル
    const next = cmd.charAt(m.index + tok.length);
    if (next && /[A-Za-z0-9_.\-]/.test(next)) continue;
    if (mamoruMichi(tok, cwd)) { ataru = true; break; }
  }
  return ataru;
}

// 書く形。決まりの紙を指す道が命令にある時だけ見る。
const KAKU = [
  />/, // 書き出し（> と >>）。比べの -gt などは字が違うので当たらない
  /\btee\b/i, /\bsed\b[^\n]*\s-[a-z]*i/i, /\bperl\b[^\n]*\s-[a-z]*i/i,
  /\b(cp|mv|rm|install|truncate|touch|ln|dd|rsync)\b/i, /\bchmod\b/i,
  /\b(Set-Content|Add-Content|Out-File|Clear-Content|Remove-Item|Move-Item|Copy-Item|Rename-Item|New-Item|Set-ItemProperty|Tee-Object)\b/i,
  /\b(sc|ac|del|erase|ren|rni|ri|mi|cpi|ni|clc|move|copy)\b/i,
  /(writeFile|appendFile|createWriteStream|rename|unlink|rmSync|copyFile|cpSync|truncate|symlink|link)(Sync)?\s*\(/i,
  /\bWrite(AllText|AllLines|AllBytes)\b|\bAppendAll(Text|Lines)\b|\]::(Move|Copy|Delete|Replace)\b/i,
  /\bopen\s*\([^)]*['"][wax+]/i, /\.write_text\s*\(|\.write_bytes\s*\(|shutil\./i,
  /\bjq\b[^\n]*--in-place|\bsponge\b/i,
  /\bgit\b[^\n]*\b(checkout|restore|mv|rm|apply|stash)\b/i,
];

function kimeru(j) {
  const tool = String(j.tool_name || '');
  const ti = j.tool_input || {};
  const cwd = j.cwd || '';
  if (/^(Write|Edit|MultiEdit|NotebookEdit)$/.test(tool)) {
    const p = ti.file_path || ti.notebook_path || ti.path || '';
    return p && mamoruMichi(p, cwd) ? tool + ' が決まりの紙を書き換えようとした' : '';
  }
  if (tool === 'Bash' || tool === 'PowerShell') {
    const cmd = String(ti.command || '');
    if (!/kimari\.json/i.test(cmd)) return '';
    if (!meireiNiAru(cmd, cwd)) return '';
    for (const r of KAKU) if (r.test(cmd)) return tool + ' の命令が決まりの紙に書く形を持っている（' + r.source.slice(0, 40) + '）';
    return '';
  }
  return '';
}

function go(j) {
  let why = '';
  try { why = kimeru(j); } catch (e) { ochita('台本の中の誤り：' + (e && e.message)); }
  if (why) {
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: '[決まりの紙の鍵・枠 1325] ' + why + '。~/.claude/kimari.json は本人の承認なしに書き換えない。次の手：書き換えずに、直したい中身を札に書いて本人に渡す。' } }));
  }
  process.exit(0);
}

let buf = '', done = false;
const fin = (late) => {
  if (done) return; done = true;
  let j;
  try { j = JSON.parse(buf.replace(/^\uFEFF/, '')); } catch (e) { ochita(late ? '時間切れ（1.5 秒で入力が閉じない）' : buf.trim() ? '入力が JSON でない：' + e.message : '入力が空'); }
  if (!j || typeof j !== 'object') ochita('入力が JSON の物でない');
  go(j);
};
if (require.main === module) {
  const tm = setTimeout(() => fin(true), 1500);
  process.stdin.on('data', d => { buf += d; });
  process.stdin.on('end', () => { clearTimeout(tm); fin(false); });
  process.stdin.on('error', e => { clearTimeout(tm); ochita('stdin の誤り：' + (e && e.message)); });
}
module.exports = { kimeru, soroe };
