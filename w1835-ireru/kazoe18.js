'use strict';
// kazoe18.js — 紙 1835 の 6：止めの記録（~/.claude/mihari-tome/tome.log）を、見張りの名と止めた訳の種類ごとに数える（読むだけ）。
//   使い方：node kazoe18.js [--kara 2026-12-30T10:00] [--log <道>] [--hiku]
//     --kara  その刻より後の行だけ（既定は全部）
//     --hiku  止めた刻ごとに、その刻の前後 5 秒の会話の記録（~/.claude/projects/*/*.jsonl）の道具の呼びを探し、
//             命令の字を os.tmpdir() の kazoe18-hiku-<刻>.txt にだけ書く（画面と置き場には書かない）。間違いかは、その字を読んで人が分ける
//   出す物：名・種類ごとの数／落ちて通した数（ochita-tooshita・止めではない）／止めた刻の並び
const fs = require('fs'), path = require('path'), os = require('os');
const a = process.argv.slice(2);
const opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
const LOG = opt('--log') || process.env.TOME_LOG || path.join(os.homedir(), '.claude', 'mihari-tome', 'tome.log');
const kara = opt('--kara') ? new Date(opt('--kara')).getTime() : 0;
if (!fs.existsSync(LOG)) { console.log('止めの記録が無い（' + LOG.replace(os.homedir(), '~') + '）：止めた数 0'); process.exit(0); }
const rows = fs.readFileSync(LOG, 'utf8').split(/\r?\n/).filter(Boolean).map(l => l.split('\t')).filter(r => r.length === 3 && new Date(r[0]).getTime() >= kara);
const tome = rows.filter(r => r[2] !== 'ochita-tooshita'), ochi = rows.filter(r => r[2] === 'ochita-tooshita');
const hyou = {};
for (const [, na, shu] of tome) { const k = na + '\t' + shu; hyou[k] = (hyou[k] || 0) + 1; }
console.log(`止めた ${tome.length}・落ちて通した ${ochi.length}（${LOG.replace(os.homedir(), '~')}${kara ? '・' + opt('--kara') + ' より後' : ''}）`);
for (const [k, n] of Object.entries(hyou).sort()) console.log('  ' + k.replace('\t', '  ') + '  ' + n);
const nao = {}; for (const [, na] of ochi) nao[na] = (nao[na] || 0) + 1;
for (const [k, n] of Object.entries(nao)) console.log('  （落ちて通した）' + k + '  ' + n);
console.log('止めた刻：' + tome.map(r => r[0].slice(11, 19) + ' ' + r[1]).join('・'));
if (a.includes('--hiku') && tome.length) {
  const pd = path.join(os.homedir(), '.claude', 'projects');
  const fl = [];
  for (const d of fs.existsSync(pd) ? fs.readdirSync(pd) : []) { const dd = path.join(pd, d); try { for (const f of fs.readdirSync(dd)) if (f.endsWith('.jsonl')) { const p = path.join(dd, f); const st = fs.statSync(p); if (st.mtimeMs >= (kara || Date.now() - 86400e3)) fl.push(p); } } catch (e) { } }
  const te = [];
  for (const f of fl) for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
    let j; try { j = JSON.parse(l); } catch (e) { continue; }
    const c = j && j.message && Array.isArray(j.message.content) ? j.message.content : [];
    for (const x of c) if (x && x.type === 'tool_use') te.push({ t: new Date(j.timestamp).getTime(), name: x.name, input: x.input });
  }
  const stamp = new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15);
  const out = path.join(os.tmpdir(), 'kazoe18-hiku-' + stamp + '.txt');
  const L = [];
  for (const r of tome) {
    const t = new Date(r[0]).getTime();
    const near = te.filter(x => Math.abs(x.t - t) <= 5000);
    L.push(`== ${r[0]} ${r[1]} ${r[2]}（前後 5 秒の道具 ${near.length}）`);
    for (const x of near) L.push(`  ${x.name}: ${JSON.stringify(x.input).slice(0, 400)}`);
  }
  fs.writeFileSync(out, L.join('\n') + '\n');
  console.log('突き合わせは手元にだけ書いた：' + out.replace(os.homedir(), '~'));
}
