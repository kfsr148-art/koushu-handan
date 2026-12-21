// mascot.js -- 枠 625〜627：判定の後に iPhone の小窓へ出すマスコット（生の HLS）の受け口の側。
//   パソコンは動画を作らない。一式の中の mascot/ に置いた 1 秒の切れ（seme-0..2.ts・mamori-0..2.ts・matsu-0..2.ts）を、今の状態の順に目録へ足して返すだけ。
//   目録は、見に来られた時に時計から数えて足す（見ている人が無ければ何も動かない・時計の仕掛けは持たない）。
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const m4a = require('./m4a.js');

// ---- 決めの数（札に書く物） ----
const SEG_SEC = 1;            // 切れの長さ（秒）。雲で作る切れ（tools/w625-mascot-seg.js）と同じ
const WINDOW = 6;             // 目録の窓：いつも後ろの 6 切れ（＝6 秒分）だけ載せる
const NSEG = 3;               // 状態ごとの切れの数（0..2）を順に回す
const HOLD_MS = 0;            // 判定の後、同じ状態を出し続ける長さ。0＝次の判定まで（0 より大きければ、その長さの後に matsu へ戻る）
const START_OFFSET = -2;      // 目録の末尾から何秒手前から再生を始めさせるか（EXT-X-START。Safari の既定は 3 切れ手前）
const STATES = ['seme', 'mamori', 'matsu'];
const MODES = ['both', 'mascot', 'voice', 'none'];
const MODE_LABEL = { both: '声＋マスコット', mascot: 'マスコットだけ', voice: '声だけ', none: '声もマスコットも無し（文だけ）' };
const DEFAULT_MODE = 'voice'; // 今の動きを崩さない（声だけ）。「声だけ」の時は目録を流さず 404

const SHUTTER_SKIP_MS = 3000; // 枠 678：同じ答えが 3 秒以内にもう一度来たら（/advice と /mascot/pic の両方から同じ判定が届いた時）シャッターを重ねない
const ANSWER_LOOPS = 3;       // 枠 679：答えの子の動く絵（3 切れ＝3 秒）を何回流してからシャッターを閉めて「準備中」で止めるか（3 回＝9 秒）
const BEGIN_TIMEOUT_MS = 20000; // 枠 703：頼みが届いて先に「判定中」へ閉めた後、判定がこの長さ来なければ「準備中」へ戻す

const WAIT_MS = 25000, WAIT_MAX = 8;   // 枠 910：/mascot/wait を待たせる長さと、同時に待てる頁の数（超えたら古い方から返す）

const verdictToState = v => v === 'attack' ? 'seme' : v === 'defend' ? 'mamori' : 'matsu';
// 枠 678・679：シャッターの切れ（1 秒ずつ・雲で作る tools/w678-shutter-seg.js）。
//   閉（判定中）＝shut-from-<前の絵>.ts（seme・mamori は前の子の上に左右から閉まる／junbi は閉じたまま字が「判定中」）
//   開＝open-<答え>.ts（左右に開いて答えの子）／準備中へ閉める＝rest-from-<答え>.ts／閉じたまま止まる＝junbi.ts（「準備中」）
//   matsu-N.ts は 679 で使わなくなった（目録には載らない。道は今まで通り通す）
const SEG_RE = /^((seme|mamori|matsu)-[0-2]|shut-from-(seme|mamori|junbi)|open-(seme|mamori)|rest-from-(seme|mamori)|junbi|hantei)\.ts$/;   // hantei＝枠 938：閉じたまま「判定中」

// ---- 生の目録 ----
//   枠 679 の流れ：開いた直後（まだ判定が無い）＝閉じた「準備中」（junbi）。判定が来るたび（同じ答えが続いても毎回）
//   閉（判定中）→開→答えの子 3 秒×3 回→準備中へ閉める→次の判定まで準備中のまま。
class Live {
  constructor(o) {
    o = o || {};
    this.now = o.now || Date.now; this.window = o.window || WINDOW; this.nseg = o.nseg || NSEG; this.loops = o.loops || ANSWER_LOOPS;
    this.beginTimeout = o.beginTimeout || BEGIN_TIMEOUT_MS;   // 枠 703
    this.beginN = 1; this.beginSeq = 0; this.waiters = [];   // 枠 910（棚85）：頼みが届いた回数と、それを待っている頁（/mascot/wait）
    this.state = 'junbi'; this.since = this.now();
    this.segs = []; this.seq = 0; this.last = 0;
    this.queue = []; this.ai = 0;                 // 判定の後に挟む切れ（閉・開・準備中へ）と、答えの子を何切れ流したか
    this.shutAt = -1e15; this.lastAns = '';       // 最後にシャッターを挟んだ刻と答え（二つの口から同じ判定が来た時に重ねない）
  }
  _push(t) {
    let name;
    // 枠 703：先に閉めた「判定中」（hantei）のまま beginTimeout を過ぎたら準備中へ（シャッターは閉じたままなので挟む切れは無い）
    if (this.state === 'hantei' && t !== undefined && t - this.since >= this.beginTimeout) { this.state = 'junbi'; this.since = t; }
    if (this.queue.length) name = this.queue.shift();
    else if (this.state === 'junbi') name = 'junbi.ts';
    else if (this.state === 'hantei') name = 'hantei.ts';   // 枠 938（棚96）：受付中（閉の切れ）の後は、答えが出るまで閉じたまま「判定中」
    else {
      name = this.state + '-' + (this.ai % this.nseg) + '.ts'; this.ai++;
      if (this.ai >= this.nseg * this.loops) { this.queue = ['rest-from-' + this.state + '.ts']; this.state = 'junbi'; }
    }
    if (name === 'hantei.ts') this.hanteiShown = true;
    this.segs.push({ seq: this.seq, name }); this.seq++; if (this.segs.length > this.window) this.segs.shift();
  }
  // 今いちばん後ろに載っている切れの終わりの絵：seme・mamori＝その子が見えている／junbi＝シャッターが閉じている
  _screen() {
    const g = this.segs[this.segs.length - 1]; if (!g) return 'junbi';
    const m = /^(?:open-)?(seme|mamori)(?:-[0-2])?\.ts$/.exec(g.name);
    return m ? m[1] : 'junbi';
  }
  advance(now) {
    now = now === undefined ? this.now() : now;
    if (!this.segs.length || now - this.last > this.window * SEG_SEC * 1000) {   // 初めて・見る人が途絶えた後：窓を今の状態で満たし直す（番号は続ける）
      this.queue = [];   // 見る人のいない間のシャッターは捨てる（窓の頭に載っても見えない）
      // 答えの流れ（閉・開・3 秒×3）がもう済んでいる刻なら準備中から（先に閉めた「判定中」は beginTimeout を過ぎていれば準備中から）
      if (this.state === 'hantei') { if (now - this.since >= this.beginTimeout) this.state = 'junbi'; }
      else if (this.state !== 'junbi' && now - this.since >= (2 + this.nseg * this.loops) * SEG_SEC * 1000) this.state = 'junbi';
      for (let i = 0; i < this.window; i++) this._push();
      this.last = now; return;
    }
    while (now - this.last >= SEG_SEC * 1000) { this._push(this.last + SEG_SEC * 1000); this.last += SEG_SEC * 1000; }
  }
  // 枠 703：頼みが届いた（合言葉が通った）時点で、判定を待たずに「閉（判定中）」だけ先に挟む。音は無し。
  //   判定が来たら setState が「開（答えの子）」だけ続ける（二度は閉めない）。来なければ beginTimeout で準備中へ。
  //   SHUTTER_SKIP_MS 以内にシャッターを挟んだばかり（同じ判定が二つの口から届いた時）や、もう「判定中」の時は何もしない
  begin(now) {
    now = now === undefined ? this.now() : now;
    if (this.segs.length) this.advance(now);
    if (this.state === 'hantei') return false;
    if (now - this.shutAt < SHUTTER_SKIP_MS) return false;
    this.queue = ['shut-from-' + this._screen() + '.ts'];
    this.state = 'hantei'; this.since = now; this.hanteiShown = false;
    this.beginN++; this.beginSeq = this.seq; this.waiters.splice(0).forEach(f => f());   // 枠 910：待っている頁へすぐ知らせる（頁は溜めを飛ばして「受付中」を出す）
    return true;
  }
  setState(s, now) {
    if (s === 'matsu') s = 'junbi';   // 判定の無い知らせ（attack・defend 以外）は準備中へ
    if (['seme', 'mamori', 'junbi'].indexOf(s) < 0) return;
    now = now === undefined ? this.now() : now;
    if (this.segs.length) this.advance(now);   // 変わる前までの分は元の状態で足してから替える
    if (this.state === 'hantei') {   // 枠 703：先に閉めてある。閉の切れがまだ載っていなければそれは残し、開だけ続ける
      const pend = this.queue.filter(x => /^shut-from-/.test(x));
      if (s === 'junbi') { this.queue = pend; this.state = 'junbi'; this.since = now; return; }
      this.queue = pend.concat(this.hanteiShown ? [] : ['hantei.ts'], ['open-' + s + '.ts']);   // 枠 938：答えが早く来ても「判定中」を一度は挟む（受付中→判定中→答え）
      this.state = s; this.since = now; this.ai = 0; this.shutAt = now; this.lastAns = s;
      return;
    }
    if (s === 'junbi') {
      if (this.state !== 'junbi') { this.queue = this._screen() === 'junbi' ? [] : ['rest-from-' + this._screen() + '.ts']; this.state = 'junbi'; this.since = now; }
      return;
    }
    // 枠 678：攻め・守りの判定は、同じ答えが続いても毎回「閉（判定中）→開（答えの子）」の 2 切れを挟む。
    //   ただし同じ答えが SHUTTER_SKIP_MS 以内に重ねて来た時（同じ判定が二つの口から届いた時）は挟み直さない
    if (s === this.lastAns && now - this.shutAt < SHUTTER_SKIP_MS) return;
    this.queue = ['shut-from-' + this._screen() + '.ts', 'open-' + s + '.ts'];
    this.state = s; this.since = now; this.ai = 0; this.shutAt = now; this.lastAns = s;
  }
  // 枠 910：uke＝合図を受けて読み直した頁。Safari は生の目録の端から約 3 秒手前から流し始める（測り w910：今までの形は届いてから 3.1〜3.9 秒後に替わる）ので、
  //   頼みが届く前の切れを「受付中」（shut-from-junbi）に読み替えて返す＝読み直した最初の絵から「受付中」になる。番号は同じ。ほかの頁の目録は変えない
  playlist(now, uke) {
    this.advance(now);
    const s0 = this.segs[0].seq;
    const L = ['#EXTM3U', '#EXT-X-VERSION:6', '#EXT-X-TARGETDURATION:' + SEG_SEC, '#EXT-X-MEDIA-SEQUENCE:' + s0, '#EXT-X-DISCONTINUITY-SEQUENCE:' + s0, '#EXT-X-START:TIME-OFFSET=' + START_OFFSET.toFixed(1)];
    // 全ての切れの前に DISCONTINUITY（切れごとに PTS が 0 から）。番号は「切れの前の印」の数：窓から外れた切れの分（= s0）だけ進めてある
    this.segs.forEach(g => { L.push('#EXT-X-DISCONTINUITY', '#EXTINF:' + SEG_SEC.toFixed(3) + ',', (uke && g.seq < this.beginSeq ? 'shut-from-junbi.ts' : g.name) + '?n=' + g.seq); });
    return L.join('\n') + '\n';
  }
}

// ---- 無音の m4a（AAC-LC・24kHz・mono・短い）：マスコットだけの時にショートカットへ返す音 ----
const SILENT_FRAMES = 12;   // 12 x 1024 / 24000 = 0.512 秒
function silentM4a(frames) {
  const n = frames || SILENT_FRAMES, hdr = Buffer.from([0xff, 0xf1, 0x58, 0x40, 0x01, 0x7f, 0xfc]), body = Buffer.from([0, 0, 0, 7]);   // 7B の ADTS 頭（フレーム長 11）＋ 空の SCE と END（29 ビットの 0 と 111）
  return m4a(Array.from({ length: n }, () => Buffer.concat([hdr, body])));
}

// ---- 頁（合言葉も判定の中身も入れない。三択と小窓の釦と video だけ） ----
const PAGE = '<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>マスコット</title>'
  + '<style>html,body{min-height:100%}body{font:16px sans-serif;margin:12px;min-height:calc(100vh - 24px);cursor:pointer;background:#0d1b16;color:#eee}video{width:120px;height:136px;background:#000;display:block;margin:0 0 8px}'
  + 'button{font-size:16px;min-height:44px;min-width:44px;margin:0 8px 8px 0;padding:0 12px;border-radius:8px;border:2px solid #556;background:#223;color:#eee}button[aria-pressed=true]{border-color:#6c6;background:#264}small{display:block;opacity:.7}#back{display:none;position:fixed;left:0;top:0;right:0;bottom:0;z-index:9;overflow:hidden;background:rgba(13,27,22,.96);pointer-events:none}#back .sm{position:absolute;left:8px;top:6px;font-size:15px;line-height:1.3;color:#ffd54a}#back .sm b{font-size:22px;margin-right:4px}#back .big{position:absolute;left:16px;right:16px;top:28%;font-size:clamp(22px,8.5vw,40px);word-break:break-all;font-weight:700;line-height:1.35;color:#fff;text-align:center}#back .ln{position:absolute;left:28%;right:28%;bottom:10px;height:6px;border-radius:3px;background:#fff}#back .fg{position:absolute;bottom:-12px;left:22%;font-size:72px;line-height:1;animation:swipe 2s ease-in-out infinite}@keyframes swipe{0%{left:22%;opacity:0}12%{left:22%;opacity:1}78%{left:66%;opacity:1}100%{left:70%;opacity:0}}</style>'
  + '<body><div id="back" aria-live="polite"><div class="sm"><b>&#8598;</b>左上の◀を押しても戻る</div><div class="big">下の線を右へなぞると配牌攻守判定に戻る</div><div class="ln"></div><div class="fg" aria-hidden="true">&#128070;</div></div><p id="how" style="margin:0 0 8px;font-size:14px;line-height:1.5">頁のどこを触っても小窓になります。</p>'
  + '<video id="v" playsinline controls muted autoplay preload="auto"></video><button id="pip">押して画面の上に浮かせる</button>'
  + '<p id="m" style="margin:0 0 4px;font-size:18px">今の知らせ方：<b id="cur"><!--MODE--></b></p><small id="s"></small>'
  + '<p style="margin:8px 0;font-size:14px;line-height:1.5">変えるのは本体の ⚙️ 設定（麻雀の助言）から</p>'
  + '<script>var L={both:"声＋マスコット",mascot:"マスコットだけ",voice:"声だけ",none:"声もマスコットも無し（文だけ）"},v=document.getElementById("v"),cur="";'
  + 'function draw(){document.getElementById("cur").textContent=L[cur]||cur}'
  + 'function play(){if(cur==="voice"||cur==="none"){v.removeAttribute("src");v.load();document.getElementById("s").textContent=cur==="none"?"文だけの設定（目録は流れません）":"声だけの設定（目録は流れません）";return}document.getElementById("s").textContent="";v.src="/mascot/live.m3u8?t="+Date.now();kick();watch()}'
  + 'function kick(){if(!v.getAttribute("src"))return;if(v.paused||v.readyState<2){try{var p=v.play();if(p&&p.catch)p.catch(function(e){lastPlayErr=(e&&e.name)||String(e)})}catch(e){lastPlayErr=(e&&e.name)||String(e)}}}'
  + 'var lastPlayErr="",watched=false;function state(){return "rs="+v.readyState+"・ns="+v.networkState+"・err="+(v.error?v.error.code:0)+"・"+(v.paused?"止":"動")+(lastPlayErr?"・再生の断り "+lastPlayErr:"")}'
  + 'function watch(){if(watched)return;watched=true;setTimeout(function(){if(v.getAttribute("src")&&v.readyState<2){document.getElementById("s").textContent="絵がまだ届いていません。頁を一度触ってください。";fetch("/mascot/log",{method:"POST",headers:{"X-Mascot":"1"},body:"絵:8秒たっても絵が読めない "+state()}).catch(function(){})}},8000)}'
  + 'v.addEventListener("error",function(){fetch("/mascot/log",{method:"POST",headers:{"X-Mascot":"1"},body:"絵:video の誤り "+state()}).catch(function(){})});'
  + 'v.addEventListener("loadedmetadata",function(){var e=document.getElementById("s");if(e.textContent.indexOf("読み込")>=0||e.textContent.indexOf("届いて")>=0)e.textContent="絵が届きました。もう一度触ると小窓になります。"});'
  + ''
  + 'function inPip(){return !!document.pictureInPictureElement||v.webkitPresentationMode==="picture-in-picture"}'
  + 'function rep(w){fetch("/mascot/log",{method:"POST",headers:{"X-Mascot":"1"},body:String(w).slice(0,120)}).catch(function(){})}'
  + 'var lastAsk=0;function goPip(){kick();if(inPip()||Date.now()-lastAsk<1500)return;lastAsk=Date.now();if(v.readyState<1){document.getElementById("s").textContent="絵を読み込んでいます。読み込めたらもう一度触ってください。";return}var said=false;function bad(w){if(said)return;said=true;rep(w+"・"+state()+"・display-mode="+dm())}'
  + 'try{if(v.requestPictureInPicture)v.requestPictureInPicture().catch(function(e){bad("例外 "+(e&&e.name||e))});else if(v.webkitSetPresentationMode)v.webkitSetPresentationMode("picture-in-picture");else bad("小窓の口が無い")}catch(e){bad("例外 "+(e&&e.name||e))}'
  + 'setTimeout(function(){if(!inPip())bad("何も起きない")},2500)}'
  + 'function dm(){try{if(window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches)return "standalone"}catch(e){}return navigator.standalone?"standalone":"browser"}'
  + 'var fromApp=/[?&]from=app(&|$)/.test(location.search);function showBack(){if(fromApp)document.getElementById("back").style.display="block"}var pipSaid=0;function okPip(){showBack();if(Date.now()-pipSaid<3000)return;pipSaid=Date.now();fetch("/mascot/log",{method:"POST",headers:{"X-Mascot":"1"},body:"絵:小窓が出た・display-mode="+dm()}).catch(function(){})}'
  + 'v.addEventListener("enterpictureinpicture",okPip);v.addEventListener("webkitpresentationmodechanged",function(){if(v.webkitPresentationMode==="picture-in-picture")okPip()});'
  + 'document.addEventListener("touchend",goPip);document.addEventListener("click",goPip);'
  // 枠 691（丙）：浮いた小窓の動画が、本人が閉じていないのに止まった時（pause の合図・currentTime が 4 秒以上進まない）は頁が自分で動かし直す。
  //   ショートカットが返った音を鳴らすと iOS が小窓の動画を止め、止まったまま戻らない（枠 689 の見立て）。動かすのは小窓が出ている間だけ（閉じた時は動かさない）。
  //   断られた時（NotAllowedError 等）は 2・4・8…最大 60 秒空けて試し直す。1 分に 5 回を超えて止まる時は 30 秒空ける。記録は /mascot/log へ（10 秒に一行まで・まとめた数を添える）。音は無し（muted）のまま
  + 'var rvErr=0,rvNext=0,rvTimes=[],rvLogAt=0,rvHeld=0,rvLastT=-1,rvLastTAt=0;'
  + 'function rvLog(w,force){var n=Date.now();if(!force&&n-rvLogAt<10000){rvHeld++;return}rvLogAt=n;rep("絵:"+w+(rvHeld?"（ほかに "+rvHeld+" 回）":"")+"・"+state());rvHeld=0}'
  + 'function rvFail(e){rvErr++;var w=Math.min(60000,2000*Math.pow(2,rvErr-1));rvNext=Date.now()+w;rvLog("動かし直しが断られた（"+((e&&e.name)||e)+"・"+rvErr+" 回目・次は "+Math.round(w/1000)+" 秒後）",true)}'
  + 'function revive(why,reload){if(!inPip()||!v.getAttribute("src")||cur==="voice"||cur==="none")return;var n=Date.now();if(n<rvNext)return;'
  + 'rvTimes=rvTimes.filter(function(t){return n-t<60000});if(rvTimes.length>=5){rvNext=n+30000;rvTimes=[];rvLog("続けて止まるので 30 秒空ける",true);return}'
  + 'if(reload){v.src="/mascot/live.m3u8?t="+n}var p;try{v.muted=true;p=v.play()}catch(e){rvFail(e);return}'
  + 'var ok=function(){rvErr=0;rvNext=0;rvTimes.push(Date.now());rvLog("止まりから動かし直した（"+why+"）")};if(p&&p.then)p.then(ok,rvFail);else ok()}'
  + 'v.addEventListener("pause",function(){setTimeout(function(){if(v.paused)revive("pause の合図")},800)});'
  + 'setInterval(function(){if(!inPip()||!v.getAttribute("src")){rvLastT=-1;return}var n=Date.now(),t=v.currentTime;if(v.paused){revive("止まったまま");return}'
  + 'if(t!==rvLastT){rvLastT=t;rvLastTAt=n;return}if(n-rvLastTAt>=4000){var s=Math.round((n-rvLastTAt)/1000);rvLastTAt=n;revive("絵が "+s+" 秒進まない",true)}},2000);'
  // 枠 910（棚85）：頼みが届いた合図を待ち、届いたら目録を一度だけ読み直して、すぐ「受付中」を出す（今までの形は生の目録の溜めで 3 秒あまり遅れた）。合図が取れない時は今まで通り遅れて替わるだけ
  //   読み直しで浮いた小窓が閉じる端末では、一度で止める（記録に一行残し、その端末では次から使わない）
  + 'var UKE="off",ukeN=0,ukeAt=0;/* 枠 938：既定は読み直さない（本物の Safari で読み直しは 3 回とも黒が 0.1〜0.2 秒出た・止め絵でも消えない。読み直さなければ黒は出ず、受付中→判定中→答えの順。受付中が出るのは頼みから約 3〜4 秒後） */try{(new Image()).src="/mascot/uke.png"}catch(e){}try{if(localStorage.getItem("ukeOff")==="1")UKE="off"}catch(e){}'
  + 'function uke(){if(!v.getAttribute("src")||v.paused||UKE==="off")return;ukeAt=Date.now();if(UKE==="seek"){try{var r=v.seekable;if(r&&r.length)v.currentTime=Math.max(r.start(r.length-1),r.end(r.length-1)-0.3)}catch(e){}return}var p=inPip();v.poster="/mascot/uke.png";v.src="/mascot/live.m3u8?uke=1&t="+ukeAt;kick();if(p)setTimeout(function(){if(inPip())return;UKE="off";try{localStorage.setItem("ukeOff","1")}catch(e){}rep("絵:受付中の読み直しで小窓が閉じたので、この端末では止めた")},2000)}'
  + 'function ukeWait(){if(cur!=="both"&&cur!=="mascot"){setTimeout(ukeWait,3000);return}fetch("/mascot/wait?n="+ukeN,{cache:"no-store"}).then(function(r){if(!r.ok)throw 0;return r.text()}).then(function(t){var f=ukeN,n=+t||0;ukeN=n;if(f&&n&&n!==f)uke();setTimeout(ukeWait,50)}).catch(function(){setTimeout(ukeWait,5000)})}ukeWait();'
  + 'function sync(){fetch("/mascot/mode").then(function(r){return r.text()}).then(function(t){if(t!==cur){cur=t;draw();play()}}).catch(function(){})}sync();setInterval(sync,10000);</script></body></html>';

// ---- 道（/mascot 以下）。扱ったら true ----
function makeRoute(o) {
  const live = o.live, dir = o.dir, modeFile = o.modeFile, log = o.log || (() => { });
  const PH = s => crypto.createHash('sha256').update(String(s)).digest();
  const picKeyOk = k => !!o.picKey && crypto.timingSafeEqual(PH(k || ''), PH(o.picKey));   // 枠 655：picKey が渡されていなければ /mascot/pic は全部 403
  let mode = DEFAULT_MODE;
  try { const m = fs.readFileSync(modeFile, 'utf8').trim(); if (MODES.indexOf(m) >= 0) mode = m; } catch (e) { }
  const send = (res, code, type, b, extra) => { if (res.writableEnded) return; res.writeHead(code, Object.assign({ 'Content-Type': type, 'Content-Length': Buffer.byteLength(b), 'Cache-Control': 'no-store', 'X-Gate': '1' }, extra || {})); res.end(b); };
  const setMode = (t, why) => { mode = t; try { fs.writeFileSync(modeFile, mode); } catch (e) { } log('知らせ方を替えた' + (why || '') + '：' + MODE_LABEL[mode]); };
  const route = function (q, res, p) {
    if (p !== '/mascot' && p.indexOf('/mascot/') !== 0) return false;
    const sub = p.slice('/mascot'.length).replace(/^\//, '');
    if (sub === '' && (q.method === 'GET' || q.method === 'HEAD')) { q.resume(); send(res, 200, 'text/html; charset=utf-8', q.method === 'HEAD' ? '' : PAGE.replace('<!--MODE-->', () => MODE_LABEL[mode])); return true; }
    if (sub === 'mode') {
      if (q.method === 'GET') { q.resume(); send(res, 200, 'text/plain; charset=utf-8', mode); return true; }
      if (q.method === 'POST') {
        if (q.headers['x-mascot'] !== '1') { q.resume(); send(res, 403, 'text/plain; charset=utf-8', 'no'); return true; }
        const ps = []; let n = 0;
        q.on('data', d => { n += d.length; if (n <= 64) ps.push(d); });
        q.on('end', () => { const t = Buffer.concat(ps).toString('utf8').trim(); if (n > 64 || MODES.indexOf(t) < 0) return send(res, 400, 'text/plain; charset=utf-8', mode); setMode(t); send(res, 200, 'text/plain; charset=utf-8', mode); });
        return true;
      }
    }
    if (sub === 'pic' && (q.method === 'POST' || q.method === 'OPTIONS')) {   // 枠 655：本体の判定の後に絵だけ替える口（picKey・CORS の頭書きはこの口だけ）
      const CORS = { 'Access-Control-Allow-Origin': '*' };
      if (q.method === 'OPTIONS') { q.resume(); if (!res.writableEnded) { res.writeHead(204, Object.assign({ 'Cache-Control': 'no-store', 'X-Gate': '1', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' }, CORS)); res.end(); } return true; }
      const ps = []; let n = 0;
      q.on('data', d => { n += d.length; if (n <= 200) ps.push(d); });
      q.on('end', () => {
        const t = Buffer.concat(ps).toString('utf8').trim(), i = t.indexOf('|'), v = i < 0 ? t : t.slice(0, i).trim(), k = i < 0 ? '' : t.slice(i + 1).trim();
        if (n > 200 || !picKeyOk(k)) return send(res, 403, 'text/plain; charset=utf-8', 'no', CORS);
        if (v !== 'attack' && v !== 'defend') return send(res, 400, 'text/plain; charset=utf-8', 'bad', CORS);
        if (mode === 'both' || mode === 'mascot') live.begin();   // 枠 703：鍵が合った直後に「判定中」を先に（すぐ続く setState が開だけ足す。声だけ・文だけは小窓が無いので何もしない）
        live.setState(verdictToState(v));   // 知らせ方が voice／none で目録が止まっていても状態だけは替える
        log('絵を替えた（本体から）：' + (v === 'attack' ? '攻め' : '守り'));
        send(res, 200, 'text/plain; charset=utf-8', 'ok', CORS);
      });
      return true;
    }
    if (sub === 'log' && q.method === 'POST') {   // 枠 630：頁の「小窓にする」が効かなかった時の一言を受け口の記録へ（X-Mascot の頭が要る・200 字まで）
      if (q.headers['x-mascot'] !== '1') { q.resume(); send(res, 403, 'text/plain; charset=utf-8', 'no'); return true; }
      const ps = []; let n = 0;
      q.on('data', d => { n += d.length; if (n <= 200) ps.push(d); });
      q.on('end', () => { const t = Buffer.concat(ps).toString('utf8').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120); log((/^絵:/.test(t) ? '頁の絵：' + t.slice(2) : '小窓の釦が効かなかった：' + (t || '（訳なし）')) + '・' + String(q.headers['user-agent'] || '').slice(0, 80)); send(res, 200, 'text/plain; charset=utf-8', 'ok'); });
      return true;
    }
    q.resume();
    if (q.method !== 'GET' && q.method !== 'HEAD') { send(res, 405, 'text/plain; charset=utf-8', 'no'); return true; }
    if (sub === 'wait') {   // 枠 910（棚85）：頁が「頼みが届いた」を待つ口。n が今の回数と違えばすぐ、同じなら届くまで（長くて 25 秒）待って今の回数を返す。判定の中身は出さない
      const n = (/[?&]n=(\d+)/.exec(q.url) || [])[1];
      let t = null; const fin = () => { clearTimeout(t); const i = live.waiters.indexOf(fin); if (i >= 0) live.waiters.splice(i, 1); send(res, 200, 'text/plain; charset=utf-8', String(live.beginN)); };
      if (n !== String(live.beginN)) { fin(); return true; }
      if (live.waiters.length >= WAIT_MAX) live.waiters[0]();
      live.waiters.push(fin); t = setTimeout(fin, WAIT_MS); res.on('close', () => { clearTimeout(t); const i = live.waiters.indexOf(fin); if (i >= 0) live.waiters.splice(i, 1); });
      return true;
    }
    if (sub === 'live.m3u8') {
      if (mode === 'voice' || mode === 'none') { send(res, 404, 'text/plain; charset=utf-8', mode === 'none' ? '文だけの設定です' : '声だけの設定です'); return true; }
      send(res, 200, 'application/vnd.apple.mpegurl', live.playlist(undefined, /[?&]uke=1/.test(q.url))); return true;
    }
    if (SEG_RE.test(sub) && mode !== 'voice' && mode !== 'none') {
      let b = null; try { b = fs.readFileSync(path.join(dir, sub)); } catch (e) { }
      if (!b) { send(res, 404, 'text/plain; charset=utf-8', 'no'); return true; }
      if (res.writableEnded) return true;
      res.writeHead(200, { 'Content-Type': 'video/mp2t', 'Content-Length': b.length, 'Cache-Control': 'no-store', 'X-Gate': '1' }); res.end(q.method === 'HEAD' ? undefined : b); return true;
    }
    if (sub === 'uke.png' && mode !== 'voice' && mode !== 'none') {   // 枠 938：読み直しの間に黒を出さないための「受付中」の止め絵（video の poster）
      let b = null; try { b = fs.readFileSync(path.join(dir, sub)); } catch (e) { }
      if (!b) { send(res, 404, 'text/plain; charset=utf-8', 'no'); return true; }
      res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': b.length, 'Cache-Control': 'max-age=3600', 'X-Gate': '1' }); res.end(q.method === 'HEAD' ? undefined : b); return true;
    }
    send(res, 404, 'text/plain; charset=utf-8', 'no'); return true;
  };
  route.mode = () => mode;
  route.setMode = setMode;   // 枠 638：本体の設定から（ntfy 経由）替わる時も同じ道（記録は「知らせ方を替えた（本体の設定から）」）
  return route;
}

module.exports = { Live, makeRoute, silentM4a, verdictToState, PAGE, SEG_RE, SHUTTER_SKIP_MS, ANSWER_LOOPS, BEGIN_TIMEOUT_MS, SEG_SEC, WINDOW, NSEG, HOLD_MS, START_OFFSET, SILENT_FRAMES, STATES, MODES, DEFAULT_MODE, MODE_LABEL };
