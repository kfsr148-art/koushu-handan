// w1290 (paper w1290-shirushi): after every event that leaves this window's job going (resume, resume --swap, park, frame-in,
//   hataraki, step-done, next ... but not card-out), the frames this machine is doing get their mark on the queue: kakari.js shirushi
//   reads job-steps.txt itself (KAKARI_JIBUN_DIR). Cut loose, never waited on. A test root (JS_ROOT) with no KAKARI_STORE never
//   reaches the real queue. JS_NO_SHIRUSHI=1 turns it off.
if (!DRY && (MUT.indexOf(ev) >= 0 || ev === 'next') && ev !== 'card-out' && process.env.JS_NO_SHIRUSHI !== '1' && (!process.env.JS_ROOT || process.env.KAKARI_STORE)) {
  try { const kk = ROOT + '/kakari.js'; if (fs.existsSync(kk)) { cp.spawn(process.execPath, [kk, 'shirushi'], { detached: true, stdio: 'ignore', windowsHide: true, env: Object.assign({}, process.env, { KAKARI_JIBUN_DIR: ROOT }) }).unref(); } } catch (e) { }
}
