// 枠 1314 分け 1 の試し：写しの置き場（%TEMP%）で、常駐が state.json と ntfy-latest.txt を書き換え続け、
//   ほかの枠が先に押し続ける中で、この台が 紙を済ませる→commit→push-mine.ps1 で押す（重なる・取り込み直す・送り直す）→列に済みの印、を回す。
//   早回し：一回り＝10分（紙一枚）。30分＝3回り・1時間＝6回り・2時間＝12回り。
//   窓の手の形（mae も ato も同じ）：push-mine が 0 で返った回だけ、その回の紙を kakari.js sumi する。落ちた回は次の回りで押し直す（sumi は打たない＝1-2 の窓と同じ）。
//   使い方：node tameshi1314.js setup <root> <mae.ps1|ato.ps1>
//           node tameshi1314.js run <root> <from> <to>        （回りを from〜to。一手 60 秒に収めるため分けて呼ぶ）
//           node tameshi1314.js kazoe <root> <回り数>          （その回りまでの数を JSON で）
//   本物の倉・本物の列・ntfy には触らない（KAKARI_STORE・JOU_DIR・GH_RUN_D を写しへ向ける・role.ps1 と secret-gate.js は置かない）
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const HOME = process.env.USERPROFILE || require('os').homedir();
const CL = path.join(HOME, '.claude');
const [cmd, root] = process.argv.slice(2);
const sh = (args, cwd) => { const r = cp.spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 30000, windowsHide: true }); if (r.status !== 0) throw new Error('git ' + args.join(' ') + '\n' + r.stderr); return r.stdout.trim(); };
const P = n => path.join(root, n);
const KH = () => P('dai/koushu-handan');
const stF = () => P('tameshi-state.json');
const rdSt = () => JSON.parse(fs.readFileSync(stF(), 'utf8'));
const wrSt = s => fs.writeFileSync(stF(), JSON.stringify(s, null, 1));
const narabiF = () => P('store/narabi/narabi.json');

function setup(ps1) {
  fs.mkdirSync(root, { recursive: true });
  sh(['init', '-q', '--bare', '-b', 'main', P('origin.git')]);
  sh(['clone', '-q', P('origin.git'), P('hoka')]);
  const h = P('hoka');
  sh(['config', 'user.email', 't@t'], h); sh(['config', 'user.name', 't'], h);
  fs.writeFileSync(path.join(h, 'state.json'), '{"n":0}\n');
  fs.writeFileSync(path.join(h, 'ntfy-latest.txt'), 'n0\n');
  fs.writeFileSync(path.join(h, 'README.md'), 'tameshi\n');
  sh(['add', '-A'], h); sh(['commit', '-q', '-m', 'hajime'], h); sh(['push', '-q', 'origin', 'HEAD:main'], h);
  sh(['clone', '-q', P('origin.git'), P('hoka2')]);
  sh(['config', 'user.email', 't@t'], P('hoka2')); sh(['config', 'user.name', 't'], P('hoka2'));
  fs.mkdirSync(P('dai'), { recursive: true });
  sh(['clone', '-q', P('origin.git'), KH()]);
  sh(['config', 'user.email', 't@t'], KH()); sh(['config', 'user.name', 't'], KH());
  // 台の道具：push-mine（mae か ato）・git-heavy.sh・kakari.js・jou.js の写し（role.ps1・secret-gate.js・ntfy-say.ps1 は置かない）
  fs.mkdirSync(P('tool'), { recursive: true });
  fs.copyFileSync(ps1, P('tool/push-mine.ps1'));
  for (const f of ['git-heavy.sh', 'kakari.js', 'jou.js']) fs.copyFileSync(path.join(CL, f), P('tool/' + f));
  fs.mkdirSync(path.dirname(narabiF()), { recursive: true });
  fs.writeFileSync(narabiF(), JSON.stringify({ v: 1, seq: 0, saisaki: null, items: [], kiroku: [] }));
  fs.mkdirSync(P('jou'), { recursive: true }); fs.mkdirSync(P('run'), { recursive: true });
  wrSt({ ps1, rounds: [], hokaN: 0 });
  console.log('setup ok ' + root);
}

// git-heavy.sh の掴み見（handle64）は一回 17.6 秒かかり、試しが 3 分に収まらないので、写しでは何も出さずに 0 で返る作り値（true.exe の写し）に替える（TAMESHI_LA）
const env = () => Object.assign({}, process.env, process.env.TAMESHI_LA ? { LOCALAPPDATA: process.env.TAMESHI_LA } : {}, { KAKARI_STORE: P('store'), KAKARI_ME: 'ichidai', JOU_DIR: P('jou'), GH_RUN_D: P('run'), KAKARI_REPO: KH(), KAKARI_NOFETCH: '1', KAKARI_JIBUN_DIR: P('jou') });

function hokaOsu(s, tag) {
  const h = P('hoka');
  sh(['pull', '-q', '--rebase', 'origin', 'main'], h);
  s.hokaN++;
  fs.writeFileSync(path.join(h, 'hoka-' + s.hokaN + '.txt'), tag + '\n');
  sh(['add', '-A'], h); sh(['commit', '-q', '-m', 'hoka ' + s.hokaN + '（枠 9' + String(s.hokaN).padStart(3, '0') + '）'], h);
  for (let k = 0; ; k++) { try { sh(['push', '-q', 'origin', 'HEAD:main'], h); return; } catch (e) { if (k >= 5) throw e; sh(['pull', '-q', '--rebase', 'origin', 'main'], h); } }
}

function run(from, to) {
  const s = rdSt();
  // 常駐の代わり：state.json と ntfy-latest.txt を交互に書き換え続ける。既定 2.5 秒ごと（TAMESHI_KAKI_MS）。
  //   1-2 の本物は state.json が 1 時間に 75 回（koushu-state の記録・約 48 秒ごと）で、本物の取り込みは handle64 の 17.6 秒を含む。
  //   写しの取り込みは約 2〜3 秒なので、取り込みの長さに対する書き換えの割合を本物（17.6/48）より強くとる
  const KAKI_MS = Number(process.env.TAMESHI_KAKI_MS) || 2500;
  const kakite = cp.spawn(process.execPath, ['-e', `const fs=require('fs'),p=require('path');let n=0;const d=${JSON.stringify(KH())};setInterval(()=>{n++;try{fs.writeFileSync(p.join(d,n%2?'state.json':'ntfy-latest.txt'),(n%2?'{"n":'+n+'}':'n'+n)+'\\n');fs.writeFileSync(p.join(d,'..','kakite-last.txt'),String(n));}catch(e){}},${KAKI_MS});`], { stdio: 'ignore', windowsHide: true });
  // ほかの枠：押しの最中にも 2.5 秒ごとに先に押す子（一回りの間だけ）
  try {
    for (let i = from; i <= to; i++) {
      const waku = String(2000 + i), kami = 'w' + waku + '-tameshi-' + i + '.md';
      // 列：この台が紙を走らせている形（分けた枠の紙・hashiru に ichidai）
      const d = JSON.parse(fs.readFileSync(narabiF(), 'utf8'));
      d.seq++; d.items.push({ waku, tier: 0, sys: 0, seq: d.seq, at: Math.floor(Date.now() / 1000), taken: null, sumi: null, bubun: [], kami: [kami], kamiSumi: [], hashiru: [{ kami, by: 'ichidai', at: Math.floor(Date.now() / 1000) }], wake: { by: 'ichidai', at: Math.floor(Date.now() / 1000), kami: [kami], moto: [] } });
      fs.writeFileSync(narabiF(), JSON.stringify(d));
      // 紙を済ませて commit
      fs.mkdirSync(path.join(KH(), 'tameshi'), { recursive: true });
      fs.writeFileSync(path.join(KH(), 'tameshi', 'p' + i + '.txt'), 'kami ' + i + '\n');
      sh(['add', 'tameshi/p' + i + '.txt'], KH());
      sh(['commit', '-q', '-m', '紙 ' + kami.replace(/\.md$/, '') + '（枠 ' + waku + '）'], KH());
      const round = { i, waku, kami, kekka: [] };
      // 押す直前にほかの枠が先に押す（必ず重なる）＋押しの最中にも先に押し続ける
      hokaOsu(s, 'mae-' + i);
      // 押しの最中にも先に押す子（別の写し hoka2 で 2.5 秒ごとに 3 回押して自分で終わる・途中で殺さない＝倉の錠を残さない）
      cp.spawn(process.execPath, ['-e', `const cp=require('child_process'),fs=require('fs'),p=require('path');const h=${JSON.stringify(P('hoka2'))};let k=0;const f=()=>{k++;try{cp.spawnSync('git',['pull','-q','--rebase','origin','main'],{cwd:h});fs.writeFileSync(p.join(h,'naka-${i}-'+k+'.txt'),'x\\n');cp.spawnSync('git',['add','-A'],{cwd:h});cp.spawnSync('git',['commit','-q','-m','hoka naka ${i}-'+k],{cwd:h});cp.spawnSync('git',['push','-q','origin','HEAD:main'],{cwd:h});}catch(e){} if(k<3)setTimeout(f,2500);};setTimeout(f,1500);`], { stdio: 'ignore', windowsHide: true });
      const t0 = Date.now();
      const r = cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', P('tool/push-mine.ps1'), '-Repo', KH(), '-WaitSec', '30', '-RetryWaitSec', '0'], { env: env(), timeout: 45000, windowsHide: true });
      round.code = r.status; round.ms = Date.now() - t0;
      // PowerShell の出しは cp932（git と node の字は UTF-8 が混ざる）。両方で読んで字の化けの少ない方を残す
      const sj = new TextDecoder('shift_jis').decode(r.stdout || Buffer.alloc(0)), u8 = Buffer.from(r.stdout || '').toString('utf8');
      round.out = sj.split(/\r?\n/).map((l, k) => (/\ufffd/.test(l) ? (u8.split(/\r?\n/)[k] || l) : l)).filter(l => l && !/^warning:|^hint:/.test(l)).slice(-40);
      // 窓の手：0 で返った回だけ、その回の紙を sumi
      const x0 = JSON.parse(fs.readFileSync(narabiF(), 'utf8')).items.find(y => y.waku === waku);
      round.pushMineGaTsuketa = !!(x0 && x0.sumi);
      if (r.status === 0) {
        const k = cp.spawnSync(process.execPath, [P('tool/kakari.js'), 'sumi', waku, '--kami', kami], { env: env(), encoding: 'utf8', timeout: 30000, windowsHide: true });
        round.madoSumi = k.status;
      }
      s.rounds.push(round);
      wrSt(s);
      console.log(JSON.stringify({ i, code: round.code, ms: round.ms, pushMineGaTsuketa: round.pushMineGaTsuketa }));
    }
  } finally { kakite.kill(); }
}

function kazoe(n) {
  const s = rdSt(), d = JSON.parse(fs.readFileSync(narabiF(), 'utf8'));
  const rs = s.rounds.filter(r => r.i <= n);
  const kotowari = rs.filter(r => r.code !== 0).length;
  // 済みの印までの分：紙を済ませた回り i から、印が付いた回り（その回りの終わりに見る）まで×10分。付いていなければ「付かない」
  const lag = [], nokori = [];
  for (const r of rs) {
    const x = d.items.find(y => y.waku === r.waku);
    if (!x || !x.sumi) { nokori.push(r.waku); continue; }
    // 印の付いた回り＝その紙を含む押しが 0 で返った最初の回り（mae は窓の sumi・ato は push-mine）
    const j = rs.find(q => q.i >= r.i && q.code === 0);
    lag.push(j ? (j.i - r.i) * 10 : null);
  }
  const mioshi = sh(['rev-list', '--count', 'origin/main..HEAD'], KH());
  const rebaseNaka = fs.existsSync(path.join(KH(), '.git', 'rebase-merge')) || fs.existsSync(path.join(KH(), '.git', 'rebase-apply'));
  const stash = sh(['stash', 'list'], KH()).split(/\r?\n/).filter(Boolean).length;
  const origin = sh(['--git-dir', P('origin.git'), 'log', '--format=%s', 'main']).split(/\r?\n/);
  const kamiIri = rs.filter(r => origin.some(t => t.indexOf(r.kami.replace(/\.md$/, '')) >= 0)).length;
  const dirty = sh(['status', '--porcelain'], KH());
  console.log(JSON.stringify({ rounds: rs.length, fun: rs.length * 10, kotowari, nokoriMishirushi: nokori.length, lagFun: lag, mioshiCommit: Number(mioshi), rebaseNaka, stash, kamiOriginNi: kamiIri + '/' + rs.length, hokaOriginNi: origin.filter(t => /^hoka/.test(t)).length, dirty: dirty.split(/\r?\n/).filter(Boolean).length }));
}

if (cmd === 'setup') setup(process.argv[4]);
else if (cmd === 'run') run(Number(process.argv[4]), Number(process.argv[5]));
else if (cmd === 'kazoe') kazoe(Number(process.argv[4]));
else { console.error('setup|run|kazoe'); process.exit(2); }
