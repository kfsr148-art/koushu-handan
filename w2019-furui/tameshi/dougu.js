// 紙 2019 の試しの道具：一時の置き場に写しの ~/.claude（JS_ROOT）と、job-sync の写しと要る部品だけの bin を作る。
//   本物の ~/.claude は部品を読んで写すだけ。書くのは一時の置き場の中だけ（card-gate・ura-pick などの既定の道も env で一時の置き場へ向ける）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const REAL = 'C:/Users/kokoa/.claude';
const BUHIN = ['job-order.js', 'card-gate.js', 'frame-measure.js', 'ura-pick.js', 'kansuji.js', 'shelf-tag.js'];
const HERE = __dirname.replace(/\\/g, '/');

function oki(js, na) {   // js＝試す job-sync の写し（moto か新）
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'furui-' + (na || 'x') + '-')).replace(/\\/g, '/');
  fs.mkdirSync(d + '/bin'); fs.mkdirSync(d + '/root');
  BUHIN.forEach(b => fs.copyFileSync(REAL + '/' + b, d + '/bin/' + b));
  fs.copyFileSync(js, d + '/bin/job-sync.js');
  return d;
}
function env(d, more) {
  const r = d + '/root';
  return Object.assign({}, process.env, {
    JS_ROOT: r, JS_REPO: path.resolve(HERE, '../..').replace(/\\/g, '/'),
    CG_STEPS: r + '/job-steps.txt', CG_NOTE: r + '/work-note.txt', CG_LEDGER: r + '/orders-open.tsv', CO_FILE: r + '/card-outbox.jsonl', CG_OPEN: r + '/yoshi-open.tsv',
    URA_LOG: r + '/ura-log.tsv', FRAME_OWNER_TSV: r + '/frame-owner.tsv', JS_URA: r + '/ura-out.json', JS_URA_ENDED: r + '/ura-ended.json',
    JS_NO_OWNER: '1', JS_NO_SWEEP: '1', JS_NO_LEDGER_SWEEP: '1', JS_NO_CLEARWANT: '1', JS_NO_CLEAR: '1', SHADOW_HOME: r
  }, more || {});
}
function js(d, args, more) {   // 同期で一度呼ぶ（試しの組み立て用）
  const t = Date.now();
  const r = cp.spawnSync(process.execPath, [d + '/bin/job-sync.js'].concat(args), { env: env(d, more), encoding: 'utf8', timeout: 30000, windowsHide: true });
  return { code: r.status, out: String(r.stdout || '') + String(r.stderr || ''), ms: Date.now() - t };
}
function jsA(d, args, more) {   // 非同期で一度呼ぶ（同時の試し用）
  return new Promise(res => {
    const t = Date.now(); let out = '';
    const c = cp.spawn(process.execPath, [d + '/bin/job-sync.js'].concat(args), { env: env(d, more), windowsHide: true });
    c.stdout.on('data', b => { out += b; }); c.stderr.on('data', b => { out += b; });
    c.on('close', code => res({ code: code, out: out, ms: Date.now() - t }));
  });
}
const rd = p => { try { return fs.readFileSync(p, 'utf8'); } catch (e) { return ''; } };
const logN = d => rd(d + '/root/job-sync.log').split('\n').filter(l => /\tframe-in\t/.test(l)).length;
module.exports = { oki, env, js, jsA, rd, logN, HERE };
