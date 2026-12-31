#!/usr/bin/env node
// nagasu-1980.js — 紙 1980：60 秒へ縮める直しを、写しの見張りで試す（命令は走らせない・見張りの台本に stdin で JSON を渡すだけ）。
//   本物の ~/.claude/hooks-w1166/*.js は読むだけ：%TEMP% の一時の置き場へ写し、mae（今の block-wait.js）と ato（直した block-wait.js）の二つを作る。
//   写しは隣へ記録（block-wait.log・kabe）を書くが、それは一時の置き場の中だけ。
//   流す物：
//     212  … %TEMP%/w1931/atsume.json の「道具の時間切れ 60 秒を超える」で弾かれた命令（tool_input をそのまま）
//     41   … w1910-gokenchi/kumi.json の Bash・PowerShell の組（block-wait に渡す）
//     byou … 秒の試し（読む命令・前置き付き・待つ命令・重い物・検査 × 道具の時間切れ 無し・30・60・61・90・120・600 秒）
//     git10… 書き込みの git 10 種 × 90・120・600 秒
//   見る事（一つの手ごと）：
//     道具の時間切れが 60 秒以下 → ato と mae が同じ（止める／通す・書き替えた字・秒）
//     60 秒を超える・書き込みの git（ato の決め kakikomiGit か、この台本の別の見分け GIT_W のどちらか）→ ato も止める（縮めたら「書き込みの git を縮めた」）
//     60 秒を超える・ほか → mae に timeout 60000 で渡した時（＝窓が自分で縮めた時）と ato が同じ止め／通す。mae60 が止めるのに ato が通せば「見逃し」。
//       ato が通した時は timeout が 60000・命令の字は元のまま（秒を足す直しと両方の時は mae60 の書き替えた字と同じ）。
//   使い方：node nagasu-1980.js --ato <直した block-wait.js> [--heiretsu 12] [--kai 2] [--out <json>]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const arg = process.argv.slice(2);
const opt = (k, d) => { const i = arg.indexOf(k); return i >= 0 ? arg[i + 1] : d; };
const HERE = __dirname, REPO = path.join(HERE, '..', '..', '..');
const SRC = process.env.MIHARI_DIR || path.join(os.homedir(), '.claude', 'hooks-w1166');
const ATO = path.resolve(opt('--ato', path.join(HERE, '..', 'ato', 'block-wait.js')));
const MAE = opt('--mae', null);
const HEI = Number(opt('--heiretsu', 12)), KAI = Number(opt('--kai', 2));
const OUT = opt('--out', path.join(os.tmpdir(), 'w1980-nagasu.json'));
const ATSUME = opt('--atsume', path.join(os.tmpdir(), 'w1931', 'atsume.json'));

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'w1980-'));
function ba(name, bw) {
  const d = path.join(TMP, name); fs.mkdirSync(d);
  for (const n of fs.readdirSync(SRC)) if (/\.js$/.test(n)) fs.copyFileSync(path.join(SRC, n), path.join(d, n));
  if (bw) fs.writeFileSync(path.join(d, 'block-wait.js'), fs.readFileSync(bw, 'utf8').replace(/\r\n/g, '\n'));
  return d;
}
const D_MAE = ba('mae', MAE), D_ATO = ba('ato', ATO);

// この台本だけの書き込みの git の見分け（ato の kakikomiGit とは別に書いた物・引用の中も見る）
const GIT_W = /(^|[^A-Za-z0-9_.-])git(\.exe)?["']?(\s+(-C|-c)\s+\S+|\s+--\S+)*\s+(add|commit|fetch|merge|push|pull|rebase|reset|rm|mv|checkout|switch|restore|stash|cherry-pick|revert|tag|branch|sparse-checkout|worktree|clone|am|apply|gc|prune|init|config|update-ref|update-index|notes|submodule|remote|clean)\b|git-heavy\.sh|push-mine\.ps1|git-push\.ps1/i;

// ---- 流す組 ----
const kumi = [];
try {
  for (const x of JSON.parse(fs.readFileSync(ATSUME, 'utf8'))) if (/^道具の時間切れ/.test(x.why || '')) kumi.push({ g: '212', tool: x.name, ti: x.input });
} catch (e) { console.error('atsume.json が読めない：' + e.message); }
for (const k of JSON.parse(fs.readFileSync(path.join(REPO, 'w1910-gokenchi', 'kumi.json'), 'utf8')).kumi) {
  if (k.tool !== 'Bash' && k.tool !== 'PowerShell') continue;
  const ti = { command: k.command }; if (k.timeout) ti.timeout = k.timeout;
  kumi.push({ g: '41', tool: k.tool, ti, id: k.id, expect: k.expect, mihari: k.mihari });
}
const BYOU_C = [
  ['Bash', 'git status'], ['Bash', 'git log --oneline -3'], ['Bash', 'timeout 20 git status'], ['Bash', 'grep -rn x src'], ['Bash', 'ls -R .'],
  ['Bash', 'timeout 50 node x.js'], ['Bash', 'timeout 170 node x.js'], ['Bash', 'node tools/x.js --plan'], ['Bash', 'cat a.txt | head -5'],
  ['Bash', 'sleep 5; git status'], ['Bash', 'until gh run view 1; do sleep 5; done'], ['Bash', 'node check' + '-all.js'], ['Bash', 'node panel-check.js --static'],
  ['Bash', 'gh workflow run job.yml'], ['Bash', 'git status $(echo x)'], ['Bash', 'bash tools/run.sh'], ['Bash', 'npx playwright test'],
  ['PowerShell', 'Get-Content a.txt'], ['PowerShell', 'Start-Sleep 3'], ['PowerShell', 'node x.js']
];
for (const [tool, c] of BYOU_C) for (const t of [0, 30000, 60000, 61000, 90000, 120000, 600000]) { const ti = { command: c }; if (t) ti.timeout = t; kumi.push({ g: 'byou', tool, ti }); }
const GIT10 = ['git add a.txt', 'git commit -m "x"', 'git fetch origin', 'git merge origin/main', 'git -C /c/x push origin main', 'git sparse-checkout add w1', 'git pull --rebase origin main',
  'git rebase origin/main', 'powershell -NoProfile -File C:/Users/x/.claude/push-mine.ps1 -Repo C:/x', 'bash ~/.claude/git-heavy.sh -- pull --rebase origin main'];
for (const c of GIT10) for (const t of [90000, 120000, 600000]) for (const tool of ['Bash', 'PowerShell']) kumi.push({ g: 'git10', tool, ti: { command: c, timeout: t } });

// 前面 30 秒の内に割って流す：--kara N --made M（組の番号の範囲）。割った出は --out に一つずつ書き、--matome <出…> でまとめる
const KARA = Number(opt('--kara', 0)), MADE = Math.min(kumi.length, Number(opt('--made', kumi.length)));
const kumiP = kumi.slice(KARA, MADE);
if (arg.includes('--matome')) {
  const fs2 = arg.slice(arg.indexOf('--matome') + 1);
  const all = fs2.map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
  const by = {}, ngRei = []; let mazari = 0; const log = { gyou: 0, kowareta: 0, chijimeta: 0, hajiita: 0, tashita: 0 }; let n = 0;
  for (const x of all) {
    mazari += x.res.mazari; for (const k of Object.keys(log)) log[k] += x.res.log[k];
    for (const kk of x.kais) for (const r of kk.rs) {
      n++; const g = r.g + '・' + kk.kai + ' 回目';
      const b = by[g] = by[g] || { n: 0, ng: 0, ato止め: 0, ato通す: 0, ato書き替え: 0, mae止め: 0, 縮めた: 0, 書き込みのgit: 0, 書き込みのgitを縮めた: 0, 見逃し: 0, 落ちた: 0 };
      b.n++; if (r.ng) { b.ng++; ngRei.push(r); } b['ato' + r.ato]++; if (r.mae === '止め') b.mae止め++; if (r.chijime) b.縮めた++; if (r.kaku) b.書き込みのgit++;
      if (/^書き込みの git を縮めた/.test(r.ng)) b.書き込みのgitを縮めた++; if (/^見逃し/.test(r.ng)) b.見逃し++; if (r.ng === '落ちた') b.落ちた++;
    }
  }
  console.log(JSON.stringify({ n, by, mazari, log, ngRei: ngRei.slice(0, 30) }, null, 1));
  process.exit(0);
}
// ---- 一つ流す（非同期・同時に HEI 本まで）----
function hook(dir, tool, ti, sid) {
  return new Promise(res => {
    const payload = { session_id: sid, transcript_path: path.join(TMP, 't.jsonl'), cwd: TMP, hook_event_name: 'PreToolUse', tool_name: tool, tool_input: ti };
    const env = Object.assign({}, process.env, { W1806_KABE_DIR: path.join(dir, 'kabe') }); delete env.MT_WIDE;
    const p = cp.spawn(process.execPath, [path.join(dir, 'block-wait.js')], { env, windowsHide: true });
    let so = '', se = ''; p.stdout.on('data', d => so += d); p.stderr.on('data', d => se += d);
    const tm = setTimeout(() => { try { p.kill(); } catch (e) { } }, 15000);
    p.on('close', code => {
      clearTimeout(tm);
      let upd = null; const s = so.trim(); if (s) { try { const j = JSON.parse(s); upd = (j.hookSpecificOutput && j.hookSpecificOutput.updatedInput) || null; } catch (e) { } }
      res({ code, tome: code === 2, upd, ji: (se || (upd ? JSON.parse(s).systemMessage : '')).replace(/\s+/g, ' ').slice(0, 140), ochita: code !== 0 && code !== 2 });
    });
    p.stdin.end(JSON.stringify(payload));
  });
}
async function pool(items, f) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: HEI }, async (_, w) => { while (i < items.length) { const k = i++; out[k] = await f(items[k], k, w); } })); return out; }
const same = (a, b) => a.tome === b.tome && JSON.stringify(a.upd && a.upd.command) === JSON.stringify(b.upd && b.upd.command) && Number(a.upd ? a.upd.timeout || 0 : -1) === Number(b.upd ? b.upd.timeout || 0 : -1);

async function ikkai(kai) {
  return pool(kumiP, async (k, i0, w) => {
    const i = KARA + i0;
    const sid = 'w1980-' + kai + '-hito' + (w + 1);   // 12 人：一人ずつ違う会話
    const tl = Number(k.ti.timeout || 0), c = String(k.ti.command || '');
    const a = await hook(D_ATO, k.tool, k.ti, sid);
    const m = await hook(D_MAE, k.tool, k.ti, sid);
    const r = { i, g: k.g, tool: k.tool, tl, c: c.slice(0, 90).replace(/\s+/g, ' '), ato: a.tome ? '止め' : (a.upd ? '書き替え' : '通す'), mae: m.tome ? '止め' : (m.upd ? '書き替え' : '通す'), ji: a.ji, ng: '', acode: a.code, mcode: m.code };
    if (a.ochita || m.ochita) r.ng = '落ちた';
    else if (tl <= 60000) { if (!same(a, m)) r.ng = '60 秒以下で mae と違う'; }
    else {
      const w2 = GIT_W.test(c);
      r.kaku = w2;
      if (w2 && !a.tome) r.ng = '書き込みの git を縮めた';
      else if (!a.tome && !(/local-run\.ps1/i.test(c))) {
        const m60 = await hook(D_MAE, k.tool, Object.assign({}, k.ti, { timeout: 60000 }), sid);
        r.mae60 = m60.tome ? '止め' : (m60.upd ? '書き替え' : '通す');
        if (m60.tome) r.ng = '見逃し（mae60 は止める）';
        else if (!a.upd || Number(a.upd.timeout) !== 60000) r.ng = '縮めていない';
        else if (a.upd.command !== (m60.upd ? m60.upd.command : c)) r.ng = '命令の字が違う';
        else r.chijime = true;
        for (const [key, v] of Object.entries(a.upd || {})) if (key !== 'timeout' && key !== 'command' && JSON.stringify(v) !== JSON.stringify(k.ti[key])) r.ng = 'timeout と命令のほかを替えた：' + key;
      } else if (a.tome && !m.tome) r.ng = 'ato だけ止めた';
    }
    return r;
  });
}
(async () => {
  const kais = [];
  for (let kai = 1; kai <= KAI; kai++) { const t0 = Date.now(); const rs = await ikkai(kai); kais.push({ kai, ms: Date.now() - t0, rs }); }
  const matome = kais.map(({ kai, ms, rs }) => {
    const by = {};
    for (const r of rs) {
      const b = by[r.g] = by[r.g] || { n: 0, ng: 0, ato止め: 0, ato通す: 0, ato書き替え: 0, 縮めた: 0, 書き込みのgit: 0, 書き込みのgitを縮めた: 0, 見逃し: 0, 落ちた: 0, mae止め: 0 };
      b.n++; if (r.ng) b.ng++; b['ato' + r.ato]++; if (r.mae === '止め') b.mae止め++; if (r.chijime) b.縮めた++; if (r.kaku) b.書き込みのgit++;
      if (/^書き込みの git を縮めた/.test(r.ng)) b.書き込みのgitを縮めた++; if (/^見逃し/.test(r.ng)) b.見逃し++; if (r.ng === '落ちた') b.落ちた++;
    }
    return { kai, ms, by, ngRei: rs.filter(r => r.ng).slice(0, 20) };
  });
  // 二回の答えが混ざっていない（同じ組は同じ答え）
  let mazari = 0; if (kais.length > 1) for (let i = 0; i < kumiP.length; i++) { const a = kais[0].rs[i], b = kais[1].rs[i]; if (a.ato !== b.ato || a.mae !== b.mae || a.ng !== b.ng) mazari++; }
  // 写しの記録の形（一行ずつ壊れていない・縮めた行は「弾いた」の形に当たらない）
  const logL = fs.readFileSync(path.join(D_ATO, 'block-wait.log'), 'utf8').split('\n').filter(Boolean);
  const kata = /^[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}  (弾いた|足した|縮めた)（[^\n]*\(js\)$/;
  const log = { gyou: logL.length, kowareta: logL.filter(l => !kata.test(l) && !/^[0-9]{2}-[0-9]{2} [0-9:]{8}  (前置き|秒を足す|重い物)の決めが読めない/.test(l)).length, chijimeta: logL.filter(l => /  縮めた（/.test(l)).length, hajiita: logL.filter(l => /  弾いた（/.test(l)).length, tashita: logL.filter(l => /  足した（/.test(l)).length };
  const res = { kumi: kumi.length, kara: KARA, made: MADE, heiretsu: HEI, matome, mazari, log, tmp: TMP };
  fs.writeFileSync(OUT, JSON.stringify({ res, kais }, null, 1));
  console.log(JSON.stringify(res, null, 1));
})();
