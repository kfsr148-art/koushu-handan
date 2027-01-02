// 枠 1339 分け 31：juurokunin.js --ippo に渡す一手（紙を持っている間に一人が同期でする事）。試す kakari.js は横の ato.js（分け 17）。
//   juurokunin.js（16人・二回は固定）はそのまま使い、付け直し（shirushi）を混ぜる所だけをこの一手でする：
//     ・持っている紙を 50% で shirushi [{waku, kami}] で付け直す（job-sync の出来事ごとの付け直し）。前と後に自分の台の {紙} が hashiru に在るかを見る（消えた印）。
//     ・25% で、誰も持っていない残りの紙を一枚 shirushi だけで取り（resume の形）、答えを置いて sumi まで済ませる。
//     ・持っている間（この一手の間）と resume で持った間を、紙ごとに刻で控える（後で重なりを二重取りに数える）。
//   控えは %TEMP%/w1339-31-ippo/<juurokunin の写しの名>.jsonl（clone の外・本物の列には触らない）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const K = require(path.join(__dirname, 'ato.js'));
const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const TORN = /JSON|EBUSY|EPERM|ENOENT|EACCES/;
const tr = f => { for (let i = 0; i < 40; i++) { try { return f(); } catch (e) { if (!TORN.test(String(e && e.message))) throw e; wait(15); } } throw new Error('torn 40 times'); };
module.exports = function ({ kami, who, hito, kai, kata }) {
  const sd = process.env.KAKARI_STORE, S = () => K.dirStore(sd);
  const logDir = path.join(os.tmpdir(), 'w1339-31-ippo'); fs.mkdirSync(logDir, { recursive: true });
  const logF = path.join(logDir, path.basename(path.dirname(sd)) + '.jsonl');
  const q = () => tr(() => JSON.parse(fs.readFileSync(path.join(sd, 'narabi', 'narabi.json'), 'utf8')));
  const item = w => q().items.find(y => y.waku === String(w));
  const mine = (x, n) => !!x && ((x.hashiru || []).some(h => h.kami === n && h.by === who) || (x.taken && x.taken.by === who && !(x.hashiru || []).length));
  const log = o => fs.appendFileSync(logF, JSON.stringify(Object.assign({ kai, kata, who, hito }, o)) + '\n');
  const w = String(Number(K.wakuOfKami(kami)));
  const t0 = Date.now(), x0 = item(w), mae = mine(x0, kami);
  let tsuke = false, ato = null, hokaTaken = 0, dame = '';
  wait(10 + Math.floor(Math.random() * 30));
  if (Math.random() < 0.5) {
    tsuke = true;
    const s = tr(() => K.shirushi(S(), who, [{ waku: w, kami }])); if (s && s.dame) dame = 'shirushi ' + (s.why || '');
    const x1 = item(w); ato = mine(x1, kami) || !!(x1 && (x1.sumi || (x1.kamiSumi || []).includes(kami)));
    if (x1 && x1.taken && x1.taken.by && x1.taken.by !== who) hokaTaken = 1;
  }
  log({ ji: 'motsu', kami, w, t0, t1: Date.now(), mae, tsuke, ato, hokaTaken, dame });
  if (Math.random() < 0.25) {   // resume の形：持っていない残りの紙を shirushi だけで取る
    const kekka = new Set(fs.readdirSync(path.join(sd, 'kekka')));
    const d = q(), cand = d.items.filter(y => !y.sumi && !y.taken && !(y.hashiru || []).length && !kekka.has((y.kami || [])[0]));
    if (!cand.length) return;
    const y = cand[Math.floor(Math.random() * cand.length)], n2 = y.kami[0];
    const s = tr(() => K.shirushi(S(), who, [{ waku: y.waku, kami: n2 }]));
    const y1 = item(y.waku);
    if (!(y1 && y1.taken && y1.taken.by === who && (y1.hashiru || []).some(h => h.kami === n2 && h.by === who))) { log({ ji: 'resume-dame', kami: n2, w: y.waku, why: (s && s.why) || '' }); return; }
    const r0 = Date.now();
    wait(20 + Math.floor(Math.random() * 40));
    const y2 = item(y.waku), nokotta = mine(y2, n2);
    fs.writeFileSync(path.join(sd, 'kekka', n2), 'answer\n');
    const r1 = Date.now(), t = tr(() => K.sumi(S(), who, y.waku, n2));
    log({ ji: 'resume', kami: n2, w: y.waku, t0: r0, t1: r1, nokotta, sumi: !!(t && !t.dame), why: (t && t.dame && t.why) || '' });
  }
};
