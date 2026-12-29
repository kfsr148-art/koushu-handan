// kazoe.js — 紙 1827：この台の会話の記録（~/.claude/projects/**/*.jsonl）を読むだけで数える。外へは出さない。
//   出すのは数だけ（会話の番号・命令の字・本人の言葉は出さない）。抜き出した手は os.tmpdir の写しに置く（公開の置き場には置かない）。
//   node kazoe.js nuku <始め> <終わり>  … 記録のファイルを範囲で読み、手（道具の呼び）を一時の写しへ足す
//   node kazoe.js hiroenai              … する事 3：書き込みの道具に出ない書き込み（PowerShell・node・bash の台本）を、会話 50 本で数える
//   node kazoe.js mae                   … する事 4：同じ時に走っていた働き手どうしの、同じファイル・巻き込みを数える（見張りの決めで記録を流し直す）
//   node kazoe.js futsuu <始め> <終わり> … 試し：普通の一手を本物の butsukari.js に通し、止めた数と一回の秒を出す
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const { wakeru, gitMiwake, seiki } = require('./butsukari.js');
const PROJ = path.join(os.homedir(), '.claude', 'projects');
const TMP = path.join(os.tmpdir(), 'w1827-kazoe'); fs.mkdirSync(TMP, { recursive: true });
const TE = path.join(TMP, 'te.jsonl');
const CLONE = seiki('C:/Users/kokoa/Desktop/mahjong/koushu-handan');
const IKI_MS = 30 * 60e3, FUDA_MS = 90 * 60e3;

function files() {
  const out = [];
  for (const d of fs.readdirSync(PROJ)) { let ns = []; try { ns = fs.readdirSync(path.join(PROJ, d)); } catch (e) { continue; } for (const n of ns) { const p = path.join(PROJ, d, n); if (n.endsWith('.jsonl')) out.push(p); else { let sub = []; try { sub = fs.readdirSync(path.join(p, 'subagents')); } catch (e) { } for (const m of sub) if (m.endsWith('.jsonl')) out.push(path.join(p, 'subagents', m)); } } }
  return out.sort();
}
function waku(p) { const m = p.match(/nidaime-jobs-([0-9]{1,5}[a-z]?)-/i); return m ? 'w' + m[1] : 'mado'; }

const mode = process.argv[2];
if (mode === 'nuku') {
  const fs_ = files(); const lo = Number(process.argv[3] || 0), hi = Math.min(fs_.length, Number(process.argv[4] || fs_.length));
  if (lo === 0) try { fs.unlinkSync(TE); } catch (e) { }
  let n = 0;
  for (let i = lo; i < hi; i++) {
    const f = fs_[i]; const rel = path.relative(PROJ, f).split(path.sep); const ses = 'k' + require('crypto').createHash('sha1').update(rel[0] + '/' + rel[1].replace(/\.jsonl$/, '')).digest('hex').slice(0, 8); const w = waku(f); // 下請けの記録は親の会話に数える
    let txt; try { txt = fs.readFileSync(f, 'utf8'); } catch (e) { continue; }
    const out = [];
    for (const l of txt.split('\n')) {
      if (!l.includes('"tool_use"')) continue;
      let o; try { o = JSON.parse(l); } catch (e) { continue; }
      if (o.type !== 'assistant' || !o.message || !Array.isArray(o.message.content)) continue;
      for (const c of o.message.content) {
        if (c.type !== 'tool_use' || !/^(Write|Edit|MultiEdit|NotebookEdit|Bash|PowerShell)$/.test(c.name)) continue;
        const ti = c.input || {};
        out.push(JSON.stringify({ ses, w, t: Date.parse(o.timestamp), cwd: o.cwd, tool: c.name, fp: ti.file_path || ti.notebook_path || undefined, cmd: ti.command || undefined }));
      }
    }
    if (out.length) fs.appendFileSync(TE, out.join('\n') + '\n');
    n += out.length;
  }
  console.log(`記録 ${lo}-${hi}（全 ${fs_.length} 本）：手 ${n}`);
  process.exit(0);
}
function te() { return fs.readFileSync(TE, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); }

// 命令の中の「書く」形（書き込みの道具に出ない物）
const KAKU = [
  ['リダイレクト（> >>）', /(^|[^0-9&>=\-])>>?\s*(?!&|\/dev\/null|\$null|nul\b|=)[^\s|;&]+/, true],
  ['sed -i・perl -i', /\b(sed|perl)\s+(-[a-zA-Z]*\s+)*-i/],
  ['tee', /\|\s*tee\b/],
  ['PowerShell の書き（Set-Content・Out-File・Add-Content・New-Item・Copy-Item・Move-Item）', /\b(Set-Content|Out-File|Add-Content|New-Item|Copy-Item|Move-Item|\[IO\.File\]::Write)/i],
  ['cp・mv', /(^|[\s;&|(])(cp|mv)\s/],
  ['node・python の書き（writeFileSync・appendFileSync・open(…,"w")）', /writeFileSync|appendFileSync|createWriteStream|renameSync|open\([^)]*['"][wa]/],
];
function kakuShu(cmd) {
  const s = String(cmd).replace(/2>&1|2>\s*\/dev\/null|>\s*\/dev\/null|2>\s*\$null/g, '');
  // リダイレクトは、ヒアドキュメントの中身と引用の中を外してから見る（node の => や字の中の > を数えない）
  const bare = s.replace(/<<-?[ \t]*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1[^\n]*\n[\s\S]*?\n[ \t]*\2[ \t]*(?=\r?\n|$)/g, m => m.slice(0, m.indexOf('\n'))).replace(/@(['"])\r?\n[\s\S]*?\r?\n\1@/g, "''").replace(/'[^'\n]*'/g, "''").replace(/"[^"\n]*"/g, '""');
  const hit = KAKU.filter(([, r, b]) => r.test(b ? bare : s)).map(([n]) => n);
  const m = bare.match(KAKU[0][1]);
  if (m && !/>>?\s*(\/tmp\/|\$|.*[Tt]emp[\/\\]|<<)/.test(m[0])) hit.push('  うちリダイレクトの先が一時の置き場（/tmp・Temp・$変数）でない');
  return hit;
}
const DAIHON = /\bnode\s+(?!--check|-e\b|-p\b|-\s|--version)[^\s|;&]+\.js|\bpowershell(\.exe)?\b.*-File|\bpwsh\b.*-File|\bpython3?\s+[^\s-][^\s]*\.py|\bbash\s+[^\s-][^\s]*\.sh/i;

if (mode === 'hiroenai') {
  const all = te(); const bySes = {};
  for (const x of all) (bySes[x.ses] = bySes[x.ses] || []).push(x);
  // 新しい方から、koushu-handan に触った会話 50 本（働き手の記録）
  const ses = Object.keys(bySes).filter(s => bySes[s].some(x => (x.fp && seiki(x.fp, x.cwd).startsWith(CLONE)) || (x.cmd && /koushu-handan/i.test(x.cmd)))).sort((a, b) => Math.max(...bySes[b].map(x => x.t)) - Math.max(...bySes[a].map(x => x.t))).slice(0, 50);
  let dougu = 0, kaku = 0, daihon = 0, te_ = 0; const shu = {};
  for (const s of ses) for (const x of bySes[s]) {
    te_++;
    if (x.fp) { dougu++; continue; }
    const k = kakuShu(x.cmd || '');
    if (k.length) { kaku++; for (const n of k) shu[n] = (shu[n] || 0) + 1; }
    else if (DAIHON.test(x.cmd || '')) daihon++;
  }
  console.log(`会話 ${ses.length} 本・手 ${te_}`);
  console.log(`書き込みの道具（Write・Edit・NotebookEdit）：${dougu}`);
  console.log(`命令の中で書く形が見える（見張りに出ない）：${kaku}（${(100 * kaku / (dougu + kaku)).toFixed(1)}%＝道具の書き込みと合わせた中の割合）`);
  for (const [n, v] of Object.entries(shu).sort((a, b) => b[1] - a[1])) console.log(`  ${n}：${v}`);
  console.log(`台本を走らせるだけで、書くかは字から分からない（node x.js・powershell -File・bash x.sh・python x.py）：${daihon}`);
  process.exit(0);
}

if (mode === 'mae') {
  const all = te().filter(x => x.t).sort((a, b) => a.t - b.t);
  const fuda = new Map(); // 道 → {ses, w, m}
  const last = {};
  const live = j => (last[j.ses] && cur - last[j.ses] <= IKI_MS) && cur - j.m <= FUDA_MS;
  let cur = 0, kakikomi = 0, makikomi = 0, kaisuu = 0, gitTe = 0, kakuTe = 0; const kumi = new Set(), mkumi = new Set(); const mshu = {};
  let t0 = Infinity, t1 = 0, makikomiKata = 0; const douji = new Set(); const sesClone = new Set();
  for (const x of all) {
    cur = x.t; last[x.ses] = x.t; t0 = Math.min(t0, x.t); t1 = Math.max(t1, x.t);
    if (x.fp) {
      const p = seiki(x.fp, x.cwd); if (!p.startsWith(CLONE + '/')) continue;
      kakuTe++; sesClone.add(x.ses);
      for (const s2 of sesClone) if (s2 !== x.ses && last[s2] && cur - last[s2] <= IKI_MS) douji.add([s2, x.ses].sort().join('|'));
      const j = fuda.get(p);
      if (j && j.ses !== x.ses && live(j)) { kakikomi++; kumi.add([j.ses, x.ses].sort().join('|')); }
      fuda.set(p, { ses: x.ses, w: x.w, m: x.t });
      continue;
    }
    const cmd = x.cmd || ''; if (!/\bgit\b/.test(cmd)) continue;
    let dir = x.cwd || '';
    for (const seg of wakeru(cmd)) {
      if (/^(cd|Set-Location|pushd)$/i.test(seg[0])) { const to = seg.slice(1).filter(a => !/^-/.test(a))[0]; if (to) dir = seiki(to, dir); continue; }
      if (seg.some(t => /git-heavy\.sh|push-mine\.ps1/i.test(t))) continue;
      let k = seg.findIndex(t => /^git(\.exe)?$/i.test(path.basename(String(t).replace(/\\/g, '/'))));
      if (k < 0 || (k > 0 && !/^(timeout|env|command|exec)$/i.test(seg[0]))) continue;
      let gdir = seiki(dir || '.'); k++;
      while (k < seg.length && seg[k].startsWith('-')) { if (seg[k] === '-C') { gdir = seiki(seg[k + 1], gdir); k += 2; continue; } if (seg[k] === '-c') { k += 2; continue; } k++; }
      if (!(gdir === CLONE || gdir.startsWith(CLONE + '/'))) continue;
      const args = seg.slice(k); if (!args.length) continue;
      gitTe++;
      if (args[0] === 'commit') { for (const [p, j] of fuda) if (j.ses === x.ses) fuda.delete(p); } // 自分の commit で外れる（名指しかに依らず全部を外す近似）
      const r = gitMiwake(args); if (!r || r.kind === 'index') continue;
      if (r.kind === 'checkout?') { if (r.specs.every(v => /[./]/.test(v))) { r.kind = 'michi'; r.meishi = false; } else r.kind = 'zenbu'; } // 道らしければ道・ほかは枝
      if (r.kind === 'zenbu') makikomiKata++;
      const hoka = [...fuda.values()].filter(j => j.ses !== x.ses && live(j));
      if (!hoka.length) continue;
      let hit = r.kind === 'zenbu' ? hoka.length : 0;
      if (r.kind === 'michi') for (const sp of r.specs.map(s => seiki(s, gdir))) for (const [p, j] of fuda) if (j.ses !== x.ses && live(j) && (p.startsWith(sp + '/') || (!r.meishi && p === sp))) hit++;
      if (hit) { makikomi++; mkumi.add(x.ses); const v = r.why.split(' ').slice(0, 2).join(' '); mshu[v] = (mshu[v] || 0) + 1; }
    }
    kaisuu++;
  }
  console.log(`記録の幅：${new Date(t0).toISOString().slice(0, 10)}〜${new Date(t1).toISOString().slice(0, 10)}・clone への書き込みの道具 ${kakuTe}・clone での git ${gitTe}`);
  console.log(`clone へ道具で書いた時に、別の働き手も 30 分以内に動いていた組：${douji.size}・巻き込む形（add -A・add .・commit -a・stash・switch など）の git の総数：${makikomiKata}`);
  console.log(`同じ時に生きていた別の働き手が commit 前に触っていたファイルへ書いた数：${kakikomi}（働き手の組 ${kumi.size}）`);
  console.log(`ほかの生きている働き手の書きかけが在る時の巻き込む git：${makikomi}（打った会話 ${mkumi.size}）`);
  for (const [n, v] of Object.entries(mshu).sort((a, b) => b[1] - a[1])) console.log(`  ${n}：${v}`);
  process.exit(0);
}

if (mode === 'futsuu') {
  // 普通の一手：clone に触る手（clone の道への書き込み・clone を名指す命令・clone の中での命令）
  const all = te().filter(x => (x.fp && seiki(x.fp, x.cwd).startsWith(CLONE + '/')) || (x.cmd && (/koushu-handan/i.test(x.cmd) || seiki(x.cwd || '.').startsWith(CLONE))));
  // 新しい方から 480 手
  const pick = all.sort((a, b) => b.t - a.t).slice(0, 480);
  const lo = Number(process.argv[3] || 0), hi = Math.min(pick.length, Number(process.argv[4] || pick.length));
  const st = path.join(TMP, 'fuda-futsuu');
  if (lo === 0) { fs.rmSync(st, { recursive: true, force: true }); fs.rmSync(path.join(TMP, 'futsuu.tsv'), { force: true }); }
  // ほかの働き手 7 人が、clone の中の 7 本を書きかけにしている（その 7 本は記録の手が触らない名）
  const now = Date.now();
  const env = Object.assign({}, process.env, { BUTSUKARI_DIR: st, BUTSUKARI_DIRTY: 'all' });
  fs.mkdirSync(path.join(st, 'fuda'), { recursive: true }); fs.mkdirSync(path.join(st, 'iki'), { recursive: true });
  const crypto = require('crypto');
  for (let k = 1; k <= 7; k++) {
    const o = `w960${k}-hoka${k}`; const p = `${CLONE}/w9600-tameshi/hoka${k}.txt`;
    fs.writeFileSync(path.join(st, 'iki', o + '.json'), '{}');
    const f = path.join(st, 'fuda', crypto.createHash('sha1').update(p).digest('hex').slice(0, 16) + '.json');
    fs.writeFileSync(f, JSON.stringify({ o, w: 'w960' + k, s: 'hoka', p, t: now }));
  }
  const rows = [];
  for (let i = lo; i < hi; i++) {
    const x = pick[i];
    for (const n of fs.readdirSync(path.join(st, 'iki'))) { const t = new Date(); fs.utimesSync(path.join(st, 'iki', n), t, t); }
    for (const n of fs.readdirSync(path.join(st, 'fuda'))) { const t = new Date(); try { fs.utimesSync(path.join(st, 'fuda', n), t, t); } catch (e) { } }
    const h = { tool_name: x.tool, tool_input: x.fp ? { file_path: x.fp } : { command: x.cmd }, cwd: x.cwd, session_id: 'futsuu-tameshi', transcript_path: 'nidaime-jobs-9700-futsuu/x.jsonl' };
    const t0 = process.hrtime.bigint();
    const r = cp.spawnSync(process.execPath, [path.join(__dirname, 'butsukari.js'), 'pre'], { input: JSON.stringify(h), encoding: 'utf8', env });
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    const deny = !!(r.stdout && JSON.parse(r.stdout).hookSpecificOutput.permissionDecision === 'deny');
    let shu = '';
    if (deny) { const m = JSON.parse(r.stdout).hookSpecificOutput.permissionDecisionReason.match(/「([^」]+)」/); shu = m ? m[1].split(' ').slice(0, 3).join(' ') : 'kakikomi'; }
    rows.push([i, x.tool, deny ? 1 : 0, ms.toFixed(0), shu].join('\t'));
  }
  fs.appendFileSync(path.join(TMP, 'futsuu.tsv'), rows.join('\n') + '\n');
  const done = fs.readFileSync(path.join(TMP, 'futsuu.tsv'), 'utf8').split('\n').filter(Boolean).map(l => l.split('\t'));
  const ms = done.map(r => Number(r[3])).sort((a, b) => a - b);
  const q = p => ms[Math.min(ms.length - 1, Math.floor(p * ms.length))];
  const by = {}; for (const r of done) by[r[1]] = (by[r[1]] || 0) + 1;
  console.log(`通した範囲 ${lo}-${hi}・済み ${done.length}/${pick.length}（${Object.entries(by).map(([k, v]) => k + ' ' + v).join('・')}）`);
  console.log(`止めた ${done.filter(r => r[2] === '1').length}：` + Object.entries(done.filter(r => r[2] === '1').reduce((a, r) => (a[r[4]] = (a[r[4]] || 0) + 1, a), {})).map(([k, v]) => k + ' ' + v).join('・'));
  console.log(`一回の刻（ms）：中ほど ${q(0.5)}・九割 ${q(0.9)}・九十九 ${q(0.99)}・一番長い ${ms[ms.length - 1]}`);
  process.exit(0);
}
console.log('node kazoe.js nuku|hiroenai|mae|futsuu');
