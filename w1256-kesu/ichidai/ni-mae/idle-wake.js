// idle-wake.js — 窓が待機に落ちて2分たち、段の台帳に手の付いていない段（[ ]）が残っていれば、見張りが受信箱へ一行入れて窓を起こす（2026-11-23・枠 二百十八・本人の決め）。
//   起こす役をセンコ（通話の間しか見られない）にも窓自身にも頼らず、VAIO の毎分の見張り（inbox-watch.ps1 の Run-IdleWake が1分おきに起こす）に置く。
//   起こし方：受信箱（inbox.txt）へ『[ ] 刻  未着手の段：〈名〉。下請けで並べて始めよ…』を足す。眠った窓は rewake.js（Stop の asyncRewake）が新しい未処理の行を見て起きる（鈴と同じ道）。
//   起こす条件（全部）：
//     ・窓が待機（watch-state.txt の鍵が done:／idle:）に落ちて 120秒以上たつ
//     ・段の台帳に未着手の段（[ ]）がある（job-sync.js count の steps＝待ちより後ろの物も数える）。残りが待ち（[雲]・[決]）だけの時は起こさない（雲の走りの終わりは kumo-wait.ps1 が起こす）
//     ・使用量の止まり・再起動の帯（05:25〜06:15（枠 892：再起動が 05:30 に移ったので合わせた・前は 02:55〜04:45））ではない
//     ・前の起こしから 5分以上あいた
//   同じ段（先頭の未着手の段の字）で起こすのは3回まで。越えたら起こさず、『🪟 起こしても進まない：〈段〉』の札を一枚（ntfy-say.ps1）。段の字が替われば数え直す。
//   記録：idle-wake-state.json（段・回数・起こした刻の一覧・札を出したか）／idle-wake.log。札には起こしの刻を書く。
//   下請けが走っている間は起こさず数えない（枠 三百九十七）。直近5本の中央値の2倍を超えた下請けは『🪟 手伝いの仕事がいつもより長くかかっています』の札を一度だけ（済みの印は idle-wake-sub.json・仕事名の控えは idle-wake-subname.json）。
//   作り値（作法14）：IW_ROOT（置き場）・IW_NOW（今の epoch 秒）・IW_JS（job-sync.js の道）・IW_NOSEND（札を送らず記録だけ）・IW_NOUSAGE（使用量の問い合わせを飛ばす）
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os'), crypto = require('crypto');
const ROOT = process.env.IW_ROOT || 'C:/Users/kokoa/.claude';
const NOW = Number(process.env.IW_NOW) || Math.floor(Date.now() / 1000);
const ST = path.join(ROOT, 'idle-wake-state.json'), LOG = path.join(ROOT, 'idle-wake.log');
const MAX_WAKES = 3, IDLE_SEC = 120, GAP_SEC = 300;
const z2 = n => String(n).padStart(2, '0');
const stamp = t => { const d = new Date(t * 1000); return d.getFullYear() + '-' + z2(d.getMonth() + 1) + '-' + z2(d.getDate()) + ' ' + z2(d.getHours()) + ':' + z2(d.getMinutes()) + ':' + z2(d.getSeconds()); };
const log = m => { try { fs.appendFileSync(LOG, stamp(NOW) + '  ' + m + '\n'); } catch (e) { } };
const rd = f => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^\uFEFF/, ''); } catch (e) { return ''; } };
if (String(process.env.CLAUDE_CODE_ENTRYPOINT || '').startsWith('sdk-')) { process.exit(0); }
// 札を一枚（起こしても進まない・下請けが長い、で同じ送り手）
function say(title, body) {
  if (process.env.IW_NOSEND) { return; }
  const bf = path.join(os.tmpdir(), 'koushu-iw-' + Date.now() + '.txt'); fs.writeFileSync(bf, body);
  if (process.env.IW_SAY) { cp.spawnSync(process.execPath, [process.env.IW_SAY, title, bf], { timeout: 60000, windowsHide: true }); }   // 作り値の偽の送り手
  else { cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, 'ntfy-say.ps1'), '-Title', title, '-BodyFile', bf], { timeout: 60000, windowsHide: true }); }
  try { fs.unlinkSync(bf); } catch (e) { }
}
// 2026-11-27 橋の枠 三百九十七：下請け（裏で手伝い）の様子。元は state.json の ura.sub と同じ subagents.jsonl（ura-sub.js が SubagentStart／Stop で足す）と ura-ended.json（ura.js が拾った、Stop の来ない終わり）。
//   ＊busy.txt の bg（help-count.js）は使わない：下請け自身の道具の合図で ev が PostToolUse になると 0 と数え、最後の Stop から30分でも「不明」になるため。
//   ＊終わりが来ない行で起こしが止まり続けないよう、下請けの記録（tp）が30分動いていない物（記録が無い時は始まりから30分＝ura.js の打ち切りと同じ）と、始まりから3時間を超えた物は「走っていない」とする。
//   戻り値：live＝走っている下請け／lastEnd＝一番新しい返りの刻／durs＝返った分の長さ（秒・古い順）
const SUB_QUIET = 1800, SUB_HARD = 3 * 3600, SUB_NEED = 5;
function subState() {
  const by = new Map(), durs = []; let lastEnd = 0;
  rd('subagents.jsonl').split('\n').forEach(l => {
    let r; try { r = JSON.parse(l); } catch (e) { return; }
    if (!r || !r.id) { return; }
    const at = Number(r.at) || 0;
    if (r.ev === 'start') { by.set(r.id, { id: r.id, start: at, end: 0, desc: r.desc || r.ask || r.type || '', tp: r.tp || '' }); }
    else if (r.ev === 'stop') { const o = by.get(r.id); if (o && !o.end) { o.end = at; durs.push(at - o.start); if (at <= NOW) { lastEnd = Math.max(lastEnd, at); } } }   // Start の無い Stop（内部の呼び）は数えない
  });
  let ended = {}; try { ended = JSON.parse(rd('ura-ended.json') || '{}') || {}; } catch (e) { ended = {}; }
  const live = [];
  for (const o of by.values()) {
    if (o.end) { continue; }
    const e = ended[o.id]; if (e && Number(e.at) >= o.start) { if (Number(e.at) <= NOW) { lastEnd = Math.max(lastEnd, Number(e.at)); } continue; }
    if (NOW - o.start > SUB_HARD) { continue; }
    let mt = 0; try { if (o.tp) { mt = Math.floor(fs.statSync(o.tp).mtimeMs / 1000); } } catch (e2) { mt = 0; }
    if (NOW - Math.max(mt, o.start) > SUB_QUIET) { continue; }
    live.push(o);
  }
  return { live: live, lastEnd: lastEnd, durs: durs };
}
// 2026-11-27 橋の枠 三百九十八・三百九十九：札には下請けの英語の名を出さず、日本語の仕事名を出す。元は段の台帳（job-steps.txt）の『仕事:』の行。
//   下請けが走り始めてすぐ（SUB_NAME_SEC 以内）に初めて見た時の名を idle-wake-subname.json に控える（毎分見るので、窓がその下請けを出した時の仕事の名になる）。
//   控えが無い時は、今の台帳の『枠:』の刻が下請けの始まりより前の時だけ今の名を使う。どちらも無理なら名を推し量らず「名前の控えが無い仕事」。
//   限り：下請け一本ごとの中身の名ではない。一つの仕事名の下で別の枠の下請けを並べて出した時は、台帳の名になる。
const SUB_NAME_SEC = 180, NO_NAME = '名前の控えが無い仕事';
function jobNow() {
  const t = rd('job-steps.txt');
  const n = /^仕事:[ ]*(.+)$/m.exec(t), w = /^枠:[ ]*([0-9]{4}-[0-9]{2}-[0-9]{2}) ([0-9]{2}:[0-9]{2}:[0-9]{2})/m.exec(t);
  const name = n ? n[1].replace(/^(（橋）)+/, '').replace(/^(橋の)?枠[ ]*[0-9〇一二三四五六七八九十百千・]+[ ]*[：:][ ]*/, '').trim() : '';
  const at = w ? Math.floor(Date.parse(w[1] + 'T' + w[2]) / 1000) || 0 : 0;
  return { name: Array.from(name).slice(0, 60).join(''), at: at };
}
function subNames() { try { return JSON.parse(rd('idle-wake-subname.json') || '{}') || {}; } catch (e) { return {}; } }
function noteSubNames() {
  const fresh = subState().live.filter(o => NOW - o.start >= 0 && NOW - o.start <= SUB_NAME_SEC);
  if (!fresh.length) { return; }
  const names = subNames(), j = jobNow(); let ch = false;
  if (!j.name) { return; }
  fresh.forEach(o => { if (!names[o.id]) { names[o.id] = j.name; ch = true; } });
  if (!ch) { return; }
  const keys = Object.keys(names); if (keys.length > 100) { keys.slice(0, keys.length - 100).forEach(k => { delete names[k]; }); }
  fs.writeFileSync(path.join(ROOT, 'idle-wake-subname.json'), JSON.stringify(names));
}
function subJobName(o) {
  const kept = subNames()[o.id]; if (kept) { return String(kept); }
  const j = jobNow(); return (j.name && j.at && j.at <= o.start) ? j.name : NO_NAME;
}
// 札の字（枠 398・399）：返事パネルの赤い帯（『止まっとるかも：名（最後 HH:MM・N分前） ／ …』）と同じ並べ方＝『見出し：名（刻・分）』を一行にして、要る事を『 ／ 』で続ける。
//   題の頭の 🪟 は残す（card-gate.js は段が残る間 🪟 などのほかの札を出さないので、外すと下請けが走っている間の札が捨てられる）。
const LONG_TITLE = '🪟 手伝いの仕事がいつもより長くかかっています';
function longSubBody(name, start, ranMin, usualMin) {
  return '長くかかっています：' + name + '（始まり ' + stamp(start).slice(11, 16) + '・' + ranMin + '分・いつもは' + usualMin + '分） ／ 止まってはいません ／ 今は何もしなくて大丈夫です';
}
// 下請けが直近5本の中央値の2倍を超えたら『下請けが長い』の札（紙 2054：一度だけの縛りは外した。返った分が5本に満たない間は出さない）
function longSubCard(ss) {
  if (!ss.live.length || ss.durs.length < SUB_NEED) { return; }
  const med = ss.durs.slice(-SUB_NEED).sort((a, b) => a - b)[Math.floor(SUB_NEED / 2)];
  if (!(med > 0)) { return; }
  const SF = path.join(ROOT, 'idle-wake-sub.json');
  let done = {}; try { done = JSON.parse(rd('idle-wake-sub.json') || '{}') || {}; } catch (e) { done = {}; }
  for (const o of ss.live) {
    const ran = NOW - o.start;
    if (ran <= med * 2) { continue; }   // 紙 2054：一つの下請けにつき一度だけ、の縛りを外した
    done[o.id] = NOW;
    const keys = Object.keys(done); if (keys.length > 100) { keys.slice(0, keys.length - 100).forEach(k => { delete done[k]; }); }
    fs.writeFileSync(SF, JSON.stringify(done));   // 書けなければ例外で抜ける（毎分鳴らさない）
    const name = String(o.desc || o.id).slice(0, 40);   // 記録（idle-wake.log）用。札には出さない
    log('下請けが長い：札を一枚（' + name + '・' + Math.round(ran / 60) + '分・直近' + SUB_NEED + '本の中央値 ' + Math.round(med / 60) + '分の2倍超え）');
    // 枠 558 二：止まりではないので鳴らさない。パネルの行はそのまま・朝のまとめに数えるよう notice-quiet.tsv へ一行
    try { const T = String.fromCharCode(9), N = String.fromCharCode(10), t = new Date(), pad = n => String(n).padStart(2, '0'); const hm = t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()) + ' ' + pad(t.getHours()) + ':' + pad(t.getMinutes()) + ':' + pad(t.getSeconds()); const body = String(longSubBody(subJobName(o), o.start, Math.round(ran / 60), Math.round(med / 60))).split(T).join(' ').split(N).join(' ').split(String.fromCharCode(13)).join(''); fs.appendFileSync(path.join(os.homedir(), '.claude', 'notice-quiet.tsv'), [hm, 'idle-wake', LONG_TITLE, body].join(T) + N); } catch (e) {}
  }
}
// 2026-12-07 橋の枠 514（棚 44）：使用量の止まり（StopFailure・5時間枠 95%以上／週枠 100%）で窓が止まった時、リセットの刻を控え（idle-wake-reset.json）、
//   刻を30秒過ぎたら受信箱へ一行・idle-wake.log へ一行・窓へ ASCII の一言（next）を送って起こす（11-27 00:22〜05:00、リセット後も合図が StopFailure のまま残り、誰も起こさなかった）。
//   刻の元：usage.json の 95% 以上（週は 100%・枠 935）でリセット前の枠のうち一番早い resets_at／無ければ state.json の rl（sr＝5時間枠・wr＝週枠）の先に来る方。窓が自分で控える時は node idle-wake.js --reset-wait [epoch]。
//   起こさない：窓が作業中（合図が作業の三つで3分以内）・再起動の帯（05:25〜06:15（枠 892：再起動が 05:30 に移ったので合わせた・前は 02:55〜04:45）。帯が明けてから起こす）。刻から6時間を過ぎた控えは捨てる。reboot-hold.js は控えの刻を過ぎた StopFailure を止まりと数えない。
const RST = path.join(ROOT, 'idle-wake-reset.json');
function resetEpoch() {
  try { const u = JSON.parse(rd('usage.json') || '{}').rate_limits || {}; const c = ['five_hour', 'seven_day'].map(k => Object.assign({ lim: k === 'seven_day' ? 100 : 95 }, u[k])).filter(r => Number(r.used_percentage) >= r.lim /* 枠 935：週は 100% の時だけ（95% では止まらない） */ && Number(r.resets_at) > NOW).map(r => Number(r.resets_at)); if (c.length) { return Math.min.apply(null, c); } } catch (e) { }
  try { const s = JSON.parse(rd('state.json') || '{}').rl || {}; const c = [Number(s.sr), Number(s.wr)].filter(t => t > NOW); if (c.length) { return Math.min.apply(null, c); } } catch (e) { }
  return 0;
}
function armReset(why, at) {
  const rl = Number(at) || resetEpoch(); if (!rl) { log('リセット待ち：刻が分からないので控えない（' + String(why).slice(0, 40) + '）'); return; }
  let o = null; try { o = JSON.parse(rd('idle-wake-reset.json') || 'null'); } catch (e) { o = null; }
  if (o && Number(o.rl) === rl) { return; }
  fs.writeFileSync(RST, JSON.stringify({ rl: rl, at: NOW, why: String(why).slice(0, 80) }));
  log('リセット待ちを控えた：' + stamp(rl).slice(5, 16) + ' に起こす（' + String(why).slice(0, 60) + '）');
}
function wakeAtReset() {
  let o = null; try { o = JSON.parse(rd('idle-wake-reset.json') || 'null'); } catch (e) { o = null; }
  if (!o || !Number(o.rl)) { return; }
  const rl = Number(o.rl);
  if (NOW < rl + 30) { return; }
  if (NOW - rl > 6 * 3600) { try { fs.unlinkSync(RST); } catch (e) { } log('リセット待ちの控えが古い（' + stamp(rl).slice(5, 16) + '）ので捨てた'); return; }
  const d = new Date(NOW * 1000), hm = d.getHours() * 60 + d.getMinutes();
  void hm;   // 紙 1983：朝の再起動は無い（枠 1227）ので刻の帯を外した
  let b = {}; try { b = JSON.parse(rd('busy.txt') || '{}'); } catch (e) { b = {}; }
  if (['UserPromptSubmit', 'PreToolUse', 'PostToolUse'].indexOf(String(b.ev || '')) >= 0 && NOW - (Number(b.evAt) || 0) <= 180) { try { fs.unlinkSync(RST); } catch (e) { } log('リセットの刻を過ぎた時、窓はもう動いていた（控えを畳む）'); return; }
  try { fs.unlinkSync(RST); } catch (e) { }
  try { fs.writeFileSync(path.join(ROOT, 'idle-wake-reset-done.json'), JSON.stringify({ rl: rl, woke: NOW })); } catch (e) { }   // reboot-hold.js：この刻より前の StopFailure は止まりと数えない
  const line = '[ ] ' + stamp(NOW) + '  リセットの刻（' + stamp(rl).slice(11, 16) + '）を過ぎた：使用量の待ちで止まる前の続きを始めよ（受信箱の未処理と段の台帳を読んで続ける。見張りの起こし・棚44）';
  try { fs.appendFileSync(path.join(ROOT, 'inbox.txt'), line + '\n'); } catch (e) { log('受信箱へ書けない：' + e.message); }
  let sent = '送らない（作り値）';
  if (!process.env.IW_NOSEND) {
    try {
      const io = String(cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, 'input-stall.ps1'), '-Mode', 'read'], { timeout: 30000, windowsHide: true, encoding: 'utf8' }).stdout || '').trim();
      if (/^input-b64=[A-Za-z0-9+/=]+/.test(io)) { sent = '入力欄に残った字をそのまま送った（枠 531）：' + String(cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, 'input-stall.ps1'), '-Mode', 'enter'], { timeout: 30000, windowsHide: true, encoding: 'utf8' }).stdout || '').trim().slice(0, 30); }   // 枠 531：手を引かない
      else { sent = String(cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, 'send-text.ps1'), '-Text', 'next'], { timeout: 30000, windowsHide: true, encoding: 'utf8' }).stdout || '').trim().slice(0, 40) || '送った'; }
    } catch (e) { sent = '例外：' + e.message; }
  }
  log('リセットの刻に起こした（刻 ' + stamp(rl).slice(5, 16) + '・' + Math.round((NOW - rl) / 60) + '分後・next：' + sent + '）');
}
if (process.argv[2] === '--reset-wait') { armReset('窓が控えた', Number(process.argv[3]) || 0); process.exit(0); }
function main() {
  try { wakeAtReset(); } catch (e) { log('リセットの起こしの例外：' + e.message); }
  try {   // 枠 514：窓の状態（待機か）に関わらず、使用量の止まりならリセットの刻を控える
    if (!process.env.IW_NOUSAGE && !fs.existsSync(RST)) { const uh0 = String(cp.spawnSync(process.execPath, [path.join(ROOT, 'reboot-hold.js'), '--usage-only'], { env: Object.assign({}, process.env, { RH_ROOT: ROOT }), timeout: 8000, windowsHide: true, encoding: 'utf8' }).stdout || '').trim(); if (uh0) { armReset(uh0); } }
  } catch (e) { log('リセット待ちの控えの例外：' + e.message); }
  // 一、窓が待機に落ちて2分以上か
  const first = (rd('watch-state.txt').split(/\r?\n/)[0] || '').trim();
  const m = /^(done|idle):(.*)$/.exec(first);
  if (!m) { return; }   // 作業中・待ち（run:／wait:）などは何もしない
  const t = Date.parse(m[2].trim().replace(' ', 'T')); if (!t) { return; }
  const idleSec = NOW - Math.floor(t / 1000);
  if (idleSec < IDLE_SEC) { return; }
  const win = /^win=([0-9]+)/m.exec(rd('watch-state.txt')); if (win && Number(win[1]) < 1) { return; }   // 窓が無い時は起こしようがない
  // 二、止めてよい帯・使用量の止まり
  const d = new Date(NOW * 1000), hm = d.getHours() * 60 + d.getMinutes();
  void hm;   // 紙 1983：朝の再起動は無い（枠 1227）ので刻の帯を外した
  if (!process.env.IW_NOUSAGE) {
    try { const uh = String(cp.spawnSync(process.execPath, [path.join(ROOT, 'reboot-hold.js'), '--usage-only'], { env: Object.assign({}, process.env, { RH_ROOT: ROOT }), timeout: 8000, windowsHide: true, encoding: 'utf8' }).stdout || '').trim(); if (uh) { armReset(uh); return; } } catch (e) { }
  }
  // 二の三、下請けが走っている間は起こさない・数えない（2026-11-27・橋の枠 三百九十七）。走る前の起こしの回数は畳み、返った後に同じ段のまま進まない分だけを数える。
  //   枠 1001：走っている間でも手が足りない（本数が直前の高い所より落ちた）時の一言は、main() の前の shortNudge() が受け持つ。
  {
    const ss = subState();
    if (ss.live.length) {
      let s0 = null; try { s0 = JSON.parse(rd('idle-wake-state.json') || 'null'); } catch (e) { s0 = null; }
      if (s0 && !s0.carded && Array.isArray(s0.wakes) && s0.wakes.length) { log('下請けが走り始めたので、起こしの数え（' + s0.wakes.length + '回）を畳む：' + String(s0.step || '').slice(0, 50)); s0.wakes = []; fs.writeFileSync(ST, JSON.stringify(s0)); }
      log('下請けが走っている間は起こさない（' + ss.live.length + '本・' + ss.live.map(o => String(o.desc || o.id).slice(0, 24) + ' ' + Math.round((NOW - o.start) / 60) + '分').join('、') + '）');
      longSubCard(ss);
      return;
    }
    if (ss.lastEnd && NOW - ss.lastEnd < IDLE_SEC) { return; }   // 返ったばかり：待機の2分は返りの刻からも数える（窓が返りを受け取る間）
  }
  // 二の二、雲待ちの間は起こさない（2026-11-26・枠 三百三十：雲の結果を待つ間に、待ちより後ろの未着手の段で起こしてしまう見間違いが三度出た＝三百十・三百二十三・「公開を確かめて札」）
  //   雲待ちの台帳（kumo-wait.txt・kumo-set.ps1 が書く：state／eta／runid）が waiting の間は、見込みの刻（＋10分）までは起こさない。
  //   刻を過ぎたら、起こす前に雲の走り（runid）の状態を見る：走っている（queued／in_progress）なら待ち続ける／終わっていれば起こすのは kumo-wait.ps1 の役なのでここでは起こさない／落ちた・取り消し・状態が取れないなら今までどおり起こす（落ちていれば札も出る）。
  {
    const kw = {}; rd('kumo-wait.txt').split(String.fromCharCode(10)).forEach(l => { const q = /^([a-z]+)=(.*)$/.exec(l.trim()); if (q) { kw[q[1]] = q[2]; } });
    if (kw.state === 'resumed') { return; }   // 起こされて続きをやっている最中（終わりの札で畳まれる）
    if (kw.state === 'waiting') {
      const eta = Number(kw.eta) || 0;
      if (!eta || NOW <= eta + 600) { log('雲待ちの間は起こさない（' + (kw.mark || '') + '・見込み ' + (eta ? stamp(eta) : '不明') + '）'); return; }
      let st = '';
      if (kw.runid && /^[0-9]+$/.test(kw.runid) && !process.env.IW_NOGH) {
        try { const r = cp.spawnSync('gh', ['run', 'view', kw.runid, '--repo', 'kfsr148-art/koushu-handan', '--json', 'status,conclusion'], { timeout: 20000, windowsHide: true, encoding: 'utf8' }); const o = JSON.parse(String(r.stdout || '{}')); st = String(o.status || ''); if (st === 'completed' && o.conclusion && o.conclusion !== 'success') { st = 'failed'; } } catch (e) { st = ''; }
      }
      if (st === 'queued' || st === 'in_progress' || st === 'waiting' || st === 'pending') { log('雲の走りがまだ走っている（' + kw.runid + '・' + st + '）：待ち続ける'); return; }
      if (st === 'completed') { log('雲の走りは終わっている（' + kw.runid + '）：起こすのは kumo-wait の役'); return; }
      log('雲の走りが落ちた・状態が取れない（' + kw.runid + '・' + (st || '不明') + '）：起こす');
    }
  }
  // 三、未着手の段
  let jc = null;
  try {
    const env = Object.assign({}, process.env, { JS_ROOT: ROOT });
    const r = cp.spawnSync(process.execPath, [process.env.IW_JS || path.join(ROOT, 'job-sync.js'), 'count'], { env: env, timeout: 8000, windowsHide: true, encoding: 'utf8' });
    jc = JSON.parse(String(r.stdout || '').trim());
  } catch (e) { log('count が読めない：' + e.message); return; }
  const next = (jc && Array.isArray(jc.steps) && jc.steps[0]) || '';
  let stt = {}; try { stt = JSON.parse(rd('idle-wake-state.json') || '{}'); } catch (e) { stt = {}; }
  if (!next) { if (stt.step) { try { fs.unlinkSync(ST); } catch (e) { } } return; }   // 未着手が無ければ数えを畳む
  const key = crypto.createHash('sha1').update(next).digest('hex').slice(0, 12);
  if (stt.key !== key) { stt = { key: key, step: next, wakes: [], carded: false }; }
  // 四、起こしてよいか（間隔・回数）
  const last = stt.wakes.length ? Number(stt.wakes[stt.wakes.length - 1]) : 0;
  if (stt.wakes.length >= MAX_WAKES) {
    if (!stt.carded) {
      stt.carded = true; fs.writeFileSync(ST, JSON.stringify(stt));
      // 2026-11-27 橋の枠 三百七十八：札の前に、手元の重い走り（この仕事のヘッドレス等）を止めて雲の走りに起こし直す。結果は同じ一枚の札に載せる（鳴るのは一回）。
      let heavy = '';
      try { heavy = require('./stall-heavy.js').handle(log); } catch (e) { log('手元の重い走りの手が読めない：' + e.message); }
      const body = '段の台帳の未着手の段「' + next + '」で、窓を ' + MAX_WAKES + ' 回起こしましたが進みませんでした。\n起こした刻：' + stt.wakes.map(stamp).join('・') + (heavy ? '\n' + heavy : '') + '\n台帳（~/.claude/job-steps.txt）と窓を見て、続けるか決めてください。';
      log('起こしても進まない：札を一枚（' + next.slice(0, 40) + '・' + stt.wakes.map(stamp).join('・') + '）');
      say('🪟 起こしても進まない：' + next.slice(0, 40), body);
    }
    return;
  }
  if (last && NOW - last < GAP_SEC) { return; }
  // 五、起こす（受信箱へ一行・rewake.js が窓を起こす）
  stt.wakes.push(NOW); fs.writeFileSync(ST, JSON.stringify(stt));
  const line = '[ ] ' + stamp(NOW) + '  未着手の段：' + next + '。下請けで並べて始めよ（見張りの起こし・' + stt.wakes.length + '回目・待機から ' + Math.round(idleSec / 60) + '分。作法48）';
  try { fs.appendFileSync(path.join(ROOT, 'inbox.txt'), line + '\n'); } catch (e) { log('受信箱へ書けない：' + e.message); return; }
  log('起こした（' + stt.wakes.length + '回目・待機 ' + idleSec + '秒）：' + next.slice(0, 50));
}
// 枠 三百四十①：写しの撮りため。窓の状態に関わらず、前から300秒たっていれば snap-ring.js を切り離して呼ぶ（窓は起こさない・押しは snap-ring.js が koushu-state へ）。IW_NORING で外せる（作り値）。
try {
  if (!process.env.IW_NORING && !process.env.IW_ROOT) {
    const lastRing = Number(rd('snap-ring-last.txt').trim()) || 0;
    if (NOW - lastRing >= 300) { fs.writeFileSync(path.join(ROOT, 'snap-ring-last.txt'), String(NOW)); cp.spawn(process.execPath, [path.join(ROOT, 'snap-ring.js')], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); }
  }
} catch (e) { log('撮りためを起こせない：' + e.message); }
// 枠 三百四十三：脈の見張りと知らせの道の試し（2分おき・切り離す・窓は起こさない）。IW_NORING で外せる。
try {
  if (!process.env.IW_NORING && !process.env.IW_ROOT) {
    const lastBc = Number(rd('beats-check-last.txt').trim()) || 0;
    if (NOW - lastBc >= 120) { fs.writeFileSync(path.join(ROOT, 'beats-check-last.txt'), String(NOW)); cp.spawn(process.execPath, [path.join(ROOT, 'beats-check.js')], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); }
  }
} catch (e) { log('脈の見張りを起こせない：' + e.message); }
// 枠 514（棚 38）：公開の大きさ・配りの回数と時間の見張り（5分おき・切り離す・窓は起こさない・知らせるだけ）。IW_NORING で外せる。
try {
  if (!process.env.IW_NORING && !process.env.IW_ROOT) {
    const lastPw = Number(rd('pages-watch-last.txt').trim()) || 0;
    if (NOW - lastPw >= 300) { fs.writeFileSync(path.join(ROOT, 'pages-watch-last.txt'), String(NOW)); cp.spawn(process.execPath, [path.join(ROOT, 'pages-watch.js')], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); }
  }
} catch (e) { log('公開の見張りを起こせない：' + e.message); }
// 枠 515（棚 39）：鍵の期限の見張り（中で一日一度を守る・30分おきに切り離して呼ぶ・知らせるだけ）
try {
  if (!process.env.IW_NORING && !process.env.IW_ROOT) {
    const lastKw = Number(rd('key-watch-last.txt').trim()) || 0;
    if (NOW - lastKw >= 1800) { fs.writeFileSync(path.join(ROOT, 'key-watch-last.txt'), String(NOW)); cp.spawn(process.execPath, [path.join(ROOT, 'key-watch.js')], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); }
  }
} catch (e) { log('鍵の見張りを起こせない：' + e.message); }
// 枠 515（棚 40）：一日一枚の知らせのまとめ（21:00 の後に一度・月曜は週の見直しも・中で一日一度を守る）
try {
  if (!process.env.IW_NORING && !process.env.IW_ROOT) {
    const lastNd = Number(rd('notice-daily-last.txt').trim()) || 0;
    if (NOW - lastNd >= 600) { fs.writeFileSync(path.join(ROOT, 'notice-daily-last.txt'), String(NOW)); cp.spawn(process.execPath, [path.join(ROOT, 'notice-daily.js')], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); }
  }
} catch (e) { log('知らせのまとめを起こせない：' + e.message); }
// 枠 三百四十四：枠ごとの財布と空回りの見張り（毎分・軽い・切り離す）。IW_NORING で外せる。
try {
  if (!process.env.IW_NORING && !process.env.IW_ROOT) { cp.spawn(process.execPath, [path.join(ROOT, 'budget-watch.js'), 'tick'], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); }
} catch (e) { log('財布の見張りを起こせない：' + e.message); }
try { noteSubNames(); } catch (e) { log('下請けの仕事名を控えられない：' + e.message); }   // 枠 398：窓が仕事中でも毎分見て控える
// 枠 1001（2026-12-23・本人「なんで回す数を、ずっとキープしないのか」）：手が足りない時は窓へ「列の次を起こす」と一言（受信箱へ一行・rewake.js の道）。
//   下の main() の「二の三」は下請けが走っている間は起こさずに抜けるので、その前に、窓が手番中でも手待ちでも毎分見る。
//   足りない＝起こせる待ち（heiretsu-check.js wakeable()：列 sub-queue.tsv の行＋今すぐ手を付けられる待ちの枠）があり、走っている本数（turn-mark.js:203 と同じ数え方）が直前の高い所より落ちた時。
//   一度送ったら高い所を今の本数に下げる（同じ形で毎分は送らない）。また落ちたら送る。前の一言が受信箱で [ ] のままの間は送らない。高い所は送った時のほかは下げない。5 分起こさないままなら heiretsu-check.js --tick が異変に出す。
//   送らない：再起動の帯（05:25〜06:15）・使用量の止まりのリセット待ち（idle-wake-reset.json がある間）。記録：idle-wake-peak.json／idle-wake.log。
function shortNudge() {
  const d = new Date(NOW * 1000), hm = d.getHours() * 60 + d.getMinutes();
  void hm;   // 紙 1983：朝の再起動は無い（枠 1227）ので刻の帯を外した
  if (fs.existsSync(RST)) { return; }
  process.env.HEIRETSU_HOME = process.env.HEIRETSU_HOME || ROOT; process.env.HEIRETSU_NOW = process.env.HEIRETSU_NOW || String(NOW);
  const w = require(path.join(__dirname, 'heiretsu-check.js')).wakeable();
  const PF = path.join(ROOT, 'idle-wake-peak.json');
  let pk = {}; try { pk = JSON.parse(rd('idle-wake-peak.json') || '{}') || {}; } catch (e) { pk = {}; }
  const peak = Number(pk.peak) || 0;
  // 裏取り 1 回目の直し 3：高い所は上がるだけ（起こせる待ちが 0 の間に落ちても黙って下げない）。下げるのは一言を送った時だけ。
  if (w.run >= peak) { if (peak !== w.run) { fs.writeFileSync(PF, JSON.stringify({ peak: w.run, at: NOW })); } return; }
  if (w.n === 0) { return; }
  //   前の一言が受信箱でまだ [ ] の間は控える（高い所も下げない＝窓がその行を済ませた後も足りなければ、また送る）。
  //   裏取り 2 回目の直し 1：控えるのは、一番新しい「列の次を起こす」の行が [ ] で、かつその刻から 10 分以内の時だけ（古い [ ] が一行残るだけで止めない）。
  { const ls = rd('inbox.txt').split(/\r?\n/).filter(l => /^\[[ xX]\].*列の次を起こす：/.test(l)), last = ls[ls.length - 1] || ''; const q = /^\[ \][ ]+([0-9]{4}-[0-9]{2}-[0-9]{2}) ([0-9]{2}:[0-9]{2}:[0-9]{2})/.exec(last); if (q) { const at = Math.floor(new Date(q[1] + 'T' + q[2]).getTime() / 1000); if (at && NOW - at <= 600) { return; } } }
  let head = ''; try { const q = JSON.parse(String(cp.spawnSync(process.execPath, [path.join(__dirname, 'sub-queue.js'), 'next'], { env: Object.assign({}, process.env, { SQ_FILE: process.env.SQ_FILE || path.join(ROOT, 'sub-queue.tsv') }), timeout: 8000, windowsHide: true, encoding: 'utf8' }).stdout || '{}')); if (q && q.no) { head = '列の先頭：棚 ' + q.no + '・' + q.files + '・' + q.kind + '。'; } } catch (e) { }
  const line = '[ ] ' + stamp(NOW) + '  列の次を起こす：下請けが ' + peak + '→' + w.run + ' 本に落ちた（起こせる待ち ' + w.n + '・列 ' + w.queue + '・枠 ' + (w.frames.join('・').slice(0, 40) || '0') + '）。' + head + 'node ~/.claude/sub-queue.js next で先頭を見て起こし、起こしたら pop（見張りの一言・枠 1001・作法48）';
  fs.appendFileSync(path.join(ROOT, 'inbox.txt'), line + '\n');
  fs.writeFileSync(PF, JSON.stringify({ peak: w.run, at: NOW, sent: { from: peak, to: w.run, at: NOW } }));
  log('列の次を起こす：受信箱へ一行（' + peak + '→' + w.run + ' 本・起こせる待ち ' + w.n + '）');
}
try { shortNudge(); } catch (e) { log('列の次の一言の例外：' + e.message); }
try { main(); } catch (e) { log('例外：' + e.message); }
