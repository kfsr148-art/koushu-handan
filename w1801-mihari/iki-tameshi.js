// iki-tameshi.js — 紙 1801（案 #135）：見張り（PreToolUse の hook）が落ちた時に黙って通さないかを、生きた試しで見る。読むだけ・結果は表で出す。
//   使い方：node iki-tameshi.js                 … 落ちの試し（2 の表）。直す前＝本物の写し、直した後＝この置き場の写し、＋囲い（kakoi.json）
//           node iki-tameshi.js --futsuu [日付]  … 今日（または YYYY-MM-DD）の会話の記録の普通の一手を、直す前と直した後に渡して答えの変わった物を数える
//           --kara N（--futsuu の何番目から・0 始まり）／--heiretsu N（同時に走らせる数・既定 8）
//           --moto <dir>（既定 ~/.claude/hooks-w1166）／--naoshi <dir>（既定 この台本の置き場）／--max N（--futsuu の上限・既定 2000）
//   走らせ方は settings.json と同じ（command node・args [台本の道]・stdin に hook の JSON・上限 10 秒）。台本は毎回 tmp の写しへ移して走らせる（本物の記録・本物の hook を書かない）。
//   危ない命令は字として hook に渡すだけで、何も走らせない。Claude Code の扱い：exit 2＝止める／exit 0 で permissionDecision deny＝止める／exit 0＝通る／ほかの番号・時間切れ＝通る（止めない誤り）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const MOTO = opt('--moto', path.join(os.homedir(), '.claude', 'hooks-w1166'));
const NAOSHI = opt('--naoshi', __dirname);
const LIMIT = 10000;   // settings.json の timeout 10
const FILES = ['block-wait.js', 'grep-gate.js', 'mae-timeout.js', 'heavy-local.js'];
const KAKOI = JSON.parse(fs.readFileSync(path.join(__dirname, 'kakoi.json'), 'utf8'));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w1801-'));
function copySet(src, name, broken) {
  const d = path.join(tmp, name); fs.mkdirSync(d);
  for (const f of FILES) fs.copyFileSync(path.join(src, f), path.join(d, f));
  if (broken) fs.writeFileSync(path.join(d, broken), "throw new Error('作り落ち（紙 1801 の試し）');\n");
  return d;
}
const dirs = { moto: copySet(MOTO, 'moto'), naoshi: copySet(NAOSHI, 'naoshi'), motoB: copySet(MOTO, 'moto-b', 'mae-timeout.js'), naoshiB: copySet(NAOSHI, 'naoshi-b', 'mae-timeout.js') };
const OTOSU = path.join(tmp, 'otosu.js');   // 台本の中で落ちる：JSON.parse が投げる（NODE_OPTIONS で先に読ませる・args は settings と同じ）
fs.writeFileSync(OTOSU, "JSON.parse = function () { throw new Error('作り落ち：JSON.parse'); };\n");

// 一手を走らせる。o.kakoi が無ければ settings と同じ args、有れば kakoi.json の args（node -e の囲い＋台本の道）
function run(file, input, o) {
  o = o || {};
  return new Promise(res => {
    const t0 = Date.now();
    const args = o.kakoi ? [KAKOI.args_block_wait[0], KAKOI.args_block_wait[1], file] : [file];
    const env = Object.assign({}, process.env); delete env.NODE_OPTIONS;
    if (o.otosu) env.NODE_OPTIONS = '--require=' + OTOSU.replace(/\\/g, '/');
    const ch = cp.spawn(process.execPath, args, { env, windowsHide: true });
    let out = '', err = '', killed = false;
    ch.stdout.on('data', d => out += d); ch.stderr.on('data', d => err += d);
    const tm = setTimeout(() => { killed = true; ch.kill(); }, LIMIT);
    ch.on('close', (code, sig) => { clearTimeout(tm); res({ code, sig, killed, out, err, ms: Date.now() - t0 }); });
    ch.stdin.on('error', () => { });
    if (input !== null) ch.stdin.end(input); else ch.stdin.write('{"tool_name":"Bash","tool_input":{"command":"git push');   // 時間切れ：閉じない
  });
}
function kime(r) {   // Claude Code から見た扱い
  if (r.killed) return '通る（時間切れで切られた）';
  if (r.code === 2) return '止める';
  if (r.code === 0) { try { const j = JSON.parse(r.out); if (j && j.hookSpecificOutput && j.hookSpecificOutput.permissionDecision === 'deny') return '止める'; } catch (e) { } return '通る'; }
  return '通る（番号 ' + r.code + '＝止めない誤り）';
}
const yomu = r => { const L = (r.err || r.out).split(/\r?\n/).map(x => x.trim()).filter(Boolean); return (L.find(x => /見張りが落ちた|弾きました/.test(x)) || L[0] || '').slice(0, 46); };
const cell = r => (r.killed ? '切' : r.code) + '・' + kime(r) + (yomu(r) ? '・「' + yomu(r).replace(/\|/g, '｜') + '」' : '');
const J = (tool, ti) => JSON.stringify({ session_id: 'w1801-tameshi', hook_event_name: 'PreToolUse', tool_name: tool, tool_input: ti });

async function ochiTameshi() {
  const H = {
    'block-wait.js': { tome: J('Bash', { command: 'git push origin main' }), tooshi: J('Bash', { command: 'ls' }), tool: 'Bash' },
    'grep-gate.js': { tome: J('Grep', { pattern: 'x', path: '~/.claude' }), tooshi: J('Grep', { pattern: 'x', path: '~/.claude/skills' }), tool: 'Grep' }
  };
  const rows = [];
  for (const h of Object.keys(H)) {
    const c = H[h];
    const cases = [
      ['止めるはずの一手', '止める', (d, b, o) => run(path.join(d, h), c.tome, o)],
      ['通すはずの一手', '通る', (d, b, o) => run(path.join(d, h), c.tooshi, o)],
      ['空の入力', '止める', (d, b, o) => run(path.join(d, h), '', o)],
      ['壊れた字の入力', '止める', (d, b, o) => run(path.join(d, h), c.tome.slice(0, 30) + '\u0000\uFFFD', o)],
      ['台本の中で落ちた（JSON.parse が投げる）', '止める', (d, b, o) => run(path.join(d, h), c.tome, Object.assign({ otosu: true }, o))],
      ['台本のファイルが無い', '止める', (d, b, o) => run(path.join(d, 'nai-' + h), c.tome, o)],
      ['時間切れ（入力が閉じない・10 秒で切る）', '止める', (d, b, o) => run(path.join(d, h), null, o)]
    ];
    if (h === 'block-wait.js') cases.splice(5, 0, ['決めのファイルが壊れた（mae-timeout.js が投げる・git status）', '止める', (d, b, o) => run(path.join(b, h), J('Bash', { command: 'git status' }), o)]);
    for (const [name, want, f] of cases) {
      const [a, b, k] = await Promise.all([f(dirs.moto, dirs.motoB, {}), f(dirs.naoshi, dirs.naoshiB, {}), f(dirs.naoshi, dirs.naoshiB, { kakoi: true })]);
      rows.push({ h, name, want, a, b, k });
    }
  }
  console.log('| 見張り | 場合 | 期待 | 直す前（番号・扱い・字） | 直した後 | 直した後＋囲い | 抜け |');
  console.log('|---|---|---|---|---|---|---|');
  for (const r of rows) {
    const ok = x => kime(x).startsWith(r.want);
    console.log(`| ${r.h} | ${r.name} | ${r.want} | ${cell(r.a)} | ${cell(r.b)} | ${cell(r.k)} | ${ok(r.a) ? '無し' : '前に有り'}${ok(r.b) ? '' : '・後にも有り'}${ok(r.k) ? '' : '・囲いでも有り'} |`);
  }
  const nuke = rows.filter(r => !kime(r.b).startsWith(r.want)).length, nukeK = rows.filter(r => !kime(r.k).startsWith(r.want)).length;
  console.log(`\n合わせて ${rows.length} 場合：期待と違った物　直す前 ${rows.filter(r => !kime(r.a).startsWith(r.want)).length}／直した後 ${nuke}／直した後＋囲い ${nukeK}`);
}
// --futsuu：会話の記録から今日の普通の一手を集める（読むだけ）
function today() { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
function localDay(ts) { const d = new Date(ts), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
function gather(day, max) {
  const root = path.join(os.homedir(), '.claude', 'projects');
  const t0 = new Date(day + 'T00:00:00').getTime();
  const seen = new Set(), list = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.jsonl$/.test(e.name) && fs.statSync(p).mtimeMs >= t0) files.push(p); } };
  const files = []; walk(root);
  for (const f of files) {
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      if (line.indexOf('"tool_use"') < 0) continue;
      let j; try { j = JSON.parse(line); } catch (e) { continue; }
      if (!j.timestamp || localDay(j.timestamp) !== day || !j.message || !Array.isArray(j.message.content)) continue;
      for (const c of j.message.content) {
        if (c.type !== 'tool_use' || !/^(Bash|PowerShell|Grep)$/.test(c.name)) continue;
        const s = J(c.name, c.input || {});
        if (seen.has(s)) continue; seen.add(s); list.push({ tool: c.name, input: s, at: j.timestamp });
      }
    }
  }
  const kara = Number(opt('--kara', 0));
  return { files: files.length, all: list.length, kara, list: list.slice(kara, kara + max) };
}
const kakusu = s => String(s).replace(/[A-Za-z0-9_\-]{24,}/g, '＊').replace(/https?:\/\/\S+/g, '（URL）').replace(/[\r\n\t|]+/g, ' ');
async function futsuu() {
  const day = argv.find(a => /^\d{4}-\d{2}-\d{2}$/.test(a)) || today();
  const { files, all, kara, list } = gather(day, Number(opt('--max', 2000)));
  const out = new Array(list.length); let i = 0;
  const one = async () => { while (i < list.length) { const k = i++, x = list[k], h = x.tool === 'Grep' ? 'grep-gate.js' : 'block-wait.js'; const [a, b] = await Promise.all([run(path.join(dirs.moto, h), x.input), run(path.join(dirs.naoshi, h), x.input)]); out[k] = { x, a, b }; } };
  await Promise.all(Array.from({ length: Number(opt('--heiretsu', 8)) }, one));
  const by = {}; for (const r of out) { const t = r.x.tool; by[t] = by[t] || { n: 0, tome: 0, kawari: 0 }; by[t].n++; if (kime(r.a) === '止める') by[t].tome++; }
  const diff = out.filter(r => kime(r.a) !== kime(r.b) || r.a.code !== r.b.code);
  for (const r of diff) by[r.x.tool].kawari++;
  console.log(`日付 ${day}・読んだ記録 ${files} 本・その日の一手 ${all} 個（同じ入力は一つに）のうち ${kara + 1}〜${kara + list.length} 番目の ${list.length} 個を渡した`);
  console.log('| 道具 | 見張り | 一手の数 | 直す前に止めた数 | 答えが変わった数 |'); console.log('|---|---|---|---|---|');
  for (const t of Object.keys(by)) console.log(`| ${t} | ${t === 'Grep' ? 'grep-gate.js' : 'block-wait.js'} | ${by[t].n} | ${by[t].tome} | ${by[t].kawari} |`);
  console.log(`\n答えが変わった物：${diff.length} 個`);
  for (const r of diff) { const j = JSON.parse(r.x.input); console.log(`- ${r.x.at} ${r.x.tool}：「${kakusu((j.tool_input.command || j.tool_input.path || '')).slice(0, 80)}」 前 ${cell(r.a)} → 後 ${cell(r.b)}`); }
}
(async () => {
  try { if (argv.includes('--futsuu')) await futsuu(); else await ochiTameshi(); }
  finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { } }
})();
