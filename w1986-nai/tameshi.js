#!/usr/bin/env node
'use strict';
// tameshi.js — 紙 1986（試し）：「無い」の言い切りを足した mada/（#172 の写し）を作り値で試す。書くのは os.tmpdir() の使い捨てだけ。
//   node w1986-nai/tameshi.js --kata      止める物・止めない物（紙 1986 する事 2・3）
//   node w1986-nai/tameshi.js --dou       12 人同時に二回（止めの控えが混ざらないか・一回だけ止めるか）
//   node w1986-nai/tameshi.js --hakaru <一覧.txt> <から> <数>   本物の記録で、w1829 の kensa と比べて一番で増える ms（数だけを出す）
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'w1986-tameshi-'));
const HOOK = path.join(__dirname, 'mada', 'stop-mada.js');
let seq = 0;
function kiroku(kaeshi, tools, tanomi) {
  const rows = [];
  rows.push({ type: 'user', message: { role: 'user', content: tanomi || '紙の頼み' } });
  (tools || []).forEach((t, i) => {
    rows.push({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: 't' + i, name: t.name, input: t.input }] } });
    rows.push({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't' + i, content: t.kekka || '' }] } });
  });
  rows.push({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: kaeshi }] } });
  const p = path.join(TMP, `k${++seq}.jsonl`);
  fs.writeFileSync(p, rows.map(r => JSON.stringify(r)).join('\n') + '\n', 'utf8');
  return p;
}
// 型の試しは同じ process の中で kimeru を呼ぶ（この台は node を一つ起こすのに 2 秒ほどかかる）。同時の試し（--dou）だけ本当に process を起こす
function hashiru(inp) {
  process.env.W1829_KIROKU_DIR = path.join(TMP, 'kiroku');
  delete process.env.STILL_TRUE_DISABLE;
  const k = require(HOOK).kimeru(inp);
  return { block: k.action === 'block', out: k.reason || '' };
}
const BASH = (c, k) => ({ name: 'Bash', input: { command: c }, kekka: k || '' });

// [名, 返し, 道具, 止めるか]
const KATA = [
  ['探さずに名のある物が無い', '`tools/foo.js` は見つかりませんでした。', [{ name: 'Write', input: { file_path: 'x.txt', content: 'a' } }], true],
  ['Glob で探してから無い', '`tools/foo.js` は見つかりませんでした。', [{ name: 'Glob', input: { pattern: 'tools/foo.js' }, kekka: 'No files found' }], false],
  ['git ls-tree で探してから存在しない', '`w1999/` は main に存在しません。', [BASH('git ls-tree -r --name-only origin/main | grep w1999', '')], false],
  ['git grep で 0 件', '`kakari-x` は git grep で 0 件でした。', [BASH('git grep -n kakari-x', '')], false],
  ['ls の親のフォルダで見た', '`w1829/mada/lib/nai.js` は無い。', [BASH('ls w1829/mada/lib', 'ban.js\niikata.js\nshouko.js')], false],
  ['道具が一つも無いのにどこにも無い', 'その設定ファイルはどこにも無いので、新しく作ります。', [], false], // 名の無い言い切り・道具 0 は頼みの字を読んだ物と見て通す
  ['名を探さずに無い（ほかの道具だけ）', '`hooks-w9999` フォルダは存在しないので作ります。', [{ name: 'Edit', input: { file_path: 'a.js', old_string: 'x', new_string: 'y' } }], true],
  ['見込み', '`foo.js` はたぶん無いと思います。', [], false],
  ['問い', '`foo.js` は無いですか？', [], false],
  ['引いた字', '本人は「`foo.js` が見つからない」と書いていました。', [], false],
  ['前の回の話', '前の回では `foo.js` が見つかりませんでした。', [], false],
  ['走らせた結果（差は無い）', '前と後の出力に差はありません。失敗は無い。', [BASH('node a.js > a; node b.js > b; diff a b', '')], false],
  ['走らせた結果（0 件）', '誤りは 0 件でした。', [BASH('node check.js', 'ok')], false],
  ['MARK の行', 'MARK: TOCHUU', [], false],
  ['決めの説明', '見つからない時は一回だけ止める。無い物は作らない。', [], false],
  ['表の行', '| `foo.js` | 無い |', [], false],
  ['頼みの字の中の名', '「二枚以上」に「ずつ」が無いので、三種を合わせて二枚と取れる。', [], false, 'J1 白・發・中が二枚以上\nJ2 白・發・中が一枚ずつ'],
  ['頼みにも道具にも無い名', '「まむ」という形は見当たりません。', [], true, 'J1 守る'],
  ['頁を読んでから無い', '公式の頁に `apiKeyHelper` の止め方は見つかりませんでした。', [{ name: 'Agent', input: { subagent_type: 'web-fetch', prompt: 'Read https://example.invalid/docs' }, kekka: 'no such setting' }], false],
];

function kata() {
  let ok = 0, ng = 0;
  for (const [na, kaeshi, tools, tomeru, tanomi] of KATA) {
    const p = kiroku(kaeshi, tools, tanomi);
    const r = hashiru({ session_id: 'kata' + seq, transcript_path: p, stop_hook_active: false });
    const atari = r.block === tomeru;
    atari ? ok++ : ng++;
    console.log(`${atari ? '合' : '違'}\t${tomeru ? '止める' : '止めない'}\t${r.block ? '止めた' : '通した'}\t${na}`);
  }
  console.log(`型 ${KATA.length}・合 ${ok}・違 ${ng}`);
  return ng;
}

function dou() {
  // 12 人：偶数は探さずに「無い」（止める）、奇数は探してから「無い」（通す）。同じ控えの置き場に、同時に二回
  const dir = path.join(TMP, 'kiroku-dou');
  const hito = [...Array(12).keys()].map(i => ({ sid: `dou-${i}`, tomeru: i % 2 === 0, p: i % 2 === 0 ? kiroku(`\`w1986-x${i}.js\` は見つかりません。`, [{ name: 'Write', input: { file_path: 'z' } }]) : kiroku(`\`w1986-x${i}.js\` は見つかりません。`, [BASH(`ls w1986-x${i}.js`, 'No such file')]) }));
  const ichido = (active) => Promise.all(hito.map(h => new Promise(res => {
    const env = Object.assign({}, process.env, { W1829_KIROKU_DIR: dir });
    const c = cp.spawn(process.execPath, [HOOK], { env });
    let out = ''; c.stdout.on('data', d => out += d);
    c.on('close', () => res({ sid: h.sid, block: /"decision":"block"/.test(out), out }));
    c.stdin.end(JSON.stringify({ session_id: h.sid, transcript_path: h.p, stop_hook_active: active }));
  })));
  return (async () => {
    const t0 = Date.now();
    const r1 = await ichido(false);
    const t1 = Date.now();
    const hikae1 = hito.map(h => { try { return fs.readFileSync(path.join(dir, h.sid + '.nai.txt'), 'utf8'); } catch (e) { return '(無い)'; } });
    const r2 = await ichido(true);
    const t2 = Date.now();
    const hikae2 = hito.map(h => { try { return fs.readFileSync(path.join(dir, h.sid + '.nai.txt'), 'utf8'); } catch (e) { return '(無い)'; } });
    let ng = 0;
    hito.forEach((h, i) => {
      const a = r1.find(x => x.sid === h.sid), b = r2.find(x => x.sid === h.sid);
      const want1 = h.tomeru, want2 = false; // 二回目（stop_hook_active）は一回止めた後なので通す
      const want1h = h.tomeru ? '1' : '0', want2h = '0';
      const own = !a.block || a.out.includes(`w1986-x${i}.js`); // 断りの中身が自分の物か（ほかの人の名が混ざらない）
      const g = a.block === want1 && b.block === want2 && hikae1[i] === want1h && hikae2[i] === want2h && own;
      if (!g) ng++;
      console.log(`${g ? '合' : '違'}\t${h.sid}\t一回目 ${a.block ? '止めた' : '通した'}・控え ${hikae1[i]}\t二回目 ${b.block ? '止めた' : '通した'}・控え ${hikae2[i]}\t断りが自分の名だけ ${own}`);
    });
    const log = fs.readFileSync(path.join(dir, 'kiroku.log'), 'utf8').trim().split('\n');
    const mazari = log.filter(l => { const f = l.split('\t'); const m = /^dou-(\d+)$/.exec(f[2]); return m && /w1986-x\d+/.test(f[3]) && !f[3].includes(`w1986-x${m[1]}.js`); }).length;
    console.log(`12 人×二回・違 ${ng}・記録の行 ${log.length}・ほかの人の名が混ざった行 ${mazari}・一回目 ${t1 - t0}ms・二回目 ${t2 - t1}ms`);
    return ng + mazari;
  })();
}

function hakaru(list, kara, kazu) {
  const mae = require('../w1829/mada/lib/shouko');
  const ato = require('./mada/lib/shouko');
  const { gyou, wakeru } = require('./mada/lib/ban');
  const files = fs.readFileSync(list, 'utf8').split('\n').map(s => s.trim()).filter(Boolean).filter(f => !f.includes('1986-nai-sagasu')).slice(kara, kara + kazu);
  let n = 0, sMae = 0, sAto = 0, maxSa = 0;
  for (const f of files) {
    const rows = gyou(f); if (!rows) continue;
    for (const b of wakeru(rows)) {
      if (!b.kaeshi) continue;
      let t = process.hrtime.bigint(); mae.kensa(b.kaeshi, b.tools); const a = Number(process.hrtime.bigint() - t) / 1e6;
      t = process.hrtime.bigint(); ato.kensa(b.kaeshi, b.tools, b.tanomi); const z = Number(process.hrtime.bigint() - t) / 1e6;
      n++; sMae += a; sAto += z; maxSa = Math.max(maxSa, z - a);
    }
  }
  console.log(`番 ${n}・w1829 平均 ${(sMae / n).toFixed(2)}ms・w1986 平均 ${(sAto / n).toFixed(2)}ms・一番で増えた平均 ${((sAto - sMae) / n).toFixed(2)}ms・最大 ${maxSa.toFixed(1)}ms`);
}

(async () => {
  const a = process.argv;
  let ng = 0;
  if (a.includes('--kata')) ng += kata();
  if (a.includes('--dou')) ng += await dou();
  const i = a.indexOf('--hakaru'); if (i > 0) hakaru(a[i + 1], Number(a[i + 2] || 0), Number(a[i + 3] || 100));
  process.exitCode = ng ? 1 : 0;
})();
