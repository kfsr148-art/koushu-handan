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
module.exports = { BASE, makeTopic, topicOk, pickUrl, makeSetting, parseSetting, Publisher, post };
