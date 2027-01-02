// retsu.js - a part of kumo1309.js: run retsuToreru() of a given idle-wake.js by itself (the function text is cut out of the file,
//   nothing else of idle-wake.js runs: no inbox, no send, no gh). The cache file idle-wake-retsu.json in <root> is written 'null'
//   before every call, so every call reads the queue anew. KAKARI_STORE / KAKARI_ME / KAKARI_FREE_MB come from process.env.
//   const R = require('./retsu.js').load(<idle-wake.js>, <dir of kakari.js>);  R.call(<root>, <now>) -> { waku:[...], why }
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
function cut(text, head) {
  const i = text.indexOf(head); if (i < 0) return '';
  const j = text.indexOf('{', i); let d = 0;
  for (let k = j; k < text.length; k++) { const c = text[k]; if (c === '{') d++; else if (c === '}') { d--; if (d === 0) return text.slice(i, k + 1); } }
  return '';
}
function load(iwPath, binDir) {
  const text = fs.readFileSync(iwPath, 'utf8').replace(/^\uFEFF/, '');
  const fn = cut(text, 'function retsuToreru()');
  if (!fn) throw new Error('retsuToreru が見つからない：' + iwPath);
  const sec = (/^const RETSU_SEC = [^;\n]+;/m.exec(text) || ['const RETSU_SEC = 60;'])[0];
  const body = sec + '\n' + fn + '\nreturn retsuToreru();';
  const f = new Function('require', 'fs', 'path', 'os', 'cp', 'ROOT', 'NOW', 'rd', 'log', '__dirname', 'process', body);
  return {
    src: fn,
    call(root, now) {
      const CF = path.join(root, 'idle-wake-retsu.json');
      fs.writeFileSync(CF, 'null');
      const rd = n => { try { return fs.readFileSync(path.join(root, n), 'utf8').replace(/^\uFEFF/, ''); } catch (e) { return ''; } };
      const waku = f(require, fs, path, os, cp, root, Number(now), rd, () => { }, binDir, process);
      let c = null; try { c = JSON.parse(fs.readFileSync(CF, 'utf8')); } catch (e) { c = null; }
      return { waku: (waku || []).map(String), why: (c && c.why) || '' };
    }
  };
}
module.exports = { load };
