// keepawake.js -- 受け口が動いている間はスリープさせない（枠 621）。管理者は要らない。
//   Windows：SetThreadExecutionState(ES_CONTINUOUS|ES_SYSTEM_REQUIRED) を子の PowerShell に掛けさせ、標準入力が閉じる（止める・親が落ちる）と ES_CONTINUOUS だけに戻して終わる。
//   Mac：caffeinate -i -w <この受け口の pid>
'use strict';
const cp = require('child_process');
const PS = "$ErrorActionPreference='Stop';Add-Type -Name K -Namespace PG -MemberDefinition '[DllImport(\"kernel32.dll\")] public static extern uint SetThreadExecutionState(uint f);';[void][PG.K]::SetThreadExecutionState(2147483649);[Console]::Out.WriteLine('awake');[void][Console]::In.ReadLine();[void][PG.K]::SetThreadExecutionState(2147483648)";
let child = null;
function start(log) {
  stop();
  try {
    if (process.platform === 'win32') {
      child = cp.spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', PS], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
      child.stdout.once('data', () => log && log('スリープさせない（動いている間だけ）'));
    } else if (process.platform === 'darwin') {
      child = cp.spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore' });
      log && log('スリープさせない（caffeinate・動いている間だけ）');
    } else return false;
    child.on('error', e => { log && log('スリープ止めを起こせない（' + e.message + '）。パソコンの電源の設定を見てください'); child = null; });
    child.unref && child.unref();
    return true;
  } catch (e) { log && log('スリープ止めを起こせない（' + e.message + '）'); return false; }
}
function stop() {
  if (!child) return;
  try { child.stdin && child.stdin.end('\n'); } catch (e) { }   // 戻してから終わる
  const c = child; child = null; setTimeout(() => { try { c.kill(); } catch (e) { } }, 1500).unref();
}
module.exports = { start, stop };
