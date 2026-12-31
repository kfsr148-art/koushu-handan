// hayaku-ban.js — 速くする番（枠 758・2026-12-15 本人「早くできるように、芋づるで調べて、どんどん実施しろって言ってるじゃん。」）
//   手が空いている時（台帳に受けた枠が無い・窓が手待ち）に、reports/w758.md の表 1（時間を食う所・大きい順）の一番上の未着手を一つ、
//   受信箱（inbox.txt）へ一行だけ入れる。入れた件は hayaku-ban.tsv に控え、同じ件を二度入れない。入れた件が済むまで次は入れない（一度に一件）。
//   起こし方は idle-wake.js と同じ道：受信箱の新しい [ ] 行を rewake.js（窓）と Check-Todo → Wake-Claude（worker-wake.txt が on なら claude -p・--permission-mode auto）が拾う。許しは広げない。
//   入れる条件（全部）：
//     ・窓が待機（watch-state.txt の一行目が done:／idle:）に落ちて 600 秒以上（idle-wake の 120 秒より長く取り、段の起こしを先に通す）・窓が在る（win>=1）
//     ・再起動の帯（05:25〜06:15（枠 892：再起動が 05:30 に移ったので合わせた・前は 02:55〜04:45））でない・使用量の止まり（reboot-hold.js --usage-only が字を返す）でない
//     ・段の台帳 job-steps.txt と預け job-stack.json に、済んでいない段（[ ]・[決]・[雲]・[刻]）が無い
//     ・orders-open.tsv に開いた行（状態が空・「受領」・「未了」で始まる）が無い
//     ・受信箱に未処理（[ ] 行）が無い
//     ・hayaku-ban.tsv に「入れた」のまま済んでいない件が無い
//   「済」の持ち方：hayaku-ban.tsv で持つ（w758.md は git にある報告で、見張りが書くと repo に commit されない差分が残る。報告は出した時の記録のまま据える）。
//   件の鍵：表 1 の「どこ」の頭 40 字（順の番号は表を書き直すと替わるので鍵にしない）。
//   使い方：node hayaku-ban.js            … 条件を見て、揃えば一行入れる（見張りが 1 分おきに切り離して呼ぶ）
//           node hayaku-ban.js --dry      … 入れずに、入れるか・入れないなら訳を出す
//           node hayaku-ban.js done <順>  … 入れた件を済にする（窓が札を出す時に呼ぶ）。<順> の代わりに「どこ」の頭の字でもよい
//           node hayaku-ban.js skip <順> [訳] … 直さない件として控える（次から入れない）
//           node hayaku-ban.js list       … 表 1 の件と控えの状態を並べる
//   作り値（作法14）：HB_ROOT（置き場）・HB_NOW（今の epoch 秒）・HB_TABLE（表のファイル）・HB_NOUSAGE（使用量の問い合わせを飛ばす）
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = process.env.HB_ROOT || 'C:/Users/kokoa/.claude';
const NOW = Number(process.env.HB_NOW) || Math.floor(Date.now() / 1000);
const TABLE = process.env.HB_TABLE || 'C:/Users/kokoa/Desktop/mahjong/koushu-handan/reports/w758.md';
const TSV = path.join(ROOT, 'hayaku-ban.tsv'), LOG = path.join(ROOT, 'hayaku-ban.log');
const IDLE_SEC = 600, TAB = '\t', KEY_LEN = 40;
const z2 = n => String(n).padStart(2, '0');
const stamp = t => { const d = new Date(t * 1000); return d.getFullYear() + '-' + z2(d.getMonth() + 1) + '-' + z2(d.getDate()) + ' ' + z2(d.getHours()) + ':' + z2(d.getMinutes()) + ':' + z2(d.getSeconds()); };
const log = m => { try { fs.appendFileSync(LOG, stamp(NOW) + '  ' + m + '\n'); } catch (e) { } };
const rd = f => { try { return fs.readFileSync(path.isAbsolute(f) ? f : path.join(ROOT, f), 'utf8').replace(/^\uFEFF/, ''); } catch (e) { return ''; } };
const flat = s => String(s || '').split(TAB).join(' ').replace(/[\r\n]+/g, ' ').trim();
if (String(process.env.CLAUDE_CODE_ENTRYPOINT || '').startsWith('sdk-')) { process.exit(0); }   // claude -p の中からは入れない

// 表 1 を読む：「## 表 1」から次の「## 」までの「| 順 | どこ | …」の行
function readTable() {
  const out = []; let inT = false;
  for (const l of rd(TABLE).split(/\r?\n/)) {
    if (/^##[ ]/.test(l)) { inT = /^##[ ]+表[ ]*1/.test(l); continue; }
    if (!inT) { continue; }
    const m = /^\|[ ]*([0-9]+)[ ]*\|([^|]*)\|/.exec(l);
    if (!m) { continue; }
    const where = flat(m[2]);
    out.push({ jun: Number(m[1]), where: where, key: where.slice(0, KEY_LEN) });
  }
  return out;
}
// 控え：刻 / 順 / 鍵 / 状態（入れた・済・直さない）/ 訳
function readTsv() {
  return rd(TSV).split(/\r?\n/).filter(l => l && !l.startsWith('刻' + TAB)).map(l => { const c = l.split(TAB); return { at: c[0], jun: c[1], key: c[2] || '', state: c[3] || '', why: c[4] || '' }; });
}
function writeTsvRow(r) {
  const head = fs.existsSync(TSV) ? '' : ['刻', '順', '鍵', '状態', '訳'].join(TAB) + '\n';
  fs.appendFileSync(TSV, head + [r.at, r.jun, flat(r.key), r.state, flat(r.why)].join(TAB) + '\n');
}
// 鍵ごとの今の状態（後の行が勝つ）
function stateByKey() { const m = new Map(); readTsv().forEach(r => m.set(r.key, r)); return m; }

const PENDING = /^\[( |決|雲|刻|下)\]/;   // 枠 1002：[下]＝下請けが作っている段も残り
function pendingSteps(text) { return String(text || '').split(/\r?\n/).filter(l => PENDING.test(l.trim())).length; }
function whyNot() {
  // 一、窓が待機に落ちて IDLE_SEC 以上
  const ws = rd('watch-state.txt');
  const first = (ws.split(/\r?\n/)[0] || '').trim();
  const m = /^(done|idle):(.*)$/.exec(first);
  if (!m) { return '窓が待機でない（' + (first.split(':')[0] || '無い') + '）'; }
  const t = Date.parse(m[2].trim().replace(' ', 'T')); if (!t) { return '待機の刻が読めない'; }
  const idle = NOW - Math.floor(t / 1000);
  if (idle < IDLE_SEC) { return '待機に落ちて ' + idle + ' 秒（' + IDLE_SEC + ' 秒に満たない）'; }
  const win = /^win=([0-9]+)/m.exec(ws); if (win && Number(win[1]) < 1) { return '窓が無い'; }
  // 二、帯・使用量
  const d = new Date(NOW * 1000), hm = d.getHours() * 60 + d.getMinutes();
  void hm;   // 紙 1983：朝の再起動は無い（枠 1227）ので刻の帯を外した
  if (!process.env.HB_NOUSAGE) {
    try { const uh = String(cp.spawnSync(process.execPath, [path.join(ROOT, 'reboot-hold.js'), '--usage-only'], { env: Object.assign({}, process.env, { RH_ROOT: ROOT }), timeout: 8000, windowsHide: true, encoding: 'utf8' }).stdout || '').trim(); if (uh) { return '使用量の止まり（' + uh.slice(0, 30) + '）'; } } catch (e) { }
  }
  // 三、段の台帳と預け
  const ps = pendingSteps(rd('job-steps.txt')); if (ps > 0) { return '段の台帳に済んでいない段 ' + ps; }
  let st = []; try { st = JSON.parse(rd('job-stack.json') || '[]'); } catch (e) { return '預け（job-stack.json）が読めない・安全側で入れない'; }
  const sp = (Array.isArray(st) ? st : []).reduce((a, j) => a + pendingSteps(j && j.steps), 0); if (sp > 0) { return '預けた仕事に済んでいない段 ' + sp; }
  // 四、受けた枠の台帳
  const open = rd('orders-open.tsv').split(/\r?\n/).slice(1).filter(l => l.trim()).filter(l => { const s = (l.split(TAB)[3] || '').trim(); return s === '' || s === '受領' || s.startsWith('未了'); }).length;
  if (open > 0) { return '受けた枠の台帳に開いた行 ' + open; }
  // 五、受信箱
  const ib = rd('inbox.txt').split(/\r?\n/).filter(l => l.trimStart().startsWith('[ ]')).length; if (ib > 0) { return '受信箱に未処理 ' + ib; }
  // 六、入れた件が済んでいない
  for (const r of stateByKey().values()) { if (r.state === '入れた') { return '前に入れた件（順 ' + r.jun + '）が済んでいない'; } }
  return '';
}
function pickNext() { const s = stateByKey(); return readTable().find(r => !s.has(r.key)) || null; }

function main(dry) {
  const why = whyNot();
  if (why) { if (dry) { console.log('入れない：' + why); } return; }
  const r = pickNext();
  if (!r) { if (dry) { console.log('入れない：表 1 に未着手が無い'); } else { log('表 1 に未着手が無い'); } return; }
  const line = '[ ] ' + stamp(NOW) + '  速くする番：reports/w758.md の表 1 の順 ' + r.jun + '「' + r.where.slice(0, KEY_LEN) + '」を一つ取り、/imozuru で元を確かめ案を比べて直し、前後の分を札に（済んだら node ~/.claude/hayaku-ban.js done ' + r.jun + '・直さないなら skip ' + r.jun + ' 訳。見張りが入れた・枠 758）';
  if (dry) { console.log('入れる：' + line); return; }
  fs.appendFileSync(path.join(ROOT, 'inbox.txt'), line + '\n');
  writeTsvRow({ at: stamp(NOW), jun: r.jun, key: r.key, state: '入れた', why: '' });
  log('入れた：順 ' + r.jun + '「' + r.key + '」');
}
function mark(arg, state, why) {
  const rows = readTable(); const a = String(arg || '').trim();
  if (!a) { console.error('順か「どこ」の頭の字を渡して'); process.exit(2); }
  const r = /^[0-9]+$/.test(a) ? rows.find(x => String(x.jun) === a) : rows.find(x => x.key.startsWith(a) || x.where.startsWith(a));
  if (!r) { console.error('表 1 に当たらない：' + a); process.exit(3); }
  writeTsvRow({ at: stamp(NOW), jun: r.jun, key: r.key, state: state, why: why || '' });
  log(state + '：順 ' + r.jun + '「' + r.key + '」' + (why ? '（' + why + '）' : ''));
  console.log(state + '：順 ' + r.jun + '「' + r.key + '」');
}
const cmd = process.argv[2] || '';
try {
  if (cmd === 'done') { mark(process.argv[3], '済'); }
  else if (cmd === 'skip') { mark(process.argv[3], '直さない', process.argv.slice(4).join(' ')); }
  else if (cmd === 'list') { const s = stateByKey(); readTable().forEach(r => console.log(r.jun + TAB + (s.has(r.key) ? s.get(r.key).state : '未着手') + TAB + r.key)); }
  else { main(cmd === '--dry'); }
} catch (e) { log('例外：' + e.message); if (cmd) { console.error(e.message); process.exit(1); } }
