// autostart.js -- 「パソコンをつけたら自動で始めるか」を一度だけ訊き、答えを data/autostart.txt に控える（枠 621）。
//   y なら Windows はスタートアップのフォルダへ小さな .cmd、Mac はログイン項目へ。答えは env PHONE_GATE_AUTOSTART=y|n でも渡せる（試し用）。
//   スタートアップの置き場は env PHONE_GATE_STARTUP_DIR で替えられる（試し用）。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), readline = require('readline');
const NAME = 'phone-gate-start';
function startupDir() { return process.env.PHONE_GATE_STARTUP_DIR || (process.env.APPDATA ? path.join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup') : ''); }
function install(here) {
  if (process.platform === 'win32') {
    const d = startupDir(); if (!d) throw new Error('スタートアップの場所が分からない');
    fs.mkdirSync(d, { recursive: true });
    const f = path.join(d, NAME + '.cmd');
    fs.writeFileSync(f, '@echo off\r\nstart "PHONE GATE" /min cmd /c "' + path.join(here, 'start-gate.cmd') + '" --autostart\r\n');
    return f;
  }
  if (process.platform === 'darwin') {
    const sc = path.join(here, 'start-gate.command');
    cp.execFileSync('osascript', ['-e', 'tell application "System Events" to make login item at end with properties {path:"' + sc.replace(/"/g, '\\"') + '", hidden:false}'], { timeout: 20000 });
    return sc;
  }
  throw new Error('この OS では自動の始まりを入れない');
}
function remove() {
  if (process.platform === 'win32') { const f = path.join(startupDir(), NAME + '.cmd'); try { fs.rmSync(f, { force: true }); } catch (e) { } return f; }
  return '';
}
function ask(q) { return new Promise(res => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); let done = false; rl.question(q, a => { done = true; rl.close(); res(a); }); rl.on('close', () => { if (!done) res(null); }); }); }
// 戻り値：'y' / 'n' / ''（訊けなかった＝控えない）
async function once(here, data, log) {
  const f = path.join(data, 'autostart.txt');
  let a = ''; try { a = fs.readFileSync(f, 'utf8').trim(); } catch (e) { }
  if (a === 'y' || a === 'n') return a;
  let ans = String(process.env.PHONE_GATE_AUTOSTART || '').trim().toLowerCase();
  if (!ans) {
    if (!process.stdin.isTTY || process.argv.includes('--autostart')) return '';
    const r = await ask('\nパソコンをつけたら自動でこの受け口を始めますか（y/n）：');
    ans = String(r || '').trim().toLowerCase();
  }
  const yn = /^(y|yes|はい)/.test(ans) ? 'y' : /^(n|no|いいえ)/.test(ans) ? 'n' : '';
  if (!yn) return '';
  fs.writeFileSync(f, yn);
  if (yn === 'y') { try { log('自動の始まりを入れた：' + path.basename(install(here))); } catch (e) { log('自動の始まりを入れられなかった：' + e.message); } }
  else log('自動の始まりは入れない（もう訊かない。入れたくなったら data/autostart.txt を消して起こし直す）');
  return yn;
}
module.exports = { once, install, remove, startupDir };
