#!/usr/bin/env node
'use strict';
// w2011-nokori/tameshi.js — nokori.js の作り値の試し（写しの倉を os.tmpdir() に作って数える・本物の作業場には触らない）
//   作った写しは消さない（作法：ファイルを消さない）。場所は終わりに一行出す。
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const N = require('./nokori.js');

const ENV = Object.assign({}, process.env, { GIT_AUTHOR_NAME: 'tameshi', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 'tameshi', GIT_COMMITTER_EMAIL: 't@example.invalid', GIT_CONFIG_NOSYSTEM: '1' });
function g(cwd, args, env) {
  const r = cp.spawnSync('git', ['-C', cwd, '-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main'].concat(args), { encoding: 'utf8', env: Object.assign({}, ENV, env || {}), windowsHide: true });
  if (r.status !== 0) throw new Error('git ' + args.join(' ') + '：' + r.stderr);
  return r.stdout.trim();
}
const W = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const OLD = (f) => { const t = (Date.now() - 3600e3) / 1000; fs.utimesSync(f, t, t); };

function kura() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'w2011-tameshi-'));
  const origin = path.join(root, 'origin.git'), clone = path.join(root, 'clone'), base = path.join(root, 'wt'), kekka = path.join(root, 'kekka');
  fs.mkdirSync(origin); g(origin, ['init', '-q', '--bare', '-b', 'main']);
  g(root, ['clone', '-q', origin, clone]);
  W(path.join(clone, 'a.txt'), 'a\n'); g(clone, ['add', 'a.txt']); g(clone, ['commit', '-q', '-m', 'hajime']); g(clone, ['push', '-q', 'origin', 'HEAD:main']);
  g(clone, ['fetch', '-q', 'origin']);
  fs.mkdirSync(base); fs.mkdirSync(kekka);
  return { root, origin, clone, base, kekka };
}
function basho(K, n, eda) { const d = path.join(K.base, String(n)); g(K.clone, ['worktree', 'add', '-q', '-b', eda, d.replace(/\\/g, '/'), 'origin/main']); W(d + '.tsukau', 'free|2026-12-31T00:00:00'); return d; }
function opts(K, extra) { return Object.assign({ clone: K.clone, base: K.base, n: 6, kura: [], kekkaDir: K.kekka, lsRemote: false, procs: [] }, extra || {}); }
function kekka(K, name, mark) { W(path.join(K.kekka, name + '.md'), '答え\n\nMARK: ' + mark + '\n'); }

let ok = 0, ng = 0;
function T(name, cond, info) { if (cond) { ok++; console.log('合格 ' + name); } else { ng++; console.log('不合格 ' + name + (info ? '：' + JSON.stringify(info).slice(0, 600) : '')); } }
const find = (r, f) => r.items.filter(f);

(async () => {
  // 1 何も残っていない
  { const K = kura(); basho(K, 1, 'nidaime/w100-a'); kekka(K, '100-a', 'OWARI');
    const r = await N.kazoe(opts(K)); T('1 きれいなら 0', r.wasure === 0 && r.items.length === 0, r.items); }

  // 2〜9 一つの倉にいろいろ置く
  const K = kura();
  const d1 = basho(K, 1, 'nidaime/w100-a'); kekka(K, '100-a', 'OWARI');
  W(path.join(d1, 'kakikake.txt'), 'x');                               // 済んだ紙の書きかけ
  const d2 = basho(K, 2, 'nidaime/w101-b');
  W(path.join(d2, 'a.txt'), 'changed\n'); W(d2 + '.tsukau', '4242|638000000000000000|2026-12-31T16:00:00');   // 走っている紙
  const d3 = basho(K, 3, 'nidaime/w102-c'); kekka(K, '102-c', 'TOCHUU');
  W(path.join(d3, 'b.txt'), 'b'); g(d3, ['add', 'b.txt']); g(d3, ['commit', '-q', '-m', 'c1']);
  W(path.join(d3, 'c.txt'), 'c'); g(d3, ['add', 'c.txt']); g(d3, ['commit', '-q', '-m', 'c2']);        // 遠くに無い 2 commit
  const d4 = basho(K, 4, 'nidaime/w103-d');                                                           // 返りも無く走ってもいない
  W(path.join(d4, 'd.txt'), 'd');
  W(d4 + '.tsukau', '5151|638000000000000000|2026-12-31T15:00:00');                                     // pid は在るが刻が違う（使い回された pid）
  const gd4 = g(d4, ['rev-parse', '--absolute-git-dir']);
  W(path.join(gd4, 'index.lock'), ''); OLD(path.join(gd4, 'index.lock'));                               // 古い錠・持ち主なし
  const d5 = basho(K, 5, 'nidaime/w104-e-20261231100422'); kekka(K, '104-e', 'OWARI');                 // 刻付きの枝
  const gd5 = g(d5, ['rev-parse', '--absolute-git-dir']);
  W(path.join(gd5, 'index.lock'), '');                                                                 // 出来たばかりの錠
  const d6 = basho(K, 6, 'nidaime/w105-f'); kekka(K, '105-f', 'TOCHUU'); kekka(K, '105-f-tsuzuki-1', 'OWARI');
  W(path.join(d6, 'f.txt'), 'f');                                                                      // 続きで済んだ紙
  const gd6 = g(d6, ['rev-parse', '--absolute-git-dir']);
  W(path.join(gd6, 'HEAD.lock'), ''); OLD(path.join(gd6, 'HEAD.lock'));                                 // 古い錠だが名指す git が動いている
  // 取り込み（rebase）で名が変わった commit：枝の commit と同じ作者の刻・題の commit を main へ
  g(K.clone, ['branch', 'nidaime/w106-g', 'origin/main']);
  const tmpw = path.join(K.root, 'tmpw'); g(K.clone, ['worktree', 'add', '-q', tmpw.replace(/\\/g, '/'), 'nidaime/w106-g']);
  W(path.join(tmpw, 'g.txt'), 'g'); g(tmpw, ['add', 'g.txt']); g(tmpw, ['commit', '-q', '-m', 'kami 106'], { GIT_AUTHOR_DATE: '2026-12-31T10:00:00+09:00' });
  const tmpm = path.join(K.root, 'tmpm'); g(K.clone, ['worktree', 'add', '-q', '--detach', tmpm.replace(/\\/g, '/'), 'origin/main']);
  W(path.join(tmpm, 'z.txt'), 'z'); g(tmpm, ['add', 'z.txt']); g(tmpm, ['commit', '-q', '-m', 'saki']);
  W(path.join(tmpm, 'g.txt'), 'g'); g(tmpm, ['add', 'g.txt']); g(tmpm, ['commit', '-q', '-m', 'kami 106'], { GIT_AUTHOR_DATE: '2026-12-31T10:00:00+09:00' });
  g(tmpm, ['push', '-q', 'origin', 'HEAD:main']); g(K.clone, ['fetch', '-q', 'origin']);
  kekka(K, '106-g', 'TOCHUU');
  // 枝だけ残った紙（作業場には無い）・sute 枝・main の送り忘れ
  g(K.clone, ['branch', 'sute/w107-202612311600', 'nidaime/w102-c']); kekka(K, '107-sute-ato', 'OWARI');
  g(K.clone, ['branch', 'nidaime/w101-b-yobi', 'nidaime/w102-c']);   // 名が違う枝（101-b-yobi は返り無し）
  // stash：済んだ紙・走っている紙・持ち主の無い autostash
  W(path.join(d1, 'a.txt'), 's1\n'); g(d1, ['stash', 'push', '-q', '-m', 'ato de']);
  W(path.join(d2, 'a.txt'), 's2\n'); g(d2, ['stash', 'push', '-q', '-m', 'hashiri']); W(path.join(d2, 'a.txt'), 'changed\n');
  const sobj = g(d1, ['stash', 'create']); // 何も無い時は空
  // 共通の錠（refs の下）
  const common = g(K.clone, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  const rl = path.join(common, 'refs', 'heads', 'nidaime', 'w108-h.lock'); W(rl, ''); OLD(rl);
  const fakeGit = { i: 777, pp: 1, n: 'git.exe', c: 'git.exe -C ' + d6 + ' commit -q', t: 1 };
  const procs = [{ i: 4242, pp: 1, n: 'node.exe', c: 'node', t: 638000000000000000 + 3e6 }, { i: 5151, pp: 1, n: 'node.exe', c: 'node', t: 638000000000000000 + 9e7 }, fakeGit];
  const r = await N.kazoe(opts(K, { procs, kura: [] }));
  const it = (shu, basho, kami) => find(r, x => x.shu === shu && (!basho || x.basho === basho) && (!kami || x.kami === kami));
  T('2 済んだ紙の書きかけ', it('kaki', 'wt\\1', '100-a')[0] && it('kaki', 'wt\\1', '100-a')[0].wake === 'sunda', r.items);
  T('3 走っている紙の書きかけは忘れ物に数えない', it('kaki', 'wt\\2', '101-b')[0] && it('kaki', 'wt\\2', '101-b')[0].wake === 'hashiru');
  T('4 遠くに無い 2 commit・途中の紙', (() => { const x = it('eda', null, '102-c')[0]; return x && x.kazu === 2 && x.wake === 'tochuu'; })(), it('eda'));
  T('5 刻の違う pid は走っていない', it('kaki', 'wt\\4', '103-d')[0] && it('kaki', 'wt\\4', '103-d')[0].wake === 'nashi', r.basho);
  T('6 古い錠・持ち主なし＝忘れ物', (() => { const x = find(r, y => y.shu === 'jou' && y.basho === 'wt\\4')[0]; return x && x.wake === 'nashi' && x.name === 'index.lock'; })());
  T('7 出来たばかりの錠は動いている側', (() => { const x = find(r, y => y.shu === 'jou' && y.basho === 'wt\\5')[0]; return x && x.wake === 'ugoku' && x.kami === '104-e'; })());
  T('8 名指す git が動いている錠', (() => { const x = find(r, y => y.shu === 'jou' && y.basho === 'wt\\6')[0]; return x && x.wake === 'ugoku' && x.owners.includes(777); })());
  T('9 続き（-tsuzuki-）が OWARI なら済んだ', (() => { const x = it('kaki', 'wt\\6', '105-f')[0]; return x && x.wake === 'sunda' && x.kekka === 'OWARI（続き）'; })());
  T('10 取り込みで名が変わった commit は main に同じ', (() => { const x = it('eda', null, '106-g')[0]; return x && x.wake === 'onaji'; })(), it('eda'));
  T('11 sute 枝は枠の番号で返りを探す', (() => { const x = find(r, y => y.shu === 'eda' && y.eda === 'sute/w107-202612311600')[0]; return x && x.kami === '107-sute-ato' && x.wake === 'sunda'; })(), it('eda'));
  T('12 stash：済んだ紙の物', (() => { const x = find(r, y => y.shu === 'stash' && y.kami === '100-a')[0]; return x && x.wake === 'sunda'; })(), it('stash'));
  T('13 stash：走っている紙の物は数えない', (() => { const x = find(r, y => y.shu === 'stash' && y.kami === '101-b')[0]; return x && x.wake === 'hashiru'; })(), it('stash'));
  T('14 共通の錠（refs の下）', (() => { const x = find(r, y => y.shu === 'jou' && /w108-h\.lock$/.test(y.name))[0]; return x && x.wake === 'mado'; })(), find(r, y => y.shu === 'jou'));
  T('15 名の違う枝は別の紙（返り無し）', (() => { const x = find(r, y => y.shu === 'eda' && y.eda === 'nidaime/w101-b-yobi')[0]; return x && x.wake === 'nashi'; })(), it('eda'));
  T('16 刻付きの枝は刻を外した紙の名', (() => { const x = it('jou', 'wt\\5')[0]; return x && x.kami === '104-e'; })());
  T('17 忘れ物の数（走っている・動いている・main に同じを除く）', r.wasure === r.items.filter(x => !['hashiru', 'ugoku', 'onaji'].includes(x.wake)).length && r.wasure >= 9, r.count);

  // 18 中身を出さない：返りの表（hyou）に書きかけの中身の字が出ない
  { const h = N.hyou(r); T('18 表に中身を出さない', !/changed|s1|s2/.test(h) && h.includes('書きかけ')); }

  // 19〜22 覚えと知らせ
  { const jou = path.join(K.root, 'oboe.json');
    const a = N.shirase(r, jou); T('19 はじめは知らせない', a.line === '' && a.first);
    const b = N.shirase(r, jou); T('20 同じ数なら知らせない', b.line === '');
    W(path.join(d1, 'mou.txt'), 'y');
    const r2 = await N.kazoe(opts(K, { procs }));
    const c = N.shirase(r2, jou); T('21 増えたら一行', /^作業場の残り [0-9]+ 件（前 [0-9]+ 件・新しく [0-9]+ 件：/.test(c.line) && !c.line.includes('\n'), c);
    const e = N.shirase(r, jou); T('22 減っても知らせない', e.line === '', e);
    const r3 = await N.kazoe(opts(K, { procs: [fakeGit] }));   // 走っていた紙（wt\\2）が止まった
    const f = N.shirase(r3, jou); T('22b 走っていた紙が止まって残せば一行', /返り無し 2/.test(f.line), f);
    T('23 一日一回：同じ日は飛ばす', N.ichinichiSkip(jou, Date.now()) === true && N.ichinichiSkip(jou, Date.now() + 86400e3 * 2) === false);
  }

  // 24 手の一覧が読めない時は印の在る作業場を走っているとみなす
  { const r4 = await N.kazoe(opts(K, { procs: () => null }));
    const x = r4.items.find(y => y.shu === 'kaki' && y.basho === 'wt\\4');
    T('24 手が読めない時は印の在る場を忘れ物と言わない', x && x.wake === 'hashiru' && r4.note.some(s => s.includes('手の一覧'))); }

  // 25 無い作業場・作業場でない場所
  { const K2 = kura(); fs.mkdirSync(path.join(K2.base, '2')); W(path.join(K2.base, '2', 'x.txt'), 'x');
    const r5 = await N.kazoe(opts(K2, { n: 3 }));
    T('25 無い場・git でない場は数えずに書く', r5.basho[0].note === '無い' && /git の作業場ではない/.test(r5.basho[1].note) && r5.wasure === 0, r5.basho); }

  // 26 main の送り忘れは窓の物
  { const K3 = kura(); W(path.join(K3.clone, 'm.txt'), 'm'); g(K3.clone, ['add', 'm.txt']); g(K3.clone, ['commit', '-q', '-m', 'mado']);
    const r6 = await N.kazoe(opts(K3, { n: 0 }));
    T('26 main の送り忘れ＝窓', r6.items.some(x => x.shu === 'eda' && x.eda === 'main' && x.wake === 'mado' && x.kazu === 1), r6.items); }

  // 27 読むだけ：数えた前と後で、写しの倉の refs・stash・書きかけが一字も変わらない
  { const snap = () => [g(K.clone, ['for-each-ref']), g(K.clone, ['stash', 'list']), g(d1, ['status', '--porcelain']), g(d4, ['status', '--porcelain']), fs.existsSync(path.join(gd4, 'index.lock'))].join('\n');
    const s0 = snap(); await N.kazoe(opts(K, { procs })); await N.kazoe(opts(K, { procs, lsRemote: true })); const s1 = snap();
    T('27 数えても倉は変わらない（ls-remote を付けても）', s0 === s1); }

  // 28 本物の手の一覧（PowerShell）で自分の pid と刻が合う（印の生き死にの物差し）
  { const procs2 = await (async () => { const KK = kura(); const me = (Date.now() - process.uptime() * 1000 + 62135596800000) * 1e4;
      W(path.join(KK.base, '1.tsukau'), process.pid + '|' + Math.round(me) + '|x'); basho; return { KK }; })();
    const KK = procs2.KK; g(KK.clone, ['worktree', 'add', '-q', '-b', 'nidaime/w109-i', path.join(KK.base, '1').replace(/\\/g, '/'), 'origin/main']);
    W(path.join(KK.base, '1', 'i.txt'), 'i');
    const r7 = await N.kazoe({ clone: KK.clone, base: KK.base, n: 1, kura: [], kekkaDir: KK.kekka, lsRemote: false });
    T('28 本物の手の一覧で自分の印は生きている', r7.basho[0].live === true && r7.items[0] && r7.items[0].wake === 'hashiru' && r7.procs > 10, r7.basho); }

  console.log('合格 ' + ok + '／' + (ok + ng) + '（写し：' + path.dirname(K.root) + ' の w2011-tameshi-*）');
  process.exit(ng ? 1 : 0);
})().catch(e => { console.log('落ちた：' + e.stack); process.exit(1); });
