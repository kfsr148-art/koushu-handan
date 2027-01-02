#!/usr/bin/env node
// tameshi1309-1.js - 紙 w1309-okosu-ichimai-wake-1（枠 1309・分け 1）の試し：直す前（mae/idle-wake.js）と後（ato/idle-wake.js）の
//   retsuToreru() を、同じ写しの列・同じ刻の早回しで比べる。一つの手続きの中で刻（KAKARI_NOW）を一分ずつ進める（実の刻に頼らない）。
//   写しだけ：列は一時の置き場（KAKARI_STORE）・家は一時の置き場（KAKARI_HOME）・IW_RETSU は使わない。本物の列・gh・ntfy・push・claude -p は叩かない。
//   idle-wake.js は retsuToreru() だけを kumo1309/retsu.js で切り出して走らせる（受信箱・送り・gh は走らない）。
//   列：枠 9801 を取ってすぐ3枚に分ける（1枚目はこの台に無い道 ~/.claude/nai-w1309/koko.js を触る＝この台でやれない紙）、
//       枠 9802 を取ってすぐ2枚に分ける（1枚目がやれない紙）、分けない枠 9803。手の空いた台2つ（ichidai・nidaime）が、
//       毎分 retsuToreru() が名指した枠だけ toru-na で取り、紙の分の分だけ持って sumi。
//   数え方（前と後で同じ）：
//     取り逃し＝その分の頭に、誰も走らせていない・済んでいない・この台でやれる紙が在るのに、手の空いた台の retsuToreru() がその枠を名指さなかった（紙×台×分）
//     残り＝30分・1時間・2時間の刻に、この台でやれるのに済んでいない紙の数（走っている紙は「走り」に別に数える）
//   node tameshi1309-1.js [--kakari <kakari.js>]   （既定 ~/.claude/kakari.js、無ければ ../w1306-okoshi-kotoba/kakari-ichidai.js）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };
// tameshi1313-ichimai.js（枠 1313 分け 2）：w1309-okosu-ichimai/tameshi1309-1.js の写し。比べる二つを、入れた後の常駐 ~/.claude/idle-wake.js と
//   入れる前の控え ~/.claude/idle-wake.js.w1309-mae に替えただけ（読むだけ・走らせるのは retsuToreru() の切り出しだけ）。
const D = path.join(__dirname, '..', 'w1309-okosu-ichimai');
const KJ0 = path.resolve(argOf('--kakari') || [path.join(os.homedir(), '.claude', 'kakari.js'), path.join(D, '..', 'w1306-okoshi-kotoba', 'kakari-ichidai.js')].find(p => fs.existsSync(p)) || '');
const R = require(path.join(D, 'kumo1309', 'retsu.js'));
const IW_MAE = path.join(os.homedir(), '.claude', 'idle-wake.js.w1309-mae'), IW_ATO = path.join(os.homedir(), '.claude', 'idle-wake.js');
const NAI = 'nai-w1309', T0 = 1800000000, MIRU = [30, 60, 120];

function run(label, iw) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't1309a-')), bin = path.join(tmp, 'bin'), storeDir = path.join(tmp, 'store');
  fs.mkdirSync(bin);
  for (const d of ['narabi', 'shigoto', 'kekka', 'temachi', '_main']) fs.mkdirSync(path.join(storeDir, d), { recursive: true });
  fs.copyFileSync(KJ0, path.join(bin, 'kakari.js'));
  fs.mkdirSync(path.join(tmp, 'ari-w1309'), { recursive: true }); fs.writeFileSync(path.join(tmp, 'ari-w1309', 'a.txt'), 'a\n');
  Object.assign(process.env, { KAKARI_STORE: storeDir, KAKARI_SAIYUSEN_DIR: tmp, KAKARI_FREE_MB: '8000', KAKARI_IKI_MAI_S: '0', KAKARI_HOME: tmp, KAKARI_NOFETCH: '1', KAKARI_ME: 'ichidai', KAKARI_NOW: String(T0) });
  delete process.env.IW_RETSU;
  const K = require(path.join(bin, 'kakari.js')), st = K.dirStore(storeDir);
  const narabi = () => JSON.parse(st.get('narabi/narabi.json').text);
  const kamiText = k => { try { return fs.readFileSync(path.join(storeDir, 'shigoto', k), 'utf8'); } catch (e) { return ''; } };
  const dekiru = k => !kamiText(k).includes(NAI);
  const paper = (t, min, file) => '# ' + t + '\n- 仕事：' + min + '\n- 分けられる：いいえ\n- 触る：' + file + '\n';
  let nf = 0; const small = t => { const p = path.join(tmp, 'p-' + (++nf) + '.md'); fs.writeFileSync(p, t); return p; };
  const split = (w, list) => {
    fs.writeFileSync(path.join(storeDir, 'shigoto', 'w' + w + '-j.md'), paper('job ' + w, 60, 'f-' + w));
    K.ireruKami(st, w, 0, { kami: 'w' + w + '-j.md' });
    K.toruNa(st, 'ichidai', w, 'w' + w + '-j.md'); K.mite(st, 'ichidai', w, 'w' + w + '-j.md');
    return K.wakeru(st, 'ichidai', w, list.map(([t, m, f]) => small(paper(t, m, f))), 'w' + w + '-j.md');
  };
  const w1 = split('9801', [['9801 nai', 10, '~/.claude/nai-w1309/koko.js'], ['9801 a', 20, '~/ari-w1309/a.txt'], ['9801 b', 20, 'f-9801-b']]);
  const w2 = split('9802', [['9802 nai', 10, '~/.claude/nai-w1309/koko.js'], ['9802 a', 30, 'f-9802-a']]);
  fs.writeFileSync(path.join(storeDir, 'shigoto', 'w9803-j.md'), paper('job 9803', 15, 'f-9803'));
  K.ireruKami(st, '9803', 0, { kami: 'w9803-j.md' });
  const setup = (w1.kami || []).length === 3 && (w2.kami || []).length === 2;
  const L = R.load(iw, bin);
  const helpers = ['ichidai', 'nidaime'].map(who => { const root = path.join(tmp, 'root-' + who); fs.mkdirSync(root); fs.writeFileSync(path.join(root, 'job-stack.json'), '{}'); return { who, root, h: null }; });
  const free = () => { const s = []; for (const x of narabi().items) { if (x.sumi || x.taken || x.temachi) continue; const ks = x.wake ? K.wakeAki(x) : (x.kami || []).filter(k => !(x.kamiSumi || []).includes(k)); for (const k of ks) if (dekiru(k)) s.push([x.waku, k]); } return s; };
  let nogashi = 0, dbl = 0, yarenaiToru = 0; const zan = {}, nogashiAt = {}; const running = new Map();
  for (let m = 0; m <= 120; m++) {
    const now = T0 + m * 60; process.env.KAKARI_NOW = String(now);
    for (const H of helpers) {
      process.env.KAKARI_ME = H.who;
      if (H.h) {
        if (m - H.h.from >= H.h.min) { K.sumi(st, H.who, H.h.waku, H.h.kami); running.delete(H.h.kami); H.h = null; }
        else { if ((m - H.h.from) % 5 === 0) K.toruNa(st, H.who, H.h.waku, H.h.kami); continue; }
      }
      const fr = free(), rt = L.call(H.root, now).waku;
      nogashi += fr.filter(([w]) => !rt.includes(w)).length;
      for (const w of rt) {
        const r = K.toruNa(st, H.who, w, '');
        if (!r.waku || r.tsuzuki) continue;
        const x = narabi().items.find(y => y.waku === String(w));
        const k = r.kami || (x.kami || []).filter(k2 => !(x.kamiSumi || []).includes(k2))[0];
        if (running.has(k)) dbl++;
        if (!dekiru(k)) yarenaiToru++;
        running.set(k, H.who);
        H.h = { waku: String(w), kami: k, from: m, min: Number((/仕事：([0-9]+)/.exec(kamiText(k)) || [])[1]) || 1 };
        break;
      }
    }
    if (MIRU.includes(m)) {
      const its = narabi().items;
      const left = its.flatMap(x => (x.kami || []).filter(k => dekiru(k) && !(x.kamiSumi || []).includes(k)));
      zan[m] = { nokori: left.filter(k => !running.has(k)).length, hashiri: left.filter(k => running.has(k)).length };
      nogashiAt[m] = nogashi;
    }
  }
  const its = narabi().items, nai = its.flatMap(x => (x.kami || []).filter(k => !dekiru(k)));
  const naiStay = nai.every(k => !its.some(x => (x.kamiSumi || []).includes(k)));
  return { label, iw, setup, nogashiAt, zan, dbl, yarenaiToru, naiStay };
}
const out = [['入れる前（控え w1309-mae）', IW_MAE], ['入れた後（常駐 idle-wake.js）', IW_ATO]].map(([l, f]) => run(l, f));
console.log('kakari.js: ' + KJ0);
for (const r of out) {
  console.log('--- ' + r.label + '（' + r.iw + '）  列の用意 ' + (r.setup ? 'OK' : 'NG'));
  for (const m of MIRU) console.log('  ' + (m < 60 ? m + '分' : (m / 60) + '時間') + '：取れるのに誰にも取られずに残った紙 ' + r.zan[m].nokori + '（走っている紙 ' + r.zan[m].hashiri + '）・ここまでの取り逃し ' + r.nogashiAt[m] + '（紙×台×分）');
  console.log('  二重取り ' + r.dbl + '・やれない紙を取った ' + r.yarenaiToru + '・やれない紙は済みにならずに残る ' + (r.naiStay ? 'はい' : 'いいえ'));
}
const [a, b] = out;
const good = a.setup && b.setup && b.zan[120].nokori === 0 && b.zan[120].hashiri === 0 && b.nogashiAt[120] === 0 && b.dbl === 0 && b.yarenaiToru === 0 && b.naiStay;
console.log(good ? 'ALL OK（直した後：2時間で残り 0・取り逃し 0・二重取り 0・やれない紙は取らない）' : 'NG');
process.exitCode = good ? 0 : 1;
