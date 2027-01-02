#!/usr/bin/env node
// muda1330.js — 枠 1330 残り3：scratchpad の w1330-wakeru-kazu.js の写しに「決まりが散らばる所」の数えを足した物（雲で同じ数え方で回す）。
// w1330-wakeru-kazu.js — 枠 1330 分け 3 の 7（無駄）：する事 が3行の仕事が何枚に分かれるか（通る枚数と断る枚数）を、直す前と後の kakari.js の写しで同じ数え方で数える。
//   写しの列（%TEMP% の下）だけ。本物の列・gh には触らない。使い方：node w1330-wakeru-kazu.js <写しの根（mae/ ato/）>
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.resolve(process.argv[2] || '.');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w1330-wk-'));
const T0 = Math.floor(Date.UTC(2027, 0, 2, 3, 0) / 1000);
const MOTO = '# 紙 w1901-a：三つの仕事\n\n- 量：30分\n\n## する事\n1. 台本 a の字を数えて返す\n2. 台本 b の行を並べて返す\n3. 台本 c の道を拾って返す\n';
const SURU = ['台本 a の字を数えて返す', '台本 b の行を並べて返す', '台本 c の道を拾って返す'];
function kami(dir, tag, n, nums) {   // n 枚の小さい紙。nums[i] はその紙の する事 の番号（無ければ埋め紙）
  fs.mkdirSync(dir, { recursive: true });
  const o = [];
  for (let i = 0; i < n; i++) {
    const nb = nums[i], p = path.join(dir, tag + '-' + (i + 1) + '.md');
    fs.writeFileSync(p, '# 小さい紙 ' + (i + 1) + '（' + tag + '）\n量：10分\n' + (nb ? '元：する事 ' + nb + '\n' + SURU[nb - 1] + '（この紙の分）。出た数を返りに書く。\n' : '部の番 ' + tag + '-' + (i + 1) + ' の埋め紙。出た数を返りに書く。\n'));
    o.push(p);
  }
  return o;
}
// 枠 1330 残り3：決まりが散らばる所＝kimari.json の kakari.* の鍵のうち、kakari.js の中で kimari('<鍵>' で読んでいない鍵の数（前後で同じ数え方）
{
  const KM = JSON.parse(fs.readFileSync(path.join(ROOT, 'kimari.json'), 'utf8')).kimari, keys = Object.keys(KM).filter(n => /^kakari\./.test(n));
  for (const lab of ['mae', 'ato']) {
    const src = fs.readFileSync(path.join(ROOT, lab, 'kakari.js'), 'utf8'), chira = keys.filter(k => !src.includes("kimari('" + k + "'"));
    console.log(lab + '\t決まりが散らばる所 ' + chira.length + '（鍵 ' + keys.length + ' のうち）' + (chira.length ? '\t' + chira.join(' ') : ''));
  }
}
const CASES =[['3枚（する事 1・2・3）', 3, [1, 2, 3]], ['2枚（1・2 だけ）', 2, [1, 2]], ['1枚', 1, [1]], ['4枚（3＋埋め紙1）', 4, [1, 2, 3, 0]], ['32枚（3＋埋め紙29）', 32, [1, 2, 3]]];
for (const lab of ['mae', 'ato']) {
  const K = require(path.join(ROOT, lab, 'kakari.js'));
  for (const [nm, n, nums] of CASES) {
    const st = path.join(tmp, lab + '-' + n);
    for (const d of ['shigoto', 'narabi', 'kekka', 'temachi']) fs.mkdirSync(path.join(st, d), { recursive: true });
    fs.writeFileSync(path.join(st, 'shigoto', 'w1901-a.md'), MOTO);
    fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq: 1, saisaki: null, items: [{ waku: '1901', tier: 0, sys: 0, seq: 1, at: T0 - 600, taken: null, sumi: null, bubun: [], kami: ['w1901-a.md'] }], iki: { ichidai: { at: T0 }, nidaime: { at: T0 } } }, null, 1));
    Object.assign(process.env, { KAKARI_STORE: st, KAKARI_ME: 'ichidai', KAKARI_HOME: path.join(tmp, 'ie'), KAKARI_FREE_MB: '4000', KAKARI_NOW: String(T0), KAKARI_SAIYUSEN_DIR: path.join(tmp, 'saiyu') });
    const S = K.dirStore(st);
    const t = K.toruNa(S, 'ichidai', '1901', 'w1901-a.md');
    const ps = kami(path.join(tmp, 'k-' + lab + '-' + n), 'w1901-a', n, nums);
    const r = K.wakeru(S, 'ichidai', '1901', ps, 'w1901-a.md');
    const waketa = !r.dame, sh = fs.readdirSync(path.join(st, 'shigoto')).filter(f => /-wake-/.test(f));
    // 分けた紙が取られずに残らないか：もう一台と一代目が順に取る（一人一枚）。全部の紙が誰かに取られれば 残り 0
    let tore = 0;
    if (waketa) {
      const who = ['nidaime', 'ichidai'];
      for (let i = 0; i < sh.length + 2; i++) { process.env.KAKARI_ME = who[i % 2]; process.env.KAKARI_NOW = String(T0 + 10 + i); const q = K.toruNa(S, who[i % 2], '1901', sh[i] || sh[0]); if (q && q.kakanai === false) tore++; }
    }
    const d = JSON.parse(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8')), x = d.items.find(y => y.waku === '1901');
    const hashiru = new Set((x.hashiru || []).map(y => y.kami)), nokori = waketa ? sh.filter(k => !hashiru.has(k)).length : '-';
    console.log(lab + '\t' + nm + '\t' + (waketa ? '通った' : '断った') + '\tshigoto の分けた紙 ' + sh.length + '\t取れた ' + tore + '\t取られず残った ' + nokori + '\t' + (r.dame ? r.why.slice(0, 90) : (r.kata ? r.kata.shu + ' ' + r.kata.mai + '枚' : 'kata 無し')) + '\ttoru ' + (t && t.kakanai === false ? 'ok' : JSON.stringify(t).slice(0, 60)));
  }
}
