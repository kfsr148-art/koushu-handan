// 雲の起こし役：枠 625・626・632 の切れ作り。jobs/ へ移して押すと job.yml が回し、reports/ が cloud-out の枝へ載る。
// 枠 632：一度の走りで三つの形（L＝大 240x272・m＝中・s＝小）を、音なしと無音の AAC つきの二通りで作る。
//   大：reports/w625-seg/<状態>-<番号>.ts・reports/w625-seg-silent/<状態>-<番号>.ts（今のまま）
//   中：reports/w625-seg/m/…・reports/w625-seg-silent/m/…　小：…/s/…
'use strict';
const cp = require('child_process'), path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..', '..');
const GIFS = ['--seme', 'scratchpad/w625-src/hantei_seme.gif', '--mamori', 'scratchpad/w625-src/hantei_mamori.gif'];
const SHAPES = [
  { id: 'L', name: '大', sub: '', args: ['--size', '240x272'] },
  { id: 'm', name: '中', sub: 'm', args: [] },
  { id: 's', name: '小', sub: 's', args: [] }
];
const KINDS = [
  { id: 'noaudio', name: '音なし', dir: 'reports/w625-seg', args: [] },
  { id: 'silent', name: '無音の AAC つき', dir: 'reports/w625-seg-silent', args: ['--silent-audio'] }
];
const parts = [];
let fail = 0;
for (const k of KINDS) {
  for (const s of SHAPES) {
    const out = s.sub ? k.dir + '/' + s.sub : k.dir;
    const md = 'reports/.w625-seg-' + k.id + '-' + s.id + '.md';
    const r = cp.spawnSync('node', ['tools/w625-mascot-seg.js', '--shape', s.id, ...s.args, '--segs', '3', ...GIFS, ...k.args, '--out', out, '--md', md], { cwd: ROOT, stdio: 'inherit' });
    if (r.status) { fail = r.status; parts.push(`## ${s.name}（${s.id}）・${k.name}\n\n- 失敗（終了コード ${r.status}）\n`); continue; }
    const p = path.join(ROOT, md);
    const body = fs.readFileSync(p, 'utf8').replace(/^# .*\n/, '');
    fs.unlinkSync(p);
    parts.push(`## ${s.name}（${s.id}）・${k.name}：${out}/\n${body}`);
  }
}
// 窓：形ごとに目で見る一枚（攻め・守りの 0 番の頭のコマ）を reports/w625-seg-preview/ へ
fs.mkdirSync(path.join(ROOT, 'reports/w625-seg-preview'), { recursive: true });
for (const s of SHAPES) for (const st of ['seme', 'mamori']) {
  const src = path.join(ROOT, 'reports/w625-seg-silent', s.sub, st + '-0.ts');
  cp.spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0.5', '-i', src, '-frames:v', '1', path.join(ROOT, 'reports/w625-seg-preview', s.id + '-' + st + '.png')], { stdio: 'inherit' });
}
fs.writeFileSync(path.join(ROOT, 'reports/w625-seg.md'),
  '# w625 切れ（三つの形：大・中・小）\n\n- 本人の受け口が使うのは無音の AAC つき版（reports/w625-seg-silent/ と その m/・s/）\n\n' + parts.join('\n'));
process.exit(fail);
