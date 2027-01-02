// 枠 1322 分け 2：二代目の今の ~/.claude/push-mine.ps1（字のまま写した tameshi/w1322/nidaime-push-mine.ps1）を、雲の windows の走り手で測る台。
//   元は kumo1318.js（数え方は同じ）。足したのは --kata だけ：
//     clone … 置き場の名が koushu-handan の普通の写し（kumo1318 と同じ形）
//     wt    … 二代目の本当の形：一つの koushu-handan の写しに紙ごとの作業場（git worktree・枝 nidaime/w-<人>）を作り、作業場から押す
//             （push-mine の「作業場から押す」道＝fetch → 取り込み → push origin HEAD:main）。12 人同時は 12 の作業場が一つの倉を分ける
//   --ban は数の列の名（ato＝今の字・naoshi＝直した字）。
//   以下は kumo1318.js の字のまま：
//   元は tameshi1314.js（bare の写しの倉へ本当に押す形）と nise1314.js（常駐の書き換え・押しの最中の先越し）。
//   押しの送り先は走り手の中の bare の写しの倉 origin.git だけ。本物の倉・本物の列・ntfy・koushu-state には押さない。秘密は使わない。
//   push-mine.ps1 が $PSScriptRoot から呼ぶ物は、環境の変数で道を受けた作り値を写しの tool/ に置く：
//     W1318_KAKARI … kakari.js の作り値（nise1318-kakari.js）  W1318_HEAVY … git-heavy.sh の作り値（nise1318-heavy.sh）
//     role.ps1・secret-gate.js・ntfy-say.ps1 は置かない（その道は飛ばされる＝一代目の形）。handle64 は作り値の git-heavy.sh が呼ばない。
//   写しの push-mine.ps1 は字を一字も変えない（BOM が無い時だけ頭に BOM を付ける＝PowerShell 5.1 が UTF-8 で読むため）。
//   使い方：
//     node kumo1318.js mawari3 --ban mae|ato --ps1 <push-mine.ps1> --root <置き場> --out <json>   … 3 回り・本物の待ち（-RetryWaitSec 30）
//     node kumo1318.js haya    --ban mae|ato --ps1 <…> --root <…> --out <json>                     … 早回し 12 回り（一回り＝10 分・-RetryWaitSec 0）。3・6・12 回りで数える＝30 分・1 時間・2 時間
//     node kumo1318.js doji    --ban mae|ato --ps1 <…> --root <…> --out <json>                     … 12 人同時を二回（12 の写しが一度に push-mine を起こす）
//     node kumo1318.js matome  --dir <json の置き場> --md <reports/…md>                                … mae と ato を並べた表
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');

const argv = process.argv.slice(2), cmd = argv[0];
const opt = k => { const i = argv.indexOf('--' + k); return i > 0 ? argv[i + 1] : undefined; };
const sh = (args, cwd, to) => { const r = cp.spawnSync('git', args, { cwd, encoding: 'utf8', timeout: to || 60000, windowsHide: true }); if (r.status !== 0) throw new Error('git ' + args.join(' ') + '\n' + (r.stderr || r.error)); return (r.stdout || '').trim(); };
const shQ = (args, cwd) => { const r = cp.spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 60000, windowsHide: true }); return { code: r.status, out: (r.stdout || '').trim() }; };
const KATA = opt('kata') || 'clone';
const KAKI_MS = Number(process.env.TAMESHI_KAKI_MS) || 2500;   // 常駐の代わりの書き換え（nise1314・tameshi1314 と同じ 2.5 秒）

function Dai(root) {
  const P = n => path.join(root, n);
  const o = { root, P, origin: P('origin.git'), hoka: P('hoka'), hoka2: P('hoka2'), tool: P('tool'), store: P('store'), narabi: P('store/narabi/narabi.json'), hokaN: 0 };
  o.kh = me => P('dai-' + me + '/koushu-handan');   // push-mine は置き場の名が koushu-handan の時だけ取り込み直しをする
  if (KATA === 'wt') { o.common = P('dai/koushu-handan'); o.kh = me => P('dai/wt/' + me); }   // 二代目の形：倉は一つ・作業場は人ごと
  return o;
}
const gitPath = (kh, n) => { const r = shQ(['rev-parse', '--path-format=absolute', '--git-path', n], kh); return r.code === 0 ? r.out : path.join(kh, '.git', n); };
const rebaseNakaOf = kh => fs.existsSync(gitPath(kh, 'rebase-merge')) || fs.existsSync(gitPath(kh, 'rebase-apply'));

function setup(D, ps1, mes) {
  fs.mkdirSync(D.root, { recursive: true });
  const kk = process.env.W1318_KAKARI, hv = process.env.W1318_HEAVY;
  if (!kk || !fs.existsSync(kk)) throw new Error('W1318_KAKARI（kakari.js の作り値の道）が無い');
  if (!hv || !fs.existsSync(hv)) throw new Error('W1318_HEAVY（git-heavy.sh の作り値の道）が無い');
  sh(['init', '-q', '--bare', '-b', 'main', D.origin]);
  sh(['clone', '-q', D.origin, D.hoka]);
  sh(['config', 'user.email', 't@t'], D.hoka); sh(['config', 'user.name', 't'], D.hoka);
  fs.writeFileSync(path.join(D.hoka, 'state.json'), '{"n":0}\n');
  fs.writeFileSync(path.join(D.hoka, 'ntfy-latest.txt'), 'n0\n');
  fs.writeFileSync(path.join(D.hoka, 'tsukurikake.txt'), 'hajime\n');
  fs.writeFileSync(path.join(D.hoka, 'README.md'), 'tameshi 1318\n');
  sh(['add', '-A'], D.hoka); sh(['commit', '-q', '-m', 'hajime'], D.hoka); sh(['push', '-q', 'origin', 'HEAD:main'], D.hoka);
  sh(['clone', '-q', D.origin, D.hoka2]);
  sh(['config', 'user.email', 't@t'], D.hoka2); sh(['config', 'user.name', 't'], D.hoka2);
  if (KATA === 'wt') {
    // 二代目の形：倉（koushu-handan）を一つ写し、人ごとに origin/main から切った枝の作業場を足す（作業場は .git がファイル）
    fs.mkdirSync(path.dirname(D.common), { recursive: true });
    sh(['clone', '-q', D.origin, D.common]);
    sh(['config', 'user.email', 'nidaime@t'], D.common); sh(['config', 'user.name', 'nidaime'], D.common);
    for (const me of mes) {
      fs.mkdirSync(path.dirname(D.kh(me)), { recursive: true });
      sh(['worktree', 'add', '-q', '-b', 'nidaime/w-' + me, D.kh(me), 'origin/main'], D.common);
    }
  }
  for (const me of (KATA === 'wt' ? [] : mes)) {
    fs.mkdirSync(path.dirname(D.kh(me)), { recursive: true });
    sh(['clone', '-q', D.origin, D.kh(me)]);
    sh(['config', 'user.email', me + '@t'], D.kh(me)); sh(['config', 'user.name', me], D.kh(me));
  }
  fs.mkdirSync(D.tool, { recursive: true });
  const BOM = Buffer.from([0xef, 0xbb, 0xbf]);
  let b = fs.readFileSync(ps1);
  if (!b.slice(0, 3).equals(BOM)) b = Buffer.concat([BOM, b]);
  fs.writeFileSync(path.join(D.tool, 'push-mine.ps1'), b);
  fs.copyFileSync(kk, path.join(D.tool, 'kakari.js'));
  fs.writeFileSync(path.join(D.tool, 'git-heavy.sh'), fs.readFileSync(hv, 'utf8').replace(/\r/g, ''));   // 走り手の checkout は CRLF になり得る（bash が読めるよう LF に）
  for (const f of ['role.ps1', 'secret-gate.js', 'ntfy-say.ps1', 'onaji.txt']) if (fs.existsSync(path.join(D.tool, f))) throw new Error(f + ' が写しの tool に在る（置かない）');
  fs.mkdirSync(path.dirname(D.narabi), { recursive: true });
  fs.writeFileSync(D.narabi, JSON.stringify({ v: 1, seq: 0, saisaki: null, items: [], kiroku: [] }));
}

const envOf = (D, me) => Object.assign({}, process.env, { KAKARI_STORE: D.store, KAKARI_ME: me, KAKARI_REPO: D.kh(me), KAKARI_NOFETCH: '1' });

function kakite(D, mes) {
  // 常駐の代わり：どの写しでも state.json と ntfy-latest.txt を交互に書き換え続ける
  const ds = mes.map(me => D.kh(me));
  return cp.spawn(process.execPath, ['-e', `const fs=require('fs'),p=require('path');let n=0;const ds=${JSON.stringify(ds)};setInterval(()=>{n++;for(const d of ds){try{fs.writeFileSync(p.join(d,n%2?'state.json':'ntfy-latest.txt'),(n%2?'{"n":'+n+'}':'n'+n)+'\\n');}catch(e){}}},${KAKI_MS});`], { stdio: 'ignore', windowsHide: true });
}

function hokaOsu(D, tag) {
  // ほかの枠が先に押す（hoka の写しから普通の git push・錠の外＝もう一台の形）
  const h = D.hoka;
  sh(['pull', '-q', '--rebase', 'origin', 'main'], h);
  D.hokaN++;
  fs.writeFileSync(path.join(h, 'hoka-' + D.hokaN + '.txt'), tag + '\n');
  sh(['add', '-A'], h); sh(['commit', '-q', '-m', 'hoka ' + D.hokaN + '（枠 9' + String(D.hokaN).padStart(3, '0') + '）'], h);
  for (let k = 0; ; k++) { try { sh(['push', '-q', 'origin', 'HEAD:main'], h); return; } catch (e) { if (k >= 5) throw e; sh(['pull', '-q', '--rebase', 'origin', 'main'], h); } }
}

function nakaOsu(D, tag, kai, kankakuMs) {
  // 押しの最中にも先に押す子（hoka2 から kankakuMs ごとに kai 回押して自分で終わる・途中で殺さない＝倉の錠を残さない）
  const h = D.hoka2;
  const c = cp.spawn(process.execPath, ['-e', `const cp=require('child_process'),fs=require('fs'),p=require('path');const h=${JSON.stringify(h)};let k=0;const g=a=>cp.spawnSync('git',a,{cwd:h,timeout:60000});const f=()=>{k++;try{g(['pull','-q','--rebase','origin','main']);fs.writeFileSync(p.join(h,'naka-${tag}-'+k+'.txt'),'x\\n');g(['add','-A']);g(['commit','-q','-m','hoka naka ${tag}-'+k]);for(let j=0;j<4;j++){if(g(['push','-q','origin','HEAD:main']).status===0)break;g(['pull','-q','--rebase','origin','main']);}}catch(e){} if(k<${kai})setTimeout(f,${kankakuMs});};setTimeout(f,1500);`], { stdio: 'ignore', windowsHide: true });
  return new Promise(res => c.on('exit', () => res()));
}

function addKami(D, me, i) {
  // 列：この台が紙を走らせている形（分けた枠の紙・hashiru に me）。紙を済ませて commit。作りかけ（tsukurikake.txt）は commit しない
  const waku = String(2000 + i), kami = 'w' + waku + '-kumo-' + me + '-' + i + '.md';
  const st = require(path.join(D.tool, 'kakari.js')).dirStore(D.store);
  const now = Math.floor(Date.now() / 1000);
  st.edit('narabi/narabi.json', d => { d.seq = (d.seq || 0) + 1; d.items.push({ waku, tier: 0, sys: 0, seq: d.seq, at: now, taken: null, sumi: null, bubun: [], kami: [kami], kamiSumi: [], hashiru: [{ kami, by: me, at: now }], wake: { by: me, at: now, kami: [kami], moto: [] } }); });
  const kh = D.kh(me);
  fs.mkdirSync(path.join(kh, 'tameshi'), { recursive: true });
  fs.writeFileSync(path.join(kh, 'tameshi', 'p-' + me + '-' + i + '.txt'), 'kami ' + me + ' ' + i + '\n');
  sh(['add', 'tameshi/p-' + me + '-' + i + '.txt'], kh);
  sh(['commit', '-q', '-m', '紙 ' + kami.replace(/\.md$/, '') + '（枠 ' + waku + '）'], kh);
  const wip = 'wip ' + me + ' ' + i + '\n';
  fs.writeFileSync(path.join(kh, 'tsukurikake.txt'), wip);
  return { i, rnd: i, me, waku, kami, wip, commitMs: Date.now() };
}

function pushMine(D, me, retryWait, toMs) {
  // PowerShell 5.1 の出しを UTF-8 にしてから写しの push-mine.ps1 を呼ぶ（走り手の既定の字は 437 で日本語が ? になるため）
  const ps1 = path.join(D.tool, 'push-mine.ps1').replace(/'/g, "''"), repo = D.kh(me).replace(/'/g, "''");
  const c = `[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false); & '${ps1}' -Repo '${repo}' -WaitSec 1800 -RetryWaitSec ${retryWait}; exit $LASTEXITCODE`;
  const t0 = Date.now();
  return new Promise(res => {
    const ch = cp.spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', c], { env: envOf(D, me), windowsHide: true });
    const bufs = []; ch.stdout.on('data', b => bufs.push(b)); ch.stderr.on('data', b => bufs.push(b));
    let kireta = false;
    const tm = setTimeout(() => { kireta = true; try { ch.kill(); } catch (e) { } }, toMs);
    ch.on('exit', code => {
      clearTimeout(tm);
      const out = Buffer.concat(bufs).toString('utf8').split(/\r?\n/).filter(l => l && !/^warning:|^hint:/.test(l));
      res({ code, ms: Date.now() - t0, kireta, out: out.slice(-40), torikomi: out.filter(l => /押し直し [0-9]+\/|取り込み直す/.test(l)).length, kakikae: out.filter(l => /別の手が書き換えた/.test(l)).length });
    });
  });
}

function madoSumi(D, me, k) {
  // 窓の手（mae も ato も同じ）：push-mine が 0 で返った回だけ、その回の紙を kakari.js sumi する
  const r = cp.spawnSync(process.execPath, [path.join(D.tool, 'kakari.js'), 'sumi', k.waku, '--kami', k.kami], { env: envOf(D, me), encoding: 'utf8', timeout: 60000, windowsHide: true });
  return r.status;
}

function afterPush(D, me, k, r) {
  const kh = D.kh(me);
  r.stash = shQ(['stash', 'list'], kh).out.split(/\r?\n/).filter(Boolean).length;
  r.rebaseNaka = rebaseNakaOf(kh);
  let t = null; try { t = fs.readFileSync(path.join(kh, 'tsukurikake.txt'), 'utf8').replace(/\r/g, ''); } catch (e) { }
  r.tsukurikakeKieta = t !== k.wip;   // 作りかけ（commit していない変更）が押しの後に元の字で残っていない
  r.stateNai = !fs.existsSync(path.join(kh, 'state.json')) || !fs.existsSync(path.join(kh, 'ntfy-latest.txt'));
  const x0 = JSON.parse(fs.readFileSync(D.narabi, 'utf8')).items.find(y => y.waku === k.waku);
  r.pushMineGaTsuketa = !!(x0 && x0.sumi);
  if (r.code === 0 && !r.pushMineGaTsuketa) r.madoSumi = madoSumi(D, me, k);
  return r;
}

function kazoe(D, rounds, kamis, mes, label) {
  // 数える：その時までの回りと紙について
  const d = JSON.parse(fs.readFileSync(D.narabi, 'utf8'));
  const originLog = sh(['--git-dir', D.origin, 'log', '--format=%s', 'main']).split(/\r?\n/).filter(Boolean);
  const subj = k => '紙 ' + k.kami.replace(/\.md$/, '') + '（';
  const inOrigin = k => originLog.filter(s => s.indexOf(subj(k)) === 0).length;
  const lagRound = [], lagSec = [], mishirushi = [];
  let kieta = 0, nijuu = 0, iri = 0;
  for (const k of kamis) {
    const n = inOrigin(k); if (n > 1) nijuu++; if (n >= 1) iri++;
    // 消えた変更：紙の commit が origin にも手元の HEAD にも無い
    if (n === 0) { const h = shQ(['log', '--format=%s', 'HEAD'], D.kh(k.me)).out; if (h.indexOf(subj(k)) < 0) kieta++; }
    const x = d.items.find(y => y.waku === k.waku);
    if (!x || !x.sumi) { mishirushi.push(k.waku); continue; }
    if (k.sumiRound != null) lagRound.push(k.sumiRound - k.rnd);
    if (x.sumiMs) lagSec.push(Math.round((x.sumiMs - k.commitMs) / 100) / 10);
  }
  const kieTsukuri = rounds.filter(r => r.tsukurikakeKieta).length;
  let stash = 0, rebaseNaka = 0, mioshi = 0;
  if (KATA === 'wt') stash = shQ(['stash', 'list'], D.common).out.split(/\r?\n/).filter(Boolean).length;   // 作業場は stash を倉で分ける（一度だけ数える）
  for (const me of mes) {
    const kh = D.kh(me);
    if (KATA !== 'wt') stash += shQ(['stash', 'list'], kh).out.split(/\r?\n/).filter(Boolean).length;
    if (rebaseNakaOf(kh)) rebaseNaka++;
    shQ(['fetch', '-q', 'origin'], kh);
    mioshi += Number(shQ(['rev-list', '--count', 'origin/main..HEAD'], kh).out) || 0;
  }
  const code = {}; for (const r of rounds) code[r.code] = (code[r.code] || 0) + 1;
  const ms = rounds.map(r => r.ms);
  return {
    label, oshi: rounds.length, kami: kamis.length, code,
    kotowari: rounds.filter(r => r.code !== 0).length, kireta: rounds.filter(r => r.kireta).length,
    torikomi: rounds.reduce((a, r) => a + r.torikomi, 0), kakikae: rounds.reduce((a, r) => a + r.kakikae, 0),
    stash, rebaseNaka, mioshiCommit: mioshi,
    kamiOriginNi: iri + '/' + kamis.length, nijuu, kieta, kieTsukurikake: kieTsukuri, stateNai: rounds.filter(r => r.stateNai).length,
    sumiMade: (kamis.length - mishirushi.length) + '/' + kamis.length, mishirushi,
    pushMineGaTsuketa: rounds.filter(r => r.pushMineGaTsuketa).length, madoSumi: rounds.filter(r => r.madoSumi === 0).length,
    lagRound, lagFun: lagRound.map(n => n * 10), lagSec,
    msMax: ms.length ? Math.max(...ms) : 0, msAvg: ms.length ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : 0,
    hokaOriginNi: originLog.filter(s => /^hoka/.test(s)).length
  };
}

function markSumi(D, kamis, round) {
  const d = JSON.parse(fs.readFileSync(D.narabi, 'utf8'));
  for (const k of kamis) if (k.sumiRound == null) { const x = d.items.find(y => y.waku === k.waku); if (x && x.sumi) k.sumiRound = round; }
}

async function junban(D, ban, n, retryWait, marks, kind, res) {
  // 一台が回りを順に：紙を commit → ほかが先に押す → 押しの最中にも先に押される → push-mine → 窓の手
  const me = 'ichidai', mes = [me];
  const rounds = res.rounds, kamis = [], kazu = res.kazu;   // 途中で落ちても、そこまでの数は res に残る
  const kk = kakite(D, mes);
  try {
    for (let i = 1; i <= n; i++) {
      const k = addKami(D, me, i); kamis.push(k);
      hokaOsu(D, 'mae-' + i);
      const naka = nakaOsu(D, String(i), 3, 2500);
      const r = await pushMine(D, me, retryWait, 600000);
      await naka;
      r.i = i; r.me = me; r.waku = k.waku;
      afterPush(D, me, k, r);
      rounds.push(r);
      markSumi(D, kamis, i);
      console.log(JSON.stringify({ kind, ban, i, code: r.code, ms: r.ms, torikomi: r.torikomi, kakikae: r.kakikae, stash: r.stash, rebaseNaka: r.rebaseNaka, pushMineGaTsuketa: r.pushMineGaTsuketa }));
      if (marks.includes(i)) kazu.push(kazoe(D, rounds, kamis, mes, (i * 10) + ' 分（' + i + ' 回り）'));
    }
  } finally { kk.kill(); }

}

async function doji(D, ban, res) {
  // 12 人同時を二回：12 の写しが紙を一枚ずつ commit し、一度に push-mine を起こす（錠 Local\ClaudeGitPushGate で並ぶのも本物のまま）
  const mes = Array.from({ length: 12 }, (_, j) => 'nin' + String(j + 1).padStart(2, '0'));
  const rounds = res.rounds, kamis = [], kazu = res.kazu;
  const kk = kakite(D, mes);
  try {
    for (let kai = 1; kai <= 2; kai++) {
      const ks = mes.map((me, j) => Object.assign(addKami(D, me, kai * 100 + j + 1), { rnd: kai }));
      kamis.push(...ks);
      hokaOsu(D, 'doji-' + kai);
      const naka = nakaOsu(D, 'd' + kai, 6, 5000);
      const rs = await Promise.all(mes.map(me => pushMine(D, me, 0, 1500000)));
      await naka;
      rs.forEach((r, j) => { r.i = ks[j].i; r.me = mes[j]; r.waku = ks[j].waku; r.kai = kai; afterPush(D, mes[j], ks[j], r); rounds.push(r); });
      markSumi(D, kamis, kai);
      console.log(JSON.stringify({ kind: 'doji', ban, kai, code: rs.map(r => r.code), msMax: Math.max(...rs.map(r => r.ms)) }));
      kazu.push(kazoe(D, rounds, kamis, mes, '12 人同時 ' + kai + ' 回目まで'));
    }
  } finally { kk.kill(); }

}

function matome(dir, md) {
  const fsL = fs.readdirSync(dir, { recursive: true }).map(String).filter(f => /kekka-.*\.json$/.test(f));
  const all = fsL.map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  const keyOf = a => (a.kata || 'clone') + '・' + a.ban;
  const keys = [...new Set(all.map(keyOf))].sort();
  const L = [];
  L.push('# 枠 1322 分け 2：雲で二代目の push-mine.ps1 を測った結果（列＝形・版）');
  L.push('');
  L.push('- 走り：' + (process.env.GITHUB_RUN_ID ? 'run ' + process.env.GITHUB_RUN_ID : '手元') + '・走り手 windows・台 w1314-okurinaosu/tameshi/w1322/kumo1322.js（kumo1318.js と同じ数え方）・常駐の代わりの書き換え ' + KAKI_MS + ' ms ごと');
  L.push('- 押しの送り先は走り手の中の bare の写しの倉だけ。本物の倉・列・ntfy・koushu-state には押していない。kakari.js と git-heavy.sh は作り値（nise1318-*）。');
  L.push('- 形：clone＝置き場の名が koushu-handan の写し／wt＝二代目の本当の形（一つの倉に人ごとの作業場・作業場から HEAD:main へ押す）。版：ato＝二代目の今の字のまま／naoshi＝直した字。');
  L.push('- 3 回り＝本物の待ち（-RetryWaitSec 30）。早回し＝一回り 10 分で 12 回り（-RetryWaitSec 0）を 3・6・12 回りで数えた。12 人同時＝12 の写しが一度に押すのを二回。');
  L.push('- 済みの印までの分＝紙を commit した回りから印の付いた回りまで×10 分（早回しの分）。秒＝本当に掛かった秒。');
  L.push('');
  const cols = [['oshi', '押した回数'], ['kotowari', '断られた押し（0 以外）'], ['code', '終わりの番号'], ['kireta', '台の切れで殺された'], ['torikomi', '取り込み直し'], ['kakikae', '別の手の書き換えで進んだ'], ['stash', '残った stash'], ['rebaseNaka', 'rebase の途中'], ['mioshiCommit', '押されずに残った commit'], ['kamiOriginNi', '紙が origin に入った'], ['nijuu', '二重に押した紙'], ['kieta', '消えた紙'], ['kieTsukurikake', '作りかけが消えた・変わった回'], ['sumiMade', '済みの印まで付いた紙'], ['pushMineGaTsuketa', 'push-mine が付けた印'], ['madoSumi', '窓の手が付けた印'], ['lagFun', '済みの印までの分（早回し）'], ['lagSec', '済みの印までの秒'], ['msMax', '一回りの最長（ms）'], ['msAvg', '一回りの平均（ms）']];
  const show = v => Array.isArray(v) ? (v.length ? v.join('・') : 'なし') : (v && typeof v === 'object' ? Object.keys(v).map(k => k + ':' + v[k]).join(' ') : String(v));
  for (const [kind, title] of [['mawari3', '3 回り（本物の待ち）'], ['haya', '早回し（30 分・1 時間・2 時間）'], ['doji', '12 人同時を二回']]) {
    const xs = keys.map(k => all.find(a => a.kind === kind && keyOf(a) === k) || null);
    L.push('## ' + title);
    const nai = keys.filter((k, j) => !xs[j]);
    if (nai.length) { L.push(''); L.push('- 結果が無い列：' + nai.join('・') + '。走りの記録を見る'); }
    const n = Math.max(0, ...xs.map(x => x ? x.kazu.length : 0));
    for (let j = 0; j < n; j++) {
      const ks = xs.map(x => (x && x.kazu[j]) || {});
      L.push('');
      L.push('### ' + (ks.find(k => k.label) || {}).label);
      L.push('');
      L.push('| 数 | ' + keys.join(' | ') + ' |');
      L.push('|---|' + keys.map(() => '---').join('|') + '|');
      for (const [c, t] of cols) L.push('| ' + t + ' | ' + ks.map(k => show(k[c])).join(' | ') + ' |');
    }
    const errs = xs.filter(x => x && x.error);
    if (errs.length) L.push('', '- 台が途中で落ちた：' + errs.map(x => keyOf(x) + ' ' + x.error).join('／'));
    L.push('');
  }
  L.push('## 断られた押しの最後の字（一つずつ・字は写しの倉の物だけ）');
  for (const x of all) {
    const bad = (x.rounds || []).filter(r => r.code !== 0).slice(0, 5);
    for (const r of bad) L.push('- ' + x.kind + ' ' + keyOf(x) + ' 回り ' + r.i + '（' + r.me + '・番号 ' + r.code + '）：' + (r.out.filter(l => /押していない|止めた|戻せなかった|変わった|始まらなかった/.test(l)).slice(-3).join('／') || r.out.slice(-1).join('')));
  }
  L.push('');
  fs.mkdirSync(path.dirname(md), { recursive: true });
  fs.writeFileSync(md, L.join('\n') + '\n');
  console.log('matome ' + md + '（' + all.length + ' 本）');
}

(async () => {
  if (cmd === 'matome') return matome(opt('dir'), opt('md'));
  const ban = opt('ban'), ps1 = opt('ps1'), root = opt('root'), out = opt('out');
  if (!['mawari3', 'haya', 'doji'].includes(cmd) || !['mae', 'ato', 'naoshi'].includes(ban) || !['clone', 'wt'].includes(KATA) || !ps1 || !root || !out) { console.error('mawari3|haya|doji --ban mae|ato --ps1 … --root … --out …'); process.exit(2); }
  if (process.platform !== 'win32') { console.error('windows の走り手で回す（push-mine.ps1 は PowerShell 5.1 と Git for Windows の bash が要る）'); process.exit(2); }
  const D = Dai(root);
  const res = { kind: cmd, ban, kata: KATA, rounds: [], kazu: [] };
  try {
    const mes = cmd === 'doji' ? Array.from({ length: 12 }, (_, j) => 'nin' + String(j + 1).padStart(2, '0')) : ['ichidai'];
    setup(D, ps1, mes);
    if (cmd === 'mawari3') await junban(D, ban, 3, 30, [3], cmd, res);
    else if (cmd === 'haya') await junban(D, ban, 12, 0, [3, 6, 12], cmd, res);
    else await doji(D, ban, res);
  } catch (e) { res.error = String(e && e.message || e).split('\n')[0]; console.error(e); }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
  console.log('kekka ' + out + (res.error ? '（落ちた：' + res.error + '）' : ''));
  if (res.error) process.exitCode = 1;
})();
