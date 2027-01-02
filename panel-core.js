/* panel-core.js — 返事パネルの数え方と字の組み立て（2026-11-22・本人の枠 七十四・panel v210）
 *
 * 目的：まとめて写すの残り・頭の字・三つの箱・見込みの字を、パネル（panel.html・端末のブラウザ）と
 *   VAIO の panelView（panel-view.js・node）が**同じ一つの物**で組む。前は二か所に同じ字の写しがあり、
 *   片方だけ先に公開されると数が食い違った（11-22 03:41：panelView 0件・本人の画面 残1）。
 * 読み方：ブラウザは <script src="panel-core.js?_v=<版>"> で読み、window.PanelCore に置く。
 *   node は require('./panel-core.js')。どちらも同じ関数を返す（UMD の形）。
 * 決まり：ここには端末だけの物を持たない。今の刻（now）・写した印（端末の localStorage）・センコの印の刻は、
 *   呼ぶ側が引数で渡す。DOM・fetch・localStorage・Date.now() はここで使わない。
 *   ＊pad2s と kumoEtaSec だけは「呼ぶ側の時計の帯」で HH:MM を読む（端末は端末の帯・VAIO は日本の帯。どちらも日本で使う）。
 * 版：VER は panel.html の PANEL_VER・verTag・panel-ver.txt と同じ数（panel-check.js の ⑰ が揃うかを見る）。
 */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module && module.exports) { module.exports = m; }
  else { root.PanelCore = m; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var VER = '435';
  var WAIT_TEXT = '待機中、、、。', POINT_TEXT = 'まとめて写すヨシ！', WORK_TEXT = '作業中、、、。', LOST_TEXT = '接続不良、、、。', CHECKING_TEXT = '確認中、、、。', REST_TEXT = '休憩中、、、。', YOSHI_TEXT = 'ヨシ待ち、、、。', CHECK_TEXT = '検査中、、、。', ASK_TEXT = '問いを出しています', ASK_LATE_TEXT = '問いの札が届いていません', IDLE_TITLE = '待機中', BUSY_TITLE = '作業中', CLOSED_TEXT = '窓が閉じています', ASK_LATE_SEC = 300;   /* 枠 1185（v398）：BUSY_TITLE＝作業中で名が無い時の見出し（仕事の名として数えない・noName） */   /* v287（枠 四百三十九）：ASK＝窓はヨシ待ちで止まったが、問いの札がまだ札の一覧に届いていない間。5分（statAt から）を越えたら ASK_LATE */

  /* ---- 刻 ---- */
  /* センコが読んだ刻（state.json の senkoReadAt「YYYY-MM-DD HH:mm:ss」・日本の時計）を epoch 秒に。読めなければ 0（v200） */
  function senkoEpoch(s) { var m = /^([0-9]{4}-[0-9]{2}-[0-9]{2}) ([0-9]{2}:[0-9]{2}:[0-9]{2})$/.exec(String(s || '')); if (!m) { return 0; } var t = Date.parse(m[1] + 'T' + m[2] + '+09:00'); return isNaN(t) ? 0 : Math.floor(t / 1000); }
  /* 刻を「HH:MM」の字にする（呼ぶ側の時計の帯・v98） */
  function pad2s(sec) {
    var t = new Date(sec * 1000);
    return ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2);
  }
  /* 枠 1041 の足し5（v376）：終わりの見込みの刻は月日つき「12月24日 18:05」。いつも日本の時計で（端末の帯に依らない）。今日の内でも月日を付ける */
  function mdhm(sec) { var d = new Date((Number(sec) + 9 * 3600) * 1000); return (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日 ' + ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); }
  /* 枠 1180（v394）：顔の一番上の「終了予定」だけに使う。出す日が今日（日本の時計）と同じ時だけ頭に「今日 」を付ける。ほかの日付は mdhm のまま */
  function endDayLabel(sec, nowSec) { sec = Number(sec) || 0; nowSec = Number(nowSec) || 0; if (!(sec > 0)) { return ''; } var t = mdhm(sec); return (nowSec > 0 && Math.floor((sec + 9 * 3600) / 86400) === Math.floor((nowSec + 9 * 3600) / 86400)) ? ('今日 ' + t) : t; }
  /* 紙 2034（v418・本人 12-31 23:59「終了予定…の予想される使用量をこのグラフの先に青でおおよそのメモリで」）：週の棒の今の色の先に足す青の長さ（%）。
     ratePerHour（panelView.usageBand.week・1時間に何%）×（fullEndSec − 今）の時間。棒の右の端（100 − 今の%）で止める。値が片方でも無い・数でない時と、終了予定が過ぎた時は 0（青を出さない） */
  function weekAhead(pNow, ratePerHour, fullEndSec, nowSec) { var p = Number(pNow), r = Number(ratePerHour), e = Number(fullEndSec), n = Number(nowSec); if (ratePerHour === null || ratePerHour === undefined || fullEndSec === null || fullEndSec === undefined || !isFinite(p) || !isFinite(r) || !isFinite(e) || !isFinite(n) || !(r > 0) || !(e > 0) || !(e > n)) { return 0; } var a = r * (e - n) / 3600, room = Math.max(0, 100 - Math.max(0, Math.min(100, p))); return Math.round(Math.min(a, room) * 10) / 10; }
  function mdJi(sec) { var d = new Date((Number(sec) + 9 * 3600) * 1000); return (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日 ' + d.getUTCHours() + '時' + ('0' + d.getUTCMinutes()).slice(-2) + '分'; }
  function newestTime(arr) {
    var t = 0;
    (arr || []).forEach(function (d) { if (d && (d.time || 0) > t) { t = d.time || 0; } });
    return t;
  }

  /* ---- まとめて写すの残り ---- */
  /* 「写せます（N件）」の札は数にも目次にも入れない（v116） */
  function isCountCard(d) {
    return /^写せます（[0-9]+件）$/.test(String((d && d.message) || '').trim());
  }
  /* 押し通知が、どれかの札と同じ出来事か（v209）。印（eid）が有れば印で、無ければ同じ題で札の刻の60秒前〜15分後。札は写した物も含めて見る */
  function ntfyOfCard(e, cards) { if (!e) { return false; } var tt = String(e.title || '').trim(), et = Number(e.time || 0); return (cards || []).some(function (c) { if (!c) { return false; } if (e.eid) { return c.eid === e.eid; } var ct = Number(c.time || 0); return !!tt && String(c.title || '').trim() === tt && et >= ct - 60 && et <= ct + 900; }); }
  /* 写していない札と押し通知を、刻の新しい順に一本にする（v114・v177・v200・v209 の決まりを一つに）。
     o.rows＝札の全件（写した物も含む）／o.ntfySent＝押し通知の全件／o.readAt＝センコが読んだ刻（epoch 秒・0 で無し）
     o.cardCopied(d)・o.ntfyCopied(e)＝端末で本人が押した写した印（端末の中だけ。VAIO は渡さない）。
     返す物：[{ t, kind: 'card'|'ntfy', card|ntfy, pushed }]。まとめて写すの残りはこの長さ。 */
  function todoList(o) {
    o = o || {};
    var rows = Array.isArray(o.rows) ? o.rows : [], sent = Array.isArray(o.ntfySent) ? o.ntfySent : [], readAt = Number(o.readAt) || 0;
    var cardCopied = (typeof o.cardCopied === 'function') ? o.cardCopied : function () { return false; };
    var ntfyCopied = (typeof o.ntfyCopied === 'function') ? o.ntfyCopied : function () { return false; };
    var covers = function (t) { return readAt > 0 && Number(t || 0) > 0 && Number(t) <= readAt; };
    var a = [], pushEid = {};
    sent.forEach(function (e) { if (e && e.eid) { pushEid[e.eid] = 1; } });
    rows.forEach(function (d) {
      if (!d || isCountCard(d)) { return; }
      if (cardCopied(d) || covers(d.time)) { return; }
      a.push({ t: d.time || 0, kind: 'card', card: d, pushed: !!(d.eid && pushEid[d.eid]) });
    });
    sent.forEach(function (e) {
      if (!e || ntfyOfCard(e, rows)) { return; }   /* 札と同じ出来事の押し通知は札の行にまとめる（写した札も含めて見る） */
      if (ntfyCopied(e) || covers(e.time)) { return; }
      a.push({ t: e.time || 0, kind: 'ntfy', ntfy: e });
    });
    a.sort(function (x, y) { return y.t - x.t; });
    return a;
  }
  /* 釦の字（v117：M＝N。v211（本人の枠 七十八）：0件は「まとめて写す」の字だけ（0件とは書かない）。パネルの釦は上に「まとめて写す」・下に小さく「N件」を出し、この字は釦の aria-label と panelView.label に入る） */
  function todoLabel(n) { n = Math.max(0, Number(n) | 0); return n > 0 ? ('まとめて写す（残' + n + '／' + n + '件）') : 'まとめて写す'; }

  /* ---- 頭の字 ---- */
  /* 札まとめ中（v188・v189）：止まってから札が一覧に出るまで。o＝{ owedAt, owedEta, rows, now } */
  function cardsPending(o) {
    o = o || {}; var owedAt = Number(o.owedAt) || 0, owedEta = Number(o.owedEta) || 0, now = Number(o.now) || 0;
    if (!(owedAt > 0)) { return false; }
    if (now - owedAt > Math.max(600, (owedEta > owedAt ? owedEta - owedAt + 900 : 0))) { return false; }   /* v189：雲の検査を待つ間は見込みの後15分まで */
    return newestTime(o.rows || []) < owedAt;
  }
  function cardEtaSec(o) { o = o || {}; var owedAt = Number(o.owedAt) || 0, owedEta = Number(o.owedEta) || 0; return owedEta > owedAt ? owedEta : (owedAt + 150); }
  function cardLate(o) { o = o || {}; return cardsPending(o) && (Number(o.now) || 0) > Math.max((Number(o.owedAt) || 0) + 180, cardEtaSec(o) + 30); }
  function cardPendText(o) { return cardLate(o) ? '札が遅れている' : '札まとめ中、、、。'; }   /* v207：短い一言だけ */
  /* 雲待ちの一行（kumo）の「見込み HH:MM」を秒に。見込みの前なら刻を、過ぎていれば 0（v169） */
  function kumoEtaSec(kumo, now) {
    var m = String(kumo || '').match(/見込み[ ]*([0-9]{1,2}):([0-9]{2})/); if (!m) { return 0; }
    now = Number(now) || 0;
    var d = new Date(now * 1000); d.setHours(Number(m[1]), Number(m[2]), 0, 0);
    var sec = Math.floor(d.getTime() / 1000);
    if (sec < now - 12 * 3600) { sec += 24 * 3600; }
    return sec > now ? sec : 0;
  }
  /* v294（枠 495）：声づくりが何回の走りに分かれる時、雲待ちの一行（kumo）の「全部の終わり HH:MM」を秒に。無い・過ぎていれば 0 */
  function kumoAllSec(kumo, now) {
    var m = String(kumo || '').match(/全部の終わり[ ]*([0-9]{1,2}):([0-9]{2})/); if (!m) { return 0; }
    now = Number(now) || 0;
    var d = new Date(now * 1000); d.setHours(Number(m[1]), Number(m[2]), 0, 0);
    var sec = Math.floor(d.getTime() / 1000);
    if (sec < now - 12 * 3600) { sec += 24 * 3600; }
    return sec > now ? sec : 0;
  }
  /* 待ちでも下請けか雲が動いている間の頭の字（v206・v207：括弧と次「…」は付けない。det は使わない） */
  function uraBusyText(U, det) {
    var a = function (x) { return Array.isArray(x) ? x : []; }; U = (U && typeof U === 'object') ? U : {};
    var S = U.sub || {}, C = U.cloud || {};
    var ns = Math.max(Math.max(0, Number(S.running) | 0), a(S.items).length), nc = Array.isArray(C.running) ? C.running.length : Math.max(0, Number(C.running) | 0);
    if (!(ns > 0 || nc > 0)) { return ''; }
    return '裏方作業中、、、。';
  }
  /* 頭の字（v207：短い一言だけ）。順は 止まり→動きなし→検査中→待ち→作業中→（走っていて雲の検査中）→走っている→ヨシ待ち→札まとめ中→雲の見込みの前→写す物あり→接続不良→待機中。
     o＝{ stat, cloud, detail, ura, lost（生存の途切れ）, owedAt, owedEta, rows（札の全件）, kumo, left（まとめて写すの残り）, now } */
  /* 走る猫の間か（v172：作業中と検査中。生存が途切れていたら走らせない） */
  function isRunning(stat, lost) { return !lost && (String(stat || '') === '作業中' || String(stat || '') === '検査中'); }
  /* 枠 三百二十六（v263）：仕事が残っているか＝表の仕事の段（stepTotal>stepDone）・順番待ち（waitN）・裏方（ura）・ヨシ待ち・作業中／検査中／止まり／動きなし。頭の字と猫の絵（headCat）が同じ一つの判定を使う */
  function workLeft(o) {
    o = o || {}; var stat = String(o.stat || '');
    return (Number(o.yoshiN) || 0) > 0 || (Number(o.waitN) || 0) > 0 || (Number(o.stepTotal) || 0) > (Number(o.stepDone) || 0) || !!uraBusyText(o.ura || null, o.detail) || stat === '作業中' || stat === '検査中' || /^止まり/.test(stat) || stat === '動きなし' || stat === 'ヨシ待ち';
  }
  function headText(o) {
    o = o || {};
    var stat = String(o.stat || ''), lost = !!o.lost, running = isRunning(stat, lost);
    if ((o.resting || o.checking) && (stat === '待ち' || stat === '') && !lost && !workLeft(o)) { return REST_TEXT; }   /* 枠 三百二十六（v263）：『休憩中』（寝ている猫）は、表の仕事の段・裏方・順番待ち・ヨシ待ちが全部無い時だけ */   /* 枠 三百十四：窓が待ちの時（寝ている猫）は、記録が5分途切れて『確認中』の時も『休憩中』（接続不良は残す） */   /* 枠 三百五：最後の合図が idle_prompt で窓が生きていて枠0件なら、記録が古くても『休憩中』（確認中・接続不良にしない） */
    if (!lost && o.checking) { return CHECKING_TEXT; }   /* v256（枠 二百八十七）：記録が5分途切れたら『確認中』（15分戻らない時だけ下の『接続不良』） */
    if (lost) { return LOST_TEXT; }   /* v251（枠 二百七十二）：見張りの記録が3分途切れたら、作業中・ヨシ待ちより上に接続不良（凍った『作業中』を出し続けない） */
    if (/^止まり/.test(stat)) { return '止まり'; }
    if (stat === '動きなし') { return '動きなし'; }
    if ((Number(o.yoshiN) || 0) > 0) { return YOSHI_TEXT; }   /* v250（枠 二百七十一）：順は ヨシ待ち＞作業中＞まとめて写す＞待機中＞接続不良。ヨシ待ちが一件でもあれば、作業中でもヨシ待ち */
    if (stat === '検査中') { return CHECK_TEXT; }
    if (stat === '待ち') { var ub = uraBusyText(o.ura || null, o.detail); return ub || (/^窓が閉じている/.test(String(o.detail || '')) ? CLOSED_TEXT : (workLeft(o) ? WAIT_TEXT : REST_TEXT)); }   /* v307（棚 #34）：窓が閉じている（detail）時は『待機中』と出さず『窓が閉じている』（裏方が動いていればそちらが先） */   /* 枠 三百十四：待ちの時の字は『待機中』でなく『休憩中』（brief.txt の head も同じ） */
    if (stat === '作業中') { return WORK_TEXT; }
    if (running && /^検査中：/.test(String(o.cloud || ''))) { return CHECK_TEXT; }
    if (running) { return WORK_TEXT; }
    if (stat === 'ヨシ待ち') { var sAt = Number(o.statAt) || 0, nw = Number(o.now) || 0; return (sAt > 0 && nw - sAt > ASK_LATE_SEC) ? ASK_LATE_TEXT : ASK_TEXT; }   /* v287（枠 四百三十九）：ヨシ待ちと出すのは届いた問いの札（yoshiN）がある時だけ（上の行）。窓がヨシ待ちでも札が0件の間は『問いを出しています』、5分を越えたら『問いの札が届いていません』 */
    if (cardsPending(o)) { return cardPendText(o); }
    if (kumoEtaSec(o.kumo, o.now) > 0) { return POINT_TEXT; }
    if ((Number(o.left) || 0) > 0) { return POINT_TEXT; }
    if (lost) { return LOST_TEXT; }
    return workLeft(o) ? WAIT_TEXT : REST_TEXT;   /* 枠 三百二十六（v263）：仕事が残るのに休憩中と出さない */
  }

  /* 枠 三百二十六（v263）：頭の猫の絵を、頭の字と同じ判定から決める。'sleep'＝寝ている猫（休憩中・接続不良）／'green'＝緑の服の猫（確認中・待機中＝仕事が残っている）／''＝ほかの絵は今までの順（作業中のコマ送り・指差し・ヨシ待ち） */
  function headCat(o) {
    var t = headText(o);
    if (t === POINT_TEXT && !(kumoEtaSec((o || {}).kumo, (o || {}).now) > 0)) { return 'green'; }   /* v432（紙 w1312・本人 1-2 12:17「猫がこのポーズしてるっていうのは途中の合図でもあるから、なんかそっちに戻してもらえないと、ちょっとよくわからなくなる。」）：写していない札の数だけで「まとめて写すヨシ！」の時は、台が止まっているのでいつもの止まっている猫（緑の服）。字は今のまま・雲待ちの見込みの指差しは今のまま */
    return (t === LOST_TEXT) ? 'sleep' : ((t === REST_TEXT || t === CHECKING_TEXT || t === WAIT_TEXT || t === ASK_TEXT || t === ASK_LATE_TEXT) ? 'green' : '');   /* v290（枠 四百四十七）：上の見出しが「待機中」の時（仕事が全部無い『休憩中』も）は緑の服の猫。寝ている猫は接続不良だけ */   /* v287（枠 四百三十九）：問いを出している間はヨシ待ちの絵にしない（待機中の緑の服の猫） */
  }

  /* 枠の番号を字から外す（枠 三百七十五）。「次の仕事が3件」のような数は残す（件・本・個・つ・通が続く物は枠の番号と見ない）。 */
  function noFrame(s) {
    return String(s == null ? '' : s)
      .replace(/(?:橋の)?枠[ 　]*[#＃]?[一二三四五六七八九十百千〇零0-9０-９]+(?:[・、〜～-][一二三四五六七八九十百千〇零0-9０-９]+)*(?![一二三四五六七八九十百千〇零0-9０-９件本個つ通覧])(?:番)?(?:[ 　]*[：:]|の|で)?/g, '')
      .replace(/（[ 　・、]*）|\([ 　・、]*\)|「[ 　]*」/g, '')
      .replace(/[ 　]{2,}/g, ' ')
      .replace(/^[ 　：:、。・]+/, '').trim();
  }

  /* 枠 三百三十八（v267）：頭の字（猫の横）は状態の短い字でなく詳しい文。枠 三百八十九（v278）：普通の丁寧な言葉（三百七十五の猫の口ぶりはやめた・伝える中身は同じ）・枠の番号は出さない・何をしているか／なぜか・いつ終わるか・本人がする事。色は g＝緑（何もしなくてよい）・y＝黄（見ておく）・r＝赤（手が要る）。
     ＊元の判定は headText（状態の短い字）のまま使い、その字から場面を決める（絵の headCat・panelView の head と同じ一つの判定）。
     ＊「何をしているか・なぜか」は o.nya（窓が控えの「ねこ:」の行に平たい言葉で書き、panelView.nya で届く）。無ければ場面ごとの決まった一文。作業中・雲の検査・待ちの場面だけで使う。
     ＊終わる刻はある欄からだけ出す：o.endSec（今の仕事の見込みの終わり・秒）か o.etaMin（あと分）か雲の一行の「見込み HH:MM」（kumo）。どれも無ければ刻は書かない。
     ＊返すのは {t, c}。元の字は headText で取れる（検査・様子を写す・brief.txt はそちらを読む）。 */
  /* 枠 732（v309）：ヨシの印 yMMDD-HHmm（立てた刻）→ epoch 秒。年は無いので今の年で組み、今より先になれば前の年。読めなければ 0 */
  function markSec(m, now) {
    var x = /^y([0-9]{2})([0-9]{2})-([0-9]{2})([0-9]{2})/.exec(String(m || '')), nw = Number(now) || 0;
    if (!x || !(nw > 0)) { return 0; }
    var d0 = new Date(nw * 1000), mo = Number(x[1]), dd = Number(x[2]), hh = Number(x[3]), mi = Number(x[4]);
    if (mo < 1 || mo > 12 || dd < 1 || dd > 31 || hh > 23 || mi > 59) { return 0; }
    var t = new Date(d0.getFullYear(), mo - 1, dd, hh, mi, 0).getTime() / 1000;
    if (t > nw + 60) { t = new Date(d0.getFullYear() - 1, mo - 1, dd, hh, mi, 0).getTime() / 1000; }
    return t;
  }
  function headAct(o) {
    o = o || {};
    var lab = headText(o), n = function (v) { return Number(v) || 0; }, now = n(o.now);
    var hm = function (sec) { var d = new Date(sec * 1000); return d.getHours() + '時' + ('0' + d.getMinutes()).slice(-2) + '分'; };
    var cloudEnd = kumoEtaSec(o.kumo, o.now);
    var jobEnd = n(o.endSec) > now ? n(o.endSec) : (n(o.etaMin) > 0 && now > 0 ? now + n(o.etaMin) * 60 : 0);
    var nya = noFrame(o.nya).replace(/にゃ[ーぁ]*(?=[ 　。．.、！!？?」』）)]|$)/g, '').replace(/[ 　。．.！!]+$/, '');   /* v278（枠 三百八十九）：普通の言葉。控えに前の口ぶりが残っていても、文末の語尾は落とす */
    var say = function (dflt) { return nya || dflt; };
    var wait = function (dflt, end) { return say(dflt) + '。' + (end > 0 ? mdJi(end) + 'ごろ終わる見込みです。' : '') + '今は何もしなくて大丈夫です'; };
    var stepsLeft = n(o.stepTotal) > n(o.stepDone);
    var hopLine = noFrame(o.hopLine).replace(/[ 　]+/g, ' ');
    if (hopLine && lab !== LOST_TEXT && lab !== YOSHI_TEXT) { return { t: 'オヌシが黒い窓に打つ一行があります。' + (n(o.hopAt) > 0 ? hm(n(o.hopAt)) + 'から待っています。' : '') + '「' + (hopLine.length > 40 ? hopLine.slice(0, 40) + '…' : hopLine) + '」を打ってください', c: 'r' }; }   /* 枠 732（v309）：本人が次にする事＝黒い窓に一行を打つ（panelView.humanOp の先頭）・その刻＝見つけた刻 */
    if (lab === REST_TEXT) { return { t: 'いまは休憩中です。残っている仕事は無いので、次の枠を送れます', c: 'g' }; }
    if (lab === CLOSED_TEXT) { return { t: 'Claude Code の窓が閉じています。次の枠を送る前に、窓を開き直してください', c: 'r' }; }   /* v307（棚 #34） */
    if (lab === LOST_TEXT) { return { t: 'VAIOの記録が届いていません。VAIOの電源と網を確認してください', c: 'r' }; }
    if (lab === YOSHI_TEXT) { return { t: 'ヨシの返事を' + Math.max(1, n(o.yoshiN)) + '件待っています。' + (n(o.yoshiSince) > 0 ? hm(n(o.yoshiSince)) + 'から待ちです。' : '') + '問いを読んで、Codeタブでヨシを返してください', c: 'r' }; }   /* 枠 732（v309）：本人が次にする事＝ヨシを返す・その刻＝待ちを立てた刻（印 yMMDD-HHmm の古い方） */
    if (lab === ASK_TEXT) { return { t: '問いを出しています。問いの札が届いたら、下にヨシ待ちの釦が出ます', c: 'y' }; }   /* v287（枠 四百三十九） */
    if (lab === ASK_LATE_TEXT) { return { t: '問いの札が届いていません。Codeタブで問いを確かめてください', c: 'r' }; }
    if (lab === CHECKING_TEXT) { return { t: 'VAIOの記録が少し途切れています。戻るかどうか見ておいてください', c: 'y' }; }
    if (/^止まり/.test(lab) || lab === '動きなし') {
      var what = lab === '動きなし' ? '窓が動いていません' : '窓が止まっています';
      return stepsLeft ? { t: '仕事の段が残っているのに' + what + '。Codeタブに一言打ってください', c: 'r' } : { t: what + '。残りの段は無いので、様子だけ見ておいてください', c: 'y' };
    }
    if (lab === CHECK_TEXT) { return { t: wait('直した物を雲で検査しています', cloudEnd || jobEnd), c: 'g' }; }
    if (lab === WORK_TEXT) {
      if (cloudEnd > 0 && !(jobEnd > 0)) { return { t: wait('雲の結果を待っています', cloudEnd), c: 'g' }; }
      return { t: wait('頼まれた仕事を進めています', jobEnd), c: 'g' };
    }
    if (lab === POINT_TEXT) { return { t: '写していない札が' + (n(o.left) > 0 ? n(o.left) + '件' : '') + 'あります。まとめて写せるので見ておいてください' + (cloudEnd > 0 ? '。雲の結果は' + hm(cloudEnd) + 'ごろ出ます' : ''), c: 'y' }; }
    if (/^札が遅れている/.test(lab)) { return { t: '札が出るのが遅れています。様子を見ておいてください', c: 'r' }; }
    if (/^札まとめ中/.test(lab)) { return { t: '済んだ仕事の札をまとめています。' + (cloudEnd > 0 ? hm(cloudEnd) + 'ごろ出ます。' : '') + '札が出たら見ておいてください', c: 'y' }; }
    if (/^裏方作業中/.test(lab)) { return { t: wait('裏方が手分けして働いています', cloudEnd), c: 'g' }; }
    if (lab === WAIT_TEXT) { return { t: wait(n(o.waitN) > 0 ? '次の仕事が' + n(o.waitN) + '件、順番を待っています' : '仕事の続きが残っています', cloudEnd), c: 'g' }; }
    return { t: '様子を見ておいてください', c: 'y' };
  }

  /* ---- 段（v212・本人の枠 七十七）：段の数・今の段は state.json の生の段（steps＝{job, rows:[{k, t}]}・見張りが job-steps.txt から写す）から毎回数える ----
     k は ' '（まだ）・'x'（済み）・'雲'（雲待ち）・'決'（ヨシ待ち）。済みは 'x' だけ（state-decide.js の readSteps・decide と同じ数え方）。
     返す物：{ from: 'rows'|'old', job, total, done, now（最初の未済の段の字）, nowK（その k）, last（最後の済みの段の字）, next（二つ目の未済の段の字） }。
     生の段が無い古い state.json は、今までの欄（stepTotal・stepDone・sNow・sDone・sNext）へ落ちる（from: 'old'）。 */
  function stepsOf(o) {
    o = o || {}; var s = function (v) { return String(v == null ? '' : v); };
    var S = (o.steps && typeof o.steps === 'object') ? o.steps : null, r = (S && Array.isArray(S.rows)) ? S.rows : null;
    if (!r) { return { from: 'old', job: '', total: Math.max(0, Number(o.stepTotal) || 0), done: Math.max(0, Number(o.stepDone) || 0), now: s(o.sNow).trim(), nowK: '', last: s(o.sDone).trim(), next: s(o.sNext).trim() }; }
    var rows = r.filter(function (x) { return x && typeof x === 'object'; });
    var pend = rows.filter(function (x) { return s(x.k) !== 'x'; }), dn = rows.filter(function (x) { return s(x.k) === 'x'; });
    return { from: 'rows', job: s(S.job).trim(), total: rows.length, done: dn.length, now: pend[0] ? s(pend[0].t).trim() : '', nowK: pend[0] ? s(pend[0].k) : '', last: dn.length ? s(dn[dn.length - 1].t).trim() : '', next: pend[1] ? s(pend[1].t).trim() : '' };
  }
  /* 割り（v299・枠 551 四）：state.json の steps.split（job-sync.js が書く）を表の仕事の箱の一行にする。v＝state か字。
     「2本：…」→ n=2・「割り 2本：…」／「割らない：…」→ n=null・そのまま／末尾の「（割り直し HH:MM・前は …）」は「（割り直し HH:MM）」で残す／空→ text ''（行を出さない）。本文は36字で「…」 */
  function splitOf(v) {
    var x = (v && typeof v === 'object') ? ((v.steps && typeof v.steps === 'object') ? v.steps.split : '') : v;
    var t = String(x == null ? '' : x).replace(/[ 　\t\r\n]+/g, ' ').trim(), re = '';
    if (!t) { return { n: null, text: '' }; }
    var rm = t.match(/（割り直し[ 　]*([0-9]{1,2}:[0-9]{2})[^）]*）[ ]*$/);
    if (rm) { re = '割り直し ' + rm[1]; t = t.slice(0, rm.index).trim(); }
    var nm = t.match(/^([0-9]+)本[：:]?[ ]*/), n = nm ? Number(nm[1]) : null, body = nm ? t.slice(nm[0].length).trim() : t;
    if (body.length > 36) { body = body.slice(0, 36) + '…'; }
    var text = (n !== null) ? ('割り ' + n + '本' + (body ? '：' + body : '')) : body;
    if (re) { text += '（' + re + '）'; }
    return { n: n, text: text };
  }
  /* 司令塔（v300・枠 553 四）：state.json の steps.shirei（「<model>｜<割り方の一行>」・全角の縦棒）→ {model, text}。縦棒が無ければ model ''。空→null */
  function shireiOf(v) {
    var x = (v && typeof v === 'object') ? ((v.steps && typeof v.steps === 'object') ? v.steps.shirei : '') : v;
    var t = String(x == null ? '' : x).replace(/[ 　\t\r\n]+/g, ' ').trim();
    if (!t) { return null; }
    var i = t.indexOf('｜');
    if (i < 0) { return { model: '', text: t }; }
    var m = t.slice(0, i).trim(), b = t.slice(i + 1).trim();
    if (!b) { return null; }
    return { model: m, text: b };
  }
  /* 働き手（v300・枠 553 四）：state.json の steps.hataraki（[{n,m,w,s:"HH:MM",min,st:"済"|"走"|"落"}]）→ 三つまで {name, model, what, min, state}。
     state は 済／走り中／落ち。min が無ければ s（今日の HH:MM・今より先なら前の日）から now まで（分）。s も無ければ null */
  function hatarakiOf(v, now) {
    var a = (v && typeof v === 'object' && !Array.isArray(v)) ? ((v.steps && typeof v.steps === 'object') ? v.steps.hataraki : null) : v;
    if (!Array.isArray(a)) { return []; }
    var s = function (x) { return String(x == null ? '' : x).replace(/[ 　\t\r\n]+/g, ' ').trim(); };
    var nd = (now instanceof Date) ? now : new Date(now == null ? NaN : now);   /* 今の刻は呼ぶ側が渡す（部品の中で今の刻を取らない）。無ければ min は null */
    var ST = { '済': '済', '走': '走り中', '走り中': '走り中', '落': '落ち', '落ち': '落ち' };
    return a.filter(function (o) { return o && typeof o === 'object'; }).slice(0, 3).map(function (o) {
      var min = (o.min === null || o.min === undefined || o.min === '' || isNaN(Number(o.min))) ? null : Math.max(0, Math.round(Number(o.min)));
      if (min === null) {
        var hm = s(o.s).match(/^([0-9]{1,2}):([0-9]{2})$/);
        if (hm && !isNaN(nd.getTime())) {
          var d = (nd.getHours() * 60 + nd.getMinutes()) - (Number(hm[1]) * 60 + Number(hm[2]));
          if (d < 0) { d += 1440; }
          min = d;
        }
      }
      return { name: s(o.n), model: s(o.m), what: s(o.w), min: min, state: ST[s(o.st)] || s(o.st) };
    });
  }
  /* 枠ごとの担当と待ちの訳（枠 728・一枠1台帳）：state.json の frames（[{in,name,owner,state,open,kime,kumo,total}]・inbox-watch が job-sync.js count --all から足す）→ 一枠一行の字の配列。
     形は司令塔と働き手の行（crewRows）に揃える：「枠 N（担当）：状態・訳・段 済/全部」。訳＝why があればそれ／[決] があれば「許可待ち N」／[雲] があれば「雲待ち N」。
     済の枠は出さない。名は「枠 N」に縮め（無ければ 20 字で「…」）、全部を一行ずつ（枠 975 で五つまでの切りと「ほか N枠」をやめた）。frames が無い・配列でない→[]（行を出さない） */
  function framesOf(v) {
    var a = (v && typeof v === 'object' && !Array.isArray(v)) ? v.frames : v;
    if (!Array.isArray(a)) { return []; }
    var s = function (x) { return String(x == null ? '' : x).replace(/[ 　\t\r\n]+/g, ' ').trim(); };
    var n = function (x) { var k = Number(x); return (isFinite(k) && k > 0) ? Math.floor(k) : 0; };
    /* 枠 746・747（v310）：済んだ枠（残りの段も刻待ちも無い）は出さない。残りが本人の手の段だけの枠（o.human）は「オヌシの一手：…」、
       刻を待つ段（o.toki・[刻]）は「MM-DD HH:MM に：枠 N・段の字」の一行ずつ（残りの数には入れない）。並びは オヌシの一手 → 動いている枠 → 刻待ち */
    var lab = function (o) { var nm = wakuNum(s(o.name)), fm = /枠[ 　]*([0-9]+)/.exec(nm); return fm ? ('枠 ' + fm[1]) : (nm ? (nm.length > 20 ? nm.slice(0, 20) + '…' : nm) : ('枠 ' + s(o['in']))); };
    var live = a.filter(function (o) { return o && typeof o === 'object' && s(o.state) !== '済'; });
    /* 枠 1000（v371）：今本当に走っている枠と、並んで待っているだけの枠を分ける。拠り所は state.json にある物だけ：
       窓＝stat が「作業中」の間の subj の頭（「枠 N・M（…）：」の N と M）／手伝い＝ura.sub.items の frame（本数）／
       雲（v372・裏取りの条件3）＝雲待ちの台帳（state.json の kumoWait：state・mark・subj・runid・local）が waiting で、その subj（無ければ mark の wN）の枠と、
       runid が ura.cloud.running の id に在る時だけ。結べない枠（枠と関わらない流れ・順番待ち・手元の待ち）は前の字（雲待ち N）のまま青へ寄せない。
       走っている枠は状態の字を「走り中」（手伝い N本 を添える）か「雲で走り中」にして、並びの頭へ寄せる。拠り所が無い（v が配列・subj も ura も無い）時は前と同じ字と並び */
    var V = (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}, U = (V.ura && typeof V.ura === 'object') ? V.ura : {};
    var curN = {}, hN = {}, KW = kumoWaitOf(V), cloudN = '';
    if (KW.wait && !KW.local && KW.frame && KW.runid && (U.cloud && Array.isArray(U.cloud.running) ? U.cloud.running : []).some(function (x) { return x && String(x.id) === KW.runid; })) { cloudN = KW.frame; }
    if (s(V.stat) === '作業中') { var sh = s(V.subj).split('：')[0].replace(/（[^）]*）/g, ''); if (/枠/.test(sh)) { (sh.match(/[0-9]+/g) || []).forEach(function (k) { curN[String(Number(k))] = true; }); } }
    ((U.sub && Array.isArray(U.sub.items)) ? U.sub.items : []).forEach(function (y) { var k = (y && y.frame != null && isFinite(Number(y.frame))) ? String(Number(y.frame)) : ''; if (k) { hN[k] = (hN[k] || 0) + 1; } });
    var H = [], L = [], R = [], T = [];
    live.forEach(function (o) {
      var op = n(o.open), ki = n(o.kime), ku = n(o.kumo), tot = n(o.total), rest = op + ki + ku;
      if (o.human) { H.push('オヌシの一手：' + s(o.human)); }
      else if (rest > 0) {
        var ow = s(o.owner), why = s(o.why) || (ki > 0 ? '許可待ち ' + ki : '') || (ku > 0 ? '雲待ち ' + ku : '');
        var dn = Math.max(0, tot - rest), stp = tot > 0 ? ('段 ' + dn + '/' + tot) : '';
        var fk = (/枠[ 　]*([0-9]+)/.exec(lab(o)) || [])[1], fkn = fk ? String(Number(fk)) : '', hc = fkn ? (hN[fkn] || 0) : 0, onCloud = !!fkn && fkn === cloudN;
        var run = !!fkn && (curN[fkn] || hc > 0 || onCloud), stw = run ? [(onCloud && !curN[fkn] && hc === 0) ? '雲で走り中' : '走り中', hc > 0 ? '手伝い ' + hc + '本' : ''].filter(Boolean).join('・') : s(o.state);
        var G = run ? R : L;
        G.push(lab(o) + (ow ? '（' + ow + '）' : '') + '：' + [stw, why, stp].filter(Boolean).join('・'));
        /* 枠 754（v312）：急ぎで割り込んだ枠は、預けた仕事とどこまでを一行（job-sync の台帳の「急ぎ:」→ count --all の o.urgent） */
        if (s(o.urgent)) { var ug = s(o.urgent); G.push(lab(o) + '：' + (ug.length > 60 ? ug.slice(0, 60) + '…' : ug)); }
      }
      (Array.isArray(o.toki) ? o.toki : []).forEach(function (t) {
        var at = s(t && t.at), m = /^[0-9]{4}-([0-9]{2}-[0-9]{2})(?: ([0-9]{1,2}:[0-9]{2}))?/.exec(at), tx = s(t && t.t);
        T.push((m ? m[1] + (m[2] ? ' ' + m[2] : '') : at) + ' に：' + lab(o) + (tx ? '・' + (tx.length > 30 ? tx.slice(0, 30) + '…' : tx) : ''));
      });
    });
    /* 枠 975（v369・センコ）：「ほか N枠」にまとめず、並んでいる枠は何本でも全部一行ずつ出す（前は五つまで＋「ほか N枠」） */
    return H.concat(R, L, T);
  }
  /* 枠 1000（v372）：雲待ちの台帳（state.json の kumoWait・inbox-watch.ps1 が kumo-wait.txt から写す）→ { wait（state が waiting）, local（手元の待ち）, frame（subj の「枠 N」・無ければ mark の wN）, runid } */
  function kumoWaitOf(d) {
    var K = (d && d.kumoWait && typeof d.kumoWait === 'object') ? d.kumoWait : null, s = function (x) { return String(x == null ? '' : x).trim(); };
    if (!K) { return { wait: false, local: false, frame: '', runid: '' }; }
    var fm = /枠[ 　]*([0-9]+)/.exec(s(K.subj)) || /^w([0-9]+)/.exec(s(K.mark));
    return { wait: s(K.state) === 'waiting', local: K.local === true || /^local:/.test(s(K.runid)), frame: fm ? String(Number(fm[1])) : '', runid: s(K.runid) };
  }
  /* 枠 996 の 1・枠 1000（v371・v372）：パネルの頭の一行「手元 N本・雲 N本・空き N.NGB（HH:MM）」。
     手元＝ura.sub.running（無ければ items の数）＋雲待ちの台帳の手元の待ち（local:）・雲＝雲待ちの台帳の待ちの数（gh run list の全部ではない）・
     空き＝freeMem（{at: 測った刻の秒, mb}・inbox-watch.ps1 が free-mem.txt を写す・mb が欠けたら null）。
     nowSec は呼ぶ側が渡す。測った刻が 300 秒より前・刻が無い・空きが無いなら old=true（黄）。ura も kumoWait も無ければ本数は「?」。いつも行を返す */
  function honLine(d, nowSec) {
    d = (d && typeof d === 'object') ? d : {};
    var U = (d.ura && typeof d.ura === 'object') ? d.ura : null, F = (d.freeMem && typeof d.freeMem === 'object') ? d.freeMem : null, KW = kumoWaitOf(d), hasK = !!(d.kumoWait && typeof d.kumoWait === 'object');
    var S = (U && U.sub) || {};
    var sub = (typeof S.running === 'number' && S.running >= 0) ? Math.floor(S.running) : (Array.isArray(S.items) ? S.items.length : null);
    var kl = (KW.wait && KW.local) ? 1 : 0, kc = (KW.wait && !KW.local) ? 1 : 0;
    var loc = (sub === null && !hasK) ? null : (sub || 0) + kl, cl = (!hasK && !U) ? null : kc;
    var mb = (F && F.mb !== null && F.mb !== undefined && F.mb !== '') ? Number(F.mb) : NaN, at = F ? Number(F.at) : 0, now = Number(nowSec) || 0;
    var okMb = isFinite(mb) && mb >= 0, old = !(at > 0) || !okMb || (now > 0 && now - at > 300) || loc === null || cl === null;
    var mem = okMb ? ('空き ' + (mb / 1024).toFixed(1) + 'GB') : '空き ?';
    var when = (at > 0) ? ('（' + pad2s(at) + ((now > 0 && now - at > 300) ? '・古い' : '') + '）') : '（刻なし）';
    return { t: '手元 ' + (loc === null ? '?' : loc) + '本・雲 ' + (cl === null ? '?' : cl) + '本・' + mem + when, old: old, local: loc, cloud: cl, mb: okMb ? mb : null, at: at };
  }
  /* 枠 1041（v376）：二代目の様子。nv＝state.json の panelView.nidaime（panel-view.js の nidaimeView が枝 nidaime の shigoto/・kekka/ を読んで組む）。
     nv＝{ at: 組んだ刻, fetchedAt: 枝を取ってきた刻, wait: { n, names }, now: { name, startAt }|null, last: { name, at: 返った刻, startAt, st: 済み|落ちた|不明 }|null, iki: 生きている印|null }。
     iki（枠 1038・1042 の生きている印 nidaime-iki.json）＝{ at: 最後に動いていた刻, runName: 今の紙の名（字）, freeMb, kuroimado: 真偽, skip: 取らなかった訳, rc: { name, pid, url, at } }。無い項は「まだ取れない」と出す（作り値で埋めない）。
     返りも印も 60 分来ない（待ちがある時）は「返事が無い・最後は HH:mm」。枝を取ってきた刻が 15 分より前なら古い（黄）。
     返す物：{ t: 頭の一行, old, rows: くわしくの行, rc: { href（つながっている時だけ）, top, sub, off } }。nowSec は呼ぶ側が渡す */
  /* 枠 1135 の足し1（v385・2026-12-27 本人「詳しくに入ってる情報があまりにも多くて、見るのが大変」「要る行だけ残して似た物は一行にまとめて5行くらいに」）：
     くわしくを開いた時に出すのは上から五行だけ（今・二代目・次・答え待ち・困っている事）。一行は幅 393 で折り返さない（字の幅の和を KW5_MAX 以下に）。
     切れた字（…）・英語・番号だけの名・命令の字・刻の羅列は出さない（kw5Plain で落とす）。元の記録（state.json）は消さない・読むだけ。
     o＝{ now（秒）, stat, job（今の仕事の名）, step（今の段の字）, endSec（終わる見込み）, nid（panelView.nidaime）, frames（frameList の返り）, hito（答え待ちの字の並び）, ihen（異変の箱の行 {t,n,at}）} */
  var KW5_MAX = 21;
  function kw5W(t) { var w = 0; String(t || '').split('').forEach(function (c) { w += (c.charCodeAt(0) < 0x80 || (c >= '｡' && c <= 'ﾟ')) ? 0.6 : 1; }); return w; }
  function kw5Plain(t) {
    var X = String.fromCharCode(1), s = wakuNum(String(t == null ? '' : t)).split(String.fromCharCode(10)).join(' ');
    s = s.replace(/[\uD800-\uDFFF\uFE0F\u200D]/g, '').replace(/^\s*本人の一言が要る止まり[：:]/, '').replace(/^（橋）/, '');
    for (var i = 0; i < 3; i++) { s = s.replace(/（[^（）]*）/g, ' ').replace(/\([^()]*\)/g, ' '); }   /* 括弧の中は言い換え・細目なので落とす */
    s = s.replace(/[（(][^）)]*$/, '');   /* 閉じていない括弧の尻（切れた字）は落とす */
    /* 英語・道・命令の字・番号だけの名・刻と日付は印（X）に替え、印で割れた切れのうち、頭が助詞でない最初の切れ（かな・漢字 3 字以上）だけを使う（抜いた穴の跨ぎで文が崩れない） */
    s = s.replace(/`[^`]*`/g, X).replace(/"[^"]*"/g, X);
    s = s.replace(/枠[ 　]*[0-9]{2,4}(?:[・、][0-9]{2,4})*/g, X).replace(/[0-9]{3,4}(?:[・、][0-9]{3,4})+/g, X);
    s = s.replace(/[0-9]{1,2}[:：][0-9xX]{2}(?:[:：][0-9]{2})?/g, X).replace(/[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}/g, X).replace(/[0-9]{1,2}-[0-9]{1,2}(?![0-9])/g, X);
    s = s.replace(/[!-~]*[A-Za-z][!-~]*/g, X).replace(/[A-Za-zＡ-Ｚａ-ｚ]+/g, X);
    s = s.replace(/[…‥〜~]+/g, X);
    var tidy = function (x) {
      x = x.replace(/[ 　]+/g, '').replace(/([、。・：，／])[、。・：，／]+/g, '$1');
      x = x.replace(/^今：/, '').replace(/^[、。・：:，／→\-]+|[、・：:，／→\-]+$/g, '').replace(/[／：]訳$/, '');
      return x.replace(/[、・：:，／→\-]+$/g, '').trim();
    };
    var cjk = function (x) { return (x.match(/[\u3040-\u30FF\u4E00-\u9FFF]/g) || []).length; }, out = '';
    s.split(X).some(function (p) { var q = tidy(p); if (cjk(q) >= 3 && !/^(?:を|[にがはでとのへもや](?![ぁ-ゖ]))/.test(q)) { out = q; return true; } return false; });
    return out;
  }
  function kw5Fit(head, body, tail) {
    head = String(head || ''); body = String(body || ''); tail = String(tail || '');
    var room = KW5_MAX - kw5W(head) - kw5W(tail);
    if (kw5W(body) <= room) { return head + body + tail; }
    var sm = /^(.{3,}?)[：。]/.exec(body); if (sm && kw5W(sm[1]) <= room) { return head + sm[1] + tail; }   /* 収まらない時は、頭の言い切り（「：」「。」の前）が収まればそれだけ */
    var cut = '', w = 0; body.split('').some(function (c) { var cw = kw5W(c); if (w + cw > room) { return true; } w += cw; cut += c; return false; });
    var b = -1, hira = function (c) { return c >= 'ぁ' && c <= 'ゖ'; }, word = function (c) { return (c >= 'ァ' && c <= 'ヺ') || (c >= '一' && c <= '鿿') || c === '「'; };
    var pb = -1; for (var i = cut.length - 1; i >= 1; i--) { var c0 = cut.charAt(i - 1), c1 = cut.charAt(i); if ('、。・：，／」'.indexOf(c1) >= 0) { if (pb < 0) { pb = i; } } else if (b < 0 && hira(c0) && word(c1)) { b = i; } }
    if (pb >= 2 && (pb >= cut.length * 0.6 || b < 2)) { b = pb; }   /* 語の頭（かなの後の漢字・カナ）か区切りの前で切る。区切りの字が後ろの方（六割より先）にあればそこで */
    if (b >= 2) { cut = cut.slice(0, b); }
    cut = cut.replace(/[、。・：，／「]+$/, '').replace(/[をにがはのとでへ]$/, '');
    if ((cut.split('「').length) !== (cut.split('」').length)) { cut = cut.replace(/「[^」]*$/, ''); }
    return head + cut + tail;
  }
  function kw5Lines(o) {
    o = o || {}; var now = Number(o.now) || 0, a = function (v) { return Array.isArray(v) ? v : []; }, n = function (v) { return Number(v) || 0; };
    var L = [];
    /* 1 今 */
    if (String(o.stat || '') === '作業中') {
      var nm = kw5Plain(headName(noName(o.job) ? '' : o.job)) || kw5Plain(o.step) || '仕事を進めている';
      var e = n(o.endSec), tail = e > 0 ? (e > now ? '・' + pad2s(e) + 'まで' : '・見込みを過ぎた') : '・終わりの刻はまだ';
      L.push(kw5Fit('今：', nm, tail));
    } else { L.push('今：手空き'); }
    /* 2 二代目（紙の名は英字と番号なので出さない） */
    var nv = (o.nid && typeof o.nid === 'object') ? o.nid : null;
    if (!nv) { L.push('二代目：様子がまだ届かない'); }
    else {
      var W = (nv.wait && typeof nv.wait === 'object') ? nv.wait : {}, wn = n(W.n), I = (nv.iki && typeof nv.iki === 'object') ? nv.iki : null, Ln = (nv.last && typeof nv.last === 'object') ? nv.last : null;
      var run = I ? !!(typeof I.runName === 'string' && I.runName) : !!(nv.now && nv.now.name);
      var sig = Math.max(Ln ? n(Ln.at) : 0, I ? n(I.at) : 0), silent = wn > 0 && (!(sig > 0) || (now > 0 && now - sig > 3600));
      var rest = '・残り ' + wn + '枚';
      L.push(silent ? '二代目：返事が無い' + rest : (run ? '二代目：紙を一枚回している' + rest : (wn > 0 ? '二代目：次の紙を待つ' + rest : '二代目：手空き')));
    }
    /* 3 次 */
    var fr = a(o.frames).filter(function (x) { return x && !x.now; });
    if (!fr.length) { L.push('次：順番待ちは無し'); }
    else { var h3 = '次：' + fr.length + '件待ち・', b3 = ''; fr.some(function (x) { b3 = kw5Plain(x.t); return !!b3; }); L.push(b3 ? kw5Fit(h3, b3, '') : '次：' + fr.length + '件待ち'); }
    /* 4 答え待ち（数え方は顔の黄色い行と同じ hitoLines の数） */
    var hi = a(o.hito).map(function (t) { return String(t || '').replace(/^(答え待ち|答えが要る札)：/, ''); }).filter(Boolean);
    if (!hi.length) { L.push('答え待ち：無し'); }
    else { var h4 = '答え待ち：' + hi.length + '件・', b4 = ''; hi.some(function (t) { b4 = kw5Plain(t); return !!b4; }); L.push(b4 ? kw5Fit(h4, b4, '') : '答え待ち：' + hi.length + '件'); }
    /* 5 困っている事（異変の箱の中で回数の多い物・同じなら新しい物） */
    var ih = a(o.ihen).filter(function (r) { return r && r.t; }).slice().sort(function (x, y) { return (n(y.n) - n(x.n)) || (n(y.at) - n(x.at)); });
    if (!ih.length) { L.push('困っている事：無し'); }
    else { var b5 = ''; ih.some(function (r) { b5 = kw5Plain(r.t); return !!b5; }); L.push(b5 ? kw5Fit('困っている事：', b5, '') : '困っている事：' + ih.length + '件'); }
    return L;
  }
  function nidaiView(nv, nowSec) {
    var now = Number(nowSec) || 0, n = function (v) { return Number(v) || 0; }, s = function (v) { return String(v == null ? '' : v); };
    var when = function (sec) { if (!(sec > 0)) { return '不明'; } var a = new Date((sec + 9 * 3600) * 1000), b = new Date((now + 9 * 3600) * 1000), hm = ('0' + a.getUTCHours()).slice(-2) + ':' + ('0' + a.getUTCMinutes()).slice(-2); return (now > 0 && a.getUTCFullYear() === b.getUTCFullYear() && a.getUTCMonth() === b.getUTCMonth() && a.getUTCDate() === b.getUTCDate()) ? hm : mdhm(sec); };
    var nm = function (x) { return s(x).replace(/[.]md$/, ''); };
    var NO = 'まだ取れない';
    if (!nv || typeof nv !== 'object') { return { t: '二台目 手元 ?本・待ち ?枚・空き ?（刻なし）', old: true, rows: ['二台目：' + NO + '（VAIO がまだ枝を読んでいない）'], rc: { top: '🔗 2台目 遠隔', sub: NO, off: true } }; }
    var W = (nv.wait && typeof nv.wait === 'object') ? nv.wait : { n: 0, names: [] }, wn = n(W.n), L = (nv.last && typeof nv.last === 'object') ? nv.last : null, I = (nv.iki && typeof nv.iki === 'object') ? nv.iki : null, C = (nv.now && typeof nv.now === 'object') ? nv.now : null;
    if (I) { C = (typeof I.runName === 'string' && I.runName) ? { name: I.runName, startAt: (C && C.name === I.runName) ? n(C.startAt) : 0 } : null; }   /* 裏取り 1：印がある時は今の紙は印の runName だけ（無ければ「今の紙なし」） */
    var fAt = n(nv.fetchedAt), stale = !(fAt > 0) || (now > 0 && now - fAt > 900);
    var lastSig = Math.max(L ? n(L.at) : 0, I ? n(I.at) : 0), silent = wn > 0 && (!(lastSig > 0) || (now > 0 && now - lastSig > 3600));
    /* 足し6：頭の一行は一代目の honLine と同じ形「二代目 手元 N本・待ち N枚・空き N.NGB（HH:mm）」。手元＝印の run（紙を回す claude と黒い窓の下請け）・印が無い間は分かった紙の分だけ（受け取りの印のある紙＝1・無ければ ?）。刻＝枝を読んだ刻 */
    /* 裏取り 1（v376）：手元は印の runName（今の紙の名・字）から。紙があれば 1 本・無ければ 0 本。印が無い間は受け取りの印（hajimeta）があっても数えず「?」 */
    var run = I ? ((typeof I.runName === 'string' && I.runName) ? 1 : 0) : null;
    var mem = (I && I.freeMb != null && isFinite(Number(I.freeMb))) ? '空き ' + (Number(I.freeMb) / 1024).toFixed(1) + 'GB' : '空き ?';   /* 枠 1058（v379）：一台目の行（honLine）と同じ「空き ?」 */
    var tail = '（' + (fAt > 0 ? when(fAt) : '刻なし') + (stale && fAt > 0 ? '・古い' : '') + '）';
    var t = silent ? ('二台目 返事が無い・最後は ' + when(lastSig) + '・待ち ' + wn + '枚') : ('二台目 手元 ' + (run === null ? '?' : run) + '本・待ち ' + wn + '枚・' + mem);
    var rows = [];
    rows.push('二台目 今の紙：' + ((I && !(C && C.name)) ? '無い（印 ' + when(n(I.at)) + '）' : '') + ((I && !(C && C.name)) ? '' : (C && C.name ? nm(C.name) + (n(C.startAt) > 0 ? '（' + when(n(C.startAt)) + ' 受け取り）' : '（始まりの刻はまだ取れない）') : NO + (wn > 0 && Array.isArray(W.names) && W.names.length ? '（待ちの頭は ' + nm(W.names[0]) + '）' : ''))));
    rows.push('二台目 待ち：' + wn + '枚' + (Array.isArray(W.names) && W.names.length ? '（' + W.names.slice(0, 5).map(nm).join('・') + (wn > 5 ? ' ほか' : '') + '）' : ''));
    rows.push('二台目 最後に返った紙：' + (L ? nm(L.name) + '・' + when(n(L.at)) + ' に返った・' + (s(L.st) || '不明') : 'まだ無い'));
    rows.push('二台目 最後に動いていた刻：' + (I && n(I.at) > 0 ? when(n(I.at)) : NO));
    rows.push('二台目 空きメモリ：' + (I && I.freeMb != null && isFinite(Number(I.freeMb)) ? (Number(I.freeMb) / 1024).toFixed(1) + 'GB' : NO));
    rows.push('二台目 黒い窓：' + (I && typeof I.kuroimado === 'boolean' ? (I.kuroimado ? '有る' : '無い') : NO));
    rows.push('二台目 取らなかった訳：' + (I && I.skip ? s(I.skip).slice(0, 60) : (I ? '無し' : NO)));
    rows.push('二台目 枝を読んだ刻：' + when(fAt) + (stale ? '（古い）' : ''));
    if (silent) { rows.unshift('二台目：返事が無い・最後は ' + when(lastSig)); }
    var R = (I && I.rc && typeof I.rc === 'object') ? I.rc : null, rcOk = !!(R && /^https:\/\/claude\.ai\/code(\/session_[A-Za-z0-9_]+)?$/.test(s(R.url))), rcFresh = !!(R && n(R.at) > 0 && now > 0 && now - n(R.at) <= NIDAI_OK_S);
    var rc = !I ? { top: '🔗 2台目 遠隔', sub: NO, off: true } : (rcOk && rcFresh ? { href: s(R.url), top: '🔗 2台目 遠隔', sub: [s(R.name), n(R.pid) ? 'pid ' + n(R.pid) : ''].filter(Boolean).join('・'), off: false } : { top: '🔗 2台目 遠隔', sub: 'つながっていない・最後は ' + when(R ? n(R.at) : n(I.at)), off: true, last: when(R ? n(R.at) : n(I.at)) });
    return { t: t + tail, old: stale || silent, rows: rows, rc: rc };
  }
  /* 枠 1058・1059・1060・1065（v379）：三台目の一行。sv＝state.json の panelView.sandaime（二台目の panelView.nidaime と同じ形を読むだけ・新しい鍵や置き場は作らない）。
     枠 1065（v381）：字は三つの形。印 iki.at が 70 分以内＝「三台目 正常監視中（HH:MM）」（ok）／70 分より古い＝「三台目 便りが無い・最後は HH:MM」（stop・一台目の「古い」と同じ色）／
     印がまだ一度も無い（または今の刻が無く確かめられない）＝「三台目 最後の知らせ HH:MM」（sv.shiraseAt＝三台目の最後の ntfy の刻・無ければ「まだ取れない」・mada）。nowSec は呼ぶ側が渡す。
     敷居 70 分の訳（枠 1066）：三台目は 5 分おきの回で、送りが一回落ちると間が最大 41.6 分になり、40 分では網の一回のまばたきで「便りが無い」と言い得る */
  function sandaiView(sv, nowSec) {
    var now = Number(nowSec) || 0, o = (sv && typeof sv === 'object') ? sv : null, I = (o && o.iki && typeof o.iki === 'object') ? o.iki : null, at = I ? (Number(I.at) || 0) : 0, sh = o ? (Number(o.shiraseAt) || 0) : 0;
    if (!(at > 0) || !(now > 0)) { return { t: '三台目 最後の知らせ ' + (sh > 0 ? pad2s(sh) : 'まだ取れない'), c: 'mada' }; }
    var age = Math.max(0, now - at);
    return age > 4200 ? { t: '三台目 便りが無い・最後は ' + pad2s(at), c: 'stop', age: age } : { t: '三台目 正常監視中（' + pad2s(at) + '）', c: 'ok', age: age };
  }
  /* 枠 1067・1068（v379）：「監視」の図。三台の箱に、電源（●）と Claude（■）を別々の印で。c＝ok（緑・動いている）／late（黄・遅れ）／stop（赤・止まり）／mada（灰・まだ＝読めない）。
     一台目：one＝{ has（state.json を一度でも読めた）, lost（記録が LOST_SEC より古い）, checking（CHECK_SEC より古い）, rcOk（遠隔の線が claude.ai/code の形） }。電源＝記録の古さ・Claude＝遠隔の線（記録が止まりなら止まり・線が無ければ遅れ）。
     二台目・三台目：panelView.nidaime・sandaime の iki。電源＝iki.at・Claude＝iki.rc.at（線が claude.ai/code の形の時だけ）。10 分まで緑・40 分まで黄・それより古ければ赤・無ければ灰。
     枠 1065（v381）：三台目の電源も 40 分のまま（図は二台目と三台目を同じ 10・40 分の敷居で並べる枠 1067・1068 の決めを崩さない。70 分の「便りが無い」は三台目の一行が受け持つ）
     →枠 1067・1068 の直し（v381）で、三台目は印の間隔から 45・70 分に改めた（枠 1068「分かれ目は、それぞれの印の間隔から決める」。下の注を見る） */
  /* 枠 1067・1068（v381 の直し）：字は「正常」「遅れ」「止まり」「まだ」。三台目の箱は「電源」だけ（cl は null）。分かれ目は印ごとの間隔から（秒）：
     一台目の電源＝state.json の古さ（パネルの CHECK_SEC 300・LOST_SEC 900 のまま）／二台目の電源・Claude＝iki.at・iki.rc.at（10 分・40 分のまま）／
     三台目の電源＝sandaime.iki.at（印は 約 28.5〜36.6 分おき・一回落ちて最大 41.6 分なので 45 分まで正常・70 分まで遅れ＝三台目の一行の「便りが無い」と同じ 70 分）。
     矢印（lines）＝誰が誰を見ているか。一台目→二台目＝nidaime.fetchedAt（一台目が二台目の枝を読んだ刻・15 分まで正常・45 分まで遅れ）／一台目→三台目＝sandaime.iki.at（一台目の読み手が三台目の印を見た刻・三台目の電源と同じ 45・70 分）／
     二台目→一台目・三台目→一台目＝state.json に印が無いので「まだ」（確かめていない線を正常と出さない）。刻 t は最後に確かめた刻（日本の時計・今日なら HH:MM・ほかの日は「12月24日 21:05」） */
  /* 枠 1154（v389）：再起動の印。state.json の panelView.saiki[台]＝{ dai, at（落とした刻・秒）, min（いつもの分）, why（訳）, backAt（戻った刻・無ければ 0） }。
     パネルは読むだけ（印を書く側はこの枠の外）。壊れた印・台の合わない印は null（今までの四角のまま）。min は 0 より大きく 120 以下だけ */
  var SAIKI_MIN_MAX = 120;
  function saikiMark(d, dai) {
    var pv = (d && d.panelView && typeof d.panelView === 'object') ? d.panelView : {}, S = (pv.saiki && typeof pv.saiki === 'object') ? pv.saiki : null;
    var m = S ? S[String(dai)] : null; if (!m || typeof m !== 'object') { return null; }
    var at = Math.floor(Number(m.at) || 0), min = Number(m.min) || 0;
    if (!(at > 0) || !(min > 0) || min > SAIKI_MIN_MAX) { return null; }
    if (m.dai != null && Number(m.dai) !== Number(dai)) { return null; }
    return { at: at, min: min, why: String(m.why == null ? '' : m.why), backAt: Math.floor(Number(m.backAt) || 0) };
  }
  /* 返す物：null（印が無い・戻った印（backAt）が来た・いつもの分の二倍を過ぎた＝今まで通りの四角）／{ top, sub, href: '', c: 'late', saiki: true }。
     上＝「再起動中」（訳が「止まり」の時は「手動再起動中」）・下＝「あと約N分」（いつもの分を過ぎたら「もうすぐ」）。色は黄に固定（三台とも同じ形） */
  function saikiBox(m, nowSec) {
    var now = Number(nowSec) || 0; if (!m || !(now > 0)) { return null; }
    if (m.backAt > 0 && m.backAt >= m.at) { return null; }   /* 戻った印 */
    var el = Math.max(0, now - m.at), us = Math.round(m.min * 60);
    if (el > 2 * us) { return null; }                        /* 二倍を過ぎても戻らない＝今まで通り */
    var top = m.why === '止まり' ? '手動再起動中' : '再起動中';
    var sub = el > us ? 'もうすぐ' : 'あと約' + Math.max(1, Math.ceil((us - el) / 60)) + '分';
    return { top: top, sub: sub, href: '', c: 'late', saiki: true };
  }
  /* 枠 1118（v383）：上の三行（1台目・2台目・3台目）と右の四角・「監視」の図・ます目を一つの計算から出す（別々に決めない・足し8）。
     d＝state.json・one＝{ has（state.json を一度でも読めた）, lost（記録が LOST_SEC より古い）, checking（CHECK_SEC より古い） }・nowSec は呼ぶ側が渡す。
     行の項は「手元・雲・待ち・空き」の四つを同じ順で（足し4）。取れない項は入れず（「?」を出さない・足し3）、取れなかった訳を why（くわしくの行）へ。
     行の色 c（足し5・足し6・字は出さない）：ok＝白（新しい）／late＝黄（古い）／stop＝赤（止まっているらしい）／mada＝灰（まだ取れない）。
       1台目＝記録の古さ（CHECK_SEC 5 分で黄・LOST_SEC 15 分で赤）／2台目＝印 iki.at（10 分で黄・40 分で赤・一台目が枝を読みに行けていない（fetchedAt が 15 分より前）だけの時は黄まで）／
       3台目＝印 sandaime.iki.at（70 分以内は白・それより古ければ赤・間の黄は無い・足し6）。
     右の四角 box（行と同じ色）：1台目・2台目＝つながっている時「接続中」（href＝押す先・state.json の今の rcUrl／印の rc.url で、印が 10 分以内の時だけ）・切れている時「切断中」・印が取れていないだけの時「まだ」（足し8）。
       3台目＝「監視中」「停止中」「まだ」（押す先は無い・見た目は同じ・足し2）。sub＝下の小さい刻。
     ます目 grid（足し10）：縦＝見る側（3台目・1台目・2台目）・横＝見られる側（1台目・2台目・3台目）。c＝ok（緑・見ている）／late（黄・古い）／stop（赤・止まっている）／mada（灰・まだ）／self（自分・斜めの線）／none（見張りの仕組みが無い・横棒）。
       1台目→2台目＝1台目が読んだ二台目の印（2台目の行と同じ色・刻＝iki.at。一台目が枝を読みに行けていないだけの時は黄まで。前は枝を読んだ刻 fetchedAt で、二台目が止まっても緑になった）／1台目→3台目＝sandaime.iki.at（45 分・70 分）／3台目→1台目＝三台目が一台目を読んだ刻が印に載るまで「まだ」／3台目→2台目＝二台目の試しが通るまで「まだ」／
       2台目→1台目・2台目→3台目＝仕組みが無い（一台目と二台目は互いに起こし直さない決め・足し9）。確かめていないつながりを「見ている」にしない */
  /* 枠 1198（v401）：二台目に直に置いた紙でまだ返っていない数（state.json の panelView.nidaime.chokuN・panel-view.js が載せる）。無い・数でない時は null */
  function chokuOf(d) { var pv = (d && d.panelView && typeof d.panelView === 'object') ? d.panelView : null, nv = (pv && pv.nidaime && typeof pv.nidaime === 'object') ? pv.nidaime : null, c = nv ? nv.chokuN : null; return (typeof c === 'number' && isFinite(c) && c >= 0) ? Math.floor(c) : null; }
  /* 紙 w1301（v430・本人 1-2 07:54〜07:58「上の表のところで、分けた紙っていう項目を作って、そこに数字を書く」「町と雲の間に、分けでいいか。」）：分けた紙を今やっている枚数。
     nj＝列（narabi.json）。枠 1300 の kakari.js wakeru で分けた枠（x.wake・済んでいない）の走りの控え（hashiru＝{ kami, by, at }）を、台（by＝ichidai／nidaime）ごとに数える。
     済んだ紙（kamiSumi）と枠の紙（kami）に無い控えは数えない。列が読めない時は null。panel-view.js が panelView.nidaime.wake に載せ、daiView が表の「わけ」の欄に出す */
  function wakeCount(nj) {
    if (!nj || typeof nj !== 'object' || !Array.isArray(nj.items)) { return null; }
    var o = { ichidai: 0, nidaime: 0 };
    nj.items.forEach(function (x) {
      if (!x || typeof x !== 'object' || x.sumi || !x.wake || !Array.isArray(x.hashiru)) { return; }
      var km = Array.isArray(x.kami) ? x.kami : [], ks = Array.isArray(x.kamiSumi) ? x.kamiSumi : [], seen = {};
      x.hashiru.forEach(function (h) {
        if (!h || typeof h !== 'object') { return; }
        var k = String(h.kami == null ? '' : h.kami), b = String(h.by == null ? '' : h.by);
        if (!k || seen[k] || km.indexOf(k) < 0 || ks.indexOf(k) >= 0 || !(b === 'ichidai' || b === 'nidaime')) { return; }
        seen[k] = 1; o[b] += 1;
      });
    });
    return o;
  }
  /* 紙 w1328-wake-kazu-wake-1（v433・本人 1-2 20:05〜20:09「その何個あるかでいいんだよ。」「分けるところのテーブルと箱はどうなの？」）：表のテーブル・箱・共通の列の行の「わけ」に出す、分けた紙の枚数（数一つ・「/」は付けない）。
     分けた紙＝x.wake の在る済んでいない枠の紙（kami）のうち済んだ紙（kamiSumi）に無い物（同じ名は一つ）。
     zen＝列（items）と箱（hako）の全部の枠の分けた紙・table＝列の分けた紙のうち、どの台も取っていない（hashiru に無い）物・hako＝箱の枠の分けた紙。列が読めない時は null。
     panel-view.js が panelView.nidaime.wakeKazu に載せ、paintDai が表に出す（wakeCount の形は変えない） */
  function wakeKazu(nj) {
    if (!nj || typeof nj !== 'object' || !Array.isArray(nj.items)) { return null; }
    var o = { zen: 0, table: 0, hako: 0 };
    var mi = function (x) { if (!x || typeof x !== 'object' || x.sumi || !x.wake) { return []; } var km = Array.isArray(x.kami) ? x.kami : [], ks = Array.isArray(x.kamiSumi) ? x.kamiSumi : [], r = []; km.forEach(function (k) { k = String(k == null ? '' : k); if (k && ks.indexOf(k) < 0 && r.indexOf(k) < 0) { r.push(k); } }); return r; };
    nj.items.forEach(function (x) {
      var m = mi(x); if (!m.length) { return; }
      var hs = Array.isArray(x.hashiru) ? x.hashiru.map(function (h) { return (h && typeof h === 'object') ? String(h.kami == null ? '' : h.kami) : ''; }) : [];
      o.zen += m.length; o.table += m.filter(function (k) { return hs.indexOf(k) < 0; }).length;
    });
    (Array.isArray(nj.hako) ? nj.hako : []).forEach(function (x) { var n = mi(x).length; o.zen += n; o.hako += n; });
    return o;
  }
  /* 紙 w1328-wake-kazu-wake-1（v433）：state.json の panelView.nidaime.wakeKazu（wakeKazu の結果）。無い・形が違う時は null（三つの行のわけの欄は空） */
  function wakeKazuOf(d) { var pv = (d && d.panelView && typeof d.panelView === 'object') ? d.panelView : null, nv = (pv && pv.nidaime && typeof pv.nidaime === 'object') ? pv.nidaime : null, w = nv ? nv.wakeKazu : null, ok = function (v) { return typeof v === 'number' && isFinite(v) && v >= 0; }; return (w && typeof w === 'object' && ok(w.zen) && ok(w.table) && ok(w.hako)) ? { zen: Math.floor(w.zen), table: Math.floor(w.table), hako: Math.floor(w.hako) } : null; }
  /* 紙 w1301（v430）：state.json の panelView.nidaime.wake（wakeCount の結果）。無い・形が違う時は null（欄は空のまま・訳をくわしくの行へ） */
  /* 紙 w1304（v431・本人 1-2 07:59「3分の4件ってできないかな。」「4分の12件。」）：その台で同時に働ける人数（わけの欄の「/」の右）。
     1台目＝~/.claude/idle-wake.js の HELPERS（窓のほかの手伝いの本数・枠 1285「窓＋手伝い 3 本＝4 人」）＋窓 1。panel-view.js が読んで wake.hito.ichidai に載せる。読めない時はこの 4。
     2台目＝二代目の ato/nidaime-shigoto.ps1 137 行の [int]$MaxSlots = 12（nidaime:kekka/1940-haru-kazu-yomu.md・1922-juuni.md）。二代目の機械の中にだけ在って枝に数が出ないので、この 12 */
  var DAI_HITO = { ichidai: 4, nidaime: 12 };
  function wakeOf(d) { var pv = (d && d.panelView && typeof d.panelView === 'object') ? d.panelView : null, nv = (pv && pv.nidaime && typeof pv.nidaime === 'object') ? pv.nidaime : null, w = nv ? nv.wake : null, ok = function (v) { return typeof v === 'number' && isFinite(v) && v >= 0; }, h = (w && w.hito && typeof w.hito === 'object') ? w.hito : {}, hi = function (k) { var v = h[k]; return (typeof v === 'number' && isFinite(v) && v >= 1) ? Math.floor(v) : DAI_HITO[k]; }; return (w && typeof w === 'object' && ok(w.ichidai) && ok(w.nidaime)) ? { ichidai: Math.floor(w.ichidai), nidaime: Math.floor(w.nidaime), hito: { ichidai: hi('ichidai'), nidaime: hi('nidaime') } } : null; }
  /* 枠 1201（v401・本人 12-29 19:25「切れていないのに切断中、30 秒くらいで戻る」）：二台目の印は書いてから画面に届くまで遅れがあり 600 秒をたびたび越えたので、二台目の「新しい」の境は 1200 秒。
     四角（on2）・色（lampBy の黄の境）・監視の図（同じ daiView）・くわしくの行（nidaiView の rcFresh）がこの一つの名を使う。赤の 2400 秒・一台目・三台目の決まりは変えない */
  var NIDAI_OK_S = 1200;
  function daiView(d, nowSec, one) {
    d = (d && typeof d === 'object') ? d : {}; one = (one && typeof one === 'object') ? one : {};
    var now = Number(nowSec) || 0, n = function (v) { return Number(v) || 0; }, RC = /^https:\/\/claude\.ai\/code(\/session_[A-Za-z0-9_]+)?$/;
    var when = function (sec) { sec = Number(sec) || 0; if (!(sec > 0)) { return ''; } var a = new Date((sec + 9 * 3600) * 1000), b = new Date((now + 9 * 3600) * 1000); return (now > 0 && a.getUTCFullYear() === b.getUTCFullYear() && a.getUTCMonth() === b.getUTCMonth() && a.getUTCDate() === b.getUTCDate()) ? ('0' + a.getUTCHours()).slice(-2) + ':' + ('0' + a.getUTCMinutes()).slice(-2) : mdhm(sec); };
    var lampBy = function (at, okS, lateS) { at = Number(at) || 0; if (!(at > 0) || !(now > 0)) { return 'mada'; } var a = now - at; return a <= okS ? 'ok' : (a <= lateS ? 'late' : 'stop'); };
    var gb = function (mb) { return (Number(mb) / 1024).toFixed(1) + 'GB'; };
    var pv = (d.panelView && typeof d.panelView === 'object') ? d.panelView : {};
    /* 1台目 */
    var H = honLine(d, now), it1 = [], why1 = [];
    var RC1 = remainCount(d.foot, (typeof one.live === 'string') ? one.live : '', chokuOf(d)), fw = RC1 ? (RC1.split ? RC1.split.ichidai : RC1.wait) : null;   /* 枠 1181（v395）：分けた数が在れば 1台目の分だけ */   /* 枠 1172（v392）：待ち＝まだ始まっていない枠（預けも入れる・見張りの知らせは入れない）。上の「残り N件」（今＋待ち）・くわしくの「次：N件待ち」と同じ remainCount。前の foot.wait（知らせを入れ、預けを入れない）はやめた */
    if (H.local !== null) { it1.push({ k: '手元', v: H.local + '本' }); } else { why1.push('1台目 手元：state.json に下請けの控え（ura）も雲待ちの台帳も無い'); }
    if (H.cloud !== null) { it1.push({ k: '雲', v: H.cloud + '本' }); } else { why1.push('1台目 雲：state.json に下請けの控え（ura）も雲待ちの台帳も無い'); }
    var WK = wakeOf(d);   /* 紙 w1301（v430）：雲と待ちの間の「わけ」＝分けた紙を今やっている枚数（1台目・2台目） */
    if (WK) { it1.push({ k: 'わけ', v: WK.ichidai + '/' + WK.hito.ichidai }); } else { why1.push('1台目 わけ：分けた紙の数（panelView.nidaime.wake）がまだ無い'); }   /* 紙 w1304（v431）：今やっている枚数/同時に働ける人数（1台目は「3/4」の形） */
    if (fw !== null) { it1.push({ k: '待ち', v: fw + '件' }); } else { why1.push('1台目 待ち：枠の一覧（foot.allList）が無いか、40 件で切れていて言い切れない'); }
    if (H.mb !== null) { it1.push({ k: '空き', v: gb(H.mb) }); } else { why1.push('1台目 空き：空きメモリの控え（freeMem）が無い'); }
    var c1 = !one.has ? 'mada' : (one.lost ? 'stop' : (one.checking ? 'late' : 'ok'));
    var rcU = String(d.rcUrl == null ? '' : d.rcUrl), on1 = RC.test(rcU);
    var b1 = !one.has ? { top: 'まだ', sub: '', href: '', c: 'mada' } : { top: on1 ? '接続中' : '切断中', sub: when(H.at > 0 ? H.at : n(d.at)), href: on1 ? rcU : '', c: c1 };
    var m1 = saikiMark(d, 1), s1 = one.has ? saikiBox(m1, now) : null;   /* 枠 1154（v389）：再起動の印がある間は四角をその形に */
    if (s1) { b1 = s1; why1.push('1台目 遠隔：' + s1.top + '（落とした刻 ' + when(m1.at) + '・いつもの ' + m1.min + ' 分）'); }
    else if (one.has && !on1) { why1.push('1台目 遠隔：切断中（state.json の rcUrl が claude.ai/code の形でない）'); }
    /* 2台目 */
    var nv = (pv.nidaime && typeof pv.nidaime === 'object') ? pv.nidaime : null, I2 = (nv && nv.iki && typeof nv.iki === 'object') ? nv.iki : null, R2 = (I2 && I2.rc && typeof I2.rc === 'object') ? I2.rc : null;
    var it2 = [], why2 = [], at2 = I2 ? n(I2.at) : 0, f2 = nv ? n(nv.fetchedAt) : 0;
    if (I2) { it2.push({ k: '手元', v: ((typeof I2.runName === 'string' && I2.runName) ? 1 : 0) + '本' }); } else { why2.push('2台目 手元：二台目の生きている印（iki）がまだ取れない' + (nv ? '' : '（VAIO がまだ枝を読んでいない）')); }
    it2.push({ k: '雲', v: '0本' });   /* 足し4：二台目は雲を使う仕組みが無いので 0 本（作り値ではない・使うようになったら本物の数に替える） */
    if (WK) { it2.push({ k: 'わけ', v: WK.nidaime + '/' + WK.hito.nidaime }); } else { why2.push('2台目 わけ：分けた紙の数（panelView.nidaime.wake）がまだ無い'); }   /* 紙 w1301（v430） */   /* 紙 w1304（v431）：2台目は「4/12」の形 */
    if (RC1 && RC1.split) { it2.push({ k: '待ち', v: RC1.split.nidaime + '件' }); }   /* 枠 1198（v401）：split.nidaime には chokuN が足してある（remainCount） */   /* 枠 1181（v395）：二代目の書き出しに同じ欄が無いので一代目の foot の nidaime（枝の紙の数 wait.n は別の物） */
    else if (nv && nv.wait && typeof nv.wait === 'object') { it2.push({ k: '待ち', v: Math.max(0, Math.floor(n(nv.wait.n))) + '件' }); } else { why2.push('2台目 待ち：枝の待ちの紙がまだ取れない'); }
    if (I2 && I2.freeMb != null && I2.freeMb !== '' && isFinite(Number(I2.freeMb))) { it2.push({ k: '空き', v: gb(I2.freeMb) }); } else { why2.push('2台目 空き：印に空きメモリが無い'); }
    var ha2 = I2 ? n(I2.hatarakiAt) : 0, hNew = Math.max(at2, ha2), useHa = ha2 > 0 && now > 0 && now - hNew <= NIDAI_OK_S;   /* 枠 1186（v398・本人 12-29 18:03「切断されていないのに切断中」）：iki.at と hatarakiAt（列の iki.nidaime.at）の新しい方が 600 秒以内なら、色・四角の刻・監視の図の刻をその新しい方で決める。二つとも古い時と hatarakiAt が無い時は今まで通り iki.at */
    if (useHa) { at2 = hNew; }
    var fStale = !(f2 > 0) || (now > 0 && now - f2 > 900);
    var c2 = I2 ? lampBy(at2, NIDAI_OK_S, 2400) : 'mada'; if (c2 === 'stop' && fStale) { c2 = 'late'; }   /* 一台目が枝を読みに行けていないだけの時は、二台目が止まったとは言わない */
    var on2 = !!(R2 && RC.test(String(R2.url == null ? '' : R2.url)) && ((n(R2.at) > 0 && now > 0 && now - n(R2.at) <= NIDAI_OK_S) || useHa));   /* 枠 1186（v398）：遠隔の道が在って新しい方が 600 秒以内なら接続中 */
    /* 紙 1854（v413・本人 12-30 08:01）：二代目の新しい印（iki.at と hatarakiAt の新しい方）が境より古くても、記録（state.json）を書いた刻 d.at から見て境の内（d.at − 印 < NIDAI_OK_S）か、
       一台目が枝を読んだ刻が古い（fStale）時は、二代目が切れたのでなく一台目の記録が古いだけ。四角は「記録待ち」・黄・押せない（刻は最後の印の刻）。行の色・ます目の 1台目→2台目・監視の図も同じ黄。
       記録を書いた刻から見ても印が境より古い時は今まで通り「切断中」。d.at が無い・数でない・0 以下・今より後の時は今まで通り。再起動の印が在ればそちらが先 */
    var dAt = (typeof d.at === 'number' && isFinite(d.at) && d.at > 0 && !(now > 0 && d.at > now)) ? d.at : 0;
    var machi = !!(I2 && !on2 && now > 0 && now - Math.max(n(I2.at), ha2) > NIDAI_OK_S && dAt > 0 && (dAt - Math.max(n(I2.at), ha2) < NIDAI_OK_S || fStale));
    if (machi) { c2 = 'late'; }
    var b2 = !I2 ? { top: 'まだ', sub: '', href: '', c: 'mada' } : { top: machi ? '記録待ち' : (on2 ? '接続中' : '切断中'), sub: when(at2), href: on2 ? String(R2.url) : '', c: c2 };
    var m2 = saikiMark(d, 2), s2 = saikiBox(m2, now);   /* 枠 1154（v389）：iki がまだ無くても印があれば出す */
    if (s2) { b2 = s2; why2.push('2台目 遠隔：' + s2.top + '（落とした刻 ' + when(m2.at) + '・いつもの ' + m2.min + ' 分）'); }
    else if (machi) { why2.push('2台目：一台目の記録が ' + when(dAt) + ' のまま'); }
    else if (I2 && !on2) { why2.push('2台目 遠隔：切断中（印の rc が無いか、' + (NIDAI_OK_S / 60) + ' 分より古い）'); }
    if (fStale) { why2.push('2台目 枝を読んだ刻：' + (f2 > 0 ? when(f2) + '（15 分より古い）' : 'まだ読んでいない')); }
    /* 3台目 */
    var sv = (pv.sandaime && typeof pv.sandaime === 'object') ? pv.sandaime : null, I3 = (sv && sv.iki && typeof sv.iki === 'object') ? sv.iki : null, at3 = I3 ? n(I3.at) : 0;
    var c3 = (!(at3 > 0) || !(now > 0)) ? 'mada' : (now - at3 > 4200 ? 'stop' : 'ok');
    var b3 = { top: c3 === 'mada' ? 'まだ' : (c3 === 'stop' ? '停止中' : '監視中'), sub: when(at3), href: '', c: c3 };
    var m3 = saikiMark(d, 3), s3 = saikiBox(m3, now);   /* 枠 1154（v389） */
    if (s3) { b3 = s3; }
    var why3 = c3 === 'mada' ? ['3台目：生きている印がまだ取れない（state.json の panelView.sandaime が無い）'] : [];
    if (s3) { why3.push('3台目：' + s3.top + '（落とした刻 ' + when(m3.at) + '・いつもの ' + m3.min + ' 分）'); }
    /* ます目 */
    var rtAt = (d.foot && typeof d.foot === 'object' && d.foot.retsu && typeof d.foot.retsu === 'object') ? n(d.foot.retsu.at) : 0;   /* 枠 1184（v397）：列の数を最後に数えた刻（パネルを開いた刻・state.json の at は使わない） */
    var cell = function (c, at) { return { c: c, t: (c === 'ok' || c === 'late' || c === 'stop') ? when(at) : '' }; };
    /* 紙 1812（v409・本人 12-29 19:23）：2台目→1台目・2台目→3台目＝二代目が一代目と三代目を見た刻（印の iki.mita の ichi・san・秒）。境は 2台目→1台目が 2台目の行と同じ（NIDAI_OK_S・2400 秒）・2台目→3台目が 1台目→3台目と同じ（2700・4200 秒）。
       mita が無い・数でない・0 以下・今より後の刻は「まだ」（灰）。横棒（none）の仕組みは cellH に残す */
    var MI2 = (I2 && I2.mita && typeof I2.mita === 'object') ? I2.mita : null;
    var mitaCell = function (v, okS, lateS) { if (typeof v !== 'number' || !isFinite(v) || !(v > 0) || !(now > 0) || v > now) { return cell('mada', 0); } return cell(lampBy(v, okS, lateS), v); };
    var grid = {
      /* 紙 1904（v417・本人 12-30 17:55）：3台目→1台目・3台目→2台目＝三代目が一代目と二代目を見た刻（panelView.sandaime の mita1・mita2・秒）。境は 3300・4800 秒（印は 30 分おき・見た刻はその 5 分前・読み手は 10 分おきで、正常でも 42 分古い所まで出る）。無い・数でない・0 以下・今より後は「まだ」 */
      '3>1': mitaCell(sv ? sv.mita1 : null, 3300, 4800), '3>2': mitaCell(sv ? sv.mita2 : null, 3300, 4800), '3>3': cell('self', 0),
      '1>1': cell('self', 0), '1>2': cell(I2 ? c2 : 'mada', at2), '1>3': cell(lampBy(at3, 2700, 4200), at3),
      '2>1': mitaCell(MI2 ? MI2.ichi : null, NIDAI_OK_S, 2400), '2>2': cell('self', 0), '2>3': mitaCell(MI2 ? MI2.san : null, 2700, 4200)
    };
    return {
      rows: [
        { name: '1台目', items: it1, c: c1, box: b1, why: why1 },
        { name: '2台目', items: it2, c: c2, box: b2, why: why2 },
        { name: '3台目', items: [], c: c3, box: b3, why: why3 }
      ],
      grid: grid, order: ['3', '1', '2'], cols: ['1', '2', '3'], wk: wakeKazuOf(d),   /* 紙 w1328-wake-kazu-wake-1（v433）：テーブル・箱・共通の列の行のわけ（分けた紙の枚数・無い時は null＝欄は空） */
      kyou: (RC1 && RC1.split) ? RC1.split.kyoutsuu : null,   /* 枠 1181（v395）：共通の待ち（どちらの台でもよい枠）・分けた数が無い時は null＝行を出さない（枠 1183（v396）から行の字は「テーブル」・鍵の名は kyoutsuu のまま） */
      zen: (RC1 && RC1.split) ? RC1.split.ichidai + RC1.split.nidaime + RC1.split.kyoutsuu : null,   /* 枠 1183（v396）：表の一番下の「全部」の待ち＝1台目＋2台目＋テーブル（表の中で足し算が合う・今やっている仕事 ima は混ぜない）・分けた数が無い時は null＝行を出さない */
      kyouBox: (RC1 && RC1.split && rtAt > 0) ? { top: '確認時間', sub: when(rtAt) } : null   /* 枠 1184（v397・本人 12-29 17:48）：テーブルの行の右の四角＝上「確認時間」・下＝列の数を最後に数えた刻（foot.retsu.at・1台目の四角と同じ when の形）。刻が無い時・分けた数が無い時は null（字を出さない） */
    };
  }
  /* 枠 1118（v383・足し8）：「監視」の図は daiView と同じ計算の結果・同じ字。1台目・2台目＝電源（行の色と刻）と Claude（右の四角の字「接続中」「切断中」「まだ」と色）・3台目＝電源だけ（「監視中」「停止中」「まだ」）。
     矢印の行（v381）は足し10 でます目（grid）に替えた。返す物：{ boxes: [{ name, pw: { c, w, t }, cl: { c, w }|null }], grid, order, cols } */
  /* 枠 1115 足し1 の 3・4（v384）：「監視」の中の一代目の休みの一行と釦。材料は state.json の yasumiSt（te＝手・auto＝自動・休みの間だけ）と yasumiUntil（秒）。
     返す物：{ on: true|false|null（null＝様子がまだ届いていない）, te, t: 一行の字, btn: 釦の字（休ませる／起こす）, send: 'yasumi on'|'yasumi off'|'' } */
  function yasumiView(d, nowSec) {
    if (!d || typeof d !== 'object') { return { on: null, te: false, t: '1台目：様子がまだ届いていない', btn: '', send: '' }; }
    var st = String(d.yasumiSt || ''), un = Number(d.yasumiUntil) || 0;
    var hm = function (s) { var x = new Date((s + 9 * 3600) * 1000); return ('0' + x.getUTCHours()).slice(-2) + ':' + ('0' + x.getUTCMinutes()).slice(-2); };
    if (st === 'te') { return { on: true, te: true, t: '1台目：休み（手' + (un > nowSec ? '・' + hm(un) + ' まで' : '') + '）', btn: '起こす', send: 'yasumi off' }; }
    if (st === 'auto') { return { on: true, te: false, t: '1台目：休み（自動・サインインし直すと戻る）', btn: '起こす', send: 'yasumi off' }; }
    return { on: false, te: false, t: '1台目：契約切り替えボタン', btn: '休ませる', send: 'yasumi on' };
  }
  /* 紙 1810（v408）：「監視」の中の二代目の休みの一行と釦。材料は state.json の panelView.nidaime（無い＝様子がまだ届いていない）と、その yasumi（{ on, at }・枠 1200 の panel-view.js が載せる・無い＝押していない）。
     返す物は yasumiView と同じ形：{ on: true|false|null, te: false, t, btn, send: 'yasumi2 on'|'yasumi2 off'|'' } */
  function yasumi2View(n) {
    if (!n || typeof n !== 'object') { return { on: null, te: false, t: '2台目：様子がまだ届いていない', btn: '', send: '' }; }
    var y = (n.yasumi && typeof n.yasumi === 'object') ? n.yasumi : null, at = y ? (Number(y.at) || 0) : 0;
    var hm = function (s) { var x = new Date((s + 9 * 3600) * 1000); return ('0' + x.getUTCHours()).slice(-2) + ':' + ('0' + x.getUTCMinutes()).slice(-2); };
    if (y && y.on === true) { return { on: true, te: false, t: '2台目：休み' + (at > 0 ? '（' + hm(at) + ' から）' : ''), btn: '起こす', send: 'yasumi2 off' }; }
    return { on: false, te: false, t: '2台目：契約切り替えボタン', btn: '休ませる', send: 'yasumi2 on' };
  }
  /* 紙 1837（v410・本人 12-30 05:19）：「監視」の中の三台目の休みの一行と釦。材料は state.json の panelView.sandaime（無い＝様子がまだ届いていない）と、その yasumi（{ on, at }・受け口は枠 1229・無い＝押していない）。
     返す物は yasumi2View と同じ形：{ on: true|false|null, te: false, t, btn, send: 'yasumi3 on'|'yasumi3 off'|'' } */
  function yasumi3View(n) {
    if (!n || typeof n !== 'object') { return { on: null, te: false, t: '3台目：様子がまだ届いていない', btn: '', send: '' }; }
    var y = (n.yasumi && typeof n.yasumi === 'object') ? n.yasumi : null, at = y ? (Number(y.at) || 0) : 0;
    var hm = function (s) { var x = new Date((s + 9 * 3600) * 1000); return ('0' + x.getUTCHours()).slice(-2) + ':' + ('0' + x.getUTCMinutes()).slice(-2); };
    /* 枠 1229（v411・裏取りの重い 1 件）：三代目が組9 を走らせている印（panel-view.js の yasumi.kiku＝mita1・mita2 のどちらかが在る）が無い間は、受け口が印を置いても三代目は休みを読まず知らせを鳴らし続ける。その間は「休ませ中」と出さず「休ませを送った（組9 が入るまで効かない）」 */
    if (y && y.on === true && y.kiku === false) { return { on: true, te: false, t: '3台目：休ませを送った（組9 が入るまで効かない）', btn: '起こす', send: 'yasumi3 off' }; }
    if (y && y.on === true) { return { on: true, te: false, t: '3台目：休ませ中' + (at > 0 ? '（' + hm(at) + ' から）' : ''), btn: '起こす', send: 'yasumi3 off' }; }
    /* 紙 1852（v412・本人 12-30 06:50）：押していない時の字は「3台目：契約切り替えボタン」（1台目・2台目と揃える・前は「3台目：見張り」）。休ませ中・届いていない時の字・釦・送る字は変えない */
    return { on: false, te: false, t: '3台目：契約切り替えボタン', btn: '休ませる', send: 'yasumi3 on' };
  }
  function kanshiView(d, nowSec, one) {
    var V = daiView(d, nowSec, one), R = V.rows;
    return {
      boxes: [
        { name: R[0].name, pw: { c: R[0].c, w: '', t: R[0].box.sub }, cl: { c: R[0].box.c, w: R[0].box.top } },
        { name: R[1].name, pw: { c: R[1].c, w: '', t: R[1].box.sub }, cl: { c: R[1].box.c, w: R[1].box.top } },
        { name: R[2].name, pw: { c: R[2].c, w: R[2].box.top, t: R[2].box.sub }, cl: null }
      ],
      grid: V.grid, order: V.order, cols: V.cols
    };
  }
  /* 枠 748（v310）：札が「読まなくてよい札」（✅ 終わりました・返事不要）か。題の字で見る（panel.html の isDoneNotice と同じ決め＋返事不要・頭の ✅） */
  /* 枠 759（v314・2026-12-15 本人の言葉「返事パネルのこれ、文字がごちゃごちゃ出過ぎてて何やってるかわかんねえ」）：表の仕事の箱の二行。
     o＝{ title（今の仕事の名）, done, total（段）, run（走っている手伝いの本数） }。返す物：字の配列（一行目「いま：枠 N 題・段 x/y」／二行目「手伝い n本 走り中」は n>0 の時だけ）。
     題は【…】を外し、最初の「。、（(」の手前で切って10字まで（「…」で切れる長さにしない） */
  function omoteTwo(o) {
    o = o || {};
    var t = String(o.title == null ? '' : o.title).replace(/[ 　\t\r\n]+/g, ' ').trim();
    var fm = /枠[ 　]*([0-9]+)/.exec(t), body = t;
    var ci = t.indexOf('：'); if (fm && ci >= 0) { body = t.slice(ci + 1); }
    body = body.replace(/【[^】]*】/g, '').trim(); body = body.split(/[。、（(]/)[0].trim(); if (body.length > 10) { body = body.slice(0, 10); }
    var dn = Math.max(0, Math.floor(Number(o.done) || 0)), tot = Math.max(0, Math.floor(Number(o.total) || 0)), run = Math.max(0, Math.floor(Number(o.run) || 0));
    var head = fm ? ('枠 ' + fm[1] + (body ? ' ' + body : '')) : (body || '待機中');
    var out = ['いま：' + head + (tot > 0 ? '・段 ' + Math.min(dn, tot) + '/' + tot : '')];
    if (run > 0) { out.push('手伝い ' + run + '本 走り中'); }
    return out;
  }
  /* 枠 763（本人「まだ表の仕事の表がひたすら文字だらけで分かりにくい」・/imozuru：~/research/panel-work-box）：箱の中は字でなく段の棒で見せる。
     NN/g の進み具合の見せ方（段の数を見せる・止まった字だけの表示は足りない）と Carbon の段の表示（済み・今・まだを分け、今の段は短い言葉一つ）に揃えた。
     o＝{ title, rows:[{k,t}]（段の台帳・k は 'x' 済／'-' やらない／'決' 許可待ち／' ' まだ）, run（走っている手伝いの本数） }
     返す物：{ head（枠 N 題）, segs（'done'|'now'|'kime'|'todo' の配列・やらない段は数えない）, label（今の段の短い字）, done, total, run } */
  function omoteBar(o) {
    o = o || {};
    var t = String(o.title == null ? '' : o.title).replace(/[ 　\t\r\n]+/g, ' ').trim();
    var fm = /枠[ 　]*([0-9]+)/.exec(t), body = t;
    var ci = t.indexOf('：'); if (fm && ci >= 0) { body = t.slice(ci + 1); }
    body = body.replace(/【[^】]*】/g, '').trim(); body = body.split(/[。、（(]/)[0].trim(); if (body.length > 14) { body = body.slice(0, 14).replace(/[「『]$/, ''); }
    var head = fm ? ('枠 ' + fm[1] + (body ? ' ' + body : '')) : (body || '待機中');
    var rows = (Array.isArray(o.rows) ? o.rows : []).filter(function (r) { return r && typeof r === 'object' && String(r.k || '').trim() !== '-'; });
    var segs = [], label = '', seen = false, dn = 0;
    rows.forEach(function (r) {
      var k = String(r.k || '').trim();
      if (k === 'x' || k === 'X') { segs.push('done'); dn++; return; }
      if (!seen) { seen = true; segs.push(k === '決' ? 'kime' : 'now'); label = String(r.t || '').replace(/[ 　\t\r\n]+/g, ' ').trim().split(/[（(・、。|｜]/)[0].trim(); if (label.length > 16) { label = label.slice(0, 16) + '…'; } if (k === '決') { label = '許可待ち' + (label ? '・' + label : ''); } return; }
      segs.push('todo');
    });
    return { head: head, segs: segs, label: label, done: dn, total: segs.length, run: Math.max(0, Math.floor(Number(o.run) || 0)) };
  }
  function isDoneCard(d) { var t = String((d && d.title) || '').trim(); return /終わりました|返事不要/.test(t) || /^✅/.test(t); }
  /* 枠 748：まとめて写すの残りのうち、オヌシが読む札（見てください・決めて・止まり）の数。todoList の一本から、読まなくてよい札を外して数える */
  /* 枠 841（2026-12-17 本人「まとめて写すを『まとめ』に。押すと前に見た時から後の済んだ事・止まった事・本人の手が要る事だけが三行ほどで出る」）。
     list＝todoList の一本（前に押した時の印とセンコの読み印より後だけ）。返す物：{ lines: [済んだ, 止まった, 手が要る], n }。
     済んだ＝✅ の札（枠の番号を拾う）／止まった＝⚠・❌・🛑 や「止ま・落ち・詰ま・できません・居ません・進まない・越え」の題（🪟 だけでは数えない＝控えを畳んだ等の知らせがある）。済んだは札ごとに本文の最初の枠の番号を一つ・6つまで／手が要る＝👀・🙋・「ヨシ」「決めて」の題と、本文の「人手待ち」「本人の一行」。どれでもない物は「ほか N件」。 */
  function summary3(list) {
    var a = Array.isArray(list) ? list : [], done = [], doneN = 0, stop = [], hand = [], other = 0;
    var short = function (t) { return String(t || '').replace(/[（(][^）)]*[）)]\s*$/, '').replace(/[\s　]+/g, ' ').trim().slice(0, 24); };
    var addU = function (arr, s) { if (s && arr.indexOf(s) < 0) { arr.push(s); } };
    a.forEach(function (x) {
      var d = x && (x.card || x.ntfy); if (!d) { return; }
      var t = String(d.title || ''), m = String(d.message || d.body || '');
      var human = /人手待ち|本人の一行/.test(m);
      if (/^\s*(👀|🙋)|ヨシして|決めて|見てください/.test(t)) { addU(hand, short(t)); return; }
      if (/^\s*(⚠|❌|🛑)|止ま|落ち|詰ま|できません|居ません|進まない|越え|異変/.test(t)) { addU(stop, short(t)); return; }
      if (isDoneCard(d)) {
        doneN++;
        var w = m.match(/枠\s*([0-9]+)/g) || [];
        w.slice(0, 1).forEach(function (s) { addU(done, s.replace(/\s+/g, ' ').replace(/^枠(?=[0-9])/, '枠 ')); });
        if (human) { addU(hand, '人手待ち（' + (w[0] ? w[0].replace(/\s+/g, ' ') : short(t)) + '）'); }
        return;
      }
      other++;
    });
    var nums = done.map(function (s) { return s.replace(/^枠 /, ''); });
    var L1 = '済んだ：' + (doneN ? (nums.length ? '枠 ' + nums.slice(0, 6).join('・') + (nums.length > 6 ? ' ほか' : '') + '（' + doneN + '件）' : doneN + '件') : 'なし') + (other ? '／ほかの知らせ ' + other + '件' : '');
    var L2 = '止まった：' + (stop.length ? stop.join('／') : 'なし');
    var L3 = '手が要る：' + (hand.length ? hand.join('／') : 'なし');
    return { lines: [L1, L2, L3], n: a.length };
  }
  function lookCount(list) { return (Array.isArray(list) ? list : []).filter(function (x) { var d = x && (x.card || x.ntfy); return d && !isDoneCard(d); }).length; }
  /* 枠 748（2026-12-15 本人の言葉「返事パネルが終わったらどうすればスッキリするか」）：仕事が全部無い時の行。仕事がある・止まり・赤・読む札がある時は null。
     o＝{ stat, lost, checking, detail, ura, yoshiN, waitN, stepTotal, stepDone, owedAt, owedEta, rows, kumo, now, look, redN, frames, humanOp（字の配列） }
     返す物：[{ k: 'hop'|'none'|'toki'|'last', t }]。並びは オヌシの一手（無ければ「やる事なし」）→ 刻待ち → 最後に済んだ枠 */
  function idleOf(o) {
    o = o || {}; var stat = String(o.stat || '');
    if (!(stat === '待ち' || stat === '') || o.lost || o.checking || /^窓が閉じている/.test(String(o.detail || ''))) { return null; }
    if (workLeft(o) || cardsPending(o) || kumoEtaSec(o.kumo, o.now) > 0 || (Number(o.look) || 0) > 0 || (Number(o.redN) || 0) > 0) { return null; }
    var s = function (x) { return String(x == null ? '' : x).replace(/[ 　\t\r\n]+/g, ' ').trim(); };
    var fr = Array.isArray(o.frames) ? o.frames.filter(function (x) { return x && typeof x === 'object'; }) : [];
    if (fr.some(function (x) { return s(x.state) !== '済' && !x.human && ((Number(x.open) || 0) + (Number(x.kime) || 0) + (Number(x.kumo) || 0)) > 0; })) { return null; }   /* 動いている枠が残る */
    var L = [];
    fr.forEach(function (x) { if (x.human && s(x.state) !== '済') { L.push({ k: 'hop', t: 'オヌシの一手：' + s(x.human) }); } });
    (Array.isArray(o.humanOp) ? o.humanOp : []).forEach(function (h) { var t = s(h && typeof h === 'object' ? h.line : h); if (t) { L.push({ k: 'hop', t: 'オヌシの一手：黒い窓に「' + t + '」' }); } });
    /* 枠 749（v311）：済んだ枠の札の「実機:」（見る所）は読む札に数えず、箱の中の一行にする（o.jikki＝一番新しい札の実機の字） */
    var jk = s(o.jikki); if (jk) { L.push({ k: 'hop', t: 'オヌシの一手（手が空いた時）：実機で見る・' + (jk.length > 60 ? jk.slice(0, 60) + '…' : jk) }); }
    if (!L.length) { L.push({ k: 'none', t: 'やる事なし' }); }
    framesOf(fr).forEach(function (t) { if (/^[0-9]{2}-[0-9]{2}(?: [0-9:]{4,5})? に：/.test(t)) { L.push({ k: 'toki', t: t }); } });
    var last = null; fr.forEach(function (x) { if (x.lastDone && (!last || String(x.at || '') > String(last.at || ''))) { last = x; } });
    if (last) { var nm = s(last.name), fm = /枠[ 　]*([0-9]+(?:[・][0-9]+)*)/.exec(nm), at = s(last.at), am = /^[0-9]{4}-([0-9]{2}-[0-9]{2}) ([0-9]{2}:[0-9]{2})/.exec(at);
      L.push({ k: 'last', t: '最後に済んだ：' + (fm ? '枠 ' + fm[1] : (nm.length > 20 ? nm.slice(0, 20) + '…' : nm)) + (am ? '（' + am[1] + ' ' + am[2] + '）' : '') }); }
    return L;
  }
  /* 公開の版の一行（v212・本人の枠 七十七）：state.json の pubVer（見張りが compare-dest.js の控えから運ぶ・公開の panel-ver.txt の実物）。
     段の字（「v208 を公開し直す」）からは読まない。o＝{ pubVer, pubVerAt（その版を初めて見た刻）, coreVer（手元の部品の版） }。pubVer が無ければ空 */
  function pubLine(o) {
    o = o || {}; var v = String(o.pubVer == null ? '' : o.pubVer).trim(), at = Number(o.pubVerAt) || 0, cv = String(o.coreVer == null ? '' : o.coreVer).trim();
    if (!v) { return ''; }
    var hm = function (sec) { var d = new Date((Number(sec) + 9 * 3600) * 1000); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); };
    return '公開のパネル：v' + v + (at > 0 ? '（' + hm(at) + ' から）' : '') + ((cv && cv !== v) ? '・手元の部品は v' + cv + '（まだ公開されていない）' : '');
  }

  /* ---- 表の仕事と裏方の字（様子を写す・state.json の panelView） ---- */
  /* 表の仕事の行（v202）。刻は日本の時計。「何分前」は出さない。段は stepsOf（v212） */
  function omoteLines(o) {
    o = o || {}; var s = function (v) { return String(v == null ? '' : v); };
    var hm = function (sec) { var d = new Date((Number(sec) + 9 * 3600) * 1000); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); };
    var subj = s(o.subj).trim(), stat = s(o.stat).trim(), st = Number(o.startedAt) || 0;
    var fm = subj.match(/(?:橋の)?枠[ 　]*[一二三四五六七八九十百〇零0-9A-Za-z]+/);
    var so = stepsOf(o), tot = so.total, dn = so.done, now = so.now;
    return ['表の仕事：' + (subj || 'なし') + (stat ? '（' + stat + '）' : ''),
      '枠：' + (fm ? fm[0] : '件名に枠の番号なし'),
      '段：' + ((now && tot > 0) ? (Math.min(tot, dn) + '/' + tot + '　' + now) : 'なし'),
      '始まり：' + (st > 0 ? hm(st) : '不明')];
  }
  /* 表と裏方の「全部終わる見込み」の一行（v203）。E＝{omote, ura}（endat.js が組む） */
  function endLine(E, k) {
    var s = function (v) { return String(v == null ? '' : v); }, nm = (k === 'ura') ? '裏方' : '表の仕事', x = (E && typeof E === 'object') ? E[k] : null;
    if (!x || typeof x !== 'object' || !('endAt' in x)) { return nm + 'の全部終わる見込み：state.json に載っていない'; }
    var at = s(x.endAt) ? ((Number(x.endSec) > 0) ? mdhm(Number(x.endSec)) : s(x.endAt)) : '';   /* 枠 1041 の足し5：endSec があれば月日つき */
    return nm + 'の全部終わる見込み：' + (at || ((k === 'ura') ? 'なし（動いている物が無い）' : 'なし（残りの仕事が無い）')) + (x.src ? '（' + s(x.src) + '）' : '');
  }
  /* 裏方の行（v202）。刻は state.json の値のまま */
  function uraLines(U) {
    if (!U || typeof U !== 'object') { return ['裏方：state.json に載っていない']; }
    var o = [], S = U.sub || {}, C = U.cloud || {}, a = function (x) { return Array.isArray(x) ? x : []; }, s = function (v) { return String(v == null ? '' : v); };
    var it = a(S.items);
    if (it.length) { it.forEach(function (x) { o.push('下請け 動作中：' + s(x.start) + '〜　' + s(x.jname || x.desc) + (x.type ? '（' + s(x.type) + '）' : '')); }); } else { o.push('下請け：動いていない'); }
    a(S.recent).forEach(function (x) { o.push('下請け ' + (s(x.state) || '済') + '：' + s(x.start) + '〜' + s(x.end) + '　' + s(x.jname || x.desc)); });
    var rn = a(C.running);
    if (rn.length) { rn.forEach(function (x) { o.push('雲 ' + (s(x.state) || '走行中') + '：' + s(x.at) + '〜　' + s(x.name) + ((x.title && x.title !== x.name) ? '「' + s(x.title) + '」' : '')); }); } else { o.push('雲：走っていない'); }
    a(C.recent).forEach(function (x) { o.push('雲 ' + (s(x.state) || '済') + '：' + s(x.at) + '〜' + s(x.upd) + '　' + s(x.name) + (x.failStep ? '（落ちた段：' + s(x.failStep) + '）' : '')); });
    return o;
  }

  /* ---- 箱とゲージ ---- */
  /* 箱の一行（v204）：「全部終わる見込み HH:MM」だけ。刻が無ければ空 */
  function endShort(E, k) {
    var x = (E && typeof E === 'object') ? E[k] : null;
    return (x && typeof x === 'object' && x.endAt) ? ('全部終わる見込み ' + ((Number(x.endSec) > 0) ? mdhm(Number(x.endSec)) : String(x.endAt))) : '';   /* 枠 1041 の足し5：endSec があれば月日つき */
  }
  /* 裏方のゲージの数（v204）。done＝直近に終わった分・run＝動いている分 */
  function uraCount(U) {
    var a = function (x) { return Array.isArray(x) ? x : []; }; U = (U && typeof U === 'object') ? U : {};
    var S = U.sub || {}, C = U.cloud || {};
    return { run: a(S.items).length + a(C.running).length, done: a(S.recent).length + a(C.recent).length };
  }
  /* 区切りの無い古い state の時の裏方のゲージ（v204）。動いている物も刻も無ければ null */
  function uraGauge(U, E) {
    var c = uraCount(U), end = endShort(E, 'ura');
    if (!(c.run > 0 || end)) { return null; }
    return { done: c.done, run: c.run, total: c.done + c.run, lab: c.done + '/' + (c.done + c.run), end: end };
  }
  /* 手順のゲージの横の小さい字「済んだ数/全体」。緑の長さ・枠の行の「段 n/m」と同じ数（枠 929・v365。前は「今の番号/全体」で、済み 4 の時に 5/6 と出ていた） */
  function stepLab(done, total) { var n = Math.max(1, total | 0), d = Math.max(0, Math.min(n, done | 0)); return d + '/' + n; }
  /* 表の仕事のゲージの字（今やる段があり、段の台帳がある時だけ・無ければ空） */
  function omoteGauge(sNow, done, total) { return (String(sNow || '').trim() && (Number(total) || 0) > 0) ? stepLab(Number(done) || 0, Number(total) || 0) : ''; }
  /* v280（枠 三百九十四）：件名の「枠」のすぐ後の漢数字だけを、百・十の位を足し上げて普通の数字にする（三百七十七→377・百十五→115・二十→20）。位の字が無い並び（三九四）は一字ずつ。件名の他の漢数字は触らない */
  function wakuNum(t) {
    return String(t == null ? '' : t).replace(/(枠[ 　]*)([〇零一二三四五六七八九十百千]+)(?![〇零一二三四五六七八九十百千覧つ本件個枚周番])/g, function (m, head, k) {
      var D = { '〇': 0, '零': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 }, U = { '十': 10, '百': 100, '千': 1000 };
      if (!/[十百千]/.test(k)) { return head + k.split('').map(function (c) { return D[c]; }).join(''); }
      var sum = 0, d = 0;
      k.split('').forEach(function (c) { if (U[c]) { sum += (d || 1) * U[c]; d = 0; } else { d = D[c]; } });
      return head + (sum + d);
    });
  }
  /* ゲージの箱（全部／表の仕事／裏方）の中身（v205・v207）。E＝{omote, ura, all}（区切り seg は endat.js の束）・U＝state.json の ura。区切りが無い古い state は null */
  function boxSpec(E, U, k) {
    var s = function (v) { return String(v == null ? '' : v); }, x = (E && typeof E === 'object') ? E[k] : null;
    if (!x || typeof x !== 'object' || !x.seg || typeof x.seg !== 'object') { return null; }
    var tot = Math.max(0, Number(x.seg.total) | 0), dn = Math.max(0, Math.min(tot, Number(x.seg.done) | 0)), run = Math.max(0, Math.min(tot - dn, Number(x.seg.run) | 0));
    var cut = function (t, n) { t = s(t).split(String.fromCharCode(10)).join(' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
    var left = function (y) { var g = (y && y.seg) || {}; return Math.max(0, (Number(g.total) | 0) - (Number(g.done) | 0)); };
    var a = function (v) { return Array.isArray(v) ? v : []; }, Uo = (U && typeof U === 'object') ? U : {}, So = Uo.sub || {}, Co = Uo.cloud || {};
    var ug = (E.ura && E.ura.seg) || {}, uT = Math.max(0, Number(ug.total) | 0), uD = Math.max(0, Math.min(uT, Number(ug.done) | 0));
    var now = '';
    if (k === 'omote') { now = ''; }   /* v287（枠 四百三十九）：今の仕事の名は頁の上の見出し（jobTitle）へ移した。表の仕事の箱には名の行を出さない */
    else if (k === 'ura') { var o = []; a(So.items).forEach(function (y) { o.push('下請け・' + (s(y.jname) || s(y.desc) || '名なし')); }); a(Co.running).forEach(function (y) { o.push('雲・' + (s(y.name) || '名なし')); }); now = cut(o.join('、'), 40); }
    else { now = '表の仕事 残り' + left(E.omote) + '・裏方 残り' + (uT - uD); }
    /* v285（枠 四百二十九）：今の仕事の段が残っていない箱（待っている枠があるだけ）は idle。頭に残り時間を出さない。全部の箱は裏方も動いていない時だけ */
    var noCur = !!(E.omote && E.omote.cur && !(Number(E.omote.cur.left) > 0)), uraIdle = !a(So.items).length && !a(Co.running).length && !(E.ura && (Number(E.ura.endSec) > 0 || Number(E.ura.unknown) > 0));
    var idle = (k === 'omote') ? noCur : ((k === 'all') ? (noCur && uraIdle) : false);
    return { idle: idle, k: (k === 'all') ? '全部' : ((k === 'ura') ? '裏方' : '表の仕事'), done: dn, run: run, total: tot, now: now, endSec: Number(x.endSec) || 0, endAt: s(x.endAt), over: !!x.over, unk: Number(x.unknown) > 0, lab: (k === 'ura') ? (dn + '/' + tot) : '' };
  }
  /* v287（枠 四百三十九）：頁の上の見出しに出す今の仕事の名。v286 まで表の仕事の箱の一行（boxSpec の now）で出していた物と同じ（endat.js の omote.cur.job・枠の番号は wakuNum・30字で「…」）。
     今の仕事が無い時（名が無い／段が残っておらず作業中でもない）は『待機中』。区切りの無い古い state は、作業中の時だけ件名（subj）。o＝{ eta（state.json の eta）, stat, subj } */
  /* 枠 807（v328）：顔の一番上の仕事の名は、最初の括弧（「（」）の前の頭の名だけにする（括弧の中は言い換え・細目で、60 字で「…」に切れて読めなかった）。頭の名が短すぎる（8 字未満）時は元のまま */
  function headName(t) { t = String(t == null ? '' : t); var i = t.indexOf('（'); return (i >= 8) ? t.slice(0, i).trim() : t; }
  /* 枠 1185（v398・本人 12-29 17:49「猫が走っているのに待機中」）：見出しの「待機中」「作業中」は名の無い印で、仕事の名として数えない（frameList・remainCount・くわしくの並び・kw5Lines） */
  function noName(t) { t = String(t == null ? '' : t); return !t || t === IDLE_TITLE || t === BUSY_TITLE; }
  function jobTitle(o) {
    o = o || {}; var s = function (v) { return String(v == null ? '' : v); }, E = (o.eta && typeof o.eta === 'object') ? o.eta : null, x = (E && E.omote && typeof E.omote === 'object') ? E.omote : null, stat = s(o.stat);
    var cut = function (t, n) { t = s(t).split(String.fromCharCode(10)).join(' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
    var name = '';
    if (x) { var c = x.cur || {}; if (c.job && (Number(c.left) > 0 || c.left === undefined)) { name = cut(headName(wakuNum(c.job)), 60); } }   /* 枠 1185（v398）：段が全部済み（left 0）の前の仕事の名は、作業中でも今の仕事として出さない */
    else if (stat === '作業中') { name = cut(headName(wakuNum(o.subj)), 60); }
    return name || (stat === '作業中' ? BUSY_TITLE : IDLE_TITLE);   /* 枠 1185（v398）：猫は stat の「作業中」で走る。名が無くても作業中なら見出しは「作業中」 */
  }
  /* v359（枠 912）：枠の並び（1＝今の枠・2 から先＝やる順）。元は state.json の foot.allList（残り N件と同じ物）。
     live＝今の見出しの仕事の名。foot は5分おきなので、仕事が替わった直後はこちらを一番に置き、前の今の枠は外す。
     v362（枠 920）：まとめた枠も一枠ずつ（foot-stats.js が分けて渡す）。まとめた仕事の名『枠 914・915：今：915 段の字』は、今の枠の番号と段に分けて読む。
     返り：[{ n:通し番号, no:枠の番号（無ければ空）, t:件名, now:今の枠か, step:今の枠で今やっている段（無ければ空） }] */
  function frameList(foot, live) {
    var L = (foot && Array.isArray(foot.allList)) ? foot.allList : [], out = [], cur = null, rest = [];
    var noOf = function (t) { var m = /枠 ?([0-9]{2,4})/.exec(String(t || '')); return m ? m[1] : ''; };
    var name = function (t) { return String(t || '').replace(/^（橋）/, '').replace(/^枠 ?[0-9]{2,4}/, '').replace(/^（[^（）]*センコ[^（）]*）/, '').replace(/^[：:、 　]+/, '').trim(); };
    live = noName(live) ? '' : String(live);   /* 枠 1185（v398）：「作業中」も名でない */
    var nums = ((/^枠 ?([0-9]{2,4}(?:・[0-9]{2,4})*)/.exec(live) || [])[1] || '').split('・').filter(Boolean), lm = /今：(?:([0-9]{3,4}) )?(.*)$/.exec(live);
    var ln = (lm && lm[1] && nums.indexOf(lm[1]) >= 0) ? lm[1] : (nums[0] || noOf(live)), step = lm ? lm[2].trim() : '';
    L.forEach(function (x) {
      if (!x || !x.head) { return; }
      var no = noOf(x.head);
      var rel = String(x.rel || '');
      var dai = String(x.dai || '');   /* 枠 1181（v395）：列で分けた台（ichidai／nidaime／kyoutsuu・無ければ空） */
      if (live && ln && no === ln) { cur = { no: no, t: name(x.head), now: true, step: String(x.step || step), rel: rel, dai: dai }; return; }
      if (x.kind === '今' && nums.indexOf(no) < 0) { if (!live) { cur = { no: no, t: name(x.head), now: true, step: String(x.step || ''), rel: rel, dai: dai }; } return; }
      if (isNotice(x.head)) { return; }   /* 枠 1172（v392）：見張りの知らせは仕事の並びに入れない（待ち・残りの数にも入らない） */
      rest.push({ no: no, t: name(x.head), now: false, rel: rel, dai: dai });
    });
    if (live && !cur) { cur = { no: ln, t: lm ? step : name(live), now: true, step: '' }; }
    if (cur) { out.push(cur); }
    out = out.concat(rest); out.forEach(function (x, i) { x.n = i + 1; });
    return out;
  }
  /* 枠 1172（v392）：見張りの知らせ（「おかしい動き」「前の止まり」「合図」）。台帳では仕事の行と並ぶが、枠の番号で始まらない（頭は「（枠）全文は…・頭：【型：急ぎ】おかしい動き…」「橋（合図 HH:MM）」の形）。
     枠の番号で始まる行（「枠 N：…」）は件名にその字があっても仕事として数える */
  function isNotice(head) {
    var h = String(head == null ? '' : head).replace(/^（橋）/, '').replace(/^[ 　]+/, '');
    return !/^枠 ?[0-9]{2,4}/.test(h) && /おかしい動き|前の止まり|合図/.test(h);
  }
  /* 枠 1172（v392・本人「パネルの数が分かりにくい」）：上の「残り N件」・1台目の「待ち」・くわしくの「次：N件待ち」を一つの数え方から出す（別の物を数えない）。
     元は frameList（foot.allList）だけ：今＝今やっている枠・待ち＝まだ始まっていない枠（順番待ち・続き・下請け・預け・知らせは入れない）・残り＝今＋待ち。
     foot.allList が無い時と、foot-stats.js が 40 件で切った時（foot.all が一覧より多く、切れた所に知らせがあるかを言い切れない）は null（数を出さない） */
  /* 枠 1181（v395・本人 12-29「1の方に16件で、2の方が0」）：一代目の foot-stats.js が列で済み・取りやめを外して台ごとに分けた数（foot.allSplit＝{ ima, ichidai, nidaime, kyoutsuu }・合計は foot.all）。
     四つとも 0 以上の数の時だけ返す（列が読めない時は欄が無い→null＝今までの数え方） */
  function allSplitOf(foot) {
    var S = (foot && typeof foot === 'object' && foot.allSplit && typeof foot.allSplit === 'object') ? foot.allSplit : null; if (!S) { return null; }
    var o = {}, ok = ['ima', 'ichidai', 'nidaime', 'kyoutsuu'].every(function (k) { var v = S[k]; if (typeof v !== 'number' || !isFinite(v) || v < 0) { return false; } o[k] = Math.floor(v); return true; });
    return ok ? o : null;
  }
  function remainCount(foot, live, choku) {
    var SP = allSplitOf(foot);   /* 枠 1181（v395）：分けた数が在れば、残り＝今＋1台目＋2台目＋共通（表の三行と必ず合う）・待ち＝三行の和 */
    var ck = (typeof choku === 'number' && isFinite(choku) && choku > 0) ? Math.floor(choku) : 0;   /* 枠 1198（v401）：二台目に直に置いた紙（panelView.nidaime.chokuN）を 2台目の待ちに足す（待ち・残り・全部も同じ数で合う）。無い時は今まで通り */
    if (SP && ck > 0) { SP.nidaime += ck; }
    if (SP) { return { now: SP.ima, wait: SP.ichidai + SP.nidaime + SP.kyoutsuu, all: SP.ima + SP.ichidai + SP.nidaime + SP.kyoutsuu, split: SP }; }
    if (!foot || typeof foot !== 'object' || !Array.isArray(foot.allList)) { return null; }
    if (typeof foot.all === 'number' && foot.all > foot.allList.length) { return null; }
    var F = frameList(foot, live), now = F.filter(function (x) { return x.now; }).length;
    return { now: now, wait: F.length - now, all: F.length };
  }
  /* v287（枠 四百三十九）：表の仕事の箱の頭に出す『モデル・エフォート』の短い字。m＝{ name（statusline-last.json の model.display_name）, effort（effort.level） }。
     モデルは名の頭の語（"Fable 5.2"→Fable）。エフォートは low→低・medium→中・high→高・xhigh→特高・max→最大（知らない値はそのままの字）。取れない方は『不明』（空にしない）。 */
  function modelLabel(m) {
    m = (m && typeof m === 'object') ? m : {}; var s = function (v) { return (typeof v === 'string') ? v.trim() : ''; };
    var nm = s(m.name).split(/[ 　]+/)[0], ef = s(m.effort), EF = { low: '低', medium: '中', high: '高', xhigh: '特高', max: '最大' };
    if (!nm && !ef) { return '不明'; }
    return (nm || '不明') + '・' + (ef ? (Object.prototype.hasOwnProperty.call(EF, ef) ? EF[ef] : ef) : '不明');
  }
  /* 今の仕事の見込みの終わり（v213・本人の枠 八十三・作法25 の裁定）：数える所はここ一つ。
     終わり＝見込みを書いた刻（state.json の mikomiAt・書き手は見張りの Publish-Status 一人）＋見込みの分。
     o＝{ mikomi（「40分」など）, mikomiAt（epoch 秒）, startedAt, curEnd（endat.js の omote.cur.endSec＝増えた段の分も足した刻。有ればこれ） }。
     ＊見込み（分の数）が無ければ 0（終わりを出さない）。mikomiAt が載っていない古い state だけ startedAt から数える（mikomiAt が 0 と載っていれば 0）。
     ＊開始（startedAt）は「いつから動いているか」の元で、見込みの数えには使わない。 */
  function mikomiEnd(o) {
    o = o || {}; var m = String(o.mikomi == null ? '' : o.mikomi).match(/([0-9]+)/), min = m ? parseInt(m[1], 10) : 0;
    if (!(min > 0)) { return 0; }
    if (Number(o.curEnd) > 0) { return Number(o.curEnd); }
    var has = (o.mikomiAt !== undefined && o.mikomiAt !== null && o.mikomiAt !== ''), at = has ? (Number(o.mikomiAt) || 0) : (Number(o.startedAt) || 0);
    return at > 0 ? at + min * 60 : 0;
  }
  /* 今の仕事の見込みを過ぎたか（v180・v213：終わりは mikomiEnd）。表の仕事と全部の箱の頭を赤にする。mikomiAt・curEnd は v213 で足した（無ければ古い state として startedAt から） */
  function workLate(stat, startedAt, mikomi, now, mikomiAt, curEnd) {
    var e = mikomiEnd({ mikomi: mikomi, mikomiAt: mikomiAt, startedAt: startedAt, curEnd: curEnd });
    return String(stat || '') === '作業中' && e > 0 && e <= (Number(now) || 0);
  }
  /* 箱の頭（名の右）の「あと N分（HH:MM ごろ）」（v206）。v213（本人の枠 八十四）：記録の無い雲が走っていて刻が出ない箱（b.unk）は「見込み不明」を赤にせず出す */
  function headEta(b, nowS, late) {
    var e = (b && b.endSec > 0) ? b.endSec : 0, left = b ? Math.max(0, (b.total | 0) - (b.done | 0)) : 0;
    if (b && b.idle) { return { t: '', c: 'eta' }; }   /* v285（枠 四百二十九） */
    if (e > nowS) { return { t: 'あと ' + Math.ceil((e - nowS) / 60) + '分（' + mdhm(e) + ' ごろ）', c: (b.over || late) ? 'bad' : 'eta' }; }
    if (e > 0 && left > 0) { return { t: '見込みを過ぎた ' + Math.floor((nowS - e) / 60) + '分', c: 'bad' }; }
    if (left > 0 && b && b.unk) { return { t: '見込み不明', c: 'eta' }; }
    if (left > 0) { return { t: 'あと 未定', c: 'eta' }; }   /* 残りがあるのに刻がまだ無い */
    return { t: 'あと 0分', c: 'eta' };
  }
  /* 箱の終わりの一行（v205）。刻が無ければ null */
  function etaRow(b, nowS, late) {
    if (!b || !(b.endSec > 0)) { return null; }
    if (b.endSec > nowS) { return { t: '全部終わる見込み ' + mdhm(b.endSec) + '（あと' + Math.ceil((b.endSec - nowS) / 60) + '分）', c: (b.over || late) ? 'bad' : 'eta' }; }
    return { t: '見込みを過ぎた ' + Math.floor((nowS - b.endSec) / 60) + '分', c: 'bad' };
  }

  /* v278（枠 三百七十六）：直しの輪の一行。材料は fix-loop.json（輪の札を書く時に書き替える一つの元）{rounds:周, before:回す前の件数, after:残りの件数} */
  function loopLine(L) {
    var n = function (x) { return (typeof x === 'number' && x >= 0 && Math.floor(x) === x) ? x : -1; };
    if (!L || typeof L !== 'object' || n(L.rounds) < 1 || n(L.before) < 0 || n(L.after) < 0) { return '直しの輪：まだ'; }
    return L.after > 0 ? ('直しの輪：残り' + L.after + '件') : ('直しの輪：' + L.rounds + '周で' + L.before + '件→0件');
  }

  /* ---- 枠 606：白枠（本人が黒い窓に打つ一行）の「済んだ」の控え ----
     pend＝{ <key>: { at: 刻(ms), st: 'sent'|'gone'|'ng' } }（端末の中だけ）。
       sent＝送った・VAIO で落ちるのを待つ（隠す）。HOP_WAIT_MS（10分）たっても写しにまだ在れば ng。
       gone＝送った後の写しから消えた（VAIO で落ちた）。古い写しが遅れて届いても HOP_WAIT_MS の間は隠したまま。過ぎたら控えごと消す。
       ng＝送れなかった／10分で落ちなかった。元に戻して「送れていない」を添える。写しから消えたら控えごと消す。
     ready＝写し（state.json）を一度でも読んだか。読む前は「写しに無い」で控えを消さない。 */
  var HOP_WAIT_MS = 600000;
  function hopKeyOf(x) { if (x && typeof x.key === 'string' && x.key) { return x.key; } return (x && typeof x.line === 'string') ? ('#' + x.line) : ''; }   /* key の無い古い写しは「#一行」を控えの名にする（送らずに「送れていない」） */
  function hopSettle(list, pend, now, ready) {
    var L = Array.isArray(list) ? list : [], P = (pend && typeof pend === 'object') ? pend : {}, out = {}, rows = [], has = {}, changed = false, k;
    for (var i = 0; i < L.length; i++) { k = hopKeyOf(L[i]); if (k) { has[k] = 1; } }
    for (k in P) {
      if (!Object.prototype.hasOwnProperty.call(P, k)) { continue; }
      var p = P[k], at = (p && typeof p.at === 'number') ? p.at : 0, st = p && p.st;
      if (st !== 'sent' && st !== 'gone' && st !== 'ng') { changed = true; continue; }
      if (st === 'sent') {
        if (ready && !has[k]) { out[k] = { at: now, st: 'gone' }; changed = true; }
        else if (has[k] && now - at >= HOP_WAIT_MS) { out[k] = { at: now, st: 'ng' }; changed = true; }
        else { out[k] = p; }
      } else if (st === 'gone') {
        if (now - at >= HOP_WAIT_MS) { changed = true; } else { out[k] = p; }
      } else {
        if (ready && !has[k]) { changed = true; } else { out[k] = p; }
      }
    }
    for (var j = 0; j < L.length; j++) {
      var kk = hopKeyOf(L[j]), q = kk ? out[kk] : null;
      if (q && (q.st === 'sent' || q.st === 'gone')) { continue; }
      rows.push({ i: j, key: kk, fail: !!(q && q.st === 'ng') });
    }
    return { rows: rows, pend: out, changed: changed };
  }

  /* 紙 1896（v416・本人 12-30 15:18〜15:20）：「見張りの重さ」の箱の中身。材料は state.json の panelView.omosa = { ichi, ni }
     （どちらも w1896-omosa/kazoe.js の { v:1, at, dai, rows:[{ na, hi:{ "MM-DD": 数 } }] }）。
     縦＝見張りの名・横＝日（at の日から 7 日・新しい日が左）。hi に無い日＝記録が無い「－」・0 は「0」（分ける）。
     普段＝その見張りの、今日（at の日）を除いた在る日の真ん中の数。普段の 2 倍を超え、かつ 10 回以上のますだけ赤（om-r）。
     在る日（今日を除く）が 3 日に足りない間は色を付けない。1台目と2台目は別の表で上下に。ます目の上に書いた刻。欄が無い間は「まだ数えていない」。
     日の数え方は日本の帯（at の +09:00）で、呼ぶ側の時計は使わない */
  var OMOSA_DAYS = 7, OMOSA_MIN = 10, OMOSA_ARU = 3;
  function omosaEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function omosaMed(a) { var b = a.slice().sort(function (x, y) { return x - y; }), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }
  function omosaGrid(o) {   /* 表一つ分（無い・読めない時は null）：{ at: 'MM-DD HH:MM', days: ['MM-DD'…新しい順], rows: [{ na, cells: [{ k, n（null＝－）, red }], fudan }] } */
    if (!o || typeof o !== 'object' || !Array.isArray(o.rows)) { return null; }
    var t = Date.parse(String(o.at || '')); if (!isFinite(t)) { return null; }
    var p2 = function (n) { return ('0' + n).slice(-2); }, J = function (ms) { return new Date(ms + 9 * 3600 * 1000); };
    var a = J(t), days = [];
    for (var i = 0; i < OMOSA_DAYS; i++) { var d = J(t - i * 86400000); days.push(p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate())); }
    var rows = o.rows.filter(function (r) { return r && typeof r === 'object' && String(r.na || '') !== ''; }).map(function (r) {
      var hi = (r.hi && typeof r.hi === 'object') ? r.hi : {};
      var val = function (k) { if (!Object.prototype.hasOwnProperty.call(hi, k)) { return null; } var v = Number(hi[k]); return (isFinite(v) && v >= 0) ? Math.floor(v) : null; };
      var past = days.slice(1).map(val).filter(function (v) { return v !== null; });
      var fudan = past.length >= OMOSA_ARU ? omosaMed(past) : null;
      return { na: String(r.na), fudan: fudan, cells: days.map(function (k) { var n = val(k); return { k: k, n: n, red: fudan !== null && n !== null && n >= OMOSA_MIN && n > 2 * fudan }; }) };
    });
    return { at: p2(a.getUTCMonth() + 1) + '-' + p2(a.getUTCDate()) + ' ' + p2(a.getUTCHours()) + ':' + p2(a.getUTCMinutes()), days: days, rows: rows };
  }
  function omosaView(om) {
    var head = '<div class="sh-h">見張りの重さ（弾いて打ち直しになった数・新しい日が左）</div>';
    var o = (om && typeof om === 'object') ? om : null, g1 = omosaGrid(o && o.ichi), g2 = omosaGrid(o && o.ni);
    if (!g1 && !g2) { return head + '<p class="sh-i om-mada">まだ数えていない</p>'; }
    var one = function (g, lab, key) {
      if (!g) { return '<div class="om-d" data-dai="' + key + '"><p class="om-at">' + lab + '：まだ数えていない</p></div>'; }
      var th = g.days.map(function (k) { return '<th>' + Number(k.slice(3)) + '</th>'; }).join('');
      var body = g.rows.length ? g.rows.map(function (r) {
        return '<tr><th class="om-n">' + omosaEsc(r.na) + '</th>' + r.cells.map(function (c) { return c.n === null ? '<td class="om-x">－</td>' : '<td' + (c.red ? ' class="om-r"' : '') + '>' + c.n + '</td>'; }).join('') + '</tr>';
      }).join('') : '<tr><td colspan="' + (g.days.length + 1) + '">弾いた見張りは無い</td></tr>';
      return '<div class="om-d" data-dai="' + key + '"><p class="om-at">' + lab + '・書いた刻 ' + g.at + '（' + g.days[g.days.length - 1] + '〜' + g.days[0] + '）</p><table class="om-g"><thead><tr><th class="om-n">見張り</th>' + th + '</tr></thead><tbody>' + body + '</tbody></table></div>';
    };
    return head + one(g1, '1台目', 'ichi') + one(g2, '2台目', 'ni');
  }
  /* 紙 w1270（v425・本人 1-1 13:26〜13:28「返事パネルに箱を置いて」）：列からこぼれた枠の箱。nv＝panelView.nidaime（hako＝panel-view.js の hakoOf・{ n, items: [{ waku, kami, why, at }] }）。
     返す物：{ n, t（釦の字「箱 N件」）, html（開いた箱の中身・一件ごとに 枠の番号・紙の名・取れなかった訳） }。hako が無い時は 0 件で「まだ数えていない」 */
  function hakoView(nv) {
    var hk = (nv && nv.hako && typeof nv.hako === 'object') ? nv.hako : null;
    var its = (hk && Array.isArray(hk.items)) ? hk.items.filter(function (x) { return x && typeof x === 'object'; }) : [];
    var n = hk ? (Number(hk.n) || 0) : 0, head = '<div class="sh-h">箱 ' + n + '件（列からこぼれた枠・どちらの台にも道が無くて取れない）</div>';
    if (!hk) { return { n: 0, t: '箱 0件', html: head + '<p class="sh-i hako-mada">まだ数えていない</p>' }; }
    var body = its.length ? its.map(function (x) {
      var km = Array.isArray(x.kami) ? x.kami : [];
      return '<p class="sh-i hako-i"><span class="sh-t">枠 ' + omosaEsc(x.waku) + '　' + (km.length ? km.map(omosaEsc).join('・') : '紙の名なし') + '</span><span class="sh-m">取れなかった訳：' + omosaEsc(x.why || '不明') + '</span></p>';
    }).join('') : '<p class="sh-i">箱は空です。</p>';
    return { n: n, t: '箱 ' + n + '件', html: head + body };
  }
  /* 紙 w1272（v427・本人 1-1 13:38〜13:51「共通の列っていうボタンを押したら、…マシマシとかその順番、仕事の番番号と、うん、簡単な説明と、…ニンニクマシマシとニンニクマシ、ニンニクとニンニク少なめっていうのが表示されて、今どうなってるかっていうのが監視できる。」
     「それに対してさ、枠の番号と簡単な説明と、待ち時間っていうのをさ、組み込める。」「その普段口で言ってるそれをその番号に指定して、切り替えられる」）：共通の列の中身。
     nv＝panelView.nidaime（retsu＝panel-view.js の retsuOf・{ n, items: [{ waku, tier, by, at, setsu }] }・並びは段の高い順のまま）。nowS＝今の秒。sent＝{ 枠: 釦の字 }（送っている間・送った後の字）。
     一行に 枠の番号・段の名・今やっている台・待ち（at から今までの分）・簡単な説明と、段の釦四つ（RETSU_DAN の順・今の段の釦は押せない）。釦は data-retsu＝枠・data-dan＝段 */
  var RETSU_DAN = [[3, 'ニンニクマシマシ'], [2, 'ニンニクマシ'], [0, 'ニンニク'], [-1, 'ニンニク少なめ']];
  function retsuDanNa(t) { var i; for (i = 0; i < RETSU_DAN.length; i++) { if (RETSU_DAN[i][0] === t) { return RETSU_DAN[i][1]; } } return t === 1 ? '仕組み' : '段 ' + t; }
  /* 紙 w1289（v428・本人 1-1 21:31「ニンニク少なめで、空白の次に1だとか、空白の次に2、そうすればどれがこなしてるかっていうのが一目でわかるじゃん。」）：段の名の後に空白と取った台の番号（taken.by＝ichidai→1・nidaime→2・まだ誰も取っていない時は付けない） */
  /* 紙 w1328-wake-kazu-wake-29（v434・本人 1-2 20:14〜20:15「例えば、枠の1324ニンニクの分け済みって意味わかる？」）：分けた枠（x.wake）は台の番号の代わりに空白と「分け済み」。分けていない枠は今のまま */
  function retsuView(nv, nowS, sent) {
    var rt = (nv && nv.retsu && typeof nv.retsu === 'object') ? nv.retsu : null, S = (sent && typeof sent === 'object') ? sent : {};
    var its = (rt && Array.isArray(rt.items)) ? rt.items.filter(function (x) { return x && typeof x === 'object' && /^[0-9]{1,5}$/.test(String(x.waku)); }) : [];
    var now = Number(nowS) || 0, n = rt ? (Number(rt.n) || 0) : 0, head = '<div class="sh-h">共通の列 ' + n + '件（段の高い順）</div>';
    if (!rt) { return { n: 0, html: head + '<p class="sh-i retsu-mada">まだ読んでいない</p>' }; }
    var dai = function (b) { return b === 'ichidai' ? '1台目がやっている' : (b === 'nidaime' ? '2台目がやっている' : (b ? omosaEsc(b) + 'がやっている' : 'まだどの台も取っていない')); };
    var body = its.length ? its.map(function (x) {
      var w = String(x.waku), t = Number(x.tier), at = Number(x.at) || 0, mati = (at > 0 && now > 0) ? Math.max(0, Math.floor((now - at) / 60)) : -1;
      var bt = RETSU_DAN.map(function (d) {
        var cur = d[0] === t, lab = (S[w] && S[w].dan === d[0]) ? S[w].t : d[1];
        return '<button type="button" class="cpall rt-dan' + (cur ? ' rt-ima' : '') + '" data-retsu="' + w + '" data-dan="' + d[0] + '"' + (cur ? ' disabled aria-pressed="true"' : ' aria-pressed="false"') + '>' + omosaEsc(lab) + '</button>';
      }).join('');
      return '<div class="sh-i rt-i"><span class="sh-t">枠 ' + w + '　' + omosaEsc(retsuDanNa(t)) + (x.wake ? ' 分け済み' : (x.by === 'ichidai' ? ' 1' : (x.by === 'nidaime' ? ' 2' : ''))) + '</span><span class="sh-m">' + dai(String(x.by || '')) + '・待ち ' + (mati >= 0 ? mati + '分' : '不明') + '</span><span class="sh-m rt-setsu">' + (x.setsu ? omosaEsc(x.setsu) : '説明なし') + '</span><span class="rt-bt">' + bt + '</span></div>';
    }).join('') : '<p class="sh-i">列は空です。</p>';
    return { n: n, html: head + body };
  }
  /* 紙 w1288（v429・本人 1-1 21:29「送った後に、その送ったニンニクに枠を変えるってくれないとさ、送ったのかどうかわかんないじゃん。」「いや、それとも閉じれば。いや、治んないぞ。」）：
     押して送れた段（oshi＝{ 枠: { dan, at＝押した秒（送る前） } }・端末に残す）を、材料（panelView.nidaime.retsu・二代目の様子は 3 分に一度しか読み直さない）が追い付くまでその行に当てる。
     外すのは、押した後に組んだ材料（nv.at が at より後）で、その行の段が押した段になった時（追い付いた）か、列が押した刻より後に段を替えていた時（danAt・ほかの押しが後から効いた時も列が正しい）と、
     材料を組んだ刻（nv.at）が押した刻から 10 分を過ぎた時（その後は材料が正しい）。押す前に組んだ材料では外さない。返すのは当てた nv の写しと、残す oshi */
  function retsuOshi(nv, oshi, nowS) {
    var O = (oshi && typeof oshi === 'object') ? oshi : {}, keep = {}, rt = (nv && nv.retsu && typeof nv.retsu === 'object') ? nv.retsu : null;
    var its = (rt && Array.isArray(rt.items)) ? rt.items : [], vAt = Number(nv && nv.at) || 0, now = Number(nowS) || 0;
    var by = {}; its.forEach(function (x) { if (x && typeof x === 'object') { by[String(x.waku)] = x; } });
    Object.keys(O).forEach(function (w) {
      var o = O[w], d = o ? Number(o.dan) : NaN, at = o ? Number(o.at) || 0 : 0;
      if (!/^[0-9]{1,5}$/.test(w) || [3, 2, 0, -1].indexOf(d) < 0 || at <= 0 || (now > 0 && now - at > 86400)) { return; }
      if (vAt >= at + 600) { return; }
      if (vAt > at && by[w] && (Number(by[w].tier) === d || Number(by[w].danAt) >= at)) { return; }
      keep[w] = { dan: d, at: at };
    });
    if (!rt || !Object.keys(keep).length) { return { nv: nv, oshi: keep }; }
    var nv2 = {}, k; for (k in nv) { if (Object.prototype.hasOwnProperty.call(nv, k)) { nv2[k] = nv[k]; } }
    var rt2 = {}; for (k in rt) { if (Object.prototype.hasOwnProperty.call(rt, k)) { rt2[k] = rt[k]; } }
    rt2.items = its.map(function (x) { if (!x || typeof x !== 'object' || !keep[String(x.waku)]) { return x; } var y = {}, j; for (j in x) { if (Object.prototype.hasOwnProperty.call(x, j)) { y[j] = x[j]; } } y.tier = keep[String(x.waku)].dan; return y; });
    nv2.retsu = rt2;
    return { nv: nv2, oshi: keep };
  }
  /* 紙 w1328-wake-kazu-wake-30（v435・本人 1-2 20:26〜20:27「列がバーッと出るような感じかな。」「様子のボタンを…16列のそれが出るっていうのに、ちょっと作っちゃって」）：「様子」の釦で開く16人の一覧。
     d＝state.json（材料は panelView.nidaime.hito＝panel-view.js の hitoOf・人数は wakeOf の hito＝1台目は窓＋手伝い・2台目は 12・読めなければ DAI_HITO の 4 と 12）。nowS＝今の秒。
     一人一行「〈台〉の〈N〉人目 〈枠の番号〉 〈何の仕事か〉 〈N〉分」（例「2の3人目 1328 表の直し 12分」）。N人目はその台で紙を取った古い順。分は紙を取った刻（hitoOf の at）から。手の空いている人は「空き」だけ。
     材料が無い（まだ読んでいない・読めない）時は「読めない」、材料が HITO_OLD_S より古い時は空きの代わりに「分からない（材料が古い）」（空きと出さない）。人数より走っている紙が多い時は人数を越えて出す */
  var HITO_OLD_S = 900;
  function hitoWhat(x) {
    var s = String((x && x.setsu) || '').replace(/^紙[^：:]*[：:][ 　]*/, '').trim();
    if (!s) { s = String((x && x.kami) || '').replace(/[.]md$/, '').replace(/^w[0-9]+-/, ''); }
    if (!s) { s = '名なし'; }
    return s.length > 10 ? s.slice(0, 10) + '…' : s;
  }
  function hitoView(d, nowS) {
    var now = Number(nowS) || 0, pv = (d && d.panelView && typeof d.panelView === 'object') ? d.panelView : {}, nv = (pv.nidaime && typeof pv.nidaime === 'object') ? pv.nidaime : null;
    var hv = (nv && nv.hito && typeof nv.hito === 'object' && Array.isArray(nv.hito.items)) ? nv.hito : null, at = nv ? (Number(nv.at) || 0) : 0;
    var old = !!hv && (!(at > 0) || (now > 0 && now - at > HITO_OLD_S));
    var WK = null; try { WK = wakeOf(d); } catch (e) { WK = null; }
    var HN = { ichidai: (WK && WK.hito) ? WK.hito.ichidai : DAI_HITO.ichidai, nidaime: (WK && WK.hito) ? WK.hito.nidaime : DAI_HITO.nidaime };
    var rows = [];
    [['ichidai', 1], ['nidaime', 2]].forEach(function (D) {
      var mine = hv ? hv.items.filter(function (x) { return x && typeof x === 'object' && x.by === D[0]; }).slice().sort(function (p, q) { return (Number(p.at) || 0) - (Number(q.at) || 0); }) : [];
      var n = Math.max(HN[D[0]], mine.length), i;
      for (i = 0; i < n; i++) {
        var lab = D[1] + 'の' + (i + 1) + '人目', x = mine[i], t, c;
        if (!hv) { t = lab + ' 読めない'; c = 'hito-mada'; }
        else if (x) { var a = Number(x.at) || 0; t = lab + ' ' + String(x.waku || '?') + ' ' + hitoWhat(x) + ' ' + ((a > 0 && now > 0) ? Math.max(0, Math.floor((now - a) / 60)) + '分' : '何分か不明'); c = 'hito-ima'; }
        else if (old) { t = lab + ' 分からない（材料が古い）'; c = 'hito-mada'; }
        else { t = lab + ' 空き'; c = 'hito-aki'; }
        rows.push({ t: t, c: c, dai: D[1] });
      }
    });
    var head = '<div class="sh-h">様子 ' + rows.length + '人（1台目 ' + HN.ichidai + '人・2台目 ' + HN.nidaime + '人）' + (!hv ? '・まだ読めない' : '（' + (at > 0 ? pad2s(at) : '刻なし') + (old ? '・古い' : '') + '）') + '</div>';
    return { n: rows.length, rows: rows, old: old, mada: !hv, html: head + rows.map(function (r) { return '<p class="sh-i hito-i ' + r.c + '">' + omosaEsc(r.t) + '</p>'; }).join('') };
  }

  return {
    VER: VER, HOP_WAIT_MS: HOP_WAIT_MS, hopKeyOf: hopKeyOf, hopSettle: hopSettle, TEXT: { WAIT: WAIT_TEXT, POINT: POINT_TEXT, WORK: WORK_TEXT, LOST: LOST_TEXT, CHECKING: CHECKING_TEXT, REST: REST_TEXT, YOSHI: YOSHI_TEXT, CHECK: CHECK_TEXT, ASK: ASK_TEXT, ASK_LATE: ASK_LATE_TEXT, IDLE_TITLE: IDLE_TITLE, BUSY_TITLE: BUSY_TITLE, CLOSED: CLOSED_TEXT },
    senkoEpoch: senkoEpoch, pad2s: pad2s, newestTime: newestTime, weekAhead: weekAhead,
    isCountCard: isCountCard, ntfyOfCard: ntfyOfCard, todoList: todoList, todoLabel: todoLabel,
    cardsPending: cardsPending, cardEtaSec: cardEtaSec, cardLate: cardLate, cardPendText: cardPendText, kumoEtaSec: kumoEtaSec, kumoAllSec: kumoAllSec, uraBusyText: uraBusyText, isRunning: isRunning, headText: headText, headCat: headCat, headAct: headAct, markSec: markSec, noFrame: noFrame, loopLine: loopLine, workLeft: workLeft,
    stepsOf: stepsOf, omoteTwo: omoteTwo, omoteBar: omoteBar, splitOf: splitOf, shireiOf: shireiOf, hatarakiOf: hatarakiOf, framesOf: framesOf, honLine: honLine, nidaiView: nidaiView, kw5Lines: kw5Lines, kw5Plain: kw5Plain, kw5Fit: kw5Fit, kw5W: kw5W, KW5_MAX: KW5_MAX, sandaiView: sandaiView, daiView: daiView, wakeCount: wakeCount, wakeOf: wakeOf, wakeKazu: wakeKazu, wakeKazuOf: wakeKazuOf, saikiMark: saikiMark, saikiBox: saikiBox, kanshiView: kanshiView, yasumiView: yasumiView, yasumi2View: yasumi2View, yasumi3View: yasumi3View, mdhm: mdhm, mdJi: mdJi, idleOf: idleOf, summary3: summary3, lookCount: lookCount, isDoneCard: isDoneCard,pubLine: pubLine, omoteLines: omoteLines, endLine: endLine, uraLines: uraLines,
    endShort: endShort, uraCount: uraCount, uraGauge: uraGauge, stepLab: stepLab, omoteGauge: omoteGauge, boxSpec: boxSpec, wakuNum: wakuNum, jobTitle: jobTitle, frameList: frameList, allSplitOf: allSplitOf, isNotice: isNotice, remainCount: remainCount, chokuOf: chokuOf, NIDAI_OK_S: NIDAI_OK_S, modelLabel: modelLabel, mikomiEnd: mikomiEnd, workLate: workLate, headEta: headEta, etaRow: etaRow, endDayLabel: endDayLabel,
    omosaGrid: omosaGrid, omosaView: omosaView, hakoView: hakoView, retsuView: retsuView, retsuOshi: retsuOshi, retsuDanNa: retsuDanNa, RETSU_DAN: RETSU_DAN, hitoView: hitoView, hitoWhat: hitoWhat, HITO_OLD_S: HITO_OLD_S
  };
});
