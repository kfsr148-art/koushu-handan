// 枠 1339 分け 3：juurokunin.js の --ippo（紙を持っている間に一人がする一手）。同時の試しの道具は juurokunin.js のまま（人数 16・二回）。
//   juurokunin.js の早回しの形（nidaime-ochi・ichidai-ochi：写しの列の刻 KAKARI_NOW を +30分・+1時間・+2時間に進める）で、
//   分け 17 の ato.js（の写し）を回した時の「消えた印」と「飛ばした順」を数えるために、持っている間に次をする：
//     1. 列ごとに最初の一人は、持った枠（-a.md の紙）を wakeru で 32 枚に分ける（8・16・24・32 番目の紙は一つ前の紙の後＝順が有る）。分けた紙は列の shigoto/ に置かれ、
//        juurokunin.js の子が toruNa で取る（次の刻の組でも取られる）。
//     2. 持った紙を shirushi [{waku, kami}] で付け直す（job-sync の出来事ごとの付け直しの形）。
//     3. 半分の手で、分けた枠の済んでいない紙を一枚選び、toru をせずに shirushi で付ける（resume の形）。付いたら自分でその紙を済ませる。
//   数え方（tameshi-a.js・tameshi-b.js・juuroku-mae.js と同じ見方）：
//     消えた印＝持っている間（付け直しの前後・済みの前）に、自分の台の印（分けた枠は hashiru の {紙, 台}・ほかは taken）が列から消えていた。
//     飛ばした順＝印が付いた直後に、その紙の ato の前の紙が kamiSumi に揃っていなかった。
//   一行ずつ W1339_3_LOG の下の <pid>.jsonl に書く（本物の列・kakari.js・ntfy・push には触らない）。
'use strict';
const fs = require('fs'), path = require('path');
const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const TORN = /JSON|EBUSY|EPERM|ENOENT|EACCES/;
const tr = f => { for (let i = 0; i < 40; i++) { try { return f(); } catch (e) { if (!TORN.test(String(e && e.message))) throw e; wait(15); } } throw new Error('torn 40 times'); };

module.exports = function ({ kami, who, hito, kai, kata }) {
  const K = require(process.argv[3]), sd = process.env.KAKARI_STORE, S = () => K.dirStore(sd);
  const LOG = process.env.W1339_3_LOG; if (!LOG) throw new Error('W1339_3_LOG が無い');
  const now = Number(process.env.KAKARI_NOW) || 0, store = path.basename(sd);
  const log = o => fs.appendFileSync(path.join(LOG, process.pid + '.jsonl'), JSON.stringify(Object.assign({ t: Date.now(), store, kata, kai, now, who, hito }, o)) + '\n');
  const q = () => tr(() => JSON.parse(fs.readFileSync(path.join(sd, 'narabi', 'narabi.json'), 'utf8')));
  const item = w => q().items.find(y => y.waku === String(w));
  const motsu = (x, n) => !!x && ((x.kamiSumi || []).includes(n) || (x.wake && !x.taken ? (x.hashiru || []).some(h => h.kami === n && h.by === who) : !!(x.taken && x.taken.by === who)));
  const mae = (x, n) => ((x.ato || {})[n] || []).filter(m => !(x.kamiSumi || []).includes(m));
  const w = String(Number(K.wakuOfKami(kami)));

  // 取れた直後
  let x = item(w);
  log({ ji: 'toreta', via: 'toru', kami, waku: w, wake: !!(x && x.wake), kieta: motsu(x, kami) ? 0 : 1, tobashi: x && mae(x, kami).length ? 1 : 0, mae: x ? mae(x, kami) : [] });

  // 1. 列ごとに最初の一人が分ける
  if (/^w[0-9]+-a\.md$/.test(kami) && x && !x.wake) {
    let ore = false; try { fs.mkdirSync(path.join(LOG, 'wake-' + store)); ore = true; } catch (e) { ore = false; }
    if (ore) {
      const dir = path.join(LOG, 'kami-' + process.pid); fs.mkdirSync(dir, { recursive: true });
      const ps = [];
      for (let i = 1; i <= 32; i++) {
        const p = path.join(dir, 'p' + i + '.md');
        fs.writeFileSync(p, '# 試しの分け ' + i + '（' + kami + '）\n\n量：1分\n\n- 試しの紙の' + i + '番目を読んで、短い返りを一つ書く（' + w + '）\n' + (i % 8 === 0 ? '\n分け ' + (i - 1) + ' が済んでから\n' : ''));
        ps.push(p);
      }
      const r = tr(() => K.wakeru(S(), who, w, ps, null, false));
      log({ ji: 'wakeru', waku: w, kami, ok: !!(r && r.waketa), why: r && r.why, n: r && r.kami ? r.kami.length : 0, ato: r && r.ato ? Object.keys(r.ato).length : 0 });
      if (r && r.waketa) return;
    }
  }

  // 2. 持った紙を付け直す
  x = item(w); const kMae = motsu(x, kami) ? 0 : 1;
  const s = tr(() => K.shirushi(S(), who, [{ waku: w, kami }]));
  x = item(w);
  log({ ji: 'tsukenaoshi', kami, waku: w, kietaMae: kMae, kietaAto: motsu(x, kami) ? 0 : 1, dame: s && s.dame ? String(s.why || '') : '', hoka: s && s.hoka ? s.hoka.length : 0 });

  // 3. 分けた枠の紙を toru をせずに shirushi で付ける（resume の形）
  const d = q(), kouho = [];
  for (const y of d.items) if (y.wake && !y.sumi) for (const k of (y.kami || [])) if (!(y.kamiSumi || []).includes(k) && !(y.hashiru || []).some(h => h.kami === k)) kouho.push([y.waku, k]);
  if (kouho.length && Math.random() < 0.5) {
    const [w2, k2] = kouho[Math.floor(Math.random() * kouho.length)];
    const s2 = tr(() => K.shirushi(S(), who, [{ waku: w2, kami: k2 }]));
    const y = item(w2), tsuita = !!(y && (y.hashiru || []).some(h => h.kami === k2 && h.by === who));
    const rec = { ji: 'shirushi', via: 'shirushi', kami: k2, waku: w2, tsuita: tsuita ? 1 : 0, tobashi: tsuita && mae(y, k2).length ? 1 : 0, mae: tsuita ? mae(y, k2) : [], dame: s2 && s2.dame ? String(s2.why || '') : '' };
    if (tsuita) {
      rec.kieta = motsu(item(w2), k2) ? 0 : 1;
      fs.writeFileSync(path.join(sd, 'kekka', k2), 'answer\n');
      const t = tr(() => K.sumi(S(), who, w2, k2));
      rec.sumi = t && !t.dame ? 1 : 0; if (t && t.dame) rec.sumiDame = String(t.why || '');
    }
    log(rec);
  }

  // 済みの前
  log({ ji: 'sumiMae', kami, waku: w, kieta: motsu(item(w), kami) ? 0 : 1 });
};
