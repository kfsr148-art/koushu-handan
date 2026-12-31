#!/usr/bin/env node
'use strict';
// stop-mada.js — 紙 1829（案 #172・github.com/pedroreisper/still-true の hooks/stale_claim.py（MIT）を node に写して直した物）。
//   返しの終わりで、「まだ」「残っている」「押していない」などと言い、その回に言っている物の今の様子を一度も見ていない時だけ止める。
//   本物の settings には繋いでいない。stdin に Stop の JSON（session_id・transcript_path・stop_hook_active・あれば last_assistant_message）。
//   止める時だけ {"decision":"block","reason":…} を出す。
//   元との違い：日本語の表（lib/iikata.js）／言い切りごとに言っている物を見たかを見る（lib/shouko.js）／
//   同じ返しを止めるのは 2 回まで（元は stop_hook_active なら一度で通す：:352）／何の事か分からない時と中で落ちた時は通して記録に一行。
//   紙 1986（案 #415・github.com/AlethiaQuizForge/no-hallucination の hooks/claim-guard.sh（MIT・LICENSE-claim-guard）を写さず考えだけ取った物）：
//   「無い・見つからない・存在しない・どこにも無い・0 件」の言い切りも見て、同じ番にその名を探した道具が無ければ一回だけ止める（新しい見張りは作らず、この中で）。
//   記録の置き場は環境の W1829_KIROKU_DIR（無ければ os.tmpdir()/w1829-kiroku）。STILL_TRUE_DISABLE=1 で止まる（元 :341 と同じ）。
const fs = require('fs');
const path = require('path');
const os = require('os');
const { gyou, wakeru } = require('./lib/ban');
const { kensa } = require('./lib/shouko');

const MADE = 2;
const oki = () => process.env.W1829_KIROKU_DIR || path.join(os.tmpdir(), 'w1829-kiroku');
const sid = inp => String((inp && inp.session_id) || 'nashi').replace(/[^A-Za-z0-9_\-]/g, '_').slice(0, 80);
const michi = inp => path.join(oki(), sid(inp) + '.mada.txt');
function mae(inp) { if (!inp || !inp.stop_hook_active) return 0; try { return parseInt(fs.readFileSync(michi(inp), 'utf8').trim() || '0', 10) || 0; } catch (e) { return 0; } }
function kaku(inp, n) { try { fs.mkdirSync(oki(), { recursive: true }); fs.writeFileSync(michi(inp), String(n), 'utf8'); } catch (e) { } }
// 紙 1986：「無い」の止めの数は会話ごとの別の控え（<会話>.nai.txt）。混ざらないように #172 の控えとは分ける
const NAI_MADE = 1;
const michiNai = inp => path.join(oki(), sid(inp) + '.nai.txt');
function maeNai(inp) { if (!inp || !inp.stop_hook_active) return 0; try { return parseInt(fs.readFileSync(michiNai(inp), 'utf8').trim() || '0', 10) || 0; } catch (e) { return 0; } }
function kakuNai(inp, n) { try { fs.mkdirSync(oki(), { recursive: true }); fs.writeFileSync(michiNai(inp), String(n), 'utf8'); } catch (e) { } }
const toki = () => { const d = new Date(); const z = n => String(n).padStart(2, '0'); return `${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`; };
function ichigyou(inp, shu, naka) {
  if (process.env.W1829_KIROKU_NASHI === '1') return;
  try { fs.mkdirSync(oki(), { recursive: true }); fs.appendFileSync(path.join(oki(), 'kiroku.log'), [toki(), shu, sid(inp), String(naka).replace(/\s+/g, ' ').slice(0, 300)].join('\t') + '\n', 'utf8'); } catch (e) { }
}

function kimeru(input) {
  if (!['', '0', 'false', 'no'].includes(String(process.env.STILL_TRUE_DISABLE || '').trim())) return { action: 'allow', why: 'disable' };
  if (process.env.W1829_TAMESHI_OTOSU === '1') throw new Error('試しで落とした');
  const rows = gyou(String(input.transcript_path || ''));
  if (!rows) { ichigyou(input, '確かめられず', '会話の記録が読めない'); return { action: 'allow', why: 'kiroku-nashi' }; }
  const bans = wakeru(rows);
  const ban = bans[bans.length - 1] || { tools: [], kaeshi: '' };
  const kaeshi = typeof input.last_assistant_message === 'string' ? input.last_assistant_message : ban.kaeshi;
  const r = kensa(kaeshi, ban.tools, ban.tanomi);
  for (const w of r.wakarazu) ichigyou(input, '確かめられず', `${w.na}：${w.dou}：${w.bun}`);
  if (!r.tomeru) { kaku(input, 0); kakuNai(input, 0); return { action: 'allow', r }; }
  // 紙 1986：「無い」の言い切りは一回だけ止める（claim-guard.sh と同じ：stop_hook_active の二度目は通す）。#172 の言い切りは今のまま 2 回まで
  const ngNai = r.ng.filter(x => /^nai/.test(x.shu));
  const ngMada = r.ng.filter(x => !/^nai/.test(x.shu));
  const nn = maeNai(input);
  if (ngMada.length === 0) {
    if (nn >= NAI_MADE) { ichigyou(input, '通した', `無い：${nn} 回止めた後なので通した：` + ngNai.map(x => x.na + '：' + x.bun).join('／')); kakuNai(input, 0); kaku(input, 0); return { action: 'handoff', r }; }
    kakuNai(input, nn + 1); kaku(input, 0);
    ichigyou(input, '止めた', `無い：${nn + 1} 回目：` + ngNai.map(x => x.na + '：' + x.dou + '：' + x.bun).join('／'));
    const reason = [
      `探したかの見張り（紙 1986・案 #415・#172 の中・${nn + 1}/${NAI_MADE} 回目）：「無い・見つからない」と言い切ったが、この番にその物の名を探した跡が無い。`,
      ...ngNai.slice(0, 6).map(x => `- 「${x.bun.slice(0, 120)}」（${x.na}）：${x.dou}`),
      '無いと言うと、本人はそれを探さずに作り直す。在る物を無いと言うのが一番高くつく。',
      'ファイル → Glob・ls・Test-Path／字 → Grep・git grep／枝・commit → git ls-tree・git log --all／記録 → Grep。探してから、探した所と数を添えて書き直す。探せない物は「探していない」と書く。'
    ].join('\n');
    return { action: 'block', reason, r };
  }
  kakuNai(input, 0);
  const n = mae(input);
  if (n >= MADE) { ichigyou(input, '通した', `${n} 回止めた後なので通した：` + r.ng.map(x => x.na + '：' + x.bun).join('／')); kaku(input, 0); return { action: 'handoff', r }; }
  kaku(input, n + 1);
  ichigyou(input, '止めた', `${n + 1} 回目：` + r.ng.map(x => x.na + '：' + x.dou + '：' + x.bun).join('／'));
  const reason = [
    `今の様子の見張り（紙 1829・案 #172・${n + 1}/${MADE} 回目）：済んでいないと言い切ったが、この回に言っている物の今の様子を見ていない。`,
    ...r.ng.slice(0, 6).map(x => `- 「${x.bun.slice(0, 120)}」（${x.na}）：${x.dou}`),
    '済んでいない事を言う方が、済んだと言うより高くつく（本人がもう済んだ事をやり直す）。前の回の記録・memory・下請けの答えは今の様子ではない。',
    '押し・commit → git fetch と git log origin/main・git status／雲の走り → gh run list・gh run view／ファイル → ls・Read。見てから「HH:MM に見た」を添えて書き直すか、見られない物は「まだ見ていない」と書く。',
    '同じ返しをそのまま出し直さない。'
  ].join('\n');
  return { action: 'block', reason, r };
}

module.exports = { kimeru, MADE, NAI_MADE };

if (require.main === module) {
  let raw = '';
  process.stdin.on('data', d => raw += d);
  process.stdin.on('end', () => {
    let input; try { input = JSON.parse(raw); } catch (e) { process.exit(0); }
    try { const k = kimeru(input); if (k.action === 'block') console.log(JSON.stringify({ decision: 'block', reason: k.reason })); }
    catch (e) { try { ichigyou(input, '落ちた', (e && e.message) || String(e)); } catch (e2) { } }
    process.exit(0);
  });
}
