// mascot.js -- 枠 625〜627：判定の後に iPhone の小窓へ出すマスコット（生の HLS）の受け口の側。
//   パソコンは動画を作らない。一式の中の mascot/ に置いた 1 秒の切れ（seme-0..2.ts・mamori-0..2.ts・matsu-0..2.ts）を、今の状態の順に目録へ足して返すだけ。
//   目録は、見に来られた時に時計から数えて足す（見ている人が無ければ何も動かない・時計の仕掛けは持たない）。
'use strict';
const fs = require('fs'), path = require('path');
const m4a = require('./m4a.js');

// ---- 決めの数（札に書く物） ----
const SEG_SEC = 1;            // 切れの長さ（秒）。雲で作る切れ（tools/w625-mascot-seg.js）と同じ
const WINDOW = 6;             // 目録の窓：いつも後ろの 6 切れ（＝6 秒分）だけ載せる
const NSEG = 3;               // 状態ごとの切れの数（0..2）を順に回す
const HOLD_MS = 0;            // 判定の後、同じ状態を出し続ける長さ。0＝次の判定まで（0 より大きければ、その長さの後に matsu へ戻る）
const START_OFFSET = -2;      // 目録の末尾から何秒手前から再生を始めさせるか（EXT-X-START。Safari の既定は 3 切れ手前）
const STATES = ['seme', 'mamori', 'matsu'];
const MODES = ['both', 'mascot', 'voice'];
const MODE_LABEL = { both: '声＋マスコット', mascot: 'マスコットだけ', voice: '声だけ' };
const DEFAULT_MODE = 'voice'; // 今の動きを崩さない（声だけ）。「声だけ」の時は目録を流さず 404

const verdictToState = v => v === 'attack' ? 'seme' : v === 'defend' ? 'mamori' : 'matsu';
const SEG_RE = /^((m|s)\/)?(seme|mamori|matsu)-[0-2]\.ts$/;   // 枠 632：中は m/・小は s/ の下の切れ
const SIZES = ['l', 'm', 's'];                                  // 大（今の形）・中（横長）・小（低い横長）
const SIZE_LABEL = { l: '大', m: '中', s: '小' };
const DEFAULT_SIZE = 'l';

// ---- 生の目録 ----
class Live {
  constructor(o) {
    o = o || {};
    this.now = o.now || Date.now; this.window = o.window || WINDOW; this.nseg = o.nseg || NSEG; this.holdMs = o.holdMs === undefined ? HOLD_MS : o.holdMs;
    this.state = 'matsu'; this.since = this.now();
    this.segs = []; this.seq = 0; this.last = 0;
  }
  _push() { this.segs.push({ seq: this.seq, name: this.state + '-' + (this.seq % this.nseg) + '.ts' }); this.seq++; if (this.segs.length > this.window) this.segs.shift(); }
  advance(now) {
    now = now === undefined ? this.now() : now;
    if (this.holdMs > 0 && this.state !== 'matsu' && now - this.since >= this.holdMs) { this.state = 'matsu'; this.since = now; }
    if (!this.segs.length || now - this.last > this.window * SEG_SEC * 1000) {   // 初めて・見る人が途絶えた後：窓を今の状態で満たし直す（番号は続ける）
      for (let i = 0; i < this.window; i++) this._push();
      this.last = now; return;
    }
    while (now - this.last >= SEG_SEC * 1000) { this._push(); this.last += SEG_SEC * 1000; }
  }
  setState(s, now) {
    if (STATES.indexOf(s) < 0) return;
    now = now === undefined ? this.now() : now;
    if (this.segs.length) this.advance(now);   // 変わる前までの分は元の状態で足してから替える
    if (s !== this.state) { this.state = s; this.since = now; }
  }
  playlist(now, mapName) {   // 枠 632：mapName があれば切れの名をそれで替えて載せる（大きさの下の道・切れが無ければ大へ戻す）
    this.advance(now);
    const s0 = this.segs[0].seq;
    const L = ['#EXTM3U', '#EXT-X-VERSION:6', '#EXT-X-TARGETDURATION:' + SEG_SEC, '#EXT-X-MEDIA-SEQUENCE:' + s0, '#EXT-X-DISCONTINUITY-SEQUENCE:' + s0, '#EXT-X-START:TIME-OFFSET=' + START_OFFSET.toFixed(1)];
    // 全ての切れの前に DISCONTINUITY（切れごとに PTS が 0 から）。番号は「切れの前の印」の数：窓から外れた切れの分（= s0）だけ進めてある
    this.segs.forEach(g => { L.push('#EXT-X-DISCONTINUITY', '#EXTINF:' + SEG_SEC.toFixed(3) + ',', (mapName ? mapName(g.name) : g.name) + '?n=' + g.seq); });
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
  + '<style>body{font:16px sans-serif;margin:12px;background:#0d1b16;color:#eee}video{width:120px;height:136px;background:#000;display:block;margin:0 0 8px}'
  + 'button{font-size:16px;min-height:44px;min-width:44px;margin:0 8px 8px 0;padding:0 12px;border-radius:8px;border:2px solid #556;background:#223;color:#eee}button[aria-pressed=true]{border-color:#6c6;background:#264}small{display:block;opacity:.7}</style>'
  + '<body><p id="how" style="margin:0 0 8px;font-size:14px;line-height:1.5">「小窓にする」で小窓が出ない時は、動画の操作の小窓の印を押す。<br>それでも出ない時は、動画を全画面にしてから小窓の印を押す。</p>'
  + '<video id="v" playsinline controls muted autoplay></video><button id="pip">小窓にする</button>'
  + '<div id="m"></div><small>小窓の大きさ</small><div id="z"></div><p id="zn" style="margin:0 0 8px;font-size:14px"></p><small id="s"></small>'
  + '<script>var L={both:"声＋マスコット",mascot:"マスコットだけ",voice:"声だけ"},Z={l:"大",m:"中",s:"小"},zc="l",v=document.getElementById("v"),cur="";'
  + 'function drawZ(){var h="";for(var k in Z)h+=\'<button data-z="\'+k+\'" aria-pressed="\'+(k===zc)+\'">\'+Z[k]+"</button>";document.getElementById("z").innerHTML=h;'
  + 'Array.prototype.forEach.call(document.querySelectorAll("[data-z]"),function(b){b.onclick=function(){fetch("/mascot/size",{method:"POST",headers:{"X-Mascot":"1"},body:b.getAttribute("data-z")}).then(function(r){return r.text()}).then(function(t){zc=t;drawZ();document.getElementById("zn").textContent="大きさを替えたら、小窓を一度閉じて『小窓にする』を押し直す";play()})}});}'
  + 'fetch("/mascot/size").then(function(r){return r.text()}).then(function(t){zc=t;drawZ()});'
  + 'function draw(){var h="";for(var k in L)h+=\'<button data-m="\'+k+\'" aria-pressed="\'+(k===cur)+\'">\'+L[k]+"</button>";document.getElementById("m").innerHTML=h;'
  + 'Array.prototype.forEach.call(document.querySelectorAll("[data-m]"),function(b){b.onclick=function(){fetch("/mascot/mode",{method:"POST",headers:{"X-Mascot":"1"},body:b.getAttribute("data-m")}).then(function(r){return r.text()}).then(function(t){cur=t;draw();play()})}});}'
  + 'function play(){if(cur==="voice"){v.removeAttribute("src");v.load();document.getElementById("s").textContent="声だけの設定（目録は流れません）";return}document.getElementById("s").textContent="";v.src="/mascot/live.m3u8?t="+Date.now();v.play().catch(function(){})}'
  + 'function inPip(){return !!document.pictureInPictureElement||v.webkitPresentationMode==="picture-in-picture"}'
  + 'function rep(w){fetch("/mascot/log",{method:"POST",headers:{"X-Mascot":"1"},body:String(w).slice(0,120)}).catch(function(){})}'
  + 'document.getElementById("pip").onclick=function(){var said=false;function bad(w){if(said)return;said=true;rep(w)}'
  + 'try{if(v.requestPictureInPicture)v.requestPictureInPicture().catch(function(e){bad("例外 "+(e&&e.name||e))});else if(v.webkitSetPresentationMode)v.webkitSetPresentationMode("picture-in-picture");else bad("小窓の口が無い")}catch(e){bad("例外 "+(e&&e.name||e))}'
  + 'setTimeout(function(){if(!inPip())bad("何も起きない")},2500)};'
  + 'fetch("/mascot/mode").then(function(r){return r.text()}).then(function(t){cur=t;draw();play()});</script></body></html>';

// ---- 道（/mascot 以下）。扱ったら true ----
function makeRoute(o) {
  const live = o.live, dir = o.dir, modeFile = o.modeFile, log = o.log || (() => { });
  let mode = DEFAULT_MODE, size = DEFAULT_SIZE;
  const sizeFile = o.sizeFile || (modeFile ? path.join(path.dirname(modeFile), 'mascot-size.txt') : null);   // 枠 632：小窓の大きさの控え（data/mascot-size.txt）
  try { const m = fs.readFileSync(modeFile, 'utf8').trim(); if (MODES.indexOf(m) >= 0) mode = m; } catch (e) { }
  try { const m = fs.readFileSync(sizeFile, 'utf8').trim(); if (SIZES.indexOf(m) >= 0) size = m; } catch (e) { }
  const segHas = n => { try { return fs.statSync(path.join(dir, n)).isFile(); } catch (e) { return false; } };
  const mapSeg = n => size !== 'l' && segHas(size + '/' + n) ? size + '/' + n : n;   // 中・小の切れが無ければ大へ戻す
  const send = (res, code, type, b, extra) => { if (res.writableEnded) return; res.writeHead(code, Object.assign({ 'Content-Type': type, 'Content-Length': Buffer.byteLength(b), 'Cache-Control': 'no-store', 'X-Gate': '1' }, extra || {})); res.end(b); };
  const route = function (q, res, p) {
    if (p !== '/mascot' && p.indexOf('/mascot/') !== 0) return false;
    const sub = p.slice('/mascot'.length).replace(/^\//, '');
    if (sub === '' && (q.method === 'GET' || q.method === 'HEAD')) { q.resume(); send(res, 200, 'text/html; charset=utf-8', q.method === 'HEAD' ? '' : PAGE); return true; }
    if (sub === 'mode') {
      if (q.method === 'GET') { q.resume(); send(res, 200, 'text/plain; charset=utf-8', mode); return true; }
      if (q.method === 'POST') {
        if (q.headers['x-mascot'] !== '1') { q.resume(); send(res, 403, 'text/plain; charset=utf-8', 'no'); return true; }
        const ps = []; let n = 0;
        q.on('data', d => { n += d.length; if (n <= 64) ps.push(d); });
        q.on('end', () => { const t = Buffer.concat(ps).toString('utf8').trim(); if (n > 64 || MODES.indexOf(t) < 0) return send(res, 400, 'text/plain; charset=utf-8', mode); mode = t; try { fs.writeFileSync(modeFile, mode); } catch (e) { } log('知らせ方を替えた：' + MODE_LABEL[mode]); send(res, 200, 'text/plain; charset=utf-8', mode); });
        return true;
      }
    }
    if (sub === 'size') {   // 枠 632：小窓の大きさ（大 l・中 m・小 s）。書き替えは X-Mascot の頭が要る（知らせ方と同じ守り）
      if (q.method === 'GET') { q.resume(); send(res, 200, 'text/plain; charset=utf-8', size); return true; }
      if (q.method === 'POST') {
        if (q.headers['x-mascot'] !== '1') { q.resume(); send(res, 403, 'text/plain; charset=utf-8', 'no'); return true; }
        const ps = []; let n = 0;
        q.on('data', d => { n += d.length; if (n <= 64) ps.push(d); });
        q.on('end', () => { const t = Buffer.concat(ps).toString('utf8').trim(); if (n > 64 || SIZES.indexOf(t) < 0) return send(res, 400, 'text/plain; charset=utf-8', size); size = t; try { if (sizeFile) fs.writeFileSync(sizeFile, size); } catch (e) { } log('小窓の大きさを替えた：' + SIZE_LABEL[size]); send(res, 200, 'text/plain; charset=utf-8', size); });
        return true;
      }
    }
    if (sub === 'log' && q.method === 'POST') {   // 枠 630：頁の「小窓にする」が効かなかった時の一言を受け口の記録へ（X-Mascot の頭が要る・200 字まで）
      if (q.headers['x-mascot'] !== '1') { q.resume(); send(res, 403, 'text/plain; charset=utf-8', 'no'); return true; }
      const ps = []; let n = 0;
      q.on('data', d => { n += d.length; if (n <= 200) ps.push(d); });
      q.on('end', () => { const t = Buffer.concat(ps).toString('utf8').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120); log('小窓の釦が効かなかった：' + (t || '（訳なし）') + '・' + String(q.headers['user-agent'] || '').slice(0, 80)); send(res, 200, 'text/plain; charset=utf-8', 'ok'); });
      return true;
    }
    q.resume();
    if (q.method !== 'GET' && q.method !== 'HEAD') { send(res, 405, 'text/plain; charset=utf-8', 'no'); return true; }
    if (sub === 'live.m3u8') {
      if (mode === 'voice') { send(res, 404, 'text/plain; charset=utf-8', '声だけの設定です'); return true; }
      send(res, 200, 'application/vnd.apple.mpegurl', live.playlist(undefined, mapSeg)); return true;
    }
    if (SEG_RE.test(sub) && mode !== 'voice') {
      let b = null; try { b = fs.readFileSync(path.join(dir, sub)); } catch (e) { }
      if (!b && /^(m|s)\//.test(sub)) { try { b = fs.readFileSync(path.join(dir, sub.slice(2))); } catch (e) { } }   // 中・小の切れが無ければ大の切れを返す
      if (!b) { send(res, 404, 'text/plain; charset=utf-8', 'no'); return true; }
      if (res.writableEnded) return true;
      res.writeHead(200, { 'Content-Type': 'video/mp2t', 'Content-Length': b.length, 'Cache-Control': 'no-store', 'X-Gate': '1' }); res.end(q.method === 'HEAD' ? undefined : b); return true;
    }
    send(res, 404, 'text/plain; charset=utf-8', 'no'); return true;
  };
  route.mode = () => mode;
  route.size = () => size;
  return route;
}

module.exports = { Live, makeRoute, silentM4a, verdictToState, PAGE, SEG_RE, SEG_SEC, WINDOW, NSEG, HOLD_MS, START_OFFSET, SILENT_FRAMES, STATES, MODES, DEFAULT_MODE, MODE_LABEL, SIZES, SIZE_LABEL, DEFAULT_SIZE };
