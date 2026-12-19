// panel-diff.js — 枠 905（2026-12-19）：返事パネルを直した時、直す前と後の画面を比べ、頼んでいない所が変わっていないかを見る。
//   使い方：node tools/panel-diff.js [--old <git の版・既定 HEAD>] [--new <html・既定 panel.html>] [--state-old f.json] [--state-new f.json] [--shot 道の頭]
//   ＊--shot を付けた回は絵を二枚撮るだけ（字の比べは付けずにもう一度）。
//   やる事：前と後を、同じ時計・同じ作り値の様子で headless の Edge に描かせ、① 変わった字（visual-website-diff の pagediff.py・MIT・9aad4f82）② 名のある箱の位置と大きさ を並べる。
//   ＊fetch は全部偽で、外へは何も送らない。描くのは写しで、本体には仕掛けを入れない（作法14）。版の字と更新の刻の違いも出る（頼んだ違いかどうかは人が読む）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const REPO = path.join(__dirname, '..'), arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].find(f => fs.existsSync(f));
const ref = arg('--old', 'HEAD'), show = f => cp.execFileSync('git', ['-C', REPO, 'show', ref + ':' + f], { encoding: 'utf8', maxBuffer: 5e7, timeout: 30000 });
const newF = arg('--new', path.join(REPO, 'panel.html'));
const DEF = { at: 1797672000, stat: '作業中', subj: '作り値の仕事', statAt: 1797671900, evAt: 1797671990, panelView: { head: '作業中、、、。', red: [{ k: 'x', t: '作り値の異変' }], calm: [], hori: { n: 2, all: 2, items: [{ t: '作り値の道具 一', why: '訳', st: '待ち', p: 2 }, { t: '作り値の道具 二', why: '訳', st: '待ち', p: 1 }] }, shelf: { n: 1, ideas: 0, pct: 3, items: [{ no: 1, title: '作り値の棚', pct: 3, type: 'ふだん' }] } } };
const st = n => { const f = arg(n, ''); return f ? JSON.parse(fs.readFileSync(f, 'utf8')) : DEF; };
const USG = arg('--usage', '') ? JSON.parse(fs.readFileSync(arg('--usage', ''), 'utf8')) : null;   // 枠 922：使用量の大きな数字も描かせる時に usage.json の形を渡す
const head = s => `<script>(function(){var R=Date,o=${DEF.at}*1000-R.now();class D extends R{constructor(){if(arguments.length){super(...arguments);}else{super(R.now()+o);}}static now(){return R.now()+o;}}window.Date=D;Math.random=function(){return .5;};
localStorage.clear();var S=${JSON.stringify(s).replace(/</g, '\\u003c')},US=${JSON.stringify(USG).replace(/</g, '\\u003c')};window.fetch=function(u){u=String(u);return /\\/state\\.json/.test(u)?Promise.resolve(new Response(JSON.stringify(S),{status:200})):(US&&/\\/usage\\.json/.test(u))?Promise.resolve(new Response(JSON.stringify(US),{status:200})):Promise.reject(new TypeError('off'));};})();</script>`;
const VH = +arg('--h', 1400) || 1400;   // 描く窓の高さ
const clicks = arg('--click', 'btnOkiba,btnIhen').split(',');   // 枠 912：開いて見る釦（例 --click btnSteps）
const tail = `<script>setTimeout(function(){${JSON.stringify(clicks)}.forEach(function(i){var b=document.getElementById(i);if(b){b.click();}});},2500);setTimeout(function(){var o={};document.querySelectorAll('[id]').forEach(function(e){var r=e.getBoundingClientRect();if(r.width&&r.height){o[e.id]=[r.left,r.top+scrollY,r.width,r.height].map(Math.round);}});var t=document.createElement('template');t.id='PD_BOX';t.setAttribute('data-j',JSON.stringify(o));document.body.appendChild(t);},4500);</script>`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-pdiff-'));
function render(nm, html, core, s) {
  const d = path.join(tmp, nm); fs.mkdirSync(d);
  fs.writeFileSync(path.join(d, 'panel.html'), html.replace(/<head[^>]*>/, m => m + head(s)).replace('</body>', () => tail + '</body>')); fs.writeFileSync(path.join(d, 'panel-core.js'), core);
  fs.writeFileSync(path.join(d, 'wrap.html'), '<!DOCTYPE html><body style="margin:0"><iframe src="panel.html" style="width:390px;height:' + VH + 'px;border:0"></iframe></body>');
  const run = a => new Promise((ok, ng) => cp.execFile(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + path.join(d, 'u' + a.length), '--window-size=500,' + VH, '--virtual-time-budget=5500'].concat(a), { timeout: 120000, killSignal: 'SIGKILL', encoding: 'utf8', maxBuffer: 5e7 }, (e, so) => e ? ng(e) : ok(so)));
  const url = f => 'file:///' + path.join(d, f).replace(/\\/g, '/');
  const sh = arg('--shot', ''); if (sh) { return run(['--hide-scrollbars', '--screenshot=' + path.resolve(sh + '-' + nm + '.png'), url('wrap.html')]); }
  return run(['--dump-dom', url('panel.html')]).then(dom => { fs.writeFileSync(path.join(d, 'dom.html'), dom); const m = /id="PD_BOX" data-j="([^"]*)"/.exec(dom); if (!m) { throw new Error(nm + '：描き終わっていない'); } const box = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')); return box; });
}
(async () => {
  try {
    if (arg('--shot', '')) { await render('old', show('panel.html'), show('panel-core.js'), st('--state-old')); await render('new', fs.readFileSync(newF, 'utf8'), fs.readFileSync(path.join(path.dirname(newF), 'panel-core.js'), 'utf8'), st('--state-new')); console.log('写し：' + arg('--shot', '') + '-old.png・-new.png'); return; }   /* 絵は重いので一枚ずつ */
    const [A, B] = await Promise.all([render('old', show('panel.html'), show('panel-core.js'), st('--state-old')), render('new', fs.readFileSync(newF, 'utf8'), fs.readFileSync(path.join(path.dirname(newF), 'panel-core.js'), 'utf8'), st('--state-new'))]);
    const py = "import sys,json;sys.stdout.reconfigure(encoding='utf-8');sys.path.insert(0,sys.argv[1]);import pagediff as p;r=lambda f:p.runs_of(open(f,encoding='utf-8').read())[0];print(json.dumps(p.diff_page(r(sys.argv[2]),r(sys.argv[3])),ensure_ascii=False))";
    const D = JSON.parse(cp.execFileSync('python', ['-B', '-c', py, path.join(__dirname, 'visual-website-diff'), path.join(tmp, 'old', 'dom.html'), path.join(tmp, 'new', 'dom.html')], { encoding: 'utf8', timeout: 120000 }));
    const cut = s => String(s).replace(/\s+/g, ' ').trim().slice(0, 120);
    console.log('# 前（' + ref + '）と後（' + path.basename(newF) + '）の比べ\n変わった字：' + D.length + 'か所');
    D.forEach(e => { if (e.old !== null) { console.log('- 変：「' + cut(e.old) + '」→「' + cut(e.text) + '」'); } else if (e.isNew) { console.log('- 増：「' + cut(e.text) + '」'); } e.removed.forEach(r => console.log('- 減：「' + cut(r) + '」')); });
    const ids = [...new Set(Object.keys(A).concat(Object.keys(B)))], mv = ids.filter(i => JSON.stringify(A[i]) !== JSON.stringify(B[i]));
    console.log('見えている箱：前 ' + Object.keys(A).length + '・後 ' + Object.keys(B).length + '／動いた・出た・消えた箱：' + mv.length + '個');
    mv.slice(0, 30).forEach(i => console.log('- #' + i + '：' + (A[i] ? A[i].join(',') : '無し') + ' → ' + (B[i] ? B[i].join(',') : '無し')));
  } catch (e) { console.log('比べられなかった：' + String(e.message).slice(0, 300)); process.exitCode = 1; }
  finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { } }
})();
