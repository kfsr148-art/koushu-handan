// addr-ntfy.js -- 今の番地を ntfy.sh の「推せない長さの乱数の題」へ送る手（枠 620）。時計と送り手は外から渡せる（試しのため）。
//   題は初回に作って data/ に控える。番地が変わった時と1時間ごとに題へ番地だけを送る。止める時は "off"。拾う先：<base>/<題>/raw?poll=1&since=latest
'use strict';
const crypto = require('crypto');
const BASE = 'https://ntfy.sh';
const makeTopic = () => { const A = 'abcdefghijklmnopqrstuvwxyz0123456789'; return Array.from({ length: 40 }, () => A[crypto.randomInt(A.length)]).join(''); };
const topicOk = t => /^[A-Za-z0-9_-]{32,64}$/.test(String(t || ''));
const pickUrl = (topic, base) => (base || BASE) + '/' + topic + '/raw?poll=1&since=latest';
// 設定の字：「<ntfy の題>:<合言葉>」ひとつ。ショートカットは「テキストを分割（:）」の1つ目が題、合言葉は先頭の「題:」を取り除いた残り。
const makeSetting = (topic, key) => topic + ':' + key;
const parseSetting = s => { const m = /^([A-Za-z0-9_-]{32,64}):(.+)$/.exec(String(s || '').trim()); return m ? { topic: m[1], key: m[2] } : null; };
async function post(topic, text, base) {
  const r = await fetch((base || BASE) + '/' + topic, { method: 'POST', body: text, headers: { 'User-Agent': 'mahjong-phone-gate' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('ntfy が ' + r.status + ' を返した');
}
class Publisher {
  constructor(o) { this.topic = o.topic; this.send = o.send || ((t, x) => post(t, x, o.base)); this.now = o.now || Date.now; this.log = o.log || (() => { }); this.retryMs = o.retryMs || 60000; this.hourMs = o.hourMs || 3600000; this.addr = ''; this.dirty = false; this.sentAt = 0; this.nextTry = 0; this.busy = false; this.closed = false; this.cur = null; this.verify = o.verify || null; this.offTries = o.offTries || 3; this.offGapMs = o.offGapMs == null ? 2000 : o.offGapMs; }
  set(addr) { this.addr = addr; this.dirty = !!addr; this.nextTry = 0; }
  tick() { const p = this._tick(); this.cur = p; return p; }   // 15秒おきに呼ぶ。送る時だけ送る
  async _tick() {
    if (this.closed || this.busy || !this.addr) return false;
    const t = this.now();
    if (t < this.nextTry) return false;
    if (!(this.dirty || t - this.sentAt >= this.hourMs)) return false;
    this.busy = true;
    const a = this.addr;
    try { await this.send(this.topic, a); this.sentAt = this.now(); if (this.addr === a) this.dirty = false; this.nextTry = 0; this.log('番地を ntfy に置いた'); return true; }
    catch (e) { this.nextTry = this.now() + this.retryMs; this.log('ntfy に届かない（60秒後にやり直す）：' + String(e.message).split('\n')[0].slice(0, 100)); return false; }
    finally { this.busy = false; }
  }
  // 止める時：走っている送りが済むのを待ってから "off" を送り、拾い直して "off" になっているのを確かめる（ならなければ3回までやり直す）。送れなかった事は記録に残す。
  async off() {
    this.closed = true; this.addr = '';
    try { if (this.cur) await this.cur; } catch (e) { }
    for (let i = 1; i <= this.offTries; i++) {
      try {
        await this.send(this.topic, 'off');
        if (this.verify) { const v = String(await this.verify()).trim(); if (v !== 'off') { this.log('ntfy へ off を送ったが、拾い直すと off でなかった（' + i + '回目）'); if (i < this.offTries) await new Promise(r => setTimeout(r, this.offGapMs)); continue; } }
        this.log('ntfy の番地を off にした' + (this.verify ? '（拾い直して確かめた）' : '')); return true;
      } catch (e) { this.log('ntfy へ off を送れなかった（' + i + '回目）：' + String(e.message).split('\n')[0].slice(0, 80)); if (i < this.offTries) await new Promise(r => setTimeout(r, this.offGapMs)); }
    }
    this.log('ntfy の番地を off にできなかった（番地は最後に置いた物のまま残る）'); return false;
  }
}

// ---- 枠 638：知らせ方の三択を本体の設定から受ける（題＝<設定の題>-mode）。本体は ntfy へ送り、受け口が見に行く。 ----
//   送り：{"mode":"voice|mascot|both","t":<ms>,"sig":"<小文字16進>"}。sig＝HMAC-SHA256（鍵＝合言葉の UTF-8、字＝mode + "|" + String(t)）。
//   返し：{"state":"<今の mode>","t":<当てた送りの t>}（sig なし。受け口は自分の返し＝ state のある物を読まない）。
const MODE_VALUES = ['voice', 'mascot', 'both', 'none'];
const modeTopic = topic => topic + '-mode';
const signMode = (key, mode, t) => crypto.createHmac('sha256', Buffer.from(String(key), 'utf8')).update(Buffer.from(mode + '|' + String(t), 'utf8')).digest('hex');
function sigOk(key, mode, t, sig) {
  if (typeof sig !== 'string' || !/^[0-9a-f]+$/.test(sig)) return false;
  const want = Buffer.from(signMode(key, mode, t), 'utf8'), got = Buffer.from(sig, 'utf8');
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}
class ModeWatcher {
  // o: topic（設定の題）・key（合言葉）・base・getMode()・setMode(m)・tFile・log・fetchFn（試し用）・pollMs
  constructor(o) {
    this.topic = modeTopic(o.topic); this.key = o.key; this.base = o.base || BASE; this.getMode = o.getMode; this.setMode = o.setMode;
    this.tFile = o.tFile || null; this.log = o.log || (() => { }); this.pollMs = o.pollMs || 20000; this.since = '12h'; this.lastT = 0; this.busy = false; this.closed = false; this.timer = null;
    if (this.tFile) { try { const n = Number(require('fs').readFileSync(this.tFile, 'utf8').trim()); if (Number.isFinite(n) && n > 0) this.lastT = n; } catch (e) { } }
  }
  async reply(mode, t) {
    const r = await fetch(this.base + '/' + this.topic, { method: 'POST', body: JSON.stringify({ state: mode, t }), headers: { 'User-Agent': 'mahjong-phone-gate' }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error('ntfy が ' + r.status + ' を返した');
  }
  async poll() {
    if (this.closed || this.busy) return false;
    this.busy = true;
    try {
      const r = await fetch(this.base + '/' + this.topic + '/json?poll=1&since=' + encodeURIComponent(this.since), { headers: { 'User-Agent': 'mahjong-phone-gate' }, signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error('ntfy が ' + r.status + ' を返した');
      const lines = (await r.text()).split('\n').map(x => x.trim()).filter(Boolean);
      for (const ln of lines) {
        let ev; try { ev = JSON.parse(ln); } catch (e) { continue; }
        if (ev && ev.id) this.since = ev.id;
        if (!ev || ev.event !== 'message') continue;
        await this.handle(ev.message);
      }
      return true;
    } catch (e) { this.log('本体の設定の知らせ方を見に行けなかった：' + String(e.message).split('\n')[0].slice(0, 80)); return false; }
    finally { this.busy = false; }
  }
  async handle(body) {
    let j; try { j = JSON.parse(String(body)); } catch (e) { this.log('本体の設定からの送りが読めなかった（JSON でない）'); return; }
    if (!j || typeof j !== 'object' || Array.isArray(j)) { this.log('本体の設定からの送りが読めなかった（形が違う）'); return; }
    if (Object.prototype.hasOwnProperty.call(j, 'state') && !Object.prototype.hasOwnProperty.call(j, 'sig')) return;   // 受け口自身の返し
    const t = j.t;
    const okT = typeof t === 'number' && Number.isFinite(t);
    const okMode = MODE_VALUES.indexOf(j.mode) >= 0;
    if (!okMode || !okT || !sigOk(this.key, j.mode, t, j.sig)) { this.log('本体の設定からの送りを当てなかった（署名か形が合わない）'); return; }
    if (!(t > this.lastT)) { this.log('本体の設定からの送りを当てなかった（古い）'); return; }
    this.lastT = t;
    if (this.tFile) { try { require('fs').writeFileSync(this.tFile, String(t)); } catch (e) { } }
    this.setMode(j.mode);
    try { await this.reply(j.mode, t); } catch (e) { this.log('知らせ方の返しを置けなかった：' + String(e.message).split('\n')[0].slice(0, 80)); }
  }
  async start() {
    try { await this.reply(this.getMode(), this.lastT); } catch (e) { this.log('知らせ方の今の値を置けなかった：' + String(e.message).split('\n')[0].slice(0, 80)); }
    this.timer = setInterval(() => { this.poll(); }, this.pollMs); this.poll();
  }
  stop() { this.closed = true; if (this.timer) clearInterval(this.timer); }
}
module.exports = { BASE, makeTopic, topicOk, pickUrl, makeSetting, parseSetting, Publisher, post, MODE_VALUES, modeTopic, signMode, sigOk, ModeWatcher };
