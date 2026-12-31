#!/usr/bin/env node
// kami-in.js（紙 1923 する事 2）：枠の番号が列に無い紙（w<4桁>- で始まらない紙＝kakari の印が付かない紙）を、
//   二台のうち一台だけが取るための印。koushu-state の枝 nidaime の narabi/kami-in/<紙の名>.json に置く。
//
// 一台だけが勝つ訳（GitHub の contents API の前提＝kakari.js の ghStore と同じ）：
//   ・無い所へ sha を付けずに PUT → もう在れば 422（作れない）。同じ時に二台が作れば、片方は 409（枝の先が動いた）か 422。
//   ・在る物を書き替える時は、読んだ時の sha を付けて PUT → その間に誰かが書いていれば 409（書けない）。
//   どちらも「書けたのは一台だけ」。書けた後にもう一度読み、中身が自分の物かを見てから「取れた」と言う。
//
// 印の中身（JSON・一行）：{ v:1, kami, dai: ichidai|nidaime, at: epoch 秒, kire: 秒 }。手放した印は { v:1, kami, dai, at, free:1 }。
//   消さない（書き替えるだけ）：作法の「ファイルを消さない」に合わせ、sagyouba の印と同じ形。
//
// 戻る刻（印を付けた台が止まった時）：at + kire（既定 5400 秒＝90 分）を過ぎた印は、どちらの台も取り直してよい。
//   90 分の訳：働き手の一回は 70 分で自分を切り（RunMax）、予定の仕事の上限は 75 分（PT1H15M）。生きた回が印を失わない長さ。
//   自分の台の印（dai が同じ）は刻に関わらず取り直せる（同じ台の取り直し＝nidaime-done.txt の再取りの道）。
//
// 使い方：
//   node kami-in.js toru <紙の名>     … 取れた {ok:true,...}（0）／もう一台が持つ {hoka:'nidaime',made:...}（3）／読めない・書けない {dame:true,why}（2）
//   node kami-in.js hanasu <紙の名>   … 自分の印だけを free に書き替える {ok:true}（0）／無い {nai:true}（0）／人の印 {hoka}（3）／{dame}（2）
//   node kami-in.js miru <紙の名>     … 今の印をそのまま出す（読むだけ）
// 台の名：env KAKARI_ME（ichidai / nidaime）、無ければ machine-role.txt（second→nidaime・ほか→ichidai）＝kakari.js と同じ。
// 試し：env KAMI_IN_STORE=<dir> で手元の置き場（kakari.js の dirStore と同じ前提：書く時に錠の中で sha を比べる）。
//   KAMI_IN_NOW（今の epoch 秒）・KAMI_IN_KIRE（秒）・KAMI_IN_SLOW_MS（読んでから書くまでの間＝取り合いを起こしやすくする）。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');

const REPO = 'kfsr148-art/koushu-state', BRANCH = 'nidaime', DIR = 'narabi/kami-in';
const KIRE = Number(process.env.KAMI_IN_KIRE) || 5400;
const nowS = () => Number(process.env.KAMI_IN_NOW) || Math.floor(Date.now() / 1000);
const sleepMs = ms => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (e) { const t = Date.now() + ms; while (Date.now() < t) { } } };

function me() {
  if (process.env.KAKARI_ME) return process.env.KAKARI_ME;
  try { const w = fs.readFileSync(path.join(__dirname, 'machine-role.txt'), 'utf8').trim().split(/\s+/)[0].toLowerCase(); return w === 'second' ? 'nidaime' : 'ichidai'; } catch (e) { return 'ichidai'; }
}
const fileOf = kami => DIR + '/' + String(kami).replace(/[^A-Za-z0-9._-]/g, '-') + '.json';

function ghStore() {
  const gh = (args, input) => cp.spawnSync('gh', args, { encoding: 'utf8', timeout: 25000, windowsHide: true, input });
  return {
    get(p) {
      const r = gh(['api', 'repos/' + REPO + '/contents/' + p + '?ref=' + BRANCH]);
      if (r.status !== 0) { if (/Not Found|HTTP 404/.test(r.stderr || '')) return null; throw new Error('gh get ' + p + ' fell'); }
      const j = JSON.parse(r.stdout); return { text: Buffer.from(j.content.replace(/\s/g, ''), 'base64').toString('utf8'), sha: j.sha };
    },
    put(p, text, sha) {
      const body = { message: 'kami-in ' + p + ' (' + me() + ')', branch: BRANCH, content: Buffer.from(text, 'utf8').toString('base64') };
      if (sha) body.sha = sha;
      const r = gh(['api', '-X', 'PUT', 'repos/' + REPO + '/contents/' + p, '--input', '-'], JSON.stringify(body));
      if (r.status === 0) return 'ok';
      if (/\b409\b|\b422\b|does not match|sha.*wasn't supplied|is at [0-9a-f]+ but expected/i.test((r.stderr || '') + (r.stdout || ''))) return 'butsukatta';
      return 'dame';
    },
  };
}
function dirStore(root) {
  const f = p => path.join(root, p), sha = t => crypto.createHash('sha1').update(t).digest('hex');
  const lock = (p, fn) => {
    const l = f(p) + '.lock', end = Date.now() + 10000;
    fs.mkdirSync(path.dirname(l), { recursive: true });
    for (;;) { try { fs.mkdirSync(l); break; } catch (e) { if (Date.now() > end) return 'dame'; sleepMs(5); } }
    try { return fn(); } finally { try { fs.rmdirSync(l); } catch (e) { } }
  };
  return {
    get(p) { try { const t = fs.readFileSync(f(p), 'utf8'); return { text: t, sha: sha(t) }; } catch (e) { return null; } },
    put(p, text, s) {
      return lock(p, () => {
        let cur = null; try { cur = fs.readFileSync(f(p), 'utf8'); } catch (e) { cur = null; }
        if (cur == null ? !!s : (!s || sha(cur) !== s)) return 'butsukatta';   // 無い所は sha 無しだけ・在る所は同じ sha だけ
        fs.writeFileSync(f(p), text); return 'ok';
      });
    },
  };
}
const store = () => process.env.KAMI_IN_STORE ? dirStore(process.env.KAMI_IN_STORE) : ghStore();
const parse = g => { if (!g) return null; try { return JSON.parse(g.text); } catch (e) { return { bad: 1 }; } };

function toru(st, kami, who) {
  const p = fileOf(kami);
  for (let i = 0; i < 4; i++) {
    let g; try { g = st.get(p); } catch (e) { return { dame: true, why: e.message }; }
    const x = parse(g), t = nowS();
    if (x && !x.bad && !x.free && x.dai && x.dai !== who && (Number(x.at) || 0) + (Number(x.kire) || KIRE) > t) {
      return { hoka: x.dai, at: x.at, made: (Number(x.at) || 0) + (Number(x.kire) || KIRE) };
    }
    if (process.env.KAMI_IN_SLOW_MS) sleepMs(Number(process.env.KAMI_IN_SLOW_MS));
    const mine = { v: 1, kami: String(kami), dai: who, at: t, kire: KIRE, nonce: crypto.randomBytes(6).toString('hex') };
    const text = JSON.stringify(mine) + '\n';
    const r = st.put(p, text, g ? g.sha : null);
    if (r === 'dame') return { dame: true, why: 'put fell' };
    if (r === 'ok') {
      let b; try { b = parse(st.get(p)); } catch (e) { b = null; }
      if (b && b.dai === who && b.nonce === mine.nonce) return { ok: true, dai: who, at: t, made: t + KIRE, totta: x ? (x.free ? 'free' : x.dai === who ? 'jibun' : 'kireta') : 'atarashii' };
      if (b && b.dai && b.dai !== who && !b.free) return { hoka: b.dai, at: b.at };
    }
    sleepMs(200 + Math.floor(Math.random() * 400));   // ぶつかった：読み直して、もう一度だけ見る
  }
  return { dame: true, why: 'butsukatta 4 times' };
}
function hanasu(st, kami, who) {
  const p = fileOf(kami);
  for (let i = 0; i < 4; i++) {
    let g; try { g = st.get(p); } catch (e) { return { dame: true, why: e.message }; }
    const x = parse(g);
    if (!x || x.free) return { nai: true };
    if (x.dai !== who) return { hoka: x.dai, at: x.at };
    const r = st.put(p, JSON.stringify({ v: 1, kami: String(kami), dai: who, at: nowS(), free: 1 }) + '\n', g.sha);
    if (r === 'ok') return { ok: true };
    if (r === 'dame') return { dame: true, why: 'put fell' };
    sleepMs(200 + Math.floor(Math.random() * 400));
  }
  return { dame: true, why: 'butsukatta 4 times' };
}
module.exports = { toru, hanasu, fileOf, dirStore, KIRE };

if (require.main === module) {
  const [cmd, kami] = process.argv.slice(2);
  const out = (o, code) => { process.stdout.write(JSON.stringify(o) + '\n'); process.exitCode = code; };
  if (!kami || !/^(toru|hanasu|miru)$/.test(cmd || '')) { out({ dame: true, why: 'use: toru|hanasu|miru <paper name>' }, 2); }
  else {
    const st = store(), who = me();
    if (!/^(ichidai|nidaime)$/.test(who)) out({ dame: true, why: 'KAKARI_ME is ichidai or nidaime' }, 2);
    else if (cmd === 'miru') { let g = null; try { g = st.get(fileOf(kami)); } catch (e) { } out(parse(g) || { nai: true }, 0); }
    else {
      const r = cmd === 'toru' ? toru(st, kami, who) : hanasu(st, kami, who);
      out(r, r.dame ? 2 : r.hoka ? 3 : 0);
    }
  }
}
