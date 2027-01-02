// idle-wake.js — 窓が待機に落ちて2分たち、段の台帳に手の付いていない段（[ ]）が残っていれば、見張りが受信箱へ一行入れて窓を起こす（2026-11-23・枠 二百十八・本人の決め）。
//   起こす役をセンコ（通話の間しか見られない）にも窓自身にも頼らず、VAIO の毎分の見張り（inbox-watch.ps1 の Run-IdleWake が1分おきに起こす）に置く。
//   起こし方：受信箱（inbox.txt）へ『[ ] 刻  未着手の段：〈名〉。下請けで並べて始めよ…』を足す。眠った窓は rewake.js（Stop の asyncRewake）が新しい未処理の行を見て起きる（鈴と同じ道）。
//   起こす条件（全部）：
//     ・窓が待機（watch-state.txt の鍵が done:／idle:）に落ちて 120秒以上たつ
//     ・段の台帳に未着手の段（[ ]）がある（job-sync.js count の steps＝待ちより後ろの物も数える）。残りが待ち（[雲]・[決]）だけの時は起こさない（雲の走りの終わりは kumo-wait.ps1 が起こす）
//     ・使用量の止まり・再起動の帯（04:25〜05:15（枠 1116：再起動が 04:30 に移ったので合わせた・前は 05:25〜06:15））ではない
//     ・前の起こしから 5分以上あいた
//   同じ段（先頭の未着手の段の字）で起こすのは3回まで。越えたら起こさず、『🪟 起こしても進まない：〈段〉』の札を一枚（ntfy-say.ps1）。段の字が替われば数え直す。
//   記録：idle-wake-state.json（段・回数・起こした刻の一覧・札を出したか）／idle-wake.log。札には起こしの刻を書く。
//   下請けが走っている間は起こさず数えない（枠 三百九十七）。直近5本の中央値の2倍を超えた下請けは『🪟 手伝いの仕事がいつもより長くかかっています』の札を一度だけ（済みの印は idle-wake-sub.json・仕事名の控えは idle-wake-subname.json）。
//   作り値（作法14）：IW_ROOT（置き場）・IW_NOW（今の epoch 秒）・IW_JS（job-sync.js の道）・IW_NOSEND（札を送らず記録だけ）・IW_NOUSAGE（使用量の問い合わせを飛ばす）
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os'), crypto = require('crypto');
const ROOT = process.env.IW_ROOT || 'C:/Users/user/.claude';
const NOW = Number(process.env.IW_NOW) || Math.floor(Date.now() / 1000);
const ST = path.join(ROOT, 'idle-wake-state.json'), LOG = path.join(ROOT, 'idle-wake.log');
let WO = { on: () => false, add: () => { }, send: () => ({}) }; try { WO = require(path.join(__dirname, 'wake-one.js')); } catch (e) { }   // 置かれていなければ前の道のまま。 枠 1157：窓へ起こしの字を送る手は一つ（送り手は下の末尾で毎分呼ぶ）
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
//   起こさない：窓が作業中（合図が作業の三つで3分以内）・再起動の帯（04:25〜05:15（枠 1116：再起動が 04:30 に移ったので合わせた・前は 05:25〜06:15）。帯が明けてから起こす）。刻から6時間を過ぎた控えは捨てる。reboot-hold.js は控えの刻を過ぎた StopFailure を止まりと数えない。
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
  // 枠 1227（2026-12-30）：決まった時刻の再起動は無い（12-28 21:32 に無効）。時刻の帯を外した（写し idle-wake.js.bak-20261230-w1227）
  if (false && hm >= 4 * 60 + 25 && hm <= 5 * 60 + 15) { return; }
  let b = {}; try { b = JSON.parse(rd('busy.txt') || '{}'); } catch (e) { b = {}; }
  if (['UserPromptSubmit', 'PreToolUse', 'PostToolUse'].indexOf(String(b.ev || '')) >= 0 && NOW - (Number(b.evAt) || 0) <= 180) { try { fs.unlinkSync(RST); } catch (e) { } log('リセットの刻を過ぎた時、窓はもう動いていた（控えを畳む）'); return; }
  try { fs.unlinkSync(RST); } catch (e) { }
  try { fs.writeFileSync(path.join(ROOT, 'idle-wake-reset-done.json'), JSON.stringify({ rl: rl, woke: NOW })); } catch (e) { }   // reboot-hold.js：この刻より前の StopFailure は止まりと数えない
  const line = '[ ] ' + stamp(NOW) + '  リセットの刻（' + stamp(rl).slice(11, 16) + '）を過ぎた：使用量の待ちで止まる前の続きを始めよ（受信箱の未処理と段の台帳を読んで続ける。見張りの起こし・棚44）';
  try { fs.appendFileSync(path.join(ROOT, 'inbox.txt'), line + '\n'); } catch (e) { log('受信箱へ書けない：' + e.message); }
  let sent = '送らない（作り値）';
  // 枠 1157：切り替え（wake-one.txt が on）の間は自分で打たず、送り手（下の wake-one.js の send）の列へ訳を一行。鍵はリセットの刻・一度だけ・使用量の止まりでも通す・字があれば Enter
  if (WO.on(ROOT)) { WO.add(ROOT, 'reset', 'reset:' + rl, 'enter,nousage,cap=1', 'リセットの刻 ' + stamp(rl).slice(11, 16), NOW); sent = '送り手の列へ入れた（枠 1157）'; }
  else if (!process.env.IW_NOSEND) {
    try {
      const io = String(cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, 'input-stall.ps1'), '-Mode', 'read'], { timeout: 30000, windowsHide: true, encoding: 'utf8' }).stdout || '').trim();
      if (/^input-b64=[A-Za-z0-9+/=]+/.test(io)) { sent = '入力欄に残った字をそのまま送った（枠 531）：' + String(cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, 'input-stall.ps1'), '-Mode', 'enter'], { timeout: 30000, windowsHide: true, encoding: 'utf8' }).stdout || '').trim().slice(0, 30); }   // 枠 531：手を引かない
      else { sent = String(cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, 'send-text.ps1'), '-Text', 'next'], { timeout: 30000, windowsHide: true, encoding: 'utf8' }).stdout || '').trim().slice(0, 40) || '送った'; }
    } catch (e) { sent = '例外：' + e.message; }
  }
  log('リセットの刻に起こした（刻 ' + stamp(rl).slice(5, 16) + '・' + Math.round((NOW - rl) / 60) + '分後・next：' + sent + '）');
}
if (process.argv[2] === '--reset-wait') { armReset('窓が控えた', Number(process.argv[3]) || 0); process.exit(0); }
// 枠 1084：止まりが明けた控えを畳む。見分けが空で、控えを立てて 5 分過ぎていれば、起こした時（wakeAtReset）と同じく idle-wake-reset-done.json を書いてから控えを消す。
//   窓へ next は送らない（もう動いている）。true＝畳んだ（一言を出してよい）／false＝まだ止まり・見分けが呼べない（今まで通り黙る側）。
function retireReset(where) {
  let o = null; try { o = JSON.parse(rd('idle-wake-reset.json') || 'null'); } catch (e) { o = null; }
  if (!o) { return true; }
  if (NOW - (Number(o.at) || 0) < 300) { return false; }
  let uh = null; try { const r = cp.spawnSync(process.execPath, [path.join(ROOT, 'reboot-hold.js'), '--usage-only'], { env: Object.assign({}, process.env, { RH_ROOT: ROOT }), timeout: 8000, windowsHide: true, encoding: 'utf8' }); if (r.status === 0) { uh = String(r.stdout || '').trim(); } } catch (e) { uh = null; }
  if (uh === null || uh) { return false; }
  try { fs.writeFileSync(path.join(ROOT, 'idle-wake-reset-done.json'), JSON.stringify({ rl: NOW, woke: NOW, early: Number(o.rl) || 0 })); } catch (e) { return false; }
  try { fs.unlinkSync(RST); } catch (e) { }
  log('止まりが明けたので控えを畳んだ（' + where + '・控え ' + stamp(Number(o.at) || 0).slice(5, 16) + '・刻 ' + stamp(Number(o.rl) || 0).slice(5, 16) + '）');
  return true;
}
// w1278: 紙 w1278-okoshi-retsu（枠 1278・1-1 本人「ニンニク増しで、」）：未着手の段が無い時、共通の列にこの台で取れる枠があるかを見る。
//   toru と同じ見方（kakari.js の出ている部品だけを読む・列には書かない）。目印 ~/.claude/job-stack.json が無い台では見ない。3 分に一度だけ読む（idle-wake-retsu.json）。
//   作り値：IW_RETSU（取れる枠を差す）・KAKARI_STORE・KAKARI_ME・KAKARI_FREE_MB。
// 枠 1298（1-2 本人「なんでそうなってるか調べて、問題がなければ短くする」）：180→60。見張りの一周が 60〜100 秒なので、毎周読む形（gh の読みは 1＋待ちの紙の数）。写し idle-wake.js.bak-w1298
const RETSU_SEC = 60;
function retsuToreru() {
  if (process.env.IW_RETSU !== undefined) { return process.env.IW_RETSU.split(/[ ,]+/).filter(x => /^[0-9]+$/.test(x)); }
  if (!fs.existsSync(path.join(ROOT, 'job-stack.json'))) { return []; }
  const CF = path.join(ROOT, 'idle-wake-retsu.json'); let c = null; try { c = JSON.parse(rd('idle-wake-retsu.json') || 'null'); } catch (e) { c = null; }
  if (c && Array.isArray(c.waku) && NOW >= Number(c.at) && NOW - Number(c.at) < RETSU_SEC) { return c.waku; }
  let out = [], why = '';
  try {
    const K = require(path.join(__dirname, 'kakari.js'));
    const st = process.env.KAKARI_STORE ? K.dirStore(process.env.KAKARI_STORE) : K.ghStore();
    let who = process.env.KAKARI_ME || ''; if (!who) { const w0 = (rd('machine-role.txt').trim().split(/\s+/)[0] || '').toLowerCase(); who = w0 === 'second' ? 'nidaime' : 'ichidai'; }
    const g = st.get('narabi/narabi.json'); if (!g) { throw new Error('列が読めない'); }
    const d = JSON.parse(g.text), its = K.juni(d.items || []), tierOf = x => (x.tier != null ? Number(x.tier) : (x.sys ? 1 : 0)), cache = new Map();
    if (d.saisaki && d.saisaki.waku != null) { why = '最優先の旗 ' + d.saisaki.waku; }
    else {
      const freeMB = Number(process.env.KAKARI_FREE_MB) || Math.floor(os.freemem() / 1048576);
      if (freeMB * 1048576 >= (Number(K.MEM_MIN) || 0)) {
        for (const x of its) {
          if (x.taken || x.sumi || tierOf(x) >= 3 || x.temachi) { continue; }
          if (x.wake && K.wakeAki && !K.wakeAki(x).length) { continue; }   // 枠 1300：分けた枠は、誰も走らせていない紙が在る時だけ
          if (tierOf(x) === -1 && K.saigoMaeMiru(st, cache, d, who).length > 0) { continue; }
          // 枠 1309（1-2 本人「ニンニクで。」）：分けた枠は、誰も走らせていない紙を一枚ずつ見て、やれる紙が一枚でも在れば取れる（toru と同じ見方）。分けていない枠は今のまま
          const ok = x.wake && K.wakeAki ? K.wakeAki(x).some(k => { const v = K.yareruMiru(st, cache, x, who, k); return !!(v && v.ok); }) : !!((K.yareruMiru(st, cache, x, who, '') || {}).ok);
          if (ok) { out.push(String(x.waku)); }
        }
      }
    }
  } catch (e) { out = []; why = '読めない：' + String(e.message || e).slice(0, 60); }
  try { fs.writeFileSync(CF, JSON.stringify({ at: NOW, waku: out, why: why })); } catch (e) { }
  log('共通の列を見た（枠 1278）：取れる枠 ' + (out.length ? out.join(',') : '0') + (why ? '（' + why + '）' : ''));
  return out;
}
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
  // 枠 1227（2026-12-30）：決まった時刻の再起動は無い（12-28 21:32 に無効）。時刻の帯を外した（写し idle-wake.js.bak-20261230-w1227）
  if (false && hm >= 4 * 60 + 25 && hm <= 5 * 60 + 15) { return; }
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
  let next = (jc && Array.isArray(jc.steps) && jc.steps[0]) || '';
  // w1278: 未着手の段が無い時だけ、共通の列にこの台で取れる枠があれば、それを起こす訳にする（同じ間・同じ回数の縛り）
  //   枠 1298：手伝いの起こし（zeroStart）がこの回に受け持った時（足りない人数を数えている・一行を出した）は、列の紙の一行をここで重ねて出さない（紙は zeroStart の一行に入る）
  let retsu = false; if (!next && !zeroDone) { const rt = retsuToreru(); if (rt.length) { next = '共通の列の上から取る（取れる枠 ' + rt.slice(0, 6).join('・') + (rt.length > 6 ? '・ほか ' + (rt.length - 6) + ' 枠' : '') + '）'; retsu = true; } }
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
  const line = '[ ] ' + stamp(NOW) + '  ' + (retsu ? next + '：node ~/.claude/kakari.js toru で取れるだけ取り、触る書き物の重ならない紙は一枚ずつ手伝い（hataraki-1〜3）に渡して同時に回し（窓を入れて 4 人）、重なる紙と取り込み・git は窓が受け持つ。済んだ紙から sumi、取れる物が無くなるまで続けよ。' + WAKE_KIMARI + '（見張りの起こし・枠 1278・枠 1285・枠 1306・' : '未着手の段：' + next + '。下請けで並べて始めよ（見張りの起こし・') + stt.wakes.length + '回目・待機から ' + Math.round(idleSec / 60) + '分。作法48）';
  try { fs.appendFileSync(path.join(ROOT, 'inbox.txt'), line + '\n'); } catch (e) { log('受信箱へ書けない：' + e.message); return; }
  log('起こした（' + stt.wakes.length + '回目・待機 ' + idleSec + '秒）：' + next.slice(0, 50));
}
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
// 枠 1034：二代目の待ちの紙が 1 枚以下なら窓へ一行（nidaime-hojuu.js・5 分に一度数える・切り離す）。IW_NORING と IW_ROOT の試しでは起こさない。
try {
  if (!process.env.IW_NORING && !process.env.IW_ROOT) { cp.spawn(process.execPath, [path.join(ROOT, 'nidaime-hojuu.js')], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); }
} catch (e) { log('二代目の紙の数えを起こせない：' + e.message); }
// 枠 1054：窓が選ぶ画面で止まったら人の手なしで戻す（te-auto.js・毎分・切り離す。Esc→開き直し→ntfy の段は te-auto.js の中）。試しでは起こさない。
try {
  if (!process.env.IW_NORING && !process.env.IW_ROOT) { cp.spawn(process.execPath, [path.join(ROOT, 'te-auto.js')], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); }
} catch (e) { log('選ぶ画面の見張りを起こせない：' + e.message); }
try { noteSubNames(); } catch (e) { log('下請けの仕事名を控えられない：' + e.message); }   // 枠 398：窓が仕事中でも毎分見て控える
// 枠 1001（2026-12-23・本人「なんで回す数を、ずっとキープしないのか」）：手が足りない時は窓へ「列の次を起こす」と一言（受信箱へ一行・rewake.js の道）。
//   下の main() の「二の三」は下請けが走っている間は起こさずに抜けるので、その前に、窓が手番中でも手待ちでも毎分見る。
//   足りない＝起こせる待ち（heiretsu-check.js wakeable()：列 sub-queue.tsv の行＋今すぐ手を付けられる待ちの枠）があり、走っている本数（turn-mark.js:203 と同じ数え方）が直前の高い所より落ちた時。
//   一度送ったら高い所を今の本数に下げる（同じ形で毎分は送らない）。また落ちたら送る。前の一言が受信箱で [ ] のままの間は送らない。高い所は送った時のほかは下げない。5 分起こさないままなら heiretsu-check.js --tick が異変に出す。
//   送らない：再起動の帯（04:25〜05:15）・使用量の止まりのリセット待ち（idle-wake-reset.json がある間）。記録：idle-wake-peak.json／idle-wake.log。
function shortNudge() {
  const d = new Date(NOW * 1000), hm = d.getHours() * 60 + d.getMinutes();
  // 枠 1227（2026-12-30）：決まった時刻の再起動は無い（12-28 21:32 に無効）。時刻の帯を外した（写し idle-wake.js.bak-20261230-w1227）
  if (false && hm >= 4 * 60 + 25 && hm <= 5 * 60 + 15) { return; }
  //   枠 1084（12-25）：控えが残っていても、止まりの見分け（reboot-hold.js --usage-only）が空なら止まりは明けている。12-25 04:39:58 に立った控えが窓の動き直しの後も残り、16:45 まで 12 時間この一言が一度も出なかった。写し idle-wake.js.bak-20261225-w1084
  if (fs.existsSync(RST) && !retireReset('列の次の一言の前')) { return; }
  process.env.HEIRETSU_HOME = process.env.HEIRETSU_HOME || ROOT; process.env.HEIRETSU_NOW = process.env.HEIRETSU_NOW || String(NOW);
  const w = require(path.join(__dirname, 'heiretsu-check.js')).wakeable();
  const PF = path.join(ROOT, 'idle-wake-peak.json');
  let pk = {}; try { pk = JSON.parse(rd('idle-wake-peak.json') || '{}') || {}; } catch (e) { pk = {}; }
  const peak = Number(pk.peak) || 0;
  // 裏取り 1 回目の直し 3：高い所は上がるだけ（起こせる待ちが 0 の間に落ちても黙って下げない）。下げるのは一言を送った時だけ。
  //   枠 1084：16:18〜16:33 は本数 2＝高い所 2 で一言が出ず、赤（heiretsu-check.js --tick）だけが出ていた。赤と同じ形（起こせる待ちが 5 分続き・最後に起こして 5 分）が続く間は 10 分おきに一言を出す。
  let hs = {}; try { hs = JSON.parse(rd('heiretsu-state.json') || '{}') || {}; } catch (e) { hs = {}; }
  const longFrom = Math.max(Number(hs.since) || 0, w.lastStart || 0), longWait = w.n > 0 && Number(hs.since) > 0 && NOW - longFrom >= 300 && NOW - (Number(pk.longAt) || 0) >= 600;
  if (w.run >= peak && !longWait) { if (peak !== w.run) { fs.writeFileSync(PF, JSON.stringify(Object.assign({}, pk, { peak: w.run, at: NOW }))); } return; }
  //   枠 1044 足し 2 の 3（本人「枠に渡せる物が無くなった時は、一言に棚の番号を名指す」）：渡せる枠も列も 0 でも黙らず、棚の開いている番号（棚-着手・#133 は除く）を名指して一言を送る。
  //     棚の番号は gh issue list（timeout 15 秒）を 10 分ずつ idle-wake-shelf.json に控える。作り値は IW_SHELF（例 "127,130"・空なら棚 0）。棚も 0 なら今まで通り黙る。
  let shelf = [];
  if (w.n === 0) {
    if (process.env.IW_SHELF !== undefined) { shelf = process.env.IW_SHELF.split(/[ ,]+/).filter(x => /^[0-9]+$/.test(x) && x !== '133'); }
    else {
      const SF = path.join(ROOT, 'idle-wake-shelf.json'); let c = {}; try { c = JSON.parse(rd('idle-wake-shelf.json') || '{}') || {}; } catch (e) { c = {}; }
      if (Array.isArray(c.nos) && NOW - (Number(c.at) || 0) < 600) { shelf = c.nos; }
      else { try { const r = cp.spawnSync('gh', ['issue', 'list', '-R', 'kfsr148-art/koushu-ops', '--state', 'open', '--label', '棚-着手', '--json', 'number', '--limit', '100'], { timeout: 15000, windowsHide: true, encoding: 'utf8' }); if (r.status === 0) { shelf = (JSON.parse(r.stdout || '[]') || []).map(x => String(x.number)).filter(x => x !== '133').sort((a, b) => a - b); fs.writeFileSync(SF, JSON.stringify({ at: NOW, nos: shelf })); } } catch (e) { shelf = []; } }
    }
    if (!shelf.length) { return; }
  }
  //   前の一言が受信箱でまだ [ ] の間は控える（高い所も下げない＝窓がその行を済ませた後も足りなければ、また送る）。
  //   裏取り 2 回目の直し 1：控えるのは、一番新しい「列の次を起こす」の行が [ ] で、かつその刻から 10 分以内の時だけ（古い [ ] が一行残るだけで止めない）。
  { const ls = rd('inbox.txt').split(/\r?\n/).filter(l => /^\[[ xX]\].*列の次を起こす：/.test(l)), last = ls[ls.length - 1] || ''; const q = /^\[ \][ ]+([0-9]{4}-[0-9]{2}-[0-9]{2}) ([0-9]{2}:[0-9]{2}:[0-9]{2})/.exec(last); if (q) { const at = Math.floor(new Date(q[1] + 'T' + q[2]).getTime() / 1000); if (at && NOW - at <= 600) { return; } } }
  let head = ''; try { const q = JSON.parse(String(cp.spawnSync(process.execPath, [path.join(__dirname, 'sub-queue.js'), 'next'], { env: Object.assign({}, process.env, { SQ_FILE: process.env.SQ_FILE || path.join(ROOT, 'sub-queue.tsv') }), timeout: 8000, windowsHide: true, encoding: 'utf8' }).stdout || '{}')); if (q && q.no) { head = '列の先頭：棚 ' + q.no + '・' + q.files + '・' + q.kind + '。'; } } catch (e) { }
  //   枠 1044 足し 2（目隠しの比べ w1046b）：(a) 列に行がある時も、列に無い待ちの枠を名指す（列の先頭だけだと台帳の待ちの枠に手が付かない）。(b) 枠の並びは字数でなく番号の単位で切る（最大 12 枠＋「ほか N 枠」）。
  const inQ = new Set(); try { fs.readFileSync(process.env.SQ_FILE || path.join(ROOT, 'sub-queue.tsv'), 'utf8').split(/\r?\n/).filter(l => l.trim() && !/^#/.test(l.trim())).forEach(l => { const m = /枠[ ]*([0-9]{3,4})/.exec(l.split('\t')[0] || ''); if (m) { inQ.add(m[1]); } }); } catch (e) { }
  const fl = a => a.length ? a.slice(0, 12).join('・') + (a.length > 12 ? '・ほか ' + (a.length - 12) + ' 枠' : '') : '0';
  const rest = w.frames.map(String).filter(n => !inQ.has(n));
  const cnt = '（起こせる待ち ' + w.n + '・列 ' + w.queue + '・枠 ' + fl(w.frames) + '／別に 札書き ' + (w.fuda || []).length + '・雲待ち ' + (w.kumo || []).length + '）。';
  const line = '[ ] ' + stamp(NOW) + '  列の次を起こす：' + (w.run < peak ? '下請けが ' + peak + '→' + w.run + ' 本に落ちた' : '起こせる待ちが残ったまま最後に起こして ' + Math.floor((NOW - longFrom) / 60) + ' 分たった（下請け ' + w.run + ' 本）') + cnt + head + (w.n === 0 ? '台帳にも列にも下請けに渡せる段が無い。棚の開いている番号 ' + fl(shelf.map(x => '#' + x)).replace(/ 枠$/, ' 件') + ' から、走っている下請けと触る書き物の重ならない物を下請けに渡す（gh issue view N -R kfsr148-art/koushu-ops で読む・本人が順を決めた物は外す）' : w.queue > 0 ? 'node ~/.claude/sub-queue.js next で先頭を見て起こし、起こしたら pop' + (rest.length ? '。列に無い待ちの枠 ' + fl(rest) + ' も、走っている下請けと触る書き物の重ならない物を下請けに渡す（本人が順を決めた枠は外す）' : '') : '列は空。起こせる待ちは台帳の待ちの枠（上の枠の番号）なので、走っている下請けと触る書き物の重ならない枠を下請けに渡す（本人が順を決めた枠は外す）') + '（見張りの一言・枠 1001・作法48）';   // 枠 1044 足し 1：列が空の時に「sub-queue.js next で先頭を見て」とだけ書くと、窓は「列は空」で閉じ、起こせる待ち 16 の枠に手が付かなかった（12-24 23:21・23:41・23:48 の返し）
  fs.appendFileSync(path.join(ROOT, 'inbox.txt'), line + '\n');
  fs.writeFileSync(PF, JSON.stringify({ peak: w.run, at: NOW, sent: { from: peak, to: w.run, at: NOW }, longAt: longWait ? NOW : (Number(pk.longAt) || 0) }));
  log('列の次を起こす：受信箱へ一行（' + peak + '→' + w.run + ' 本・起こせる待ち ' + w.n + '・札書き ' + (w.fuda || []).length + '・雲待ち ' + (w.kumo || []).length + (w.n === 0 ? '・棚 ' + shelf.join(',') : '') + '）');
}
// 枠 1106 B（2026-12-26・本人「手伝いが 0 本で、始められる待ちがある形が 5 分続いたら、窓の判断を待たずに次を 4 本まで起こす」）：
//   12-26 02:42〜06:35 の止まりの訳：窓は催促を 03:02〜05:15 に 11 回受けて、毎回「前と同じ訳で閉じた」。訳は 03:51 の返し
//   「1067〜1089 は多くが main に押す仕事。いま押すと本人の戻しの押し（枠 1093）が早送りでなくなる」＝本人の手待ち一つ（main の戻し）で、押しの無い段まで全部止めた。
//   直し：0 本の時は「重なりを見て選べ」と判断を求めず、起こす枠・本数・頼み書きの雛形の道を一行に決めて書く。押し（main へ push）の段だけ止め、ほかは写しで回すと一行に書く。
//   起こす枠：wakeable().frames のうち、触る書き物が分かる物（frame-groups.json の組の files、または段の台帳 job-steps の「つながり:」の「書き物：…」）。同じ組・同じ書き物は一本に畳む。
//     4 本に満たない分は、書き物の分からない枠の「書き物の見立て」（読むだけ・sonnet・何も書かない＝重ならない）で埋める。
//   繰り返し：0 本・起こせる物有りが 5 分続いたら一行。走り出す（本数 1 以上）まで 5 分おき。走り出したら数えを畳んで出さない。記録：idle-wake-zero.json／idle-wake.log。
//   送らない：再起動の帯（04:25〜05:15）・リセット待ち（idle-wake-reset.json）。この一行を出した回は shortNudge を呼ばない（同じ形で二行にしない）。作り値：IW_TPL（雛形の道）。
const HELPERS = 3;   // 枠 1285：窓のほかに同時に回す手伝いの本数（4 人で回す）
// 枠 1306：二代目の回し手（nidaime-shigoto.ps1 の $rulesWake・枠 1302）と同じ決まりの一文。列の紙を手伝いに渡す起こしの一行に足す（戻し方：idle-wake.js.w1306-mae）
const WAKE_KIMARI = '必ず分ける（枠 1302・1306）：手伝いへの頼み書きに次を入れる。最初の一手で node ~/.claude/kakari.js mite <枠> --kami <紙> を打つ（nai と出たら、そのまま紙をする）。suru wakeru で hajime true と出たら、紙を二枚以上の小さい紙に分け（一枚ごとに、する事・触る物・要る本人の言葉を書く。同じファイルを触る手は一枚に。紙は写しの外にファイルで置く）、node ~/.claude/kakari.js wakeru <枠> --moto <紙> --kami <道> --kami <道>… を打ち、それ以上はせず、分けた紙を返しに並べて途中で終わる（分けた紙は列で空いた手を待つ・全部済めば枠が済む）。本当に分けられない時だけ node ~/.claude/kakari.js wakenai <枠> --kami <紙> --wake "<訳を一行>" を打って自分でする。働く間も手の合間に同じ mite を打ち、suru wakeru で sanjuppun true（30分持った）と出たら、済んだ所を返しに書き、残りを同じく wakeru（--moto <紙>）で分けて途中で終わる。残りが分けられなければ wakenai に訳を書いて続ける（mite は30分後にまた訊く）。';
const ZERO_SEC = 300, ZERO_MAX = 4, TPL = process.env.IW_TPL || path.join(ROOT, 'tanomi-hinagata.md');
// 枠 1106 の直し（2026-12-26・止まり w1106-zerostart-repeat）：1052・1074・1081・1083 を 09:28 に渡し、09:48 までに返りを sub-queue.js handled で記録したのに、5 分おきに同じ 4 本を出し直した。
//   直し：窓が手当てを記録した（sub-handled.tsv）枠は、その後に段の台帳（job-steps の「仕事：枠 N」の台帳）が動くまで、ZERO_HANDLED_SEC（3 時間）は候補から外す。
//   handled の id → 枠：subagents.jsonl の start の works・desc の頭の番号・ask の「担当の枠：N」と、メモの頭の番号。どれでも拾えない id は何も外さない（見張りを弱めない）。
//   比べた案：(い) 返りから N 分だけ外す＝N 分おきに同じ 4 本が戻る／(ろ) メモの字（残り無し・戻し待ち）で外す＝1081・1083 のメモには無く外れない。台帳の動きで戻す形を取った。
const ZERO_HANDLED_SEC = 3 * 3600;
function handledFrames() {
  const ids = {}, H = {};
  rd('subagents.jsonl').split('\n').forEach(l => { try { const r = JSON.parse(l); if (r.ev !== 'start' || !r.id) { return; } const s = ids[r.id] = ids[r.id] || new Set();
    (Array.isArray(r.works) ? r.works : []).forEach(x => { if (/^[0-9]{3,4}$/.test(String(x))) { s.add(String(x)); } });
    const d = /^[ 　]*([0-9]{3,4})(?![0-9])/.exec(String(r.desc || '')); if (d) { s.add(d[1]); }
    const a = /担当の枠[：:][ 　]*([^ 　。\n]*)/.exec(String(r.ask || '')); if (a) { (a[1].replace(/（[^）]*(?:）|$)|\([^)]*(?:\)|$)/g, '').match(/[0-9]{3,4}/g) || []).forEach(x => s.add(x)); }
  } catch (e) { } });
  rd('sub-handled.tsv').split(/\r?\n/).forEach(l => { const c = l.split('\t'); if (c.length < 2) { return; } const t = /^([0-9]{4}-[0-9]{2}-[0-9]{2}) ([0-9]{2}:[0-9]{2}:[0-9]{2})$/.exec(String(c[1]).trim()); if (!t) { return; }
    const at = Math.floor(Date.parse(t[1] + 'T' + t[2] + '+09:00') / 1000); if (!(at > 0) || at > NOW + 60) { return; }
    const fr = new Set(ids[String(c[0]).trim()] || []); const mh = /^[ 　]*([0-9]{3,4})(?![0-9])/.exec(c[2] || ''); if (mh) { fr.add(mh[1]); }
    fr.forEach(n => { if (!(H[n] >= at)) { H[n] = at; } });
  });
  return H;
}
function ledgerMoved(n, at) {   // 枠 N の段の台帳が手当ての後に書かれたか（mtime）
  let names = []; try { names = fs.readdirSync(path.join(ROOT, 'job-steps')).filter(x => /\.txt$/.test(x)).map(x => path.join('job-steps', x)); } catch (e) { }
  return names.concat(['job-steps.txt']).some(f => { const t = rd(f), job = (/^仕事[:：](.*)$/m.exec(t) || [])[1] || ''; if (!new RegExp('枠[ 　]*' + n + '(?![0-9])').test(job)) { return false; } try { return Math.floor(fs.statSync(path.join(ROOT, f)).mtimeMs / 1000) > at; } catch (e) { return false; } });
}
function knownFiles() {
  const F = {};
  let g = {}; try { g = JSON.parse(rd('frame-groups.json') || '{}') || {}; } catch (e) { g = {}; }
  (g.groups || []).forEach(x => (x.frames || []).forEach(n => { F[String(n)] = { gid: 'g:' + x.id, files: (x.files || []).map(String) }; }));
  let names = []; try { names = fs.readdirSync(path.join(ROOT, 'job-steps')).filter(n => /\.txt$/.test(n)).map(n => path.join('job-steps', n)); } catch (e) { }
  names.concat(['job-steps.txt']).forEach(f => {
    const t = rd(f), job = (/^仕事[:：](.*)$/m.exec(t) || [])[1] || '', m = /枠[ 　]*([0-9]+)((?:[ 　]*[・,、][ 　]*[0-9]+)*)/.exec(job); if (!m) { return; }
    const tn = (/^つながり[:：](.*)$/m.exec(t) || [])[1] || ''; const files = []; let q; const re = /書き物[：:]([^｜]+)/g; while ((q = re.exec(tn))) { q[1].replace(/（[^）]*）/g, '').split(/[・,、]/).map(s => s.trim()).filter(s => s && !/未記入/.test(s)).forEach(s => files.push(s)); }   // 「書き物：未記入」は分からない側
    if (!files.length) { return; }
    const nos = [m[1]].concat((m[2] || '').split(/[・,、]/).map(x => x.trim()).filter(Boolean));
    nos.forEach(n => { if (!F[n]) { F[n] = { gid: 'j:' + nos[0], files: files }; } });
  });
  return F;
}
// 枠 1123：渡す順は並べ方 narabi.js 一つ（窓・シーソーと同じ物）。読むだけ（ima）で、ここでは並べ直しの記録を書かない（時計では回さない）。無い・こけた時は前の順
function nrJunban(nos) { for (const p of [path.join(ROOT, 'narabi.js'), path.join(__dirname, 'narabi.js')]) { try { if (fs.existsSync(p)) { return require(p).junban(nos, { root: ROOT, now: NOW }); } } catch (e) { log('並べ方の例外：' + e.message); } } return nos; }
function zeroPick(w) {
  const F = knownFiles(), seenG = new Set(), seenF = new Set(), go = [], look = [];
  // 枠 1285：走っている手の枠の組と書き物を先に入れ、同じ組・同じ書き物の枠は出さない（二つの手で一つの書き物を触らない）
  (w.busy || []).forEach(b => { const k = F[String(b)]; if (k) { seenG.add(k.gid); k.files.forEach(f => seenF.add(f)); } });
  nrJunban(w.frames.map(String)).map(String).forEach(n => {
    const k = F[n];
    if (!k) { look.push(n); return; }
    if (go.length >= ZERO_MAX || seenG.has(k.gid) || k.files.some(f => seenF.has(f))) { return; }
    seenG.add(k.gid); k.files.forEach(f => seenF.add(f)); go.push({ n: n, files: k.files });
  });
  return { go: go, look: look.slice(0, Math.max(0, ZERO_MAX - go.length)) };
}
// 枠 1106 C（2026-12-26）：12:26〜12:55 に上の一行を 6 回出したが、窓は忙しくて読まず、下請けは 0 本のまま（idle-wake.log）。受信箱の一行だけでは足りない。
//   直し：一行が 3 回続けて答えられなかった（その間ずっと手伝い 0 本・起こせる物が残る＝z.sent が 3 以上で今も 0 本）時に、今ある働き手の起こし（inbox-watch.ps1 の Wake-Claude）を一度だけ呼び、一行の一番上の枠を一本だけ渡す。
//   呼び方：idle-wake-worker-req.json に頼み（id・枠・お願い文）を書くだけ。常駐（inbox-watch.ps1 の Run-IdleWorkerReq）が読んで Wake-Claude -Custom -Named を呼び、返りを idle-wake-worker-res.json に書く。
//     新しい起こし方は作らない（claude -p・--permission-mode auto・no-hooks.json・worker.pid・仕事名 claude-worker の二重防止は Wake-Claude のまま）。許しは広げない。
//   呼ばない：worker-wake.txt が on でない・使用量の止まり（idle-wake-reset.json か reboot-hold.js --usage-only）・再起動の帯（04:00〜05:15、と 05:15〜12:00 で今日 04:30 より後に立ち上がっていない間）・雲待ち（kumo-wait.txt が waiting／resumed）。
//     一回呼んだら、頼みが捌かれるまで・働き手（no-hooks.json の claude.exe）が走っている間・終わったと見えてから 10 分は次を呼ばない。記録：idle-wake-worker.json／idle-wake.log。
//   作り値：IW_WORKER_LIVE（1＝走っている・0＝いない。無ければ claude.exe の命令行を見る）・IW_BOOT（立ち上がりの epoch 秒）。
const WORKER_AFTER = 3, WORKER_COOL = 600;
const WREQ = path.join(ROOT, 'idle-wake-worker-req.json'), WRES = path.join(ROOT, 'idle-wake-worker-res.json'), WST = path.join(ROOT, 'idle-wake-worker.json');
const rj = f => { try { return JSON.parse(rd(f) || 'null'); } catch (e) { return null; } };
function workerLive() {
  if (process.env.IW_WORKER_LIVE !== undefined) { return process.env.IW_WORKER_LIVE === '1'; }
  try { const r = cp.spawnSync('powershell.exe', ['-NoProfile', '-Command', "@(Get-CimInstance Win32_Process -Filter \"Name='claude.exe'\" | Where-Object { $_.CommandLine -like '*no-hooks.json*' }).Count"], { timeout: 15000, windowsHide: true, encoding: 'utf8' }); const n = Number(String(r.stdout || '').trim()); return r.status === 0 && Number.isFinite(n) ? n > 0 : true; } catch (e) { return true; }   // 見えない時は走っている側（呼ばない）
}
function workerBand() {   // 再起動の帯：04:00〜05:15。05:15〜12:00 は今日 04:30 より後に立ち上がっていなければ（04:30 の回が済んでいない）帯の続き
  // 枠 1227（2026-12-30）：決まった時刻の再起動は無い（12-28 21:32 に無効）。時刻の帯（04:00〜05:15 と 04:30 の回を待つ 05:15〜12:00）を外した（写し idle-wake.js.bak-20261230-w1227）
  return false;
  const d = new Date(NOW * 1000), hm = d.getHours() * 60 + d.getMinutes();
  if (hm >= 4 * 60 && hm <= 5 * 60 + 15) { return true; }
  if (hm > 5 * 60 + 15 && hm < 12 * 60) {
    const boot = Number(process.env.IW_BOOT) || Math.floor(Date.now() / 1000 - os.uptime());
    const d430 = new Date(NOW * 1000); d430.setHours(4, 30, 0, 0);
    if (boot < Math.floor(d430.getTime() / 1000)) { return true; }
  }
  return false;
}
function workerWhyNot() {   // 呼べない訳（空なら呼んでよい）
  if ((rd('worker-wake.txt').split(/\r?\n/)[0] || '').trim() !== 'on') { return 'worker-wake が on でない'; }
  if (workerBand()) { return '再起動の帯'; }
  if (fs.existsSync(RST)) { return '使用量の止まり（リセット待ち）'; }
  if (!process.env.IW_NOUSAGE) { try { const uh = String(cp.spawnSync(process.execPath, [path.join(ROOT, 'reboot-hold.js'), '--usage-only'], { env: Object.assign({}, process.env, { RH_ROOT: ROOT }), timeout: 8000, windowsHide: true, encoding: 'utf8' }).stdout || '').trim(); if (uh) { return '使用量の止まり'; } } catch (e) { return '使用量が見えない'; } }
  const kw = {}; rd('kumo-wait.txt').split(/\r?\n/).forEach(l => { const q = /^([a-z]+)=(.*)$/.exec(l.trim()); if (q) { kw[q[1]] = q[2]; } });
  if (kw.state === 'waiting' || kw.state === 'resumed') { return '雲待ち'; }
  const st = rj('idle-wake-worker.json') || {};
  if (Number(st.at) > 0) {
    const req = rj('idle-wake-worker-req.json') || {}, res = rj('idle-wake-worker-res.json') || {};
    const unhandled = req.id === st.id && res.id !== st.id;
    if (unhandled && NOW - Number(st.at) < 600) { return '前の頼みがまだ捌かれていない'; }
    if (!(Number(st.endAt) > 0)) {
      if (unhandled) { st.endAt = NOW; log('働き手の起こし：頼み（枠 ' + st.frame + '）が 10 分捌かれない（常駐が Run-IdleWorkerReq を持たない？）'); }
      else if (res.id === st.id && !res.ok) { st.endAt = Number(res.at) || NOW; log('働き手の起こし：常駐が起こさなかった（' + String(res.why || '').slice(0, 60) + '）'); }
      else if (workerLive()) { return '働き手が走っている'; }
      else { st.endAt = NOW; }
      fs.writeFileSync(WST, JSON.stringify(st)); log('働き手の起こし：前の一本（枠 ' + st.frame + '）の終わりを ' + stamp(st.endAt) + ' と控えた');
    }
    if (NOW - Number(st.endAt) < WORKER_COOL) { return '前の一本が終わって ' + Math.floor((NOW - Number(st.endAt)) / 60) + ' 分（10 分は呼ばない）'; }
  }
  return '';
}
// 枠 1106 D（2026-12-26・本人 21:2x「窓が触っていない仕事に限って入れていい」）：渡す枠の絞り。
//   外す物：(1) 窓が今触っている枠＝控え（work-note.txt）の「件名:」と、窓の段の台帳（job-steps.txt）の「仕事:」に出る枠、と、その枠の触る書き物と重なる枠
//           (2) 一番上の未着手の段が押し（main への push・commit・取り込み・stable）の枠（働き手は git を書かないので渡しても進まない・裏取りの重い 1）
//           (3) 前に渡した枠（idle-wake-worker.json の handed）は、その後に段の台帳が動くまで 3 時間は渡し直さない（同じ枠を 10 分おきに渡し直さない・裏取りの重い 1）
//   外した訳は一枠ずつ idle-wake.log に一行。窓が作業中かどうかだけでは止めない（Wake-Claude -Named が run: と段の残りでは止めない）。
const PUSH_STEP = /push|押し|押す|commit|コミット|取り込|main|stable|タグ/i;
const frameNos = s => { const out = []; const re = /枠[ 　]*([0-9]{3,4})((?:[ 　]*[・,、][ 　]*[0-9]{3,4})*)/g; let m; while ((m = re.exec(String(s || '')))) { out.push(m[1]); (m[2] || '').split(/[・,、]/).map(x => x.trim()).filter(Boolean).forEach(x => out.push(x)); } return out; };
function frameLedger(n) {   // 枠 n の段の台帳の中身（job-steps.txt を先に・無ければ job-steps/ の下）
  let names = []; try { names = fs.readdirSync(path.join(ROOT, 'job-steps')).filter(x => /\.txt$/.test(x)).map(x => path.join('job-steps', x)); } catch (e) { }
  for (const f of ['job-steps.txt'].concat(names)) { const t = rd(f), job = (/^仕事[:：](.*)$/m.exec(t) || [])[1] || ''; if (frameNos(job).indexOf(String(n)) >= 0) { return t; } }
  return '';
}
function windowFrames() {   // 窓が今触っている枠と、その触る書き物
  const fr = new Set(frameNos((/^件名[:：](.*)$/m.exec(rd('work-note.txt')) || [])[1]).concat(frameNos((/^仕事[:：](.*)$/m.exec(rd('job-steps.txt')) || [])[1])));
  const F = knownFiles(), files = new Set(); fr.forEach(n => ((F[n] || {}).files || []).forEach(f => files.add(f)));
  return { frames: fr, files: files };
}
function workerPick(p, st) {   // 渡してよい一番上の枠（無ければ null）。外した訳は記録に一行ずつ
  const W = windowFrames(), handed = (st && st.handed) || {};
  const cands = p.go.map(x => ({ n: String(x.n), kind: '書き替え', files: x.files })).concat(p.look.map(n => ({ n: String(n), kind: '書き物の見立て（読むだけ）', files: [] })));
  for (const c of cands) {
    if (W.frames.has(c.n)) { log('働き手の起こし：枠 ' + c.n + ' は窓が今触っている（控えの件名か段の台帳）ので渡さない'); continue; }
    const hit = c.files.find(f => W.files.has(f)); if (hit) { log('働き手の起こし：枠 ' + c.n + ' は窓の仕事と書き物が重なる（' + hit + '）ので渡さない'); continue; }
    const top = (/^\[ \][ 　]*(.*)$/m.exec(frameLedger(c.n)) || [])[1] || '';
    if (PUSH_STEP.test(top)) { log('働き手の起こし：枠 ' + c.n + ' は一番上の段が押し（' + Array.from(top).slice(0, 30).join('') + '）なので渡さない'); continue; }
    const at = Number(handed[c.n]) || 0;
    if (at && NOW - at < ZERO_HANDLED_SEC && !ledgerMoved(c.n, at)) { log('働き手の起こし：枠 ' + c.n + ' は ' + stamp(at) + ' に渡したまま台帳が動いていないので渡し直さない'); continue; }
    return c;
  }
  return null;
}
function workerCall(p) {   // 呼べたら渡した枠の番号、呼ばなければ ''
  const why = workerWhyNot();
  if (why) { log('働き手の起こし：呼ばない（' + why + '）'); return ''; }
  const st0 = rj('idle-wake-worker.json') || {}, top = workerPick(p, st0);
  if (!top) { log('働き手の起こし：呼ばない（渡してよい枠が無い＝窓の仕事・押しの段・渡し済みを外したら残らなかった）'); return ''; }
  const id = NOW + '-' + top.n;
  const prompt = '見張り（idle-wake.js・枠 1106 C）から一本だけ起こされた働き手です。窓は忙しく、手伝い 0 本のまま起こしの一行が ' + WORKER_AFTER + ' 回答えられませんでした。' +
    '枠 ' + top.n + ' だけを受け持ってください：段の台帳（~/.claude/job-steps/ と ~/.claude/job-steps.txt のうち「仕事:」に枠 ' + top.n + ' とある物）の一番上の未着手の段を一つだけ。' +
    '段の種：' + top.kind + '。触ってよい書き物：' + (top.files.length ? top.files.slice(0, 6).join('・') + ' の写し（~/.claude/local-only/w' + top.n + '-hataraki/ の下に写して直す）' : '何も書かない（読むだけ）') + '。' +
    'git の add・commit・push をしない（main への押しの段なら手を付けずに終わる）。ファイルを消さない。許しを足さない。断られた操作はやり直さない。koushu-handan.html と声には触らない。ほかの枠・受信箱のほかの行には触らない。' +
    '終わったら ~/.claude/inbox.txt の末尾に「[ ] 刻  働き手（見張りの一本）：枠 ' + top.n + ' の段〈段の名〉を済ませた／止めた。返し：〈作った物の道・試しの合否・残り〉」を一行だけ足して終わる。';
  fs.writeFileSync(WREQ, JSON.stringify({ id: id, at: NOW, frame: top.n, prompt: prompt }));
  const hd = Object.assign({}, st0.handed || {}); Object.keys(hd).forEach(k => { if (!(NOW - Number(hd[k]) < ZERO_HANDLED_SEC)) { delete hd[k]; } }); hd[top.n] = NOW;   // 3 時間より古い控えは畳む
  fs.writeFileSync(WST, JSON.stringify({ id: id, at: NOW, frame: top.n, endAt: 0, handed: hd }));
  log('働き手の起こし：頼みを置いた（枠 ' + top.n + '・' + top.kind + '・答えられない起こし ' + WORKER_AFTER + ' 回の後・起きたかは常駐の返り idle-wake-worker-res.json で次の回に見る）');
  return top.n;
}
// 枠 1106 D：前の頼みの今（裏取りの重い 2：起こせなかった時も「渡した」と書いていた）。返りが ok の時だけ「渡した」、返りが無い間は「頼んだ（まだ起きたか見えない）」、ok でなければ渡していない。
function workerState() {
  const st = rj('idle-wake-worker.json') || {}; if (!st.id || !st.frame) { return { frame: '', state: '' }; }
  const res = rj('idle-wake-worker-res.json') || {};
  if (res.id === st.id) { return { frame: String(st.frame), state: res.ok ? 'ok' : 'ng', why: String(res.why || '') }; }
  return { frame: String(st.frame), state: NOW - Number(st.at) < 600 ? 'wait' : 'ng', why: '常駐が 10 分捌かない' };
}
function zeroStart() {
  const d = new Date(NOW * 1000), hm = d.getHours() * 60 + d.getMinutes();
  // 枠 1227（2026-12-30）：決まった時刻の再起動は無い（12-28 21:32 に無効）。時刻の帯を外した（写し idle-wake.js.bak-20261230-w1227）
  if (false && hm >= 4 * 60 + 25 && hm <= 5 * 60 + 15) { return false; }
  if (fs.existsSync(RST)) { return false; }
  process.env.HEIRETSU_HOME = process.env.HEIRETSU_HOME || ROOT; process.env.HEIRETSU_NOW = process.env.HEIRETSU_NOW || String(NOW);
  const w = require(path.join(__dirname, 'heiretsu-check.js')).wakeable();
  { const HF = handledFrames(), out = []; w.frames = w.frames.filter(n => { const at = HF[String(n)]; if (at && NOW - at < ZERO_HANDLED_SEC && !ledgerMoved(String(n), at)) { out.push(n); return false; } return true; }); if (out.length) { w.zeroHandled = out; } }   // 枠 1106 の直し：手当て済みで台帳の動かない枠を外す
  const ZF = path.join(ROOT, 'idle-wake-zero.json');
  let z = {}; try { z = JSON.parse(rd('idle-wake-zero.json') || '{}') || {}; } catch (e) { z = {}; }
  // 枠 1285（2027-01-01・本人「4人でやるように直せ」）：0 本の時だけでなく、手伝いが HELPERS 本に足りない間は、足りない分だけ起こす（窓＋手伝い 3 本＝4 人）。
  //   走っている手が受け持つ枠は wakeable() が外してある。戻し方：idle-wake.js.bak-20270101-w1285。
  //   担当の分からない手が走っている間は、その手の書き物が見えないので足さない（0 本の時は今まで通り）。go と look を合わせて足りない本数までにする。
  const p = w.run < HELPERS && !(w.run > 0 && Number(w.unknown) > 0) ? zeroPick(w) : { go: [], look: [] };
  { const room = HELPERS - w.run; if (p.go.length > room) { p.go = p.go.slice(0, room); } p.look = p.look.slice(0, Math.max(0, room - p.go.length)); }
  //   枠 1285 裏取り 1 回目の直し：共通の列（narabi.json）でこの台が取れる紙も、足りない本数の内で数える（台帳の待ちだけを見ると、列の紙が残っても 4 人まで足さない）。
  //   列の紙は kakari.js toru-na で印を付けてから手伝いに一枚ずつ渡す。台帳の待ちと同じ番号は二度数えない。
  p.retsu = [];
  if (w.run < HELPERS && !(w.run > 0 && Number(w.unknown) > 0)) { let rt = []; try { rt = retsuToreru(); } catch (e) { rt = []; } const have = new Set(p.go.map(x => String(x.n)).concat(p.look.map(String)).concat((w.busy || []).map(String)));
    p.retsu = rt.map(String).filter(n => !have.has(n)).slice(0, Math.max(0, HELPERS - w.run - p.go.length - p.look.length)); }
  if (w.run >= HELPERS || (!p.go.length && !p.look.length && !p.retsu.length)) {
    if (Number(z.since) > 0) { log('手伝いの起こし：' + (w.run >= HELPERS ? (HELPERS + 1) + ' 人そろった（手伝い ' + w.run + ' 本）' : '起こせる物が無くなった') + 'ので畳んだ（' + (z.sent || 0) + '回出した）'); fs.writeFileSync(ZF, JSON.stringify({ since: 0, lastAt: 0, sent: 0 })); }
    return false;
  }
  //   枠 1298：共通の列の紙だけの時は、見つけた回に起こす（紙は数の揺れと違って消えないので、5 分続くのを待たない。5 分の待ちは台帳の待ち・見立て〔go・look〕の時だけ）。繰り返しの 5 分おきは同じ
  const firstWait = (p.go.length || p.look.length) ? ZERO_SEC : 0;
  if (!(Number(z.since) > 0)) { z = { since: NOW, lastAt: 0, sent: 0 }; fs.writeFileSync(ZF, JSON.stringify(z)); if (firstWait) { return true; } }
  if (NOW - z.since < firstWait || NOW - (Number(z.lastAt) || 0) < ZERO_SEC) { return true; }
  // 枠 1106 C：前の一行が 3 回続けて答えられなかった（z.sent が 3 以上・今も 0 本）なら、一番上の枠を働き手に一本渡す。渡せた枠は下の一行から外す（二つの手にしない）。
  //   枠 1106 D：渡す枠は workerPick で絞る（窓が今触っている枠・押しの段・渡し済みを外す）。一行には頼みの今を書く（返りが ok の時だけ「渡した」）。
  let wnote = '';
  try {
    if ((Number(z.sent) || 0) >= WORKER_AFTER && w.run === 0) { workerCall(p); }   // 枠 1285：頭の無い働き手は、手伝いが 0 本の時だけ（走っている間に足すと 4 人を超え、帳にも載らない）
    const ws = workerState(), st1 = rj('idle-wake-worker.json') || {};
    const busy = ws.state === 'wait' || (ws.state === 'ok' && NOW - Number(st1.at) < ZERO_HANDLED_SEC && !ledgerMoved(ws.frame, Number(st1.at)));
    if (ws.frame && busy && (p.go.some(x => String(x.n) === ws.frame) || p.look.some(n => String(n) === ws.frame))) {
      p.go = p.go.filter(x => String(x.n) !== ws.frame); p.look = p.look.filter(n => String(n) !== ws.frame);
      wnote = ws.state === 'ok' ? '枠 ' + ws.frame + ' は見張りが働き手（claude -p）に一本渡した（常駐の返りで起きたのを見た・窓は触らない）。ほかの ' : '枠 ' + ws.frame + ' は見張りが働き手に頼んだ（まだ起きたか見えない・起きるまで窓は触らない）。ほかの ';
    }
    if (ws.state === 'ng' && ws.frame && !st1.ngLogged) { st1.ngLogged = 1; fs.writeFileSync(WST, JSON.stringify(st1)); log('働き手の起こし：枠 ' + ws.frame + ' は起きなかった（' + Array.from(ws.why).slice(0, 60).join('') + '）。渡していないので一行に残す'); }
  } catch (e) { log('働き手の起こしの例外：' + e.message); }
  if (wnote && !p.go.length && !p.look.length && !(p.retsu || []).length) { z.lastAt = NOW; z.sent = (Number(z.sent) || 0) + 1; fs.writeFileSync(ZF, JSON.stringify(z)); return true; }
  const list = p.go.map((x, i) => '(' + (i + 1) + ') 枠 ' + x.n + '：書き替え・opus・触ってよい書き物 ' + x.files.slice(0, 6).join('・')).concat(p.look.map((n, i) => '(' + (p.go.length + i + 1) + ') 枠 ' + n + '：書き物の見立て・sonnet・読むだけ（橋の字と台帳から触る書き物を返す・何も書かない）')).concat((p.retsu || []).map((n, i) => '(' + (p.go.length + p.look.length + i + 1) + ') 共通の列の紙 枠 ' + n + '：node ~/.claude/kakari.js toru-na ' + n + ' で印を付けてから、紙を丸ごと手伝い一人に渡す（紙の家の下の道が走っている手と重なる時だけ窓が一本で）'));
  const line = '[ ] ' + stamp(NOW) + '  手伝い ' + w.run + ' 本（' + (HELPERS + 1) + ' 人に足りない）で起こす：' + (wnote || 'この ') + list.length + ' 本をこのまま下請けに渡す（窓は重なりを見直さない・選び直さない）。' + list.join(' ') + '。' + ((p.retsu || []).length ? '列の紙の' + WAKE_KIMARI : '') + '頼み書きは ' + TPL.replace(/\\/g, '/') + ' の形で {枠}・{段の種}・{model}・{書き物} を差す。main への押しの段だけは下請けに渡さず窓が後で一本で（本人の手待ち＝main の戻しは押しの段だけを止め、ほかの段は写しで進める）。' + (HELPERS + 1) + ' 人に足りないまま ' + Math.floor((NOW - z.since) / 60) + ' 分（' + (z.sent + 1) + '回目・' + (HELPERS + 1) + ' 人そろうまで 5 分おき・見張りの一言・枠 1106）';
  fs.appendFileSync(path.join(ROOT, 'inbox.txt'), line + '\n');
  z.lastAt = NOW; z.sent = (Number(z.sent) || 0) + 1; fs.writeFileSync(ZF, JSON.stringify(z));
  log('手伝い ' + w.run + ' 本の起こし：受信箱へ一行（' + ((p.retsu || []).length ? '列の紙 ' + p.retsu.join(',') + '・' : '') + z.sent + '回目・' + (wnote ? '働き手の一本 ' + Array.from(wnote).slice(0, 40).join('') + '・' : '') + '起こす ' + p.go.map(x => x.n).join(',') + (p.look.length ? '・見立て ' + p.look.join(',') : '') + '）');
  return true;
}
let zeroDone = false; try { zeroDone = zeroStart(); } catch (e) { log('手伝いの起こしの例外：' + e.message); }
if (!zeroDone) { try { shortNudge(); } catch (e) { log('列の次の一言の例外：' + e.message); } }
try { main(); } catch (e) { log('例外：' + e.message); }
// 枠 1157：起こしの字の送り手（一つだけ）。列（wake-queue.tsv）に訳があれば、守りを見て一度だけ打ち、並んでいた訳を全部済みにする。記録は wake.log。
//   切り替え wake-one.txt が on でない間は何もしない（前の道がそれぞれ打つ）。作り値：IW_NOSEND（打たない）・IW_WAKE_IO（入力欄の答え）・IW_NOUSAGE（使用量を空と見る）。
try { WO.send({ root: ROOT, now: NOW, nosend: !!process.env.IW_NOSEND, fakeIo: process.env.IW_WAKE_IO, fakeUsage: process.env.IW_NOUSAGE ? '' : undefined }); } catch (e) { log('起こしの送り手の例外：' + e.message); }
