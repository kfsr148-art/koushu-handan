#!/usr/bin/env node
// tameshi1261.js — 紙 w1261-toreru-ka の試し（写しだけ：置き場は %TEMP% の手元の置き場 KAKARI_STORE、家は偽の二つ KAKARI_HOME。本物の列・gh は触らない）
//   使い方：node tameshi1261.js <kakari.js の道>
//   A 同時：二台（一代目 6 人・二代目 6 人＝12 人）が同時に一つの列から取る。列は 12 枠：一代目にしか無い台本の仕事 4・二代目にしか無い台本の仕事 4・
//     両方に在る台本の仕事 2・道の書かれていない仕事 1・どちらにも無い（これから作る）台本の仕事 1。二代目の半分は toru-na（回りの形）、ほかは toru。
//     これを二回。数える物：どの枠も取ったのは一人だけ・片方の台にしか無い台本の仕事は、それが在る台だけが取った・ほかは誰かが取った。
//   B 残る：一代目にしか無い台本の仕事を、二代目だけが 0 分・30 分・1 時間・2 時間に取りに来る → 四回とも取らず列に残る。2 時間の後に一代目が取る。
//   C 印：前から列に在る ichidaiDake・dai の印は見ない（両方に在る台本なら二代目も取る）。ireru の --ichidai-dake・--dai は項目に書かない。
//   D 回りの数え（yarenaiIma）：控えから 14 分は「今はやれない」、15 分で見直しに一度取りに来る。もう一台も同じ道が無いと残せば数える。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const KJ = path.resolve(process.argv[2] || path.join(__dirname, 'ato', 'kakari.js'));

if (process.argv[3] === 'hataraki') {   // 一人の働き手：列が空く（3 回続けて取れない）まで取る。取った枠を一行ずつ出す
  const K = require(KJ), st = K.dirStore(process.env.KAKARI_STORE), who = process.env.KAKARI_ME, how = process.argv[4];
  const names = fs.readdirSync(path.join(process.env.KAKARI_STORE, 'shigoto')).filter(n => /\.md$/.test(n)).sort();
  const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  let nashi = 0; const got = [];
  while (nashi < 3) {
    let any = false;
    if (how === 'toru') { const r = K.toru(st, who); if (r.waku && !r.tsuzuki) { got.push(r.waku); any = true; } }
    else for (const n of names) { const w = K.wakuOfKami(n); const r = K.toruNa(st, who, w, n); if (r.waku && !r.tsuzuki) { got.push(r.waku); any = true; } }
    nashi = any ? 0 : nashi + 1; wait(150 + Math.floor(Math.random() * 100));
  }
  console.log(JSON.stringify({ who, how, got })); process.exit(0);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tameshi1261-'));
const home = { ichidai: path.join(tmp, 'ie-ichidai'), nidaime: path.join(tmp, 'ie-nidaime') };
for (const h of Object.values(home)) fs.mkdirSync(path.join(h, '.claude'), { recursive: true });
fs.writeFileSync(path.join(home.ichidai, '.claude', 'ichi-dake.js'), '//\n');
fs.writeFileSync(path.join(home.nidaime, '.claude', 'nidaime-dake.ps1'), '#\n');
for (const h of Object.values(home)) fs.writeFileSync(path.join(h, '.claude', 'ryouhou.js'), '//\n');
let bad = 0; const say = (ok, s) => { if (!ok) bad++; console.log((ok ? '合 ' : '落 ') + s); };

// 紙の形（道の書き方を散らす：~/・~\・C:/Users/<別の名>/・%USERPROFILE%\・$HOME/）
const KAMI = {
  ichi: ['~/.claude/ichi-dake.js を直す', 'C:/Users/dareka/.claude/ichi-dake.js を読む', '`%USERPROFILE%\\.claude\\ichi-dake.js` を入れる', '$HOME/.claude/ichi-dake.js（一代目の台本）'],
  ni: ['~/.claude/nidaime-dake.ps1 を直す', 'C:\\Users\\hito2\\.claude\\nidaime-dake.ps1 の 30 行', '~\\.claude\\nidaime-dake.ps1 を読んだ', '見：~/.claude/nidaime-dake.ps1。'],
  ryou: ['~/.claude/ryouhou.js を直す', '~/.claude/ryouhou.js と ~/.claude を読む'],
  nashi: ['koushu-handan の panel-check.js を読む（家の道は無い）'],
  atarashii: ['~/.claude/atarashii.js を新しく作る'],
};
function newStore(base) {
  const st = path.join(tmp, base); fs.mkdirSync(path.join(st, 'shigoto'), { recursive: true });
  const rows = []; let w = 3000;
  for (const [k, arr] of Object.entries(KAMI)) for (const t of arr) { w++; const n = 'w' + w + '-' + k + '.md'; fs.writeFileSync(path.join(st, 'shigoto', n), '# 紙 ' + n + '\n\n- ' + t + '\n'); rows.push({ waku: String(w), kind: k, name: n }); }
  return { st, rows };
}
const env = (st, who, extra) => Object.assign({}, process.env, { KAKARI_STORE: st, KAKARI_ME: who, KAKARI_HOME: home[who], KAKARI_FREE_MB: '4000', KAKARI_SAIYUSEN_DIR: path.join(tmp, 'saiyu-' + who), KAKARI_NOW: '' }, extra || {});
for (const w of ['ichidai', 'nidaime']) fs.mkdirSync(path.join(tmp, 'saiyu-' + w), { recursive: true });
// 一手：既定は同じ process の中で kakari.js の関数を呼ぶ（この台は node を一つ起こすのに 1 秒かかり、前面の 30 秒に収まらないため）。
//   cli＝true の時だけ node kakari.js を起こす（終了の番号を見る所）。同時に取る所（A）は働き手を別の process で起こす。
const K0 = require(KJ);
function naka(st, who, args, extra) {
  const e = env(st, who, extra), keep = {};
  for (const k of Object.keys(e)) if (/^KAKARI_/.test(k)) { keep[k] = process.env[k]; process.env[k] = e[k]; }
  try {
    const S = K0.dirStore(st), a = args, arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
    if (a[0] === 'ireru') return { code: 0, j: K0.ireruKami(S, a[1], a.includes('--yuusen') ? 2 : a.includes('--saigo') ? -1 : 0, { kami: arg('--kami') }) };
    if (a[0] === 'toru') return { code: 0, j: K0.toru(S, who) };
    if (a[0] === 'toru-na') return { code: 0, j: K0.toruNa(S, who, a[1], arg('--kami')) };
    if (a[0] === 'sumi') return { code: 0, j: K0.sumi(S, who, a[1], '') };
    throw new Error('naka: ' + a[0]);
  } finally { for (const k of Object.keys(keep)) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; } }
}
const kakari = (st, who, args, extra, cli) => cli ? kakariCli(st, who, args, extra) : naka(st, who, args, extra);
const kakariCli = (st, who, args, extra) => { const r = cp.spawnSync(process.execPath, [KJ].concat(args), { env: env(st, who, extra), encoding: 'utf8', timeout: 20000 }); return { code: r.status, j: (() => { try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch (e) { return null; } })() }; };

// ---- A：12 人同時を二回 ----
function doukou(kai) {
  const { st, rows } = newStore('narabi-' + kai);
  for (const r of rows) { const o = kakari(st, 'ichidai', ['ireru', r.waku, '--yuusen']); if (!o.j || o.j.ireta !== r.waku) say(false, 'ireru ' + r.waku); }
  const ps = [];
  for (let i = 0; i < 12; i++) {
    const who = i % 2 ? 'nidaime' : 'ichidai', how = who === 'nidaime' && i % 4 === 1 ? 'toru-na' : 'toru';
    ps.push(new Promise(res => { const c = cp.spawn(process.execPath, [__filename, KJ, 'hataraki', how], { env: env(st, who, { KAKARI_SLOW_MS: '3' }) }); let o = '', e = ''; c.stdout.on('data', b => o += b); c.stderr.on('data', b => e += b); c.on('close', () => res({ o, e })); }));
  }
  return Promise.all(ps).then(outs => {
    const by = {};
    for (const { o, e } of outs) { let j; try { j = JSON.parse(o.trim()); } catch (x) { say(false, '働き手の答えが読めない：' + String(e).split('\n').filter(Boolean).slice(0, 3).join(' / ')); continue; } for (const w of j.got) (by[w] = by[w] || []).push(j.who); }
    const d = JSON.parse(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8'));
    let cnt = { hitori: 0, tadashii: 0, machigai: 0, nokori: 0 };
    for (const r of rows) {
      const g = by[r.waku] || [], x = d.items.find(y => y.waku === r.waku), tk = x.taken ? x.taken.by : null;
      if (g.length === 1 && tk === g[0]) cnt.hitori++;
      if (!g.length) cnt.nokori++;
      const want = r.kind === 'ichi' ? 'ichidai' : r.kind === 'ni' ? 'nidaime' : null;
      if (want ? tk === want : !!tk) cnt.tadashii++; else cnt.machigai++;
    }
    console.log('  ' + kai + ' 回目：枠 ' + rows.length + '・一人だけが取った ' + cnt.hitori + '・やれる台が取った ' + cnt.tadashii + '・違う台が取った／残った ' + cnt.machigai + '・誰も取らなかった ' + cnt.nokori);
    console.log('    取った台：' + rows.map(r => r.waku + '(' + r.kind + ')=' + (by[r.waku] || ['-']).join('+')).join(' '));
    say(cnt.hitori === rows.length && cnt.tadashii === rows.length, 'A' + kai + ' 12 人同時：12 枠とも一人だけが取り、片方にしか無い台本の 8 枠はそれが在る台だけが取った');
  });
}

// ---- B：取られない仕事は 30 分・1 時間・2 時間たっても残る ----
function nokoru() {
  const { st, rows } = newStore('narabi-nokoru');
  const r0 = rows.find(r => r.kind === 'ichi');
  kakari(st, 'ichidai', ['ireru', r0.waku]);   // 列にはこの一枠だけ
  const t0 = 1800000000; const seen = [];
  for (const m of [0, 30, 60, 120]) {
    const a = kakari(st, 'nidaime', ['toru'], { KAKARI_NOW: String(t0 + m * 60) }), b = kakari(st, 'nidaime', ['toru-na', r0.waku, '--kami', r0.name], { KAKARI_NOW: String(t0 + m * 60 + 1) }, m === 120);   // 2 時間の回は CLI で（終了の番号も見る）
    const d = JSON.parse(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8')), x = d.items[0];
    seen.push(m + '分：toru=' + (a.j && a.j.nashi ? 'nashi' : JSON.stringify(a.j)) + '・toru-na=' + (b.j && b.j.yarenai ? 'yarenai ' + b.j.yarenai.join(' ') : JSON.stringify(b.j)) + '・印=' + (x.taken ? x.taken.by : 'なし'));
    say(!!(a.j && a.j.nashi) && !!(b.j && b.j.yarenai) && !x.taken && !x.sumi, 'B ' + m + ' 分：二代目は取らず、列に残った（b の終了 ' + b.code + '）');
  }
  console.log('    ' + seen.join('／'));
  const c = kakari(st, 'ichidai', ['toru'], { KAKARI_NOW: String(t0 + 121 * 60) });
  say(!!(c.j && c.j.waku === r0.waku), 'B 2 時間の後：一代目（台本の在る台）が取った ' + JSON.stringify(c.j && { waku: c.j.waku }));
  const d = JSON.parse(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8'));
  say(!d.items[0].yarenai && !/ichi-dake|Users|hito2|dareka/.test(JSON.stringify(d.kiroku)), 'B 取った時に控え（yarenai）を消し、記録に道も家の名も載らない');
  say(!/dareka|hito2/.test(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8')), 'B 列の字に家の名（ユーザー名）が載らない');
}

// ---- C：台を名指しする印を見ない ----
function shirushi() {
  const { st, rows } = newStore('narabi-shirushi');
  const ry = rows.find(r => r.kind === 'ryou');
  const o = kakari(st, 'ichidai', ['ireru', ry.waku, '--ichidai-dake', '--dai', 'ichidai', '--saigo'], null, true);   // CLI で（前の口の字を渡す）
  const d0 = JSON.parse(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8'));
  say(o.code === 0 && !('ichidaiDake' in d0.items[0]) && !('dai' in d0.items[0]), 'C ireru --ichidai-dake --dai ichidai：項目に ichidaiDake・dai を書かない');
  // 前の kakari が書いた印の付いた項目（ふつうの段の ichidaiDake・最後の段の dai:ichidai）を手で置く
  d0.items = [{ waku: ry.waku, tier: 0, sys: 0, seq: 1, at: 1, taken: null, sumi: null, bubun: [], kami: [ry.name], ichidaiDake: 1 }];
  const r2 = rows.filter(r => r.kind === 'ryou')[1];
  d0.items.push({ waku: r2.waku, tier: -1, sys: 0, seq: 2, at: 1, taken: null, sumi: null, bubun: [], kami: [r2.name], ichidaiDake: 1, dai: 'ichidai' });
  fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify(d0));
  const a = kakari(st, 'nidaime', ['toru-na', ry.waku, '--kami', ry.name]);
  say(!!(a.j && a.j.waku === ry.waku), 'C 前から在る ichidaiDake の枠（両方に在る台本）を二代目が取った');
  const s = kakari(st, 'nidaime', ['sumi', ry.waku]);
  const b = kakari(st, 'nidaime', ['toru']);
  say(!!(b.j && b.j.waku === r2.waku), 'C 最後の段の dai:ichidai の枠も、ほかが済めば二代目が取った（sumi ' + s.code + '）');
  const j = kakari(st, 'nidaime', ['jun'], null, true);
  say(!!j.j && !('ichidaiDake' in j.j), 'C jun に ichidaiDake が出ない');
}

// ---- D：回りの数え（yarenaiIma）と「どちらにも無い」 ----
function kazoe() {
  const K = require(KJ), t = 1800000000;
  if (!K.yarenaiIma || !K.michiOfText) { say(false, 'D この kakari.js に yarenaiIma・michiOfText が無い'); return; }
  const x = { waku: '1', taken: null, yarenai: { nidaime: { nai: ['~/.claude/a.js'], at: t } } };
  say(K.yarenaiIma(x, 'nidaime', t + 14 * 60) === true && K.yarenaiIma(x, 'nidaime', t + 15 * 60) === false, 'D 控えから 14 分は数えない・15 分で見直しに取りに来る');
  x.yarenai.ichidai = { nai: ['~/.claude/a.js', '~/.claude/b.js'], at: t };
  say(K.yarenaiIma(x, 'nidaime', t + 60) === false, 'D もう一台も同じ道が無いと残していれば数える（これから作る物）');
  const ks = K.michiOfText('~/.claude/x.js・C:/Users/a/.claude/<名>.md・~/.claude/*.log・~/.claude/y.ps1。~\\.claude\\z.js（z）・a~/b');
  say(JSON.stringify(ks) === JSON.stringify(['~/.claude/x.js', '~/.claude/y.ps1', '~/.claude/z.js']), 'D 道の拾い方：形だけの道（<名>・*）と語の途中の ~ を拾わない ' + JSON.stringify(ks));
}

(async () => {
  console.log('kakari.js：' + path.relative(__dirname, KJ));
  await doukou(1); await doukou(2);
  nokoru(); shirushi(); kazoe();
  console.log(bad ? '落ちた ' + bad + ' 件' : '全部合格');
  console.log('写しの家と置き場（消していない）：' + path.basename(tmp));
  process.exit(bad ? 1 : 0);
})();
