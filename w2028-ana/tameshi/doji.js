#!/usr/bin/env node
'use strict';
// doji.js — 紙 2028「同」：12 人同時。写しの家の直した見張り（tome-issho.js）を、settings.json の Stop の包みと同じ字（node -e …・中の秒 14000）で
//   12 本同時に起こし、止めるはずの 6 つの場合（rei.js が作った記録）を 2 本ずつ当てる。止めずに通した数（素通り）・止めの記録の行・秒を数える。
//   使い方：node doji.js <直した家> <rei.js の出す所> <出す所> <回の名>
//   本物の ~/.claude には触らない（記録・見張りの数・止めの記録は全部 <出す所>/<回の名> の中）。
const fs = require('fs'), path = require('path'), cp = require('child_process');
const [ie, reiDir, dasu, kai] = process.argv.slice(2);
const D = path.join(dasu, kai);
fs.mkdirSync(D, { recursive: true });
// settings.json の Stop の一つ目と同じ包み（字はそのまま）
const WRAP = "const cp=require('child_process'),fs=require('fs'),f=process.argv[1];let i='';try{i=fs.readFileSync(0)}catch(e){}let r={};try{r=cp.spawnSync(process.execPath,[f],{input:i,timeout:14000,windowsHide:true,maxBuffer:1048576})}catch(e){}if(r.status===0&&r.stdout&&r.stdout.length)process.stdout.write(r.stdout);process.exit(0);";
const BA = [['277-furui', '#151-completion\tfurui-kakunin'], ['277-sed', '#151-completion\tfurui-kakunin'], ['291-zenbu', '#151-completion\tkanryou'], ['291-shimasu', '#172-shimasu\tdougu-nashi-shimasu'], ['291-mite', '#172-shimasu\tdougu-nashi-shimasu'], ['mae-kensa-nashi', '#151-completion\tkanryou']];
const LOG = path.join(D, 'tome.log');
const env = Object.assign({}, process.env, {
  TOME_LOG: LOG, W1809_KIROKU_DIR: path.join(D, 'k1809'), W1806_KAISUU_DIR: path.join(D, 'k1806'), W1829_KIROKU_DIR: path.join(D, 'k1829'),
  ITSUTSU_FAKE_PUT: path.join(D, 'put'), ITSUTSU_ROOT: path.join(ie, '.claude'), USERPROFILE: ie, HOME: ie
});
const jobs = [];
for (let k = 0; k < 12; k++) {
  const [ba, na] = BA[k % BA.length];
  const f = path.join(D, `${ba}-${k}.jsonl`);
  fs.copyFileSync(path.join(reiDir, ba + '.jsonl'), f);
  jobs.push({ k, ba, na, input: JSON.stringify({ session_id: `w2028-doji-${kai}-${k}`, transcript_path: f, stop_hook_active: false, hook_event_name: 'Stop' }) });
}
const t0 = Date.now();
let left = jobs.length;
for (const j of jobs) {
  const c = cp.spawn('node', ['-e', WRAP, path.join(ie, '.claude', 'hooks-w1811', 'tome-issho.js')], { env, windowsHide: true });
  let out = '';
  c.stdout.on('data', d => out += d);
  c.on('close', code => {
    j.ms = Date.now() - t0; j.code = code;
    try { j.tome = JSON.parse(out.trim().split('\n').pop()).decision === 'block'; } catch (e) { j.tome = false; }
    if (--left === 0) owari();
  });
  c.stdin.end(j.input);
}
function owari() {
  const L = fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8').split('\n').filter(Boolean) : [];
  const kowa = L.filter(l => l.split('\t').length !== 3).length;
  const mitome = {};
  for (const l of L) { const k = l.split('\t').slice(1).join('\t'); mitome[k] = (mitome[k] || 0) + 1; }
  const mae = {}; for (const j of jobs) mae[j.na] = (mae[j.na] || 0) + 1;
  const awanai = Object.keys(Object.assign({}, mae, mitome)).filter(k => (mae[k] || 0) !== (mitome[k] || 0));
  const sudoori = jobs.filter(j => !j.tome).length;
  const ms = jobs.map(j => j.ms);
  const g = sudoori === 0 && L.length === 12 && kowa === 0 && awanai.length === 0 && jobs.every(j => j.code === 0);
  console.log([kai, '本数 12', '止めた ' + jobs.filter(j => j.tome).length, '素通り ' + sudoori, '止めの記録の行 ' + L.length, '壊れた行 ' + kowa, '名と訳の合わない ' + awanai.length,
    '一番遅い ' + Math.max(...ms) + 'ms', '真ん中 ' + ms.sort((a, b) => a - b)[6] + 'ms', g ? '合格' : '不合格'].join('\t'));
}
