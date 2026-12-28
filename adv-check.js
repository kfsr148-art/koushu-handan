#!/usr/bin/env node
/* 探偵編（ミシシッピー現場猫事件）の回帰。リポジトリ直下で `node adv-check` で実行する。
     ① 即死罠 …… 16号室で「しらべる」→ ナイフで終わる経路（v1334 の二重発火の回帰つき）
     ② 時間切れ … 行動力を使い切って終わる経路（完全黙秘の幕）
   全部PASSなら終了コード0、1つでもFAILなら1。

   探偵編の内部状態（advSt）は DOMContentLoaded の中に閉じていて外から読めない。
   よって画面の文字とボタンだけで辿る。判定材料は見出しの「行動力:NN」と、帯・場面の文言。

   ②について。単純に行動力を使い切ると、先に6人が殺されて「流局」の幕に落ちる
   （killOrder が犯人以外の6人ぶんあり、仲間が増えないと必ずそちらが先に来る）。
   行動力0の幕を安定して踏めるのは、証拠を持たぬまま犯人に二度「きく」経路なので、そちらを通す。
   ネルソンと「電話する」は座礁の幕へ逸れるため触らない。

   帳面の形（枠 1051・本体に `const ADV_TECHO = true;` がある時）。
   乗船の幕のあとは帳面の画面（#advTechoRoot）で遊ぶので、①②は帳面の釦の字で辿る。
     ① 上級（罠の受け止めが無い）で 16号室 → 「しらべる」→ 刃の帯 → 罠（刃）→ 労災の幕。
     ② 初歩で部屋を順に回って「きく」「しらべる」「指差し確認」で行動力を使い切る
        （泡の気配がある部屋はしらべない＝ワニの幕へ逸れない）。夜が来て扉に「労」が付き、
        行動力 0 で終わる → 行動力切れ → 完全黙秘の幕。
   前の形も残っているので、③で `ADV_TECHO = false` に書き替えた写しを作り、前の①②の手順を
   そのまま通す（v1334 のナイフ二重発火の回帰はここで見る）。帳面の形ではナイフの絵が飛ばないので、
   ①では「二回以上飛ばない」だけを見る。本体には何も足さない（写しの中で一行を書き替えるだけ）。 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = __dirname;
/* 検査する本体は引数でも指定できる（例：`node adv-check ../old.html`）。
   旧版に当てて、検査そのものの効きを確かめるために要る。 */
/* --fast などの旗は本体のパスと取り違えない（探偵編の回帰は2経路だけなので、速い版でも中身は同じ）。 */
const ARGS = process.argv.slice(2);
const TARGET = ARGS.filter(function(a){ return a.charAt(0) !== '-'; })[0];
const HTML_PATH = TARGET ? path.resolve(TARGET) : path.join(ROOT, 'koushu-handan.html');

/* ---- 出力（check.js と同じ体裁） ---- */
let failCount = 0;
const sections = [];
function head(no, title) {
  console.log('');
  console.log(no + ' ' + title);
  console.log('─'.repeat(52));
}
function ok(msg) { console.log('  ✓ ' + msg); }
function ng(msg) { console.log('  ✗ ' + msg); failCount++; }
function note(msg) { console.log('    ' + msg); }
function section(no, title, fn) {
  head(no, title);
  const before = failCount;
  fn();
  sections.push({ title: no + ' ' + title, ok: failCount === before });
}

if (!fs.existsSync(HTML_PATH)) {
  console.error('koushu-handan.html が見つからない: ' + HTML_PATH);
  process.exit(2);
}
const src = fs.readFileSync(HTML_PATH, 'utf8');

/* 本体の写しに差し込む一片。探偵編を開いて、決めた経路をボタンの文字で辿り、
   結果を base64 の目印つきで DOM に置く。--dump-dom で吐かれた HTML から拾って読む。本体には入れない。 */
const ADV_PROBE = `
<script>
window.addEventListener('load', function(){
  var route = (location.hash || '').replace('#','') || 'knife';
  var res = { route: route, steps: [], knife: 0, ap: null, aps: [], pages: [], line: '', who: '', err: null, techo: false, endKind: '', night: 0 };
  var knifeSeen = 0, obs = null, ticks = 0, done = false, timer = null;
  var f = { entered:false, searched:false, tapped:false, i:0, round:1, cur:'', heard:false, taps:0 };
  var ORDER = ['執事','軍師','ずんだ','お嬢様','マダム','一姫','先生'];

  setTimeout(start, 400);

  function root(){ return document.getElementById('advRoot'); }
  function deck(){ return document.getElementById('advDeck'); }
  function scene(){ return deck().previousElementSibling; }
  function msgEl(){ return deck().children[0]; }
  function diffRow(){ return deck().children[1]; }
  function hallRow(){ return deck().children[2]; }
  function row(){ return deck().children[3]; }
  function headText(){
    var h = root().lastElementChild, s = h ? h.querySelector('span') : null;
    return s ? (s.textContent || '') : '';
  }
  function vis(e){ return !!e && getComputedStyle(e).display !== 'none'; }
  function btn(box, label){
    var out = null;
    [].slice.call(box.querySelectorAll('button')).forEach(function(b){
      if(!out && (b.textContent || '').indexOf(label) === 0) out = b;
    });
    return out;
  }
  function click(b, what){
    if(!b){ fail('押せない：' + what); return; }
    res.steps.push(what);
    b.click();
  }
  function apOf(h){ var m = /行動力:(\\d+)/.exec(h); return m ? Number(m[1]) : null; }
  function fail(m){ if(!res.err) res.err = m; finish(); }

  function start(){
    try{
      window.closeTitleScreen();
      window.advStart();
      /* ナイフの絵は advRender のたびに作り直される。飛ばした回数を数えるため、
         場面の枠に足された節を見張って 'knifeFly' を含むものを勘定する。 */
      obs = new MutationObserver(function(rs){ count(rs); });
      obs.observe(scene(), { childList:true, subtree:true });
      timer = setInterval(tick, 60);
    }catch(e){ res.err = '開けない：' + (e && e.message); emit(); }
  }
  function count(rs){
    rs.forEach(function(r){
      [].slice.call(r.addedNodes).forEach(function(n){
        if(n.nodeType === 1 && (n.outerHTML || '').indexOf('knifeFly') >= 0) knifeSeen++;
      });
    });
  }
  function tick(){
    if(done) return;
    ticks++;
    if(ticks > 400){ fail('手数が尽きた'); return; }
    try{ drive(); }catch(e){ fail('途中で転んだ：' + (e && e.message)); }
  }
  /* 帳面の画面（枠 1051）。出ていれば帳面の手順で辿る。 */
  function techo(){
    var t = document.getElementById('advTechoRoot');
    return (t && t.style.display !== 'none' && getComputedStyle(t).display !== 'none') ? t : null;
  }
  function tAp(t){ var s = t.querySelector('.adt-ap'), m = /行動力 (\\d+)/.exec(s ? s.textContent : ''); return m ? Number(m[1]) : null; }
  function driveTecho(t){
    var M = t.querySelector('.adt-main'), txt = M.innerText || '';
    res.techo = true;
    var lv = (route === 'knife') ? '上級（' : '初歩（';
    if(btn(M, '初歩（')){ click(btn(M, lv), '帳面：' + lv.slice(0, 2)); return; }
    var nx = btn(M, '次へ ▶');
    if(nx){
      var h2 = M.querySelector('h2');
      res.endKind = h2 ? (h2.textContent || '') : '';
      res.line = txt; res.ap = tAp(t);
      click(nx, '帳面の終わり：次へ（' + res.endKind + '）');
      return;
    }
    /* 部屋を先に見分ける（枠 1133・帳面が真ん中の形 ADV_TECHO_HUB）：部屋の画面にも「ほかの部屋へ」の釦
       （14号室・16号室・客の名）が並ぶので、「16号室」の釦の有無だけでは廊下・帳面と見分けられない。
       部屋の印は「ろうかへ」（前の形）か「部屋を出て帳面へ」（帳面が真ん中の形）。 */
    var out = btn(M, '部屋を出て帳面へ') || btn(M, 'ろうかへ');
    if(out){   // 部屋
      var nd2 = [].slice.call(M.querySelectorAll('button')).filter(function(b){ return /・[^・]*労/.test(b.textContent || ''); }).length;
      if(nd2 > (res.night || 0)) res.night = nd2;
      var outName = (out.textContent || '').indexOf('部屋を出て') === 0 ? '「部屋を出て帳面へ」' : '「ろうかへ」';
      if(route === 'knife'){
        if(f.searched){ fail('しらべても終わらない：' + txt.slice(0, 40)); return; }
        f.searched = true;
        res.aps.push(tAp(t));
        click(btn(M, 'しらべる'), '帳面：「しらべる」');
        return;
      }
      res.aps.push(tAp(t));
      var trap = (f.cur === '14号室' || f.cur === '16号室');
      // 枠 1085：斧の客の部屋では、先に「なだめる」（前触れのまま「きく」と斧が落ちて②の行動力切れに届かない）
      var b = btn(M, 'なだめる') || btn(M, 'きく') || btn(M, '指差し確認') || ((trap || !M.querySelector('.adt-omen')) ? btn(M, 'しらべる') : null);
      if(b){ click(b, '帳面：' + f.cur + 'で「' + (b.textContent || '').replace(/（.*$/, '') + '」'); return; }
      click(out, '帳面：' + outName);
      return;
    }
    /* 帳面が真ん中の形（枠 1133）：部屋を出ると帳面に戻る。14号室・16号室は帳面の端の釦、
       客の部屋は顔（.adt-pick）を押して「この客の部屋へ」。打つ手は前の形の廊下と同じ（出る→入る）。
       襲われた客は顔が暗い丸（#4a2b28）になる＝前の形の扉の「労」。 */
    if(btn(M, '16号室') && !btn(M, 'ろうかへ') && M.querySelector('.adt-graph')){   // 帳面（真ん中）
      var dead = M.querySelectorAll('.adt-graph circle[fill="#4a2b28"]').length;
      if(dead > (res.night || 0)) res.night = dead;
      if(route === 'knife'){
        if(f.entered){ fail('16号室から帳面へ戻ってしまった'); return; }
        f.entered = true;
        click(btn(M, '16号室'), '帳面：16号室へ入る');
        return;
      }
      var RH = ['執事','軍師','ずんだ','お嬢様','マダム','一姫','先生','14号室','16号室'];
      var go = btn(M, 'この客の部屋へ');
      if(go && f.pick != null){ f.cur = (f.pick < 7) ? RH[f.pick] + 'の部屋' : RH[f.pick]; f.pick = null; click(go, '帳面：' + f.cur + 'へ'); return; }
      if(f.i >= RH.length){ fail('部屋を回り切っても行動力が尽きない（行動力 ' + tAp(t) + '）'); return; }
      var k = f.i++;
      if(k >= 7){ f.cur = RH[k]; click(btn(M, RH[k]), '帳面：' + f.cur + 'へ'); return; }
      var face = M.querySelector('.adt-graph .adt-pick[data-p="' + k + '"]');
      if(!face){ fail('押せない：' + RH[k] + 'の顔'); return; }
      f.pick = k;
      res.steps.push('帳面：' + RH[k] + 'の顔を押す');
      face.dispatchEvent(new MouseEvent('click', { bubbles:true, cancelable:true }));
      return;
    }
    if(btn(M, '16号室')){   // 廊下（前の形）
      var nd = [].slice.call(M.querySelectorAll('button')).filter(function(b){ return /・[^・]*労/.test(b.textContent || ''); }).length;
      if(nd > (res.night || 0)) res.night = nd;
      if(route === 'knife'){
        if(f.entered){ fail('16号室から廊下へ戻ってしまった'); return; }
        f.entered = true;
        click(btn(M, '16号室'), '帳面：16号室へ入る');
        return;
      }
      var RN = ['執事の部屋','軍師の部屋','ずんだの部屋','お嬢様の部屋','マダムの部屋','一姫の部屋','先生の部屋','14号室','16号室'];
      if(f.i >= RN.length){ fail('部屋を回り切っても行動力が尽きない（行動力 ' + tAp(t) + '）'); return; }
      f.cur = RN[f.i++];
      click(btn(M, f.cur), '帳面：' + f.cur + 'へ');
      return;
    }
    fail('帳面の見知らぬ画面：' + txt.slice(0, 40));
  }
  function drive(){
    var tt = techo();
    if(tt){ driveTecho(tt); return; }
    var r = root();
    if(!r || r.style.display === 'none'){ finish(); return; }   // 幕が引けた
    var h = headText(), m = msgEl().textContent || '';
    if(h.indexOf('乗船') >= 0){ click(btn(row(), '次へ'), '次へ（乗船の幕）'); return; }
    if(vis(diffRow())){ click(btn(diffRow(), '初歩'), '難易度：初歩'); return; }
    if(h.indexOf('終局') >= 0){
      var p = (scene().textContent || '').trim();
      if(res.pages[res.pages.length - 1] !== p) res.pages.push(p);
      click(btn(row(), '次へ'), '次へ（終局の幕）');
      return;
    }
    if(route === 'ap') driveAp(h, m); else driveKnife(h, m);
  }
  /* ① 即死罠：廊下 → 16号室 → しらべる → 帯をタップ → 幕 */
  function driveKnife(h, m){
    if(vis(hallRow())){
      if(f.entered){ fail('16号室から廊下へ戻ってしまった'); return; }
      f.entered = true;
      click(btn(hallRow(), '16号室'), '16号室へ入る');
      return;
    }
    if(!f.searched){
      f.searched = true;
      res.ap = apOf(h);
      click(btn(row(), 'しらべる'), '「しらべる」');
      return;
    }
    if(f.tapped){ fail('タップしても終局へ行かない：' + m.slice(0, 40)); return; }
    if(m.indexOf('刃が、一直線に') < 0){ fail('ナイフの帯が出ない：' + m.slice(0, 40)); return; }
    f.tapped = true;
    res.line = m;
    click(msgEl(), '帯をタップ（幕へ）');
  }
  /* ② 時間切れ：人柄7部屋を順に「きく」で二周する。犯人の二度目で見透かされ、行動力を失う。 */
  function driveAp(h, m){
    if(vis(hallRow())){
      if(f.i >= ORDER.length){
        f.i = 0; f.round++;
        if(f.round > 3){ fail('二周しても犯人に当たらない'); return; }
      }
      f.cur = ORDER[f.i++]; f.heard = false; f.taps = 0;
      click(btn(hallRow(), f.cur), f.cur + 'の部屋へ（' + f.round + '周目）');
      return;
    }
    if(m.indexOf('不敵な笑み') >= 0){
      if(f.tapped){ fail('タップしても終局へ行かない：' + m.slice(0, 40)); return; }
      f.tapped = true;
      res.ap = apOf(h); res.line = m; res.who = f.cur;
      click(msgEl(), '帯をタップ（幕へ）');
      return;
    }
    if(!f.heard){
      f.heard = true;
      res.aps.push(apOf(h));
      click(btn(row(), 'きく'), f.cur + 'に「きく」（' + f.round + '周目）');
      return;
    }
    f.taps++;
    if(f.taps > 4){ click(btn(row(), 'ろうかへ'), '「ろうかへ」で戻る'); return; }
    click(msgEl(), '帯を読み進める');
  }
  function finish(){
    if(done) return;
    done = true;
    if(timer) clearInterval(timer);
    if(obs){ count(obs.takeRecords()); obs.disconnect(); }
    res.knife = knifeSeen;
    emit();
  }
  function emit(){
    var b = btoa(unescape(encodeURIComponent(JSON.stringify(res))));
    var d = document.createElement('div');
    d.textContent = 'KOUSHU_ADV_BEGIN' + b + 'KOUSHU_ADV_END';
    d.style.display = 'none';
    document.body.appendChild(d);
  }
});
<\/script>
`;

/* ---- 駆動（headless Edge / Chrome ＋ --dump-dom。check.js ⑦ と同じ流儀） ---- */
const browser = [
  process.env['ProgramFiles(x86)'] && process.env['ProgramFiles(x86)'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
  process.env['ProgramFiles'] && process.env['ProgramFiles'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
  process.env['ProgramFiles(x86)'] && process.env['ProgramFiles(x86)'] + '\\Google\\Chrome\\Application\\chrome.exe',
  process.env['ProgramFiles'] && process.env['ProgramFiles'] + '\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
].filter(p => p && fs.existsSync(p))[0];

let skipped = false;
let tmpDir = null;
let probePath = null;
let probeOldPath = null;
/* 帳面の形か。帳面の形なら①②は帳面で辿り、③で前の形（写しで false に書き替えた物）を通す。 */
const TECHO_ON = 'const ADV_TECHO = true;';
const TECHO = src.split(TECHO_ON).length === 2;

/* 一回ごとに別の空の器で開く（枠 1133）。帳面の続きの控え（advTechoSave・幕切れの控え）は localStorage に残り、
   file:// は同じ器の中で一つの置き場を分け合うので、前の回（①が途中で止まった時など）の控えから
   次の回が「（つづき）」で始まってしまう（v1653 の雲で ② が 0 手で 16号室の部屋に出た）。 */
let playNo = 0;
function play(route, file) {
  const args = ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--window-size=900,700', '--mute-audio',
    '--user-data-dir=' + path.join(tmpDir, 'prof-' + (++playNo)),
    '--virtual-time-budget=60000', '--dump-dom',
    'file:///' + (file || probePath).replace(/\\/g, '/') + '#' + route];
  const r = spawnSync(browser, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  const hit = /KOUSHU_ADV_BEGIN([A-Za-z0-9+/=]+)KOUSHU_ADV_END/.exec(String(r.stdout || ''));
  if (!hit) return { fatal: '結果を取り出せない（船に乗れていない可能性）' };
  try { return JSON.parse(Buffer.from(hit[1], 'base64').toString('utf8')); }
  catch (e) { return { fatal: '結果を読めない' }; }
}

function trail(d) {
  note('辿った手 ' + d.steps.length + '手 : ' + d.steps.slice(0, 6).join(' → ') +
    (d.steps.length > 6 ? ' → …… → ' + d.steps[d.steps.length - 1] : ''));
}

if (browser) {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-adv-'));
  probePath = path.join(tmpDir, 'probe.html');
  fs.writeFileSync(probePath, src.replace(/<\/body>\s*$/m, ADV_PROBE + '</body>'), 'utf8');
  if (TECHO) {
    probeOldPath = path.join(tmpDir, 'probe-old.html');
    fs.writeFileSync(probeOldPath, src.replace(TECHO_ON, () => 'const ADV_TECHO = false;')
      .replace(/<\/body>\s*$/m, ADV_PROBE + '</body>'), 'utf8');
  }
  console.log('駆動に使うブラウザ : ' + path.basename(browser));
  console.log('探偵編の形 : ' + (TECHO ? '帳面（①②は帳面で辿る・③で前の形の写しを通す）' : '前の形（帳面なし）'));
} else {
  skipped = true;
}

/* 前の形の①（16号室のナイフ）。帳面の無い本体と、③の写しで使う。 */
function checkOldKnife(d) {
  if (d.techo) { ng('前の形のはずが帳面の画面が出た'); return; }
  if (d.line.indexOf('刃が、一直線に') >= 0) ok('16号室の「しらべる」で刃が飛ぶ');
  else ng('刃の帯が出ない：' + String(d.line).slice(0, 40));

  /* v1334 の回帰。発動の直後は advRender が続けて呼ばれるので、素直に書くと二回飛ぶ。 */
  if (d.knife === 1) ok('ナイフの絵は1回だけ飛ぶ（v1334 の二重発火の回帰）');
  else ng('ナイフの絵が ' + d.knife + ' 回飛んでいる（1回であるべき）');

  const pages = d.pages.join('\n');
  if (pages.indexOf('死角なし、ヨシではなかった') >= 0) ok('労災の幕で終わる（死角なし、ヨシではなかった）');
  else ng('労災の幕に届かない。読んだ幕 ' + d.pages.length + '枚：' + pages.replace(/\n/g, ' ').slice(0, 60));
  if (pages.indexOf('流　局') >= 0) ng('流局の幕が混ざっている（別の終わり方に落ちている）');
}
/* 前の形の②（犯人に二度きいて見透かされる）。 */
function checkOldAp(d) {
  if (d.techo) { ng('前の形のはずが帳面の画面が出た'); return; }
  if (d.line.indexOf('不敵な笑み') >= 0) ok('犯人（' + d.who + '）に二度「きく」と見透かされる');
  else ng('見透かされる帯が出ない：' + String(d.line).slice(0, 40));

  if (d.ap === 0) ok('その場で行動力が0になる');
  else ng('行動力が0になっていない（' + d.ap + '）');

  const pages = d.pages.join('\n');
  if (pages.indexOf('犯人は、また乗船する') >= 0) ok('完全黙秘の幕で終わる（犯人は、また乗船する）');
  else ng('完全黙秘の幕に届かない。読んだ幕 ' + d.pages.length + '枚：' + pages.replace(/\n/g, ' ').slice(0, 60));
  if (pages.indexOf('流　局') >= 0) ng('流局の幕が混ざっている（先に全員殺されている）');
}

try {
  /* ============================================================
     ① 即死罠（16号室のナイフ）
     ============================================================ */
  section('①', '即死罠（16号室のナイフ）', () => {
    if (skipped) { note('ブラウザが見つからないため駆動を飛ばす（Edge か Chrome があれば通す）'); ok('駆動なし'); return; }
    const d = play('knife');
    if (d.fatal) { ng(d.fatal); return; }
    trail(d);
    if (d.err) { ng('経路を通せない：' + d.err); return; }
    if (!TECHO) { checkOldKnife(d); return; }

    if (d.techo) ok('乗船の幕のあと帳面の画面が開く');
    else ng('帳面の画面が開かない');
    if (d.line.indexOf('刃が、一直線に') >= 0) ok('帳面：上級の16号室で「しらべる」と刃が飛ぶ');
    else ng('刃の帯が出ない：' + String(d.line).slice(0, 40));
    if (d.endKind.indexOf('罠（刃）') >= 0) ok('帳面の終わりは「罠（刃）」');
    else ng('帳面の終わりが罠（刃）でない：' + d.endKind);
    /* 帳面の形ではナイフの絵を飛ばさない（飛ばすのは前の形の部屋の絵）。二重に飛ばない事だけ見る。 */
    if (d.knife <= 1) ok('ナイフの絵は二回以上飛ばない（' + d.knife + '回・前の形の1回は③で見る）');
    else ng('ナイフの絵が ' + d.knife + ' 回飛んでいる');

    const pages = d.pages.join('\n');
    if (pages.indexOf('死角なし、ヨシではなかった') >= 0) ok('労災の幕で終わる（死角なし、ヨシではなかった）');
    else ng('労災の幕に届かない。読んだ幕 ' + d.pages.length + '枚：' + pages.replace(/\n/g, ' ').slice(0, 60));
    if (pages.indexOf('流　局') >= 0) ng('流局の幕が混ざっている（別の終わり方に落ちている）');
  });

  /* ============================================================
     ② 時間切れ（行動力0・完全黙秘の幕）
     ============================================================ */
  section('②', '時間切れ（行動力を使い切る）', () => {
    if (skipped) { note('ブラウザが見つからないため駆動を飛ばす（Edge か Chrome があれば通す）'); ok('駆動なし'); return; }
    const d = play('ap');
    if (d.fatal) { ng(d.fatal); return; }
    trail(d);
    if (d.aps.length) note('行動力の推移 : ' + d.aps.join(' → ') + '（手を打つ直前で読んだ値）');
    if (d.err) { ng('経路を通せない：' + d.err); return; }
    if (!TECHO) { checkOldAp(d); return; }

    if (d.techo) ok('乗船の幕のあと帳面の画面が開く');
    else ng('帳面の画面が開かない');
    if (d.night > 0) ok('行動力が減ると夜が来て、扉に「労」が付く（' + d.night + '部屋）');
    else ng('夜が来ない（扉に「労」が付かない）');
    if (d.endKind.indexOf('行動力切れ') >= 0) ok('帳面の終わりは「行動力切れ」');
    else ng('帳面の終わりが行動力切れでない：' + d.endKind);
    if (d.ap === 0) ok('終わりの時の行動力は0');
    else ng('行動力が0になっていない（' + d.ap + '）');

    const pages = d.pages.join('\n');
    if (pages.indexOf('犯人は、また乗船する') >= 0) ok('完全黙秘の幕で終わる（犯人は、また乗船する）');
    else ng('完全黙秘の幕に届かない。読んだ幕 ' + d.pages.length + '枚：' + pages.replace(/\n/g, ' ').slice(0, 60));
    if (pages.indexOf('流　局') >= 0) ng('流局の幕が混ざっている（先に全員殺されている）');
  });

  /* ============================================================
     ③ 前の形（ADV_TECHO = false の写し）で①②の前の手順
     ============================================================ */
  section('③', '前の形（帳面を切った写し）で①②', () => {
    if (skipped) { note('ブラウザが見つからないため駆動を飛ばす（Edge か Chrome があれば通す）'); ok('駆動なし'); return; }
    if (!TECHO) { note('帳面の無い本体なので、①②が前の形そのもの'); ok('①②で済み'); return; }
    note('写しの一行 ' + TECHO_ON + ' を false に書き替えて通す（本体には触らない）');
    const k = play('knife', probeOldPath);
    if (k.fatal) ng('ナイフ：' + k.fatal);
    else { trail(k); if (k.err) ng('ナイフの経路を通せない：' + k.err); else checkOldKnife(k); }
    const a = play('ap', probeOldPath);
    if (a.fatal) ng('時間切れ：' + a.fatal);
    else {
      trail(a);
      if (a.aps.length) note('行動力の推移 : ' + a.aps.join(' → ') + '（「きく」の直前で読んだ値）');
      if (a.err) ng('時間切れの経路を通せない：' + a.err); else checkOldAp(a);
    }
  });
} finally {
  if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
}

/* ---- まとめ ---- */
console.log('');
console.log('まとめ');
console.log('─'.repeat(52));
sections.forEach(s => console.log('  ' + (s.ok ? 'PASS' : 'FAIL') + '  ' + s.title));
if (skipped) console.log('  ※ ブラウザが無いため実際には駆動していない');
console.log('');
console.log(failCount === 0 ? '全てPASS' : 'FAIL ' + failCount + '件');
process.exit(failCount === 0 ? 0 : 1);
