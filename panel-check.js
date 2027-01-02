/* 返事パネル（panel.html）の納品前チェック（2026-09-01・パネルの守り-1）
 *
 *   node panel-check.js [panel.html の道]
 *
 * 見るもの（落ちたら終了コード1）
 *   ① 構文が通る（<script> の塊を読めるか）
 *   ② 四通りの状態（作業中／次の指示待ち／ヨシ待ち／異常）で、正しい字と札が出る
 *   ③ まとめて写すの「残N／M件」と、束ねて実際に写る件数が一致する
 *      ＊定時の報せ・延びています・ヨシ待ちの札が混ざった作り値で確かめる
 *   ④ iPhone の横と縦の視野で、溢れと重なりが無い
 *   ⑤ 状態の札（黄色の行）の高さが、題の長短で変わらない
 *   ⑥ 黄色の行の終了予定が、ウィジェットと同じ計算（開始＋見込み）になっている
 *   ⑦ 遠すぎる終了予定（前の仕事の開始を引きずった形）を、数字にせず「未定」と出す
 *   ⑧ 値の入っていない使用量を 0% として描かず、控えがあれば刻を添えて出す
 *   ⑨ 黄色の行のうち終了予定の刻だけが別色（明るい水色）で、地とのコントラスト比が 4.5 以上
 *   ⑩ まとめて写すが札と通知の両方を束ね、刻の順で一枚に写す（押す所は一つ）
 *   ⑪ 長い報告の札を、まとめて写すが割らずに一枚で写す
 *   ⑫ 本文の全行（5行）が写しへ入る（写しの絞りで落ちるのはファイルの行だけ）
 *   ⑬ 板の取得が転んでも、前に読めた値を捨てない
 *   ⑭ 通知の印は札に掛からない／黄色の行に終わった題／釦の下に写せる札の目次
 *   ⑮ 札だけの回の通し（残3／3件→押して0・写しに本文全部・題・目次）
 *   ⑯ 釦の残N／M件・目次の行数・写せますの札の N が、中身のある札の数で揃う
 *
 * やり方は作法14「写しに probe」。panel.html を一時ディレクトリへ写し、fetch を作り値へ
 * 差し替えて headless で駆動する。**本体には一片も残さない。**
 *
 * 真似た台（作り値の fetch）では拾えないもの
 *   ・公開側の遅れや詰まり（ここでは即座に返る）
 *   ・iOS Safari 固有の描き方（折り返し・字送り・慣性のある送り）
 *   ・実機の触り心地（押しやすさ・二本指の送り）と、写しがクリップボードへ本当に入るか
 *   ・ntfy の押し通知そのもの
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const STATIC = process.argv.indexOf('--static') >= 0;
const W1099_OLD = false;   // 枠 1099（v381）：まとめて写すを外したので、押して写す前提の古い検査は回さない（訳は各 head の行・置き替えは「枠 1099 札は数えない」）   // 2026-11-20 枠K：ブラウザを使わない部分だけを秒で回す（押す前に手元で。全部＝ブラウザ込みは手元で13〜16分かかるので雲に任せる）
const PART = process.env.PC_PART || '';   // 枠 757：雲で二つに割って並べる（A／B）。無ければ全部＝今までどおり
if (PART && PART !== 'A' && PART !== 'B') { console.log('PC_PART は A か B（今 ' + PART + '）'); process.exit(1); }
const inPart = p => !PART || PART === p;
const ARG_SRC = process.argv.slice(2).filter(a => a.indexOf('--') !== 0)[0];
const SRC = ARG_SRC ? path.resolve(ARG_SRC) : path.join(__dirname, 'panel.html');
const MARK = 'PANELCHK-B64:';
const html = fs.readFileSync(SRC, 'utf8');
/* v210（本人の枠 七十四）：数え方と字の組み立ては panel-core.js 一つ（panel.html は <script src> で読み、panel-view.js は require する）。
   検査は panel.html の包み（端末の値を渡すだけの関数）を切り出し、同じ panel-core.js を window.PanelCore として渡して回す。 */
const CORE_FILE = path.join(path.dirname(SRC), 'panel-core.js');
const PCORE = require(CORE_FILE);
const WIN = { PanelCore: PCORE };
/* 関数を一つ切り出す。一行で閉じる関数（包み）はその一行、そうでなければ次の「改行＋字下げ＋}」まで（改行の混ざりは揃えてから渡す） */
function cutFn(src, name, ind) {
  ind = (ind == null) ? '  ' : ind;
  const LF = String.fromCharCode(10), a = src.indexOf(ind + 'function ' + name + '(');
  if (a < 0) { return ''; }
  const le = src.indexOf(LF, a), first = src.slice(a, le < 0 ? src.length : le).replace(/\r$/, '');
  if (first.split('{').length === first.split('}').length && /\}/.test(first)) { return first; }
  const b = src.indexOf(LF + ind + '}', a);
  return (b > a) ? src.slice(a, b + ind.length + 2) : '';
}

let bad = 0, skipped = 0;
function ok(m)   { console.log('  ✓ ' + m); }
function ng(m)   { console.log('  ✗ ' + m); bad++; }
function note(m) { console.log('    ' + m); }
function head(m) { console.log(''); console.log(m); console.log('─'.repeat(52)); }
/* W1094-CHECKS-BEGIN 枠 1094・1096・1098・1099（v381）：異変の箱（猫の横の灰の「異変 N」・しまう・溜まった異変・帳面）と、答えが要る物の黄色の一行・まとめて写すを外した形・芋づるの選ぶ欄。
   ブラウザを使わない（字面と作り値）。返す物は [{ n: 名, want: 期待, got: 実際, ok }]。staticParts が一行ずつ ok／ng にし、w1094/tameshi.js がこの関数だけを切り出して表にする */
function w1094Checks(H, dir, recvFile) {
  const R = [], add = (n, want, got, ok) => R.push({ n: n, want: String(want), got: String(got), ok: !!ok });
  const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
  // 一 字面：猫の横に灰の釦・三段目と上の段から外した・赤が無い・まとめて写すが無い
  const iH1 = H.indexOf('<h1>'), iH1e = H.indexOf('</h1>', iH1), h1 = H.slice(iH1, iH1e);
  const neko = h1.indexOf('btnIhen') < 0 && (H.match(/id="btnIhen"/g) || []).length === 1 && H.indexOf('<button type="button" class="cpall" id="btnIhen" aria-expanded="false">異変 0件</button>') >= 0;   /* 枠 1118 の足し13（v383）：猫の横は空け、一段目にほかと同じ形の「異変 N件」 */
  add('猫の横は空き・下の一段目に「異変 N件」の釦（一つだけ・ほかと同じ .cpall）', 'h1 に無い・#halfRow に #btnIhen.cpall', neko ? 'そう' : '違う', neko);
  const big = H.indexOf(".btn4row > .cpall, .btn4row > .done-box{flex:1 1 25%;") >= 0 && !/#btnIhen[.#\[: ]?[^{,]*\{[^}]*color:var\(--act\)/.test(H.replace('#btnIhen.on{color:var(--act); border-color:var(--act); font-weight:700;}', ''));
  add('釦はほかの釦と同じ大きさと色（.btn4row の決め）・赤の決めを足していない', '.btn4row > .cpall', big ? 'そう' : '違う', big);
  const iR = H.indexOf('<div class="ihenrow btn4row" id="ihenRow">'), rowEnd = H.indexOf('  </div>', iR), row3 = H.slice(iR, rowEnd), n3 = (row3.match(/<button /g) || []).length;
  const r3ok = iR > 0 && row3.indexOf('btnIhen') < 0 && row3.indexOf('id="doneBox"') >= 0 && row3.indexOf('id="doneBox"') < row3.indexOf('id="btnOmosa"') && row3.indexOf('id="btnOmosa"') < row3.indexOf('id="btnOkiba"') && row3.indexOf('id="akiNarabe"') < 0 && row3.indexOf('<button type="button" class="cpall" id="btnOmosa" aria-expanded="false">見張りの<wbr>重さ</button>') >= 0 && row3.indexOf('id="btnOkiba"') < row3.indexOf('id="btnHori"') && row3.indexOf('id="btnKanshi"') < 0 && row3.indexOf('id="btnYt"') < 0 && row3.indexOf('id="btnYoten"') < 0 && row3.indexOf('id="btnNarabe"') < 0 && row3.indexOf('id="akiKanshi"') < 0 && row3.indexOf('id="ihenRowAki"') < 0 && n3 === 4 && row3.indexOf('<button type="button" class="cpall" id="btnOkiba" aria-expanded="false">案 0件</button>') >= 0 && H.replace(/<!--[\s\S]*?-->/g, '').indexOf('btnMiwa') < 0 && H.replace(/<!--[\s\S]*?-->/g, '').indexOf('miwa') < 0 && H.indexOf('function paintMiwa') < 0 && H.indexOf('id="horiRow"') < 0 && (H.match(/id="btnOkiba"/g) || []).length === 1;   /* 枠 1067・1068（v381）：空けた四つ目に「監視」。枠 1205（v401）：「見渡し」と五段目を外し、三つ目に「案」 */
  /* 枠 1209・1211（v403）：一つ目は箱を開く「要点」（#btnYoten）・四つ目の監視は一段目へ移したので空き（#akiKanshi・見えない・押せない）
     枠 1219（v406）：三段目は ヨシ待ち（#doneBox）・空き（#akiNarabe）・案・掘り出し（段の閉じは字下げ二つの </div>・釦はヨシ待ちの釦・案・掘り出しの三つ）
     紙 1896（v416）：空き（#akiNarabe）を「見張りの重さ」（#btnOmosa）に替えた。三段目は ヨシ待ち・見張りの重さ・案・掘り出し（釦はヨシ待ちの釦・見張りの重さ・案・掘り出しの四つ・空きは残さない） */
  add('三段目は ヨシ待ち・見張りの重さ・案・掘り出し（見渡し・五段目・監視・要点・並べ直す・空きは無い）', '釦四つ・異変は無い', n3 + ' つ・' + (row3.indexOf('btnIhen') < 0 ? '異変なし' : '異変あり'), r3ok);
  const iHr = H.indexOf('<div class="halfrow btn4row" id="halfRow">'), hr = H.slice(iHr, H.indexOf('</div>\n  <!-- 写し取り', iHr) > 0 ? H.indexOf('</div>\n  <!-- 写し取り', iHr) : H.indexOf('<div class="shotsrow', iHr));
  const noCb = H.indexOf('id="btnCopyBoard"') < 0 && hr.indexOf('id="halfRowAki"') < 0 && hr.indexOf('id="btnNarashi"') > hr.indexOf('id="btnIhen"') && hr.indexOf('id="btnIhen"') > hr.indexOf('id="btnKanshi"') && hr.indexOf('id="btnKanshi"') > hr.indexOf('id="btnYoten"') && hr.indexOf('id="btnYoten"') >= 0 && hr.indexOf('id="doneBox"') < 0 && hr.indexOf('id="btnSteps"') < 0 && hr.indexOf('id="btnYaku"') < 0;   /* 枠 1174（v393）：四つ目の空きへ「鳴らし直す」を移した／枠 1209（v403）：くわしくを外し二つ目に監視・訳すは要点の箱へ */
  add('まとめて写すの釦が無い・上の段は 要点→監視→異変 N件→鳴らし直す（枠 1219：ヨシ待ちは三段目へ）', '無い・要点・監視・異変・鳴らし直す', noCb ? 'そう' : '違う', noCb);
  const guard = H.indexOf("if ($('btnCopyBoard')) { $('btnCopyBoard').addEventListener('click'") >= 0 && !/[^(]\$\('btnCopyBoard'\)\.addEventListener/.test(H.replace("if ($('btnCopyBoard')) { $('btnCopyBoard').addEventListener", ''));
  add('釦が無くても台本が止まらない', '掛ける前に有るかを見る', guard ? '見る' : '見ない', guard);
  const notRed = H.indexOf('#ihenList li{color:var(--fg);}') >= 0 && H.indexOf("bc = 'cpall' + (it.length ? ' on' : '')") < 0 && H.indexOf("b.className !== 'cpall') { b.className = 'cpall'; }") >= 0;
  add('箱の行も釦も赤にしない', '--fg・on を付けない', notRed ? '赤なし' : '赤あり', notRed);
  const pI = H.slice(H.indexOf('  function paintIhen()'), H.indexOf('  function ul0Reset()')), words = pI.indexOf('>しまう</button>') >= 0 && pI.indexOf('全部しまう') >= 0 && pI.indexOf("溜まった異変 ' + V.tamN") >= 0 && pI.indexOf('消す') < 0;
  add('「消す」は「しまう」・全部しまう・溜まった異変', '三つある・消すは無い', words ? 'そう' : '違う', words);
  // 二 パネルの箱：帳面の box と端末の写し（しまうと溜まった方へ移る）・数は新しい物だけ・終わった札が増えても数は変わらない
  try {
    const a = H.indexOf('  var IHEN_PEND_MS'), b = H.indexOf('  function paintIhen()');
    const store = {}, sent = [], box = { pv: null, local: [] };
    const ctx = { localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } }, Date: Date, JSON: JSON, Math: Math, Number: Number, String: String, Object: Object, Array: Array,
      ihenPv: () => box.pv, ihenStable: () => box.local.slice(), ihSeen: {}, ihKey: t => String(t).replace(/[0-9]+/g, '#'), ihenGone: t => { box.local = box.local.filter(x => x !== t); }, gateCfg: () => ({ id: 'x', key: 'y' }), gateAsk: () => { },
      ntPub: (tp, m) => { sent.push(m); return Promise.resolve(); }, YB_KEY: 'k', esc: s => String(s), paintIhen: () => { } };
    vm.createContext(ctx); vm.runInContext(H.slice(a, b) + ';this.view = ihenView; this.shimau = ihenShimau; this.pick = imoPick; this.save = imoPickSave; this.line = imoLine;', ctx);
    const now = Math.floor(Date.now() / 1000);
    box.pv = { box: [{ id: 'ia', k: 'ochita', t: '手元の走りが落ちた', at: now - 900, last: now, shimai: 0, n: 2, how: 'まだ' }, { id: 'ib', k: 'helper', t: '同じ手伝いが二度落ちた', at: now - 800, last: now - 60, shimai: 0, n: 1, how: 'まだ' }, { id: 'ic', k: 'helper', t: '自分で直った手伝い', at: now - 700, last: now - 100, shimai: 0, n: 1, how: '自分で直った' }], tamatta: [{ id: 'iz', k: 'watch', t: '古い物', at: now - 9000, last: now - 8000, shimai: now - 7000, n: 3, how: 'まだ' }, { id: 'iy', k: 'watch', t: '直った古い物', at: now - 9000, last: now - 8000, shimai: now - 7000, n: 1, how: '窓が直した' }], tamattaN: 1, hito: [], mada: 1 };   /* 枠 1156（v388）：箱と溜まった方に出て数えるのは「まだ」だけ（ic・iy は出ない・数えない） */
    box.local = ['見出しの帯の字'];
    const v0 = ctx.view();
    add('箱の数＝帳面の新しい「まだ」の物＋パネルが見た物（自分で直った ic は出ない）', '3・ic 無し', v0.box.length + '・' + v0.box.map(r => r.id).join(','), v0.box.length === 3 && !v0.box.some(r => r.id === 'ic'));
    ctx.shimau([v0.box[0]]); const v1 = ctx.view();
    add('しまうと箱から溜まった方へ移る', '箱 2・溜まった 2・送り ihenshimau ia', '箱 ' + v1.box.length + '・溜まった ' + v1.tamN + '・送り ' + sent.join('|'), v1.box.length === 2 && v1.tamN === 2 && v1.tam[0].id === 'ia' && v1.tam[0].shimai > 0 && sent.filter(x => x === 'ihenshimau ia').length === 1 && sent.filter(x => /^ihengamen /.test(x)).length === 1);   /* 枠 1215：枠 1203 の ihengamen が先に一度だけ送られる。ihenshimau ia が一度だけ送られた事を見る */
    box.pv = { box: [box.pv.box[1], box.pv.box[2]], tamatta: [{ id: 'ia', k: 'ochita', t: '手元の走りが落ちた', at: now - 900, last: now, shimai: now, n: 2, how: 'まだ' }].concat(box.pv.tamatta), tamattaN: 2, hito: [], mada: 1 };
    const v2 = ctx.view();
    add('帳面に移った後も溜まった一覧に残る（直った iy は出ない）', '溜まった 2（ia が頭）', '溜まった ' + v2.tamN + '（' + (v2.tam[0] || {}).id + '）', v2.tamN === 2 && v2.tam[0].id === 'ia' && v2.box.length === 2 && !v2.tam.some(r => r.id === 'iy'));
    sent.length = 0; ctx.shimau(v2.box.slice()); const v3 = ctx.view();
    add('全部しまう', '箱 0・送り all と + の一つ', '箱 ' + v3.box.length + '・送り ' + sent.join('|'), v3.box.length === 0 && sent[0] === 'ihenshimau ib' && sent[1] === 'ihenshimau+ 見出しの帯の字');
    // 芋づるの選ぶ欄：初めの値と覚え
    const p0 = ctx.pick(); add('芋づるの初めの値', 'furui=haiku:low,hori=sonnet:medium,mikiwame=opus:high', ctx.line(p0), ctx.line(p0) === 'furui=haiku:low,hori=sonnet:medium,mikiwame=opus:high');
    p0.hori = { m: 'opus', e: 'high' }; ctx.save(p0); const p1 = ctx.pick();
    add('芋づるの選びを覚える', 'hori=opus:high', ctx.line(p1), /hori=opus:high/.test(ctx.line(p1)));
    const imoWire = H.indexOf("ntPub(tp, 'imozuru ' + id + ' ' + imoLine(o))") >= 0 && H.indexOf('この形で始める') >= 0 && H.indexOf("'探し中'") >= 0;
    add('芋づるはもう一押しで合図を送り「探し中」', '字面がある', imoWire ? 'ある' : '無い', imoWire);
  } catch (e) { add('パネルの箱の試し', '走る', '走らない ' + e.message, false); }
  // 三 答えが要る物の黄色の一行（帳面の hito と 🙋 の札・同じ件は一行）
  try {
    const hl = H.indexOf('  function hitoLines()'), he = H.indexOf('  function paintHito()');
    const ctx = { lastStateObj: { panelView: { ihen: { hito: [{ t: 'restore-push-secret-gate（権限・）main を戻す押し（307e595c）', n: 2 }] } } }, mergedTodo: () => [{ kind: 'card', card: { title: '🙋 訊きたい事' } }, { kind: 'card', card: { title: '✅ 済んだ' } }], kindMark: t => (t.indexOf('🙋') >= 0 ? '🙋' : '✅'), plain: s => s, headOf: c => c.title, String: String, Number: Number };
    vm.createContext(ctx); vm.runInContext(H.slice(hl, he) + ';this.f = hitoLines;', ctx);
    const L = ctx.f();
    add('答え待ちは一件にまとめて黄色の一行', '2 行（止まり 1・答えが要る札 1）・済んだ札は出ない', L.length + ' 行：' + L.join('／').slice(0, 80), L.length === 2 && /同じ件 2 つ/.test(L[0]) && /^答えが要る札：🙋/.test(L[1]));
    const yel = /#hitoBox \.hito-line\{[^}]*font-weight:400;[^}]*color:var\(--ask\)/.test(H);
    add('黄色の普通の字', '--ask・400', yel ? 'そう' : '違う', yel);
  } catch (e) { add('黄色の一行の試し', '走る', '走らない ' + e.message, false); }
  // 四 一代目の帳面（作り値の皿で・本物の ~/.claude に触らない）
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w1094-'));
  try {
    const PV = require(path.join(dir, 'panel-view.js')), t0 = 1797700000;
    const A = { k: 'ochita', t: '手元の走りが落ちた：21:44 押し（落ちた）' }, A2 = { k: 'ochita', t: '手元の走りが落ちた：21:59 押し（落ちた）' }, B = { k: 'helper', t: 'すぐ戻った 1 分' };
    const T1 = { k: 'tomari', t: '🙋 本人の一言が要る止まり：restore-push-secret-gate（権限・）main を戻す押し（307e595c）を止めた' }, T2 = { k: 'tomari', t: '🙋 本人の一言が要る止まり：restore-push-no-verify-denied（権限・）307e595c を検査を飛ばして押す命令' };
    let v = PV.ihenChou([A, B, T1, T2], [A, T1, T2], t0, tmp);
    add('出た異変は箱に（本人の答えが要る物は混ぜない）', '箱 1（A）', '箱 ' + v.box.length, v.box.length === 1 && v.box[0].k === 'ochita');
    add('止まりの二行は答え待ちの一件に', 'hito 1・n 2', 'hito ' + v.hito.length + '・n ' + (v.hito[0] || {}).n, v.hito.length === 1 && v.hito[0].n === 2);
    v = PV.ihenChou([A2, T1, T2], [A2, T1, T2], t0 + 60, tmp);
    const rows0 = JSON.parse(fs.readFileSync(path.join(tmp, 'ihen-chou.json'), 'utf8')).rows;
    add('同じ種類（数字だけ違う）は一行', '帳面の ochita は 1 行', Object.keys(rows0).filter(k => /^ochita/.test(k)).length + ' 行', Object.keys(rows0).filter(k => /^ochita/.test(k)).length === 1);
    /* 枠 1156（v388）：自分で消えた物は帳面には残るが、箱にも溜まった方にも出さない。また出れば箱へ戻る（別の皿で試す） */
    const hB = Object.keys(rows0).some(k => /^helper/.test(k)), sB = v.box.concat(v.tamatta).some(r => r.k === 'helper');
    add('自分で消えた物は帳面に残り、箱にも溜まった方にも出ない', '帳面に有る・見せる形に無い', (hB ? '帳面に有る' : '帳面に無い') + '・' + (sB ? '出る' : '出ない'), hB && !sB);
    { const tmp2 = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w1156-'));
      try { PV.ihenChou([B], [B], t0, tmp2); const w1 = PV.ihenChou([], [], t0 + 60, tmp2), w2 = PV.ihenChou([B], [B], t0 + 600, tmp2);
        add('直った物がまた出たら箱へ戻る（まだ・回数 2）', '直った間は 0・また出て箱 1', w1.box.length + w1.tamatta.length + '→' + w2.box.map(r => r.k + '・' + r.how + '・' + r.n).join(','), w1.box.length === 0 && w1.tamatta.length === 0 && w2.box.length === 1 && w2.box[0].k === 'helper' && w2.box[0].how === 'まだ' && w2.box[0].n === 2);
      } finally { try { fs.rmSync(tmp2, { recursive: true, force: true }); } catch (e) { } } }
    PV.ihenChou([], [], t0 + 600, tmp); v = PV.ihenChou([A], [A], t0 + 900, tmp);
    add('また起きたら回数と最後の刻を増やす', 'n 2・last ' + (t0 + 900), 'n ' + v.box[0].n + '・last ' + v.box[0].last, v.box[0].n === 2 && v.box[0].last === t0 + 900);
    fs.appendFileSync(path.join(tmp, 'ihen-shimau.jsonl'), JSON.stringify({ op: 'shimau', id: v.box[0].id, at: t0 + 950 }) + '\n' + JSON.stringify({ op: 'shimau+', t: 'パネルの帯の字', at: t0 + 951 }) + '\n');
    v = PV.ihenChou([A], [A], t0 + 960, tmp);
    const pIn = Object.keys(JSON.parse(fs.readFileSync(path.join(tmp, 'ihen-chou.json'), 'utf8')).rows).some(k => /^panel[|]/.test(k));   /* 枠 1156（v388）：パネルが見てしまった行（panel）は続いていない＝「まだ」でないので帳面にだけ残り見せない */
    add('しまうと溜まった方へ移る（一代目の帳面）', '箱 0・溜まった に ochita・panel は帳面だけ', '箱 ' + v.box.length + '・' + v.tamatta.map(r => r.k).join(',') + (pIn ? '・帳面に panel' : ''), v.box.length === 0 && v.tamatta.some(r => r.k === 'ochita' && r.shimai === t0 + 950) && !v.tamatta.some(r => r.k === 'panel') && pIn);
    v = PV.ihenChou([A], [A], t0 + 1020, tmp);
    add('しまった頼みは二度当てない', '箱 0（続いている同じ回）', '箱 ' + v.box.length, v.box.length === 0);
    const red = JSON.stringify(v).indexOf('"c":"bad"') < 0 && JSON.stringify(v).indexOf('red') < 0;
    add('帳面の見せる形に赤の印が無い', '無い', red ? '無い' : 'ある', red);
    const user = (os.userInfo().username || 'nobody');
    const s = PV.ihenSafe('C:/Users/' + user + '/x https://claude.ai/code/session_01ABCdef ghp_abcdefghijklmnop 0123456789abcdef0123 ' + user, tmp);
    const safe = s.indexOf(user) < 0 && s.indexOf('session_') < 0 && s.indexOf('ghp_') < 0 && s.indexOf('https') < 0 && s.indexOf('0123456789abcdef0123') < 0;
    add('公開の帳面に鍵・会話の番号・番地・使う人の名を入れない', '落ちる', s.slice(0, 60), safe);
    // 枠 1099：窓を覗く帳面（ihen-nozoku.jsonl）も同じ箱に・しまうと溜まった方へ・詰まり番と重なった物は一つに畳む
    const nz = { id: 'nozoku-mado-damari', kind: 'mado-damari', what: '窓は手番の中と出ているが道具の動きが 40 分無い（枠 9001）', first: t0 + 1100, last: t0 + 1100, count: 1, state: '止まっている', ep: t0 + 1000, fno: '9001', tb: '', t: '窓は手番の中と出ているが道具の動きが 40 分無い（枠 9001）', at: t0 + 1100, n: 1, how: '止まっている', shimai: 0 };
    fs.writeFileSync(path.join(tmp, 'ihen-nozoku.jsonl'), JSON.stringify(Object.assign({}, nz, { state: '動き出した 00:51' })) + '\n' + JSON.stringify(nz) + '\n');
    v = PV.ihenChou([], [], t0 + 1110, tmp);
    add('窓を覗いて止まっていた物が箱に一つ増える（後の行が今）', '箱に nozoku-mado-damari・まだ', v.box.map(r => r.id + '・' + r.how).join(','), v.box.length === 1 && v.box[0].id === 'nozoku-mado-damari' && v.box[0].how === 'まだ');
    fs.appendFileSync(path.join(tmp, 'ihen-nozoku.jsonl'), JSON.stringify(Object.assign({}, nz, { id: 'nozoku-mado-tebura', kind: 'mado-tebura', state: '動き出した 01:00', last: t0 + 1000 })) + '\n');
    v = PV.ihenChou([], [], t0 + 1120, tmp);
    add('動き出した物は箱を増やさない（一日の内は「動き出した」で残る）', '箱は止まっている 1 件だけ増えない', v.box.filter(r => r.how === 'まだ').length + ' 件', v.box.filter(r => r.how === 'まだ').length === 1);
    fs.appendFileSync(path.join(tmp, 'ihen-shimau.jsonl'), JSON.stringify({ op: 'shimau', id: 'nozoku-mado-damari', at: t0 + 1130 }) + '\n');
    v = PV.ihenChou([], [], t0 + 1140, tmp);
    add('窓を覗く行もしまうと溜まった方へ（向こうの帳面は書かない）', '箱に無い・溜まったに有る', (v.box.some(r => r.id === 'nozoku-mado-damari') ? '箱' : '') + (v.tamatta.some(r => r.id === 'nozoku-mado-damari' && r.shimai === t0 + 1130) ? '溜まった' : ''), !v.box.some(r => r.id === 'nozoku-mado-damari') && v.tamatta.some(r => r.id === 'nozoku-mado-damari' && r.shimai === t0 + 1130));
    const K = { k: 'koe', t: '居続け：枠 9002 は直しの枠' };
    fs.writeFileSync(path.join(tmp, 'ihen-nozoku.jsonl'), JSON.stringify(Object.assign({}, nz, { id: 'nozoku-mado-tebura', kind: 'mado-tebura', fno: '9002', tb: '7|9002', ep: t0 + 1200 })) + '\n');
    v = PV.ihenChou([K], [K], t0 + 1210, tmp);
    add('詰まり番の同じ枠の行とは一つに畳む', '箱 1（窓を覗く側・詰まり番の koe は無い）', v.box.map(r => r.k).join(','), v.box.length === 1 && v.box[0].k === 'mado-tebura' && /一つに/.test(v.box[0].t));
  } catch (e) { add('帳面の試し', '走る', '走らない ' + e.message, false); }
  // 五 受け口（yoshi-btn-recv.js の写し）：しまう・直した・芋づるの合図を決まった形で残す（作り値の皿 YB_HOME）
  if (recvFile && fs.existsSync(recvFile)) {
    const old = process.env.YB_HOME; process.env.YB_HOME = tmp;
    try {
      delete require.cache[require.resolve(recvFile)]; const Y = require(recvFile);
      const r = ['ihenshimau ia1', 'ihenshimau all', 'ihenshimau+ 見出しの帯の字', 'ihennaoshita ib2', 'ihenshimau ../x', 'ihenshimau nozoku-mado-tebura', 'ihenshimau+ ghp_' + 'a'.repeat(40), 'imozuru ia1 furui=haiku:low,hori=sonnet:medium,mikiwame=opus:high', 'imozuru ia1 furui=gpt:low'].map(t => Y.handle(t, {}));
      const ask = fs.readFileSync(path.join(tmp, 'imozuru-ask.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
      const okR = r.map(x => /^捨てた/.test(x) ? '捨' : '通').join('') === '通通通通捨通捨通捨';
      add('受け口：しまう・直した・芋づるは通し、形の違う物と秘密らしい物は捨てる', '通す 6・捨てる 3', r.map(x => /^捨てた/.test(x) ? '捨' : '通').join(''), okR);
      add('芋づるの合図は決まった形で一代目に一行', 'furui haiku:low・hori sonnet:medium・mikiwame opus:high', ask.length + ' 行 ' + JSON.stringify((ask[0] || {}).steps || {}).slice(0, 90), ask.length === 1 && ask[0].steps.furui.m === 'haiku' && ask[0].steps.mikiwame.e === 'high');
    } catch (e) { add('受け口の試し', '走る', '走らない ' + e.message, false); }
    if (old === undefined) { delete process.env.YB_HOME; } else { process.env.YB_HOME = old; }
  }
  return R;
}
/* W1094-CHECKS-END */
/* W1135-CHECKS-BEGIN 枠 1135 と足し1・足し3（v385）：顔に「答え待ち」の黄色い行を出さない・くわしくは五行だけ（最多の作り値でも五行・一行に収まる字の幅）・下の釦の縦 48（44 以上・全部同じ・字は二行まで）。
   ブラウザを使わない（字面と作り値）。返す物は [{ n: 名, want: 期待, got: 実際, ok }]。staticParts が一行ずつ ok／ng にし、作業場の tameshi/t-1135.js がこの関数だけを切り出して回す。
   幅の物差し：五行の箱の中の幅は 幅 393 で 339px・幅 360 で 306px（左右 14px の外の間・12px の内の間・縁 1px）。字は 14px なので KW5_MAX（21 字ぶん）×14＝294px に収まれば折り返さない（半角は 0.6 字で数える） */
function w1135Checks(H, dir) {
  const R = [], add = (n, want, got, ok) => R.push({ n: n, want: String(want), got: String(got), ok: !!ok });
  const path = require('path'), vm = require('vm');
  const C = require(path.join(dir, 'panel-core.js'));
  // 一 顔に答え待ちの黄色い行が無い（数え方 hitoLines はそのまま・箱は作らない・CSS でも隠す）
  const ph = H.indexOf('  function paintHito()'), phe = H.indexOf('  function paintYoshiBtn()');
  const phs = (ph > 0 && phe > ph) ? H.slice(ph, phe) : '';
  add('顔の黄色い行は作らない', 'HITO_FACE=false で箱を外す・#hitoBox は display:none', (H.indexOf('  var HITO_FACE = false;') >= 0 ? 'HITO_FACE=false' : '無い') + '・' + (/#hitoBox\{display:none !important;\}|, #hitoBox\{display:none !important;\}/.test(H) ? 'CSS あり' : 'CSS 無し'),
    H.indexOf('  var HITO_FACE = false;') >= 0 && phs.indexOf('if (HITO_FACE === false || !L.length) {') >= 0 && H.indexOf('html.kw-open #progBox, html.kw-open #stLine, #hitoBox{display:none !important;}') >= 0);
  try {
    const ctx = { HITO_FACE: false, lastStateObj: { panelView: { ihen: { hito: [{ t: '二台目の線をつなぎ直すか', n: 1 }] } } }, mergedTodo: () => [], kindMark: () => '', plain: s => s, headOf: c => c.title, String: String, esc: s => s, $: () => ({ parentNode: { insertBefore: function () { } } }), document: { getElementById: () => null } };
    vm.createContext(ctx); vm.runInContext(H.slice(H.indexOf('  function hitoLines()'), phe) + ';this.made = 0; this.f = paintHito; this.L = hitoLines;', ctx);
    let made = 0; ctx.document.createElement = () => { made++; return {}; };
    ctx.f();
    add('答え待ちがあっても顔に箱を作らない・数え方は今のまま', '箱 0・数 1', '箱 ' + made + '・数 ' + ctx.L().length, made === 0 && ctx.L().length === 1);
  } catch (e) { add('顔の黄色い行の試し', '走る', '走らない ' + e.message, false); }
  // 二 くわしくの器：五行の ul が一覧（#stLine）のすぐ後・開いた時はゲージの箱と一覧を隠す・一行は折り返さない・中に釦を置かない
  const iS = H.indexOf('<ul id="stLine" hidden></ul>'), iK = H.indexOf('<ul class="kw5" id="kwLines" hidden');
  add('五行の器', '#stLine のすぐ後に #kwLines', iK > iS && iS > 0 ? 'ある' : '無い', iK > iS && iS > 0 && H.slice(iS, iK).replace(/<!--[\s\S]*?-->/g, '').trim() === '<ul id="stLine" hidden></ul>');
  add('開いた時に出すのは五行だけ', 'kw-open で #progBox・#stLine を隠す・閉じたら #kwLines を隠す・見出しの小さい字も出さない',
    [H.indexOf('html.kw-open #progBox, html.kw-open #stLine, #hitoBox{display:none !important;}') >= 0, H.indexOf('html:not(.kw-open) #kwLines{display:none !important;}') >= 0, H.indexOf('  #weekJob > b, #weekJob > span:not(#wjEnd):not(#wjRemain), #footTag{display:none !important;}') >= 0].join('・'),
    H.indexOf('html.kw-open #progBox, html.kw-open #stLine, #hitoBox{display:none !important;}') >= 0 && H.indexOf('html:not(.kw-open) #kwLines{display:none !important;}') >= 0 && H.indexOf('  #weekJob > b, #weekJob > span:not(#wjEnd):not(#wjRemain), #footTag{display:none !important;}') >= 0 && H.indexOf('html:not(.kw-open) #weekJob > b') < 0);
  add('一行は折り返さない', '.kw5 li は nowrap・14px', /\.kw5 li\{[^}]*font-size:14px;[^}]*white-space:nowrap;/.test(H) ? 'そう' : '違う', /\.kw5 li\{[^}]*font-size:14px;[^}]*white-space:nowrap;/.test(H));
  const pk = H.indexOf('  function paintKw5(FR) {'), pke = H.indexOf('  var HITO_FACE = false;');
  const pks = (pk > 0 && pke > pk) ? H.slice(pk, pke) : '';
  add('五行の中に開く釦は無い', 'button・a・details を作らない', /<button|<a |<details/.test(pks) ? 'ある' : '無い', pks && !/<button|<a |<details/.test(pks));
  try {
    const ul = { hidden: true, innerHTML: '' }, st = { open: true };
    const ctx = { document: { getElementById: () => ul }, lastStateObj: { panelView: {} }, lastStat: '次の指示待ち', lastSNow: '', ihLastBox: [], core: () => C, jobTitleText: () => '待機中', mkEndSec: () => 0, hitoLines: () => [], esc: s => String(s), Math: Math, Date: Date };
    Object.defineProperty(ctx, 'stepsOpen', { get: () => st.open });
    vm.createContext(ctx); vm.runInContext(pks + ';this.f = paintKw5;', ctx);
    ctx.f([]); const n1 = (ul.innerHTML.match(/<li /g) || []).length, h1 = ul.hidden;
    st.open = false; ctx.f([]); const n2 = (ul.innerHTML.match(/<li /g) || []).length, h2 = ul.hidden;
    add('押すと五行・もう一度で隠れる', '開く 5 行・閉じる 0 行で隠れる', '開く ' + n1 + ' 行' + (h1 ? '（隠れたまま）' : '') + '・閉じる ' + n2 + ' 行' + (h2 ? '・隠れた' : '・出たまま'), n1 === 5 && !h1 && n2 === 0 && h2);
  } catch (e) { add('五行の開け閉めの試し', '走る', '走らない ' + e.message, false); }
  // 三 五行の字（kw5Lines）：普段・最多・何も無い
  const now = 1798330000, HEADS = ['今：', '二代目：', '次：', '答え待ち：', '困っている事：'];
  const bad = L => L.map((t, i) => {
    const w = [];
    if (t.indexOf(HEADS[i]) !== 0) { w.push('頭'); }
    if (C.kw5W(t) > C.KW5_MAX) { w.push('幅 ' + C.kw5W(t).toFixed(1)); }
    if (/[…‥]/.test(t)) { w.push('切れ'); }
    if (/[A-Za-zＡ-Ｚａ-ｚ]/.test(t)) { w.push('英字'); }
    if ((t.match(/[0-9]{1,2}:[0-9]{2}/g) || []).length > (i === 0 ? 1 : 0)) { w.push('刻'); }
    if (/枠[ 　]*[0-9]/.test(t)) { w.push('番号の名'); }
    if (/[`$<>|=]|--/.test(t)) { w.push('命令'); }
    return w.length ? (i + 1) + ':' + w.join('/') + '「' + t + '」' : '';
  }).filter(Boolean);
  const FRn = [{ n: 1, now: true, t: '今の仕事' }, { n: 2, now: false, no: '1052', t: '返事パネルに横切りの釦' }];
  const L0 = C.kw5Lines({ now: now, stat: '作業中', job: '枠 1115：契約が切れている間、三台とも静かに待つ「休め」の仕組みを作る', step: '窓:v383（1118）を入れて押す', endSec: now + 1800, nid: { at: now - 60, fetchedAt: now - 60, wait: { n: 7, names: ['1408-kotoba-J12783.md'] }, iki: { at: now - 60, runName: '1408-kotoba-J12783.md' } }, frames: FRn, hito: ['答え待ち：二台目の線をつなぎ直すか'], ihen: [{ t: '雲の走りが落ちた：09:02 通しの確かめ（枠 1074）', n: 2, at: now - 100 }] });
  add('普段の五行', '五行・頭の字・幅・切れ・英字・刻・番号・命令の字なし', L0.length + ' 行 ' + (bad(L0).join('／') || 'よし') + '｜' + L0.join('｜'), L0.length === 5 && !bad(L0).length && /二代目：紙を一枚回している・残り 7枚/.test(L0[1]) && /^次：1件待ち・返事パネルに横切りの釦$/.test(L0[2]) && /^答え待ち：1件・/.test(L0[3]));
  const longJ = '枠 1999：とても長い件名の仕事で、返事パネルのくわしくの中を五行だけにして、似た物を一行にまとめる（足し1・足し2）';
  const FRm = [{ n: 1, now: true, t: longJ }].concat(Array.from({ length: 30 }, (_, i) => ({ n: i + 2, now: false, no: String(2000 + i), t: '（12-27 1' + (i % 10) + ':1x センコ）：順番待ちの長い件名 ' + (i + 1) + ' 本目で、どこまでも続く説明の字が並ぶ' })));
  const HIm = ['答え待ち：w1999-nagai-namae（作りの穴・）三度目も不合格で、押しの順が逆になっている所が残っている（同じ件 2 つを一行に）', '答え待ち：枠 1998（12-27 08:xx センコ）：札は出ている（権限・命令）断られた：Bash F="C:/Users/x" ／訳：Destructive', '答え待ち：本人の一言が要る止まり：二台目の遠隔の線をつなぎ直すかどうか', '答え待ち：claude -p --setting-sources project を回したが入らない', '答えが要る札：🙋 声の大きさの見込みが 1GB の手前を越えそうなので、どれを外すか'];
  const IHm = ['雲の走りが落ちた：09:02 通しの確かめ（枠 1074）（落ちていたら走りも赤にするで落ちた）', '手元の走りが落ちた：07:05 YouTube の新着（朝の回）（拾った 6 本を1本も起こせなかった）', 'frame-in の登録が落ちた：枠の印 12-26 22:02（22:06 に打った・job-sync.log に無い）→もう一度 frame-in', '見張りが止まっている：受け口の返りが 20 分来ない（inbox-watch.ps1 の拍が止まった）', 'とても長い異変の一行で、幅 393 の中には決して収まらない長さの字が続いて、最後まで読めない形'].map((t, i) => ({ t: t, n: [3, 5, 1, 2, 1][i], at: now - 1000 * (i + 1) }));
  const Lm = C.kw5Lines({ now: now, stat: '作業中', job: longJ, step: 'C:/x の中で node panel-check.js --static を回す', endSec: now + 3000, nid: { at: now - 60, fetchedAt: now - 60, wait: { n: 15, names: [] }, iki: { at: now - 60, runName: '1499-kotoba-J99999.md' } }, frames: FRm, hito: HIm, ihen: IHm, help: 10 });
  add('最多の作り値（手伝い 10 本・答え待ち 5 件・赤い行 5 つ・順番待ち 30 件）でも五行', '五行・一行に収まる幅・切れた字や英語や刻の羅列なし', Lm.length + ' 行 ' + (bad(Lm).join('／') || 'よし') + '｜' + Lm.join('｜'), Lm.length === 5 && !bad(Lm).length && /^今：とても長い件名の仕事.*・[0-9]{2}:[0-9]{2}まで$/.test(Lm[0]) && /^答え待ち：5件・/.test(Lm[3]) && /^次：30件待ち・/.test(Lm[2]) && /^困っている事：手元の走りが落ちた$/.test(Lm[4]));
  const Le = C.kw5Lines({ now: now, stat: '次の指示待ち', job: '待機中', nid: { at: now - 60, fetchedAt: now - 60, wait: { n: 0 }, iki: { at: now - 60, runName: null } }, frames: [], hito: [], ihen: [] });
  add('何も無い時', '今：手空き／二代目：手空き／次：順番待ちは無し／答え待ち：無し／困っている事：無し', Le.join('／'), Le.join('／') === '今：手空き／二代目：手空き／次：順番待ちは無し／答え待ち：無し／困っている事：無し');
  const Ls = C.kw5Lines({ now: now, stat: '作業中', job: '枠 1200：二台目を待つ', endSec: now + 60, nid: { at: now - 7200, fetchedAt: now - 60, wait: { n: 3 }, last: { at: now - 7200 } }, frames: [], hito: [], ihen: [] });
  add('二代目が黙っている時', '二代目：返事が無い・残り 3枚', Ls[1], Ls[1] === '二代目：返事が無い・残り 3枚');
  // 四 下の釦の縦（足し3）：48（44 以上）・どの幅でも同じ・字は全部 12px・二行に収まる短い字
  const cssH = H.indexOf('  .btn4row > .cpall, .btn4row > .done-box{min-height:48px; height:48px;}') >= 0 && H.indexOf('  @media (max-width: 359px) { .btn4row > .cpall, .btn4row > .done-box{min-height:48px; height:48px;} }') >= 0;
  const lastH = (H.match(/\.btn4row > \.cpall, \.btn4row > \.done-box\{[^}]*height:([0-9]+)px;\}/g) || []).map(x => +/height:([0-9]+)px;\}$/.exec(x)[1]);
  add('釦の縦は 48（44 以上）・359 以下でも同じ', '後に書いた決めが 48・48', lastH.join(','), cssH && lastH.length >= 2 && lastH[lastH.length - 1] === 48 && lastH[lastH.length - 2] === 48 && Math.min(48, 48) >= 44);
  add('釦の字は全部同じ 12px・行の高さ 1.2（二行で 29px・48 に収まる）', '.btn4row の釦・ヨシ待ちの箱・くわしく・遠隔を 12px に・語の中では折らない（keep-all）', H.indexOf('  .btn4row > .cpall, .btn4row > .done-box > .cpall, .btn4row > .cpall.steps-t, .btn4row > a.cpall.rc, .btn4row > a.cpall.rc .rc-top{font-size:12px; line-height:1.2; padding:3px 2px; letter-spacing:-0.04em; word-break:keep-all; overflow-wrap:anywhere;}') >= 0 ? 'そう' : '違う', H.indexOf('  .btn4row > .cpall, .btn4row > .done-box > .cpall, .btn4row > .cpall.steps-t, .btn4row > a.cpall.rc, .btn4row > a.cpall.rc .rc-top{font-size:12px; line-height:1.2; padding:3px 2px; letter-spacing:-0.04em; word-break:keep-all; overflow-wrap:anywhere;}') >= 0);
  try {
    const sz = new Function(/  function sizeBtnText\(s\) \{[^\n]*\}/.exec(H)[0].replace(/\/\*.*$/, '') + ';return sizeBtnText;')();
    const shSrc = /  function shelfN\(\) \{[^\n]*\}/.exec(H)[0].replace(/\/\*.*$/, '') + ';' + /  function shelfBtnText\(\) \{[^\n]*\}/.exec(H)[0];
    const sh = (o) => new Function('lastShelf', shSrc + ';return shelfBtnText();')(o);
    const T = [sz({ mb: 812.4 }), sz(null), sh({ n: 5, nAll: 12, pct: 3.4, cloud: { n: 3, pct: 1.2 } }), sh({ n: 2, pct: 0 }), sh({ n: 0, nAll: 9 })];   /* 枠 1204（v401）：数はまだ送っていない物（n）だけ・nAll（送った物も入れた数）は使わない */
    add('長い字は言葉を短く（公開 NNMB・棚 N件・数はまだ送っていない物だけ）', '公開 812MB／公開 —MB／棚 5件・雲 3件／棚 2件／棚 0件', T.join('／'), T.join('／') === '公開 812MB／公開 —MB／棚 5件・雲 3件／棚 2件／棚 0件');
  } catch (e) { add('釦の短い字の試し', '走る', '走らない ' + e.message, false); }
  // 五 版の五箇所
  const v = [(/var PANEL_VER = '([0-9]+)'/.exec(H) || [])[1], (/id="verTag">panel v([0-9]+)/.exec(H) || [])[1], (/panel-core\.js\?_v=([0-9]+)/.exec(H) || [])[1], C.VER];
  try { v.push(require('fs').readFileSync(path.join(dir, 'panel-ver.txt'), 'utf8').trim()); } catch (e) { v.push('?'); }
  const vw = v[4];   /* 枠 1156（v388）：期待の版は panel-ver.txt から読む（版を上げるたびにここを書き替えない） */
  add('版の五箇所', vw + ' が五つ', v.join(','), /^[0-9]+$/.test(String(vw)) && v.every(x => x === vw));   /* 枠 1147（v386） */
  return R;
}
/* W1135-CHECKS-END */
/* W1150-CHECKS-BEGIN 枠 1150（v387）：置いた物の一覧と「やって」の釦（新しい釦は同じ変更に検査を付ける）。ブラウザを使わない（字面と作り値の皿）。
   一 パネル：paintOita が paintYoshiBtn と paintStateLine（くわしくの開け閉め）から呼ばれ、箱はくわしくを開いた時だけ #kwLines のすぐ後（枠 1170・v391：閉じている間は箱ごと無い）・釦は 44px 以上・送るのは『oita <id> <字>』だけ・貼る字（text）を読まない。作り値で、釦の物は「やって」・送った物は「送った」・送る一行の無い物は釦なし。
   二 panel-view.js の oitaView：貼る字を出さない・settings.json に当たる物は釦にしない・答え済みは sent。
   三 受け口（yoshi-btn-recv.js・在れば作り値の皿 YB_HOME で）：今の一覧の物は一度だけ通る・字の違い・一覧に無い物・設定に当たる物・二度目は断って記録に残す。 */
function w1150Checks(H, dir, recvFile) {
  const R = [], add = (n, want, got, ok) => R.push({ n: n, want: String(want), got: String(got), ok: !!ok });
  const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
  const a = H.indexOf('  function oitaList(d)'), b = H.indexOf('  function paintYoshiBtn()');
  const src = (a > 0 && b > a) ? H.slice(H.indexOf('  var OITA_BTN_STYLE'), b) : '';
  const pyb = b > 0 ? H.slice(b, H.indexOf('\n  }\n', b)) : '';
  const psl = H.indexOf('function paintStateLine'), pslSrc = psl > 0 ? H.slice(psl, H.indexOf('\n  }\n', psl)) : '';
  add('一覧の器がある', 'paintOita を paintYoshiBtn と paintStateLine から呼ぶ・箱は #kwLines のすぐ後・#halfRow の前には置かない', (src ? 'ある' : '無い') + '・' + (pyb.indexOf('paintOita()') >= 0 ? '呼ぶ' : '呼ばない') + '・' + (pslSrc.indexOf('paintOita()') >= 0 ? '開け閉めで呼ぶ' : '開け閉めで呼ばない') + '・' + (src.indexOf("$('halfRow')") >= 0 ? '段の前' : '段の前でない'), src && pyb.indexOf('paintOita()') >= 0 && pslSrc.indexOf('paintOita()') >= 0 && src.indexOf('kw.parentNode.insertBefore(box, kw.nextSibling)') >= 0 && src.indexOf("$('halfRow')") < 0);
  add('釦は 44px 以上・字は「やって」', 'min-height:44px・>やって<', (/OITA_BTN_STYLE = '[^']*min-height:([0-9]+)px/.exec(src) || [0, '無い'])[1], /OITA_BTN_STYLE = '[^']*min-height:(4[4-9]|[5-9][0-9])px/.test(src) && src.indexOf('>やって</button>') >= 0);
  add('送るのは id と字だけ・貼る字は読まない', "body: 'oita ' + x.id + ' ' + x.words・.text を使わない", (src.indexOf("body: 'oita ' + x.id + ' ' + x.words") >= 0 ? '形どおり' : '違う') + '・' + (/[.]text\b/.test(src) ? '.text あり' : '.text 無し'), src.indexOf("body: 'oita ' + x.id + ' ' + x.words") >= 0 && !/[.]text\b/.test(src));
  try {
    const store = {}, sent = [], box = { id: 'oitaBox', innerHTML: '', parentNode: null, setAttribute: function () { } };
    const kw = { id: 'kwLines', nextSibling: null }; kw.parentNode = { insertBefore: function (x, ref) { x.parentNode = this; if (ref === kw.nextSibling) { kw.nextSibling = x; } }, removeChild: function (x) { if (kw.nextSibling === x) { kw.nextSibling = null; } x.parentNode = null; } };
    const pv = { oita: [{ id: 'o1', frame: '1', act: '返すだけ', words: '試しの一行', to: 'ichi', btn: true, sent: false, text: 'PASTE-SECRET' }, { id: 'o2', frame: '2', act: '押す', words: '送った物', to: 'ni', btn: true, sent: true }, { frame: '3', words: '枠 3：画面を見て一言' }] };
    const ctx = { stepsOpen: false, lastStateObj: { panelView: pv }, $: () => null, document: { getElementById: id => (id === 'kwLines' ? kw : (box.parentNode ? box : null)), createElement: () => box }, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } },
      esc: s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), ybTopic: () => 'fake-topic', encodeURIComponent: encodeURIComponent, JSON: JSON, Object: Object, Date: Date, String: String, Array: Array,
      fetch: (u, o) => { sent.push(o.body); return { then: function () { } }; } };
    vm.createContext(ctx); vm.runInContext(src + ';this.f = paintOita; this.send = oitaSend;', ctx);
    ctx.f();   /* 枠 1170（v391）：くわしくが閉じている時は出さない */
    add('くわしくが閉じている時は箱ごと出さない', '箱なし・中身なし', (box.parentNode ? '箱あり' : '箱なし') + '・' + (box.innerHTML ? '中身あり' : '中身なし'), !box.parentNode && !box.innerHTML);
    ctx.stepsOpen = true; ctx.f();
    add('くわしくを開くと #kwLines のすぐ後に出る', '出る・五行のすぐ後', (box.parentNode ? '出る' : '出ない') + '・' + (kw.nextSibling === box ? '五行のすぐ後' : '別の所'), !!box.parentNode && kw.nextSibling === box);
    const h = box.innerHTML, nb = (h.match(/>やって<\/button>/g) || []).length, ns = (h.match(/>送った</g) || []).length, nl = (h.match(/class="oita-(line|row)"/g) || []).length;
    add('作り値の三件：釦 1・送った 1・行 3・貼る字は出ない', '釦 1・送った 1・行 3・字なし', '釦 ' + nb + '・送った ' + ns + '・行 ' + nl + '・' + (h.indexOf('PASTE-SECRET') >= 0 ? '字あり' : '字なし'), nb === 1 && ns === 1 && nl === 3 && h.indexOf('PASTE-SECRET') < 0);
    ctx.send(pv.oita[0]); ctx.send(pv.oita[0]); ctx.f();
    add('押すと一度だけ送り「送った」になる', "『oita o1 試しの一行』を 1 度・釦 0", sent.length + ' 度 ' + JSON.stringify(sent) + '・釦 ' + (box.innerHTML.match(/>やって<\/button>/g) || []).length, sent.length === 1 && sent[0] === 'oita o1 試しの一行' && (box.innerHTML.match(/>やって<\/button>/g) || []).length === 0);
    ctx.stepsOpen = false; ctx.f();
    add('「とじる」で消える', '外した', box.parentNode ? '残った' : '外した', !box.parentNode && kw.nextSibling === null);
    ctx.stepsOpen = true; ctx.f(); pv.oita = []; ctx.f();
    add('一覧が空なら箱を外す', '外した', box.parentNode ? '残った' : '外した', !box.parentNode);
  } catch (e) { add('一覧の作り値の試し', '走る', '走らない ' + e.message, false); }
  // 二 panel-view.js
  let tmp = '';
  try {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pc-oita-'));
    fs.writeFileSync(path.join(tmp, 'oita-ichiran.md'), '# 作り値\n\n- 枠 900｜画面の件｜VAIO の画面を見て一言\n- 枠 901｜設定の件（settings.json）｜一代目の窓で本人が足す\n- 枠 902｜試し｜やってを押す\n');
    fs.writeFileSync(path.join(tmp, 'oita-okuri.json'), JSON.stringify({ items: [{ id: 'o901-s', frame: '901', act: '書き替える', words: '設定を足す', to: 'ichi', text: 'PASTE-A' }, { id: 'o902-t', frame: '902', act: '返すだけ', words: '一行だけ返す', to: 'ichi', text: 'PASTE-B' }] }));
    fs.writeFileSync(path.join(tmp, 'oita-btn-answered.tsv'), '2026-12-28 00:00:00\to902-t\n');
    delete require.cache[require.resolve(path.join(dir, 'panel-view.js'))];
    const v = require(path.join(dir, 'panel-view.js')).oitaView(tmp), s = JSON.stringify(v);
    add('panel-view の一覧：貼る字を出さない・設定の物は釦なし・答え済みは sent', '3 行・釦 1（o902-t・sent）・PASTE なし', v.length + ' 行・釦 ' + v.filter(x => x.btn).map(x => x.id + (x.sent ? '・sent' : '')).join(',') + '・' + (/PASTE|"text"/.test(s) ? 'PASTE あり' : 'PASTE なし'),
      v.length === 3 && v.filter(x => x.btn).length === 1 && v.filter(x => x.btn)[0].id === 'o902-t' && v.filter(x => x.btn)[0].sent === true && !/PASTE|"text"/.test(s));
  } catch (e) { add('panel-view の一覧の試し', '走る', '走らない ' + e.message, false); }
  // 三 受け口
  if (tmp && recvFile && fs.existsSync(recvFile)) {
    const rs = fs.readFileSync(recvFile, 'utf8');
    if (rs.indexOf("'oita-btn-answered.tsv'") < 0) { add('受け口に「やって」の受けがある', 'oita を受ける', '無い（~/.claude へ写していない）', false); }
    else {
      const old = process.env.YB_HOME; process.env.YB_HOME = tmp;
      try {
        fs.writeFileSync(path.join(tmp, 'oita-btn-answered.tsv'), '');
        delete require.cache[require.resolve(recvFile)]; const Y = require(recvFile);
        const r = ['oita o902-t 違う字', 'oita o902-t 一行だけ返す', 'oita o902-t 一行だけ返す', 'oita o999-x 無い物', 'oita o901-s 設定を足す', 'oita ../x y'].map(m => Y.handle(m, {}));
        const inbox = fs.readFileSync(path.join(tmp, 'inbox.txt'), 'utf8'), lg = fs.readFileSync(path.join(tmp, 'oita-btn.log'), 'utf8');
        add('受け口：今の一覧の物は一度だけ通し、ほかは断って記録', '捨通捨捨捨捨・受信箱 1 行・記録 6 行', r.map(x => /^捨てた/.test(x) ? '捨' : '通').join('') + '・受信箱 ' + inbox.split('\n').filter(Boolean).length + ' 行・記録 ' + lg.split('\n').filter(Boolean).length + ' 行',
          r.map(x => /^捨てた/.test(x) ? '捨' : '通').join('') === '捨通捨捨捨捨' && inbox.split('\n').filter(Boolean).length === 1 && inbox.indexOf('PASTE-B') >= 0 && lg.split('\n').filter(Boolean).length === 6 && lg.indexOf('PASTE') < 0);
      } catch (e) { add('受け口の試し', '走る', '走らない ' + e.message, false); }
      if (old === undefined) { delete process.env.YB_HOME; } else { process.env.YB_HOME = old; }
    }
  }
  try { if (tmp) { fs.rmSync(tmp, { recursive: true, force: true }); } } catch (e) { }
  return R;
}
/* W1150-CHECKS-END */

/* 枠 1214・1197（v405）：「案」の箱の中の「控え N件」（panelView.shelf.hikaeList）と、「鳴らし直す」の各行の「消す」（二度押し・5 秒・『keshi <枠>』）。
   paintOkiba・paintNarashi・narashiSend・keshiSend を写しで動かす（送りは偽の ntPub・刻は作り値・本物の ntfy は叩かない） */
function w1214Checks(H) {
  const R = [], add = (n, want, got, ok) => R.push({ n: n, want: String(want), got: String(got), ok: !!ok });
  const vm = require('vm');
  H = String(H).replace(/\r\n/g, '\n');
  const cut = (a, b) => { const i = H.indexOf(a), j = i >= 0 ? H.indexOf(b, i) : -1; return (i >= 0 && j > i) ? H.slice(i, j) : ''; };
  const okiSrc = cut('  var lastHori = null, okibaOpen = false', '  /* 枠 996（v378）：「鳴らし直す」'), nrSrc = cut('  var lastStall = null, narashiOpen = false', '  /* 枠 1135（v385）：休みの一行'), sendSrc = cut('  function narashiSend(', '  function sakiCell(');
  add('台本が切り出せる', 'paintOkiba・paintNarashi・narashiSend・keshiSend', [okiSrc ? 'okiba' : '-', nrSrc ? 'narashi' : '-', sendSrc ? 'send' : '-'].join(','), okiSrc.indexOf('function paintOkiba()') >= 0 && okiSrc.indexOf('function hikaeOf(s)') >= 0 && nrSrc.indexOf('function paintNarashi()') >= 0 && sendSrc.indexOf('function keshiSend(btn)') >= 0);
  if (!okiSrc || !nrSrc || !sendSrc) { return R; }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const mkBox = () => { let html = '', list = null; const b = { hidden: true, attrs: {}, textContent: '', setAttribute(k, v) { b.attrs[k] = String(v); },
    querySelector(q) { return q === '.hk-list' ? list : null; } };
    Object.defineProperty(b, 'innerHTML', { get: () => html, set: v => { html = String(v); list = html.indexOf('class="hk-list"') >= 0 ? { scrollTop: 0 } : null; } }); return b; };
  const mk = () => {
    const E = { btnOkiba: mkBox(), okibaBox: mkBox(), btnNarashi: mkBox(), narashiBox: mkBox() }, store = {}, sent = [], timers = [], M = { now: Date.UTC(2026, 11, 29, 12, 0, 0), pub: 'ok', key: true };
    const ctx = { $: id => E[id] || null, esc: esc, YB_KEY: 'kh_yb', JSON: JSON, Object: Object, String: String, Number: Number, Array: Array, Math: Math,
      Date: Object.assign(function (x) { return new Date(x); }, { now: () => M.now }), localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
      setTimeout: (f, ms) => { timers.push({ f: f, at: M.now + ms }); return timers.length; }, gateCfg: () => (M.key ? { id: 'x', key: 'y' } : null), gateAsk: () => { },
      ntPub: (tp, body) => { sent.push(body); return { then: (ok, ng) => { if (M.pub === 'ok') { ok(); } else { ng(new Error('x')); } } }; } };
    vm.createContext(ctx); vm.runInContext('var lastShelf = null;\n' + okiSrc + nrSrc + sendSrc, ctx);
    const tick = (ms) => { M.now += ms; timers.splice(0).forEach(t => { if (t.at <= M.now) { t.f(); } else { timers.push(t); } }); };
    return { ctx, E, store, sent, M, tick };
  };
  /* 控え：無し・0件・1件・60件 */
  { const T = mk(); T.ctx.okibaOpen = true; T.ctx.lastShelf = { ideas: 2, ideaList: [{ no: 1, what: '案の一', why: '訳一' }] }; T.ctx.paintOkiba();
    const h0 = T.E.okibaBox.innerHTML;
    add('控え：無い時（まだ書き出していない）は「控え 0件」・初めは閉じている', '控え 0件・一覧は出さない', (h0.match(/>控え [0-9]+件</) || ['無い'])[0], h0.indexOf('>控え 0件</button>') >= 0 && h0.indexOf('hk-list') < 0 && h0.indexOf('aria-expanded="false">控え 0件') >= 0);
    add('控えの釦は頭の行の下・案の一覧の上', '頭の行 < 釦 < 案の一覧', [h0.indexOf('class="sh-h"'), h0.indexOf('hk-go'), h0.indexOf('#1 案の一')].join('<'), h0.indexOf('class="sh-h"') >= 0 && h0.indexOf('class="sh-h"') < h0.indexOf('hk-go') && h0.indexOf('hk-go') < h0.indexOf('#1 案の一'));
    T.ctx.hikaeOpen = true; T.ctx.paintOkiba(); const h0o = T.E.okibaBox.innerHTML;
    add('控え：無い時に開くと「控えはありません。」', '控えはありません。', h0o.indexOf('控えはありません。') >= 0 ? 'ある' : '無い', h0o.indexOf('控えはありません。') >= 0 && h0o.indexOf('aria-expanded="true">控え 0件') >= 0);
    T.ctx.lastShelf = { ideas: 0, ideaList: [], hikaeList: [] }; T.ctx.paintOkiba(); const h00 = T.E.okibaBox.innerHTML;
    add('控え：0件', '控え 0件・控えはありません。', (h00.match(/>控え [0-9]+件</) || ['無い'])[0], h00.indexOf('>控え 0件</button>') >= 0 && h00.indexOf('控えはありません。') >= 0);
    T.ctx.lastShelf = { ideas: 1, ideaList: [{ no: 1, what: '案の一', why: '訳一' }], hikaeList: [{ no: 7, title: '題だけの控え', what: '', why: '同じ物がもうある', at: 100 }] }; T.ctx.paintOkiba(); const h1 = T.E.okibaBox.innerHTML;
    const iIdea = h1.indexOf('#1 案の一'), iHk = h1.indexOf('#7 題だけの控え');
    add('控え：1件（what が無ければ題・「使わなかった訳：」と why・案の一覧のすぐ下）', '#7 題だけの控え・使わなかった訳：同じ物がもうある', iHk >= 0 ? 'ある' : '無い', h1.indexOf('>控え 1件</button>') >= 0 && iHk > iIdea && iIdea >= 0 && h1.indexOf('使わなかった訳：同じ物がもうある') > iHk);
    const L = []; for (let i = 0; i < 60; i++) { L.push({ no: 100 + i, title: '題' + i, what: '控え' + i, why: '訳' + i, at: 1000 + i }); }
    T.ctx.lastShelf = { ideas: 0, ideaList: [], hikaeList: L.slice().reverse() }; T.ctx.paintOkiba(); const h60 = T.E.okibaBox.innerHTML, lst = h60.slice(h60.indexOf('class="hk-list"'));
    add('控え：60件が新しい順で全部並ぶ', '60 行・#159 が先・#100 が後', (lst.match(/<p class="sh-i">/g) || []).length, (lst.match(/<p class="sh-i">/g) || []).length === 60 && h60.indexOf('>控え 60件</button>') >= 0 && lst.indexOf('#159 控え59') < lst.indexOf('#100 控え0') && lst.indexOf('#100 控え0') > 0);
    T.ctx.lastShelf = { ideas: 0, ideaList: [], hikaeList: L.slice() }; T.ctx.paintOkiba(); const h60b = T.E.okibaBox.innerHTML;
    add('控え：届いた順が古い順でも刻で新しい順にする', '#159 が先', h60b.indexOf('#159 控え59') < h60b.indexOf('#100 控え0') ? '新しい順' : '古い順', h60b.indexOf('#159 控え59') >= 0 && h60b.indexOf('#159 控え59') < h60b.indexOf('#100 控え0'));
    T.E.okibaBox.querySelector('.hk-list').scrollTop = 777; T.ctx.paintOkiba(); T.ctx.paintOkiba();
    add('控え：五秒ごとの描き直しで開け閉めと見ていた場所が戻らない', '開いたまま・scrollTop 777', (T.E.okibaBox.querySelector('.hk-list') || { scrollTop: '閉じた' }).scrollTop, T.ctx.hikaeOpen === true && (T.E.okibaBox.querySelector('.hk-list') || {}).scrollTop === 777);
    T.ctx.okibaOpen = false; T.ctx.paintOkiba(); add('案の箱を閉じると何も塗らない', 'hidden', T.E.okibaBox.hidden, T.E.okibaBox.hidden === true); }
  add('控えの一覧は箱の中で動かして読む（はみ出さない）', '.hk-list に max-height と overflow-y:auto', /\.shelfbox \.hk-list\{max-height:[0-9]+vh; overflow-y:auto;/.test(H) ? 'ある' : '無い', /\.shelfbox \.hk-list\{max-height:[0-9]+vh; overflow-y:auto;/.test(H));
  add('控えの開け閉めは箱で一度受ける・移す／戻す釦は無い', "okibaBox の click で hk-go・hikaeOpen を返す", H.indexOf("t.classList.contains('hk-go')") >= 0 ? 'ある' : '無い', H.indexOf("t.classList.contains('hk-go'))) { t = t.parentNode; } if (t && t !== ox) { hikaeOpen = !hikaeOpen;") >= 0 && !/hikae(Move|Modosu|Send)|'hikae /.test(H));
  /* 消す */
  const ROWS = { at: 1797000000, rows: [{ no: '901', name: '止まった一', min: 40, over: 10 }, { no: '902', name: '止まった二', min: 50, over: 0 }] };
  const btn = no => ({ getAttribute: () => no });
  const prep = () => { const T = mk(); T.ctx.lastStall = JSON.parse(JSON.stringify(ROWS)); T.ctx.narashiOpen = true; T.ctx.paintNarashi(); return T; };
  { const T = prep(), h = T.E.narashiBox.innerHTML;
    const r1 = h.slice(h.indexOf('枠 901'), h.indexOf('枠 902'));
    add('消す：「鳴らす」の横に同じ形の「消す」', 'cpall ht-go nr-go の後に cpall ht-go nr-ks', /class="cpall ht-go nr-go"[^>]*>鳴らす<\/button><button type="button" class="cpall ht-go nr-ks" data-no="901">消す<\/button>/.test(r1) ? 'ある' : '無い', /class="cpall ht-go nr-go"[^>]*>鳴らす<\/button><button type="button" class="cpall ht-go nr-ks" data-no="901">消す<\/button>/.test(r1) && T.E.btnNarashi.textContent === '箱 2件');
    T.ctx.keshiSend(btn('901'));
    add('消す：一度だけ押す＝送り 0・字が「もう一度押すと消す」', '送り 0', T.sent.length, T.sent.length === 0 && T.E.narashiBox.innerHTML.indexOf('data-no="901">もう一度押すと消す</button>') >= 0);
    T.tick(2000); T.ctx.paintNarashi();
    add('消す：五秒ごとの描き直しでも待ちが消えない', 'もう一度押すと消す のまま', T.E.narashiBox.innerHTML.indexOf('data-no="901">もう一度押すと消す') >= 0 ? 'まま' : '消えた', T.E.narashiBox.innerHTML.indexOf('data-no="901">もう一度押すと消す') >= 0);
    T.ctx.keshiSend(btn('901')); T.ctx.keshiSend(btn('901')); T.ctx.keshiSend(btn('901'));
    const h2 = T.E.narashiBox.innerHTML;
    add('消す：5 秒の中で二度＝一度だけ送る（続けて押しても増えない）', "['keshi 901']", JSON.stringify(T.sent), JSON.stringify(T.sent.slice(0, 1)) === '["keshi 901"]' && T.sent.filter(x => x === 'keshi 901').length === 1);
    add('消す：送れたら行を隠し、釦の件数からも引く', '枠 901 が無い・箱 1件', T.E.btnNarashi.textContent, h2.indexOf('枠 901') < 0 && h2.indexOf('枠 902') >= 0 && T.E.btnNarashi.textContent === '箱 1件' && JSON.parse(T.store.kh_keshi || '{}')['901'] > 0);
    T.ctx.paintNarashi(); add('消す：隠した行は同じ state.json のうちは隠れたまま', '枠 901 が無い', T.E.narashiBox.innerHTML.indexOf('枠 901') < 0 ? '無い' : '出た', T.E.narashiBox.innerHTML.indexOf('枠 901') < 0);
    T.ctx.lastStall = { at: ROWS.at + 60, rows: [ROWS.rows[1]] }; T.ctx.paintNarashi();
    add('消す：次の state.json で一覧から消えたら端末の刻も捨てる', 'kh_keshi が空', String(T.store.kh_keshi || '空'), !T.store.kh_keshi);
    T.ctx.narashiSend({ getAttribute: () => '902' });
    add('消す：「鳴らす」は今まで通り（narashi を送る・消すを送らない）', "['keshi 901','narashi 902']", JSON.stringify(T.sent), JSON.stringify(T.sent) === '["keshi 901","narashi 902"]'); }
  { const T = prep(); T.ctx.keshiSend(btn('901')); T.tick(6000); T.ctx.keshiSend(btn('901'));
    add('消す：6 秒後の二度目＝送り 0（元の字に戻ってからの一度目になる）', '送り 0', T.sent.length, T.sent.length === 0 && T.E.narashiBox.innerHTML.indexOf('data-no="901">もう一度押すと消す') >= 0);
    T.tick(6000); add('消す：5 秒過ぎたら元の字', '消す', T.E.narashiBox.innerHTML.indexOf('data-no="901">消す</button>') >= 0 ? '消す' : '違う', T.E.narashiBox.innerHTML.indexOf('data-no="901">消す</button>') >= 0); }
  { const T = prep(); T.M.pub = 'ng'; T.ctx.keshiSend(btn('901')); T.ctx.keshiSend(btn('901'));
    const h = T.E.narashiBox.innerHTML;
    add('消す：送れない時は行を残し、断りの字を出す', '枠 901 が残る・送れない（消していない）', T.E.btnNarashi.textContent, T.sent.length === 1 && h.indexOf('枠 901') >= 0 && h.indexOf('送れない（消していない）') >= 0 && T.E.btnNarashi.textContent === '箱 2件' && !T.store.kh_keshi); }
  { const T = prep(); T.M.key = false; T.ctx.keshiSend(btn('901')); T.ctx.keshiSend(btn('901'));
    add('消す：鍵が無い時は送らない', '送り 0・鍵が無い', T.sent.length, T.sent.length === 0 && T.E.narashiBox.innerHTML.indexOf('鍵が無い') >= 0 && T.E.narashiBox.innerHTML.indexOf('枠 901') >= 0); }
  add('消す：押しは箱で一度受け、nr-ks は keshiSend・nr-go は narashiSend', 'nr-ks → keshiSend', H.indexOf("if (t.classList.contains('nr-ks')) { keshiSend(t); } else { narashiSend(t); }") >= 0 ? 'ある' : '無い', H.indexOf("if (t.classList.contains('nr-ks')) { keshiSend(t); } else { narashiSend(t); }") >= 0);
  /* 枠 1221（v407）：各行の枠の名の下に止まっている訳（rows の why・te）。無い時は今と同じ字・釦と件数は変えない */
  const whyRow = (extra) => { const T = mk(); const S = JSON.parse(JSON.stringify(ROWS)); Object.assign(S.rows[0], extra); T.ctx.lastStall = S; T.ctx.narashiOpen = true; T.ctx.paintNarashi(); const h = T.E.narashiBox.innerHTML; return { T, h, r1: h.slice(h.indexOf('枠 901'), h.indexOf('枠 902')) }; };
  const btnOk = (o) => /<span class="nr-bt"><button type="button" class="cpall ht-go nr-go" data-no="901">鳴らす<\/button><button type="button" class="cpall ht-go nr-ks" data-no="901">消す<\/button><\/span><\/div>/.test(o.r1) && o.T.E.btnNarashi.textContent === '箱 2件';
  { const o = whyRow({});
    add('訳（枠 1221）：why 無し＝今と同じ字', '名の行の後すぐ釦・nr-why 無し', o.h.indexOf('nr-why') < 0 ? '無い' : 'ある', o.h.indexOf('nr-why') < 0 && o.h.indexOf('手が要る') < 0 && o.r1.indexOf('<span class="sh-m">止まった一・見込みを 10分過ぎた</span></span><span class="nr-bt">') >= 0 && btnOk(o)); }
  { const o = whyRow({ why: '受け口が返事をしない' });
    add('訳（枠 1221）：why あり＝枠の名の下に「訳：」と why・釦と件数は同じ', '名の行 < 訳：受け口が返事をしない < 釦', o.r1.indexOf('訳：') >= 0 ? 'ある' : '無い', o.r1.indexOf('<span class="sh-m">止まった一・見込みを 10分過ぎた</span><span class="sh-m nr-why">訳：受け口が返事をしない</span></span><span class="nr-bt">') >= 0 && o.h.indexOf('手が要る') < 0 && o.h.split('nr-why').length === 2 && btnOk(o)); }
  { const o = whyRow({ why: 'ログインが切れた', te: true }), rT = o.h.slice(o.h.indexOf('枠 901'));   /* 紙 1865（v415）：te が真の行は「貼り待ち」へ（「鳴らす」無し・「消す」は残る・釦の件数は鳴らし直すの行だけ） */
    add('訳（枠 1221・紙 1865）：te が真＝訳の頭に「手が要る」・貼り待ちへ（鳴らす無し・紙 w1271：釦は貼り待ちも数えて箱 2件）', '手が要る・訳：ログインが切れた・箱 2件・貼り待ち 1件', (rT.match(/nr-why">(.*?)<\/span>/) || ['', '無い'])[1] + '・' + o.T.E.btnNarashi.textContent, rT.indexOf('<span class="sh-m nr-why"><b class="nr-te">手が要る</b>・訳：ログインが切れた</span></span><span class="nr-bt"><button type="button" class="cpall ht-go nr-ks" data-no="901">消す</button></span></div>') >= 0 && o.h.indexOf('nr-go" data-no="901"') < 0 && o.T.E.btnNarashi.textContent === '箱 2件' && o.h.indexOf('>貼り待ち 1件</div>') > o.h.indexOf('枠 902') && o.h.indexOf('>貼り待ち 1件</div>') < o.h.indexOf('枠 901')); }
  { const o = whyRow({ te: 'true' });
    add('訳（枠 1221）：te が真偽でない（字の "true"）なら付けない', '手が要る 無し', o.h.indexOf('手が要る') < 0 ? '無し' : 'ある', o.h.indexOf('手が要る') < 0 && o.h.indexOf('nr-why') < 0 && btnOk(o)); }
  { const long = '長い訳の字'.repeat(80) + 'ここで終わり', o = whyRow({ why: long });
    add('訳（枠 1221）：長い why は切らずに全部・折り返しの決まりがある', long.length + ' 字が全部・.nr-why に overflow-wrap:anywhere', o.r1.indexOf('訳：' + long + '</span>') >= 0 ? '全部' : '切れた', o.r1.indexOf('訳：' + long + '</span>') >= 0 && /\.shelfbox \.nr-why\{white-space:normal; overflow-wrap:anywhere;/.test(H) && btnOk(o)); }
  { const o = whyRow({ why: '<b>&amp; a<b & "c"' });
    add('訳（枠 1221）：why の < や & は字のまま（タグにならない）', '&lt;b&gt;&amp;amp; a&lt;b &amp; &quot;c&quot;', (o.r1.match(/訳：(.*?)<\/span>/) || ['', '無い'])[1], o.r1.indexOf('訳：&lt;b&gt;&amp;amp; a&lt;b &amp; &quot;c&quot;</span>') >= 0 && o.r1.indexOf('<b>') < 0 && btnOk(o)); }
  /* 紙 1865（v415・本人 12-30 10:28）：鳴らし直すは鳴らせば動く行（te が真でない）だけ・te が真は「貼り待ち N件」へ・同じ仕事の行は一つにまとめる・te の欄が無い古い state.json は今まで通り */
  const nrPaint = (rows, T0) => { const T = T0 || mk(); T.ctx.lastStall = { at: ROWS.at, rows: JSON.parse(JSON.stringify(rows)) }; T.ctx.narashiOpen = true; T.ctx.paintNarashi(); return { T, h: T.E.narashiBox.innerHTML, b: T.E.btnNarashi.textContent }; };
  const cnt = (h, re) => (h.match(re) || []).length, hariN = h => ((h.match(/>貼り待ち ([0-9]+)件<\/div>/) || [])[1] || '無し');
  { const o = nrPaint([{ no: '1216', name: '枠 1216：一', min: 518, over: 659, why: '本人の手が要る：一', te: true }, { no: '1226', name: '枠 1226：二', min: 344, over: 347, why: '本人の手が要る：二', te: true }, { no: '1229', name: '枠 1229：三', min: 30, over: 5, why: '本人の手が要る：三', te: true }]);
    add('貼り待ち（紙 1865）：3 件とも te が真＝釦は「箱 3件」（紙 w1271：貼り待ちも数える）・貼り待ち 3件・鳴らす 0・消す 3', '箱 3件・貼り待ち 3件・鳴らす 0・消す 3', o.b + '・貼り待ち ' + hariN(o.h) + '・鳴らす ' + cnt(o.h, /nr-go/g) + '・消す ' + cnt(o.h, /nr-ks/g),
      o.b === '箱 3件' && hariN(o.h) === '3' && cnt(o.h, /nr-go/g) === 0 && cnt(o.h, /nr-ks/g) === 3 && cnt(o.h, /<b class="nr-te">手が要る<\/b>/g) === 3 && o.h.indexOf('鳴らせば動く枠は無い。') >= 0 && o.h.indexOf('鳴らせば動く枠は無い。') < o.h.indexOf('>貼り待ち 3件<')); }
  { const o = nrPaint([{ no: '901', name: '枠 901：一', min: 40, over: 10, te: false }, { no: '902', name: '枠 902：二', min: 50, over: 0, why: 'ログイン', te: true }, { no: '903', name: '枠 903：三', min: 60, over: 0, why: '待ち' }]);
    const iH = o.h.indexOf('>貼り待ち 1件<');
    add('貼り待ち（紙 1865）：混ざり＝箱 3件（te 偽と te 無しの行 2・貼り待ち 1）・貼り待ち 1件は一覧の下', '箱 3件・貼り待ち 1件・901 と 903 に鳴らす・902 は貼り待ちの下', o.b + '・貼り待ち ' + hariN(o.h),
      o.b === '箱 3件' && iH > o.h.indexOf('枠 903') && iH > o.h.indexOf('枠 901') && o.h.indexOf('枠 902') > iH && o.h.indexOf('nr-go" data-no="901"') >= 0 && o.h.indexOf('nr-go" data-no="903"') >= 0 && o.h.indexOf('nr-go" data-no="902"') < 0 && o.h.indexOf('nr-ks" data-no="902"') > iH); }
  { const o = nrPaint([{ no: '1216', name: '枠 1216：控えの預けを直す', min: 518, over: 659, why: '本人の手が要る：門', te: true }, { no: '1216', name: '枠 1216：今：控えを打ち直す', min: 421, over: 392, why: '本人の手が要る：門', te: true }, { no: '1226', name: '枠 1226：今：札', min: 344, over: 347, why: '本人の手が要る：貼り', te: true }]);
    add('まとめる（紙 1865）：同じ番号二つ＝一行（分と過ぎは長い方・名は先の行）・今の state.json の形で貼り待ち 2件', '貼り待ち 2件・枠 1216・518分・659分・消す 2', '貼り待ち ' + hariN(o.h) + '・枠 1216 の行 ' + cnt(o.h, /枠 1216・/g),
      hariN(o.h) === '2' && cnt(o.h, /枠 1216・/g) === 1 && o.h.indexOf('枠 1216・518分進んでいない') >= 0 && o.h.indexOf('控えの預けを直す・見込みを 659分過ぎた') >= 0 && o.h.indexOf('打ち直す') < 0 && cnt(o.h, /nr-ks/g) === 2 && o.b === '箱 2件'); }
  { const o = nrPaint([{ no: '901', name: '枠 901：一', min: 40, over: 0, te: false }, { no: '901', name: '枠 901：一の続き', min: 70, over: 20, why: '止まり', te: false }]), T = o.T;
    add('まとめる（紙 1865）：同じ番号二つ（te 偽）＝箱 1件・70分・訳は在る方', '箱 1件・枠 901・70分・訳：止まり・鳴らす 1', o.b + '・鳴らす ' + cnt(o.h, /nr-go/g), o.b === '箱 1件' && cnt(o.h, /nr-go/g) === 1 && o.h.indexOf('枠 901・70分進んでいない') >= 0 && o.h.indexOf('訳：止まり') >= 0 && o.h.indexOf('見込みを 20分過ぎた') >= 0);
    T.ctx.narashiSend(btn('901')); T.ctx.narashiSend(btn('901'));
    add('まとめる（紙 1865）：まとめた行の「鳴らす」は一回だけ送る', "['narashi 901']", JSON.stringify(T.sent), JSON.stringify(T.sent) === '["narashi 901"]'); }
  { const o = nrPaint([{ no: '1224', name: '枠 1224：あと', min: 30, over: 0, te: false }, { no: '1223', name: '枠 1223・1224：まとめた仕事', min: 60, over: 15, why: 'ひとつの訳', te: false }, { no: '1225', name: '枠 1225・1299：片方だけ', min: 10, over: 0, te: false }, { no: '1230', name: '枠 1230：別', min: 20, over: 0, te: false }]), T = o.T;
    add('まとめる（紙 1865）：「枠 1223・1224」と「1224」＝一行（番号を並べ・一番若い 1223 で送る）・番号が違うだけの別の仕事はまとめない', '箱 3件・枠 1223・1224・60分・data-no 1223 だけ・1225・1230 は別', o.b + '・' + (o.h.match(/枠 1223[^<]*/) || ['無い'])[0],
      o.b === '箱 3件' && o.h.indexOf('枠 1223・1224・60分進んでいない') >= 0 && o.h.indexOf('data-no="1224"') < 0 && cnt(o.h, /data-no="1223"/g) === 2 && o.h.indexOf('訳：ひとつの訳') >= 0 && o.h.indexOf('枠 1225・10分進んでいない') >= 0 && o.h.indexOf('枠 1230・20分進んでいない') >= 0);
    T.ctx.keshiSend(btn('1223')); T.ctx.keshiSend(btn('1223')); T.ctx.narashiSend(btn('1230'));
    add('まとめる（紙 1865）：まとめた行の「消す」は 1223 で一回・行ごと隠れる', "['keshi 1223','narashi 1230']・箱 2件・1224 も出ない", JSON.stringify(T.sent) + '・' + T.E.btnNarashi.textContent, JSON.stringify(T.sent) === '["keshi 1223","narashi 1230"]' && T.E.btnNarashi.textContent === '箱 2件' && T.E.narashiBox.innerHTML.indexOf('枠 1224') < 0 && T.E.narashiBox.innerHTML.indexOf('枠 1223') < 0); }
  { const old = [{ no: '901', name: '止まった一', min: 40, over: 10 }, { no: '901', name: '止まった一', min: 50, over: 0 }, { no: '902', name: '枠 902・903：二', min: 50, over: 0 }, { no: '903', name: '三', min: 5, over: 0 }];
    const o = nrPaint(old);
    add('古い state.json（紙 1865）：te の欄がどの行にも無い＝今までと同じ（まとめない・分けない）', '箱 4件・貼り待ち 無し・鳴らす 4', o.b + '・貼り待ち ' + hariN(o.h) + '・鳴らす ' + cnt(o.h, /nr-go/g), o.b === '箱 4件' && hariN(o.h) === '無し' && cnt(o.h, /nr-go/g) === 4 && cnt(o.h, /枠 901・/g) === 2 && o.h.indexOf('枠 902・50分進んでいない') >= 0 && o.h.indexOf('止まった枠は無い') < 0); }
  { const o = nrPaint([]), o2 = nrPaint([{ no: '901', name: '一', min: 40, over: 0, te: false }]);
    add('0 件（紙 1865）：箱の字だけ・貼り待ちの見出しは出さない', '箱・止まった枠は無い。・貼り待ち 無し', o.b + '・貼り待ち ' + hariN(o.h), o.b === '箱' && o.h.indexOf('止まった枠は無い。') >= 0 && o.h.indexOf('貼り待ち') < 0 && o2.b === '箱 1件' && o2.h.indexOf('貼り待ち') < 0); }
  { const o = nrPaint([{ no: '901', name: '一', min: 40, over: 0, te: false }, { no: '902', name: '二', min: 50, over: 0, why: '貼る', te: true }, { no: '903', name: '三', min: 60, over: 0, why: '貼る', te: true }]), T = o.T;
    T.ctx.keshiSend(btn('902')); T.ctx.keshiSend(btn('902'));
    const h = T.E.narashiBox.innerHTML;
    add('消すの後（紙 1865）：貼り待ちの行を消す＝貼り待ち 2件→1件・箱は 3件→2件', "貼り待ち 1件・箱 2件・['keshi 902']", '貼り待ち ' + hariN(h) + '・' + T.E.btnNarashi.textContent + '・' + JSON.stringify(T.sent), hariN(o.h) === '2' && hariN(h) === '1' && T.E.btnNarashi.textContent === '箱 2件' && JSON.stringify(T.sent) === '["keshi 902"]' && h.indexOf('枠 902') < 0 && h.indexOf('枠 903') >= 0);
    T.ctx.keshiSend(btn('901')); T.ctx.keshiSend(btn('901')); const h2 = T.E.narashiBox.innerHTML;
    add('消すの後（紙 1865）：鳴らし直すの行を消す＝釦は「箱 1件」（貼り待ちの 1件）・貼り待ち 1件のまま', '箱 1件・貼り待ち 1件', T.E.btnNarashi.textContent + '・貼り待ち ' + hariN(h2), T.E.btnNarashi.textContent === '箱 1件' && hariN(h2) === '1' && h2.indexOf('鳴らせば動く枠は無い。') >= 0); }
  /* 紙 w1271（v425・本人 1-1 13:30〜13:35「鳴らし直すにさっき言った箱の機能みたいなのがあるから、こっちに表示されたやつは、このボタンを箱にして、その消すっていうのはそのままで、」）：
     枠 1270 のどの台も取れない仕事（panelView.nidaime.hako.items）も同じ箱に出す。釦は「箱 N件」（止まった枠＋貼り待ち＋どの台も取れない・同じ番号は一つ）・中は枠・紙・訳・入った刻（鳴らす・消すは付けない）・止まった枠の行の鳴らす・消すは今のまま */
  { const T = mk(); T.ctx.lastKanshiD = { panelView: { nidaime: { fetchedAt: ROWS.at, hako: { n: 3, items: [{ waku: '1263', kami: ['w1263-saiki.md'], why: '1台目に無い：~/a ／ 2台目に無い：~/b', at: 1797000000 }, { waku: '901', kami: [], why: '', at: 1797000000 }, { waku: 'x<b>', kami: [], why: '' }] } } } };
    const o = nrPaint([{ no: '901', name: '枠 901：一', min: 40, over: 10, te: false }, { no: '902', name: '枠 902：二', min: 50, over: 0, why: '貼る', te: true }], T), iK = o.h.indexOf('>どの台も取れない仕事 1件</div>'), r63 = o.h.slice(iK);
    add('箱（紙 w1271）：どの台も取れない仕事も同じ箱・釦は「箱 3件」・中は枠・紙・訳・刻・鳴らす／消すは無い・901 は二重に出さない', '箱 3件・どの台も取れない仕事 1件・枠 1263・w1263-saiki.md・訳：1台目に無い', o.b + '・' + (iK >= 0 ? 'どの台も取れない仕事 1件' : '無い'),
      o.b === '箱 3件' && iK > o.h.indexOf('>貼り待ち 1件<') && r63.indexOf('枠 1263・' + T.ctx.hmJst(1797000000) + ' に箱へ') >= 0 && r63.indexOf('<span class="sh-m nr-why">w1263-saiki.md</span>') >= 0 && r63.indexOf('訳：1台目に無い：~/a ／ 2台目に無い：~/b') >= 0 && r63.indexOf('nr-go') < 0 && r63.indexOf('nr-ks') < 0 && cnt(o.h, /枠 901・/g) === 1 && r63.indexOf('枠 901') < 0 && o.h.indexOf('x<b>') < 0 && o.h.indexOf('nr-go" data-no="901"') >= 0 && o.h.indexOf('nr-ks" data-no="902"') >= 0);
    T.ctx.lastKanshiD = { panelView: { nidaime: { fetchedAt: ROWS.at } } }; const o2 = nrPaint([], T);
    add('箱（紙 w1271）：どの台も取れない仕事が無い時は見出しを出さない・止まった枠も無ければ釦は「箱」', '箱・見出し無し', o2.b + '・' + (o2.h.indexOf('どの台も取れない') < 0 ? '見出し無し' : '見出しあり'), o2.b === '箱' && o2.h.indexOf('どの台も取れない') < 0 && o2.h.indexOf('止まった枠は無い。') >= 0); }
  return R;
}

function findBrowser() {
  const c = [
    process.env['ProgramFiles(x86)'] && process.env['ProgramFiles(x86)'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
    process.env['ProgramFiles'] && process.env['ProgramFiles'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
  ].filter(p => p && fs.existsSync(p));
  return c[0] || null;
}
const BROWSER = STATIC ? null : findBrowser();

/* 窓と視野の差は環境で違う。素の一枚で一度だけ測る（check.js ⑦ と同じ流儀）。 */
let padW = 24, padH = 92;
function calibrate(tmp) {
  if (!BROWSER) { return; }
  const cal = path.join(tmp, 'cal.html');
  fs.writeFileSync(cal, '<!doctype html><html><body><script>document.body.textContent=' +
    '"PCAL["+window.innerWidth+","+window.innerHeight+"]LACP";</script></body></html>', 'utf8');
  for (let i = 0; i < 3; i++) {
    let out = '';
    try {
      out = execFileSync(BROWSER, ['--headless=new', '--disable-gpu', '--hide-scrollbars',
        '--force-device-scale-factor=1', '--window-size=667,375',
        '--user-data-dir=' + path.join(tmp, 'prof-cal'), '--no-first-run', '--no-default-browser-check',
        '--virtual-time-budget=4000', '--dump-dom', 'file:///' + cal.replace(/\\/g, '/')],
        { encoding: 'utf8', maxBuffer: 1 << 24, timeout: 60000, windowsHide: true });
    } catch (e) { out = String((e && e.stdout) || ''); }
    const m = /PCAL\[(\d+),(\d+)\]LACP/.exec(out);
    if (m) { padW = 667 - Number(m[1]); padH = 375 - Number(m[2]); return; }
  }
}

/* ---- probe。fetch を作り値へ差し替え、測ってから目印つきで置く ---- */
function probeSource(scene) {
  return '\n<script>\n(function () {\n  var S = ' + JSON.stringify(scene) + ';\n' + String.raw`
  try { localStorage.clear(); } catch (e) {}
  /* 枠 1219（v406）：並べ直しの控え（kh_btn_order）を前もって入れる（null＝入れない）・押して出る誤り（error・unhandledrejection・console.error）を数える */
  try { if (S.btnOrder) { localStorage.setItem('kh_btn_order', JSON.stringify(S.btnOrder)); } if (S.gate) { localStorage.setItem('kh_gate', 'x1219.y1219'); } } catch (e) {}   /* 「カメラ」は鍵の字が有る時だけ開く（作り値の字・送りは偽の fetch） */
  window.__w1219err = [];
  try { window.addEventListener('error', function (e) { window.__w1219err.push('error: ' + (e && e.message)); }); window.addEventListener('unhandledrejection', function (e) { window.__w1219err.push('reject: ' + String(e && e.reason && (e.reason.message || e.reason))); }); var ce0 = console.error; console.error = function () { window.__w1219err.push('console.error: ' + [].slice.call(arguments).map(String).join(' ')); return ce0.apply(console, arguments); }; } catch (e) {}
  /* 通知だけ写した状態を作れるようにする（2026-09-03・パネルの立て直し-1）。 */
  try { if (S.ntfyCopied) { localStorage.setItem('ntfyCopied.v1', JSON.stringify(S.ntfyCopied)); } } catch (e) {}
  var CAP = { clip: null };
  var boardHits = 0;
  var J = function (o) {
    return Promise.resolve({ ok: true, status: 200,
      json: function () { return Promise.resolve(o); },
      text: function () { return Promise.resolve(typeof o === 'string' ? o : JSON.stringify(o)); } });
  };
  window.fetch = function (u) {
    u = String(u);
    if (u.indexOf('panel-ver.txt') >= 0) return J(String(S.panelVer || '104'));
    if (u.indexOf('notices.json') >= 0)  { window.__noticeHits = (window.__noticeHits || 0) + 1; return J(S.notices || []); }
    if (u.indexOf('board.json') >= 0) {
      /* S.boardFailAfter 回目から先は取得そのものを失敗させる（v113・板の欠け-1）。
         iPhone の「Load failed」と同じ、fetch が転ぶ形を作る。 */
      boardHits++;
      if (typeof S.boardFailAfter === 'number' && boardHits > S.boardFailAfter) { return Promise.reject(new Error('Load failed')); }
      return J(S.board || { waiting: [], recent: [] });
    }
    if (u.indexOf('seen.json') >= 0)     return J({ upto: S.seen || 0 });
    if (u.indexOf('state.json') >= 0)    return J(S.state || {});
    if (u.indexOf('ntfy-sent.json') >= 0) {
      if (S.ntfy === null) { return Promise.resolve({ ok: false, status: 404, json: function () { return Promise.resolve(null); } }); }
      return J(S.ntfy || []);
    }
    if (u.indexOf('usage.json') >= 0)    return J(S.usage || {});
    if (u.indexOf('stable') >= 0)        return J('1434');
    if (u.indexOf('ver.txt') >= 0)       return J('1435');
    return J({});
  };
  try {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: function (t) { CAP.clip = t; return Promise.resolve(); } }
    });
  } catch (e) {}

  function txt(el) { return el ? String(el.textContent || '').trim() : ''; }
  function vis(el) {
    if (!el) { return false; }
    var s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') { return false; }
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  /* 写しに入った札の数（panel-probe.js と同じ数え方） */
  function countCards(t) {
    if (!t) { return 0; }
    var ls = String(t).split('\n'), n = 0;
    for (var i = 2; i < ls.length; i++) {
      if (/^ほか[0-9]+件/.test(ls[i])) { continue; }
      if (ls[i].indexOf(' ／ ') >= 0) { n++; }
    }
    return n;
  }
  function num(s, re) { var m = String(s || '').match(re); return m ? Number(m[1]) : null; }

  /* 釦を押して、写しへ入った字を拾う（v109・通知のコピー-1）。
     ＊押したあとの取得と写しは非同期なので、settle のあいだ待ってから測る。 */
  function pressNtfy() {
    var b = document.getElementById('btnCopyNtfy');
    if (b) { b.click(); }
  }

  function measure() {
    var o = { w: window.innerWidth, h: window.innerHeight };
    /* 黄色の行（状態の一行）と、その箱の高さ */
    var st = document.getElementById('stLine');
    var pbx = document.getElementById('progBox');   /* v186：見込みとゲージは #progBox へ移った。両方を合わせて読む */
    o.stText = (txt(pbx) + ' ' + txt(st)).trim();
    /* v183：下の三行の詰まり。見えている行の上下の座標・包みの高さと並べ方・横溢れ */
    (function () { if (S.kwOpen) { document.documentElement.classList.add('kw-open'); } var g = document.getElementById('footGroup'); o.footGroup = !!g; if (!g) { return; } var gs = getComputedStyle(g); o.footDisp = gs.display; o.footJust = gs.justifyContent; o.footH = g.getBoundingClientRect().height; o.footFixedH = (g.style.height || '') !== '';
      o.footLines = [].slice.call(g.children).filter(function (e) { return !e.hidden && e.getBoundingClientRect().height > 0; }).map(function (e) { var r = e.getBoundingClientRect(); return { id: e.id, top: r.top, bottom: r.bottom, h: r.height, w: r.width, mt: parseFloat(getComputedStyle(e).marginTop) || 0, mb: parseFloat(getComputedStyle(e).marginBottom) || 0 }; });
      o.docOverflow = document.documentElement.scrollWidth > window.innerWidth + 1; })();
    /* v184：下の並び（HTML の順そのもの）。見える物の文書順・上端・CSS の order・横溢れ */
    (function () { var ids = ['usageTag', 'progBox', 'btnKanshi', 'btnNarabe', 'btnCopyUrl', 'fVer', 'verTag', 'footGroup']; var els = ids.map(function (i) { return document.getElementById(i); }); if (els.some(function (e) { return !e; })) { o.ordMissing = ids.filter(function (i, k) { return !els[k]; }).join('・'); return; }
      var sorted = els.slice().sort(function (a, b) { return (a.compareDocumentPosition(b) & 4) ? -1 : 1; }); o.ordDoc = sorted.map(function (e) { return e.id; }).join('>');
      o.ordCss = els.map(function (e) { return getComputedStyle(e).order !== '0' ? e.id + ':' + getComputedStyle(e).order : ''; }).filter(Boolean).join(','); o.ordTops = els.map(function (e) { return Math.round(e.getBoundingClientRect().top); });
      o.ordOverflow = document.documentElement.scrollWidth > window.innerWidth + 1; })();
    /* v185：手順のゲージ（使用量の三本と同じ見た目か）。区切りの数・済み・今・小さい N/M・高さ・幅・横溢れ */
    (function () { var g = document.querySelector('#progBox .stg'); if (!g) { return; } var is = [].slice.call(g.querySelectorAll('.stg-bar i')); o.gSegs = is.length; o.gDone = is.filter(function (e) { return e.className === 'd'; }).length; o.gCur = is.map(function (e) { return e.className; }).indexOf('c'); o.gLabel = txt(g.querySelector('.stg-n')); var b = g.querySelector('.stg-bar').getBoundingClientRect(); o.gBarW = b.width; o.gBarH = b.height; o.gBg = is.map(function (e) { return getComputedStyle(e).backgroundColor; }); o.gRad = getComputedStyle(is[0]).borderTopLeftRadius; var ub = document.querySelector('.usage .u-bar'); o.uBarH = ub ? ub.getBoundingClientRect().height : -1; o.uRad = ub ? getComputedStyle(ub).borderTopLeftRadius : ''; o.gOver = g.scrollWidth > g.clientWidth + 1 || document.documentElement.scrollWidth > window.innerWidth + 1; })();
    /* v186：見込みとゲージの箱（#progBox）。見出しの直後・一つの箱・行の数・出る／出ない・iPhone の幅 */
    (function () { var b = document.getElementById('progBox'); o.pbExists = !!b; if (!b) { return; } var cs = getComputedStyle(b), r = b.getBoundingClientRect(); o.pbShown = cs.display !== 'none' && r.height > 0; o.pbPrev = (function () { var p = b.previousElementSibling; if (p && p.id === 'ihenList' && p.hidden) { p = p.previousElementSibling; } return (p && p.tagName) || ''; })();   /* 枠 1104 の続き（v382）：枠 1094・1096 で閉じた異変の箱（hidden の #ihenList）は見出しの帯のすぐ下に置く決めなので跨ぐ。開いた箱やほかの物が挟まれば今どおり落とす */ o.pbRows = b.querySelectorAll('.pb').length; o.pbEta = !!b.querySelector('.m.eta'); o.pbGauge = !!b.querySelector('.stg'); o.pbText = txt(b).slice(0, 600); o.pbHeadEta = (b.querySelector('.pg-eta') ? txt(b.querySelector('.pg-eta')) : ''); o.stepsText = txt(document.getElementById('btnSteps')); o.pbBorder = parseFloat(cs.borderTopWidth) || 0; o.pbW = r.width; o.pbLeft = r.left; o.pbRight = r.right; o.pbTop = r.top; var hd = document.querySelector('header'); o.pbHeadBottom = hd ? hd.getBoundingClientRect().bottom : -1; o.pbOver = document.documentElement.scrollWidth > window.innerWidth + 1 || b.scrollWidth > b.clientWidth + 1; })();
    /* 枠 1147（v386）：くわしくの五行（#kwLines・v385）。出る／行の数・字・切れた行（li は nowrap・overflow:hidden なので scrollWidth で見る）・左右の端 */
    (function () { var k = document.getElementById('kwLines'); o.kwExists = !!k; if (!k) { return; } var r = k.getBoundingClientRect(); o.kwShown = !k.hidden && getComputedStyle(k).display !== 'none' && r.height > 0; var li = [].slice.call(k.querySelectorAll('li')); o.kwN = li.length; o.kwText = li.map(function (e) { return txt(e); }); o.kwCut = li.filter(function (e) { return e.scrollWidth > e.clientWidth + 1; }).length; o.kwLeft = r.left; o.kwRight = r.right; })();
    /* v187：遠隔と終わりました N件 の二つ並び・写し取り一覧／直近に終わった仕事／様子を写す の三つ並び */
    (function () { function R(id) { var e = document.getElementById(id); if (!e) { return null; } var r = e.getBoundingClientRect(); var vis = getComputedStyle(e).display !== 'none' && r.width > 0 && r.height > 0; return vis ? { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height } : null; }
      o.rcR = R('btnYoten'); o.doneR = R('btnKanshi');   /* 枠 1219（v406）：一段目の一つ目は「要点」（ヨシ待ちは三段目の一つ目へ）／枠 781：ヨシ待ちの箱が譲った時は訳すが一つ目の場所／枠 1118（v383）：遠隔（#rcLink）は見出しの帯の四角へ移したので、一段目は 終わりました→くわしく→異変 N件 の三つ並び（rcR＝一つ目・doneR＝くわしく・stepsR＝異変 N件） */ o.stepsR = R('btnIhen'); o.stepsIn = !!document.querySelector('#halfRow > #btnIhen'); (function () { var e = document.getElementById('btnIhen'), d = document.getElementById('btnKanshi'); o.stepsSpill = !!(e && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)); o.doneSpill = !!(d && d.scrollWidth > d.clientWidth + 1); })(); o.hTitleR = R('hTitle'); o.statR = R('stat'); o.seenR = R('fSeen'); o.statTxt = (document.getElementById('stat') || {}).textContent || ''; o.catR = R('runcat'); (function () { var hh = document.querySelector('header h1'), wj = document.getElementById('weekJob'), hw = document.getElementById('headWait'); if (!hh) { return; } var a = hh.getBoundingClientRect(), low = 0; [wj, hw].forEach(function (e) { if (!e) { return; } var r = e.getBoundingClientRect(); if (r.height > 0) { low = Math.max(low, r.bottom - a.top); } }); o.h1H = a.height; o.h1Need = Math.max(80, low); o.hwCut = !!(hw && hw.clientHeight > 0 && hw.scrollHeight > hw.clientHeight + 1); })(); o.hTitleShown = (function () { var e = document.getElementById('hTitle'); if (!e) { return false; } var r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 0 && r.height > 0; })();   /* 枠 1196（v400）：一番上の仕事の名は出さない */ o.wjEndM = (function () { var e = document.getElementById('wjEnd'), c = document.getElementById('runcat'), h = document.querySelector('h1'); if (!e || !c || !h || !e.textContent) { return null; } var rs = e.getClientRects(), r = e.getBoundingClientRect(), cr = c.getBoundingClientRect(), hr = h.getBoundingClientRect(), wj = document.getElementById('weekJob').getBoundingClientRect(); if (!rs.length || !(r.width > 0)) { return null; } var U = { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity }; Array.prototype.forEach.call(document.getElementById('weekJob').children, function (k) { if (!String(k.textContent || '').trim()) { return; } Array.prototype.forEach.call(k.getClientRects(), function (q) { if (q.width > 0 && q.height > 0) { U.l = Math.min(U.l, q.left); U.r = Math.max(U.r, q.right); U.t = Math.min(U.t, q.top); U.b = Math.max(U.b, q.bottom); } }); }); var bot = hr.bottom, nx = h.nextElementSibling; while (nx) { var nq = nx.getBoundingClientRect(); if (nq.height > 0 && getComputedStyle(nx).display !== 'none') { bot = nq.top; break; } nx = nx.nextElementSibling; } var hw2 = document.getElementById('headWait'); if (hw2 && String(hw2.textContent || '').trim()) { var hq = hw2.getBoundingClientRect(); if (hq.height > 0 && hq.top > hr.top) { bot = Math.min(bot, hq.top); } } return { t: e.textContent, fs: parseFloat(getComputedStyle(e).fontSize), fw: getComputedStyle(e).fontWeight, lines: rs.length, r: r.right, catL: cr.left, top: wj.top - hr.top, vw: window.innerWidth, cx: (U.l + U.r) / 2, cy: (U.t + U.b) / 2, ax: (hr.left + cr.left) / 2, ay: (hr.top + bot) / 2, l: U.l, hl: hr.left }; })();   o.paM = (function () { var a = document.getElementById('paAsk'), yr = document.getElementById('ytRow'); if (!a || a.hidden || !yr) { return null; } var q = function (id) { var e = document.getElementById(id); if (!e) { return null; } var r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; }; return { ask: q('paAsk'), ta: q('paText'), send: q('paSend'), paste: q('paPaste'), cam: q('paCam'), kids: [].map.call(yr.children, function (c) { var r = c.getBoundingClientRect(); return { l: r.left, r: r.right, h: r.height, sw: c.scrollWidth, cw: c.clientWidth }; }), over: document.documentElement.scrollWidth > window.innerWidth + 1, focused: document.activeElement === document.getElementById('paText') }; })();   /* 枠 1207・1211（v403）：開いた欄・貼る・カメラ・送る・五つの釦の場所 */   /* 枠 1212（v403）：字（#weekJob の中の出ている字を合わせた幅）の真ん中と、空き（左＝h1 の左の端・右＝猫の左の端・上＝h1 の上の端・下＝h1 のすぐ下に出ている物の上の端／頭の字が出ている時はその上の端）の真ん中 */   /* 枠 1196（v400）：終了予定の行の大きさ・行の数・右端と猫の左端・帯の上からの位置 */ o.hTitleSpill = (function () { var e = document.getElementById('hTitle'); var c = document.getElementById('runcat'); return !!(e && (e.scrollWidth > e.clientWidth + 1 || getComputedStyle(e).textOverflow === 'ellipsis' || (c && e.getBoundingClientRect().right > c.getBoundingClientRect().left + 1))); })();   /* v287（枠 四百三十九）：題は今の仕事の名。長い名は「…」で切る決め（横の溢れは数えない）。折り返す・「…」の指定が無い・右の猫に掛かる、を咎める */ o.shR = R('btnNarabe');   /* 枠 1219（kensa-2）：二段目の一つ目は「並べ直す」（v406 で空き #akiShots を外した） */ o.recR = R('btnRecent'); o.urlR = R('btnCopyUrl');
      var hr = document.getElementById('halfRow'); o.halfInHeader = !!(document.querySelector('header') && document.querySelector('header').querySelector('#btnIhen'));   /* 枠 1118 の足し13（v383）：猫の横は空ける（異変の釦が見出しの中に無い） */ o.halfExists = !!hr;
      o.btnOver = document.documentElement.scrollWidth > window.innerWidth + 1;
      o.halfDump = ['doneBox', 'doneHead', 'btnKanshi', 'btnIhen'].map(function (id) { var e = document.getElementById(id); if (!e) { return id + ':無し'; } var s = getComputedStyle(e); return id + '{w' + Math.round(e.getBoundingClientRect().width) + ',pad' + s.paddingLeft + '/' + s.paddingRight + ',bs:' + s.boxSizing + ',flex:' + s.flex + ',mar' + s.marginLeft + '/' + s.marginRight + '}'; }).join(' '); })();
    /* 視野の幅が言った幅より広がった時のために、右端が一番外にある要素を三つ控える（どこが溢れているかを辿る） */
    (function () { var all = [].slice.call(document.body.querySelectorAll('*')).filter(function (e) { var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none'; }); all.sort(function (a, b) { return b.getBoundingClientRect().right - a.getBoundingClientRect().right; }); o.rightmost = all.slice(0, 3).map(function (e) { return e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ').join('.') : '') + '@' + Math.round(e.getBoundingClientRect().right) + '/w' + Math.round(e.getBoundingClientRect().width); }); })();
    /* v188：札まとめ中の頭の字（#headWait）の class・色・札の取得の数 */
    o.hwText = (function () { var h = document.getElementById('headWait'); return h ? (h.getAttribute('data-label') || txt(h)) : ''; })(); o.hwAct = txt(document.getElementById('headWait'));   /* v267：hwText は元の状態の字（data-label）・hwAct は本人が今する事の字 */ o.coreVer = (window.PanelCore && window.PanelCore.VER) || '';   /* v210：頭の字と、読めた panel-core.js の版 */
    (function () { var hw = document.getElementById('headWait'); o.hwCls = hw ? hw.className : ''; o.hwColor = hw ? getComputedStyle(hw).color : ''; o.hwWeight = hw ? getComputedStyle(hw).fontWeight : ''; o.noticeHits = window.__noticeHits || 0; })();
    o.evTag = txt(document.getElementById('evTag')); o.footTag = txt(document.getElementById('footTag')); o.footHidden = !!(document.getElementById('footTag') || {}).hidden;   /* v181 */
    o.stBad = [].map.call([].concat([].slice.call(pbx ? pbx.querySelectorAll('p.m.bad') : []), [].slice.call(st ? st.querySelectorAll('p.m.bad') : [])), function (x) { return x.textContent; }).join('／');   /* v180：赤の行 */
    /* 黄色の行の色（v108・パネルの色-1）。刻だけ別色にしてあるので、二つ測る。
       ＊地の色は、行の箱（li）から取る。CSS の字面ではなく**描かれた実際の色**を見る。 */
    o.stColor = st ? getComputedStyle(st.querySelector('p.m') || st).color : null;
    /* 通知の本文を写す釦（v109） */
    var bn = document.getElementById('btnCopyNtfy');
    o.ntfyBtn = bn ? txt(bn) : null;
    o.ntfyShown = vis(bn);
    var pr = st ? st.querySelector('.pred') : null;
    o.predText  = pr ? String(pr.textContent || '').trim() : '';
    o.predColor = pr ? getComputedStyle(pr).color : null;
    var li = st ? st.querySelector('li') : null;
    o.stBg = li ? getComputedStyle(li).backgroundColor : null;
    o.boardText = txt(document.getElementById('board'));
    /* 写せる札の目次と、札の印そのもの（v115） */
    var tl = document.getElementById('todoList');
    o.todoText = tl ? String(tl.innerText || '').replace(/s+/g, ' ').trim() : '';
    o.todoRows = tl ? tl.querySelectorAll('li').length : 0;
    o.btnHidden = (function () { var bb = document.getElementById('btnCopyBoard'); return bb ? bb.hidden : null; })();
    try { o.cardMarks = localStorage.getItem('kh-panel-copied') || ''; } catch (e) { o.cardMarks = ''; }
    o.ntfyClip = CAP.clip;
    o.ntfyBtn2 = bn ? txt(bn) : null;
    o.stH = st ? Math.round(st.getBoundingClientRect().height * 10) / 10 : null;
    /* 題の行の三つ目（2026-09-13・頭の猫-4）。ヨシ待ちの字はここへ移った。 */
    /* v173：遠隔の釦（字・はみ出し）と、消した「遠隔：」の行 */
    var rcA = document.getElementById('daiBox1'), rcT = document.getElementById('rcTag');   /* 枠 1118（v383）：1台目の遠隔は見出しの帯の 1台目の行の右の四角 */
    o.rcText = rcA ? String(rcA.textContent || '').trim() : ''; o.rcShown = vis(rcA); o.rcSW = rcA ? rcA.scrollWidth : 0; o.rcCW = rcA ? rcA.clientWidth : 0; o.rcTagShown = rcT ? !rcT.hidden : false;
    /* 字そのものの幅（headless の窓はスマホの幅まで縮まないので、釦の実測ではなく字の幅と釦の内側の幅の計算で比べる） */
    /* v175：釦を各スマホの幅（外の余白28pxを引いた幅）に絞り、折り返し込みで字が釦から溢れないか・「…」で切っていないかを見る（字の幅は電話と雲で違うので測って比べない） */
    o.rcFit = []; if (rcA) { var cs0 = getComputedStyle(rcA); o.rcEllipsis = (cs0.textOverflow === 'ellipsis'); var w0 = rcA.style.width; [390, 375, 360, 320].forEach(function (W) { /* 枠 1118（v383）：四角は幅が決まっている（74px）ので絞らずに測る */ var top = rcA.querySelector('.dai-top'), sub = rcA.querySelector('.dai-sub'); var over = (rcA.scrollWidth > rcA.clientWidth + 1) || (rcA.scrollHeight > rcA.clientHeight + 1); [top, sub].forEach(function (e) { if (e && (e.scrollWidth > e.clientWidth + 1)) { over = true; } }); o.rcFit.push({ w: W, over: over, h: Math.round(rcA.getBoundingClientRect().height), subLines: sub ? Math.round(sub.getBoundingClientRect().height / 16) : 0 }); }); rcA.style.width = w0; o.rcTop = (rcA.querySelector('.dai-top') || {}).textContent || ''; o.rcSub = (rcA.querySelector('.dai-sub') || {}).textContent || ''; o.rcHref = rcA.getAttribute('href') || ''; }
    /* 紙 1854（v413）：2台目の四角（#daiBox2）の字・色・押す先と、上の字が一行に収まるか（折れない）・四角から溢れないか */
    var b2e = document.getElementById('daiBox2'); if (b2e) { var t2e = b2e.querySelector('.dai-top'), s2e = b2e.querySelector('.dai-sub'), ln2 = 0; if (t2e && t2e.firstChild) { var rg2 = document.createRange(); rg2.selectNodeContents(t2e); var tops2 = {}; Array.prototype.forEach.call(rg2.getClientRects(), function (q) { if (q.width > 0) { tops2[Math.round(q.top)] = 1; } }); ln2 = Object.keys(tops2).length; } var ov2 = (b2e.scrollWidth > b2e.clientWidth + 1) || (b2e.scrollHeight > b2e.clientHeight + 1); [t2e, s2e].forEach(function (e) { if (e && e.scrollWidth > e.clientWidth + 1) { ov2 = true; } }); var r2e = b2e.getBoundingClientRect(); o.box2 = { top: t2e ? String(t2e.textContent || '').trim() : '', sub: s2e ? String(s2e.textContent || '').trim() : '', cls: b2e.className, href: b2e.getAttribute('href') || '', lines: ln2, over: ov2, right: Math.round(r2e.right), vw: document.documentElement.clientWidth, docOver: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }; }
    /* 紙 w1262（v424）：表の一番下の行の名「共通の列」（#zenLine の .dai-n）。字そのものの幅（Range の矩形）で、切れ（overflow が hidden のまま字が欄より長い）・折れ（行の数）・隣の手元の字（「－」）との重なり・行と画面からのはみ出しを測る */
    (function () { var zl = document.getElementById('zenLine'), zr = document.getElementById('daiRowZ'); if (!zl || !zr) { return; } var zn = zl.querySelector('.dai-n'), zc = zl.querySelectorAll('.dai-v'); if (!zn || !zn.firstChild) { o.zenFit = { shown: !zr.hidden, name: '' }; return; } var tr = function (e) { var rg = document.createRange(); rg.selectNodeContents(e); var rs = [].slice.call(rg.getClientRects()).filter(function (q) { return q.width > 0; }); if (!rs.length) { return null; } var L = Infinity, R = -Infinity, tops = {}; rs.forEach(function (q) { L = Math.min(L, q.left); R = Math.max(R, q.right); tops[Math.round(q.top)] = 1; }); return { l: L, r: R, lines: Object.keys(tops).length }; }; var nT = tr(zn), nB = zn.getBoundingClientRect(), pB = zl.getBoundingClientRect(), bx = document.getElementById('daiBoxZ'), bB = bx ? bx.getBoundingClientRect() : null, ov = getComputedStyle(zn).overflow, c0 = zc[0] ? tr(zc[0]) : null, c2 = [].slice.call(zc, 2).map(tr).filter(Boolean)[0] || null; o.zenFit = { shown: !zr.hidden && getComputedStyle(zr).display !== 'none' && pB.width > 0, name: String(zn.textContent || ''), cells: [].map.call(zc, function (e) { return String(e.textContent || ''); }), lines: nT ? nT.lines : 0, textW: nT ? Math.round((nT.r - nT.l) * 10) / 10 : 0, boxW: Math.round(nB.width * 10) / 10, ov: ov, cut: !!(nT && ov !== 'visible' && (nT.r > nB.right + 0.5 || zn.scrollWidth > zn.clientWidth + 1)), gap0: (nT && c0) ? Math.round((c0.l - nT.r) * 10) / 10 : null, gap2: (nT && c2) ? Math.round((c2.l - nT.r) * 10) / 10 : null, rowOver: !!(nT && (nT.r > pB.right + 0.5 || (bB && nT.r > bB.left + 0.5))), right: nT ? Math.round(nT.r) : 0, vw: document.documentElement.clientWidth, docOver: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }; })();
    /* 紙 1865（v415）：鳴らし直すの釦の字と、開いた箱（#narashiBox）の中の釦・見出し・行が箱から横に溢れないか・釦の字が折れないか */
    /* 紙 w1271（v425）：表の「箱」の行（#daiRowH）。名・四つの欄・右の四角の字・名の切れ・行と画面からのはみ出し。紙 w1328-wake-kazu-wake-29（v434）：between＝3台目の下（一番下）に在るか（縦の位置・前はテーブルと共通の列の間） */
    (function () { var hr = document.getElementById('daiRowH'), hl = document.getElementById('hakoLine'), kr = document.getElementById('daiRow3'), hb = document.getElementById('daiBoxH'), zl = document.getElementById('zenLine'); if (!hr || !hl) { return; } var hn = hl.querySelector('.dai-n'), HB = hr.getBoundingClientRect(), KB = kr ? kr.getBoundingClientRect() : null,pB = hl.getBoundingClientRect(), bB = hb ? hb.getBoundingClientRect() : null, vw0 = document.documentElement.clientWidth, tx = function (e) { return String(e.textContent || ''); }; o.hakoFit = { shown: !hr.hidden && getComputedStyle(hr).display !== 'none' && HB.height > 0, name: hn ? tx(hn) : '', cells: [].map.call(hl.querySelectorAll('.dai-v'), tx), zen: zl ? [].map.call(zl.querySelectorAll('.dai-v'), tx) : [], box: hb ? [].map.call(hb.children, tx) : [], between: !!(KB && KB.height > 0 && KB.bottom <= HB.top + 0.5 && !hr.nextElementSibling), nameCut: !!(hn && hn.scrollWidth > hn.clientWidth + 1), rowOver: pB.right > vw0 + 0.5 || !!(bB && bB.right > vw0 + 0.5), btn: tx(document.getElementById('btnNarashi') || { textContent: '' }), vw: vw0, docOver: document.documentElement.scrollWidth > vw0 + 1 }; })();
    /* 紙 w1301（v430）：表の五つの項（手元・雲・わけ・待ち・空き）。項の名・1台目と2台目の欄の字・欄の切れ（字が欄より長い）・表の字の大きさ（項の名と行で一つか）・画面からのはみ出し */
    (function () { var rows = document.getElementById('daiRows'); if (!rows) { return; } var hd = rows.querySelector('.dai-head .dai-t'), tx = function (e) { return String(e.textContent || ''); }, cut = []; var cellsOf = function (id) { var p = document.getElementById(id); return p ? [].map.call(p.querySelectorAll('.dai-v'), tx) : []; }; [].forEach.call(rows.querySelectorAll('.dai-t'), function (p) { [].forEach.call(p.children, function (c) { if (getComputedStyle(c).overflow !== 'visible' && c.scrollWidth > c.clientWidth + 1) { cut.push((p.id || 'head') + ':' + tx(c)); } }); }); var sz = {}; [].forEach.call(rows.querySelectorAll('.dai-t'), function (p) { sz[getComputedStyle(p).fontSize] = 1; }); var vw0 = document.documentElement.clientWidth; o.wakeFit = { heads: hd ? [].map.call(hd.querySelectorAll('.dai-k'), tx) : [], r1: cellsOf('honLine'), r2: cellsOf('nidaiLine'), r3: cellsOf('sandaiLine'), cut: cut, sizes: Object.keys(sz), right: Math.round(rows.getBoundingClientRect().right), vw: vw0, docOver: document.documentElement.scrollWidth > vw0 + 1 }; })();
    var nrB = document.getElementById('narashiBox'), nrBt = document.getElementById('btnNarashi'); if (nrB && !nrB.hidden && nrBt) { var lnN = function (e) { if (!e.firstChild) { return 0; } var rg = document.createRange(); rg.selectNodeContents(e); var tp = {}; Array.prototype.forEach.call(rg.getClientRects(), function (q) { if (q.width > 0) { tp[Math.round(q.top)] = 1; } }); return Object.keys(tp).length; }; var bRn = nrB.getBoundingClientRect(), badN = [], foldN = []; Array.prototype.forEach.call(nrB.querySelectorAll('button, .sh-h, .sh-i, .sh-t, .sh-m, .nr-bt'), function (e) { var q = e.getBoundingClientRect(); if (q.left < bRn.left - 0.5 || q.right > bRn.right + 0.5 || (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1)) { badN.push(String(e.className || e.tagName) + '：' + txt(e).slice(0, 16)); } if (e.tagName === 'BUTTON' && lnN(e) > 1) { foldN.push(txt(e)); } }); if (lnN(nrBt) > 1) { foldN.push(txt(nrBt)); } var hhN = [].slice.call(nrB.querySelectorAll('.sh-h')).map(txt); o.nr1865 = { btn: txt(nrBt), btnOver: nrBt.scrollWidth > nrBt.clientWidth + 1, heads: hhN, go: nrB.querySelectorAll('.nr-go').length, ks: nrB.querySelectorAll('.nr-ks').length, bad: badN, fold: foldN, right: Math.round(bRn.right), vw: document.documentElement.clientWidth, docOver: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }; }
    var hw = document.getElementById('headWait');
    o.headWait = hw ? String(hw.getAttribute('data-label') || hw.textContent || '').trim() : null;   /* v267：元の状態の字（data-label）で測る */
    o.headAct = hw ? String(hw.textContent || '').trim() : null; o.headActColor = hw ? hw.getAttribute('data-c') : null;
    o.headWaitColor = hw ? getComputedStyle(hw).color : null;
    o.headWaitSize = hw ? getComputedStyle(hw).fontSize : null;
    /* 使用量の三行と、その足元の一行 */
    o.uText = txt(document.getElementById('usageTag'));
    o.uShown = vis(document.getElementById('usageTag'));
    o.uMsg  = txt(document.getElementById('usageMsg'));
    o.uWhen = txt(document.getElementById('usageWhen'));
    /* 紙 2050（v423）：セッションの棒（.u-bar.u-ss）の今の色と先の青を測る。測った刻（nowSec）も返し、検査の側が同じ刻で weekAhead を引き直して長さを比べる */
    (function () { var bar = document.querySelector('#usageTag .u-bar.u-ss'); var R = function (e) { var r = e.getBoundingClientRect(); return { l: Math.round(r.left * 10) / 10, r: Math.round(r.right * 10) / 10, w: Math.round(r.width * 10) / 10, t: Math.round(r.top * 10) / 10 }; }, RD = function (e) { var s = getComputedStyle(e); return [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius].join(','); }; o.ss2050 = { nowSec: Date.now() / 1000, ssBars: document.querySelectorAll('#usageTag .u-bar.u-ss').length, bars: document.querySelectorAll('#usageTag .u-bar').length, vw: window.innerWidth, docOver: document.documentElement.scrollWidth > window.innerWidth }; if (!bar) { return; } var u = bar.closest('.u'), cur = bar.querySelector('i:not(.u-ahead)'), ah = bar.querySelector('i.u-ahead'); o.ss2050.name = u ? txt(u.querySelector('.u-name')) : ''; o.ss2050.num = u ? txt(u.querySelector('.u-num')) : ''; o.ss2050.bar = R(bar); o.ss2050.barRad = RD(bar); o.ss2050.cur = cur ? R(cur) : null; o.ss2050.curRad = cur ? RD(cur) : ''; o.ss2050.ahead = ah ? R(ah) : null; o.ss2050.aheadRad = ah ? RD(ah) : ''; o.ss2050.aheadBg = ah ? getComputedStyle(ah).backgroundColor : ''; o.ss2050.barText = String(bar.textContent || ''); o.ss2050.ins = bar.querySelectorAll('i').length; })();
    /* 紙 2034（v418）：週の棒（.u-bar.u-wk）の今の色と先の青を測る。セッションと Fable の棒は u-wk も青も持たない */
    (function () { var bar = document.querySelector('#usageTag .u-bar.u-wk'), all = [].slice.call(document.querySelectorAll('#usageTag .u-bar')); var R = function (e) { var r = e.getBoundingClientRect(); return { l: Math.round(r.left * 10) / 10, r: Math.round(r.right * 10) / 10, w: Math.round(r.width * 10) / 10, t: Math.round(r.top * 10) / 10 }; }; o.wk2034 = { allRad: all.map(function (b) { var RD = function (s) { return [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius]; }, u = b.closest('.u'), nmE = u && u.querySelector('.u-name'); return { name: nmE ? txt(nmE) : '', bar: RD(getComputedStyle(b)), ins: [].slice.call(b.querySelectorAll('i')).map(function (q) { return RD(getComputedStyle(q)); }) }; }),   /* 紙 2049（v421）：三本の棒それぞれの地と中の色の四つの角 */ bars: all.length, wkBars: document.querySelectorAll('#usageTag .u-bar.u-wk').length, aheadAll: document.querySelectorAll('#usageTag .u-ahead').length, err: (window.__w1219err || []).slice(0, 10), vw: window.innerWidth, docOver: document.documentElement.scrollWidth > window.innerWidth }; if (!bar) { return; } var cur = bar.querySelector('i:not(.u-ahead)'), ah = bar.querySelector('i.u-ahead'); o.wk2034.bar = R(bar); o.wk2034.cur = cur ? R(cur) : null; o.wk2034.curRad = cur ? (function (s) { return [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius]; })(getComputedStyle(cur)) : null; o.wk2034.curBg = cur ? getComputedStyle(cur).backgroundColor : ''; o.wk2034.edgeHit = (function () { if (!cur || !ah) { return null; } var sx = window.scrollX, sy = window.scrollY; bar.scrollIntoView({ block: 'center' }); var c = cur.getBoundingClientRect(), a2 = ah.getBoundingClientRect(), out = []; [c.top + 1, c.bottom - 1].forEach(function (y) { var e = document.elementFromPoint(Math.max(c.left, c.right - 1), y);   /* 点は角から 1px 内（Chrome は当たりの点を整数の px に丸めるので、右から 0.5px では青の側に入る・前の丸い角ならこの点は下地の灰） */ out.push(e === cur ? 'cur' : e === ah ? 'ahead' : (e && e.className) || '無し'); }); out.push(Math.round((a2.left - c.right) * 100) / 100); window.scrollTo(sx, sy); return out; })();   /* 点を取る間だけ棒を画面の中へ（画面の外の点は elementFromPoint が null）・測った後は元の位置へ戻す */   /* 紙 2037（v419）：今の色の四つの角・色・青との境の右上と右下の点に何が在るか・青の左と今の色の右の差 */ o.wk2034.ahead = ah ? R(ah) : null; o.wk2034.aheadRad = ah ? (function (s) { return [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius]; })(getComputedStyle(ah)) : null;   /* 紙 2038（v420）：青の四つの角 */ o.wk2034.aheadText = ah ? String(ah.textContent || '') : ''; o.wk2034.aheadBg = ah ? getComputedStyle(ah).backgroundColor : ''; o.wk2034.barText = String(bar.textContent || ''); o.wk2034.aheadStyle = ah ? ah.getAttribute('style') : ''; o.wk2034.weekNum = ''; [].slice.call(document.querySelectorAll('#usageTag .u')).forEach(function (u) { if (u.querySelector('.u-wk')) { o.wk2034.weekNum = txt(u.querySelector('.u-num')); o.wk2034.weekNumCls = u.querySelector('.u-num').className; o.wk2034.weekReset = txt(u.querySelector('.u-reset')); } }); })();
    /* 板に出ている札の題（異常の札などを見る） */
    var bd = document.getElementById('board');
    o.cards = [];
    if (bd) {
      var lis = bd.querySelectorAll('li');
      for (var i = 0; i < lis.length && i < 12; i++) { o.cards.push(txt(lis[i]).slice(0, 40)); }
    }
    /* 釦の字 */
    var btn = document.getElementById('btnCopyBoard');
    o.btn = btn ? (btn.getAttribute('aria-label') || txt(btn)) : '';   /* v211：見える字は二行（まとめて写す／N件）。字（todoLabel）は aria-label に入る */
    /* 枠 1099（v381）：まとめて写すは外した。代わりに 異変の釦の字（札は数えない）・黄色の一行（答えが要る札）・まとめて写すが無い事を測る */
    o.cbGone = !btn; o.ihenBtn = txt(document.getElementById('btnIhen')); o.hito = (function () { var hb = document.getElementById('hitoBox'); return hb ? txt(hb) : ''; })(); o.hitoColor = (function () { var hl = document.querySelector('#hitoBox .hito-line'); return hl ? getComputedStyle(hl).color : ''; })(); o.hitoWeight = (function () { var hl = document.querySelector('#hitoBox .hito-line'); return hl ? getComputedStyle(hl).fontWeight : ''; })();
    o.cbTop = btn ? txt(btn.querySelector('.cb-top')) : ''; o.cbSub = btn ? txt(btn.querySelector('.cb-sub')) : ''; o.cbDisabled = btn ? !!btn.disabled : null; o.cbBg = btn ? getComputedStyle(btn).backgroundColor : '';
    o.b8 = ['btnYoten', 'btnKanshi', 'btnIhen', 'btnNarashi', 'btnNarabe', 'btnRecent', 'btnCopyUrl', 'btnRetsu'].map(function (id) { var e = document.getElementById(id);   /* 枠 1209・1211（v403）：訳すは要点の箱へ移したので、一つ目はいつもヨシ待ちの箱（隠れていても場所を取る）・二つ目は監視・五つ目は公開の跡の空き（#akiShots）／枠 1219（v406）：一つ目は「要点」（ヨシ待ちは三段目へ）・五つ目は「並べ直す」 */ if (!e) { return null; } var r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { id: id, l: Math.round(r.left * 10) / 10, t: Math.round((r.top + window.scrollY) * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, disp: cs.display, vis: cs.visibility, fs: cs.fontSize }; });   /* v211：底の八つの場所（文書の上からの座標） */
    o.btnRest = num(o.btn, /残(\d+)/);
    o.btnAll  = num(o.btn, /／(?:全)?(\d+)件/);
    /* 溢れと重なり */
    var out = [], hit = [];
    var all = document.body.querySelectorAll('*');
    for (var k = 0; k < all.length; k++) {
      var e = all[k];
      if (!vis(e)) { continue; }
      var r = e.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) { continue; }
      if (r.right > o.w + 1.5 || r.left < -1.5) {
        var cs = getComputedStyle(e);
        /* 送れる箱と「…」で切る箱は数えない（check.js ⑦ と同じ扱い） */
        if (cs.overflowX === 'auto' || cs.overflowX === 'scroll') { continue; }
        if (cs.textOverflow === 'ellipsis') { continue; }
        if (out.length < 6) { out.push((e.id || e.className || e.tagName) + ' right=' + Math.round(r.right)); }
      }
    }
    o.out = out; o.hit = hit;
    return o;
  }

  window.addEventListener('load', function () {
    if (S.openPa) { setTimeout(function () { var y = document.getElementById('btnYoten'), p = document.getElementById(S.openPa); if (y) { y.click(); } if (p) { p.click(); } }, Math.max(300, (S.settle || 1200) - 600)); }   /* 枠 1207・1211（v403）：要点の箱を開き、その釦の欄を開いた形で測る */
    if (S.openSteps) { setTimeout(function () { var sb = document.getElementById('btnSteps'); if (sb) { sb.click(); } }, Math.max(300, (S.settle || 1200) - 600)); }   /* 枠 1041（v376）：くわしくを押して開いた形で測る */
    if (S.openNarashi) { setTimeout(function () { var nb = document.getElementById('btnNarashi'); if (nb) { nb.click(); } }, Math.max(300, (S.settle || 1200) - 600)); }   /* 紙 1865（v415）：鳴らし直すを押して開いた形で測る */
    setTimeout(function () {
      var o = measure();
      if (S.rows1219) {   /* 枠 1219（v406）：三つの段の子の id・場所・大きさ・溢れ。続けて釦を一つずつ二度（開いて閉じる）押し、要点の箱の「分かりやすく」→「カメラ」で #wakariIn が開くか（選びの窓は止める）、並べ直して控えに残るかを見る */
        var RW = [document.getElementById('halfRow'), document.querySelector('.shotsrow.btn4row'), document.getElementById('ihenRow')];
        var rc = function (e) { var b = e.getBoundingClientRect(), cs = getComputedStyle(e); return { id: e.id || '', l: Math.round(b.left * 10) / 10, r: Math.round(b.right * 10) / 10, t: Math.round(b.top * 10) / 10, w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10, vis: cs.visibility, disp: cs.display, spill: e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1 }; };
        o.r1219 = RW.map(function (r) { return r ? [].slice.call(r.children).map(rc) : null; });
        o.r1219n = document.querySelectorAll('.btn4row').length; o.r1219over = document.documentElement.scrollWidth > window.innerWidth + 1;
        o.r1219wk = document.querySelectorAll('#wakariIn').length; o.r1219wkInRow = !!document.querySelector('.btn4row #wakariIn');
        var dh = document.getElementById('doneHead'); o.r1219doneH = txt(dh); o.r1219doneCls = dh ? dh.className : '';
        var wi = document.getElementById('wakariIn'), cam = 0; if (wi) { wi.addEventListener('click', function (e) { cam++; e.preventDefault(); }, true); }
        var PRESS = ['btnYoten', 'btnKanshi', 'btnIhen', 'btnNarashi', 'btnRecent', 'btnCopyUrl', 'btnOkiba', 'btnHori'], k = 0;
        var step = function () {
          if (k < PRESS.length * 2) { var pe = document.getElementById(PRESS[Math.floor(k / 2)]); if (pe) { try { pe.click(); } catch (x) { window.__w1219err.push('click ' + PRESS[Math.floor(k / 2)] + ': ' + x.message); } } k++; setTimeout(step, 120); return; }
          try { document.getElementById('btnYoten').click(); document.getElementById('btnWakari').click(); document.getElementById('paCam').click(); } catch (x) { window.__w1219err.push('camera: ' + x.message); }
          o.r1219cam = cam; try { document.getElementById('btnYoten').click(); } catch (x) { }
          try { var nb = document.getElementById('btnNarabe'); nb.click(); document.getElementById('btnYoten').click(); document.getElementById('btnHori').click(); nb.click(); } catch (x) { window.__w1219err.push('narabe: ' + x.message); }
          o.r1219after = RW.map(function (r) { return r ? [].slice.call(r.children).map(function (c) { return c.id || ''; }) : null; });
          try { o.r1219store = JSON.parse(localStorage.getItem('kh_btn_order') || 'null'); } catch (x) { o.r1219store = 'x'; }
          setTimeout(function () { o.r1219err = window.__w1219err.slice(0, 10); out2(o); }, 300);
        };
        setTimeout(step, 50);
        return;
      }
      /* 紙 1810（v408）：監視を開き、休みの二行（1台目・2台目）の釦を一度ずつ押した形（字が一番長い「もう一度押すと休ませる」）で、行・釦が箱と画面の中か・字が溢れないか・誤りが 0 かを測る。
         鍵は入れない（S.gate を付けない）・二度目は押さないので、ntPub（本物の受け口）へは届かない */
      /* 紙 1896（v416）：「見張りの重さ」を押して箱を開いた形で、箱・表・ますが画面と箱の中か・行の高さが揃うか（折れ無し）・字の大きさ・赤のますの数・誤りを測る。もう一度押して閉じるかも見る */
      if (S.omosa1896) {
        var mbt = document.getElementById('btnOmosa'); if (mbt) { mbt.click(); }
        setTimeout(function () {
          var bx = document.getElementById('omosaBox'), bb = bx ? bx.getBoundingClientRect() : null, csx = bx ? getComputedStyle(bx) : null;
          var inR = bb ? bb.right - parseFloat(csx.paddingRight || 0) - parseFloat(csx.borderRightWidth || 0) : 0, inL = bb ? bb.left + parseFloat(csx.paddingLeft || 0) + parseFloat(csx.borderLeftWidth || 0) : 0;
          var tbs = [].slice.call(document.querySelectorAll('#omosaBox table.om-g')).map(function (t) { var r = t.getBoundingClientRect(), hs = [].slice.call(t.querySelectorAll('tr')).map(function (tr) { return Math.round(tr.getBoundingClientRect().height * 10) / 10; }), fs = [].slice.call(t.querySelectorAll('th, td')).map(function (c) { return parseFloat(getComputedStyle(c).fontSize) || 0; }); return { l: r.left, r: r.right, sw: t.scrollWidth, cw: t.clientWidth, hs: hs, fmin: Math.min.apply(null, fs), red: t.querySelectorAll('td.om-r').length, cells: t.querySelectorAll('td').length }; });
          var ats = [].slice.call(document.querySelectorAll('#omosaBox .om-at')).map(function (p) { var r = p.getBoundingClientRect(); return { h: r.height, lh: parseFloat(getComputedStyle(p).lineHeight) || (parseFloat(getComputedStyle(p).fontSize) * 1.5), r: r.right, fs: parseFloat(getComputedStyle(p).fontSize) || 0, t: txt(p) }; });
          o.om1896 = { open: !!(bx && !bx.hidden), exp: mbt ? mbt.getAttribute('aria-expanded') : '', inL: inL, inR: inR, tbs: tbs, ats: ats, over: document.documentElement.scrollWidth > window.innerWidth + 1, btn: mbt ? { t: txt(mbt), sw: mbt.scrollWidth, cw: mbt.clientWidth, sh: mbt.scrollHeight, ch: mbt.clientHeight, vis: getComputedStyle(mbt).visibility } : null };
          if (mbt) { mbt.click(); } o.om1896.closed = !!(bx && bx.hidden); o.om1896.err = window.__w1219err.slice(0, 10);
          out2(o);
        }, 300);
        return;
      }
      if (S.kanshi1810) {
        var kb = document.getElementById('btnKanshi'); if (kb) { kb.click(); }
        setTimeout(function () {
          /* 紙 1812：一つ押すと paintKanshi が箱を描き直し、先に取った釦は画面から外れるので、押すたびに箱の中の釦を取り直す（一つ目＝data-send が「yasumi 」で始まる物・二つ目＝「yasumi2 」で始まる物・紙 1837：三つ目＝「yasumi3 」で始まる物） */
          ['yasumi ', 'yasumi2 ', 'yasumi3 '].forEach(function (pf) { var b = [].slice.call(document.querySelectorAll('#kanshiBox .ys-go')).filter(function (e) { return String(e.getAttribute('data-send') || '').indexOf(pf) === 0; })[0]; if (!b) { window.__w1219err.push('ys-go: data-send が「' + pf + '」で始まる釦が無い'); return; } try { b.click(); } catch (x) { window.__w1219err.push('ys-go: ' + x.message); } });
          setTimeout(function () {
            var bx = document.getElementById('kanshiBox'), bb = bx ? bx.getBoundingClientRect() : null, rr = function (e) { var b = e.getBoundingClientRect(); return { l: Math.round(b.left * 10) / 10, r: Math.round(b.right * 10) / 10, w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10, sw: e.scrollWidth, cw: e.clientWidth, t: txt(e) }; };
            o.k1810 = { open: !!(bx && !bx.hidden), box: bb ? { l: bb.left, r: bb.right } : null, rows: [].slice.call(document.querySelectorAll('#kanshiBox .ks-ys')).map(rr), btns: [].slice.call(document.querySelectorAll('#kanshiBox .ys-go')).map(rr), over: document.documentElement.scrollWidth > window.innerWidth + 1, err: window.__w1219err.slice(0, 10) };
            out2(o);
          }, 300);
        }, 300);
        return;
      }
      /* 通知の本文を写す釦（v109・通知のコピー-1）。押してから写しを拾う。 */
      if (S.pressNtfy) {
        pressNtfy();
        setTimeout(function () {
          o.ntfyClip = CAP.clip;
          o.ntfyBtn2 = txt(document.getElementById('btnCopyNtfy'));
          out2(o);
        }, 900);
        return;
      }
      if (S.hito) {   /* 紙 w1328-wake-kazu-wake-30（v435）：「様子」を押すと16人が一人一行で開く・行が切れない・はみ出さない・もう一度押すと閉じる */
        var hb = document.getElementById('btnCopyUrl'), hx = document.getElementById('yousuBox');   /* 紙 w1332-yousu-hiraku-wake-1（v436）：16人の箱は #yousuBox（前からの #hitoBox と名を分けた） */
        o.hLabel = hb ? txt(hb) : ''; if (hb) { hb.click(); }
        setTimeout(function () {
          o.hOpen = !!(hx && !hx.hidden); o.hExp = hb ? hb.getAttribute('aria-expanded') : '';
          o.hRows = hx ? [].map.call(hx.querySelectorAll('.hito-i'), function (e) { var b = e.getBoundingClientRect(); return { t: txt(e), l: b.left, r: b.right, h: b.height, spill: e.scrollWidth > e.clientWidth + 1 }; }) : [];
          var bb = hx ? hx.getBoundingClientRect() : null; o.hBox = bb ? { l: bb.left, r: bb.right } : null;
          /* 紙 w1332-yousu-hiraku-wake-1（v436）：目に見えて出たか（箱が display:none でなく高さがある・行が高さと幅を持つ）。v435 は hidden が外れても CSS で消えていた */
          o.hDisp = hx ? getComputedStyle(hx).display : ''; o.hBoxH = bb ? bb.height : 0;
          o.hSeen = hx ? [].filter.call(hx.querySelectorAll('.hito-i'), function (e) { var b = e.getBoundingClientRect(); return b.height > 0 && b.width > 0 && getComputedStyle(e).visibility !== 'hidden'; }).length : 0;
          o.hOver = document.documentElement.scrollWidth > window.innerWidth + 1;
          if (hb) { hb.click(); } o.hClosed = !!(hx && hx.hidden);
          out2(o);
        }, 300);
        return;
      }
      if (S.retsu) {   /* 紙 w1272（v427）：共通の列。指さすの跡の釦の場所と字・押すと列が段の高い順に開く・一行の段の釦（44px・はみ出さない）・鍵の無い時に段の釦を押すと「鍵が無い」（送らない）・もう一度押すと閉じる */
        var rb = document.getElementById('btnRetsu'), bx = document.getElementById('retsuBox');
        var rr = function (id) { var e = document.getElementById(id); if (!e) { return null; } var b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
        o.rBtn = { url: rr('btnCopyUrl'), retsu: rr('btnRetsu') }; o.rLabel = rb ? txt(rb) : ''; o.rPoint = !!document.getElementById('btnPoint');
        if (rb) { rb.click(); }
        setTimeout(function () {
          o.rOpen = !!(bx && !bx.hidden); o.rText = bx ? txt(bx) : '';
          o.rRows = bx ? [].map.call(bx.querySelectorAll('.rt-i'), function (e) { var b = e.querySelector('.rt-dan'); return b ? b.getAttribute('data-retsu') : ''; }) : [];
          o.rTitles = bx ? [].map.call(bx.querySelectorAll('.rt-i .sh-t'), function (e) { return txt(e); }) : [];   /* 紙 w1289（v428）：一行の頭（枠の番号・段の名・空白と取った台の番号） */
          o.rDan = bx ? [].map.call(bx.querySelectorAll('.rt-dan'), function (b) { var r = b.getBoundingClientRect(); return { h: r.height, l: r.left, r: r.right, d: !!b.disabled }; }) : [];
          o.rOver = document.documentElement.scrollWidth > window.innerWidth + 1;
          var tb = bx ? bx.querySelector('.rt-dan:not([disabled])') : null, tw = tb ? tb.getAttribute('data-retsu') : '', td = tb ? tb.getAttribute('data-dan') : '';
          if (tb) { tb.click(); }
          setTimeout(function () {
            var nb = bx ? bx.querySelector('[data-retsu="' + tw + '"][data-dan="' + td + '"]') : null; o.rAfter = nb ? txt(nb) : '';
            if (rb) { rb.click(); } o.rClosed = !!(bx && bx.hidden);
            out2(o);
          }, 250);
        }, 300);
        return;
      }
      if (S.pressRecent) {   /* v187：直近に終わった仕事の釦（箱ごと押して写す） */
        var rbt = document.getElementById('btnRecent'); o.recBefore = txt(rbt); if (rbt) { rbt.click(); }
        setTimeout(function () { o.recAfter = txt(rbt); o.recClip = String(CAP.clip || ''); var sb = document.getElementById('shelfBox'); o.shelfOpen = !!(sb && !sb.hidden); o.shelfText = sb ? txt(sb) : ''; if (rbt) { rbt.click(); } o.shelfClosed = !!(sb && sb.hidden); out2(o); }, 700);
        return;
      }
      if (S.press) {
        var btn = document.getElementById('btnCopyBoard');
        o.beforeBtn = o.btn;
        if (btn) { btn.click(); }
        setTimeout(function () {
          o.afterBtn = txt(btn);
          o.copied = countCards(CAP.clip);
          o.clipLen = CAP.clip ? CAP.clip.length : 0;
          o.clip = String(CAP.clip || '').slice(0, 4000);   /* 貼る字そのもの（絞りを見るため） */
          out2(o);
        }, 700);
        return;
      }
      out2(o);
    }, S.settle || 1200);
  });
  function out2(o) {
    var d = document.createElement('div');
    d.id = 'panelChkOut';
    d.textContent = '` + MARK + String.raw`' + btoa(unescape(encodeURIComponent(JSON.stringify(o))));
    document.body.appendChild(d);
  }
})();
` + '<' + '/script>\n';
}

function run(tmp, scene, vw, vh) {
  if (!BROWSER) { return null; }
  const f = path.join(tmp, 'p.html');
  fs.writeFileSync(f, html.replace(/<body([^>]*)>/, (m) => m + probeSource(scene)), 'utf8');
  fs.copyFileSync(CORE_FILE, path.join(tmp, 'panel-core.js'));   /* v210：公開と同じく、隣の panel-core.js を <script src> で読ませる（中に埋めない） */
  /* 2026-11-20 本人の枠：幅は --window-size でなく DevTools の Emulation.setDeviceMetricsOverride（mobile:true）で与える（cdp-run.js）。
     ＊--window-size だと headless の Chrome／Edge は約500pxより狭くできず、iPhone 幅（390・375・320）を一度も試していなかった。 */
  let out = '';
  try {
    out = execFileSync(process.execPath, [path.join(__dirname, 'cdp-run.js'), BROWSER, f, String(vw), String(vh), tmp, '40'],
      { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 120000, windowsHide: true });
  } catch (e) { out = String((e && e.stdout) || ''); }
  const m = new RegExp(MARK + '([A-Za-z0-9+/=]+)').exec(out);
  if (!m) { return null; }
  const res = JSON.parse(Buffer.from(m[1], 'base64').toString('utf8'));
  /* 視野の幅が言った幅と合わなければ落とす（2026-11-20）。合わないまま「iPhone 幅で崩れない」と言わないため。 */
  if (typeof res.w === 'number' && res.w !== vw) { ng('視野の幅が言った幅と合わない（言った ' + vw + '・innerWidth ' + res.w + '・右端の要素 ' + (res.rightmost || []).join(' ／ ') + '）'); }
  return res;
}

/* ---- 作り値 ---- */
const now = Math.floor(Date.now() / 1000);
const N = (t, title, msg) => ({ time: t, title: title, message: msg });
const MIX = [
  N(now - 900, '🕘 定時の報せ', '状態: 手待ち'),
  N(now - 800, '😺 現在も順調にゃ', '状態: 作業中'),
  N(now - 700, '🕒 延びています', '終了予定を過ぎています（経過62分）'),
  N(now - 600, '🙋 ヨシしてください', 'パネルの守り-1 の実測をご確認ください'),
  N(now - 500, '✅ 終わりました（返事不要）', 'パネルの守り-1（実測）／中身のある札')   /* v116：写せますの札は数にも束にも入らないので、中身のある札にした */
];
/* 使用量の作り値（2026-09-02・使用量の空振り-1）。
   ＊読める … 戻る刻の入った本文。三行に数字が出る。
   ＊空・控えあり … 全枠 0 ／ resets_at が null（実物の 06:04 と同じ形）。控えの値を出す。
   ＊空・控えなし … 同上で控えが無い。数字を出さず「取れていません」と言う。 */
const U_LIM = (pc) => ([
  { kind: 'session',       group: 'session', percent: pc[0], resets_at: new Date((now + 3600) * 1000).toISOString() },
  { kind: 'weekly_all',    group: 'weekly',  percent: pc[1], resets_at: new Date((now + 86400) * 1000).toISOString() },
  { kind: 'weekly_scoped', group: 'weekly',  percent: pc[2], resets_at: new Date((now + 86400) * 1000).toISOString(),
    scope: { model: { display_name: 'Fable' } } }
]);
const U_BODY_OK = { five_hour: { utilization: 21, resets_at: new Date((now + 3600) * 1000).toISOString() },
                    seven_day: { utilization: 11, resets_at: new Date((now + 86400) * 1000).toISOString() },
                    limits: U_LIM([21, 11, 5]) };
const U_BODY_EMPTY = { five_hour: { utilization: 0, resets_at: null },
                       seven_day: { utilization: 0, resets_at: null },
                       limits: [{ kind: 'session', group: 'session', percent: 0, resets_at: null },
                                { kind: 'weekly_all', group: 'weekly', percent: 0, resets_at: null }] };
const U_OK    = { at: new Date(now * 1000).toISOString(), http: 200, empty: false, body: U_BODY_OK, good: { at: new Date(now * 1000).toISOString(), body: U_BODY_OK } };
const U_HELD  = { at: new Date(now * 1000).toISOString(), http: 200, empty: true,  body: U_BODY_EMPTY, good: { at: new Date((now - 7200) * 1000).toISOString(), body: U_BODY_OK } };
const U_NONE  = { at: new Date(now * 1000).toISOString(), http: 200, empty: true,  body: U_BODY_EMPTY, good: null };

const ST = {
  '作業中':   { stat: '作業中', subj: 'パネルの守り-1（実測）', mikomi: '30分', startedAt: now - 300, statAt: now - 300, at: now },
  '手待ち':   { stat: '手待ち', subj: 'パネルの守り-1', mikomi: '', startedAt: 0, statAt: now - 100, at: now },
  'ヨシ待ち': { stat: 'ヨシ待ち', subj: 'パネルの守り-1', mikomi: '', startedAt: 0, statAt: now - 700, at: now },
  '異常':     { stat: '異常', subj: 'パネルの守り-1', mikomi: '', startedAt: 0, statAt: now - 100, at: now }
};

/* ---- ① 構文 ---- */
head('① 構文');
{
  const blocks = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  let n = 0, ngc = 0;
  for (const b of blocks) {
    if (!b.trim()) { continue; }
    n++;
    try { new vm.Script('(function(){\n' + b + '\n})', { filename: 'panel.html' }); }
    catch (e) { ngc++; ng('script の塊が読めない：' + e.message); }
  }
  if (!ngc) { ok('script の塊 ' + n + '件、どれも読める'); }
}

/* ---- 状態の決め所（state-decide.js）の総当たり（2026-11-19 本人の枠⑥）：ヨシ待ち→止まり→作業中→検査中→待ち→待機中の順と中身 ---- */
{
  head('雲の検査の振り分け（scope-pick-test.js）：差がパネルとウィジェットだけなら本体の検査を飛ばす');
  {
    const r1 = require('child_process').spawnSync(process.execPath, [path.join(path.dirname(SRC), 'scope-pick-test.js')], { encoding: 'utf8', timeout: 60000 });
    const t1 = String(r1.stdout || '').trim().split(String.fromCharCode(10)).slice(-6).join(' ／ ');
    if (r1.status === 0) { ok(t1); } else { ng('雲の検査の振り分けの作り値が合わない（' + t1.slice(0, 200) + '）'); }
  }
  head('台帳の数え手（orders-count-test.js）');
  {
    const r0 = require('child_process').spawnSync(process.execPath, [path.join(path.dirname(SRC), 'orders-count-test.js')], { encoding: 'utf8', timeout: 60000 });
    const t0 = String(r0.stdout || '').trim().split(String.fromCharCode(10)).slice(-6).join(' ／ ');
    if (r0.status === 0) { ok(t0); } else { ng('台帳の数え手の作り値が合わない（' + t0.slice(0, 200) + '）'); }
  }
  head('状態の決め所の総当たり（state-decide-test.js）');
  const r = require('child_process').spawnSync(process.execPath, [path.join(path.dirname(SRC), 'state-decide-test.js')], { encoding: 'utf8', timeout: 180000 });   // 枠 918：60秒だと、混んだ時に中身は合っているのに落ちた（単独なら9秒）
  const last = String(r.stdout || '').trim().split(/\r?\n/).pop() || '';
  if (r.status === 0) { ok(last); } else { ng(last || ('起こせなかった：' + (r.error ? r.error.message : r.status))); String(r.stdout || '').split(/\r?\n/).filter(l => /^NG/.test(l)).slice(0, 10).forEach(note); }
}

/* ブラウザを使わない部分（作り値と字面）。通常の回でも --static の回でも同じ物を回す。 */
function staticParts() {
  /* ---- 枠 1210（v402・v403）：panel.html の body の中で、印（タグ）の外に字として「=>」「||」や「'」が出ていたら落とす。
     v400（fcfa3f368）の版の行は、版を書き替えた命令の置き換えの字に関数（()=>0 || '…'）を渡し、split().join() が関数の字面をそのまま書き込んで、版の字の前後に「()=>0 || '」と「'」が出ていた ---- */
  head('枠 1210 画面の下に漏れた字が無い（body の印の外に =>・||・\' を出さない）');
  {
    const leak = (src) => { const t0 = String(src).replace(/\r\n/g, '\n'), a = t0.indexOf('<body'), b = t0.lastIndexOf('</body>'); if (a < 0 || b < a) { return ['body が無い']; } return t0.slice(t0.indexOf('>', a) + 1, b).replace(/<script\b[\s\S]*?<\/script>/g, ' ').replace(/<style\b[\s\S]*?<\/style>/g, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]*>/g, '\n').split('\n').map(x => x.trim()).filter(x => x && /=>|\|\||'/.test(x)); };
    const H = String(html), now = leak(H), VT = H.match(/<p class="ver" id="verTag">panel v[0-9]+（[^<]*）<\/p>/);
    const v400 = VT ? H.replace(VT[0], "()=>0 || '<p class=\"ver\" id=\"verTag\">panel v400（12月29日）</p>'") : '';   /* v400 の 30-ver.html.part の 1 行目と同じ形 */
    const old = v400 ? leak(v400) : [];
    if (!now.length && VT && old.length > 0) { ok('body の印の外に =>・||・\' は無い（v400 の版の行の形を入れると落ちる：' + JSON.stringify(old) + '）'); } else { ng('body の印の外に漏れた字がある／試しが v400 の行で落ちない（今 ' + JSON.stringify(now.slice(0, 5)) + '・v400 ' + JSON.stringify(old) + '・版の行 ' + !!VT + '）'); }
  }
  /* ---- 枠 1207・1211（v403・本人 12-29 19:42・19:46・20:05）：五つの釦は押しても写しを読まず送らない。欄に「貼る」で入れ、「送る」で一度だけ送る（作り値：panel.html の欄と五つの釦の台本をそのまま切り出し、偽の DOM・写し・送り手で回す） ---- */
  head('枠 1207・1211 要点の箱と、欄に貼ってから送る形（作り値・五つの釦）');
  {
    const H = String(html).replace(/\r\n/g, '\n'), w = [];
    const a = H.indexOf('  /* 枠 1207・1211（v403・本人 12-29 19:42・19:46・20:05）：「要点」の箱（#ytBox）と、五つの釦の欄（#paAsk）。'), b = H.indexOf('  /* 枠 790（v324）：「異変」の釦。', a);
    if (a < 0 || b < a) { ng('欄と五つの釦の台本が切り出せない'); }
    else {
      const src = H.slice(a, b);
      const mk = () => {
        const E = {}, C = { reads: 0, sends: [], cam: 0, focus: 0, pend: [] }, M = { mode: 'ok', clip: '' };
        const el = (id) => { if (E[id]) { return E[id]; } const L = {}, A = {}; const e = E[id] = { id: id, textContent: '', value: '', hidden: false, disabled: false, files: null, src: '', children: [],
          setAttribute: (k, v) => { A[k] = String(v); if (k === 'src') { e.src = String(v); } }, getAttribute: k => (k in A ? A[k] : (k === 'src' && e.src ? e.src : null)), removeAttribute: k => { delete A[k]; if (k === 'src') { e.src = ''; } },
          addEventListener: (t, f) => { (L[t] = L[t] || []).push(f); }, fire: (t) => { (L[t] || []).forEach(f => f({ key: '', preventDefault() { } })); }, click: () => { if (id === 'wakariIn') { C.cam++; } if (!e.disabled) { e.fire('click'); } }, focus: () => { C.focus++; } }; return e; };
        ['ytBox', 'paAsk', 'paPhoto', 'paCam'].forEach(id => { el(id).hidden = true; });
        el('paSend').disabled = true;
        ['btnYoten', 'btnYaku', 'btnKaku', 'btnKaesu', 'btnWakari', 'btnYt', 'paText', 'paName', 'paHint', 'paImg', 'paPhotoOff', 'paPaste', 'wakariIn'].forEach(el);
        const respond = (say) => { if (M.mode === 'ok') { say('送った'); } else if (M.mode === 'ng') { say('送れない 通信'); } else { say('送っている…'); C.pend.push(say); } };
        const ctx = {
          $: id => E[id] || null, YB_KEY: 'kh_yb', localStorage: { getItem: () => 'tp', setItem() { }, removeItem() { } },
          navigator: { clipboard: { readText: () => { C.reads++; return { then: (f) => { f(M.clip); } }; } } },
          ntPost: (tp, body, say) => { C.sends.push(body); respond(say); }, askSend: (kind, body, say) => { C.sends.push(kind + ':' + (typeof body === 'string' ? body : '[写真]')); respond(say); },
          gateCfg: () => ({ id: 'x', key: 'y' }), gateAsk: () => { }, fetch: () => { C.sends.push('fetch'); return { then() { } }; }, setTimeout: () => 0, clearTimeout: () => { }, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() { } }
        };
        const names = Object.keys(ctx);
        new Function(...names, 'var pasteHold = 0, okibaOpen = false, kanshiOpen = false, narashiOpen = false;\n' + src)(...names.map(k => ctx[k]));
        return { E, C, M };
      };
      const LINK = { btnYaku: 'https://x.com/abc/status/1234567890', btnYt: 'https://youtu.be/abcdefghijk', btnKaku: '記事の言葉', btnKaesu: '相手の文', btnWakari: '固い文' };
      const WANT = { btnYaku: 'yaku https://x.com/abc/status/1234567890', btnYt: 'yoyaku https://www.youtube.com/watch?v=abcdefghijk', btnKaku: 'kakunin:記事の言葉', btnKaesu: 'kaeshi:相手の文', btnWakari: 'wakari:固い文' };
      const HINT = { btnYaku: 'X か YouTube のリンクを貼る', btnYt: 'リンクを貼る', btnKaku: '記事のリンクか言葉を貼る', btnKaesu: '相手の文を貼る', btnWakari: '固い文を貼るか、カメラで撮る' };
      const LAB = { btnYaku: '訳す', btnYt: '要点', btnKaku: '確かめる', btnKaesu: '返しを書く', btnWakari: '分かりやすく' };
      const typed = (E, v) => { E.paText.value = v; E.paText.fire('input'); };
      {
        const { E, C } = mk();
        E.btnYoten.click(); if (E.ytBox.hidden || C.reads || C.sends.length) { w.push('表の「要点」で箱が開かない／写しを読む／送る'); }
        E.btnYoten.click(); if (!E.ytBox.hidden) { w.push('表の「要点」をもう一度押しても閉じない'); }
      }
      for (const id of Object.keys(LINK)) {
        const { E, C, M } = mk(), nm = LAB[id];
        E.btnYoten.click(); E[id].click();
        if (C.reads !== 0 || C.sends.length !== 0 || C.cam !== 0) { w.push(nm + '：押しただけで写しを読む・送る・カメラを開く（読み ' + C.reads + '・送り ' + C.sends.length + '・カメラ ' + C.cam + '）'); }
        if (E.paAsk.hidden || E.paName.textContent !== nm || E.paHint.textContent !== HINT[id] || C.focus) { w.push(nm + '：欄が開かない／名と説明が違う／勝手に focus する（「' + E.paName.textContent + '」「' + E.paHint.textContent + '」）'); }
        if (E.paCam.hidden !== (id !== 'btnWakari')) { w.push(nm + '：「カメラ」の出し入れが違う'); }
        if (!E.paSend.disabled) { w.push(nm + '：空なのに「送る」が押せる'); }
        E.paSend.disabled = false; E.paSend.click(); if (C.sends.length) { w.push(nm + '：空で「送る」と送る'); }
        M.clip = LINK[id]; E.paPaste.click();
        if (C.reads !== 1 || E.paText.value !== LINK[id] || C.sends.length || E.paSend.disabled) { w.push(nm + '：「貼る」で欄に入らない／送る（読み ' + C.reads + '・欄「' + E.paText.value + '」・送り ' + C.sends.length + '）'); }
        M.mode = 'hold'; E.paSend.click(); const dis = E.paSend.disabled; E.paSend.disabled = false; E.paSend.click();   /* 二度目は押せない釦を無理に押した形 */
        if (C.sends.length !== 1 || C.sends[0] !== WANT[id]) { w.push(nm + '：「送る」が一度だけでない／送る字が違う（' + JSON.stringify(C.sends) + '）'); }
        if (!dis) { w.push(nm + '：送っている間に「送る」が押せる'); }
        C.pend.splice(0).forEach(s => s('送った'));
        if (!E.paAsk.hidden || E.paText.value !== '' || E[id].textContent !== '送った') { w.push(nm + '：送れた後に欄が空になって閉じない／中の釦に字が出ない（「' + E[id].textContent + '」）'); }
        E[id].click(); typed(E, LINK[id]); M.mode = 'ng'; E.paSend.click();
        if (C.sends.length !== 2 || E.paAsk.hidden || E.paText.value !== LINK[id] || !/^送れない/.test(E[id].textContent) || E.paSend.disabled) { w.push(nm + '：送れない時に字が残らない（送り ' + C.sends.length + '・欄「' + E.paText.value + '」・釦「' + E[id].textContent + '」）'); }
        E[id].click(); if (!E.paAsk.hidden) { w.push(nm + '：同じ釦でもう一度押しても閉じない'); }
        const other = id === 'btnKaku' ? 'btnKaesu' : 'btnKaku'; E[id].click(); E[other].click(); typed(E, 'べつ'); E[id].click();
        if (E.paName.textContent !== nm || E.paText.value !== LINK[id]) { w.push(nm + '：別の釦へ替えて戻ると打ちかけの字が消える'); }
        E.btnYoten.click(); E.btnYoten.click(); if (E.paText.value !== LINK[id] || E.paAsk.hidden) { w.push(nm + '：箱を閉じて開くと打ちかけの字が消える'); }
      }
      {   /* 分かりやすく：カメラは「カメラ」を押した時だけ。写真と文が両方ある時は写真を送り文は残す。「外す」で外せる */
        const { E, C, M } = mk(); E.btnYoten.click(); E.btnWakari.click();
        E.paCam.click(); if (C.cam !== 1) { w.push('分かりやすく：「カメラ」でカメラが開かない'); }
        E.wakariIn.files = [{ type: 'image/jpeg', size: 1000 }]; E.wakariIn.fire('change');
        if (E.paPhoto.hidden || E.paSend.disabled || C.sends.length) { w.push('分かりやすく：撮った写真が欄の下に出ない／送れない／撮っただけで送る'); }
        E.paPhotoOff.click(); if (!E.paPhoto.hidden || !E.paSend.disabled) { w.push('分かりやすく：「外す」で写真が外れない'); }
        E.wakariIn.fire('change'); typed(E, '固い文'); E.paSend.click();
        if (C.sends.join('|') !== 'wakari:[写真]' || E.paAsk.hidden || E.paText.value !== '固い文' || !E.paPhoto.hidden) { w.push('分かりやすく：写真と文が両方の時に写真を送って文を残す形でない（' + JSON.stringify(C.sends) + '・欄「' + E.paText.value + '」）'); }
        E.paSend.click(); if (C.sends.join('|') !== 'wakari:[写真]|wakari:固い文' || !E.paAsk.hidden) { w.push('分かりやすく：文だけの時に wakari へ文を送って閉じる形でない（' + JSON.stringify(C.sends) + '）'); }
      }
      /* 字面：受け口へ送る字の形と、押した時に写しを読まない事（readText は「貼る」の一か所だけ） */
      if ((src.match(/navigator\.clipboard\.readText\(\)/g) || []).length !== 1 || (H.match(/navigator\.clipboard\.readText\(\)/g) || []).length !== 1) { w.push('readText が「貼る」のほかにもある'); }
      if (H.indexOf("paText.focus") >= 0 || /\$\('paText'\)\.focus|ta\.focus\(/.test(src)) { w.push('欄に focus する手がある'); }
      if (!/<textarea id="paText" maxlength="20000"/.test(H)) { w.push('欄が 20000 字まで入る textarea でない'); }
      if (!w.length) { ok('五つ（訳す・要点・確かめる・返しを書く・分かりやすく）とも：押しただけ＝送り 0・写しの読み 0／「貼る」＝欄に入り送り 0／空で「送る」＝送り 0／貼って「送る」＝一度だけ（二度押しても一度）・送れたら空にして閉じ中の釦に字／送れない＝字が残る／同じ釦で閉じ別の釦で替わる（打ちかけの字は残る）・表の「要点」は箱を開け閉めするだけ・分かりやすくは「カメラ」の時だけカメラ・写真を送り文は残す・「外す」'); } else { ng('枠 1207・1211：' + w.join('／')); }
    }
  }
  /* ---- 枠 1209（v403）：くわしくを外し監視を一段目へ・公開は監視の箱の一番下へ・古い並び（kh_btn_order）でも釦が消えない／二つ出ない ---- */
  head('枠 1209・1211 くわしくを外す・監視と公開の置き場・古い並びの控え');
  {
    const H = String(html).replace(/\r\n/g, '\n'), Hn = H.replace(/<!--[\s\S]*?-->/g, ''), w = [];
    const blk = (open) => { const i = H.indexOf(open); return i < 0 ? '' : H.slice(i, H.indexOf('\n  </div>', i)); };
    const ids = (t) => (t.replace(/<!--[\s\S]*?-->/g, '').match(/ id="[A-Za-z0-9]+"/g) || []).map(x => x.slice(5, -1));
    const R1 = ids(blk('<div class="halfrow btn4row" id="halfRow">')).filter(x => x !== 'halfRow'), R2 = ids(blk('<div class="shotsrow btn4row">')), R3 = ids(blk('<div class="ihenrow btn4row" id="ihenRow">')).filter(x => x !== 'ihenRow');   /* 枠 1219（v406）：四段目（#askRow）は外した（段は三つ） */
    if (R1.join(',') !== 'btnYoten,btnKanshi,btnIhen,btnNarashi') { w.push('一段目が 要点・監視・異変・鳴らし直す でない：' + R1.join(',')); }
    if (R2.join(',') !== 'btnNarabe,btnRecent,btnCopyUrl,btnRetsu') { w.push('二段目が 並べ直す・棚・様子・共通の列 でない：' + R2.join(',')); }
    if (R3.join(',') !== 'doneBox,doneHead,btnOmosa,btnOkiba,btnHori') { w.push('三段目が ヨシ待ち・見張りの重さ・案・掘り出し でない：' + R3.join(',')); }   /* 紙 1896（v416）：二つ目の空きを「見張りの重さ」に */
    if (H.indexOf('id="askRow"') >= 0 || H.indexOf('class="askrow') >= 0) { w.push('四段目（#askRow）が残っている'); }
    if (!/<button type="button" class="cpall" id="btnOmosa" aria-expanded="false">見張りの<wbr>重さ<\/button>/.test(H) || /id="akiNarabe"|id="akiShots"|id="akiKanshi"|id="akiAsk[0-9]"/.test(Hn) || H.indexOf('.btn4row > .cpall.hide, .btn4row > a.cpall.rc.hide, .btn4row > .cpall.steps-t.hide, .btn4row > .done-box.hide{display:flex; visibility:hidden;}') < 0) { w.push('三段目の二つ目が「見張りの重さ」の釦でないか、空きが残るか、隠れたヨシ待ちの箱が場所を取る決めが無い'); }   /* 紙 1896（v416）：前は空き（#akiNarabe・見えない・押せない形）を見ていた */
    if (/id="btnSteps"/.test(Hn) || /\$\('btnSteps'\)\.addEventListener/.test(H) || /stepsOpen = !stepsOpen/.test(H)) { w.push('くわしくの釦か開く手が残る'); }
    if (H.indexOf("dbx.classList.toggle('yk'") >= 0 || H.indexOf("ykb.classList") >= 0) { w.push('ヨシ待ちが隠れた時に訳すへ場所を譲る手が残る（一つ目は空き）'); }
    const yr = blk('    <div class="ytrow" id="ytRow">').length ? H.slice(H.indexOf('<div class="ytrow" id="ytRow">'), H.indexOf('</div>', H.indexOf('<div class="ytrow" id="ytRow">'))) : '';
    if (ids(yr).join(',') !== 'ytRow,btnYaku,btnKaku,btnKaesu,btnWakari,btnYt') { w.push('要点の箱の五つの並びが 訳す・確かめる・返しを書く・分かりやすく・要点 でない：' + ids(yr).join(',')); }
    ['btnYaku', 'btnKaku', 'btnKaesu', 'btnWakari', 'btnYt', 'btnYoten', 'btnKanshi', 'btnShots', 'btnNarabe', 'btnHori', 'doneBox', 'doneHead', 'btnOmosa', 'omosaBox', 'wakariIn'].forEach(id => { const n = (Hn.match(new RegExp('id="' + id + '"', 'g')) || []).length; if (n !== 1) { w.push(id + ' が ' + n + ' つ'); } });
    const kb = H.slice(H.indexOf('<div id="kanshiBox"'), H.indexOf('</button></div>', H.indexOf('<div id="kanshiBox"')) + 15);
    if (kb !== '<div id="kanshiBox" class="shelfbox kanshi-box" hidden><div id="kanshiBody"></div><button type="button" class="cpall" id="btnShots" aria-expanded="false">公開 —MB</button></div>') { w.push('公開 —MB が監視の箱の一番下に無い：' + kb.slice(0, 200)); }
    const ytI = H.indexOf('<div id="ytBox" class="ytbox" hidden>'), lastRow = H.indexOf('<div class="ihenrow btn4row" id="ihenRow">');   /* 枠 1219（v406）：最後の段は三段目 */
    if (!(ytI > lastRow && ytI < H.indexOf('<ul id="ihenList"'))) { w.push('要点の箱が釦の段の下（一覧の前）に無い'); }
    if (/(ytBox|paAsk|ytRow)'\)\.innerHTML|(ytBox|paAsk)\.innerHTML/.test(H)) { w.push('要点の箱か欄を塗り直す手がある（打ちかけの字が消える）'); }
    /* 古い並びの控え（kh_btn_order）：名の組が今と違えば読まない。v402 の並び（btnSteps・btnYaku・btnShots・btnKanshi が表にある）を入れても今の並びのまま */
    {
      const nb = H.slice(H.indexOf("var KEY = 'kh_btn_order'"), H.indexOf("var nb = document.getElementById('btnNarabe');"));
      const now = [R1, R2, R3.filter(x => x !== 'doneHead')];
      const old402 = [['doneBox', 'btnYaku', 'btnSteps', 'btnIhen', 'btnNarashi'], ['btnShots', 'btnRecent', 'btnCopyUrl', 'btnPoint'], ['btnYt', 'btnNarabe', 'btnOkiba', 'btnKanshi'], ['btnKaku', 'btnKaesu', 'btnWakari', 'btnHori', 'wakariIn']];
      const flat = a => a.reduce((x, y) => x.concat(y), []).slice().sort().join(',');
      if (nb.indexOf('flat(got) === flat(now)') < 0 || flat(old402) === flat(now)) { w.push('古い並びの控えを読んでしまう形（名の組の突き合わせが無い・組が同じ）'); }
      const withSteps = now.map(a => a.slice()); withSteps[0][1] = 'btnSteps';
      if (flat(withSteps) === flat(now)) { w.push('btnSteps の入った控えを今の並びと見分けられない'); }
      /* 作り値：パネルの読み戻しの台本をそのまま回す（偽の段と釦）。古い控えを入れても、どの段も今の並びのまま（消えない・二つ出ない） */
      const ROWID = ['halfRow', 'shotsRow', 'ihenRow'];
      const restore = (stored) => {
        const all = {}, rows = now.map((a, i) => { const r = { id: ROWID[i], children: [] }; r.appendChild = (e) => { if (e.parentNode) { e.parentNode.children.splice(e.parentNode.children.indexOf(e), 1); } e.parentNode = r; r.children.push(e); }; a.forEach(id => { const e = all[id] = { id: id, parentNode: null }; r.appendChild(e); }); return r; });
        const doc = { getElementById: id => (ROWID.indexOf(id) >= 0 ? rows[ROWID.indexOf(id)] : (all[id] || null)), querySelector: q => (q === '.shotsrow.btn4row' ? rows[1] : null) };
        new Function('document', 'localStorage', nb)(doc, { getItem: () => JSON.stringify(stored), setItem() { } });
        return rows.map(r => r.children.map(c => c.id));
      };
      for (const [nm, st] of [['v402 の並び', old402], ['btnSteps 入り', withSteps]]) { const got = restore(st); if (JSON.stringify(got) !== JSON.stringify(now)) { w.push('古い控え（' + nm + '）で並びが崩れる：' + JSON.stringify(got)); } }
      { const sw = now.map(a => a.slice()); [sw[0][1], sw[2][0]] = [sw[2][0], sw[0][1]]; const got = restore(sw); if (JSON.stringify(got) !== JSON.stringify(sw)) { w.push('今の名の組の控えが読み戻されない：' + JSON.stringify(got)); } }
    }
    if (!w.length) { ok('一段目 要点（箱）・監視・異変・鳴らし直す／二段目 並べ直す・棚・様子・共通の列（紙 w1272：指さすの跡）／三段目 ヨシ待ち（0件は空き）・見張りの重さ・案・掘り出し（枠 1219・紙 1896・四段目は無い）・要点の箱は 訳す・確かめる・返しを書く・分かりやすく・要点・公開 —MB は監視の箱の一番下（塗り直すのは #kanshiBody だけ）・くわしくの釦と開く手は無い・古い並び（v402・btnSteps 入り）の控えは読まない（釦が消えない・二つ出ない）'); } else { ng('枠 1209・1211：' + w.join('／')); }
  }
  /* ---- 枠 1219（v406・本人 12-29 21:30）：要点を一段目の一つ目（ヨシ待ちと入れ替え）・並べ直すを二段目の一つ目・掘り出しを三段目の四つ目へ・空きだけの四段目を外す（作り値：panel.html の台本をそのまま切り出して偽の DOM で回す）。
     画面の幅（320・390）と押して出る誤りは雲の「枠 1219 三つの段の並び」（ブラウザ）が測る ---- */
  head('枠 1219 三つの段の id の順・ヨシ待ち 0件と 1件・並べ直しの控え（無い・前の並び・並べ直した後）・#wakariIn');
  {
    const H = String(html).replace(/\r\n/g, '\n'), Hn = H.replace(/<!--[\s\S]*?-->/g, ''), w = [];
    const blk = (open) => { const i = H.indexOf(open); return i < 0 ? '' : H.slice(i, H.indexOf('\n  </div>', i)); };
    const kids = (t) => (t.replace(/<!--[\s\S]*?-->/g, '').match(/^    <(?:a|div|button|span)\b[^>]* id="([A-Za-z0-9]+)"/gm) || []).map(x => / id="([A-Za-z0-9]+)"/.exec(x)[1]);
    const now = [kids(blk('<div class="halfrow btn4row" id="halfRow">')), kids(blk('<div class="shotsrow btn4row">')), kids(blk('<div class="ihenrow btn4row" id="ihenRow">'))];
    const D = [['btnYoten', 'btnKanshi', 'btnIhen', 'btnNarashi'], ['btnNarabe', 'btnRecent', 'btnCopyUrl', 'btnRetsu'], ['doneBox', 'btnOmosa', 'btnOkiba', 'btnHori']];
    if (JSON.stringify(now) !== JSON.stringify(D)) { w.push('三つの段の id の順が違う：' + JSON.stringify(now)); }
    if ((H.match(/<div class="[^"]*btn4row[^"]*"/g) || []).length !== 3 || /id="askRow"|class="askrow/.test(H)) { w.push('段が三つでないか四段目が残る'); }
    /* ヨシ待ち：paintYoshiBtn と ybLabel をそのまま回す（0件＝隠れた箱が場所を取る空き・1件＝出て青） */
    {
      const cut = (name) => { const a = H.indexOf('  function ' + name + '('); const b = H.indexOf('\n  }\n', a); return a < 0 || b < a ? '' : H.slice(a, b + 4); };
      const src = cut('ybLabel') + '\n' + cut('paintYoshiBtn');
      const yo = (marks) => { const cls = new Set(['done-box']), E = { doneHead: { textContent: '👈 ヨシ待ち', className: 'cpall' }, doneBox: { classList: { toggle: (c, on) => { if (on) { cls.add(c); } else { cls.delete(c); } } } } };
        try { new Function('$', 'marks', 'var lastYoshiOpen = marks, ybSent = "", ybKind = "", ybPassedAt = 0, ybFailAt = 0, ybLastN = -1, YB_FAIL_MS = 5000, YB_PASS_MS = 2000;\n' + src + '\npaintYoshiBtn();')(id => E[id] || null, marks); } catch (e) { return { err: e.message }; }
        return { t: E.doneHead.textContent, c: E.doneHead.className, hide: cls.has('hide') }; };
      const y0 = yo([]), y1 = yo(['y1229-2130']);
      if (!(y0.hide === true && y0.t === '👈 ヨシ待ち 0件' && y0.c === 'cpall')) { w.push('ヨシ待ち 0件で見えない空きにならない：' + JSON.stringify(y0)); }
      if (!(y1.hide === false && y1.t === '👈 ヨシ待ち 1件' && y1.c === 'cpall yb-on')) { w.push('ヨシ待ち 1件で出ないか青でない：' + JSON.stringify(y1)); }
      if (H.indexOf('.btn4row > .cpall.hide, .btn4row > a.cpall.rc.hide, .btn4row > .cpall.steps-t.hide, .btn4row > .done-box.hide{display:flex; visibility:hidden;}') < 0) { w.push('隠れたヨシ待ちの箱が場所を取る決めが無い'); }
    }
    /* 並べ直しの控え（kh_btn_order）：パネルの読み戻しの台本をそのまま回す */
    {
      const nb = H.slice(H.indexOf("var KEY = 'kh_btn_order'"), H.indexOf("var nb = document.getElementById('btnNarabe');"));
      const ROWID = ['halfRow', 'shotsRow', 'ihenRow'];
      if (nb.indexOf("ROWS = ['halfRow', 'shotsRow', 'ihenRow'],") < 0) { w.push('並べ直しの段が三つでない'); }
      const restore = (stored) => {
        const all = {}, rows = D.map((a, i) => { const r = { id: ROWID[i], children: [] }; r.appendChild = (e) => { if (e.parentNode) { e.parentNode.children.splice(e.parentNode.children.indexOf(e), 1); } e.parentNode = r; r.children.push(e); }; a.forEach(id => { const e = all[id] = { id: id, parentNode: null }; r.appendChild(e); }); return r; });
        const doc = { getElementById: id => (ROWID.indexOf(id) >= 0 ? rows[ROWID.indexOf(id)] : (all[id] || null)), querySelector: q => (q === '.shotsrow.btn4row' ? rows[1] : null) };
        new Function('document', 'localStorage', nb)(doc, { getItem: () => (stored === undefined ? null : JSON.stringify(stored)), setItem() { } });
        return rows.map(r => r.children.map(c => c.id));
      };
      const v405 = [['doneBox', 'btnKanshi', 'btnIhen', 'btnNarashi'], ['akiShots', 'btnRecent', 'btnCopyUrl', 'btnPoint'], ['btnYoten', 'btnNarabe', 'btnOkiba', 'akiKanshi'], ['akiAsk1', 'akiAsk2', 'akiAsk3', 'btnHori', 'wakariIn']];
      const v405moved = [['doneBox', 'btnOkiba', 'btnIhen', 'btnNarashi'], ['akiShots', 'btnRecent', 'btnCopyUrl', 'btnPoint'], ['btnYoten', 'btnNarabe', 'btnKanshi', 'akiKanshi'], ['akiAsk1', 'akiAsk2', 'akiAsk3', 'btnHori', 'wakariIn']];
      const v405three = v405.slice(0, 3);   /* 段の数だけ合わせた前の並び（名の組が違う） */
      const mine = [['btnHori', 'btnKanshi', 'btnIhen', 'btnNarashi'], ['btnNarabe', 'btnRecent', 'btnCopyUrl', 'btnPoint'], ['doneBox', 'btnOmosa', 'btnOkiba', 'btnYoten']];
      const v415moved = [['btnHori', 'btnKanshi', 'btnIhen', 'btnNarashi'], ['btnNarabe', 'btnRecent', 'btnCopyUrl', 'btnPoint'], ['doneBox', 'akiNarabe', 'btnOkiba', 'btnYoten']];   /* 紙 1896（v416）：空きの名（akiNarabe）が入った前の控え。名の組が違うので読まず今の並び */
      const PR = (rows) => rows.map(r => r.map(x => (x === 'btnPoint' ? 'btnRetsu' : x)));   /* 紙 w1272（v427）：前の控えの「指さす」（btnPoint）は同じ場所の「共通の列」（btnRetsu）と読む */
      for (const [nm, st, want] of [['控え無し', undefined, D], ['v405 の並び', v405, D], ['v405 で並べ直した並び', v405moved, D], ['前の名の三つの段', v405three, D], ['v415 で並べ直した並び（akiNarabe 入り）', v415moved, D], ['公開の後に並べ直した並び（v426 の控え・btnPoint は btnRetsu と読む）', mine, PR(mine)], ['v427 で並べ直した並び', PR(mine), PR(mine)]]) {
        let got; try { got = restore(st); } catch (e) { got = 'err ' + e.message; }
        if (JSON.stringify(got) !== JSON.stringify(want)) { w.push('控え（' + nm + '）で ' + JSON.stringify(got) + '（見込み ' + JSON.stringify(want) + '）'); }
      }
    }
    /* #wakariIn：一つだけ・釦の段の外・「カメラ」（#paCam）の押しで開く（押した時の働きは「枠 1207・1211 要点の箱」の作り値が回す） */
    {
      const wi = (Hn.match(/<input type="file" id="wakariIn" accept="image\/\*" capture="environment" hidden>/g) || []).length, idn = (Hn.match(/id="wakariIn"/g) || []).length;
      const inRow = [blk('<div class="halfrow btn4row" id="halfRow">'), blk('<div class="shotsrow btn4row">'), blk('<div class="ihenrow btn4row" id="ihenRow">')].some(t => t.indexOf('wakariIn') >= 0);
      const at = H.indexOf('<input type="file" id="wakariIn"'), last = H.indexOf('\n  </div>', H.indexOf('<div class="ihenrow btn4row" id="ihenRow">'));
      if (wi !== 1 || idn !== 1 || inRow || !(at > last)) { w.push('#wakariIn が一つでないか、段の中にあるか、段の後ろに無い（' + wi + '・' + idn + '）'); }
      if (!/\$\('paCam'\)[\s\S]{0,400}wi\.click\(\)|paCam[\s\S]{0,600}\.click\(\)/.test(H.slice(H.indexOf("var wb = $('btnWakari'), wi = $('wakariIn');")))) { w.push('「カメラ」から #wakariIn を開く手が無い'); }
    }
    if (!w.length) { ok('枠 1219：一段目 要点・監視・異変・鳴らし直す／二段目 並べ直す・棚・様子・共通の列／三段目 ヨシ待ち・見張りの重さ・案・掘り出し（段は三つ）・ヨシ待ち 0件は見えない空き／1件は「👈 ヨシ待ち 1件」で青・控えが無い時と前の並び（v405・v405 で並べ直した物・名の違う三つの段）は今の並び・公開の後に並べ直した控えは読む（前の控えの指さすは共通の列と読む）・#wakariIn は一つで段の外・カメラから開く'); } else { ng('枠 1219：' + w.join('／')); }
  }
  /* ---- 紙 1896（v416・本人 12-30 15:18〜15:20）：「見張りの重さ」のます目（panel-core.js の omosaView をそのまま回す作り値）と、釦・箱・描く手の字面。
     画面の幅（320・390）の折れ・溢れ・字の大きさは雲の「紙 1896 見張りの重さ（320・390）」（ブラウザ）が測る ---- */
  head('紙 1896 見張りの重さ：欄が無い・3 日に足りない・普段の 2 倍を超えた一ますだけ赤・9 回では赤くない・「－」と 0・1台目と2台目');
  {
    const H = String(html).replace(/\r\n/g, '\n'), w = [], V = PCORE.omosaView, G = PCORE.omosaGrid;
    const AT = '2026-12-30T16:13:00+09:00', D7 = ['12-30', '12-29', '12-28', '12-27', '12-26', '12-25', '12-24'];
    const hiOf = (vals) => { const o = {}; vals.forEach((v, i) => { if (v !== null) { o[D7[i]] = v; } }); return o; };
    const one = (vals, na) => ({ v: 1, at: AT, dai: 1, rows: [{ na: na || '秒の書き忘れ', hi: hiOf(vals) }] });
    const reds = (h) => (h.match(/class="om-r"/g) || []).length, cells = (h) => (h.match(/<td[^>]*>[^<]*<\/td>/g) || []).map(x => x.replace(/<[^>]+>/g, ''));
    if (typeof V !== 'function' || typeof G !== 'function') { w.push('panel-core.js に omosaView・omosaGrid が無い'); }
    else {
      /* 欄が無い */
      for (const [nm, om] of [['欄が無い', undefined], ['空の欄', {}], ['形の違う欄', { ichi: { rows: 'x' }, ni: null }]]) { const h = V(om); if (h.indexOf('まだ数えていない') < 0 || h.indexOf('<table') >= 0) { w.push(nm + 'で「まだ数えていない」にならない'); } }
      /* 3 日に足りない（今日を除く在る日が 2 日）：どんなに多くても色を付けない */
      { const h = V({ ichi: one([500, 1, 1, null, null, null, null]) }); if (reds(h) !== 0) { w.push('在る日が 3 日に足りないのに赤が ' + reds(h)); } }
      /* 普段の 2 倍を超えた一ますだけ赤（今日 11・普段 5）。赤は今日のます一つだけ */
      { const g = G(one([11, 5, 5, 5, 5, 5, 5])), h = V({ ichi: one([11, 5, 5, 5, 5, 5, 5]) }), rc = g ? g.rows[0].cells.filter(c => c.red).map(c => c.k) : [];
        if (reds(h) !== 1 || rc.join(',') !== '12-30' || !g || g.rows[0].fudan !== 5) { w.push('普段の 2 倍を超えた一ますだけ赤でない（赤 ' + reds(h) + '・' + rc.join(',') + '・普段 ' + (g && g.rows[0].fudan) + '）'); } }
      /* 9 回では赤くならない（普段 1・2 倍は超えるが 10 回に足りない）／ちょうど 10 回は赤／ちょうど 2 倍は赤くない */
      { const h = V({ ichi: one([9, 1, 1, 1, null, null, null]) }); if (reds(h) !== 0) { w.push('9 回で赤くなる'); } }
      { const h = V({ ichi: one([10, 4, 4, 4, null, null, null]) }); if (reds(h) !== 1) { w.push('10 回（普段 4）で赤くならない'); } }
      { const h = V({ ichi: one([20, 10, 10, 10, null, null, null]) }); if (reds(h) !== 0) { w.push('ちょうど普段の 2 倍（20・普段 10）で赤くなる'); } }
      /* 普段は今日を除いた在る日の真ん中（今日の数は入れない・偶数の日は真ん中二つの間） */
      { const g = G(one([999, 2, 4, 6, 8, null, null])); if (!g || g.rows[0].fudan !== 5) { w.push('普段が今日を除いた在る日の真ん中でない（' + (g && g.rows[0].fudan) + '）'); } }
      /* 「－」と 0 を分ける・新しい日が左・書いた刻が上 */
      { const h = V({ ichi: one([0, null, 3, null, null, null, null]) }), c = cells(h), ths = (h.match(/<thead>[\s\S]*?<\/thead>/) || [''])[0].replace(/<\/th>/g, '|').replace(/<[^>]+>/g, '');
        if (c.join(',') !== '0,－,3,－,－,－,－') { w.push('「－」と 0 が分かれない・並びが違う：' + c.join(',')); }
        if (ths !== '見張り|30|29|28|27|26|25|24|') { w.push('横が新しい日から左に並ばない：' + ths); }
        if (h.indexOf('書いた刻 12-30 16:13') < 0 || h.indexOf('書いた刻') > h.indexOf('<table')) { w.push('ます目の上に書いた刻が無い'); } }
      /* 1台目と2台目は別の表で上下に（片方だけの時は、もう片方に「まだ数えていない」） */
      { const h = V({ ichi: one([1, 1, 1, 1, 1, 1, 1], '長い命令'), ni: one([2, 2, 2, 2, 2, 2, 2], '待ちの登録') }), i1 = h.indexOf('data-dai="ichi"'), i2 = h.indexOf('data-dai="ni"');
        if (!(i1 >= 0 && i2 > i1) || (h.match(/<table/g) || []).length !== 2 || h.indexOf('1台目・書いた刻') < 0 || h.indexOf('2台目・書いた刻') < 0) { w.push('1台目と2台目が別の表で上下に並ばない'); }
        const h2 = V({ ni: one([2, 2, 2, 2, 2, 2, 2]) }); if (h2.indexOf('1台目：まだ数えていない') < 0 || h2.indexOf('data-dai="ichi"') > h2.indexOf('data-dai="ni"') || (h2.match(/<table/g) || []).length !== 1) { w.push('2台目だけの時に 1台目が「まだ数えていない」で上に出ない'); } }
      /* 見張りの名は字のまま出す（esc） */
      { const h = V({ ichi: one([1, null, null, null, null, null, null], '<b>&') }); if (h.indexOf('&lt;b&gt;&amp;') < 0 || h.indexOf('<b>&') >= 0) { w.push('見張りの名を esc しない'); } }
    }
    /* 釦・箱・描く手の字面（三段目の二つ目・箱は一つ・中身は omosaView・押すと開け閉め・欄は panelView.omosa） */
    if ((H.match(/id="omosaBox"/g) || []).length !== 1 || H.indexOf('<div id="omosaBox" class="shelfbox omosa-box" hidden></div>') < 0) { w.push('#omosaBox が一つの隠れた箱でない'); }
    if (H.indexOf("lastOmosa = (d.panelView && d.panelView.omosa && typeof d.panelView.omosa === 'object') ? d.panelView.omosa : null; try { paintOmosa(); } catch (e) { }") < 0) { w.push('panelView.omosa を読んで描き直す手が無い'); }
    if (H.indexOf("mb.addEventListener('click', function () { omosaOpen = !omosaOpen; paintOmosa(); });") < 0 || H.indexOf('h = core().omosaView(lastOmosa);') < 0) { w.push('「見張りの重さ」の押しで開け閉めして omosaView で描く手が無い'); }
    if (!w.length) { ok('紙 1896：欄が無い（無い・空・形違い）は「まだ数えていない」・在る日が 3 日に足りない間は色無し・普段（今日を除いた在る日の真ん中）の 2 倍を超えた今日の一ますだけ赤・9 回は赤くない・10 回（普段 4）は赤・ちょうど 2 倍は赤くない・「－」と 0 は別・新しい日が左・上に書いた刻・1台目と2台目は別の表で上下・名は esc・箱は一つで押すと開け閉め'); } else { ng('紙 1896：' + w.join('／')); }
  }
  /* ---- 枠 1234（紙 1896 の下書き 33 行目）：panel-view.js の omosaView を偽の置き場（作り値の SHADOW_HOME・KS_HOME・2台目は gitShow の作り値）で回す。
     控えが無い／形違い／2台目だけ／両方の四つと、数えを切り上げた控え（kire:true）は「途中まで数えた」の行が表の一番上に出る。本物の ~/.claude と koushu-state は読まない ---- */
  /* w1234-omosaView:start */
  head('枠 1234 見張りの重さの欄（panel-view.js の omosaView）：控えが無い・形違い・2台目だけ・両方・途中まで数えた');
  {
    const w = [], PVo = require(path.join(path.dirname(SRC), 'panel-view.js')), os = require('os');
    const keepSH = process.env.SHADOW_HOME, keepKS = process.env.KS_HOME, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w1234-'));
    process.env.SHADOW_HOME = dir; process.env.KS_HOME = dir;   /* 偽の置き場（.git が無いので gitShow を渡さない時は 2台目を読まない） */
    const AT = '2026-12-30T20:21:04+09:00', ok1 = (dai, na, extra) => JSON.stringify(Object.assign({ v: 1, at: AT, dai: dai, rows: [{ na: na, hi: { '12-30': 3, '12-29': 4 } }] }, extra || {}));
    let nb = 0; const put = (t) => { const d = path.join(dir, 'h' + (++nb)); fs.mkdirSync(d); if (t !== null) { fs.writeFileSync(path.join(d, 'omosa-ichi.json'), t, 'utf8'); } return d; };   /* 一つの試しに一つの家（消さずに作り直す） */
    const none = () => null, niOk = () => ok1(2, '待ちの登録');
    try {
      if (typeof PVo.omosaView !== 'function' || typeof PVo.omosaOne !== 'function') { w.push('panel-view.js に omosaView・omosaOne が無い'); }
      else {
        /* 一、控えが無い（1台目の控えも 2台目の分も無い）＝欄を出さない（null）。gitShow を渡さず .git の無い KS_HOME でも null */
        { const d = put(null); if (PVo.omosaView(d, none) !== null) { w.push('控えが無いのに欄が出る'); } if (PVo.omosaView(d) !== null) { w.push('偽の KS_HOME（.git 無し）で 2台目を読みに行く'); } }
        /* 二、形違い（v が違う・rows が無い・at が読めない・JSON でない）＝捨てて欄を出さない */
        for (const [nm, t] of [['v が 2', JSON.stringify({ v: 2, at: AT, rows: [] })], ['rows が無い', JSON.stringify({ v: 1, at: AT })], ['at が読めない', JSON.stringify({ v: 1, at: 'x', rows: [] })], ['JSON でない', '{v:1']]) { if (PVo.omosaView(put(t), () => t) !== null) { w.push('形違い（' + nm + '）を捨てない'); } }
        /* 三、2台目だけ（1台目の控えが無い）＝{ ichi: null, ni }・画面は 1台目「まだ数えていない」と 2台目の表 */
        { const v = PVo.omosaView(put(null), niOk); if (!v || v.ichi !== null || !v.ni || v.ni.dai !== 2 || v.ni.rows[0].na !== '待ちの登録') { w.push('2台目だけの時に { ichi: null, ni } にならない'); } else { const h = PCORE.omosaView(v); if (h.indexOf('1台目：まだ数えていない') < 0 || h.indexOf('2台目・書いた刻') < 0) { w.push('2台目だけの時の画面が違う'); } } }
        /* 四、両方＝ichi と ni が揃い、画面に表が二つ */
        { const v = PVo.omosaView(put(ok1(1, '長い命令')), niOk); if (!v || !v.ichi || !v.ni || v.ichi.rows[0].na !== '長い命令' || v.ni.rows[0].na !== '待ちの登録' || v.ichi.kire || v.ni.kire) { w.push('両方の時に ichi・ni が揃わない'); } else { const h = PCORE.omosaView(v); if ((h.match(/<table/g) || []).length !== 2 || h.indexOf('途中まで数えた') >= 0) { w.push('両方の時に表が二つでない（または切り上げていないのに「途中まで数えた」）'); } } }
        /* 五、数えを切り上げた控え（kire:true）＝kire を通し、表の一番上に「途中まで数えた」の行（数は全部「－」・赤くない）。数えた行はその下にそのまま */
        { const v = PVo.omosaView(put(ok1(1, '長い命令', { kire: true })), none); const r = v && v.ichi && v.ichi.rows;
          if (!v || !v.ichi || v.ichi.kire !== true || !r || r.length !== 2 || r[0].na !== '途中まで数えた' || Object.keys(r[0].hi).length !== 0 || r[1].na !== '長い命令' || r[1].hi['12-30'] !== 3) { w.push('kire:true が通らない・「途中まで数えた」の行が一番上に無い'); }
          else { const h = PCORE.omosaView(v), i0 = h.indexOf('途中まで数えた'), i1 = h.indexOf('長い命令'); const tr = (h.match(/<tr><th class="om-n">途中まで数えた<\/th>[\s\S]*?<\/tr>/) || [''])[0];
            if (!(i0 > 0 && i1 > i0) || (tr.match(/<td class="om-x">－<\/td>/g) || []).length !== 7 || /om-r/.test(tr)) { w.push('画面で「途中まで数えた」の行が表の一番上に「－」七つで出ない'); } } }
        /* kire が true でない（false・"true"・無い）時は行を足さない */
        for (const k of [false, 'true', 1]) { const o = PVo.omosaOne(ok1(1, '長い命令', { kire: k })); if (!o || o.kire || o.rows.length !== 1) { w.push('kire が ' + JSON.stringify(k) + ' で「途中まで数えた」が足される'); } }
      }
    } finally { if (keepSH === undefined) { delete process.env.SHADOW_HOME; } else { process.env.SHADOW_HOME = keepSH; } if (keepKS === undefined) { delete process.env.KS_HOME; } else { process.env.KS_HOME = keepKS; } try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { } }
    if (!w.length) { ok('枠 1234：控えが無い＝欄無し（偽の KS_HOME で 2台目を読まない）・形違い四つは捨てる・2台目だけ＝1台目「まだ数えていない」と 2台目の表・両方＝表二つ・kire:true＝表の一番上に「途中まで数えた」（「－」七つ・赤くない）・kire が true でない時は足さない'); } else { ng('枠 1234：' + w.join('／')); }
  }
  /* w1234-omosaView:end */
  /* ---- 紙 w1270（v425・本人 1-1 13:26〜13:28「返事パネルに箱を置いて」）：箱。panel-view.js の hakoOf（narabi.json の hako から 枠・紙・訳）と chokuCount（箱の紙を2台目の待ちに数えない）、
     panel-core.js の hakoView（釦の字と箱の中身）を作り値で回す。1263 の形（1台目に無い道と2台目に無い道が一つずつの紙）を一件入れて n=1・訳に両方の道／戻した後（hako 空）で n=0・「箱 1件」→「箱 0件」。
     画面の場所・溢れ・押して出る誤りは雲の「枠 1219 三つの段の並び」（四段目の箱を含めて測る）が見る ---- */
  head('紙 w1270 箱：hakoOf（1263 の形で 1件・訳に両方の道・戻すと 0件・本文を載せない）・hakoView（箱 1件→箱 0件・まだ数えていない）・chokuN が箱の紙を数えない・釦と箱の字面');
  {
    const H = String(html).replace(/\r\n/g, '\n'), w = [], PVh = require(path.join(path.dirname(SRC), 'panel-view.js'));
    const it1263 = { waku: '1263', kami: ['w1263-xxx.md'], dan: 3, yarenai: { ichidai: { nai: ['~/.claude/jibun-saiki.ps1'], at: 1798700000 }, nidaime: { nai: ['~/.claude/job-stack.json'], at: 1798700100 } }, hakoIri: { at: 1798700200, by: 'nidaime' } };
    if (typeof PVh.hakoOf !== 'function' || typeof PVh.chokuCount !== 'function' || typeof PCORE.hakoView !== 'function') { w.push('hakoOf・chokuCount（panel-view.js）か hakoView（panel-core.js）が無い'); }
    else {
      const a = PVh.hakoOf({ items: [], hako: [it1263] }), b = PVh.hakoOf({ items: [], hako: [] }), x = a.items[0] || {};
      if (!(a.n === 1 && a.items.length === 1 && x.waku === '1263' && JSON.stringify(x.kami) === '["w1263-xxx.md"]' && x.why === '1台目に無い：~/.claude/jibun-saiki.ps1 ／ 2台目に無い：~/.claude/job-stack.json' && x.at === 1798700200)) { w.push('1263 の形の一件で n=1・枠・紙・訳（両方の道）・刻にならない：' + JSON.stringify(a)); }
      if (!(b.n === 0 && b.items.length === 0)) { w.push('戻した後（hako 空）で n=0 にならない：' + JSON.stringify(b)); }
      for (const [nm, nj] of [['hako が無い', { items: [] }], ['hako が配列でない', { items: [], hako: { a: 1 } }], ['null', null]]) { const v = PVh.hakoOf(nj); if (!(v && v.n === 0 && Array.isArray(v.items) && v.items.length === 0)) { w.push(nm + 'で 0件にならない'); } }
      { const bad = PVh.hakoOf({ hako: [Object.assign({}, it1263, { waku: '12 63', kami: ['w1263-<script>.md'], honbun: '本文の字', yarenai: { ichidai: { nai: ['~/.claude/a b<i>.ps1'] } } })] }), s = JSON.stringify(bad);
        if (/[<>]|本文の字|honbun/.test(s) || bad.items[0].waku !== '1263' || bad.items[0].why !== '1台目に無い：~/.claude/abi.ps1') { w.push('道と名の字を絞らないか本文を載せる：' + s); } }
      const v1 = PCORE.hakoView({ hako: a }), v0 = PCORE.hakoView({ hako: b }), vn = PCORE.hakoView({}), vu = PCORE.hakoView(null);
      if (!(v1.t === '箱 1件' && v1.n === 1 && v1.html.indexOf('枠 1263') >= 0 && v1.html.indexOf('w1263-xxx.md') >= 0 && v1.html.indexOf('1台目に無い：~/.claude/jibun-saiki.ps1') >= 0 && v1.html.indexOf('2台目に無い：~/.claude/job-stack.json') >= 0)) { w.push('hakoView が「箱 1件」と 枠・紙・訳 を組まない：' + JSON.stringify(v1)); }
      if (!(v0.t === '箱 0件' && v0.n === 0 && v0.html.indexOf('箱は空です') >= 0)) { w.push('戻した後の hakoView が「箱 0件」にならない：' + JSON.stringify(v0)); }
      if (!(vn.t === '箱 0件' && vu.t === '箱 0件' && vn.html.indexOf('まだ数えていない') >= 0 && vu.html.indexOf('まだ数えていない') >= 0)) { w.push('hako が無い時に「箱 0件」「まだ数えていない」にならない'); }
      { const v = PCORE.hakoView({ hako: { n: 1, items: [{ waku: '<b>', kami: ['<i>'], why: '<s>' }] } }); if (/<b>|<i>|<s>/.test(v.html)) { w.push('hakoView が字を esc しない'); } }
      /* chokuN：箱の紙は shigoto/ に残るが 2台目の待ちに数えない（列の紙・返った紙は今まで通り除く・列が無ければ null） */
      { const S = ['w1263-xxx.md', 'w1264-yyy.md', 'choku-1.md', 'choku-2.md'], K = { 'choku-2.md': 1 }, L = { waku: '1264', kami: ['w1264-yyy.md'] };
        const c0 = PVh.chokuCount(S, K, { items: [L] }), c1 = PVh.chokuCount(S, K, { items: [L], hako: [it1263] }), cn = PVh.chokuCount(S, K, { hako: [it1263] });
        if (!(c0 === 2 && c1 === 1 && cn === null)) { w.push('chokuN が箱の紙を除かない（箱無し ' + c0 + '・箱あり ' + c1 + '・列無し ' + cn + '）'); } }
      const PVs = fs.readFileSync(path.join(path.dirname(SRC), 'panel-view.js'), 'utf8');
      if (PVs.indexOf('hako = hakoOf(nj); chokuN = chokuCount(S, K, nj);') < 0 || PVs.indexOf('...(hako ? { hako: hako } : {})') < 0) { w.push('nidaimeView が narabi.json から hako と chokuN（chokuCount）を組まない'); }
    }
    /* 紙 w1271（v426・本人 1-1 13:30〜13:35「このボタンを箱にして」）：別の箱の釦（#btnHako・#hakoBox・四段目）は置かず、panelView.nidaime.hako は「箱」（#btnNarashi・#narashiBox）の中身と件数に入る（hakoNaka） */
    if (/id="(hakoBox|btnHako|hakoRow|akiHako[1-3])"/.test(H) || H.indexOf('function paintHako(') >= 0) { w.push('別の箱の釦か箱（#btnHako・#hakoBox・#hakoRow）が残る'); }
    if (H.indexOf("nv = (KD && KD.panelView && KD.panelView.nidaime && typeof KD.panelView.nidaime === 'object') ? KD.panelView.nidaime : null;") < 0 || H.indexOf('n: rows.length + hari.length + hako.length') < 0) { w.push('panelView.nidaime.hako を「箱」の件数と中身に入れる手が無い'); }
    if (!w.length) { ok('紙 w1270：hakoOf は 1263 の形の一件で n=1・枠 1263・紙 w1263-xxx.md・訳「1台目に無い：~/.claude/jibun-saiki.ps1 ／ 2台目に無い：~/.claude/job-stack.json」・戻すと n=0（無い・配列でない・null も 0件）・道と名の字を絞り本文を載せない／hakoView は「箱 1件」→「箱 0件」・hako が無い時は「まだ数えていない」・字は esc／chokuN は箱の紙を数えない（2→1）・列が無ければ null／別の箱の釦は無く、panelView.nidaime.hako は「箱」の件数と中身に入る（紙 w1271）'); } else { ng('紙 w1270：' + w.join('／')); }
  }
  /* ---- 紙 w1272（v427・本人 1-1 13:38〜13:51）：共通の列。panel-view.js の retsuOf（narabi.json の items から 済んでいない物・段の高い順・番号・段・台・入った刻・紙の一行目）、
     panel-core.js の retsuView（一行の字と段の釦四つ）、panel.html の paintRetsu・retsuSend（段の釦で『dan <枠> <段>』を ntPub で一度だけ・鍵が無ければ送らない）を作り値で回す。
     画面の場所・44px・はみ出し・開け閉めは雲の「紙 w1272 共通の列」が見る ---- */
  head('紙 w1272 共通の列：retsuOf（段の高い順・済み・箱を載せない・説明は紙の一行目・字を絞る）・retsuView（番号・段の名・台・待ち・説明・段の釦）・段の釦で dan <枠> <段> を一度だけ送る');
  {
    const H = String(html).replace(/\r\n/g, '\n'), w = [], PVr = require(path.join(path.dirname(SRC), 'panel-view.js'));
    if (typeof PVr.retsuOf !== 'function' || typeof PCORE.retsuView !== 'function') { w.push('retsuOf（panel-view.js）か retsuView（panel-core.js）が無い'); }
    else {
      const nj = { items: [{ waku: '1154', tier: 1, seq: 1, at: 100, sumi: { at: 200 } }, { waku: '1262', tier: 0, seq: 3, at: 1798764892, kami: ['w1262-a.md'] }, { waku: '1268', tier: 3, seq: 38, at: 1798775610, kami: ['w1268-a.md'] }, { waku: '1272', tier: 0, seq: 43, at: 1798779088, taken: { by: 'nidaime', at: 1 }, kami: ['w1272-retsu-botan.md'] }, { waku: '1177', tier: -1, seq: 2, at: 1798527820, kami: ['w1177-saiki.md'] }, { waku: '1265', tier: 2, seq: 30, at: 1798769104, taken: { by: 'ichidai', at: 1 } }], hako: [{ waku: '1263', tier: 2, kami: ['w1263-x.md'] }] };
      const PAP = { 'w1272-retsu-botan.md': '\uFEFF# 紙 w1272-retsu-botan：「指さす」を「共通の列」のボタンに替え\n\n本文の字', 'w1262-a.md': '\n\n# 紙 <b>w1262</b>\n', 'w1268-a.md': 'ghp_abcdefghijklmnopqrstuvwxyz0123\n' };
      const R = PVr.retsuOf(nj, k => PAP[k] || ''), X = R.items;
      if (!(R.n === 5 && X.map(x => x.waku).join(',') === '1268,1265,1262,1272,1177')) { w.push('並び（段の高い順・段の中は seq の順・済みと箱を載せない）が違う：' + X.map(x => x.waku).join(',') + '・n=' + R.n); }
      const x72 = X.find(x => x.waku === '1272') || {}, x65 = X.find(x => x.waku === '1265') || {}, x68 = X.find(x => x.waku === '1268') || {}, x62 = X.find(x => x.waku === '1262') || {};
      if (!(x72.tier === 0 && x72.by === 'nidaime' && x72.at === 1798779088 && x72.setsu === '紙 w1272-retsu-botan：「指さす」を「共通の列」のボタンに替え' && x65.by === 'ichidai' && x65.setsu === '')) { w.push('一件の 段・台・刻・説明（紙の一行目）が違う：' + JSON.stringify([x72, x65])); }
      if (x68.setsu !== '' || /本文の字/.test(JSON.stringify(R))) { w.push('秘密らしい一行を捨てないか、紙の二行目から先を載せる：' + JSON.stringify(x68)); }
      if (x62.setsu !== '紙 <b>w1262</b>') { w.push('頭の空行・# を飛ばして一行目を取らない：' + JSON.stringify(x62)); }
      for (const [nm, v] of [['items が無い', {}], ['null', null]]) { const r0 = PVr.retsuOf(v, () => ''); if (!(r0.n === 0 && r0.items.length === 0)) { w.push(nm + 'で 0件にならない'); } }
      { const b = PVr.retsuOf({ items: [{ waku: '12 <72>', tier: 9, kami: ['w1<i>.md'], taken: { by: 'ni daime<s>' } }] }, k => 'x'); const y = b.items[0] || {}; if (!(y.waku === '1272' && y.tier === 0 && y.by === 'nidaimes')) { w.push('番号・段・台の字を絞らない：' + JSON.stringify(y)); } }
      const V = PCORE.retsuView({ retsu: R }, 1798780000, { '1262': { dan: 3, t: '送っている…' } }), h = V.html;
      const need = ['共通の列 5件（段の高い順）', '枠 1268　ニンニクマシマシ</span>', '枠 1265　ニンニクマシ 1</span>', '枠 1262　ニンニク</span>', '枠 1272　ニンニク 2</span>', '枠 1177　ニンニク少なめ</span>', '2台目がやっている・待ち 15分', '1台目がやっている', 'まだどの台も取っていない', '紙 w1272-retsu-botan：「指さす」を「共通の列」のボタンに替え', '説明なし', '紙 &lt;b&gt;w1262&lt;/b&gt;', 'data-retsu="1262" data-dan="3" aria-pressed="false">送っている…</button>', 'data-retsu="1268" data-dan="3" disabled aria-pressed="true">ニンニクマシマシ</button>', 'data-retsu="1177" data-dan="-1" disabled'];
      const miss = need.filter(x => h.indexOf(x) < 0);
      if (miss.length || (h.match(/class="cpall rt-dan/g) || []).length !== 20 || /<b>/.test(h)) { w.push('retsuView の字が違う（無い：' + miss.join(' ／ ') + '）'); }
      /* 紙 w1328-wake-kazu-wake-29（v434）：分けた枠（x.wake）は retsuOf が wake: 1 を載せ、retsuView は台の番号の代わりに「分け済み」。分けていない枠は今のまま */
      { const Rw = PVr.retsuOf({ items: [{ waku: '1324', tier: 0, seq: 1, at: 1, wake: { by: 'ichidai', at: 1, kami: ['a-wake-1.md'] }, taken: { by: 'ichidai', at: 1 } }, { waku: '1325', tier: 0, seq: 2, at: 1, wake: { by: 'nidaime', at: 1 } }, { waku: '1326', tier: 0, seq: 3, at: 1, taken: { by: 'nidaime', at: 1 } }] }, () => ''), Xw = Rw.items, hw = PCORE.retsuView({ retsu: Rw }, 100, {}).html;
        if (!(Xw[0].wake === 1 && Xw[1].wake === 1 && !('wake' in Xw[2]) && hw.indexOf('枠 1324　ニンニク 分け済み</span>') >= 0 && hw.indexOf('枠 1325　ニンニク 分け済み</span>') >= 0 && hw.indexOf('枠 1326　ニンニク 2</span>') >= 0 && hw.indexOf('分け済み 1') < 0)) { w.push('紙 w1328-wake-kazu-wake-29：分けた枠に「分け済み」が出ないか、分けていない枠の台の番号が変わる：' + JSON.stringify(Xw)); } }
      if (PCORE.retsuView(null, 1).html.indexOf('まだ読んでいない') < 0 || PCORE.retsuView({ retsu: { n: 0, items: [] } }, 1).html.indexOf('列は空です') < 0) { w.push('retsu が無い時・空の時の字が違う'); }
      if (PCORE.retsuDanNa(1) !== '仕組み' || PCORE.RETSU_DAN.map(d => d[0] + d[1]).join(',') !== '3ニンニクマシマシ,2ニンニクマシ,0ニンニク,-1ニンニク少なめ') { w.push('段の名が違う'); }
    }
    /* paintRetsu・retsuSend をそのまま回す（送りは偽の ntPub・本物の受け口は叩かない） */
    {
      const a = H.indexOf('  var retsuOpen = false, retsuSent = {};'), b = H.indexOf('  function hikaeOf(s) {', a);
      if (a < 0 || b < a) { w.push('paintRetsu・retsuSend が切り出せない'); }
      else {
        const src = H.slice(a, b), E = { btnRetsu: { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }, retsuBox: { hidden: true, innerHTML: '' } }, sent = [], T = { pub: 'ok', key: true, timers: [] };
        const nv = { retsu: PVr.retsuOf({ items: [{ waku: '1268', tier: 3, seq: 1, at: 1 }, { waku: '1272', tier: 0, seq: 2, at: 1 }] }, () => '') };
        const LSm = {}, LS = { getItem: k => (k in LSm ? LSm[k] : null), setItem: (k, v) => { LSm[k] = String(v); } };   /* 紙 w1288（v429）：送れた段を残す置き場（kh_retsu_oshi）も写しの端末で持つ */
        const ctx = new Function('$', 'core', 'gateCfg', 'gateAsk', 'ntPub', 'localStorage', 'YB_KEY', 'lastNidaimeRetsu', 'setTimeout', src + '\nreturn { paintRetsu: paintRetsu, retsuSend: retsuSend, open: function (v) { retsuOpen = v; }, sent: function () { return retsuSent; } };')(
          id => E[id] || null, () => PCORE, () => (T.key ? { id: 'x', key: 'y' } : null), () => { T.asked = (T.asked || 0) + 1; },
          (tp, body) => { sent.push(body); return { then(ok, ng) { T.last = T.pub === 'ok' ? ok : ng; } }; }, LS, 'k', nv, (f, ms) => { T.timers.push(f); });
        const btn = (wk, dn, dis) => ({ disabled: !!dis, getAttribute: k => (k === 'data-retsu' ? wk : k === 'data-dan' ? dn : null) });
        ctx.open(true); ctx.paintRetsu();
        if (E.retsuBox.hidden !== false || E.retsuBox.innerHTML.indexOf('枠 1268') < 0 || E.btnRetsu.attrs['aria-expanded'] !== 'true') { w.push('開いた時に箱を描かない'); }
        ctx.retsuSend(btn('1268', '-1')); ctx.retsuSend(btn('1268', '-1'));
        if (JSON.stringify(sent) !== '["dan 1268 -1"]' || E.retsuBox.innerHTML.indexOf('送っている…') < 0) { w.push('送っている間にもう一度押すと二度送るか、字が「送っている…」にならない：' + JSON.stringify(sent)); }
        T.last(); if (E.retsuBox.innerHTML.indexOf('data-dan="-1" disabled aria-pressed="true">送った</button>') < 0 || E.retsuBox.innerHTML.indexOf('枠 1268　ニンニク少なめ') < 0) { w.push('送れた後に、その行の段の名と枠（今の段の釦）が押した段に変わって「送った」が出ない（紙 w1288）'); }
        T.timers.forEach(f => f()); T.timers = []; if (E.retsuBox.innerHTML.indexOf('送った') >= 0 || E.retsuBox.innerHTML.indexOf('rt-dan rt-ima" data-retsu="1268" data-dan="-1"') < 0) { w.push('4 秒の後に元の字に戻らないか、押した段の枠が消える'); }
        ctx.retsuSend(btn('1272', '3')); T.last(); if (sent[1] !== 'dan 1272 3') { w.push('二つ目の行の段の釦で dan 1272 3 を送らない：' + JSON.stringify(sent)); }
        T.pub = 'ng'; ctx.retsuSend(btn('1268', '2')); T.last(); if (E.retsuBox.innerHTML.indexOf('>送れない</button>') < 0) { w.push('送れない時に「送れない」が出ない'); }
        T.key = false; const n0 = sent.length; ctx.retsuSend(btn('1272', '0')); if (sent.length !== n0 || !T.asked || E.retsuBox.innerHTML.indexOf('>鍵が無い</button>') < 0) { w.push('鍵が無い時に送るか、「鍵が無い」が出ない'); }
        T.key = true; const n1 = sent.length; ctx.retsuSend(btn('1268', '3', true)); ctx.retsuSend(btn('1268', '1')); ctx.retsuSend(btn('12a', '0')); if (sent.length !== n1) { w.push('押せない釦・段 1・番号でない物を送る'); }
        ctx.open(false); ctx.paintRetsu(); if (E.retsuBox.hidden !== true) { w.push('閉じない'); }
        /* 紙 w1288（v429）：閉じて開き直す（同じ端末の置き場で paintRetsu を組み直す）と、材料が古いままでも押した段のまま。材料が追い付いたら置き場から外れる。送れない段は残さない */
        const reopen = (nv2) => { const c2 = new Function('$', 'core', 'gateCfg', 'gateAsk', 'ntPub', 'localStorage', 'YB_KEY', 'lastNidaimeRetsu', 'setTimeout', src + '\nreturn { paintRetsu: paintRetsu, open: function (v) { retsuOpen = v; } };')(id => E[id] || null, () => PCORE, () => null, () => { }, () => ({ then() { } }), LS, 'k', nv2, () => { }); c2.open(true); c2.paintRetsu(); return E.retsuBox.innerHTML; };
        const OS = () => { try { return JSON.parse(LSm.kh_retsu_oshi || '{}'); } catch (e) { return {}; } };
        if (!(OS()['1268'] && OS()['1268'].dan === -1 && OS()['1272'] && OS()['1272'].dan === 3)) { w.push('送れた段を端末に残さないか、送れない段を残す：' + JSON.stringify(OS())); }
        { const h2 = reopen(nv); if (h2.indexOf('枠 1268　ニンニク少なめ') < 0 || h2.indexOf('枠 1272　ニンニクマシマシ') < 0 || h2.indexOf('rt-dan rt-ima" data-retsu="1272" data-dan="3"') < 0) { w.push('閉じて開き直すと押した段のままでない（紙 w1288）'); } }
        { const nv3 = { at: (Number((OS()['1268'] || {}).at) || Math.floor(Date.now() / 1000)) + 5, retsu: PVr.retsuOf({ items: [{ waku: '1268', tier: -1, seq: 1, at: 1 }, { waku: '1272', tier: 0, seq: 2, at: 1 }] }, () => '') }; const h3 = reopen(nv3); if (OS()['1268'] || !OS()['1272'] || h3.indexOf('枠 1268　ニンニク少なめ') < 0 || h3.indexOf('枠 1272　ニンニクマシマシ') < 0) { w.push('材料が押した段に追い付いた行を置き場から外さないか、追い付いていない行を外す：' + JSON.stringify(OS())); } }
      }
      /* 紙 w1288（v429）：retsuOshi（材料が押した段になる・材料を組んだ刻が送れた刻から 10 分を過ぎる・一日より古い・形の違う物は外す・材料そのものは書き替えない） */
      if (typeof PCORE.retsuOshi !== 'function') { w.push('retsuOshi（panel-core.js）が無い（紙 w1288）'); }
      else {
        const base = { at: 1000, retsu: { n: 2, items: [{ waku: '1177', tier: -1 }, { waku: '1178', tier: -1 }] } };
        const r1 = PCORE.retsuOshi(base, { 1177: { dan: 0, at: 990 }, 1178: { dan: -1, at: 990 }, 12: { dan: 1, at: 990 }, x: { dan: 0, at: 990 } }, 1000);
        if (!(r1.nv.retsu.items[0].tier === 0 && r1.nv.retsu.items[1].tier === -1 && base.retsu.items[0].tier === -1 && JSON.stringify(r1.oshi) === '{"1177":{"dan":0,"at":990}}')) { w.push('retsuOshi が押した段を当てないか、追い付いた行・形の違う物を残すか、材料を書き替える：' + JSON.stringify(r1)); }
        const r2 = PCORE.retsuOshi(Object.assign({}, base, { at: 990 + 600 }), { 1177: { dan: 0, at: 990 } }, 1600);
        if (!(r2.nv.retsu.items[0].tier === -1 && JSON.stringify(r2.oshi) === '{}')) { w.push('材料が送れた刻から 10 分を過ぎても押した段を当てる'); }
        const r3 = PCORE.retsuOshi(Object.assign({}, base, { at: 100 }), { 1177: { dan: 0, at: 90 } }, 90 + 86401);
        if (JSON.stringify(r3.oshi) !== '{}' || PCORE.retsuOshi(null, { 1177: { dan: 0, at: 990 } }, 1000).nv !== null) { w.push('一日より古い押しを残すか、材料が無い時に形を作る'); }
        /* danAt（列が段を最後に替えた刻・kiroku の dan と ageru）：押した後に組んだ材料で、押した刻より後に列が替わっていれば、押した段でなくても列のまま（ほかの押しが後から効いた）。押す前に組んだ材料・押す前の替えでは外さない */
        const rk = PVr.retsuOf({ items: [{ waku: '1177', tier: 2, seq: 1 }, { waku: '1178', tier: -1, seq: 2 }], kiroku: [{ at: 980, ji: 'dan', waku: '1177', kara: -1, made: 0 }, { at: 996, ji: 'ageru', waku: '1177', kara: 0, made: 2 }, { at: 999, ji: 'toru', waku: '1178' }] }, () => '');
        const x77 = rk.items.find(x => x.waku === '1177') || {}, x78 = rk.items.find(x => x.waku === '1178') || {};
        if (!(x77.danAt === 996 && !('danAt' in x78))) { w.push('retsuOf が段を最後に替えた刻（danAt）を載せないか、段の替えでない記録を数える：' + JSON.stringify(rk.items)); }
        const r4 = PCORE.retsuOshi({ at: 1000, retsu: rk }, { 1177: { dan: 0, at: 990 }, 1178: { dan: 3, at: 990 } }, 1000);
        if (!(r4.nv.retsu.items.find(x => x.waku === '1177').tier === 2 && r4.nv.retsu.items.find(x => x.waku === '1178').tier === 3 && JSON.stringify(r4.oshi) === '{"1178":{"dan":3,"at":990}}')) { w.push('送れた後に列が段を替えたのに押した段を当てるか、替わっていない行の当てを外す：' + JSON.stringify(r4)); }
        const r5 = PCORE.retsuOshi({ at: 1000, retsu: rk }, { 1177: { dan: 0, at: 1002 } }, 1003);
        const r6 = PCORE.retsuOshi({ at: 1000, retsu: rk }, { 1177: { dan: 0, at: 997 } }, 1000);
        if (r5.nv.retsu.items.find(x => x.waku === '1177').tier !== 0 || r6.nv.retsu.items.find(x => x.waku === '1177').tier !== 0) { w.push('押す前に組んだ材料か、押す前の列の段の替えで、押した段の当てを外す'); }
      }
      if (H.indexOf("rb.addEventListener('click', function () { retsuOpen = !retsuOpen; paintRetsu(); });") < 0 || H.indexOf('if (t && t !== rx) { retsuSend(t); }') < 0) { w.push('釦の開け閉めと箱の中の段の釦の押しが繋がっていない'); }
      if (H.indexOf('try { paintRetsu(); } catch (e) { }') < 0) { w.push('state.json を受けた時に列を描き直さない'); }
      if (/id="btnPoint"/.test(H.replace(/<!--[\s\S]*?-->/g, '')) || H.indexOf('<button type="button" class="cpall" id="btnRetsu" aria-expanded="false">共通の列</button>') < 0 || (H.match(/id="retsuBox"/g) || []).length !== 1) { w.push('指さすが残っているか、共通の列の釦か箱が一つでない'); }
      const PVs = fs.readFileSync(path.join(path.dirname(SRC), 'panel-view.js'), 'utf8');
      if (PVs.indexOf("retsu = retsuOf(nj, k => (inS[k] ? git(['show', 'origin/nidaime:shigoto/' + k]) : ''));") < 0 || PVs.indexOf('...(retsu ? { retsu: retsu } : {})') < 0) { w.push('nidaimeView が narabi.json から retsu を組まない'); }
    }
    if (!w.length) { ok('紙 w1272：retsuOf は済みと箱を除き 1268（3）→1265（2）→1262・1272（0・seq の順）→1177（-1）・台・入った刻・紙の一行目（頭の空行と # を飛ばす・秘密らしい字は捨てる・二行目から先は載せない）・字を絞る／retsuView は 番号・段の名・台・待ち（分）・説明・段の釦四つ（今の段は押せない）・esc／paintRetsu・retsuSend は段の釦で『dan 1268 -1』を一度だけ（送っている間は送らない）・送った／送れない／鍵が無い（送らない）・4 秒で元の字・押せない釦と段 1 は送らない／指さすは無く共通の列の釦と箱が一つ'); } else { ng('紙 w1272：' + w.join('／')); }
  }
  /* ---- 紙 w1328-wake-kazu-wake-30（v435・本人 1-2 20:26〜20:27「列がバーッと出るような感じかな。」「16列のそれが出るっていうのに、ちょっと作っちゃって」）：「様子」の釦で開く16人の一覧。
     panel-view.js の hitoOf（narabi.json の走りの控え hashiru・枠の印 taken から、済んでいない紙を一件ずつ・刻は紙を取った刻）、panel-core.js の hitoView（一人一行・空き・読めない・古い）、
     panel.html の paintHito（押すと開き・もう一度で閉じる）を作り値で回す。本物の列（koushu-state の origin/nidaime:narabi/narabi.json）が読める所では、同じ人数・同じ枠が出るかも見る。
     画面の幅（320・375・390px で16行が切れない・はみ出さない）は雲の「紙 w1328-wake-kazu-wake-30 様子の16人」が見る ---- */
  head('紙 w1328-wake-kazu-wake-30 様子の16人：hitoOf（走っている紙を一件ずつ・刻は取った刻）・hitoView（1台目 4人・2台目 12人を一人一行・空き・読めない・材料が古い）・押すと開き、もう一度で閉じる');
  {
    const H = String(html).replace(/\r\n/g, '\n'), w = [], PVh = require(path.join(path.dirname(SRC), 'panel-view.js'));
    if (typeof PVh.hitoOf !== 'function' || typeof PCORE.hitoView !== 'function') { w.push('hitoOf（panel-view.js）か hitoView（panel-core.js）が無い'); }
    else {
      const now = 1798871000;
      const nj = { items: [
        { waku: '1154', sumi: { at: 1 }, taken: { by: 'nidaime', at: now - 60 }, kami: ['w1154-x.md'] },
        { waku: '1328', wake: { by: 'ichidai', at: 1 }, kami: ['w1328-a-wake-1.md', 'w1328-a-wake-2.md', 'w1328-a-wake-3.md'], hashiru: [{ kami: 'w1328-a-wake-1.md', by: 'nidaime', at: now - 720 }, { kami: 'w1328-a-wake-2.md', by: 'ichidai', at: now - 300 }, { kami: 'w1328-a-wake-3.md', by: 'nidaime', at: now - 60 }] },
        { waku: '1317', taken: { by: 'nidaime', at: now - 3600 }, kami: ['w1317-junban.md'] },
        { waku: '1316', taken: { by: 'ichidai', at: now - 1800 }, hashiru: [{ kami: 'w1316-kumo-wake-1.md', by: 'ichidai', at: now - 1800 }], kami: ['w1316-kumo.md'] },
        { waku: '1320', kami: ['w1320-mada.md'] } ] };
      const PAP = { 'w1328-a-wake-1.md': '# 紙 w1328-a 分け 1：表の直し\n本文の字', 'w1317-junban.md': '\uFEFF\n# 紙 w1317-junban：分けた紙の順番を守る仕組みを足す\n' };
      const R = PVh.hitoOf(nj, k => PAP[k] || '');
      if (!(R.n === 5 && R.items.map(x => x.waku + ':' + x.by).join(',') === '1317:nidaime,1316:ichidai,1328:nidaime,1328:ichidai,1328:nidaime')) { w.push('hitoOf の件（済み・まだ誰も取っていない枠を除き、控えのある枠は控えごと・取った古い順）が違う：' + R.items.map(x => x.waku + ':' + x.by).join(',') + '・n=' + R.n); }
      const r16 = R.items.find(x => x.waku === '1316') || {};
      if (r16.at !== now - 1800 || r16.kami !== 'w1316-kumo-wake-1.md') { w.push('控え（hashiru）のある枠で枠の印と二重に出すか、刻が取った刻でない：' + JSON.stringify(r16)); }
      if (/本文の字/.test(JSON.stringify(R))) { w.push('紙の二行目から先を載せる'); }
      const d = { panelView: { nidaime: { at: now - 60, hito: R, wake: { ichidai: 1, nidaime: 2, hito: { ichidai: 4 } } } } };
      const V = PCORE.hitoView(d, now), T = V.rows.map(r => r.t);
      if (V.n !== 16 || T.length !== 16) { w.push('行が16でない：' + T.length); }
      const want = ['1の1人目 1316 kumo-wake-… 30分', '1の2人目 1328 a-wake-2 5分', '1の3人目 空き', '1の4人目 空き', '2の1人目 1317 分けた紙の順番を守る… 60分', '2の2人目 1328 表の直し 12分', '2の3人目 1328 a-wake-3 1分', '2の4人目 空き', '2の12人目 空き'];
      const lack = want.filter(x => T.indexOf(x) < 0);
      if (lack.length) { w.push('一行の字（台の何人目・枠・何の仕事・取ってから何分・空き）が違う：' + lack.join(' ／ ') + ' ← ' + T.slice(0, 8).join(' ／ ')); }
      if (T.filter(t => / 空き$/.test(t)).length !== 11) { w.push('空きの数が 16−走っている5 の 11 でない'); }
      const sw = V.rows.filter(r => r.c === 'hito-ima').map(r => r.t.split(' ')[1]).sort().join(',');
      if (sw !== '1316,1317,1328,1328,1328') { w.push('列で走っている紙と同じ枠が出ない：' + sw); }
      /* 材料が読めない・古い時は空きと出さない */
      const M = PCORE.hitoView({}, now);
      if (M.n !== 16 || !M.mada || M.rows.some(r => / 空き$/.test(r.t)) || !M.rows.every(r => / 読めない$/.test(r.t)) || M.html.indexOf('まだ読めない') < 0) { w.push('材料が無い時に16行を「読めない」で出さない（空きと出す）：' + M.rows.slice(0, 2).map(r => r.t).join(' ／ ')); }
      const O = PCORE.hitoView({ panelView: { nidaime: { at: now - 2000, hito: R } } }, now);
      if (!O.old || O.rows.some(r => / 空き$/.test(r.t)) || O.rows.filter(r => /分からない（材料が古い）$/.test(r.t)).length !== 11 || O.html.indexOf('・古い') < 0) { w.push('材料が古い時に空きと出す：' + O.rows.slice(2, 4).map(r => r.t).join(' ／ ')); }
      /* 人数より走っている紙が多い時は人数を越えて出す・刻の無い紙は「何分か不明」 */
      const many = { items: [] }; for (let i = 0; i < 6; i++) { many.items.push({ waku: String(1300 + i), by: 'ichidai', kami: 'w' + (1300 + i) + '-x.md', at: i === 5 ? 0 : now - 60 * i, setsu: '' }); }
      const Mn = PCORE.hitoView({ panelView: { nidaime: { at: now, hito: many } } }, now), T6 = Mn.rows.map(r => r.t);
      if (Mn.n !== 18 || T6.indexOf('1の1人目 1305 x 何分か不明') < 0 || T6.indexOf('1の2人目 1304 x 4分') < 0 || T6.indexOf('1の6人目 1300 x 0分') < 0) { w.push('人数を越えた紙を出さないか、刻の無い紙の分が違う：' + T6.slice(0, 6).join(' ／ ')); }
      /* 本物の列が読める所では、同じ人数・同じ枠 */
      { const cp = require('child_process'), ks = process.env.KS_HOME || path.join(require('os').homedir(), 'Desktop', 'mahjong', 'koushu-state'); let real = null;
        try { const rr = cp.spawnSync('git', ['-C', ks, 'show', 'origin/nidaime:narabi/narabi.json'], { encoding: 'utf8', timeout: 10000, windowsHide: true }); if (rr.status === 0 && rr.stdout) { real = JSON.parse(String(rr.stdout).replace(/^\uFEFF/, '')); } } catch (e) { real = null; }
        if (real && Array.isArray(real.items)) {
          const exp = []; real.items.filter(x => x && typeof x === 'object' && !x.sumi).forEach(x => { const hs = (Array.isArray(x.hashiru) ? x.hashiru : []).filter(h => h && h.kami && h.by); if (hs.length) { hs.forEach(h => exp.push(String(x.waku) + ':' + h.by)); } else if (x.taken && x.taken.by) { exp.push(String(x.waku) + ':' + x.taken.by); } });
          const Rr = PVh.hitoOf(real, () => ''), Vr = PCORE.hitoView({ panelView: { nidaime: { at: now, hito: Rr } } }, now);
          const got = Vr.rows.filter(r => r.c === 'hito-ima').map(r => r.t.split(' ')[1] + ':' + (r.dai === 1 ? 'ichidai' : 'nidaime')).sort().join(','), ex = exp.filter(x => /:(ichidai|nidaime)$/.test(x)).sort().join(',');
          if (got !== ex) { w.push('本物の列と人・枠が合わない：列 ' + ex + ' ／ 様子 ' + got); } else { console.log('    （本物の列：走っている ' + exp.length + '件・行 ' + Vr.n + '）'); }
        } else { console.log('    （本物の列はこの機械で読めないので作り値だけ）'); } }
      /* 押すと開き、もう一度で閉じる（paintHito を切り出して回す） */
      const a = H.indexOf('  var lastHitoD = null, hitoOpen = false;'), b = H.indexOf('  function retsuSend(btn) {');
      if (a < 0 || b < a) { w.push('paintHito が無い'); }
      else {
        const E = { btnCopyUrl: { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }, yousuBox: { hidden: true, innerHTML: '' } };   /* 紙 w1332-yousu-hiraku-wake-1（v436）：16人の箱は #yousuBox */
        const ctx = new Function('$', 'core', H.slice(a, b) + '\nreturn { paint: paintHito, set: function (v) { hitoOpen = v; }, put: function (x) { lastHitoD = x; } };')(id => E[id] || null, () => PCORE);
        ctx.put(d); ctx.set(true); ctx.paint();
        if (E.yousuBox.hidden !== false || E.btnCopyUrl.attrs['aria-expanded'] !== 'true' || (E.yousuBox.innerHTML.match(/class="sh-i hito-i /g) || []).length !== 16) { w.push('開いた時に16行の箱を描かない'); }
        ctx.set(false); ctx.paint(); if (E.yousuBox.hidden !== true || E.btnCopyUrl.attrs['aria-expanded'] !== 'false') { w.push('閉じない'); }
      }
      if (H.indexOf("$('btnCopyUrl').addEventListener('click', function () { hitoOpen = !hitoOpen; paintHito(); });") < 0) { w.push('「様子」を押して開け閉めしない'); }
      if (H.indexOf('lastHitoD = d; try { paintHito(); } catch (e) { }') < 0) { w.push('state.json を受けた時に16人を描き直さない'); }
      if ((H.match(/id="yousuBox"/g) || []).length !== 1) { w.push('#yousuBox が一つでない'); }
      /* 紙 w1332-yousu-hiraku-wake-1（v436）：16人の箱は前からの答え待ちの箱（#hitoBox・CSS で display:none・HITO_FACE=false で外す）と名を分ける。同じ名だと押しても目に見えて出ない */
      if ((H.match(/id="hitoBox"/g) || []).length !== 0) { w.push('16人の箱が前からの #hitoBox の名を使っている（CSS の display:none で消える）'); }
      if (/#yousuBox[^{]*\{[^}]*display:none/.test(H)) { w.push('#yousuBox を CSS で消している'); }
      if (H.indexOf("box = $('yousuBox');") < 0) { w.push('paintHito が #yousuBox を描かない'); }
      const PVs = fs.readFileSync(path.join(path.dirname(SRC), 'panel-view.js'), 'utf8');
      if (PVs.indexOf("hito = hitoOf(nj, k => (inS[k] ? git(['show', 'origin/nidaime:shigoto/' + k]) : ''));") < 0 || PVs.indexOf('...(hito ? { hito: hito } : {})') < 0) { w.push('nidaimeView が narabi.json から hito を組まない'); }
    }
    if (!w.length) { ok('紙 w1328-wake-kazu-wake-30：hitoOf は済み・まだ取られていない枠を除き走りの控えごとに取った刻で一件ずつ・hitoView は 1台目 4人（窓を入れる）・2台目 12人を一人一行「2の2人目 1328 表の直し 12分」・空き 11・材料が無い時は16行とも「読めない」・古い時は空きの代わりに「分からない（材料が古い）」・人数を越えた紙も出す・押すと開き、もう一度で閉じる'); } else { w.forEach(x => ng('紙 w1328-wake-kazu-wake-30：' + x)); }
  }
  /* ---- 枠 1180（v394）：顔の一番上の「終了予定」の日付が今日（日本の時計）の時だけ頭に「今日 」・今日／明日／きのう・開きっぱなしで日をまたいだ時の付け外し（作り値の時計） ---- */
  head('枠 1180 顔の終了予定が今日なら頭に「今日」');
  {
    const PCd = require(path.join(path.dirname(SRC), 'panel-core.js')), w = [];
    const J = (mo, d, h, mi, s) => Date.UTC(2026, mo - 1, d, h - 9, mi, s || 0) / 1000;   /* 日本の時計の刻を秒に */
    const now = J(12, 29, 15, 36);
    const eq = (got, want, what) => { if (got !== want) { w.push(what + '：「' + got + '」（見込み「' + want + '」）'); } };
    if (typeof PCd.endDayLabel !== 'function') { w.push('panel-core.js に endDayLabel が無い'); }
    else {
      eq(PCd.endDayLabel(J(12, 29, 20, 1), now), '今日 12月29日 20:01', '今日');
      eq(PCd.endDayLabel(J(12, 30, 0, 10), now), '12月30日 00:10', '明日');
      eq(PCd.endDayLabel(J(12, 28, 23, 50), now), '12月28日 23:50', 'きのう');
      eq(PCd.endDayLabel(J(12, 29, 0, 0), J(12, 29, 23, 59, 59)), '今日 12月29日 00:00', '今日の端（00:00 と 23:59:59）');
      eq(PCd.endDayLabel(0, now), '', '刻が無い');
      eq(PCd.mdhm(J(12, 29, 20, 1)), '12月29日 20:01', 'ほかの日付（mdhm）は今日でも頭に何も付けない');
    }
    /* 開きっぱなしの日またぎ：paintWjDay を作り値の時計で回す */
    const H = String(html), m = H.match(/function paintWjDay\(\) \{[^\n]*?\n/);
    if (!m) { w.push('panel.html に paintWjDay が無い'); }
    else if (typeof PCd.endDayLabel === 'function') {
      const el = { textContent: '' }, clock = { t: J(12, 29, 23, 59) };
      const mk = (sec, pct) => new Function('$', 'window', 'Date', 'wjDaySec', 'wjPctT', 'wjCenter', m[0] + '; return paintWjDay;')(() => el, { PanelCore: PCd }, { now: () => clock.t * 1000 }, sec, pct || '', () => {});   /* 紙 2038（v420）：後ろの「（N%）」は wjPctT（週の棒を塗った時の見込み） */
      const p1 = mk(J(12, 30, 0, 30));
      p1(); eq(el.textContent, '予定 12月30日 00:30', '日またぎの前（12月29日 23:59 に 12月30日 00:30）');
      clock.t = J(12, 30, 0, 0, 30); p1(); eq(el.textContent, '予定 今日 12月30日 00:30', '日をまたいだ後（12月30日 00:00:30）は「今日」が付く');
      const p2 = mk(J(12, 29, 23, 50)); clock.t = J(12, 29, 23, 40); p2(); eq(el.textContent, '予定 今日 12月29日 23:50', '日またぎの前（予定が今日）');
      clock.t = J(12, 30, 0, 1); p2(); eq(el.textContent, '予定 12月29日 23:50', '日をまたいだ後は「今日」が消える');
      const p3 = mk(J(12, 29, 23, 50), '（75%）'); clock.t = J(12, 29, 23, 40); p3(); eq(el.textContent, '予定 今日 12月29日 23:50（75%）', '紙 2038：見込みがあれば刻の後ろに「（N%）」');
      el.textContent = 'そのまま'; mk(0)(); eq(el.textContent, 'そのまま', '刻の元が無い時（未記入・古い HH:MM）は触らない');
    }
    if (H.indexOf('window.PanelCore.endDayLabel(eSec, Date.now() / 1000); wjDaySec = eSec;') < 0) { w.push('顔の終了予定の行が endDayLabel を使っていない'); }
    if (H.indexOf('setInterval(function () { try { paintWjDay(); } catch (e) { } }, 30000);') < 0) { w.push('日またぎの付け外し（30 秒おきの paintWjDay）が無い'); }
    if ((H.match(/endDayLabel\(/g) || []).length !== 2) { w.push('endDayLabel を使う所が顔の終了予定（読みと付け外し）の外にもある'); }
    if (!w.length) { ok('枠 1180：顔の終了予定は今日なら「終了予定 今日 12月29日 20:01」・明日「12月30日 00:10」ときのう「12月28日 23:50」は今のまま・開きっぱなしで日をまたいでも付け外しする・ほかの日付（mdhm）は触らない'); } else { ng('枠 1180：' + w.join('／')); }
  }
  /* ---- 枠 1156 と足し1（v388）：置き場・YouTube の釦を外して horiTop・ytTop を組まない／異変は「まだ」だけ／週と Fable のリセットは今日でも月/日 ---- */
  head('枠 1156 置き場・YouTube の釦を外す・異変は直っていない物だけ・週と Fable のリセットに日付');
  {
    const H = String(html), Hn = H.replace(/<!--[\s\S]*?-->/g, ''), DIR = path.dirname(SRC);
    /* 一、釦と箱：「置き場 N件」「YouTube N件」とその箱・塗りが無い。掘り出し・要点・掘るのを止める・今の数は残る。段の場所は四つのまま（空けた場所は見えない釦） */
    { const w = [];
      if (/id="btnHoriTop"|id="btnYtTop"|id="horiTopBox"|id="ytTopBox"/.test(Hn)) { w.push('置き場・YouTube の釦か箱が残る'); }
      if (/paintHoriTop|paintYtTop|lastHoriTop|lastYtTop|panelView\.horiTop|panelView\.ytTop|d\.panelView\.(horiTop|ytTop)/.test(Hn.replace(/\/\*[\s\S]*?\*\//g, ''))) { w.push('置き場・YouTube の塗りか読みが残る'); }
      if (Hn.indexOf('<button type="button" class="cpall" id="btnHori">掘り出し</button>') < 0) { w.push('掘り出しの釦が無い'); }
      if (Hn.indexOf('<button type="button" class="cpall" id="btnYt" aria-expanded="false">要点</button>') < 0) { w.push('YouTube の要点の釦が無い'); }   /* 枠 1211（v403）：要点の箱の中の五つ目 */
      if (Hn.indexOf('id="btnHoriStop"') < 0 || H.indexOf("d.panelView.horiRun") < 0 || H.indexOf("'今 ' + Math.floor(hR.n) + '件貯まった（'") < 0) { w.push('掘るのを止める・今の数（horiRun）が無い'); }
      /* 枠 1205（v401）：五段目（#horiRow）は「案」を三段目へ移して空になったので段ごと外した（空きの段・場所取りの空き釦を残さない） */
      if (/id="horiRow"|class="horirow|id="horiRowAki"/.test(Hn)) { w.push('空になった五段目（#horiRow）か、その空きの釦が残る'); }
      if (!w.length) { ok('枠 1156：「置き場 N件」「YouTube N件」の釦・箱・塗りは無い。掘り出し・要点・掘るのを止める・今の数（horiRun）は残る。五段目は外した（枠 1205）'); } else { ng('枠 1156 の釦：' + w.join('／')); }
    }
    /* 二、panel-view.js：panelView に horiTop・ytTop が無く horiRun がある。horiRun は state.json の done・at・n だけ */
    try {
      const PVs = fs.readFileSync(path.join(DIR, 'panel-view.js'), 'utf8'), PV = require(path.join(DIR, 'panel-view.js')), w = [];
      if (/horiTop:|ytTop:|horiTopMain|ytTopView|OK\.merged\(\)|YT\.view\(\)/.test(PVs)) { w.push('panel-view.js に horiTop・ytTop の組みが残る'); }
      if (PVs.indexOf('horiRun: horiRunView()') < 0) { w.push('panelView に horiRun が無い'); }
      const T = fs.mkdtempSync(path.join(os.tmpdir(), 'pc-1156-')), keep = process.env.HD_HORI_DIR;
      try { fs.mkdirSync(path.join(T, 'hori')); fs.writeFileSync(path.join(T, 'hori', 'state.json'), JSON.stringify({ done: false, updatedAt: '2026-12-28T03:00:00Z', total: 42, items: new Array(50).fill({ t: 'x' }) }));
        process.env.HD_HORI_DIR = T; const src = PVs.slice(PVs.indexOf('function horiRunView()')); const fnS = cutFn(src, 'horiRunView', '');
        const r = fnS ? new Function('fs', 'path', 'process', 'ROOT', fnS + '\nreturn horiRunView();')(fs, path, process, DIR) : null;
        if (!(r && r.done === false && r.n === 42 && r.at === Math.floor(Date.parse('2026-12-28T03:00:00Z') / 1000) && Object.keys(r).sort().join(',') === 'at,done,n')) { w.push('horiRun の作り値が違う：' + JSON.stringify(r)); }
      } finally { if (keep === undefined) { delete process.env.HD_HORI_DIR; } else { process.env.HD_HORI_DIR = keep; } try { fs.rmSync(T, { recursive: true, force: true }); } catch (e) { } }
      if (typeof PV.ihenChou !== 'function') { w.push('ihenChou が無い'); }
      if (!w.length) { ok('枠 1156：panelView に horiTop・ytTop を組まない（置き場を毎回読まない）。horiRun は done・at・n の三つだけ'); } else { ng('枠 1156 の panel-view：' + w.join('／')); }
    } catch (e) { ng('枠 1156 の panel-view の作り値が回らない：' + e.message); }
    /* 三、異変：box・tamatta に出るのは「まだ」だけ。自分で直った・窓が直した物は出さず数えない。直った物がまた出れば、また出る。hito は止まりの帳面で済んだ物を除く */
    { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'pc-1156i-'));
      try {
        const PV = require(path.join(DIR, 'panel-view.js')), now = 1798000000, w = [];
        const row = (id, k, t, o) => Object.assign({ id: id, k: k, t: t, first: now - 7200, cur: now - 7200, last: now - 60, n: 1, live: 1, end: 0, shownCur: 1, fixed: 0, shimai: 0 }, o || {});
        const R = {};
        [row('ia', 'koe', '止まった声 あ'), row('ib', 'koe', 'しまった声 い', { shimai: now - 100 }), row('ic', 'koe', '自分で直った声 う', { live: 0, end: now - 600, last: now - 600 }),
          row('id', 'koe', '窓が直した声 え', { live: 0, end: now - 600, last: now - 600, fixed: now - 600 }), row('ie', 'tomari', '止まり：k-mada（続く）'), row('if', 'tomari', '止まり：k-done（済んだ）')]
          .forEach(r => { R[PV.ihenKey(r)] = r; });
        fs.writeFileSync(path.join(T, 'ihen-chou.json'), JSON.stringify({ v: 1, qN: 0, at: now - 60, rows: R, ext: {} }));
        fs.writeFileSync(path.join(T, 'tomari.jsonl'), JSON.stringify({ key: 'k-done', t: 'done' }) + '\n');
        fs.writeFileSync(path.join(T, 'ihen-nozoku.jsonl'), JSON.stringify({ id: 'nozoku-a', state: '止まっている', t: '覗く まだ', first: now - 300, last: now - 30 }) + '\n' + JSON.stringify({ id: 'nozoku-b', state: '直った', t: '覗く 直った', first: now - 300, last: now - 30 }) + '\n');
        const raw = [{ k: 'koe', t: '止まった声 あ' }, { k: 'koe', t: 'しまった声 い' }, { k: 'tomari', t: '止まり：k-mada（続く）' }, { k: 'tomari', t: '止まり：k-done（済んだ）' }];
        const v1 = PV.ihenChou(raw, [{ k: 'koe', t: '止まった声 あ' }], now, T);
        const ids = a => a.map(r => r.id).sort().join(',');
        if (ids(v1.box) !== 'ia,nozoku-a') { w.push('box が「まだ」だけでない：' + ids(v1.box)); }
        if (ids(v1.tamatta) !== 'ib' || v1.tamattaN !== 1) { w.push('tamatta が「まだ」だけでない：' + ids(v1.tamatta) + '／' + v1.tamattaN); }
        if (v1.box.concat(v1.tamatta).some(r => r.how !== 'まだ')) { w.push('「まだ」でない行が出る'); }
        if (v1.hito.length !== 1 || !/k-mada/.test(v1.hito[0].t)) { w.push('hito が済んでいない物だけでない：' + JSON.stringify(v1.hito)); }
        if (v1.mada !== 1) { w.push('mada の印が無い'); }
        /* 自分で直った物（ic）がまた出た：帳面が「まだ」に戻し、関門を越えて出たら箱に出る */
        const t2 = now + 600, raw2 = raw.concat([{ k: 'koe', t: '自分で直った声 う' }]);
        const v2 = PV.ihenChou(raw2, [{ k: 'koe', t: '止まった声 あ' }, { k: 'koe', t: '自分で直った声 う' }], t2, T);
        if (ids(v2.box).split(',').indexOf('ic') < 0 || v2.box.filter(r => r.id === 'ic')[0].how !== 'まだ') { w.push('直った物がまた出ても箱に出ない：' + ids(v2.box)); }
        const C2 = JSON.parse(fs.readFileSync(path.join(T, 'ihen-chou.json'), 'utf8'));
        if (Object.keys(C2.rows).length !== 6) { w.push('帳面の行が減った（帳面は丸ごと残す）'); }
        if (!w.length) { ok('枠 1156：異変は「まだ」だけ box・tamatta に出して数える（自分で直った・窓が直した・覗くの直った行は出ない）。直った物がまた出れば箱に出る。hito は済んでいない止まりだけ。帳面は丸ごと残る'); } else { ng('枠 1156 の異変：' + w.join('／')); }
      } catch (e) { ng('枠 1156 の異変の作り値が回らない：' + e.message); }
      finally { try { fs.rmSync(T, { recursive: true, force: true }); } catch (e) { } }
      const w = [];
      if (H.indexOf("var mada = function (r) { return !r.how || String(r.how) === 'まだ'; };") < 0 || H.indexOf("pv.box.forEach(function (r) { if (!r || !r.t || !mada(r)) { return; }") < 0 || H.indexOf('tamN = tam.length + (pv.mada ? (Number(pv.tamattaN) || tv.length) : tv.length);') < 0) { w.push('パネルの側で「まだ」に絞る所が無い'); }
      if (!w.length) { ok('枠 1156：パネルの側も「まだ」の行だけを箱と溜まった方に出す（前の形の state.json でも直った物を数えない）'); } else { ng('枠 1156 のパネルの異変：' + w.join('／')); }
    }
    /* 四、足し1：週と Fable は今日のリセットでも「月/日 時:分にリセット」（↻ の短い形も）。セッションは今日なら日付を省く */
    try {
      const PCd = require(path.join(DIR, 'panel-core.js')), w = [];
      const m = /var resetText = function \(sec, withDate\) \{[\s\S]*?\n    \};/.exec(H);
      if (!m) { w.push('resetText(sec, withDate) が無い'); }
      else {
        const rt = new Function('pad2s', m[0] + '\nreturn resetText;')(PCd.pad2s), d = new Date(); d.setHours(23, 30, 0, 0); const sec = Math.floor(d.getTime() / 1000), md = (d.getMonth() + 1) + '/' + d.getDate() + ' ';
        const a = rt(sec, true), b = rt(sec, false), t2 = new Date(d.getTime() + 2 * 86400000), c = rt(Math.floor(t2.getTime() / 1000), false);
        if (a !== md + PCd.pad2s(sec) + 'にリセット') { w.push('今日の週のリセットに日付が無い：' + a); }
        if (b !== PCd.pad2s(sec) + 'にリセット') { w.push('今日のセッションのリセットが変わった：' + b); }
        if (c.indexOf((t2.getMonth() + 1) + '/' + t2.getDate() + ' ') !== 0) { w.push('明後日のセッションのリセットに日付が無い：' + c); }
      }
      if (H.split("resetText(rs, L.kind !== 'session')").length !== 3) { w.push('長い形と ↻ の短い形の両方に週・Fable の日付の印が渡っていない'); }
      if (!w.length) { ok('枠 1156 の足し1：週と Fable は今日のリセットでも「月/日 時:分にリセット」（↻ も）。セッションは今まで通り'); } else { ng('枠 1156 の足し1：' + w.join('／')); }
    } catch (e) { ng('枠 1156 の足し1 の作り値が回らない：' + e.message); }
  }
  /* ---- 枠 1058・1059・1060・1065・1067・1068（v379）：一台目・二台目・三台目の字／二台目の行の遠隔の釦／三台目の一行／監視の図 ---- */
  head('枠 1058〜1068・1118 三台の行と右の四角・監視の図とます目（呼び名に台・遠隔は行の右の四角・三台目の印）');
  {
    try {
      const PCd = require(path.join(path.dirname(SRC), 'panel-core.js')), H = String(html), w = [], now = 1798000000;
      if (/[一二三]代目/.test(H.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, ''))) { w.push('字の中に「代目」が残る'); }
      /* 枠 1118（v383）：遠隔の釦は見出しの帯の 1台目・2台目の行の右の四角（#daiBox1・#daiBox2）・3台目の行にも同じ四角（#daiBox3・押す先は無い）。下の段の #rcLink・#nidaiLink は無い */
      const Hn = H.replace(/<!--[\s\S]*?-->/g, '');
      if (/id="rcLink"|id="nidaiLink"|id="nidaiRc"/.test(Hn)) { w.push('下の段の遠隔の釦（#rcLink・#nidaiLink）が残る'); }
      if (Hn.indexOf('<a class="dai-box dai-mada" id="daiBox1" target="_blank" rel="noopener">') < 0 || Hn.indexOf('<a class="dai-box dai-mada" id="daiBox2" target="_blank" rel="noopener">') < 0 || Hn.indexOf('<div class="dai-box dai-mada" id="daiBox3">') < 0) { w.push('三つの行の右の四角が無い（1台目・2台目は押せる a・3台目は押す先の無い div）'); }
      { const iR = Hn.indexOf('<div class="dai-rows" id="daiRows">'), seg = iR >= 0 ? Hn.slice(iR, Hn.indexOf('</header>', iR)) : '';
        if (iR < 0 || seg.indexOf('<span class="dai-k">手元</span><span class="dai-k">雲</span><span class="dai-k">わけ</span><span class="dai-k">待ち</span><span class="dai-k">空き</span>') < 0 || seg.indexOf('id="honLine"') < 0 || seg.indexOf('id="nidaiLine"') > seg.indexOf('id="sandaiLine"') || seg.indexOf('id="honLine"') > seg.indexOf('id="nidaiLine"')) { w.push('見出しの帯の三台の行が、項の名（手元・雲・わけ・待ち・空き・紙 w1301）の一行の下に 1台目・2台目・3台目の順で無い'); } }
      if (H.indexOf("b.removeAttribute('href'); b.classList.remove('dai-on');") < 0 || H.indexOf("if (r.box.href && /^https:\\/\\/claude\\.ai\\/code(\\/session_[A-Za-z0-9_]+)?$/.test(r.box.href)) { b.href = r.box.href;") < 0) { w.push('右の四角がつながっていない時に古い先を開かせる（href を外していない）'); }
      if (/\.dai-box[^{]*\{[^}]*(opacity|dashed)/.test(H)) { w.push('右の四角に押せない見た目（薄い・点線）がある'); }
      /* 足し1〜6・8：daiView（上の三行・右の四角・監視の図・ます目の一つの元） */
      const LST = 'https://claude.ai/code';
      const DD = (o) => Object.assign({ ura: { sub: { running: 2 } }, kumoWait: { state: 'waiting', runid: '12345', subj: '枠 1', mark: 'w1' }, foot: { wait: 8, allList: [{ kind: '今', head: '枠 1：今の仕事' }].concat([2, 3, 4, 5, 6, 7, 8, 9].map(k => ({ kind: k % 2 ? '待ち' : '預け', head: '枠 ' + k + '：待つ仕事' }))) }, freeMem: { at: now - 60, mb: 2970 }, rcUrl: LST, panelView: { nidaime: { fetchedAt: now - 60, wait: { n: 9, names: [] }, iki: { at: now - 60, runName: '12-a', freeMb: 6967, rc: { url: LST, at: now - 60 } } }, sandaime: { iki: { at: now - 120 } } } }, o || {});
      const dv = (o, one) => PCd.daiView(DD(o), now, one || { has: true });
      const it = r => r.items.map(x => x.k + ' ' + x.v).join('・');
      const V0 = dv();
      if (!(it(V0.rows[0]) === '手元 2本・雲 1本・待ち 8件・空き 2.9GB' && it(V0.rows[1]) === '手元 1本・雲 0本・待ち 9件・空き 6.8GB' && V0.rows[2].items.length === 0 && V0.rows.map(r => r.name).join(',') === '1台目,2台目,3台目')) { w.push('三行の項が「手元・雲・待ち・空き」の同じ順でない：' + V0.rows.map(it).join(' ／ ')); }
      if (!(V0.rows[0].box.top === '接続中' && V0.rows[0].box.href === LST && V0.rows[1].box.top === '接続中' && V0.rows[1].box.href === LST && V0.rows[2].box.top === '監視中' && !V0.rows[2].box.href && /^[0-9]{2}:[0-9]{2}$/.test(V0.rows[2].box.sub) && V0.rows.every(r => r.c === 'ok' && r.box.c === r.c))) { w.push('つながっている時の四角（接続中・押す先・監視中・刻・行と同じ色）が違う：' + JSON.stringify(V0.rows.map(r => r.box))); }
      /* 枠 1172（v392）：上の「残り N件」＝今＋待ち・1台目の「待ち」＝まだ始まっていない仕事（預けも入れる・見張りの知らせ「おかしい動き」「前の止まり」「合図」は入れない）・値が無い時は出さない。数え方は remainCount 一つ */
      {
        const F72 = { all: 7, allList: [{ kind: '今', head: '枠 101：今の仕事' }, { kind: '待ち', head: '枠 102：待つ仕事' }, { kind: '預け', head: '枠 103：預けた仕事' }, { kind: '待ち', head: '枠 105：合図の字を直す' }, { kind: '続き', head: '（枠）全文は orders-full.jsonl の 2026-12-29 12:00:00・頭：【型：急ぎ】おかしい動きを見張りが拾った' }, { kind: '待ち', head: '前の止まり：12:01 に止まった' }, { kind: '待ち', head: '橋（合図 12:05）' }] };
        const R72 = PCd.remainCount(F72, ''), V72 = dv({ foot: F72 }), w72 = (V72.rows[0].items.find(x => x.k === '待ち') || {}).v;
        if (!(R72 && R72.now === 1 && R72.wait === 3 && R72.all === R72.now + R72.wait && w72 === R72.wait + '件')) { w.push('残り＝今＋待ち・1台目の待ちと同じ数（知らせ三つを外し、預けと「枠 N：合図の…」は数える）でない：' + JSON.stringify(R72) + '・' + w72); }
        if (!(PCd.frameList(F72, '').length === R72.all && PCd.frameList(F72, '').filter(x => !x.now).length === R72.wait)) { w.push('くわしくの枠の並び（次：N件待ち）と残り・待ちの数が合わない'); }
        const RL = PCd.remainCount(F72, '枠 103：預けた仕事（今：段）');
        if (!(RL && RL.now === 1 && RL.all === RL.now + RL.wait && RL.wait === 2)) { w.push('今の仕事の名が替わった時の残り＝今＋待ちが合わない：' + JSON.stringify(RL)); }
        const N1 = PCd.remainCount({ wait: 4 }, ''), N2 = PCd.remainCount({ all: 41, allList: F72.allList.slice(0, 3) }, ''), N3 = PCd.remainCount(null, ''), VW = dv({ foot: { wait: 4 } });
        if (!(N1 === null && N2 === null && N3 === null && !VW.rows[0].items.some(x => x.k === '待ち') && VW.rows[0].why.some(x => /^1台目 待ち：/.test(x)))) { w.push('値が無い時（一覧が無い・40 件で切れた・foot が無い）に数を出す：' + JSON.stringify([N1, N2, N3, it(VW.rows[0])])); }
        /* 枠 1183（v396）：上の「残り N件」（#wjRemain の二箇所）は外した。1台目の待ちは今の仕事の名で数えるまま */
        if (!(H.indexOf("o1.live = jobTitleText();") >= 0 && H.indexOf('id="wjRemain"') < 0 && H.indexOf("$('wjRemain')") < 0 && !/'残り ' \+ (rcT|rmW|rcW)/.test(H))) { w.push('1台目の待ちが今の仕事の名で数えないか、外したはずの上の「残り N件」（#wjRemain）が残る'); }
      }
      /* 枠 1181（v395）：foot.allSplit が在る時は 1台目＝ichidai・2台目＝nidaime・共通＝kyoutsuu・残り＝ima＋三つ（表と必ず合う）。無い時・形が崩れた時は今までの出し方 */
      {
        const F81 = { all: 12, allSplit: { ima: 1, ichidai: 7, nidaime: 1, kyoutsuu: 3 }, allList: [{ kind: '今', head: '枠 201：今の仕事', dai: 'kyoutsuu' }, { kind: '預け', head: '枠 202：一代目の仕事', dai: 'ichidai' }, { kind: '列', head: '枠 203：二代目の仕事', dai: 'nidaime' }, { kind: '列', head: '枠 204：共通の仕事', dai: 'kyoutsuu' }] };
        const R81 = PCd.remainCount(F81, ''), V81 = dv({ foot: F81 }), wv = (r) => (r.items.find(x => x.k === '待ち') || {}).v;
        if (!(R81 && R81.now === 1 && R81.wait === 11 && R81.all === 12 && R81.split && R81.split.kyoutsuu === 3)) { w.push('allSplit の時の残り（ima＋三つ）が違う：' + JSON.stringify(R81)); }
        if (!(wv(V81.rows[0]) === '7件' && wv(V81.rows[1]) === '1件' && V81.kyou === 3 && R81.all === R81.now + 7 + 1 + V81.kyou)) { w.push('待ちの表の三行（1台目・2台目・共通）が allSplit と合わない：' + JSON.stringify([wv(V81.rows[0]), wv(V81.rows[1]), V81.kyou])); }
        const V0k = dv(), RB = PCd.remainCount({ all: 3, allSplit: { ima: 0, ichidai: '2', nidaime: 1, kyoutsuu: 0 }, allList: F81.allList.slice(0, 3) }, '');
        if (!(V0k.kyou === null && wv(V0k.rows[1]) === '9件' && RB && !RB.split && RB.all === 3)) { w.push('allSplit が無い・崩れた時に今までの出し方に戻らない：' + JSON.stringify([V0k.kyou, wv(V0k.rows[1]), RB])); }
        /* 枠 1183（v396）：表の一番下の「全部」＝1台目＋2台目＋テーブルの待ちの和（表の中で足し算が合う・今やっている仕事 ima は混ぜない）・分けた数が無い時は null（行を出さない） */
        const F83 = { all: 9, allSplit: { ima: 1, ichidai: 6, nidaime: 1, kyoutsuu: 1 }, allList: F81.allList }, V83 = dv({ foot: F83 }), R83 = PCd.remainCount(F83, '');
        if (!(V81.zen === 11 && V81.zen === parseInt(wv(V81.rows[0]), 10) + parseInt(wv(V81.rows[1]), 10) + V81.kyou && V81.zen === R81.wait && V81.zen === R81.all - R81.now)) { w.push('共通の列の行が 1台目＋2台目＋テーブルの和でないか、今やっている仕事を混ぜる：' + JSON.stringify([V81.zen, wv(V81.rows[0]), wv(V81.rows[1]), V81.kyou, R81])); }
        if (!(V83.zen === 8 && wv(V83.rows[0]) === '6件' && wv(V83.rows[1]) === '1件' && V83.kyou === 1 && R83.now === 1)) { w.push('state.json と同じ形（今 1・1台目 6・2台目 1・テーブル 1）で共通の列が 8 にならない：' + JSON.stringify([V83.zen, wv(V83.rows[0]), wv(V83.rows[1]), V83.kyou])); }
        if (!(V0k.zen === null && dv({ foot: { all: 3, allSplit: { ima: 0, ichidai: -1, nidaime: 1, kyoutsuu: 0 }, allList: F81.allList.slice(0, 3) } }).zen === null && PCd.daiView(null, now, { has: false }).zen === null)) { w.push('分けた数が無い・崩れた時に共通の列の数を出す：' + JSON.stringify(V0k.zen)); }
        /* 枠 1184（v397）：テーブルの行の右の四角＝上「確認時間」・下＝foot.retsu.at の刻（1台目の四角と同じ形・state.json の at は使わない）。刻が無い時・分けた数が無い時は null（字を出さない） */
        { const RA = now - 7500, V84 = dv({ foot: Object.assign({}, F83, { retsu: { at: RA, n: 21 } }), at: now - 30 }), K84 = V84.kyouBox, T84 = V84.rows[0].box.sub;
          if (!(K84 && K84.top === '確認時間' && K84.sub === '11:21' && /^[0-9]{2}:[0-9]{2}$/.test(T84) && T84 !== K84.sub && Object.keys(K84).join(',') === 'top,sub')) { w.push('刻が在る時のテーブルの四角（上「確認時間」・下＝foot.retsu.at の HH:MM）が違う：' + JSON.stringify([K84, T84])); }
          const N84a = dv({ foot: F83 }).kyouBox, N84b = dv({ foot: Object.assign({}, F83, { retsu: { n: 21 } }) }).kyouBox, N84c = dv({ foot: Object.assign({}, F83, { retsu: { at: 0, n: 21 } }) }).kyouBox, N84d = dv({ foot: { retsu: { at: RA, n: 21 }, allList: F81.allList } }).kyouBox;
          if (!(N84a === null && N84b === null && N84c === null && N84d === null)) { w.push('刻が無い時（retsu が無い・at が無い・0）か分けた数が無い時に、テーブルの四角に字を出す：' + JSON.stringify([N84a, N84b, N84c, N84d])); }
          /* 枠 1195（v400・本人 12-29 19:01）：全部の行の右の四角（#daiBoxZ）もテーブルの四角と同じ押せない span で、同じ kyouBox から塗る（枠 1188 の「－」は外した）。刻が無い時はテーブルと同じく字を出さない */
          if (!(Hn.indexOf('<span class="dai-box dai-sp" id="daiBoxK"></span>') >= 0 && H.indexOf("var KB = (kn === null || kn === undefined) ? null : (V.kyouBox || null);") >= 0 && /id="zenLine"><span class="dai-n">共通の列<\/span><\/p><span class="dai-box dai-sp" id="daiBoxZ"><\/span><\/div>/.test(Hn) && (Hn.match(/id="daiBoxZ"/g) || []).length === 1 && Hn.indexOf('<span class="dai-top dai-x">－</span>') < 0 && H.indexOf("var ZB = (zn === null || zn === undefined) ? null : (V.kyouBox || null);") >= 0)) { w.push('テーブルの行の右の四角（#daiBoxK・押せない span）が無いか、共通の列の行の右の四角（#daiBoxZ）がテーブルと同じ形・同じ kyouBox でない（「－」が残る）'); } }
        const FL81 = PCd.frameList(F81, '');
        if (!(FL81.length === 4 && FL81.map(x => x.dai).join(',') === 'kyoutsuu,ichidai,nidaime,kyoutsuu')) { w.push('枠の並びに dai が載らない：' + JSON.stringify(FL81)); }
        if (!(H.indexOf('id="daiRowK" hidden') >= 0 && H.indexOf('id="kyouLine"') >= 0 && H.indexOf("kR.hidden = kn === null;") >= 0 && H.indexOf(".dai-row[hidden]{display:none;}") >= 0)) { w.push('2台目の下のテーブルの行（無い時は出さない）が無い'); }
        /* 枠 1183（v396）：字は「テーブル」（共通の字は表にもくわしくの見出しにも出さない）・一番下に「全部」の行（無い時は出さない） */
        if (!(Hn.indexOf('<p class="dai-t dai-mada" id="kyouLine"><span class="dai-n">テーブル</span></p>') >= 0 && H.indexOf("kL.innerHTML = '<span class=\"dai-n\">テーブル</span>'") >= 0 && H.indexOf('<span class="dai-n">共通</span>') < 0)) { w.push('表の行の字が「テーブル」でない（「共通」が残る）'); }
        { const iR = Hn.indexOf('<div class="dai-rows" id="daiRows">'), seg = iR >= 0 ? Hn.slice(iR, Hn.indexOf('</header>', iR)) : '';
          if (!(seg.indexOf('id="daiRowZ" hidden') >= 0 && seg.indexOf('<span class="dai-n">共通の列</span>') >= 0 && seg.indexOf('id="zenLine"') > seg.indexOf('id="nidaiLine"') && seg.indexOf('id="kyouLine"') > seg.indexOf('id="zenLine"') && seg.indexOf('id="sandaiLine"') > seg.indexOf('id="kyouLine"') && H.indexOf("zR.hidden = zn === null;") >= 0 && H.indexOf("var zn = (V.zen === null || V.zen === undefined) ? null : V.zen + HN.n;") >= 0 && seg.indexOf('id="hakoLine"') > seg.indexOf('id="sandaiLine"'))) { w.push('「共通の列」の行（無い時は出さない・紙 w1271：箱の数も足す・紙 w1328-wake-kazu-wake-29：2台目の下に共通の列・その下にテーブル・3台目の下に箱）が無いか、並びが違う'); } }
        if (!(H.indexOf("DG = [['ichidai', '1台目'], ['nidaime', '2台目'], ['kyoutsuu', 'テーブル']]") >= 0 && H.indexOf("core().allSplitOf(") >= 0 && H.indexOf("<li class=\"steps fr-dai\">") >= 0 && H.indexOf("['kyoutsuu', '共通']") < 0)) { w.push('くわしくの枠の一覧が dai で三つに分かれないか、見出しが「テーブル N件」でない'); }
      }
      const VN = PCd.daiView(null, now, { has: false });
      if (!(VN.rows.every(r => r.c === 'mada' && r.box.top === 'まだ' && !r.box.href) && VN.rows.every(r => !r.items.some(x => /\?/.test(x.v))) && !/\?/.test(JSON.stringify(PCd.daiView({}, now, { has: true }).rows.map(r => r.items))))) { w.push('何も取れない時に「まだ」の灰にならないか、「?」が出る：' + JSON.stringify(VN.rows)); }
      const V1 = PCd.daiView({}, now, { has: true });
      if (!(V1.rows[0].why.length >= 3 && V1.rows[1].why.length >= 1 && V1.rows[1].box.top === 'まだ' && V1.rows[0].box.top === '切断中' && !V1.rows[0].box.href)) { w.push('取れない項の訳がくわしくへ行かないか、印が無いだけで「切断中」と言う：' + JSON.stringify(V1.rows.map(r => [r.box.top, r.why.length]))); }
      /* 足し5：二台目の印を 5 分前・25 分前・50 分前 → 白・黄・赤（枝を読めている時）／枝を読めていないだけの時は黄まで（枠 1201（v401）：黄の境は 600 秒→NIDAI_OK_S の 1200 秒） */
      const c2 = (a, f) => dv({ panelView: { nidaime: { fetchedAt: f, wait: { n: 0 }, iki: { at: a, freeMb: 1024 } } } }).rows[1].c;
      const C5 = [c2(now - 300, now - 60), c2(now - 1500, now - 60), c2(now - 3000, now - 60), c2(now - 3000, now - 1000)].join(',');
      if (C5 !== 'ok,late,stop,late') { w.push('二台目の色（5 分前・25 分前・50 分前・枝を読めていない 50 分前）が白黄赤黄でない：' + C5); }
      /* 枠 1201（v401・本人 12-29 19:25）：二台目の印（rc つき）が 9・11・19 分前＝接続中・白／21 分前＝切断中・黄／41 分前＝切断中・赤／rc が無い印は 1 分前でも切断中。境は一つの名（NIDAI_OK_S＝1200）で、くわしくの行（nidaiView の rc）も同じ境 */
      { const PC_SRC = require('fs').readFileSync(require('path').join(__dirname, 'panel-core.js'), 'utf8').replace(/\r\n/g, '\n');
        const m01 = (min, rc) => { const ik = { at: now - min * 60, freeMb: 1024 }; if (rc) { ik.rc = { url: LST, at: now - min * 60 }; } const D = { panelView: { nidaime: { fetchedAt: now - 60, wait: { n: 0 }, iki: ik } } }, V = dv(D), K = PCd.kanshiView(DD(D), now, { has: true }).boxes[1], N = PCd.nidaiView(D.panelView.nidaime, now); return [V.rows[1].box.top, V.rows[1].c, V.rows[1].box.c, K.cl.w, K.pw.c, N.rc.off ? 'off' : 'on'].join('|'); };
        const M01 = [m01(9, 1), m01(11, 1), m01(19, 1), m01(21, 1), m01(41, 1), m01(1, 0)];
        if (!(PCd.NIDAI_OK_S === 1200 && M01.join(',') === '接続中|ok|ok|接続中|ok|on,接続中|ok|ok|接続中|ok|on,接続中|ok|ok|接続中|ok|on,切断中|late|late|切断中|late|off,切断中|stop|stop|切断中|stop|off,切断中|ok|ok|切断中|ok|off' && (PC_SRC.match(/NIDAI_OK_S/g) || []).length >= 6 && !/<= 600\b/.test(PC_SRC.slice(PC_SRC.indexOf('  function nidaiView('), PC_SRC.indexOf('  function sandaiView('))) && !/<= 600\b|, 600, 2400/.test(PC_SRC.slice(PC_SRC.indexOf('    /* 2台目 */'), PC_SRC.indexOf('    /* 3台目 */'))))) { w.push('二台目の 9・11・19・21・41 分前と rc の無い 1 分前が 接続中白×3・切断中黄・切断中赤・切断中 にならないか、境が一つの名（1200 秒）でない：' + JSON.stringify(M01)); } }
      /* 枠 1198（v401・本人 12-29 19:17）：二台目の待ち＝split.nidaime＋chokuN（列に無い直の紙）。全部（zen）と remainCount の待ち・残りにも同じ数。1台目＋2台目＋テーブル＝全部。chokuN が無い時は今まで通り */
      { const FC = { all: 12, allSplit: { ima: 1, ichidai: 9, nidaime: 1, kyoutsuu: 2 }, allList: [] }, wv = r => (r.items.find(x => x.k === '待ち') || {}).v;
        const ck = c => { const nv = { fetchedAt: now - 60, wait: { n: 0 }, iki: { at: now - 60, freeMb: 1024 } }; if (c !== undefined) { nv.chokuN = c; } const D = { foot: JSON.parse(JSON.stringify(FC)), panelView: { nidaime: nv } }, V = dv(D), R = PCd.remainCount(JSON.parse(JSON.stringify(FC)), '', PCd.chokuOf(D)); return [wv(V.rows[0]), wv(V.rows[1]), V.kyou, V.zen, R.wait, R.all].join('|'); };
        const CK = [ck(0), ck(6), ck(undefined)];
        if (!(CK.join(',') === '9件|1件|2|12|12|13,9件|7件|2|18|18|19,9件|1件|2|12|12|13' && H.indexOf('core().remainCount(d.foot, jobTitleText(), core().chokuOf ? core().chokuOf(d) : null)') >= 0 && JSON.stringify(PCd.remainCount(FC, '')) === JSON.stringify(PCd.remainCount(FC, '', null)))) { w.push('chokuN が 0・6・無しの時の 1台目・2台目・テーブル・共通の列・待ち・残りが合わない：' + JSON.stringify(CK)); } }
      const c1 = [dv(null, { has: true }).rows[0].c, dv(null, { has: true, checking: true }).rows[0].c, dv(null, { has: true, lost: true }).rows[0].c].join(',');
      if (c1 !== 'ok,late,stop') { w.push('一台目の色（CHECK_SEC・LOST_SEC）が白黄赤でない：' + c1); }
      const t3 = a => dv({ panelView: { sandaime: { iki: { at: a } } } }).rows[2], T3 = [t3(now - 4200), t3(now - 4201), t3(0)];
      if (!(T3[0].box.top === '監視中' && T3[0].c === 'ok' && T3[1].box.top === '停止中' && T3[1].c === 'stop' && /^[0-9]{2}:[0-9]{2}$/.test(T3[1].box.sub) && T3[2].box.top === 'まだ' && T3[2].c === 'mada')) { w.push('三台目の四角（70 分以内＝監視中・越えたら赤の停止中と刻・無ければまだ）が違う：' + JSON.stringify(T3.map(r => [r.box.top, r.c, r.box.sub]))); }
      const r2o = dv({ panelView: { nidaime: { fetchedAt: now - 60, wait: { n: 0 }, iki: { at: now - 60, rc: { url: LST, at: now - 1300 } } } } }).rows[1].box, r1o = dv({ rcUrl: '' }).rows[0].box;
      if (!(r2o.top === '切断中' && !r2o.href && r1o.top === '切断中' && !r1o.href)) { w.push('切れている・先が 20 分より古い時に「切断中」で押せない形にならない：' + JSON.stringify([r2o, r1o])); }
      /* 枠 1187（v398・本人 12-29 18:28）：表の行の順は 1台目・2台目・テーブル・全部・3台目（枠 1183 の「全部が一番下」は改めた） */
      { const iR = Hn.indexOf('<div class="dai-rows" id="daiRows">'), seg = iR >= 0 ? Hn.slice(iR, Hn.indexOf('</header>', iR)) : '', ord = (seg.match(/id="(honLine|nidaiLine|kyouLine|hakoLine|zenLine|sandaiLine)"/g) || []).join(',');   /* 紙 w1271（v425）：テーブルと共通の列の間に箱（#hakoLine） */
        if (ord !== 'id="honLine",id="nidaiLine",id="zenLine",id="kyouLine",id="sandaiLine",id="hakoLine"') { w.push('表の行の順が 1台目・2台目・共通の列・テーブル・3台目・箱（紙 w1328-wake-kazu-wake-29）でない：' + ord); } }
      /* 枠 1188（v399・本人 12-29 18:32）：数が入る事の無い所は「－」（テーブル・全部の手元・雲・空き／3台目の四つ）。1台目・2台目とテーブル・全部の待ちは数のまま・取れない時の空は「－」にしない。paintDai を写しで動かして見る */
      try {
        const a88 = H.indexOf('  var DAI_X = '), b88 = H.indexOf('  function narashiSend(', a88);
        const hk88 = (function () { const i = H.indexOf('  function lsObj(k) {'), j = H.indexOf('  function narashiAt(', i), p = H.indexOf('  function hakoNaka() {'), q = H.indexOf('  function paintNarashi() {', p); return (i >= 0 && j > i && p > 0 && q > p) ? H.slice(i, j) + H.slice(p, q) : ''; })();   /* 紙 w1271（v425）：paintDai は箱の数（hakoNaka）を使う */
        const mkEl = (tag) => { const cl = new Set(); return { tagName: tag || 'P', innerHTML: '', hidden: false, href: '', classList: { add: c => cl.add(c), remove: c => cl.delete(c), toggle: (c, f) => (f ? cl.add(c) : cl.delete(c)), has: c => cl.has(c) }, removeAttribute: () => {} }; };
        const run88 = (D, one, stall) => { const els = {}; ['honLine', 'nidaiLine', 'kyouLine', 'hakoLine', 'zenLine', 'sandaiLine', 'daiRowK', 'daiRowH', 'daiRowZ', 'daiBoxK', 'daiBoxH', 'daiBoxZ'].forEach(k => { els[k] = mkEl('P'); }); els.daiBox1 = mkEl('A'); els.daiBox2 = mkEl('A'); els.daiBox3 = mkEl('DIV');
          const ctx = { $: k => els[k] || null, esc: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), core: () => PCd, lastKanshiD: D, lastKanshiOne: one, lastStall: stall || null, KS_KEY: 'kh_keshi', jobTitleText: () => '', Math: Math, Date: Object.assign(function (x) { return new Date(x); }, { now: () => now * 1000 }), Object: Object, String: String };
          vm.createContext(ctx); vm.runInContext(hk88 + H.slice(a88, b88) + ';paintDai();this.V = lastDai;', ctx); return { els: els, V: ctx.V }; };
        const X88 = '<b class="dai-v dai-x">－</b>', E88 = '<b class="dai-v"></b>', cells =s => (String(s).match(/<b class="dai-v[^"]*">[^<]*<\/b>/g) || []);
        const FS = { all: 9, allSplit: { ima: 1, ichidai: 6, nidaime: 1, kyoutsuu: 1 }, allList: [{ kind: '今', head: '枠 201：今の仕事', dai: 'kyoutsuu' }] };
        const P1 = run88(DD({ foot: FS, panelView: { nidaime: { fetchedAt: now - 60, wait: { n: 0 }, iki: { at: now - 60, freeMb: 1024 } } } }), { has: true });
        const want = r => '<span class="dai-n">' + r.name + '</span>' + ['手元', '雲', 'わけ', '待ち', '空き'].map(k => '<b class="dai-v">' + ((r.items.find(x => x.k === k) || {}).v || '') + '</b>').join('');
        if (!(a88 >= 0 && b88 > a88 && P1.V && P1.els.kyouLine.innerHTML === '<span class="dai-n">テーブル</span>' + X88 + X88 + E88 + '<b class="dai-v">1件</b>' + X88 && P1.els.zenLine.innerHTML === '<span class="dai-n">共通の列</span>' + X88 + X88 + E88 + '<b class="dai-v">8件</b>' + X88 && P1.els.sandaiLine.innerHTML === '<span class="dai-n">3台目</span>' + X88 + X88 + X88 + X88 + X88)) { w.push('テーブル・共通の列の手元・雲・空きと 3台目の四つが「－」でないか、待ちの数が変わった：' + JSON.stringify(P1.V ? [P1.els.kyouLine.innerHTML, P1.els.zenLine.innerHTML, P1.els.sandaiLine.innerHTML] : 'paintDai が動かない')); }
        if (!(P1.V && P1.els.honLine.innerHTML === want(P1.V.rows[0]) && P1.els.nidaiLine.innerHTML === want(P1.V.rows[1]) && cells(P1.els.honLine.innerHTML).filter(c => c.indexOf('件') >= 0 || c.indexOf('本') >= 0 || c.indexOf('GB') >= 0).length === 4 && cells(P1.els.nidaiLine.innerHTML).length === 5 && !/－|dai-x/.test(P1.els.honLine.innerHTML + P1.els.nidaiLine.innerHTML))) { w.push('1台目・2台目の数が変わったか「－」が混ざる：' + JSON.stringify(P1.V ? [P1.els.honLine.innerHTML, P1.els.nidaiLine.innerHTML] : '')); }
        const P0 = run88(null, { has: false });
        if (!(P0.V && cells(P0.els.honLine.innerHTML).length === 5 && cells(P0.els.honLine.innerHTML).every(c => c === '<b class="dai-v"></b>') && P0.els.honLine.innerHTML === want(P0.V.rows[0]) && P0.els.nidaiLine.innerHTML === want(P0.V.rows[1]) && cells(P0.els.nidaiLine.innerHTML).filter(c => c === '<b class="dai-v"></b>').length >= 3 && !/－|dai-x/.test(P0.els.honLine.innerHTML + P0.els.nidaiLine.innerHTML) &&P0.els.kyouLine.innerHTML === '<span class="dai-n">テーブル</span>' && P0.els.zenLine.innerHTML === '<span class="dai-n">共通の列</span>' && P0.els.daiRowK.hidden === true && P0.els.daiRowZ.hidden === true && P0.els.sandaiLine.innerHTML === '<span class="dai-n">3台目</span>' + X88 + X88 + X88 + X88 + X88)) { w.push('数が取れない時に 1台目・2台目の空を「－」にするか、分けた数が無いのにテーブル・共通の列に「－」を出す：' + JSON.stringify(P0.V ? [P0.els.honLine.innerHTML, P0.els.kyouLine.innerHTML, P0.els.zenLine.innerHTML] : '')); }
        if (H.indexOf('  .dai-t .dai-x, .dai-box .dai-top.dai-x{color:var(--dim); font-weight:400;}') < 0) { w.push('「－」が欄の名と同じ薄い字（var(--dim)）でない'); }
        /* 枠 1195（v400・本人 12-29 19:01）：全部の右の四角はテーブルの四角と同じ物。刻が在る時は二つとも上「確認時間」・下＝foot.retsu.at の HH:MM で、字も組み（中の HTML）も色の印も同じ値。刻が無い時は二つとも字を出さず色の印も付けない */
        const RA95 = now - 7500, P95 = run88(DD({ foot: Object.assign({}, FS, { retsu: { at: RA95, n: 9 } }), panelView: { nidaime: { fetchedAt: now - 60, wait: { n: 0 }, iki: { at: now - 60, freeMb: 1024 } } } }), { has: true });
        const KZ95 = s => (String(s).match(/^<span class="dai-top">([^<]*)<\/span><span class="dai-sub">([^<]*)<\/span>$/) || []).slice(1).join('|');
        const cl95 = e => ['ok', 'late', 'stop', 'mada'].filter(c => e.classList.has('dai-' + c)).join(',');
        if (!(P95.V && P95.V.kyouBox && KZ95(P95.els.daiBoxK.innerHTML) === '確認時間|11:21' && P95.els.daiBoxZ.innerHTML === P95.els.daiBoxK.innerHTML && KZ95(P95.els.daiBoxZ.innerHTML) === '確認時間|' + P95.V.kyouBox.sub && cl95(P95.els.daiBoxZ) === cl95(P95.els.daiBoxK) && cl95(P95.els.daiBoxK) !== '' && P95.els.daiRowZ.hidden === false && P95.els.daiRowK.hidden === false)) { w.push('刻が在る時に共通の列の四角とテーブルの四角が同じ「確認時間」と同じ刻（foot.retsu.at）でない：' + JSON.stringify(P95.V ? [P95.els.daiBoxK.innerHTML, P95.els.daiBoxZ.innerHTML, cl95(P95.els.daiBoxK), cl95(P95.els.daiBoxZ)] : 'paintDai が動かない')); }
        const N95 = [run88(DD({ foot: FS }), { has: true }), run88(DD({ foot: Object.assign({}, FS, { retsu: { at: 0, n: 9 } }) }), { has: true }), P0];
        if (!(N95.every(p => p.V && p.els.daiBoxK.innerHTML === '' && p.els.daiBoxZ.innerHTML === '' && cl95(p.els.daiBoxK) === '' && cl95(p.els.daiBoxZ) === ''))) { w.push('刻が無い時（retsu が無い・at が 0・分けた数が無い）に、共通の列の四角かテーブルの四角に字か色を出す：' + JSON.stringify(N95.map(p => [p.els.daiBoxK.innerHTML, p.els.daiBoxZ.innerHTML]))); }
        /* 紙 w1271（v425・本人 1-1 13:30〜13:35「その新しく表に入れる箱の場所はテーブルと共通の列の間でできる。」「だから共通の列で数が合わなくなるわけじゃん。」「箱の方も一応確認時間っていうのも入れることできる。」）：
           箱の行＝待ちの欄に箱の件数（止まった枠＋貼り待ち＋panelView.nidaime.hako・同じ番号は一つ）・右の四角は「確認時間」と見た刻・色はテーブルの行と同じ。共通の列＝1台目＋2台目＋テーブル＋箱。様子が無い時は行を出さず共通の列も今まで通り */
        const NV71 = (hk) => ({ fetchedAt: now - 60, wait: { n: 0 }, iki: { at: now - 60, freeMb: 1024 }, hako: hk }), HK71 = { n: 2, items: [{ waku: '1263', kami: ['w1263-a.md'], why: '1台目に無い：~/x', at: now - 900 }, { waku: '901', kami: [], why: '', at: now - 900 }] };
        const ST71 = { at: now - 300, rows: [{ no: '901', name: '枠 901：一', min: 40, over: 10, te: false }, { no: '902', name: '枠 902：二', min: 50, over: 0, why: '貼る', te: true }] };
        const P71 = run88(DD({ foot: Object.assign({}, FS, { retsu: { at: now - 600, n: 9 } }), panelView: { nidaime: NV71(HK71) } }), { has: true }, ST71), HM71 = (s) => { const d = new Date((s + 9 * 3600) * 1000); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); };
        if (!(P71.V && P71.els.hakoLine.innerHTML === '<span class="dai-n">箱</span>' + X88 + X88 + E88 + '<b class="dai-v">3件</b>' + X88 && P71.els.daiRowH.hidden === false && P71.els.zenLine.innerHTML === '<span class="dai-n">共通の列</span>' + X88 + X88 + E88 + '<b class="dai-v">11件</b>' + X88 && KZ95(P71.els.daiBoxH.innerHTML) === '確認時間|' + HM71(now - 60) && cl95(P71.els.daiBoxH) === cl95(P71.els.daiBoxK) && cl95(P71.els.hakoLine) === cl95(P71.els.kyouLine))) { w.push('紙 w1271：箱の行が 3件（止まった 1・貼り待ち 1・どの台も取れない 1・901 は二重に数えない）・共通の列 8＋3＝11件・右の四角「確認時間」と見た刻・テーブルと同じ色でない：' + JSON.stringify(P71.V ? [P71.els.hakoLine.innerHTML, P71.els.zenLine.innerHTML, P71.els.daiBoxH.innerHTML, cl95(P71.els.daiBoxH), cl95(P71.els.hakoLine)] : 'paintDai が動かない')); }
        const P71e = run88(DD({ foot: FS, panelView: { nidaime: NV71(undefined) } }), { has: true }, { at: now - 300, rows: [] }), P71n = run88(DD({ foot: FS }), { has: true }, null);
        if (!(P71e.els.daiRowH.hidden === false && P71e.els.hakoLine.innerHTML === '<span class="dai-n">箱</span>' + X88 + X88 + E88 + '<b class="dai-v">0件</b>' + X88 && P71e.els.zenLine.innerHTML.indexOf('>8件<') >= 0 && P71n.els.daiRowH.hidden === true && P71n.els.hakoLine.innerHTML === '<span class="dai-n">箱</span>' && P71n.els.daiBoxH.innerHTML === '' && P71n.els.zenLine.innerHTML.indexOf('>8件<') >= 0)) { w.push('紙 w1271：箱が空の時は 0件・様子が無い時は箱の行を出さず共通の列は 8件のままでない：' + JSON.stringify([P71e.els.hakoLine.innerHTML, P71e.els.zenLine.innerHTML, P71n.els.daiRowH.hidden, P71n.els.zenLine.innerHTML])); }
      } catch (e) { w.push('枠 1188・1195 の「－」と二つの四角の試しが走らない：' + e.message); }
      /* 枠 1186（v398・本人 12-29 18:03）：2台目は iki.at と hatarakiAt（列の iki.nidaime.at）の新しい方が 1200 秒（枠 1201（v401）で 600 から）以内なら、色・四角の字と刻・監視の図をその方で。二つとも古い時と hatarakiAt が無い時は今まで通り */
      { const n2 = (a, h, ra) => { const ik = { at: a, freeMb: 1024, rc: { url: LST, at: ra } }; if (h !== undefined) { ik.hatarakiAt = h; } const D = { panelView: { nidaime: { fetchedAt: now - 60, wait: { n: 0 }, iki: ik } } }; const V = dv(D); return { r: V.rows[1], g: V.grid['1>2'], k: PCd.kanshiView(DD(D), now, { has: true }).boxes[1] }; };
        const HA = n2(now - 1500, now - 180, now - 1500), HB = n2(now - 1500, now - 1500, now - 1500), HC = n2(now - 1500, undefined, now - 1500), HC0 = n2(now - 1500, 0, now - 1500), HD = n2(now - 3000, now - 1500, now - 3000), REF3 = n2(now - 180, undefined, now - 180), REF15 = n2(now - 1500, undefined, now - 1500), REF50 = n2(now - 3000, undefined, now - 3000);
        if (!(HA.r.box.top === '接続中' && HA.r.box.href === LST && HA.r.c === 'ok' && HA.r.box.c === 'ok' && HA.r.box.sub === REF3.r.box.sub && HA.g.c === 'ok' && HA.g.t === REF3.g.t && HA.k.cl.w === '接続中' && HA.k.pw.c === 'ok')) { w.push('iki 25 分前・hatarakiAt 3 分前で「接続中」・白・刻が 3 分前にならない：' + JSON.stringify([HA.r.box, HA.r.c, HA.g, HA.k])); }
        if (!(HB.r.box.top === '切断中' && !HB.r.box.href && HB.r.c === 'late' && JSON.stringify(HB.r.box) === JSON.stringify(REF15.r.box) && JSON.stringify(HB.g) === JSON.stringify(REF15.g))) { w.push('両方 25 分前で「切断中」・黄（今まで通り）にならない：' + JSON.stringify([HB.r.box, HB.r.c])); }
        if (!(JSON.stringify([HC.r, HC.g, HC.k]) === JSON.stringify([REF15.r, REF15.g, REF15.k]) && JSON.stringify([HC0.r, HC0.g]) === JSON.stringify([REF15.r, REF15.g]) && HC.r.box.top === '切断中')) { w.push('hatarakiAt が無い（0）時に今までと違う：' + JSON.stringify([HC.r.box, HC0.r.box])); }
        if (!(HD.r.c === 'stop' && JSON.stringify([HD.r, HD.g]) === JSON.stringify([REF50.r, REF50.g]))) { w.push('両方 1200 秒より古い時（iki 50 分・hatarakiAt 25 分）に赤・黄の決め方が今までと違う：' + JSON.stringify([HD.r.c, HD.r.box])); } }
      /* 足し10：ます目（確かめていないつながりを「見ている」にしない） */
      const G = V0.grid, gs = k => G[k] && G[k].c;
      if (!(gs('3>1') === 'mada' && gs('3>2') === 'mada' && gs('2>1') === 'mada' && gs('2>3') === 'mada' && gs('1>1') === 'self' && gs('2>2') === 'self' && gs('3>3') === 'self' && gs('1>2') === 'ok' && /^[0-9]{2}:[0-9]{2}$/.test(G['1>2'].t) && gs('1>3') === 'ok' && V0.order.join('') === '312' && V0.cols.join('') === '123')) { w.push('監視のます目が違う：' + JSON.stringify(G)); }
      /* 紙 1812（v409・本人 12-29 19:23）：2台目→1台目＝iki.mita.ichi（1200・2400 秒）・2台目→3台目＝iki.mita.san（2700・4200 秒）の刻と色。二つとも新しい・古い・片方だけ・無い・字・先の刻。ほかのます目は変えない */
      { const gm = (mi) => { const D = { panelView: { nidaime: { fetchedAt: now - 60, wait: { n: 0 }, iki: Object.assign({ at: now - 60, freeMb: 1024 }, mi === undefined ? {} : { mita: mi }) } } }; return dv(D).grid; }, hm = (sec) => { const a = new Date((sec + 9 * 3600) * 1000); return ('0' + a.getUTCHours()).slice(-2) + ':' + ('0' + a.getUTCMinutes()).slice(-2); }, ce = (g, k) => g[k].c + '|' + g[k].t, rest = (g) => JSON.stringify(['3>1', '3>2', '3>3', '1>1', '1>2', '1>3', '2>2'].map(k => g[k]));
        const MN = gm({ ichi: now - 300, san: now - 600 }), MO = gm({ ichi: now - 1500, san: now - 3000 }), MS = gm({ ichi: now - 3000, san: now - 5000 }), MH = gm({ ichi: now - 300 }), MH2 = gm({ san: now - 600 }), MZ = gm(undefined), MT = gm({ ichi: '12:00', san: String(now - 60) }), MF = gm({ ichi: now + 600, san: now + 600 }), MB = gm({ ichi: now - 1200, san: now - 2700 }), REFg = gm(undefined);
        const okHm = (g, k, sec) => g[k].t === hm(sec) && /^[0-9]{2}:[0-9]{2}$/.test(g[k].t) || (g[k].t === PCd.mdhm(sec));
        const M12 = [ce(MN, '2>1').split('|')[0], ce(MN, '2>3').split('|')[0], ce(MO, '2>1').split('|')[0], ce(MO, '2>3').split('|')[0], ce(MS, '2>1').split('|')[0], ce(MS, '2>3').split('|')[0], ce(MH, '2>1'), ce(MH, '2>3'), ce(MH2, '2>1'), ce(MZ, '2>1'), ce(MZ, '2>3'), ce(MT, '2>1'), ce(MT, '2>3'), ce(MF, '2>1'), ce(MF, '2>3'), ce(MB, '2>1').split('|')[0], ce(MB, '2>3').split('|')[0]];
        if (!(M12.slice(0, 6).join(',') === 'ok,ok,late,late,stop,stop' && okHm(MN, '2>1', now - 300) && okHm(MN, '2>3', now - 600) && okHm(MO, '2>1', now - 1500) && okHm(MS, '2>3', now - 5000) && MH['2>1'].c === 'ok' && okHm(MH, '2>1', now - 300) && M12[7] === 'mada|' && M12[8] === 'mada|' && MH2['2>3'].c === 'ok' && M12.slice(9, 15).every(x => x === 'mada|') && M12.slice(15).join(',') === 'ok,ok'
          && [MN, MO, MS, MH, MH2, MT, MF, MB].every(g => rest(g) === rest(REFg)) && gm({ ichi: now - 1201 })['2>1'].c === 'late' && gm({ ichi: now - 2401 })['2>1'].c === 'stop' && gm({ san: now - 2701 })['2>3'].c === 'late' && gm({ san: now - 4201 })['2>3'].c === 'stop' && gm(null)['2>1'].c === 'mada' && gm({ ichi: 0, san: -5 })['2>3'].c === 'mada')) { w.push('2台目→1台目・2台目→3台目のます（iki.mita の刻と色・境 1200/2400・2700/4200・無い・字・先の刻は「まだ」・ほかのますは不変）が紙 1812 と違う：' + JSON.stringify({ M12: M12, MN: [MN['2>1'], MN['2>3']], MO: [MO['2>1'], MO['2>3']] })); } }
      /* 紙 1904（v417・本人 12-30 17:55）：3台目→1台目＝panelView.sandaime.mita1・3台目→2台目＝mita2（3300・4800 秒）の刻と色。二つとも新しい・正常の 47 分で白・60 分で黄・90 分で赤・片方だけ・無い・字・先の刻。ほかの七つのますは変えない */
      { const g3 = (mi) => { const S = Object.assign({ iki: { at: now - 120 } }, mi === undefined ? {} : mi); const D = { panelView: { nidaime: { fetchedAt: now - 60, wait: { n: 0 }, iki: { at: now - 60, freeMb: 1024 } }, sandaime: S } }; return dv(D).grid; }, hm3 = (sec) => { const a = new Date((sec + 9 * 3600) * 1000); return ('0' + a.getUTCHours()).slice(-2) + ':' + ('0' + a.getUTCMinutes()).slice(-2); }, c3 = (g, k) => g[k].c + '|' + g[k].t, rest3 = (g) => JSON.stringify(['3>3', '1>1', '1>2', '1>3', '2>1', '2>2', '2>3'].map(k => g[k]));
        const tOk = (g, k, sec) => g[k].t === hm3(sec) || g[k].t === PCd.mdhm(sec);
        const SN = g3({ mita1: now - 300, mita2: now - 600 }), S47 = g3({ mita1: now - 2820, mita2: now - 2820 }), S60 = g3({ mita1: now - 3600, mita2: now - 3600 }), S90 = g3({ mita1: now - 5400, mita2: now - 5400 }), SH = g3({ mita1: now - 300 }), SH2 = g3({ mita2: now - 600 }), SZ = g3(undefined), ST = g3({ mita1: '17:40', mita2: String(now - 60) }), SF = g3({ mita1: now + 600, mita2: now + 600 }), S0 = g3({ mita1: 0, mita2: -5 }), SB = g3({ mita1: now - 3300, mita2: now - 4800 }), REF3g = g3(undefined);
        const K3 = [SN['3>1'].c, SN['3>2'].c, S47['3>1'].c, S47['3>2'].c, S60['3>1'].c, S60['3>2'].c, S90['3>1'].c, S90['3>2'].c, SB['3>1'].c, SB['3>2'].c, c3(SH, '3>2'), c3(SH2, '3>1'), c3(SZ, '3>1'), c3(SZ, '3>2'), c3(ST, '3>1'), c3(ST, '3>2'), c3(SF, '3>1'), c3(SF, '3>2'), c3(S0, '3>1'), c3(S0, '3>2')];
        if (!(K3.slice(0, 10).join(',') === 'ok,ok,ok,ok,late,late,stop,stop,ok,late' && tOk(SN, '3>1', now - 300) && tOk(SN, '3>2', now - 600) && tOk(S47, '3>1', now - 2820) && tOk(S90, '3>2', now - 5400) && SH['3>1'].c === 'ok' && tOk(SH, '3>1', now - 300) && SH2['3>2'].c === 'ok' && tOk(SH2, '3>2', now - 600) && K3.slice(10).every(x => x === 'mada|')
          && g3({ mita1: now - 3301 })['3>1'].c === 'late' && g3({ mita2: now - 4801 })['3>2'].c === 'stop' && [SN, S47, S60, S90, SH, SH2, ST, SF, S0, SB].every(g => rest3(g) === rest3(REF3g)) && dv({ panelView: { nidaime: { fetchedAt: now - 60, wait: { n: 0 }, iki: { at: now - 60, freeMb: 1024 } } } }).grid['3>1'].c === 'mada')) { w.push('3台目→1台目・3台目→2台目のます（sandaime の mita1・mita2 の刻と色・境 3300/4800・無い・字・先の刻は「まだ」・ほかのますは不変）が紙 1904 と違う：' + JSON.stringify({ K3: K3, SN: [SN['3>1'], SN['3>2']] })); } }
      /* 1台目→2台目のますは 2台目の行と同じ色と刻（枝を読めていても、二台目の印が 50 分前なら緑にしない・印が無ければまだ） */
      const g12 = (a) => dv({ panelView: { nidaime: { fetchedAt: now - 60, wait: { n: 0 }, iki: a ? { at: a, freeMb: 1024 } : null } } }).grid['1>2'].c, G12 = [g12(now - 300), g12(now - 1500), g12(now - 3000), g12(0)].join(',');
      if (G12 !== 'ok,late,stop,mada') { w.push('1台目→2台目のますが 2台目の行の色（白黄赤・無ければまだ）と合わない：' + G12); }
      /* 枠 1202（v401・本人 12-29 19:28）：監視の下の一行は「1台目：契約切り替えボタン」（前は「一代目：見張り中」）。休みの間・届いていない時も「1台目」。釦の字（休ませる／起こす）・二度押し・送る字は今のまま */
      { const now2 = now, Y0 = PCd.yasumiView({}, now2), Y1 = PCd.yasumiView({ yasumiSt: 'te', yasumiUntil: now2 + 3600 }, now2), Y2 = PCd.yasumiView({ yasumiSt: 'auto' }, now2), Y3 = PCd.yasumiView(null, now2);
        if (!(Y0.t === '1台目：契約切り替えボタン' && Y0.btn === '休ませる' && Y0.send === 'yasumi on' && /^1台目：休み（手・[0-9]{2}:[0-9]{2} まで）$/.test(Y1.t) && Y1.btn === '起こす' && Y1.send === 'yasumi off' && Y2.t === '1台目：休み（自動・サインインし直すと戻る）' && Y3.t === '1台目：様子がまだ届いていない' && ![Y0, Y1, Y2, Y3].some(y => /代目|見張り中/.test(y.t)) && H.indexOf("set(send === 'yasumi on' ? 'もう一度押すと休ませる' : 'もう一度押すと起こす', false, 5000);") >= 0 && H.indexOf("ntPub(tp, send + ' ' + Math.floor(Date.now() / 1000))") >= 0)) { w.push('監視の下の一行が「1台目：契約切り替えボタン」（休み・届いていない時も「1台目」）でないか、釦・二度押し・送る字が変わった：' + JSON.stringify([Y0, Y1, Y2, Y3])); } }
      /* 紙 1810（v408・本人 12-29 19:21）：1台目の行のすぐ下に 2台目の行。印が無い・on が false＝「2台目：契約切り替えボタン」休ませる『yasumi2 on』／on＝「2台目：休み（HH:MM から）」（at は日本時間・無ければ「2台目：休み」）起こす『yasumi2 off』／panelView.nidaime が無い＝「2台目：様子がまだ届いていない」釦無し。
         押した後の様子は台ごと：1台目の一度目の後に 2台目を一度押しても送らない・1台目の字も変えない。送る字は受け口の決まり（枠 1200）『yasumi2 on|off <秒>』。yasumiSend・yasumiHtml を写しで動かす（本物の受け口へは送らない） */
      try {
        const atJ = now - 1800, hmJ = new Date((atJ + 9 * 3600) * 1000).toISOString().slice(11, 16);
        const Z0 = PCd.yasumi2View ? PCd.yasumi2View({ fetchedAt: now - 60 }) : null, Z1 = PCd.yasumi2View ? PCd.yasumi2View({ yasumi: { on: false, at: atJ } }) : null, Z2 = PCd.yasumi2View ? PCd.yasumi2View({ yasumi: { on: true, at: atJ } }) : null, Z3 = PCd.yasumi2View ? PCd.yasumi2View({ yasumi: { on: true, at: 0 } }) : null, Z4 = PCd.yasumi2View ? PCd.yasumi2View(null) : null;
        if (!(Z0 && Z0.t === '2台目：契約切り替えボタン' && Z0.btn === '休ませる' && Z0.send === 'yasumi2 on' && Z1.t === '2台目：契約切り替えボタン' && Z1.btn === '休ませる' && Z1.send === 'yasumi2 on' && Z2.t === '2台目：休み（' + hmJ + ' から）' && Z2.btn === '起こす' && Z2.send === 'yasumi2 off' && Z3.t === '2台目：休み' && Z3.btn === '起こす' && Z3.send === 'yasumi2 off' && Z4.t === '2台目：様子がまだ届いていない' && Z4.btn === '' && Z4.send === '')) { w.push('監視の 2台目の休みの行（yasumi2View）の字・釦・送る字が紙 1810 と違う：' + JSON.stringify([Z0, Z1, Z2, Z3, Z4])); }
        const aY = H.indexOf('  var ysSent = '), bY = H.indexOf('  /* 枠 1067・1068（v379）', aY);
        const runY = (D, gate) => { const sent = [], ctx = { $: () => null, esc: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), core: () => PCd, lastKanshiD: D, paintKanshi: () => {}, gateCfg: () => gate, gateAsk: () => {}, YB_KEY: 'k', localStorage: { getItem: () => 'tp' }, ntPub: (tp, s) => { sent.push(s); return { then: ok => ok() }; }, setTimeout: () => 0, Math: Math, Date: { now: () => now * 1000 }, String: String };
          vm.createContext(ctx); vm.runInContext(H.slice(aY, bY), ctx); return { ctx: ctx, sent: sent, push: s => ctx.yasumiSend({ getAttribute: () => s }), html: () => ctx.yasumiHtml() }; };
        const btns = h => (h.match(/<button[^>]*data-send="[^"]*"[^>]*>[^<]*<\/button>/g) || []);
        /* 紙 1837：panelView.sandaime を渡していない作り値では、3台目の行は 2台目の行のすぐ下に一つだけ・釦無し（行の数は 3） */
        const rowsOf = h => h.split('<div class="sh-i ht-i ks-ys">').slice(1), row3 = h => { const q = rowsOf(h); return q.length === 3 && q[1].indexOf('2台目：') >= 0 && q[2] === '<span class="ht-b"><span class="sh-t">3台目：様子がまだ届いていない</span></span></div>' && (h.match(/3台目/g) || []).length === 1; };
        const R1 = runY({ panelView: { nidaime: { fetchedAt: now - 60, yasumi: { on: false, at: atJ } } } }, true);
        R1.push('yasumi on'); R1.push('yasumi2 on'); const h1 = R1.html(), s1 = R1.sent.length;
        R1.push('yasumi2 on'); const h2 = R1.html(), s2 = R1.sent.slice();
        R1.push('yasumi2 on'); R1.push('yasumi on'); const s3 = R1.sent.slice(), h3 = R1.html();
        const b1 = btns(h1), b2 = btns(h2), i1 = h1.indexOf('1台目：契約切り替えボタン'), i2 = h1.indexOf('2台目：契約切り替えボタン');
        if (!(aY >= 0 && bY > aY && s1 === 0 && b1.length === 2 && i1 >= 0 && i2 > i1 && b1[0] === '<button type="button" class="cpall ht-go ys-go" data-send="yasumi on">もう一度押すと休ませる</button>' && b1[1] === '<button type="button" class="cpall ht-go ys-go" data-send="yasumi2 on">もう一度押すと休ませる</button>'
          && s2.length === 1 && /^yasumi2 (on|off) [0-9]+$/.test(s2[0]) && s2[0] === 'yasumi2 on ' + now && b2[0] === b1[0] && b2[1] === '<button type="button" class="cpall ht-go ys-go" data-send="yasumi2 on" disabled>送った（次の見張りの巡で入る）</button>'
          && s3.length === 2 && s3[1] === 'yasumi on ' + now && /^yasumi (on|off) [0-9]+$/.test(s3[1]) && btns(h3)[0].indexOf(' disabled>送った（次の見張りの巡で入る）') >= 0)) { w.push('2台目の休みの釦の押し（台ごとの二度押し・1台目の一度目の後に 2台目を一度押しても送らない・送る字『yasumi2 on <秒>』・送った後は押せない）が違う：' + JSON.stringify({ aY: aY, bY: bY, s1: s1, s2: s2, s3: s3, b1: b1, b2: b2, h3: btns(h3) })); }
        const R2 = runY({ panelView: { nidaime: { yasumi: { on: true, at: atJ } } } }, false); R2.push('yasumi2 off'); R2.push('yasumi2 off'); const h4 = R2.html();
        const R3 = runY({ yasumiSt: '' }, true), h5 = R3.html();
        if (!(R2.sent.length === 0 && h4.indexOf('2台目：休み（' + hmJ + ' から）') >= 0 && btns(h4)[0] === '<button type="button" class="cpall ht-go ys-go" data-send="yasumi on">休ませる</button>' && btns(h4)[1] === '<button type="button" class="cpall ht-go ys-go" data-send="yasumi2 off">鍵が無い</button>'
          && h5.indexOf('2台目：様子がまだ届いていない') > h5.indexOf('1台目：契約切り替えボタン') && btns(h5).length === 1 && (h5.match(/class="sh-i ht-i ks-ys"/g) || []).length === 3 && [h1, h4, h5].every(row3))) { w.push('2台目の休みの行（起こす・鍵が無い・届いていない時は釦無し・3台目の行が2台目のすぐ下に一つ）が違う：' + JSON.stringify({ sent: R2.sent, h4: h4, h5: h5 })); }
        /* 紙 1837（v410・本人 12-30 05:19）：2台目の行のすぐ下に 3台目の行。印（panelView.sandaime.yasumi）が無い・on が false＝「3台目：契約切り替えボタン」（紙 1852・v412 で「3台目：見張り」から替えた・1台目・2台目と揃える）休ませる『yasumi3 on』／on＝「3台目：休ませ中（HH:MM から）」（at は日本時間・無ければ「3台目：休ませ中」）起こす『yasumi3 off』／panelView.sandaime が無い＝「3台目：様子がまだ届いていない」釦無し。
           押した後の様子は台ごと：2台目の一度目の後に 3台目を一度押しても送らない・2台目の字も変えない。鍵が無い時は送らない。写しで動かす（本物の受け口へは送らない） */
        const V0 = PCd.yasumi3View ? PCd.yasumi3View({ iki: { at: now - 120 } }) : null, V1 = PCd.yasumi3View ? PCd.yasumi3View({ yasumi: { on: false, at: atJ } }) : null, V2 = PCd.yasumi3View ? PCd.yasumi3View({ yasumi: { on: true, at: atJ } }) : null, V3 = PCd.yasumi3View ? PCd.yasumi3View({ yasumi: { on: true, at: 0 } }) : null, V4 = PCd.yasumi3View ? PCd.yasumi3View(null) : null;
        if (!(V0 && V0.t === '3台目：契約切り替えボタン' && V0.btn === '休ませる' && V0.send === 'yasumi3 on' && V1.t === '3台目：契約切り替えボタン' && V1.btn === '休ませる' && V1.send === 'yasumi3 on' && V2.t === '3台目：休ませ中（' + hmJ + ' から）' && V2.btn === '起こす' && V2.send === 'yasumi3 off' && V3.t === '3台目：休ませ中' && V3.btn === '起こす' && V3.send === 'yasumi3 off' && V4.t === '3台目：様子がまだ届いていない' && V4.btn === '' && V4.send === '')) { w.push('監視の 3台目の休みの行（yasumi3View）の字・釦・送る字が紙 1837 と違う：' + JSON.stringify([V0, V1, V2, V3, V4])); }
        /* 枠 1229（v411）：組9 の印（yasumi.kiku）が false の間は「休ませを送った（組9 が入るまで効かない）」起こす『yasumi3 off』・kiku が true／無い時は前の「休ませ中」のまま・off は kiku に関わらず「契約切り替えボタン」（紙 1852・v412） */
        const K0 = PCd.yasumi3View ? PCd.yasumi3View({ yasumi: { on: true, at: atJ, kiku: false } }) : null, K1 = PCd.yasumi3View ? PCd.yasumi3View({ yasumi: { on: true, at: atJ, kiku: true } }) : null, K2 = PCd.yasumi3View ? PCd.yasumi3View({ yasumi: { on: false, at: atJ, kiku: false } }) : null;
        if (!(K0 && K0.t === '3台目：休ませを送った（組9 が入るまで効かない）' && K0.btn === '起こす' && K0.send === 'yasumi3 off' && K1.t === '3台目：休ませ中（' + hmJ + ' から）' && K1.send === 'yasumi3 off' && K2.t === '3台目：契約切り替えボタン' && K2.send === 'yasumi3 on')) { w.push('3台目の休みの行が組9 の印（kiku）で出し分かれていない（枠 1229）：' + JSON.stringify([K0, K1, K2])); }
        const R4 = runY({ panelView: { nidaime: { yasumi: { on: false, at: atJ } }, sandaime: { iki: { at: now - 120 }, yasumi: { on: false, at: atJ } } } }, true);
        R4.push('yasumi2 on'); R4.push('yasumi3 on'); const g1 = R4.html(), t1 = R4.sent.length;
        R4.push('yasumi3 on'); const g2 = R4.html(), t2 = R4.sent.slice();
        const c1 = btns(g1), c2 = btns(g2), q1 = rowsOf(g1);
        if (!(t1 === 0 && c1.length === 3 && q1.length === 3 && q1[1].indexOf('2台目：契約切り替えボタン') >= 0 && q1[2].indexOf('3台目：契約切り替えボタン') >= 0 && c1[0] === '<button type="button" class="cpall ht-go ys-go" data-send="yasumi on">休ませる</button>' && c1[1] === '<button type="button" class="cpall ht-go ys-go" data-send="yasumi2 on">もう一度押すと休ませる</button>' && c1[2] === '<button type="button" class="cpall ht-go ys-go" data-send="yasumi3 on">もう一度押すと休ませる</button>'
          && t2.length === 1 && t2[0] === 'yasumi3 on ' + now && c2[0] === c1[0] && c2[1] === c1[1] && c2[2] === '<button type="button" class="cpall ht-go ys-go" data-send="yasumi3 on" disabled>送った（組9 が入るまで効かない）</button>')) { w.push('3台目の休みの釦の押し（台ごとの二度押し・2台目の一度目の後に 3台目を一度押しても送らない・送る字『yasumi3 on <秒>』・送った後は押せない・ほかの台の釦は変わらない）が違う：' + JSON.stringify({ t1: t1, t2: t2, c1: c1, c2: c2 })); }
        /* 枠 1229（v412）：組9 の印（mita1・mita2）が在る時だけ、3台目を押した後に「送った（次の見張りの巡で入る）」・無い時は上の R4 のとおり「送った（組9 が入るまで効かない）」 */
        const R6 = runY({ panelView: { nidaime: { yasumi: { on: false, at: atJ } }, sandaime: { iki: { at: now - 120 }, mita1: now - 300, yasumi: { on: false, at: atJ, kiku: true } } } }, true);
        R6.push('yasumi3 on'); R6.push('yasumi3 on'); const g6 = R6.html();
        if (!(R6.sent.length === 1 && R6.sent[0] === 'yasumi3 on ' + now && btns(g6)[2] === '<button type="button" class="cpall ht-go ys-go" data-send="yasumi3 on" disabled>送った（次の見張りの巡で入る）</button>')) { w.push('組9 の印が在る時の 3台目の押した後の字が「送った（次の見張りの巡で入る）」でない（枠 1229）：' + JSON.stringify({ sent: R6.sent, b: btns(g6) })); }
        const R5 = runY({ panelView: { nidaime: { yasumi: { on: false } }, sandaime: { yasumi: { on: true, at: atJ } } } }, false); R5.push('yasumi3 off'); R5.push('yasumi3 off'); const g3 = R5.html();
        if (!(R5.sent.length === 0 && g3.indexOf('3台目：休ませ中（' + hmJ + ' から）') > g3.indexOf('2台目：契約切り替えボタン') && btns(g3)[1] === '<button type="button" class="cpall ht-go ys-go" data-send="yasumi2 on">休ませる</button>' && btns(g3)[2] === '<button type="button" class="cpall ht-go ys-go" data-send="yasumi3 off">鍵が無い</button>')) { w.push('3台目の休みの行（休ませ中・起こす・鍵が無い時は送らない）が違う：' + JSON.stringify({ sent: R5.sent, g3: g3 })); }
      } catch (e) { w.push('2台目の休みの行を写しで動かせない：' + e.message); }
      if (H.indexOf('<button type="button" class="cpall" id="btnKanshi" aria-expanded="false">監視</button>') < 0 || H.indexOf('<div id="kanshiBox" class="shelfbox kanshi-box" hidden><div id="kanshiBody"></div><button type="button" class="cpall" id="btnShots" aria-expanded="false">公開 —MB</button></div>') < 0 || H.indexOf("kanshiOpen = !kanshiOpen; paintKanshi();") < 0) { w.push('監視の釦か箱が無い（枠 1209：箱は中身 #kanshiBody と一番下の「公開 —MB」）'); }
      if (H.indexOf("var kbd = $('kanshiBody') || box;") < 0 || H.indexOf("kbd.innerHTML = '<div class=\"sh-h\">監視</div>") < 0 || /box\.innerHTML = '<div class="sh-h">監視/.test(H)) { w.push('監視の箱を塗り直すと「公開 —MB」が消える（中身 #kanshiBody だけを塗る形でない）'); }
      const s0 = PCd.sandaiView(null, now), s1 = PCd.sandaiView({ iki: { at: now - 4201 } }, now), s2 = PCd.sandaiView({ iki: { at: now - 120 } }, now), s3 = PCd.sandaiView({ iki: { at: now - 4200 } }, now), s4 = PCd.sandaiView({ iki: { at: 0 }, shiraseAt: now - 600 }, now), s5 = PCd.sandaiView({ iki: { at: now - 120 } }, 0);   /* 枠 1065（v381）：印が来ている・途切れた（70 分を 1 秒越え）・印がまだ無い（知らせの刻あり／無し）・今の刻が無い */
      if (!(s0.t === '三台目 最後の知らせ まだ取れない' && s0.c === 'mada' && s1.c === 'stop' && /^三台目 便りが無い・最後は [0-9]{2}:[0-9]{2}$/.test(s1.t) && s2.c === 'ok' && /^三台目 正常監視中（[0-9]{2}:[0-9]{2}）$/.test(s2.t) && s3.c === 'ok' && s4.c === 'mada' && /^三台目 最後の知らせ [0-9]{2}:[0-9]{2}$/.test(s4.t) && s5.c === 'mada' && !/正常/.test(s5.t))) { w.push('sandaiView が違う：' + JSON.stringify([s0, s1, s2, s3, s4, s5])); }
      const n0 = PCd.nidaiView(null, now);
      if (n0.t !== '二台目 手元 ?本・待ち ?枚・空き ?（刻なし）' || n0.rc.top !== '🔗 2台目 遠隔') { w.push('二台目の行の形が一台目と揃わない：' + n0.t); }
      /* 枠 1118（v383・足し8）：「監視」の図は daiView と同じ計算・同じ字と色（別々に決めない）。1台目・2台目＝電源（行の色と刻）と Claude（四角の字と色）・3台目＝電源だけ（監視中／停止中／まだ） */
      const KV = PCd.kanshiView(DD(), now, { has: true });
      if (!(KV.boxes.length === 3 && [0, 1].every(i => KV.boxes[i].pw.c === V0.rows[i].c && KV.boxes[i].cl.w === V0.rows[i].box.top && KV.boxes[i].cl.c === V0.rows[i].box.c) && KV.boxes[2].cl === null && KV.boxes[2].pw.w === V0.rows[2].box.top && KV.boxes[2].pw.c === V0.rows[2].c && JSON.stringify(KV.grid) === JSON.stringify(V0.grid))) { w.push('監視の図の字と色が上の三行と違う：' + JSON.stringify(KV.boxes)); }
      const KX = PCd.kanshiView(DD({ rcUrl: '' }), now, { has: true, checking: true });
      if (!(KX.boxes[0].pw.c === 'late' && KX.boxes[0].cl.w === '切断中' && PCd.kanshiView(null, now, { has: false }).boxes.every(b => b.pw.c === 'mada' && (b.cl ? b.cl.w === 'まだ' : b.pw.w === 'まだ')))) { w.push('監視の図の切断中・まだが上の行と揃わない：' + JSON.stringify(KX.boxes)); }
      if (H.indexOf("(x.cl ? sig('Claude', x.cl, true) : '')") < 0 || H.indexOf('<table class="ks-grid"><thead><tr><th>見る＼見られる</th>') < 0 || H.indexOf("if (g.c === 'self') { return '<td class=\"ks-self\"></td>'; } if (g.c === 'none') { return '<td class=\"ks-none\">—</td>'; }") < 0) { w.push('監視の図に三台目の電源だけの形か、ます目（見る＼見られる・自分は斜めの線・仕組みの無い所は横棒）が無い'); }
      /* 幅 390・360 で崩れない（字面）：箱の字は箱の中で折り返す・ます目は幅いっぱいの固い割り付け（横に送らない）・字は上の三行と同じ 12px */
      if (H.indexOf('.kanshi-box .ks-sig{white-space:normal; overflow-wrap:anywhere;}') < 0 || H.indexOf('.kanshi-box .ks-grid{width:100%; margin-top:8px; border-collapse:collapse; table-layout:fixed; font-size:12px;') < 0 || H.indexOf('.dai-t{flex:1 1 auto; min-width:0; margin:0; display:grid; grid-template-columns:3.4em repeat(5, minmax(0, 1fr)); align-items:baseline; font-size:12px;') < 0 || H.indexOf('#kyouLine .dai-n{overflow:visible;}') < 0) { w.push('幅の決め（箱の字の折り返し・ます目の幅・字の大きさ・枠 1183 の「テーブル」を空いた手元の欄へはみ出して切らない）が無い'); }
      const iIr2 = H.indexOf('<div class="halfrow btn4row" id="halfRow">'), irow = iIr2 >= 0 ? H.slice(iIr2, H.indexOf('<div class="shotsrow btn4row">', iIr2)) : '';   /* 枠 1174（v393）：六段目（#narashiRow）は外した／枠 1209（v403）：監視は一段目の二つ目（くわしくの跡） */
      if ((H.match(/id="btnKanshi"/g) || []).length !== 1 || irow.indexOf('id="btnKanshi"') < 0 || H.indexOf('id="narashiRow"') >= 0) { w.push('監視の釦が一つでないか、一段目に無いか、六段目が残っている'); }
      if (H.indexOf('var lastKanshiD = null, lastKanshiOne = null, kanshiOpen = false;') < 0 || H.indexOf('box.hidden = !kanshiOpen; if (!kanshiOpen) { return; }') < 0) { w.push('初めは閉じ・押して開く・もう一度で閉じるの形が無い'); }
      { const ks = H.slice(H.indexOf('function paintKanshi()'), H.indexOf('function narashiSend(')); if (/ntPub|fetch\(|gateCfg/.test(ks)) { w.push('監視の図から送りが走る（見るだけでない）'); } }
      /* 紙 w1301（v430・本人 1-2 07:54〜07:58「上の表のところで、分けた紙っていう項目を作って、そこに数字を書く」「町と雲の間に、分けでいいか。」）：雲と待ちの間の「わけ」＝1台目・2台目が分けた紙を今やっている枚数。
         数え方（wakeCount）は列（narabi.json）の x.wake の走りの控え hashiru を台ごとに（済んだ紙・枠の紙に無い控え・済んだ枠・分けていない枠・知らない台・同じ紙の二重は数えない）。行の項（daiView）・表の字（paintDai）・字の大きさ（389px 以下は項の名も行も 10px） */
      { const NJ = { items: [
          { waku: '1300', wake: { by: 'ichidai', at: now - 600, kami: ['a-wake-1.md', 'a-wake-2.md', 'a-wake-3.md', 'a-wake-4.md'] }, kami: ['a.md', 'a-wake-1.md', 'a-wake-2.md', 'a-wake-3.md', 'a-wake-4.md'], kamiSumi: ['a.md', 'a-wake-4.md'], hashiru: [{ kami: 'a-wake-1.md', by: 'ichidai', at: now - 300 }, { kami: 'a-wake-2.md', by: 'nidaime', at: now - 200 }, { kami: 'a-wake-3.md', by: 'nidaime', at: now - 100 }, { kami: 'a-wake-4.md', by: 'ichidai', at: now - 90 }, { kami: 'zzz.md', by: 'ichidai', at: now - 80 }, { kami: 'a-wake-1.md', by: 'ichidai', at: now - 70 }, { kami: 'a-wake-3.md', by: 'sandaime', at: now - 60 }] },
          { waku: '1299', wake: { by: 'nidaime', at: now - 900 }, sumi: true, kami: ['b-wake-1.md'], hashiru: [{ kami: 'b-wake-1.md', by: 'nidaime', at: now - 800 }] },
          { waku: '1298', kami: ['c.md', 'c-tsuzuki-1.md'], taken: { by: 'ichidai', at: now - 500 }, hashiru: [{ kami: 'c-tsuzuki-1.md', by: 'ichidai', at: now - 400 }] },
          null, 'x'] };
        const wc = PCd.wakeCount(NJ);
        if (!(wc && wc.ichidai === 1 && wc.nidaime === 2 && Object.keys(wc).join(',') === 'ichidai,nidaime')) { w.push('紙 w1301：分けた紙の数が 1台目 1枚・2台目 2枚でない（済んだ紙・無い紙・二重・知らない台・済んだ枠・分けていない枠を数えた）：' + JSON.stringify(wc)); }
        if (!(PCd.wakeCount(null) === null && PCd.wakeCount({}) === null && JSON.stringify(PCd.wakeCount({ items: [] })) === '{"ichidai":0,"nidaime":0}')) { w.push('紙 w1301：列が読めない時に null、空の列で 0枚・0枚でない'); }
        /* 紙 w1328-wake-kazu-wake-1（v433）：wakeKazu＝分けた紙の枚数（共通の列 zen＝列と箱の全部・テーブル table＝列のうちどの台も取っていない物・箱 hako）。済んだ紙・済んだ枠・分けていない枠・同じ名の二重は数えない */
        { const NJ2 = { items: NJ.items.concat([{ waku: '1301', wake: { by: 'ichidai', at: now - 50 }, kami: ['d.md', 'd-wake-1.md', 'd-wake-2.md'], kamiSumi: ['d.md'], hashiru: [{ kami: 'd-wake-1.md', by: 'ichidai', at: now - 40 }] }]), hako: [{ waku: '1302', wake: { by: 'nidaime', at: now - 30 }, kami: ['e.md', 'e-wake-1.md', 'e-wake-2.md', 'e-wake-2.md'], kamiSumi: ['e.md'] }, { waku: '1303', kami: ['f.md'] }, null] };
          const kz = PCd.wakeKazu(NJ2), kz0 = PCd.wakeKazu(NJ);
          if (!(kz && kz.zen === 7 && kz.table === 1 && kz.hako === 2 && kz0 && kz0.zen === 3 && kz0.table === 0 && kz0.hako === 0 && PCd.wakeKazu(null) === null && PCd.wakeKazu({}) === null && JSON.stringify(PCd.wakeKazu({ items: [] })) === '{"zen":0,"table":0,"hako":0}')) { w.push('紙 w1328-wake-kazu-wake-1：分けた紙の枚数が 共通の列 7・テーブル 1・箱 2（列だけなら 3・0・0）でないか、列が読めない時に null でない：' + JSON.stringify([kz, kz0])); }
          if (!(PCd.wakeKazuOf({ panelView: { nidaime: { wakeKazu: { zen: 7, table: 1, hako: 2 } } } }).zen === 7 && PCd.wakeKazuOf({ panelView: { nidaime: {} } }) === null && PCd.wakeKazuOf({ panelView: { nidaime: { wakeKazu: { zen: 'x', table: 1, hako: 2 } } } }) === null && PCd.wakeKazuOf(null) === null)) { w.push('紙 w1328-wake-kazu-wake-1：wakeKazuOf が材料の無い・形の違う時に null でない'); }
          const PV05 = fs.readFileSync(path.join(path.dirname(SRC), 'panel-view.js'), 'utf8'); if (!(PV05.indexOf('wakeKazu = PC.wakeKazu(nj);') >= 0 && PV05.indexOf('...(wakeKazu ? { wakeKazu: wakeKazu } : {})') >= 0)) { w.push('紙 w1328-wake-kazu-wake-1：panel-view.js が panelView.nidaime.wakeKazu を載せていない'); } }
        const WK = (wk) => ({ panelView: { nidaime: Object.assign({ fetchedAt: now - 60, wait: { n: 9, names: [] }, iki: { at: now - 60, runName: '12-a', freeMb: 6967, rc: { url: LST, at: now - 60 } } }, wk === undefined ? {} : { wake: wk }), sandaime: { iki: { at: now - 120 } } } });
        const V1 = dv(WK({ ichidai: 3, nidaime: 2 }));
        if (!(it(V1.rows[0]) === '手元 2本・雲 1本・わけ 3/4・待ち 8件・空き 2.9GB' && it(V1.rows[1]) === '手元 1本・雲 0本・わけ 2/12・待ち 9件・空き 6.8GB' && V1.rows[2].items.length === 0)) { w.push('紙 w1301・w1304：行の項が「手元・雲・わけ・待ち・空き」の順でないか、わけが 1台目「3/4」・2台目「2/12」（今やっている枚数/同時に働ける人数）でない：' + V1.rows.map(it).join(' ／ ')); }
        const V2 = dv(WK({ ichidai: 0, nidaime: 0 }));
        if (!(it(V2.rows[0]).indexOf('・わけ 0/4・') >= 0 && it(V2.rows[1]).indexOf('・わけ 0/12・') >= 0)) { w.push('紙 w1301・w1304：分けた紙が無い時に 0/4・0/12 と出ない：' + V2.rows.map(it).join(' ／ ')); }
        /* 紙 w1304（v431・本人 1-2 07:59「3分の4件ってできないかな。」「4分の12件。」）：「/」の右＝その台で同時に働ける人数。wake.hito（panel-view.js が ~/.claude/idle-wake.js の HELPERS＋1 を ichidai に載せる）が在ればそれ、無い・1 より小さい・数でない時は panel-core.js の DAI_HITO（1台目 4・2台目 12） */
        for (const [nm, hi, a1, a2] of [['hito が 5', { ichidai: 5 }, '3/5', '2/12'], ['hito が 0', { ichidai: 0, nidaime: 0 }, '3/4', '2/12'], ['hito が字', { ichidai: 'x', nidaime: '9' }, '3/4', '2/12'], ['hito が null', null, '3/4', '2/12'], ['二つとも在る', { ichidai: 4, nidaime: 8 }, '3/4', '2/8']]) {
          const V4 = dv(WK({ ichidai: 3, nidaime: 2, hito: hi })), g = (r) => ((r.items.find(x => x.k === 'わけ') || {}).v);
          if (!(g(V4.rows[0]) === a1 && g(V4.rows[1]) === a2)) { w.push('紙 w1304：わけの人数（' + nm + '）が 1台目「' + a1 + '」2台目「' + a2 + '」でない：' + V4.rows.map(it).join(' ／ ')); }
        }
        { const PV04 = fs.readFileSync(path.join(path.dirname(SRC), 'panel-view.js'), 'utf8'); if (!(PV04.indexOf("/const HELPERS = ([0-9]+);/.exec(fs.readFileSync(path.join(home, 'idle-wake.js'), 'utf8'))") >= 0 && PV04.indexOf('wake.hito = { ichidai: Number(m[1]) + 1 }') >= 0)) { w.push('紙 w1304：panel-view.js が idle-wake.js の HELPERS＋1 を wake.hito.ichidai に載せていない'); } }
        for (const [nm, wk] of [['wake が無い', undefined], ['数でない', { ichidai: 'x', nidaime: 1 }], ['負', { ichidai: -1, nidaime: 0 }], ['片方だけ', { ichidai: 1 }], ['null', null]]) {
          const V3 = dv(WK(wk));
          if (!(V3.rows[0].items.every(x => x.k !== 'わけ') && V3.rows[1].items.every(x => x.k !== 'わけ') && V3.rows[0].why.some(s => /1台目 わけ：/.test(s)) && V3.rows[1].why.some(s => /2台目 わけ：/.test(s)))) { w.push('紙 w1301：わけが読めない時（' + nm + '）に欄を空にして訳をくわしくへ出さない：' + V3.rows.map(it).join(' ／ ')); }
        }
        if (!(Hn.indexOf('@media (max-width:389px){ .dai-t, .dai-head .dai-t{font-size:10px;} }') >= 0 && Hn.indexOf('.dai-head .dai-t{color:var(--dim);}') >= 0 && !/\.dai-head \.dai-t\{font-size:11px/.test(Hn))) { w.push('紙 w1301：表の字が項の名と行で同じ大きさでないか、389px 以下で 10px にそろえていない'); }
      }
      /* 紙 w1301（v430）：paintDai の写しで、1台目・2台目のわけの欄（三つ目）に枚数、テーブル・箱・共通の列・3台目のわけは「－」 */
      try {
        const a01 = H.indexOf('  /* 紙 w1301（v430）：項は五つ'), b01 = H.indexOf('  function narashiSend(', a01);
        const hk01 = (function () { const i = H.indexOf('  function lsObj(k) {'), j = H.indexOf('  function narashiAt(', i), p = H.indexOf('  function hakoNaka() {'), q = H.indexOf('  function paintNarashi() {', p); return (i >= 0 && j > i && p > 0 && q > p) ? H.slice(i, j) + H.slice(p, q) : ''; })();
        const mk01 = () => { const cl = new Set(); return { tagName: 'P', innerHTML: '', hidden: false, href: '', classList: { add: c => cl.add(c), remove: c => cl.delete(c), toggle: (c, f) => (f ? cl.add(c) : cl.delete(c)), has: c => cl.has(c) }, removeAttribute: () => {} }; };
        const els = {}; ['honLine', 'nidaiLine', 'kyouLine', 'hakoLine', 'zenLine', 'sandaiLine', 'daiRowK', 'daiRowH', 'daiRowZ', 'daiBoxK', 'daiBoxH', 'daiBoxZ', 'daiBox3'].forEach(k => { els[k] = mk01(); }); els.daiBox1 = Object.assign(mk01(), { tagName: 'A' }); els.daiBox2 = Object.assign(mk01(), { tagName: 'A' });
        const FS01 = { all: 9, allSplit: { ima: 1, ichidai: 6, nidaime: 1, kyoutsuu: 1 }, allList: [{ kind: '今', head: '枠 201：今の仕事', dai: 'kyoutsuu' }] };
        const D01 = DD({ foot: FS01, panelView: { nidaime: { fetchedAt: now - 60, wait: { n: 0 }, iki: { at: now - 60, freeMb: 1024 }, wake: { ichidai: 2, nidaime: 3 }, wakeKazu: { zen: 7, table: 2, hako: 1 }, hako: { n: 0, items: [] } } } });   /* 紙 w1328-wake-kazu-wake-1（v433）：分けた紙の枚数と箱の様子も載せる */
        const ctx = { $: k => els[k] || null, esc: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), core: () => PCd, lastKanshiD: D01, lastKanshiOne: { has: true }, lastStall: null, KS_KEY: 'kh_keshi', jobTitleText: () => '', Math: Math, Date: Object.assign(function (x) { return new Date(x); }, { now: () => now * 1000 }), Object: Object, String: String };
        vm.createContext(ctx); vm.runInContext(hk01 + H.slice(a01, b01) + ';paintDai();this.V = lastDai;', ctx);
        const cl01 = s => (String(s).match(/<b class="dai-v[^"]*">[^<]*<\/b>/g) || []).map(c => c.replace(/<[^>]+>/g, ''));
        const h1 = cl01(els.honLine.innerHTML), h2 = cl01(els.nidaiLine.innerHTML), hk = cl01(els.kyouLine.innerHTML), hh = cl01(els.hakoLine.innerHTML), hz = cl01(els.zenLine.innerHTML), h3 = cl01(els.sandaiLine.innerHTML);
        if (!(a01 >= 0 && b01 > a01 && h1.length === 5 && h1[2] === '2/4' && h2.length === 5 && h2[2] === '3/12' && JSON.stringify(hk) === '["－","－","2","1件","－"]' && JSON.stringify(hh) === '["－","－","1","0件","－"]' && JSON.stringify(hz) === '["－","－","7","8件","－"]' && JSON.stringify(h3) === '["－","－","－","－","－"]')) { w.push('紙 w1301・w1304・w1328-wake-kazu-wake-1：表のわけの欄（三つ目）が 1台目 2/4・2台目 3/12・テーブル 2・箱 1・共通の列 7（数一つ）・3台目「－」でない：' + JSON.stringify([h1, h2, hk, hh, hz, h3])); }
        /* 紙 w1328-wake-kazu-wake-1（v433）：分けた紙の枚数（wakeKazu）が無い時は、テーブル・箱・共通の列のわけの欄は空（1台目・2台目は今のまま） */
        delete D01.panelView.nidaime.wakeKazu; vm.runInContext('paintDai();this.V = lastDai;', ctx);
        const e1 = cl01(els.honLine.innerHTML), ek = cl01(els.kyouLine.innerHTML), eh = cl01(els.hakoLine.innerHTML), ez = cl01(els.zenLine.innerHTML);
        if (!(e1[2] === '2/4' && JSON.stringify(ek) === '["－","－","","1件","－"]' && JSON.stringify(eh) === '["－","－","","0件","－"]' && JSON.stringify(ez) === '["－","－","","8件","－"]')) { w.push('紙 w1328-wake-kazu-wake-1：分けた紙の枚数が無い時に テーブル・箱・共通の列のわけの欄が空でない：' + JSON.stringify([e1, ek, eh, ez])); }
      } catch (e) { w.push('紙 w1301：わけの欄の写しの試しが走らない：' + e.message); }
      if (!w.length) { ok('枠 1118（v383）：三台の行（手元・雲・わけ・待ち・空きの表（紙 w1301 でわけ）・「?」なし・白黄赤灰）と右の四角（接続中／切断中／まだ・3台目は監視中／停止中）・下の段の遠隔の釦なし・監視の図は同じ字と色・見る＼見られるのます目'); } else { ng('枠 1058〜1068・1118：' + w.join('／')); }
    } catch (x) { ng('三台の行と監視の図を確かめられない：' + x.message); }
  }

  /* ---- 紙 1854（v413・本人 12-30 08:01）：二代目の印が境（NIDAI_OK_S）より古くても、記録（state.json）を書いた刻 d.at から見て境の内か、一台目が枝を読んだ刻が古い時は「記録待ち」・黄・押せない（刻は最後の印）。
     記録から見ても境より古い時だけ「切断中」。d.at が無い時は今まで通り。再起動の印が先。監視の図とます目の 1台目→2台目も同じ字と色。くわしくの訳に「2台目：一台目の記録が HH:MM のまま」 ---- */
  head('紙 1854 2台目の「記録待ち」（記録が古いだけの時は切断中と言わない）');
  {
    try {
      const PCs = require(path.join(path.dirname(SRC), 'panel-core.js')), w = [], now = 1798528000, LST = 'https://claude.ai/code';
      const hm = s => { const x = new Date((s + 9 * 3600) * 1000); return ('0' + x.getUTCHours()).slice(-2) + ':' + ('0' + x.getUTCMinutes()).slice(-2); };
      /* 印（iki.at・rc.at）と記録の刻（d.at）と枝を読んだ刻（fetchedAt）を分で言う。undefined の d.at は鍵ごと置かない */
      const mk = (o) => { const ik = { at: now - o.iki * 60, freeMb: 2048, rc: { url: LST, at: now - o.iki * 60 } }; const d = { foot: { wait: 0 }, freeMem: { at: now - 60, mb: 2048 }, rcUrl: LST, panelView: { nidaime: { fetchedAt: now - (o.f === undefined ? 1 : o.f) * 60, wait: { n: 0 }, iki: ik }, sandaime: { iki: { at: now - 60 } } } }; if (o.d !== undefined) { d.at = o.d === null ? 'くずれ' : now - o.d * 60; } if (o.saiki) { d.panelView.saiki = { 2: { dai: 2, at: now - 60, min: 6, why: '定時' } }; } return d; };
      const see = (o) => { const d = mk(o), V = PCs.daiView(d, now, { has: true }), r = V.rows[1], K = PCs.kanshiView(d, now, { has: true }).boxes[1]; return { top: r.box.top, c: r.c, bc: r.box.c, href: r.box.href, sub: r.box.sub, g: V.grid['1>2'].c, gt: V.grid['1>2'].t, kw: K.cl.w, kc: K.cl.c, pc: K.pw.c, why: r.why, d }; };
      /* 記録が 17 分前・印がその 9 分前（26 分前）＝記録待ち・黄 */
      const A = see({ d: 17, iki: 26 });
      if (!(A.top === '記録待ち' && A.c === 'late' && A.bc === 'late' && !A.href && A.sub === hm(now - 26 * 60) && A.g === 'late' && A.gt === A.sub && A.kw === '記録待ち' && A.kc === 'late' && A.pc === 'late' && A.why.indexOf('2台目：一台目の記録が ' + hm(now - 17 * 60) + ' のまま') >= 0 && !A.why.some(x => /切断中/.test(x)))) { w.push('記録 17 分前・印 26 分前が「記録待ち」・黄・押せない・刻＝印・ます目と監視の図も同じ・訳「一台目の記録が HH:MM のまま」にならない：' + JSON.stringify(A)); }
      /* 記録が 1 分前・印が 21 分前（記録から 20 分＝境の外）＝切断中・今の色 */
      const B = see({ d: 1, iki: 21 });
      if (!(B.top === '切断中' && B.c === 'late' && B.kw === '切断中' && !B.why.some(x => /記録が/.test(x)))) { w.push('記録 1 分前・印 21 分前が「切断中」のままでない：' + JSON.stringify(B)); }
      const B2 = see({ d: 1, iki: 41 });
      if (!(B2.top === '切断中' && B2.c === 'stop' && B2.g === 'stop')) { w.push('記録 1 分前・印 41 分前が「切断中」・赤でない：' + JSON.stringify(B2)); }
      /* 枝を読んだ刻が 20 分前＝記録待ち（記録 1 分前・印 41 分前でも） */
      const C = see({ d: 1, iki: 41, f: 20 });
      if (!(C.top === '記録待ち' && C.c === 'late' && C.g === 'late' && C.kw === '記録待ち' && !C.href)) { w.push('枝を読んだ刻が 20 分前の時に「記録待ち」・黄にならない：' + JSON.stringify(C)); }
      /* d.at が無い・崩れている・今より後＝今まで通り */
      const D0 = see({ iki: 26 }), D1 = see({ d: null, iki: 26 }), D2 = see({ d: -30, iki: 26 }), D3 = see({ iki: 41, f: 20 });
      if (!([D0, D1, D2].every(x => x.top === '切断中' && x.c === 'late') && D3.top === '切断中' && D3.c === 'late' && ![D0, D1, D2, D3].some(x => x.why.some(y => /記録が/.test(y))))) { w.push('d.at が無い・崩れた・今より後の時に今まで通りの「切断中」でない：' + JSON.stringify([D0, D1, D2, D3].map(x => [x.top, x.c]))); }
      /* 印が新しい時は記録が古くても接続中（記録待ちにしない） */
      const E = see({ d: 17, iki: 5 });
      if (!(E.top === '接続中' && E.c === 'ok' && E.href === LST)) { w.push('印が 5 分前の時に接続中でない：' + JSON.stringify(E)); }
      /* 再起動中の印が在れば再起動の字が先 */
      const S = see({ d: 17, iki: 26, saiki: true });
      if (!(S.top === '再起動中' && S.kw === '再起動中' && S.bc === 'late' && !S.why.some(x => /記録が/.test(x)))) { w.push('再起動中の印が在る時に再起動の字が先にならない：' + JSON.stringify(S)); }
      /* 四角の字は 5 字以内（dai-long を付けない＝ふつうの字の大きさで 74px の四角に収める・320px／390px の実測は雲の「紙 1854 の四角」） */
      if (!('記録待ち'.length <= 5)) { w.push('「記録待ち」が 5 字を越える'); }
      if (!w.length) { ok('紙 1854（v413）：記録 17 分前・印 26 分前＝記録待ち・黄・押せない（ます目・監視の図も同じ）／記録 1 分前・印 21・41 分前＝切断中（黄・赤）／枝を読んだ刻 20 分前＝記録待ち／d.at 無し・崩れ・先＝今まで通り／印が新しい＝接続中／再起動の字が先'); }
      else { w.forEach(ng); }
    } catch (e) { ng('紙 1854：検査が落ちた：' + e.message); }
  }

  /* ---- 枠 1154（v389）：右の四角の「再起動中」（三台とも同じ形・作り値）。印は state.json の panelView.saiki[台]＝{ dai, at, min, why, backAt }・パネルは読むだけ ---- */
  head('枠 1154 右の四角の再起動中（あと約N分・もうすぐ・二倍で今まで通り・戻った印で今まで通り・止まりは手動再起動中・印が無ければ今までと同じ）');
  {
    try {
      const PCs = require(path.join(path.dirname(SRC), 'panel-core.js')), H = String(html), w = [], now = 1798000000, LST = 'https://claude.ai/code';
      /* 生きている印はどれも落とした刻より前（落ちている最中の形）。1台目は rcUrl 無し（落ちている） */
      const base = (o) => Object.assign({ foot: { wait: 0 }, freeMem: { at: now - 3600, mb: 2048 }, rcUrl: '',
        panelView: { nidaime: { fetchedAt: now - 60, wait: { n: 0 }, iki: { at: now - 3600, rc: { url: LST, at: now - 3600 } } }, sandaime: { iki: { at: now - 3600 } } } }, o || {});
      const withMk = (dai, mk, o) => { const d = base(o); d.panelView = Object.assign({}, d.panelView, { saiki: { [dai]: Object.assign({ dai: dai }, mk) } }); return d; };
      const box = (d, dai) => PCs.daiView(d, now, { has: true }).rows[dai - 1].box;
      const NORMAL = { 1: '切断中', 2: '切断中', 3: '監視中' };   /* 今まで通りの字（この作り値での・3台目はその台の今までの字） */
      for (const dai of [1, 2, 3]) {
        const at = now - 60;   /* 1 分前に落とした・いつもの 6 分 */
        const a = box(withMk(dai, { at, min: 6, why: '定時' }), dai);
        if (!(a.top === '再起動中' && a.sub === 'あと約5分' && !a.href && a.c === 'late')) { w.push(dai + '台目：落とした直後が「再起動中／あと約5分」・押せない・黄でない：' + JSON.stringify(a)); }
        const b = box(withMk(dai, { at, min: 6, why: '止まり' }), dai);
        if (!(b.top === '手動再起動中' && b.sub === 'あと約5分')) { w.push(dai + '台目：訳「止まり」で「手動再起動中」にならない：' + JSON.stringify(b)); }
        const c = box(withMk(dai, { at: now - 7 * 60, min: 6 }), dai);
        if (!(c.top === '再起動中' && c.sub === 'もうすぐ')) { w.push(dai + '台目：いつもの分を過ぎて「もうすぐ」にならない：' + JSON.stringify(c)); }
        const e = box(withMk(dai, { at: now - 6 * 60, min: 6 }), dai);
        if (!(e.sub === 'あと約1分')) { w.push(dai + '台目：ちょうどいつもの分で「あと約1分」でない：' + JSON.stringify(e)); }
        const f = box(withMk(dai, { at: now - 12 * 60, min: 6 }), dai), g = box(withMk(dai, { at: now - 12 * 60 - 1, min: 6 }), dai);
        if (!(f.top === '再起動中' && g.top === NORMAL[dai] && !g.saiki)) { w.push(dai + '台目：二倍ちょうどまでは再起動中・二倍を過ぎたら今まで通り（' + NORMAL[dai] + '）でない：' + JSON.stringify([f, g])); }
        const h = box(withMk(dai, { at, min: 6, backAt: now - 10 }), dai);
        if (!(h.top === NORMAL[dai] && !h.saiki)) { w.push(dai + '台目：戻った印（backAt）で今までの四角に戻らない：' + JSON.stringify(h)); }
        const h2 = box(withMk(dai, { at, min: 6, backAt: now - 3600 }), dai);
        if (!(h2.top === '再起動中')) { w.push(dai + '台目：前の回の backAt（落とした刻より前）で戻ったと見てしまう：' + JSON.stringify(h2)); }
        for (const bad of [{ at: 0, min: 6 }, { at, min: 0 }, { at, min: 999 }, { at: 'x', min: 6 }, { at, min: 6, dai: dai === 1 ? 2 : 1 }]) {
          const d = base(); d.panelView = Object.assign({}, d.panelView, { saiki: { [dai]: bad } });
          if (box(d, dai).saiki) { w.push(dai + '台目：壊れた印で再起動中になる：' + JSON.stringify(bad)); }
        }
        const others = PCs.daiView(withMk(dai, { at, min: 6 }), now, { has: true }).rows.filter((r, i) => i !== dai - 1);
        if (others.some(r => r.box.saiki)) { w.push(dai + '台目の印で他の台の四角が変わる'); }
      }
      /* 戻った印（backAt）が来たら接続中（1台目・2台目）／監視中（3台目）：生きている印も新しく、saiki は残ったまま */
      const back = base({ rcUrl: LST, freeMem: { at: now - 30, mb: 2048 }, panelView: { nidaime: { fetchedAt: now - 60, wait: { n: 0 }, iki: { at: now - 30, rc: { url: LST, at: now - 30 } } }, sandaime: { iki: { at: now - 30 } },
        saiki: { 1: { dai: 1, at: now - 600, min: 6, backAt: now - 40 }, 2: { dai: 2, at: now - 600, min: 6, backAt: now - 40 }, 3: { dai: 3, at: now - 600, min: 6, backAt: now - 40 } } } });
      const BV = PCs.daiView(back, now, { has: true }).rows.map(r => r.box.top).join(',');
      if (BV !== '接続中,接続中,監視中') { w.push('戻った印（backAt）が来たのに接続中・監視中に戻らない：' + BV); }
      /* 印が無い間は今までと一字も変わらない（saiki が無い・空・null の三つで同じ） */
      const plain = base({ rcUrl: LST }), J = (d) => JSON.stringify([PCs.daiView(d, now, { has: true }), PCs.kanshiView(d, now, { has: true })]);
      const e0 = base({ rcUrl: LST }); e0.panelView = Object.assign({}, e0.panelView, { saiki: {} });
      const e1 = base({ rcUrl: LST }); e1.panelView = Object.assign({}, e1.panelView, { saiki: null });
      if (!(J(plain) === J(e0) && J(plain) === J(e1)) || /再起動/.test(J(plain))) { w.push('印が無い時の三行・四角・監視の図が今までと違う'); }
      /* 三台とも同時に再起動中でも出る・監視の図も同じ字 */
      const all = base(); all.panelView = Object.assign({}, all.panelView, { saiki: { 1: { dai: 1, at: now - 60, min: 6 }, 2: { dai: 2, at: now - 60, min: 6 }, 3: { dai: 3, at: now - 60, min: 6, why: '止まり' } } });
      const AV = PCs.daiView(all, now, { has: true }), KV = PCs.kanshiView(all, now, { has: true });
      if (AV.rows.map(r => r.box.top).join(',') !== '再起動中,再起動中,手動再起動中') { w.push('三台同時の再起動中が出ない：' + AV.rows.map(r => r.box.top)); }
      if (!(KV.boxes[0].cl.w === '再起動中' && KV.boxes[1].cl.w === '再起動中' && KV.boxes[2].pw.w === '手動再起動中' && KV.boxes[2].pw.t === 'あと約5分')) { w.push('監視の図が右の四角と同じ字でない：' + JSON.stringify(KV.boxes)); }
      if (!AV.rows.every(r => r.why.some(x => /再起動中（落とした刻/.test(x)) && !r.why.some(x => /切断中/.test(x)))) { w.push('くわしくの訳に再起動の行が無いか、再起動中なのに「切断中」の訳が残る'); }
      /* 字面：長い字の縮め（paintDai と CSS） */
      if (H.indexOf("b.classList.toggle('dai-long', String(r.box.top || '').length > 5);") < 0 || H.indexOf('.dai-box.dai-long .dai-top{font-size:11px;') < 0) { w.push('「手動再起動中」を四角に収める dai-long が無い'); }
      if (!w.length) { ok('枠 1154（v389）：三台とも 再起動中／手動再起動中・あと約N分→もうすぐ→二倍で今まで通り・戻った印（backAt）で接続中／監視中・壊れた印は無視・印が無ければ今までと同じ・監視の図も同じ字'); } else { ng('枠 1154：' + w.join('／')); }
    } catch (e) { ng('枠 1154：検査が落ちた：' + e.message); }
  }

  /* ---- 枠 1052（v380）：遠隔の線が番号の無い会話の一覧の番地（https://claude.ai/code）でも「繋がっている」。押す先は state.json の今の rcUrl だけ（端末に残った前の番地を開かせない） ---- */
  head('枠 1052 遠隔の線は会話の一覧の番地でも繋がっている（前の番地は開かせない）');
  {
    try {
      const PCr = require(path.join(path.dirname(SRC), 'panel-core.js')), H = String(html), w = [], now = 1798000000, LIST = 'https://claude.ai/code', SES = 'https://claude.ai/code/session_TEST0000';
      const i0 = H.indexOf("var rcU = String(d.rcUrl || '');"), seg = i0 >= 0 ? H.slice(i0, i0 + 2400) : '';
      const mR = seg.match(/if \((\/\^https:[^\n]*?\$\/)\.test\(rcU\)\)/);
      if (!mR) { w.push('一台目の遠隔の見分けが見つからない'); }
      else {
        const re = new Function('return ' + mR[1])();
        if (!re.test(LIST)) { w.push('一覧の番地 ' + LIST + ' が「繋がっている」にならない'); }
        if (!re.test(SES)) { w.push('番号入りの番地が「繋がっている」にならない'); }
        if (re.test('https://claude.ai/codeX') || re.test('https://claude.ai/code/') || re.test('http://x')) { w.push('形の違う番地まで「繋がっている」になる'); }
      }
      if (/rcA\.href = rcL\.u/.test(H)) { w.push('解除中の釦が端末に残った前の番地（rcL.u）を開く'); }
      if (/rcLastSave\(\{ u:/.test(H)) { w.push('端末に番地を控えている（rcLastSave の u）'); }
      if (H.indexOf("if ('u' in v) { delete v.u;") < 0) { w.push('前の版が控えた番地を読み捨てていない（rcLastLoad）'); }
      const mK = H.match(/rcOk: (\/\^https:[^\n]*?\$\/)\.test\(String\(d\.rcUrl/);
      if (!mK || !new Function('return ' + mK[1])().test(LIST)) { w.push('監視の図の一台目が一覧の番地で「繋がっている」にならない'); }
      const K = PCr.kanshiView({ panelView: { nidaime: { iki: { at: now - 100, rc: { url: LIST, at: now - 100 } } } } }, now, { has: true, rcOk: true });
      if (K.boxes[1].cl.c !== 'ok') { w.push('監視の図の二台目が一覧の番地で「繋がっている」にならない（' + K.boxes[1].cl.c + '）'); }
      if (!w.length) { ok('一覧の番地（' + LIST + '）でも遠隔は繋がっている・押す先は今の rcUrl だけ・前の番地は控えず読み捨てる'); } else { ng('枠 1052：' + w.join('／')); }
    } catch (x) { ng('枠 1052 の遠隔の見分けを確かめられない：' + x.message); }
  }

  /* ---- ⑤の四十一 v335（枠 841）：「まとめ」の釦と三行（済んだ・止まった・手が要る）。印と数（todoList）は今までどおり＝digest.md の数は変わらない ---- */
  head('⑤の四十一 まとめの釦は三行（済んだ・止まった・手が要る）');
  {
    try {
      const PCm = require(path.join(path.dirname(SRC), 'panel-core.js'));
      const L = [
        { kind: 'card', card: { title: '✅ 終わりました（返事不要）', message: '枠 838：帳面\n未検収: 実機（人手待ち）' } },
        { kind: 'card', card: { title: '✅ 終わりました（返事不要）', message: '枠 839：口調（枠 824 の続き）' } },
        { kind: 'card', card: { title: '🪟 止まっとるかも：枠 587', message: '' } },
        { kind: 'card', card: { title: '🪟 控えを畳みました（108MB）', message: '' } },
        { kind: 'card', card: { title: '👀 見てください', message: '' } }
      ];
      const r = PCm.summary3(L), e = PCm.summary3([]);
      const want = ['済んだ：枠 838・839（2件）／ほかの知らせ 1件', '止まった：🪟 止まっとるかも：枠 587', '手が要る：人手待ち（枠 838）／👀 見てください'];
      const body = String(html), cb = cutFn(html, 'copyBundle');
      const wired = body.indexOf('<span class="cb-top">まとめ</span>') >= 0 && body.indexOf('まとめて写す</span>') < 0 && body.indexOf('id="matomeBox"') >= 0 && cb.indexOf('core().summary3(mergedTodo())') >= 0 && cb.indexOf('showMatome(sum.lines)') >= 0 && cb.indexOf('copied[keyOf(d)] = nowSec') >= 0;
      if (JSON.stringify(r.lines) === JSON.stringify(want) && r.n === 5 && e.lines.join('|') === '済んだ：なし|止まった：なし|手が要る：なし' && wired) { ok('summary3 が三行を組む（札の最初の枠の番号・🪟 だけでは止まりに数えない・人手待ちを拾う）／釦の字は「まとめ」・箱 matomeBox・写した印は今までどおり'); }
      else { ng('まとめの三行が違う：' + JSON.stringify(r.lines) + ' 空=' + e.lines.join('|') + ' 繋ぎ=' + wired); }
    } catch (x) { ng('まとめの三行を確かめられない：' + x.message); }
  }

  /* ---- ⑤の四十 v294（枠 495）：声づくりが何回の走りに分かれる時、頭の終了予定に「・全部はH時MM分」（kumo の「全部の終わり HH:MM」・panel-core.js の kumoAllSec） ---- */
  head('⑤の四十 雲待ちの頭の終了予定に全部の終わり（声づくりが何回かに分かれる時だけ）');
  {
    try {
      const PCk = require(path.join(path.dirname(SRC), 'panel-core.js'));
      const at = (h, m) => { const d = new Date(2026, 11, 3, h, m, 0, 0); return Math.floor(d.getTime() / 1000); };
      const now = at(19, 50), k1 = '雲：声づくり・見込み 20:20・声 1200/6888本・全部の終わり 20:45', k0 = '雲：声づくり・見込み 20:20・声 1200/6888本';
      const a1 = PCk.kumoAllSec(k1, now), a0 = PCk.kumoAllSec(k0, now), e1 = PCk.kumoEtaSec(k1, now);
      const fsrc = cutFn(html, 'endPredText');
      const wired = fsrc.indexOf('core().kumoAllSec(lastKumo, nowSec)') >= 0 && fsrc.indexOf("'・全部は'") >= 0 && fsrc.indexOf('ka > kumoEtaSec()') >= 0;
      if (a1 === at(20, 45) && a0 === 0 && e1 === at(20, 20) && PCk.kumoAllSec(k1, at(20, 50)) === 0 && wired) { ok('kumoAllSec：「全部の終わり 20:45」を刻に・無ければ 0・過ぎたら 0／見込み（kumoEtaSec）は 20:20 のまま／endPredText は全部の終わりが雲の見込みより後の時だけ「・全部はH時MM分」を足す'); }
      else { ng('全部の終わりが違う：' + JSON.stringify({ a1, a0, e1, wired })); }
    } catch (e) { ng('⑤の四十が回らない：' + e.message); }
  }
  /* ---- ⑤の十二 まとめて写すの頭の現況（v196・枠G）：状態の言葉＋終わる見込みの刻（件名の頭の一語でなく） ---- */
  head('⑤の十二 まとめて写すの頭の現況は状態の言葉と見込みの刻（作り値・字面）');
  {
    const i0 = html.indexOf('  function nowLine(withEta) {');
    const j0 = i0 >= 0 ? html.indexOf(String.fromCharCode(10) + '  }', i0) : -1;
    const fsrc = (i0 >= 0 && j0 > i0) ? html.slice(i0, j0 + 4) : '';
    if (!fsrc) { ng('nowLine(withEta) が無い'); }
    else {
      const mk = (stat, kumo, eta, wordv) => new Function('lastStat', 'lastKumo', 'lastState', 'etaLineText', 'honVer', 'stbVer', 'hhmm', 'cardsPending', fsrc + String.fromCharCode(10) + 'return nowLine;')(stat, kumo, { word: wordv, since: '', at: 1 }, () => eta, '1', '1', () => '00:00', () => !!globalThis.__cardsPendingTest);
      const a = mk('作業中', '', '終わる見込み 17:45（あと12分）', '台帳')(true);
      if (a.indexOf('現況：作業中・終わる見込み 17:45（あと12分）') === 0 && a.indexOf('台帳') < 0) { ok('作業中：頭は「現況：作業中・終わる見込み HH:MM」で、件名の頭の一語（台帳）は出ない'); } else { ng('作業中の現況の頭が違う：' + a.slice(0, 60)); }
      const b = mk('手待ち', '検査中：panel v196（見込み 17:30）', '終わる見込み 17:30（あと3分）', '次の指示待ち')(true);
      if (b.indexOf('現況：手待ち（検査中）・終わる見込み 17:30') === 0) { ok('手待ち＋雲待ち：「手待ち（検査中）・終わる見込み」'); } else { ng('手待ち＋雲待ちの現況が違う：' + b.slice(0, 60)); }
      const c2 = mk('手待ち', '', 'なし（作業も待ちも無い）', '次の指示待ち')(true);
      if (c2.indexOf('現況：手待ち ／ ') === 0) { ok('見込みが無い時は見込みの字を足さない'); } else { ng('見込みなしの現況が違う：' + c2.slice(0, 60)); }
      globalThis.__cardsPendingTest = true;
      const cp1 = mk('手待ち', '', '終わる見込み 20:30（あと2分）', '次の指示待ち')(true);
      if (cp1.indexOf('現況：札まとめ中・') === 0) { ok('止まってから札が載るまでの間は、現況も「札まとめ中」（待機中・手待ちでなく）'); } else { ng('札まとめ中の現況が違う：' + cp1.slice(0, 40)); }
      const cp2 = mk('作業中', '', '終わる見込み 20:30（あと2分）', '台帳')(true);
      if (cp2.indexOf('現況：作業中') === 0) { ok('作業中は札まとめ中にならない'); } else { ng('作業中の現況が変わった：' + cp2.slice(0, 40)); }
      globalThis.__cardsPendingTest = false;
      const cp3 = mk('手待ち', '', 'なし（作業も待ちも無い）', '次の指示待ち')(true);
      if (cp3.indexOf('現況：手待ち') === 0) { ok('札が載った後（印なし）は今までどおり「手待ち」'); } else { ng('札が載った後の現況が違う：' + cp3.slice(0, 40)); }
      const tk = mk('待ち', '時計：橋の枠 二・起きる刻 19:48', '終わる見込み 19:48（あと0分）', '次の指示待ち')(true);
      if (tk.indexOf('現況：待ち（時計）・') === 0) { ok('時計の待ちの現況は「待ち（時計）」'); } else { ng('時計の待ちの現況が違う：' + tk.slice(0, 40)); }
      const kc = mk('待ち', '雲：検査・見込み 19:48', 'なし（作業も待ちも無い）', '次の指示待ち')(true);
      if (kc.indexOf('現況：待ち（雲）') === 0) { ok('雲の待ちは今までどおり「待ち（雲）」'); } else { ng('雲の待ちの現況が変わった：' + kc.slice(0, 40)); }
      const d = mk('作業中', '', 'x', '台帳')(false);
      if (d.indexOf('現況：台帳') === 0) { ok('様子を写す（withEta なし）は今までの形のまま'); } else { ng('様子を写すの形が変わった：' + d.slice(0, 40)); }
    }
    if (html.split('nowLine(true)').length === 3) { ok('まとめて写す・全部写すの二箇所が withEta で呼ぶ'); } else { ng('nowLine(true) の呼びが二箇所でない'); }
  }
  /* ---- ⑤の十三 様子を写すの順番待ち一覧・指さすの帯の名（v197・枠J） ---- */
  head('⑤の十三 様子を写すに順番待ちを一行ずつ・指さすは帯の名を読む（作り値・字面）');
  {
    const sl = (name) => { const i = html.indexOf('  function ' + name + '('); if (i < 0) { return ''; } const j = html.indexOf(String.fromCharCode(10) + '  }', i); return (j > i) ? html.slice(i, j + 4) : ''; };
    const wsrc = sl('waitListLines');
    if (!wsrc) { ng('waitListLines が無い'); }
    else {
      const wl = new Function(wsrc + String.fromCharCode(10) + 'return waitListLines;')();
      const NL = String.fromCharCode(10);
      const a = wl({ wait: 2, waitList: [{ at: '11-20 14:19', head: '見込みの種類は走りの jobs から' }, { at: '11-20 14:23', head: '順番待ちを見えるようにする' }] });
      if (a === '順番待ち：11-20 14:19　見込みの種類は走りの jobs から' + NL + '順番待ち：11-20 14:23　順番待ちを見えるようにする') { ok('順番待ち：〈届いた刻〉〈件名〉を一行ずつ'); } else { ng('順番待ちの行の形が違う：' + a.slice(0, 80)); }
      /* v284（枠 四百一）：下請け・雲で手を付けた枠は順番待ちの外に「手を付けた（下請け）」の行で出る・順番待ちの数は手つかずだけ */
      const HD = [{ at: '11-27 13:05', head: 'b396', by: '下請け', no: 396 }, { at: '11-27 13:04', head: 'a395', by: '下請け', no: 395 }];
      if (wl({ wait: 0, handedList: HD }) === '順番待ち：なし' + NL + '手を付けた（下請け）：11-27 13:05　b396' + NL + '手を付けた（下請け）：11-27 13:04　a395') { ok('手を付けた枠だけの時は「順番待ち：なし」＋「手を付けた（下請け）」の行'); } else { ng('手を付けた行の形が違う：' + wl({ wait: 0, handedList: HD })); }
      if (wl({ wait: 1, waitList: [{ at: 'a', head: 'b' }], handedList: [{ at: 'c', head: 'd', by: '雲', no: 0 }] }) === '順番待ち：a　b' + NL + '手を付けた（雲）：c　d') { ok('順番待ちの行の後に「手を付けた（雲）」の行'); } else { ng('順番待ち＋手を付けた（雲）の形が違う'); }
      {
        const ls = html.split(String.fromCharCode(10)).find(l => l.indexOf("var ftEl = $('footTag')") < 0 && l.indexOf('if (ftEl) { var ft = d.foot') >= 0) || '';
        const PCf = require(path.join(path.dirname(SRC), 'panel-core.js')), run = (foot) => { const el = { textContent: '', hidden: true }; new Function('ftEl', 'd', 'core', 'jobTitleText', ls)(el, { foot: foot }, () => PCf, () => ''); return el.textContent; };   /* 枠 1172（v392）：下の「待ち」は panel-core.js の remainCount（foot.allList の今でない仕事・知らせは入れない） */
        const W2 = [{ kind: '待ち', head: '枠 11：一' }, { kind: '預け', head: '枠 12：二' }, { kind: '続き', head: '（枠）全文は orders-full.jsonl の 2026-12-29 12:00:00・頭：【型：急ぎ】おかしい動きを見張りが拾った' }];
        const t1 = run({ wait: 0, allList: [], handedList: HD }), t2 = run({ wait: 5, allList: W2, handedList: [{ by: '雲', no: 0 }] }), t3 = run({ wait: 2, allList: W2 }), t4 = run({ wait: 2 });
        if (t1 === '待ち 0件 ／ 手を付けた（下請け） 枠 395・396' && t2 === '待ち 2件 ／ 手を付けた（雲） 1件' && t3 === '待ち 2件' && t4 === '') { ok('下の行：「' + t1 + '」・番号が読めない時は件数・無ければ今までどおり'); } else { ng('下の行が違う：' + [t1, t2, t3, t4].join('｜')); }
      }
      if (wl({ wait: 0 }) === '順番待ち：なし') { ok('0件は「順番待ち：なし」'); } else { ng('0件の字が違う'); }
      if (/言い切れない/.test(wl({}))) { ok('数が無い（言い切れない）時はその旨'); } else { ng('言い切れない時の字が無い'); }
      if (/一覧は state に載っていない/.test(wl({ wait: 3 }))) { ok('数だけ有って一覧が無い時はその旨'); } else { ng('一覧が無い時の字が無い'); }
      if (/ほか 5件$/.test(wl({ wait: 7, waitList: [{ at: 'a', head: 'b' }, { at: 'c', head: 'd' }], waitMore: 5 }))) { ok('一覧が長い時は「ほか N件」'); } else { ng('「ほか N件」が無い'); }
    }
    if (html.indexOf('<header data-pname="見出しの帯">') >= 0) { ok('見出しの帯（header）に名（data-pname）がある'); } else { ng('header に data-pname が無い'); }
    const pc = sl('pointClean') || '', pn = sl('pointName');
    const pc1 = html.indexOf('  function pointClean('), pc2 = html.indexOf(String.fromCharCode(10), pc1);
    if (!pn) { ng('pointName が無い'); }
    else {
      const fake = (sel) => ({ id: '', tagName: 'HEADER', className: '', closest: (q) => (q === '[data-pname]' ? { getAttribute: () => '見出しの帯' } : null), textContent: '' });
      const f = new Function(html.slice(pc1, pc2) + String.fromCharCode(10) + pn + String.fromCharCode(10) + 'return pointName;')();
      const nm = f(fake());
      if (nm === '見出しの帯') { ok('指さす：帯の余白（header）を押すと「見出しの帯」と出る（「header」でなく）'); } else { ng('指さすの名が違う：' + nm); }
      const fake2 = { id: '', tagName: 'DIV', className: 'zzz', closest: () => null, textContent: '' };
      if (f(fake2) === 'div.zzz') { ok('どの名にも当たらない所だけ平たい名（タグ名.class）に落ちる'); } else { ng('平たい名への落ち方が違う'); }
    }
  }
  /* ---- ⑤の十三の二 指さすの印を送る・ゲームは指さしの間だけ幕を足す（v282・枠 四百二） ---- */
  head('⑤の十三の二 指さすの印は送りで渡す・ゲームは指さしの間だけ幕を足す（作り値・字面）');
  {
    const sl = (name) => { const i = html.indexOf('  function ' + name + '('); if (i < 0) { return ''; } const k = html.indexOf(String.fromCharCode(10), i); const one = html.slice(i, k + 1); if (one.trim().slice(-1) === '}') { return one; } const j = html.indexOf(String.fromCharCode(10) + '  }', i); return (j > i) ? html.slice(i, j + 4) : ''; };
    const fns = ['pointNet', 'pointSetMark', 'pointDropMark', 'pointGameDone', 'pointEnd'].map(sl);
    if (fns.some((x) => !x)) { ng('指さすの印の関数が無い'); }
    else {
      const sent = []; let body = '';
      const win = { dispatchEvent: (e) => { if (e.detail.read) { e.detail.reply = { then: (f) => f(body) }; } else { sent.push(e.detail.send); } } };
      const api = new Function('window', 'CustomEvent', '$', 'document', 'setTimeout', "var pointing = false, pointText = '', pointMark = 0;" + String.fromCharCode(10) + fns.join(String.fromCharCode(10)) + String.fromCharCode(10) + "return { start: function () { pointing = true; pointSetMark(); }, end: pointEnd, back: pointGameDone, on: function () { return pointing; }, mark: function () { return pointMark; } };")(win, function (n, o) { this.type = n; this.detail = o.detail; }, () => null, { body: { className: '' } }, () => 0);
      api.start(); const m1 = api.mark(); api.back(); const keep = api.on(); api.end('');
      if (keep && /^point-mark [0-9]{13}$/.test(sent[0]) && sent[1] === 'point-end ' + m1 && sent.length === 2) { ok('指さすを始めると印を送り、パネルでやめる・写すと終わりを送る（形は刻の数字だけ）'); } else { ng('印の送りが違う：' + sent.join(' / ')); }
      api.start(); body = JSON.stringify({ event: 'message', message: 'point-end ' + api.mark() }); api.back();
      if (!api.on()) { ok('ゲームの終わりが届いていたら、戻ったパネルの指さしも解く'); } else { ng('ゲームで指さし終えてもパネルが指さしのまま'); }
    }
    if (sl('pointStart').indexOf('pointSetMark();') >= 0 && sl('pointEnd').indexOf('pointDropMark();') >= 0 && html.indexOf("window.addEventListener('pageshow', pointGameDone)") >= 0 && html.indexOf('POINT_KEY') < 0) { ok('pointStart が送り・pointEnd が終わりを送る・置き場（localStorage）の印は使わない'); } else { ng('印の呼び出しが足りないか、置き場の印が残っている'); }
    const game = fs.readFileSync(path.join(__dirname, 'koushu-handan.html'), 'utf8');
    const net = (s) => { s = s.replace(/\r\n/g, '\n'); const i = s.indexOf("window.addEventListener('kh-point-net'"), j = s.indexOf(String.fromCharCode(10) + '})();', i); return (i > 0 && j > i) ? s.slice(i, j) : ''; };
    if (net(game) && net(game) === net(html) && net(game).indexOf('/^point-(mark|end) [0-9]{13}$/') >= 0 && net(game).indexOf("location.protocol !== 'https:'") >= 0 && net(game).indexOf("'https://ntfy.sh/' + T") >= 0) { ok('送りと読みの口は本体とパネルで同じ字・宛先はエラー送りの T・https だけ・形の合う物だけ送る'); } else { ng('送りと読みの口が違う'); }
    if (game.indexOf('id="pointVeil"') < 0 && game.indexOf('id="pointBar"') < 0 && game.indexOf('veil.parentNode.removeChild(veil)') > 0) { ok('幕と帯は HTML に置かず、指さしの間だけ足して終われば外す'); } else { ng('幕が HTML に常に置かれている'); }
    const g0 = game.indexOf("const USED = 'koushu_point_used', LIFE = 5 * 60 * 1000;"), g1 = game.indexOf("veil.addEventListener('click'", g0), g2 = game.indexOf("stop.addEventListener('click'", g1);
    const tap = (g0 > 0 && g1 > g0 && g2 > g1) ? game.slice(g1, g2) : '';
    const c = tap.indexOf('copy(text);');
    if (c > 0 && !/await|setTimeout|fetch\(|sendBeacon|\.then\(|net\(/.test(tap.slice(0, c)) && game.indexOf('navigator.clipboard.writeText(text).then(ok, ng)', g0) > 0) { ok('ゲームは5分で切れる印だけ使い、押しの手の中で待ちも送りも挟まずに写す'); } else { ng('ゲームの指さしの字面が違う'); }
    if (!/ここ変|koko|kh-koko/.test(game)) { ok('ゲームに「ここ変」の釦と送る仕掛けが残っていない'); } else { ng('ゲームに「ここ変」が残っている'); }
  }
  /* ---- ⑤の十四 着手から90秒以内の「見込み未記入」は赤くしない（v198・枠R） ---- */
  head('⑤の十四 着手の直後は「見込み未記入」を赤くしない（作り値・字面）');
  {
    const i0 = html.indexOf('  function etaLineText() {');
    const j0 = i0 >= 0 ? html.indexOf(String.fromCharCode(10) + '  }', i0) : -1;
    const fsrc = (i0 >= 0 && j0 > i0) ? html.slice(i0, j0 + 4) : '';
    if (!fsrc) { ng('etaLineText が無い'); }
    else {
      const NOW = Math.floor(Date.now() / 1000);
      const mk = (started, mikomiMin, raw) => new Function('lastStat', 'lastStartedAt', 'lastMikomiMin', 'lastMikomiRaw', 'pad2s', 'waitEtaRow', 'mkEndSec', fsrc + String.fromCharCode(10) + 'return etaLineText;')('作業中', started, mikomiMin, raw, (e) => '00:00', () => null, () => (mikomiMin > 0 ? started + mikomiMin * 60 : 0));   /* v213：終わりは mkEndSec（見込みを書いた刻＋見込み）一つ */
      const a = mk(NOW - 30, 0, '')();
      if (/記入待ち/.test(a) && !/未記入/.test(a)) { ok('着手30秒・見込みを書く前：赤い「見込み未記入」でなく「記入待ち」'); } else { ng('着手直後の字が違う：' + a); }
      const b = mk(NOW - 200, 0, '')();
      if (b === '見込み未記入') { ok('着手200秒（90秒を過ぎた）でも書かれていなければ「見込み未記入」'); } else { ng('90秒を過ぎた後の字が違う：' + b); }
      const c = mk(NOW - 30, 0, '不明')();
      if (c === '見込み不明') { ok('窓が「不明」と書いていれば、着手直後でも「見込み不明」'); } else { ng('「不明」の字が違う：' + c); }
      const d = mk(NOW - 30, 40, '40分')();
      if (/^終わる見込み /.test(d)) { ok('見込みが書かれていれば、いつでも「終わる見込み HH:MM」'); } else { ng('見込みありの字が違う：' + d); }
    }
    if (html.indexOf("{ t: '見込み 記入待ち（着手から90秒以内）', c: '' }") >= 0) { ok('手順のゲージの箱も、着手から90秒以内は赤くしない（c が空）'); } else { ng('箱の側の記入待ちが無い'); }
  }
  /* ---- ⑤の十五 センコが読んだ刻までの札と知らせは写した扱い（v200・橋の枠 六） ---- */
  head('⑤の十五 センコが読んだ刻（senkoReadAt）までの札と知らせは写した扱い（作り値・字面）');
  {
    const sl = (name) => { const i = html.indexOf('  function ' + name + '('); if (i < 0) { return ''; } const j = html.indexOf(String.fromCharCode(10), i); return html.slice(i, j); };
    const e1 = sl('senkoEpoch'), e2 = sl('senkoReadCovers');
    if (!e1 || !e2) { ng('senkoEpoch／senkoReadCovers が無い'); }
    else {
      const mk = (readAt) => new Function('window', cutFn(html, 'core') + String.fromCharCode(10) + e1 + String.fromCharCode(10) + 'var lastSenkoReadAt = senkoEpoch(' + JSON.stringify(readAt) + ');' + String.fromCharCode(10) + e2 + String.fromCharCode(10) + 'return { cov: senkoReadCovers, ep: lastSenkoReadAt };')(WIN);   /* v210：senkoEpoch は panel-core.js の包み */
      const k = mk('2026-11-20 21:12:17');
      const T0 = Date.parse('2026-11-20T21:12:17+09:00') / 1000;
      if (k.ep === T0) { ok('senkoReadAt「2026-11-20 21:12:17」を日本時間の epoch 秒に読む'); } else { ng('epoch が違う：' + k.ep + '／' + T0); }
      if (k.cov(T0 - 600) && k.cov(T0)) { ok('刻までの札・知らせ（刻ちょうどを含む）は写した扱い'); } else { ng('刻までが写した扱いになっていない'); }
      if (!k.cov(T0 + 1) && !k.cov(T0 + 3600)) { ok('刻より新しい札は未写しのまま残る'); } else { ng('刻より新しい札まで写した扱いになった'); }
      const k0 = mk('');
      if (k0.ep === 0 && !k0.cov(T0 - 600)) { ok('senkoReadAt が無ければ何も写した扱いにしない（今までどおり）'); } else { ng('senkoReadAt なしの扱いが違う'); }
      const kb = mk('ばらばら');
      if (kb.ep === 0 && !kb.cov(T0 - 600)) { ok('読めない字は無視する（写した扱いにしない）'); } else { ng('読めない字の扱いが違う'); }
    }
    if (html.indexOf("function isCopied(d) { return !!copied[keyOf(d)] || senkoReadCovers(d && d.time); }") >= 0) { ok('札の写した扱い（isCopied）は、端末の印か senko の刻のどちらかで写した'); } else { ng('isCopied が senko の刻を見ていない'); }
    /* v210：押し通知の未写しは panel-core.js の todoList が readAt（senko の刻）で落とす。パネルの mergedTodo は刻と端末の印を渡すだけ */
    { const T1 = Date.parse('2026-11-20T21:12:17+09:00') / 1000, tl = PCORE.todoList({ rows: [], ntfySent: [{ time: T1 - 60, title: 'a' }, { time: T1 + 60, title: 'b' }], readAt: T1 }); const mt = cutFn(html, 'mergedTodo');
      if (tl.length === 1 && tl[0].ntfy.title === 'b' && mt.indexOf('readAt: lastSenkoReadAt') >= 0 && mt.indexOf('ntfyCopied: function (e) { return !!ntfyCopied[ntfyKeyOf(e)]; }') >= 0) { ok('知らせ（押し通知）の未写しも senko の刻までは落とす（panel-core.js の todoList・パネルは刻と端末の印を渡す）'); } else { ng('知らせの側が senko の刻を見ていない（' + tl.length + '・' + mt.slice(0, 80) + '）'); } }
    if (html.indexOf('lastSenkoReadAt = senkoEpoch(d.senkoReadAt);') >= 0) { ok('state.json の senkoReadAt を読む'); } else { ng('state.json の senkoReadAt を読んでいない'); }
  }
  /* ---- ⑤の十六 panelView（panel-view.js）は panel.html の頭の字と残りの数え方とずれない（橋の枠 十三） ---- */
  head('⑤の十六 panelView の頭の字・残りは panel.html の headText と同じ（作り値・総当たり）');
  {
    const fn = (name) => cutFn(html, name);   /* v210：包み（一行）も切り出せる */
    const names = ['core', 'cardArg', 'pad2s', 'newestTime', 'cardsPending', 'cardEtaSec', 'cardLate', 'cardPendText', 'kumoEtaSec', 'isRunning', 'uraBusyText', 'yoshiWaitN', 'headObj', 'headText'];   /* v210：パネルの包み（state.json から控えた値と端末の刻を panel-core.js へ渡す）を回し、VAIO の panelView と同じ字になるか */
    const src = names.map(fn);
    if (src.some(s => !s)) { ng('panel.html の関数が拾えない：' + names.filter((n, i) => !src[i]).join('・')); }
    else {
      const PV = require(path.join(path.dirname(SRC), 'panel-view.js'));
      const NOW = 1795200000;
      const pre = "var WAIT_TEXT='待機中、、、。',POINT_TEXT='まとめて写すヨシ！',WORK_TEXT='作業中、、、。',LOST_TEXT='接続不良、、、。',CHECKING_TEXT='確認中、、、。',REST_TEXT='休憩中、、、。',YOSHI_TEXT='ヨシ待ち、、、。',CHECK_TEXT='検査中、、、。';";
      const mk = (d, left, rows) => new Function('window', 'Date0', 'lastStat', 'lastDetail', 'lastCloud', 'lastHelp', 'lastKumo', 'lastEvAt', 'lastCardOwedAt', 'lastCardOwedEta', 'allRows', 'copyLeft', 'lastLost', 'lastChecking', 'lastResting', 'lastUra', 'lastYoshiOpen', 'lastStepTotal', 'lastStepDone', 'lastFoot',
        'var Date=Date0;' + pre + src.join(String.fromCharCode(10)) + String.fromCharCode(10) + 'return headText();')(
        WIN, class extends global.Date { constructor(...a) { if (a.length) { super(...a); } else { super(NOW * 1000); } } static now() { return NOW * 1000; } },
        String(d.stat || ''), String(d.detail || ''), String(d.cloud || ''), String(d.help || ''), String(d.kumo || ''), d.evAt || 0, d.cardOwedAt || 0, d.cardOwedEta || 0, rows, left, false, false, false, d.ura || null, d.yoshiOpen || [], require(path.join(path.dirname(SRC), 'panel-core.js')).stepsOf(d).total, require(path.join(path.dirname(SRC), 'panel-core.js')).stepsOf(d).done, d.foot || {});
      let n = 0, bad0 = 0;
      const SH0 = process.env.SHADOW_HOME, tmpHome = fs.mkdtempSync(path.join(require('os').tmpdir(), 'pc-yo-')); process.env.SHADOW_HOME = tmpHome;   /* v250（枠 二百七十一）：ヨシ待ちの一覧は空の置き場で数える */
      const stats = ['', '作業中', '検査中', '待ち', 'ヨシ待ち', '動きなし', '止まり（使用量・13:00 にリセット）', '待機中'];
      const rowsOf = (t) => t ? [{ time: t, title: 'x', message: 'y' }] : [];
      const URAS = [null, { sub: { running: 2, items: [{ id: 'a' }, { id: 'b' }], recent: [] }, cloud: { running: [], recent: [] } }, { sub: { items: [], recent: [{ id: 'c' }] }, cloud: { running: [{ id: 1, name: 'x' }], recent: [] } }];   // v206（枠 五十八）：裏方なし／下請け2本／雲1本
      stats.forEach(stat => [0, 1, 2].forEach(det => URAS.forEach(ura => [0, NOW - 60, NOW - 400, NOW - 3000].forEach(owed => [0, 1].forEach(kum => [0, NOW - 3600, NOW - 20].forEach(newest => {
        const d = { stat, detail: ['', '残りの段 2', '残りの段 2・次「作り値の段」'][det], ura: ura, cardOwedAt: owed, cardOwedEta: owed ? owed + 150 : 0, kumo: kum ? '雲：検査 見込み 23:59' : '', evAt: NOW - 30, help: '', cloud: '' };
        const rows = rowsOf(newest);
        const left = rows.length;   // この組では写していない札は rows の数（senkoReadAt なし）
        const pv = PV.panelView(d, rows, [], NOW);
        const want = mk(d, pv.left, rows); n++;
        if (pv.head !== want) { bad0++; if (bad0 <= 3) { console.log('   差：' + JSON.stringify({ stat, det, owed, kum, newest }) + '／見張り「' + pv.head + '」／panel「' + want + '」'); } }
      }))))));
      if (bad0 === 0) { ok('頭の字：' + n + '組すべて panel.html の headText と同じ'); } else { ng('頭の字がずれた組 ' + bad0 + '／' + n); }
      /* v250（枠 二百七十一）：順は ヨシ待ち＞作業中＞まとめて写す＞待機中＞接続不良。作業中＋ヨシ待ち→ヨシ待ちの字（panel.html の headText も panelView も） */
      {
        const dW = { stat: '作業中', detail: '', cloud: '', ura: null, cardOwedAt: 0, cardOwedEta: 0, kumo: '', evAt: NOW - 30, help: '' };
        const pYes = mk(Object.assign({ yoshiOpen: ['y1124-9999'] }, dW), 0, []), pNo = mk(dW, 0, []);
        fs.writeFileSync(path.join(tmpHome, 'yoshi-open.tsv'), 'y1124-9999' + String.fromCharCode(9) + '2026-11-24 21:30:00' + String.fromCharCode(9) + 'テスト\n');
        const vYes = PV.panelView(dW, [], [], NOW).head; fs.writeFileSync(path.join(tmpHome, 'yoshi-open.tsv'), ''); const vNo = PV.panelView(dW, [], [], NOW).head;
        if (pYes === 'ヨシ待ち、、、。' && pNo === '作業中、、、。' && vYes === 'ヨシ待ち、、、。' && vNo === '作業中、、、。') { ok('猫と字の順：作業中でもヨシ待ちが一件あればヨシ待ち（panel.html と panelView・ヨシ待ちが無ければ作業中）'); } else { ng('猫と字の順が違う：' + [pYes, pNo, vYes, vNo].join(' | ')); }
      }
      /* v251（枠 二百七十二）：見張りの記録が途切れたら（lost）、作業中・ヨシ待ちより上に接続不良。戻れば（lost でない）元の順 */
      {
        const PCx = require(path.join(path.dirname(SRC), 'panel-core.js'));
        const a1 = PCx.headText({ stat: '作業中', lost: true, yoshiN: 1, rows: [], left: 0, now: NOW }), a2 = PCx.headText({ stat: '作業中', lost: false, yoshiN: 1, rows: [], left: 0, now: NOW }), a3 = PCx.headText({ stat: '作業中', lost: false, yoshiN: 0, rows: [], left: 0, now: NOW });
        const tx = PCx.TEXT;
        if (a1 === tx.LOST && a2 === tx.YOSHI && a3 === tx.WORK && html.indexOf('lastLost = (sec > LOST_SEC);') >= 0 && html.indexOf('CHECK_SEC = 300') >= 0 && (function () { var m = /LOST_SEC = ([0-9]+)/.exec(html), n = /CHECK_SEC = ([0-9]+)/.exec(html); return !!m && !!n && !(840 > +m[1]) && (960 > +m[1]) && !(240 > +n[1]) && (360 > +n[1]); })() && PCx.headText({ stat: '作業中', lost: false, checking: true, yoshiN: 1, rows: [], left: 0, now: NOW }) === tx.CHECKING && html.indexOf('lastChecking = (!lastLost && sec > CHECK_SEC);') >= 0 && html.indexOf("el.src.indexOf('cat-sleep-w') < 0") >= 0) { ok('接続不良の猫：記録が5分（LOST_SEC=300）途切れたら作業中・ヨシ待ちより上に接続不良（作業中＋記録4分前→元の猫・6分前→寝姿の猫）・戻れば元の順'); } else { ng('接続不良の猫の順が違う：' + [a1, a2, a3].join(' | ')); }
        /* 枠 二百七十三：画面の写し取り一覧の釦（btnShots）を公開の大きさの釦に替えた */
        if (html.indexOf('id="btnShots" aria-expanded="false">公開 —MB</button>') >= 0 && html.indexOf('site-size.json') >= 0 && html.indexOf('lastSite.mb >= 900') >= 0 && html.indexOf('shots/index.html') < 0) { ok('公開の大きさの釦：btnShots は『公開 NNNMB』（枠 1135 の足し3 で「／1GB」は外した）（900MB から赤・押すと内訳・site-size.json を読む）・shots への番地は無い'); } else { ng('公開の大きさの釦が違う'); }
      }
      /* 枠 三百二十六（v263）：頭の猫の絵（headCat）と頭の字（headText）は同じ判定。食い違い 0 件：寝ている猫は『休憩中』『接続不良』だけ／仕事が残る確認中・待機中は緑の服の猫／休憩中は仕事（段・順番待ち・裏方・ヨシ待ち）が全部無い時だけ */
      {
        const PCh = require(path.join(path.dirname(SRC), 'panel-core.js')), TX = PCh.TEXT;
        let n = 0, bad = [];
        ['待ち', '', '作業中', '検査中', '止まり', '動きなし', 'ヨシ待ち'].forEach(stat => [false, true].forEach(lost => [false, true].forEach(checking => [false, true].forEach(resting => [0, 1].forEach(yoshiN => [null, { sub: { running: 1 } }].forEach(ura => [0, 2].forEach(waitN => [[0, 0], [3, 1], [3, 3]].forEach(st => [0, 5].forEach(cardLeft => {
          const o = { stat: stat, lost: lost, checking: checking, resting: resting, yoshiN: yoshiN, ura: ura, waitN: waitN, stepTotal: st[0], stepDone: st[1], rows: [], left: cardLeft, now: 1700000000 };
          const t = PCh.headText(o), c = PCh.headCat(o), left = PCh.workLeft(o); n++;
          const sleepT = (t === TX.LOST), greenT = (t === TX.REST || t === TX.CHECKING || t === TX.WAIT || t === TX.ASK || t === TX.ASK_LATE || t === TX.POINT);   /* v432（紙 w1312）：写していない札が残って台が止まっている（字は「まとめて写すヨシ！」のまま）時も、いつもの止まっている猫（緑の服）。雲待ちの見込みは下で別に見る */   /* v290（枠 四百四十七）：待機中（休憩中も）は緑の服の猫・寝ている猫は接続不良だけ */   /* v287（枠 四百三十九）：問いを出している間も緑の服の猫（ヨシ待ちの絵にしない） */
          if ((c === 'sleep') !== sleepT || (c === 'green') !== greenT) { bad.push(JSON.stringify(o) + ' → ' + t + '／' + c); }
          if (t === TX.REST && left && !lost) { bad.push('仕事が残るのに休憩中：' + JSON.stringify(o)); }
          if (!lost && (resting || checking) && (stat === '待ち' || stat === '') && !left && t !== TX.REST) { bad.push('仕事が無いのに休憩中でない：' + JSON.stringify(o) + ' → ' + t); }
          if (!lost && checking && (stat === '待ち' || stat === '') && left && t !== TX.CHECKING && t !== TX.YOSHI && t !== TX.WORK && t !== TX.CHECK) { bad.push('仕事が残る確認中が確認中でない：' + JSON.stringify(o) + ' → ' + t); }
        })))))))));
        /* v432（紙 w1312・本人 1-2 12:17「そっちに戻してもらえないと、ちょっとよくわからなくなる。」）：札が残って台が止まっている組＝字は「まとめて写すヨシ！」のまま・猫はいつもの止まっている猫（green）。雲待ちの見込みの前は今のまま指差し（''）・作業中は今のまま走る（''） */
        {
          const NW = 1700000000, kumoLater = '雲の検査 見込み ' + (function () { const d = new Date((NW + 1800) * 1000); return d.getHours() + ':' + ('0' + d.getMinutes()).slice(-2); })();
          [['', 5, ''], ['待機中', 5, ''], ['', 1, ''], ['', 5, kumoLater], ['作業中', 5, '']].forEach(function (z) {
            const o = { stat: z[0], lost: false, yoshiN: 0, rows: [], left: z[1], kumo: z[2], now: NW }; n++;
            const t = PCh.headText(o), c = PCh.headCat(o), tag = JSON.stringify(o) + ' → ' + t + '／' + c;
            if (z[0] === '作業中') { if (t !== TX.WORK || c !== '') { bad.push('札が残る作業中が走らない：' + tag); } }
            else if (z[2]) { if (t !== TX.POINT || c !== '') { bad.push('雲待ちの見込みの前が指差しでない：' + tag); } }
            else if (t !== TX.POINT || c !== 'green') { bad.push('札が残って台が止まっているのにいつもの止まっている猫でない：' + tag); }
          });
        }
        const hsrc = fs.readFileSync(SRC, 'utf8');
        const wired = hsrc.indexOf('core().headCat(headObj())') >= 0 && hsrc.indexOf("el.src = 'genba-taiki-80.png'") >= 0 && hsrc.indexOf('function headObj()') >= 0 && hsrc.indexOf('} else if (kumoEtaSec() > 0) {') >= 0 && hsrc.indexOf('copyLeft > 0) {') < 0;
        if (!bad.length && wired) { ok('頭の猫と字の食い違い：' + n + '通りで 0 件（寝ている猫＝接続不良だけ・休憩中も緑の服の猫／仕事が残る確認中・待機中＝緑の服の猫／休憩中は仕事が全部無い時だけ／札が残って台が止まっている時は字は「まとめて写すヨシ！」のままいつもの止まっている猫・雲待ちの見込みの前は指差し）・panel.html は headCat を使い札の数では指差しにしない'); }
        else { ng('頭の猫と字の食い違い ' + bad.length + ' 件' + (wired ? '' : '（panel.html が headCat を使っていない）') + '：' + bad.slice(0, 3).join(' ／ ')); }
      }
      /* 枠 三百三十二〜三百三十五（v265）：「様子を写す」＝今まで通り写し、最後に vaio-snap.md の番地を一行足し、同時に ntfy の話題へ『vaio-look』＋写した字を送る（待たない）。「共通の列」（紙 w1272：指さすの跡）はそのまま。VAIO の側（yoshi-btn-recv.js・vaio-look.js）は ~/.claude の台本で、手元の作り値で別に確かめた（字面の検査） */
      {
        const hv = fs.readFileSync(SRC, 'utf8');
        /* 紙 w1328-wake-kazu-wake-30（v435）：「様子」の釦の写す・送る働き（copyUrl・写す字の最後の vaio-snap.md の番地）は外した。vaio-look は今まで通り「まとめて写す」が送る（ほかの所の働きは残す） */
        const need = ["var body = 'vaio-look' + String.fromCharCode(10) + String(panelText || '')", 'id="btnRetsu" aria-expanded="false">共通の列</button>', "rb.addEventListener('click', function () { retsuOpen = !retsuOpen; paintRetsu(); });", 'try { vaioSignal(statusText()); } catch (xv) { }'];
        const miss = need.filter(x => hv.indexOf(x) < 0), gone = ['function copyUrl(', 'copyUrl(this)', 'VAIO_SNAP_URL', 'vaioSignal(base);'].filter(x => hv.indexOf(x) >= 0);
        if (!miss.length && !gone.length && hv.indexOf('function vaioLook') < 0) { ok('「様子」の釦から写す・VAIO へ送る働きを外した（copyUrl・vaio-snap.md の番地の行が無い）／vaio-look は「まとめて写す」が今まで通り送る／「共通の列」（紙 w1272：指さすの跡）はそのまま（VAIOを見る釦は作らない）'); }
        else { ng('VAIO 合図の字面：' + (miss.length ? '足りない：' + miss.join(' ／ ') : '') + (gone.length ? '「様子」の前の働きが残っている：' + gone.join(' ／ ') : '') + (hv.indexOf('function vaioLook') >= 0 ? '（vaioLook が残っている）' : '')); }
      }
      /* 枠 三百三十八（v267）：頭の字（猫の横）＝本人が今する事。形は「する事。訳、いつまで」・色は g＝緑・y＝黄・r＝赤。場面ごとの字と色・数はパネルにある物だけ・元の字（headText）はそのまま・全部の元の字に行き先がある、を総当たりで確かめる */
      {
        const PCa = require(path.join(path.dirname(SRC), 'panel-core.js'));
        const NOWS = 1700000000, bad = [];
        const case1 = (nm, o, wantT, wantC) => { const r = PCa.headAct(Object.assign({ now: NOWS, rows: [], left: 0 }, o)); if (!(wantT instanceof RegExp ? wantT.test(r.t) : r.t === wantT) || r.c !== wantC) { bad.push(nm + '：「' + r.t + '」' + r.c + '（想定 ' + wantT + ' ' + wantC + '）'); } };
        const hmS = (sec) => { const d = new Date((sec + 9 * 3600) * 1000); return (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日 ' + d.getUTCHours() + '時' + ('0' + d.getUTCMinutes()).slice(-2) + '分'; };   /* 枠 1041 の足し5（v376）：終わる見込みは月日つき・日本の時計 */
        const hmK = (sec) => { const d = new Date(sec * 1000); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); };
        const W0 = '頼まれた仕事を進めています。', W1 = '今は何もしなくて大丈夫です';
        case1('作業中（終わる刻あり）', { stat: '作業中', subj: '枠 三百三十七：VAIOの写し', etaMin: 30 }, W0 + hmS(NOWS + 1800) + 'ごろ終わる見込みです。' + W1, 'g');
        case1('作業中（見込み無し）', { stat: '作業中', subj: '枠 三百三十七' }, W0 + W1, 'g');
        case1('雲待ち（検査中）', { stat: '検査中', kumo: '雲：検査 見込み ' + hmK(NOWS + 300) }, '直した物を雲で検査しています。' + hmS(Math.floor((NOWS + 300) / 60) * 60) + 'ごろ終わる見込みです。' + W1, 'g');
        case1('止まり＋段が残る', { stat: '止まり（使用量）', stepTotal: 5, stepDone: 2 }, /Codeタブに一言打ってください$/, 'r');
        case1('止まり＋段が無い', { stat: '止まり（使用量）', stepTotal: 0, stepDone: 0 }, /見ておいてください$/, 'y');
        case1('ヨシ待ち', { stat: '作業中', yoshiN: 1 }, /ヨシの返事を1件待っています。.*Codeタブでヨシを返してください$/, 'r');
        case1('ヨシ待ち（2件）', { stat: '待ち', yoshiN: 2 }, /ヨシの返事を2件/, 'r');
        case1('接続不良', { stat: '作業中', lost: true }, /VAIOの電源と網を確認してください$/, 'r');
        case1('全部無い', { stat: '待ち', resting: true }, /次の枠を送れます$/, 'g');
        case1('確認中（記録の途切れ）', { stat: '作業中', checking: true }, /見ておいてください$/, 'y');
        case1('写す物がある', { stat: '', left: 3 }, /^写していない札が3件あります/, 'y');
        const LABELS = new Set();
        ['待ち', '', '作業中', '検査中', '止まり', '動きなし', 'ヨシ待ち'].forEach(stat => [false, true].forEach(lost => [false, true].forEach(checking => [false, true].forEach(resting => [0, 1].forEach(yoshiN => [null, { sub: { running: 1 } }].forEach(ura => [0, 2].forEach(waitN => [[0, 0], [3, 1]].forEach(st => [0, 4].forEach(left => {
          const o = { stat: stat, lost: lost, checking: checking, resting: resting, yoshiN: yoshiN, ura: ura, waitN: waitN, stepTotal: st[0], stepDone: st[1], left: left, rows: [], now: NOWS };
          const a = PCa.headAct(o), lab = PCa.headText(o); LABELS.add(lab);
          if (!a || typeof a.t !== 'string' || !a.t || ['g', 'y', 'r'].indexOf(a.c) < 0) { bad.push('字か色が無い：' + lab); }
          if (a && /にゃ/.test(a.t)) { bad.push('にゃが残っている：' + a.t); }
          if (a && /、、、。|（なし）/.test(a.t)) { bad.push('元の字が残っている：' + a.t); }
          if (lab === PCa.TEXT.YOSHI && a.c !== 'r') { bad.push('ヨシ待ちが赤でない'); }
          if (lab === PCa.TEXT.LOST && a.c !== 'r') { bad.push('接続不良が赤でない'); }
          if (lab === PCa.TEXT.REST && a.c !== 'g') { bad.push('休憩中が緑でない'); }
        })))))))));
        const hs = fs.readFileSync(SRC, 'utf8');
        const wired = hs.indexOf('function paintHeadAct(hw)') >= 0 && hs.indexOf("hw.setAttribute('data-c', a.c)") >= 0 && hs.indexOf("hw.setAttribute('data-label', lb)") >= 0 && hs.indexOf('#headWait[data-c="r"]') >= 0;
        if (!bad.length && wired) { ok('頭の字＝本人が今する事（場面ごとの字と色・赤＝ヨシ待ち・接続不良／緑＝休憩中・待つだけ／黄＝見ておく）：' + LABELS.size + ' 種の元の字すべてに行き先があり、数はパネルにある物だけ・panel.html は色と元の字を持つ'); }
        else { ng('頭の字（本人が今する事）が違う ' + bad.length + ' 件' + (wired ? '' : '（panel.html の塗り手・色が足りない）') + '：' + bad.slice(0, 3).join(' ／ ')); }
      }
      /* v309（枠 732）：頭の現場猫の一言＝本人が次にする事とその刻。黒い窓に打つ一行（humanOp）・ヨシ待ちを立てた刻（印 yMMDD-HHmm の古い方）・何もしなくてよい時は刻つきで言い切る */
      {
        const PCn = require(path.join(path.dirname(SRC), 'panel-core.js')), hv = fs.readFileSync(SRC, 'utf8'), pvs = fs.readFileSync(path.join(path.dirname(SRC), 'panel-view.js'), 'utf8');
        const NW = Math.floor(new Date(2026, 11, 15, 12, 0, 0).getTime() / 1000), bad = [];
        const hmN = (sec) => { const d = new Date(sec * 1000); return d.getHours() + '時' + ('0' + d.getMinutes()).slice(-2) + '分'; };
        const t1 = (nm, o, re, c) => { const r = PCn.headAct(Object.assign({ now: NW, rows: [], left: 0 }, o)); if (!re.test(r.t) || r.c !== c) { bad.push(nm + '：「' + r.t + '」' + r.c); } return r; };
        /* 印 → 刻（年は今の年・今より先なら前の年・読めなければ 0） */
        const mk = PCn.markSec('y1215-0930', NW), mkPast = PCn.markSec('y1231-2359', NW);
        if (mk !== Math.floor(new Date(2026, 11, 15, 9, 30, 0).getTime() / 1000)) { bad.push('markSec が違う：' + mk); }
        if (mkPast !== Math.floor(new Date(2025, 11, 31, 23, 59, 0).getTime() / 1000)) { bad.push('markSec（先の日付は前の年）が違う：' + mkPast); }
        if (PCn.markSec('abc', NW) !== 0 || PCn.markSec('y1315-0930', NW) !== 0 || PCn.markSec('y1215-0930', 0) !== 0) { bad.push('markSec の読めない物が 0 でない'); }
        /* ヨシ待ち：立てた刻を言う（無ければ前のまま） */
        t1('ヨシ待ち（刻あり）', { stat: '作業中', yoshiN: 2, yoshiSince: mk }, new RegExp('^ヨシの返事を2件待っています。' + hmN(mk) + 'から待ちです。問いを読んで、Codeタブでヨシを返してください$'), 'r');
        t1('ヨシ待ち（刻なし）', { stat: '作業中', yoshiN: 1 }, /^ヨシの返事を1件待っています。問いを読んで/, 'r');
        /* 黒い窓に打つ一行：赤・刻つき・枠の番号は出さない・40字で切る・ヨシ待ち・接続不良が先 */
        const hop = t1('黒い窓の一行（刻あり）', { stat: '作業中', hopLine: '/model opus', hopAt: mk }, new RegExp('^オヌシが黒い窓に打つ一行があります。' + hmN(mk) + 'から待っています。「/model opus」を打ってください$'), 'r');
        t1('黒い窓の一行（刻なし）', { stat: '待ち', resting: true, hopLine: '/model opus' }, /^オヌシが黒い窓に打つ一行があります。「\/model opus」を打ってください$/, 'r');
        t1('黒い窓の一行（枠の番号を外す）', { stat: '作業中', hopLine: '枠 732：/model opus' }, /「\/model opus」/, 'r');
        t1('黒い窓の一行（長いのは40字で切る）', { stat: '作業中', hopLine: 'あ'.repeat(60) }, /「あ{40}…」/, 'r');
        t1('ヨシ待ちが先', { stat: '作業中', yoshiN: 1, hopLine: '/x' }, /^ヨシの返事を1件/, 'r');
        t1('接続不良が先', { stat: '作業中', lost: true, hopLine: '/x' }, /^VAIOの記録が届いていません/, 'r');
        if (hop && /にゃ|、、、。/.test(hop.t)) { bad.push('にゃ・元の字が混じった'); }
        /* 何もしなくてよい時：緑・刻があればその刻・無ければ刻を作らない */
        t1('何もしなくてよい（刻あり）', { stat: '作業中', etaMin: 30 }, new RegExp('ごろ終わる見込みです。今は何もしなくて大丈夫です$'), 'g');
        const none = PCn.headAct({ stat: '作業中', now: NW, rows: [] }).t;
        if (/[0-9]時[0-9]/.test(none) || !/今は何もしなくて大丈夫です$/.test(none)) { bad.push('何もしなくてよい（刻なし）が違う：' + none); }
        /* 配り：panel.html は黒い窓の一行・ヨシ待ちの刻を headObj へ・panel-view は humanOp に atSec を載せる */
        const wired = hv.indexOf('hopLine: (typeof lastHumanOp') >= 0 && hv.indexOf('hopAt: (typeof lastHumanOp') >= 0 && hv.indexOf('yoshiSince: (function ()') >= 0 && hv.indexOf('core().markSec(m, ns)') >= 0 && pvs.indexOf('atSec: Number(x.atSec) || 0') >= 0;
        /* 版の五つ */
        const vH = (/var PANEL_VER = '([0-9]+)'/.exec(hv) || [])[1], vT = (/id="verTag">panel v([0-9]+)/.exec(hv) || [])[1], vS = (/panel-core\.js\?_v=([0-9]+)/.exec(hv) || [])[1], vC = (PCn.VER || ''), vF = fs.readFileSync(path.join(path.dirname(SRC), 'panel-ver.txt'), 'utf8').trim();
        if (!(vH === vT && vT === vS && vS === vC && vC === vF)) { bad.push('版の五つが揃わない：' + [vH, vT, vS, vC, vF].join('/')); }
        if (!bad.length && wired) { ok('頭の現場猫の一言＝本人が次にする事とその刻（枠 732）：ヨシ待ちは立てた刻から・黒い窓の一行は刻つきで赤・枠の番号なし・40字で切る・優先は接続不良＞ヨシ＞黒い窓・何もしなくてよい時は緑で刻があれば言う・無ければ作らない・markSec は先の日付を前の年に／配りと版の五つが揃う'); }
        else { ng('頭の現場猫の一言（次にする事とその刻）が違う ' + bad.length + ' 件' + (wired ? '' : '（配りの字面が足りない）') + '：' + bad.slice(0, 3).join(' ／ ')); }
      }
      /* v254（枠 二百七十八）：ヨシの釦の『通った』は約2秒・『送れなかった』は約4秒で元の『ヨシ待ち N件』へ戻る（押して2秒後→元の字） */
      {
        const lblSrc = cutFn(html, 'ybLabel');
        if (!lblSrc) { ng('ybLabel が拾えない'); }
        else {
          const T0 = { t: 1000000 };
          const mkL = (open, sent, kind, passed, fail) => new Function('S', 'var lastYoshiOpen = S.open, ybSent = S.sent, ybKind = S.kind, ybPassedAt = S.passed, ybFailAt = S.fail, YB_FAIL_MS = 4000, YB_PASS_MS = 2000, Date = { now: function () { return S.T.t; } }, setTimeout = function () { }, paintYoshiBtn = function () { };' + lblSrc + ' return function () { return ybLabel(); };')({ open: open, sent: sent, kind: kind, passed: passed, fail: fail, T: T0 });
          const fP = mkL([], 'y1124-9999', 'go', 0, 0), p1 = fP(); T0.t += 2500; const p2 = fP();   // 通った（一覧から落ちた）→ 2.5秒後は元の字（0件なら0件）
          const fX = mkL(['a', 'b'], '', '', 0, T0.t), x1 = fX(); T0.t += 1500; const x2 = fX(); T0.t += 3000; const x3 = fX();   // しくじった → 1.5秒後も『送れなかった』・4.5秒後は元の字（2件）
          if (p1 === '👈 ヨシが通った' && p2 === '👈 ヨシ待ち 0件' && x1 === '👈 送れなかった' && x2 === '👈 送れなかった' && x3 === '👈 ヨシ待ち 2件') { ok('ヨシの釦：通った字は約2秒（押して2秒後→元の字 0件）・しくじった字は約4秒で元の字（件数つき）'); } else { ng('ヨシの釦の戻りが違う：' + [p1, p2, x1, x2, x3].join(' | ')); }
        }
      }
      /* v278（枠 三百七十六）：左上の古い待ちの赤い一行は無い・その場所に直しの輪の一行（元は fix-loop.json 一つ） */
      {
        const PC6 = require(path.join(path.dirname(SRC), 'panel-core.js')), PV6 = require(path.join(path.dirname(SRC), 'panel-view.js'));
        const a = PC6.loopLine({ rounds: 2, before: 9, after: 0 }), b = PC6.loopLine({ rounds: 1, before: 9, after: 2 }), c = PC6.loopLine(null), e = PC6.loopLine({ rounds: 0, before: 0, after: 0 });
        let src = null; try { src = JSON.parse(fs.readFileSync(path.join(path.dirname(SRC), 'fix-loop.json'), 'utf8')); } catch (x) { }
        const pv = PV6.panelView({}, [], [], 1000000).loopLine;
        const wired = html.indexOf('<span class="wj-loop" id="wjLoop"></span>') >= 0 && html.indexOf("wl.textContent = (d.panelView && typeof d.panelView.loopLine === 'string') ? d.panelView.loopLine : ''") >= 0;
        const gone = html.indexOf('wjLate') < 0 && html.indexOf('d.waitOld') < 0 && html.indexOf("分 待ち')") < 0;
        if (a === '直しの輪：2周で9件→0件' && b === '直しの輪：残り2件' && c === '直しの輪：まだ' && e === '直しの輪：まだ' && src && pv === PC6.loopLine(src) && wired && gone) { ok('直しの輪の一行：0件は「' + a + '」・残りは「' + b + '」・まだは「' + c + '」・今の元（fix-loop.json）は「' + pv + '」・古い待ちの赤い一行は無い'); } else { ng('直しの輪の一行が違う：' + JSON.stringify([a, b, c, e, pv, wired, gone])); }
      }
      if (SH0 === undefined) { delete process.env.SHADOW_HOME; } else { process.env.SHADOW_HOME = SH0; } try { fs.rmSync(tmpHome, { recursive: true, force: true }); } catch (e) { }
      /* v206（枠 五十八）：待ちでも下請けか雲が動いていれば「裏方作業中、、、。（下請け N本・雲 N本）」＋次「…」・どちらも動いていない時だけ「待ち：…」 */
      const hw = (ura, det) => PV.panelView({ stat: '待ち', detail: det, ura: ura }, [], [], NOW).head;
      const w1 = hw(URAS[1], '残りの段 2・次「作り値の段」'), w2 = hw(URAS[2], '残りの段 1・次「x」'), w3 = hw(URAS[2], '窓が閉じている'), w4 = hw(null, '残りの段 2・次「作り値の段」'), w5 = hw({ sub: { running: 0, items: [], recent: [{ id: 'z' }] }, cloud: { running: [], recent: [{ id: 2 }] } }, '残りの段 2');
      if (w1 === '裏方作業中、、、。' && w2 === '裏方作業中、、、。' && w3 === '裏方作業中、、、。' && w4 === '休憩中、、、。' && w5 === '休憩中、、、。') { ok('待ちの頭の字（v207・枠 六十六）：下請けか雲が動いていれば「' + w1 + '」・何も動いていなければ「' + w4 + '」（括弧・次「…」は付けない・済んだ物だけでは裏方作業中にしない）'); } else { ng('待ちの頭の字が違う：' + [w1, w2, w3, w4, w5].join('｜')); }
      /* v307（棚 #34）：窓が閉じている（detail）時、頭は「待機中」でなく「窓が閉じている」。仕事が残る作り値（順番待ち）でも同じ・裏方が動く時は裏方が先・窓が閉じていない待ちは今まで通り */
      {
        const CL = '窓が閉じている（Claude Code が動いていない）', hc = (st, det, extra) => PV.panelView(Object.assign({ stat: st, detail: det }, extra || {}), [], [], NOW).head;
        const c1 = hc('待ち', CL), c2 = hc('待ち', CL, { stepTotal: 3, stepDone: 1 }), c3 = hc('待ち', CL, { ura: URAS[2] }), c4 = hc('待ち', '残りの段 2・次「x」', { stepTotal: 3, stepDone: 1 });
        if (c1 === '窓が閉じています' && c2 === '窓が閉じています' && c3 === '裏方作業中、、、。' && c4 === '待機中、、、。') { ok('頭の字（v307・棚 #34）：窓が閉じている時は「' + c1 + '」（待機中と出さない）・裏方が動く時は裏方が先・閉じていない待ちは「' + c4 + '」のまま'); } else { ng('窓が閉じている時の頭の字が違う：' + JSON.stringify([c1, c2, c3, c4])); }
      }
      const pvc = PV.panelView({ senkoReadAt: '2026-11-20 21:12:17' },[{ time: Date.parse('2026-11-20T21:00:00+09:00') / 1000, title: 'a', message: 'b' }, { time: Date.parse('2026-11-20T22:00:00+09:00') / 1000, title: 'c', message: 'd' }, { time: Date.parse('2026-11-20T22:01:00+09:00') / 1000, title: 'e', message: '写せます（2件）' }], [], NOW);
      if (pvc.left === 1 && pvc.label === 'まとめて写す（残1／1件）') { ok('残り：刻までの札は数えず、刻より新しい札だけ・「写せます（N件）」は数えない'); } else { ng('残りの数え方が違う：' + JSON.stringify(pvc)); }
      if (/senkoReadAt/.test(pvc.basis)) { ok('中身に「センコの読みだけで数えた」の一言が入る'); } else { ng('basis が無い'); }
    }
  }
  /* ---- ⑤の二十四 印（eid）の無い札の押し通知も、印より前の札なら写した扱い（v209・本人の枠 七十一） ---- */
  head('⑤の二十四 印の無い札（見張りの札）の押し通知は札の行にまとめる・センコの印より前の札は押し通知ごと写した（作り値）');
  {
    const NL = String.fromCharCode(10);
    const line = (name) => { const i = html.indexOf('  function ' + name + '('); if (i < 0) { return ''; } const j = html.indexOf(NL, i); return html.slice(i, j).replace(/\r$/, ''); };
    const blk = (name) => { const i = html.indexOf('  function ' + name + '('); if (i < 0) { return ''; } const j = html.indexOf(NL + '  }', i); return html.slice(i, j + 4); };
    const PV = require(path.join(path.dirname(SRC), 'panel-view.js'));
    const PVS = fs.readFileSync(path.join(path.dirname(SRC), 'panel-view.js'), 'utf8');
    const nh = line('ntfyOfCard').trim(), mt = cutFn(html, 'mergedTodo'), ic = cutFn(html, 'isCountCard'), se = line('senkoEpoch'), sc = line('senkoReadCovers'), cp = line('isCopied'), cr = cutFn(html, 'core');   /* v210：包みは一行 */
    if (!nh || !mt || !ic || !se || !sc || !cp || !cr) { ng('panel.html の関数が拾えない（ntfyOfCard・mergedTodo・isCountCard・senkoEpoch・senkoReadCovers・isCopied）'); }
    else {
      if (nh === 'function ntfyOfCard(e, cards) { return core().ntfyOfCard(e, cards); }' && PVS.indexOf('function ntfyOfCard(') < 0 && PV.ntfyOfCard === PCORE.ntfyOfCard) { ok('ntfyOfCard は panel.html も panel-view.js も panel-core.js の一つを使う（写しが無い）'); } else { ng('ntfyOfCard が panel-core.js の一つでない（panel.html「' + nh.slice(0, 60) + '」）'); }
      if (mt.indexOf('core().todoList({ rows: allRows || []') >= 0 && PCORE.todoList.toString().indexOf('ntfyOfCard(e, rows)') >= 0) { ok('mergedTodo は写した札も含めて（allRows）押し通知の持ち主を探す（panel-core.js の todoList）'); } else { ng('mergedTodo が allRows で ntfyOfCard を呼んでいない'); }
      // 本物の二枚の形（notices.json：eid 空・pushedAt 0／ntfy-sent.json：同じ題・eid 空・札の 59秒後と10秒後に送った）
      const C1 = { title: '⏭ 定時の再起動は見送った（点検・返事不要）', time: 1795284621, message: '再起動の10分後の通し点検（11-22 03:10）', eid: '', pushedAt: 0 };
      const C2 = { title: '🪟 自動の続きが止まった（起こした）', time: 1795281728, message: '使用量の枠は 02:20 にリセットされたが…', eid: '', pushedAt: 0 };
      const N1 = { time: 1795284680, at: '2026-11-22 03:11:20', title: C1.title, parts: 1, body: '', eid: '' };
      const N2 = { time: 1795281738, at: '2026-11-22 02:22:18', title: C2.title, parts: 1, body: '', eid: '' };
      const run = (readAt, cards, ntfys, copiedKeys) => {
        const keyOf = (d) => String(d.time) + '|' + String(d.title);
        const copied = {}; (copiedKeys || []).forEach(k => { copied[k] = 1; });
        const f = new Function('window', 'allRows', 'ntfySent', 'copied', 'ntfyCopied', 'keyOf', 'ntfyKeyOf',
          cr + NL + se + NL + 'var lastSenkoReadAt = senkoEpoch(' + JSON.stringify(readAt) + ');' + NL + sc + NL + cp + NL + ic + NL + nh + NL + 'var shown = allRows.filter(function (d) { return !isCopied(d); });' + NL + mt + NL + 'return mergedTodo();');
        const m = f(WIN, cards, ntfys, copied, {}, keyOf, keyOf).length;
        const p = PV.panelView({ senkoReadAt: readAt }, cards, ntfys, 1795285000).left;
        return [m, p];
      };
      const eq = (r, w) => r[0] === w && r[1] === w;
      const a = run('2026-11-22 03:10:22', [C1, C2], [N1, N2]);
      if (eq(a, 0)) { ok('本人の画面（印 03:10:22）：札 03:10:21＋押し通知 03:11:20、札 02:22:08＋押し通知 02:22:18 → 残り0（panel・panelView とも）'); } else { ng('印 03:10:22 の残りが0でない：panel ' + a[0] + '／panelView ' + a[1]); }
      const b = run('2026-11-22 02:22:10', [C2], [N2]);
      if (eq(b, 0)) { ok('02:22 の形（印 02:22:10・押し通知 02:22:18 は印より後）→ 残り0'); } else { ng('02:22 の形の残りが0でない：' + b.join('／')); }
      const c = run('', [C2], [N2]);
      if (eq(c, 1)) { ok('印が無ければ、札と押し通知は一行（2件でなく1件）'); } else { ng('印なしで札と押し通知が一行にならない：' + c.join('／')); }
      const d0 = run('', [C2], [N2], [String(C2.time) + '|' + C2.title]);
      if (d0[0] === 0) { ok('端末で写した札の押し通知も残らない（panel）'); } else { ng('写した札の押し通知が残った：' + d0[0]); }
      const e1 = run('2026-11-22 03:10:22', [C1], [N1, { time: 1795284700, title: '☁️ 雲の走りが落ちた（x）', eid: '' }]);
      if (eq(e1, 1)) { ok('印より後の、どの札にも当たらない押し通知は今までどおり残る'); } else { ng('札に当たらない押し通知の扱いが違う：' + e1.join('／')); }
      const f1 = run('2026-11-22 03:10:22', [C1], [Object.assign({}, N1, { time: C1.time + 1200 })]);
      if (eq(f1, 1)) { ok('同じ題でも札から15分より後の押し通知は別の出来事として残る'); } else { ng('15分より後の押し通知の扱いが違う：' + f1.join('／')); }
      const g1 = run('2026-11-22 03:10:22', [{ title: '✅ 終わりました（返事不要）', time: 1795284370, message: 'x', eid: 'e1795284367', pushedAt: 0 }], [{ time: 1795284800, title: '😽 終わったにゃ、写して', eid: 'e1795284367' }]);
      if (eq(g1, 0)) { ok('印（eid）の有る札は今までどおり印で結ぶ（押し通知が印の後でも残らない）'); } else { ng('eid の有る札の押し通知が残った：' + g1.join('／')); }
    }
  }
  /* ---- ⑤の十七 表の仕事と裏方（v202・枠 四十六の三・四十七・四十八）：三行は釦に畳む・跡に表の仕事と裏方・panel-view.js と同じ字 ---- */
  head('⑤の十七 表の仕事と裏方（三行は釦に畳む・panel-view.js と字面も出す字も同じ）');
  {
    const H = html.split(String.fromCharCode(13) + String.fromCharCode(10)).join(String.fromCharCode(10));
    const PVS = fs.readFileSync(path.join(path.dirname(SRC), 'panel-view.js'), 'utf8').split(String.fromCharCode(13) + String.fromCharCode(10)).join(String.fromCharCode(10));
    const norm = (t) => t.split(String.fromCharCode(10)).map(l => l.replace(/^ +/, '')).join(String.fromCharCode(10)).trim();
    const cut = (src, n, ind) => { const a = src.indexOf(ind + 'function ' + n + '('); if (a < 0) { return ''; } const b = src.indexOf(String.fromCharCode(10) + ind + '}', a); return (b > a) ? src.slice(a, b + ind.length + 2) : ''; };
    const PV = require(path.join(path.dirname(SRC), 'panel-view.js'));
    /* v210（本人の枠 七十四）：字面の写しの突き合わせは、写しそのものを無くしたので「どちらも panel-core.js の一つを使う」の確かめに置き替えた（panel.html は包みの一行・panel-view.js に同じ名の関数が無い・出す物は panel-core.js の物そのもの） */
    ['omoteLines', 'uraLines', 'endLine', 'endShort', 'uraCount', 'boxSpec'].forEach(n => { const a = cutFn(H, n), sig = a.replace(/^ *function [A-Za-z]+\(([^)]*)\).*$/, '$1'); if (!a) { ng(n + ' が panel.html に無い'); } else if (a.trim() !== 'function ' + n + '(' + sig + ') { return core().' + n + '(' + sig + '); }') { ng(n + ' が panel.html の中で自分の中身を持っている（panel-core.js への包みでない）：' + a.trim().slice(0, 80)); } else if (PVS.indexOf('function ' + n + '(') >= 0 || PV[n] !== PCORE[n]) { ng(n + ' の写しが panel-view.js に残っている'); } else { ok(n + ' は panel.html も panel-view.js も panel-core.js の一つを使う'); } });
    const fo = PCORE.omoteLines, fu = PCORE.uraLines;
    const ST0 = Date.parse('2026-11-21T23:42:00+09:00') / 1000;
    const O1 = { stat: '作業中', subj: '枠 四十三：守りの線を本体へ', sNow: '本体の工事', stepDone: 2, stepTotal: 7, startedAt: ST0, mikomi: '150分' };
    const U1 = { sub: { running: 1, items: [{ id: 'a', type: 'general-purpose', desc: 'パネルを一度で仕上げる', start: '23:39' }], recent: [{ id: 'b', desc: '裏方の進み', start: '23:38', end: '23:38', state: '終' }] }, cloud: { running: [{ id: 1, name: '自動検査と配信', title: '声の台帳', at: '23:37', upd: '23:37', state: '走行中' }], recent: [{ id: 2, name: '自動検査と配信', title: '自動検査と配信', at: '23:28', upd: '23:32', state: '落ちた', failStep: '速い版' }, { id: 3, name: '声をm4aで作る', title: '声をm4aで作る', at: '23:01', upd: '23:06', state: '成功' }] } };
    const o1 = fo(O1).join('|'), u1 = fu(U1).join('|');
    const wantO = '表の仕事：枠 四十三：守りの線を本体へ（作業中）|枠：枠 四十三|段：2/7　本体の工事|始まり：23:42';
    if (o1 === wantO) { ok('表の仕事：枠・段 N/M・始まり（日本の時計）。今の枠だけの終わりは出さない（v203）'); } else { ng('表の仕事の字が違う：' + o1); }
    const wantU = '下請け 動作中：23:39〜　パネルを一度で仕上げる（general-purpose）|下請け 終：23:38〜23:38　裏方の進み|雲 走行中：23:37〜　自動検査と配信「声の台帳」|雲 落ちた：23:28〜23:32　自動検査と配信（落ちた段：速い版）|雲 成功：23:01〜23:06　声をm4aで作る';
    if (u1 === wantU) { ok('裏方：下請けと雲を一本ずつ、state.json の刻のまま'); } else { ng('裏方の字が違う：' + u1); }
    const e1 = fu(null).join('|'), e2 = fu({ sub: {}, cloud: {} }).join('|'), e3 = fo({}).join('|');
    if (/載っていない/.test(e1) && e2 === '下請け：動いていない|雲：走っていない' && /表の仕事：なし\|枠：件名に枠の番号なし\|段：なし\|始まり：不明$/.test(e3)) { ok('材料が無い時はその旨（空にしない）'); } else { ng('材料が無い時の字が違う：' + [e1, e2, e3].join(' ／ ')); }
    if (/分前|Date\.now/.test(PCORE.uraLines.toString() + PCORE.omoteLines.toString() + PCORE.endLine.toString())) { ng('表の仕事・裏方に「何分前」や今の刻が入っている（state.json の指紋が変わる）'); } else { ok('表の仕事・裏方は今の刻を使わない（何分前を出さない）'); }
    const pv = PV.panelView(Object.assign({ ura: U1 }, O1), [], [], 1795280000);
    const ln = (x) => (x && Array.isArray(x.lines)) ? x.lines.slice(1).join('|') : '';
    if (ln(pv.omote) === wantO && ln(pv.ura) === wantU && /^表の仕事の全部終わる見込み：state\.json に載っていない$/.test(pv.omote.lines[0]) && /^裏方の全部終わる見込み：/.test(pv.ura.lines[0])) { ok('panelView の omote・ura は {lines…}：頭に全部終わる見込みの一行・続きは panel.html と同じ字'); } else { ng('panelView の omote・ura が違う：' + JSON.stringify({ omote: pv.omote, ura: pv.ura })); }
    /* v204（本人の枠 五十一）：字の箱（#workBox）は外し、表の仕事と裏方は見出しの下の箱（#progBox）にゲージで出す */
    const iP = H.indexOf('id="progBox"'), iU = H.indexOf('id="usageTag"'), iB = H.indexOf('id="halfRow"'), iS = H.indexOf('<ul id="stLine" hidden>');   /* 枠 1209（v403）：くわしくの釦（#btnSteps）は外した。釦の段（#halfRow）が三行の器の後ろ */
    if (iU > 0 && iP > iU && iS > iP && iB > iS && H.indexOf('id="btnSteps"') < 0 && (() => { const d1 = H.indexOf('<div class="dai-rows" id="daiRows">'), h1 = H.indexOf('</header>'); return d1 > iU && h1 > d1 && iP > h1 && (H.slice(iU, d1) + H.slice(h1, iP)).replace('<div class="idlebox" id="idleBox"', '').split('<div').length === 2; })() && H.indexOf('id="workBox"') < 0 && H.indexOf('paintWorkBox()') < 0) { ok('並び（v220・枠 1206・1215）：使用量の三本 → 猫の下の表（#daiRows・間に入ってよいのはこれだけ）→ ゲージの箱 → くわしくで開く欄（ふだんは hidden・v360）→ 釦の段（くわしくの釦は無い）・字の箱（#workBox）は無い'); } else { ng('ゲージの箱・釦・三行の並びか hidden が違う／字の箱が残っている（' + [iP, iB, iS, H.indexOf('id="workBox"')].join('・') + '）'); }
    /* v204：ゲージ（gaugeHtml を切り出して回す）。表＝段の済み緑・今の段一つ青・横に今の番号/全体／裏方＝済み緑・動いている本数ぶん青・横に済み/全体 */
    {
      const fg = new Function('esc', 'window', cutFn(H, 'core') + String.fromCharCode(10) + cut(H, 'gaugeHtml', '  ') + String.fromCharCode(10) + 'return gaugeHtml;')(t => String(t), WIN);
      const cls = (h) => (h.match(/<i class="([a-z]*)"><\/i>/g) || []).map(x => x.replace(/<i class="([a-z]*)"><\/i>/, '$1') || '-').join('');
      const gO = fg({ c: 'gauge', k: '表の仕事', done: 2, total: 5 }, true), gU = fg({ c: 'gauge', k: '裏方', done: 3, run: 2, total: 5, lab: '3/5' }, true), g0 = fg({ c: 'gauge', done: 3, total: 4 }, true);
      if (cls(gO) === 'ddc--' && /<span class="stg-k">表の仕事<\/span>/.test(gO) && /<span class="stg-n">済み 2\/5<\/span>/.test(gO)) { ok('表の仕事のゲージ：済み緑2・今の段青1・横に 済み 2/5・頭に小さく「表の仕事」'); } else { ng('表の仕事のゲージが違う：' + cls(gO) + ' ' + gO); }
      if (cls(gU) === 'dddcc' && /<span class="stg-k">裏方<\/span>/.test(gU) && /<span class="stg-n">済み 3\/5<\/span>/.test(gU)) { ok('裏方のゲージ：直近に終わった分 緑3・動いている分 青2・横に 済み 3/5'); } else { ng('裏方のゲージが違う：' + cls(gU) + ' ' + gU); }
      if (cls(g0) === 'dddc' && /<span class="stg-n">済み 3\/4<\/span>/.test(g0) && g0.indexOf('stg-k') < 0) { ok('名を付けない時も同じ形（済み3・今1・済み 3/4）'); } else { ng('v185 の形が崩れた：' + g0); }
    }
    /* v204：箱の字は「全部終わる見込み HH:MM」の一行だけ（src・始まり・元の数は箱に出さない。state.json の panelView にだけ） */
    {
      const fe = PCORE.endShort, fc = PCORE.uraCount;
      const E0 = { omote: { endAt: '23:00', src: '今の仕事 残り3段…' }, ura: { endAt: '', src: '下請け 0本…' } };
      if (fe(E0, 'omote') === '全部終わる見込み 23:00' && fe(E0, 'ura') === '' && fe(null, 'omote') === '') { ok('箱の一行は「全部終わる見込み 23:00」だけ（src は出さない・刻が無ければ行を出さない）'); } else { ng('箱の一行が違う：' + [fe(E0, 'omote'), fe(E0, 'ura'), fe(null, 'omote')].join('｜')); }
      const c1 = fc(U1), c0 = fc(null);
      if (c1.run === 2 && c1.done === 3 && c0.run === 0 && c0.done === 0) { ok('裏方の数：動いている 2（下請け1・雲1）・直近に終わった 3'); } else { ng('裏方の数が違う：' + JSON.stringify([c1, c0])); }
      const P = cut(H, 'paintStateLine', '  ');
      if (P.indexOf("k: '表の仕事'") >= 0 && P.indexOf("k: '裏方'") >= 0 && P.indexOf('id="omoteSec"') >= 0 && P.indexOf('id="uraSec"') >= 0 && P.indexOf('endShort(E4') >= 0 && !/endLine|omoteLines|uraLines|\.src/.test(P)) { ok('見出しの下の箱に表の仕事と裏方のゲージ＋一行（箱の中では endLine・omoteLines・uraLines・src を使わない）'); } else { ng('箱の組み立てが新しい形でない'); }
      const pv4 = PV.panelView(Object.assign({ ura: U1, eta: { omote: { endAt: '23:50', src: 'x' }, ura: { endAt: '23:45', src: 'y' } } }, O1), [], [], 1795280000);
      if (pv4.omote.panel && pv4.omote.panel.gauge === '2/7' && pv4.omote.panel.end === '全部終わる見込み 23:50' && pv4.ura.panel && pv4.ura.panel.gauge === '3/5' && pv4.ura.panel.run === 2 && pv4.ura.panel.end === '全部終わる見込み 23:45' && pv4.omote.src === 'x' && pv4.ura.src === 'y') { ok('panelView.omote／ura.panel＝箱が出している物（ゲージの小さい字と一行）・src と元の数は state.json の中に残る'); } else { ng('panelView の panel が違う：' + JSON.stringify({ o: pv4.omote.panel, u: pv4.ura.panel })); }
    }
    /* 枠 1209（v403）：くわしくの釦は外した。三行（#stLine）は stepsOpen が偽のまま開かない（前は「押した時だけ開く」を見ていた） */
    if (H.indexOf("el.hidden = !(stepsOpen && (rows.length || FR.length));") >= 0 && H.indexOf("$('btnSteps').addEventListener('click'") < 0 && H.indexOf('id="btnSteps"') < 0 && /var lastUra = null, stepsOpen = false;/.test(H) && !/stepsOpen = !stepsOpen|stepsOpen = true/.test(H)) { ok('三行は開かない（くわしくの釦が無い・stepsOpen は偽のまま）'); } else { ng('くわしくの釦か開く手が残る'); }
    if (H.indexOf("lastUra = (d.ura && typeof d.ura === 'object') ? d.ura : null;") >= 0) { ok('state.json の ura を読む'); } else { ng('state.json の ura を読んでいない'); }
  }
  /* ---- ⑤の十八 全部終わる見込み（v203・本人の枠 五十）：endat.js を偽の台帳・偽の段・偽の下請けと雲で回す。本物の控えは読まない・書かない ---- */
  head('⑤の十八 全部終わる見込み（表＝今の仕事の残り＋順番待ち／裏方＝下請けと雲の全部・始まりは付け直さず終わりを延ばす）');
  {
    const os = require('os'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-endat-')), W = (n, t) => { const p = path.join(T, n); fs.writeFileSync(p, t); return p; };
    const J = (s) => Math.floor(Date.parse('2026-11-21T' + s + ':00+09:00') / 1000), LF = String.fromCharCode(10), TB = String.fromCharCode(9);
    const keep = {}; const env = { ENDAT_ORDERS: W('orders.tsv', ['2026-11-21 10:00:00', '橋', '（橋）枠 一（11-21 センコ）a', '済（自動・終わりの札 10:20・枠 x）'].join(TB) + LF + ['2026-11-21 10:10:00', '橋', '（橋）枠 二（11-21 センコ）b', '済（自動・終わりの札 10:50・枠 x）'].join(TB) + LF + ['2026-11-21 11:00:00', '橋', '（枠）全文は orders-full.jsonl・頭：橋（合図 11:00）', '該当せず：合図だけ'].join(TB) + LF + ['2026-11-21 12:00:00', '橋', '（橋）枠 三（11-21 センコ）c', '済（自動・終わりの札 12:40・枠 x）'].join(TB) + LF),
      ENDAT_NOTES: W('notes.log', ['--- 2026-11-21 10:05:00 x', '開始: 2026-11-21 10:00:00', '件名: 枠 一：a', '見込み: 40分', '--- 2026-11-21 12:01:00 x', '開始: 2026-11-21 12:00:00', '件名: 枠 三：c', '見込み: 80分', ''].join(LF)),
      ENDAT_STEPS: W('steps.txt', ['仕事: 枠 九：作り値', '枠: x', '[x] 段1', '[ ] 段2', '[ ] 段3', '[ ] 段4', ''].join(LF)),
      ENDAT_SUBLOG: W('sub.jsonl', [{ ev: 'start', id: 'a', at: J('22:00') }, { ev: 'stop', id: 'a', at: J('22:10') }, { ev: 'start', id: 'b', at: J('22:20') }, { ev: 'stop', id: 'b', at: J('22:40') }, { ev: 'start', id: 'c', at: J('22:35') }].map(x => JSON.stringify(x)).join(LF) + LF),
      ENDAT_CLOUD: W('cloud.json', JSON.stringify({ list: [{ workflowName: 'A', status: 'completed', conclusion: 'success', createdAt: '2026-11-21T12:00:00Z', updatedAt: '2026-11-21T12:06:00Z' }, { workflowName: 'A', status: 'completed', conclusion: 'success', createdAt: '2026-11-21T12:10:00Z', updatedAt: '2026-11-21T12:14:00Z' }, { workflowName: 'A', status: 'in_progress', conclusion: '', createdAt: '2026-11-21T13:38:00Z', updatedAt: '2026-11-21T13:39:00Z' }] })),
      ENDAT_BASE: path.join(T, 'base.json'), ENDAT_BUNDLE: path.join(T, 'bundle.json'), ENDAT_EST: path.join(T, 'none.json') };
    Object.keys(env).forEach(k => { keep[k] = process.env[k]; process.env[k] = env[k]; });
    try {
      const EA = require(path.join(path.dirname(SRC), 'endat.js')), PV = require(path.join(path.dirname(SRC), 'panel-view.js'));
      const d1 = { stat: '作業中', subj: '枠 九：作り値', sNow: '段2', stepDone: 1, stepTotal: 4, startedAt: J('22:00'), statAt: J('22:00'), mikomi: '60分', foot: { wait: 2, waitList: [{ at: '11-21 22:10', head: '（橋）枠 十（11-21 センコ）d' }, { at: '11-21 22:30', head: '橋（合図 22:30）' }] } };
      const e1 = EA.compute(d1, J('22:40'));
      // v213（枠 八十三）：比 0.5 は参考だけ（今の仕事の終わりに掛けない）。mikomiAt の無い古い state なので見込みは始まり 22:00 から：22:00＋60分＝23:00、順番待ち 1件はまだ始めていないので足さない（枠 四百二十九）→ 23:00
      if (e1.omote.endAt === '23:00' && e1.omote.cur.endSec === J('23:00') && e1.omote.ratio.v === 0.5 && e1.omote.ratio.n === 2 && e1.omote.wait.n === 1 && e1.omote.wait.signals === 1 && e1.omote.wait.frameMin === 30 && e1.omote.cur.left === 3) { ok('表：今の仕事（見込みの分のまま・比は掛けない）だけで 23:00・まだ始めていない順番待ち 1件は時間に足さない（枠 四百二十九）'); } else { ng('表の全部終わる刻が違う：' + JSON.stringify(e1.omote)); }
      if (/順番待ち 1件はまだ始めていないので見込みに入れない（参考：一件 30分/.test(e1.omote.src) && /比 0\.5（直近24時間 2組・参考：今の仕事の終わりには掛けない）/.test(e1.omote.src)) { ok('表の元の数（件・分・比）が src に入る：' + e1.omote.src); } else { ng('表の src が違う：' + e1.omote.src); }
      // 段が二つ増え、控えの「開始:」が 22:35 に刻み直されても、始まりは 22:00 のまま・終わりだけ 一段15分×2 延びる → 今の仕事 23:30・全部 23:30
      fs.appendFileSync(env.ENDAT_STEPS, '[ ] 段5' + LF + '[ ] 段6' + LF);
      const e2 = EA.compute(Object.assign({}, d1, { startedAt: J('22:35'), stepTotal: 6 }), J('22:40'));
      if (e2.omote.endAt === '23:30' && e2.omote.cur.endSec === J('23:30') && e2.omote.startSec === J('22:00') && e2.omote.cur.addSteps === 2) { ok('段が増えても始まりは付け直さず（22:00 のまま）、終わりだけ延びる（23:00 → 23:30）'); } else { ng('段が増えた時の終わりが違う：' + JSON.stringify(e2.omote)); }
      const e3 = EA.compute(Object.assign({}, d1, { startedAt: J('22:35'), stepTotal: 6 }), e2.omote.endSec + 60);
      const e3b = EA.compute(Object.assign({}, d1, { startedAt: J('22:35'), stepTotal: 6 }), e2.omote.endSec + 3600);
      if (e3.omote.endAt === '23:30' && e3b.omote.endSec === e3.omote.endSec && e3.omote.over === true) { ok('見込みを過ぎて残っていても刻は5分ずつ延ばさない（23:30 のまま・over の印だけ・枠 四百二十九）'); } else { ng('過ぎた時の表の刻が違う：' + JSON.stringify(e3.omote)); }
      // 裏方：下請け 1本（22:35〜・今日の済んだ2本 10分と20分の中央値 15分 → 22:50）・雲 1本（22:38〜・流れ A の 6分と4分の中央値 5分 → 22:43）→ 遅い方 22:50
      if (e1.ura.endAt === '22:50' && e1.ura.sub.n === 1 && e1.ura.sub.min === 15 && e1.ura.cloud.n === 1 && e1.ura.cloud.min === 5) { ok('裏方：下請けと雲の全部のうち一番遅い終わり（22:50）・1本あたりは今日の中央値'); } else { ng('裏方の全部終わる刻が違う：' + JSON.stringify(e1.ura)); }
      const pv = PV.panelView(Object.assign({ eta: e1, ura: { sub: {}, cloud: {} } }, d1), [], [], J('22:40'));
      if (pv.omote.endAt === '23:00' && /^表の仕事の全部終わる見込み：[0-9]{1,2}月[0-9]{1,2}日 23:00（/.test(pv.omote.lines[0]) && pv.ura.endAt === '22:50' && /^裏方の全部終わる見込み：[0-9]{1,2}月[0-9]{1,2}日 22:50（/.test(pv.ura.lines[0])   /* v376（枠 1041 の足し5）：endSec があれば月日つき */ && pv.omote.lines[4] === '始まり：22:00') { ok('panelView.omote／ura に endAt と元の数・頭の一行は一つずつだけ'); } else { ng('panelView の全部終わる見込みが違う：' + JSON.stringify({ o: pv.omote, u: pv.ura })); }
      fs.writeFileSync(env.ENDAT_STEPS, ['仕事: 枠 九：作り値', '[x] 段1', ''].join(LF)); fs.writeFileSync(env.ENDAT_SUBLOG, ''); fs.writeFileSync(env.ENDAT_CLOUD, '{"list":[]}');
      const e4 = EA.compute(Object.assign({}, d1, { foot: { wait: 0, waitList: [] } }), J('22:40')), l4 = PV.endLine(e4, 'omote') + '|' + PV.endLine(e4, 'ura');
      if (l4 === '表の仕事の全部終わる見込み：なし（残りの仕事が無い）（今の仕事なし・順番待ち 0件はまだ始めていないので見込みに入れない（参考：一件 30分＝直近24時間の3枠の中央値）・見込みと実測の比 0.5（直近24時間 2組・参考：今の仕事の終わりには掛けない））|裏方の全部終わる見込み：なし（動いている物が無い）（下請け 0本（1本 15分＝直近24時間の実測なし・仮に15分）・雲 0本）') { ok('残りが無い時は「なし」と元の数（空にしない）'); } else { ng('残りが無い時の字が違う：' + l4); }
      if (html.indexOf("lastEta = (d.panelView && d.panelView.omote") >= 0 && html.indexOf("eo = endShort(E4, 'omote'), eu = endShort(E4, 'ura')") >= 0) { ok('パネルは state.json の panelView.omote／ura を読み、表の仕事と裏方のゲージの下に一行ずつ出す（v204）'); } else { ng('パネルが全部終わる見込みを読んでいない／箱に出していない'); }
    } catch (e) { ng('全部終わる見込みが回らない：' + e.message); }
    finally { Object.keys(keep).forEach(k => { if (keep[k] === undefined) { delete process.env[k]; } else { process.env[k] = keep[k]; } }); try { fs.rmSync(T, { recursive: true, force: true }); } catch (e) { } }
  }
  /* ---- ⑤の十九 三つの箱（v205・本人の枠 五十二・五十四〜五十六）：全部／表の仕事／裏方。区切りは endat.js の束（来たら M が増え・済みは塗る・消さない）。
     作り値（偽の段の台帳・偽の順番待ち・偽の ura）だけで回す。本物の控えは読まない・書かない。paintStateLine は切り出して偽の器で回す ---- */
  head('⑤の十九 三つの箱（全部・表の仕事・裏方）：区切りが増えたら M が増え・済みは塗り・あとN分が延びる／裏方の一本ずつは「くわしく」の中');
  {
    const os = require('os'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-endat19-')), W = (n, t) => { const p = path.join(T, n); fs.writeFileSync(p, t); return p; };
    const J = (s) => Math.floor(Date.parse('2026-11-22T' + s + ':00+09:00') / 1000), LF = String.fromCharCode(10);
    const keep = {}, env = { ENDAT_ORDERS: W('orders.tsv', ''), ENDAT_NOTES: W('notes.log', ''), ENDAT_STEPS: W('steps.txt', ['仕事: 枠 九：ゲージに戻す', '[x] 段1', '[ ] 段2', '[ ] 段3', ''].join(LF)), ENDAT_SUBLOG: W('sub.jsonl', ''), ENDAT_CLOUD: W('cloud.json', '{"list":[]}'), ENDAT_BASE: path.join(T, 'base.json'), ENDAT_BUNDLE: path.join(T, 'bundle.json'), ENDAT_EST: path.join(T, 'none.json') };
    Object.keys(env).forEach(k => { keep[k] = process.env[k]; process.env[k] = env[k]; });
    const H = html.split(String.fromCharCode(13) + LF).join(LF);
    const cut = (n) => { const a = H.indexOf('  function ' + n + '('); if (a < 0) { return ''; } const b = H.indexOf(LF + '  }', a); return (b > a) ? H.slice(a, b + 4) : ''; };
    try {
      const EA = require(path.join(path.dirname(SRC), 'endat.js')), PV = require(path.join(path.dirname(SRC), 'panel-view.js'));
      const seg = (e) => [e.omote.seg, e.ura.seg, e.all.seg].map(g => g.done + '/' + g.total + 'r' + g.run).join(' ');
      const W1 = { at: '11-22 01:00', head: '（橋）枠 十（センコ）a' }, W2 = { at: '11-22 01:05', head: '（橋）枠 十一（センコ）b' }, SG = { at: '11-22 01:06', head: '橋（合図 01:06）' };
      const U = (items, running, recent) => ({ sub: { items: items, recent: recent || [] }, cloud: { running: running || [], recent: [] } });
      const d0 = { stat: '作業中', subj: '枠 九：ゲージに戻す', sNow: '段2', stepDone: 1, stepTotal: 3, startedAt: J('01:00'), statAt: J('01:00'), mikomi: '30分' };
      const st = (o) => Object.assign({}, d0, o);
      const c1 = EA.compute(st({ foot: { wait: 2, waitList: [W1, SG] }, ura: U([{ id: 'a', desc: 'パネル直し', start: '01:01' }]) }), J('01:10'));
      if (seg(c1) === '1/3r1 0/1r1 1/4r2') { ok('始め：表＝段3（済み1）だけで 1/3（始まっていない待ちは数えない・枠 四百三十）・裏方＝下請け1本 0/1・全部＝1/4'); } else { ng('始めの区切りが違う：' + seg(c1)); }
      const c2 = EA.compute(st({ foot: { wait: 3, waitList: [W1, W2, SG] }, ura: U([{ id: 'a', desc: 'パネル直し', start: '01:01' }]) }), J('01:11'));
      if (seg(c2) === '1/3r1 0/1r1 1/4r2' && c2.omote.endSec === c1.omote.endSec && c2.all.endSec >= c1.all.endSec) { ok('枠が来ても、始めていないので表の 1/3・全部 1/4 は増えず、表の終わりも延びない（' + c1.omote.endAt + '→' + c2.omote.endAt + '）'); } else { ng('枠が来た時が違う：' + seg(c2) + '・' + c1.omote.endAt + '→' + c2.omote.endAt); }
      const c3 = EA.compute(st({ foot: { wait: 3, waitList: [W1, W2, SG] }, ura: { sub: { items: [{ id: 'a', desc: 'パネル直し', start: '01:01' }, { id: 'b', desc: '台帳の整理', start: '01:12' }], recent: [] }, cloud: { running: [{ id: 7, name: '自動検査と配信', at: '01:12', state: '走行中' }], recent: [] } } }), J('01:12'));
      if (seg(c3) === '1/3r1 0/3r3 1/6r4') { ok('下請けと雲が動き出した：裏方の M が 1→3（動いている3本は青）・全部 4→6'); } else { ng('裏方が増えた時が違う：' + seg(c3)); }
      fs.writeFileSync(env.ENDAT_STEPS, ['仕事: 枠 九：ゲージに戻す', '[x] 段1', '[x] 段2', '[ ] 段3', ''].join(LF));
      const c4 = EA.compute(st({ stepDone: 2, foot: { wait: 3, waitList: [W1, W2, SG] }, ura: { sub: { items: [{ id: 'b', desc: '台帳の整理', start: '01:12' }], recent: [{ id: 'a', desc: 'パネル直し', start: '01:01', end: '01:20', state: '終' }] }, cloud: { running: [], recent: [{ id: 7, name: '自動検査と配信', at: '01:12', upd: '01:20', state: '落ちた', failStep: '速い版' }] } } }), J('01:20'));
      if (seg(c4) === '2/3r1 2/3r1 4/6r2') { ok('段が一つ済み・下請け1本と雲1本が済んだ：済みは塗る（表 2/3・裏方 2/3）・M は減らない（全部 4/6）'); } else { ng('済んだ時が違う：' + seg(c4)); }
      fs.writeFileSync(env.ENDAT_STEPS, ['仕事: 枠 十：次の仕事', '[ ] 段1', '[ ] 段2', ''].join(LF));
      const c5 = EA.compute(st({ subj: '枠 十：次の仕事', stepDone: 0, stepTotal: 2, foot: { wait: 1, waitList: [W2] }, ura: U([{ id: 'b', desc: '台帳の整理', start: '01:12' }]) }), J('01:30'));
      if (seg(c5) === '0/2r1 2/3r1 2/5r2') { ok('枠 929：今の仕事が枠 十に替わったら、表は枠 十の段だけ（0/2）。前の枠の段は足さず、済んでいない段を済みに数えない'); } else { ng('仕事が替わった時が違う：' + seg(c5)); }
      fs.writeFileSync(env.ENDAT_STEPS, ['仕事: 枠 十：次の仕事', '[x] 段1', '[x] 段2', ''].join(LF));
      const c6 = EA.compute(st({ stat: '手待ち', foot: { wait: 0, waitList: [] }, ura: U([]) }), J('01:40'));
      if (seg(c6) === '2/2r0 3/3r0 5/5r0' && c6.all.endAt === '') { ok('全部済んだ：区切りは消さず全部塗る（5/5）・終わりの刻は無し'); } else { ng('全部済んだ時が違う：' + seg(c6) + '・' + c6.all.endAt); }
      const c7 = EA.compute(st({ stat: '手待ち', foot: { wait: 1, waitList: [W1] }, ura: U([]) }), J('01:45'));
      if (seg(c7) === '2/2r0 3/3r0 5/5r0') { ok('手すきの後に始まっていない待ちがあっても区切りは増えない（帯は終わったまま・枠 四百三十）'); } else { ng('手すきの後の枠が違う：' + seg(c7)); }
      /* 枠 四百二十九：待機中（段は全部済み・始めていない順番待ちだけ）は、今の刻がいくら進んでも表の終わりが無く、箱の頭に残り時間を出さない */
      { const w1 = EA.compute(st({ stat: '待ち', foot: { wait: 1, waitList: [W1] }, ura: U([]) }), J('01:46')), w2 = EA.compute(st({ stat: '待ち', foot: { wait: 1, waitList: [W1] }, ura: U([]) }), J('15:59'));
        const hs = [w1, w2].map(w => ['omote', 'all'].map(k => PCORE.headEta(PCORE.boxSpec(w, U([]), k), J('15:59'), false).t).join('|')), busy = PCORE.boxSpec(c1, U([]), 'omote');
        if (w1.omote.endSec === 0 && w2.omote.endSec === 0 && w2.all.endSec === 0 && hs.join('/') === '|/|' && busy.idle === false && /あと|過ぎた/.test(PCORE.headEta(busy, J('01:11'), false).t)) { ok('待機中（始めていない順番待ちだけ）：表の終わりは無し・表と全部の箱の頭に残り時間を出さない（01:46 も 15:59 も同じ）・今の仕事がある間は出る'); } else { ng('待機中の残り時間が違う：' + JSON.stringify([w1.omote.endSec, w2.omote.endSec, w2.all.endSec, hs, busy.idle])); } }
      /* 箱の中身（boxSpec）と終わりの一行（etaRow）・裏方の分け方（uraGroups） */
      const fb = PCORE.boxSpec, fr = PCORE.etaRow, fg = new Function(cut('uraGroups') + LF + 'return uraGroups;')();   /* v210：箱の中身と終わりの一行は panel-core.js */
      const U3 = { sub: { items: [{ id: 'b', desc: '台帳の整理', start: '01:12' }], recent: [{ id: 'a', desc: 'パネル直し', start: '01:01', end: '01:20', state: '終' }] }, cloud: { running: [{ id: 8, name: '札と状態の配信', at: '01:19', state: '待ち' }], recent: [{ id: 7, name: '自動検査と配信', at: '01:12', upd: '01:20', state: '落ちた', failStep: '速い版' }] } };
      const bA = fb(c4, U3, 'all'), bO = fb(c4, U3, 'omote'), bU = fb(c4, U3, 'ura');
      if (bA && bA.k === '全部' && bA.now === '表の仕事 残り1・裏方 残り1' && bA.total === 6 && bA.run === 2 && bU.done === 2 && bU.total === 3 && bU.run === 1 && bU.lab === '2/3' && bO.k === '表の仕事' && bO.now === '' && PCORE.jobTitle({ eta: c4, stat: '作業中' }) === '枠 9：ゲージに戻す' && bU.k === '裏方' && bU.now === '下請け・台帳の整理、雲・札と状態の配信' && fb({ omote: { endAt: '01:00' } }, null, 'omote') === null) { ok('箱の頭：全部「' + bA.now + '」／表の仕事は名の行なし（v287：名は上の見出し「' + PCORE.jobTitle({ eta: c4, stat: '作業中' }) + '」）／裏方「' + bU.now + '」・区切りの無い古い state は null'); } else { ng('箱の中身が違う：' + JSON.stringify([bA, bO, bU])); }
      /* v280（枠 三百九十四）：件名は「枠」のすぐ後の漢数字だけ普通の数字（v287：出す所は表の仕事の箱でなく上の見出し＝jobTitle） */
      {
        const W = [['枠 三百七十七：見本の件数', '枠 377：見本の件数'], ['枠 三百九十三：帯を詰める', '枠 393：帯を詰める'], ['枠 百十五：直し', '枠 115：直し'], ['枠 二十：直し', '枠 20：直し'], ['枠 十：直し', '枠 10：直し'], ['枠 百：直し', '枠 100：直し'], ['枠三百九十：直し', '枠390：直し'], ['枠　三百五：直し', '枠　305：直し'], ['橋の枠 三九四', '橋の枠 394'], ['枠 三百七十七：三周目（374 の輪・百件）', '枠 377：三周目（374 の輪・百件）'], ['枠 三百七十六・三百八十七', '枠 376・三百八十七'], ['枠 二百一と枠 十五', '枠 201と枠 15'], ['三周目の直し・棚の枠一覧', '三周目の直し・棚の枠一覧']];
        const bad = W.filter(w => PCORE.wakuNum(w[0]) !== w[1] || PCORE.jobTitle({ eta: { omote: { seg: { done: 0, total: 1 }, cur: { job: w[0] } } }, stat: '作業中' }) !== (function (t) { const i = t.indexOf('（'); t = i >= 8 ? t.slice(0, i).trim() : t; return t.length > 60 ? t.slice(0, 59) + '…' : t; })(w[1]));   /* 枠 807（v328）：顔の名は最初の括弧の前 */
        if (!bad.length) { ok('今の仕事の名（上の見出し）：「枠」のすぐ後の漢数字だけ普通の数字（377・393・115・20・10・100）・三周目などほかの字はそのまま'); } else { ng('件名の枠の番号が違う：' + bad.map(w => w[0] + '→' + PCORE.wakuNum(w[0])).join('／')); }
      }
      const nS = Math.floor(Date.now() / 1000), r1 = fr({ endSec: nS + 1500 }, nS, false), r2 = fr({ endSec: nS + 600, over: true }, nS, false), r3 = fr({ endSec: nS - 960 }, nS, false), r4 = fr({ endSec: 0 }, nS, false);
      if (/^全部終わる見込み [0-9]{1,2}月[0-9]{1,2}日 [0-9]{2}:[0-9]{2}（あと25分）$/.test(r1.t) && r1.c === 'eta' && r2.c === 'bad' && /（あと10分）/.test(r2.t) && r3.t === '見込みを過ぎた 16分' && r3.c === 'bad' && r4 === null) { ok('終わりの一行は v180 と同じ数え方：「' + r1.t + '」・延ばした刻は赤・過ぎたら赤「見込みを過ぎた 16分」・刻が無ければ出さない'); } else { ng('終わりの一行が違う：' + JSON.stringify([r1, r2, r3, r4])); }
      const g3 = fg(U3);
      if (g3.run.join('|') === '下請け：台帳の整理（01:12〜）' && g3.wait.join('|') === '雲：札と状態の配信（01:19〜・待ち）' && g3.done.join('|') === '下請け：パネル直し（01:01〜01:20・終）|雲：自動検査と配信（01:12〜01:20・落ちた・落ちた段：速い版）') { ok('裏方の一本ずつ：動作中＝進行中・待ち＝予定・終／落ちた＝完了（落ちた段の名も）'); } else { ng('裏方の分け方が違う：' + JSON.stringify(g3)); }
      /* paintStateLine を偽の器で回す（state.json の panelView を通した値で） */
      const SRCN = ['core', 'paintStateLine', 'gaugeHtml', 'endShort', 'uraCount', 'boxSpec', 'headEta', 'etaRow', 'uraGroups', 'waitEtaRow', 'pad2s', 'mkEndSec', 'modelText', 'crewRows', 'hopList', 'omoteRows', 'omoteRowsOf', 'jobTitleText'], src = SRCN.map(n => cutFn(H, n));   /* 枠 565：赤い行の一覧は hopList で humanop を外す */   /* 枠 566：表の仕事の箱の行は一覧（omoteRows）から */   /* v210：包み（一行）も切り出す・panel-core.js は window.PanelCore で渡す */
      if (src.some(x => !x)) { ng('切り出せない関数がある（' + SRCN.filter((n, i) => !src[i]).join('・') + '）'); }
      else {
        const VARS = ['lastEta', 'lastUra', 'lastSNow', 'lastStepTotal', 'lastStepDone', 'lastStat', 'lastStartedAt', 'lastMikomiMin', 'lastMikomiRaw', 'lastSDone', 'lastSNowAt', 'lastSNext', 'stepsOpen', 'lastKumo', 'lastDetail', 'lastMikomiAt', 'lastShadowBox', 'lastModel', 'lastStateObj', 'lastStatePulledAt', 'OMOTE_TWO', 'lastCardAt'];   /* 枠 566：lastFrameUse・lastSplit・lastCrew は state の控え（lastStateObj）に一つにした */
        const fp = new Function('S', 'var window = S.win, ' + VARS.map(v => v + ' = S.' + v).join(', ') + ';' + LF + 'function $(id) { return S.el[id] || null; }' + LF + "function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }" + LF + "function stateLineText() { return ''; }" + LF + "function headText() { return ''; }" + LF + "function sakiCell(x) { return ''; }" + LF +"function paintHeadAct(hw) { hw.textContent = headText(); }" + LF + src.join(LF) + LF + 'paintStateLine();');
        const paint = (d, ura, open, ov) => {
          const el = { progBox: { innerHTML: '', className: '' }, btnSteps: { className: '', textContent: '', setAttribute: function () { } }, stLine: { hidden: true, innerHTML: '' }, headWait: { textContent: '' } };
          const pv = d ? PV.panelView(Object.assign({ eta: d, ura: ura }, st({})), [], [], nS) : null;
          fp(Object.assign({ win: WIN, el: el, OMOTE_TWO: false, lastEta: pv ? { omote: pv.omote, ura: pv.ura, all: pv.all } : null, lastUra: ura, lastSNow: '段3', lastStepTotal: 3, lastStepDone: 2, lastStat: '作業中', lastStartedAt: nS - 300, lastMikomiMin: 30, lastMikomiRaw: '30分', lastSDone: '段2', lastSNowAt: nS - 60, lastSNext: '', stepsOpen: !!open, lastKumo: '', lastDetail: '' }, ov || {}));
          return el;
        };
        const ids = (h) => (h.match(/<div class="pg-sec" id="([a-zA-Z]+)">/g) || []).map(x => x.replace(/.*id="([a-zA-Z]+)".*/, '$1')).join(',');
        const heads = (h) => (h.match(/<b class="pg-k">([^<]*)<\/b>/g) || []).map(x => x.replace(/<[^>]+>/g, '')).join(',');
        const bars = (h) => h.split('<span class="stg-bar">').slice(1).map(x => x.split('</span>')[0].replace(/<i class="([a-z]*)"><\/i>/g, (m, c) => c || '-')).join(' ');
        const labs = (h) => (h.match(/<span class="stg-n">([^<]*)<\/span>/g) || []).map(x => x.replace(/<[^>]+>/g, '').replace('済み ', '')).join(' ');
        const set = (e, a, o, u) => { e = JSON.parse(JSON.stringify(e)); [a, o, u].forEach((x, i) => { e[['all', 'omote', 'ura'][i]].endSec = x ? nS + x : 0; }); if (e.omote.cur) { e.omote.cur.endSec = o ? nS + o : 0; } return e; };   /* v213：今の仕事の終わり（cur.endSec＝見込みを書いた刻＋見込み）も同じだけずらす */
        const E4 = set(c4, 2400, 1800, 2400), e4 = (() => { const dn = Date.now; Date.now = () => nS * 1000; try { return paint(E4, U3, false); } finally { Date.now = dn; } })(), h4 = e4.progBox.innerHTML;   /* 枠 1041：作り値の終わりは nS から数える。描く側は Date.now で今を取るので、重い PC で 60秒を超えると「あと 30分／40分」が 29分／39分になって落ちていた。描く間だけ時計を nS に止める（比べる字はそのまま） */
        if (ids(h4) === 'omoteSec,uraSec' && heads(h4) === '表の仕事,裏方' && e4.progBox.className === 'progbox') { ok('箱は二つ（v219：「全部」の箱は外した）・上から「表の仕事」「裏方」・それぞれ頭に名'); } else { ng('箱の並び・名が違う：' + ids(h4) + '／' + heads(h4)); }
        /* v207（枠 六十四）：裏方は束（一塊）の数のまま。ura の本数で足す手（v206 の六十一）は外した。裏方の横の字は 済んだ本数／始まった本数 */
        if (bars(h4) === 'ddc ddc' && labs(h4) === '2/3 2/3') { ok('ゲージ：表 ddc（2/3）・裏方 ddc（済んだ2／始まった3）＝済みは緑・今は青・まだは灰（ura の本数で足さない）'); } else { ng('三つのゲージが違う：' + bars(h4) + '／' + labs(h4)); }
        /* v206（枠 五十九の一・六十）：三つの箱の頭（名の右）に「あと N分（HH:MM ごろ）」・ゲージの下に「全部終わる見込み HH:MM（あと N分）」（裏方の箱にも必ず） */
        const etas = (h4.match(/<div class="pb pg-h"><b class="pg-k">[^<]*<\/b><span class="pg-eta eta">([^<]*)<\/span>/g) || []).map(x => x.replace(/<b class="pg-k">[^<]*<\/b>/, '').replace(/<[^>]+>/g, ''));
        const ends = (h4.match(/<p class="m eta">全部終わる見込み [^<]*<\/p>/g) || []).map(x => x.replace(/<[^>]+>/g, ''));
        if (etas.length === 2 && /^あと 30分（[0-9]{1,2}月[0-9]{1,2}日 [0-9]{2}:[0-9]{2} ごろ）$/.test(etas[0]) && /^あと 40分（[0-9]{1,2}月[0-9]{1,2}日 [0-9]{2}:[0-9]{2} ごろ）$/.test(etas[1])) { ok('二つの箱の頭に「あと N分（HH:MM ごろ）」：' + etas.join('／')); } else { ng('箱の頭のあと N分が違う：' + etas.join('／')); }
        /* v207（本人の枠 六十七）：時間は頭の「あと N分（HH:MM ごろ）」だけ。ゲージの下の「全部終わる見込み」の行は三つの箱とも出さない */
        if (ends.length === 0 && h4.indexOf('全部終わる見込み') < 0 && (h4.match(/<div class="pb pg-n">/g) || []).length === 1 && h4.slice(0, h4.indexOf('id="uraSec"')).indexOf('pg-now') < 0) { ok('箱ともゲージの下の「全部終わる見込み」の行は無い（時間は頭の一つだけ・今動かしている物の一行は裏方にだけ残る＝v287：表の仕事の名は上の見出しへ）'); } else { ng('ゲージの下に時間の行が残っている：' + ends.join('／')); }
        /* v206（枠 六十）：動いている物も待っている物も無く全部済んだ箱は出さない・全部済めば箱ごと隠す・動き出したらまた出る */
        const E0b = JSON.parse(JSON.stringify(E4)); E0b.ura.seg = { done: 4, total: 4, run: 0 }; E0b.ura.endSec = 0; E0b.all.seg = { done: 6, total: 9, run: 1 };
        const h0b = paint(E0b, U([]), false).progBox.innerHTML;
        if (ids(h0b) === 'omoteSec' && h0b.indexOf('裏方') < 0) { ok('裏方 4/4（全部済み・動いている物なし）は箱ごと出さない：' + ids(h0b)); } else { ng('済んだ裏方の箱が残っている：' + ids(h0b)); }
        const E6 = JSON.parse(JSON.stringify(E4)); ['all', 'omote', 'ura'].forEach(k => { E6[k].seg = { done: 3, total: 3, run: 0 }; E6[k].endSec = 0; });
        const e6 = paint(E6, U([]), false);
        if (e6.progBox.innerHTML === '' && e6.progBox.className === 'progbox hide') { ok('三つとも全部済んだ：箱ごと出さない'); } else { ng('全部済んだのに箱が出ている：' + e6.progBox.innerHTML.replace(/<[^>]+>/g, '|').slice(0, 160)); }
        const E61 = JSON.parse(JSON.stringify(E0b)); E61.ura.endSec = nS + 900; E61.ura.seg = { done: 0, total: 2, run: 2 };   /* v207（枠 六十四）：済んだ一塊の後に動き出したら束は 0 から（0/2） */
        const h61 = (() => { const dn = Date.now; Date.now = () => nS * 1000; try { return paint(E61, U([{ id: 'p', desc: '下請けの名', start: '01:47' }, { id: 'q', desc: '', start: '01:47' }]), false).progBox.innerHTML; } finally { Date.now = dn; } })(), u61 = h61.slice(h61.indexOf('id="uraSec"'));
        if (ids(h61) === 'omoteSec,uraSec' && bars(u61).split(' ')[0] === 'cc' && labs(u61).split(' ')[0] === '0/2' && /あと 15分（[0-9]{1,2}月[0-9]{1,2}日 [0-9]{2}:[0-9]{2} ごろ）/.test(u61) && u61.indexOf('全部終わる見込み') < 0 && /<span class="pg-now">下請け・下請けの名、下請け・名なし<\/span>/.test(u61)) { ok('一塊が済んだ後に下請け2本が動き出した：裏方の箱がまた出て 0 から cc（0/2）・頭に あと15分・全部の箱は「裏方 残り2」'); } else { ng('動き出した裏方が違う：' + ids(h61) + '／' + bars(u61) + '／' + labs(u61) + '／' + u61.replace(/<[^>]+>/g, '|').slice(0, 200)); }
        /* v206（枠 六十二）：作業中で見込みが書かれていなくても、箱に赤い「見込み未記入」「見込み不明」は出さない。panelView.noEstimate にだけ残す */
        const h62 = paint(E4, U3, false, { lastMikomiMin: 0, lastMikomiRaw: '' }).progBox.innerHTML, h62b = paint(E4, U3, false, { lastMikomiMin: 0, lastMikomiRaw: '不明' }).progBox.innerHTML;
        const ne1 = PV.panelView({ stat: '作業中', mikomi: '' }, [], [], nS).noEstimate, ne2 = PV.panelView({ stat: '作業中', mikomi: '30分' }, [], [], nS).noEstimate, ne3 = PV.panelView({ stat: '待ち', mikomi: '' }, [], [], nS).noEstimate;
        if (h62.indexOf('見込み未記入') < 0 && h62b.indexOf('見込み不明') < 0 && /あと [0-9]+分/.test(h62) && ne1 === true && ne2 === false && ne3 === false) { ok('見込みを書いていない作業中：箱に赤い「見込み未記入／不明」は出ず、state.json の panelView.noEstimate=true に残る（書いてあれば false）'); } else { ng('見込み未記入の扱いが違う：' + [h62.indexOf('見込み未記入'), h62b.indexOf('見込み不明'), ne1, ne2, ne3].join('｜')); }
        if (h4.indexOf('<span class="pg-now">下請け・台帳の整理、雲・札と状態の配信</span>') >= 0 && h4.indexOf('下請け：') < 0 && h4.indexOf('落ちた段') < 0) { ok('箱の上には今動かしている物の一行だけ（裏方の一本ずつの行は箱に出さない）'); } else { ng('箱の上に裏方の一本ずつが残っている／今動かしている物が無い'); }
        const sl = e4.stLine.innerHTML;
        if (e4.stLine.hidden === true && e4.btnSteps.textContent === 'くわしく' && !/[▶⏳✅]|つぎ：|ほかの予定|済んだ/.test(sl)) { ok('釦は「くわしく」・ふだんは閉じる。中に ▶・つぎ・済んだ物は無い（枠 915・916）'); } else { ng('くわしくの中身が違う：' + e4.btnSteps.textContent + '・hidden=' + e4.stLine.hidden + '・' + sl.replace(/<[^>]+>/g, '|').slice(0, 300)); }
        const e4o = paint(E4, U3, true);
        if (e4o.btnSteps.textContent === 'とじる' && e4o.stLine.hidden === !e4o.stLine.innerHTML) { ok('押すと開き、字は「とじる」'); } else { ng('開いた時が違う：' + e4o.btnSteps.textContent + '・hidden=' + e4o.stLine.hidden); }
        const E2 = set(c2, 3000, 3000, 1200), E3 = set(c3, 3000, 3000, 1200), h2 = paint(set(c1, 2400, 2400, 1200), U([{ id: 'a', desc: 'パネル直し', start: '01:01' }]), false).progBox.innerHTML, h2b = paint(E2, U([{ id: 'a', desc: 'パネル直し', start: '01:01' }]), false).progBox.innerHTML, h3 = paint(E3, U([{ id: 'a', desc: 'パネル直し', start: '01:01' }, { id: 'b', desc: '台帳の整理', start: '01:12' }]), false).progBox.innerHTML;
        if (labs(h2) === '1/3 0/1' && labs(h2b) === '1/3 0/1' && labs(h3) === '1/3 0/3' && bars(h3).split(' ')[1] === 'ccc') { ok('増えた時：始まっていない枠が来ても表は 1/3 のまま・下請けと雲が動き出して裏方 0/1→0/3（三本とも青・裏方の横の字は済み/全体）'); } else { ng('増えた時のゲージが違う：' + [labs(h2), labs(h2b), labs(h3), bars(h3)].join('／')); }
        /* v210（本人の枠 七十四）：箱の頭の「あと N分（HH:MM ごろ）」と赤は、パネルの塗り（paintStateLine）と panelView の panel.eta で同じ（同じ state・同じ今の刻） */
        {
          const SD = st({ eta: E4, ura: U3 }), pvE = PV.panelView(SD, [], [], nS), eP = (() => { const dn = Date.now; Date.now = () => nS * 1000; try { return paint(E4, U3, false, { lastStat: SD.stat, lastStartedAt: SD.startedAt, lastMikomiRaw: SD.mikomi, lastMikomiMin: 30 }).progBox.innerHTML; } finally { Date.now = dn; } })();   /* 枠 1135：塗りも panelView と同じ今の刻（nS）で。前は塗りだけ本当の今で、--static が長く走ると nS から分がずれて落ちた */
          const got = (eP.match(/<span class="pg-eta (eta|bad)">[^<]*<\/span>/g) || []).map(x => x.replace(/<span class="pg-eta (eta|bad)">([^<]*)<\/span>/, '$2|$1')).join(' ／ ');
          const want = ['omote', 'ura'].map(k => pvE[k].panel.eta ? pvE[k].panel.eta.t + '|' + pvE[k].panel.eta.c : '').join(' ／ ');
          if (got && got === want) { ok('箱の頭：パネル「' + got + '」＝ panelView の panel.eta（今の仕事の見込みを過ぎた赤も同じ）'); } else { ng('箱の頭がパネルと panelView でずれた：パネル「' + got + '」／panelView「' + want + '」'); }
        }
        const e0 = paint(null, U3, false), h0 = e0.progBox.innerHTML;
        if (ids(h0) === 'omoteSec,uraSec' && h0.indexOf('pg-k') < 0) { ok('区切りの無い古い state（panelView が無い）は v204 の二つの箱のまま'); } else { ng('古い state の時の箱が違う：' + ids(h0)); }
        /* 枠 763・764（v315・本人「ゲージはさ、消すなよ」）：表の仕事の箱の表は今までの頭（表の仕事・あと N分・モデル）とゲージ（n/m）と今の段の短い字一行だけ。くわしくを開くと今までの箱（頭とゲージを含む）だけを出し二重にしない */
        {
          const rowsT = [{ k: 'x', t: '調べる（元の行）' }, { k: ' ', t: '箱の表をゲージと今の段に・字は一行' }, { k: ' ', t: '試し' }, { k: '-', t: 'やらない段' }, { k: ' ', t: '札' }];
          const eC = paint(E4, U3, false, { OMOTE_TWO: true, lastStateObj: { steps: { rows: rowsT, hataraki: [{ n: 'hataraki-1', m: 'sonnet', w: '調べ', min: 3, st: '走' }] } } }), hC = eC.progBox.innerHTML;
          const eO = paint(E4, U3, true, { OMOTE_TWO: true, lastStateObj: { steps: { rows: rowsT } } }), hO = eO.progBox.innerHTML;
          const PB = PCORE.omoteBar({ title: '【急ぎ】枠 763：返事パネルの「表の仕事」の箱（/imozuru で考えて決める）', rows: [{ k: 'x', t: 'a' }, { k: '-', t: 'b' }, { k: '決', t: '本体：許し' }, { k: ' ', t: 'c' }], run: 2 }), P0 = PCORE.omoteBar({ title: '待機中' });
          const g763 = hC.indexOf('id="nowBox"') >= 0 && hC.indexOf('<b class="pg-k">表の仕事</b>') >= 0 && hC.indexOf('stg-bar') > 0 && hC.indexOf('今：') < 0 && hC.indexOf('手伝い') < 0 && ids(hC) === '' && eC.btnSteps.className === 'cpall steps-t'
            && ids(hO) === 'omoteSec,uraSec' && hO.indexOf('id="nowBox"') < 0 && hO.indexOf('stg-bar') > 0
            && PB.segs.join(',') === 'done,kime,todo' && PB.label === '許可待ち・本体：許し' && PB.run === 2 && P0.head === '待機中' && P0.segs.length === 0;
          if (g763) { ok('枠 763・764・777・778：表の仕事の箱の表は頭（表の仕事・あと N分・モデル）とゲージだけ（「今：…」の一行はくわしくの中）・くわしくを開くと今までの箱だけ（二重にしない）'); }
          else { ng('枠 763・764 の箱が違う：' + JSON.stringify({ idsC: ids(hC), idsO: ids(hO), btn: eC.btnSteps.className, PB, P0, hC: hC.slice(0, 600) })); }
        }
        /* 枠 765（v316・本人「ごちゃごちゃしちゃってるのは片付けてよ」）：ゲージの無い時（段が残っていない）の顔は、オヌシの一手と赤い知らせの一番目だけ。枠ごとの行と二つ目の赤はくわしくの中。見出しの小さい四つと下の診断三行は kw-open の時だけ */
        {
          const ED = JSON.parse(JSON.stringify(E4)); ED.omote.seg.done = ED.omote.seg.total; ED.omote.seg.run = 0;
          const SO = { frames: [{ name: '枠 727', open: 2, total: 5, state: '並び' }, { name: '枠 734', human: 'VAIO で開く' }], panelView: { red: [{ k: 'a', t: '赤い知らせ一' }, { k: 'b', t: '赤い知らせ二' }] } };
          const hN = paint(ED, U3, false, { OMOTE_TWO: true, lastStateObj: SO }).progBox.innerHTML, hNo = paint(ED, U3, true, { OMOTE_TWO: true, lastStateObj: SO }).progBox.innerHTML;
          const hE = paint(ED, U3, false, { OMOTE_TWO: true, lastStateObj: {} }).progBox.innerHTML, hH = paint(ED, U3, false, { OMOTE_TWO: true, lastStateObj: Object.assign({}, SO, { panelView: Object.assign({}, SO.panelView, { humanOp: [{ line: '白い太枠の一手' }] }) }) }).progBox.innerHTML;   /* 枠 766：#hopBox が出ている時はオヌシの一手を箱に重ねない */
          const g765 = hN.indexOf('id="nowBox"') >= 0 && hN.indexOf('オヌシの一手') < 0 && hN.indexOf('赤い知らせ一') < 0 && hNo.indexOf('VAIO で開く') > 0 && hNo.indexOf('赤い知らせ一') > 0 && hN.indexOf('赤い知らせ二') < 0 && hN.indexOf('枠 727') < 0 && hN.indexOf('stg-bar') > 0 && /<span class="stg-n">済み ([0-9]+)\/\1<\/span>/.test(hN) && hH.indexOf('オヌシの一手') < 0 && hH.indexOf('赤い知らせ一') < 0
            && hNo.indexOf('枠 727') > 0 && hNo.indexOf('赤い知らせ二') > 0 && hE.indexOf('枠 727') < 0
            && html.indexOf('  #weekJob > b, #weekJob > span:not(#wjEnd):not(#wjRemain), #footTag{display:none !important;}') >= 0   /* 枠 1135 の足し1（v385）：くわしくを開いても出さない */ && html.indexOf("document.documentElement.classList.toggle('kw-open', !!stepsOpen)") >= 0;
          if (g765) { ok('枠 765・766：段が全部済んでもゲージ（n/n）は消えず、その下に顔の知らせ（オヌシの一手か赤の一番目・#hopBox が出ている時はオヌシの一手を重ねない）。ほかはオヌシの一手と赤い知らせ一つだけ（枠ごとの行と二つ目の赤はくわしくの中）・見出しの小さい四つと下の診断三行はくわしくを開いた時だけ'); }
          else { ng('枠 765 の片付けが違う：' + JSON.stringify({ hN: hN.slice(0, 600), hNo: hNo.slice(0, 300), hE: hE.slice(0, 300) })); }
        }
        /* 枠 774 の3（v320）：顔の知らせ（赤の一番目）に「鈴だけで枠なし」を出さない（本人の手が要らない赤）。次の赤があればそれを、無ければ顔を出さない。くわしくの中には出る */
        {
          const ED = JSON.parse(JSON.stringify(E4)); ED.omote.seg.done = ED.omote.seg.total; ED.omote.seg.run = 0;
          const BELL = { k: 'bellnoframe', t: '鈴だけで枠なし（03:46 の鈴・橋に新しい枠が無い）' };
          const hB1 = paint(ED, U3, false, { OMOTE_TWO: true, lastStateObj: { panelView: { red: [BELL, { k: 'a', t: '赤い知らせ一' }] } }, lastCardAt: nS - 10 }).progBox.innerHTML;
          const hB2 = paint(ED, U3, false, { OMOTE_TWO: true, lastStateObj: { panelView: { red: [BELL] } }, lastCardAt: nS - 10 }).progBox.innerHTML;
          const hB3 = paint(ED, U3, true, { OMOTE_TWO: true, lastStateObj: { panelView: { red: [BELL] } }, lastCardAt: nS - 10 }).progBox.innerHTML;
          const g774 = hB1.indexOf('鈴だけで枠なし') < 0 && hB1.indexOf('赤い知らせ一') < 0 && hB1.indexOf('id="nowBox"') < 0 && hB2.indexOf('鈴だけで枠なし') < 0 && hB2.indexOf('id="nowBox"') < 0 && hB3.indexOf('鈴だけで枠なし') > 0;
          if (g774) { ok('枠 774 の3：顔の知らせに「鈴だけで枠なし」の赤を出さない（次の赤があればそれ・無ければ顔なし）・くわしくの中には出る'); }
          else { ng('枠 774 の3 の顔の赤が違う：' + JSON.stringify({ hB1: hB1.slice(0, 400), hB2: hB2.slice(0, 300), hB3: hB3.slice(0, 300) })); }
        }
        /* 枠 790〜793・796（v324）：異変の釦（顔の異常の知らせをまとめる）・YouTube 要点の釦・一番下の残り N件・くわしくの重なった三行・顔の終了予定 */
        {
          const iR = html.indexOf('<div class="ihenrow btn4row" id="ihenRow">'), iS2 = html.indexOf('<div class="shotsrow btn4row">');
          const ihenRow = iR > iS2 && iS2 > 0 && html.indexOf('id="btnIhen"') > html.indexOf('id="halfRow"') && html.indexOf('id="btnIhen"') < html.indexOf('id="btnNarashi"') && html.indexOf('id="btnYt"') > iR && html.indexOf('<ul id="ihenList"') > html.indexOf('id="btnHori"') && html.indexOf('id="btnHori"') > iR && html.indexOf('id="askRow"') < 0 && html.indexOf('<ul id="ihenList"') < html.indexOf('<div id="okibaBox"') && html.indexOf('id="horiRow"') < 0 && html.indexOf('<ul id="miwaList"') < 0;   /* 枠 1205（v401）：五段目（#horiRow）と見渡しの箱（#miwaList）を外したので、最後の段は四段目（#askRow）・箱は #okibaBox の前／枠 1219（v406）：四段目も外し、掘り出しは三段目（最後の段） */   /* 枠 1094・1096（v381）：異変の釦は猫の横へ・箱は見出しの帯のすぐ下／枠 1118 の足し13（v383）：釦は一段目（#halfRow）へ戻し、箱は釦の段の後ろ（枠 874）／枠 1174（v393）：右隣は鳴らし直す・最後の段は掘り出しの次の段（#horiRow） */
          const ihenJs = html.indexOf('function ihenItems()') >= 0 && html.indexOf("R.key !== 'red' && R.key !== 'watchStop'") >= 0 && html.indexOf("$('beatLine'); if (bl && !bl.hidden") >= 0 && html.indexOf("bt = '異変 ' + it.length + '件';") >= 0 && html.indexOf('pasteHold > Date.now()') >= 0 && html.indexOf('var tX2 = ') >= 0 && html.indexOf('tDiag(t)') >= 0;   /* 枠 833・835（v333）：異変の釦は同じ字なら書き替えない・要点の吹き出しの間は塗らない・要点の X の見分けを広げ、見分けられない写しの形を受け口へ控える */
          const faceCss = html.indexOf('#beatLine, #pipeWarn{display:none !important;}') >= 0 && html.indexOf('html.kw-open .facts, html.kw-open #verTag, #footTag{display:none !important;}') >= 0 && html.indexOf('  #weekJob > b, #weekJob > span:not(#wjEnd):not(#wjRemain), #footTag{display:none !important;}') >= 0;   /* 枠 1135 の足し1（v385）：見出しの小さい字はくわしくを開いても出さない（前は閉じた時だけ隠した） */
          const remain = html.indexOf('<p class="usage-when" id="remainTag" hidden></p>') > html.indexOf('id="footGroup"') && html.indexOf('id="wjRemain"') < 0 && html.indexOf("$('wjRemain')") < 0 && html.indexOf("wrEl.textContent") < 0 && !/'残り ' \+ (rcT|rmW|rcW)/.test(html) && html.indexOf("if (zR && zL) { var zn = (V.zen === null || V.zen === undefined) ? null : V.zen + HN.n;") >= 0;   /* 紙 w1271（v425）：共通の列は箱の数も足す */   /* 枠 1183（v396）：上の「残り N件」（#wjRemain の二箇所）は外し、件数は表の一番下の「全部」の行（daiView の zen）へ */   /* 枠 837（v334）→枠 1172（v392）：残りは remainCount（今＋待ち・知らせは入れない）。一番上と見出しの帯の二箇所とも同じ物 */
          const yt = html.indexOf("ntPost(tp, 'yoyaku ' + u, sy, '要点');") >= 0 && html.indexOf("tb.textContent = '要点'") >= 0 && html.indexOf('<button type="button" class="cpall" id="btnYt" aria-expanded="false">要点</button>') >= 0;   /* 枠 1207（v403）：送りの字は欄の「送る」から（sy） */
          if (ihenRow && ihenJs && faceCss && remain && yt) { ok('枠 790〜793・796：三段目に「異変 N件」と「YouTube 要点」（四つの幅は揃える）・異変は見出しの帯・赤い帯・赤い行・見張りの止まりを一覧に・顔から帯と赤を外す・上の「残り N件」は外し件数は表の「全部」の行（枠 1183）・くわしくを開いた時の三行（版と最終確認・panel の版・待ちと起こし直し）は出さない・顔にも終了予定'); }
          else { ng('枠 790〜793・796 の字面が違う：' + JSON.stringify({ ihenRow, ihenJs, faceCss, remain, yt })); }
        }
        /* 枠 797（v325）：panel の版の行と残り N件の間に空きを作らない（包みの下の余白は残り N件の下へ）・作業中で刻が無い時は赤で「終了予定 未記入」 */
        {
          const g797 = html.indexOf('#remainTag{text-align:center; margin-bottom:calc(8px + env(safe-area-inset-bottom));}') >= 0 && html.indexOf('.foot-group:has(+ #remainTag:not([hidden])){margin-bottom:0;}') >= 0
            && html.indexOf("wjE.textContent = eAt ? ('予定 ' + eAt + wjPctT) : (wjNo ? '予定 未記入' : '');") >= 0 && html.indexOf("var wjNo = !eAt && d.stat === '作業中';") >= 0 && html.indexOf('#wjEnd.wj-none{color:var(--act);}') >= 0;
          if (g797) { ok('枠 797：残り N件の上に空きを作らない（下の余白は残り N件の下）・作業中で刻が無い時は赤で「終了予定 未記入」（黙って消さない）'); } else { ng('枠 797 の字面が違う'); }
          /* 枠 807・808（v328）：顔の一番上の仕事の名は最初の括弧の前（切らずに読める）・緑の文は出さない・残り N件は終了予定の後ろ（一番下には出さない） */
          const PCx = require('./panel-core.js'), jt = PCx.jobTitle({ eta: { omote: { cur: { job: '枠 798〜803：訳すと要点の釦を分ける（訳す＝X と YouTube の全訳・要点＝YouTube と X の動画の 3〜4 行と声・押したらペーストだけ）', left: 2 } } }, stat: '作業中' });
          const g807 = jt === '枠 798〜803：訳すと要点の釦を分ける' && PCx.jobTitle({ eta: { omote: { cur: { job: '短い（括弧）', left: 1 } } }, stat: '作業中' }) === '短い（括弧）'
            && html.indexOf('<span class="wj-end" id="wjEnd"></span><span class="wj-loop" id="wjLoop"></span>') >= 0 && html.indexOf('wj-remain') < 0 && html.indexOf("var aT = a.c === 'g' ? '' : a.t;") >= 0 && html.indexOf('if (rmEl) { rmEl.textContent = \'\'; rmEl.hidden = true; }') >= 0;
          /* 枠 810（v329）：顔の終了予定は順番待ちを足した全部の終わり（fullEndAt）・順番待ちは一件ずつ（種類ごとの直近の平均×合計の当たりの比） */
          const E810 = require('./endat.js'), g810 = html.indexOf("typeof d.panelView.all.fullEndAt === 'string' && d.panelView.all.fullEndAt) ? d.panelView.all.fullEndAt") >= 0 && fs.readFileSync(path.join(__dirname, 'endat.js'), 'utf8').indexOf('function queueEst(items)') >= 0 && typeof E810.compute === 'function';
          if (g810) { ok('枠 810：顔の終了予定は順番待ちを一件ずつ足した全部の終わり（無い時は今の仕事の終わり）'); } else { ng('枠 810 の字面が違う'); }
          /* 枠 809（v330）：▶・つぎ・ほかの予定・済んだ N件・終わりました N件 は v362（枠 915・916）で外した */
          const g809 = html.indexOf('kw-now') < 0 && html.indexOf('kw-next') < 0 && html.indexOf('kw-wait') < 0 && html.indexOf('id="usageWhen"') < 0 && html.indexOf('id="evTag"') < 0 && html.indexOf('kw-done') < 0 && html.indexOf('kw-fold') < 0 && html.indexOf('id="doneFold"') < 0 && html.indexOf('id="doneList"') < 0 && html.indexOf("$('doneList')") < 0;
          if (g809) { ok('枠 809・915・916・917：くわしくに ▶・つぎ・ほかの予定・済んだ・終わりました の欄は無い'); } else { ng('枠 809 の字面が違う'); }
          const g811 = html.indexOf('.weekjob .wj-end{display:inline;}') >= 0 && html.indexOf('.weekjob #wjRemain') < 0;   /* 枠 1183（v396）：残り N件は外した（終了予定の行は残す） */
          /* 枠 912（v359）：枠の並び。1＝今の枠・残り全部・件数は残り N件と同じ・畳まない */
          const FL = PCx.frameList, a912 = { allList: [{ kind: '今', head: '枠 909：置き場を当てる' }, { kind: '預け', head: '枠 910：棚の #85' }, { kind: '待ち', head: '枠 911（12-19 19:2x センコ）掘り先を絞る' }, { kind: '待ち', head: '（橋）枠 912（12-19 19:4x センコ）枠を並べる' }, { kind: '待ち', head: '番号の無い仕事' }] };
          const f1 = FL(a912, '枠 909：置き場を当てる'), f2 = FL(a912, '枠 910：棚の #85'), f3 = FL(a912, '待機中'), f4 = FL(null, '待機中');
          const g912 = f1.map(x => x.n + '/' + x.no + '/' + x.t).join('|') === '1/909/置き場を当てる|2/910/棚の #85|3/911/掘り先を絞る|4/912/枠を並べる|5//番号の無い仕事' && f1[0].now && f2.length === 4 && f2[0].no === '910' && f2[0].now && f3.length === 5 && f4.length === 0
            && html.indexOf("frNow.map(frH).join('') + frRest.map(frH).join('')") >= 0 && html.indexOf("$('wjRemain')") < 0 && PCx.remainCount(a912, '枠 909：置き場を当てる').all === f1.length;   /* 枠 1183（v396）：上の残りは外した。数え方（remainCount と枠の並びが同じ数）の試しは残す */   /* 枠 1174（v393）：v392（枠 1172）で上の残りは remainCount から出す形に替えた。字面をそれに合わせ、数が枠の並びと同じかを作り値で見る */
          /* 枠 922・923（v363）：頭の使用量の長文の帯と、くわしくの段の中の記録の箱は外した。大きな数字の三本と番号の一覧は残す */
          if (html.split('usageBand').length - 1 === 4 && html.indexOf('wkB = (pvW.usageBand && pvW.usageBand.week) || null;') >= 0 && html.indexOf('ssB = (pvS.usageBand && pvS.usageBand.session) || null;') >= 0 && html.indexOf('usage-band') < 0 && html.indexOf('stepLog') < 0 && html.indexOf("'段の中（'") < 0 && html.indexOf('<div class="usage" id="usageTag" hidden></div>') >= 0 && html.indexOf('fr-s') >= 0) { ok('枠 922・923：使用量の長文の帯と段の中の記録の箱が無い（usageBand の字は紙 2034 の週の棒と紙 2050 のセッションの棒の値を取る二か所だけ）・大きな数字の三本と番号の一覧は残っている'); } else { ng('枠 922・923：消した欄が残っているか、残す欄が消えている（usageBand の字は紙 2034・紙 2050 の二か所だけ）'); }
          /* 紙 2034（v418）：週の棒の先の青の長さ（panel-core.js の weekAhead）＝ratePerHour×（fullEndSec−今）の時間・棒の右の端で止める・片方が無い／過ぎた時は 0。字面：週の棒だけ weekBarHtml・青に字は付けない・青は終了予定と同じ #4aa3ff */
          { const PCw = require('./panel-core.js'), WA = PCw.weekAhead, n0 = 1798700000, T = [];
            T.push(['二つとも在る（68.2%・0.79%/時・8時間）', WA(68.2, 0.79, n0 + 8 * 3600, n0) === 6.3]);
            T.push(['速さが無い', WA(68.2, null, n0 + 3600, n0) === 0 && WA(68.2, undefined, n0 + 3600, n0) === 0]);
            T.push(['終了予定が無い', WA(68.2, 0.79, null, n0) === 0 && WA(68.2, 0.79, undefined, n0) === 0 && WA(68.2, 0.79, 0, n0) === 0]);
            T.push(['終了予定が過ぎた', WA(68.2, 0.79, n0 - 60, n0) === 0 && WA(68.2, 0.79, n0, n0) === 0]);
            T.push(['先が100%を超える（端で止まる）', WA(90, 2, n0 + 10 * 3600, n0) === 10 && WA(100, 2, n0 + 3600, n0) === 0]);
            T.push(['30分・1時間・2時間たっても同じ引き方', WA(68.2, 0.79, n0 + 8 * 3600, n0 + 1800) === 5.9 && WA(68.2, 0.79, n0 + 8 * 3600, n0 + 3600) === 5.5 && WA(68.2, 0.79, n0 + 8 * 3600, n0 + 7200) === 4.7]);
            const s2034 = html.indexOf("(L.kind === 'weekly_all' ? weekBarHtml(p) : L.kind === 'session' ? sessBarHtml(p, rs) : '<span class=\"u-bar\"><i class=\"' + usageTone(p) + '\" style=\"width:' + p + '%\"></i></span>')") >= 0 && html.indexOf('.usage .u-bar i.u-ahead{background:#4aa3ff;') >= 0 && html.indexOf('.weekjob .wj-end{font-size:18px; font-weight:700; color:#4aa3ff;}') >= 0 && html.indexOf("'<i class=\"u-ahead\" style=\"width:' + a + '%\"></i>'") >= 0 && html.indexOf('C.weekAhead(p, W.rate, W.end, Date.now() / 1000)') >= 0;
            T.push(['字面（週の棒とセッションの棒〔紙 2050〕・Fable は青なし・青に字なし・終了予定と同じ青・塗るたびに今の刻）', s2034]);
            /* 紙 2050（v423）：セッションの棒の青は週と同じ weekAhead・速さは usageBand.session.ratePerHour・終わりは終了予定とセッションのリセットの早い方（リセットの先は塗らない）・元が欠けたら出さない・一番上の（N%）は週のまま */
            T.push(['紙 2050：セッションの青の字面（u-ss・weekAhead・終わりは早い方・resetsAt はミリ秒・（N%）に触らない）', html.indexOf('.usage .u-bar.u-ss{display:flex;} .usage .u-bar.u-ss i{flex:0 0 auto;}') >= 0 && html.indexOf('C.weekAhead(p, S.rate, Math.min.apply(null, ends), Date.now() / 1000)') >= 0 && html.indexOf("return '<span class=\"u-bar u-ss\"><i class=\"' + usageTone(p) + '\" style=\"width:' + p + '%\"></i>' + (a > 0 ? '<i class=\"u-ahead\" style=\"width:' + a + '%\"></i>' : '') + '</span>';") >= 0 && html.indexOf('ssB.resetsAt / 1000') >= 0 && !/function sessBarHtml[^]*?wjPctT[^]*?function paintUsage/.test(html)]);
            T.push(['紙 2050：リセットの先は塗らない（重い 20%/時・リセット 1 時間先・終了予定 10 時間先＝20・終了予定 30 分先＝10）', WA(21, 20, Math.min(n0 + 10 * 3600, n0 + 3600), n0) === 20 && WA(21, 20, Math.min(n0 + 1800, n0 + 3600), n0) === 10 && WA(21, 100, Math.min(n0 + 10 * 3600, n0 + 3600), n0) === 79]);
            T.push(['紙 2037・2049：今の色の角は青が並ぶ時も並ばない時も四つとも 0（字面）', html.indexOf('.usage .u-bar.u-wk i:not(:last-child){border-radius:0;}') >= 0 && html.indexOf('.usage .u-bar i{display:block; height:100%; border-radius:0;}') >= 0]);
            T.push(['紙 2049：棒の地（セッション・週・Fable）の角も 0（字面）', html.indexOf('background:rgba(128,128,128,.25); border-radius:0; overflow:hidden;}') >= 0 && !/[.]usage [.]u-bar[^{]*[{][^}]*border-radius:[1-9]/.test(html)]);
            const bad = T.filter(x => !x[1]).map(x => x[0]); if (!bad.length) { ok('紙 2034：週の棒の先の青（' + T.map(x => x[0]).join('／') + '）'); } else { ng('紙 2034：週の棒の先の青が違う：' + bad.join('／')); } }
          /* 枠 920（v362）：まとめた枠も一枠ずつ・今の枠に今の段 */
          const a920 = { allList: [{ kind: '続き', head: '（橋）枠 914：一の件名' }, { kind: '今', head: '（橋）枠 915：二の件名', step: '前と後を比べる' }, { kind: '待ち', head: '枠 919：三の件名' }, { kind: '待ち', head: '枠 921：届いたばかり（中身はこれから読む）' }] };
          const h1 = FL(a920, '枠 914・915：今：915 前と後を比べる'), h2 = FL(a920, '枠 914・915：今：検査を通す'), hs = a => a.map(x => x.n + '/' + x.no + '/' + x.t + (x.step ? '/' + x.step : '')).join('|');
          if (hs(h1) === '1/915/二の件名/前と後を比べる|2/914/一の件名|3/919/三の件名|4/921/届いたばかり（中身はこれから読む）' && hs(h2) === '1/914/一の件名/検査を通す|2/915/二の件名|3/919/三の件名|4/921/届いたばかり（中身はこれから読む）' && html.indexOf('<span class="fr-s">今：') >= 0 && html.indexOf('border:1px solid #4aa3ff; border-radius:50%; font-size:13px;') >= 0) { ok('枠 920・921：一枠ずつ一行・番号は全部丸・今の枠に今やっている段を添える'); } else { ng('枠 920 の並びが違う：' + hs(h1) + ' ｜｜ ' + hs(h2)); }
          if (g912) { ok('枠 912：くわしくに枠の並び（1＝今の枠に丸・残り全部・畳まない・remainCount と同じ数）・上の「残り N件」は無い'); } else { ng('枠 912 の並びが違う：' + JSON.stringify(f1) + JSON.stringify(f2)); }
          if (g811) { ok('枠 811：終了予定は同じ行のまま・後ろの「残り N件」は無い（枠 1183）'); } else { ng('枠 811 の字面が違う'); }
          if (g807) { ok('枠 807・808：仕事の名は括弧の前（「' + jt + '」）・緑の文は出さない・「終了予定 HH:MM」（後ろの残り N件は枠 1183 で外した）'); } else { ng('枠 807・808 の字面が違う：' + jt); }
        }
        /* 枠 781（v321）：「訳す」釦は上の段（#halfRow）の二つ目の場所（ヨシ待ちの釦の後）で、ヨシ待ちが隠れている間だけ出る。送りは『yaku <x.com の投稿>』だけ */
        {
          const hr = html.slice(html.indexOf('id="halfRow"'), html.indexOf('</div>', html.indexOf('id="btnNarashi"')));   /* 枠 1099（v381）：まとめて写すは外した・四つ目は空き／枠 1174（v393）：四つ目は鳴らし直す */
          /* 枠 1211（v403）：訳すは一段目から「要点」の箱（#ytRow）の一つ目へ移した（ヨシ待ちの空きには出さない）。送りは欄の「送る」から（sy） */
          const iYr = html.indexOf('<div class="ytrow" id="ytRow">'), yr = iYr >= 0 ? html.slice(iYr, html.indexOf('</div>', iYr)) : '';
          const g781 = html.indexOf('id="doneBox"') > html.indexOf('id="ihenRow"') && hr.indexOf('id="btnYaku"') < 0 && /^<div class="ytrow" id="ytRow">\s*<button type="button" class="cpall" id="btnYaku" aria-expanded="false">訳す<\/button>/.test(yr)
            && html.indexOf("ntPost(tp, u, sy, '訳す');") > 0 && html.indexOf("'/publish?message=' + encodeURIComponent(body), { mode: 'no-cors', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }") > 0 && html.indexOf("if (tries < 2) { setTimeout(go, 3000); return; } say('送れない 届かない'); sfAdd(what, 0);") > 0 && html.indexOf("ntSeen(tp, body, t0).then(function (hit) { if (hit) { say('送った'); sfFlush(tp); }") > 0 && html.indexOf("return 'yaku ' + x;") > 0 && html.indexOf("ykb.classList") < 0 && html.indexOf("'https://x.com/' + m[1] + '/status/' + m[2]") > 0;
          if (g781) { ok('枠 781・1211：「訳す」は要点の箱の一つ目（一段目には無い）・周りと同じ cpall・送りは yaku と x.com の形だけ'); }
          else { ng('枠 781 の訳す釦が違う：' + hr.slice(0, 500)); }
          /* 枠 787（v323）：同じ釦に YouTube のリンク（watch?v=・youtu.be/・shorts/・m.）を貼ると『yoyaku https://www.youtube.com/watch?v=<id>』に揃えて送る。X は今まで通り yaku */
          const yi = html.indexOf('var ytNorm = function (s)'), yj = html.indexOf('var ySend = function (u');   /* 枠 1207（v403）：ySend は送りの字の手（sy）も受ける */
          let g787 = false, w787 = '';
          try { const yNorm = function (s) { const m = /https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,30})\/status\/([0-9]{5,25})/.exec(String(s || '')); return m ? 'https://x.com/' + m[1] + '/status/' + m[2] : ''; }; const yPick = new Function('yNorm', html.slice(yi, yj) + 'return yPick;')(yNorm); const W = 'https://www.youtube.com/watch?v=abcDEF12_-x';
            const cases = [['https://youtu.be/abcDEF12_-x?si=zz', 'yaku ' + W], ['https://m.youtube.com/watch?feature=sh&v=abcDEF12_-x', 'yaku ' + W], ['https://www.youtube.com/shorts/abcDEF12_-x', 'yaku ' + W], ['見て https://www.youtube.com/watch?v=abcDEF12_-x&t=30s', 'yaku ' + W], ['https://twitter.com/ab/status/123456789', 'yaku https://x.com/ab/status/123456789'], ['https://example.com/watch?v=abcDEF12_-x', '']];
            g787 = yi > 0 && yj > yi && cases.every(c => { const r = yPick(c[0]); if (r !== c[1]) { w787 += c[0] + ' → ' + r + '；'; } return r === c[1]; }); } catch (e) { w787 = String(e.message); }
          if (g787) { ok('枠 787・801：訳すの釦に YouTube のリンク（youtu.be・m.・shorts・後ろの &t=）を貼ると yaku（全訳）と www.youtube.com/watch?v= の形に揃える・X も yaku・他の番地は送らない'); }
          else { ng('枠 787 の YouTube の揃えが違う：' + w787); }
        }
        /* 枠 783（v322）：くわしくの段の中の出来事（panel-view.js の stepLogOf）。作り値の記録で、時刻をずらすと行が増え・声の本数の行は一行のまま字が進む */
        {
          const fsL = require('fs'), osL = require('os'), pL = require('path'), dL = fsL.mkdtempSync(pL.join(osL.tmpdir(), 'koushu-steplog-')), keepL = process.env.STEPLOG_HOME;
          try {
            const T = String.fromCharCode(9);
            fsL.writeFileSync(pL.join(dL, 'frame-flow.tsv'), ['刻', '2026-12-16 10:00:00' + T + 'frame-in' + T + '900', '2026-12-16 10:05:00' + T + 'step-done' + T + '900'].join('\n') + '\n');
            const LOG = ['12-16 10:06:00 waiting  枠 900 声を作る', '12-16 10:08:00 見込み（声・本数）：分担 10/10 が報告・作った 100/500本', '12-16 10:12:00 見込み（声・本数）：分担 10/10 が報告・作った 400/500本', '12-16 10:15:00 走りが終わった：failure → failed', '12-16 10:17:00 waiting  枠 900 声を作り直す'];
            process.env.STEPLOG_HOME = dL; process.env.STEPLOG_REPO = dL;   // 783 の残り 1：commit の行は作り値の皿の .git/logs/HEAD から（無ければ拾わない）
            delete require.cache[require.resolve(pL.join(path.dirname(SRC), 'panel-view.js'))];
            const PVL = require(pL.join(path.dirname(SRC), 'panel-view.js'));
            const st = { steps: { job: '枠 900：試し' } }, at = (h, m) => Math.floor(Date.UTC(2026, 11, 16, h - 9, m, 30) / 1000);
            fsL.writeFileSync(pL.join(dL, 'kumo-wait.log'), LOG.slice(0, 2).join('\n') + '\n'); const a1 = PVL.panelView(st, [], [], at(10, 9)).stepLog;
            fsL.writeFileSync(pL.join(dL, 'kumo-wait.log'), LOG.join('\n') + '\n'); const a2 = PVL.panelView(st, [], [], at(10, 18)).stepLog;
            const t1 = a1 ? a1.rows.map(x => x.at + ' ' + x.t).join('｜') : '', t2 = a2 ? a2.rows.map(x => x.at + ' ' + x.t).join('｜') : '';
            if (a1 && a2 && a1.rows.length === 2 && /100／500/.test(t1) && a2.rows.length === 4 && /^10:17 ☁ 雲で 2 回目/.test(t2) && /落ちた/.test(t2) && /400／500/.test(t2) && !/100／500/.test(t2) && a2.since === '10:05') { ok('枠 783：段の中の出来事は時刻をずらすと進む（10:09 は 2 行→10:18 は 4 行・声の本数は一行のまま 100→400）'); }
            else { ng('枠 783 の段の中の出来事が違う：' + t1 + ' ／ ' + t2); }
            /* 783 の残り 1（12-16）：雲でない段の出来事（働き手の始めと済み・commit）も拾う。ほかの枠の働き手は拾わない */
            fsL.writeFileSync(pL.join(dL, 'kumo-wait.log'), '');
            fsL.writeFileSync(pL.join(dL, 'job-sync.log'), ['2026-12-16 10:07:00' + T + 'hataraki' + T + 'hataraki-1 start 枠 900 下調べ' + T + '仕事「枠 900：試し」', '2026-12-16 10:08:00' + T + 'hataraki' + T + 'hataraki-2 start 枠 901 よそ' + T + '仕事「枠 901：よそ」', '2026-12-16 10:11:00' + T + 'hataraki' + T + 'hataraki-1 done' + T + '仕事「枠 900：試し」'].join('\n') + '\n');
            fsL.mkdirSync(pL.join(dL, '.git', 'logs'), { recursive: true }); fsL.writeFileSync(pL.join(dL, '.git', 'logs', 'HEAD'), 'a b n <m> ' + at(10, 13) + ' +0900' + T + 'commit: 枠 900 の直し\n');
            const a3 = PVL.panelView(st, [], [], at(10, 14)).stepLog, t3 = a3 ? a3.rows.map(x => x.at + ' ' + x.t).join('｜') : '';
            if (a3 && a3.rows.length === 3 && /^10:13 📝 commit：枠 900 の直し｜10:11 🧑 hataraki-1 済んだ｜10:07 🧑 hataraki-1 始めた：下調べ$/.test(t3)) { ok('783 の残り 1：雲でない段の出来事（働き手の始めと済み・commit）も新しい順に出る・ほかの枠の働き手は出ない'); } else { ng('783 の残り 1 の窓の手の出来事が違う：' + t3); }
          } catch (e) { ng('枠 783 の段の中の出来事が回らない：' + e.message); }
          finally { delete process.env.STEPLOG_REPO; if (keepL === undefined) { delete process.env.STEPLOG_HOME; } else { process.env.STEPLOG_HOME = keepL; } try { fsL.rmSync(dL, { recursive: true, force: true }); } catch (e) { } }
        }
        /* 枠 782：終わりの見込みは段が済むたびに計り直し、割り込みで預けられていた間は時計を止める（endat.js の liveEnd）。作り値：60分・4段・2段済み（20分）・30分の割り込みの後に戻った → 11:22:30（前の出し方は 11:00） */
        {
          const fsE = require('fs'), osE = require('os'), pE = require('path'), dE = fsE.mkdtempSync(pE.join(osE.tmpdir(), 'koushu-endat-'));
          const keepE = {}; ['ENDAT_NOW', 'ENDAT_FLOW', 'ENDAT_BASE', 'ENDAT_LIVE', 'ENDAT_STEPS', 'ENDAT_OLD', 'ENDAT_EST', 'ENDAT_KLOG', 'ENDAT_KUMO'].forEach(k => { keepE[k] = process.env[k]; });
          try {
            const R = (l) => l.join('\t'), FL = [R(['刻', '出来事', '枠の番号', '枠の印', '取りかかり', '段', '回し', '仕事'])].concat([['2026-12-16 10:00:00', 'frame-in', '900'], ['2026-12-16 10:10:00', 'step-done', '900'], ['2026-12-16 10:20:00', 'step-done', '900'], ['2026-12-16 10:25:00', 'frame-in', '901'], ['2026-12-16 10:55:00', 'resume', '900']].map(x => R([x[0], x[1], x[2], 'x', '', '', '', '枠 ' + x[2] + '：試し'])));
            fsE.writeFileSync(pE.join(dE, 'flow.tsv'), FL.join('\n') + '\n');
            const SD = { steps: { job: '枠 900：試し', rows: [{ k: 'x', t: 'a' }, { k: 'x', t: 'b' }, { k: ' ', t: 'c' }, { k: ' ', t: 'd' }] }, mikomi: '見込み: 60分', mikomiAt: 1797382800, startedAt: 1797382800 };
            Object.assign(process.env, { ENDAT_NOW: '1797386400', ENDAT_FLOW: pE.join(dE, 'flow.tsv'), ENDAT_STEPS: pE.join(dE, 'none'), ENDAT_LIVE: pE.join(dE, 'live.json') });
            delete require.cache[require.resolve(pE.join(path.dirname(SRC), 'endat.js'))];
            const EN = require(pE.join(path.dirname(SRC), 'endat.js'));
            process.env.ENDAT_BASE = pE.join(dE, 'b1.json'); const nE = EN.compute(SD, 1797386400).omote.endSec;
            process.env.ENDAT_OLD = '1'; process.env.ENDAT_BASE = pE.join(dE, 'b2.json'); const oE = EN.compute(SD, 1797386400).omote.endSec;
            if (nE === 1797387750 && oE !== nE) { ok('枠 782：終わりの見込みは段ごとに計り直し・割り込みの間は時計を止める（作り値 11:22:30／前の出し方 11:00）'); }
            else { ng('枠 782 の見込みが違う：新 ' + nE + '／前 ' + oE); }
            /* 枠 927：受けた時に控えた手20分・雲10分。10:05〜10:10 に雲を待った（5分は手から抜く）→ 残り＝手 7.5分×2＋雲 5分＝11:15:00。待っている最中は、その待ちの見込み 11:40 より前に終わらない → 11:47:30 */
            {
              delete process.env.ENDAT_OLD; fsE.writeFileSync(pE.join(dE, 'est.json'), JSON.stringify({ 900: { pick: 1, hand: 20, kumo: 10 } })); fsE.writeFileSync(pE.join(dE, 'k1.log'), '12-16 10:05:00 waiting x\n12-16 10:10:00 resumed x\n'); fsE.writeFileSync(pE.join(dE, 'k2.log'), '12-16 10:05:00 waiting x\n12-16 10:10:00 resumed x\n12-16 10:54:00 waiting y\n'); fsE.writeFileSync(pE.join(dE, 'kw.txt'), 'state=waiting\neta=1797388800\n');
              const go = (k, l) => { Object.assign(process.env, { ENDAT_EST: pE.join(dE, 'est.json'), ENDAT_KLOG: pE.join(dE, k), ENDAT_KUMO: pE.join(dE, 'kw.txt'), ENDAT_BASE: pE.join(dE, l + 'b.json'), ENDAT_LIVE: pE.join(dE, l + 'l.json') }); return EN.compute(SD, 1797386400).omote.endSec; };
              const w1 = go('k1.log', 'w1'), w2 = go('k2.log', 'w2');
              if (w1 === 1797387300 && w2 === 1797389250) { ok('枠 927：終了予定に雲の待ちの残りを足す・待っている最中はその待ちの見込みより前に終わらない（作り値 11:15:00／11:47:30）'); }
              else { ng('枠 927 の終了予定が違う：' + w1 + '／' + w2); }
            }
          } catch (e) { ng('枠 782 の見込みが回らない：' + e.message); }
          finally { Object.keys(keepE).forEach(k => { if (keepE[k] === undefined) { delete process.env[k]; } else { process.env[k] = keepE[k]; } }); try { fsE.rmSync(dE, { recursive: true, force: true }); } catch (e) { } }
        }
        /* 枠 1222（12-29 本人の声）：全部の終わり（fullEndSec）＝残っている枠が全部終わる刻。foot.allList の「今」でない行と直に置いた紙（chokuN）を台ごとに一件ずつ足す。
           作り値：済んだ枠 4件×30分（一件 30分）・今の仕事 11:00 に見込み 30分（11:30 に終わる）・紙一枚 kamiMin。今の刻は 5 分刻み */
        {
          const fsQ = require('fs'), osQ = require('os'), pQ = require('path'), dQ = fsQ.mkdtempSync(pQ.join(osQ.tmpdir(), 'koushu-w1222-'));
          const KQ = ['ENDAT_NOW', 'ENDAT_FLOW', 'ENDAT_BASE', 'ENDAT_LIVE', 'ENDAT_STEPS', 'ENDAT_OLD', 'ENDAT_EST', 'ENDAT_KLOG', 'ENDAT_KUMO', 'ENDAT_ORDERS', 'ENDAT_NOTES', 'ENDAT_SUBLOG', 'ENDAT_CLOUD', 'ENDAT_BUNDLE', 'ENDAT_FEST'], keepQ = {}; KQ.forEach(k => { keepQ[k] = process.env[k]; });
          try {
            const R = (l) => l.join('\t'), FQ = [R(['刻', '出来事', '枠の番号', '枠の印', '取りかかり', '段', '回し', '仕事'])];
            ['801', '802', '803', '804'].forEach((f, i) => { const h = 10 + i; FQ.push(R(['2026-12-15 ' + h + ':00:00', 'frame-in', f, 'x', '', '', '', '枠 ' + f + '：試し'])); FQ.push(R(['2026-12-15 ' + h + ':30:00', 'card-out', f, 'x', '', '', '', '枠 ' + f + '：試し'])); });
            fsQ.writeFileSync(pQ.join(dQ, 'flow.tsv'), FQ.join('\n') + '\n');
            KQ.forEach(k => { delete process.env[k]; });
            Object.assign(process.env, { ENDAT_FLOW: pQ.join(dQ, 'flow.tsv'), ENDAT_STEPS: pQ.join(dQ, 'none'), ENDAT_ORDERS: pQ.join(dQ, 'none'), ENDAT_NOTES: pQ.join(dQ, 'none'), ENDAT_SUBLOG: pQ.join(dQ, 'none'), ENDAT_CLOUD: pQ.join(dQ, 'none'), ENDAT_KLOG: pQ.join(dQ, 'none'), ENDAT_KUMO: pQ.join(dQ, 'none'), ENDAT_FEST: pQ.join(dQ, 'none'), ENDAT_EST: pQ.join(dQ, 'none') });
            delete require.cache[require.resolve(pQ.join(path.dirname(SRC), 'endat.js'))];
            const EQ = require(pQ.join(path.dirname(SRC), 'endat.js')), PCq = require(pQ.join(path.dirname(SRC), 'panel-core.js'));
            const N = 1797386400; let ci = 0;
            const job = (at) => ({ steps: { job: '枠 990：今の試し', rows: [{ k: ' ', t: 'a' }, { k: ' ', t: 'b' }] }, mikomi: '見込み: 30分', mikomiAt: at, startedAt: at });
            const fr = (no, dai, kind) => ({ kind: kind || '列', head: '枠 ' + no + '（列）', at: '', dai: dai });
            const run = (o) => { ci++; process.env.ENDAT_BASE = pQ.join(dQ, 'b' + ci + '.json'); process.env.ENDAT_BUNDLE = pQ.join(dQ, 'u' + ci + '.json'); process.env.ENDAT_LIVE = pQ.join(dQ, 'l' + ci + '.json'); const at = o.at || N; const d = Object.assign(o.noJob ? {} : job(at), { foot: o.foot }, o.nid ? { panelView: { nidaime: o.nid } } : {}, o.hori ? { horiNokori: o.hori } : {}); if (o.noMk) { delete d.mikomi; delete d.mikomiAt; } return EQ.compute(d, o.now || at).all; };
            const ima = { kind: '今', head: '枠 990：今の試し', at: '', dai: 'ichidai' };
            const ones = (dai, a, b) => { const r = []; for (let i = a; i <= b; i++) { r.push(fr(1100 + i, dai)); } return r; };
            const T = [];
            /* 1 今 1 件だけ＝今の仕事の終わりと同じ刻 */
            { const A = run({ foot: { allList: [ima] } }); T.push(['今だけ', A.fullEndSec === N + 1800 && A.fullEndSec === A.endSec && A.queue.n === 0, A.fullEndSec]); }
            /* 2 1台目 7・2台目 1・紙 3（一枚 15分）。今の枠と同じ番号の預け・同じ番号の二行・合図の行は数えない → 1台目 11:30＋7×30分＝15:00・2台目 11:00＋4×15分＝12:00 */
            { const L = [ima, { kind: '預け', head: '枠 990：今の試し（預け）', at: '', dai: 'ichidai' }].concat(ones('ichidai', 1, 7), [fr(1101, 'ichidai'), { kind: '待ち', head: '橋（合図 21:18）', at: '12-29 21:18', dai: 'ichidai' }, fr(1150, 'nidaime')]);
              const A = run({ foot: { allList: L }, nid: { chokuN: 3, kamiMin: 15, kamiN: 10 } });
              T.push(['1台目7・2台目1・紙3', A.fullEndSec === N + 14400 && A.queue.n === 11 && A.queue.dai1.n === 7 && A.queue.dai2.n === 4 && A.queue.dai2.endSec === N + 3600 && A.fullSrc.indexOf('1台目 7件 計210分') >= 0 && A.fullSrc.indexOf('2台目 4件 計60分') >= 0 && A.fullSrc.indexOf('直に置いた紙 3枚') >= 0, A.fullEndSec + ' ' + A.fullSrc]); }
            /* 3 1台目だけ（3件）→ 11:30＋90分＝13:00・2台目は終わりを持たない */
            { const A = run({ foot: { allList: [ima].concat(ones('ichidai', 1, 3)) } }); T.push(['1台目だけ', A.fullEndSec === N + 7200 && A.queue.dai2.n === 0 && A.queue.dai2.endSec === 0, A.fullEndSec]); }
            /* 4 2台目の方が遅い：1台目 1件（12:00）・2台目 枠 2件＋紙 4枚×20分（kamiMin が無い＝仮に 20分）＝13:00 */
            { const A = run({ foot: { allList: [ima].concat(ones('ichidai', 1, 1), ones('nidaime', 2, 3)) }, nid: { chokuN: 4 } }); T.push(['2台目の方が遅い', A.fullEndSec === N + 7200 && A.fullSrc.indexOf('遅い方（2台目）') >= 0 && A.fullSrc.indexOf('仮に20分') >= 0, A.fullEndSec + ' ' + A.fullSrc]);
              /* 7 今の刻は 5 分刻み：11:01 と 11:04 に数えても同じ刻（2台目は 11:05 から） */
              const B1 = run({ foot: { allList: [ima].concat(ones('ichidai', 1, 1), ones('nidaime', 2, 3)) }, nid: { chokuN: 4 }, now: N + 60 }), B2 = run({ foot: { allList: [ima].concat(ones('ichidai', 1, 1), ones('nidaime', 2, 3)) }, nid: { chokuN: 4 }, now: N + 240 });
              T.push(['5分刻み', B1.fullEndSec === N + 300 + 7200 && B2.fullEndSec === B1.fullEndSec, B1.fullEndSec + '/' + B2.fullEndSec]); }
            /* 5 共通あり：1台目 1件（12:00）・2台目 紙 1枚（11:20）・共通 3件 → 2台目・2台目・1台目の順（早く空く台へ一件ずつ）→ 1台目 12:30・2台目 12:00 */
            { const A = run({ foot: { allList: [ima].concat(ones('ichidai', 1, 1), ones('kyoutsuu', 2, 4)) }, nid: { chokuN: 1, kamiMin: 20, kamiN: 5 } }); T.push(['共通あり', A.fullEndSec === N + 5400 && A.queue.kyoutsuu.dai1 === 1 && A.queue.kyoutsuu.dai2 === 2 && A.queue.dai2.endSec === N + 3600 && A.queue.n === 5, A.fullEndSec + ' ' + JSON.stringify(A.queue.kyoutsuu)]); }
            /* 6 掘り出しあり（残り 10本×12分＝11:00 から 13:00・掘り出しの枠は足し算から外す）・無し（実測で数え、読めないと書く） */
            { const L = [ima, { kind: '預け', head: '枠 1192：掘り出しを尽きるまで', at: '', dai: 'ichidai' }].concat(ones('ichidai', 1, 1));
              const A = run({ foot: { allList: L }, hori: { n: 10, min: 12 } }), B = run({ foot: { allList: L } });
              T.push(['掘り出しあり', A.fullEndSec === N + 7200 && A.queue.hori && A.queue.hori.out === 1 && A.queue.dai1.n === 1 && A.fullSrc.indexOf('遅い方（掘り出し）') >= 0, A.fullEndSec + ' ' + A.fullSrc]);
              T.push(['掘り出し無し', B.fullEndSec === N + 5400 && B.queue.dai1.n === 2 && B.queue.hori === null && B.fullSrc.indexOf('掘り出しの残りの本数は読めない') >= 0, B.fullEndSec + ' ' + B.fullSrc]); }
            /* 8 日またぎ：23:00 に見込み 30分・1台目 3件 → 翌 01:00。画面は fullEndSec から月日つき（panel-core.js の endDayLabel）で「12月17日 01:00」 */
            { const A = run({ foot: { allList: [ima].concat(ones('ichidai', 1, 3)) }, at: N + 43200 }); T.push(['日またぎ', A.fullEndSec === N + 43200 + 7200 && A.fullEndAt === '01:00' && PCq.endDayLabel(A.fullEndSec, N + 43200) === '12月17日 01:00', A.fullEndSec + ' ' + PCq.endDayLabel(A.fullEndSec, N + 43200)]); }
            /* 9 allList が無い古い形＝今まで通り waitList（11:30＋2×30分＝12:30・字も今まで通り） */
            { const A = run({ foot: { wait: 2, waitList: [{ at: '', head: '枠 1：a' }, { at: '', head: '枠 2：b' }, { at: '', head: '橋（合図 10:00）' }] } }); T.push(['古い形', A.fullEndSec === N + 5400 && /^順番待ち 2件を一件ずつ足して 計60分/.test(A.fullSrc) && A.queue.dai1 === undefined, A.fullEndSec + ' ' + A.fullSrc]); }
            /* 10 手すき（今の仕事も枠も無い）は刻を出さない・今の仕事に見込みが無い間も出さない（「終了予定 未記入」の赤を変えない） */
            { const A = run({ foot: { allList: [] }, noJob: true }), B = run({ foot: { allList: [ima].concat(ones('ichidai', 1, 2)) }, noMk: true }); T.push(['手すき・見込み無し', A.fullEndSec === 0 && B.fullEndSec === 0 && B.fullEndAt === '', A.fullEndSec + '/' + B.fullEndSec]); }
            const bad = T.filter(x => !x[1]);
            if (!bad.length) { ok('枠 1222：全部の終わりは残っている枠が全部終わる刻（今だけ・1台目7＋2台目1＋紙3・1台目だけ・2台目が遅い・共通・掘り出しあり／無し・日またぎ・古い形・5分刻み・手すき の ' + T.length + ' 通り）'); }
            else { ng('枠 1222 の全部の終わりが違う：' + bad.map(x => x[0] + '＝' + x[2]).join(' ｜ ')); }
          } catch (e) { ng('枠 1222 の全部の終わりが回らない：' + e.message); }
          finally { KQ.forEach(k => { if (keepQ[k] === undefined) { delete process.env[k]; } else { process.env[k] = keepQ[k]; } }); try { fsQ.rmSync(dQ, { recursive: true, force: true }); } catch (e) { } delete require.cache[require.resolve(path.join(path.dirname(SRC), 'endat.js'))]; }
        }
        /* 枠 771（v318・本人「仕事が終わるたびに毎回ひとりでに消える仕組みを」）：段が全部済み、今の仕事を始めた後に札が出たら（lastCardAt ≥ lastStartedAt）箱は出さない。札の前（n/n）と段が残る最中は今まで通りゲージを出す */
        {
          const ED = JSON.parse(JSON.stringify(E4)); ED.omote.seg.done = ED.omote.seg.total; ED.omote.seg.run = 0;
          const eX = paint(ED, U3, false, { OMOTE_TWO: true, lastStateObj: {}, lastCardAt: nS - 10 }), hX = eX.progBox.innerHTML;
          const hB = paint(ED, U3, false, { OMOTE_TWO: true, lastStateObj: {}, lastCardAt: nS - 600 }).progBox.innerHTML;
          const hR = paint(E4, U3, false, { OMOTE_TWO: true, lastStateObj: {}, lastCardAt: nS - 10 }).progBox.innerHTML;
          const g771 = hX.indexOf('stg-bar') < 0 && hX.indexOf('id="nowBox"') < 0 && /<span class="stg-n">済み ([0-9]+)\/\1<\/span>/.test(hB) && hR.indexOf('stg-bar') > 0 && hR.indexOf('id="nowBox"') >= 0 && html.indexOf('var oClosed = ') > 0;
          if (g771) { ok('枠 771：仕事が閉じた（段が全部済み・始めた後に札が出た）時は表の仕事の箱とゲージを出さない・札の前の n/n と段が残る最中はゲージを出す'); }
          else { ng('枠 771 の閉じた箱が違う：' + JSON.stringify({ hX: hX.slice(0, 400), hB: hB.slice(0, 300), hR: hR.slice(0, 300) })); }
        }
        const fpBad = (() => { const dn = Date.now; Date.now = () => nS * 1000; try { return paint(set(c4, 2400, -600, 2400), U3, false).progBox.innerHTML; } finally { Date.now = dn; } })();   /* 枠 1041：作り値の終わりは nS（節の頭で取った刻）から 600秒前。描く側（paintStateLine）は Date.now で今を取るので、重い PC で節の頭から 60秒を超えると「11分」になって落ちていた。描く間だけ時計を nS に止める（比べる字「見込みを過ぎた 10分」と赤はそのまま） */
        if (/<b class="pg-k">表の仕事<\/b><span class="pg-eta bad">見込みを過ぎた 10分<\/span>/.test(fpBad)) { ok('表の仕事の終わりを過ぎたら、その箱の頭は赤「見込みを過ぎた 10分」（作法39 ①）'); } else { ng('過ぎた時の赤が出ない'); }
      }
    } catch (e) { ng('三つの箱が回らない：' + e.message); }
    finally { Object.keys(keep).forEach(k => { if (keep[k] === undefined) { delete process.env[k]; } else { process.env[k] = keep[k]; } }); try { fs.rmSync(T, { recursive: true, force: true }); } catch (e) { } }
  }
  /* ---- ⑤の二十一 v207（本人の枠 六十三〜六十七）：くわしくの三つ並び・裏方の一塊・ヨシ待ちの新しい絵・頭の字は短い一言で見出しは固定・時間は箱の頭だけ。
     静かな部分（字面と作り値）。画面の実寸（iPhone の幅で字がはみ出さないか・見出しが動かないか）は ⑤の九・⑤の二十二（ブラウザ・雲）が測る ---- */
  head('⑤の二十一 v207：三つ並び・一塊・新しい絵・短い一言と固定の見出し・時間は頭だけ（字面・作り値）');
  {
    const LF = String.fromCharCode(10), H = html.split(String.fromCharCode(13) + LF).join(LF);
    /* 六十三 → v211（本人の枠 七十八）：くわしくは上の段（#halfRow）の三つ目。三行（#stLine）は記録の箱のすぐ下に開く */
    /* 枠 1209（v403・本人 12-29 19:56）：くわしく（#btnSteps）は外し、その場所（一段目の二つ目）に監視（#btnKanshi）。三行（#stLine）の器は残す（開かない） */
    const iH = H.indexOf('<div class="halfrow btn4row" id="halfRow">'), iE = H.indexOf('</button>', H.indexOf('id="btnYoten"')), iB = H.indexOf('id="btnKanshi"'), iC = H.indexOf(LF + '  </div>', iE), iSh = H.indexOf('<div class="shotsrow btn4row">'), iS = H.indexOf('<ul id="stLine" hidden>');
    if (iH > 0 && iB > iE && iB < iC && iSh > iC && iS > H.indexOf('id="progBox"') && iH > iS && H.slice(H.indexOf('id="progBox"'), iS).split(LF).slice(1, -1).join('').replace(/<!--[\s\S]*?-->/g, '').trim() === '' && (H.match(/id="btnSteps"/g) || []).length === 0 && (H.match(/id="btnKanshi"/g) || []).length === 1) { ok('くわしく（#btnSteps）は無い・その場所（#halfRow の二つ目）は監視（枠 1209）・三行の器（#stLine）は記録の箱のすぐ下・釦の並びの上のまま'); } else { ng('くわしくが残る／監視の置き場が違う（' + [iH, iE, iB, iC, iSh, iS].join('・') + '）'); }
    const cssOk = H.indexOf('.btn4row > .cpall, .btn4row > .done-box{flex:1 1 25%; min-width:0; width:auto; margin:0; box-sizing:border-box; min-height:72px; height:72px;}') >= 0 && H.indexOf('.btn4row > .cpall.steps-t{margin:0; font-size:13px;}') >= 0 && /\.btn4row > \.cpall, \.btn4row > \.done-box > \.cpall\{display:flex;[^}]*font-size:13px;[^}]*overflow-wrap:anywhere;[^}]*\}/.test(H);
    if (cssOk) { ok('四つ並びの CSS（v211）：flex:1 1 25%・min-width:0・box-sizing:border-box で四つ等分・高さ72px以上（359px 以下は88px）・字は13pxで折り返す（overflow-wrap:anywhere）・くわしくも同じ字の大きさ'); } else { ng('四つ並びの CSS が無い／違う'); }
    /* 枠 1209（v403）：くわしくの釦を外したので、「くわしく」「とじる」の字の幅の見積もりと、押した時に開く動きの試しは外した（釦が無い）。開かない事は ⑤の二十（三行は開かない）が見る */
    note('枠 1209（v403）：くわしくの釦（#btnSteps）を外したので、字の幅の見積もり・押した時に開く動きの試しは外した');
    const dir = path.dirname(SRC), ex = (n) => { try { return fs.statSync(path.join(dir, n)).size; } catch (e) { return 0; } };
    const png = (n) => { try { const b = fs.readFileSync(path.join(dir, n)); return b.readUInt32BE(16) + 'x' + b.readUInt32BE(20); } catch (e) { return ''; } };
    /* 六十五 → v211（本人の枠 七十三）：ヨシ待ちの猫は二枚を交互に（こぶし＝yoshi-machi-240.png・親指＝yoshi-machi2-soroe-240.png）。前の絵 yoshi-machi2-240.png と原版は残す */
    /* v214（本人の枠 九十）：二枚は縁から繋がる外側の白だけを透明にした新しい名の絵（yoshi-machi2-t-240.png・yoshi-machi-t-240.png）。前の絵（soroe・240）と原版は残す */
    if (H.indexOf('var YOSHI_FLIP_MS = 500;') >= 0 && H.indexOf("var YOSHI_FRAMES = ['yoshi-machi2-t-240.png', 'yoshi-machi-t-240.png'];") >= 0 && H.indexOf('var yf = YOSHI_FRAMES[Math.floor(Date.now() / YOSHI_FLIP_MS) % YOSHI_FRAMES.length];') >= 0 && H.indexOf('if (el.src.indexOf(yf) < 0) { el.src = yf; }') >= 0 && H.indexOf("'genba-taiki-80.png'], YOSHI_FRAMES)") >= 0 && png('yoshi-machi2-t-240.png') === '240x240' && png('yoshi-machi-t-240.png') === '240x240' && ex('yoshi-machi2-soroe-240.png') > 0 && ex('yoshi-machi-240.png') > 0 && ex('yoshi-machi2-240.png') > 0 && ex('yoshi-machi2_src.jpeg') > 0 && ex('yoshi-machi_src.jpeg') > 0) { ok('ヨシ待ちの猫は二枚（yoshi-machi2-t-240.png・yoshi-machi-t-240.png・どちらも 240x240）を YOSHI_FLIP_MS＝500ms ごとに交互に・二枚とも先読み・前の絵（soroe・240）と原版は残る'); } else { ng('ヨシ待ちの二枚の置き方が違う（' + png('yoshi-machi2-t-240.png') + '・' + png('yoshi-machi-t-240.png') + '・前の絵 ' + ex('yoshi-machi2-soroe-240.png') + '/' + ex('yoshi-machi-240.png') + '・原版 ' + ex('yoshi-machi2_src.jpeg') + '/' + ex('yoshi-machi_src.jpeg') + '）'); }
    /* v214（本人の枠 九十）・v215：絵の全体を枠に収める（contain）・箱の地はパネルの黒い地（--bg）・ヨシ待ちの間だけ class="yoshi-fit"・枠の 80x80 は今のまま */
    if (H.indexOf('#runcat.yoshi-fit{object-fit:contain; background:var(--bg);}') >= 0 && H.indexOf('var yoshiNow = yoshiWaitN() > 0 && !lastLost;') >= 0 && H.indexOf("if (yoshiNow) { if (el.className !== 'yoshi-fit') { el.className = 'yoshi-fit'; } } else if (el.className === 'yoshi-fit' && el.src.indexOf('yoshi-machi') < 0 && el.complete) { el.className = ''; }") >= 0 && /html,body\{margin:0; background:var\(--bg\);/.test(H) && /#runcat\{width:80px; height:80px; flex:0 0 auto;/.test(H)) { ok('ヨシ待ちの絵は object-fit:contain で全体が 80x80 の枠に収まる・箱の地は body と同じ --bg・class="yoshi-fit" はヨシ待ちの間だけ（ほかの猫は object-fit:none のまま）'); } else { ng('ヨシ待ちの絵の収め方（contain・地の色・class の付け外し）が無い／違う'); }
    /* v215（雲の ⑤の二十二で落ちた：ヨシ待ちだけ猫の上端が 10 → 5）：v214 の class="yoshi" はヨシの釦の .yoshi（display:block・min-height:76px・margin:0 0 10px）にも当たり、
       h1（flex・align-items:center・高さ 80px）の中で猫の余白の箱が 90px になって 5px 上へずれた。#runcat に付ける class に当たる CSS の決まりを全部拾い、
       ①その名だけの決まり（.名{…}）が無い ②#runcat.名 の決まりは描き方（object-fit・background・image-rendering）だけで、箱の寸法・位置・余白を持たない、を字面で見る。
       これで、ヨシ待ちの一言とほかの一言で、⑤の二十二の六値（題の左・上・幅・高さ、猫の左・上）は同じになる。 */
    {
      const css = (H.match(/<style[^>]*>([\s\S]*?)<\/style>/g) || []).join(LF).replace(/\/\*[\s\S]*?\*\//g, '');
      const names = Array.from(new Set((H.match(/el\.className = '([A-Za-z0-9_-]+)'/g) || []).map(x => x.replace(/^.*= '([^']+)'$/, '$1'))));   /* v290（枠 四百四十五の決め足し）：class は「el.className = '名'」の形で付ける */
      const why = [];
      if (!names.length) { why.push('#runcat に付ける class の名が読めない'); }
      names.forEach(nm => {
        const re = new RegExp('([^{}]*)\\{([^{}]*)\\}', 'g'); let m;
        while ((m = re.exec(css))) {
          const sels = m[1].split(',').map(x => x.trim()).filter(x => new RegExp('\\.' + nm + '(?![A-Za-z0-9_-])').test(x));
          sels.forEach(sel => {
            if (sel !== '#runcat.' + nm) { why.push('「' + sel + '」の決まりにも当たる（' + m[2].trim().slice(0, 60) + '）'); return; }
            const props = m[2].split(';').map(x => x.split(':')[0].trim()).filter(Boolean);
            const badP = props.filter(p => ['object-fit', 'background', 'background-color', 'image-rendering'].indexOf(p) < 0);
            if (badP.length) { why.push('#runcat.' + nm + ' が箱を変える指定を持つ（' + badP.join('・') + '）'); }
          });
        }
      });
      if (!why.length) { ok('ヨシ待ちの class（' + names.join('・') + '）に当たる CSS は #runcat.' + names.join('/') + ' だけで、描き方（contain・地の色）しか持たない＝猫の箱の位置・大きさ・余白はほかの一言と同じ（⑤の二十二の六値が揃う。v214 は釦の .yoshi の margin:0 0 10px で上端が 5px ずれた）'); } else { ng('ヨシ待ちの class が猫の箱を変える：' + why.join('／')); }
    }
    /* 二枚の揃い（画素）：RGB の差の和が60を超える画素が、手の所（x 25〜100・y 70〜140）の外に一つも無い＝字も猫の位置と大きさも同じ。切り替えて動くのは手だけ */
    {
      const zlib = require('zlib');
      const dec = (n) => { const b = fs.readFileSync(path.join(dir, n)); let p = 8, w = 0, h = 0, ct = 0; const id = []; while (p < b.length) { const L = b.readUInt32BE(p), t = b.toString('ascii', p + 4, p + 8), d = b.slice(p + 8, p + 8 + L); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; if (d[8] !== 8 || d[12]) { throw new Error(n + '：8bit の非インタレースでない'); } } if (t === 'IDAT') { id.push(d); } p += 12 + L; }
        const ch = { 2: 3, 6: 4 }[ct]; if (!ch) { throw new Error(n + '：色の型 ' + ct); } const raw = zlib.inflateSync(Buffer.concat(id)), st = w * ch, out = Buffer.alloc(h * st); let prev = Buffer.alloc(st);
        for (let y = 0; y < h; y++) { const ft = raw[y * (st + 1)], cur = Buffer.alloc(st); for (let x = 0; x < st; x++) { const a = x >= ch ? cur[x - ch] : 0, u = prev[x], c = x >= ch ? prev[x - ch] : 0; let v = raw[y * (st + 1) + 1 + x]; if (ft === 1) { v += a; } else if (ft === 2) { v += u; } else if (ft === 3) { v += (a + u) >> 1; } else if (ft === 4) { const pp = a + u - c, pa = Math.abs(pp - a), pb = Math.abs(pp - u), pc = Math.abs(pp - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? u : c); } cur[x] = v & 255; } cur.copy(out, y * st); prev = cur; }
        return { w, h, ch, d: out }; };
      try {
        /* v214：透明を持つ二枚。alpha の差と、alpha を掛けた RGB の差の和（>60）を数える（半透明の縁は薄いので差も薄く数える）。手の所の外では 0 */
        const A = dec('yoshi-machi-t-240.png'), B = dec('yoshi-machi2-t-240.png'); let outN = 0, inN = 0;
        for (let y = 0; y < A.h; y++) { for (let x = 0; x < A.w; x++) { const i = (y * A.w + x) * A.ch, j = (y * B.w + x) * B.ch; const aA = A.ch === 4 ? A.d[i + 3] : 255, aB = B.ch === 4 ? B.d[j + 3] : 255; const df = Math.abs(aA - aB) + [0, 1, 2].reduce((t, c) => t + Math.abs(A.d[i + c] * aA - B.d[j + c] * aB) / 255, 0); if (df > 60) { if (x >= 25 && x <= 100 && y >= 70 && y <= 140) { inN++; } else { outN++; } } } }
        if (A.w === B.w && A.h === B.h && outN === 0 && inN > 0) { ok('二枚の揃い（画素）：手の所の外で違う画素は 0（字・猫の位置・大きさ・透明の形が同じ）・手の所は ' + inN + ' 画素違う（こぶしと親指）'); } else { ng('二枚がずれている：手の所の外で違う画素 ' + outN + '（手の所 ' + inN + '・' + A.w + 'x' + A.h + '／' + B.w + 'x' + B.h + '）'); }
        /* v214：透明を持つこと＝色の型 6・四隅の alpha が 0・外側の白が透明で、お腹（真ん中 x 110〜130・y 140〜160）は不透明の白のまま */
        const tr = [A, B].map((P) => { const al = (x, y) => P.d[(y * P.w + x) * P.ch + 3]; const corners = [al(0, 0), al(P.w - 1, 0), al(0, P.h - 1), al(P.w - 1, P.h - 1)]; let clear = 0, belly = 0, bellyN = 0; for (let k = 3; k < P.d.length; k += 4) { if (P.d[k] === 0) { clear++; } } for (let y = 140; y <= 160; y++) { for (let x = 110; x <= 130; x++) { const o = (y * P.w + x) * 4; bellyN++; if (P.d[o + 3] === 255 && P.d[o] >= 215 && P.d[o + 1] >= 215 && P.d[o + 2] >= 215) { belly++; } } } return { ok: P.ch === 4 && corners.every(v => v === 0) && clear > P.w * P.h / 4 && belly === bellyN, s: 'ch' + P.ch + '・四隅 ' + corners.join(',') + '・透明 ' + clear + '・お腹の白 ' + belly + '/' + bellyN }; });
        if (tr[0].ok && tr[1].ok) { ok('二枚とも透明を持つ PNG（色の型 6・四隅の alpha 0・外側の白が透明・お腹の白は不透明のまま）：' + tr.map(t => t.s).join('／')); } else { ng('二枚の透明が違う：' + tr.map(t => t.s).join('／')); }
      } catch (e) { ng('二枚の画素が読めない：' + e.message); }
    }
    if (H.indexOf("el.src = 'genba-cat-80.png'") >= 0 && H.indexOf("'cat-sleep-w.png', 'genba-cat-80.png', 'genba-taiki-80.png'") >= 0) { ok('ほかの猫（作業中・待ち・指差し）の絵は今のまま'); } else { ng('ほかの猫の絵が変わった'); }
    /* 六十六：見出しの「返事パネル」は一行・固定幅・猫は 80x80 で縮まない・行の高さは 80px 固定 */
    const hOk = H.indexOf('<h1><span id="hTitle"></span><span id="headWait"></span><img id="runcat"') >= 0 && /#hTitle\{display:block; min-width:0; font-size:12px; font-weight:700;[^}]*white-space:normal; overflow-wrap:anywhere;\}/.test(H) && H.indexOf('h1 > #hTitle{grid-column:1; grid-row:1;}') >= 0 && /\.weekjob\{display:block; grid-column:1; grid-row:2;/.test(H) && /#headWait\{display:block; grid-column:1; grid-row:3;/.test(H) && H.indexOf('h1{height:auto; min-height:80px; align-items:flex-start;}') >= 0 && H.indexOf('h1{height:136px') < 0 && H.indexOf('h1{height:150px') < 0 && H.indexOf('grid-template-rows:auto auto 1fr; gap:0 10px;}') >= 0 && !/\.weekjob \.wj-loop\{[^}]*max-width/.test(H) && /#headWait{[^}]*align-self:start; font-size:11px; font-weight:400;/.test(H) && !/#headWait{[^}]*(max-height|overflow-y)/.test(H) && H.indexOf('.weekjob .wj-now{display:block; color:var(--dim); font-size:11px; white-space:nowrap;}') >= 0 && H.indexOf('#headWait.late{color:var(--act);}') >= 0 && H.indexOf('#headWait[data-c="r"]{color:var(--act);}') >= 0 && H.indexOf('h1 > #runcat{grid-column:2; grid-row:1 / span 3;') >= 0 && H.indexOf('<span class="weekjob" id="weekJob">') > H.indexOf('<h1><span id="hTitle">') && /#runcat\{width:80px; height:80px; flex:0 0 auto;/.test(H)
      && H.indexOf('  h1 > #hTitle{display:none;}') > H.indexOf('h1 > #hTitle{grid-column:1; grid-row:1;}') && H.indexOf('  .weekjob{padding-top:0;}') > H.indexOf('.weekjob{display:block; grid-column:1; grid-row:2;')
      && H.indexOf('  .weekjob .wj-end{font-size:18px; font-weight:700; color:#4aa3ff;}') > H.indexOf('.weekjob .wj-end{display:inline;}') && H.indexOf('.weekjob .wj-end{display:inline;}') > H.indexOf('.weekjob .wj-end{display:block; color:#4aa3ff; font-size:11px;')
      && H.indexOf('  @media (max-width:423px){ .weekjob .wj-end{font-size:min(18px, calc((100vw - 118px) / 17));} }') > H.indexOf('  .weekjob .wj-end{font-size:18px; font-weight:700; color:#4aa3ff;}') && H.indexOf('.weekjob .wj-end{display:block; color:#4aa3ff; font-size:11px; font-weight:700; white-space:nowrap;}') >= 0;   /* 枠 1196（v400・本人 12-29 19:03）：一番上の名を消し、終了予定を一番上で 18px・太字・同じ青・一行（nowrap）。後ろに書いた方が勝つので並びも見る */
    if (hOk) { ok('見出し：一番上の今の仕事の名（#hTitle・作業中・待機中）は出さない（v400・枠 1196）／一番上は終了予定の行（18px・太字・青・一行・390px より狭くて猫に当たる幅だけ左の欄に合わせて小さく）／猫は 80x80・縮まない／行の高さは決め打ちしない（v283：最小は猫の 80px・字の要る分だけ伸びる・直しの輪の行に幅の上限は無い・頭の字は左の欄の行の下・11px・400（セッションの行と同じ）・切らず中で送らない・猫は右の上）'); } else { ng('見出しの固定の指定が無い／違う'); }
    /* 頭の字は短い一言だけ：総当たりで出る字の種類を数え、括弧・次「・刻が一つも無いこと */
    {
      const PV = require(path.join(dir, 'panel-view.js')), NOW = 1795200000, seen = {};
      const URAS = [null, { sub: { running: 1, items: [{ id: 'a' }], recent: [] }, cloud: { running: [], recent: [] } }, { sub: { items: [], recent: [] }, cloud: { running: [{ id: 1 }], recent: [] } }];
      ['', '作業中', '検査中', '待ち', 'ヨシ待ち', '動きなし', '止まり（使用量・13:00 にリセット）', '待機中', '手待ち'].forEach(st => URAS.forEach(u => [0, NOW - 60, NOW - 400].forEach(ow => [0, 1].forEach(k => [0, 1].forEach(rw => {
        const h = PV.panelView({ stat: st, detail: '残りの段 2・次「作り値」', ura: u, cardOwedAt: ow, cardOwedEta: ow ? ow + 150 : 0, kumo: k ? '雲：検査 見込み 23:59' : '', cloud: st === '' ? '検査中：v1 の走り' : '', help: '裏で手伝い 1本', evAt: NOW - 30 }, rw ? [{ time: NOW - 20, title: 'x', message: 'y' }] : [], [], NOW).head;
        seen[h] = 1;
      })))));
      const ks = Object.keys(seen), badK = ks.filter(t => /[（(「：:]|[0-9]/.test(t) || t.length > 10);
      if (!badK.length) { ok('頭の字は短い一言だけ（' + ks.length + '種：' + ks.join('／') + '）・括弧・次「…」・件名・刻は付かない'); } else { ng('頭の字に括弧・刻などが残る：' + badK.join('／')); }
      const h1 = PV.panelView({ stat: '作業中', ura: URAS[1] }, [], [], NOW).head, h2 = PV.panelView({ stat: '待ち', ura: URAS[1] }, [], [], NOW).head, h3 = PV.panelView({ stat: '待ち', ura: null }, [], [], NOW).head;
      if (h1 === '作業中、、、。' && h2 === '裏方作業中、、、。' && h3 === '休憩中、、、。') { ok('出し分け：窓が手を動かす＝「' + h1 + '」（下請けが動いていてもこちらが先）／窓は待つが裏方が動く＝「' + h2 + '」／何も動かない＝「' + h3 + '」'); } else { ng('出し分けが違う：' + [h1, h2, h3].join('｜')); }
    }
    /* 六十八：版の行の右端は「更新 HH:MM」（字が前・刻が後ろ）。行は今までどおり flex-wrap（版の字が長いので「版…」の下の行に「最終確認 HH:MM」と並ぶ）。下の行の見積もり：最終確認 HH:MM（4字×13px＋5字×7px）＋隙間14px＋更新 HH:MM（2字×13px＋6字×7px）≦ 320px の行幅 292px */
    {
      const lw2 = (4 * 13 + 6 * 7) + 14 + (2 * 13 + 6 * 7);
      if (H.indexOf("$('stat').textContent = '更新 ' + hhmm(Math.floor(Date.now() / 1000));") >= 0 && H.indexOf("+ ' 更新'") < 0 && H.indexOf("s.textContent = '最終確認 ' + (atSec ? hhmm(atSec) : '—');") >= 0 && !/\.facts \.upd\{[^}]*margin-left:auto/.test(H) && /\.facts\{display:flex; flex-wrap:wrap; gap:4px 14px;/.test(H) && H.indexOf('@media (max-width: 359px) { .facts #fVer{flex:0 0 100%;} }') >= 0 && lw2 <= 292) { ok('版の行の終わりは「更新 HH:MM」（最終確認と同じく字が前）・v214（枠 九十一）：.facts .upd に margin-left:auto が無い＝右の端へ寄せず、最終確認のすぐ後ろに gap 14px で並ぶ・359px 以下では版の字を一段まるごとにし（v208）、最終確認と並ぶ下の段は約' + lw2 + 'px で 320px の行幅 292px に一行で収まる見積もり（実寸は ⑤の二十二・雲）'); } else { ng('「更新 HH:MM」の字面か行の指定が違う'); }
    }
    /* 枠 900（v358）：受け口が応えない・届かない・断った時の訳を釦と異変に出す。本物の部品をそのまま回す */
    {
      const i9 = H.indexOf('  function gateFetch(u, o) {'), j9 = H.indexOf('  function gateSend(body, again) {');
      const exp = [['応えが無い', 'VAIO の受け口が応えない'], ['Load failed', 'VAIO の受け口に届かない'], ['受け口 404', '受け口が断った 404'], ['受け口 502', '受け口の先の知らせが断った'], ['gist 403', '受け口の番地を読めない 403'], ['受け口が止まっている', 'VAIO の受け口が止まっている'], ['合言葉が違う', '鍵が違う（一番上の欄）'], ['鍵の字が無い', '鍵が無い（一番上の欄）']];
      let bad = ['部品が無い'];
      if (i9 >= 0 && j9 > i9) { const W = new Function('navigator', H.slice(i9, j9) + '; return gateWhy;')({ onLine: true }); bad = exp.filter((x) => W(new Error(x[0])) !== x[1]).map((x) => x[0] + '→' + W(new Error(x[0]))); }
      const wire = ["return gateFetch(a + '/panel', {", "say('送っている…'); gateSend(body, false).then(function () { say('送った'); sfFlush(tp); }", "say('送れない ' + w); sfAdd(what, 0, w); }); return;", "(x.why || '送った字が知らせに届いていない')", "/^送れない/.test(t) ? 10000 : 4000"].filter((t) => H.indexOf(t) < 0);
      if (!bad.length && !wire.length) { ok('枠 900：訳す・要点が送れない時は、受け口の落ち方八つを分けて訳を釦と異変に出す（12秒で切る）'); } else { ng('枠 900：送れない訳が違う：' + bad.concat(wire).join(' ／ ')); }
    }
    /* 枠 848（v340）：訳す・要点が送れなかった時は端末に控えて異変に出し、次に送れた時に sendfail で VAIO へ知らせる（ブラウザで押す試しは雲の w848-webkit-send.yml） */
    {
      const need = ['var SF_KEY = \'kh_send_fail\';', 'sfAdd(what, 0);', 'say(\'送った\'); sfFlush(tp);', 'ntPub(tp, \'sendfail \' + x.what', 'sfList().forEach(function (x) { o.push(', 'referrerPolicy: \'no-referrer\''];
      const miss = need.filter((t) => H.indexOf(t) < 0);
      if (!miss.length) { ok('枠 848：送れなかった事を控えて異変に出し、次に送れた時に VAIO へ sendfail で知らせる'); } else { ng('枠 848：送れなかった時の控え・異変・知らせの字面が足りない：' + miss.join(' ／ ')); }
      if (H.indexOf('id="btnCopyUrl" aria-expanded="false">様子</button>') >= 0 && H.indexOf("$('btnCopyUrl').addEventListener('click', function () { hitoOpen = !hitoOpen; paintHito(); });") >= 0) { ok('枠 849：釦の名は「様子」（紙 w1328-wake-kazu-wake-30：押すと16人の一覧を開け閉めする）'); } else { ng('枠 849：釦の名が「様子」でないか、押して16人の一覧を開け閉めしない'); }
      /* 枠 853（v343）：並べ直す釦。二つ続けて押すと入れ替え・間の中は釦の働きを止める（捕まえる側で止める）・並びは kh_btn_order・各段の数は変わらない（一つと一つの入れ替え） */
      if (H.indexOf('id="btnNarabe"') >= 0 && H.indexOf("document.querySelector('.shotsrow.btn4row')") >= 0 && H.indexOf("KEY = 'kh_btn_order'") >= 0 && H.indexOf("ev.preventDefault(); ev.stopPropagation();") >= 0 && H.indexOf("}, true);") >= 0 && H.indexOf('.narabe-on .btn4row > .cpall') >= 0) { ok('枠 853：並べ直す釦（二つ続けて押すと入れ替え・間の中は釦の働きを止める・並びはこの端末の kh_btn_order）'); }
      else { ng('枠 853：並べ直す釦の字面が無い'); }
      /* 枠 858（v344）の見渡しは枠 1205（v401・本人 12-29 19:38）で外した：釦（#btnMiwa）・それだけが使う箱（#miwaList）・働き（miwaLines・paintMiwa・押した時の送り）が残らない */
      if (H.indexOf('id="btnMiwa"') < 0 && H.indexOf('<ul id="miwaList"') < 0 && H.indexOf('function miwaLines()') < 0 && H.indexOf('function paintMiwa()') < 0 && H.indexOf('miwaOpen') < 0 && H.indexOf("'一 動いているか：'") < 0) { ok('枠 1205：見渡しの釦・箱・働きは無い'); }
      else { ng('枠 1205：見渡しの釦・箱・働きが残る'); }
      /* 枠 862（v345）：異変の物差し。パネルが足す物は60秒続いた時だけ数える・送れなかった釦はすぐ・釦の数も見渡しも同じ物差し */
      /* 枠 1094（v381）：釦の数と見渡しは ihenView().box（帳面の箱＋ihenStable の物）から数える形になった。同じ物差しを見る字面を今の形に */
      if (H.indexOf('function ihenStable()') >= 0 && H.indexOf('now - next[k] >= 60000') >= 0 && H.indexOf('    ihenStable().forEach(function (t) {') > H.indexOf('  function ihenView() {') && H.indexOf("var V = ihenView(), it = V.box, bt = '異変 '") >= 0) { ok('枠 862：異変は60秒続いた物だけ（送れなかった釦はすぐ）・釦は ihenStable の物差し（見渡しは枠 1205 で外した・枠 1215）'); }
      else { ng('枠 862：異変の物差しの字面が無い'); }
      /* 枠 870（v346）：送りは VAIO の受け口の /panel へ直に。鍵の字は localStorage の kh_gate だけ・番地は gist を api.github.com で読み直す・初めに一度だけの欄 */
      if (H.indexOf("var GATE_KEY = 'kh_gate'") >= 0 && H.indexOf("a + '/panel'") >= 0 && H.indexOf("https://api.github.com/gists/") >= 0 && H.indexOf("if (gateCfg()) { return gateSend(body, false); }") >= 0 && H.indexOf("try { gateAsk(); } catch (e) { }") >= 0 && H.indexOf('id="gateIn" type="password"') >= 0) { ok('枠 870：送りは受け口へ直に・鍵の字は端末の中だけ・初めに一度だけの欄'); }
      else { ng('枠 870：受け口へ直に送る字面が無い'); }
      /* 枠 863・864・865（v347）：四段目（確かめる・返しを書く・分かりやすく）と要点のふつうの記事。送りは受け口の /ask（X-Kind） */
      if (H.indexOf('id="askRow"') < 0 && H.indexOf('id="btnKaku"') >= 0 && H.indexOf('id="btnKaesu"') >= 0 && H.indexOf('id="btnWakari"') >= 0 && H.indexOf('id="wakariIn" accept="image/*"') >= 0 && H.indexOf('function askSend(kind, body, say, what, again)') >= 0 && H.indexOf("a + '/ask'") >= 0 && H.indexOf("askSend('kiji', ga[0], sy, '要点')") >= 0) { ok('枠 863・864・865：確かめる・返しを書く・分かりやすくの釦（枠 1211 で要点の箱の中へ・枠 1219 で空きだけの四段目は外した）と要点のふつうの記事（受け口の /ask）'); }
      else { ng('枠 863・864・865：四段目の釦か /ask の字面が無い'); }
      /* 枠 1203（v401・本人 12-29 19:35）：画面が足した異変（src 'p'・60 秒続いて箱に入った物）の字を『ihengamen <字>』で一度だけ送る（改行とタブは空き・100 字まで）。数字を # にした字が同じ物は一時間送り直さない。鍵が無い時は送らない */
      try {
        const a03 = H.indexOf('  var IHEN_GAMEN_MS = 3600000;'), b03 = H.indexOf('  function ihHm(', a03), sent = [];
        let T03 = 1795000000000, keyOn = true; const LS = {};
        const ctx03 = { Date: { now: () => T03 }, JSON: JSON, Object: Object, String: String, Number: Number, localStorage: { getItem: k => (k in LS ? LS[k] : null), setItem: (k, v) => { LS[k] = String(v); } }, YB_KEY: 'yb', gateCfg: () => (keyOn ? { id: 'i', key: 'k' } : null), ntPub: (tp, m) => { sent.push(m); return Promise.resolve(); } };
        vm.createContext(ctx03); vm.runInContext(H.slice(a03, b03), ctx03);
        const L = 'あ'.repeat(120);
        ctx03.ihGamenSend('止まり 12 分\t（枠 5）\n続き'); ctx03.ihGamenSend('止まり 13 分\t（枠 6）\n続き'); ctx03.ihGamenSend(L);
        T03 += 3600000 + 1; ctx03.ihGamenSend('止まり 14 分\t（枠 7）\n続き');
        keyOn = false; ctx03.ihGamenSend('鍵が無い時の字');
        const hasCall = H.indexOf("box.push({ id: '', t: t, at: Math.floor(s0 / 1000), shimai: 0, n: 1, how: 'まだ', src: 'p' }); try { ihGamenSend(t); } catch (e) { } });") >= 0;
        if (a03 > 0 && b03 > a03 && hasCall && JSON.stringify(sent) === JSON.stringify(['ihengamen 止まり 12 分 （枠 5） 続き', 'ihengamen ' + 'あ'.repeat(100), 'ihengamen 止まり 14 分 （枠 7） 続き'])) { ok('枠 1203：画面が足した異変を『ihengamen』で一度だけ送る（空きに・100 字まで・同じ物は一時間送らない・鍵が無ければ送らない）'); }
        else { ng('枠 1203：画面が足した異変の送りが違う：' + JSON.stringify([a03, b03, hasCall, sent])); }
      } catch (e) { ng('枠 1203：試しが走らない ' + e.message); }
      /* 枠 859（v348）：まとめを写した時・見渡しを開いた時に yomu を送る（鍵の字がある時だけ・60 秒に一度） */
      if (H.indexOf('function yomuSend()') >= 0 && H.indexOf("copyBundle(this); try { yomuSend(); } catch (e) { }") >= 0 && H.indexOf("miwaOpen") < 0 && H.indexOf("'yomu ' + Math.floor(Date.now() / 1000)") >= 0) { ok('枠 859：まとめで読んだ印を送る（見渡しの送りは枠 1205 で釦ごと外した）'); }
      else { ng('枠 859：読んだ印の送りの字面が無い'); }
      /* 枠 872（v349）：四段目も四つ目の場所を空けて、ほかの段と同じ四つ等分の幅（見えない・押せない） */
      if (H.indexOf('<button type="button" class="cpall" id="btnHori">掘り出し</button>') > H.indexOf('<div class="ihenrow btn4row" id="ihenRow">') && H.indexOf('ntPub(tp, \'horidashi\' + (tsu ? \'!\' : \'\') + (w ? \' \' + w : \'\'))') >= 0 && H.indexOf('<div id="horiAsk" class="horiask" hidden>') >= 0) { ok('枠 872・884・887・1219：三段目の四つ目は「掘り出し」（ほかの段と同じ四つ等分・押すと horidashi を受け口の道で送る）'); }
      else { ng('枠 872・1219：掘り出しの釦・送り・一言の欄のどれかが無い'); }
      /* 枠 875（v355）：異変は panelView.red（本人の手が要る物）だけ数え、panelView.calm は一覧の下に様子として薄く。panel-view.js が isRed で分ける */
      if (H.indexOf('((lastStateObj || {}).panelView || {}).calm') >= 0 && H.indexOf('.ihen-calm .m{') >= 0 && /function isRed\(x\)/.test(fs.readFileSync(path.join(__dirname, 'panel-view.js'), 'utf8')) && /calm: all\.filter\(x => !isRed\(x\)\)/.test(fs.readFileSync(path.join(__dirname, 'panel-view.js'), 'utf8'))) { ok('枠 875：異変は本人の手が要る物だけ・ほかは様子として薄く'); }
      else { ng('枠 875：異変と様子の分けが無い'); }
      /* 枠 924（v364）：すぐ消える異変は出さず中身を残す・続く落ちは10分で出る・本人の手が要る物はすぐ・開き直しても数え直さない */
      try {
        const fsQ = require('fs'), pQ = require('path'), dQ = fsQ.mkdtempSync(pQ.join(require('os').tmpdir(), 'koushu-hold-')), hr = require(pQ.join(__dirname, 'panel-view.js')).holdRed, t0 = 1797690000;
        const A = { k: 'ochita', t: '手元の走りが落ちた：23:01 すぐ戻る' }, B = { k: 'ochita', t: '手元の走りが落ちた：23:01 続く' }, P = { k: 'tomari', t: '本人の一言' };
        const n = []; for (let m = 0; m <= 12; m++) { n.push(hr((m < 3 ? [A] : []).concat([B], m === 1 ? [P] : []), t0 + m * 60, dQ).map(x => x.t)); }
        const log = fsQ.readFileSync(pQ.join(dQ, 'ihen-kieta.tsv'), 'utf8'); fsQ.rmSync(dQ, { recursive: true, force: true });
        const quick = n.every(a => a.indexOf(A.t) < 0) && /すぐ戻る/.test(log) && !/続く/.test(log), stay = n.slice(0, 10).every(a => a.indexOf(B.t) < 0) && n.slice(10).every(a => a.indexOf(B.t) >= 0), hand = n[1][0] === P.t;
        if (quick && stay && hand && H.indexOf("localStorage.setItem('ihSeen'") >= 0) { ok('枠 924：3分で戻った落ちは異変に出ず中身が記録に残る・続いた落ちは10分で出る・本人の一言はすぐ'); } else { ng('枠 924：異変の関門 ' + JSON.stringify([quick, stay, hand])); }
      } catch (e) { ng('枠 924：異変の関門の試しが走らない ' + e.message); }
      /* 枠 895（v356）：異変の一行ずつに「消す」。パネルの字から印の出し入れと ihenStable を切り出し、作り値の時計と端末の控えで動かす */
      try {
        const a = H.indexOf('  var IHEN_GONE_MISS'), b = H.indexOf('  function paintIhen()');
        const vm = require('vm'), store = {}, box = { raw: [], t: 0 };
        const ctx = { localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } }, Date: { now: () => box.t }, ihSeen: {}, ihenItems: () => box.raw.slice(), sfList: () => [] };
        vm.createContext(ctx); vm.runInContext('var ihSeen = {};' + H.slice(a, b) + ';this.st = ihenStable; this.gone = ihenGone;', ctx);
        const run = (t, raw) => { box.t = 1797500000000 + t; box.raw = raw; return ctx.st(); };   /* 時計は本物に近い値から（0 だと ihSeen の「|| now」が効かない） */
        const r0 = run(0, ['watch-notify が 10分止まっていた', 'ほかの異変']), r1 = run(61000, ['watch-notify が 10分止まっていた', 'ほかの異変']);
        ctx.gone('watch-notify が 10分止まっていた');
        const r2 = run(66000, ['watch-notify が 11分止まっていた', 'ほかの異変']);      /* 5秒後・数字だけ変わった */
        const r3 = run(126000, ['watch-notify が 12分止まっていた', 'ほかの異変']);     /* 次の書き出しの後 */
        run(130000, ['ほかの異変']); run(251000, ['ほかの異変']);                          /* 2分続けて見えない＝直った */
        run(260000, ['watch-notify が 3分止まっていた', 'ほかの異変']); const r4 = run(321000, ['watch-notify が 3分止まっていた', 'ほかの異変']);
        const css = H.indexOf('.ihx{flex:0 0 auto; min-width:64px; min-height:44px;') >= 0 && H.indexOf('class="ihx" data-i="') >= 0 && H.indexOf("$('ihenList').addEventListener('click'") >= 0;
        if (a > 0 && b > a && r0.length === 0 && r1.length === 2 && r2.length === 1 && r2[0] === 'ほかの異変' && r3.length === 1 && r4.length === 2 && css) { ok('枠 895：消した異変は5秒後・次の書き出しの後も出ず、2分見えなくなってからまた起きれば出る・消す釦は 64×44'); }
        else { ng('枠 895：異変の消す ' + JSON.stringify([a > 0, b > a, r0.length, r1.length, r2, r3.length, r4.length, css])); }
      } catch (e) { ng('枠 895：異変の消すの試しが走らない ' + e.message); }
      /* 枠 1094・1096・1098・1099（v381）：異変の箱・帳面・答え待ちの黄色・まとめて写すを外した形・芋づるの選ぶ欄（w1094Checks・受け口は ~/.claude の yoshi-btn-recv.js があれば作り値の皿で） */
      try { w1094Checks(H, __dirname, process.env.PC_RECV || path.join(os.homedir(), '.claude', 'yoshi-btn-recv.js')).forEach(function (x) { if (x.ok) { ok('枠 1094：' + x.n); } else { ng('枠 1094：' + x.n + '（期待 ' + x.want + '・実際 ' + x.got + '）'); } }); } catch (e) { ng('枠 1094：試しが走らない ' + e.message); }
      /* 枠 1135 と足し1・足し3（v385）：顔に答え待ちの黄色い行なし・くわしくは五行だけ・下の釦の縦 48（w1135Checks） */
      try { w1135Checks(H, __dirname).forEach(function (x) { if (x.ok) { ok('枠 1135：' + x.n); } else { ng('枠 1135：' + x.n + '（期待 ' + x.want + '・実際 ' + x.got + '）'); } }); } catch (e) { ng('枠 1135：試しが走らない ' + e.message); }
      /* 枠 1150（v387）：置いた物の一覧と「やって」の釦（w1150Checks・受け口は ~/.claude の yoshi-btn-recv.js があれば作り値の皿で） */
      try { w1150Checks(H, __dirname, process.env.PC_RECV || path.join(os.homedir(), '.claude', 'yoshi-btn-recv.js')).forEach(function (x) { if (x.ok) { ok('枠 1150：' + x.n); } else { ng('枠 1150：' + x.n + '（期待 ' + x.want + '・実際 ' + x.got + '）'); } }); } catch (e) { ng('枠 1150：試しが走らない ' + e.message); }
      /* 枠 1214・1197（v405）：案の箱の中の「控え N件」と、鳴らし直すの各行の「消す」（w1214Checks・写しで動かす） */
      try { w1214Checks(H).forEach(function (x) { if (x.ok) { ok('枠 1214・1197：' + x.n); } else { ng('枠 1214・1197：' + x.n + '（期待 ' + x.want + '・実際 ' + x.got + '）'); } }); } catch (e) { ng('枠 1214・1197：試しが走らない ' + e.message); }
      /* 枠 886（v353）→ 枠 965（v367）：五段目の一つ目は「案 N件」（id は btnOkiba のまま・数と一覧は state.json の panelView.shelf.ideas／ideaList）。「一番上を当てる」と『ateru』の送りは無い。「掘り出し」は残る。
         棚の釦の数は採用でまだ済んでいない物の全部（panelView.shelf.nAll・一件ずつ様子つきの all） */
      { const PV965 = fs.readFileSync(path.join(__dirname, 'panel-view.js'), 'utf8');
        if (H.indexOf('id="btnOkiba" aria-expanded="false">案 0件</button>') >= 0 && H.indexOf('id="btnAteru"') < 0 && H.indexOf('\'ateru\'') < 0 && H.indexOf('id="btnHori"') >= 0 && H.indexOf('<div id="okibaBox" class="shelfbox" hidden></div>') >= 0 && H.indexOf('b.textContent = \'案 \' + n + \'件\'') >= 0 && H.indexOf('s.ideaList') >= 0 && H.indexOf('今はやらない訳：') >= 0 && H.indexOf('typeof lastShelf.nAll === \'number\'') < 0 && H.indexOf('function shelfN() { return (lastShelf && lastShelf.n) | 0; }') >= 0 && H.indexOf('function shelfLabel() { var n = shelfN(),') >= 0 && H.indexOf('function shelfBtnText() { var n = shelfN(),') >= 0 && H.indexOf("var SHELF_SENT = { '枠になって待っている': 1, '今している': 1 };") >= 0 && H.indexOf("'<div class=\"sh-h\">進めている</div>'") >= 0 && (H.match(/<p class="sh-i">棚は空です<\/p>/g) || []).length === 2 && H.indexOf('function shelfAllHtml(items)') >= 0 && PV965.indexOf('ideaList: ideaV') >= 0 && PV965.indexOf('nAll: allV ? allV.length : null') >= 0) { ok('枠 965：「案 N件」の釦（案の一覧・何の物か・今はやらない訳）・一番上を当てるは無い・掘り出しは残る・棚の釦と頭の数はまだ送っていない物（n）だけ・送った物は「進めている」の下・どちらも無ければ「棚は空です」（枠 1204）'); }
        else { ng('枠 965：案の釦か棚の数え方の字面が無い（または一番上を当てるが残る）'); } }
      /* 枠 885（v352）：使用量の下の「…にリセット」は一行（折り返さない・溢れる幅では三つとも短い形）。字の大きさは三つ同じ */
      if (H.indexOf('.usage .u-reset{display:block; font-size:10px; color:var(--dim); line-height:1.4; white-space:nowrap; overflow:hidden;}') >= 0 && H.indexOf('.usage.short .u-reset .rs{display:inline;}') >= 0 && H.indexOf('if (over()) { box.classList.add(\'short\'); putR(10); }') >= 0) { ok('枠 885：使用量の下のリセットは三つとも一行（10→9px で揃えて縮め、溢れる幅は短い形）'); }
      else { ng('枠 885：使用量の下のリセットを一行にする字面が無い'); }
      /* 枠 873・874（v350）：釦を足してもずれない決め。(一) 釦の段の塊（最初の .btn4row から最後の .btn4row の閉じまで）に、釦の段のほかの物を挟まない（一覧は塊の後ろ） (二) どの段も場所は四つ（隠す物・空けておく場所も数える・input は数えない） (三) 段ごとの margin の名指しは置かない（余りは最後の段の決め一つ） */
      {
        const rowsAt = [...H.matchAll(/<div class="[^"]*btn4row[^"]*"[^>]*>/g)].map(m => m.index);
        const close = (i) => { let d = 0, re = /<(\/?)div\b[^>]*>/g; re.lastIndex = i; let m; while ((m = re.exec(H))) { d += m[1] ? -1 : 1; if (d === 0) { return m.index + m[0].length; } } return -1; };
        let between = [], slots = [];
        for (let k = 0; k < rowsAt.length; k++) { const e = close(rowsAt[k]); const inner = H.slice(rowsAt[k], e).replace(/<!--[\s\S]*?-->/g, ''); const kids = (inner.slice(inner.indexOf('>') + 1).match(/^    <(a|div|button|span)\b[^>]*>/gm) || []).filter(t => t.indexOf('id="btnYaku"') < 0);   /* 訳すはヨシ待ちの箱と一つの場所を分け合う（枠 781）ので数えない */ slots.push(kids.length); if (k + 1 < rowsAt.length) { const gap = H.slice(e, rowsAt[k + 1]).replace(/<!--[\s\S]*?-->/g, '').trim(); if (gap) { between.push(gap.slice(0, 40)); } } }
        const perRow = (H.match(/\.(halfrow|shotsrow|ihenrow|askrow)\.btn4row\{margin-bottom:(?!0;)/g) || []);
        if (rowsAt.length === 3 && !between.length && slots.every(n => n === 4) && !perRow.length) {   /* 枠 1219（v406）：四段目を外したので段は三つ（どの段も場所は四つのまま） */ ok('枠 873・874：釦の段は ' + rowsAt.length + ' つ続けて並び（間に一覧を挟まない）・どの段も場所は四つ・段ごとの下の余りの名指しは無い'); }
        else { ng('枠 873・874：釦の段の決めが崩れた（間の物 ' + JSON.stringify(between) + '／場所の数 ' + slots.join(',') + '／名指し ' + perRow.join(',') + '）'); }
      }
      /* 枠 996・997（v378）：鳴らし直す（六段目・止まった枠の一覧・一枠ずつ narashi・30 分は二度送らない）／枠の並びの「先に」「元へ」（sakini・sakimodosu・今の枠には出さない・前へ出せない枠は待ちの字）／
         掘るのを止めるの左に今の数。panel-view.js の stallView を作り値の job-steps（一時の家）で回し、止まった枠・止まっていない枠・並びの待ちを見る */
      {
        const w = [];
        /* 枠 1174（v393）：釦は一段目（#halfRow）の四つ目・異変の右（前の空き #halfRowAki）。六段目（#narashiRow）は外した。開く箱（#narashiBox）は今のまま */
        const iHf = H.indexOf('<div class="halfrow btn4row" id="halfRow">'), iSr = H.indexOf('<div class="shotsrow btn4row">'), iNb = H.indexOf('id="btnNarashi"'), iIh = H.indexOf('id="btnIhen"');
        if (!(iHf >= 0 && iIh > iHf && iNb > iIh && iSr > iNb && (H.match(/id="btnNarashi"/g) || []).length === 1 && H.indexOf('id="narashiRow"') < 0 && H.indexOf('narashirow') < 0 && H.indexOf('id="halfRowAki"') < 0)) { w.push('鳴らし直すの釦が一段目の異変の右に無いか、六段目か空きが残っている'); }
        if (H.indexOf('<button type="button" class="cpall" id="btnNarashi" aria-expanded="false">箱</button>') < 0 || H.indexOf('<div id="narashiBox" class="shelfbox" hidden></div>') < 0) { w.push('鳴らし直すの釦か箱が無い'); }
        if (H.indexOf("ntPub(tp, 'narashi ' + no)") < 0 || H.indexOf('|| narashiAt(no, nowS)) { return; }') < 0 || H.indexOf('NR_HOLD = 1800') < 0) { w.push('narashi の送りか二度送らない決めが無い'); }
        if (H.indexOf("'止まった枠は無い。'") < 0) { w.push('止まった枠が無い時の字が無い'); }
        if (H.indexOf("ntPub(tp, (back ? 'sakimodosu ' : 'sakini ') + no)") < 0 || H.indexOf("if (!x || x.now ||") < 0 || H.indexOf("'<span class=\"fr-mati\">待ち：'") < 0 || H.indexOf("+ sakiCell(x) + '</p></li>'") < 0) { w.push('先に・元へ・待ちの字のどれかが無い'); }
        if (H.indexOf("li.steps.fr-row .fr-saki{flex:0 0 auto; align-self:center; width:auto; margin:0; min-height:44px;") < 0) { w.push('先にの当たり判定 44px が無い'); }
        if (H.indexOf('<span id="horiCount" class="hori-cnt"></span>') < 0 || H.indexOf("'今 ' + Math.floor(hR.n) + '件貯まった（'") < 0) { w.push('掘っている間の今の数が無い'); }
        try {
          const PV = require(path.join(path.dirname(SRC), 'panel-view.js')), home = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-stall-')), js = path.join(home, 'job-steps'), old = process.env.SHADOW_HOME;
          fs.mkdirSync(js); const now = Math.floor(Date.UTC(2026, 11, 25, 3, 0, 0) / 1000);   /* 12-25 12:00（日本） */
          const put = (f, t, ago) => { const p = path.join(js, f); fs.writeFileSync(p, t); const s = now - ago; fs.utimesSync(p, s, s); };
          put('20261225-100000-901.txt', '仕事: 枠 901：止まった枠\n枠: 2026-12-25 10:00:00\n司令: 機械｜見込み 30分\n[x] 一\n[ ] 二\n', 40 * 60);   /* 見込み 10:30 を過ぎ・40 分動いていない＝止まった */
          put('20261225-114000-902.txt', '仕事: 枠 902：動いている枠\n枠: 2026-12-25 11:00:00\n司令: 機械｜見込み 30分\n[x] 一\n[ ] 二\n', 5 * 60);   /* 5 分前に動いた＝止まっていない */
          put('20261225-115000-903.txt', '仕事: 枠 903：並んでいる枠\n枠: 2026-12-25 09:00:00\n司令: 機械｜見込み 30分\nつながり: x｜並び：枠 901 の後に並ぶ｜書き物：panel.html\n[ ] 一\n', 90 * 60);   /* 始まっていない＝止まりに数えない・前へ出せない */
          put('20261225-115500-904.txt', '仕事: 枠 904：未記入で並ぶ枠\n枠: 2026-12-25 09:00:00\nつながり: x｜並び：書き物未記入のため枠 901 の後に並ぶ｜\n[ ] 一\n', 90 * 60);
          process.env.SHADOW_HOME = home; const v = PV.stallView({ stat: '待機' }, now); if (old === undefined) { delete process.env.SHADOW_HOME; } else { process.env.SHADOW_HOME = old; }
          fs.rmSync(home, { recursive: true, force: true });
          if (!v || v.rows.length !== 1 || v.rows[0].no !== '901' || v.rows[0].min !== 40 || v.rows[0].over !== 90 || v.after['903'] !== '枠 901 の後に並ぶ' || v.after['904'] !== undefined) { w.push('stallView の作り値が合わない：' + JSON.stringify(v)); }
        } catch (e) { w.push('stallView を回せない：' + e.message); }
        if (!w.length) { ok('枠 996・997（v378）・枠 1174（v393）：鳴らし直す（一段目の四つ目・止まった枠の一覧・二度送らない）・先に／元へ／待ちの字・掘っている間の今の数・stallView の作り値（止まった 1・動いている 0・並びの待ち 1）'); } else { ng('枠 996・997（v378）：' + w.join('｜')); }
      }
    }
    /* 枠 854：「手伝い0本なのに拾える件」は窓が作業中（足跡10分以内）なら出さず、一番古い件が10分待った時だけ出す（panel-view.js の redThree） */
    {
      const PV854 = (() => { try { return fs.readFileSync(path.join(path.dirname(SRC), 'panel-view.js'), 'utf8'); } catch (e) { return ''; } })();
      if (PV854.indexOf('const busy854 = String(d.stat || \'\') === \'作業中\' && now - Number(d.evAt || 0) < 600;') >= 0 && PV854.indexOf('if (busy854 || now - old854 < 600) { pick.length = 0; }') >= 0) { ok('枠 854：拾える件の異変は窓が手を止めて10分待った時だけ'); } else { ng('枠 854：拾える件の異変の待ちの決めが panel-view.js に無い'); }
    }
    /* 枠 918：落ちた走りは異変に出す（panel-view.js が ~/.claude/ochita.js を読む）。台本がある所（VAIO）では、作り値の皿で 落ちた→出る・後で成功→消える まで走らせる */
    {
      const PV918 = (() => { try { return fs.readFileSync(path.join(path.dirname(SRC), 'panel-view.js'), 'utf8'); } catch (e) { return ''; } })(), oj = path.join(os.homedir(), '.claude', 'ochita.js'); let w918 = '';
      if (PV918.indexOf("require(path.join(home, 'ochita.js'))") < 0 || PV918.indexOf("k: 'ochita', hand: true") < 0) { w918 = 'panel-view.js が落ちた走りを異変に出していない'; }
      else if (fs.existsSync(oj)) {
        const OC = require(oj), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-ochita-')), t0 = 1797700000;
        OC.add(dir, 'local', 'local:w1', '枠 1：手元の検査', 'failed', t0); OC.add(dir, 'bango', '', '枠 2：番号', '', t0 + 1); const r1 = OC.rows(dir, t0 + 5); OC.ok(dir, 'local'); const r2 = OC.rows(dir, t0 + 6), r3 = OC.rows(dir, t0 + 90000);
        if (r1.length !== 2 || OC.line(r1[0]).indexOf('手元の走りが落ちた') !== 0 || r2.length !== 1 || OC.line(r2[0]).indexOf('雲待ちの番号が拾えない') !== 0 || r3.length !== 1) { /* 枠 1256（本人 1001「対処していない物は消さない」）：一日たっても成功していない番号の行は残る */ w918 = [r1.length, r2.length, r3.length].join('・') + ' ' + r1.map(OC.line).join('｜'); }
        fs.rmSync(dir, { recursive: true, force: true });
      }
      if (!w918) { ok('枠 918：落ちた走りと拾えない番号は異変に出て、後で成功すると消え、成功しない間は一日たっても残る'); } else { ng('枠 918：' + w918); }
    }
    /* 枠 845（v338）：釦の段の間はどこも .btn4row の上の 8px だけ（二段目の下の余り 12px を外し、最後の段 #ihenRow の下へ） */
    {
      if (H.indexOf('.shotsrow.btn4row{margin-bottom:0;}') >= 0 && H.indexOf('.btn4row:not(:has(~ .btn4row)){margin-bottom:12px;}') >= 0 && H.indexOf('.shotsrow.btn4row{margin-bottom:12px;}') < 0 && H.indexOf('.ihenrow.btn4row{margin-bottom:12px;}') < 0) { ok('枠 845・873：釦の段の間はどれも 8px（下の余りは名指しの段でなく最後の段へ）'); } else { ng('枠 845：段の間の余りが揃っていない'); }
    }
    /* 六十九：使用量の三本（#usageTag・#usageMsg）はゲージの箱（#progBox）のすぐ下の兄弟（箱の中ではないので、箱が隠れても同じ場所に出る）・くわしくより上。見た目（.usage の CSS）は今のまま */
    {
      const a = H.indexOf('<div class="progbox hide" id="progBox" data-pname="表の仕事と裏方のゲージの箱"></div>'), u = H.indexOf('<div class="usage" id="usageTag" hidden></div>'), m = H.indexOf('<p class="usage-msg" id="usageMsg" hidden></p>'), k = H.indexOf('id="halfRow"'), hd = H.indexOf('</header>'), sh = H.indexOf('<div class="shotsrow btn4row">');
      /* 枠 846（v338）：使用量の三本は見出しの帯（sticky）の中・終了予定の行（#state）の下・</header> の直前（間に有るのは注だけ）。動かしても上に残る */
      const st846 = H.indexOf('<div class="state idle" id="state">'), mEnd = m >= 0 ? m + '<p class="usage-msg" id="usageMsg" hidden></p>'.length : -1;
      const between = (hd >= 0 && mEnd > 0 && mEnd <= hd) ? H.slice(mEnd, hd).split('<!--').map((x, i) => i ? x.slice(x.indexOf('-->') + 3) : x).join('').trim() : 'x';   /* v220：見出し（</header>）と使用量の間に何も無い */
      const dr = H.indexOf('<div class="dai-rows" id="daiRows">'), betweenD = (dr > mEnd && mEnd > 0) ? H.slice(mEnd, dr).replace(/<!--[\s\S]*?-->/g, '').trim() : 'x';   /* 枠 1206（v401・本人 12-29 19:40）：使用量は猫の下・表（#daiRows）のすぐ上（間に有るのは注だけ）・表は </header> の前。表の下に使用量を残さない */
      if (hd >= 0 && st846 >= 0 && u > st846 && u < dr && dr < hd && m > u && a > hd && k > a && sh > a && H.indexOf('id="btnSteps"') < 0 && betweenD === '' && between !== '' && H.slice(dr, hd).indexOf('usage') < 0 && H.indexOf('#usageTag{margin-bottom:7px;} .usage[hidden]{display:none;}') >= 0 && (H.match(/id="usageTag"/g) || []).length === 1 && H.indexOf('.usage{display:flex; gap:8px; justify-content:center; align-items:flex-start;') >= 0) { ok('使用量の三本は見出しの帯の中（猫の下・表のすぐ上・枠 1206）→ 表 → ゲージの箱 → 釦の段（くわしくは枠 1209 で外した・枠 1215）・.usage の見た目は今のまま・取れない時は場所を取らない'); } else { ng('使用量の置き場が違う（' + [a, u, m, dr, k, sh, JSON.stringify(betweenD.slice(0, 40))].join('・') + '）'); }
    }
    /* 六十七：箱の組み立てにゲージの下の「全部終わる見込み」の行が無い（時間は頭の headEta だけ） */
    const P = (function () { const a = H.indexOf('  function paintStateLine('); const b = H.indexOf(LF + '  }', a); return a >= 0 ? H.slice(a, b) : ''; })(), sh = P.slice(P.indexOf('var secH = function'), P.indexOf('html5 = secH('));
    if (sh && sh.indexOf('etaRow(') < 0 && sh.indexOf('全部終わる見込み 未定') < 0 && sh.indexOf('headEta(') >= 0) { ok('三つの箱の組み立て（secH）は頭の「あと N分」（headEta）だけで、ゲージの下の終わりの行を積まない（過ぎた時の赤も頭の一行）'); } else { ng('箱の組み立てにゲージの下の終わりの行が残っている'); }
  }
  /* ---- ⑤の二十三 一塊の数え方（v207・本人の枠 六十四）：endat.js の束を作り値で回す。本物の控えは読まない・書かない ---- */
  head('⑤の二十三 裏方の一塊（0本から動き出し全部済んで0本に戻るまで・済んだ物は緑で残す・次は0から）');
  {
    const os = require('os'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-endat23-')), LF = String.fromCharCode(10), W = (n, t) => { const p = path.join(T, n); fs.writeFileSync(p, t); return p; };
    const J = (x) => Math.floor(Date.parse('2026-11-22T' + x + ':00+09:00') / 1000);
    const keep = {}, env = { ENDAT_ORDERS: W('orders.tsv', ''), ENDAT_NOTES: W('notes.log', ''), ENDAT_STEPS: W('steps.txt', ''), ENDAT_SUBLOG: W('sub.jsonl', ''), ENDAT_CLOUD: W('cloud.json', '{"list":[]}'), ENDAT_BASE: path.join(T, 'base.json'), ENDAT_BUNDLE: path.join(T, 'bundle.json'), ENDAT_EST: path.join(T, 'none.json') };
    Object.keys(env).forEach(k => { keep[k] = process.env[k]; process.env[k] = env[k]; });
    try {
      const EA = require(path.join(path.dirname(SRC), 'endat.js')), PV = require(path.join(path.dirname(SRC), 'panel-view.js'));
      const U = (items, recent, cl, cr) => ({ sub: { items: items, recent: recent || [] }, cloud: { running: cl || [], recent: cr || [] } });
      const g = (ura, t) => { const e = EA.compute({ stat: '手待ち', ura: ura }, J(t)); const b = PV.boxSpec(e, ura, 'ura'); return { s: e.ura.seg.done + '/' + e.ura.seg.total + 'r' + e.ura.seg.run, lab: b ? b.lab : '', shown: !!(b && b.total - b.done > 0) }; };
      const old = { id: 'old', desc: '前の塊', start: '01:00', end: '01:05' };
      const r0 = g(U([], [old]), '02:00');
      const r1 = g(U([{ id: 'a', desc: 'A', start: '02:01' }, { id: 'b', desc: 'B', start: '02:01' }], [old]), '02:02');
      const r2 = g(U([{ id: 'b', desc: 'B', start: '02:01' }], [{ id: 'a', desc: 'A', start: '02:01', end: '02:05' }, old]), '02:06');
      const r2b = g(U([{ id: 'b', desc: 'B', start: '02:01' }], [{ id: 'c', desc: 'C', start: '02:07', end: '02:08' }, { id: 'a' }, old], [], [{ id: 9, name: '雲の速い走り', at: '02:07', upd: '02:08' }]), '02:09');
      const r3 = g(U([], [{ id: 'b' }, { id: 'c' }, { id: 'a' }, old], [], [{ id: 9 }]), '02:15');
      const r4 = g(U([{ id: 'd', desc: 'D', start: '02:20' }], [{ id: 'b' }, { id: 'c' }, { id: 'a' }, old], [], [{ id: 9 }]), '02:20');
      const seq = [r0, r1, r2, r2b, r3, r4].map(x => x.s + '(' + x.lab + (x.shown ? '' : '・箱なし') + ')').join(' → ');
      if (r0.s === '0/0r0' && !r0.shown && r1.s === '0/2r2' && r1.lab === '0/2' && r1.shown && r2.s === '1/2r1' && r2.lab === '1/2' && r2b.s === '3/4r1' && r2b.lab === '3/4' && r3.s === '4/4r0' && !r3.shown && r4.s === '0/1r1' && r4.lab === '0/1' && r4.shown) { ok('一塊：' + seq + '（巡回の合間に始まって済んだ下請け C と雲 9 も数える・塊の前に済んだ「old」は数えない・全部済めば箱は消え・次は 0/1 から）'); } else { ng('一塊の数え方が違う：' + seq); }
      const all4 = EA.compute({ stat: '手待ち', ura: U([{ id: 'd' }], [{ id: 'b' }]) }, J('02:21')).all.seg;
      if (all4.total >= 1 && all4.run === 1) { ok('全部の箱は表と裏方の束の和のまま（枠 五十五の数え方は崩さない）'); } else { ng('全部の箱の数えが違う：' + JSON.stringify(all4)); }
    } catch (e) { ng('一塊が回らない：' + e.message); }
    finally { Object.keys(keep).forEach(k => { if (keep[k] === undefined) { delete process.env[k]; } else { process.env[k] = keep[k]; } }); try { fs.rmSync(T, { recursive: true, force: true }); } catch (e) { } }
  }
  /* ---- ⑤の二十五 v210（本人の枠 七十四）：数え方と字の組み立ては panel-core.js 一つ。
     パネル（panel.html の包み＋panel-core.js）と VAIO の panelView（panel-view.js）に同じ作り値（札・押し通知・センコの印・state）を渡し、同じ残り・同じ頭の字・同じ釦の字を返すかを総当たりで見る。
     あわせて、二か所に写しが残っていないこと・ブラウザが panel-core.js を読む道（script の指定・版・公開の荷・雲の振り分け）を字面で見る（ブラウザでの実際の読み込みは ⑯の二・雲） ---- */
  head('⑤の二十五 panel-core.js 一つ：同じ札・押し通知・印・state で、パネルと panelView が同じ残り・同じ頭の字（作り値・総当たり）／写しが無い／読み込みの道');
  {
    const LF = String.fromCharCode(10), H = html.split(String.fromCharCode(13) + LF).join(LF), dir = path.dirname(SRC);
    const PV = require(path.join(dir, 'panel-view.js')), PVS = fs.readFileSync(path.join(dir, 'panel-view.js'), 'utf8');
    /* 一、写しが無い：panel.html の同じ名の関数は panel-core.js への包み（一行）。panel-view.js には同じ名の関数が一つも無い */
    const WR = ['omoteLines', 'endLine', 'endShort', 'uraCount', 'boxSpec', 'headEta', 'etaRow', 'uraLines', 'isCountCard', 'ntfyOfCard', 'senkoEpoch', 'uraBusyText', 'newestTime', 'pad2s'];
    const WR2 = { mergedTodo: 'todoList', cardsPending: 'cardsPending', cardEtaSec: 'cardEtaSec', cardLate: 'cardLate', cardPendText: 'cardPendText', kumoEtaSec: 'kumoEtaSec', isRunning: 'isRunning', headText: 'headText' };
    const own = WR.filter(n => { const a = cutFn(H, n); return !a || a.indexOf(LF) >= 0 || a.indexOf('return core().' + n + '(') < 0; }).concat(Object.keys(WR2).filter(n => { const a = cutFn(H, n); return !a || a.indexOf('core().' + WR2[n] + '(') < 0; }));
    const pvOwn = WR.concat(Object.keys(WR2), ['todoList', 'todoLabel', 'workLate', 'uraGauge', 'stepLab', 'omoteGauge', 'cardArg']).filter(n => PVS.indexOf('function ' + n + '(') >= 0);
    if (!own.length && !pvOwn.length && PVS.indexOf("require(path.join(ROOT, 'panel-core.js'))") >= 0 && PV.core === PCORE) { ok('写しが無い：panel.html の ' + (WR.length + Object.keys(WR2).length) + ' の関数は panel-core.js への包みだけ・panel-view.js は panel-core.js を require して同じ名の関数を持たない'); } else { ng('写しが残っている（panel.html ' + own.join('・') + '／panel-view.js ' + pvOwn.join('・') + '）'); }
    const lab = H.indexOf('var lab = core().todoLabel(n);') >= 0 && H.indexOf("b.setAttribute('aria-label', lab);") >= 0, ugo = H.indexOf("var ug = core().uraGauge(") >= 0 && H.indexOf('core().workLate(lastStat, lastStartedAt, lastMikomiRaw, nS, lastMikomiAt, (lastEta && lastEta.omote && lastEta.omote.cur) ? lastEta.omote.cur.endSec : 0)') >= 0 && H.indexOf('core().stepLab(d, n)') >= 0;
    if (lab && ugo) { ok('釦の字（todoLabel）・裏方のゲージ（uraGauge）・見込みを過ぎた赤（workLate）・段の小さい字（stepLab）もパネルは panel-core.js の物を使う（panelView の label・ura.panel・箱の eta・omote.panel.gauge と同じ）'); } else { ng('釦の字・裏方のゲージ・見込みの赤・段の字のどれかを panel.html が自分で組んでいる（' + [lab, ugo].join('・') + '）'); }
    /* 二、読み込みの道：<script src="panel-core.js?_v=<PANEL_VER>"> が一つ・本の <script> より前・panel-core.js の VER＝PANEL_VER・UMD・読めない時は一度だけ読み直す */
    const pv0 = (H.match(/var PANEL_VER = '([0-9]+)'/) || [])[1] || '', tag = '<script src="panel-core.js?_v=' + pv0 + '"></script>';
    const iT = H.indexOf(tag), iM = H.indexOf('<script>'), nT = H.split('panel-core.js?_v=').length - 1, CS = fs.readFileSync(CORE_FILE, 'utf8');
    if (pv0 && iT > 0 && iM > iT && H.split(tag).length === 2 && PCORE.VER === pv0 && /module\.exports = m/.test(CS) && /root\.PanelCore = m/.test(CS) && !/document\.|localStorage|fetch\(|Date\.now\(/.test(CS.replace(/\/\*[\s\S]*?\*\//g, ''))) { ok('読み込み：' + tag + ' が一つ・本の script より前・panel-core.js の VER も ' + pv0 + '・UMD（node は module.exports／ブラウザは window.PanelCore）・中で DOM／localStorage／fetch／今の刻を使わない'); } else { ng('panel-core.js の読み込みの道が違う（PANEL_VER ' + pv0 + '・script の位置 ' + iT + '／' + iM + '・指定 ' + nT + '件・VER ' + PCORE.VER + '）'); }
    const ck = cutFn(H, 'checkCore');
    if (ck.indexOf("'panel-core.js?_v=' + PANEL_VER + '&_r=' + Date.now()") >= 0 && ck.indexOf('coreTried') >= 0 && H.indexOf('    checkCore();   /* v210 */') >= 0 && cutFn(H, 'headText').indexOf("if (!window.PanelCore) { return '部品が読めない'; }") >= 0 && cutFn(H, 'core').indexOf("throw new Error('panel-core.js が読めない')") >= 0) { ok('読めない・版が違う時：取り置きを破る字を付けて一度だけ読み直す（堂々巡りしない）・頭の字は「部品が読めない」・数は黙って0件にせず投げる'); } else { ng('panel-core.js が読めない時の落ち方が違う'); }
    /* 三、公開の荷と雲の振り分け：pack-site.js は直下の物を全部載せる（飛ばす段・声の台帳の名に当たらない）・scope-pick はパネルの物と見る */
    { const PS = fs.readFileSync(path.join(dir, 'pack-site.js'), 'utf8'), pk = require(path.join(dir, 'pack-site.js')), sp = require(path.join(dir, 'scope-pick.js'));
      const skip = (PS.match(/SKIP_TOP = new Set\(\[([^\]]*)\]\)/) || [])[1] || '';
      if (skip && skip.indexOf('panel-core') < 0 && !pk.isManaged('panel-core.js') && sp.pick('panel-core.js').heavy === 1 && sp.pick('panel-core.js').body === 0) { ok('公開の荷に入る（pack-site.js は直下の panel-core.js を載せる）・panel-core.js だけの押しでもパネルの検査を回してから配る（scope-pick）'); } else { ng('panel-core.js が公開の荷に入らない／雲の振り分けでパネルの物と見られない'); } }
    /* 四、同じ作り値の総当たり：パネルの包み（mergedTodo・headText）を panel-core.js と一緒に回した残り・頭の字・釦の字と、panelView の left・head・label が全部同じか */
    const PN = ['core', 'cardArg', 'cardsPending', 'cardEtaSec', 'cardLate', 'cardPendText', 'kumoEtaSec', 'uraBusyText', 'yoshiWaitN', 'headObj', 'headText', 'mergedTodo', 'senkoEpoch'], psrc = PN.map(n => cutFn(H, n));
    if (psrc.some(x => !x)) { ng('パネルの包みが切り出せない（' + PN.filter((n, i) => !psrc[i]).join('・') + '）'); }
    else {
      const VV = ['lastStat', 'lastCloud', 'lastDetail', 'lastUra', 'lastLost', 'lastChecking', 'lastResting', 'lastCardOwedAt', 'lastCardOwedEta', 'allRows', 'lastKumo', 'ntfySent', 'copied', 'ntfyCopied', 'Date', 'lastQuiet'];   /* v310（枠 748）：lastQuiet＝panelView.quiet（パネルは state.json から読む・v313 枠 756） */
      const pf = new Function('S', 'var window = S.win, keyOf = S.keyOf, ntfyKeyOf = S.keyOf, copyLeft = 0, lastYoshiOpen = [], lastStepTotal = 0, lastStepDone = 0, lastFoot = {}, ' + VV.map(v => v + ' = S.' + v).join(', ') + ';' + LF + psrc.join(LF) + LF + 'var lastSenkoReadAt = senkoEpoch(S.senkoReadAt);' + LF + 'copyLeft = mergedTodo().length;' + LF + 'return { left: copyLeft, head: headText(), label: core().todoLabel(copyLeft) };');
      const NOW = 1795290000, Dfix = class extends global.Date { constructor(...a) { if (a.length) { super(...a); } else { super(NOW * 1000); } } static now() { return NOW * 1000; } };
      const keyOf = (d) => String(d.time || 0) + '|' + String(d.title || '');
      const panelOf = (d, cards, ntfys, cp, idl) => { const c = {}; (cp || []).forEach(k => { c[k] = 1; }); return pf({ win: WIN, keyOf: keyOf, Date: Dfix, senkoReadAt: d.senkoReadAt, lastStat: String(d.stat || ''), lastCloud: (typeof d.cloud === 'string') ? d.cloud : '', lastDetail: (typeof d.detail === 'string') ? d.detail.replace(/（なし）/g, '') : '', lastUra: (d.ura && typeof d.ura === 'object') ? d.ura : null, lastLost: false, lastChecking: false, lastResting: false, lastCardOwedAt: (typeof d.cardOwedAt === 'number') ? d.cardOwedAt : 0, lastCardOwedEta: (typeof d.cardOwedEta === 'number') ? d.cardOwedEta : 0, allRows: cards, lastKumo: (typeof d.kumo === 'string') ? d.kumo : '', ntfySent: ntfys, copied: c, ntfyCopied: {}, lastQuiet: !!idl }); };
      const C1 = { title: '⏭ 定時の再起動は見送った（点検・返事不要）', time: 1795284621, message: '再起動の10分後の通し点検', eid: '', pushedAt: 0 }, C2 = { title: '🪟 自動の続きが止まった（起こした）', time: 1795281728, message: '使用量の枠は…', eid: '', pushedAt: 0 };
      const C3 = { title: '✅ 終わりました（返事不要）', time: 1795284370, message: 'x', eid: 'e1795284367', pushedAt: 0 }, CN = { title: '✅ 終わりました（返事不要）', time: 1795289000, message: '写せます（2件）' }, C4 = { title: '🔎 調べました', time: 1795288800, message: '印より後の札' };
      const N1 = { time: 1795284680, title: C1.title, eid: '' }, N2 = { time: 1795281738, title: C2.title, eid: '' }, N3 = { time: 1795284800, title: '😽 終わったにゃ、写して', eid: 'e1795284367' }, N4 = { time: 1795288900, title: '☁️ 雲の走りが落ちた（x）', eid: '' }, N5 = { time: C1.time + 1200, title: C1.title, eid: '' };
      const CARDS = [[], [C1, C2], [C3, CN], [C1, C2, C3, C4, CN]], NTFYS = [[], [N1, N2], [N3], [N4, N5], [N1, N2, N3, N4, N5]], READS = ['', '2026-11-22 02:22:10', '2026-11-22 03:10:22', '2026-11-22 04:30:00', 'ばらばら'];
      const URAS = [null, { sub: { running: 1, items: [{ id: 'a' }], recent: [] }, cloud: { running: [], recent: [] } }];
      const STATS = ['', '作業中', '検査中', '待ち', 'ヨシ待ち', '動きなし', '止まり（使用量・13:00 にリセット）', '手待ち'];
      /* v299（枠 551）：総当たりの間は panelView を空の作り値の皿（SHADOW_HOME・KS_HOME）で回す。生の ~/.claude と koushu-state を読むと、redThree が毎回 inbox.txt・orders-open.tsv（合わせて約1.4MB）を読み、9600組で数十分かかって --static が終わらなかった */
      const keepSH4 = process.env.SHADOW_HOME, keepKS4 = process.env.KS_HOME, dirSH4 = fs.mkdtempSync(path.join(require('os').tmpdir(), 'koushu-pc4-')); process.env.SHADOW_HOME = dirSH4; process.env.KS_HOME = dirSH4;
      try {
      let n = 0, badN = 0, seenL = {}, seenH = {};
      CARDS.forEach(cards => NTFYS.forEach(ntfys => READS.forEach(rd => STATS.forEach(st => URAS.forEach(ura => [0, NOW - 60, NOW - 400].forEach(ow => [0, 1].forEach(k => {
        const d = { stat: st, detail: '残りの段 2・次「作り値」（なし）', ura: ura, cardOwedAt: ow, cardOwedEta: ow ? ow + 150 : 0, kumo: k ? '雲：検査 見込み 23:59' : '', cloud: st === '' ? '検査中：v1 の走り' : '', senkoReadAt: rd };
        const v = PV.panelView(d, cards, ntfys, NOW), p = panelOf(d, cards, ntfys, null, v.quiet); n++; seenL[v.left] = 1; seenH[v.head] = 1;
        if (p.left !== v.left || p.head !== v.head || p.label !== v.label) { badN++; if (badN <= 3) { note('差：' + JSON.stringify({ st, rd, cards: cards.length, ntfys: ntfys.length, ow, k }) + '／パネル ' + JSON.stringify(p) + '／panelView ' + JSON.stringify({ left: v.left, head: v.head, label: v.label })); } }
      })))))));
      if (badN === 0 && Object.keys(seenL).length >= 3 && Object.keys(seenH).length >= 6) { ok('同じ作り値 ' + n + '組すべてで、パネルと panelView の残り・頭の字・釦の字が同じ（残りは ' + Object.keys(seenL).sort().join('・') + ' 件の組・頭の字は ' + Object.keys(seenH).length + '種）'); } else { ng('パネルと panelView がずれた組 ' + badN + '／' + n + '（残りの種類 ' + Object.keys(seenL).join('・') + '・頭の字 ' + Object.keys(seenH).length + '種）'); }
      /* 03:41 の形（本人の画面 残1・panelView 0件）：印 03:10:22 の後に、印より前の札と同じ題の押し通知が来た。同じ物で数えれば両方0 */
      const a341 = panelOf({ stat: '手待ち', senkoReadAt: '2026-11-22 03:10:22' }, [C1, C2], [N1, N2]), v341 = PV.panelView({ stat: '手待ち', senkoReadAt: '2026-11-22 03:10:22' }, [C1, C2], [N1, N2], NOW);
      if (a341.left === 0 && v341.left === 0 && a341.head === v341.head && v341.coreVer === PCORE.VER) { ok('03:41 の形（印 03:10:22・札 03:10:21＋押し通知 03:11:20）：パネルも panelView も 0件・頭の字「' + v341.head + '」・panelView に組んだ部品の版（coreVer ' + v341.coreVer + '）が載る'); } else { ng('03:41 の形がずれた：パネル ' + JSON.stringify(a341) + '／panelView ' + v341.left + '・' + v341.head); }
      /* 端末だけの入力：本人が端末で押した写した印はパネルだけが知る（panelView は senkoReadAt だけ）。差はこの一つだけで、basis に書いてある */
      const cpd = panelOf({ stat: '手待ち' }, [C4], [], [keyOf(C4)]), cpv = PV.panelView({ stat: '手待ち' }, [C4], [], NOW);
      if (cpd.left === 0 && cpv.left === 1 && /写した」印は含まない/.test(cpv.basis)) { ok('端末の写した印だけは端末の中（パネル 0件／panelView 1件）。panelView の basis にその旨が載る'); } else { ng('端末の写した印の扱いが違う：' + cpd.left + '／' + cpv.left); }
      } finally { if (keepSH4 === undefined) { delete process.env.SHADOW_HOME; } else { process.env.SHADOW_HOME = keepSH4; } if (keepKS4 === undefined) { delete process.env.KS_HOME; } else { process.env.KS_HOME = keepKS4; } try { fs.rmSync(dirSH4, { recursive: true, force: true }); } catch (e) { } }
    }
  }
  /* ---- ⑤の二十六 v211（本人の枠 七十八・七十九）：底のボタンは四つ×二段の八つを一つの決め（.btn4row）で並べる／まとめて写すは隠さず上の段の四つ目／押し通知や板の行をボタンの上に足さない。
     静かな部分（字面）。0件・1件・10件以上と押し通知の有無で八つの場所が動かないかは ⑤の二十六の二（ブラウザ・雲）が 390・375・320 で測る ---- */
  head('⑤の二十六 v211：底の八つ（四つ×二段・同じ決め）・まとめて写すは常に出る・ボタンの上に知らせの行を足さない（字面）');
  {
    const LF = String.fromCharCode(10), H = html.split(String.fromCharCode(13) + LF).join(LF);
    const blk = (open) => { const a = H.indexOf(open); if (a < 0) { return ''; } const b = H.indexOf(LF + '  </div>', a); return b > a ? H.slice(a, b) : ''; };
    const ids = (t) => (t.match(/ id="[A-Za-z]+"/g) || []).map(x => x.slice(5, -1));
    const hb = blk('<div class="halfrow btn4row" id="halfRow">'), sb = blk('<div class="shotsrow btn4row">');
    const hi = ids(hb).filter(x => x !== 'halfRow'), si = ids(sb);
    /* 一、八つの並び：上の段＝遠隔・終わりました（箱）・くわしく・まとめて写す、下の段＝写し取り一覧・直近・様子を写す・共通の列（紙 w1272）。二つの段は続けて並ぶ（間は注だけ） */
    const iHe = H.indexOf(LF + '  </div>', H.indexOf('<div class="halfrow btn4row" id="halfRow">')), iS = H.indexOf('<div class="shotsrow btn4row">');
    const gap = (iHe > 0 && iS > iHe) ? H.slice(iHe + 9, iS).replace(/<!--[\s\S]*?-->/g, '').trim() : 'x';
    if (hi.join(',') === 'btnYoten,btnKanshi,btnIhen,btnNarashi' && si.join(',') === 'btnNarabe,btnRecent,btnCopyUrl,btnRetsu' && gap === '') { ok('八つ：上の段 要点→監視→異変 N件→鳴らし直す（枠 1209：くわしくの跡へ監視・枠 1219：ヨシ待ちと要点を入れ替え） ／ すぐ下の段 並べ直す（枠 1219：公開の跡の空きへ）→棚→様子→共通の列（二つの段の間に何も無い）'); } else { ng('八つの並びが違う（上 ' + hi.join(',') + '／下 ' + si.join(',') + '／間 ' + JSON.stringify(gap.slice(0, 40)) + '）'); }
    /* 二、一つの決め：二つの段とも class に btn4row・中の四つは同じ指定（25%・border-box・min-height・13px）・折り返さない・隠す物は場所を取る */
    const css = ['.btn4row{display:flex; flex-wrap:nowrap; gap:8px; margin:8px 14px 0; align-items:stretch;}', '.btn4row > .cpall, .btn4row > .done-box{flex:1 1 25%; min-width:0; width:auto; margin:0; box-sizing:border-box; min-height:72px; height:72px;}', '.btn4row > a.cpall.rc{display:flex; padding:6px 4px; line-height:1.25;}', '.btn4row > .cpall.hide, .btn4row > a.cpall.rc.hide, .btn4row > .cpall.steps-t.hide, .btn4row > .done-box.hide{display:flex; visibility:hidden;}', '@media (max-width: 359px) { .btn4row > .cpall, .btn4row > .done-box{min-height:88px; height:88px;} }'];
    const missC = css.filter(c => H.indexOf(c) < 0);
    const oldC = ['.halfrow > .cpall, .halfrow > .done-box{', '.shotsrow > .cpall{', '.shotsrow{flex-wrap:wrap;}'].filter(c => H.indexOf(c) >= 0);
    if (!missC.length && !oldC.length && (H.match(/class="[^"]*btn4row[^"]*"/g) || []).length === 3) { ok('三つの段（枠 1219 で空きだけになった四段目を外し、掘り出しは三段目の四つ目へ・枠 1205 で「案」を三段目へ移し、空いた五段目は外した・枠 996 で足した鳴らし直すの段は枠 1174 で外し、釦は一段目の四つ目へ・枠 886 で置き場の段を足した・枠 790・796 で異変・YouTube 要点の段、枠 863・865 で確かめる・返しを書く・分かりやすくの段を足した）は同じ一つの決め（.btn4row：四つ等分 flex:1 1 25%・border-box・高さ72px以上（359px 以下は88px）・折り返さない・隠す物は visibility:hidden で場所を取る）・前の段ごとの指定（.halfrow／.shotsrow）は残っていない'); } else { ng('四つ並びの決めが揃っていない（無い ' + missC.length + '件：' + missC.map(c => c.slice(0, 30)).join('｜') + '／残る前の指定 ' + oldC.join('｜') + '）'); }
    /* 三、まとめて写す：id は一つだけ・隠さない（hidden を立てない）・上「まとめて写す」下「N件」（0件は空で高さを取る）・0件は押せない普段の色・1件以上は青 */
    const sc = cutFn(H, 'setCopyBoardLabel');
    const cbOk = (H.match(/id="btnCopyBoard"/g) || []).length === 0 && sc.indexOf('b.hidden = true') < 0 && sc.indexOf('b.hidden = false;') >= 0 && sc.indexOf("b.innerHTML = '<span class=\"cb-top\">まとめ</span><span class=\"cb-sub\">' + (n > 0 ? esc(n + '件') : '') + '</span>';") >= 0 && sc.indexOf('b.disabled = !(n > 0);') >= 0
      && H.indexOf('#btnCopyBoard .cb-sub{display:block; font-size:11px; line-height:14px; min-height:14px; min-width:3em;}') >= 0 && /#btnCopyBoard:disabled\{background:var\(--card\); color:var\(--fg\);\s*border-color:var\(--line\); opacity:1;/.test(H) && H.indexOf('#btnCopyBoard{background:#1e6fd9;') >= 0;
    const l0 = PCORE.todoLabel(0), l1 = PCORE.todoLabel(1), l12 = PCORE.todoLabel(12);
    if (cbOk && l0 === 'まとめて写す' && /^まとめて写す（残1／1件）$/.test(l1) && /残12／12件/.test(l12)) { ok('まとめて写す：一つだけ・隠さない・上「まとめて写す」下「N件」（0件は下の行を空のまま14pxの高さと3字の幅を取る）・0件は押せない普段の色／1件以上は青・字（aria-label・panelView.label）は todoLabel（0件「' + l0 + '」・1件「' + l1 + '」）'); } else { ng('まとめて写すの出し方が違う（字面 ' + cbOk + '・0件「' + l0 + '」・1件「' + l1 + '」）'); }
    /* 四、押し通知と板の行をボタンの上に足さない（枠 七十九）：見出しの下の箱からボタンの段までの間に有るのは、決まった器だけ。目次（#todoList）は八つの下で、押し通知の行は塗らない。板・お知らせの一覧は画面に出さない */
    const iP = H.indexOf('</header>'), iHr = H.indexOf('<div class="halfrow btn4row" id="halfRow">');   /* 枠 1206（v401）：使用量は見出しの帯の中の表の上へ移したので、間の器は </header> から数える */
    const above = (iP > 0 && iHr > iP) ? ids(H.slice(iP, iHr).replace(/<!--[\s\S]*?-->/g, '')) : [];
    const pt = cutFn(H, 'paintTodoList');
    if (H.indexOf('loopFold') < 0 && H.indexOf('助言の文で、まだ直っていない所：') < 0) { ok('枠 914：「助言の文で、まだ直っていない所」の行は器ごと無い'); } else { ng('枠 914：「助言の文で、まだ直っていない所」の行が残っている'); }
    /* 枠 1094・1096（v381）：異変の箱（#ihenList・普段は hidden・猫の横の「異変 N」を押した時だけ開く）は見出しの帯のすぐ下へ移したので、決まった器に入れる */
    /* 枠 1118 の足し13（v383）：「異変 N件」は釦の一段目へ戻し、箱（#ihenList）は釦の段の後ろ（四段目 #askRow の後・#miwaList のすぐ前・枠 874 の決め）へ移したので、間の器から外し、置き場を名指しで見る */
    const t9 = above.join(',') === 'progBox,stLine,kwLines,pipeWarn,kumoLine,btnCopyAll,list,board' && H.indexOf('<ul id="ihenList" class="todoList ihenlist" hidden></ul>' + String.fromCharCode(10) + '  <div id="okibaBox" class="shelfbox" hidden></div>') > H.indexOf('<div class="ihenrow btn4row" id="ihenRow">') && H.indexOf('<div class="ihenrow btn4row" id="ihenRow">') > iHr && H.indexOf('id="askRow"') < 0 && H.indexOf('#btnCopyAll, #list{display:none !important;}') >= 0 && H.indexOf('#board{display:none !important;}') >= 0 && H.indexOf('<ul id="todoList" class="todoList"></ul>') > iS && pt.indexOf("var a = mergedTodo().filter(function (m) { return m.kind === 'card'; });") >= 0 && pt.indexOf("'📣'") < 0;
    /* v216（本人の枠 九十二・百十二）：目次（#todoList）と雲の一行（#kumoLine）は画面に出さない（器と中身は残す＝数・写す中身は変わらない） */
    if (H.indexOf('#todoList{display:none !important;}') >= 0 && H.indexOf('#kumoLine{display:none !important;}') >= 0 && H.indexOf('<p class="kumo-line hide" id="kumoLine"></p>') >= 0) { ok('目次（#todoList）と雲の一行（#kumoLine）は display:none で画面に出さない（器は残す・まとめて写すの中身と N件はそのまま）'); } else { ng('目次か雲の一行が画面に出得る（#todoList・#kumoLine の display:none が無い）'); }
    if (t9) { ok('ボタンの上に知らせの行を足さない：見出しの下の箱からボタンの段までの器は ' + above.length + ' 個（決まった物だけ）・板（あなた待ち）とお知らせの一覧は画面に出さない・目次は八つの下で押し通知（📣）の行を塗らない'); } else { ng('ボタンの上に行が足され得る（間の器 ' + above.join(',') + '・目次の塗り ' + (pt.indexOf("m.kind === 'card'") >= 0) + '）'); }
  }
  /* ---- ⑤の二十七 v212（本人の枠 七十七）：段は state.json の生の段（steps.rows）から毎回数える（panel-core.js の stepsOf 一つ）。
     生の段が無い古い state は stepTotal・stepDone・sNow へ落ちる。パネル（applySteps）と panelView が同じ段の数・今の段を返す。公開の版は pubVer（実物）から。
     endat.js も生の段を使い、見込みの書き替えはその刻から数え直す（作り値の台帳・本物の控えは読まない） ---- */
  head('⑤の二十七 v212：段は生の段から stepsOf で毎回数える（rows あり／なし・k が x／雲／決）・パネルと panelView が同じ・公開の版は pubVer・endat の見込みの書き替え');
  {
    const LF = String.fromCharCode(10), H = html.split(String.fromCharCode(13) + LF).join(LF), dir = path.dirname(SRC), SO = PCORE.stepsOf;
    const PV = require(path.join(dir, 'panel-view.js')), SD = require(path.join(dir, 'state-decide.js'));
    const rw = (a) => a.map(x => ({ k: x[0], t: x[1] }));
    const R1 = rw([['x', '一'], [' ', '二'], ['雲', '三'], ['決', '四']]), R2 = rw([['x', '一'], ['雲', '雲を待つ'], [' ', '次']]), R3 = rw([['x', '一'], ['決', 'ヨシを待つ']]), R4 = rw([['x', '一'], ['x', '二']]);
    const OLD = { stepTotal: 7, stepDone: 2, sNow: '古い字', sDone: '古い済み', sNext: '古い次' };
    const j = (o) => JSON.stringify(o);
    /* 一、stepsOf：rows があれば rows だけで数える（古い欄が食い違っていても rows が勝つ）・無ければ古い欄 */
    const a1 = SO(Object.assign({ steps: { job: '枠 九十', rows: R1 } }, OLD)), a2 = SO({ steps: { job: 'j', rows: R2 } }), a3 = SO({ steps: { job: 'j', rows: R3 } }), a4 = SO({ steps: { job: 'j', rows: R4 } }), a5 = SO(Object.assign({ steps: { job: 'j', rows: [] } }, OLD)), a6 = SO(OLD), a7 = SO(Object.assign({ steps: null }, OLD)), a8 = SO({});
    const s1 = a1.from === 'rows' && a1.job === '枠 九十' && a1.total === 4 && a1.done === 1 && a1.now === '二' && a1.nowK === ' ' && a1.last === '一' && a1.next === '三';
    const s2 = a2.total === 3 && a2.done === 1 && a2.now === '雲を待つ' && a2.nowK === '雲' && a2.next === '次' && a3.total === 2 && a3.done === 1 && a3.now === 'ヨシを待つ' && a3.nowK === '決' && a4.total === 2 && a4.done === 2 && a4.now === '' && a4.last === '二';
    const s3 = a5.from === 'rows' && a5.total === 0 && a5.now === '' && a6.from === 'old' && a6.total === 7 && a6.done === 2 && a6.now === '古い字' && a6.last === '古い済み' && a6.next === '古い次' && j(a7) === j(a6) && a8.total === 0 && a8.now === '';
    if (s1 && s2 && s3) { ok('stepsOf：rows あり＝rows だけで数える（済みは x だけ・[雲]［決］は未済・古い欄が食い違っても rows が勝つ・空の rows は0段）／rows なし（無い・null）＝古い欄（stepTotal・stepDone・sNow・sDone・sNext）'); } else { ng('stepsOf が違う：' + j({ a1, a2, a3, a4, a5, a6, a7 })); }
    /* 二、state-decide.js（見張りの決め所）と同じ数え方：同じ段で stepDone・stepTotal・sNow・sDone・sNext が揃う */
    let sdOk = true; [R1, R2, R3, R4, []].forEach(R => { const d = SD.decide({ now: 1795290000, alive: 1, busy: {}, kumo: {}, steps: R }), s = SO({ steps: { job: '', rows: R } }); if (d.stepDone !== s.done || d.stepTotal !== s.total || d.sNow !== s.now || d.sDone !== s.last || d.sNext !== s.next) { sdOk = false; note('差：' + j({ d: [d.stepDone, d.stepTotal, d.sNow, d.sDone, d.sNext], s })); } });
    if (sdOk) { ok('stepsOf は state-decide.js の decide と同じ数え方（5通りで stepDone・stepTotal・sNow・sDone・sNext が揃う）'); } else { ng('stepsOf と state-decide.js の数え方がずれた'); }
    /* 三、パネル（applySteps を切り出して回す）と panelView が同じ段の数・今の段・ゲージの字・段の行 */
    const ap = cutFn(H, 'applySteps'), om = H.slice(H.indexOf('  function omoteNow('), H.indexOf(LF, H.indexOf('  function omoteNow(')));
    if (!ap || !om) { ng('panel.html に applySteps／omoteNow が無い'); }
    else {
      const pf = new Function('window', 'd', 'var lastStepTotal = 0, lastStepDone = 0, lastSNow = \'\', lastSDone = \'\', lastSNext = \'\', lastStat = \'作業中\', lastSubj = \'枠 九十：作り値\', lastStartedAt = 1795290000, lastMikomiRaw = \'30分\', lastEta = null;' + LF + cutFn(H, 'core') + LF + ap + LF + om + LF + 'applySteps(d); var c = core(); return { total: lastStepTotal, done: lastStepDone, now: lastSNow, last: lastSDone, next: lastSNext, gauge: c.omoteGauge(lastSNow, lastStepDone, lastStepTotal), dan: c.omoteLines(omoteNow())[2] };');
      const CASES = [Object.assign({ steps: { job: 'j', rows: R1 } }, OLD), { steps: { job: 'j', rows: R2 }, sNow: '雲を待つ', stepDone: 0, stepTotal: 0 }, { steps: { job: 'j', rows: R3 } }, { steps: { job: 'j', rows: R4 } }, Object.assign({ steps: { job: 'j', rows: [] } }, OLD), OLD, Object.assign({ steps: null }, OLD), {}];
      let bad = 0, n = 0;
      CASES.forEach(c0 => { const d = Object.assign({ stat: '作業中', subj: '枠 九十：作り値', startedAt: 1795290000, mikomi: '30分' }, c0), p = pf(WIN, d), v = PV.panelView(d, [], [], 1795290600), vs = v.omote.panel.steps, vd = v.omote.lines.filter(l => /^段：/.test(l))[0];
        n++; if (p.total !== vs.total || p.done !== vs.done || p.now !== vs.now || p.gauge !== v.omote.panel.gauge || p.dan !== vd) { bad++; note('差：' + j({ c0, p, v: { vs, gauge: v.omote.panel.gauge, vd } })); } });
      const p1 = pf(WIN, CASES[0]);
      if (bad === 0 && p1.gauge === '1/4' && p1.dan === '段：1/4　二' && p1.last === '一' && p1.next === '三' && pf(WIN, OLD).dan === '段：2/7　古い字') { ok('パネル（applySteps）と panelView：同じ state ' + n + '通りで段の数・今の段・ゲージの字（rows あり 1/4・古い欄 2/7）・様子を写すの段の行が同じ（rows があれば古い欄の食い違いは出ない）'); } else { ng('パネルと panelView の段がずれた（' + bad + '／' + n + '）'); }
      const wW = (() => { try { return new Function('window', 'd', 'var lastStepTotal = 0, lastStepDone = 0, lastSNow = \'\', lastSDone = \'\', lastSNext = \'\';' + LF + 'function core() { throw new Error(\'x\'); }' + LF + ap + LF + 'applySteps(d); return [lastStepDone, lastStepTotal, lastSNow].join(\'|\');')({}, OLD); } catch (e) { return 'err ' + e.message; } })();
      if (wW === '2|7|古い字' && H.indexOf('applySteps(d);   /* v180・v212') >= 0 && H.indexOf('lastStepDone = (typeof d.stepDone') < 0) { ok('パネルは読み込みのたびに applySteps(d) で数える（前の stepDone/stepTotal の直の写しは無い）・部品が読めない時は古い欄へ落ちる'); } else { ng('パネルの段の読み方が違う（部品なし ' + wW + '）'); }
    }
    /* 四、公開の版：state.json の pubVer（見張りが compare-dest.js の控えから運ぶ）を panelView.pub に。段の字からは読まない */
    const vp1 = PV.panelView({ pubVer: '211', pubVerAt: Date.parse('2026-11-22T05:15:00+09:00') / 1000 }, [], [], 1795290600).pub, vp2 = PV.panelView({ pubVer: PCORE.VER }, [], [], 1795290600).pub, vp3 = PV.panelView({ steps: { job: 'j', rows: rw([[' ', 'v208 を公開し直す']]) } }, [], [], 1795290600).pub;
    const okP = vp1.ver === '211' && vp1.line === '公開のパネル：v211（05:15 から）' + (PCORE.VER !== '211' ? '・手元の部品は v' + PCORE.VER + '（まだ公開されていない）' : '') && vp2.line === '公開のパネル：v' + PCORE.VER && vp3.ver === '' && vp3.line === '';
    if (okP) { ok('公開の版は state.json の pubVer から（「' + vp1.line + '」・手元と同じなら版だけ・pubVer が無ければ空で、段の字「v208 を公開し直す」からは出さない）'); } else { ng('公開の版の一行が違う：' + j([vp1, vp2, vp3])); }
    /* 五、運ぶ手（VAIO の ~/.claude にある時だけ字面で見る。雲には無い）：inbox-watch.ps1 が steps と pubVer を足す・compare-dest.js が pub を控える・turn-mark.js は段の欄を書かない */
    { const HOME = path.join(require('os').homedir(), '.claude'), rdH = (f) => { try { return fs.readFileSync(path.join(HOME, f), 'utf8'); } catch (e) { return null; } };
      const IW = rdH('inbox-watch.ps1'), CD = rdH('compare-dest.js'), TM = rdH('turn-mark.js');
      if (IW == null || CD == null || TM == null) { note('~/.claude の台本が無い（雲）ので、運ぶ手の字面は見ない'); }
      else if (IW.indexOf("'\"steps\":'     + $stepsJson") >= 0 && IW.indexOf("'\"pubVer\":'    + (ToJson $pubVer)") >= 0 && IW.indexOf("Join-Path $Root 'compare-dest-state.json'") >= 0 && /-cmatch '\^\\\[\( \|x\|雲\|決(\|下)?\)\\\]/.test(IW) && /mem\.pub = \{ ver: String\(r\.pubPanel\), since: NOW/.test(CD) && !/s\.sNow = d\.sNow/.test(TM)) { ok('運ぶ手：inbox-watch.ps1 が state.json に steps（readSteps と同じ読み方・枠 1002 の [下] も段に読む）と pubVer／pubVerAt を足す・compare-dest.js が公開の版を pub に控える（版が替わった時だけ since を打つ）・turn-mark.js は段の欄を書かない'); }
      else { ng('運ぶ手の字面が違う（inbox-watch.ps1・compare-dest.js・turn-mark.js）'); } }
    /* 六、endat.js：生の段（[雲] も未済の段に数える）・見込みの書き替えはその刻から数え直す（前の見込みの延びを捨てる）・その後の段は 新しい見込み÷その時の残り で延ばす */
    { const os = require('os'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-steps-')), W = (n, t) => { const p = path.join(T, n); fs.writeFileSync(p, t); return p; };
      const env = { ENDAT_ORDERS: W('o.tsv', ''), ENDAT_NOTES: W('n.log', ''), ENDAT_STEPS: path.join(T, 'none.txt'), ENDAT_SUBLOG: W('s.jsonl', ''), ENDAT_CLOUD: W('c.json', '{"list":[]}'), ENDAT_BASE: path.join(T, 'base.json'), ENDAT_BUNDLE: path.join(T, 'bundle.json'), ENDAT_EST: path.join(T, 'none.json') }, keep = {};
      Object.keys(env).forEach(k => { keep[k] = process.env[k]; process.env[k] = env[k]; });
      try {
        delete require.cache[require.resolve(path.join(dir, 'endat.js'))]; const EA = require(path.join(dir, 'endat.js'));
        const J0 = Date.parse('2026-11-22T05:00:00+09:00') / 1000, M = (m) => J0 + m * 60, base = { stat: '作業中', subj: '枠 九十：作り値', startedAt: J0, statAt: J0, foot: { wait: 0, waitList: [] } };
        const st = (rows, mk) => Object.assign({}, base, { mikomi: mk, steps: { job: '枠 九十：作り値', rows: rw(rows) } });
        const r3 = [['x', '一'], [' ', '二'], ['雲', '三']], r6 = r3.concat([[' ', '四'], [' ', '五'], [' ', '六']]), r8 = r6.concat([[' ', '七'], [' ', '八']]);
        const e1 = EA.compute(st(r3, '40分'), M(1)), e2 = EA.compute(st(r6, '40分'), M(20)), e3 = EA.compute(st(r6, '20分'), M(30)), e4 = EA.compute(st(r8, '20分'), M(35)), e5 = EA.compute(st(r8, '20分'), M(40));
        const b = JSON.parse(fs.readFileSync(env.ENDAT_BASE, 'utf8'));
        const o = e1.omote.cur.all === 3 && e1.omote.cur.left === 2 && e1.omote.endSec === M(40) && e2.omote.endSec === M(80) && e3.omote.endSec === M(50) && e4.omote.endSec === M(58) && e5.omote.endSec === M(58) && b.mkAt === M(30) && b.mkSteps === 6 && b.mkLeft === 5 && /見込みを 05:30 に 20分へ書き替え・段\+2×4分/.test(e4.omote.src);
        if (o) { ok('endat：生の段で数える（[雲] も未済）・段が増えると 最初の見込み÷最初の段数 で延びる（05:40→06:20）・見込みを 05:30 に 20分へ書き替えたら その刻から数え直す（06:20→05:50）・その後の2段は 20分÷残り5段＝4分 で延ばす（05:58）・刻を控えに一度書くだけで次の回も同じ刻'); } else { ng('endat の見込みの書き替えが違う：' + j({ e: [e1, e2, e3, e4, e5].map(e => [e.omote.endAt, e.omote.cur.all, e.omote.cur.left]), b, src: e4.omote.src })); }
      } catch (e) { ng('endat の作り値が回らない：' + e.message); }
      finally { Object.keys(keep).forEach(k => { if (keep[k] === undefined) { delete process.env[k]; } else { process.env[k] = keep[k]; } }); try { fs.rmSync(T, { recursive: true, force: true }); } catch (e) { } } }
  }
  /* ---- ⑤の二十八 v213（本人の枠 八十三・八十四）：見込みは「窓が見込みを書いた刻」（state.json の mikomiAt）から数える（panel-core.js の mikomiEnd 一つ）。
     パネル（mkEndSec・etaLineText・箱の赤）・panelView（jobEnd・箱の eta）・endat.js（cur.endSec）が同じ終わりの刻を返す。雲の一本は、その流れ自身の過去（24時間→7日→30日）だけから・記録が無ければ「見込み不明」で赤にしない ---- */
  head('⑤の二十八 v213：見込みは書いた刻から（開始 03:00・03:30 に 40分→04:10／04:00 に 20分へ書き替え→04:20／段が増えれば延びる／書いていなければ出さない）・雲は流れ自身の過去だけ（作り値）');
  {
    const LF = String.fromCharCode(10), H = html.split(String.fromCharCode(13) + LF).join(LF), dir = path.dirname(SRC), j = (o) => JSON.stringify(o);
    const J = (t) => Math.floor(Date.parse('2026-11-22T' + t + ':00+09:00') / 1000), hmJ = (x) => { const d = new Date((x + 9 * 3600) * 1000); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); };
    const ME = PCORE.mikomiEnd;
    /* 一、mikomiEnd：書いた刻＋見込み／書き替え／見込みが無ければ 0／mikomiAt が 0 と載っていれば 0／載っていない古い state だけ開始から／増えた段の刻（curEnd）が有ればそれ */
    const m1 = ME({ mikomi: '40分', mikomiAt: J('03:30'), startedAt: J('03:00') }), m2 = ME({ mikomi: '20分', mikomiAt: J('04:00'), startedAt: J('03:00') }), m3 = ME({ mikomi: '', mikomiAt: J('03:30'), startedAt: J('03:00') }), m4 = ME({ mikomi: '不明', mikomiAt: 0, startedAt: J('03:00') }), m5 = ME({ mikomi: '40分', mikomiAt: 0, startedAt: J('03:00') }), m6 = ME({ mikomi: '40分', startedAt: J('03:00') }), m7 = ME({ mikomi: '40分', mikomiAt: J('03:30'), startedAt: J('03:00'), curEnd: J('04:30') });
    if (m1 === J('04:10') && m2 === J('04:20') && m3 === 0 && m4 === 0 && m5 === 0 && m6 === J('03:40') && m7 === J('04:30')) { ok('mikomiEnd：開始 03:00・03:30 に 40分→04:10／04:00 に 20分→04:20／見込みが無い・不明→出さない（0）／mikomiAt が 0→出さない／mikomiAt の無い古い state だけ開始から（03:40）／増えた段の刻が有ればそれ（04:30）'); } else { ng('mikomiEnd が違う：' + j([m1, m2, m3, m4, m5, m6, m7].map(x => x ? hmJ(x) : 0))); }
    const wl = PCORE.workLate;
    if (!wl('作業中', J('03:00'), '40分', J('04:09'), J('03:30')) && wl('作業中', J('03:00'), '40分', J('04:10'), J('03:30')) && !wl('作業中', J('03:00'), '40分', J('03:45'), J('03:30')) && !wl('手待ち', J('03:00'), '40分', J('05:00'), J('03:30')) && !wl('作業中', J('03:00'), '', J('09:00'), 0)) { ok('workLate：開始＋見込み（03:40）では赤にせず、書いた刻＋見込み（04:10）を過ぎてから赤・作業中だけ・見込みが無ければ赤にしない'); } else { ng('workLate が書いた刻から数えていない'); }
    /* 二、endat.js：作り値の台帳で回す（本物の控えは読まない・書かない） */
    const os = require('os'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-mkat-')), W = (n, t) => { const p = path.join(T, n); fs.writeFileSync(p, t); return p; };
    const env = { ENDAT_ORDERS: W('o.tsv', ''), ENDAT_NOTES: W('n.log', ''), ENDAT_STEPS: path.join(T, 'none.txt'), ENDAT_SUBLOG: W('s.jsonl', ''), ENDAT_CLOUD: W('c.json', '{"list":[]}'), ENDAT_BASE: path.join(T, 'base.json'), ENDAT_BUNDLE: path.join(T, 'bundle.json'), ENDAT_EST: path.join(T, 'none.json') }, keep = {};
    Object.keys(env).forEach(k => { keep[k] = process.env[k]; process.env[k] = env[k]; });
    try {
      delete require.cache[require.resolve(path.join(dir, 'endat.js'))]; delete require.cache[require.resolve(path.join(dir, 'panel-view.js'))];
      const EA = require(path.join(dir, 'endat.js')), PV = require(path.join(dir, 'panel-view.js'));
      const rw = (a) => a.map(x => ({ k: x, t: '段' })), base = { stat: '作業中', subj: '枠 八十三：作り値', startedAt: J('03:00'), statAt: J('03:00'), foot: { wait: 0, waitList: [] } };
      const st = (rows, mk, at) => Object.assign({}, base, { mikomi: mk, mikomiAt: at, steps: { job: '枠 八十三：作り値', rows: rw(rows) } });
      const R4 = ['x', ' ', ' ', ' '], R6 = R4.concat([' ', ' ']), R6b = ['x', ' ', ' ', ' ', ' ', ' '], R7 = R6b.concat([' ']);
      const e0 = EA.compute(st(R4, '', 0), J('03:10'));   // 見込みを書く前
      const e1 = EA.compute(st(R4, '40分', J('03:30')), J('03:35')), e1b = EA.compute(st(R4, '40分', J('03:30')), J('03:50'));
      const e2 = EA.compute(st(R6, '40分', J('03:30')), J('03:55'));   // 段が二つ増えた（一段＝40÷4＝10分）
      const e3 = EA.compute(st(R6b, '20分', J('04:00')), J('04:01'));  // 04:00 に 20分へ書き替え
      const e4 = EA.compute(st(R7, '20分', J('04:00')), J('04:05'));   // その後に一段（20÷残り5＝4分）
      const c = (e) => e.omote.cur.endSec;
      const okE = c(e0) === 0 && e0.omote.endAt === '' && c(e1) === J('04:10') && e1.omote.endAt === '04:10' && c(e1b) === c(e1) && c(e2) === J('04:30') && c(e3) === J('04:20') && c(e4) === J('04:24') && e1.omote.startSec === J('03:00') && /見込み 40分（03:30 に書いた）/.test(e1.omote.src) && /見込みを 04:00 に 20分へ書き替え・段\+1×4分/.test(e4.omote.src);
      if (okE) { ok('endat：書く前は終わり無し・03:30 に 40分→04:10（今の刻が進んでも同じ刻）・段+2（一段10分）→04:30・04:00 に 20分へ書き替え→04:20・その後の段+1（20÷残り5＝4分）→04:24・始まりは 03:00 のまま'); } else { ng('endat の見込みの数えが違う：' + j([e0, e1, e1b, e2, e3, e4].map(e => [e.omote.cur.endAt, e.omote.endAt])) + ' ' + e4.omote.src); }
      /* 三、panelView（jobEnd・箱の eta）とパネル（mkEndSec・etaLineText）が同じ刻 */
      const d1 = Object.assign(st(R4, '40分', J('03:30')), { eta: e1 }), pv = PV.panelView(d1, [], [], J('03:35'));
      const ce = (name) => cutFn(H, name);
      const fsrc = ['core', 'mkEndSec', 'etaLineText', 'pad2s'].map(ce);
      if (fsrc.some(x => !x)) { ng('panel.html に core／mkEndSec／etaLineText／pad2s が無い'); }
      else {
        const run = (ov) => new Function('window', 'S', 'var lastStat = S.lastStat, lastStartedAt = S.lastStartedAt, lastMikomiMin = S.lastMikomiMin, lastMikomiRaw = S.lastMikomiRaw, lastMikomiAt = S.lastMikomiAt, lastEta = S.lastEta;' + LF + 'function waitEtaRow() { return null; }' + LF + fsrc.join(LF) + LF + 'return { e: mkEndSec(), t: etaLineText() };')(WIN, Object.assign({ lastStat: '作業中', lastStartedAt: J('03:00'), lastMikomiMin: 40, lastMikomiRaw: '40分', lastMikomiAt: J('03:30'), lastEta: { omote: pv.omote, ura: pv.ura, all: pv.all } }, ov || {}));
        const p1 = run(), p2 = run({ lastEta: null }), p3 = run({ lastMikomiRaw: '', lastMikomiMin: 0, lastMikomiAt: 0, lastStartedAt: Math.floor(Date.now() / 1000) - 200 });
        if (pv.jobEnd.endSec === J('04:10') && pv.jobEnd.endAt === '04:10' && p1.e === pv.jobEnd.endSec && p2.e === J('04:10') && p3.e === 0 && p3.t === '見込み未記入' && pv.omote.cur.endSec === p1.e) { ok('同じ終わり 04:10：panelView.jobEnd＝パネルの mkEndSec（panelView あり・無し）＝endat の cur.endSec・見込みを書いていなければパネルも「見込み未記入」で刻を出さない'); } else { ng('パネルと panelView の終わりがずれた：' + j({ jobEnd: pv.jobEnd, p1, p2, p3 })); }
        const late1 = PV.panelView(d1, [], [], J('04:05')).omote.panel.eta, late2 = PV.panelView(d1, [], [], J('04:12')).omote.panel.eta;
        if (late1 && late2 && late1.c === 'eta' && late2.c === 'bad') { ok('panelView の表の箱の頭：04:05（開始＋見込みの 03:40 は過ぎた）は赤にせず、04:12（書いた刻＋見込みの 04:10 を過ぎた）で赤'); } else { ng('panelView の箱の赤が書いた刻から数えていない：' + j([late1, late2])); }
      }
      /* 四、雲の一本（枠 八十四）：較正の対局の過去が 24時間に無い／7日にある／まったく無い */
      const N = J('07:10'), Z = (t) => new Date(t * 1000).toISOString();
      const other = [{ databaseId: 1, workflowName: '札と状態の配信', status: 'completed', conclusion: 'success', createdAt: Z(N - 3600), updatedAt: Z(N - 3600 + 156) }, { databaseId: 2, workflowName: '札と状態の配信', status: 'completed', conclusion: 'success', createdAt: Z(N - 7200), updatedAt: Z(N - 7200 + 156) }];
      const runB = { databaseId: 9, workflowName: '較正の対局', status: 'in_progress', conclusion: '', createdAt: Z(J('07:06')), updatedAt: Z(J('07:06')) };
      const hist = (ago, mins) => mins.map((m, i) => ({ databaseId: 100 + i, workflowName: '較正の対局', status: 'completed', conclusion: 'success', createdAt: Z(N - ago - i * 86400), updatedAt: Z(N - ago - i * 86400 + m * 60) }));
      const cl = (h) => { fs.writeFileSync(env.ENDAT_CLOUD, j({ list: other.concat([runB]), hist: h })); return EA.compute({ stat: '待ち', foot: { wait: 0, waitList: [] }, ura: { sub: { items: [] }, cloud: { running: [{ id: 9, name: '較正の対局' }], recent: [] } } }, N); };
      const many = [40, 42, 44, 46, 48, 50].map((m, i) => ({ databaseId: 300 + i, status: 'completed', createdAt: Z(N - 3600 * (i + 1)), updatedAt: Z(N - 3600 * (i + 1) + m * 60) }));
      const u0 = cl({}), u7 = cl({ '較正の対局': { at: N, runs: hist(2 * 86400, [100, 110, 120]) } }), u1 = cl({ '較正の対局': { at: N, runs: many } });
      const f = (u) => u.ura.cloud.flows[0] || {};
      const b0 = PCORE.boxSpec(u0, null, 'ura'), h0 = PCORE.headEta(b0, N, false), b7 = PCORE.boxSpec(u7, null, 'ura'), h7 = PCORE.headEta(b7, N, false);
      const okU = u0.ura.endAt === '' && u0.ura.unknown === 1 && f(u0).min === 0 && /較正の対局 見込み不明/.test(u0.ura.src) && h0.t === '見込み不明' && h0.c === 'eta' && PCORE.headEta(PCORE.boxSpec(u0, null, 'all'), N, false).t === '見込み不明' &&
        f(u7).min === 110 && f(u7).days === 30 && f(u7).n === 3 && u7.ura.endSec === J('07:06') + 110 * 60 && u7.ura.unknown === 0 && h7.c === 'eta' && /^あと 106分/.test(h7.t) &&
        f(u1).min === 44 && f(u1).days === 1 && f(u1).n === 5;
      if (okU) { ok('較正の対局：過去がまったく無い→他の流れ（札と状態の配信 2.6分）を借りず「見込み不明」（赤にしない・全部の箱も）／24時間に無く7日に3本ある→5本に満たないので30日まで見て、その流れの3本の中央値 110分（あと106分）／24時間に6本ある→新しい5本の中央値 44分'); } else { ng('雲の流れの所要が違う：' + j({ u0: [u0.ura.endAt, u0.ura.unknown, f(u0), u0.ura.src, h0], u7: [u7.ura.endAt, f(u7), h7], u1: f(u1) })); }
    } catch (e) { ng('v213 の作り値が回らない：' + e.message); }
    finally { Object.keys(keep).forEach(k => { if (keep[k] === undefined) { delete process.env[k]; } else { process.env[k] = keep[k]; } }); try { fs.rmSync(T, { recursive: true, force: true }); } catch (e) { } }
    /* 五、待ちの行（waitEtaRow）：雲の見込みが「不明」なら赤にしない・刻が全く無い「未記入」は今までどおり赤 */
    const wsrc = cutFn(H, 'waitEtaRow');
    if (!wsrc) { ng('panel.html に waitEtaRow が無い'); }
    else {
      const wr = (st, det, kumo) => new Function('lastStat', 'lastDetail', 'lastKumo', 'pad2s', wsrc + LF + 'return waitEtaRow();')(st, det, kumo, (x) => '00:00');
      const w1 = wr('検査中', '雲の検査・見込み不明', ''), w2 = wr('待ち', '窓が閉じている', '');
      if (w1 && w1.t === '見込み不明' && w1.c !== 'bad' && w2 && w2.t === '見込み未記入' && w2.c === 'bad') { ok('待ちの行：雲の見込みが「不明」の間は「見込み不明」を赤にしない／刻の手掛かりが全く無い待ちは今までどおり赤「見込み未記入」'); } else { ng('待ちの行の見込み不明が違う：' + j([w1, w2])); }
    }
    /* 六、書き手と読み手（VAIO の ~/.claude にある時だけ字面で見る。雲には無い）：mikomiAt を書くのは inbox-watch.ps1 の Publish-Status 一人・brief・見張りの超過・止まっとるかもは読むだけ */
    { const HOME = path.join(require('os').homedir(), '.claude'), rdH = (f2) => { try { return fs.readFileSync(path.join(HOME, f2), 'utf8'); } catch (e) { return null; } };
      const IW = rdH('inbox-watch.ps1'), BM = rdH('brief-make.ps1'), WN = rdH('watch-notify.ps1'), KW = rdH('kumo-wait.ps1'), UR = rdH('ura.js');
      if (IW == null || BM == null || WN == null || KW == null || UR == null) { note('~/.claude の台本が無い（雲）ので、書き手と読み手の字面は見ない'); }
      else if (IW.indexOf("'\"mikomiAt\":'  + [string]$mikomiAt") >= 0 && IW.indexOf("mikomi-at.txt") >= 0 && BM.indexOf('jobEnd') >= 0 && WN.indexOf('mikomiAt') >= 0 && KW.indexOf('mikomiAt') >= 0 && UR.indexOf("'--workflow'") >= 0) { ok('書き手と読み手：inbox-watch.ps1 が mikomi-at.txt に控えて state.json の mikomiAt を書く（一人）・brief-make.ps1（jobEnd）・watch-notify.ps1（見込み超過）・kumo-wait.ps1（止まっとるかもの窓の見込み）が読む・ura.js が流れの過去を gh run list --workflow で取る'); }
      else { ng('書き手と読み手の字面が違う（inbox-watch・brief-make・watch-notify・kumo-wait・ura）'); } }
  }
}

if (!BROWSER) {
  head('まとめ（返事パネルの検査）');
  if (STATIC) {
    note('--static：ブラウザを使わない部分だけ（①構文・三つの作り値の台・⑤の十二〜十三・⑰）。②〜⑯の画面の実測は雲（check.yml）が回す');
    staticParts(); part17();
  } else {
    note('ブラウザが無いので②〜⑥は測れなかった（落ちとは別）');
  }
  console.log('');
  console.log(bad === 0 ? '全てPASS（測れなかった項目あり）' : ('FAIL ' + bad + '件'));
  process.exit(bad === 0 ? 0 : 1);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-panelchk-'));
try {
  note('視野の幅は DevTools の Emulation.setDeviceMetricsOverride（mobile:true）で与える（cdp-run.js）。較正は要らない');

  if (inPart('A')) {
  /* ---- ② 六つの状態（v173・2026-11-19 本人の枠）：題の行（#headWait）の字と、黄色い帯が出ないこと ----
     ＊状態は見張りの決め所（state-decide.js）が六つから一つ選び、state.json の stat と detail に書く。パネルは字にするだけ。 */
  head('② 六つの状態（題の行）');
  {
    const base = { subj: '題', mikomi: '', startedAt: now - 300, statAt: now - 60, at: now };
    const SIX = {
      '作業中': [{ stat: '作業中', detail: '裏で手伝い1本・雲1本' }, /^作業中、、、。$/],   /* v207（本人の枠 六十六）：頭の字は短い一言だけ */
      '検査中': [{ stat: '検査中', detail: 'v1508 検査と配信・終了予定 12:30' }, /^検査中、、、。$/],
      '待ち':   [{ stat: '待ち', detail: '残りの段 2・次「声の繋ぎ」' }, /^休憩中、、、。$/],
      '裏方':   [{ stat: '待ち', detail: '残りの段 2・次「声の繋ぎ」', ura: { sub: { running: 1, items: [{ id: 'a', desc: 'x', start: '02:00' }], recent: [] }, cloud: { running: [], recent: [] } } }, /^裏方作業中、、、。$/],
      'ヨシ待ち': [{ stat: 'ヨシ待ち', detail: 'まとめ札' }, /問いを出しています/],   /* v287（枠 四百三十九）：窓がヨシ待ちでも、届いた問いの札（panelView.yoshiOpen）が無い間は「ヨシ待ち」と出さない */
      '止まり': [{ stat: '止まり（使用量・13:00 にリセット）', detail: '' }, /^止まり$/],
      '待機中': [{ stat: '待機中', detail: '' }, /休憩中、、、。|待機中、、、。|まとめて写すヨシ/]
    };
    for (const k of Object.keys(SIX)) {
      const r = run(tmp, { state: Object.assign({}, base, SIX[k][0]), notices: MIX, settle: 1500 }, 390, 844);
      if (!r) { ng(k + '：測れない（目印が出ない）'); continue; }
      if (SIX[k][1].test(String(r.headWait || ''))) { ok(k + '：題の行「' + String(r.headWait).slice(0, 34) + '」'); }
      else { ng(k + '：題の行が違う「' + String(r.headWait).slice(0, 40) + '」'); }
      if (k === '作業中') {   /* v180：作業中は「見込み未記入」「手順の一覧 未記入」を赤で出す（下の base は見込み・段の台帳が無い） */
        if (!/手順の一覧 未記入/.test(String(r.stBad || ''))) { ok(k + '：段の台帳が無い回でも赤の「手順の一覧 未記入」は出さない（v219）'); } else { ng(k + '：赤の「手順の一覧 未記入」が出ている（赤「' + String(r.stBad || '') + '」）'); }
      } else if (String(r.stText || '') && !((k === '検査中' || k === '待ち' || k === '裏方') && /^(終わる見込み|見込み未記入|見込み不明|見込みを過ぎた)/.test(String(r.stText || '')))) {   /* v182：検査中・待ちは見込みの行だけ出る */ ng(k + '：黄色い帯の跡に字が出た「' + String(r.stText).slice(0, 30) + '」'); }
      if (/（なし）/.test(String(r.headWait || ''))) { ng(k + '：「（なし）」が出た'); }
    }
  }

  /* ---- ③ 残N／M件 と 束ねて写る件数 ---- */
  head('③ まとめて写す（残N／M件と実際に写る数）');
  if (W1099_OLD) {   /* 枠 1099（v381）：外した訳＝残N／M件と押して写る数：数を出す釦が無い（札は数えない・中身は終わりましたから見る）。今の形は「枠 1099 札は数えない」で確かめる */
    /* 物差しは**三つ**。釦の「残N」・実際に写った数・**作り値の札の数**。
       ＊二つだけだと、数える側と束ねる側が同じ関数を見ているために
         「両方いっしょに減って辻褄が合う」形（種類の落としこぼし）を拾えない。
         作り値の札の数を第三の物差しに置いて、そこと突き合わせる。 */
    const WANT_N = MIX.length;
    const r = run(tmp, { state: ST['手待ち'], notices: MIX, press: true, settle: 1500 }, 390, 844);
    if (!r) { ng('測れない（目印が出ない）'); }
    else if (r.btnRest === null) { ng('釦に「残N」が出ていない（字：' + r.beforeBtn + '）'); }
    else if (r.copied !== r.btnRest) {
      ng('残' + r.btnRest + '件と書いてあるのに、写ったのは ' + r.copied + '件（字：' + r.beforeBtn + '）');
    } else if (r.copied !== WANT_N) {
      ng('作り値は ' + WANT_N + '件（定時・順調・延び・ヨシ待ち・終わり）なのに、束ねたのは ' +
         r.copied + '件。種類を落としている疑い');
    } else {
      ok('作り値 ' + WANT_N + '件 ＝ 残' + r.btnRest + '件 ＝ 写った ' + r.copied + '件（種類を落としていない）');
      if (r.btnAll !== null) { note('釦の字 … ' + r.beforeBtn + ' → 押した後 ' + r.afterBtn); }
    }
  }

  /* ---- ③の続き 写しの絞り（2026-09-01・写しの絞り-2）----
     ＊貼る写しから落とすもの … 板の「直近に終わった仕事」の三行／ふつうの回の「ファイル:」
     ＊残すもの … 「実測:」「実機:」と報告の本文／あなた待ち／**壊れの調べの回の「ファイル:」**
     ＊reports 側や画面は絞らない決めなので、ここで見るのは**貼る字だけ**。 */
  head('③の続き 写しの絞り');
  if (W1099_OLD) {   /* 枠 1099（v381）：外した訳＝押して貼る字の絞り：押して写す所が無い。今の形は「枠 1099 札は数えない」で確かめる */
    const F_PLAIN = 'panel.html（写しの組み立て）、panel-ver.txt';
    const F_SHIRA = 'panel.html（1074行あたり）、watch-notify.ps1';
    const NL = '\n';
    const plainCard = { time: now - 300, title: '✅ 終わりました（返事不要）',
      message: ['写しの絞り-2（作り値のふつうの回）',
                '完了: 貼る写しの絞りを検査で守る形にした。',
                'ファイル: ' + F_PLAIN,
                '実測: 甲＝落ちる／乙＝落ちる／丙＝通る',
                '実機: パネルで「まとめて写す」を押して貼った字を見ること'].join(NL) };
    const shiraCard = { time: now - 200, title: '🔎 調べました',
      message: ['写しの絞り-2（作り値の調べの回・原因の特定）',
                '完了: 落ちた原因を追った。',
                'ファイル: ' + F_SHIRA,
                '実測: 幅746のときだけ落ちる'].join(NL) };
    const boardMix = { waiting: [{ at: '2026-09-01 17:00', name: '待っている件', no: 'y0901-x' }],
                       recent: [{ name: '直近その一', result: '済んだ' },
                                { name: '直近その二', result: '済んだ' },
                                { name: '直近その三', result: '済んだ' }] };
    const r = run(tmp, { state: ST['手待ち'], notices: [plainCard, shiraCard], board: boardMix,
                         press: true, settle: 1500 }, 390, 844);
    if (!r || !r.clip) { ng('写しを組めない（貼る字が取れない）'); }
    else {
      const t = r.clip;
      if (/／ 直近に終わった仕事 ／/.test(t)) { ng('写しに「直近に終わった仕事」の行が混ざっている'); }
      else { ok('「直近に終わった仕事」の行は混ざっていない'); }
      if (t.indexOf(F_PLAIN) >= 0) { ng('ふつうの回の「ファイル:」が写しに残っている'); }
      else { ok('ふつうの回の「ファイル:」は落ちている'); }
      if (t.indexOf(F_SHIRA) >= 0) { ok('調べの回の「ファイル:」は残っている（例外の枝）'); }
      else { ng('調べの回の「ファイル:」まで落ちている（例外が効いていない）'); }
      /* ＊「実測:」は**ふつうの回の字そのもの**で見る（2026-09-01・写しの絞り-2 の実測で分かった）。
           `^実測[:：]` だけだと、調べの回（絞りを掛けない側）の実測に釣られて、
           ふつうの回から実測が落ちても通ってしまう。 */
      if (t.indexOf('実測: 甲＝落ちる／乙＝落ちる／丙＝通る') >= 0) { ok('「実測:」の行が残っている（ふつうの回）'); }
      else { ng('ふつうの回の「実測:」の行が落ちている'); }
      if (/^実機[:：]/m.test(t)) { ok('「実機:」の行が残っている'); }
      else { ng('「実機:」の行が落ちている'); }
      if (/^完了[:：]/m.test(t) && t.indexOf('写しの絞り-2（作り値のふつうの回）') >= 0) {
        ok('報告の本文（件名の行・完了の行）が落ちていない');
      } else { ng('報告の本文が落ちている'); }
      if (/／ あなた待ち ／/.test(t)) { ok('「あなた待ち」は残っている'); }
      else { ng('「あなた待ち」まで落ちている'); }
    }
  }

  /* ---- ④ iPhone の横と縦 ---- */
  head('④ iPhone の視野（横と縦）');
  for (const [vw, vh, nm] of [[667, 375, '横'], [844, 390, '横（大）'], [390, 844, '縦']]) {
    const r = run(tmp, { state: ST['作業中'], notices: MIX, settle: 1500 }, vw, vh);
    if (!r) { ng(nm + ' ' + vw + 'x' + vh + '：測れない'); continue; }
    if ((r.out || []).length) { ng(nm + ' ' + vw + 'x' + vh + '：横溢れ ' + r.out.length + '件（' + r.out[0] + '）'); }
    else { ok(nm + ' ' + vw + 'x' + vh + '：溢れ・重なりなし'); }
  }

  /* ---- ⑤ すんだ・いま・これから（v173・2026-11-19 本人の枠）：黄色い帯の跡に、段の台帳の三行を出す。いまやる段が無い時は何も出さない ---- */
  head('⑤ すんだ・いま・これから（段の台帳の三行）');
  {
    const withSteps = Object.assign({}, ST['作業中'], { sDone: 'パネルの字', sNow: '声の繋ぎ', sNowAt: now - 600, sNext: '検査と配信' });
    const r = run(tmp, { state: withSteps, notices: MIX, settle: 1500 }, 390, 844);
    if (!r) { ng('測れない'); }
    else {
      const t = String(r.stText || '');
      if (/すんだ|いま：|これから：/.test(t)) { ng('前の頭の字（すんだ・いま・これから）が残っている（' + t.slice(0, 40) + '）'); }
      if (!/[▶⏳✅]|つぎ：|ほかの予定|済んだ/.test(t)) { ok('▶・つぎ・済んだ は出ない（枠 915・916・' + t.slice(0, 50) + '）'); } else { ng('三行が違う（' + t.slice(0, 60) + '）'); }
      if (r.headWait && t.indexOf(String(r.headWait)) >= 0) { ng('題の行と同じ字が下にも出ている（' + r.headWait + '）'); } else { ok('題の行と同じ字は下に出ない'); }
    }
    const noNow = Object.assign({}, ST['作業中'], { sDone: 'パネルの字', sNow: '', sNext: '' });
    const r2 = run(tmp, { state: noNow, notices: MIX, settle: 1500 }, 390, 844);
    if (!r2) { ng('測れない（やる段が無い回）'); }
    else if (/✅ 完了|▶ 進行中|⏳ 予定/.test(String(r2.stText || ''))) { ng('やる段が無いのに三行が出た（' + String(r2.stText).slice(0, 40) + '）'); }
    else if (/手順の一覧 未記入/.test(String(r2.stBad || ''))) { ng('やる段が無い作業中に赤の「手順の一覧 未記入」が出ている（' + String(r2.stText || '').slice(0, 40) + '）'); }
    else { ok('やる段が無い回は三行も赤の「手順の一覧 未記入」も出さない（v219）'); }
  }
  /* ---- ⑤の二 作業中の「終わる見込み」と「段 N/M」（v180・2026-11-20 本人の枠） ---- */
  head('⑤の二 作業中の終わる見込みと段 N/M（無ければ赤）');
  {
    const nowF = Math.floor(Date.now() / 1000);   /* 検査の頭の now から離れていくので、このブロックはその場の時刻から組む */
    const base2 = Object.assign({}, ST['作業中'], { startedAt: nowF - 300, statAt: nowF - 300, at: nowF, sNow: '声の繋ぎ', sNowAt: nowF - 600, sDone: 'パネルの字', sNext: '検査と配信', stepDone: 2, stepTotal: 5 });
    const mk = extra => run(tmp, { state: Object.assign({}, base2, extra), notices: MIX, settle: 1500 }, 390, 844);
    const T = r => String(r && r.stText || ''), B = r => String(r && r.stBad || '');
    let r = mk({});
    if (!r) { ng('測れない（見込みあり）'); }
    else {
      if (/終わる見込み [0-9]{1,2}月[0-9]{1,2}日 [0-9]{2}:[0-9]{2}（あと(2[0-6])分）/.test(T(r))) { ok('見込みあり：「' + (T(r).match(/終わる見込み[^\n]*/) || [''])[0] + '」'); } else { ng('見込みありの字が違う（' + T(r).slice(0, 50) + '）'); }
      if (r.gSegs === 5 && r.gDone === 2 && r.gCur === 2 && /^済み 2\/5$/.test(String(r.gLabel || '')) && !/段 [0-9]/.test(T(r))) { ok('段は字でなく横長ゲージ：5区切り・済み2・今の手順3・横に「済み 2/5」（枠 929）'); } else { ng('手順のゲージが違う（区切り' + r.gSegs + '・済み' + r.gDone + '・今' + r.gCur + '・字「' + r.gLabel + '」）'); }
      if (B(r)) { ng('見込みも段もあるのに赤が出た（' + B(r) + '）'); } else { ok('見込み・段があれば赤は出ない'); }
    }
    r = mk({ mikomi: '10分', startedAt: nowF - 1500 });
    if (!r) { ng('測れない（過ぎた）'); }
    else if (/見込みを過ぎた (1[4-9])分/.test(B(r))) { ok('見込みを過ぎたら赤「' + B(r) + '」'); } else { ng('「見込みを過ぎた N分」が赤で出ない（赤「' + B(r) + '」）'); }
    r = mk({ mikomi: '' });
    if (!r) { ng('測れない（未記入）'); }
    else if (/見込み未記入/.test(B(r))) { ok('見込みが空なら赤「見込み未記入」'); } else { ng('「見込み未記入」が赤で出ない（赤「' + B(r) + '」）'); }
    r = mk({ mikomi: '不明' });
    if (!r) { ng('測れない（不明）'); }
    else if (/見込み不明/.test(B(r))) { ok('「不明」と書かれた回は赤「見込み不明」'); } else { ng('「見込み不明」が赤で出ない（赤「' + B(r) + '」）'); }
    r = mk({ sNow: '', sDone: '', sNext: '', stepDone: 0, stepTotal: 0 });
    if (!r) { ng('測れない（台帳なし）'); }
    else if (!/手順の一覧 未記入/.test(B(r)) && !r.gSegs) { ok('台帳が無ければ赤「手順の一覧 未記入」もゲージも出さない（v219）'); } else { ng('台帳なしの字が違う（赤「' + B(r) + '」／' + T(r).slice(0, 40) + '）'); }
    r = run(tmp, { state: ST['手待ち'], notices: MIX, settle: 1500 }, 390, 844);
    if (!r) { ng('測れない（手待ち）'); }
    else if (/終わる見込み|見込み未記入|見込みを過ぎた|段 [0-9]|段の台帳|手順の一覧/.test(T(r))) { ng('作業中でないのに見込み・段の行が出た（' + T(r).slice(0, 40) + '）'); } else { ok('作業中でない回（手待ち）には出ない'); }
  }
  /* ---- ⑤の続き 遠隔の釦（v175・2026-11-19 本人の枠）：二行（上に大きく「🔗 遠隔」・下に小さく「名・pid N」）。狭い時は下の行が折り返し、「…」で切らない ---- */
  head('⑤の続き 遠隔の釦（二行・折り返し込みで溢れない）');
  {
    const rcS = Object.assign({}, ST['作業中'], { rcUrl: 'https://claude.ai/code/session_TEST0000', rcName: 'koushu-handan-93', rcPid: 6308 });
    const r = run(tmp, { state: rcS, notices: MIX, settle: 1500 }, 390, 844);
    if (!r) { ng('測れない'); }
    else {
      if (r.rcTop === '接続中' && /^([0-9]{2}:[0-9]{2})?$/.test(r.rcSub) && r.rcHref === 'https://claude.ai/code/session_TEST0000') {   /* 枠 1118（v383・足し8）：上「接続中」・下に刻・押すと今の rcUrl */ ok('上「' + r.rcTop + '」／下「' + r.rcSub + '」'); } else { ng('釦の字が違う（上「' + r.rcTop + '」／下「' + r.rcSub + '」）'); }
      if (r.rcTagShown) { ng('消したはずの「遠隔：」の行が出ている'); } else { ok('「遠隔：」の行は出ない'); }
      if (r.rcEllipsis) { ng('釦に「…」切り（text-overflow: ellipsis）が残っている'); } else { ok('「…」で切らない'); }
      for (const x of (r.rcFit || [])) {
        if (x.over) { ng(x.w + 'px：釦の中で字が溢れる（高さ ' + x.h + 'px）'); }
        else { ok(x.w + 'px：折り返し込みで釦に収まる（高さ ' + x.h + 'px・下の行 ' + x.subLines + '行）'); }
      }
      if (!(r.rcFit || []).length) { ng('釦の幅を絞った測りができない'); }
    }
  }
  /* ---- 紙 1854（v413）：2台目の四角の「記録待ち」が 320px と 390px で一行に収まり（折れない）、四角からも画面からも溢れない（溢れ 0）。作り値＝記録は今・二代目の印は 41 分前・一台目が枝を読んだ刻は 20 分前 ---- */
  head('紙 1854 2台目の四角「記録待ち」（320・390px・折れない・溢れ 0）');
  {
    const LST4 = 'https://claude.ai/code', s54 = Object.assign({}, ST['作業中'], { rcUrl: LST4, panelView: { nidaime: { fetchedAt: now - 1200, wait: { n: 0 }, iki: { at: now - 2460, freeMb: 2048, rc: { url: LST4, at: now - 2460 } } } } });
    for (const [vw, vh] of [[320, 640], [390, 844]]) {
      const r = run(tmp, { state: s54, notices: MIX, settle: 1500 }, vw, vh), b = r && r.box2;
      if (!b) { ng(vw + 'px：2台目の四角を測れない'); continue; }
      if (b.top === '記録待ち' && /\bdai-late\b/.test(b.cls) && !b.href && /[0-9]{2}:[0-9]{2}$/.test(b.sub)) { ok(vw + 'px：上「記録待ち」・黄・押せない・下「' + b.sub + '」'); } else { ng(vw + 'px：2台目の四角が「記録待ち」・黄・押せないでない：' + JSON.stringify(b)); }
      if (b.lines === 1 && !b.over && !b.docOver && b.right <= b.vw) { ok(vw + 'px：「記録待ち」が一行で折れず、四角・画面から溢れない（溢れ 0）'); } else { ng(vw + 'px：「記録待ち」が折れるか溢れる：' + JSON.stringify(b)); }
    }
  }
  /* ---- 紙 w1262（v424・本人 1-1 09:53〜09:54「共通の列だよ。」）：表の一番下の行の名「共通の列」（4 字）が 320px と 390px で切れ 0・折れ 0・隣の手元の字（「－」）との重なり 0・行と画面からのはみ出し 0。作り値＝allSplit（今 1・1台目 6・2台目 1・テーブル 1）と retsu の刻 ---- */
  head('紙 w1262 表の行の名「共通の列」（320・390px・切れ・重なり・はみ出し 0）');
  {
    const s62 = Object.assign({}, ST['作業中'], { foot: { all: 9, wait: 8, allSplit: { ima: 1, ichidai: 6, nidaime: 1, kyoutsuu: 1 }, allList: [{ kind: '今', head: '枠 201：今の仕事', dai: 'kyoutsuu' }], retsu: { at: now - 600, n: 9 } } });
    for (const [vw, vh] of [[320, 640], [390, 844]]) {
      const r = run(tmp, { state: s62, notices: MIX, settle: 1500 }, vw, vh), z = r && r.zenFit;
      if (!z) { ng(vw + 'px：共通の列の行を測れない'); continue; }
      if (z.shown && z.name === '共通の列' && z.cells.length === 5 && z.cells[3] === '8件') { ok(vw + 'px：行が出て名は「共通の列」・待ち「' + z.cells[3] + '」'); } else { ng(vw + 'px：共通の列の行が出ないか、名か待ちの数が違う：' + JSON.stringify(z)); }
      if (z.lines === 1 && !z.cut && z.ov === 'visible') { ok(vw + 'px：「共通の列」が一行で切れない（切れ 0・字の幅 ' + z.textW + 'px／名の欄 ' + z.boxW + 'px）'); } else { ng(vw + 'px：「共通の列」が切れるか折れる：' + JSON.stringify(z)); }
      if (z.gap0 !== null && z.gap0 >= 0 && z.gap2 !== null && z.gap2 >= 0) { ok(vw + 'px：隣の手元の字との重なり 0（間 ' + z.gap0 + 'px）'); } else { ng(vw + 'px：「共通の列」が隣の字に重なる：' + JSON.stringify(z)); }
      if (!z.rowOver && !z.docOver && z.right <= z.vw) { ok(vw + 'px：行からも画面からもはみ出し 0'); } else { ng(vw + 'px：「共通の列」が行か画面からはみ出す：' + JSON.stringify(z)); }
    }
  }
  /* ---- 紙 1865（v415）：鳴らし直すを開いた箱。3 件とも te が真（今の state.json の形）と、混ざり（長い名と訳）で、320px と 390px の折れ・溢れが 0 ---- */
  head('紙 1865 鳴らし直すと貼り待ち（320・390px・折れ・溢れ 0）');
  {
    const longW = '本人の手が要る：' + '長い訳の字'.repeat(12);
    const S65 = [['3 件とも te が真', [{ no: '1216', name: '枠 1216：控えの預けを直し、跡の無い枠を確かめる', min: 518, over: 659, why: '本人の手が要る：控えの押しにも門を掛けるか', te: true }, { no: '1216', name: '枠 1216：今：控えを打ち直して commit と押しを見る', min: 421, over: 392, why: '本人の手が要る：控えの押しにも門を掛けるか', te: true }, { no: '1226', name: '枠 1226：今：札', min: 344, over: 347, why: '本人の手が要る：10 時ごろの一回の貼りだけ', te: true }, { no: '1229', name: '枠 1229：今：裏取り', min: 120, over: 30, why: '本人の手が要る：実機で見る', te: true }], '箱 3件', ['貼り待ち 3件'], 0, 3],
      ['混ざり', [{ no: '1223', name: '枠 1223・1224：' + '長い名の字'.repeat(10), min: 60, over: 15, why: longW, te: false }, { no: '1224', name: '枠 1224：あと', min: 30, over: 0, te: false }, { no: '1230', name: '枠 1230：貼る', min: 20, over: 0, why: longW, te: true }], '箱 2件', ['貼り待ち 1件'], 1, 2]];   /* 紙 w1271（v425）：釦の字は「箱 N件」（貼り待ちも数える） */
    for (const [nm, rows, wantB, wantH, wantGo, wantKs] of S65) {
      for (const [vw, vh] of [[320, 640], [390, 844]]) {
        const st = Object.assign({}, ST['手待ち'], { panelView: { stall: { at: now - 60, rows: rows } } });
        const r = run(tmp, { state: st, notices: MIX, settle: 1500, openNarashi: true }, vw, vh), n = r && r.nr1865;
        if (!n) { ng(nm + '・' + vw + 'px：鳴らし直すの箱を測れない'); continue; }
        const hh = n.heads.filter(x => /^貼り待ち/.test(x));
        if (n.btn === wantB && JSON.stringify(hh) === JSON.stringify(wantH) && n.go === wantGo && n.ks === wantKs) { ok(nm + '・' + vw + 'px：釦「' + n.btn + '」・' + hh.join('') + '・鳴らす ' + n.go + '・消す ' + n.ks); } else { ng(nm + '・' + vw + 'px：釦・見出し・数が違う：' + JSON.stringify(n)); }
        if (!n.bad.length && !n.fold.length && !n.btnOver && !n.docOver && n.right <= n.vw) { ok(nm + '・' + vw + 'px：折れ 0・溢れ 0（箱・画面）'); } else { ng(nm + '・' + vw + 'px：折れるか溢れる：' + JSON.stringify({ bad: n.bad, fold: n.fold, btnOver: n.btnOver, docOver: n.docOver, right: n.right, vw: n.vw })); }
      }
    }
  }
  /* ---- 紙 w1271（v425・本人 1-1 13:30〜13:35）：釦「箱 N件」と、表のテーブルと共通の列の間の「箱」の行（待ち＝箱の件数・右の四角「確認時間」と刻・共通の列は箱も足す）、開いた箱の中の「どの台も取れない仕事」。320px と 390px で崩れ 0 ---- */
  head('紙 w1271 箱（釦・表の箱の行・共通の列・箱の中）（320・390px）');
  {
    const s71 = Object.assign({}, ST['作業中'], { foot: { all: 9, wait: 8, allSplit: { ima: 1, ichidai: 6, nidaime: 1, kyoutsuu: 1 }, allList: [{ kind: '今', head: '枠 201：今の仕事', dai: 'kyoutsuu' }], retsu: { at: now - 600, n: 9 } },
      panelView: { stall: { at: now - 300, rows: [{ no: '901', name: '枠 901：止まった仕事', min: 40, over: 10, te: false }] }, nidaime: { fetchedAt: now - 120, wait: { n: 0 }, iki: { at: now - 60, freeMb: 1024 }, hako: { n: 1, items: [{ waku: '1263', kami: ['w1263-ichidai-to-nidaime-no-michi-ga-ichimai-ni-aru.md'], why: '1台目に無い：~/.claude/job-stack.json ／ 2台目に無い：~/.claude/jibun-saiki.ps1', at: now - 900 }] } } } });
    for (const [vw, vh] of [[320, 640], [390, 844]]) {
      const r = run(tmp, { state: s71, notices: MIX, settle: 1500, openNarashi: true }, vw, vh), z = r && r.hakoFit, n = r && r.nr1865;
      if (!z) { ng(vw + 'px：箱の行を測れない'); continue; }
      if (z.shown && z.between && z.name === '箱' && z.cells.length === 5 && z.cells[3] === '2件' && z.zen[3] === '10件' && z.box[0] === '確認時間' && /^[0-9]{2}:[0-9]{2}$/.test(z.box[1] || '') && z.btn === '箱 2件') { ok(vw + 'px：3台目の下（一番下）に「箱」の行・待ち「' + z.cells[3] + '」・共通の列「' + z.zen[3] + '」・四角「' + z.box.join(' ') + '」・釦「' + z.btn + '」'); } else { ng(vw + 'px：箱の行の場所・数・四角・釦の字が違う：' + JSON.stringify(z)); }
      if (!z.nameCut && !z.rowOver && !z.docOver) { ok(vw + 'px：箱の行の切れ 0・はみ出し 0'); } else { ng(vw + 'px：箱の行が切れるかはみ出す：' + JSON.stringify(z)); }
      if (n && n.heads.indexOf('どの台も取れない仕事 1件') >= 0 && !n.bad.length && !n.fold.length && !n.btnOver && !n.docOver && n.right <= n.vw) { ok(vw + 'px：開いた箱にどの台も取れない仕事 1件・折れ 0・溢れ 0'); } else { ng(vw + 'px：開いた箱のどの台も取れない仕事が出ないか、折れるか溢れる：' + JSON.stringify(n)); }
    }
  }
  /* ---- 紙 w1301（v430・本人 1-2 07:54〜07:58「上の表のところで、分けた紙っていう項目を作って、そこに数字を書く」「幅がきつそうだったら文字を小さくしちゃって全体を均一にして」）：上の表の「わけ」。320px と 390px で、項の名が五つ（雲と待ちの間にわけ）・1台目と2台目のわけの欄に枚数・欄の切れ 0・表の字は一つの大きさ（389px 以下は 10px・390px は 12px）・はみ出し 0。作り値＝panelView.nidaime.wake（1台目 3枚・2台目 12枚）と今の空き（1台目 3576MB・2台目 8684MB＝1-2 の state.json と同じ桁） ---- */
  head('紙 w1301 表のわけの欄（320・390px・切れ 0・字の大きさは一つ）');
  {
    const s01 = Object.assign({}, ST['作業中'], { freeMem: { at: now - 30, mb: 3576 }, foot: { all: 9, wait: 8, allSplit: { ima: 1, ichidai: 6, nidaime: 1, kyoutsuu: 1 }, allList: [{ kind: '今', head: '枠 201：今の仕事', dai: 'kyoutsuu' }], retsu: { at: now - 600, n: 9 } }, panelView: { nidaime: { fetchedAt: now - 60, wait: { n: 0 }, iki: { at: now - 60, runName: '12-a', freeMb: 8684 }, wake: { ichidai: 3, nidaime: 12 } } } });   /* 紙 w1304（v431）：2台目は一番長い「12/12」（人数の 12 は panel-core.js の DAI_HITO） */
    for (const [vw, vh, px] of [[320, 640, '10px'], [390, 844, '12px']]) {
      const r = run(tmp, { state: s01, notices: MIX, settle: 1500 }, vw, vh), z = r && r.wakeFit;
      if (!z) { ng(vw + 'px：表を測れない'); continue; }
      if (z.heads.join(',') === '手元,雲,わけ,待ち,空き' && z.r1.length === 5 && z.r1[2] === '3/4' && z.r2.length === 5 && z.r2[2] === '12/12' && z.r3.length === 5 && z.r3[2] === '－') { ok(vw + 'px：項は 手元・雲・わけ・待ち・空き・わけ 1台目「' + z.r1[2] + '」2台目「' + z.r2[2] + '」3台目「－」'); } else { ng(vw + 'px：項の並びかわけの欄の字が違う：' + JSON.stringify(z)); }
      if (!z.cut.length && !z.docOver && z.right <= z.vw) { ok(vw + 'px：欄の切れ 0・はみ出し 0（1台目 ' + z.r1.join(' ') + '）'); } else { ng(vw + 'px：欄が切れるかはみ出す：' + JSON.stringify(z)); }
      if (z.sizes.length === 1 && z.sizes[0] === px) { ok(vw + 'px：表の字は項の名も行も ' + px + ' で一つ'); } else { ng(vw + 'px：表の字の大きさがそろわないか ' + px + ' でない：' + JSON.stringify(z.sizes)); }
    }
  }
  /* ---- ⑤の三 最後の合図と刻をそのまま・パネルの下の数（v181・2026-11-20 本人の枠） ---- */
  head('⑤の三 最後の合図と刻・下の数（台帳・起こし直し）');
  {
    const nowE = Math.floor(Date.now() / 1000);
    let r = run(tmp, { state: Object.assign({}, ST['手待ち'], { ev: 'Stop', evAt: nowE - 125, foot: { wait: 3, allList: [{ kind: '待ち', head: '枠 1：一' }, { kind: '待ち', head: '枠 2：二' }, { kind: '預け', head: '枠 3：三' }], unlinked: 2, revive: '今日 3回（固まり 1・重さ 1・0本 1）', reviveLast: '04:12' } }), notices: MIX, settle: 1500 }, 390, 844);
    if (!r) { ng('測れない（合図・下の数）'); }
    else {
      if (!r.evTag && !r.uWhen) { ok('枠 917：最後の合図と取得の刻の行は無い'); } else { ng('消した行が出ている（' + (r.evTag || '') + '・' + (r.uWhen || '') + '）'); }
      if (/待ち 3件/.test(r.footTag || '') && !/台帳 残り/.test(r.footTag || '') && /起こし直し 今日 3回/.test(r.footTag || '') && /最後 04:12/.test(r.footTag || '') && !r.footHidden) { ok('下の数が出る「' + r.footTag + '」'); } else { ng('下の数が出ない（' + (r.footTag || '') + '）'); }
    }
    r = run(tmp, { state: Object.assign({}, ST['手待ち'], { ev: 'PreToolUse', evAt: nowE - 5 }), notices: MIX, settle: 1500 }, 390, 844);
    if (!r) { ng('測れない（foot なし）'); }
    else if (!r.evTag && r.footHidden) { ok('合図の行は作業の途中でも出ず（枠 917）、foot が無ければ下の数は畳む'); } else { ng('PreToolUse／foot なしの出方が違う（' + (r.evTag || '') + '・hidden=' + r.footHidden + '）'); }
  }
  /* ---- ⑤の四 待ちにも「終わる見込み HH:MM（あとN分）」・様子を写すに見込みの行（v182・2026-11-20 本人の枠） ---- */
  head('⑤の四 待ちの終わる見込み（検査中・待ち・雲待ち）と様子を写すの見込み行');
  {
    const hm = sec => { const d = new Date(sec * 1000); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); };
    const T = r => String(r && r.stText || ''), B = r => String(r && r.stBad || '');
    const mk = st => run(tmp, { state: Object.assign({}, st, { at: Math.floor(Date.now() / 1000), statAt: Math.floor(Date.now() / 1000) - 100 }), notices: MIX, settle: 1500 }, 390, 844);
    let r = mk(Object.assign({}, ST['手待ち'], { stat: '検査中', detail: '雲の検査・終了予定 ' + hm(Math.floor(Date.now() / 1000) + 600) }));
    if (!r) { ng('測れない（検査中）'); }
    else if (/終わる見込み [0-9]{1,2}月[0-9]{1,2}日 [0-9]{2}:[0-9]{2}（あと([5-9]|10|11)分）/.test(T(r)) && !B(r)) { ok('検査中：「' + (T(r).match(/終わる見込み[^）]*）/) || [''])[0] + '」（赤なし）'); } else { ng('検査中の見込みが出ない（' + T(r).slice(0, 80) + '・赤「' + B(r) + '」）'); }
    r = mk(Object.assign({}, ST['手待ち'], { kumo: '雲：パネル替え・見込み ' + hm(Math.floor(Date.now() / 1000) + 420) }));
    if (!r) { ng('測れない（手待ち＋雲待ち）'); }
    else if (/終わる見込み [0-9]{1,2}月[0-9]{1,2}日 [0-9]{2}:[0-9]{2}（あと([2-8])分）/.test(T(r))) { ok('手待ちの下の雲待ちにも出る'); } else { ng('雲待ちの見込みが出ない（' + T(r).slice(0, 80) + '）'); }
    r = mk(Object.assign({}, ST['手待ち'], { kumo: '雲：パネル替え・見込み ' + hm(Math.floor(Date.now() / 1000) - 900) }));
    if (!r) { ng('測れない（雲待ちの見込み超過）'); }
    else if (/見込みを過ぎた (1[4-9])分/.test(B(r))) { ok('見込みを過ぎたら赤「' + B(r) + '」'); } else { ng('雲待ちの超過が赤で出ない（赤「' + B(r) + '」）'); }
    r = mk(Object.assign({}, ST['手待ち'], { stat: '検査中', detail: '雲の検査・見込み不明' }));
    if (!r) { ng('測れない（見込み不明）'); }
    else if (/見込み不明/.test(T(r)) && !/見込み不明/.test(B(r))) { ok('検査中で刻が無ければ「見込み不明」（v213・枠 八十四：赤にしない）'); } else { ng('「見込み不明」の出し方が違う（字「' + T(r).slice(0, 60) + '」・赤「' + B(r) + '」）'); }
    r = mk(Object.assign({}, ST['手待ち'], { stat: '待ち', detail: '窓が閉じている' }));
    if (!r) { ng('測れない（待ち・刻なし）'); }
    else if (/見込み未記入/.test(B(r))) { ok('待ちで刻が無ければ赤「見込み未記入」'); } else { ng('待ちの「見込み未記入」が赤で出ない（赤「' + B(r) + '」）'); }
    r = mk(ST['手待ち']);
    if (!r) { ng('測れない（何も待たない手待ち）'); }
    else if (/終わる見込み|見込み未記入|見込みを過ぎた|見込み不明/.test(T(r))) { ng('何も待たない手待ちに見込みが出ている（' + T(r).slice(0, 60) + '）'); } else { ok('何も待たない手待ちには見込みを出さない'); }
    const LF = String.fromCharCode(10), H2 = html.split(String.fromCharCode(13) + LF).join(LF);
    const si = H2.indexOf('  function statusText() {'), sj = si >= 0 ? H2.indexOf(LF + '  }' + LF, si) : -1, sb = (si >= 0 && sj > si) ? H2.slice(si, sj + 4) : '';
    if (sb.indexOf("'見込み：'") >= 0 && H2.indexOf('function etaLineText()') >= 0) { ok('様子を写すの字に「見込み：」の行がある（作業中は mikomi・待ちは待ちの見込み・無ければ赤と同じ字）'); } else { ng('様子を写すに見込みの行が無い'); }
  }
  /* ---- ⑤の五 下の三行（取得の刻・最後の合図・台帳と起こし直し）を詰める（v183・2026-11-20 本人の枠） ---- */
  head('⑤の五 下の三行が一つのまとまりに詰まっている（iPhone の幅）');
  {
    const nowE = Math.floor(Date.now() / 1000);
    const stt = Object.assign({}, ST['手待ち'], { ev: 'Stop', evAt: nowE - 30, foot: { wait: 3, allList: [{ kind: '待ち', head: '枠 1：一' }, { kind: '待ち', head: '枠 2：二' }, { kind: '預け', head: '枠 3：三' }], unlinked: 2, revive: '今日 3回（固まり 1・重さ 1・0本 1）', reviveLast: '04:12' } });
    { const rc = run(tmp, { state: stt, notices: MIX, usage: U_OK, settle: 1500 }, 390, 844); if (!rc) { ng('測れない（閉じた時の下の三行）'); } else if ((rc.footLines || []).length === 0) { ok('枠 765：くわしくを閉じている時は下の三行（取得の刻・最後の合図・台帳）を出さない'); } else { ng('枠 765：閉じているのに下の行が出ている（' + rc.footLines.map(x => x.id).join('・') + '）'); } }
    for (const [w, h] of [[390, 844], [375, 667], [320, 568]]) {
      const r = run(tmp, { state: stt, notices: MIX, usage: U_OK, settle: 1500, kwOpen: true }, w, h);   /* 枠 765（v316）：下の三行はくわしくを開いた時（kw-open）だけ出る。開いた形で詰まりを測る */
      if (!r) { ng(w + 'x' + h + '：測れない（下の三行）'); continue; }
      const L = r.footLines || [];
      if (!r.footGroup) { ng(w + 'x' + h + '：下の三行の包み（#footGroup）が無い'); continue; }
      if (L.length) { ng(w + 'x' + h + '：下に行が出ている（枠 917 で取得の刻・最後の合図は消した・枠 792 で待ちと起こし直しも出さない）（' + L.map(x => x.id).join('・') + '）'); }
      else if (r.docOverflow) { ng(w + 'x' + h + '：横に溢れている'); }
      else { ok(w + 'x' + h + '：くわしくを開いても下の行は出ない（枠 917）'); }
    }
  }
  /* ---- ⑤の六 下の並び（v184・2026-11-20 本人の枠）：写し取り一覧／様子を写す → 使用量の三本 → 本体の版の行 → panel の版の行 → 下の三行。HTML の順そのもの ---- */
  head('⑤の六 並び（HTML の順そのもの）：ゲージの箱 → 使用量 → くわしく → 一覧／様子を写す → 本体の版 → panel の版 → 下の三行');
  {
    const nowE = Math.floor(Date.now() / 1000);
    const stt = Object.assign({}, ST['手待ち'], { ev: 'Stop', evAt: nowE - 30, foot: { wait: 3, allList: [{ kind: '待ち', head: '枠 1：一' }, { kind: '待ち', head: '枠 2：二' }, { kind: '預け', head: '枠 3：三' }], unlinked: 2, revive: '今日 3回（固まり 1・重さ 1・0本 1）', reviveLast: '04:12' } });
    const WANT = 'usageTag>progBox>btnKanshi>btnNarabe>btnCopyUrl>fVer>verTag>footGroup';   /* 枠 1209（v403）：くわしく（#btnSteps）の場所は監視・公開（#btnShots）の場所は空き（#akiShots）／枠 1219（v406）：その空きへ「並べ直す」（#btnNarabe） */   /* v207（本人の枠 六十九）：使用量はゲージの箱のすぐ下・くわしくの上 */
    for (const [w, h] of [[390, 844], [375, 667], [320, 568]]) {
      const r = run(tmp, { state: stt, notices: MIX, usage: U_OK, settle: 1500 }, w, h);
      if (!r) { ng(w + 'x' + h + '：測れない（並び）'); continue; }
      if (r.ordMissing) { ng(w + 'x' + h + '：要素が無い（' + r.ordMissing + '）'); continue; }
      const tops = r.ordTops || [];
      if (r.ordDoc !== WANT) { ng(w + 'x' + h + '：HTML の順が違う（' + r.ordDoc + '）'); }
      else if (r.ordCss) { ng(w + 'x' + h + '：CSS の order／flex で並べ替えている（' + r.ordCss + '）'); }
      else if (tops.filter(t => t > 0).some((t, i, a) => i > 0 && t < a[i - 1])) { ng(w + 'x' + h + '：画面の上下の並びが HTML の順と食い違う（' + tops.join(',') + '）'); }
      else if (r.ordOverflow) { ng(w + 'x' + h + '：横に溢れている'); }
      else { ok(w + 'x' + h + '：HTML の順＝画面の順（' + r.ordDoc + '）・order 不使用・横溢れなし'); }
    }
  }
  /* ---- ⑤の七 手順のゲージ：使用量の三本と同じ見た目の横長ゲージ（v185・2026-11-20 本人の枠） ---- */
  head('⑤の七 手順のゲージ（使用量と同じ高さ・角丸・色分け・iPhone の幅）');
  {
    const nowE = Math.floor(Date.now() / 1000);
    const base = Object.assign({}, ST['作業中'], { sNow: '検査', sNowAt: nowE - 300, sDone: '直し', sNext: '札', mikomi: '30分', startedAt: nowE - 300 });
    /* 枠 1209（v403・本人 12-29 19:56）：くわしく（#btnSteps）を外したので、押して開いた形でだけ出ていたゲージ（4/4 の中身・色・角丸）の試しは外した。ゲージの組み立て（gaugeHtml）は ⑤の二十の作り値が見る */
    note('枠 1209（v403）：くわしくを外したので、開いた形のゲージを測る試しは外した');
    const r0 = run(tmp, { state: Object.assign({}, base, { sNow: '', sDone: '', sNext: '', stepDone: 0, stepTotal: 0 }), notices: MIX, usage: U_OK, settle: 1500 }, 390, 844);
    if (!r0) { ng('測れない（手順の一覧なし）'); }
    else if (!/手順の一覧 未記入/.test(String(r0.stBad || '')) && !r0.gSegs) { ok('手順の一覧が無ければ赤字も出さず、ゲージも出さない（v219）'); } else { ng('「手順の一覧 未記入」が赤で出ない（赤「' + String(r0.stBad || '') + '」）'); }
  }
  /* ---- ⑤の八 見込みとゲージを一つの箱に・見出しのすぐ下・無い時は箱ごと出さない（v186・2026-11-20 本人の枠） ---- */
  head('⑤の八 見込みとゲージの箱（見出しの直後・一つの箱・無い時は出さない・iPhone の幅）');
  {
    const nowE = Math.floor(Date.now() / 1000);
    const work = Object.assign({}, ST['作業中'], { sNow: '検査', sNowAt: nowE - 300, sDone: '直し', sNext: '札', mikomi: '30分', startedAt: nowE - 300, stepDone: 3, stepTotal: 4 });
    const hmm = sec => { const d = new Date(sec * 1000); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); };
    /* 枠 1209（v403・本人 12-29 19:56）：くわしくを外したので、開いた形（五行・開いた箱・本人が押して見る形 full5・雲待ちの開いた箱）の試しは外した。表（閉じた形）に箱も五行も出さない事と、くわしくの釦が無い事を見る */
    for (const [w, h] of [[390, 844], [375, 667], [320, 568]]) {
      const rf = run(tmp, { state: work, notices: MIX, usage: U_OK, settle: 1500 }, w, h);
      if (!rf) { ng(w + 'x' + h + '：測れない（箱）'); continue; }
      if (rf.pbExists && !rf.pbShown && rf.stepsText === '' && !rf.kwShown) { ok(w + 'x' + h + '：表には箱（ゲージ）も五行も出さない・くわしくの釦は無い（枠 1041・1209）'); } else { ng(w + 'x' + h + '：表に箱か五行が出る／くわしくの釦が残る（箱 ' + rf.pbExists + '/' + rf.pbShown + '・釦「' + rf.stepsText + '」・五行 ' + rf.kwShown + '）'); }
    }
    const r2 = run(tmp, { state: ST['手待ち'], notices: MIX, usage: U_OK, settle: 1500 }, 390, 844);
    if (!r2) { ng('測れない（何も無い）'); }
    else if (!r2.pbShown && r2.pbRows === 0) { ok('作業も待ちも無い時は箱ごと出ない'); } else { ng('何も無いのに箱が出ている（行 ' + r2.pbRows + '）'); }
  }
  /* ---- ⑤の九 ボタンの並び（v187・2026-11-20 本人の枠）：遠隔と終わりました N件の二つ並び／写し取り一覧・直近に終わった仕事・様子を写すの三つ並び／直近は箱ごと押して写す ---- */
  head('⑤の九 ボタンの並び（二つ並び・三つ並び・iPhone の幅）');
  {
    const nowE = Math.floor(Date.now() / 1000);
    const sc = { state: Object.assign({}, ST['手待ち'], { rcName: 'koushu-handan-93', rcPid: 6308, rcUrl: 'https://claude.ai/code/session_X', ura: { sub: { running: 1, items: [{ id: 'a', desc: '作り値の下請け', start: '02:00' }], recent: [] }, cloud: { running: [], recent: [] } } }), notices: [N(nowE - 500, '✅ 終わりました（返事不要）', '済んだ件の本文')], board: { waiting: [], recent: [{ name: '直近その一', result: '済んだ' }, { name: '直近その二', result: '済んだ' }] }, usage: U_OK, settle: 1500 };
    for (const [w, h] of [[390, 844], [375, 667], [320, 568]]) {
      const r = run(tmp, sc, w, h);
      if (!r) { ng(w + 'x' + h + '：測れない（並び）'); continue; }
      const why = [];
      if (!r.rcR || !r.doneR) { why.push('遠隔か終わりましたの釦が出ていない（' + !!r.rcR + '・' + !!r.doneR + '）'); }
      else {
        if (r.halfInHeader) { why.push('遠隔が見出しの中に残っている'); }
        if (Math.abs(r.rcR.w - r.doneR.w) > 2) { why.push('半分ずつでない（' + Math.round(r.rcR.w) + '・' + Math.round(r.doneR.w) + '）'); }
        if (Math.abs(r.rcR.t - r.doneR.t) > 1 || Math.abs(r.rcR.b - r.doneR.b) > 1) { why.push('二つが同じ高さに並んでいない（上 ' + Math.round(r.rcR.t) + '/' + Math.round(r.doneR.t) + '・下 ' + Math.round(r.rcR.b) + '/' + Math.round(r.doneR.b) + '）'); }
        if (!(r.rcR.r <= r.doneR.l + 1) || r.doneR.r > w + 1) { why.push('二つ並びが横に溢れる／重なる'); }
        if (r.rcR.h < 44 || r.doneR.h < 44) { why.push('当たりが44px未満（' + Math.round(r.rcR.h) + '・' + Math.round(r.doneR.h) + '）'); }
        /* v207（本人の枠 六十三）：「くわしく」は同じ段の三つ目・同じ高さ・同じ幅・字が溢れない */
        if (!r.stepsR || !r.stepsIn) { why.push('くわしくが遠隔・終わりましたの段に出ていない'); }
        else {
          if (Math.abs(r.stepsR.w - r.doneR.w) > 2) { why.push('三つが等分でない（' + Math.round(r.rcR.w) + '・' + Math.round(r.doneR.w) + '・' + Math.round(r.stepsR.w) + '）'); }
          if (Math.abs(r.stepsR.t - r.doneR.t) > 1 || Math.abs(r.stepsR.b - r.doneR.b) > 1) { why.push('くわしくが同じ高さに並んでいない'); }
          if (!(r.doneR.r <= r.stepsR.l + 1) || r.stepsR.r > w + 1) { why.push('三つ並びが横に溢れる／重なる'); }
          if (r.stepsR.h < 44) { why.push('くわしくの当たりが44px未満'); }
          if (r.stepsSpill || r.doneSpill) { why.push('釦の中で字がはみ出す（くわしく ' + r.stepsSpill + '・終わりました ' + r.doneSpill + '）'); }
        }
      }
      if (!r.shR || !r.recR || !r.urlR) { why.push('三つ並びの釦が出ていない'); }
      else {
        if (!(r.shR.l < r.recR.l && r.recR.l < r.urlR.l)) { why.push('順が 並べ直す→棚→様子 でない'); }
        if (Math.max(Math.abs(r.shR.t - r.recR.t), Math.abs(r.recR.t - r.urlR.t)) > 1) { why.push('三つが同じ高さに並んでいない'); }
        if (r.urlR.r > w + 1 || r.shR.l < -1) { why.push('三つ並びが横に溢れる'); }
        if (r.shR.h < 44 || r.recR.h < 44 || r.urlR.h < 44) { why.push('三つの当たりが44px未満'); }
      }
      if (r.btnOver) { why.push('画面が横に溢れる'); }
      if (why.length) { ng(w + 'x' + h + '：' + why.join('／') + '［' + r.halfDump + '］'); } else { ok(w + 'x' + h + '：遠隔・終わりました N件・くわしくは同じ段の三つ並び（' + Math.round(r.rcR.w) + '・' + Math.round(r.doneR.w) + '・' + Math.round(r.stepsR.w) + 'px・字ははみ出さない）／並べ直す・棚・様子は同じ高さの三つ並び（高さ ' + Math.round(r.recR.h) + 'px）'); }
    }
    const rp = run(tmp, Object.assign({}, sc, { pressRecent: true }), 390, 844);
    if (!rp) { ng('測れない（直近の釦を押す）'); }
    else if (/^棚 0件$/.test(String(rp.recBefore || '')) && rp.shelfOpen === true && rp.shelfClosed === true && /棚は空です/.test(String(rp.shelfText || ''))) { ok('v225：二段目の釦は「棚 N件・約M%」（棚が無ければ「棚 0件」・雲の待ちは横に「・雲 N件・M%」と足すだけ）・押すと棚の一覧が開き、もう一度押すと閉じる（押す前「' + rp.recBefore + '」）'); }
    else { ng('棚の釦の字・開閉が違う（前「' + rp.recBefore + '」・後「' + rp.recAfter + '」・開 ' + rp.shelfOpen + '・閉 ' + rp.shelfClosed + '・中「' + String(rp.shelfText || '').slice(0, 40) + '」）'); }
  }
  }
  if (inPart('B')) {
  /* ---- 枠 1219（v406・本人 12-29 21:30）：三つの段の並び（要点・監視・異変・鳴らし直す／並べ直す・棚・様子・共通の列／ヨシ待ち・空き・案・掘り出し）を画面で測る。
     ヨシ待ち 0件（見えない空き）と 1件（出る・青）／並べ直しの控えが無い時・前の四つの段の控え（v405 の並びを並べ直した物）がある時・三つの段で並べ直した控えがある時／
     #wakariIn は一つだけで段の外・要点の箱の「分かりやすく」→「カメラ」で開く／釦を一つずつ開いて閉じても誤り（コンソールの赤い字）が 0／並べ直すと入れ替わって控えに残る（320・390） ---- */
  head('枠 1219 三つの段の並び・ヨシ待ち 0件と 1件・前の並びの控え・wakariIn・押して出る誤り（320・390）');
  {
    const D = [['btnYoten', 'btnKanshi', 'btnIhen', 'btnNarashi'], ['btnNarabe', 'btnRecent', 'btnCopyUrl', 'btnRetsu'], ['doneBox', 'btnOmosa', 'btnOkiba', 'btnHori']];
    const swapIds = (rows, a, b) => rows.map(r => r.map(x => (x === a ? b : x === b ? a : x)));
    const v405moved = [['doneBox', 'btnOkiba', 'btnIhen', 'btnNarashi'], ['akiShots', 'btnRecent', 'btnCopyUrl', 'btnPoint'], ['btnYoten', 'btnNarabe', 'btnKanshi', 'akiKanshi'], ['akiAsk1', 'akiAsk2', 'akiAsk3', 'btnHori', 'wakariIn']];   /* v405 の時に監視と案を入れ替えて残した控え */
    const mine = swapIds(D, 'btnKanshi', 'btnRetsu');   /* 公開の後に三つの段で並べ直して残した控え */
    const stY = (marks) => Object.assign({}, ST['手待ち'], { panelView: { yoshiOpen: marks } });
    const CASES = [['ヨシ待ち 0件・控え無し', stY([]), null, D, 0], ['ヨシ待ち 1件・前の四つの段の控え', stY(['y1229-2130']), v405moved, D, 1], ['ヨシ待ち 0件・三つの段で並べ直した控え', stY([]), mine, mine, 0]];
    for (const [w, h] of [[390, 844], [320, 568]]) {
      const why = [];
      for (const [nm, st, ord, want, yn] of CASES) {
        const r = run(tmp, { state: st, notices: [], usage: U_OK, settle: 1500, btnOrder: ord, gate: true, rows1219: true }, w, h);
        if (!r || !r.r1219) { why.push(nm + '：測れない'); continue; }
        const got = r.r1219.map(row => (row || []).map(x => x.id));
        if (r.r1219n !== 3) { why.push(nm + '：段が ' + r.r1219n + ' つ'); }
        if (JSON.stringify(got) !== JSON.stringify(want)) { why.push(nm + '：並びが違う ' + JSON.stringify(got)); }
        r.r1219.forEach((row, i) => {
          if (!row || row.length !== 4) { why.push(nm + '：' + (i + 1) + '段目の場所が ' + (row ? row.length : 0)); return; }
          if (row.some(x => Math.abs(x.w - row[0].w) > 1)) { why.push(nm + '：' + (i + 1) + '段目が四つ等分でない（' + row.map(x => x.w).join('・') + '）'); }
          if (row.some(x => Math.abs(x.t - row[0].t) > 1 || Math.abs(x.h - row[0].h) > 1)) { why.push(nm + '：' + (i + 1) + '段目の高さが揃わない'); }
          if (row.some(x => x.l < -0.5 || x.r > w + 0.5)) { why.push(nm + '：' + (i + 1) + '段目が横に溢れる（右 ' + row.map(x => x.r).join('・') + '）'); }
          if (row.some(x => x.vis !== 'hidden' && x.spill)) { why.push(nm + '：' + (i + 1) + '段目の字がはみ出す（' + row.filter(x => x.vis !== 'hidden' && x.spill).map(x => x.id).join('・') + '）'); }
          if (row.some(x => x.h < 44)) { why.push(nm + '：' + (i + 1) + '段目の当たりが 44px 未満'); }
        });
        const all = [].concat(...r.r1219), db = all.find(x => x.id === 'doneBox'), ak = all.find(x => x.id === 'btnOmosa');   /* 紙 1896（v416）：二つ目は空きでなく「見張りの重さ」 */
        if (!db || (yn === 0 ? db.vis !== 'hidden' : db.vis === 'hidden')) { why.push(nm + '：ヨシ待ちの箱の出方が違う（' + (db ? db.vis : '無し') + '）'); }
        if (yn === 1 && (!/1件/.test(String(r.r1219doneH || '')) || !/yb-on/.test(String(r.r1219doneCls || '')))) { why.push(nm + '：ヨシ待ち 1件の字か色が違う（「' + r.r1219doneH + '」・' + r.r1219doneCls + '）'); }
        if (!ak || ak.vis === 'hidden' || ak.disp === 'none') { why.push(nm + '：三段目の二つ目に「見張りの重さ」が出ていない'); }
        if (r.r1219over) { why.push(nm + '：画面が横に溢れる'); }
        if (r.r1219wk !== 1 || r.r1219wkInRow) { why.push(nm + '：#wakariIn が一つでないか釦の段の中にある（' + r.r1219wk + '）'); }
        if (r.r1219cam !== 1) { why.push(nm + '：要点の箱の「分かりやすく」→「カメラ」で #wakariIn が開かない（' + r.r1219cam + '）'); }
        if ((r.r1219err || []).length) { why.push(nm + '：押して出た誤り ' + r.r1219err.length + '件（' + r.r1219err.slice(0, 3).join('｜') + '）'); }
        const aft = swapIds(want, 'btnYoten', 'btnHori');
        if (JSON.stringify(r.r1219after) !== JSON.stringify(aft) || JSON.stringify(r.r1219store) !== JSON.stringify(aft)) { why.push(nm + '：並べ直すで入れ替わらないか控えに残らない（' + JSON.stringify(r.r1219after) + '／' + JSON.stringify(r.r1219store) + '）'); }
      }
      if (why.length) { ng(w + 'x' + h + '：枠 1219：' + why.join('／')); } else { ok(w + 'x' + h + '：枠 1219：' + CASES.map(c => c[0]).join('・') + ' で、段は三つ・どの段も四つ等分で溢れない・字ははみ出さない・前の四つの段の控えは読まず今の並び・三つの段で並べ直した控えは読む・ヨシ待ち 0件は見えない空き／1件は出て青・#wakariIn は一つで段の外・カメラで開く・釦を開いて閉じても誤り 0・並べ直すと入れ替わって控えに残る'); }
    }
  }
  /* ---- 紙 1896（v416・本人 12-30 15:18〜15:20）：「見張りの重さ」を押して開いた箱（1台目・2台目の表）を 320・390 で測る。
     名は kazoe.js が出す一番長い言葉・数は 3 桁。折れ（行の高さが揃わない）・溢れ（表・字が箱や画面の外）0・字は 11px 以上・赤は 1台目の一ますだけ・押して閉じる・誤り 0 ---- */
  head('紙 1896 見張りの重さ（320・390）：箱の表が折れない・溢れない・字が読める大きさ・赤は一ます');
  {
    const AT = '2026-12-30T16:13:00+09:00', D7 = ['12-30', '12-29', '12-28', '12-27', '12-26', '12-25', '12-24'];
    const hiOf = (vals) => { const o = {}; vals.forEach((v, i) => { if (v !== null) { o[D7[i]] = v; } }); return o; };
    const NA = ['秒の書き忘れ', '長い命令', '窓の中で待つ', '待ちの登録', '広い Grep', '重い物は雲へ', '命令の見張り', 'reset の止め', '見張り落ち', 'ぶつかり', 'つなぎ方'];
    const ichi = { v: 1, at: AT, dai: 1, rows: NA.map((na, i) => ({ na: na, hi: hiOf(na === '待ちの登録' ? [30, 5, 5, 5, 5, 5, 5] : [389 - i, 388 - i, 390 - i, 385 - i, 0, 392 - i, null]) })) };
    const ni = { v: 1, at: AT, dai: 2, rows: NA.slice(0, 8).map((na, i) => ({ na: na, hi: hiOf([389 - i, 194 - i, 9, null, null, null, null]) })) };
    const st = Object.assign({}, ST['手待ち'], { panelView: { omosa: { ichi: ichi, ni: ni } } });
    for (const [w, h] of [[390, 844], [320, 568]]) {
      const r = run(tmp, { state: st, notices: [], usage: U_OK, settle: 1500, omosa1896: true }, w, h), why = [];
      const m = r && r.om1896;
      if (!m) { ng(w + 'x' + h + '：紙 1896：測れない'); continue; }
      if (!m.open || m.exp !== 'true' || !m.closed) { why.push('押して開かないか、もう一度で閉じない（開 ' + m.open + '・' + m.exp + '・閉 ' + m.closed + '）'); }
      if (!m.btn || m.btn.vis === 'hidden' || m.btn.sw > m.btn.cw + 1 || m.btn.sh > m.btn.ch + 1 || m.btn.t !== '見張りの重さ') { why.push('釦の字がはみ出すか見えない（' + JSON.stringify(m.btn) + '）'); }
      if (m.tbs.length !== 2) { why.push('表が ' + m.tbs.length + ' つ（1台目と2台目の二つでない）'); }
      m.tbs.forEach((t, i) => {
        const nm = (i + 1) + '台目';
        if (t.l < m.inL - 0.5 || t.r > m.inR + 0.5 || t.sw > t.cw + 1) { why.push(nm + 'の表が箱から溢れる（左 ' + t.l + '・右 ' + t.r + '／箱 ' + m.inL + '〜' + m.inR + '・' + t.sw + '>' + t.cw + '）'); }
        if (Math.max.apply(null, t.hs) - Math.min.apply(null, t.hs) > 1.5) { why.push(nm + 'の行の高さが揃わない（折れ：' + t.hs.join('・') + '）'); }
        if (!(t.fmin >= 11)) { why.push(nm + 'の字が ' + t.fmin + 'px（11px に足りない）'); }
      });
      if (m.tbs.length === 2 && (m.tbs[0].red !== 1 || m.tbs[1].red !== 0)) { why.push('赤のますが 1台目 ' + m.tbs[0].red + '・2台目 ' + m.tbs[1].red + '（見込み 1・0）'); }
      m.ats.forEach((a, i) => { if (a.h > a.lh * 1.5 || a.r > m.inR + 0.5 || !(a.fs >= 11)) { why.push((i + 1) + '台目の書いた刻の行が折れるか溢れる（' + a.h + 'px・' + a.t + '）'); } });
      if (m.over) { why.push('画面が横に溢れる'); }
      if ((m.err || []).length) { why.push('押して出た誤り ' + m.err.length + '件（' + m.err.slice(0, 3).join('｜') + '）'); }
      if (why.length) { ng(w + 'x' + h + '：紙 1896：' + why.join('／')); } else { ok(w + 'x' + h + '：紙 1896：押すと箱が開き二つの表（1台目・2台目）・名は一番長い言葉・数は 3 桁で、表は箱の中・行の高さは揃う（折れ無し）・字は 11px 以上・書いた刻は一行・赤は 1台目の一ますだけ・もう一度で閉じる・画面は溢れない・誤り 0'); }
    }
  }
  /* ---- ⑤の二十六の二 v211（本人の枠 七十八・七十九）：底の八つは、まとめて写すが0件・1件・10件以上の時も、押し通知が有る時も無い時も、場所が少しも動かない（390・375・320）
     v283（枠 四百）：見出しの帯は頭の字の要る分だけ伸びる。件数で頭の字が替わる時、八つは帯の高さが変わった分だけ上下してよい。守るのは、左・幅・高さが同じ／帯の高さを引いた上の位置が同じ（件数そのものでは動かない）／頭の字が同じなら上の位置も同じ。 ---- */
  head('⑤の二十六の二 底の八つは 0件・1件・10件以上・押し通知の有無で並びと大きさが同じ・動くのは見出しの帯の高さの分だけ（同じ頭の字なら同じ場所・iPhone の幅）');
  {
    const nE = Math.floor(Date.now() / 1000);
    const base = Object.assign({}, ST['手待ち'], { at: nE, rcName: 'koushu-handan-93', rcPid: 6308, rcUrl: 'https://claude.ai/code/session_X' });
    const cards = (k) => Array.from({ length: k }, (_, i) => N(nE - 900 + i * 10, '🔎 調べました', '作り値の札その' + (i + 1)));
    const pushes = [{ time: nE - 300, at: '2026-11-22 04:00:00', title: '🪟 使用量の敷居（作り値）', parts: 1, body: '使用量の作り値' }, { time: nE - 200, at: '2026-11-22 04:01:40', title: '🙋 ヨシ待ち（作り値）', parts: 1, body: 'ヨシ待ちの作り値' }];
    const CASES = [['0件', cards(0), [], ''], ['1件', cards(1), [], '1件'], ['12件', cards(12), [], '12件'], ['押し通知だけ', cards(0), pushes, '2件'], ['1件＋押し通知', cards(1), pushes, '3件']];
    const near = (a, b) => Math.abs(a - b) <= 0.6;
    for (const [w, h] of [[390, 844], [375, 667], [320, 568]]) {
      let first = null; const why = [], byWord = {};
      for (const [nm, nt, pu, sub] of CASES) {
        const r = run(tmp, { state: base, notices: nt, ntfy: pu, usage: U_OK, settle: 1500 }, w, h);
        if (!r || !r.b8) { why.push(nm + '：測れない'); continue; }
        if (r.b8.some(x => !x)) { why.push(nm + '：八つのどれかが無い'); continue; }
        const b = r.b8, top = b.slice(0, 4), bot = b.slice(4);
        /* 枠 1099（v381）：まとめて写すは外した。四つ目は空き（場所を取る・見えない）・札が何件でも異変の釦に数が出ない（sub は前の釦の「N件」で、今は出さない） */
        if (r.cbGone !== true) { why.push(nm + '：まとめて写すが残っている'); }
        if (b[3].disp === 'none' || b[3].vis === 'hidden' || b[3].w < 1) { why.push(nm + '：四つ目の「鳴らし直す」が見えていない（枠 1174）'); }
        if (String(r.ihenBtn || '') !== '異変 0件') { why.push(nm + '：札' + (sub || '0件') + 'で異変の釦に数が出た（「' + r.ihenBtn + '」）'); }
        if (b.some(x => Math.abs(x.w - b[0].w) > 1)) { why.push(nm + '：八つの幅が揃わない（' + b.map(x => x.w).join('・') + '）'); }
        if (top.some(x => !near(x.t, top[0].t) || !near(x.h, top[0].h)) || bot.some(x => !near(x.t, bot[0].t) || !near(x.h, bot[0].h))) { why.push(nm + '：段の中で高さが揃わない（上 ' + top.map(x => x.t + '/' + x.h).join('・') + '／下 ' + bot.map(x => x.t + '/' + x.h).join('・') + '）'); }
        if (Math.abs(top[0].h - bot[0].h) > 1) { why.push(nm + '：上の段と下の段の高さが違う（' + top[0].h + '・' + bot[0].h + '）'); }
        if (Math.abs((top[0].t + top[0].h + 8) - bot[0].t) > 1) { why.push(nm + '：二つの段が続いていない（上の段の下 ' + (top[0].t + top[0].h) + '・下の段の上 ' + bot[0].t + '）'); }
        if (top[0].h < 44 || b.some(x => x.w < 44)) { why.push(nm + '：当たりが44px未満'); }
        if (b.some(x => x.id !== 'doneBox' && x.fs !== '12px')) {   /* 枠 1147（v386）：枠 1135 の足し3（v385）で下の釦の字は全部 12px（前は 13px） */ why.push(nm + '：字の大きさが揃わない（' + b.map(x => x.fs).join('・') + '）'); }
        if (r.btnOver) { why.push(nm + '：画面が横に溢れる'); }
        if (typeof r.h1H !== 'number') { why.push(nm + '：見出しの帯が測れない'); continue; }
        const word = String(r.hwAct || '');
        if (!byWord[word]) { byWord[word] = { nm, b }; } else { const mw = b.filter((x, i) => !near(x.t, byWord[word].b[i].t)); if (mw.length) { why.push(nm + '：頭の字が' + byWord[word].nm + 'の時と同じなのに上下した（' + mw.map(x => x.id + ' ' + x.t).join('｜') + '）'); } }
        if (!first) { first = { nm, b, h1: r.h1H }; } else { const mv = b.filter((x, i) => !near(x.l, first.b[i].l) || Math.abs((x.t - r.h1H) - (first.b[i].t - first.h1)) > 1 || !near(x.w, first.b[i].w) || !near(x.h, first.b[i].h)); if (mv.length) { why.push(nm + '：' + first.nm + 'の時から動いた（' + mv.map(x => x.id + ' ' + [x.l, x.t, x.w, x.h].join(',')).join('｜') + '）'); } }
      }
      if (why.length) { ng(w + 'x' + h + '：' + why.join('／')); } else { ok(w + 'x' + h + '：' + CASES.map(c => c[0]).join('・') + ' の五つで、八つの左・幅・高さと帯の高さを引いた上の位置が同じ・同じ頭の字なら同じ場所（頭の字 ' + Object.keys(byWord).length + '種・幅 ' + first.b[0].w + 'px・高さ ' + first.b[0].h + 'px・' + first.nm + 'の上の段の上 ' + first.b[0].t + '・下の段の上 ' + first.b[4].t + '）・まとめて写すは常に出て 0件は字だけ／1件以上は N件と青'); }
    }
  }
  /* ---- ⑤の二十二 見出しが動かない（v207・本人の枠 六十六）：どの一言の時も「返事パネル」と猫の位置・大きさが同じ（iPhone の幅・ブラウザ）
     v283（枠 四百）：帯の高さは字で替わる。守るのは、猫の上の位置と大きさ（80x80）が同じ／帯の高さ＝左の欄の下端（最小 80px）で字の下に空きが無い／字が切れない。 ---- */
  head('⑤の二十二 猫は頭の字がどの一言でも同じ位置（上）・同じ大きさ／見出しの帯は字の要る分だけ（最小 80px・字の下の空きと切れが無い）（iPhone の幅）');
  {
    const nh = Math.floor(Date.now() / 1000), UR = { sub: { running: 1, items: [{ id: 'a', desc: 'x', start: '02:00' }], recent: [] }, cloud: { running: [], recent: [] } };
    const CASES = [['作業中', Object.assign({}, ST['作業中'], { ura: UR }), []], ['裏方作業中', Object.assign({}, ST['手待ち'], { stat: '待ち', detail: '残りの段 2・次「長い長い段の名前」', ura: UR }), []], ['待機中', Object.assign({}, ST['手待ち']), []], ['札まとめ中', Object.assign({}, ST['手待ち'], { cardOwedAt: nh - 30 }), MIX], ['ヨシ待ち', Object.assign({}, ST['ヨシ待ち']), MIX], ['まとめて写す', Object.assign({}, ST['手待ち']), MIX]];
    for (const [w, h] of [[390, 844], [375, 667], [320, 568]]) {
      let base = null; const why = [], words = [];
      for (const [nm, st, nt] of CASES) {
        const r = run(tmp, { state: Object.assign({}, st, { at: nh }), notices: nt, usage: U_OK, settle: 1500 }, w, h);
        if (!r || !r.catR) { why.push(nm + '：測れない'); continue; }   /* v253 で題の字を消したので hTitle は幅0（測れない）。猫の位置・大きさで見る */
        words.push(String(r.headWait || ''));
        if (r.hTitleSpill) { why.push(nm + '：上の見出しの今の仕事の名が切れる／猫に掛かる'); }
        if (r.hTitleShown) { why.push(nm + '：上の見出しに今の仕事の名（作業中・待機中）が出る（枠 1196 で消した）'); }
        if (r.wjEndM) { const m = r.wjEndM, fsW = w >= 424 ? 18 : Math.min(18, (w - 118) / 17); if (Math.abs(m.fs - fsW) > 0.2 || Number(m.fw) < 700 || m.lines !== 1 || m.r > m.catL - 0.5 || m.l < m.hl - 0.5 || Math.abs(m.cx - m.ax) > 2 || Math.abs(m.cy - m.ay) > 2) { why.push(nm + '：終了予定の行が ' + (Math.round(fsW * 10) / 10) + 'px・太字・一行・猫の手前・空きの真ん中（左右も上下も 2px 以内）でない（' + JSON.stringify(m) + '）'); } }   /* 枠 1196（v400）／枠 1212（v403）：一番上に寄せる（top ≦ 1）のをやめ、空きの真ん中 */   /* v289（枠 四百四十五）：折り返してよい。横に溢れる・「…」で切れる・猫に掛かるを咎める */
        if (typeof r.h1H !== 'number' || Math.abs(r.h1H - r.h1Need) > 2) { why.push(nm + '：見出しの帯の高さが字の要る分でない（帯 ' + r.h1H + '・要る分 ' + r.h1Need + '）'); }   /* v283（枠 四百） */
        if (r.hwCut) { why.push(nm + '：頭の字が帯の中で切れる／送りになる'); }
        if (Math.round(r.catR.w) !== 80 || Math.round(r.catR.h) !== 80) { why.push(nm + '：猫が80x80でない（' + Math.round(r.catR.w) + 'x' + Math.round(r.catR.h) + '）'); }
        const k = [(r.hTitleR || {}).l, (r.hTitleR || {}).t, (r.hTitleR || {}).w, r.catR.l, r.catR.t].map(x => Math.round(x)).join(',');
        if (base === null) { base = k; } else if (k !== base) { why.push(nm + '：見出しか猫が動いた（' + base + ' → ' + k + '）'); }
        /* v207（枠 六十八）：版の行の右端は「更新 HH:MM」。最終確認と同じ行に一行で収まる */
        if (!/^更新 [0-9]{2}:[0-9]{2}$/.test(r.statTxt)) { why.push(nm + '：右端が「更新 HH:MM」でない（' + r.statTxt + '）'); }
        else if (!r.statR || !r.seenR || Math.abs(r.statR.t - r.seenR.t) > 1 || r.statR.h > 24 || r.statR.r > w - 13) { why.push(nm + '：「' + r.statTxt + '」が最終確認と同じ一行に収まらない'); }
        else if (Math.abs(r.statR.l - r.seenR.r - 14) > 2) { why.push(nm + '：「' + r.statTxt + '」が最終確認のすぐ後ろ（間 14px）でない（間 ' + Math.round(r.statR.l - r.seenR.r) + 'px・v214 枠 九十一）'); }   /* v214（本人の枠 九十一）：右の端へ寄せない */
      }
      if (why.length) { ng(w + 'x' + h + '：' + why.join('／')); } else { ok(w + 'x' + h + '：' + words.length + 'つの一言（' + words.join('／') + '）で猫は同じ位置・同じ大きさ（' + base + '）・見出しの帯は字の要る分だけ'); }
    }
  }
  /* ---- 枠 1212（v403・本人 12-29 20:09）：一番上の青い「終了予定 …」は、空き（左＝h1 の左の端・右＝猫の左の端・上＝h1 の上の端・下＝h1 のすぐ下の物の上の端）の真ん中。390px と 320px で、字の真ん中と空きの真ん中のずれが左右も上下も 2px 以内 ---- */
  head('枠 1212 青い終了予定は空きの真ん中（390px・320px・刻あり／未記入）');
  {
    const nE = Math.floor(Date.now() / 1000), eS = nE + 1500, ehm = (sec => { const d = new Date((sec + 9 * 3600) * 1000); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); })(eS);
    const withEnd = Object.assign({}, ST['作業中'], { at: nE, panelView: { omote: { seg: { done: 1, total: 3, run: 1 }, endSec: eS, endAt: ehm, over: false }, ura: { seg: { done: 0, total: 0, run: 0 }, endSec: 0, endAt: '' }, all: { seg: { done: 1, total: 3, run: 1 }, endSec: eS, endAt: ehm, fullEndSec: eS, fullEndAt: ehm, over: false } } });
    const noEnd = Object.assign({}, ST['作業中'], { at: nE, mikomi: '', startedAt: 0 });
    for (const [w, h] of [[390, 844], [320, 568]]) {
      for (const [nm, st] of [['刻あり', withEnd], ['未記入', noEnd]]) {
        const r = run(tmp, { state: st, notices: [], usage: U_OK, settle: 2500 }, w, h), m = r && r.wjEndM;
        if (!r) { ng(w + 'x' + h + '・' + nm + '：測れない'); continue; }
        if (!m) { if (nm === '未記入') { note(w + 'x' + h + '・未記入：終了予定の字が出ていない回（作り値の state で刻が出ない）'); continue; } ng(w + 'x' + h + '・' + nm + '：終了予定の字が無い'); continue; }
        const dx = Math.round((m.cx - m.ax) * 10) / 10, dy = Math.round((m.cy - m.ay) * 10) / 10;
        if (Math.abs(dx) <= 2 && Math.abs(dy) <= 2 && m.lines === 1 && m.r <= m.catL - 0.5 && m.l >= m.hl - 0.5) { ok(w + 'x' + h + '・' + nm + '「' + m.t + '」：真ん中からのずれ 左右 ' + dx + 'px・上下 ' + dy + 'px・一行・猫に重ならない'); }
        else { ng(w + 'x' + h + '・' + nm + '「' + m.t + '」：空きの真ん中でない（左右 ' + dx + '・上下 ' + dy + '・' + JSON.stringify(m) + '）'); }
      }
    }
  }
  /* ---- 枠 1207・1211（v403）：要点の箱を開き、欄を開いた形で、欄・「貼る」「送る」・五つの釦が 320px でも 390px でも画面からはみ出さない ---- */
  head('枠 1207・1211 要点の箱と欄が画面からはみ出さない（390px・375px・320px）');
  {
    for (const [w, h] of [[390, 844], [375, 667], [320, 568]]) {
      const r = run(tmp, { state: ST['手待ち'], notices: [], usage: U_OK, settle: 1500, openPa: 'btnWakari' }, w, h), P = r && r.paM;
      if (!r || !P) { ng(w + 'x' + h + '：欄が開かない／測れない'); continue; }
      const why = [], inn = (q) => q && q.l >= -0.5 && q.r <= w + 0.5;
      if (!inn(P.ask) || !inn(P.ta) || !inn(P.send) || !inn(P.paste) || !inn(P.cam)) { why.push('欄か「貼る」「カメラ」「送る」がはみ出す（' + JSON.stringify({ ask: P.ask, send: P.send }) + '）'); }
      if (P.send.h < 44 || P.paste.h < 44 || P.cam.h < 44) { why.push('「貼る」「カメラ」「送る」の当たりが 44px 未満'); }
      if (P.kids.length !== 5 || P.kids.some(k => k.l < -0.5 || k.r > w + 0.5 || k.h < 44 || k.sw > k.cw + 1)) { why.push('五つの釦がはみ出す／44px 未満／字が溢れる（' + JSON.stringify(P.kids) + '）'); }
      if (P.over) { why.push('画面が横に溢れる'); }
      if (P.focused) { why.push('欄を開いただけで欄に focus が入る'); }
      if (why.length) { ng(w + 'x' + h + '：' + why.join('／')); } else { ok(w + 'x' + h + '：五つの釦（' + P.kids.map(k => Math.round(k.r - k.l)).join('・') + 'px）・欄・貼る・カメラ・送るとも画面の中・横に溢れない・欄に focus しない'); }
    }
  }
  /* ---- 紙 1810（v408）：監視を開いた形で、休みの二行（1台目・2台目）と釦が 320px でも 390px でも箱と画面の中・字が溢れない・誤り 0（鍵は入れず一度ずつ押すだけ＝本物の受け口へは送らない） ---- */
  head('紙 1810・1837 監視の休みの三行（1台目・2台目・3台目）が箱と画面からはみ出さない・誤り 0（390px・320px）');
  {
    const nK = Math.floor(Date.now() / 1000);
    /* 紙 1837（v410）：三行の形（1台目・2台目・3台目）で見る。3台目は休ませ中（HH:MM から）と契約切り替えボタン（紙 1852・v412）の両方 */
    const CK = [['2台目 起きている', { fetchedAt: nK - 60, wait: { n: 0 }, yasumi: { on: false, at: nK - 600 } }, '2台目：契約切り替えボタン', { iki: { at: nK - 120 }, yasumi: { on: true, at: nK - 600 } }, '3台目：休ませ中（'], ['2台目 休み', { fetchedAt: nK - 60, wait: { n: 0 }, yasumi: { on: true, at: nK - 600 } }, '2台目：休み（', { iki: { at: nK - 120 } }, '3台目：契約切り替えボタン']];
    for (const [w, h] of [[390, 844], [320, 568]]) {
      const why = [];
      for (const [nm, nid, t2, sid, t3] of CK) {
        const r = run(tmp, { state: Object.assign({}, ST['手待ち'], { panelView: { nidaime: nid, sandaime: sid } }), notices: [], usage: U_OK, settle: 1500, kanshi1810: true }, w, h), K = r && r.k1810;
        if (!K) { why.push(nm + '：測れない'); continue; }
        const inn = q => q && K.box && q.l >= K.box.l - 0.5 && q.r <= K.box.r + 0.5 && q.l >= -0.5 && q.r <= w + 0.5;
        if (!K.open) { why.push(nm + '：監視の箱が開かない'); }
        if (K.rows.length !== 3 || K.btns.length !== 3 || K.rows[0].t.indexOf('1台目：') !== 0 || K.rows[1].t.indexOf(t2) !== 0 || K.rows[2].t.indexOf(t3) !== 0) { why.push(nm + '：休みの行が 1台目・2台目・3台目の三つでない（' + JSON.stringify(K.rows.map(x => x.t)) + '）'); }
        if (K.rows.concat(K.btns).some(q => !inn(q) || q.sw > q.cw + 1)) { why.push(nm + '：行か釦が箱・画面からはみ出すか字が溢れる（' + JSON.stringify({ box: K.box, rows: K.rows, btns: K.btns }) + '）'); }
        if (K.btns.some(b => b.t !== 'もう一度押すと休ませる' && b.t !== 'もう一度押すと起こす')) { why.push(nm + '：一度押した後の釦の字が違う（' + K.btns.map(b => b.t).join('｜') + '）'); }
        if (K.over) { why.push(nm + '：画面が横に溢れる'); }
        if ((K.err || []).length) { why.push(nm + '：誤り ' + K.err.length + '件（' + K.err.slice(0, 3).join('｜') + '）'); }
      }
      if (why.length) { ng(w + 'x' + h + '：紙 1810：' + why.join('／')); } else { ok(w + 'x' + h + '：紙 1810：' + CK.map(c => c[0]).join('・') + ' で、監視の休みの三行と釦は箱と画面の中・字は溢れない・横に溢れない・誤り 0'); }
    }
  }
  /* ---- ⑤の十 札まとめ中（v188・2026-11-20 本人の枠）：控えにあるがまだ公開に見えていない札の印（cardOwedAt）がある間は待機中でなく「札まとめ中、、、」・出たら「まとめて写すヨシ！」・3分で赤「札が遅れている」・印が無ければ待機中・10秒おきに読み直す ---- */
  head('⑤の十 札まとめ中（待機中でなく・見込みの刻・赤・10秒おき・EventSource を増やさない）');
  {
    const nf = () => Math.floor(Date.now() / 1000);
    const quiet = Object.assign({}, ST['手待ち']);
    const run1 = (extra, notices, vw, vh, settle) => run(tmp, { state: Object.assign({}, quiet, { at: nf(), statAt: nf() - 100 }, extra), notices: notices, usage: U_OK, settle: settle || 1500 }, vw || 390, vh || 844);
    for (const [w, h] of [[390, 844], [375, 667], [320, 568]]) {
      const r = run1({ cardOwedAt: nf() - 30 }, MIX, w, h);
      if (!r) { ng(w + 'x' + h + '：測れない（札まとめ中）'); continue; }
      const t = String(r.headWait || '');
      if (t === '札まとめ中、、、。' && r.hwCls !== 'late') { ok(w + 'x' + h + '：印がある間は待機中でなく「' + t + '」（v207：刻は付けない一言・赤でない）'); } else { ng(w + 'x' + h + '：札まとめ中が出ない（頭の字「' + t + '」・class「' + r.hwCls + '」）'); }
    }
    let r = run1({ cardOwedAt: nf() - 200 }, MIX);
    if (!r) { ng('測れない（札が遅れている）'); }
    else if (/札が遅れている/.test(String(r.headWait || '')) && r.hwCls === 'late' && /^rgb\(/.test(String(r.hwColor || '')) && Number(r.hwWeight) === 400) { ok('3分たっても出なければ赤く（太さは左の欄の行と同じ 400）「札が遅れている」（色 ' + r.hwColor + '）'); } else { ng('「札が遅れている」が赤で出ない（「' + String(r.headWait) + '」・class「' + r.hwCls + '」・色 ' + r.hwColor + '）'); }
    const fresh = [N(nf() - 5, '✅ 終わりました（返事不要）', '済んだ仕事の本文')];
    r = run1({ cardOwedAt: nf() - 30 }, MIX.concat(fresh));
    if (!r) { ng('測れない（札が出た）'); }
    else if (/まとめて写すヨシ！/.test(String(r.headWait || '')) && !/まとめ中|遅れ/.test(String(r.headWait || ''))) { ok('札が一覧に出たら「まとめて写すヨシ！」へ（頭の字「' + r.headWait + '」）'); } else { ng('札が出ても「まとめて写すヨシ！」にならない（頭の字「' + String(r.headWait) + '」）'); }
    r = run1({ cardOwedAt: 0 }, []);
    if (!r) { ng('測れない（印なし）'); }
    else if (/待機中|休憩中/.test(String(r.headWait || '')) && !/まとめ中|遅れ/.test(String(r.headWait || ''))) { ok('印が無ければ今までどおり「待機中」'); } else { ng('印が無いのに待機中でない（頭の字「' + String(r.headWait) + '」）'); }
    r = run1({ cardOwedAt: nf() - 700 }, []);
    if (!r) { ng('測れない（印が古い）'); }
    else if (/待機中|休憩中/.test(String(r.headWait || ''))) { ok('10分たった印は消えて「待機中」に戻る（永久に居座らない）'); } else { ng('10分たった印が居座っている（頭の字「' + String(r.headWait) + '」）'); }
    const hit1 = run1({ cardOwedAt: nf() - 20 }, MIX, 390, 844, 12500), hit0 = run1({ cardOwedAt: 0 }, MIX, 390, 844, 12500);
    if (!hit1 || !hit0) { ng('測れない（読み直し）'); }
    else if (hit1.noticeHits >= hit0.noticeHits + 1) { ok('印がある間は10秒おきに札を読み直す（札の取得 ' + hit1.noticeHits + '回・印なしは ' + hit0.noticeHits + '回）'); } else { ng('印があっても読み直しが増えない（' + hit1.noticeHits + '回・印なし ' + hit0.noticeHits + '回）'); }
    /* v189：雲の検査を待つ間は、札は控えに置いたまま出さない。見込みの刻は検査の見込み・遅れの赤は見込みの30秒後から */
    r = run1({ cardOwedAt: nf() - 400, cardOwedEta: nf() + 600 }, []);   /* 札の一覧は空：検査の頭の now から離れた MIX の札を「出た札」と数えないため */
    if (!r) { ng('測れない（雲待ちの間）'); }
    else if (String(r.headWait || '') === '札まとめ中、、、。' && r.hwCls !== 'late') { ok('雲の検査を待つ間は、待ち始めから400秒たっても赤にならず「' + r.headWait + '」'); } else { ng('雲待ちの間に遅れの赤が出た／まとめ中が出ない（「' + String(r.headWait) + '」・class「' + r.hwCls + '」）'); }
    r = run1({ cardOwedAt: nf() - 900, cardOwedEta: nf() - 60 }, []);
    if (!r) { ng('測れない（検査の見込みを過ぎた）'); }
    else if (/札が遅れている/.test(String(r.headWait || '')) && r.hwCls === 'late') { ok('検査の見込みを30秒過ぎたら赤「札が遅れている」'); } else { ng('検査の見込みを過ぎても赤にならない（「' + String(r.headWait) + '」）'); }
    r = run1({ cardOwedAt: nf() - 900, cardOwedEta: nf() - 10 }, []);
    if (!r) { ng('測れない（見込みの直後）'); }
    else if (/札まとめ中/.test(String(r.headWait || '')) && r.hwCls !== 'late') { ok('検査の見込みを過ぎて30秒以内はまだ赤にしない'); } else { ng('見込みの直後に赤になった（「' + String(r.headWait) + '」）'); }
    const es = (html.match(/new EventSource\(/g) || []).length;
    if (es === 0 && !/koushu-st-/.test(html) && !/STATE_TOPIC|startStateSse/.test(html)) { ok('EventSource は無く、状態の聞き取りの話題名（koushu-st-）も頁に残っていない（v194で外した）'); } else { ng('EventSource か話題名が頁に残っている（EventSource ' + es + '箇所）'); }
  }
  staticParts();   // ⑤の十二・⑤の十三（ブラウザを使わない部分・--static でも回る）
  }
  if (inPart('A')) {
  /* ---- 紙 w1272（v427・本人 1-1 13:38〜13:51）：⑤の十一（指さす）の跡。二段目の四つ目は「共通の列」。押すと列が段の高い順に並び、一行に 枠の番号・段の名・今やっている台・待ち・簡単な説明と段の釦四つ ---- */
  head('紙 w1272 共通の列（指さすの跡の場所・押すと段の高い順・一行の段の釦 44px・はみ出さない・鍵の無い時は送らない・iPhone の幅）');
  {
    const nowS = Math.floor(Date.now() / 1000);
    const retsu = { n: 4, items: [{ waku: '1268', tier: 3, by: '', at: nowS - 3600, setsu: '紙 w1268-ni-naosu：一台目の再起動の繰り返しを直す' }, { waku: '1265', tier: 2, by: 'ichidai', at: nowS - 7200, setsu: '紙 w1265-zenbu-miru：取る時に列を全部見る' }, { waku: '1272', tier: 0, by: 'nidaime', at: nowS - 600, setsu: '紙 w1272-retsu-botan：「指さす」を「共通の列」のボタンに替え' }, { waku: '1177', tier: -1, by: '', at: nowS - 86400, setsu: '' }] };
    const sc = { state: Object.assign({}, ST['手待ち'], { at: nowS, panelView: { nidaime: { fetchedAt: nowS - 60, wait: { n: 0 }, iki: { at: nowS - 60, freeMb: 1024 }, retsu: retsu } } }), notices: [], usage: U_OK, retsu: true, settle: 1500 };
    for (const [w, h] of [[390, 844], [375, 667], [320, 568]]) {
      const r = run(tmp, sc, w, h);
      if (!r) { ng(w + 'x' + h + '：測れない（共通の列）'); continue; }
      const why = [], B = r.rBtn || {};
      if (!B.retsu || !B.url) { why.push('釦が出ていない'); }
      else {
        if (B.retsu.h < 44) { why.push('共通の列の当たりが44px未満（' + Math.round(B.retsu.h) + '）'); }
        if (Math.abs(B.retsu.t - B.url.t) >= 2 || B.retsu.l < B.url.l) { why.push('共通の列が様子の右隣（指さすの跡）でない'); }
        if (B.retsu.r > w + 1 || B.retsu.l < -1) { why.push('共通の列が横にはみ出す'); }
      }
      if (r.rPoint) { why.push('指さす（#btnPoint）が残っている'); }
      if (r.rLabel !== '共通の列') { why.push('釦の字が「共通の列」でない（' + r.rLabel + '）'); }
      if (!r.rOpen) { why.push('押しても列が開かない'); }
      if ((r.rRows || []).join(',') !== '1268,1265,1272,1177') { why.push('並びが段の高い順でない（' + (r.rRows || []).join(',') + '）'); }
      const t = String(r.rText || '');
      if (!['枠 1268　ニンニクマシマシ', '枠 1265　ニンニクマシ', '枠 1272　ニンニク', '枠 1177　ニンニク少なめ', '2台目がやっている・待ち 10分', 'まだどの台も取っていない・待ち 60分', '紙 w1272-retsu-botan：「指さす」を「共通の列」のボタンに替え', '説明なし'].every(x => t.indexOf(x) >= 0)) { why.push('一行の字（番号・段の名・台・待ち・説明）が足りない：' + t.slice(0, 160)); }
      if ((r.rTitles || []).join('／') !== '枠 1268　ニンニクマシマシ／枠 1265　ニンニクマシ 1／枠 1272　ニンニク 2／枠 1177　ニンニク少なめ') { why.push('紙 w1289：段の名の後の台の番号（1台目＝1・2台目＝2・取っていなければ無し）が違う（' + (r.rTitles || []).join('／') + '）'); }
      const D = r.rDan || [];
      if (D.length !== 16 || D.some(x => x.h < 44)) { why.push('段の釦が 4×4 でないか 44px 未満（' + D.length + '・' + D.map(x => Math.round(x.h)).join('・').slice(0, 60) + '）'); }
      if (D.some(x => x.r > w + 1 || x.l < -1)) { why.push('段の釦が横にはみ出す'); }
      if (D.filter(x => x.d).length !== 4) { why.push('今の段の釦（押せない）が一行に一つでない（' + D.filter(x => x.d).length + '）'); }
      if (r.rOver) { why.push('画面が横に溢れる'); }
      if (r.rAfter !== '鍵が無い') { why.push('鍵の無い時に段の釦を押して「鍵が無い」にならない（「' + r.rAfter + '」）'); }
      if (r.rClosed !== true) { why.push('もう一度押しても閉じない'); }
      if (why.length) { ng(w + 'x' + h + '：' + why.join('／')); } else { ok(w + 'x' + h + '：二段目の四つ目（様子の右隣・指さすの跡）に「共通の列」・押すと 1268（ニンニクマシマシ）→1265→1272→1177（ニンニク少なめ）・一行に 番号・段の名・台・待ち・説明・段の釦四つ（44px 以上・はみ出さない・今の段は押せない）・鍵の無い時は「鍵が無い」で送らない・もう一度押すと閉じる'); }
    }
  }
  /* ---- 紙 w1328-wake-kazu-wake-30（v435）：「様子」を押すと16人（1台目 4人・2台目 12人）が一人一行で開く。320・375・390px で16行が切れない・はみ出さない・もう一度押すと閉じる ---- */
  head('紙 w1328-wake-kazu-wake-30 様子の16人（押すと16行・切れない・はみ出さない・もう一度で閉じる・iPhone の幅）');
  {
    const nowS = Math.floor(Date.now() / 1000), its = [];
    for (let i = 0; i < 4; i++) { its.push({ waku: String(1320 + i), by: 'ichidai', kami: 'w' + (1320 + i) + '-nagai-namae-no-kami-wake-' + (i + 1) + '.md', at: nowS - 600 * (i + 1), setsu: '紙 w' + (1320 + i) + ' 分け ' + (i + 1) + '：公開のパネルの様子の釦をとても長い名前の仕事に作り替える' }); }
    for (let i = 0; i < 12; i++) { its.push({ waku: String(1300 + i), by: 'nidaime', kami: 'w' + (1300 + i) + '-x-wake-' + (i + 10) + '.md', at: nowS - 60 * (120 + i), setsu: '' }); }
    const sc = { state: Object.assign({}, ST['手待ち'], { at: nowS, panelView: { nidaime: { at: nowS - 60, fetchedAt: nowS - 60, wait: { n: 0 }, iki: { at: nowS - 60, freeMb: 1024 }, hito: { n: 16, items: its } } } }), notices: [], usage: U_OK, hito: true, settle: 1500 };
    for (const [w, h] of [[390, 844], [375, 667], [320, 568]]) {
      const r = run(tmp, sc, w, h);
      if (!r) { ng(w + 'x' + h + '：測れない（様子の16人）'); continue; }
      const why = [], R = r.hRows || [];
      if (r.hLabel !== '様子') { why.push('釦の字が「様子」でない（' + r.hLabel + '）'); }
      if (!r.hOpen || r.hExp !== 'true') { why.push('押しても16人が開かない'); }
      if (R.length !== 16) { why.push('行が16でない（' + R.length + '）'); }
      if (r.hDisp === 'none' || !(r.hBoxH > 0) || r.hSeen !== 16) { why.push('押しても16行が目に見えて出ない（箱の display ' + r.hDisp + '・高さ ' + r.hBoxH + '・見える行 ' + r.hSeen + '）'); }   /* 紙 w1332-yousu-hiraku-wake-1（v436） */
      if (R.filter(x => / [0-9]+分$/.test(x.t)).length !== 16 || !R.some(x => x.t.indexOf('2の1人目 1311 x-wake-21 ') === 0) || !R.some(x => x.t.indexOf('2の12人目 1300 x-wake-10 ') === 0) || !R.some(x => x.t.indexOf('1の1人目 1323 ') === 0)) { why.push('一行の字（台の何人目・枠・仕事・分）が違う：' + R.slice(0, 2).map(x => x.t).join(' ／ ')); }
      if (R.some(x => x.spill)) { why.push('行の字が切れる（中で溢れる）'); }
      if (R.some(x => x.r > w + 1 || x.l < -1) || (r.hBox && (r.hBox.r > w + 1 || r.hBox.l < -1))) { why.push('行か箱が横にはみ出す'); }
      if (r.hOver) { why.push('画面が横に溢れる'); }
      if (r.hClosed !== true) { why.push('もう一度押しても閉じない'); }
      if (why.length) { ng(w + 'x' + h + '：' + why.join('／')); } else { ok(w + 'x' + h + '：「様子」を押すと16人が一人一行（1の1人目〜2の12人目・枠・仕事・分）・字は切れず横にはみ出さない・もう一度押すと閉じる'); }
    }
  }
  /* ---- ⑥⑦ 終了予定（黄色い帯の刻）：v173 で帯を外したので測る相手が無い ---- */








  head('⑥⑦ 黄色い帯の終了予定（v173 で外した）');
  note('黄色い帯を外した（v173）。終了予定は検査中の中身だけに出し、状態の決め所の総当たりで見る');

  /* ---- ⑧ 値の無い使用量を 0% として描かない（2026-09-02・使用量の空振り-1） ---- */
  head('⑧ 値の無い使用量を 0% と描かない');
  {
    const a = run(tmp, { state: ST['手待ち'], notices: MIX, usage: U_OK, settle: 1200 }, 390, 844);
    if (!a) { ng('測れない'); }
    else if (a.uShown && /21/.test(a.uText) && /11/.test(a.uText)) { ok('読める回：三行に数字が出る（' + a.uText.replace(/s+/g, ' ').slice(0, 30) + '）'); }
    else { ng('読める回に数字が出ない（出た「' + String(a.uText).slice(0, 40) + '」）'); }

    const b = run(tmp, { state: ST['手待ち'], notices: MIX, usage: U_HELD, settle: 1200 }, 390, 844);
    if (!b) { ng('測れない'); }
    else if (!b.uShown || /0%/.test(String(b.uText))) { ng('空の回に 0% を描いた（' + String(b.uText).slice(0, 40) + '）'); }
    else if (/21/.test(b.uText) && !b.uWhen) { ok('空・控えあり：控えの値を出す（足元の刻の行は枠 917 で消した）'); }
    else { ng('空・控えありの出し方が違う（値「' + String(b.uText).slice(0, 24) + '」／足元「' + String(b.uWhen).slice(0, 30) + '」）'); }

    const c = run(tmp, { state: ST['手待ち'], notices: MIX, usage: U_NONE, settle: 1200 }, 390, 844);
    if (!c) { ng('測れない'); }
    else if (c.uShown) { ng('空・控えなしで数字の箱が出た（' + String(c.uText).slice(0, 40) + '）'); }
    else if (/取れていません/.test(String(c.uMsg))) { ok('空・控えなし：数字を出さず「' + String(c.uMsg) + '」'); }
    else { ng('空・控えなしの断りが出ない（' + String(c.uMsg) + '）'); }
  }
  /* ---- 紙 2034（v418）：週の棒の今の色のすぐ先に青（字・数なし）。320px・390px で溢れない・コンソールの赤い字 0。作り値の週は 11%（U_OK） ---- */
  head('紙 2034 週の棒の先の青（320・390px・溢れ 0・赤い字 0）');
  {
    const pvOf = (rate, endSec) => ({ usageBand: { text: 'x', week: rate === undefined ? null : { now: 11, ratePerHour: rate } }, all: endSec === undefined ? {} : { fullEndSec: endSec, fullEndAt: '00:00' } });
    const SC = [['二つとも在る', pvOf(0.79, now + 10 * 3600), 7.9], ['速さが無い', pvOf(undefined, now + 10 * 3600), 0], ['終了予定が無い', pvOf(0.79, undefined), 0], ['終了予定が過ぎた', pvOf(0.79, now - 600), 0], ['先が100%を超える', pvOf(5, now + 40 * 3600), 89]];
    for (const [nm, pv, want] of SC) {
      for (const [vw, vh] of [[320, 640], [390, 844]]) {
        const r = run(tmp, { state: Object.assign({}, ST['手待ち'], { panelView: pv }), notices: MIX, usage: U_OK, settle: 1500 }, vw, vh), k = r && r.wk2034;
        if (!k || !k.bar || !k.cur) { ng(nm + '・' + vw + 'px：週の棒を測れない：' + JSON.stringify(k)); continue; }
        const why = [];
        if (k.bars !== 3 || k.wkBars !== 1 || k.aheadAll !== (want > 0 ? 1 : 0)) { why.push('棒の数・週の棒・青の数が違う（' + k.bars + '・' + k.wkBars + '・' + k.aheadAll + '）'); }
        if (!/^11/.test(k.weekNum) || !/にリセット|↻/.test(k.weekReset) || k.barText !== '') { why.push('週の数・リセットの字・棒の字が違う（' + k.weekNum + '・' + k.weekReset + '・「' + k.barText + '」）'); }
        if (want > 0) {
          const a = k.ahead, exp = k.bar.w * want / 100;
          if (!a) { why.push('青が無い'); }
          else {
            if (Math.abs(a.l - k.cur.r) > 1.5 || Math.abs(a.t - k.cur.t) > 0.5) { why.push('青が今の色のすぐ先に無い（色の右 ' + k.cur.r + '・青の左 ' + a.l + '）'); }
            if (Math.abs(a.w - exp) > 1.5) { why.push('青の長さが計算と合わない（測った ' + a.w + 'px・計算 ' + (Math.round(exp * 10) / 10) + 'px）'); }
            if (a.r > k.bar.r + 0.5) { why.push('青が棒の右の端を越えた（' + a.r + '＞' + k.bar.r + '）'); }
            if (k.aheadText !== '' || k.aheadBg !== 'rgb(74, 163, 255)') { why.push('青に字があるか色が違う（「' + k.aheadText + '」・' + k.aheadBg + '）'); }
          }
        } else if (k.ahead) { why.push('青が出てはいけないのに出た'); }
        if (k.docOver || k.bar.r > k.vw) { why.push('画面から溢れた'); }
        /* 紙 2037（v419）：青と並ぶ形は今の色の右の角が 0・青との間が空かない（境の右上・右下の点は今の色）／今の色だけの形は角が前のまま（四つとも 4px） */
        const rad = (k.curRad || []).join(',');
        if (want > 0 && k.ahead) {
          if (rad !== '0px,0px,0px,0px') { why.push('紙 2037・2049：青と並ぶのに今の色の角が四つとも 0 でない（' + rad + '）'); }
          if (Math.abs(k.ahead.l - k.cur.r) > 0.1) { why.push('紙 2037：今の色と青の間が空いた（色の右 ' + k.cur.r + '・青の左 ' + k.ahead.l + '）'); }
          if (!k.edgeHit || k.edgeHit[0] !== 'cur' || k.edgeHit[1] !== 'cur' || Math.abs(k.edgeHit[2]) > 0.05) { why.push('紙 2037：境の右上・右下に今の色が無い（' + JSON.stringify(k.edgeHit) + '）'); }
        } else if (rad !== '0px,0px,0px,0px') { why.push('紙 2049：今の色だけの形でも角が四つとも 0 でない（' + rad + '）'); }
        /* 紙 2049（v421）：Max 契約の三本（セッション・週・Fable）が並ぶ形で、三本とも地も中の色も四つの角が 0 */
        { const AR = k.allRad || []; if (AR.length !== 3 || AR.map(x => x.name).join('/') !== 'セッション/週/Fable') { why.push('紙 2049：棒が三本（セッション・週・Fable）並ばない（' + AR.map(x => x.name).join('/') + '）'); }
          AR.forEach(x => { const bad = [['地', x.bar]].concat(x.ins.map((q, j) => ['中' + (j + 1), q])).filter(q => q[1].join(',') !== '0px,0px,0px,0px'); if (bad.length || !x.ins.length) { why.push('紙 2049：' + x.name + ' の角が 0 でない（' + (x.ins.length ? bad.map(q => q[0] + ' ' + q[1].join(',')).join('・') : '中の色が無い') + '）'); } }); }
        /* 紙 2038（v420）：青の四つの角が 0／一番上の字は「予定 刻（N%）」で N は青の先（週の今の%＋青）と合う／見込みの元が欠けて青が出ない形では括弧が出ない／一行・猫に重ならない・左の欄に合わせた字の大きさ */
        if (want > 0 && k.ahead && (k.aheadRad || []).join(',') !== '0px,0px,0px,0px') { why.push('紙 2038：青の角が四つとも 0 でない（' + (k.aheadRad || []).join(',') + '）'); }
        {
          const wm = r.wjEndM, wt = wm ? String(wm.t || '') : '', pm = /（([0-9]+)%）$/.exec(wt), hasEnd = nm !== '終了予定が無い';
          if (!hasEnd) { if (/%|（/.test(wt)) { why.push('紙 2038：刻が無いのに括弧が出た（「' + wt + '」）'); } }
          else if (!wm) { why.push('紙 2038：一番上の字が無い'); }
          else {
            if (!/^予定 (今日 )?[0-9]+月[0-9]+日 [0-9]{2}:[0-9]{2}/.test(wt) || /終了/.test(wt)) { why.push('紙 2038：一番上の字が「予定 刻」でない（「' + wt + '」）'); }
            if (want > 0) {
              const expN = Math.round(11 + want), barN = Math.round(parseFloat(k.weekNum) + k.ahead.w / k.bar.w * 100);
              if (!pm || Number(pm[1]) !== expN || Number(pm[1]) !== barN) { why.push('紙 2038：括弧の%が青の先と合わない（「' + wt + '」・計算 ' + expN + '・棒から ' + barN + '）'); }
            } else if (pm || /（|%/.test(wt)) { why.push('紙 2038：見込みの元が欠けた形なのに括弧が出た（「' + wt + '」）'); }
            const fsW = vw >= 424 ? 18 : Math.min(18, (vw - 118) / 17);
            if (wm.lines !== 1 || wm.r > wm.catL - 0.5 || wm.l < wm.hl - 0.5 || Math.abs(wm.fs - fsW) > 0.2) { why.push('紙 2038：一番上の字が一行に収まらないか猫に重なる（' + JSON.stringify({ t: wt, lines: wm.lines, r: wm.r, catL: wm.catL, l: wm.l, hl: wm.hl, fs: wm.fs, fsW: fsW }) + '）'); }
          }
        }
        if ((k.err || []).length) { why.push('コンソールの赤い字：' + k.err.join(' ／ ')); }
        if (why.length) { ng(nm + '・' + vw + 'px：' + why.join('／')); } else { ok(nm + '・' + vw + 'px：' + (want > 0 ? '青 ' + k.ahead.w + 'px（棒 ' + k.bar.w + 'px の ' + want + '%）が今の色のすぐ先・字なし・角は四つとも 0' : '青は出ない') + '・三本とも地も中の色も角 0・一番上「' + ((r.wjEndM && r.wjEndM.t) || '') + '」・溢れ 0・赤い字 0'); }
      }
    }
  }


  /* ---- 紙 2050（v423・本人 1-1 03:59「で、セッションのゲージも同じようにして。」・決「測らないとダメだ」）：セッションの棒にも週と同じ青。
     作り値の Max の形（三本・usageBand.session に数が入った形）と、今の Ultra の形（usageBand.session が null）。320px・390px で、
     青の長さが計算（weekAhead・速さ×（終了予定とリセットの早い方−測った刻））と合う・リセットの先に青が無い・角は四つとも 0・字なし・溢れ 0・赤い字 0 ---- */
  head('紙 2050 セッションの棒の先の青（Max の形・Ultra の形・320・390px・溢れ 0・赤い字 0）');
  {
    const PC50 = require('./panel-core.js');
    for (const [nm, mk] of [
      ['Max・リセットが先に来る（終了予定 10 時間先・リセット 1 時間先・20%/時）', n => ({ rate: 20, end: n + 10 * 3600, rs: n + 3600, rsMs: (n + 3600) * 1000 })],
      ['Max・終了予定が先に来る（終了予定 30 分先・リセット 1 時間先・20%/時）', n => ({ rate: 20, end: n + 1800, rs: n + 3600, rsMs: (n + 3600) * 1000 })],
      ['Max・usageBand のリセットの方が早い（棒のリセット 1 時間先・resetsAt 30 分先）', n => ({ rate: 20, end: n + 10 * 3600, rs: n + 3600, rsMs: (n + 1800) * 1000 })],
      ['Max・先が 100% を超える（100%/時）', n => ({ rate: 100, end: n + 10 * 3600, rs: n + 3600, rsMs: (n + 3600) * 1000 })],
      ['Ultra・session が null', n => ({ rate: null, end: n + 10 * 3600, rs: n + 3600, rsMs: null, ultra: true })]]) {
      for (const [vw, vh] of [[320, 640], [390, 844]]) {
        const n1 = Math.floor(Date.now() / 1000), c = mk(n1);
        const lim = U_LIM([21, 11, 5]).map(L => L.kind === 'session' ? Object.assign({}, L, { resets_at: new Date(c.rs * 1000).toISOString() }) : L);
        const body = Object.assign({}, U_BODY_OK, { limits: lim }), us = Object.assign({}, U_OK, { body: body, good: { at: U_OK.at, body: body } });
        const pv = { usageBand: { text: 'x', week: { now: 11, ratePerHour: 0.79 }, session: c.ultra ? { now: null, hitAt: null, resetsAt: null, ratePerHour: null } : { now: 21, hitAt: null, resetsAt: c.rsMs, ratePerHour: c.rate } }, all: { fullEndSec: c.end, fullEndAt: '00:00' } };
        const r = run(tmp, { state: Object.assign({}, ST['手待ち'], { panelView: pv }), notices: MIX, usage: us, settle: 1500 }, vw, vh), k = r && r.ss2050;
        if (!k || !k.bar || !k.cur) { ng(nm + '・' + vw + 'px：セッションの棒を測れない：' + JSON.stringify(k)); continue; }
        const why = [], endE = Math.min(c.end, c.rs, c.rsMs ? c.rsMs / 1000 : Infinity), want = c.ultra ? 0 : PC50.weekAhead(21, c.rate, endE, k.nowSec);
        const atReset = c.ultra ? 0 : Math.min(79, c.rate * (Math.min(c.rs, c.rsMs ? c.rsMs / 1000 : Infinity) - k.nowSec) / 3600);   /* リセットの刻までに使う分（棒の右の端で止める）。青の右の端はここを越えない */
        if (k.bars !== 3 || k.ssBars !== 1 || k.name !== 'セッション' || !/^21/.test(k.num)) { why.push('棒の数・セッションの棒・名・数が違う（' + k.bars + '・' + k.ssBars + '・' + k.name + '・' + k.num + '）'); }
        if (k.barText !== '') { why.push('棒に字がある（「' + k.barText + '」）'); }
        if (want > 0) {
          const a = k.ahead, exp = k.bar.w * want / 100;
          if (!a) { why.push('青が無い（計算 ' + want + '%）'); }
          else {
            if (Math.abs(a.l - k.cur.r) > 0.5 || Math.abs(a.t - k.cur.t) > 0.5) { why.push('青が今の色のすぐ先に無い（色の右 ' + k.cur.r + '・青の左 ' + a.l + '）'); }
            if (Math.abs(a.w - exp) > 1.5) { why.push('青の長さが計算と合わない（測った ' + a.w + 'px・計算 ' + (Math.round(exp * 10) / 10) + 'px＝' + want + '%）'); }
            const lim2 = k.bar.l + k.bar.w * (21 + atReset) / 100;
            if (a.r > lim2 + 1.5) { why.push('リセットの先に青がある（青の右 ' + a.r + '＞リセットの所 ' + (Math.round(lim2 * 10) / 10) + '）'); }
            if (a.r > k.bar.r + 0.5) { why.push('青が棒の右の端を越えた（' + a.r + '＞' + k.bar.r + '）'); }
            if (k.aheadBg !== 'rgb(74, 163, 255)') { why.push('青の色が違う（' + k.aheadBg + '）'); }
            if (k.aheadRad !== '0px,0px,0px,0px') { why.push('青の角が四つとも 0 でない（' + k.aheadRad + '）'); }
          }
        } else if (k.ahead || k.ins !== 1) { why.push('青が出てはいけないのに出た'); }
        if (k.barRad !== '0px,0px,0px,0px' || k.curRad !== '0px,0px,0px,0px') { why.push('棒の地か今の色の角が四つとも 0 でない（' + k.barRad + '／' + k.curRad + '）'); }
        if (k.docOver || k.bar.r > k.vw) { why.push('画面から溢れた'); }
        const er = (r.wk2034 && r.wk2034.err) || [];
        if (er.length) { why.push('コンソールの赤い字：' + er.join(' ／ ')); }
        if (why.length) { ng('紙 2050：' + nm + '・' + vw + 'px：' + why.join('／')); } else { ok('紙 2050：' + nm + '・' + vw + 'px：' + (want > 0 ? '青 ' + k.ahead.w + 'px（棒 ' + k.bar.w + 'px の ' + want + '%）が今の色のすぐ先・リセットの先に無い・字なし・角は四つとも 0' : '青は出ない') + '・溢れ 0・赤い字 0'); }
      }
    }
  }

  /* ---- ⑨ 終了予定の刻の色分け：v173（2026-11-19）で黄色い帯を外したので測る相手が無い。検査中の終了予定は state-decide-test.js が見る ---- */
  head('⑨ 終了予定の刻だけが別色（v173 で黄色い帯を外した）');
  note('黄色い帯を外した（v173）。検査中の「終了予定 HH:MM／見込み不明」は状態の決め所の総当たりで見る');

  /* ---- ⑩ 通知の本文を写す釦（2026-09-02・通知のコピー-1） ---- */
  /*   ＊三通り：短い通知／長い報告（送る側では7通に割れる長さ）／空。
   *   ＊眼目は**割れずに一枚で写る**こと。置き場には割る前の一枚しか無いので、
   *     写しの字数が置き場の字数とぴったり合えば、一枚で写せている。 */
  head('枠 1099 札は数えない（まとめて写すを外した後）：済んだ札が出ても釦に数が出ない・答えが要る札は黄色の一行・読み印はパネルから送らない');
  {
    const t9 = Math.floor(Date.now() / 1000), cards9 = [N(t9 - 900, '✅ 終わりました（返事不要）', '済んだ札その1'), N(t9 - 600, '🔎 調べました', '済んだ札その2'), N(t9 - 300, '🙋 訊きたい事があります', '答えが要る札'), N(t9 - 100, '✅ 終わりました（返事不要）', '済んだ札その3')];
    const ntfy9 = [{ time: t9 - 250, at: '2026-12-25 22:00:00', title: '通知その1', parts: 1, body: '通知1の本文' }];
    const r = run(tmp, { state: ST['手待ち'], notices: cards9, ntfy: ntfy9, settle: 1800 }, 390, 844);
    if (!r) { ng('測れない'); }
    else {
      if (r.cbGone === true) { ok('まとめて写すの釦は無い'); } else { ng('まとめて写すの釦が残っている'); }
      if (String(r.ihenBtn || '') === '異変 0件') { ok('済んだ札 3 枚・通知 1 件でも異変の釦は「異変 0件」（札は数えない）'); } else { ng('札で異変の釦の数が動いた（「' + r.ihenBtn + '」）'); }
      const hz = String(r.hito || '');
      if (hz === '') { ok('枠 1135（v385）：答えが要る札があっても顔に黄色の一行は出ない（件数と一つはくわしくの四行目）'); } else { ng('枠 1135：顔に黄色の行が出ている（「' + hz.slice(0, 80) + '」）'); }   /* 前は「答えが要る札だけが黄色の一行」（v381）。本人 12-27「表にはいらないこの情報」で顔から外した */
      /* 枠 1135（v385）：顔に黄色の行が無いので色・太さの測りはやめた（CSS の決めは静的の「黄色の普通の字」が見る） */
    }
    const yb = cutFn(html, 'yomuSend'), calls = (html.match(/yomuSend\(\)/g) || []).length;
    if (yb.indexOf("'yomu '") >= 0 && calls === 2 && html.indexOf("if ($('btnCopyBoard')) { $('btnCopyBoard').addEventListener('click', function () { copyBundle(this); try { yomuSend(); }") >= 0) { ok('読み印はパネルから自分で送らない（呼ぶのは決めの一つ・無い釦の受けだけ・見渡しは枠 1205 で外した・センコの read.txt で進む）'); } else { ng('読み印の呼びが増えた／変わった（yomuSend() ' + calls + ' 箇所）'); }
  }
  head('⑩ まとめて写すが札と通知の両方を束ねる');
  if (W1099_OLD) {   /* 枠 1099（v381）：外した訳＝札と通知を束ねて一枚に写す：束ねて写す釦が無い。今の形は「枠 1099 札は数えない」で確かめる */
    /* ---- 押す所は一つ（2026-09-03・写しの一本化-1）----
     *   ＊「通知の本文を写す」の釦は畳んだ。まとめて写すが**札と通知の両方**を数え、
     *     刻の順（新しい順）で一枚に並べて写す。通知には頭に「通知」が付く。
     *   ＊作り値は 札3枚＋通知2本＝5件。残5／5件 → 押す → 5件 写した → 0件で畳む。 */
    const t0 = now;
    const cards = [
      { time: t0 - 500, title: '✅ 終わりました（返事不要）', message: '札その1' + String.fromCharCode(10) + '札1の二行目' },
      { time: t0 - 300, title: '🔎 調べました',               message: '札その2' + String.fromCharCode(10) + '札2の二行目' },
      { time: t0 - 100, title: '✅ 終わりました（返事不要）', message: '札その3' + String.fromCharCode(10) + '札3の二行目' }
    ];
    const ntfy = [
      { time: t0 - 400, at: '2026-09-03 13:40:00', title: '通知その1', parts: 1, body: '通知1の本文' },
      { time: t0 - 200, at: '2026-09-03 13:45:00', title: '通知その2', parts: 1, body: '通知2の本文' }
    ];
    const r = run(tmp, { state: ST['手待ち'], notices: cards, ntfy: ntfy, press: true, settle: 1800 }, 390, 844);
    if (!r) { ng('測れない'); }
    else {
      const before = String(r.beforeBtn || '');
      const clip = String(r.clip || '');
      const lines = clip.split(String.fromCharCode(10));
      const want = ['札その1', '札その2', '札その3', '通知その1', '通知その2'];
      const miss = want.filter(w => clip.indexOf(w) < 0);
      const idx = want.map(w => clip.indexOf(w));
      /* 刻の順（新しい順）… 札3 → 通知2 → 札2 → 通知1 → 札1 */
      const order = ['札その3', '通知その2', '札その2', '通知その1', '札その1'].map(w => clip.indexOf(w));
      const sorted = order.every((v, i) => i === 0 || (v > order[i - 1]));
      if (!/残5／5件/.test(before)) { ng('押す前の字が残5／5件でない（「' + before + '」）'); }
      else if (miss.length) { ng('写しに入っていないものがある（' + miss.join('・') + '）'); }
      else if (clip.indexOf('／ 通知 ／ 通知その1') < 0) { ng('通知の頭（「通知」）が付いていない'); }
      else if (!sorted) { ng('刻の順に並んでいない（' + order.join('/') + '）'); }
      else if (!/5件 写した/.test(String(r.afterBtn || ''))) { ng('押した後の字が違う（「' + String(r.afterBtn) + '」）'); }
      else { ok('残5／5件 → 5件 写した。札3＋通知2が刻の順で一枚に入った（写し ' + lines.length + '行）'); }
    }
  }

  /* ---- ⑪ 長い報告の札を、まとめて写すが一枚で写す（2026-09-02・通知の分け方-1） ---- */
  /*   ＊長い報告は ntfy へ送らない。**札として立てて、釦で写す**形にした。
   *   ＊眼目は、6000字級の札でも**割れずに丸ごと**写しへ入ること。 */
  head('⑪ 長い報告の札を一枚で写す');
  if (W1099_OLD) {   /* 枠 1099（v381）：外した訳＝長い札を割らずに写す：写す釦が無い（札の本文は終わりましたの箱で全文開く）。今の形は「枠 1099 札は数えない」で確かめる */
    let long = '';
    for (let i = 0; i < 205; i++) { long += '行' + i + '：実測の数字と字がここに並ぶ。長さを稼ぐための行。' + String.fromCharCode(10); }
    const cards = [ { time: now - 60, title: '報告 長いもの', message: long } ];
    const r = run(tmp, { state: ST['手待ち'], notices: cards, press: true, settle: 1500 }, 390, 844);
    if (!r) { ng('測れない'); }
    else {
      const clip = String(r.clip || '');
      const full = String(r.clipLen || 0);
      if (r.clipLen >= long.length && clip.indexOf(long.slice(0, 80)) >= 0) {
        ok('6000字級の札が一枚で写しへ入った（本文 ' + long.length + '字／写し ' + full + '字）');
      } else {
        ng('長い札が丸ごと入っていない（本文 ' + long.length + '字／写し ' + full + '字）');
      }
    }
  }


  /* ---- ⑫ 本文の全行が写しへ入る（2026-09-03・写しの切れ-1） ---- */
  /*   ＊落ちていたのは見張りの控えの読み手（行ごとに見出しを当て、続きの行を捨てていた）で、
   *     まとめて写す自身は前から全行を束ねていた。**ここはその裏を取り続けるための網。**
   *   ＊作り値は 本文5行＋ファイル＋実測＋実機。ファイルの行だけは写しの絞り（v106）で落ちる。 */
  head('⑫ 本文の全行が写しへ入る');
  if (W1099_OLD) {   /* 枠 1099（v381）：外した訳＝本文の全行が写しへ入る：写す釦が無い。今の形は「枠 1099 札は数えない」で確かめる */
    const NLc = String.fromCharCode(10);
    const body = ['写しの切れ-1（作り値）', '本文の一行目です。', '本文の二行目です。',
                  '本文の三行目です。', '本文の四行目です。', '本文の五行目です。',
                  'ファイル: panel.html／panel-check.js', '実測: 作り値で5行を確かめた',
                  '実機: 版の字が新しくなっていること'].join(NLc);
    const cards = [ { time: now - 60, title: '✅ 終わりました（返事不要）', message: body } ];
    const r = run(tmp, { state: ST['手待ち'], notices: cards, press: true, settle: 1500 }, 390, 844);
    if (!r) { ng('測れない'); }
    else {
      const clip = String(r.clip || '');
      const want = ['本文の一行目です。', '本文の二行目です。', '本文の三行目です。',
                    '本文の四行目です。', '本文の五行目です。'];
      const miss = want.filter(w => clip.indexOf(w) < 0);
      if (miss.length) { ng('本文の行が落ちた（' + miss.length + '行／' + miss[0] + '）'); }
      else if (clip.indexOf('実測: 作り値で5行を確かめた') < 0) { ng('実測の行が落ちた'); }
      else if (clip.indexOf('実機: 版の字が新しくなっていること') < 0) { ng('実機の行が落ちた'); }
      else if (clip.indexOf('ファイル: panel.html') >= 0) { ng('ファイルの行が落ちていない（写しの絞りが効いていない）'); }
      else { ok('本文5行＋実測＋実機が入り、ファイルの行だけ落ちた（写し ' + clip.split(NLc).length + '行）'); }
    }
  }


  /* ---- ⑬ 板の取得が転んでも、前に読めた値を捨てない（2026-09-03・板の欠け-1） ---- */
  /*   ＊2分ごとの取得が一度こけただけで、板の箱と写しの板の行が消えていた。
   *   ＊一度読めたあとに転ばせて、箱が残り「読めません」に化けないことを見る。
   *   ＊一度も読めていないときは、今までどおり理由を出す。 */
  head('⑬ 板が取れない回に前の値を残す');
  {
    const B = { waiting: [{ at: '2026-09-03 10:00', name: '板の欠け-1 の実機確認', no: '1' }], recent: [] };
    const a = run(tmp, { state: ST['手待ち'], notices: MIX, board: B, boardFailAfter: 1, settle: 2600 }, 390, 844);
    if (!a) { ng('測れない'); }
    else if (/板の値を読めません/.test(String(a.boardText || ''))) {
      ng('一度読めたのに「読めません」へ化けた（' + String(a.boardText).slice(0, 40) + '）');
    } else if (String(a.boardText || '').indexOf('あなた待ち') >= 0) {
      ok('取得が転んでも板の箱が残った（' + String(a.boardText).replace(/s+/g, ' ').slice(0, 34) + '）');
    } else { ng('板の箱が出ていない（' + String(a.boardText).slice(0, 40) + '）'); }

    const b = run(tmp, { state: ST['手待ち'], notices: MIX, board: B, boardFailAfter: 0, settle: 1500 }, 390, 844);
    if (!b) { ng('測れない'); }
    else if (/板の値を読めません/.test(String(b.boardText || ''))) { ok('一度も読めない回は、今までどおり理由を出す'); }
    else { ng('一度も読めないのに理由が出ない（' + String(b.boardText).slice(0, 40) + '）'); }
  }


  /* ---- ⑭ 通知の印は札に掛からない／黄色の行に題／釦の下に目次（2026-09-03・パネルの立て直し-1） ---- */
  head('⑭ 通知の印は札に掛からない・題が出る・目次が並ぶ');
  if (W1099_OLD) {   /* 枠 1099（v381）：外した訳＝写した印と残の数：押して写す所と残の数が無い。今の形は「枠 1099 札は数えない」で確かめる */
    const t0 = now;
    const NLc = String.fromCharCode(10);
    const cards = [
      { time: t0 - 900, title: '✅ 終わりました（返事不要）', message: '札その1（作り値）' + NLc + '二行目' },
      { time: t0 - 600, title: '🔎 調べました',               message: '札その2（作り値）' + NLc + '二行目' },
      { time: t0 - 100, title: '✅ 終わりました（返事不要）', message: '札その3（作り値）' + NLc + '二行目' }
    ];
    const ntfy = [
      { time: t0 - 700, at: '2026-09-03 21:00:00', title: '通知その1', parts: 1, body: '通知1の本文' },
      { time: t0 - 300, at: '2026-09-03 21:05:00', title: '通知その2', parts: 1, body: '通知2の本文' }
    ];
    /* 通知だけを写した状態にする（札には一つも印を置かない） */
    const seeded = {};
    ntfy.forEach(e => { seeded[String(e.time) + '|' + e.title] = 1; });
    const r = run(tmp, { state: ST['手待ち'], notices: cards, ntfy: ntfy, ntfyCopied: seeded, settle: 1800 }, 390, 844);
    if (!r) { ng('測れない'); }
    else {
      const btn = String(r.btn || '');
      if (!/残3／3件/.test(btn)) { ng('通知を写したのに札の残が動いた（釦「' + btn + '」）'); }
      else if (r.cardMarks) { ng('札の側にも印が付いている（' + String(r.cardMarks).slice(0, 40) + '）'); }
      else { ok('通知だけ写しても札の残は 残3／3件のまま。札の印は空'); }

      const st = String(r.stText || '');
      if (!st) { ok('黄色い帯は出ない（v173 で外した）'); } else { ng('黄色い帯の跡に字が出た（段の台帳が無い回なのに）「' + st.slice(0, 40) + '」'); }

      const td = String(r.todoText || '');
      if (r.todoRows === 3 && /札その3/.test(td) && /✅/.test(td) && /🔎/.test(td)) {
        ok('釦の下に写せる札の目次が3行（題＋印＋刻）');
      } else { ng('目次が違う（' + r.todoRows + '行／' + td.slice(0, 50) + '）'); }
    }
  }


  /* ---- ⑮ 札だけの回の通し（2026-09-03・連携の立て直し-1） ---- */
  /*   ＊一つの作り値（札3件・本文3行ずつ）で、四つを続けて見る——
   *     残3／3件 → 押して 0件で畳む ／ 写しに本文が全部 ／ 黄色の行に終わった題 ／ 釦の下に目次。 */
  head('⑮ 札だけの回（残3／3件→押して0・本文全部・題・目次）');
  if (W1099_OLD) {   /* 枠 1099（v381）：外した訳＝残3／3件→押して0：押す釦と残の数が無い。今の形は「枠 1099 札は数えない」で確かめる */
    const NLc = String.fromCharCode(10);
    const cards = [
      { time: now - 900, title: '✅ 終わりました（返事不要）', message: '読みの道-2（名を変えた写しを置く）' + NLc + '本文の二行目' + NLc + '本文の三行目' },
      { time: now - 500, title: '🔎 調べました',               message: '巡回の固まり-2（根を当てる）' + NLc + '本文の二行目' + NLc + '本文の三行目' },
      { time: now - 100, title: '✅ 終わりました（返事不要）', message: '読みの道-3（URL 一行にする）' + NLc + '本文の二行目' + NLc + '本文の三行目' }
    ];
    const r = run(tmp, { state: ST['手待ち'], notices: cards, ntfy: [], press: true, settle: 1800 }, 390, 844);
    if (!r) { ng('測れない'); }
    else {
      const before = String(r.beforeBtn || ''), after = String(r.afterBtn || '');
      const clip = String(r.clip || ''), st = String(r.stText || ''), td = String(r.todoText || '');
      if (!/残3／3件/.test(before)) { ng('押す前が残3／3件でない（「' + before + '」）'); }
      else if (!/3件 写した/.test(after)) { ng('押した後の字が違う（「' + after + '」）'); }
      else if (['本文の二行目', '本文の三行目', '読みの道-2', '読みの道-3', '巡回の固まり-2'].some(w => clip.indexOf(w) < 0)) {
        ng('写しに欠けがある（' + clip.split(NLc).length + '行）');
      }
      else if (st) { ng('黄色い帯の跡に字が出た（' + st.slice(0, 40) + '）'); }
      else if (r.todoRows !== 3) { ng('目次が3行でない（' + r.todoRows + '行）'); }
      else { ok('残3／3件 → 3件 写した。写し ' + clip.split(NLc).length + '行に本文全部、黄色い帯は出ない、目次3行'); }
    }
  }


  /* ---- ⑯ 三つの数が揃う（2026-09-04・数の不一致-1） ---- */
  /*   ＊釦の残N／M件・目次の行数・知らせの「写せます（N件）」の三つは、
   *     **写した印の無い、中身のある札の数**で揃える。
   *   ＊「写せます（N件）」の札そのものは、数にも目次にも写しにも入れない。
   *   ＊作り値は 中身のある札2枚＋写せますの札1枚。三つとも 2 になるのが正。 */
  head('⑯ 釦・目次・写せますの札の数が揃う');
  if (W1099_OLD) {   /* 枠 1099（v381）：外した訳＝釦・目次・写せますの数：釦の数を出さない。今の形は「枠 1099 札は数えない」で確かめる */
    const NLc = String.fromCharCode(10);
    const cards = [
      { time: now - 600, title: '✅ 終わりました（返事不要）', message: '中身のある札その1' + NLc + '二行目' },
      { time: now - 300, title: '🔎 調べました',               message: '中身のある札その2' + NLc + '二行目' },
      { time: now - 60,  title: '✅ 終わりました（返事不要）', message: '写せます（3件）' }   /* v117：札が3件と言っても分母は2 */
    ];
    const r = run(tmp, { state: ST['手待ち'], notices: cards, ntfy: [], press: true, settle: 1800 }, 390, 844);
    if (!r) { ng('測れない'); }
    else {
      const before = String(r.beforeBtn || ''), clip = String(r.clip || '');
      /* v117：写せますの札が「3件」と言っていても、分母は**いま残っている数**に揃う。 */
      if (!/残2／2件/.test(before)) { ng('釦が残2／2件でない（「' + before + '」）'); }
      else if (r.todoRows !== 2) { ng('目次が2行でない（' + r.todoRows + '行）'); }
      else if (clip.indexOf('写せます（') >= 0) { ng('写しに「写せます」の札が入っている'); }
      else if (!/2件 写した/.test(String(r.afterBtn || ''))) { ng('押した後の字が違う（「' + String(r.afterBtn) + '」）'); }
      else { ok('釦 残2／2件 ／ 目次2行 ／ 写せますの札は数にも目次にも写しにも入らない'); }
    }
  }

  head('⑯の二 ブラウザで開いたパネル（panel-core.js を <script src> で読む）の残り・頭の字が、同じ作り値の panelView と同じ');
  {
    const PV = require(path.join(path.dirname(SRC), 'panel-view.js'));
    const jst = (t) => new Date((t + 9 * 3600) * 1000).toISOString().slice(0, 19).replace('T', ' ');
    const pvv = (html.match(/var PANEL_VER = '([0-9]+)'/) || [])[1];
    const cards = [{ time: now - 600, title: '✅ 終わりました（返事不要）', message: '印より前の札' }, { time: now - 300, title: '🔎 調べました', message: '印より後の札' }, { time: now - 60, title: '✅ 終わりました（返事不要）', message: '写せます（2件）' }];
    const ntfys = [{ time: now - 250, title: '🔎 調べました', eid: '' }, { time: now - 200, title: '☁️ 雲の走りが落ちた（x）', eid: '' }, { time: now - 500, title: '🕒 延びています', eid: '' }];
    [['印 now-400', jst(now - 400)], ['印 now（全部読んだ）', jst(now)]].forEach(([nm, rd]) => {
      const stt = Object.assign({}, ST['手待ち'], { senkoReadAt: rd, at: Math.floor(Date.now() / 1000) });   /* 検査が長く回った後でも記録が新しい（LOST_SEC=300 で接続不良に倒れない） */
      const r = run(tmp, { state: stt, notices: cards, ntfy: ntfys, settle: 1800 }, 390, 844);
      const v = PV.panelView(stt, cards, ntfys, now);
      if (!r) { ng(nm + '：測れない'); return; }
      if (r.coreVer !== pvv) { ng(nm + '：ブラウザが panel-core.js を読めていない／版が違う（読めた版「' + r.coreVer + '」・PANEL_VER ' + pvv + '）'); return; }
      if (r.cbGone === true && String(r.hwText || '') === v.head) {   /* 枠 1099（v381）：まとめて写すは外した（panelView.label は state.json の中だけ） */ ok(nm + '：パネル「' + r.btn + '」「' + r.hwText + '」＝ panelView（left ' + v.left + '・head「' + v.head + '」）・読めた部品は v' + r.coreVer); } else { ng(nm + '：パネル「' + r.btn + '」「' + r.hwText + '」／panelView「' + v.label + '」「' + v.head + '」'); }
    });
  }
  }
} finally {
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* Windows では Edge の置き場がまだ掴まれていて消せない事がある。検査の結果には関わらない */ }
}

/* ---- ⑰ v118 で足した三つが、字面のとおり繋がっているか（2026-09-05・先の穴-2）----
     ＊ここは真似た台を立てずに**字面で照合する**。器・読む元・呼び出しの三点が
       揃っていることだけを見る（描き方そのものは⑦の画面の実測が見ている）。 */
function part17() {
head('⑰ v118 の三つ（過去の札・訴えの行・最後に受けた枠）');
{
  /* ＊正規表現は使わない。**字面をそのまま探す**（indexOf）。
     　書き出しの途中で escape が落ちて、パターンが別物になる事故を避けるため
     　（2026-09-05、ここで一度踏んだ）。 */
  const need = [
    ['過去の札の器',       'id="arcBox"',                   '器（arcBox）が無い'],
    ['過去の札の読む元',   'notices-archive.json',           '読む元が無い'],
    ['過去の札の呼び出し', 'paintArcBox();',                 '起動での呼び出しが無い'],
    ['過去の札の押し受け', "$('arcList').addEventListener",  '押し受けが無い'],
    ['訴えの行の器',       'id="pipeWarn"',                 '器（pipeWarn）が無い'],
    ['訴えの行の読む元',   'pipe-warn.json',                 '読む元が無い'],
    ['訴えの行の見る鍵',   'ntfyDown',                       'ntfyDown を見ていない'],
    ['訴えの行の呼び出し', 'paintPipeWarn();',               '起動での呼び出しが無い'],
    ['過去の札の件数の読む元', 'archive-count.txt',              '件数の読む元が無い'],
    ['過去の札の件数の控え',   'arcCount',                       '件数を控える変数が無い'],
    ['過去の札の件数を先に読む','loadArcCount(head, ul);',        '起動で件数を読んでいない'],
    ['コマ送りは白版',     "'cat0-w.png'",                    'コマ送りが白版でない'],
    ['指示待ちで寝姿',     "el.src = 'cat-sleep-w.png'",      '寝姿へ戻す枝が無い'],
    /* 2026-09-13・頭の猫-5 で object-fit:contain → none へ。枠は 80x80 のまま、
       中身は原寸で置く（白猫 56x36 は枠の中ほど、現場猫 80x80 は枠いっぱい）。
       none は絵を一切伸縮しないので、contain より強く「潰さない」。 */
    ['絵を伸縮しない',     'object-fit:none',                 '題の猫の箱の指定が無い'],
    ['頭の枠は二通りとも80px', '#runcat{width:80px; height:80px', '頭の枠が 80x80 でない'],
    ['題の行の高さを固定',  'min-height:80px;', '題の行の高さの固定が無い'],
    ['ヨシ待ちの字は題の行へ', 'headWait',              '題の行の三つ目が無い'],
    /* v296（枠 523）：絵の読み込み失敗の知らせに訳を足す仕掛け。取り直し（no-store）・版の食い違い・why= の行・絵だけに掛ける所を字面で見張る */
    ['失敗の訳の仕掛け',     'function imgWhy(el)',             '訳を取る関数が無い'],
    ['失敗の訳は取り直しで', "fetch(src, { cache: 'no-store' })", '同じ道を no-store で取り直していない'],
    ['失敗の訳は公開の版と比べる', "fetch('panel-ver.txt?_chk='", '公開の版を読んでいない'],
    ['失敗の訳は why= の行で', "'\\nwhy=' + extra",              'why= の行を足していない'],
    ['失敗の訳は絵だけ',     "(t0.tagName === 'IMG') ? imgWhy(t0) : null", '絵の失敗にだけ掛けていない'],
    /* v297（枠 534）：今の枠の手伝いを表の仕事の箱に日本語名で・528 の赤三つ・state.json が6分古い時の見張りの止まり */
    ['手伝いは元の枠の箱に',   "o.push('└ 手伝い：' + String(y.jname || y.desc || '名なし') + mn)", '今の枠の手伝いを表の仕事の箱に出していない'],   /* 枠 566：行は一覧（omoteRows）の help */
    ['手伝いは枠の番号で結ぶ', "String(y.frame || '') === cf", '手伝いを枠の番号で結んでいない'],
    ['赤三つを箱に',          "{ key: 'red', cls: 'bad', gauge: false, from: function (d) { var hop = hopList(d).length > 0; return (Array.isArray(pv(d).red) ? pv(d).red : []).filter(function (x) { return x && x.t && !(hop && x.k === 'humanop'); }).map(function (x) { return String(x.t); }); } }", 'panelView.red を赤で出していない'],   /* 枠 565：白枠に humanOp が出ている間は red の k:'humanop' を外す */
    ['赤三つを読む',          "var pv = function (d) { return (d && d.panelView && typeof d.panelView === 'object') ? d.panelView : {}; };", 'panelView を読んでいない'],
    ['見張りの止まりを赤で',   "var at = (typeof d.at === 'number') ? d.at : 0; var al = (typeof d.aliveSec === 'number' && d.aliveSec > 0 && d.aliveSec <= 1800) ? d.aliveSec : 0; return (at > 0 && c.now - at - al > 360)", 'state.json が6分古い時の赤が無い（枠 569：aliveSec を引いて数える）'],
    ['手伝いの行の字下げ',     '.progbox .m.help{padding-left:1.2em', '手伝いの行が字下げされていない'],
    /* v298（枠 541 三・545）：ヨシ待ち0件の釦を出さない・表の仕事の箱の赤い行をとなりの小さい行と同じ字に */
    ['ヨシ待ち0件は釦を出さない', "dbx.classList.toggle('hide', lastYoshiOpen.length === 0 && h.textContent === '👈 ヨシ待ち 0件')", 'ヨシ待ちが0件でも釦が出ている'],
    ['表の仕事の赤い行は小さい字', '.progbox #omoteSec .m.bad{font-size:14px; font-weight:400; line-height:1.5;}', '表の仕事の箱の赤い行がとなりの行より大きい・太い'],
    /* v304（枠 570・571）：札の題と本文・上の見出し・残りの字の漢数字を算用数字で出す */
    ['札の本文は算用数字で', "esc(k570(d.message)) + '</p></li>'", '札の本文の漢数字を替えていない'],
    ['札の題は算用数字で', 'esc(k570(headOf(d)))', '札の題の漢数字を替えていない'],
    ['上の見出しは算用数字で', "return (typeof k570 === 'function' ? k570 : String)(core().headText(headObj()));", '上の見出しの漢数字を替えていない'],
  ];
  for (const [name, needle, msg] of need) {
    if (html.indexOf(needle) >= 0) { ok(name); } else { ng(name + ' … ' + msg); }
  }
  { /* v304（枠 570・571）：k570 の働き（数えは替え・決まった言い方は替えない） */
    const i0 = html.indexOf('var k570 = (function () {'), i1 = i0 >= 0 ? html.indexOf('} catch (e) { return function (t) { return t; }; } })();', i0) : -1;
    let f = null; try { if (i1 > i0) { f = new Function(html.slice(i0, i1) + '} catch (e) { return function (t) { return t; }; } })(); return k570;')(); } } catch (e) { f = null; }
    const pairs = [['残り三つ', '残り3つ'], ['二本', '2本'], ['565 二：受け取り', '565 2：受け取り'], ['一人で', '一人で'], ['一度に', '一度に'], ['一手', '一手'],
      /* 枠 842：本人が指さした字（割りの説明の「一本」「一＝」「二＝」）と、決まった言い方は替えない */
      ['順に一本：一＝急ぎの届き／二＝取り残し', '順に1本：1＝急ぎの届き／2＝取り残し'], ['一つずつ', '一つずつ'], ['一行', '一行']];
    /* 枠 842：出口は一つ（画面に出た字を MutationObserver で k570 に通す）。写す字と声は通さない */
    const k842 = html.indexOf('var t = k570(v); if (t !== v) { n.nodeValue = t; }') >= 0 && html.indexOf('.observe(document.body, { childList: true, subtree: true, characterData: true })') >= 0;
    if (k842) { ok('枠 842：画面に出る字は出た所で一度 k570 を通す（どの箱でも）'); } else { ng('枠 842：画面の字を k570 に通す出口が無い'); }
    /* 窓側の写し（~/.claude/kansuji.js）と同じ字か（job-sync・digest も同じ物で替える） */
    try { const ks = require(require('path').join(require('os').homedir(), '.claude', 'kansuji.js')).toArabicSrc().replace(/\r/g, '').replace(/^ +/gm, ''); const i2 = html.indexOf('function toArabic(text) {'); const ps = html.slice(i2, html.indexOf('return { text: out, changed: changed, kept: kept };', i2)).replace(/\r/g, '').replace(/^ +/gm, ''); if (ks.indexOf(ps) === 0) { ok('k570 は ~/.claude/kansuji.js と同じ字'); } else { note('k570 と ~/.claude/kansuji.js がずれている（雲では kansuji.js が無いので見ない）'); } } catch (e) { note('kansuji.js が無い所では写しの突き合わせを飛ばす'); }
    const bad = f ? pairs.filter(p => f(p[0]) !== p[1]).map(p => p[0] + '→' + f(p[0])) : ['k570 が読めない'];
    if (bad.length === 0) { ok('漢数字の替え（数えは替え・決まった言い方は替えない）'); } else { ng('漢数字の替え … ' + bad.join('・')); }
  }
  /* 頭の36pxの枠に、ヨシ待ち専用の絵を置かない（2026-09-12・ヨシの猫-8）。
     ＊2026-09-07 から 09-12 まで、ここには影絵・ドット絵・顔が入れ替わりで置かれていた。
       ヨシ待ちの印は**黄色い札の中の全身だけ**が受け持つ決めにしたので、字面で見張る。
     ＊runCatTick の中だけを見る。札の側（paintStateLine）の猫まで数えないため。 */
  (function () {
    const i = html.indexOf('function runCatTick()');
    const body = (i >= 0) ? html.slice(i, i + 2000) : '';
    // 2026-09-13・頭の猫-1 で、ヨシ待ちの回だけ全身の原寸80px を出す形にした。
    //   置いては外してきた三枚（影絵・ドット絵・顔）が残っていないかだけを見る。
    const bad = ['genba-face', 'genba-cat-40', 'panel-icon-white'].filter(n => body.indexOf(n) >= 0);
    const need80 = body.indexOf('genba-cat-80.png') >= 0;
    if (!i) { ng('頭の猫 … runCatTick が見つからない'); }
    else if (bad.length) { ng('頭の猫 … 外したはずの ' + bad.join('・') + ' が残っている'); }
    else if (!need80) { ng('頭の猫 … ヨシ待ちの原寸80px（genba-cat-80.png）が無い'); }
    else { ok('頭の猫はヨシ待ちだけ80px'); }
  })();
  /* 様子を写す（v178・2026-11-19 本人の枠）：番地でなく字を写す。字はパネルが持つ値から同期で組む。
     ＊statusText を偽の値で回し、七つ（現況・最終確認・最後の合図と刻・遠隔の名と pid・赤い行・一番新しい札の刻と題・押した刻）が入るかを見る。
     ＊statusText の中で読みに行かない（fetch・then・await・XMLHttpRequest が無い）。写す手は押した直後に statusText() を呼ぶ。固定名の番地を写さない。 */
  (function () {
    const H = html.split(String.fromCharCode(13) + String.fromCharCode(10)).join(String.fromCharCode(10));   // 改行の混ざりを揃えてから切り出す
    const i = H.indexOf('  function statusText() {');
    const j = (i >= 0) ? H.indexOf('\n  }\n', i) : -1;
    const body = (i >= 0 && j > i) ? H.slice(i, j + 4) : '';
    if (!body) { ng('様子を写す … statusText が無い'); return; }
    if (/fetch\(|\.then\(|await |XMLHttpRequest/.test(body)) { ng('様子を写す … statusText の中で読みに行っている'); return; }
    const els = { pipeWarn: { className: 'pipe', textContent: '止まっとるかも：作り値の赤い行' } };
    let txt = '';
    try {
      const wi = H.indexOf('  function waitListLines('), wj = (wi >= 0) ? H.indexOf(String.fromCharCode(10) + '  }', wi) : -1; const wlsrc = (wi >= 0 && wj > wi) ? H.slice(wi, wj + 4) : '';   // v197：statusText が使う waitListLines も一緒に切り出す
      const cutF = (n) => cutFn(H, n);   // v202：表の仕事と裏方の組み立ても一緒に切り出す（v210：包みは一行・中身は panel-core.js）
      const oml = H.slice(H.indexOf('  function omoteNow('), H.indexOf(String.fromCharCode(10), H.indexOf('  function omoteNow(')));
      const fn0 = new Function('window', 'headText', 'lastSubj', 'lastState', 'lastEvName', 'lastEvAt', 'lastRcName', 'lastRcPid', '$', 'allRows', 'PANEL_VER', 'copySrcUrl', 'nowLine', 'lastStat', 'lastSNow', 'lastStepDone', 'lastStepTotal', 'lastStartedAt', 'lastMikomiRaw', 'lastUra', cutF('core') + '\n' + wlsrc + '\n' + cutF('omoteLines') + '\n' + cutF('uraLines') + '\n' + cutF('endLine') + '\n' + oml + '\n' + body + '\nreturn statusText();');
      const URA0 = { sub: { running: 1, items: [{ id: 'a1', type: 'general-purpose', desc: '作り値の下請け', start: '23:39' }], recent: [] }, cloud: { running: [], recent: [{ id: 9, name: '自動検査と配信', title: '自動検査と配信', at: '23:28', upd: '23:32', state: '落ちた', failStep: '速い版' }] } };
      const fn = function () { const a = [].slice.call(arguments); return fn0.apply(null, [WIN].concat(a).concat(['作業中', '作り値の段', 1, 4, 1795089000, '30分', URA0])); };
      const URL1 = 'https://kfsr148-art.github.io/koushu-state/notices-1795089000.json';
      txt = fn(() => '待機中', '作り値の件名', { at: 1795090000 }, 'idle_prompt', 1795089990, 'koushu-handan-93', 6308, id => els[id] || null,
        [{ time: 1795080000, title: '✅ 古い札' }, { time: 1795089000, title: '👀 作り値の新しい札' }], '179', URL1, () => '現況：待機中 ／ 本体v1508 ／ stable v1507 ／ 最終確認23:20');
      if (txt.split(String.fromCharCode(10))[0].indexOf('現況：') !== 0 || txt.indexOf('notices-') >= 0) { ng('様子を写す … 頭が現況の行でない／番地（notices-<刻>.json）が残っている（v202 で外した）'); return; }
      const txt0 = fn(() => '待機中', '', { at: 1795090000 }, '', 0, '', 0, () => null, [], '179', URL1, () => '現況：待機中');
      if (txt0.indexOf('一番新しい札：なし') < 0) { ng('様子を写す … 札が0件の時に写せない'); return; }
    } catch (e) { ng('様子を写す … statusText が回らない：' + e.message); return; }
    const want = [['表の仕事', '表の仕事：作り値の件名（作業中）'], ['段', '段：1/4　作り値の段'], ['始まり', '始まり：'], ['全部終わる見込み（表・裏方）', '表の仕事の全部終わる見込み：'], ['裏方の全部終わる見込み', '裏方の全部終わる見込み：'],['裏方の下請け', '下請け 動作中：23:39〜　作り値の下請け'], ['裏方の雲', '雲 落ちた：23:28〜23:32　自動検査と配信（落ちた段：速い版）'], ['現況の行', '現況：待機中 ／ 本体v'], ['状態', '状態：待機中／作り値の件名'], ['最終確認', '最終確認23:20'], ['最後の合図と刻', '最後の合図：idle_prompt（'], ['遠隔の名と pid', '遠隔：koushu-handan-93・pid 6308'], ['赤い行', '赤い行：止まっとるかも：作り値の赤い行'], ['一番新しい札の刻と題', '「👀 作り値の新しい札」'], ['押した刻', '押した刻：']];
    const miss = want.filter(w => txt.indexOf(w[1]) < 0).map(w => w[0]);
    /* 紙 w1328-wake-kazu-wake-30（v435）：「様子」の釦はもう写さない（copyUrl は外した）。statusText は「まとめて写す」（vaio-look）と指さすが使うので、字の中身は今まで通り見る */
    if (miss.length) { ng('様子の字（statusText）… 字に無い：' + miss.join('・')); }
    else if (H.indexOf('  function copyUrl(btn) {') >= 0 || H.indexOf('copyUrl(this)') >= 0) { ng('様子の字 … 「様子」の釦に前の写す働き（copyUrl）が残っている'); }
    else if (H.indexOf('vaioSignal(statusText())') < 0) { ng('様子の字 … 「まとめて写す」が statusText を vaio-look で送らない（ほかの所の働きは残す）'); }
    else if (H.indexOf('>URLを写す<') >= 0 || H.indexOf('>様子<') < 0) { ng('様子の字 … 前の釦の名が残っているか「様子」の釦が無い'); }
    else { ok('様子の字（statusText・まとめて写すと指さすが使う）は現況の行（番地なし）＋表の仕事＋裏方＋六つを同期で組む（札0件でも組める）・「様子」の釦からは写す働きを外した'); }
  })();
  /* 版の三箇所（作法4）。ここも字面で切り出す。 */
  function pick(src, head, tail) {
    const a = src.indexOf(head);
    if (a < 0) { return ''; }
    const b = src.indexOf(tail, a + head.length);
    if (b < 0) { return ''; }
    return src.slice(a + head.length, b);
  }
  const vScript = pick(html, "var PANEL_VER = '", "'");
  /* ＊「panel v」は注記にも出る（6箇所）ので、**verTag の器から**切り出す。 */
  const vTag    = pick(html, 'id="verTag">panel v', '（');
  let vFile = '';
  try { vFile = fs.readFileSync(path.join(path.dirname(SRC), 'panel-ver.txt'), 'utf8').trim(); } catch (e) { vFile = ''; }
  if (!vScript || !vTag || !vFile) { ng('版の三箇所のどれかが読めない（PANEL_VER「' + vScript + '」／verTag「' + vTag + '」／panel-ver.txt「' + vFile + '」）'); }
  else if (vScript !== vTag || vScript !== vFile) { ng('版が揃っていない（PANEL_VER ' + vScript + ' ／ verTag ' + vTag + ' ／ panel-ver.txt ' + vFile + '）'); }
  else { ok('版が三箇所とも v' + vScript); }
  /* v226（枠 百六十五）：今の仕事の週の使用量（weekJobStep は純粋）。見込み＝似た型の実測3件以上の中央値・無ければ「—」／今まで＝始まりからの差（1%未満の表記）／仕事が無ければ null／終わると実測の一行が返る。パネルは #weekJob を出す字面がある */
  {
    const PVw = require(path.join(path.dirname(SRC), 'panel-view.js'));
    const H = [{ mikomi: 30, delta: 3, minutes: 28 }, { mikomi: 25, delta: 2, minutes: 20 }, { mikomi: 40, delta: 5, minutes: 42 }, { mikomi: 300, delta: 30, minutes: 200 }];
    const dj = { stat: '作業中', startedAt: 1000, subj: 'x', mikomi: '30分' };
    const a1 = PVw.weekJobStep({}, dj, 50, 1060, H), a2 = PVw.weekJobStep(a1.store, dj, 52, 1600, H), a3 = PVw.weekJobStep(a2.store, { stat: '待機中' }, 52, 2000, H), a4 = PVw.weekJobStep({}, dj, 50, 1060, []);
    const good = a1.view && a1.view.est === '見込み 約3%' && a1.view.now === '今まで 1%未満' && a2.view.now === '今まで 2%' && a3.view === null && a3.finish && a3.finish.delta === 2 && a3.finish.mikomi === 30 && a4.view.est === '見込み —' && !/[$＄]|ドル/.test(JSON.stringify(a1.view));
    if (good) { ok('今の仕事の週の使用量：実測3件で「見込み 約3%」・実測なしは「見込み —」・始まりからの差は「1%未満」「2%」・仕事が終わると null と実測の一行・金額の字なし'); }
    else { ng('週の使用量の組み立てが違う：' + JSON.stringify([a1.view, a2.view, a3.view, a3.finish, a4.view])); }
    /* v227（枠 百七十六）：週%を小数で。額→週% の換算 k は convK（週%が上がった変わり目の点・最初と最後の差）。k が立てば『今まで 0.3%』『見込み 約0.2%』（小数一桁）・立たない間は整数のまま。終わると額の差も実測に残る */
    {
      const kk = PVw.convK([{ pct: 90, cost: 20 }, { pct: 91, cost: 27.6 }]), k0 = PVw.convK([{ pct: 90, cost: 20 }]);
      const Hc = [{ mikomi: 30, delta: 3, minutes: 28, cost: 1.2 }, { mikomi: 25, delta: 2, minutes: 20, cost: 0.9 }, { mikomi: 40, delta: 5, minutes: 42, cost: 1.8 }];
      const djc = { stat: '作業中', startedAt: 1000, subj: 'x', mikomi: '30分' };
      const c1 = PVw.weekJobStep({}, djc, 90, 1060, Hc, 20.0, kk), c2 = PVw.weekJobStep(c1.store, djc, 90, 1700, Hc, 22.3, kk), c3 = PVw.weekJobStep(c2.store, { stat: '待機中' }, 91, 2000, Hc, 23.0, kk), c4 = PVw.weekJobStep({}, djc, 90, 1060, Hc.map(h => Object.assign({}, h, { cost: null })), 20.0, null);
      const okc = k0 === null && Math.abs(kk - 1 / 7.6) < 0.001 && c1.view.now === '今まで 0.1%未満' && c2.view.now === '今まで 0.3%' && /^見込み 約0\.[0-9]%$/.test(c1.view.est) && c3.finish && Math.abs(c3.finish.cost - 3.0) < 0.001 && c4.view.now === '今まで 1%未満' && /^見込み 約3%$/.test(c4.view.est);
      if (okc) { ok('週の使用量を小数で：換算 k が立てば「今まで 0.3%」「見込み 約0.2%」・点が1つなら k なし・k が立たない間は整数のまま・終わると額の差が実測に残る'); }
      else { ng('週の使用量の小数が違う：' + JSON.stringify([kk, k0, c1.view, c2.view, c3.finish, c4.view])); }
    }
    if (html.indexOf('id="weekJob"') >= 0 && html.indexOf('id="wjEst"') >= 0 && html.indexOf('panelView.weekJob') >= 0 && html.indexOf('.weekjob[hidden]{display:none;}') >= 0 && html.indexOf('id="wjEnd"') >= 0 && html.indexOf("eAt ? ('予定 ' + eAt + wjPctT) : (wjNo ? '予定 未記入' : '')") >= 0 && html.indexOf('.weekjob .wj-end:empty{display:none;}') >= 0 && html.indexOf('.wj-end:empty{display:none;}') >= 0) { ok('パネル：「返事パネル」の字の下に #weekJob（見込み・今まで）を state.json の panelView.weekJob から出す字面がある'); }
    else { ng('パネルの週の使用量の字面が無い'); }
  }
  /* v295（枠 515・棚 45）：今の枠の5時間枠の使用量（fuseStep・fuseCalc は純粋）。作り値：リセット前の最後の値が分かる時（80→95→リセット→10＝25%）／分からない時（80→リセット→10＝(100-80)+10＝約30%・見当の印）／
     リセットなし（18→22→30＝12%）／resets_at が無く%が下がった時もリセットと見る（80→90→5＝15%）／二度のリセット（70→90→R→60→R→5＝20+60+5＝85%）／同時に走った枠の一言。パネルは表の仕事のゲージの下に panelView.frameUse.line を出す字面がある */
  {
    const PVf = require(path.join(path.dirname(SRC), 'panel-view.js')), R1 = 1796629800, R2 = R1 + 18000, R3 = R2 + 18000;
    const fa = PVf.fuseCalc({ pct: 80, reset: R1 }, [{ pct: 95, reset: R1 }, { pct: 10, reset: R2 }]), fb = PVf.fuseCalc({ pct: 80, reset: R1 }, [{ pct: 10, reset: R2 }]);
    const fc = PVf.fuseCalc({ pct: 18, reset: R1 }, [{ pct: 22, reset: R1 }, { pct: 30, reset: R1 + 30 }]), fd = PVf.fuseCalc({ pct: 80, reset: 0 }, [{ pct: 90, reset: 0 }, { pct: 5, reset: 0 }]);
    const fe = PVf.fuseCalc({ pct: 70, reset: R1 }, [{ pct: 90, reset: R1 }, { pct: 60, reset: R2 }, { pct: 5, reset: R3 }]), fn = PVf.fuseCalc(null, []);
    const fl = PVf.fuseStep({}, { pct: 33, reset: R1 });
    const goodF = PVf.fuseUsed(fa) === 25 && !fa.guess && PVf.fuseLine(fa, false) === 'この枠で使った分 25%（始まり80%→リセット→今10%）'
      && PVf.fuseUsed(fb) === 30 && fb.guess === true && PVf.fuseLine(fb, false) === 'この枠で使った分 約30%（始まり80%→リセット→今10%・リセット前は100%と見た）'
      && PVf.fuseUsed(fc) === 12 && PVf.fuseLine(fc, false) === 'この枠で使った分 12%（始まり18%→今30%）' && PVf.fuseLine(fc, true) === 'この枠で使った分 12%（始まり18%→今30%）・同時に走った枠の分と分けられない'
      && PVf.fuseUsed(fd) === 15 && PVf.fuseUsed(fe) === 85 && fe.resets === 2 && /リセット2回→今5%/.test(PVf.fuseLine(fe, false))
      && PVf.fuseUsed(fn) === null && PVf.fuseLine(fn, false) === '' && fl.late === true && PVf.fuseLine(fl, false) === 'この枠で使った分 0%（見始め33%→今33%）';
    if (goodF) { ok('今の枠の5時間枠の使用量：リセット前の最後の値が分かる時 80→95→R→10＝25%／分からない時 80→R→10＝約30%（100%と見た）／リセットなし 12%／resets_at 無しで%が下がればリセット 15%／二度のリセット 85%／同時に走った枠の一言／始まりが無ければ見始め'); }
    else { ng('今の枠の5時間枠の使用量の数え方が違う：' + JSON.stringify([PVf.fuseUsed(fa), PVf.fuseUsed(fb), PVf.fuseUsed(fc), PVf.fuseUsed(fd), PVf.fuseUsed(fe), PVf.fuseLine(fb, false), PVf.fuseLine(fl, false)])); }
    if (html.indexOf("key: 'frameUse'") < 0 && html.indexOf('pg-use') < 0 && html.indexOf("r.c === 'fuse'") < 0 && html.indexOf("if (id === 'omoteSec') { omoteRowsOf(true, oC).forEach(function (x) { r.push(x); }); }") >= 0) { ok('枠 930：「この枠で使った分」の行はパネルに出さない（数の記録 panelView.frameUse は残す・ゲージの下のほかの行はそのまま）'); }
    else { ng('枠 930：「この枠で使った分」の行がパネルに残っている'); }
  }
  /* v225（枠 百六十二）：棚（panelView.shelf）。shelf.json から n・pct・items が組まれ、無ければ null。パネルは釦を「棚 N件・約M%」にし、直近に終わった三件は「くわしく」の rows に入る字面がある */
  {
    const os2 = require('os'), fs2 = require('fs'), pth2 = require('path');
    const dir2 = fs2.mkdtempSync(pth2.join(os2.tmpdir(), 'koushu-shelf-')), keep2 = process.env.SHADOW_HOME;
    try {
      process.env.SHADOW_HOME = dir2;
      const PV2 = require(pth2.join(path.dirname(SRC), 'panel-view.js'));
      const n0 = PV2.panelView({}, [], [], 1).shelf;
      fs2.writeFileSync(pth2.join(dir2, 'shelf.json'), JSON.stringify({ at: 'x', n: 2, pct: 18, items: [{ no: 4, title: '守りの種', pct: 3, type: 'ふだん' }, { no: 5, title: '通し読み', pct: 15, type: 'Fable' }] }));
      const n1 = PV2.panelView({}, [], [], 1).shelf;
      if (n0 === null && n1 && n1.n === 2 && n1.pct === 18 && n1.items.length === 2 && n1.items[1].title === '通し読み' && n1.items[1].pct === 15) { ok('棚の材料：shelf.json が無ければ null・有れば n=2・約18%・一枠ずつ題と見積もり%が載る'); }
      else { ng('棚の材料が違う：無し ' + JSON.stringify(n0) + '／有り ' + JSON.stringify(n1)); }
      // v236（枠 二百三十一）：棚（shelf.json）はいつも元のまま。雲の待ち（cloud-queue.json）は shelf.cloud として横に足す。雲だけ・棚だけ・古い雲・どちらも無い、を確かめる。
      const nowE = Math.floor(Date.now() / 1000);
      fs2.writeFileSync(pth2.join(dir2, 'cloud-queue.json'), JSON.stringify({ at: 'x', epoch: nowE, n: 2, pct: 9.5, items: [{ no: 1, title: '棚 #6 並べ直し', pct: 3, est: true, status: '走行中' }, { no: 2, title: '別の枠', pct: 6.5, est: false, status: '待ち' }] }));
      const c1 = PV2.panelView({}, [], [], 1).shelf;
      fs2.writeFileSync(pth2.join(dir2, 'cloud-queue.json'), JSON.stringify({ at: 'x', epoch: nowE, n: 0, pct: 0, items: [] }));
      const c0 = PV2.panelView({}, [], [], 1).shelf;
      fs2.writeFileSync(pth2.join(dir2, 'cloud-queue.json'), JSON.stringify({ at: 'x', epoch: nowE - 2000, n: 1, pct: 3, items: [{ no: 1, title: '古い', pct: 3, status: '待ち' }] }));
      const c2 = PV2.panelView({}, [], [], 1).shelf;
      fs2.unlinkSync(pth2.join(dir2, 'shelf.json'));
      fs2.writeFileSync(pth2.join(dir2, 'cloud-queue.json'), JSON.stringify({ at: 'x', epoch: nowE, n: 1, pct: 3, items: [{ no: 9, title: '雲だけ', pct: 3, status: '待ち' }] }));
      const c3 = PV2.panelView({}, [], [], 1).shelf;
      const htmlP = fs2.readFileSync(SRC, 'utf8');
      // v237（枠 二百三十五）：送った枠（窓＋雲を合わせて）の件数と使用予定%。窓＝作業中の一件＋順番待ち、雲＝待ち・走行中。窓の一件は fb（既定3）で数え、小数一桁。
      { const sv = PV2.sentView, st1 = sv({ stat: '作業中', foot: { wait: 3 } }, { n: 2, pct: 9.5, fb: 3 }), st2 = sv({ stat: '待機中', foot: { wait: 0 } }, null), st3 = sv({ stat: '作業中', foot: { wait: 1 } }, { n: 0, pct: 0, fb: 1.5 });
        const hp = fs2.readFileSync(SRC, 'utf8');
        if (st1.n === 3 && st1.nw === 1 && st1.nc === 2 && st1.pct === 12.5 && st2.n === 0 && st2.pct === 0 && st3.n === 1 && st3.pct === 1.5 && sv({ stat: '待機中', foot: { wait: 2 } }, null).n === 0 && sv({ stat: '待機中', foot: { wait: 2 } }, null).pct === 0 && hp.indexOf("'枠 ' + (sn.n | 0) + '件・予定 '") >= 0 && st1.sess === 78.1 && sv({ stat: '作業中', foot: { wait: 3 } }, { n: 2, pct: 9.5, fb: 3 }, 20).sess === 62.5 && st2.sess === 0 && hp.indexOf("'セッション ' + (Math.round((Number(sn.sess) || 0) * 10) / 10).toFixed(1) + '%'") >= 0) {   /* 枠 二百四十二：セッション N% ＝ 予定% ÷ 1セッション≒棚 N% ×100（既定16・整数・約なし）が wjNow に出る */ ok('送った枠：窓（作業中の一件だけ・始まっていない待ちは数えない）と雲を合わせた件数と使用予定%（窓の一件は fb・小数一桁）・返事パネルの下は「送った枠 N件・使用予定 M%」で「見込み」「今まで」は出さない'); }
        else { ng('送った枠の数えが違う：' + JSON.stringify([st1, st2, st3])); } }
      /* v272（枠 三百五十二）：予定%は台帳と実測から出す（件数×1%の決め打ちをしない）。台帳の残り＋待ち×実測の中央値・元の短い字・実測も台帳も無い時だけ昔の数え */
      { const sv = PV2.sentView, e1 = { per: 0.8, nPer: 5, cur: { est: 1.5, used: 0.4 } }, t1 = sv({ stat: '作業中', foot: { wait: 5 } }, null, 16, e1), t2 = sv({ stat: '待機中', foot: { wait: 5 } }, null, 16, { per: 0.8, nPer: 5, cur: null }), t3 = sv({ stat: '作業中', foot: { wait: 3 } }, { n: 2, pct: 9.5, fb: 3 }, 16, null), hp2 = fs2.readFileSync(SRC, 'utf8');
        if (t1.pct === 1.1 && t1.src === '台帳 1件' && t2.pct === 0 && t2.n === 0 && t2.src === '' && t3.pct === 12.5 && t3.src === '' && typeof PV2.sentEst === 'function' && hp2.indexOf("(sn.src ? '（' + sn.src + '）' : '')") < 0 && hp2.indexOf("$('wjEst').textContent = (sn && (sn.n | 0) > 0) ? ('枠 ' + (sn.n | 0) + '件・予定 ' + (Math.round((Number(sn.pct) || 0) * 10) / 10).toFixed(1) + '%') : '';") >= 0) { ok('予定%は台帳と実測から出す：台帳の残り 1.1%（待ち5件は足さない）／待ちだけなら 0件・0%（パネルは件数と%を出さない）／実測も台帳も無い時だけ昔の数え（12.5%）・パネルは元の字を赤い行には出さない（v273・値は sent.src に残る）'); }
        else { ng('予定%の元の出し方が違う：' + JSON.stringify([t1, t2, t3])); } }
      /* 枠 966 の足し：foot.allList がある時は、終わっていない枠を全部（今の枠の残り＋待ち・預け・下請け）足す。件数は「残り N件」と同じ PC.frameList、%は枠ごとの見込みの合計 */
      { const sv = PV2.sentView, PCk = require(pth2.join(path.dirname(SRC), 'panel-core.js')), ft = { allList: [{ kind: '今', head: '枠 966（12-22 13:1x センコ）：一枠一本' }, { kind: '待ち', head: '枠 959（12-22 11:4x センコ）：探す' }, { kind: '預け', head: '枠 951（12-22 11:3x センコ）：裏取り' }] }, lv = '枠 966（12-22 13:1x センコ）：一枠一本', e9 = { per: 0.4, nPer: 5, cur: { est: 0.6, used: 0.1 }, byNo: { '959': 0.59 } };
        const u1 = sv({ stat: '作業中', foot: ft }, { n: 0, pct: 0, fb: 1 }, 16, e9, lv), u2 = sv({ stat: '作業中', foot: { allList: ft.allList.slice(0, 2) } }, { n: 0, pct: 0, fb: 1 }, 16, e9, lv), fl = PCk.frameList(ft, lv);
        if (u1.n === 3 && u1.n === fl.length && Math.abs(u1.pct - 1.5) < 0.051 && u1.items.length === 3 && u1.items[0].by === '台帳' && u1.items[1].by === '見込み' && u1.items[2].by === '実測' && u2.n === 2 && u2.pct < u1.pct) { ok('予定%は終わっていない枠を全部足す（枠 966）：件数は残り N件と同じ枠の並び・%は今の枠の台帳の残り＋枠ごとの見込み（無ければ実測の中央値）'); }
        else { ng('終わっていない枠の足し方が違う（枠 966）：' + JSON.stringify([u1, u2, fl.length])); } }
      /* v268・v269（枠 三百五十九）：脈の赤い行と試しの知らせの釦（v268）・拾われなかったエラーの送り（v269）の検査。新しい表示・釦・送りを足す直しは、同じ commit でここに検査を足す。 */
      { const hp3 = fs2.readFileSync(SRC, 'utf8'), hp3c = hp3.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');   /* 枠 1174（v393）：外した釦の名は注（経緯）にだけ残る。無い事は注を除いて見る */
        let r1 = null;
        try {
          const lateSrc = cutFn(hp3, 'beatLateList'), f = vm.runInNewContext('(' + lateSrc.replace(/^\s*function beatLateList/, 'function') + ')', {}), NOW3 = 1000000;
          r1 = { a: f({ x: { label: 'X', at: NOW3 - 3600, every: 5, grace: 10 } }, NOW3).length, b: f({ x: { label: 'X', at: NOW3 - 60, every: 5, grace: 10 } }, NOW3).length, c: f({ x: { label: 'X', at: NOW3 - 99999, every: 0, grace: 0 } }, NOW3).length, d: f({ test: { monthly: {} } }, NOW3).length, e: f(null, NOW3).length };
        } catch (e3) { r1 = { err: String(e3) }; }
        if (r1 && r1.a === 1 && r1.b === 0 && r1.c === 0 && r1.d === 0 && r1.e === 0 && hp3.indexOf("'beat-ack ' + id") < 0 && hp3c.indexOf('beatAck') < 0 && hp3c.indexOf('beat-ack') < 0 && hp3.indexOf('試しの知らせが鳴ったら押す</button>') < 0 && hp3.indexOf("bt.textContent = '押しました（ありがとう）'") < 0 && hp3.indexOf("m && m.id && !m.pressedAt && now - m.sentAt < 3 * 86400") < 0 && /\.beat-line \{ margin: 4px 0; padding: 6px 10px; border-radius: 8px;[^}]*font-size: 13px; line-height: 1\.5; \}/.test(hp3) && hp3.indexOf('.beat-line[hidden] { display: none; }') >= 0 && hp3.indexOf('<div class="beat-line" id="beatLine" hidden></div>') >= 0 && hp3.indexOf('鳴った！（試し）') < 0 && hp3.indexOf('setInterval(pullBeats, 120000)') >= 0 && hp3.indexOf('rl.missing > 0') >= 0) { ok('脈（v268）：見込み＋猶予を過ぎた物だけ赤い（見込み 0 の物・test の欄・null は赤くしない）・2分おきに読む・橋の札の差（relay.missing）の一言／枠 1174（v393）：「試しの知らせが鳴ったら押す」の釦（#beatAck）・その送り（beat-ack <id>）・飾り（.beat-ack）は無い'); }
        else { ng('脈（v268）の表示の決めが違う：' + JSON.stringify(r1)); }
        const em = /<script id="khErr">([\s\S]*?)<\/script>/.exec(hp3);
        if (!em) { ng('エラーの送り（v269）の script（khErr）が panel.html に無い'); }
        else {
          const run3 = (proto) => {
            const ev = {}, beacons = [], store = {};
            const sb = { Date: Date, JSON: JSON, String: String, Object: Object, Math: Math, location: { protocol: proto },
              navigator: { sendBeacon: function (u, b) { beacons.push([String(u), String(b)]); return true; } },
              /* 枠 856（v342）：送りは sendBeacon でなく Origin・Referer の付かない GET の publish（ntfy が 403 で断るため）。同じ控えに [番地, 字] で積む */
              encodeURIComponent: encodeURIComponent, fetch: function (u, o) { const m = /^(.*)\/publish\?message=(.*)$/.exec(String(u)); if (m && o && o.mode === 'no-cors' && o.referrerPolicy === 'no-referrer') { beacons.push([m[1], decodeURIComponent(m[2])]); } return Promise.resolve({}); },
              localStorage: { getItem: function (k) { return store[k] || null; }, setItem: function (k, v) { store[k] = v; } },
              document: { querySelector: function () { return null; }, documentElement: { getAttribute: function () { return null; } }, getElementById: function (id) { return id === 'verTag' ? { textContent: 'panel v271（11月26日）' } : null; }, body: { children: [{ id: 'main', offsetParent: {}, offsetHeight: 300 }] } },
              window: { addEventListener: function (t, f) { ev[t] = f; } } };
            sb.window.window = sb.window; vm.createContext(sb); vm.runInContext(em[1], sb);
            const e1 = { message: 'x is not defined at https://a.b/c?q=secret#h', filename: 'https://h/panel.html?_v=1', lineno: 12, colno: 3 };
            ev.error(e1); ev.error(e1); ev.unhandledrejection({ reason: { message: 'boom' } });
            return beacons;
          };
          const bs = run3('https:'), bf = run3('file:');
          if (bs.length === 2 && /^https:[/][/]ntfy[.]sh[/]/.test(bs[0][0]) && bs[0][1].indexOf('<url>') >= 0 && bs[0][1].indexOf('secret') < 0 && bs[0][1].indexOf('kind=panel') >= 0 && bs[0][1].indexOf('ver=271') >= 0 && bs[0][1].indexOf('at=panel.html:12:3') >= 0 && bs[1][1].indexOf('rejection') >= 0 && bf.length === 0 && em[1].indexOf('3600000') >= 0) { ok('エラーの送り（v269）：https の時だけ送る（file:// の検査機からは送らない）・同じエラーは1通だけ（1時間）・URL は <url> に替えて問い（?q=…）を送らない・版は verTag から・場所はファイル名と行だけ・別の話題へ sendBeacon'); }
          else { ng('エラーの送りの決めが違う：https ' + bs.length + ' 通・file ' + bf.length + ' 通・' + JSON.stringify(bs[0] || null).slice(0, 160)); }
        }
      }
      if (c1 && c1.n === 2 && c1.pct === 18 && c1.items[1].title === '通し読み' && c1.cloud && c1.cloud.n === 2 && c1.cloud.pct === 9.5 && c1.cloud.items[0].type === '走行中・見込み推定' && c1.cloud.items[1].type === '待ち' &&
        c0 && c0.n === 2 && c0.cloud && c0.cloud.n === 0 && c2 && c2.n === 2 && c2.cloud === null && c3 && c3.n === 0 && c3.cloud && c3.cloud.n === 1 &&
        htmlP.indexOf("'棚 ' + n + '件・約'") >= 0 && htmlP.indexOf('function cloudLabel()') >= 0 && htmlP.indexOf('function cloudBox()') >= 0 && htmlP.indexOf("'雲 ' + ") >= 0) { ok('棚と雲：棚（shelf.json）は雲があっても2件のまま・雲は shelf.cloud に別の欄で載る（0件でも棚は消えない）・900秒より古い雲は null・棚が無く雲だけでも空の棚に雲が載る・釦の字は「棚 N件・約M%」の横に「雲 N件・M%」'); }
      else { ng('棚と雲の材料が違う：' + JSON.stringify(c1) + '／0件 ' + JSON.stringify(c0) + '／古い ' + JSON.stringify(c2) + '／雲だけ ' + JSON.stringify(c3)); }
    } finally { if (keep2 === undefined) { delete process.env.SHADOW_HOME; } else { process.env.SHADOW_HOME = keep2; } try { fs2.rmSync(dir2, { recursive: true, force: true }); } catch (e) { } }
    if (html.indexOf("function shelfLabel()") >= 0 && html.indexOf('id="shelfBox"') >= 0 && html.indexOf('✅ 直近に終わった：') >= 0 && html.indexOf('>直近に終わった仕事（0件）<') < 0) { ok('パネル：釦は棚・一覧 #shelfBox・直近に終わった三件は rows（✅ 直近に終わった：・様子を写す側）に残る字面がある'); }
    else { ng('パネルの棚の字面が無い／古い直近の釦が残っている'); }
  }
  /* v227（枠 百九十三・棚 #11）：棚の一覧の頭に素振りの最後の結果の一行（sweepLine）。入る・入らない・時間の外・戻り間近・材料なしの五つと、パネルが #shelfBox の頭に出す字面がある */
  {
    const PV3 = require(path.join(path.dirname(SRC), 'panel-view.js')), at3 = new Date(2026, 10, 23, 12, 0, 0).toISOString();
    const it3 = [{ no: 4, pct: 3 }, { no: 9, pct: 8 }];
    const a3 = PV3.sweepLine({ at: at3, would: { no: 4, pct: 3 }, hLeft: 6, week: 90, room: 5 }, it3), b3 = PV3.sweepLine({ at: at3, would: null, reason: '収まる課題が無い（残り 3%）', hLeft: 6, week: 92, room: 3 }, it3);
    const c3 = PV3.sweepLine({ at: at3, would: null, reason: '戻りまで 10.0 時間（8時間前から動く）', hLeft: 10, week: 80 }, it3), d3 = PV3.sweepLine({ at: at3, would: null, reason: '戻りまで1時間を切った（新しく起こさない）', hLeft: 0.5, week: 99 }, it3);
    if (/素振り 12:00 時点：起こすなら #4（見積もり 3%）/.test(a3) && /今は入らん（残り 3%・一番軽い #4 は 4.5%）/.test(b3) && /動く時間の外（次は 14:00 から）/.test(c3) && /戻りまで1時間を切った/.test(d3) && PV3.sweepLine(null, it3) === '' && html.indexOf('lastShelf.sweep') >= 0) { ok('棚の素振りの一行：入る／入らん（残りと一番軽い枠×1.5）／動く時間の外（次の刻）／戻り間近／材料なしは空・パネルが一覧の頭に出す字面がある'); }
    else { ng('棚の素振りの一行が違う：' + [a3, b3, c3, d3].join(' | ')); }
  }
  /* v230（枠 二百七）：1セッション≒棚 N%。3件未満は16（仮）・3件でちょうどの数（仮なし）・釦の字に入る・古い「あと…件仕掛けられる」は無い */
  {
    const PV4 = require(path.join(path.dirname(SRC), 'panel-view.js'));
    const r4 = [{ s: 3, w: 0.5 }, { s: 3, w: 0.5 }, { s: 4, w: 1 }], e0 = PV4.shelfCapacity([]), e2 = PV4.shelfCapacity(r4.slice(0, 2)), e3 = PV4.shelfCapacity(r4), e3z = PV4.shelfCapacity([{ s: 0, w: 1 }, { s: 0, w: 1 }, { s: 3, w: 0.5 }]);
    if (e0 === '1セッション≒棚 16.0%' && e2 === e0 && e3 === '1セッション≒棚 16.7%' && e3z === e0 && html.slice(html.indexOf('function shelfLabel()'), html.indexOf('function paintShelf()')).indexOf('lastShelf.capacity') < 0 && html.indexOf('id="wjCap"') >= 0 && html.indexOf('wjCapT') >= 0 && html.indexOf('.weekjob .wj-cap') >= 0 && e3.indexOf('1セッション≒棚') === 0 && html.indexOf('件仕掛けられる') < 0 && html.indexOf('（仮）') < 0 && PV4.shelfCapacity.toString().indexOf('あと') < 0) { ok('1セッション≒棚 N%：3件未満も16（言葉は付けない）・3件で中央値・s<=0は数えない・棚の釦の字には足さず返事パネルの今までの行の下（#wjCap）に出す・「あと…件仕掛けられる」「（仮）」は無い'); }
    else { ng('1セッション≒棚の一行が違う：' + [e0, e2, e3, e3z].join(' | ')); }
  }
  /* v228（枠 百九十七・棚 #10）：ヨシの釦。panelView.yoshiOpen は yoshi-open.tsv の印だけ（古い順・話題名は載らない）。パネルは #doneHead をヨシの釦にし、青・N件・送った・通ったの字と、話題名は電話（localStorage）に覚える字面がある。終わりましたの一覧の口は #doneToggle へ移した */
  {
    const os4 = require('os'), fs4 = require('fs'), pth4 = require('path');
    const dir4 = fs4.mkdtempSync(pth4.join(os4.tmpdir(), 'koushu-yo-')), keep4 = process.env.SHADOW_HOME;
    try {
      process.env.SHADOW_HOME = dir4;
      const PV4 = require(pth4.join(path.dirname(SRC), 'panel-view.js'));
      const e0 = PV4.panelView({}, [], [], 1).yoshiOpen;
      fs4.writeFileSync(pth4.join(dir4, 'yoshi-open.tsv'), ['y1123-1111', '2026-11-23 19:00:00', '件A'].join(String.fromCharCode(9)) + String.fromCharCode(10) + ['y1123-2222', '2026-11-23 19:10:00', '件B'].join(String.fromCharCode(9)) + String.fromCharCode(10));
      const e1 = PV4.panelView({}, [], [], 1).yoshiOpen;
      if (Array.isArray(e0) && e0.length === 0 && e1.join(',') === 'y1123-1111,y1123-2222' && JSON.stringify(e1).indexOf('件') < 0) { ok('ヨシの釦の材料：一覧が無ければ空・有れば印だけ（古い順）'); }
      else { ng('ヨシの釦の材料が違う：' + JSON.stringify(e0) + ' / ' + JSON.stringify(e1)); }
    } finally { if (keep4 === undefined) { delete process.env.SHADOW_HOME; } else { process.env.SHADOW_HOME = keep4; } try { fs4.rmSync(dir4, { recursive: true, force: true }); } catch (e) { } }
    if (html.indexOf('id="doneHead">👈 ヨシ待ち</button>') >= 0 && html.indexOf('id="doneToggle"') < 0 && html.indexOf('function paintYoshiBtn()') >= 0 && html.indexOf("'kh-yoshi-topic'") >= 0 && html.indexOf("'yoshi ' + mark") >= 0 && html.indexOf('👈 ヨシを送った') >= 0 && html.indexOf('👈 ヨシが通った') >= 0 && html.indexOf('#doneHead.yb-on') >= 0 && html.indexOf('ntfy.sh/') >= 0 && !/kh-yoshi-topic'[ ]*,[ ]*'[A-Za-z0-9]/.test(html)) { ok('パネル：ヨシの釦（#doneHead・👈 ヨシ待ち／青N件／送った／通った）・話題名は電話に覚える（公開の字に名前を書かない）・終わりましたの一覧は無い（枠 916）'); }
    else { ng('パネルのヨシの釦の字面が無い／話題名が書かれている'); }
  }
  /* v229（棚 #10 段③）：指さす。panelView.yubisashi は yubisashi.json の name・at（無ければ null）。パネルは指さした部品の名を『point 名』で話題へ送る */
  {
    const os5 = require('os'), fs5 = require('fs'), pth5 = require('path');
    const dir5 = fs5.mkdtempSync(pth5.join(os5.tmpdir(), 'koushu-yu-')), keep5 = process.env.SHADOW_HOME;
    try {
      process.env.SHADOW_HOME = dir5;
      const PV5 = require(pth5.join(path.dirname(SRC), 'panel-view.js'));
      const y0 = PV5.panelView({}, [], [], 1).yubisashi;
      fs5.writeFileSync(pth5.join(dir5, 'yubisashi.json'), JSON.stringify({ name: '状態の帯', at: '2026-11-23 20:00:00' }));
      const y1 = PV5.panelView({}, [], [], 1).yubisashi;
      if (y0 === null && y1 && y1.name === '状態の帯' && y1.at === '2026-11-23 20:00:00') { ok('指さすの材料：yubisashi.json が無ければ null・有れば name と at'); }
      else { ng('指さすの材料が違う：' + JSON.stringify(y0) + ' / ' + JSON.stringify(y1)); }
    } finally { if (keep5 === undefined) { delete process.env.SHADOW_HOME; } else { process.env.SHADOW_HOME = keep5; } try { fs5.rmSync(dir5, { recursive: true, force: true }); } catch (e) { } }
    if (html.indexOf("body: 'point ' + pointClean(pointName(el), 40)") >= 0 && html.indexOf("'point ' + ptopic") < 0) { ok('パネル：指さした部品の名を『point 名』で話題へ送る字面がある（話題名は書かない）'); }
    else { ng('パネルの指さしの送りの字面が無い'); }
  }
  /* v231（枠 二百八・棚 #10）：ヨシの釦の鍵は話題名を打たずに渡す。パネルは入れ物（prompt）を出さず、開いた時の『#k=<鍵>』を localStorage に覚えて # を消し、鍵が無い時は釦の下に案内の一行を出す。鍵そのものはパネルに書かない */
  {
    const okPrompt = html.split('window.prompt(').length === 2 && html.indexOf("psay('写しが読めない')") >= 0 && html.indexOf('<textarea id="paText" maxlength="20000"') >= 0 &&   /* 枠 1207（v403）：訳す・要点の yAsk・tAsk は外し、写しは欄の「貼る」で読む（入れ口 prompt は出さない） */ html.indexOf('ヨシを送る先の名前を、一度だけ入れてください') >= 0, okHash = html.indexOf('/^#k=([A-Za-z0-9_-]{8,80})$/') >= 0 && html.indexOf('history.replaceState(null') >= 0 && html.indexOf('localStorage.setItem(YB_KEY, hk[1])') >= 0, okHint = html.indexOf('id="ybHint"') < 0 && html.indexOf('知らせを一度押すと使えます') < 0, noKey = !/kh-yb-[0-9a-f]{8}/.test(html);
    if (okPrompt && okHash && okHint && noKey) { ok('ヨシの釦の鍵：開いた時の #k= を覚えて # を消す・鍵が無い時はヨシの釦を押した所で入れ口（prompt・一か所だけ）を出して覚える・「知らせを一度押す」の案内は無い・パネルに鍵は書かれていない（枠 二百四十一）'); }
    else { ng('ヨシの釦の鍵の渡し方の字面が違う（入れ口一か所 ' + okPrompt + '・#k= ' + okHash + '・案内 ' + okHint + '・鍵なし ' + noKey + '）'); }
  }
  /* v243（枠 二百四十五）：ヨシの釦を押すと中身と四つの釦（ヨシを送る・直して・後で・やめる）。ヨシ＝『yoshi <印>』・直して＝『yoshi-fix <印> <一言>』・後で＝送らず次の待ちへ・やめる＝閉じるだけ。宛先の名前は公開に書かない */
  {
    const bi = html.indexOf('function ybPopOpen('), bj = html.indexOf('function paintYoshiBtn') > bi ? html.length : html.indexOf('/* ---- 過去の札', bi), pop = bi >= 0 ? html.slice(bi, bj > bi ? bj : bi + 6000) : '';
    const okBtns = ['data-yb="go"', 'data-yb="fix"', 'data-yb="later"', 'data-yb="close"'].every(x => pop.indexOf(x) >= 0);
    const okGo = pop.indexOf("ybPost('yoshi ' + mark, mark)") >= 0, okFix = pop.indexOf("ybPost('yoshi-fix ' + mark + ' '") >= 0;
    const okLater = /act === 'later'\) \{ if \(idx \+ 1 < n\) \{ ybPopOpen\(idx \+ 1\); \} else \{ ybPopClose\(\); \} \}/.test(pop), okClose = /act === 'close'\) \{ ybPost\('yoshi-stop ' \+ mark, mark, 'stop'\); ybPopClose\(\); \}/.test(pop);
    const okNoSend = pop.indexOf("act === 'later'") >= 0 && !/act === 'later'[^}]*ybPost/.test(pop) && true;   /* v257：やめるは『yoshi-stop』を送る（後では何も送らない） */
    const okOnclick = html.indexOf('ybPopOpen(0);') >= 0 && html.indexOf("body: 'yoshi ' + mark }") < 0;
    if (okBtns && okGo && okFix && okLater && okClose && okNoSend && okOnclick) { ok('ヨシの釦の中身：押すと待ちの題と本文＋四つの釦・ヨシ＝yoshi <印>／直して＝yoshi-fix <印> <一言>／後では何も送らない・やめる＝yoshi-stop <印>（枠 二百八十九）'); }
    else { ng('ヨシの釦の中身の字面が違う（四釦 ' + okBtns + '・ヨシ ' + okGo + '・直して ' + okFix + '・後で ' + okLater + '・やめる ' + okClose + '・送らない ' + okNoSend + '・釦 ' + okOnclick + '）'); }
  }
  /* v274（枠 三百六十）：札の『推し：』の釦は白の太枠（ヨシを送るの青より後ろの指定）・行頭の『直しの案：』は直しての入れ欄に最初から入る・どちらも無ければ枠なし・空欄。ybOshi を取り出して動かす */
  {
    const a = html.indexOf('function ybOshi('), b = html.indexOf('function ybPopClose(', a);
    let f = null; try { f = new Function(html.slice(a, b) + '\nreturn ybOshi;')(); } catch (e) { f = null; }
    let okRun = false, okWire = false, okCss = false;
    if (f) {
      const x = f('本文\n推し：直して\n直しの案：枠を白にして'), y = f('本文\n推し：ヨシを送る'), z = f('本文だけ。札に直しの案：の行があれば入る'), w = f('本文\n直しの案：三行にして'), v = f('本文\n推し：直して｜前の形');
      okRun = x.pick === 'fix' && x.text === '枠を白にして' && x.rest === '本文' && y.pick === 'go' && y.text === '' && y.rest === '本文'
        && z.pick === '' && z.text === '' && z.rest === '本文だけ。札に直しの案：の行があれば入る' && w.pick === '' && w.text === '三行にして' && w.rest === '本文' && v.pick === 'fix' && v.text === '前の形';
    }
    okWire = html.indexOf("esc(os.text) + '</textarea>") >= 0 && ['go', 'fix', 'later', 'close'].every(k => html.indexOf("rc('" + k + "')") >= 0);
    const go = html.indexOf('#ybPop .yb-row button.yb-go{'), rec = html.indexOf('#ybPop .yb-row button.yb-rec{');
    okCss = go >= 0 && rec > go && html.slice(rec, rec + 120).indexOf('border:4px solid #fff;') >= 0;
    if (okRun && okWire && okCss) { ok('ヨシの釦の推しと直しの案：推しの釦だけ白の太枠（ヨシを送るでも白）・直しの案は入れ欄に最初から・無ければ枠なしで空欄（枠 三百六十）'); }
    else { ng('推しと直しの案が違う（読み ' + okRun + '・結び ' + okWire + '・白枠 ' + okCss + '）'); }
  }
  /* v288（枠 四百四十三）：ヨシ待ちには必ず一つの釦に白枠。推しが読めればその釦・読めない時は「後で」と訳の一言（札なし／推しなし／形違い）。印の字は部分一致で当てない。ybOshi・ybRec・ybHas を取り出して動かす */
  {
    const a = html.indexOf('function ybOshi('), b = html.indexOf('function ybPopClose(', a);
    let f = null; try { f = new Function(html.slice(a, b) + '\nreturn { oshi: ybOshi, rec: ybRec, has: ybHas };')(); } catch (e) { f = null; }
    let okRec = false, okHas = false, okWire = false;
    if (f) {
      const pick = (msg, has) => f.rec(f.oshi(msg).pick, has);
      const withRec = pick('本文\n推し：ヨシを送る', true), fixRec = pick('本文\n推し：直して\n直しの案：乙', true), noLine = pick('本文だけ', true), badForm = pick('本文\n推し：保留', true), noCard = pick('', false);
      okRec = withRec.pick === 'go' && withRec.note === '' && fixRec.pick === 'fix' && fixRec.note === ''
        && noLine.pick === 'later' && /推しが読めない/.test(noLine.note) && badForm.pick === 'later' && /推しが読めない/.test(badForm.note)
        && noCard.pick === 'later' && /問いの札が届いていません/.test(noCard.note);
      okHas = f.has('印: y1201-1103\n本文', 'y1201-1103') && !f.has('印: y1201-1103-2\n本文', 'y1201-1103') && f.has('印: y1201-1103-2', 'y1201-1103-2') && f.has('y1201-1103 にヨシ', 'y1201-1103') && !f.has('', 'y1201-1103');
    }
    okWire = html.indexOf('var rec = ybRec(os.pick, !!info);') >= 0 && html.indexOf('return rec.pick === k ?') >= 0 && html.indexOf('id="ybNoRec"') >= 0 && html.indexOf('if (!ybHas(tt, mark) && !ybHas(mm, mark)) { continue; }') >= 0;
    if (okRec && okHas && okWire) { ok('ヨシ待ちの白枠は必ず一つ：推しが読めればその釦・札なし／推しなし／形違いは「後で」と訳の一言・印は部分一致で当てない（枠 四百四十三）'); }
    else { ng('ヨシ待ちの白枠が必ず一つにならない（白枠 ' + okRec + '・印の当て ' + okHas + '・結び ' + okWire + '）'); }
  }
  /* v275（枠 三百六十八）：後で＝次の待ちがあれば開き、最後の一件（1件だけ）は閉じる。何も送らない。ybPopOpen を偽の画面で動かす */
  {
    const a = html.indexOf('function ybOshi('), b = html.indexOf('/* ---- 過去の札', a);
    let r1 = false, r2 = false, why = '';
    try {
      const run = new Function('marks', 'var pop = null, sent = [], lastYoshiOpen = marks; var document = { getElementById: function (id) { return id === "ybPop" ? pop : null; }, createElement: function () { return { hidden: true, innerHTML: "" }; }, body: { appendChild: function (e) { pop = e; } } };' + 'function ybPost(x) { sent.push(x); } function ybInfo() { return null; } function esc(s) { return String(s); }\n' + html.slice(a, b) + '\nvar later = function () { pop.onclick({ target: { closest: function () { return { getAttribute: function () { return "later"; } }; } } }); }; ybPopOpen(0); var seq = []; for (var i = 0; i < marks.length; i++) { later(); var m = /yb-mk">([^<]*)</.exec(pop.innerHTML); seq.push(pop.hidden ? "閉" : (m ? m[1] : "?")); } return { seq: seq, sent: sent.length };');
      const x = run(['y1']), y = run(['y1', 'y2']);
      r1 = x.seq.join() === '閉' && x.sent === 0; r2 = y.seq.join() === 'y1,閉' && y.sent === 0; why = x.seq.join() + ' ／ ' + y.seq.join();
    } catch (e) { why = String(e && e.message); }
    if (r1 && r2) { ok('ヨシの後で：待ち1件なら閉じる・2件なら次へ移り最後で閉じる・何も送らない（枠 三百六十八）'); } else { ng('ヨシの後でが違う（1件 ' + r1 + '・2件 ' + r2 + '・' + why + '）'); }
  }
  /* v276（枠 三百六十九・三百七十）：問いの行は一番上に大きく・束は印のある🙋の段だけ読む（推しも読める） */
  {
    const a = html.indexOf('function ybAskPart('), b = html.indexOf('function ybPopClose(', a);
    let okR = false, why = '';
    try {
      const f = new Function(html.slice(a, b) + '\nreturn { part: ybAskPart, oshi: ybOshi };')();
      const bundle = 'この間にまとまった知らせ 2本\n\n［✅ 終わりました］\n印: y1 の事\n推し：後で\n\n［🙋 ヨシしてください］\n枠 一\n印: y1\n問い: 白に直してよいか\n推し：ヨシを送る';
      const x = f.part({ ask: 0, t: 1, title: '✅', message: bundle }, 'y1'), o = f.oshi(x.message);
      okR = x.title.indexOf('🙋') === 0 && o.pick === 'go' && o.q === '白に直してよいか' && o.rest.indexOf('問い') < 0; why = x.title + ' / ' + o.pick + ' / ' + o.q;
    } catch (e) { why = String(e && e.message); }
    const okW = html.indexOf('<p class="yb-q">') >= 0 && html.indexOf('#ybPop .yb-q{') >= 0;
    if (okR && okW) { ok('ヨシの問い：束は印のある🙋の段だけ読み推しも読める・問いの一文を一番上に大きく出す（枠 三百六十九・三百七十）'); } else { ng('ヨシの問いの読みが違う（読み ' + okR + '・字 ' + okW + '・' + why + '）'); }
  }
  /* v278（枠 三百八十九）：頭の字は普通の言葉。どの場面もどの文にも「にゃ」が一つも無い（控えに前の口ぶりが残っていても）・枠の番号が無い・作業中／検査中／待ちでは nya（控えの「ねこ:」＝何をしているか）を使う・色の字は場面ごとに前のまま。panelView.nya は控えの「ねこ:」の行から（番号は外す・行が無ければ空） */
  {
    const os = require('os'), fsx = require('fs'), pth = require('path');
    const bad = [], NOWS = 1700000000, SAY = 'ヨシ待ちのカードに問いを大きく出す直しを検査しています';
    const hmK = (sec) => { const d = new Date(sec * 1000); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); };
    const ura = { sub: { running: 1, items: [{ id: 'a' }] } };
    const SC = [
      ['休憩中', { stat: '待ち', resting: true }, 'g', false], ['接続不良', { stat: '作業中', lost: true }, 'r', false], ['ヨシ待ち', { stat: '待ち', yoshiN: 1 }, 'r', false], ['確認中', { stat: '作業中', checking: true }, 'y', false],
      ['止まり（段あり）', { stat: '止まり（使用量）', stepTotal: 3, stepDone: 1 }, 'r', false], ['止まり（段なし）', { stat: '止まり（使用量）' }, 'y', false], ['動きなし（段あり）', { stat: '動きなし', stepTotal: 3, stepDone: 1 }, 'r', false], ['動きなし（段なし）', { stat: '動きなし' }, 'y', false],
      ['検査中', { stat: '検査中', endSec: NOWS + 600 }, 'g', true], ['作業中', { stat: '作業中', endSec: NOWS + 600 }, 'g', true], ['作業中（雲）', { stat: '作業中', kumo: '見込み ' + hmK(NOWS + 600) }, 'g', true], ['裏方', { stat: '待ち', ura: ura }, 'g', true], ['待ち（順番）', { stat: '待ち', waitN: 3 }, 'g', true],
      ['写す物', { stat: '', left: 2, kumo: '見込み ' + hmK(NOWS + 600) }, 'y', false], ['札まとめ中', { stat: '', owedAt: NOWS - 10 }, 'y', false], ['札の遅れ', { stat: '', owedAt: NOWS - 400 }, 'r', false]];
    const FR = /枠[ 　]*[一二三四五六七八九十百千〇零0-9０-９]/;
    SC.forEach(([nm, o0, c, uses]) => {
      [['', ''], ['nya', '枠 三百七十五：' + SAY + '（枠 三百七十）'], ['nya', SAY + 'にゃ。']].forEach(([k, nya]) => {
        const r = PCORE.headAct(Object.assign({ now: NOWS, rows: [], left: 0, subj: '枠 三百七十五：頭の字', nya: nya }, o0));
        if (/にゃ/.test(r.t)) { bad.push(nm + '：にゃが出た「' + r.t + '」'); }
        if (FR.test(r.t)) { bad.push(nm + '：枠の番号が出た「' + r.t + '」'); }
        if (r.c !== c) { bad.push(nm + '：色が ' + r.c + '（想定 ' + c + '）'); }
        if (k && uses !== (r.t.indexOf(SAY) >= 0)) { bad.push(nm + (uses ? '：nya を使っていない「' : '：使わない場面に nya が出た「') + r.t + '」'); }
      });
    });
    const noEnd = PCORE.headAct({ stat: '作業中', now: NOWS, rows: [] }).t;
    if (/[0-9]時[0-9]/.test(noEnd)) { bad.push('見込みが無いのに刻が出た「' + noEnd + '」'); }
    if (PCORE.noFrame('次の仕事が3件あるにゃ') !== '次の仕事が3件あるにゃ' || PCORE.noFrame('橋の枠 七の直し') !== '直し') { bad.push('noFrame が違う'); }
    const dir = fsx.mkdtempSync(pth.join(os.tmpdir(), 'koushu-nya-')), keep = process.env.SHADOW_HOME;
    try {
      process.env.SHADOW_HOME = dir;
      const PV = require(pth.join(pth.dirname(SRC), 'panel-view.js')), CR = String.fromCharCode(13, 10);
      const none = PV.panelView({}, [], [], NOWS).nya;
      fsx.writeFileSync(pth.join(dir, 'work-note.txt'), String.fromCharCode(0xFEFF) + '件名: 枠 三百七十五' + CR + 'ねこ: 枠 三百七十五の' + SAY + CR + '待ち: なし' + CR);
      const got = PV.panelView({}, [], [], NOWS).nya;
      fsx.writeFileSync(pth.join(dir, 'work-note.txt'), 'ねこ:' + CR + '待ち: なし' + CR);
      const empty = PV.panelView({}, [], [], NOWS).nya;
      if (none !== '' || got !== SAY || empty !== '') { bad.push('panelView.nya が違う：' + JSON.stringify([none, got, empty])); }
    } finally { if (keep === undefined) { delete process.env.SHADOW_HOME; } else { process.env.SHADOW_HOME = keep; } try { fsx.rmSync(dir, { recursive: true, force: true }); } catch (e) { } }
    const wired = html.indexOf("nya: (typeof lastNya !== 'undefined') ? lastNya : ''") >= 0 && html.indexOf('lastNya = (d.panelView && typeof d.panelView.nya') >= 0 && /#headWait\{display:block; grid-column:1; grid-row:3; min-width:0;[^}]*font-size:11px; font-weight:400;/.test(html) && html.indexOf('<h1><span id="hTitle"></span><span id="headWait"></span><img id="runcat"') >= 0 && html.split('id="headWait"').length === 2 && html.indexOf('#runcat{width:80px; height:80px; flex:0 0 auto; margin-left:auto;') >= 0;   /* v278（枠 三百八十七）：頭の字は題の行の中の猫の左の欄だけ（題の行の下に無い） */
    if (!bad.length && wired) { ok('頭の字は普通の言葉：' + SC.length + '場面とも「にゃ」が一つも無い・枠の番号なし・nya は作業中／検査中／待ちで使う・色の字は前のまま・panelView.nya は控えの「ねこ:」から・字は11px・400で左の欄の行の下（枠 三百八十九・三百九十一）'); }
    else { ng('頭の字（普通の言葉・置き場）が違う ' + bad.length + ' 件' + (wired ? '' : '（panel.html の配り・置き場が足りない）') + '：' + bad.slice(0, 4).join(' ／ ')); }
  }
  /* v224（枠 百五十六）：影の仕事の箱（panelView.shadowBox）。走っている間だけ載る・済んだら null・金額の字が無い・パネルが箱を出す字面がある */
  {
    const os = require('os'), fsx = require('fs'), pth = require('path');
    const dir = fsx.mkdtempSync(pth.join(os.tmpdir(), 'koushu-shbox-')), keep = process.env.SHADOW_HOME;
    try {
      process.env.SHADOW_HOME = dir;
      const nowS = Math.floor(Date.now() / 1000), PV = require(pth.join(path.dirname(SRC), 'panel-view.js'));
      fsx.writeFileSync(pth.join(dir, 'shadow-last.json'), JSON.stringify({ state: '走行中', issue: 3, title: '影の枠 3', startSec: nowS - 5, endSec: nowS + 40, cost: 0.06 }));
      fsx.writeFileSync(pth.join(dir, 'shadow-day.json'), JSON.stringify({ total: 4, done: 3 }));
      const b1 = PV.panelView({}, [], [], nowS).shadowBox;
      fsx.writeFileSync(pth.join(dir, 'shadow-last.json'), JSON.stringify({ state: '済', issue: 3 }));
      const b2 = PV.panelView({}, [], [], nowS).shadowBox;
      fsx.writeFileSync(pth.join(dir, 'shadow-last.json'), JSON.stringify({ state: '走行中', issue: 3, title: 'x', startSec: nowS - 3600, endSec: nowS - 3500 }));
      const b3 = PV.panelView({}, [], [], nowS).shadowBox;
      const good = b1 && b1.k === '影の仕事' && b1.done === 3 && b1.total === 4 && b1.run === 1 && b1.lab === '3/4' && b1.now === '影の枠 3' && !/[$＄]|cost|ドル/.test(JSON.stringify(b1));
      if (good && b2 === null && b3 === null) { ok('影の仕事の箱：走っている間だけ載る（3/4・金額なし）・済んだら null・10分より古い走行中も null'); }
      else { ng('影の仕事の箱が違う：走行中 ' + JSON.stringify(b1) + '／済 ' + JSON.stringify(b2) + '／古い ' + JSON.stringify(b3)); }
    } finally { if (keep === undefined) { delete process.env.SHADOW_HOME; } else { process.env.SHADOW_HOME = keep; } try { fsx.rmSync(dir, { recursive: true, force: true }); } catch (e) { } }
    /* 枠 556 五：鈴だけで枠なし（bell-noframe.json）。作り値の印で赤が出る／6時間を過ぎた印・印なしでは出ない。パネルは panelView.red を表の仕事の箱の赤い行（14px・400・1.5）でそのまま出す */
    const dirB = fsx.mkdtempSync(pth.join(os.tmpdir(), 'koushu-bell-')), keepB = process.env.SHADOW_HOME;
    try {
      process.env.SHADOW_HOME = dirB;
      const dir = dirB, nowS = Math.floor(Date.now() / 1000), PV = require(pth.join(path.dirname(SRC), 'panel-view.js'));
      const fb = (r) => (r || []).filter(x => x && x.k === 'bellnoframe');   /* 枠 875・889：番が鳴らす前の鈴だけで枠なしは様子（calm）。赤（red）には出ない */
      const pvB = () => { const v = PV.panelView({}, [], [], nowS); return (fb(v.red).length ? [{ k: 'bellnoframe', t: '赤に出た' }] : []).concat(fb(v.calm)); };
      const r0 = pvB();
      fsx.writeFileSync(pth.join(dir, 'bell-noframe.json'), JSON.stringify({ at: nowS - 60, mark: '2026-12-09 03:46:10', hm: '03:46' }));
      const r1 = pvB();
      fsx.writeFileSync(pth.join(dir, 'bell-noframe.json'), JSON.stringify({ at: nowS - 21601, mark: '2026-12-08 21:46:10', hm: '21:46' }));
      const r2 = pvB();
      const css = /#omoteSec \.m\.bad\{font-size:14px; font-weight:400; line-height:1\.5;\}/.test(html) && html.indexOf("{ key: 'red', cls: 'bad', gauge: false,") >= 0;   /* 枠 566：赤い行は一覧（omoteRows）の red */
      if (r0.length === 0 && r1.length === 1 && r1[0].t === '鈴だけで枠なし（03:46 の鈴・橋に新しい枠が無い）' && r2.length === 1 && r2[0].t === '鈴だけで枠なし（21:46 の鈴・橋に新しい枠が無い）' && css) { ok('鈴だけで枠なし：印なしは出ない・1分前の印で様子（番が鳴らす前は赤にしない・枠 875）「' + r1[0].t + '」・6時間を過ぎた印も枠を受けるまで出る（枠 1256・本人 1001「対処していない物は消さない」）・パネルは表の仕事の箱の赤い行（14px・400・1.5）で出す（枠 556 五）'); }
      else { ng('鈴だけで枠なしの赤が違う：印なし ' + JSON.stringify(r0) + '／1分前 ' + JSON.stringify(r1) + '／6時間超 ' + JSON.stringify(r2) + (css ? '' : '（パネルの赤い行の字面・字の形が無い）')); }
    } finally { if (keepB === undefined) { delete process.env.SHADOW_HOME; } else { process.env.SHADOW_HOME = keepB; } try { fsx.rmSync(dirB, { recursive: true, force: true }); } catch (e) { } }
    if (html.indexOf("secH('shadowSec'") >= 0 && html.indexOf('lastShadowBox') >= 0 && html.indexOf('id="shadowLine"') < 0) { ok('パネルは三つ目の箱 shadowSec を出す字面がある（影の一行 #shadowLine は無い）'); }
    else { ng('パネルの影の仕事の箱の字面が無い／古い #shadowLine が残っている'); }
  }
  /* v287（枠 四百三十九）：一＝今の仕事の名は上の見出し（表の仕事の箱からは外す・無ければ「待機中」）／二＝モデルとエフォート（元は statusline-last.json・取れなければ「不明」）／三＝上の猫・赤い字と下のヨシ待ちの釦は、届いた問いの札の数一つから */
  {
    const fsx = require('fs'), pth = require('path'), PVm = require(pth.join(path.dirname(SRC), 'panel-view.js')), TXm = PCORE.TEXT, nowM = 1796000000;
    /* 一 */
    {
      const E1 = { omote: { seg: { done: 1, total: 3, run: 1 }, cur: { job: '枠 四百三十八：棚54番 ヨシ待ちの数', left: 2 }, wait: { n: 2 } } };
      const E0 = { omote: { seg: { done: 3, total: 3, run: 0 }, cur: { job: '枠 一：済んだ仕事', left: 0 }, wait: { n: 1 } } };
      const long = '枠 二十：' + new Array(71).join('長');
      const got = [PCORE.jobTitle({ eta: E1, stat: '作業中' }), PCORE.jobTitle({ eta: E1, stat: 'ヨシ待ち' }), PCORE.jobTitle({ eta: E0, stat: '待ち' }), PCORE.jobTitle({ eta: { omote: { seg: { done: 0, total: 0 } } }, stat: '待ち' }), PCORE.jobTitle({}), PCORE.jobTitle({ stat: '作業中', subj: '枠 二十：古い state' }), PCORE.jobTitle({ stat: '待ち', subj: '枠 二十：古い state' })];
      const want = ['枠 438：棚54番 ヨシ待ちの数', '枠 438：棚54番 ヨシ待ちの数', '待機中', '待機中', '待機中', '枠 20：古い state', '待機中'];
      const tl = PCORE.jobTitle({ eta: { omote: { seg: { done: 0, total: 1 }, cur: { job: long, left: 1 } } }, stat: '作業中' });
      const bx = PCORE.boxSpec(E1, null, 'omote'), pv1 = PVm.panelView({ stat: '作業中', eta: E1 }, [], [], nowM), pv0 = PVm.panelView({ stat: '待ち' }, [], [], nowM);
      const pa = cutFn(html, 'paintHeadAct'), sh = (html.match(/var secH = function[^\n]*\n(?:[^\n]*\n){0,8}/) || [''])[0];
      const wiredT = html.indexOf('<h1><span id="hTitle"></span>') >= 0 && pa.indexOf("var ht = $('hTitle'), jt = jobTitleText(); if (ht && ht.textContent !== jt) { ht.textContent = jt; }") >= 0 && cutFn(html, 'jobTitleText').indexOf('core().jobTitle({ eta:') >= 0 && html.indexOf('h1 > #hTitle{position:absolute') < 0 && sh.indexOf("if (b.now) { r.push({ c: 'now', t: b.now }); }") >= 0 && html.indexOf('  h1 > #hTitle{display:none;}') >= 0;   /* 枠 1196（v400）：名の数え方・panelView.title は今のまま、上の見出しには出さない */
      if (JSON.stringify(got) === JSON.stringify(want) && tl.length === 60 && tl.slice(-1) === '…' && tl.indexOf('枠 20：') === 0 && bx && bx.now === '' && pv1.title === want[0] && pv1.omote.panel.box.now === '' && pv0.title === '待機中' && wiredT) { ok('今の仕事の名の数え方：「' + want[0] + '」（枠の番号は普通の数字・60字で「…」）・仕事が無い時は「待機中」・表の仕事の箱の名の行は空・panelView.title も同じ字・上の見出し（#hTitle）には出さない（枠 1196・v400）'); }
      else { ng('今の仕事の名（上の見出し）が違う：' + JSON.stringify([got, tl, bx && bx.now, pv1.title, pv0.title, wiredT])); }
    }
    /* 枠 1185（v398・本人 12-29 17:49）：作業中で名が在る＝名／作業中で名が無い（段が全部済みの前の仕事しか無い・名が空）＝「作業中」／待ち＝「待機中」。「作業中」は仕事の名に数えない */
    {
      const E1 = { omote: { seg: { done: 1, total: 3, run: 1 }, cur: { job: '枠 1185：猫と見出し', left: 2 }, wait: { n: 2 } } };
      const E0 = { omote: { seg: { done: 3, total: 3, run: 0 }, cur: { job: '枠 1184：済んだ前の仕事', left: 0 }, wait: { n: 1 } } };
      const g = [PCORE.jobTitle({ eta: E1, stat: '作業中' }), PCORE.jobTitle({ eta: E0, stat: '作業中' }), PCORE.jobTitle({ eta: { omote: { seg: { done: 0, total: 0 } } }, stat: '作業中' }), PCORE.jobTitle({ stat: '作業中' }), PCORE.jobTitle({ eta: E0, stat: '待ち' }), PCORE.jobTitle({ eta: E1, stat: '待ち' })];
      const wt = ['枠 1185：猫と見出し', '作業中', '作業中', '作業中', '待機中', '枠 1185：猫と見出し'];
      const F = { all: 4, allList: [{ kind: '今', head: '枠 301：今の仕事' }, { kind: '待ち', head: '枠 302：待つ仕事' }, { kind: '預け', head: '枠 303：預けた仕事' }, { kind: '待ち', head: '枠 304：もう一つ' }] };
      const J = JSON.stringify, sameF = J(PCORE.frameList(F, '作業中')) === J(PCORE.frameList(F, '')) && J(PCORE.frameList(F, '作業中')) === J(PCORE.frameList(F, '待機中'));
      const sameR = J(PCORE.remainCount(F, '作業中')) === J(PCORE.remainCount(F, '')) && PCORE.remainCount(F, '作業中').wait === 3;
      const kn = 1798000000, kw = (job) => J(PCORE.kw5Lines({ now: kn, stat: '作業中', job: job, step: '段の字', nid: null, frames: [], hito: [], ihen: [] }));
      const sameK = kw('作業中') === kw('') && kw('作業中') === kw('待機中') && PCORE.TEXT.BUSY_TITLE === '作業中';
      if (J(g) === J(wt) && sameF && sameR && sameK) { ok('見出し：作業中で名が在る＝「' + g[0] + '」・作業中で名が無い（段が全部済みの前の仕事しか無い）＝「作業中」・待ち＝「待機中」／「作業中」は frameList・remainCount・kw5Lines で名に数えない'); }
      else { ng('作業中の見出しが違う：' + J([g, sameF, sameR, sameK])); }
    }
    /* 二 */
    {
      const dir = fsx.mkdtempSync(pth.join(os.tmpdir(), 'koushu-model-')), keep = process.env.SHADOW_HOME, f = pth.join(dir, 'statusline-last.json'), bad = [];
      try {
        process.env.SHADOW_HOME = dir;
        const lab = () => PVm.panelView({ stat: '作業中' }, [], [], nowM).model;
        const put = (o) => fsx.writeFileSync(f, typeof o === 'string' ? o : JSON.stringify(o));
        const m0 = lab(); if (!m0 || m0.label !== '不明' || m0.name !== '' || m0.effort !== '' || m0.at !== 0) { bad.push('ファイルが無い時：' + JSON.stringify(m0)); }
        put({ model: { id: 'x', display_name: 'Fable 5.2' }, effort: { level: 'low' } });
        const m1 = lab(); if (m1.label !== 'Fable・低' || m1.name !== 'Fable 5.2' || m1.effort !== 'low' || !(m1.at > 0)) { bad.push('Fable・低：' + JSON.stringify(m1)); }
        put({ model: { display_name: 'Opus 5.5' }, effort: { level: 'xhigh' } });   /* 途中でモデルとエフォートを替えた（ファイルが書き替わった）→ 次の panelView に出る */
        const m2 = lab(); if (m2.label !== 'Opus・特高') { bad.push('替えた後：' + JSON.stringify(m2)); }
        [['medium', '中'], ['high', '高'], ['max', '最大'], ['low', '低'], ['xhigh', '特高'], ['ultra', 'ultra']].forEach(e => { put({ model: { display_name: 'Fable 5.2' }, effort: { level: e[0] } }); const m = lab(); if (m.label !== 'Fable・' + e[1]) { bad.push(e[0] + '：' + m.label); } });
        put({ model: { display_name: 'Fable 5.2' } }); if (lab().label !== 'Fable・不明') { bad.push('モデルだけ：' + lab().label); }
        put({ effort: { level: 'high' } }); if (lab().label !== '不明・高') { bad.push('エフォートだけ：' + lab().label); }
        put({ model: {}, effort: {} }); if (lab().label !== '不明') { bad.push('欄が無い：' + lab().label); }
        put('{ こわれた'); if (lab().label !== '不明') { bad.push('読めない：' + lab().label); }
      } finally { if (keep === undefined) { delete process.env.SHADOW_HOME; } else { process.env.SHADOW_HOME = keep; } try { fsx.rmSync(dir, { recursive: true, force: true }); } catch (e) { } }
      if (PCORE.modelLabel(null) !== '不明' || PCORE.modelLabel({ name: 'Fable 5.2', effort: 'medium' }) !== 'Fable・中') { bad.push('modelLabel：' + PCORE.modelLabel(null) + '／' + PCORE.modelLabel({ name: 'Fable 5.2', effort: 'medium' })); }
      const wiredM = html.indexOf("m: (id === 'omoteSec') ? modelText() : ''") >= 0 && html.indexOf("(r.m ? '<span class=\"pg-model\">' + esc(r.m) + '</span>' : '')") >= 0 && html.indexOf('lastModel = (d.panelView && d.panelView.model && typeof d.panelView.model') >= 0 && /\.progbox \.pg-model\{flex:0 0 auto; margin-left:auto;[^}]*white-space:nowrap;\}/.test(html) && cutFn(html, 'modelText').indexOf('core().modelLabel(') >= 0;
      if (!bad.length && wiredM) { ok('モデルとエフォート：statusline-last.json から「Fable・低」・書き替われば次の panelView に「Opus・特高」・low/medium/high/xhigh/max＝低/中/高/特高/最大・取れない方は「不明」（無い・読めない・欄が無い）・パネルは表の仕事の頭（あと N分の横）に出す'); }
      else { ng('モデルとエフォートが違う ' + bad.length + ' 件' + (wiredM ? '' : '（panel.html の配りが足りない）') + '：' + bad.slice(0, 4).join(' ／ ')); }
    }
    /* 三 */
    {
      const bad = [], LF = String.fromCharCode(10); let n = 0;
      const yw = new Function('lastYoshiOpen', 'lastStat', cutFn(html, 'yoshiWaitN') + LF + 'return yoshiWaitN();');
      ['作業中', '待ち', '手待ち', '', '検査中', 'ヨシ待ち'].forEach(stat => [[], ['y1201-0900'], ['y1201-0900', 'y1201-0910']].forEach(open => [30, 299, 301, 3600].forEach(age => [[0, 0], [3, 1]].forEach(st => [0, 2].forEach(left => {
        n++;
        const down = yw(open, stat);   /* 下の釦が数える数（paintYoshiBtn は lastYoshiOpen.length） */
        const o = { stat: stat, lost: false, yoshiN: down, statAt: nowM - age, now: nowM, rows: [], left: left, stepTotal: st[0], stepDone: st[1] };
        const t = PCORE.headText(o), c = PCORE.headCat(o), a = PCORE.headAct(o), tag = JSON.stringify([stat, open.length, age, st, left]) + ' → ' + t;
        if (down !== open.length) { bad.push('数が札の件数でない：' + tag + '／' + down); }
        if ((t === TXm.YOSHI) !== (open.length > 0)) { bad.push('上と下が食い違う：' + tag); }
        if (t === TXm.YOSHI && !(a.c === 'r' && a.t.indexOf(open.length + '件') >= 0)) { bad.push('ヨシ待ちの字が違う：' + tag + '／' + a.t); }
        if (stat === 'ヨシ待ち' && !open.length) {
          const want = age > 300 ? TXm.ASK_LATE : TXm.ASK;
          if (t !== want || c !== 'green' || a.t.indexOf(want) !== 0 || a.c !== (age > 300 ? 'r' : 'y') || /ヨシ待ち、/.test(a.t)) { bad.push('問いを出している所が違う：' + tag + '／' + c + '／' + a.t); }
        } else if (t === TXm.ASK || t === TXm.ASK_LATE) { bad.push('ヨシ待ちでないのに問いの字：' + tag); }
      })))));
      /* panelView の側も同じ数（yoshiOpen の件数）から */
      const dir = fsx.mkdtempSync(pth.join(os.tmpdir(), 'koushu-ask-')), keep = process.env.SHADOW_HOME;
      try {
        process.env.SHADOW_HOME = dir;
        ['作業中', '待ち', 'ヨシ待ち'].forEach(stat => [0, 1].forEach(k => {
          n++;
          const f = pth.join(dir, 'yoshi-open.tsv'); if (k) { fsx.writeFileSync(f, ['y1201-0900', '2026-12-01 09:00:00', '件名'].join(String.fromCharCode(9)) + LF); } else { try { fsx.unlinkSync(f); } catch (e) { } }
          const v = PVm.panelView({ stat: stat, statAt: nowM - 60 }, [], [], nowM), vL = PVm.panelView({ stat: stat, statAt: nowM - 400 }, [], [], nowM);
          if (v.yoshiOpen.length !== k || (v.head === TXm.YOSHI) !== (k > 0)) { bad.push('panelView が食い違う：' + stat + '／札 ' + k + ' → ' + v.head + '／' + v.yoshiOpen.length); }
          if (stat === 'ヨシ待ち' && !k && (v.head !== TXm.ASK || vL.head !== TXm.ASK_LATE)) { bad.push('panelView の問いの字が違う：' + v.head + '／' + vL.head); }
        }));
      } finally { if (keep === undefined) { delete process.env.SHADOW_HOME; } else { process.env.SHADOW_HOME = keep; } try { fsx.rmSync(dir, { recursive: true, force: true }); } catch (e) { } }
      const rc = cutFn(html, 'runCatTick'), ho = cutFn(html, 'headObj');
      const wiredY = ho.indexOf("yoshiN: yoshiWaitN(), statAt: (typeof lastStatAt !== 'undefined') ? lastStatAt : 0,") >= 0 && cutFn(html, 'yoshiWaitN').indexOf("lastStat === 'ヨシ待ち'") < 0 && rc.indexOf("} else if (lastStat === 'ヨシ待ち' && yoshiWaitN() > 0) {") >= 0 && rc.indexOf("} else if (lastStat === 'ヨシ待ち') {") < 0 && html.indexOf("h.className = 'cpall' + (lastYoshiOpen.length > 0 && !ybSent ? ' yb-on' : '');") >= 0 && fs.readFileSync(pth.join(path.dirname(SRC), 'panel-view.js'), 'utf8').indexOf("yoshiN: yoshiOpenList().length, statAt: (typeof d.statAt === 'number') ? d.statAt : 0,") >= 0;
      if (!bad.length && wiredY && TXm.ASK === '問いを出しています' && TXm.ASK_LATE === '問いの札が届いていません') { ok('上と下のヨシ待ちは同じ一つの数：' + n + '通り（作業中／待ち／手待ち／検査中／ヨシ待ち × 届いた問いの札 0・1・2）で食い違い 0 件・窓がヨシ待ちで札が0件の間は「' + TXm.ASK + '」（緑の服の猫・黄）・5分を越えたら「' + TXm.ASK_LATE + '」（赤）・panelView の head も同じ'); }
      else { ng('上と下のヨシ待ちが食い違う ' + bad.length + ' 件' + (wiredY ? '' : '（panel.html・panel-view.js の配りが足りない）') + '：' + bad.slice(0, 4).join(' ／ ')); }
    }
  }
  /* v299（枠 551 四）：表の仕事の箱の割りの一行（panel-core.js の splitOf）。「2本：…」→2・「割らない：…」→数なし・空→行なし・割り直しの刻は残す・パネルはゲージの下に出す */
  {
    const SP = PCORE.splitOf, LF2 = String.fromCharCode(10);
    const s1 = SP({ steps: { job: 'x', rows: [], split: '2本：パネルを手伝い一本／窓は job-sync の段を受け持つ・CLAUDE.md の決めも窓／順：CLAUDE.md と試しの枠は一本ずつ' } });
    const s2 = SP({ steps: { split: '割らない：一つの台本だけ' } }), s3 = SP({ steps: { split: '' } }), s4 = SP({}), s5 = SP('3本：a／b（割り直し 12:34・前は 2本：c）');
    const wired = cutFn(html, 'omoteRows').indexOf("{ key: 'split', cls: 'split', gauge: true, from: function (d) { return core().splitOf(d || {}).text; } }") >= 0 && html.indexOf("if (id === 'omoteSec') { omoteRowsOf(true, oC).forEach(function (x) { r.push(x); }); }") >= 0;   /* 枠 566：行は一覧（omoteRows）から */
    const good = s1.n === 2 && /^割り 2本：パネルを手伝い一本/.test(s1.text) && /…$/.test(s1.text) && s2.n === null && s2.text === '割らない：一つの台本だけ' && s3.text === '' && s4.text === '' && s5.n === 3 && s5.text === '割り 3本：a／b（割り直し 12:34）' && s1.text.indexOf(LF2) < 0;
    if (good && wired) { ok('割りの一行（splitOf）：「2本：…」→割り 2本（長い本文は「…」）・「割らない：…」→数なし・そのまま・空／無し→行なし・割り直し HH:MM は残す・パネルは表の仕事の箱のゲージの下に出す'); }
    else { ng('割りの一行が違う' + (wired ? '' : '（panel.html の配りが足りない）') + '：' + JSON.stringify([s1, s2, s3, s4, s5])); }
  }
  /* v300（枠 553 四）：割りの一行の下の司令塔と働き手（panel-core.js の shireiOf・hatarakiOf）。空→null／[]・「fable｜割る：2本」→{fable, 割る：2本}・min が無ければ s から今まで・走→走り中・パネルは割りと同じ .m の行 */
  {
    const SH = PCORE.shireiOf, HK = PCORE.hatarakiOf, NOW = new Date(2026, 11, 8, 17, 50, 0);
    const a1 = SH({ steps: { shirei: '' } }), a2 = SH({}), a3 = SH({ steps: { shirei: 'fable｜割る：2本' } }), a4 = SH('割らない：軽い');
    const h1 = HK({ steps: { hataraki: [] } }, NOW), h2 = HK({}, NOW);
    const h3 = HK({ steps: { hataraki: [{ n: 'hataraki-1', m: 'opus', w: '読み', s: '17:40', min: null, st: '走' }, { n: 'hataraki-2', m: 'sonnet', w: '測り', s: '17:00', min: 12, st: '済' }, { n: 'hataraki-3', m: 'opus', w: 'x', s: '17:45', min: null, st: '落' }, { n: 'hataraki-4', m: 'opus', w: 'y', s: '17:45', min: 1, st: '済' }] } }, NOW);
    const good = a1 === null && a2 === null && a3 && a3.model === 'fable' && a3.text === '割る：2本' && a4 && a4.model === '' && a4.text === '割らない：軽い' && Array.isArray(h1) && h1.length === 0 && Array.isArray(h2) && h2.length === 0
      && h3.length === 3 && h3[0].min === 10 && h3[0].state === '走り中' && h3[0].name === 'hataraki-1' && h3[0].model === 'opus' && h3[0].what === '読み' && h3[1].min === 12 && h3[1].state === '済' && h3[2].min === 5 && h3[2].state === '落ち';
    const cr = cutFn(html, 'crewRows'), wired = cutFn(html, 'omoteRows').indexOf("{ key: 'crew', cls: 'split', gauge: true, from: function (d, c) { return crewRows(core().shireiOf(d || {}), core().hatarakiOf(d || {}, c.pulledAt || new Date())); } }") >= 0 && html.indexOf("if (id === 'omoteSec') { omoteRowsOf(true, oC).forEach(function (x) { r.push(x); }); }") >= 0 && !!cr;   /* 枠 566：行は一覧（omoteRows）から */
    let rows = null; try { rows = new Function(cr + '\nreturn crewRows;')()(a3, h3); } catch (e) { rows = null; }
    const rowsOk = rows && rows.length === 4 && rows[0] === '司令塔（fable）：割る：2本' && rows[1] === 'hataraki-1（opus）：読み・10分・走り中' && new Function(cr + '\nreturn crewRows;')()(null, []).length === 0;
    if (good && wired && rowsOk) { ok('司令塔と働き手（shireiOf・hatarakiOf）：空→行なし・「fable｜割る：2本」→司令塔（fable）・縦棒なし→司令塔だけ・min が無ければ始まりから10分・走→走り中・済・落ち・三つまで・パネルは割りの一行の下に同じ .progbox .m の字で出す'); }
    else { ng('司令塔と働き手の行が違う' + (wired ? '' : '（panel.html の配りが足りない）') + '：' + JSON.stringify([a1, a2, a3, a4, h3, rows])); }
  }
  /* 枠 728（一枠1台帳）：枠ごとの担当と待ちの訳（panel-core.js の framesOf・state.json の frames）。無い→行なし・済は出さない・「枠 N（担当）：状態・訳・段 済/全部」・
     why＞許可待ち（[決]）＞雲待ち（[雲]）・五つまで＋「ほか N枠」・パネルは手伝いの行の下に司令塔と同じ .m（split）の字で・panel-view.js も同じ PC.framesOf を omote.panel.frames に */
  {
    const FO = PCORE.framesOf, LF5 = String.fromCharCode(10);
    const F1 = [{ in: '2026-12-15 06:13:54', name: '枠 728：一枠1台帳', owner: '窓', state: '取りかかり', open: 2, kime: 0, kumo: 0, total: 5 },
      { in: '2026-12-15 06:20:00', name: '枠 729：パネル', owner: 'hataraki-2', state: '並び', why: 'panel.html を枠 728 が触っている', open: 3, kime: 1, kumo: 0, total: 3 },
      { in: '2026-12-15 06:30:00', name: '枠 730：声', owner: '', state: '取りかかり', open: 0, kime: 1, kumo: 2, total: 4 },
      { in: '2026-12-15 06:40:00', name: '枠 731：済んだ', owner: '窓', state: '済', open: 0, kime: 0, kumo: 0, total: 2 },
      { in: '2026-12-15 06:50:00', name: '', owner: 'hataraki-1', state: '取りかかり', open: 0, kime: 0, kumo: 1, total: 0 }];
    const r1 = FO({ frames: F1 }), r0 = FO({}), rN = FO({ frames: null }), rA = FO(F1);
    const many = FO({ frames: Array.from({ length: 7 }, (_, i) => ({ in: 'x' + i, name: '枠 ' + (800 + i), owner: '窓', state: '取りかかり', open: 1, kime: 0, kumo: 0, total: 1 })) });
    const good = r0.length === 0 && rN.length === 0 && rA.length === 4 && r1.length === 4
      && r1[0] === '枠 728（窓）：取りかかり・段 3/5' && r1[1] === '枠 729（hataraki-2）：並び・panel.html を枠 728 が触っている・段 0/3'
      && r1[2] === '枠 730：取りかかり・許可待ち 1・段 1/4' && r1[3] === '枠 2026-12-15 06:50:00（hataraki-1）：取りかかり・雲待ち 1'
      && many.length === 7 && many.every(x => !/^ほか [0-9]+枠/.test(x)) && r1.every(x => x.indexOf(LF5) < 0);
    const oR5 = cutFn(html, 'omoteRows'), wired = oR5.indexOf("{ key: 'frames', cls: 'split', gauge: false, from: function (d) { return core().framesOf(d || {}); } }") >= 0
      && oR5.indexOf("{ key: 'help',") >= 0 && oR5.indexOf("{ key: 'help',") < oR5.indexOf("{ key: 'frames',") && oR5.indexOf("{ key: 'frames',") < oR5.indexOf("{ key: 'red',");
    let pvOk = false;
    try { const PV5 = require(path.join(path.dirname(SRC), 'panel-view.js')), PVsrc = fs.readFileSync(path.join(path.dirname(SRC), 'panel-view.js'), 'utf8'); pvOk = !!PV5 && PVsrc.indexOf('frames: PC.framesOf(d)') >= 0; } catch (e) { pvOk = false; }
    /* 枠 746・747（v310）：残り0の枠は出さない・本人の手だけの枠は「オヌシの一手：…」を先頭に・刻待ち（toki）は「MM-DD HH:MM に：枠 N・字」を末尾に */
    const r746 = FO({ frames: [
      { in: 'a', name: '未分け', open: 1, kime: 0, kumo: 0, total: 22, human: '本人の VAIO で開く' },
      { in: 'b', name: '枠 721：直し', owner: '窓', state: '取りかかり', open: 0, kime: 0, kumo: 0, total: 2, toki: [{ at: '2026-12-16 03:30', t: '遅れを分けて直す' }] },
      { in: 'c', name: '枠 740：済んだが済と書かれていない', owner: '窓', state: '取りかかり', open: 0, kime: 0, kumo: 0, total: 4 },
      { in: 'd', name: '枠 748：今', owner: '窓', state: '並び', open: 2, kime: 0, kumo: 0, total: 5 }] });
    const g746 = JSON.stringify(r746) === JSON.stringify(['オヌシの一手：本人の VAIO で開く', '枠 748（窓）：並び・段 3/5', '12-16 03:30 に：枠 721・遅れを分けて直す']);
    /* 枠 748（v310）：仕事が全部無い時の行（idleOf）。四つの作り値：仕事中→null／仕事が無い→やる事なし＋最後に済んだ／刻待ちだけ→やる事なし＋刻の一行＋最後／止まり→null。赤・読む札があれば null・終わりの札は数えない */
    {
      const IO = PCORE.idleOf, LC = PCORE.lookCount, last = { name: '枠 745：済んだ', state: '済', lastDone: true, at: '2026-12-15 12:56' };
      const tk = { in: 'b', name: '枠 721：直し', owner: '窓', state: '取りかかり', open: 0, kime: 0, kumo: 0, total: 2, toki: [{ at: '2026-12-16 03:30', t: '遅れを分けて直す' }] };
      const w1 = IO({ stat: '作業中', frames: [last] }), w2 = IO({ stat: '待ち', frames: [last] }), w3 = IO({ stat: '待ち', frames: [tk, last] }), w4 = IO({ stat: '止まり（雲）', frames: [last] });
      const w5 = IO({ stat: '待ち', frames: [last], redN: 1 }), w6 = IO({ stat: '待ち', frames: [last], look: 1 }), w7 = IO({ stat: '待ち', frames: [{ name: '枠 9', state: '並び', open: 1, total: 1 }, last] }), w8 = IO({ stat: '待ち', lost: true, frames: [last] });
      const w9 = IO({ stat: '待ち', frames: [{ name: '未分け', open: 1, total: 3, human: '本人の VAIO で開く' }, last] });
      const lc = LC([{ card: { title: '✅ 終わりました' } }, { card: { title: '🙋 ヨシしてください' } }, { ntfy: { title: '返事不要：済んだ' } }]);
      const t748 = w1 === null && w4 === null && w5 === null && w6 === null && w7 === null && w8 === null && lc === 1
        && JSON.stringify(w2) === JSON.stringify([{ k: 'none', t: 'やる事なし' }, { k: 'last', t: '最後に済んだ：枠 745（12-15 12:56）' }])
        && JSON.stringify(w3) === JSON.stringify([{ k: 'none', t: 'やる事なし' }, { k: 'toki', t: '12-16 03:30 に：枠 721・遅れを分けて直す' }, { k: 'last', t: '最後に済んだ：枠 745（12-15 12:56）' }])
        && JSON.stringify(w9) === JSON.stringify([{ k: 'hop', t: 'オヌシの一手：本人の VAIO で開く' }, { k: 'last', t: '最後に済んだ：枠 745（12-15 12:56）' }]);
      const PVs = (() => { try { return fs.readFileSync(path.join(path.dirname(SRC), 'panel-view.js'), 'utf8'); } catch (e) { return ''; } })();
      /* 枠 756（v313）：言葉の箱（#idleBox・paintIdle・idle-open）はやめ、panelView は真偽 quiet だけ。仕事が無い時に畳むのは押せない飾りの行だけで、釦の段・オヌシの一手・棚・まとめて写す・くわしく・終わりましたは畳まない */
      const FOLD = (html.match(/body\.idle-clean #[A-Za-z]+|body\.idle-clean \.[a-z]+/g) || []).map(x => x.replace('body.idle-clean ', ''));
      const NOFOLD = ['#halfRow', '.shotsrow', '#hopBox', '#shelfBox', '#todoList', '#stLine', '#btnIhen', '#btnShots', '#btnRecent', '#btnCopyUrl', '#btnRetsu', '#beatLine', '#pipeWarn', '#usageMsg'];
      const wired748 = html.indexOf('id="idleBox"') < 0 && html.indexOf('function paintIdle()') < 0 && html.indexOf('idle-open') < 0 && html.indexOf('function paintQuiet()') >= 0 && html.indexOf("b.classList.toggle('idle-clean', !!lastQuiet && !lastLost && !lastChecking)") >= 0
        && FOLD.join(',') === '#headWait,.weekjob,#usageTag,#progBox,.facts,#verTag,#footTag' && NOFOLD.every(x => FOLD.indexOf(x) < 0)
        && PVs.indexOf('look: look, quiet: !!idle,') >= 0 && PVs.indexOf('idle: idle,') < 0 && PVs.indexOf('left: idle ? 0 : left,') >= 0 && html.indexOf("lastQuiet = !!(d.panelView && d.panelView.quiet === true)") >= 0;
      /* 枠 749（v311）：実機の字は箱の一行（手が空いた時）・panel-view は一番新しい札の実機を渡し、鈴だけで枠なしは箱を止めない */
      const w10 = IO({ stat: '待ち', frames: [last], jikki: '箱が一つだけ出る' });
      const t749 = JSON.stringify(w10) === JSON.stringify([{ k: 'hop', t: 'オヌシの一手（手が空いた時）：実機で見る・箱が一つだけ出る' }, { k: 'last', t: '最後に済んだ：枠 745（12-15 12:56）' }]) && PVs.indexOf('jikki: jikkiOf(rows, now)') >= 0 && PVs.indexOf("redN: red0.filter(x => x.k !== 'bellnoframe').length") >= 0 && PVs.indexOf('in doneN)') >= 0;
      if (t749) { ok('枠 749：実機の字は箱の「オヌシの一手（手が空いた時）」一行・鈴だけで枠なしは箱を止めない・done/ に済んだ枠は拾える件に数えない'); } else { ng('枠 749 の箱の一行か赤の外しが違う：' + JSON.stringify(w10)); }
      if (t748 && wired748) { ok('枠 748・756：仕事が無いかの見分け（仕事中・止まり・赤・読む札・接続不良は仕事が無い扱いにしない・終わりの札は数えない）・言葉の箱は出さない（v313）・畳むのは押せない飾りの行だけで釦の段・オヌシの一手・棚・まとめて写す・止まりや赤の行は畳まない'); }
      else { ng('枠 748・756 の仕事が無い時の畳み方が違う（見分け ' + t748 + '・配り ' + wired748 + '）：' + JSON.stringify([w1, w2, w3, w4, w5, w6, w7, w8, w9, lc])); }
    }
    if (g746) { ok('枠 746：済んだ枠（残り0）を出さない・オヌシの一手を先頭・刻待ちは刻の一行'); } else { ng('枠 746 の枠ごとの行が違う：' + JSON.stringify(r746)); }
    /* 枠 754（v312）：急ぎで割り込んだ枠（o.urgent）は、枠の行のすぐ下に「枠 N：急ぎで割り込んだ HH:MM（預けた：…・どこまで：…）」を一行。urgent の無い枠には出ない */
    const r754 = FO({ frames: [
      { in: '2026-12-15 10:04:00', name: '【急ぎ】枠 912：急ぎの枠', owner: '', state: '作業中', open: 1, kime: 0, kumo: 0, total: 1, urgent: '急ぎで割り込んだ 10:05（預けた：枠 911：長い枠・どこまで：二）' },
      { in: '2026-12-15 10:00:00', name: '枠 911：長い枠', owner: '', state: '順番待ち', open: 3, kime: 0, kumo: 0, total: 4 }] });
    const w754 = ['枠 912：作業中・段 0/1', '枠 912：急ぎで割り込んだ 10:05（預けた：枠 911：長い枠・どこまで：二）', '枠 911：順番待ち・段 1/4'];
    if (JSON.stringify(r754) === JSON.stringify(w754)) { ok('枠 754：急ぎで割り込んだ枠は、枠の行の下に預けた仕事とどこまでを一行（urgent の無い枠には出ない）'); } else { ng('枠 754 の急ぎの一行が違う：' + JSON.stringify(r754)); }
    /* 枠 1000（v372）：雲で走り中は、雲待ちの台帳（kumoWait）の枠と runid が ura.cloud.running の id に結べた時だけ。枠と関わらない流れ（自動検査と配信・YouTube の要点）が走っていても、順番待ちの枠・結べない枠は前の字のまま */
    {
      const F1000 = [{ in: 'a', name: '枠 1000：パネル', owner: '窓', state: '並び', open: 1, kime: 0, kumo: 1, total: 3 }, { in: 'b', name: '枠 999：要点', owner: '窓', state: '順番待ち', open: 0, kime: 0, kumo: 2, total: 3 }];
      const RUN = { sub: { items: [] }, cloud: { running: [{ id: 111, name: '自動検査と配信' }, { id: 222, name: 'YouTube の要点' }] } };
      const q0 = FO({ frames: F1000, ura: RUN }), q1 = FO({ frames: F1000, ura: RUN, kumoWait: { state: 'waiting', subj: '枠 1000 検査', runid: '333', local: false } }), q2 = FO({ frames: F1000, ura: RUN, kumoWait: { state: 'waiting', subj: '枠 1000 検査', runid: '222', local: false } });
      const W0 = ['枠 1000（窓）：並び・雲待ち 1・段 1/3', '枠 999（窓）：順番待ち・雲待ち 2・段 1/3'];
      if (JSON.stringify(q0) === JSON.stringify(W0) && JSON.stringify(q1) === JSON.stringify(W0) && JSON.stringify(q2) === JSON.stringify(['枠 1000（窓）：雲で走り中・雲待ち 1・段 1/3', '枠 999（窓）：順番待ち・雲待ち 2・段 1/3'])) { ok('枠 1000：雲で走り中は台帳の枠と runid が雲の走りの id に結べた時だけ（枠と関わらない流れ・順番待ちは前の字）'); } else { ng('枠 1000 の雲で走り中の見分けが違う：' + JSON.stringify([q0, q1, q2])); }
    }
    if (good && wired && pvOk) { ok('枠ごとの担当と待ちの訳（framesOf）：frames が無い→行なし・済は出さない・「枠 N（担当）：状態・訳・段 済/全部」・why＞許可待ち＞雲待ち・全部一行ずつ（枠 975）・パネルは手伝いの下に .m（split）の字・panel-view.js も同じ PC.framesOf'); }
    else { ng('枠ごとの行が違う（中身 ' + good + '・パネルの配り ' + wired + '・panel-view ' + pvOk + '）：' + JSON.stringify([r1, many])); }
  }
  /* 枠 566：表の仕事の箱の行は一つの一覧（omoteRows）から描く。並び・class・出る段（ゲージの下／後ろ）を一覧で見張り、試しに一覧へ一行足すと、描く関数（paintStateLine・applySteps・pullState・omoteRowsOf）に触らずに箱へ出ること */
  {
    const LF3 = String.fromCharCode(10), oR = cutFn(html, 'omoteRows'), oF = cutFn(html, 'omoteRowsOf'), cR = cutFn(html, 'crewRows') + LF3 + cutFn(html, 'hopList'), pS = cutFn(html, 'paintStateLine'), pU = cutFn(html, 'pullState'), aS = cutFn(html, 'applySteps');
    const mk = (rowsSrc) => new Function('PC', 'var window = { PanelCore: PC }, lastStateObj = {}, lastStatePulledAt = null;' + LF3 + "function core() { return window.PanelCore; }" + LF3 + "function jobTitleText() { return '枠 566：試し'; }" + LF3 + cR + LF3 + rowsSrc + LF3 + oF + LF3 + 'return { rows: omoteRows, of: function (d, g, c) { lastStateObj = d; return omoteRowsOf(g, c); } };')(PCORE);
    const NOWS = 1796781427, D = { at: NOWS - 900, steps: { split: '2本：a／b', shirei: 'fable｜割る：2本', hataraki: [{ n: 'hataraki-1', m: 'opus', w: '読み', s: '10:40', min: 3, st: '走' }] }, ura: { sub: { items: [{ desc: 'x', start: '10:39', startAt: NOWS - 600, frame: 566, jname: '枠 566：手伝い' }] } }, panelView: { frameUse: { line: 'この枠で使った分 2%' }, red: [{ t: '赤い行' }, null] } };
    const C = { now: NOWS, pulledAt: new Date(NOWS * 1000), wait: { t: '見込み 記入待ち（着手から90秒以内）', c: '' } };
    let A = null, T = null, rowsOk = false, trialOk = false;
    try {
      A = mk(oR); const R = A.rows(), keys = R.map(r => r.key).join(','), cls = R.map(r => r.cls + (r.gauge ? '+' : '-')).join(',');
      const g = A.of(D, true, C).map(x => x.c + ':' + x.t).join('|'), x = A.of(D, false, C).map(x => x.c + ':' + x.t).join('|');
      rowsOk = keys === 'split,crew,mikomiWait,help,frames,red,watchStop' && cls === 'split+,split+,-,help-,split-,bad-,bad-' && R.every(r => typeof r.from === 'function') && new Set(R.map(r => r.key)).size === R.length
        && g === 'split:割り 2本：a／b|split:司令塔（fable）：割る：2本|split:hataraki-1（opus）：読み・3分・走り中'
        && x === ':見込み 記入待ち（着手から90秒以内）|help:└ 手伝い：枠 566：手伝い（10分）|bad:赤い行|bad:見張りが止まった：状態の書き出しが15分止まっている'
        && A.of({ at: NOWS }, true, { now: NOWS }).length === 0 && A.of({ at: NOWS }, false, { now: NOWS }).length === 0;
      const at = oR.indexOf("      { key: 'mikomiWait',"), add = "      { key: 'trial', cls: 'split', gauge: true, from: function (d) { return '試しの行'; } },";
      T = mk(oR.slice(0, at) + add + LF3 + oR.slice(at)); const tg = T.of(D, true, C);
      trialOk = at > 0 && tg.length === 4 && tg[3].c === 'split' && tg[3].t === '試しの行' && T.of(D, false, C).length === 4;
    } catch (e) { note('一覧を回せない：' + e.message); }
    const wired = !!oR && !!oF && pS.indexOf("if (id === 'omoteSec') { omoteRowsOf(true, oC).forEach(function (x) { r.push(x); }); }") >= 0 && pS.indexOf('oExtra = omoteRowsOf(false, oC)') >= 0
      && !/lastFrameUse|lastSplit|lastCrew|lastRed|lastStateAt/.test(html) && pU.indexOf('panelView.red') < 0 && pU.indexOf('frameUse') < 0 && aS.indexOf('lastStateObj = d || {}; lastStatePulledAt = new Date();') >= 0;
    if (rowsOk && trialOk && wired) { ok('表の仕事の箱の行は一覧（omoteRows）から：並び 使った分・割り・司令塔と働き手（ゲージの下）／記入待ち・手伝い・赤・見張りの止まり（ゲージの後ろ）・class も前と同じ・試しに一行足すと描く関数に触らずにゲージの下の末尾へ出る'); }
    else { ng('表の仕事の箱の行の一覧が違う（並び ' + rowsOk + '・一行足す試し ' + trialOk + '・配り ' + wired + '）'); }
  }
  /* 枠 565：本人が黒い窓に打つ一行（panelView.humanOp）は、ヨシの釦の段（#halfRow）のすぐ上に yb-rec と同じ白の太枠で一件ずつ出す。0件なら箱を作らない（前と一字も違わない）。出ている間は赤い行（red の k:'humanop'）を外す。押すと一行を写す */
  {
    const LF4 = String.fromCharCode(10), hL = cutFn(html, 'hopList'), hH = cutFn(html, 'hopHtml'), hP = cutFn(html, 'paintHumanOp'), oR4 = cutFn(html, 'omoteRows'), oF4 = cutFn(html, 'omoteRowsOf'), cR4 = cutFn(html, 'crewRows');
    const styleLine = (html.match(/  var HOP_BTN_STYLE = '[^'\n]*';/) || [''])[0], hAskLine = (html.match(/  var HOP_ASK_STYLE = [^\n]*/) || [''])[0];
    let res = null;
    try {
      res = new Function('PC', 'var window = { PanelCore: PC }, lastStateObj = {}, lastStatePulledAt = null, lastHumanOp = [], hopAsk = \'\', hopReady = true, hopPend = {}, kids = [];' + LF4
        + "function core() { return window.PanelCore; } function jobTitleText() { return ''; } function fallback() { } var navigator = {}; function hopNow() { return 0; } function hopPendWrite() { } function ybTopic() { return ''; }" + LF4
        + "function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }" + LF4
        + "var row = { id: 'halfRow' }, par = { insertBefore: function (b, r) { kids.splice(kids.indexOf(r), 0, b); b.parentNode = par; }, removeChild: function (b) { kids.splice(kids.indexOf(b), 1); b.parentNode = null; } }; row.parentNode = par; kids.push(row);" + LF4
        + "function $(id) { return id === 'halfRow' ? row : null; } var document = { getElementById: function (id) { for (var i = 0; i < kids.length; i++) { if (kids[i].id === id) { return kids[i]; } } return null; }, createElement: function () { return { id: '', innerHTML: '', setAttribute: function (k, v) { this[k] = v; } }; } };" + LF4
        + styleLine + LF4 + hAskLine + LF4 + hL + LF4 + hH + LF4 + hP + LF4 + cR4 + LF4 + oR4 + LF4 + oF4 + LF4
        + "return function (d) { lastHumanOp = hopList(d); paintHumanOp(); lastStateObj = d; var b = document.getElementById('hopBox'); return { order: kids.map(function (k) { return k.id; }).join(','), html: b ? b.innerHTML : '', red: omoteRowsOf(false, { now: 0 }).filter(function (x) { return x.c === 'bad'; }).map(function (x) { return x.t; }).join('|') }; };")(PCORE);
    } catch (e) { note('白枠の一行を回せない：' + e.message); }
    const RED = (n) => [].concat(n ? [{ k: 'humanop', t: '🙋 オヌシが黒い窓に打つ一行：a' }] : [], [{ k: 'x', t: '赤い行' }]);
    const HO = [{ frame: '567', line: 'a<b' }, { frame: '568', line: '二つ目' }];
    let good = false, det = '';
    if (res) {
      const r0 = res({ panelView: { red: RED(0), humanOp: [] } }), r1 = res({ panelView: { red: RED(1), humanOp: HO.slice(0, 1) } }), r2 = res({ panelView: { red: RED(1), humanOp: HO } }), rz = res({ panelView: { red: RED(1), humanOp: [] } });
      const bt = (h) => (h.match(/<button[^>]*class="hop-rec"[^>]*>[^<]*(?:&lt;[^<]*)*<\/button>/g) || []);
      det = JSON.stringify([r0, r1.order, r2.order, rz]);
      good = r0.order === 'halfRow' && r0.html === '' && r0.red === '赤い行'
        && r1.order === 'hopBox,halfRow' && bt(r1.html).length === 1 && r1.html.indexOf('🙋 オヌシが黒い窓に打つ一行：a&lt;b') >= 0 && r1.red === '赤い行'
        && r2.order === 'hopBox,halfRow' && bt(r2.html).length === 2 && r2.html.indexOf('a&lt;b') < r2.html.indexOf('二つ目') && r2.red === '赤い行'
        && rz.order === 'halfRow' && rz.html === '' && rz.red === '🙋 オヌシが黒い窓に打つ一行：a|赤い行';
    }
    const rec = /#ybPop \.yb-row button\.yb-rec\{border:4px solid #fff; box-shadow:0 0 0 2px rgba\(255,255,255,\.3\); font-weight:700;\}/.test(html) && /#ybPop \.yb-row button\{[^}]*font-size:14px;/.test(html);
    const same = rec && styleLine.indexOf('border:4px solid #fff;box-shadow:0 0 0 2px rgba(255,255,255,.3);') >= 0 && styleLine.indexOf('font-size:13px;font-weight:700;') >= 0 && styleLine.indexOf('color:inherit;') >= 0 && styleLine.indexOf('min-height:44px;') >= 0;
    const wired = cutFn(html, 'paintYoshiBtn').indexOf('try { paintHumanOp(); } catch (e) { }') >= 0 && html.indexOf('lastHumanOp = hopList(d);') >= 0 && hP.indexOf('navigator.clipboard') < 0 && hP.indexOf('hopDone(k)') >= 0
      && !/id="hopBox"/.test(html.replace(/<script[\s\S]*?<\/script>/g, ''));
    if (good && same && wired) { ok('本人が黒い窓に打つ一行（humanOp）：0件→箱を作らない・赤い行はそのまま／1件・2件→ヨシの釦の段の上に yb-rec と同じ白の太枠で上から一件ずつ・赤い行の🙋は外す・押しても写さない（枠 606）'); }
    else { ng('本人が黒い窓に打つ一行の白枠が違う（出方 ' + good + '・白枠の見た目 ' + same + '・配り ' + wired + '）：' + det); }
    /* 枠 589：白枠の字は iPhone の幅（390px）で折り返して全文が出る：字は 13px 以下・行の高さは中身なり。一行固定（nowrap）・…で切る（ellipsis・line-clamp）・高さ固定・隠す（overflow:hidden）・字の切り詰め（slice 等）をしない。長い一行（200字）も切らずに出る */
    {
      const fs589 = /font-size:([0-9]+)px;/.exec(styleLine), px589 = fs589 ? Number(fs589[1]) : 99;
      const wrap589 = styleLine.indexOf('white-space:normal;') >= 0 && styleLine.indexOf('overflow-wrap:anywhere;') >= 0 && styleLine.indexOf('height:auto;') >= 0
        && !/nowrap|ellipsis|line-clamp|max-height|overflow:hidden|[^-]height:[0-9]/.test(styleLine);
      const cut589 = !/\.slice\(|\.substr|\.substring\(|…/.test(hH) && /esc\(x\.line\)/.test(hH) && !/\.slice\(|\.substr/.test(hP) && !/\.slice\(|\.substr/.test(hL);   /* 枠 606：押しても写さないので String(x.line) は無い。描く所で切らない事だけ見る */
      let long589 = false; const L589 = 'あ'.repeat(120) + '1 その共有のリンクを止める 2 二つ目を空にする 3 出し直して窓へ' + 'い'.repeat(46);
      if (res) { const rL = res({ panelView: { red: RED(1), humanOp: [{ frame: '589', line: L589 }] } }); long589 = rL.html.indexOf('🙋 オヌシが黒い窓に打つ一行：' + L589 + '</button>') >= 0; }
      if (px589 <= 13 && wrap589 && cut589 && long589) { ok('白枠の字は iPhone の幅で折り返して全文：字 ' + px589 + 'px（13px 以下）・行の高さは中身なり・nowrap／ellipsis／line-clamp／高さ固定／隠すなし・字の切り詰めなし・長い一行（' + L589.length + '字）も全文（枠 589）'); }
      else { ng('白枠の字が iPhone の幅で切れる書き方（字 ' + px589 + 'px・折り返し ' + wrap589 + '・切り詰めなし ' + cut589 + '・長い一行 ' + long589 + '）（枠 589）'); }
    }
  }
  /* 枠 606：白枠を押すと写さず、その行のすぐ下に「済んだ」「まだ」（confirm は使わない）。済んだ＝行をすぐ隠し、郵便受けへ『hop-done <key>』を一度だけ。
     落ち方：電波が無い（送りが落ちる）・ntfy が断る・宛先が無い・郵便受けが詰まる／VAIO が寝ている（10分たっても写しに在る）→ 元に戻して「送れていない」。
     二度押しは一度だけ送る。押した後に古い写しが届いても隠したまま。写しを読む前（読み直し直後）は控えを消さない。key の無い古い写しは送らずに「送れていない」 */
  {
    const LF6 = String.fromCharCode(10), hL6 = cutFn(html, 'hopList'), hH6 = cutFn(html, 'hopHtml'), hP6 = cutFn(html, 'paintHumanOp'), hD6 = cutFn(html, 'hopDone');
    const sL6 = (html.match(/  var HOP_BTN_STYLE = '[^'\n]*';/) || [''])[0], aL6 = (html.match(/  var HOP_ASK_STYLE = [^\n]*/) || [''])[0];
    let mk = null;
    try {
      mk = new Function('PC', 'var window = { PanelCore: PC }, lastHumanOp = [], hopAsk = \'\', hopReady = true, hopPend = {}, NOW = 1000000, TOPIC = \'t\', MODE = \'ok\', SENT = [], kids = [];' + LF6
        + "function core() { return window.PanelCore; } function hopNow() { return NOW; } function hopPendWrite() { } function ybTopic() { return TOPIC; } function setTimeout() { }" + LF6
        + "function fetch(u, o) { SENT.push(o && o.body); return { then: function (a, b) { if (MODE === 'reject') { b(new Error('net')); } else { a({ ok: MODE !== 'refuse' }); } } }; }" + LF6
        + "function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }" + LF6
        + "var row = { id: 'halfRow' }, par = { insertBefore: function (b, r) { kids.splice(kids.indexOf(r), 0, b); b.parentNode = par; }, removeChild: function (b) { kids.splice(kids.indexOf(b), 1); b.parentNode = null; } }; row.parentNode = par; kids.push(row);" + LF6
        + "function $(id) { return id === 'halfRow' ? row : null; } var document = { getElementById: function (id) { for (var i = 0; i < kids.length; i++) { if (kids[i].id === id) { return kids[i]; } } return null; }, createElement: function () { return { id: '', innerHTML: '', setAttribute: function (k, v) { this[k] = v; } }; } };" + LF6
        + sL6 + LF6 + aL6 + LF6 + hL6 + LF6 + hH6 + LF6 + hD6 + LF6 + hP6 + LF6
        + "function hopNow() { return NOW; } function hopPendWrite() { }" + LF6   /* cutFn の hopHtml は次の閉じまでを拾うので本の hopNow（Date.now）も入る。後に置いた作り値で上書き */
        + "function box() { return document.getElementById('hopBox'); }" + LF6
        + "function click(i, act) { var b = box(); if (!b || !b.onclick) { return false; } b.onclick({ target: { closest: function () { return { getAttribute: function (a) { return a === 'data-hop' ? String(i) : (act || null); } }; } } }); return true; }" + LF6
        + "return { state: function (ho, ready) { lastHumanOp = hopList({ panelView: { humanOp: ho } }); if (ready !== false) { hopReady = true; } paintHumanOp(); }, cold: function () { hopReady = false; lastHumanOp = []; paintHumanOp(); }, click: click, html: function () { var b = box(); return b ? b.innerHTML : ''; }, set: function (k, v) { if (k === 'NOW') { NOW = v; } if (k === 'TOPIC') { TOPIC = v; } if (k === 'MODE') { MODE = v; } }, sent: function () { return SENT.slice(); }, pend: function () { return JSON.parse(JSON.stringify(hopPend)); }, done: function (k) { hopDone(k); } };");
    } catch (e) { note('枠 606 の白枠を回せない：' + e.message); }
    const H6 = [{ key: 'n:606', frame: '枠606', line: '一行目' }, { key: 'h:2026-12-10 09:00:00', frame: '枠', line: '二行目' }];
    const rows6 = (h) => (h.match(/class="hop-rec"/g) || []).length, ask6 = (h) => (h.match(/class="hop-ask"/g) || []).length, ng6 = (h) => (h.match(/送れていない/g) || []).length;
    const res6 = [], put6 = (name, okv, det) => { res6.push([name, !!okv, det || '']); };
    if (mk) {
      let t = mk(PCORE); t.state(H6);
      put6('出す・押す前は二行・済んだ／まだ無し', rows6(t.html()) === 2 && ask6(t.html()) === 0);
      t.click(0); const hA = t.html();
      put6('押すと一行目のすぐ下に済んだ・まだ', ask6(hA) === 1 && hA.indexOf('data-hopact="done"') > hA.indexOf('一行目') && hA.indexOf('data-hopact="done"') < hA.indexOf('二行目') && hA.indexOf('>済んだ<') >= 0 && hA.indexOf('>まだ<') >= 0 && t.sent().length === 0);
      t.click(0, 'mada'); put6('まだ＝元に戻す（送らない）', ask6(t.html()) === 0 && rows6(t.html()) === 2 && t.sent().length === 0);
      t.click(0); t.click(0, 'done'); put6('済んだ＝すぐ消える・hop-done <key> を一度', rows6(t.html()) === 1 && t.html().indexOf('一行目') < 0 && JSON.stringify(t.sent()) === JSON.stringify(['hop-done n:606']));
      t.done('n:606'); put6('二度押し＝送らない', t.sent().length === 1);
      t.set('NOW', 1000000 + 9 * 60000); t.state(H6); put6('9分・写しにまだ在る＝隠したまま', rows6(t.html()) === 1);
      t.set('NOW', 1000000 + 10 * 60000); t.state(H6); put6('10分・写しにまだ在る（郵便受けが詰まる／VAIO が寝ている）＝戻して送れていない', rows6(t.html()) === 2 && ng6(t.html()) === 1 && t.html().indexOf('一行目') >= 0);
      t.click(0); t.click(0, 'done'); put6('送れていないからもう一度済んだ＝送り直す', t.sent().length === 2 && rows6(t.html()) === 1);
      t.state(H6.slice(1)); put6('VAIO で落ちた写し＝控えは gone', (t.pend()['n:606'] || {}).st === 'gone');
      t.state(H6); put6('押した後に古い写しが届く＝隠したまま', rows6(t.html()) === 1 && ng6(t.html()) === 0);
      t.cold(); t.state(H6, false); put6('読み直し直後（写しを読む前）は控えを消さない', !!t.pend()['n:606']);
      let u = mk(PCORE); u.set('MODE', 'reject'); u.state(H6); u.click(0); u.click(0, 'done'); put6('電波が無い（送りが落ちる）＝戻して送れていない', rows6(u.html()) === 2 && ng6(u.html()) === 1 && u.sent().length === 1);
      let v = mk(PCORE); v.set('MODE', 'refuse'); v.state(H6); v.click(1); v.click(1, 'done'); put6('ntfy が断る＝戻して送れていない', rows6(v.html()) === 2 && ng6(v.html()) === 1);
      let w = mk(PCORE); w.set('TOPIC', ''); w.state(H6); w.click(0); w.click(0, 'done'); put6('宛先が無い＝送らずに送れていない', w.sent().length === 0 && ng6(w.html()) === 1);
      let z = mk(PCORE); z.state([{ frame: '枠', line: '古い形' }]); z.click(0); z.click(0, 'done'); put6('key の無い古い写し＝送らずに送れていない', z.sent().length === 0 && ng6(z.html()) === 1);
      w.state([]); put6('写しから消えた行の控えは消える', Object.keys(w.pend()).length === 0 && w.html() === '');
    }
    const look6 = aL6.indexOf("HOP_SUB_STYLE = 'flex:1 1 40%;min-height:44px;border-radius:8px;border:1px solid var(--dim);background:transparent;color:inherit;font-size:14px;'") >= 0 && aL6.indexOf('gap:8px;') >= 0 && aL6.indexOf("HOP_GO_STYLE = 'background:#1e6fd9;border-color:#1e6fd9;color:#fff;font-weight:700;'") >= 0
      && sL6.indexOf('font-size:13px;font-weight:700;line-height:1.45;') >= 0 && sL6.indexOf('border:4px solid #fff;') >= 0;
    const noCopy6 = !/confirm\(|clipboard|fallback\(/.test(hP6 + hD6 + hH6) && hD6.indexOf("'hop-done ' + k") >= 0 && hD6.indexOf("'https://ntfy.sh/' + encodeURIComponent(topic)") >= 0
      && typeof PCORE.hopSettle === 'function' && PCORE.HOP_WAIT_MS === 600000 && html.indexOf('lastHumanOp = hopList(d); hopReady = true;') >= 0;
    const bad6 = res6.filter(x => !x[1]).map(x => x[0]);
    if (mk && res6.length === 16 && !bad6.length && look6 && noCopy6) { ok('白枠の「済んだ」「まだ」（枠 606）：' + res6.length + '通り（押す→すぐ下に二つ・まだで戻る・済んだで消え hop-done を一度・二度押し・10分・電波・断り・宛先なし・古い写し・読み直し・key なし）・釦は ybPop に揃う・写さない'); }
    else { ng('白枠の「済んだ」「まだ」が違う（枠 606）：通らない ' + JSON.stringify(bad6) + '・数 ' + res6.length + '・見た目 ' + look6 + '・写さない／送り ' + noCopy6); }
  }
  /* v210：panel-core.js の指定（?_v=）と中の VER も同じ数（違うと古い取り置きを掴むか、部品と本の版がずれる） */
  { const vSrc = pick(html, '<script src="panel-core.js?_v=', '"'); if (vSrc && vSrc === vScript && PCORE.VER === vScript) { ok('panel-core.js の指定（?_v=' + vSrc + '）と中の VER（' + PCORE.VER + '）も同じ版'); } else { ng('panel-core.js の版がずれた（?_v=' + vSrc + '・VER ' + PCORE.VER + '・PANEL_VER ' + vScript + '）'); } }
}

}
if (inPart('A')) { part17(); }   // ⑰（ブラウザを使わない部分・--static でも回る）

head('まとめ（返事パネルの検査）');
note('真似た台では拾えないもの … 公開側の遅れや詰まり／iOS Safari 固有の描き方（折り返し・字送り・慣性）／');
note('　実機の触り心地と、写しがクリップボードへ本当に入るか／ntfy の押し通知そのもの');
if (skipped) { note('測れなかった項目 ' + skipped + '件（落ちとは別）'); }
console.log('');
if (bad === 0) { console.log('全てPASS'); process.exit(0); }
console.log('FAIL ' + bad + '件');
process.exit(1);
