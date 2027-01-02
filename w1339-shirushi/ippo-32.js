// ippo-32.js — 紙 w1339-shirushi-wake-32（枠 1339 の 32）：w1326-juurokunin/juurokunin.js の --ippo（紙を持つ間の一手）。
//   直す前の w1337-shirushi/mae-ichidai.js の写しへ、付け直し（shirushi）を混ぜる。juurokunin.js は書き替えない。
//   使い方：node w1326-juurokunin/juurokunin.js --kakari <mae-ichidai.js の写し> --ippo w1339-shirushi/ippo-32.js --kata doji --na w1339w32
//   一手ですること（持っている紙 kami・台 who）：
//     1. 付け直しの前に、自分の台の印（taken.by＝who）が枠に残っているかを見る（消えていたら「消えた印」）
//     2. 自分の紙を shirushi [{waku, kami}] で付け直す（job-sync の出来事ごとの shirushi の形）。後にもう一度見る
//     3. 半分の確率で、持っていない済んでいない紙を一枚選び、toru をせずに shirushi だけで始める（resume の形）。
//        走りの控え hashiru に {その紙, 自分の台} が新しく載ったら「shirushi で取れた」として、答えを書いて sumi まで回す
//   控え：%TEMP%/ippo32-log/<juurokunin の写しの名>/<回りの名>/<台>-<人>-<pid>.jsonl に一行ずつ（数えは kazoe-32.js）。
//   本物の列・~/.claude/kakari.js・ntfy・push には触らない（KAKARI_STORE は juurokunin.js が作った写し）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const TORN = /JSON|EBUSY|EPERM|ENOENT|EACCES/;
const tr = f => { for (let i = 0; i < 40; i++) { try { return f(); } catch (e) { if (!TORN.test(String(e && e.message))) throw e; wait(15); } } throw new Error('torn 40 times'); };

module.exports = function ({ kami, who, hito, kai, kata }) {
  const sd = process.env.KAKARI_STORE;
  const K = require(process.argv[3]);   // juurokunin.js の子は argv[3] に --kakari の道を持つ
  const S = () => K.dirStore(sd);
  const item = w => tr(() => JSON.parse(fs.readFileSync(path.join(sd, 'narabi', 'narabi.json'), 'utf8'))).items.find(x => x.waku === w);
  const mine = x => !!(x && x.taken && x.taken.by === who);
  const w = K.wakuOfKami(kami), t0 = Date.now();
  const a0 = item(w), kieta1 = !mine(a0) && !(a0 && a0.sumi);
  wait(10 + Math.floor(Math.random() * 30));
  const s = tr(() => K.shirushi(S(), who, [{ waku: w, kami }]));
  const a1 = item(w), kieta2 = !mine(a1) && !(a1 && a1.sumi);
  let yoko = null;
  if (Math.random() < 0.5) {
    const kekka = new Set(fs.readdirSync(path.join(sd, 'kekka')));
    const names = fs.readdirSync(path.join(sd, 'shigoto')).filter(n => /\.md$/.test(n) && n !== kami && !kekka.has(n));
    if (names.length) {
      const n2 = names[Math.floor(Math.random() * names.length)], w2 = K.wakuOfKami(n2);
      const b = item(w2), had = mine(b) && (b.hashiru || []).some(h => h.kami === n2 && h.by === who);
      const ts = Date.now(), r = tr(() => K.shirushi(S(), who, [{ waku: w2, kami: n2 }])), a = item(w2);
      const got = !had && mine(a) && (a.hashiru || []).some(h => h.kami === n2 && h.by === who);
      yoko = { n: n2, got, mae: b && b.taken ? b.taken.by : null, maeHashiru: b ? (b.hashiru || []).length : 0, tsuketa: (r && r.tsuketa) || [], hoka: (r && r.hoka) || [] };
      if (got) {
        fs.writeFileSync(path.join(sd, 'kekka', n2), 'answer\n'); wait(20 + Math.floor(Math.random() * 60));
        const sm = tr(() => K.sumi(S(), who, w2, n2));
        Object.assign(yoko, { t0: ts, t1: Date.now(), sumiDame: sm && sm.dame ? String(sm.why || 'dame') : null });
      }
    }
  }
  wait(20 + Math.floor(Math.random() * 40));
  const dir = path.join(os.tmpdir(), 'ippo32-log', path.basename(path.dirname(sd)), path.basename(sd));
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(path.join(dir, who + '-' + hito + '-' + process.pid + '.jsonl'), JSON.stringify({ kai, kata, who, hito, n: kami, t0, t1: Date.now(), kieta1, kieta2, tsuketa: (s && s.tsuketa) || [], hoka: (s && s.hoka) || [], yoko }) + '\n');
};
