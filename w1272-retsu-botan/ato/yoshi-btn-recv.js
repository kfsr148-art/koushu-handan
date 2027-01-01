// yoshi-btn-recv.js — パネルのヨシの釦から届いた ntfy の別 topic の送りを受ける（2026-11-23・棚 #10 段①・枠 百九十七）。
//   使い方：node yoshi-btn-recv.js       … topic（~/.claude/yoshi-btn-topic.txt）を ?poll=1 で一度見て、新しい送りだけ処理する。無ければ何もしない。
//   送りの本文：『yoshi <印>』（例 yoshi y1123-1854）。パネルの釦が、その時いちばん新しいヨシ待ちの印を付けて送る。
//   受け方（決め）：
//     ・印の形が違う／yoshi-open.tsv（今待っている印の一覧）に無い／もう答えが来ている（yoshi-btn-answered.tsv）→ 捨てる。記録（yoshi-btn.log）だけ残す。
//     ・通す時：yoshi-grant.js でその印を一覧から落とし、受信箱へ『<印> にヨシ（パネルの釦）』を一行入れ、答え済みに印を足す。二度押しは二度目が『答え済み』で捨てられる。
//     ・橋の答え（本人が橋でその印に答えた）が先に来た時は、yoshi-open.tsv から印が既に落ちているので、釦は通らず『一覧に無い』で捨てる＝裸のヨシで直しの答えを上書きしない（枠 百八十四）。
//   ＊topic の名前は秘密：このファイルにも出力にも記録にも書かない（記録は印だけ）。公開のパネル・state.json・札・橋には載せない。
//   ＊処理済みの送りは yoshi-btn-last.txt（最後に見た送りの id）で飛ばす。初回は 10 分前から見る。
//   作り値（作法14）：YB_HOME＝~/.claude の代わりの置き場／YB_FAKE＝ntfy を呼ばず、この JSON 行のファイルを読む（本物の ntfy・本物の受信箱・本物の一覧は叩かない）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), https = require('https'), cp = require('child_process');
const HOME = process.env.YB_HOME || path.join(os.homedir(), '.claude');
const P = f => path.join(HOME, f);
const rd = f => { try { return fs.readFileSync(P(f), 'utf8').replace(/^﻿/, ''); } catch (e) { return ''; } };
const stamp = () => new Date().toLocaleString('sv-SE');
const log = m => { try { fs.appendFileSync(P('yoshi-btn.log'), stamp() + '\t' + m + '\n'); } catch (e) { } };
const TD = require('./todoke.js');   // 枠 919：訳す・要点が本人へ届いたかの控え
const MARK_RE = /^y[0-9]{4}-[0-9]{4}(-[a-z0-9]+)?$/;

function openMarks() { return rd('yoshi-open.tsv').split(/\r?\n/).filter(Boolean).map(l => l.split('\t')[0]); }
function answered() { return new Set(rd('yoshi-btn-answered.tsv').split(/\r?\n/).filter(Boolean).map(l => l.split('\t')[1])); }

// 一件を処理する。返り値：'通した'／'捨てた：<訳>'
// v229（棚 #10 段③）：『point <名>』＝指さした部品の名。無害にして yubisashi.json に書く（名と刻だけ）。鍵・トークンらしい物は捨てる。
function sanitizePoint(raw) {
  let n = String(raw || '').split('').map(function (c) { var k = c.charCodeAt(0); return (k < 32 || k === 127) ? ' ' : c; }).join('').replace(/[ ]+/g, ' ').trim();
  if (/sk-|ghp_|github_pat_|xox[a-z]-|AKIA|AIza|eyJ[A-Za-z0-9_-]{10,}|https?:[/][/]|[A-Za-z0-9+/_=-]{24,}|[0-9a-fA-F]{16,}/.test(n)) { return ''; }
  return n.slice(0, 40);
}
function handlePoint(raw) {
  const name = sanitizePoint(raw);
  if (!name) { return '捨てた：指さしの名が空か、秘密らしい形'; }
  try { fs.writeFileSync(P('yubisashi.json'), JSON.stringify({ name: name, at: stamp() })); } catch (e) { return '捨てた：書けなかった'; }
  return '指さした：' + name;
}
function handle(text, meta) {
  // 枠 859・870（2026-12-17）：『yomu <秒>』＝本人がパネルでまとめを写した・見渡しを開いた。その刻までの札を読んだ印にする（senko-read-at.txt を新しい方へ。センコの読んだ印と同じ所・古い刻では戻さない）
  const yom = /^yomu[ ]+([0-9]{10})$/.exec(String(text || '').trim());
  if (yom) {
    const d = new Date(Number(yom[1]) * 1000), z = n => String(n).padStart(2, '0');
    if (Math.abs(Date.now() - d.getTime()) > 6 * 3600000) { return '捨てた：読んだ印の刻が今から遠い'; }
    const at = d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()) + ':' + z(d.getSeconds());
    const cur = rd('senko-read-at.txt').replace(/^\uFEFF/, '').trim();
    try { fs.writeFileSync(P('senko-read-at.txt'), at); } catch (e) { return '読んだ印を書けない'; }
    return '読んだ印を ' + at + ' にした（本人がパネルで見た）';
  }
  // 枠 三百三十二（2026-11-26）：『vaio-look』＝パネルの「VAIOを見る」釦。読むだけの写し（窓の画面の最後の40行・段の台帳・雲の走り・見張りの記録・待ちの一覧）を作って札にする（vaio-look.js・切り離して呼ぶ・何も直さず起こさない・1分に1度）。『vaio-look』の後ろの行は、パネルが送った様子の字（vaio-look-panel.txt に置く）。写しは koushu-state の vaio-snap.md（札・digest には載せない）。
  const vm = /^vaio-look(?:[\r\n]+([^]*))?$/.exec(String(text || '').trim());
  if (vm) {
    try { fs.writeFileSync(P('vaio-look-panel.txt'), String(vm[1] || '').slice(0, 6000)); } catch (e) { }
    try { cp.spawn(process.execPath, [path.join(__dirname, 'vaio-look.js')], { detached: true, stdio: 'ignore', windowsHide: true, env: Object.assign({}, process.env, { VL_VIA: 'パネルの釦（様子を写す・まとめて写す）', VL_ASK: '' }) }).unref(); } catch (e) { return '捨てた：写しを始められなかった'; }
    return 'VAIOの状態を写す';
  }
  // 枠 三百四十三②：『beat-ack <id>』＝月一の「鳴ったら押して」の試しをパネルで押した。押された刻を beats.json の test.monthly.pressedAt に書いて koushu-state へ押す（id が違う・もう押されていれば捨てる）
  const bm = /^beat-ack[ ]+(bt[0-9]+)$/.exec(String(text || '').trim());
  if (bm) {
    try {
      const SD = (process.env.YB_STATE || 'C:/Users/kokoa/Desktop/mahjong/koushu-state'), B = require(path.join(__dirname, 'beats.js'));
      const cur = B.read(SD).test || {};
      if (!cur.monthly || cur.monthly.id !== bm[1]) { return '捨てた：試しの印が違う'; }
      if (cur.monthly.pressedAt) { return '捨てた：もう押されている'; }
      cur.monthly.pressedAt = Math.floor(Date.now() / 1000); B.set(SD, 'test', cur);
      if (!process.env.YB_FAKE) { cp.spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ". '" + path.join(__dirname, 'git-push.ps1').replace(/\\/g, '/') + "'; Git-CommitPush -Repo '" + SD + "' -Paths @('senko/beats.json') -Message 'beats: 試しが押された' -Who 'beat-ack'"], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); }
      return '試しの押しを控えた';
    } catch (e) { return '捨てた：控えられなかった'; }
  }
  // 枠 606：『hop-done <key>』＝返事パネルの白枠（本人が黒い窓に打つ一行）で本人が「済んだ」を押した。human-op.js drop --key でその行を落とし、
  //   human-op-log.tsv に「本人がパネルで済んだを押した・<押した刻>」を残す。無い名（二度押し・もう落ちた）は drop が何もしない（{"dropped":0}）。
  const hm = /^hop-done[ ]+([^\t\r\n]{1,120})$/.exec(String(text || '').trim());
  if (hm) {
    const key = hm[1].trim();
    if (!key) { return '捨てた：白枠の名が空'; }
    const pressed = (meta && Number(meta.time) > 0) ? new Date(Number(meta.time) * 1000).toLocaleString('sv-SE') : stamp();
    const env4 = Object.assign({}, process.env); if (process.env.YB_HOME) { env4.HUMAN_OP_HOME = HOME; }
    let out = '';
    try { const r = cp.spawnSync(process.execPath, [path.join(process.env.YB_HUMANOP_DIR || __dirname, 'human-op.js'), 'drop', '--key', key, '--why', '本人がパネルで済んだを押した・' + pressed], { env: env4, encoding: 'utf8', timeout: 20000, killSignal: 'SIGKILL', windowsHide: true }); out = String(r.stdout || ''); } catch (e) { return '捨てた：落とせなかった'; }
    if (/"dropped":1/.test(out)) { return '白枠を落とした（' + key + '）'; }
    if (/"dropped":0/.test(out)) { return '捨てた：白枠にもう無い（' + key + '・二度押しか、もう落ちた）'; }
    return '捨てた：落とせなかった（' + out.slice(0, 40) + '）';
  }
  // 枠 835（2026-12-17）：『ydiag <番地らしい字 40 字まで>』＝パネルの「要点」が写しを X・YouTube と見分けられなかった時の形。何も起こさず記録に全部残す（頭 30 字で切らない）。
  // 枠 848（2026-12-17）：『sendfail <訳す|要点> <状態の数> <HH:MM>』＝パネルの訳す・要点が送れなかった（再送しても ok でない）。次に送れた時にパネルがまとめて送ってくる。記録に残し、受信箱へ「異変」の一行を入れて窓を直しに入らせる
  const sf = /^sendfail[ ]+(訳す|要点)[ ]+([0-9]{1,3})[ ]+([0-9]{2}:[0-9]{2})$/.exec(String(text || '').trim());
  if (sf) {
    if (TD.stale(sf[1], sf[3])) { return '控えた：' + sf[1] + 'が ' + sf[3] + ' に送れなかった（古い失敗・その後に送れているので異変にしない）'; }   // 枠 919
    if (!process.env.YB_FAKE) { try { fs.appendFileSync(P('inbox.txt'), '[ ] ' + stamp() + '  異変：返事パネルの「' + sf[1] + '」が ' + sf[3] + ' に送れなかった（ntfy の応え ' + sf[2] + '）。枠 847・848 の続きとして元を調べて直す\n'); } catch (e) { } }
    return '異変：' + sf[1] + 'が送れなかった（' + sf[3] + '・' + sf[2] + '）';
  }
  const yd = /^ydiag[ ]+([A-Za-z0-9./_:-]{1,40})$/.exec(String(text || '').trim());
  if (yd) { return '控えた：要点が見分けられなかった写しの形（' + yd[1] + '）'; }
  // 枠 787（2026-12-16）：『yoyaku <YouTube の URL>』＝返事パネルの「訳す」釦に YouTube のリンクを貼った時。yt-fetch.js を切り離して起こす（家の回線で字幕か音を取り、雲の yt-yoyaku.yml へ）。同じ URL を 3 分以内に二度は起こさない
  // 枠 801（2026-12-16）：『yaku <YouTube の URL>』＝返事パネルの「訳す」に YouTube のリンク。要点でなく日本語の全訳（yt-fetch.js に zenyaku）。同じ URL を 3 分以内に二度は起こさない
  const yz = /^yaku[ ]+(https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11})$/.exec(String(text || '').trim());
  if (yz) {
    const u = yz[1], nowS = Math.floor(Date.now() / 1000), lastF = 'zenyaku-last.tsv';
    const prev = rd(lastF).trim().split('\t');
    try { fs.writeFileSync(P(lastF), u + '\t' + nowS + '\n'); } catch (e) { }
    if (process.env.YB_FAKE) { try { fs.appendFileSync(P('yoyaku-fake-runs.txt'), 'zenyaku ' + u + '\n'); } catch (e) { } return '訳を起こした（作り値）'; }
    const tag = TD.newTag(); TD.start(tag, 'YouTube の訳', 'yt-yoyaku.yml');
    try { cp.spawn(process.execPath, [path.join(__dirname, 'yt-fetch.js'), u, 'zenyaku'], { detached: true, stdio: 'ignore', windowsHide: true, env: Object.assign({}, process.env, { YT_TAG: tag }) }).unref(); } catch (e) { return '捨てた：訳を起こせない'; }
    return '訳を起こした（yt-fetch・全訳）';
  }
  const yt = /^yoyaku[ ]+(https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11})$/.exec(String(text || '').trim());
  if (yt) {
    const u = yt[1], nowS = Math.floor(Date.now() / 1000), lastF = 'yoyaku-last.tsv';
    const prev = rd(lastF).trim().split('\t');
    if (prev[0] === u && nowS - Number(prev[1] || 0) < 180) { return '捨てた：同じ動画を 3 分以内にもう一度'; }
    try { fs.writeFileSync(P(lastF), u + '\t' + nowS + '\n'); } catch (e) { }
    if (process.env.YB_FAKE) { try { fs.appendFileSync(P('yoyaku-fake-runs.txt'), u + '\n'); } catch (e) { } return '要点を起こした（作り値）'; }
    const tag = TD.newTag(); TD.start(tag, 'YouTube の要点', 'yt-yoyaku.yml');
    try { cp.spawn(process.execPath, [path.join(__dirname, 'yt-fetch.js'), u], { detached: true, stdio: 'ignore', windowsHide: true, env: Object.assign({}, process.env, { YT_TAG: tag }) }).unref(); } catch (e) { return '捨てた：要点を起こせない'; }
    return '要点を起こした（yt-fetch）';
  }
  // 枠 882・883・884（2026-12-17）：『horidashi』＝返事パネルの「掘り出し」釦。雲の horidashi.yml を起こす（台本だけで掘る・Claude の使用量は食わない）。拾った物は知らせで届く。5 分以内に二度は起こさない。決まった刻の走りは無い（本人が押した時だけ）
  // 枠 887：『horidashi <一言>』も受ける（一言は 20 字まで・番地や鍵らしい物は捨てる）。空なら今まで通り
  const hdm = /^horidashi(?:[ ]+([^\r\n]{1,20}))?$/.exec(String(text || '').trim());
  if (hdm) {
    const hw = hdm[1] ? sanitizePoint(hdm[1]) : '';
    if (hdm[1] && !hw) { return '捨てた：掘り出しの一言が番地か秘密らしい形'; }
    const nowS = Math.floor(Date.now() / 1000), lastF = 'horidashi-last.txt';
    if (nowS - Number(rd(lastF).trim() || 0) < 300) { return '捨てた：掘り出しを 5 分以内にもう一度'; }
    try { fs.writeFileSync(P(lastF), String(nowS)); } catch (e) { }
    if (process.env.YB_FAKE) { try { fs.appendFileSync(P('horidashi-fake-runs.txt'), nowS + '\t' + hw + '\n'); } catch (e) { } return '掘り出しを起こした（作り値）'; }
    try { cp.spawn('gh', ['workflow', 'run', 'horidashi.yml', '-R', 'kfsr148-art/koushu-handan', '-f', 'word=' + hw], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); } catch (e) { return '捨てた：gh を起こせない'; }
    try { cp.spawn(process.execPath, [path.join(__dirname, 'okiba.js'), 'sync', '--wait', '420'], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); } catch (e) { }   /* 枠 886：掘り出しの記録が出たら置き場へひとりでに入れる（切り離し・7 分まで） */
    return '掘り出しを起こした（horidashi' + (hw ? '・一言「' + hw + '」' : '') + '）';
  }
  // 枠 886（2026-12-17）：『ateru』＝返事パネルの「一番上を当てる」。okiba.js ateru が置き場の一番上の待ちを当て中にして、窓への一行を受信箱へ入れる
  if (/^ateru$/.test(String(text || '').trim())) {
    if (process.env.YB_FAKE) { try { fs.appendFileSync(P('ateru-fake-runs.txt'), Date.now() + '\n'); } catch (e) { } return '当てるを起こした（作り値）'; }
    let out = ''; try { out = cp.execFileSync(process.execPath, [path.join(__dirname, 'okiba.js'), 'ateru'], { encoding: 'utf8', timeout: 20000, windowsHide: true }).trim(); } catch (e) { return '捨てた：置き場を読めない'; }
    return '当てる：' + out.slice(0, 80);
  }
  // 枠 803（2026-12-16）：『yoyaku <X の投稿の URL>』＝返事パネルの「要点」に X の動画。雲の x-honyaku.yml を mode=yoyaku で起こす（要点 3〜4 行と声が知らせで届く）。同じ URL を 3 分以内に二度は起こさない
  const yx = /^yoyaku[ ]+(https:\/\/x\.com\/[A-Za-z0-9_]{1,30}\/status\/[0-9]{5,25})$/.exec(String(text || '').trim());
  if (yx) {
    const u = yx[1], nowS = Math.floor(Date.now() / 1000), lastF = 'yoyaku-x-last.tsv';
    const prev = rd(lastF).trim().split('\t');
    if (prev[0] === u && nowS - Number(prev[1] || 0) < 180) { return '捨てた：同じ投稿の要点を 3 分以内にもう一度'; }
    try { fs.writeFileSync(P(lastF), u + '\t' + nowS + '\n'); } catch (e) { }
    if (process.env.YB_FAKE) { try { fs.appendFileSync(P('yoyaku-fake-runs.txt'), 'x ' + u + '\n'); } catch (e) { } return 'X の要点を起こした（作り値）'; }
    const tag = TD.newTag(); TD.start(tag, 'X の要点', 'x-honyaku.yml');   // 枠 919：届いたかまで控える
    try { cp.spawn('gh', ['workflow', 'run', 'x-honyaku.yml', '-R', 'kfsr148-art/koushu-handan', '-f', 'url=' + u, '-f', 'mode=yoyaku', '-f', 'tag=' + tag], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); } catch (e) { return '捨てた：gh を起こせない'; }
    return 'X の要点を起こした（x-honyaku・yoyaku）';
  }
  if (/^yoyaku[ ]/.test(String(text || '').trim())) { return '捨てた：要点の URL の形が違う（www.youtube.com/watch?v=<id> だけ）'; }
  // 枠 781（2026-12-16）：『yaku <X の投稿の URL>』＝返事パネルの「訳す」釦。形を確かめて雲の x-honyaku.yml を起こす（訳は ntfy で届く）。同じ URL を 3 分以内に二度は起こさない
  const ym = /^yaku[ ]+(https:\/\/x\.com\/[A-Za-z0-9_]{1,30}\/status\/[0-9]{5,25})$/.exec(String(text || '').trim());
  if (ym) {
    const u = ym[1], nowS = Math.floor(Date.now() / 1000), lastF = 'yaku-last.tsv';
    const prev = rd(lastF).split(/\r?\n/).filter(Boolean).map(l => l.split('\t')).find(p => p[1] === u && nowS - Number(p[0]) < 180);
    try { fs.appendFileSync(P(lastF), nowS + '\t' + u + '\n'); } catch (e) { }
    if (process.env.YB_FAKE) { try { fs.appendFileSync(P('yaku-fake-runs.txt'), u + '\n'); } catch (e) { } return '訳すを起こした（作り値）'; }
    const tag = TD.newTag(); TD.start(tag, 'X の訳', 'x-honyaku.yml');   // 枠 919：届いたかまで控える
    try { cp.spawn('gh', ['workflow', 'run', 'x-honyaku.yml', '-R', 'kfsr148-art/koushu-handan', '-f', 'url=' + u, '-f', 'tag=' + tag], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); } catch (e) { return '捨てた：gh を起こせない（' + String(e.message || '').slice(0, 40) + '）'; }
    return '訳すを起こした（x-honyaku）';
  }
  if (/^yaku[ ]/.test(String(text || '').trim())) { return '捨てた：訳すの URL の形が違う（x.com/<名>/status/<番号> だけ）'; }
  const pm = /^point[ ]+([^]+)$/.exec(String(text || '').trim());
  if (pm) { return handlePoint(pm[1]); }
  // v243（枠 二百四十五）：『yoshi-fix <印> <一言>』＝その待ちへの「こう直して」。ヨシは通さず（一覧から落とさず）、受信箱へ『<印>はこう直して：<一言>』を入れ、答え済みに印を足す。
  const fm = /^yoshi-fix[ ]+(y[0-9]{4}-[0-9]{4}(?:-[a-z0-9]+)?)[ ]+([^]+)$/.exec(String(text || '').trim());
  if (fm) {
    const fmark = fm[1];
    if (answered().has(fmark)) { return '捨てた：答え済み（' + fmark + '）'; }
    if (openMarks().indexOf(fmark) < 0) { return '捨てた：一覧に無い（' + fmark + '）'; }
    const one = String(fm[2]).split('').map(function (c) { var k = c.charCodeAt(0); return (k < 32 || k === 127) ? ' ' : c; }).join('').replace(/[ ]+/g, ' ').trim().slice(0, 200);
    if (!one) { return '捨てた：直しの一言が空'; }
    if (/sk-|ghp_|github_pat_|xox[a-z]-|AKIA|AIza|eyJ[A-Za-z0-9_-]{10,}|[A-Za-z0-9+/_=-]{32,}/.test(one)) { return '捨てた：直しの一言が秘密らしい形'; }
    try { fs.appendFileSync(P('yoshi-btn-answered.tsv'), stamp() + '\t' + fmark + '\n'); } catch (e) { }
    try { fs.appendFileSync(P('inbox.txt'), '[ ] ' + stamp() + '  ' + fmark + 'はこう直して：' + one + '\n'); } catch (e) { }
    return '直しを通した';
  }
  // 枠 二百八十九：『yoshi-stop <印>』＝やめる。その印を回し直さずヨシ待ちの一覧から外し、台帳（yoshi-stopped.tsv）に『やめた』と残し、答え済みに印を足す（受信箱へは入れない＝回し直さない）。
  const sm = /^yoshi-stop[ ]+(y[0-9]{4}-[0-9]{4}(?:-[a-z0-9]+)?)$/.exec(String(text || '').trim());
  if (sm) {
    const smark = sm[1];
    if (answered().has(smark)) { return '捨てた：答え済み（' + smark + '）'; }
    if (openMarks().indexOf(smark) < 0) { return '捨てた：一覧に無い（' + smark + '）'; }
    try {
      const env3 = Object.assign({}, process.env, { YG_FILE: P('yoshi-open.tsv'), YG_LOG: P('yoshi-granted.log') });
      cp.spawnSync(process.execPath, [path.join(__dirname, 'yoshi-grant.js'), smark], { env: env3, encoding: 'utf8', timeout: 20000 });
    } catch (e) { }
    try { fs.appendFileSync(P('yoshi-btn-answered.tsv'), stamp() + String.fromCharCode(9) + smark + String.fromCharCode(10)); } catch (e) { }
    try { fs.appendFileSync(P('yoshi-stopped.tsv'), stamp() + String.fromCharCode(9) + smark + String.fromCharCode(9) + 'やめた（回し直さない）' + String.fromCharCode(10)); } catch (e) { }
    return 'やめた';
  }
  // w1272 (paper w1272-retsu-botan): 'dan <frame> <3|2|0|-1>' from the panel's button = change the tier of that frame in the shared
  //   queue with kakari.js dan (same folder). Only the number and the tier pass; any other shape is dropped.
  const dn = /^dan[ ]+([0-9]{1,5})[ ]+(3|2|0|-1)$/.exec(String(text || '').trim());
  if (dn) {
    let r = null; try { r = cp.spawnSync(process.execPath, [path.join(__dirname, 'kakari.js'), 'dan', dn[1], '--tier', dn[2]], { encoding: 'utf8', timeout: 45000, windowsHide: true }); } catch (e) { r = null; }
    if (!r || r.status !== 0) { return '捨てた：段を替えられない（枠 ' + dn[1] + '・' + (r ? 'kakari ' + r.status : '起こせない') + '）'; }
    return '段を替えた：枠 ' + dn[1] + ' を ' + dn[2];
  }
  if (/^dan[ ]/.test(String(text || '').trim())) { return '捨てた：段の形が違う（dan <枠> <3|2|0|-1> だけ）'; }
  const m = /^yoshi[ ]+(\S+)$/.exec(String(text || '').trim());
  if (!m) { return '捨てた：形が違う'; }
  const mark = m[1];
  if (!MARK_RE.test(mark)) { return '捨てた：印の形が違う'; }
  if (answered().has(mark)) { return '捨てた：答え済み（' + mark + '）'; }
  if (openMarks().indexOf(mark) < 0) { return '捨てた：一覧に無い（' + mark + '・橋の答えか手のヨシが先に来たか、もう済んだ待ち）'; }
  // 一覧から落とす（yoshi-grant.js。置き場は YG_FILE／YG_LOG で作り値に差し替わる）
  try {
    const env = Object.assign({}, process.env, { YG_FILE: P('yoshi-open.tsv'), YG_LOG: P('yoshi-granted.log') });
    cp.spawnSync(process.execPath, [path.join(__dirname, 'yoshi-grant.js'), mark], { env: env, encoding: 'utf8', timeout: 20000 });
  } catch (e) { }
  try { fs.appendFileSync(P('yoshi-btn-answered.tsv'), stamp() + '\t' + mark + '\n'); } catch (e) { }
  try { fs.appendFileSync(P('inbox.txt'), '[ ] ' + stamp() + '  ' + mark + ' にヨシ（パネルの釦から）\n'); } catch (e) { }
  return '通した';
}

function lines() {
  if (process.env.YB_FAKE) { return Promise.resolve(fs.readFileSync(process.env.YB_FAKE, 'utf8').split(/\r?\n/).filter(Boolean)); }
  const topic = rd('yoshi-btn-topic.txt').trim();
  if (!topic) { return Promise.resolve(null); }
  const last = rd('yoshi-btn-last.txt').trim();
  const url = 'https://ntfy.sh/' + encodeURIComponent(topic) + '/json?poll=1&since=' + encodeURIComponent(last || '10m');
  return new Promise(res => {
    const rq = https.get(url, { timeout: 15000, headers: { 'User-Agent': 'yoshi-btn-recv' } }, r => { let b = ''; r.on('data', d => { b += d; }); r.on('end', () => res(r.statusCode === 200 ? b.split(/\r?\n/).filter(Boolean) : undefined)); });
    rq.on('error', () => res(undefined)); rq.on('timeout', () => { rq.destroy(); res(undefined); });
  });
}

async function main() {
  if (!process.env.YB_FAKE) { try { TD.check(); } catch (e) { } }
  const ls = await lines();
  if (ls === null) { process.stdout.write('topic 未設定（何もしない）'); return; }
  if (ls === undefined) { log('読めなかった（ntfy）'); process.stdout.write('読めなかった'); return; }
  let lastId = '', n = 0; const out = [];
  // 2026-12-19：ntfy の since=<番号> は、同じ秒に届いた別の送りを返し続ける（三件が同じ秒に届き、互いを新しいと見て 5 分で 7 回拾った）。処理した番号を最後の 200 件だけ覚え、二度は扱わない
  const seen = rd('yoshi-btn-seen.txt').split(/\r?\n/).filter(Boolean).slice(-200);
  ls.forEach(l => {
    let o = null; try { o = JSON.parse(l); } catch (e) { return; }
    if (!o || o.event !== 'message') { return; }
    if (o.id) { lastId = o.id; if (seen.indexOf(o.id) >= 0) { return; } seen.push(o.id); try { fs.writeFileSync(P('yoshi-btn-seen.txt'), seen.slice(-200).join('\n') + '\n'); } catch (e) { } }
    const r = handle(o.message, o); n++; out.push(r);
    log(/^point /.test(String(o.message || '')) ? r : r + '（本文の頭：' + String(o.message || '').slice(0, 30) + '）');
  });
  if (lastId && !process.env.YB_FAKE) { try { fs.writeFileSync(P('yoshi-btn-last.txt'), lastId); } catch (e) { } }
  process.stdout.write(JSON.stringify({ 見た: n, 結果: out }));
}
if (require.main === module) { main().catch(e => { log('例外：' + String(e && e.message || e).slice(0, 80)); process.stdout.write('例外'); }); }
module.exports = { handle, MARK_RE, sanitizePoint };
