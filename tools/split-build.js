#!/usr/bin/env node
// tools/split-build.js — 一枚の大きな html を役ごとのファイル（部品）に分け、順に繋いで元の一枚を組み直す（枠 750・751・752）
//   公開する物（koushu-handan.html・panel.html）は今までどおり一枚のまま置く。書き替えは部品（parts/<名>/*）で行い、組んで一枚へ戻す。
//   組んだ物は、部品を順に繋いだだけなので、分ける前の一枚と一字も違わない（check で毎回確かめる）。
//
//   node tools/split-build.js split <元の一枚> <分け目の json>   … 元の一枚を行の境で切って parts/<名>/ に部品と parts.json を書く
//   node tools/split-build.js build <名>                         … parts/<名>/ の部品を順に繋いで、元の一枚（parts.json の target）へ書く
//   node tools/split-build.js absorb <名>                        … 一枚の方を直した時、部品へ写し戻す（各部品の頭の3行が錨）
//   node tools/split-build.js check [<名>…]                      … 部品を繋いだ物と、置いてある一枚が一字も違わないか（違えば終了 1）。名を省けば parts/ の全部
//
//   改行：Windows の作業場は CRLF で出ることがある（git の autocrlf）。比べと組みは LF に揃えて行う（git に入る中身と同じ）。
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), PD = path.join(ROOT, 'parts');
const lf = s => s.replace(/\r\n/g, '\n');
const die = (c, m) => { process.stderr.write(m + '\n'); process.exit(c); };

function loadManifest(name) {
  const f = path.join(PD, name, 'parts.json');
  if (!fs.existsSync(f)) { die(2, '部品の一覧が無い：' + f); }
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}
function assemble(name) {
  const m = loadManifest(name);
  return m.parts.map(p => lf(fs.readFileSync(path.join(PD, name, p.file), 'utf8'))).join('');
}

const [ev, a1, a2, ...rest] = process.argv.slice(2);
if (ev === 'split') {
  if (!a1 || !a2) { die(2, 'split <元の一枚> <分け目の json>'); }
  const src = path.resolve(ROOT, a1), plan = JSON.parse(fs.readFileSync(path.resolve(a2), 'utf8'));
  const text = lf(fs.readFileSync(src, 'utf8'));
  const lines = text.split('\n');   // 末尾が改行なら最後は '' になる
  const N = text.endsWith('\n') ? lines.length - 1 : lines.length;
  const parts = plan.parts.slice().sort((x, y) => x.start - y.start);
  let want = 1;
  parts.forEach(p => { if (p.start !== want || p.end < p.start) { die(3, '分け目に隙間か重なり：' + JSON.stringify(p) + '（次は ' + want + ' 行から）'); } want = p.end + 1; });
  if (want !== N + 1) { die(3, '分け目が最後の行（' + N + '）まで届いていない（' + (want - 1) + ' 行まで）'); }
  const name = plan.name || path.basename(src).replace(/\.[^.]+$/, '');
  const dir = path.join(PD, name); fs.mkdirSync(dir, { recursive: true });
  const out = [];
  parts.forEach((p, i) => {
    const last = i === parts.length - 1;
    let body = lines.slice(p.start - 1, p.end).join('\n');
    if (!last || text.endsWith('\n')) { body += '\n'; }
    fs.writeFileSync(path.join(dir, p.file), body);
    out.push({ file: p.file, start: p.start, end: p.end, role: p.role || '' });
  });
  fs.writeFileSync(path.join(dir, 'parts.json'), JSON.stringify({ name: name, target: path.relative(ROOT, src).replace(/\\/g, '/'), lines: N, parts: out }, null, 1) + '\n');
  const same = assemble(name) === text;
  console.log((same ? 'ok ' : 'NG ') + name + '：' + out.length + ' 部品・' + N + ' 行・組んだ物は元と' + (same ? '一字も違わない' : '違う'));
  process.exit(same ? 0 : 1);
} else if (ev === 'build') {
  if (!a1) { die(2, 'build <名>'); }
  const m = loadManifest(a1), body = assemble(a1), tgt = path.join(ROOT, m.target);
  const old = fs.existsSync(tgt) ? fs.readFileSync(tgt, 'utf8') : null;
  const eol = old && /\r\n/.test(old.slice(0, 20000)) ? '\r\n' : '\n';   // 作業場の改行の形は崩さない（git に入るのは LF）
  const outS = eol === '\r\n' ? body.replace(/\n/g, '\r\n') : body;
  if (old !== outS) { fs.writeFileSync(tgt, outS); }
  console.log('組んだ：' + m.target + '（' + m.parts.length + ' 部品・' + (old === outS ? '変わらず' : '書き直した') + '）');
} else if (ev === 'absorb') {
  // 一枚の方を直した回（今までの道具・Edit で一枚を直した時）に、部品へ写し戻す。各部品の頭の3行を錨に、前から順に一枚の中で探して切り直す
  if (!a1) { die(2, 'absorb <名>'); }
  const m = loadManifest(a1), dir = path.join(PD, a1), tgt = path.join(ROOT, m.target);
  const text = lf(fs.readFileSync(tgt, 'utf8')), lines = text.split('\n');
  const N = text.endsWith('\n') ? lines.length - 1 : lines.length;
  const starts = [1]; let from = 0;
  for (let i = 1; i < m.parts.length; i++) {
    const head = lf(fs.readFileSync(path.join(dir, m.parts[i].file), 'utf8')).split('\n').slice(0, 3);
    let at = -1;
    for (let k = from; k < N; k++) { if (lines[k] === head[0] && lines[k + 1] === head[1] && lines[k + 2] === head[2]) { at = k; break; } }
    if (at < 0) { for (let k = from; k < N; k++) { if (lines[k] === head[0]) { at = k; break; } } }   // 頭の2・3行目を直した回は、1行目だけで前から探す
    if (at < 0) {   // 頭の行そのものを直した回（版の部品の頭は版の行）は、一つ前の部品の尾の3行を錨にして、その次の行から始める
      const pt = lf(fs.readFileSync(path.join(dir, m.parts[i - 1].file), 'utf8')).replace(/\n$/, '').split('\n').slice(-3);
      for (let k = Math.max(from, 0); k + pt.length <= N; k++) { if (pt.every((x, j) => lines[k + j] === x)) { at = k + pt.length; break; } }
    }
    if (at < 0) { die(4, '錨が見つからない：' + m.parts[i].file + ' の頭の3行が一枚の中に無い（部品の頭を直した時は、部品の方を直して build する）'); }
    starts.push(at + 1); from = at + 1;
  }
  const out = m.parts.map((p, i) => {
    const s = starts[i], e = i + 1 < starts.length ? starts[i + 1] - 1 : N;
    let body = lines.slice(s - 1, e).join('\n');
    if (i < m.parts.length - 1 || text.endsWith('\n')) { body += '\n'; }
    const f = path.join(dir, p.file), old = lf(fs.readFileSync(f, 'utf8'));
    if (old !== body) { fs.writeFileSync(f, body); }
    return { file: p.file, start: s, end: e, role: p.role || '', changed: old !== body };
  });
  fs.writeFileSync(path.join(dir, 'parts.json'), JSON.stringify({ name: m.name, target: m.target, lines: N, parts: out.map(({ changed, ...r }) => r) }, null, 1) + '\n');
  const same = assemble(a1) === text;
  console.log((same ? 'ok ' : 'NG ') + a1 + '：一枚から部品へ写した（変わった部品：' + (out.filter(x => x.changed).map(x => x.file).join('・') || 'なし') + '）');
  process.exit(same ? 0 : 1);
} else if (ev === 'check') {
  const names = [a1, a2].concat(rest).filter(Boolean);
  const all = names.length ? names : (fs.existsSync(PD) ? fs.readdirSync(PD).filter(n => fs.existsSync(path.join(PD, n, 'parts.json'))) : []);
  let bad = 0;
  all.forEach(n => {
    const m = loadManifest(n), tgt = path.join(ROOT, m.target);
    const have = fs.existsSync(tgt) ? lf(fs.readFileSync(tgt, 'utf8')) : '', got = assemble(n);
    if (have === got) { console.log('ok ' + n + '：部品 ' + m.parts.length + ' を繋いだ物は ' + m.target + ' と一字も違わない'); return; }
    bad++;
    let i = 0; while (i < have.length && i < got.length && have[i] === got[i]) { i++; }
    const ln = have.slice(0, i).split('\n').length;
    console.log('NG ' + n + '：部品を繋いだ物と ' + m.target + ' が ' + ln + ' 行目から違う（部品を直したら node tools/split-build.js build ' + n + '・一枚を直したら部品へ写す）');
  });
  if (!all.length) { console.log('部品は無い（parts/ が空）'); }
  process.exit(bad ? 1 : 0);
} else {
  die(2, 'split｜build｜check');
}
