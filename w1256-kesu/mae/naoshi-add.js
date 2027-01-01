// naoshi-add.js — 直し台帳（naoshi-ledger.jsonl）へ一件足す／直し袋を引く（枠 567 一）。
//   足す：node naoshi-add.js --sha <sha> [--repo koushu-handan|.claude]   （その commit の書き物ごとに一行・同じ sha+file は足さない）
//         node naoshi-add.js --file <道> --kind 足した|直した --why <元> [--frame N] [--sha x] [--fn x] [--failed x] [--tests x]
//   引く：node naoshi-add.js --bag <書き物の道>   （前の直し最大5件・30行以内。三度以上「直した」なら頭に「三度目：継ぎ当てをやめて元を疑う」）
// 【kind の判じ方】commit の題（why）の言葉で判じる（566 の溜まり場の数えと同じ言葉）。
//   直した ＝ 題に 直す／直し／直した／落ち／落ちた／誤り／戻す／戻した／取り違え／止まり／漏れ／ずれ／穴／塞 のどれか。
//   足した ＝ 上に当たらず、足す／出す／新しく／入れた／作る／作った／増や／加え のどれか、または何にも当たらない時の既定。
//   両方当たる時は「直した」。機械の押し（voice-m4a:・post-publish:・報告：・控え: で始まる題）と、m4a・状態の json・ver.txt 等は入れない。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const LEDGER = path.join(os.homedir(), '.claude', 'naoshi-ledger.jsonl');
const REPOS = { 'koushu-handan': 'C:/Users/kokoa/Desktop/mahjong/koushu-handan', '.claude': path.join(os.homedir(), '.claude') };
const FIX = /直す|直し|直した|落ち|誤り|戻す|戻した|取り違え|止まり|漏れ|ずれ|穴|塞/;
const ADD = /足す|足し|出す|出し|新しく|入れた|入れ|作る|作った|増や|加え/;
const MACHINE_SUBJ = /^(voice-m4a:|post-publish:|報告：|報告:|控え:|控え：)/;
const SKIP_FILE = /\.m4a$|^reports\/|^state|notices|^ntfy|^board|^usage|^status|latest|^live-|^ver\.txt$|^panel-ver\.txt$|^voice-used\.txt$|\.png$|\.jpg$|\.bak-|^SUB_/;
const judgeKind = s => FIX.test(s) ? '直した' : ADD.test(s) ? '足した' : '足した';
const clause = (s, re) => { const m = s.split(/[。／（）()：:、]/).filter(x => re.test(x)); return m.length ? m[0].trim().slice(0, 80) : ''; };
const frameOf = s => { const m = /枠[ 　]*([0-9]+)/.exec(s); return m ? Number(m[1]) : null; };
const fnOf = s => { const m = /`([^`]{2,40})`/.exec(s) || /([A-Za-z_][A-Za-z0-9_]*)\(\)/.exec(s); return m ? m[1] : ''; };
const whyOf = s => s.replace(/^枠[ 　]*[0-9・ 　]+[一二三四五六七八九十]?[：:]\s*/, '').slice(0, 140);
let failedByFrame = null;
function loadFailed() {
  if (failedByFrame) return failedByFrame; failedByFrame = {};
  try {
    const dir = path.join(REPOS['koushu-handan'], 'reports');
    for (const f of fs.readdirSync(dir)) { if (!/\.md$/.test(f)) continue;
      let t; try { t = fs.readFileSync(path.join(dir, f), 'utf8'); } catch (e) { continue; }
      const head = t.split('\n').slice(0, 3).join(' '); const fr = frameOf(head); if (!fr || failedByFrame[fr]) continue;
      const ln = t.split('\n').find(l => /だめ|効かなかった|戻した/.test(l)); if (ln) failedByFrame[fr] = ln.replace(/[*#>`]/g, '').trim().slice(0, 100);
    }
  } catch (e) { }
  return failedByFrame;
}
function rec(c, file, others) {
  const s = c.subj; const fr = frameOf(s);
  return { at: c.at, sha: c.sha, repo: c.repo, file, fn: fnOf(s), kind: judgeKind(s), why: whyOf(s),
    failed: clause(s, /だめ|効かなかった|戻した/) || (fr && loadFailed()[fr]) || '',
    tests: clause(s, /検査|試し|PASS|check|実測|違い ?0|測り|通っ/), frame: fr, with: others.filter(x => x !== file).slice(0, 8) };
}
function readLedger() { try { return fs.readFileSync(LEDGER, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch (e) { return []; } }
function commitFiles(repo, sha) {
  const o = cp.execFileSync('git', ['-C', REPOS[repo], 'show', '--no-renames', '--name-only', '--format=%H|%cI|%s', sha], { encoding: 'utf8', timeout: 60000, maxBuffer: 1 << 26 }).split('\n');
  const [h, at, ...sub] = o[0].split('|'); return { c: { sha: h, at, subj: sub.join('|'), repo }, files: o.slice(1).filter(Boolean) };
}
function append(rows) {
  const have = new Set(readLedger().map(r => r.sha + '|' + r.file)); let n = 0;
  for (const r of rows) { const k = r.sha + '|' + r.file; if (have.has(k)) continue; have.add(k); fs.appendFileSync(LEDGER, JSON.stringify(r) + '\n'); n++; }
  return n;
}
function fromCommit(c, files) {
  if (MACHINE_SUBJ.test(c.subj)) return [];
  const fs2 = files.filter(f => !SKIP_FILE.test(f)); return fs2.map(f => rec(c, f, fs2));
}
function bag(file) {
  const all = readLedger(); const base = path.basename(file);
  const mine = all.filter(r => r.file === file || path.basename(r.file) === base).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const L = []; const nfix = mine.filter(r => r.kind === '直した').length;
  if (!mine.length) return file + '：台帳に前の直しは無い';
  if (nfix >= 3) L.push('三度目：継ぎ当てをやめて元を疑う（' + file + ' の「直した」が ' + nfix + ' 回）');
  L.push('直し袋 ' + file + '（前の直し ' + Math.min(5, mine.length) + '／' + mine.length + ' 件・新しい順）');
  const partners = {};
  mine.forEach(r => (r.with || []).forEach(w => { partners[w] = (partners[w] || 0) + 1; }));
  mine.slice(0, 5).forEach(r => {
    L.push('・' + String(r.at).slice(5, 10) + ' ' + (r.sha.startsWith("bak:") ? "写し" : r.sha.slice(0, 7)) + ' ' + r.kind + (r.frame ? ' 枠' + r.frame : '') + '：' + (r.why || '').slice(0, 60));
    if (r.failed) L.push('  だめだった手：' + r.failed.slice(0, 60));
    if (r.tests) L.push('  回した試し：' + r.tests.slice(0, 60));
  });
  const pp = Object.entries(partners).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => k + '×' + v).join('、');
  if (pp) L.push('一緒に変わる相手：' + pp);
  return L.slice(0, 30).join('\n');
}
module.exports = { judgeKind, rec, fromCommit, append, readLedger, REPOS, SKIP_FILE, MACHINE_SUBJ, frameOf, bag };
if (require.main === module) {
  const a = process.argv.slice(2), g = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  if (g('--bag')) { console.log(bag(g('--bag'))); }
  else if (g('--sha')) {
    const repo = g('--repo') || 'koushu-handan'; const { c, files } = commitFiles(repo, g('--sha'));
    console.log('足した行：' + append(fromCommit(c, files)));
  } else if (g('--file')) {
    const s = g('--why') || ''; const fr = g('--frame') ? Number(g('--frame')) : frameOf(s);
    const r = { at: new Date().toISOString(), sha: g('--sha') || 'manual-' + Date.now(), repo: g('--repo') || 'koushu-handan', file: g('--file'), fn: g('--fn') || '', kind: g('--kind') || judgeKind(s), why: s, failed: g('--failed') || '', tests: g('--tests') || '', frame: fr || null, with: [] };
    console.log('足した行：' + append([r]));
  } else console.log('使い方：--sha <sha> | --file <道> --kind --why [--frame] | --bag <道>');
}
