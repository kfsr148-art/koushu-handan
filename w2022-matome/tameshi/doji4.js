#!/usr/bin/env node
'use strict';
// w2022-matome/tameshi/doji4.js — 紙 2022 の続き：六つの内の四つ（2016・2017・2018・2019）の 12 人同時の試しを、
//   紙 2014 の続きで通った形（写し作り・走り・数えの三手・どの手も続きから打てる）に分けて流す。12 人が同時に走る形・人数・回数は元の試しのまま。
//   node doji4.js tsukuri <紙> <回>   写し作り：os.tmpdir()/w2022-d4-<紙>-k<回> に、入れた写しの家（W2022_IE・既定 %TEMP%\w2022-ie-doji）の字で作る。
//                                     一手 20 秒で切って「続きあり」と出す（もう一度打てば続きから）。済めば tsukuri-sumi.json。
//   node doji4.js hashiri <紙> <回>   走り：12 人を同時に起こす手を一つ切り離して起こし（一度だけ・二度目は起こさない）、済みの印を 20 秒まで待つ。
//                                     12 人の走りは一手の時間に縛られない（紙 2018 の押しは 12 人で 30 秒を超えるため）。
//   node doji4.js kazoeru <紙> <回>   数え：走りの済みの印を 20 秒まで待ち、元の試しと同じ数えをし、kekka.json と ../tameshi/kekka-doji4.tsv に一行。
//   待ちは fs.watch で印の置かれるのを受けるだけ（時間で見回らない）。切れたら「まだ」と言って 3 で返る（もう一度打てば続き）。
//   本物の ~/.claude には書かない（読むのは kensan.jsonl・紙の写し・job-sync の部品だけ）。本物の GitHub・ntfy には触らない。写しは消さない。
//   同じ（済みの条件）：失われた書き込み 0・壊れた行 0・正しい書き込みが最後に通った人数 12／12。
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const IE = process.env.W2022_IE || path.join(os.tmpdir(), 'w2022-ie-doji');
const REPO = path.resolve(__dirname, '..', '..');
const HOME = os.homedir();
const N = 12;
const R = (s, k) => path.join(os.tmpdir(), 'w2022-d4-' + s + '-k' + k);
const W = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const RJ = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const WJ = (f, o) => { const t = f + '.' + process.pid + '.kaki'; W(t, JSON.stringify(o, null, 1) + '\n'); fs.renameSync(t, f); };
const pad = n => String(n).padStart(2, '0');
const hiOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const byou = t => +((Date.now() - t) / 1000).toFixed(1);
const yoke = d => { if (fs.existsSync(d)) fs.renameSync(d, d + '-yoke-' + Date.now()); };   // 書きかけは脇へ（消さない）

function waitFile(f, ms) {   // 印が置かれるのを受ける（fs.watch）・ms で切る
  return new Promise(res => {
    if (fs.existsSync(f)) return res(true);
    let w = null, done = false;
    const fin = v => { if (done) return; done = true; try { w && w.close(); } catch (e) { } clearTimeout(tm); res(v); };
    const tm = setTimeout(() => fin(fs.existsSync(f)), ms);
    try { w = fs.watch(path.dirname(f), () => { if (fs.existsSync(f)) fin(true); }); } catch (e) { }
    if (fs.existsSync(f)) fin(true);
  });
}

// ================= 紙 2016（kensan.js の記録・atari.js の数え） =================
const T16 = {
  tsukuri(root) {
    const t0 = Date.now();
    const iki = path.join(root, 'iki'), jobs = path.join(root, 'nidaime-jobs');
    fs.mkdirSync(iki, { recursive: true }); fs.mkdirSync(jobs, { recursive: true });
    for (const f of ['kensan.js', 'atari.js']) fs.copyFileSync(path.join(IE, f), path.join(root, f));
    const atari = require(path.join(root, 'atari.js'));
    const kino = hiOf(new Date(Date.now() - 864e5)), kyou = hiOf(new Date());
    const moto = atari.yomu(path.join(HOME, '.claude', 'iki', 'kensan.jsonl')).rows;
    const names = [...new Set(moto.map(r => r.na))];
    for (const n of names) {
      const b = n.replace(/\.md$/, ''); fs.mkdirSync(path.join(jobs, b), { recursive: true });
      try { fs.copyFileSync(path.join(HOME, '.claude', 'nidaime-jobs', b, 'prompt.txt'), path.join(jobs, b, 'prompt.txt')); } catch (e) { }
    }
    fs.writeFileSync(path.join(iki, 'kensan.jsonl'), moto.map(r => JSON.stringify(Object.assign({}, r, { hi: kino }))).join('\n') + '\n');
    const kinoKazu = atari.kazoe({ kiroku: iki, jobs }).hi[kino];
    fs.writeFileSync(path.join(root, 'yoi.js'), 'module.exports = 1;\n');
    fs.writeFileSync(path.join(root, 'warui.js'), 'module.exports = (;\n');
    const KAERI = [
      ['合う', '確かめ：node --check ' + path.join(root, 'yoi.js') + '\n出るはず：通る\n'],
      ['合わない', '確かめ：node --check ' + path.join(root, 'warui.js') + '\n出るはず：通る\n'],
      ['形が無い', '確かめの行が無い返り\n'],
    ];
    KAERI.forEach(([, t], i) => fs.writeFileSync(path.join(root, 'kaeri-' + i + '.txt'), t));
    return { iki, jobs, kino, kyou, names, hajime: moto.length, kinoKazu, KAERI: KAERI.map(x => x[0]), N_KAI: 5, byou: byou(t0) };
  },
  plan(st, i, j) { return { k: (i + j) % 3, na: st.names[(i * st.N_KAI + j) % st.names.length] }; },
  async hashiri(root, st) {
    const atari = require(path.join(root, 'atari.js'));
    const opt = { kiroku: st.iki, jobs: st.jobs };
    const hito = [];
    const kodomo = [];
    for (let i = 0; i < N; i++) {
      const h = { i, kiroku: [], kekka: [] }; hito.push(h);
      kodomo.push(new Promise(res => {
        let j = 0;
        const tsugi = () => {
          if (j >= st.N_KAI) return res();
          const p = T16.plan(st, i, j++);
          const ch = cp.spawn(process.execPath, [path.join(root, 'kensan.js'), path.join(root, 'kaeri-' + p.k + '.txt'), '--dir', root, '--json', '--kiroku', st.iki, '--na', p.na], { cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
          let o = ''; ch.stdout.on('data', d => { o += d; });
          ch.on('close', () => { let x = {}; try { x = JSON.parse(o); } catch (e) { } h.kiroku.push(x.kiroku || 'nashi'); h.kekka.push(x.kekka || 'nashi'); tsugi(); });
          ch.on('error', () => { h.kiroku.push('okosenai'); tsugi(); });
        };
        tsugi();
      }));
    }
    let owari = false, kai_kazu = 0, kowareta = 0, chigai = 0, mae = 0;
    const t0 = Date.now();
    const miru = () => {
      const k = atari.kazoe(opt); kai_kazu++;
      kowareta += k.kowareta;
      let s = 0; for (const b of Object.values(k.zen)) s += b.kei;
      if (s !== k.gyou || k.gyou < mae) chigai++;
      mae = k.gyou;
    };
    const loop = (async () => { while (!owari) { miru(); await new Promise(r => setTimeout(r, 15)); } })();
    await Promise.all(kodomo); owari = true; await loop; miru();
    return { kazoeta: kai_kazu, kowareta, kazoe_chigai: chigai, hito, byou: byou(t0) };
  },
  kazoeru(root, st, h) {
    const atari = require(path.join(root, 'atari.js'));
    const k = atari.kazoe({ kiroku: st.iki, jobs: st.jobs });
    const want = {};
    for (let i = 0; i < N; i++) for (let j = 0; j < st.N_KAI; j++) {
      const p = T16.plan(st, i, j); const s = atari.shuOf(atari.kamiOf(st.jobs, p.na)); const kk = st.KAERI[p.k];
      want[s + '/' + kk] = (want[s + '/' + kk] || 0) + 1;
    }
    const got = {};
    for (const [s, hh] of Object.entries(k.hi[st.kyou] || {})) for (const kk of atari.KEKKA) if (hh[kk]) got[s + '/' + kk] = hh[kk];
    const awanai = Object.keys(Object.assign({}, want, got)).filter(x => want[x] !== got[x]);
    const hyou = fs.readFileSync(path.join(st.iki, 'atari-hi.tsv'), 'utf8').trim().split(/\r?\n/).slice(1);
    const kinoGyou = hyou.filter(l => l.startsWith(st.kino + '\t'));
    const shus = kinoGyou.map(l => l.split('\t')[1]);
    const dabur = shus.length - new Set(shus).size;
    const kk = st.kinoKazu || {};
    const hyouZure = kinoGyou.filter(l => { const c = l.split('\t'); const b = kk[c[1]]; return !b || +c[2] !== b['合う'] || +c[3] !== b['合わない'] || +c[4] !== b['形が無い'] || +c[6] !== b.kei; }).length
      + Object.keys(kk).filter(s => !shus.includes(s)).length;
    const kyouGyou = hyou.filter(l => l.startsWith(st.kyou + '\t')).length;
    const fueta = k.gyou - st.hajime, nozomi = N * st.N_KAI;
    const tootta = h.hito.filter(x => x.kiroku.length === st.N_KAI && x.kiroku[st.N_KAI - 1] === 'ok').length;
    const ok = fueta === nozomi && !h.kowareta && !h.kazoe_chigai && !awanai.length && !dabur && !hyouZure && !kyouGyou && kinoGyou.length > 0;
    return {
      ok, ushinatta: nozomi - fueta, kowareta: h.kowareta + (k.kowareta || 0), tootta,
      shousai: { hajime: st.hajime, owari: k.gyou, fueta, nozomi, kazoeta: h.kazoeta, kazoe_chigai: h.kazoe_chigai, shu_kekka_zure: awanai.length, hyou_kino_gyou: kinoGyou.length, hyou_daburi: dabur, hyou_zure: hyouZure, hyou_kyou_gyou: kyouGyou, kiroku_ok: h.hito.reduce((s, x) => s + x.kiroku.filter(y => y === 'ok').length, 0), hashiri_byou: h.byou },
    };
  },
};

// ================= 紙 2017（kensan.js の版の欄・12 の写し） =================
const ENV17 = Object.assign({}, process.env, { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_TERMINAL_PROMPT: '0' });
function git17(dir, ...args) {
  const r = cp.spawnSync('git', args, { cwd: dir, encoding: 'utf8', env: ENV17, windowsHide: true });
  if (r.status !== 0) throw new Error('git ' + args.join(' ') + ' in ' + dir + ': ' + r.stderr);
  return (r.stdout || '').trim();
}
const T17 = {
  tsukuri(root, kai, t0) {
    const sf = path.join(root, 'tsukuri-naka.json');
    const st = RJ(sf, null) || { want: {}, jobs: [] };
    const oki = root, bare = path.join(oki, 'moto.git'), base = path.join(oki, 'base');
    if (!st.c2b) {
      yoke(bare); yoke(base);
      git17(oki, 'init', '-q', '--bare', '-b', 'main', bare);
      git17(oki, 'init', '-q', '-b', 'main', base); git17(base, 'config', 'core.autocrlf', 'false');
      W(path.join(base, 'a.txt'), 'ichi\n'); git17(base, 'add', '.'); git17(base, 'commit', '-q', '-m', 'c1');
      const c1 = git17(base, 'rev-parse', 'HEAD');
      W(path.join(base, 'a.txt'), 'ichi\nni\n'); git17(base, 'commit', '-q', '-am', 'c2');
      const c2 = git17(base, 'rev-parse', 'HEAD'); git17(base, 'tag', 'kae', c2);
      git17(base, 'reset', '-q', '--soft', c1); git17(base, 'commit', '-q', '-m', 'c2-kaeta');
      const c2b = git17(base, 'rev-parse', 'HEAD');
      git17(base, 'remote', 'add', 'origin', bare); git17(base, 'push', '-q', 'origin', 'main');
      Object.assign(st, { c1, c2, c2b }); WJ(sf, st);
      fs.copyFileSync(path.join(IE, 'kensan.js'), path.join(root, 'kensan.js'));
      const mae = fs.readdirSync(path.join(IE, 'rokutsu', 'mae')).find(n => n.startsWith('kensan.js.'));
      fs.copyFileSync(path.join(IE, 'rokutsu', 'mae', mae), path.join(root, 'kensan.moto.js'));   // 元＝入れる前の本物の字の控え
    }
    for (let i = st.jobs.length; i < N; i++) {
      if (Date.now() - t0 > 20000) { WJ(sf, st); return { tsuzuki: st.jobs.length + '／' + N + ' の写し' }; }
      const d = path.join(oki, 'w' + kai + '-' + i);
      yoke(d);
      git17(oki, 'clone', '-q', '-c', 'core.autocrlf=false', bare, d);
      const kind = i % 4;
      let cmd = 'git grep -c ni HEAD -- a.txt', deru = 'a.txt';
      if (kind === 1) { W(path.join(d, 'a.txt'), 'ichi\nni\nkaki\n'); W(path.join(d, 'atarashii.txt'), 'x\n'); }
      if (kind === 2) { W(path.join(d, 'b.txt'), 'b\n'); git17(d, 'add', '.'); git17(d, 'commit', '-q', '-m', 'oshite-inai'); }
      if (kind === 3) { git17(d, 'fetch', '-q', base, 'refs/tags/kae'); cmd = 'git show ' + st.c2.slice(0, 9) + ':a.txt'; deru = 'ni'; }
      const head = git17(d, 'rev-parse', 'HEAD'), om = git17(d, 'rev-parse', 'refs/remotes/origin/main');
      const mae = kind === 2 ? ['head-nashi:' + head.slice(0, 9)] : kind === 3 ? ['mei-nashi:' + st.c2.slice(0, 9)] : [];
      const na = 'kai' + kai + '-' + i + '.md';
      st.want[na] = { head, om, kaki: kind === 1 ? 2 : 0, mae };
      const af = path.join(oki, 'kaeri-' + kai + '-' + i + '.txt');
      W(af, '返り ' + i + '\n確かめ：' + cmd + '\n出るはず：' + deru + '\nMARK: OWARI\n');
      st.jobs.push({ d, af, na });
      WJ(sf, st);
    }
    const ki = path.join(oki, 'iki'); fs.mkdirSync(ki, { recursive: true });
    const jl = path.join(ki, 'kensan.jsonl');
    if (!fs.existsSync(jl)) { const m = path.join(REPO, 'w2017-shirushi', 'tameshi', 'mae-kensan-1231.jsonl'); fs.writeFileSync(jl, fs.existsSync(m) ? fs.readFileSync(m) : ''); }
    st.jl = jl; st.ki = ki; st.mae0 = fs.readFileSync(jl, 'utf8').split('\n').filter(s => s.trim()).length;
    return st;
  },
  async hashiri(root, st) {
    const t0 = Date.now();
    const outs = await Promise.all(st.jobs.map(j => new Promise(res => {
      const p = cp.spawn(process.execPath, [path.join(root, 'kensan.js'), j.af, '--dir', j.d, '--json', '--kiroku', st.ki, '--na', j.na], { windowsHide: true });
      let o = ''; p.stdout.on('data', x => o += x); p.on('close', code => res({ na: j.na, code, o }));
    })));
    return { outs, byou_ms: Date.now() - t0 };
  },
  kazoeru(root, st, h) {
    const KJ = path.join(root, 'kensan.js'), MOTO = path.join(root, 'kensan.moto.js');
    const lines = fs.readFileSync(st.jl, 'utf8').split('\n').filter(s => s.trim());
    let mazari = 0; const rows = [];
    for (const l of lines) { try { rows.push(JSON.parse(l)); } catch (e) { mazari++; } }
    const mine = rows.filter(r => st.want[r.na]);
    const ushina = N - new Set(mine.map(r => r.na)).size + (mine.length > N ? mine.length - N : 0);
    let chigau = 0; const why = [], yoi = new Set();
    for (const r of mine) {
      const w = st.want[r.na];
      const ok = r.head === w.head && r.om === w.om && r.kaki === w.kaki && JSON.stringify(r.mae || []) === JSON.stringify(w.mae);
      if (!ok) { chigau++; why.push(r.na + ' ' + JSON.stringify({ r: [r.head, r.om, r.kaki, r.mae], w })); } else yoi.add(r.na);
    }
    let hantei = 0;
    for (const o of h.outs) {
      const j = st.jobs.find(x => x.na === o.na);
      const m = cp.spawnSync(process.execPath, [MOTO, j.af, '--dir', j.d, '--json'], { encoding: 'utf8', windowsHide: true });
      let k1 = '', k0 = ''; try { k1 = JSON.parse(o.o).kekka; k0 = JSON.parse(m.stdout).kekka; } catch (e) { }
      if (!k1 || k1 !== k0) { hantei++; why.push('hantei ' + o.na + ' ' + k1 + '/' + k0); yoi.delete(o.na); }
    }
    const K1 = require(KJ), K0 = require(MOTO);
    const kazu = JSON.stringify(K1.kazoe(st.jl)) === JSON.stringify(K0.kazoe(st.jl)) ? 0 : 1;
    const hi = RJ(path.join(st.ki, 'kensan-hi.json'), null);
    const hiOk = hi && hi.gyou === lines.length - mazari ? 0 : 1;
    const ok = !(ushina || mazari || chigau || hantei || kazu || hiOk);
    return {
      ok, ushinatta: ushina, kowareta: mazari, tootta: yoi.size,
      shousai: { mae_no_gyou: st.mae0, ato_no_gyou: lines.length, chigau_bangou: chigau, hantei_chigai: hantei, kazoe_chigai: kazu, hi_json_zure: hiOk, kekka_kazu: h.outs.map(x => x.code).join(''), hashiri_ms: h.byou_ms, why },
    };
  },
};

// ================= 紙 2018（push-mine.ps1 の押す前の読み） =================
function git18(cwd, args, ok) {
  const r = cp.spawnSync('git', ['-C', cwd].concat(args), { encoding: 'utf8', windowsHide: true, timeout: 20000 });
  if (!ok && r.status !== 0) throw new Error('git ' + args.join(' ') + ' → ' + r.status + ' ' + (r.stderr || ''));
  return r;
}
const lines18 = n => { const a = []; for (let i = 1; i <= n; i++) a.push('gyou ' + i); return a; };
function plan18(kai, k) {   // 元の onaji.js と同じ割り振り（1 回目と 2 回目）
  const p = { kyou: [], futatsu: [] };
  if (kai === '1') p.kyou.push(k <= 6 ? k * 10 : 115);
  else { p.kyou.push(k % 2 ? k * 8 : 60); if (k === 3 || k === 4) p.futatsu.push(5); }
  return p;
}
const T18 = {
  tsukuri(root, kai, t0) {
    const mf = path.join(root, 'hito.json');
    let meta = RJ(mf, null);
    const kura = path.join(root, 'koushu-handan');
    if (!meta) {
      const stamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
      const origin = path.join(root, 'origin.git'), tools = path.join(root, 'tools');
      yoke(origin); yoke(kura); yoke(tools);
      fs.mkdirSync(tools, { recursive: true });
      git18(root, ['init', '-q', '--bare', '-b', 'main', origin]);
      git18(root, ['init', '-q', '-b', 'main', kura]);
      for (const [k, v] of [['user.name', 'onaji'], ['user.email', 'onaji@example.invalid'], ['core.autocrlf', 'false'], ['commit.gpgsign', 'false']]) git18(kura, ['config', k, v]);
      fs.writeFileSync(path.join(kura, 'kyou.txt'), lines18(120).join('\n') + '\n');
      fs.writeFileSync(path.join(kura, 'futatsu.txt'), lines18(10).join('\n') + '\n');
      git18(kura, ['add', 'kyou.txt', 'futatsu.txt']); git18(kura, ['commit', '-q', '-m', 'hajime']);
      git18(kura, ['remote', 'add', 'origin', origin.replace(/\\/g, '/')]);
      git18(kura, ['push', '-q', 'origin', 'main']); git18(kura, ['fetch', '-q', 'origin']);
      const src = fs.readFileSync(path.join(IE, 'push-mine.ps1'), 'utf8');   // 入れた写しの家の字
      const lockName = 'Local\\W2022D4Onaji-' + kai + '-' + stamp;
      const replaced = src.replace("'Local\\ClaudeGitPushGate'", () => "'" + lockName + "'");
      if (replaced === src) throw new Error('錠の名が見つからない');
      fs.writeFileSync(path.join(tools, 'push-mine.ps1'), replaced);
      fs.writeFileSync(path.join(tools, 'git-heavy.sh'),
        '#!/bin/bash\nREPO=.\nwhile [ $# -gt 0 ]; do case "$1" in --repo) REPO="$2"; shift 2;; --) shift; break;; *) break;; esac; done\nexport GIT_ASK_YESNO=false\ngit -C "$REPO" "$@"\n');
      meta = { kai, stamp, t0, hito: [] }; WJ(mf, meta);
    }
    for (let k = meta.hito.length + 1; k <= N; k++) {
      if (Date.now() - t0 > 20000) { WJ(mf, meta); return { tsuzuki: meta.hito.length + '／' + N + ' 人' }; }
      const wt = path.join(root, 'wt' + k);
      if (fs.existsSync(wt)) { yoke(wt); git18(kura, ['worktree', 'prune'], true); git18(kura, ['branch', '-m', 'nidaime/w' + k, 'nidaime/w' + k + '-yoke-' + Date.now()], true); }
      git18(kura, ['worktree', 'add', '-q', '-b', 'nidaime/w' + k, wt, 'origin/main']);
      const p = plan18(kai, k), mark = 'w' + k + '-' + meta.stamp;
      const files = [];
      for (const [f, gs] of [['kyou.txt', p.kyou], ['futatsu.txt', p.futatsu]]) {
        if (!gs.length) continue;
        const a = fs.readFileSync(path.join(wt, f), 'utf8').split('\n');
        for (const g of gs) a[g - 1] = 'gyou ' + g + ' ' + mark;
        fs.writeFileSync(path.join(wt, f), a.join('\n')); files.push(f);
      }
      W(path.join(wt, 'hito', 'w' + k + '.txt'), mark + '\n'); files.push('hito/w' + k + '.txt');
      git18(wt, ['add'].concat(files));
      git18(wt, ['commit', '-q', '-m', 'w' + k + ' ' + mark]);
      meta.hito.push({ k, wt, mark, files, commit: git18(wt, ['rev-parse', 'HEAD']).stdout.trim() });
      WJ(mf, meta);
    }
    meta.tPrep = Date.now(); WJ(mf, meta);
    return meta;
  },
  hashiri(root, st) {   // 元の osu と同じ：12 人の push-mine.ps1 を同時に・一人 40 秒で切る
    const ps = path.join(root, 'tools', 'push-mine.ps1');
    const t1 = Date.now();
    return Promise.all(st.hito.map(h => new Promise(res => {
      const cmd = "[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false); & '" + ps + "' -Repo '" + h.wt + "' -RetryWaitSec 1 -WaitSec 120; exit $LASTEXITCODE";
      const s = Date.now();
      const c = cp.spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', cmd], { windowsHide: true });
      let out = '';
      c.stdout.on('data', d => { out += d.toString('utf8'); }); c.stderr.on('data', d => { out += d.toString('utf8'); });
      const kill = setTimeout(() => { try { c.kill(); } catch (e) { } }, 40000);
      c.on('close', code => {
        clearTimeout(kill);
        fs.writeFileSync(path.join(root, 'out' + h.k + '.txt'), out);
        fs.writeFileSync(path.join(root, 'code' + h.k + '.txt'), String(code) + ' ' + ((Date.now() - s) / 1000).toFixed(1) + ' ' + Date.now());
        res();
      });
    }))).then(() => ({ t1, oshi_byou: byou(t1) }));
  },
  kazoeru(root, st, hs) {   // 元の kazoe と同じ数え
    const hito = st.hito, kura = path.join(root, 'koushu-handan');
    git18(kura, ['fetch', '-q', 'origin']);
    const tally = { minogashi: 0, iisugi: 0, ushinai: 0, kawatta: 0, yonda: 0, yomiSec: [], codes: {} };
    const per = []; let tootta = 0;
    for (const h of hito) {
      const out = fs.readFileSync(path.join(root, 'out' + h.k + '.txt'), 'utf8');
      const [code, sec] = fs.readFileSync(path.join(root, 'code' + h.k + '.txt'), 'utf8').trim().split(' ');
      const ol = out.split(/\r?\n/);
      const yomi = ol.filter(l => l.startsWith('押す前の読み（紙 2018）'));
      tally.yomiSec.push(...yomi.map(l => (l.match(/([0-9.]+) 秒/) || [])[1]).filter(Boolean).map(Number));
      const said = new Set(ol.filter(l => l.startsWith('  ぶつかり：')).map(l => l.slice('  ぶつかり：'.length).trim()));
      const real = new Set(ol.map(l => (l.match(/CONFLICT \([^)]*\): Merge conflict in (.+)$/) || [])[1]).filter(Boolean).map(s => s.trim()));
      if (yomi.length) tally.yonda++;
      let mino = 0, ii = 0;
      for (const f of real) if (!said.has(f)) mino++;
      for (const f of said) if (!real.has(f)) ii++;
      if (code === '8' && real.size === 0 && said.size === 0) mino++;
      tally.minogashi += mino; tally.iisugi += ii;
      tally.codes[code] = (tally.codes[code] || 0) + 1;
      const allInMain = h.files.every(f => git18(kura, ['show', 'origin/main:' + f], true).stdout.includes(h.mark));
      const br = git18(kura, ['rev-parse', 'nidaime/w' + h.k]).stdout.trim();
      const stt = git18(h.wt, ['status', '--porcelain']).stdout.trim();
      const head = git18(h.wt, ['symbolic-ref', '-q', 'HEAD'], true).stdout.trim();
      let nokori = null;
      if (code === '0') nokori = allInMain ? 'main' : null;
      else nokori = (br === h.commit && stt === '' && head === 'refs/heads/nidaime/w' + h.k) ? 'eda' : null;
      if (!nokori) tally.ushinai++;
      if (head !== 'refs/heads/nidaime/w' + h.k || stt !== '') tally.kawatta++;
      if (nokori && (code === '0' || code === '8')) tootta++;
      per.push(['w' + h.k, 'code=' + code, 'yomi=' + yomi.length, 'itta=' + ([...said].join(',') || '-'), 'butsukatta=' + ([...real].join(',') || '-'), 'minogashi=' + mino, 'iisugi=' + ii, 'nokori=' + nokori, sec + 's'].join(' '));
    }
    const mainCommits = Number(git18(kura, ['rev-list', '--count', 'origin/main']).stdout.trim());
    const oshita = tally.codes['0'] || 0;
    const ok = tally.ushinai === 0 && tally.minogashi === 0 && tally.iisugi === 0 && tally.kawatta === 0 && Object.keys(tally.codes).every(c => c === '0' || c === '8') && mainCommits === 1 + oshita;
    return {
      ok, ushinatta: tally.ushinai, kowareta: tally.kawatta, tootta,
      shousai: { codes: tally.codes, yonda: tally.yonda, minogashi: tally.minogashi, iisugi: tally.iisugi, mainCommits, yomiSecMax: tally.yomiSec.length ? Math.max(...tally.yomiSec) : null, yomiSecAvg: tally.yomiSec.length ? +(tally.yomiSec.reduce((a, b) => a + b, 0) / tally.yomiSec.length).toFixed(3) : null, junbiSec: (st.tPrep - st.t0) / 1000, oshiSec: hs.oshi_byou, hito: per },
    };
  },
};

// ================= 紙 2019（job-sync.js の --ban） =================
const T19 = {
  dougu(root) { return require(path.join(root, 'tameshi', 'dougu.js')); },
  tsukuri(root) {
    const t0 = Date.now();
    // dougu.js を写しの中へ置く（JS_REPO が写しの中を指す・倉の作業場を指さない）
    W(path.join(root, 'tameshi', 'dougu.js'), fs.readFileSync(path.join(REPO, 'w2019-furui', 'tameshi', 'dougu.js'), 'utf8'));
    const D = T19.dougu(root);
    const d = D.oki(path.join(IE, 'job-sync.js'), 'd4-' + path.basename(root));
    const s = D.js(d, ['frame-in', '2026-12-31 09:00:00', '枠 8000 試しの始め', '--steps', 'a|b', '--mikomi', '5']);
    if (s.code !== 0) throw new Error('始めの frame-in が通らない ' + s.code + ' ' + s.out.slice(0, 200));
    return { d, byou: byou(t0) };
  },
  async hashiri(root, st, kai) {   // 元の doji.js と同じ（二代目 12 人・ichi 0）
    const D = T19.dougu(root), d = st.d, KAI = Number(kai), NI = N, ICHI = 0;
    const T0 = Date.now();
    const hito = [];
    for (let i = 0; i < NI + ICHI; i++) {
      const ni = i < NI, no = 8100 + KAI * 100 + i;
      const at = '2026-12-31 10:' + String(Math.floor(i / 2)).padStart(2, '0') + ':00';
      hito.push({ i, ni, no, at, head: '枠 ' + no + ' ' + (ni ? '二代目' : '一代目') + '試し' });
    }
    const res = await Promise.all(hito.map(async h => {
      const r = { no: h.no, ni: h.ni, tooshita: false, kotowari: 0, machigai: 0, kai: 0, sonota: [] };
      const args = ['frame-in', h.at, h.head, '--steps', 'x' + h.no + '|y' + h.no, '--mikomi', '5'];
      for (let t = 0; t < 30 && !r.tooshita; t++) {
        r.kai++;
        let L0, v;
        for (let k = 0; k < 20; k++) {
          L0 = D.logN(d); const b = await D.jsA(d, ['ban']); const L1 = D.logN(d);
          if (b.code !== 0) { r.sonota.push('ban:' + b.code); continue; }
          v = b.out.trim(); if (L0 === L1) { break; }
        }
        const x = await D.jsA(d, args.concat(['--ban', v]));
        if (x.code === 0) { r.tooshita = true; }
        else if (x.code === 12) { r.kotowari++; if (D.logN(d) === L0) { r.machigai++; } }
        else if (x.code !== 5) { r.sonota.push(x.code + ':' + x.out.slice(0, 80)); break; }
      }
      return r;
    }));
    return { res, byou: byou(T0) };
  },
  kazoeru(root, st, h) {
    const D = T19.dougu(root), d = st.d, res = h.res;
    const steps = D.rd(d + '/root/job-steps.txt'), stack = D.rd(d + '/root/job-stack.json');
    const nokori = n => steps.indexOf('枠 ' + n + ' ') >= 0 || stack.indexOf('枠 ' + n + ' ') >= 0;
    const kieta = res.filter(r => r.tooshita && !nokori(r.no)).map(r => r.no);
    const fl = D.rd(d + '/root/furui-kaki.jsonl').split('\n').filter(Boolean);
    let kowareta = 0; const furui = [];
    for (const l of fl) { try { furui.push(JSON.parse(l)); } catch (e) { kowareta++; } }
    const tooshita = res.filter(r => r.tooshita).length;
    const machigai = res.reduce((s, r) => s + r.machigai, 0);
    const fiGyou = D.logN(d);
    const tootta = res.filter(r => r.tooshita && nokori(r.no)).length;
    const ok = tooshita === N && kieta.length === 0 && machigai === 0 && kowareta === 0 && fiGyou === 1 + N && !res.some(r => r.sonota.length);
    return {
      ok, ushinatta: kieta.length, kowareta, tootta,
      shousai: { tooshita, tooranai: res.filter(r => !r.tooshita).map(r => r.no), kotowatta: res.reduce((s, r) => s + r.kotowari, 0), tadashii_wo_kotowatta: machigai, furui_kaki_kotowatta: furui.filter(x => x.kekka === '断った').length, furui_kaki_tooshita: furui.filter(x => x.kekka === '通した').length, frame_in_gyou: fiGyou, sonota: res.filter(r => r.sonota.length).map(r => r.no + ' ' + r.sonota.join(' / ')), hito: res.map(r => r.no + ' 通=' + r.tooshita + ' 回=' + r.kai + ' 断=' + r.kotowari), hashiri_byou: h.byou, okiba: d },
    };
  },
};

const SHIKEN = { '2016': T16, '2017': T17, '2018': T18, '2019': T19 };

async function main() {
  const [te, s, kai] = process.argv.slice(2);
  const T = SHIKEN[s];
  if (!T || !/^[0-9]+$/.test(kai || '')) { console.log('使い方：node doji4.js tsukuri|hashiri|kazoeru <2016|2017|2018|2019> <回>'); return 2; }
  const root = R(s, kai), sumiT = path.join(root, 'tsukuri-sumi.json'), sumiH = path.join(root, 'hashiri-sumi.json'), okoshita = path.join(root, 'hashiri-okoshita.json');
  if (te === 'tsukuri') {
    if (fs.existsSync(sumiT)) { console.log('写し作り済み（前に済んだ）：' + root); return 0; }
    fs.mkdirSync(root, { recursive: true });
    const t0 = Date.now();
    const st = T.tsukuri(root, kai, t0);
    if (st.tsuzuki) { console.log('続きあり：' + st.tsuzuki + '（' + byou(t0) + ' 秒）。もう一度 tsukuri ' + s + ' ' + kai + ' を打つ'); return 3; }
    st.ie = IE; WJ(sumiT, st);
    console.log('写し作り済み：' + root + '（' + byou(t0) + ' 秒）');
    return 0;
  }
  if (te === '_hashiri') {   // 切り離された子：12 人を同時に走らせ、済んだら印を置く
    const st = RJ(sumiT, null);
    const h = await T.hashiri(root, st, kai);
    h.owari = new Date().toISOString(); WJ(sumiH, h);
    return 0;
  }
  if (!fs.existsSync(sumiT)) { console.log('写し作りがまだ：node doji4.js tsukuri ' + s + ' ' + kai); return 3; }
  if (te === 'hashiri') {
    if (!fs.existsSync(okoshita)) {
      const fd = fs.openSync(path.join(root, 'hashiri.log'), 'a');
      const ch = cp.spawn(process.execPath, [__filename, '_hashiri', s, kai], { detached: true, stdio: ['ignore', fd, fd], windowsHide: true });
      ch.unref(); fs.closeSync(fd);
      WJ(okoshita, { pid: ch.pid, toki: new Date().toISOString() });
      console.log('12 人の走りを起こした（pid ' + ch.pid + '）：' + root);
    } else console.log('走りは前に起こした（' + RJ(okoshita, {}).toki + '・二度は起こさない）');
    if (await waitFile(sumiH, 20000)) { console.log('走り済み。次は kazoeru ' + s + ' ' + kai); return 0; }
    console.log('まだ走っている（20 秒で返った）。次は kazoeru ' + s + ' ' + kai + '（済みの印を待つ）'); return 3;
  }
  if (te === 'kazoeru') {
    if (!fs.existsSync(okoshita)) { console.log('走りがまだ：node doji4.js hashiri ' + s + ' ' + kai); return 3; }
    if (!(await waitFile(sumiH, 20000))) { console.log('まだ走っている（20 秒で返った）。もう一度 kazoeru ' + s + ' ' + kai + ' を打つ・log：' + path.join(root, 'hashiri.log')); return 3; }
    const st = RJ(sumiT, null), h = RJ(sumiH, null);
    const k = T.kazoeru(root, st, h);
    const gou = k.ok && k.ushinatta === 0 && k.kowareta === 0 && k.tootta === N;
    const kekka = Object.assign({ shiken: s, kai, gou, nin: N, utsushi: root, ie: st.ie, toki: new Date().toISOString() }, k);
    WJ(path.join(root, 'kekka.json'), kekka);
    fs.appendFileSync(path.join(__dirname, 'kekka-doji4.tsv'), [kekka.toki, s, kai, gou ? '合格' : '不合格', '失われた ' + k.ushinatta, '壊れた ' + k.kowareta, '通った ' + k.tootta + '／' + N, JSON.stringify(k.shousai)].join('\t') + '\n');
    console.log(JSON.stringify(kekka, null, 1));
    console.log((gou ? '合格' : '不合格') + '：紙 ' + s + ' 回 ' + kai + '・失われた書き込み ' + k.ushinatta + '・壊れた行 ' + k.kowareta + '・正しい書き込みが最後に通った人数 ' + k.tootta + '／' + N);
    return gou ? 0 : 1;
  }
  console.log('使い方：node doji4.js tsukuri|hashiri|kazoeru <紙> <回>'); return 2;
}
main().then(c => process.exit(c), e => { console.error(e && e.stack || e); process.exit(9); });
