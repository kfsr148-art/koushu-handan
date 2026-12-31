// 紙 2019：同時の試し。node tameshi/doji.js --ni 12 [--ichi 4] [--js <job-sync の写し>] [--kai N]
//   二代目（--ni）：ban で読む → frame-in --ban。終了 12（断り）なら読み直して同じ枠でもう一度（30 回まで）。
//   一代目（--ichi）：今の呼び方（--ban 無し）で一度。錠の終了 5 だけ出し直す。
//   人ごとに枠の番号は別。二人ずつ同じ受領の刻（T4 の 566・567 の形＝同じ鈴で届いた別の枠）。
//   見る物：
//     黙って消えた書き込み＝終了 0 で通ったのに、終わりの段の台帳（job-steps.txt の今の仕事）にも預け（job-stack.json）にも、その枠が無い数
//     正しい書き込みを断った数＝断った時、その人が読んでから断られるまでに通った書き込みが 0（job-sync.log の frame-in の行の数で見る）の数
'use strict';
const fs = require('fs'), path = require('path');
const D = require('./dougu.js');
const a = process.argv.slice(2), o = {}; for (let i = 0; i < a.length; i += 2) { o[a[i].replace(/^--/, '')] = a[i + 1]; }
const NI = Number(o.ni || 12), ICHI = Number(o.ichi || 0), KAI = Number(o.kai || 1);
const JS = path.resolve(o.js || path.join(__dirname, '..', 'job-sync.js'));

(async () => {
  const T0 = Date.now();
  const d = D.oki(JS, 'doji' + KAI);
  const s = D.js(d, ['frame-in', '2026-12-31 09:00:00', '枠 8000 試しの始め', '--steps', 'a|b', '--mikomi', '5']);
  if (s.code !== 0) { console.log('始めの frame-in が通らない', s.code, s.out); process.exit(1); }
  const hito = [];
  for (let i = 0; i < NI + ICHI; i++) {
    const ni = i < NI, no = 8100 + KAI * 100 + i;
    const at = '2026-12-31 10:' + String(Math.floor(i / 2)).padStart(2, '0') + ':00';   // 二人ずつ同じ刻
    hito.push({ i, ni, no, at, head: '枠 ' + no + ' ' + (ni ? '二代目' : '一代目') + '試し' });
  }
  const res = await Promise.all(hito.map(async h => {
    const r = { no: h.no, ni: h.ni, tooshita: false, kotowari: 0, machigai: 0, kai: 0, sonota: [] };
    const args = ['frame-in', h.at, h.head, '--steps', 'x' + h.no + '|y' + h.no, '--mikomi', '5'];
    for (let t = 0; t < 30 && !r.tooshita; t++) {
      r.kai++;
      if (!h.ni) {
        const x = await D.jsA(d, args);
        if (x.code === 0) { r.tooshita = true; } else if (x.code !== 5) { r.sonota.push(x.code + ':' + x.out.slice(0, 80)); break; }
        continue;
      }
      let L0, v;
      for (let k = 0; k < 20; k++) {   // 読んでいる間に書き込みが通ったら読み直す（どの書き込みの後の版かを決めるため）
        L0 = D.logN(d); const b = await D.jsA(d, ['ban']); const L1 = D.logN(d);
        if (b.code !== 0) { r.sonota.push('ban:' + b.code); continue; }
        v = b.out.trim(); if (L0 === L1) { break; }
      }
      const x = await D.jsA(d, args.concat(['--ban', v]));
      if (x.code === 0) { r.tooshita = true; }
      else if (x.code === 12) { r.kotowari++; if (D.logN(d) === L0) { r.machigai++; } }
      else if (x.code !== 5) { r.sonota.push(x.code + ':' + x.out.slice(0, 80)); break; }
    }
    return r;
  }));
  const steps = D.rd(d + '/root/job-steps.txt'), stack = D.rd(d + '/root/job-stack.json');
  const nokori = n => steps.indexOf('枠 ' + n + ' ') >= 0 || stack.indexOf('枠 ' + n + ' ') >= 0;
  const kieta = res.filter(r => r.tooshita && !nokori(r.no)).map(r => r.no);
  const furui = D.rd(d + '/root/furui-kaki.jsonl').split('\n').filter(Boolean).map(l => JSON.parse(l));
  const kekka = {
    kai: KAI, js: path.basename(JS), ni: NI, ichi: ICHI,
    tooshita: res.filter(r => r.tooshita).length, tooranai: res.filter(r => !r.tooshita).map(r => r.no),
    kieta_kakikomi: kieta.length, kieta: kieta,
    kotowatta: res.reduce((s, r) => s + r.kotowari, 0), tadashii_wo_kotowatta: res.reduce((s, r) => s + r.machigai, 0),
    furui_kaki_kotowatta: furui.filter(x => x.kekka === '断った').length, furui_kaki_tooshita: furui.filter(x => x.kekka === '通した').length,
    frame_in_gyou: D.logN(d), sonota: res.filter(r => r.sonota.length).map(r => r.no + ' ' + r.sonota.join(' / ')),
    hito: res.map(r => r.no + (r.ni ? ' 二' : ' 一') + ' 通=' + r.tooshita + ' 回=' + r.kai + ' 断=' + r.kotowari),
    byou: Math.round((Date.now() - T0) / 100) / 10, okiba: d
  };
  console.log(JSON.stringify(kekka, null, 1));
  if (o.out) { fs.writeFileSync(o.out, JSON.stringify(kekka, null, 1) + '\n'); }
})();
