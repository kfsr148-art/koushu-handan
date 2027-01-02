// 枠 1314 分け 1 の続き 1：押しを偽の送り手に差し替えた写しで、push-mine.ps1 の「取り込み」（rebase --autostash・Restore-Dirty・Repair-Autostash・取り込み直し）だけを確かめる（作法14）。
//   git push は一度も打たない。送り先 ue は bare でない普通の倉で、ほかの枠の commit は ue の中で commit する（押しではない）。
//   偽の送り手（Invoke-NisePush）は ls-remote で ue の main を読み、HEAD がそれを含めば「送れた扱い」（ue は動かさない）、含まなければ「fetch first」の断りを返す。
//   だから origin に入った数・列の済みの印（jouA は origin/main を見る）はここでは測れない（本物の押しが要る＝人手待ち）。
//   使い方：node nise1314.js setup <root> <ps1>   ／ node nise1314.js run <root> <i>（一回り・28 秒まで） ／ node nise1314.js kazoe <root>
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const HOME = process.env.USERPROFILE || require('os').homedir();
const CL = path.join(HOME, '.claude');
const [cmd, root] = process.argv.slice(2);
const sh = (args, cwd) => { const r = cp.spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 20000, windowsHide: true }); if (r.status !== 0) throw new Error('git ' + args.join(' ') + '\n' + r.stderr); return r.stdout.trim(); };
const P = n => path.join(root, n);
const KH = () => P('dai/koushu-handan');
const stF = () => P('nise-state.json');
const rdSt = () => JSON.parse(fs.readFileSync(stF(), 'utf8'));
const wrSt = s => fs.writeFileSync(stF(), JSON.stringify(s, null, 1));
const narabiF = () => P('store/narabi/narabi.json');

const NISE = [
  '# 枠 1314 の試しだけ：偽の送り手（git push を打たない・ue を動かさない）',
  'function Invoke-NisePush([string]$Repo) {',
  '  $rem = ((& git.exe -C $Repo ls-remote origin refs/heads/main) -split "`t")[0]',
  '  & git.exe -C $Repo merge-base --is-ancestor $rem HEAD 2>$null',
  '  if ($LASTEXITCODE -eq 0) { return @{ Code = 0; Lines = @(\'nise: 送れた扱い（ue は動かさない）\') } }',
  '  return @{ Code = 1; Lines = @(\' ! [rejected]        main -> main (fetch first)\', \'error: failed to push some refs (nise)\') }',
  '}',
  ''
].join('\r\n');

function setup(ps1) {
  fs.mkdirSync(root, { recursive: true });
  const ue = P('ue');
  sh(['init', '-q', '-b', 'main', ue]);
  sh(['config', 'user.email', 't@t'], ue); sh(['config', 'user.name', 't'], ue);
  fs.writeFileSync(path.join(ue, 'state.json'), '{"n":0}\n');
  fs.writeFileSync(path.join(ue, 'ntfy-latest.txt'), 'n0\n');
  fs.writeFileSync(path.join(ue, 'README.md'), 'tameshi\n');
  sh(['add', '-A'], ue); sh(['commit', '-q', '-m', 'hajime'], ue);
  fs.mkdirSync(P('dai'), { recursive: true });
  sh(['clone', '-q', ue, KH()]);
  sh(['config', 'user.email', 't@t'], KH()); sh(['config', 'user.name', 't'], KH());
  fs.mkdirSync(P('tool'), { recursive: true });
  // push-mine の写し：押しの一行だけを偽の送り手に替える（一か所だけ在るのを見てから・置換は関数で返す）
  let t = fs.readFileSync(ps1, 'utf8');
  const moto = "$r = Invoke-GitLines @('-C', $Repo, 'push')";
  const n = t.split(moto).length - 1;
  if (n !== 1) throw new Error('押しの行が ' + n + ' か所（1 でない）。作らない');
  t = t.replace(moto, () => '$r = Invoke-NisePush $Repo');
  const at = t.indexOf('$ErrorActionPreference');
  if (at < 0) throw new Error('差し込む所が無い');
  t = t.slice(0, at) + NISE + t.slice(at);
  if (/git\.exe -C \$Repo push|'push'\)/.test(t.replace("& git.exe -C $Repo push\r\n", '').replace("& git.exe -C $Repo push\n", ''))) throw new Error('まだ押しの字が残る');
  fs.writeFileSync(P('tool/push-mine.ps1'), t);
  for (const f of ['git-heavy.sh', 'kakari.js', 'jou.js']) fs.copyFileSync(path.join(CL, f), P('tool/' + f));
  fs.mkdirSync(path.dirname(narabiF()), { recursive: true });
  fs.writeFileSync(narabiF(), JSON.stringify({ v: 1, seq: 0, saisaki: null, items: [], kiroku: [] }));
  fs.mkdirSync(P('jou'), { recursive: true }); fs.mkdirSync(P('run'), { recursive: true });
  wrSt({ ps1, rounds: [], hokaN: 0 });
  console.log('setup ok ' + root);
}

const env = () => Object.assign({}, process.env, process.env.TAMESHI_LA ? { LOCALAPPDATA: process.env.TAMESHI_LA } : {}, { KAKARI_STORE: P('store'), KAKARI_ME: 'ichidai', JOU_DIR: P('jou'), GH_RUN_D: P('run'), KAKARI_REPO: KH(), KAKARI_NOFETCH: '1', KAKARI_JIBUN_DIR: P('jou') });

function hokaCommit(s, tag) {
  const ue = P('ue');
  s.hokaN++;
  fs.writeFileSync(path.join(ue, 'hoka-' + s.hokaN + '.txt'), tag + '\n');
  sh(['add', 'hoka-' + s.hokaN + '.txt'], ue); sh(['commit', '-q', '-m', 'hoka ' + s.hokaN], ue);
}

function run(i) {
  const s = rdSt();
  const KAKI_MS = Number(process.env.TAMESHI_KAKI_MS) || 2500;
  // 常駐の代わり：state.json と ntfy-latest.txt を交互に書き換え続ける
  const kakite = cp.spawn(process.execPath, ['-e', `const fs=require('fs'),p=require('path');let n=0;const d=${JSON.stringify(KH())};setInterval(()=>{n++;try{fs.writeFileSync(p.join(d,n%2?'state.json':'ntfy-latest.txt'),(n%2?'{"n":'+n+'}':'n'+n)+'\\n');}catch(e){}},${KAKI_MS});`], { stdio: 'ignore', windowsHide: true });
  let naka = null;
  try {
    const waku = String(2000 + i), kami = 'w' + waku + '-nise-' + i + '.md';
    const d = JSON.parse(fs.readFileSync(narabiF(), 'utf8'));
    const now = Math.floor(Date.now() / 1000);
    d.seq++; d.items.push({ waku, tier: 0, sys: 0, seq: d.seq, at: now, taken: null, sumi: null, bubun: [], kami: [kami], kamiSumi: [], hashiru: [{ kami, by: 'ichidai', at: now }], wake: { by: 'ichidai', at: now, kami: [kami], moto: [] } });
    fs.writeFileSync(narabiF(), JSON.stringify(d));
    fs.mkdirSync(path.join(KH(), 'tameshi'), { recursive: true });
    fs.writeFileSync(path.join(KH(), 'tameshi', 'p' + i + '.txt'), 'kami ' + i + '\n');
    sh(['add', 'tameshi/p' + i + '.txt'], KH());
    sh(['commit', '-q', '-m', '紙 ' + kami.replace(/\.md$/, '') + '（枠 ' + waku + '）'], KH());
    // 押す直前にほかの枠が先に入る（必ず一度は断られる）＋押しの最中にも ue の中で 2 回 commit（2.5 秒おき）
    hokaCommit(s, 'mae-' + i);
    wrSt(s);
    const ue = P('ue');
    naka = cp.spawn(process.execPath, ['-e', `const cp=require('child_process'),fs=require('fs'),p=require('path');const h=${JSON.stringify(ue)};let k=0;const f=()=>{k++;try{fs.writeFileSync(p.join(h,'naka-${i}-'+k+'.txt'),'x\\n');cp.spawnSync('git',['add','naka-${i}-'+k+'.txt'],{cwd:h});cp.spawnSync('git',['commit','-q','-m','hoka naka ${i}-'+k],{cwd:h});}catch(e){} if(k<2)setTimeout(f,2500);};setTimeout(f,1500);`], { stdio: 'ignore', windowsHide: true });
    const t0 = Date.now();
    const r = cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', P('tool/push-mine.ps1'), '-Repo', KH(), '-WaitSec', '10', '-RetryWaitSec', '0'], { env: env(), timeout: 28000, windowsHide: true });
    const round = { i, waku, kami, code: r.status, ms: Date.now() - t0, kireta: !!(r.error || r.signal) };
    const sj = new TextDecoder('shift_jis').decode(r.stdout || Buffer.alloc(0)), u8 = Buffer.from(r.stdout || '').toString('utf8');
    round.out = sj.split(/\r?\n/).map((l, k) => (/\ufffd/.test(l) ? (u8.split(/\r?\n/)[k] || l) : l)).filter(l => l && !/^warning:|^hint:/.test(l)).slice(-30);
    round.torikomi = round.out.filter(l => /押し直し [0-9]+\/|取り込み直す/.test(l)).length;
    round.kakikae = round.out.filter(l => /別の手が書き換えた/.test(l)).length;
    round.stash = sh(['stash', 'list'], KH()).split(/\r?\n/).filter(Boolean).length;
    round.rebaseNaka = fs.existsSync(path.join(KH(), '.git', 'rebase-merge')) || fs.existsSync(path.join(KH(), '.git', 'rebase-apply'));
    s.rounds.push(round);
    wrSt(s);
    console.log(JSON.stringify({ i, code: round.code, ms: round.ms, kireta: round.kireta, torikomi: round.torikomi, kakikae: round.kakikae, stash: round.stash, rebaseNaka: round.rebaseNaka }));
  } finally { kakite.kill(); }
}

function kazoe() {
  const s = rdSt(), rs = s.rounds;
  const code = {}; for (const r of rs) code[r.code] = (code[r.code] || 0) + 1;
  const dirty = sh(['status', '--porcelain'], KH()).split(/\r?\n/).filter(Boolean);
  const mine = rs.filter(r => sh(['log', '--format=%s', 'HEAD'], KH()).indexOf(r.kami.replace(/\.md$/, '')) >= 0).length;
  console.log(JSON.stringify({ rounds: rs.length, code, kotowari: rs.filter(r => r.code !== 0).length, kireta: rs.filter(r => r.kireta).length, torikomi: rs.reduce((a, r) => a + r.torikomi, 0), kakikae: rs.reduce((a, r) => a + r.kakikae, 0), msMax: Math.max(...rs.map(r => r.ms)), stash: rs.length ? rs[rs.length - 1].stash : 0, rebaseNaka: fs.existsSync(path.join(KH(), '.git', 'rebase-merge')) || fs.existsSync(path.join(KH(), '.git', 'rebase-apply')), kamiHeadNi: mine + '/' + rs.length, dirty: dirty.length, hoka: s.hokaN }));
}

if (cmd === 'setup') setup(process.argv[4]);
else if (cmd === 'run') run(Number(process.argv[4]));
else if (cmd === 'kazoe') kazoe();
else { console.error('setup|run|kazoe'); process.exit(2); }
