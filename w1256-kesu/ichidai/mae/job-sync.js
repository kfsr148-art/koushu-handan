// job-sync.js — 仕事の区切りで、窓が手で書いてきた四つの台帳を一度に書き直す関数（2026-11-22 枠 九十七・九十三・九十四・九十九）。
//   台帳：job-steps.txt（段）・work-note.txt（件名・枠・印・種類・見込み・待ち・完了…）・orders-open.tsv（枠の行の状態）・inbox.txt（合図の行の印）。
//   ＊窓は区切り（枠を受けた・許可を受けた・段が済んだ・札を出した）で必ずこれを呼ぶ。sed で段を書き換える・cat で控えを全文作る・欄ごとに別々に書く、をやめる。
//   ＊決まり（どの出来事でも同じ）：控えの「件名:」＝段の台帳の「仕事:」、控えの「枠:」＝段の台帳の「枠:」。片方だけを書かない。
//   ＊別の枠は別の仕事（frame-in）。前の仕事に段を足さない。前の仕事の段が残っていれば job-stack.json に預け、resume で戻す。
//   ＊台帳 orders-open.tsv は行を消さず状態だけ。字の書き替えは既存の道（bridge-ledger.js＝橋の行の項目／ledger-close.js＝札で枠を済）を、
//     一時の置き場の写しに対して回し、変わった行だけを本物へ当てる（見張りが同じ間に足した行を壊さない）。inbox.txt も行の頭の [ ]→[x] だけ。
//
// 使い方：node job-sync.js <出来事> [引数] [--dry]
//   frame-in <枠の印> <頭の一行> [--subj 件名] [--steps "段1|決:段2|雲:段3"] [--mikomi N|不明] [--split "N本：…"|--nosplit "訳"（見込み20分超は要る・枠 551）] [--mark 印] [--kind 種類] [--merge] [--force] [--from "前の行の刻・刻"] [--files a,b|読むだけ] [--after "枠N・枠M"]
//        枠 983（棚 #91）：--files＝この枠が触る書き物（読むだけの枠は「読むだけ」）・--after＝この枠の後でないとできない枠。--files が無ければ枠の文の字面から拾った見当（inbox-batch と同じ当て）を「つながり:」の行に見せるだけ（判じには使わない・frame-owner.tsv には未記入のまま）。
//        --files・--after は frame-owner.tsv の行（files・after・fsrc）へ渡し、frame-owner の判じ（同じ所・後・並べる）を段の台帳の「つながり:」の一行に書く。
//        枠を受けて着手した。新しい仕事として段の台帳を作り直す（--merge の時だけ今の仕事に枠を足す＝本人が「含める」と言った枠）。
//        今の仕事に残りの段があれば job-stack.json に預ける。橋の行（頭：橋…）は頭の一行に替える。合図の行（同じ刻）を [x]。
//        控えに札がまだ出ていない完了があれば止まる（終了 4・--force で通す）。
//   yoshi --mikomi N|不明 [--subj 件名] [--text 段の字] [--only N]
//        本人の許可を受けた。[決] の行を [ ] に（字の「許可待ち」「ヨシ待ち」は「許可済 HH:MM」に）。見込みを書き直し、件名・枠を今の仕事に、待ちを「なし」、印を外す。
//        今の仕事に [決] が無ければ何も書かずに止まる（終了 6。預けに [決] があれば resume --swap を先に）。
//   step-done <N|next> [--mikomi N]      段が済んだ。N 番目（1から・段の行だけ数える）か、最初の済んでいない段を [x]。
//   card-out --done 文 (--ura <裏取り係の返しのファイル>|--noura "訳"・枠の札は要る・枠 947) [--files 文] [--measure 文] [--jikki 文] [--ask 問い] [--kind 種類] [--title "✅ 終わりました"] [--force]
  //        --ask＝本人に訊く事。終わりの札から切り出して別の🙋ヨシしてくださいの札にする（印・yoshi-open・控え）。終わりの札には「問いは 印〇〇 へ」とだけ残る（枠 百四十五）。
//        終わりの札を出す。控えに完了・ファイル・実測・実機を書き、ledger-close.js の道でその仕事の枠の行を済に、合図の行を [x]。
//        段が残っていれば止まる（終了 3・--force で残りを [x] にして通す）。
//   resume [--mikomi N] [--swap] [--force] [--job <枠の番号か枠の印>]  預けた仕事を一つ戻す（今の仕事に段が残っていれば --swap で入れ替え）。--job で戻す仕事を名指す（枠 789）。
//        控えに札がまだ出ていない完了があれば止まる（終了 4・--force で通す）＝card-out の後は、止まって札が出てから resume。
//   inbox-sweep [--keep 刻・刻…]          受信箱の [ ] のうち、台帳の行が閉じている（済・該当せず・時間切…）物を [x] に。
//        今の仕事の枠（段の台帳・控え・止まった時の控えの「枠:」）と、台帳の行が未了の物は残す。
//   hand-off <枠の番号|刻>… --to 下請け|雲 [--undo]   下請けや雲に枠を渡した時に呼ぶ（2026-11-27 枠 四百一）。台帳の行の状態を「未了：手を付けた（下請け HH:MM）」にして順番待ちから外す。段・控え・受信箱は触らない。--undo で「未了：受領」へ戻す。
//   drop <N…> | drop --from <枠の印> [N…] [--why 訳] [--keep N,…]   枠 760：まだ始まっていない [ ] の段を「やらない」にして残りから外す（今の仕事か預け）。
//        書式は「[x] 【やらない HH:MM｜訳】元の字」（新しい頭 [-] は作らない：panel-view.js の数え（^\[(?!x\])）が [-] を残りに数えるため）。
//        始まった段（字に「走り中」・走る働き手の「何を」と頭が合う・預けの where）と済んだ段は触らない。束ねた仕事（枠が二つ以上）は段の番号が要る。
//        預けの段が全部落ちたら預けから外す。段の番号の数え方は step-done と同じ（段の行だけ・1から）。
//   frame-in … --cancels <枠の印>          枠 760：受ける枠が前の枠を取り消す・言い直す。同じ書き込みで、その枠の [ ] の段を drop（上と同じ決まり）、
//        台帳の行を「未了：引き継ぎ先 <この枠>」に（この枠の札で一緒に済）、その枠の合図の行を [x]。--merge と一緒なら、落としてから今の仕事に足す。
//   inbox-batch [--pick <bridge-pick の出力 JSON>] [--json]   枠 760：読むだけ。受信箱の未処理の「橋（合図」を刻の順に並べ、今の仕事と預けの枠・触る書き物
//        （台帳の司令・割りの字と frame-owner.tsv の --files）と突き合わせ、「束ねる（--merge）／働き手へ並べる／取り消しの候補（--cancels）」を一行ずつ出す。機械は決めない。
//   estimate "<段1|段2|…>" [--head 頭の一行] [--hands N] [--json]   枠 761：読むだけ。段ごとに組（w761 sim.js の tag() と同じ当て）と分を当て、枠の見込みを出す。
//        見込み＝窓:頭＋（組ごとの和を手 N＝既定 3 に LPT で並べた一番遅い手）＋取り込み 0.5分×働き手に渡した組の数＋窓:尾。雲の組は手に積まない。
//        組の分＝frame-flow.tsv の過去の段の分の上側 3/4（段の数が 5 未満の組は一番大きい値）。frame-in に --mikomi が無い時もこの式で書く（過去の分の無い組があれば今までどおり「不明」）。
//   hataraki <名> done の時、枠 761：今の仕事の [ ] の段のうち、走っていない一番長い組を「次に渡す組」として一行出す（渡すのは窓・機械は出すだけ）。
//   step-kumo <N|next> [--undo] [--mikomi N]  （--mikomi：もう [雲] の段でも見込みだけ書き直す・異変 12-31 12:15）枠 1236 の詰まり番（12-31）：走りの途中で雲待ちになった [ ] の段を [雲] に（--undo で戻す）。台帳を直に書かない。kumo-set.ps1 で待ちも立てる
//   step-hand <N|next> <手の鍵>           枠 1002：段を下請けに渡した。[ ]（か [雲]）を [下]（下請けが作っている・Stop の関門は止めない）にし「〔手：<鍵>・渡し MM-DD HH:MM〕」を付ける。鍵＝agent_id か Agent の description。
//   hand-end <agent_id> [--desc 説明] [--at Unix秒]   枠 1002：ura-sub.js（SubagentStop の鉤）だけが呼ぶ。[下] の段の最後の印を、まず agent_id、当たらない時だけ description で当て、
//        [ ] と「〔手：<鍵> 終わった MM-DD HH:MM・次は裏取り〕」に（[x] にしない）。二段以上に当たれば書かずに job-sync.log へ一行（終了 7）。落ちた時も job-sync.log へ一行。控えは触らない。
//        next は【黄】の一行を出す：終わった後 10 分次の手が無い段／[下] のまま 60 分の段／ura-ended.json に終わりが載った手の [下] の段。
//   show                                  今の四つの台帳から読んだ姿（仕事・段・枠・順番待ち・受信箱の未処理）を出すだけ。
//   count --all                           枠 728：job-steps/ の全部の枠の台帳を数えて一行の JSON（{"open","kime","kumo","frames":[…]}）。読むだけ。こけたら open=1 に倒す。
//   枠 728（一枠1台帳）：段は枠ごとの台帳 job-steps/<YYYYMMDD-HHMMSS>.txt（名は枠の印の数字）に書き、job-steps.txt はその「窓が今持つ一枠」の写し（同じ形）。
//     書く順は 枠の台帳→frame-owner→写し→控え→台帳 orders→受信箱→預け。書く間は job-steps.txt.lock（各ファイルは <ファイル>.lock）を取る（50ms おき・10秒まで・30秒より古い錠は取り直す）。
//     rename の EPERM／EBUSY／EACCES は 20・40・80・160・320ms で出し直し、書いた後に読み直して確かめる。読んだ後に替わっていたら書かない（終了 5）。
//   --dry：書かずに、変わる行だけを出す。
//   環境変数：JS_ROOT（~/.claude の置き場・作り値用）・JS_NOW（今の刻 'YYYY-MM-DD HH:mm:ss'・作り値用）・JS_REPO（orders-count.js の置き場）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
try { if (require(require('path').join(__dirname, 'role.js')).isSecond()) { process.stderr.write('二台目（machine-role.txt が second）なので台帳・控え・state を書かない：job-sync.js\n'); process.exit(0); } } catch (e) { }   // 枠 1008：二台目は台帳・控え・state を書かない。role.js が無い・読めない時は first（今のまま）
const ROOT = (process.env.JS_ROOT || 'C:/Users/user/.claude').replace(/\\/g, '/');
const REPO = (process.env.JS_REPO || 'C:/Users/user/Desktop/mahjong/koushu-handan').replace(/\\/g, '/');
const HERE = __dirname.replace(/\\/g, '/');
// 枠 840（2026-12-17）：再起動の後に frame-in の一手が 7分半かかった（06:08:46→06:16:20）のに、どこで遅れたか記録が無かった。
//   走り一回の長さと、5秒を超えた子の走り（git・node）を job-sync-slow.log へ一行ずつ足す（job-sync.log の形は変えない）。
(function () {
  const T0 = Date.now(), SLOW = ROOT + '/job-sync-slow.log', ts = () => { const d = new Date(); const q = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + q(d.getMonth() + 1) + '-' + q(d.getDate()) + ' ' + q(d.getHours()) + ':' + q(d.getMinutes()) + ':' + q(d.getSeconds()); };
  const put = s => { try { fs.appendFileSync(SLOW, ts() + '\t' + s + '\n'); } catch (e) { } };
  const cmd = process.argv.slice(2, 3).join(' ');
  ['spawnSync', 'execFileSync'].forEach(k => { const orig = cp[k]; cp[k] = function (file, args) { const t = Date.now(); try { return orig.apply(cp, arguments); } finally { const ms = Date.now() - t; if (ms >= 5000) { put('child\t' + cmd + '\t' + ms + 'ms\t' + String(file).split(/[\\/]/).pop() + ' ' + (Array.isArray(args) ? args.map(a => String(a).split(/[\\/]/).pop()).join(' ').slice(0, 120) : '')); } } }; });
  process.on('exit', () => { const ms = Date.now() - T0; if (ms >= 5000) { put('run\t' + cmd + '\t' + ms + 'ms'); } });
})();
const F = { steps: ROOT + '/job-steps.txt', note: ROOT + '/work-note.txt', orders: ROOT + '/orders-open.tsv', inbox: ROOT + '/inbox.txt', frames: ROOT + '/frames-in.jsonl', stack: ROOT + '/job-stack.json', log: ROOT + '/job-sync.log', prev: ROOT + '/work-note-prev.txt', sent: ROOT + '/notify-sent.tsv', snap: ROOT + '/note-stop-snap.txt', lclog: ROOT + '/ledger-close.log' };
const p2 = n => String(n).padStart(2, '0');
function nowStr() { if (process.env.JS_NOW) { return process.env.JS_NOW; } const d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()); }
const NOW = nowStr(), HM = NOW.slice(11, 16);
let fiOwner = null;   // 枠 983（棚 #91）：frame-in で決めた書き物・出どころ・後の枠（ownerCall が frame-owner add へ渡す）
let foAlso = [];   // 枠 983（裏取り 2 回目 条件 8）：card-out で札の枠と一緒に frame-owner で閉じる束ねた枠の印（--merge の枠）
// 枠 983（裏取り 1 回目 条件 2）：frame-owner.js を require するのは、字に judge の exports がある時だけ。前の版は require されると引数を読んで process.exit(2) するので、字で確かめてから読む。無ければ null（つながりを飛ばす）
function foModule() { const p = ROOT + '/frame-owner.js'; let t = ''; try { t = fs.readFileSync(p, 'utf8'); } catch (e) { return null; } if (!/module\.exports[ ]*=[ ]*\{[^}]*\bjudge\b/.test(t) || !/require\.main[ ]*!==[ ]*module/.test(t)) { return null; } try { const m = require(p); return m && typeof m.judge === 'function' ? m : null; } catch (e) { return null; } }
// 枠 1123：並べ方は narabi.js 一つ（窓・起こし役・シーソーが同じ物を呼ぶ）。無い・読めない時は前と同じ動き（並べ直しを飛ばす）
function nrModule() { for (const p of [ROOT + '/narabi.js', HERE + '/narabi.js']) { try { if (fs.existsSync(p)) { return require(p); } } catch (e) { } } return null; }
function rd(p) { try { return fs.readFileSync(p, 'utf8'); } catch (e) { return null; } }
// 枠 973（裏取り 1 回目の直し）：job-sync が書かない読むだけのファイル（orders-full.jsonl）は一つの手の中で一度だけ開く（窓の手では開くたびに 0.5〜1.5 秒待たされた）
const RD_ONCE = new Map();
function rdOnce(p) { const k = String(p).replace(/\\/g, '/'); if (!RD_ONCE.has(k)) { RD_ONCE.set(k, rd(p)); } return RD_ONCE.get(k); }
function die(code, msg) { process.stdout.write('job-sync: ' + msg + '\n'); process.exit(code); }

// ---- 枠 728：錠・rename の出し直し・枠ごとの台帳 ----
const LD = ROOT + '/job-steps';   // 枠ごとの台帳の置き場
// 名＝枠の印の数字「YYYYMMDD-HHMMSS」＋頭（仕事名）に「枠 NNN」があれば「-NNN」（同じ刻で受けた枠を分ける・窓の決め）。job-steps-migrate.js と同じ作り
function toNumJ(s) { s = String(s || ''); if (/^[0-9]+$/.test(s)) { return Number(s); } const d = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }, u = { 十: 10, 百: 100, 千: 1000 }; let tot = 0, cur = 0; for (const ch of s) { if (d[ch]) { cur = d[ch]; } else if (u[ch]) { tot += (cur || 1) * u[ch]; cur = 0; } else { return NaN; } } return tot + cur; }
function jobNumJ(t) { const m = /枠[ 　]*([0-9]{1,5}|[一二三四五六七八九十百千]+)/.exec(String(t || '')); const n = m ? toNumJ(m[1]) : NaN; return n > 0 ? n : 0; }
function frameName(at, job) { const m = /^(20[0-9]{2})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})$/.exec(String(at || '').trim()); if (!m) { return ''; } const n = jobNumJ(job); return m[1] + m[2] + m[3] + '-' + m[4] + m[5] + m[6] + (n ? '-' + n : ''); }
// 台帳の道：先に置き場で「枠:」の最初の刻と「仕事:」が同じ台帳を探す（--merge や件名の書き替えで仕事名が替わっても同じ一枚を指す）。無ければ名から
function frameFile(at, job) {
  const base = frameName(at, ''); if (!base) { return null; }
  try { const hit = fs.readdirSync(LD).filter(n => n === base + '.txt' || (n.indexOf(base + '-') === 0 && /\.txt$/.test(n))).find(n => { const o = parseSteps(rd(LD + '/' + n) || ''); return o.frames[0] === at && o.job === String(job || ''); }); if (hit) { return LD + '/' + hit; } } catch (e) { }
  return LD + '/' + frameName(at, job) + '.txt';
}
function sleepMs(ms) { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (e) { const t = Date.now() + ms; while (Date.now() < t) { } } }
const HELD = new Map();   // 錠の道 → 重ねて取った数（同じ手の中では取り直さない）
let RETRY = 0;            // rename を出し直した数（記録に出す）
function lockTake(p) {
  const lp = p + '.lock'; if (HELD.has(lp)) { HELD.set(lp, HELD.get(lp) + 1); return; }
  const until = Date.now() + 10000;
  for (;;) {
    try { const fd = fs.openSync(lp, 'wx'); try { fs.writeSync(fd, process.pid + '\t' + new Date().toISOString() + '\n'); } finally { fs.closeSync(fd); } HELD.set(lp, 1); return; }
    catch (e) {
      if (!/^(EEXIST|EPERM|EBUSY|EACCES)$/.test(e.code)) { throw e; }
      let age = -1; try { age = Date.now() - fs.statSync(lp).mtimeMs; } catch (e2) { continue; }   // 消えた＝すぐ取り直す
      if (age > 30000) {   // 古い錠：名を替えて退ける（替えられた一人だけが取り直す）
        const gone = lp + '.stale-' + process.pid; try { fs.renameSync(lp, gone); try { fs.unlinkSync(gone); } catch (e3) { } } catch (e3) { }
        continue;
      }
      if (Date.now() > until) { throw new Error('錠が10秒取れない：' + lp); }
      sleepMs(50);
    }
  }
}
function lockFree(p) { const lp = p + '.lock'; const n = HELD.get(lp); if (!n) { return; } if (n > 1) { HELD.set(lp, n - 1); return; } HELD.delete(lp); try { fs.unlinkSync(lp); } catch (e) { } }
process.on('exit', () => { for (const lp of HELD.keys()) { try { fs.unlinkSync(lp); } catch (e) { } } HELD.clear(); });
function renameRetry(t, p) { const waits = [20, 40, 80, 160, 320]; for (let i = 0; ; i++) { try { fs.renameSync(t, p); return; } catch (e) { if (!/^(EPERM|EBUSY|EACCES)$/.test(e.code) || i >= waits.length) { throw e; } RETRY++; sleepMs(waits[i]); } } }

// ---- 引数 ----
const argv = process.argv.slice(2), ev = argv[0] || '';
const pos = [], opt = {};
for (let i = 1; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--off' && ev === 'shirushi') { opt.off = true; continue; }   // 枠 1123：shirushi の --off は値を取らない（後ろの --why などを食わない）
  if (/^--(dry|merge|force|swap|undo|all|urgent|json)$/.test(a)) { opt[a.slice(2)] = true; }   // 枠 760：--json（inbox-batch）は値を取らない
  else if (/^--/.test(a)) { opt[a.slice(2)] = argv[i + 1] === undefined ? '' : argv[i + 1]; i++; }
  else { pos.push(a); }
}
const DRY = !!opt.dry;

// ---- 段の台帳 ----
//   形：「仕事: 名」「枠: 刻・刻」のあと「[ ]／[x]／[雲]／[決] 字」の行。ほかの行（空行・注釈）はそのまま残す。
function parseSteps(txt) {
  const o = { job: '', frames: [], rows: [], other: [], split: '' };
  String(txt || '').replace(/^\uFEFF/, '').split(/\r?\n/).forEach(l => {
    const z = l.trim(); let m;
    if ((m = /^仕事:[ 　]*(.*)$/.exec(z))) { o.job = m[1].trim(); }
    else if ((m = /^枠:[ 　]*(.*)$/.exec(z))) { o.frames = splitFrames(m[1]); }
    else if ((m = /^割り:[ 　]*(.*)$/.exec(z))) { o.split = m[1].trim(); }   // 枠 551：割った形（N本：どこで割ったか／順：順に回す段と訳）か「割らない：訳」
    else if ((m = /^司令:[ 　]*(.*)$/.exec(z))) { o.shirei = m[1].trim(); }   // 枠 553：司令塔の返し「モデル｜割り方の一行」
    else if ((m = /^働き:[ 　]*(.*)$/.exec(z))) { (o.hataraki = o.hataraki || []).push(m[1].trim()); }   // 枠 553：「名｜モデル｜何を｜始HH:MM｜分｜状（走・済・落）」
    else if ((m = /^回し:[ 　]*(.*)$/.exec(z))) { o.route = m[1].trim(); }
    else if ((m = /^つながり:[ 　]*(.*)$/.exec(z))) { o.tsunagari = m[1].trim(); }   // 枠 983（棚 #91）：受けた時の frame-owner の判じ「同じ所＝…／後＝…／無し＝並べる｜状態｜書き物｜HH:MM」
    else if ((m = /^見込み自動:[ 　]*(.*)$/.exec(z))) { o.est = m[1].trim(); }   // 枠 761：frame-in が --mikomi 無しで出した見込みと式の一行
    else if ((m = /^急ぎ:[ 　]*(.*)$/.exec(z))) { o.urgent = m[1].trim(); }   // 枠 754：急ぎで割り込んだ一行（預けた仕事とどこまで）   // 枠 734 段5：受け取りの振り分けの判じ「判じ｜訳｜HH:MM」（窓・働き手へ回せる・待つ・雲へ）
    else if ((m = /^\[( |x|X|雲|決|刻|下)\][ 　]*(.*)$/.exec(z))) { o.rows.push({ k: m[1] === 'X' ? 'x' : m[1], t: m[2] }); }   // 枠 746：[刻] は「YYYY-MM-DD HH:MM｜段の字」。刻が来るまで残りに数えない
    else if (z) { o.other.push(l); }
  });
  return o;
}
function splitFrames(s) { return String(s || '').split(/[・,、]/).map(x => x.trim()).filter(x => /^20[0-9]{2}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$/.test(x)); }
function fmtSteps(o) {
  const ls = [];
  if (o.job) { ls.push('仕事: ' + o.job); }
  if (o.frames.length) { ls.push('枠: ' + o.frames.join('・')); }
  // 枠 842（2026-12-17 本人「数字を書く時は漢字にするな」）：パネルに出る割り・司令・段の字は書く時に算用数字へ（kansuji.js）
  const K842 = (t) => { try { return require(path.join(HERE, 'kansuji.js')).toArabic(String(t)).text; } catch (e) { return t; } };
  if (o.split) { ls.push('割り: ' + K842(o.split)); }
  if (o.shirei) { ls.push('司令: ' + K842(o.shirei)); }
  if (o.route) { ls.push('回し: ' + o.route); }
  if (o.tsunagari) { ls.push('つながり: ' + K842(o.tsunagari)); }   // 枠 983（棚 #91）
  if (o.urgent) { ls.push('急ぎ: ' + o.urgent); }
  if (o.est) { ls.push('見込み自動: ' + o.est); }
  (o.hataraki || []).forEach(h => ls.push('働き: ' + h));
  o.rows.forEach(r => ls.push('[' + r.k + '] ' + K842(r.t)));
  o.other.forEach(l => ls.push(l));
  return ls.join('\n') + '\n';
}
function stepsFromOpt(s, fallback) {
  const list = String(s || '').split('|').map(x => x.trim()).filter(Boolean);
  if (!list.length && fallback) { list.push(fallback); }
  return list.map(x => { let m; if ((m = /^決[:：](.*)$/.exec(x))) { return { k: '決', t: m[1].trim() }; } if ((m = /^雲[:：](.*)$/.exec(x))) { return { k: '雲', t: m[1].trim() }; } if ((m = /^x[:：](.*)$/.exec(x))) { return { k: 'x', t: m[1].trim() }; } return { k: ' ', t: x }; });
}
// 枠 746：[刻] の段（刻を待つ段）は、刻が来るまで残りに数えない。刻が来たら [ ] と同じに数える。
const tokiAt = r => { const m = /^([0-9]{4}-[0-9]{2}-[0-9]{2})(?:[ T]([0-9]{1,2}:[0-9]{2}))?/.exec(String(r.t || '')); if (!m) { return 0; } const t = Date.parse(m[1] + 'T' + (m[2] ? (m[2].length === 4 ? '0' + m[2] : m[2]) : '00:00') + ':00+09:00'); return isFinite(t) ? t : 0; };
const tokiDue = r => r.k === '刻' && tokiAt(r) <= Date.parse(NOW.replace(' ', 'T') + '+09:00');
const pending = o => o.rows.filter(r => r.k !== 'x' && (r.k !== '刻' || tokiDue(r)));
// 枠 856（12-17 本人「件名が、窓が実際にやっている仕事と違って見える」）：枠をまとめた仕事の件名は「枠 847・848・849：今：<次の段>」。
//   前（枠 二百四）は最後に含めた枠の頭に替えていたので、847 の段を作っている間も「枠 849：…」と出た。番号は含めた枠を全部、字は今やっている段（最初の [ ]）。段が無ければ最後に含めた枠の頭
function mergeTitle(o, extraHead) {
  const nums = [], add = (t) => { const m = /^枠[ ]*([0-9]{3,4}(?:[・〜][0-9]{3,4})*)/.exec(String(t || '')); if (m) { m[1].split('・').forEach(n => { if (nums.indexOf(n) < 0) { nums.push(n); } }); } };
  add(o.job); add(extraHead);
  const nx = (o.rows.find(r => r.k === ' ') || {}).t || '';
  const body = nx ? '今：' + nx : String(extraHead || o.job || '').replace(/^枠[^：]*：/, '');
  return ((nums.length ? '枠 ' + nums.join('・') + '：' : '') + body).slice(0, 120);
}
// 枠 734 段3：「次」は最初の [ ] の段。[決]・[雲] は消さず残すが列の頭に置かない（飛ばして次の [ ] へ）。[ ] が無ければ残りの待ちの段の最初
const nextOpen = o => o.rows.find(r => r.k === ' ') || null;
const nextOf = o => nextOpen(o) || pending(o)[0] || null;
// 枠 760：「やらない」にした段＝[x] で字の頭が【やらない …】。済んだ段と同じく残りに数えない（読み手の形は替えない）
const isDropped = r => r.k === 'x' && /^【やらない/.test(String(r.t || ''));
const waitTally = o => { const k = o.rows.filter(r => r.k === '決').length, c = o.rows.filter(r => r.k === '雲').length, h = o.rows.filter(r => r.k === '下').length; return [k ? '[決]' + k : '', c ? '[雲]' + c : '', h ? '[下]' + h : ''].filter(Boolean).join('・'); };   // 枠 1002：[下]＝下請けが作っている段
// 枠 1002：段と下請けを結ぶ印。窓の注の「（手：…）」と取り違えないよう、機械の印は〔〕で囲む。
//   step-hand が「[下] 字〔手：<鍵>・渡し MM-DD HH:MM〕」にし、hand-end（ura-sub.js の SubagentStop の鉤だけが呼ぶ）が
//   「[ ] 字〔手：<鍵> 終わった MM-DD HH:MM・次は裏取り〕」に戻す（[x] にはしない・裏取りも公開も済にしない）。鍵＝下請けの agent_id か Agent の description。
//   当てるのは [下] の段の、字の最後の〔手：…・渡し …〕一つだけ。
const HAND_MARK_G = /〔手：([^〕]*?)・渡し ([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2})〕/g;
const HAND_END_G = /〔手：([^〕]*?) 終わった ([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2})・次は裏取り〕/g;
const HAND_STALE_MIN = 10, HAND_LONG_MIN = 60;   // 終わった後 10 分次の手が無い／[下] のまま 60 分（下請けの一段の見込みの上の方・作法48 の「一つの段が10分を超えたら割り直す」の 6 倍）
function lastMatch(re, s) { re.lastIndex = 0; let m, last = null; while ((m = re.exec(String(s || '')))) { last = m; } re.lastIndex = 0; return last; }
function handMark(r) { return r && r.k === '下' ? lastMatch(HAND_MARK_G, r.t) : null; }
function handEndMark(r) { return r && r.k !== 'x' ? lastMatch(HAND_END_G, r.t) : null; }
function handKeyOk(s) { return String(s || '').replace(/[〔〕（）()｜|・\r\n\t]/g, ' ').replace(/[ 　]+/g, ' ').trim().slice(0, 60); }
function stampOf(sec) { const d = new Date((sec + 9 * 3600) * 1000).toISOString(); return d.slice(5, 7) + '-' + d.slice(8, 10) + ' ' + d.slice(11, 16); }
function markMs(m, nowMs, y) { let t = Date.parse(y + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':00+09:00'); if (t > nowMs + 60000) { t = Date.parse((y - 1) + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':00+09:00'); } return t; }
// 枠 1002 2 回目：fmtSteps の K842 が段の字ごと〔手：<鍵>〕の漢数字も算用数字に替える（「四回目の裏取り」→「4回目の裏取り」）。鉤の description は替わっていないので、両方を同じに替えてから比べる
function handK842(t) { try { return require(path.join(HERE, 'kansuji.js')).toArabic(String(t)).text; } catch (e) { return String(t); } }
function descHit(k, desc) {   // description は ura-sub が 40 字で切り「…」を付ける。返しは 'exact'（ぴったり）・'cut'（切れた字の当たり）・false
  const d = String(desc || '').trim(); if (!k || !d) { return false; } const kd0 = handKeyOk(d), kd = handK842(kd0); k = handK842(k);
  if (k === kd) { return 'exact'; }
  // 枠 1002 3 回目：40 字の切れ目が漢数字の途中（「第十二」が「第十…」）や数えの言葉の前（「三つ」が「三…」）だと、替えた字が鍵と食い違う。切れ目の漢数字は外してから替えて頭を比べる
  if (/…$/.test(kd0)) {
    const body = kd0.replace(/…$/, ''), tail = (/[〇一二三四五六七八九十百千]+$/.exec(body) || [''])[0], dh = handK842(body.slice(0, body.length - tail.length));
    if (!(dh.length >= 6 && k.indexOf(dh) === 0)) { return false; }
    if (!tail) { return 'cut'; }
    // 枠 1002 4 回目：外した漢数字の示す範囲（「十」→10〜19・「二十」→20〜29・「三百四」→304・340〜349）に鍵の数が入る時だけ当てる。範囲が決められない時は当てない（60 分の【黄】が拾う）
    const n = /^[0-9]+/.exec(k.slice(dh.length)); if (!n || /〇/.test(tail)) { return false; }
    const kj = handKanji(Number(n[0])); return kj && kj.indexOf(tail) === 0 ? 'cut' : false;
  }
  return false;
}
function handKanji(v) {   // 1〜9999 を漢数字に（十・百・千の頭の一は書かない）。範囲の外は ''
  if (!(v >= 1 && v <= 9999) || v !== Math.floor(v)) { return ''; }
  const D = '〇一二三四五六七八九', U = [[1000, '千'], [100, '百'], [10, '十']]; let s = '';
  U.forEach(([u, c]) => { const q = Math.floor(v / u) % 10; if (q) { s += (q === 1 ? '' : D[q]) + c; } });
  return s + (v % 10 ? D[v % 10] : '');
}
function handStale(o, nowStr0, ended) {   // 【黄】に出す段：終わった後 10 分次の手が無い／[下] のまま 60 分／ura-ended.json に載った手の [下]
  const nowMs = Date.parse(String(nowStr0).replace(' ', 'T') + '+09:00'), y = Number(String(nowStr0).slice(0, 4)), out = [];
  o.rows.forEach((r, i) => {
    const t = String(r.t || ''), e = handEndMark(r), h = handMark(r);
    if (e && !h) { const min = Math.floor((nowMs - markMs(e, nowMs, y)) / 60000); if (min >= HAND_STALE_MIN) { out.push({ i: i + 1, kind: 'end', min, key: e[1], hm: e[4] + ':' + e[5], t: t.replace(HAND_END_G, '').trim() }); } return; }
    if (!h) { return; }
    const at = markMs(h, nowMs, y), min = Math.floor((nowMs - at) / 60000), en = ended && ended[h[1]];
    if (en && Number(en.at) * 1000 >= at - 60000) { out.push({ i: i + 1, kind: 'ended', min, key: h[1], hm: h[4] + ':' + h[5], word: String(en.word || en.status || '終'), t: t.replace(HAND_MARK_G, '').trim() }); return; }
    if (min >= HAND_LONG_MIN) { out.push({ i: i + 1, kind: 'long', min, key: h[1], hm: h[4] + ':' + h[5], t: t.replace(HAND_MARK_G, '').trim() }); }
  });
  return out;
}

// ---- 枠 734 段1：取りかかりの記録（frame-flow.tsv・足すだけ）。今の表示と job-sync.log は変えない ----
//   列：刻／出来事（frame-in・resume・step-done・card-out）／枠の番号／枠の印（受け取りの刻）／取りかかりの刻／段（済/全部）／回し／仕事
//   取りかかり＝その枠が窓の今の一枠（写し）になった最初の刻。同じ枠（印＋番号）の二度目からは最初の刻を引き継ぐ。
//   w716-flow.js は「受け取り→取りかかり」＝列5−列4、「取りかかり→札」＝card-out の行の列1−列5 で測れる。
const FLOW = ROOT + '/frame-flow.tsv';
// 枠 794：戻す順と脇へ置く決め（job-order.js）。flowRows は frame-flow.tsv の行
const JO = require(require('path').join(__dirname, 'job-order.js'));
// 枠 996（v378）：返事パネルの「先に」（yoshi-btn-recv.js の sakini が書く sakini-front.json・1 日まで）が名指した枠が、まだ順番待ち（orders-count.js の waitList）にいる時だけ
//   {no, atS, head, at}。queue-next.js の寄せと同じ決め。next と card-out の「次は何か」で job-order の advise に渡し、預けの古さより先に出す。読めない・名指しが無い時は null
function sakiniFront(nowS) { try { return JO.frontOf(ROOT, require(REPO + '/orders-count.js'), rd(F.orders) || '', rd(F.note) || '', nowS); } catch (e) { return null; } }   // 裏取り 3：読みと除き方は job-order.js の frontOf・waitsOf 一つ（count の waits と同じ）
const frontLine = f => '次は順番待ちの枠 ' + f.no + ' を先に（返事パネルの「先に」）：' + f.at + ' ' + f.head + '＝ frame-in で受ける';
const flowRows = () => { try { return require('fs').readFileSync(FLOW, 'utf8').split(/\r?\n/).map(l => l.split('\t')).filter(c => c.length >= 3); } catch (e) { return []; } };
const FLOW_HEAD = ['刻', '出来事', '枠の番号', '枠の印', '取りかかり', '段', '回し', '仕事'].join('\t');
function flowFirstStart(at, no) {
  let hit = ''; String(rd(FLOW) || '').split(/\r?\n/).forEach(l => { if (hit) { return; } const c = l.split('\t'); if (c[3] === at && String(c[2] || '') === String(no || '') && c[4]) { hit = c[4]; } });
  return hit;
}
function flowRow(evName, at, no, start, o, route) {
  const sd = o ? (o.rows.filter(r => r.k === 'x').length + '/' + o.rows.length) : '';
  return [NOW, evName, no ? String(no) : '', at || '', start || '', sd, route || '', String((o && o.job) || '').slice(0, 80)].map(x => String(x).replace(/[\t\r\n]/g, ' ')).join('\t');
}
const flowQ = [];   // 書き込みが通った後に足す行
// 枠 925：刻の字→秒／今の仕事の残りの分（控えの見込みを、残りの段の割合で減らす）
function sec9(s) { return Math.floor(Date.parse(String(s).replace(' ', 'T') + '+09:00') / 1000); }
function restMin9(n, o) { const m = /^([0-9]+)/.exec(String(noteGet(n, '見込み') || '')), left = o.rows.filter(r => r.k !== 'x').length; return m && left ? Math.max(1, Math.round(Number(m[1]) * left / Math.max(1, o.rows.length))) : 0; }

// ---- 控え ----
//   欄の行（「名: 値」）で区切り、続きの行はその欄に付ける。知らない頭の行も前の欄の続きとして残す。
const KEYS = ['開始', '枠', '件名', '印', '種類', '見込み', '待ち', '外待ち', '完了', 'ファイル', '実測', '実機', '未検収', '版', 'そのまま'];
const KEY_RE = new RegExp('^(' + KEYS.join('|') + ')[:：][ 　]?(.*)$');
function parseNote(txt) {
  const raw = String(txt || ''), bom = raw.charCodeAt(0) === 0xFEFF;
  const blocks = []; let raw2 = false;
  raw.replace(/^\uFEFF/, '').split(/\r?\n/).forEach(l => {
    const m = raw2 ? null : KEY_RE.exec(l);
    if (m) { blocks.push({ k: m[1], v: m[2], more: [] }); if (m[1] === 'そのまま') { raw2 = true; } }
    else if (blocks.length) { blocks[blocks.length - 1].more.push(l); }
    else if (l.trim()) { blocks.push({ k: '', v: l, more: [] }); }
  });
  blocks.forEach(b => { while (b.more.length && !b.more[b.more.length - 1].trim()) { b.more.pop(); } });
  return { bom, blocks };
}
function noteGet(n, k) { const b = n.blocks.find(x => x.k === k); return b ? [b.v].concat(b.more).join('\n') : null; }
function noteSet(n, k, v) {   // v が null なら外す。複数行の値は一行目と続きに割る
  const i = n.blocks.findIndex(x => x.k === k);
  if (v === null || v === undefined) { if (i >= 0) { n.blocks = n.blocks.filter(x => x.k !== k); } return; }
  const ls = String(v).split(/\r?\n/), b = { k, v: ls[0], more: ls.slice(1) };
  if (i >= 0) { n.blocks[i] = b; n.blocks = n.blocks.filter((x, j) => j === i || x.k !== k); return; }
  const order = KEYS.indexOf(k); let at = n.blocks.length;   // 欄の決まった並びの位置へ差す
  for (let j = 0; j < n.blocks.length; j++) { const oj = KEYS.indexOf(n.blocks[j].k); if (oj > order) { at = j; break; } }
  n.blocks.splice(at, 0, b);
}
function fmtNote(n) {
  const ls = [];
  n.blocks.forEach(b => { ls.push(b.k ? (b.k + ': ' + b.v) : b.v); b.more.forEach(x => ls.push(x)); });
  return (n.bom ? '\uFEFF' : '') + ls.join('\n') + '\n';
}
// 控えの「件名」「枠」を段の台帳に揃える（どの出来事でも最後に掛ける）
//   枠の欄＝今の仕事の枠＋預けた仕事の枠（着手したが段が残る＝順番待ちではない）。札を出す時（card-out）だけ今の仕事の枠だけにする
//   （見張りが札を出した後に ledger-close.js が控えの「枠:」で枠を済にするので、預けた枠を済にしない）。
function alignNote(n, st, withStack) {
  if (st.job) { noteSet(n, '件名', st.job.slice(0, 120)); }
  const fr = st.frames.slice(); if (withStack) { stack.forEach(j => (j.frames || []).forEach(x => { if (fr.indexOf(x) < 0) { fr.push(x); } })); }
  noteSet(n, '枠', fr.length ? fr.join('・') : null);
  if (noteGet(n, '待ち') === null) { noteSet(n, '待ち', 'なし'); }   // 待ちの行は省かない（作法25）
}
/* 枠 975・950 の詰まり番（2026-12-22）：裏取りの不合格で足す二段（直す＋裏取りし直す）の分。ura-log.tsv の「不合格の行 → 同じ枠の次の裏取りの行」の分の上側 3/4。
   90分超は預けの間と見て除く。3 件未満は 30分。card-out の不合格と resume（park で戻る時も）が使う。戻し方：job-sync.js.bak-20261222-mikomi */
function uraFixMin() {
  let min = 30, why = '実測が 3 件未満なので 30分';
  try {
    const rowsU = String(rd(ROOT + '/ura-log.tsv') || '').split(/\r?\n/).map(l => l.split('\t')).filter(c => c.length >= 3 && /^[0-9]{4}-/.test(c[0])), tsU = s => new Date(String(s).replace(' ', 'T')).getTime() / 60000, gaps = [];
    rowsU.forEach((c, i) => { if (c[2] !== '不合格') { return; } const nx = rowsU.slice(i + 1).find(d => d[1] === c[1]); if (!nx) { return; } const g = tsU(nx[0]) - tsU(c[0]); if (g > 0 && g <= 90) { gaps.push(g); } });
    gaps.sort((a, b) => a - b);
    if (gaps.length >= 3) { min = Math.ceil(gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * 3 / 4))]); why = 'ura-log の直し＋裏取りし直しの実測 ' + gaps.length + ' 件の上側 3/4（' + gaps.map(g => Math.round(g)).join('・') + '分）'; }
  } catch (e) { }
  return { min, why };
}
function isUraRow(r) { return !!r && r.k === ' ' && /^裏取り(の不合格を直す|をし直す)/.test(String(r.t || '')); }
function mikomiOf(v) { const s = String(v === undefined ? '' : v).trim(); if (!s) { return null; } if (/^[0-9]+$/.test(s)) { return s + '分'; } if (/^[0-9]+分$/.test(s) || s === '不明') { return s; } die(2, '見込みは分の数か「不明」で（' + s + '）'); }
const unWait = s => String(s || '').replace(/(本人の(直接の)?)?(許可|ヨシ)待ち/g, '許可済 ' + HM);

// 控えに、まだ札になっていない完了があるか（state-decide.js・note-baseline.ps1 と同じ見方：控えが最後の札より新しく、完了の頭40字が直近の札に無い）
// 枠 百四十八（2026-11-22）：次の枠への着手を札の公開から切り離す。札になっていない「完了:」があっても frame-in・resume は断らず、
//   その札を控え（card-outbox.jsonl・足すだけ）へ移して先へ進む。見張り（watch-notify.ps1）が控えの「済みでない札」を 4分たてば必ず出し直す（窓は待たない）。
//   札の本文は控えの 件名・完了・ファイル・実測・実機。移したら、新しい仕事の控えからは完了などが退けられる（work-note-prev.txt にも残る）。
function outboxUnsent(noteObj) {
  const get = k => { const v = noteGet(noteObj, k); return v && String(v).trim() ? String(v).trim() : ''; };
  const parts = []; const subj = get('件名'); if (subj) { parts.push(subj); parts.push(''); }
  ['完了', 'ファイル', '実測', '実機'].forEach(k => { const v = get(k); if (v) { parts.push(k + ': ' + v); } });
  const title = '✅ 終わりました（返事不要）', body = parts.join('\n');
  const cid = 'c' + Math.floor(Date.now() / 1000) + '-' + Math.floor(Math.random() * 99999);
  const b64 = t => Buffer.from(String(t), 'utf8').toString('base64');
  const r = cp.spawnSync(process.execPath, [ROOT + '/card-outbox.js', 'add', cid, b64(title), b64(body), 'done'], { env: Object.assign({}, process.env, process.env.CO_FILE ? {} : { CO_FILE: ROOT + '/card-outbox.jsonl' }), timeout: 15000, windowsHide: true, encoding: 'utf8' });
  return { id: cid, ok: r.status === 0 };
}

// 枠 百四十五（2026-11-22）：訊く事が「終わりました」の札に埋もれる件。card-out --ask <問い> で、問いを終わりの札から切り出して別の🙋ヨシしてくださいの札にする。
//   ＊印（作法26）：yMMDD-HHmm（今の刻から・同じ印があれば -2・-3）。yoshi-open.tsv に「印／立てた時刻／件名／待ち先（問い）」の一行を足す（落とすのは受け取り側）。
//   ＊終わりの札（完了:）には「問いは 印〇〇 へ」とだけ残る。問いの札は控え（card-outbox・状態 ask）へ足し、見張りが出す（4分たてば必ず）。
//   ＊控えの「待ち:」は「なし」のまま（ヨシ待ちで止まるのではない＝順番待ちの続きは止めない）。
function newAskMark(nowStr) {
  const rows = String(rd(ROOT + '/yoshi-open.tsv') || '').split('\n').map(l => l.replace(/^\uFEFF/, '').split('\t')[0].trim()).filter(Boolean);
  const m = /^[0-9]{4}-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2})/.exec(nowStr);
  const base = 'y' + (m ? m[1] + m[2] + '-' + m[3] + m[4] : '0000-0000');
  let mk = base, i = 1; while (rows.indexOf(mk) >= 0) { i++; mk = base + '-' + i; }
  return mk;
}
// 枠 三百八十六（2026-11-27）：ヨシ待ちの印の関所。問いの札は「問い：（平たい一文）」「推し：ヨシを送る|直して|後で|やめる」の行（推しが直しての時は「直しの案：」の行も）が揃った時だけ立てる。
//   返り＝足りない物の一覧（空なら通す）。コロンは半角でも全角でもよい。同じ決まりが watch-notify.ps1 の Test-AskCard にもある（片方だけ直さない）。
const askMissing = require(fs.existsSync(ROOT + '/card-gate.js') ? ROOT + '/card-gate.js' : __dirname + '/card-gate.js').askMissing;   // 枠 四百三十八：確かめは card-gate.js の一か所
function pushAsk(mark, subj, ask) {
  const oneLine = String(ask).replace(/[\r\n\t]+/g, ' ').trim();
  // パネル（ybOshi）は「推し：」「直しの案：」を全角コロンで読むので、札の本文では全角に揃える
  const askBody = String(ask).replace(/\r/g, '').trim().replace(/^[ \t　]*(問い|推し|直しの案)[:：][ \t　]*/gm, (m0, k) => k + '：');
  const p = ROOT + '/yoshi-open.tsv'; let cur = rd(p) || '';
  const eol = cur.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
  if (cur && !cur.endsWith('\n')) { cur += eol; }
  fs.writeFileSync(p, cur + [mark, NOW, String(subj || '').replace(/[\r\n\t]+/g, ' '), oneLine, 'own=' + String(subj || '').split('：')[0].trim() + '|ask'].join('\t') + eol);
  const title = '🙋 ヨシしてください';
  const body = (subj ? subj + '\n' : '') + '印: ' + mark + '\n' + askBody + '\n返し方：「' + mark + ' にヨシ」と送れば、その問いへのヨシとして通る（別の指示で答えてもよい）';
  const cid = 'c' + Math.floor(Date.now() / 1000) + '-a' + Math.floor(Math.random() * 99999);
  const b64 = t => Buffer.from(String(t), 'utf8').toString('base64');
  const r = cp.spawnSync(process.execPath, [ROOT + '/card-outbox.js', 'add', cid, b64(title), b64(body), 'ask'], { env: Object.assign({}, process.env, process.env.CO_FILE ? {} : { CO_FILE: ROOT + '/card-outbox.jsonl' }), timeout: 15000, windowsHide: true, encoding: 'utf8' });
  return { id: cid, ok: r.status === 0 };
}
function doneKeyBody(s) { s = String(s || ''); const s0 = s; for (let g = 0; g < 8 && /^(司令塔|刻|袋|割った形|裏取り)：/.test(s); g++) { let d = 0, cut = -1; for (let i = 0; i < s.length; i++) { const ch = s.charAt(i); if (ch === '（' || ch === '(') { d++; } else if ((ch === '）' || ch === ')') && d > 0) { d--; } else if (ch === '。' && d === 0) { cut = i; break; } } if (cut < 0) { break; } s = s.slice(cut + 1).replace(/^[\s　]+/, ''); } return s; }   // 枠 983（棚 #103）：完了の頭の機械の字を外した本文（watch-notify.ps1 の Get-DoneKeyBody と同じ形）
/* 枠 983（棚 #103・裏取りの直し）：「もう出た札か」を見る鍵。完了の欄（続きの行まで）を空白一つにつなぎ、頭の機械の字を外して 40 字。外した残りが 12 字未満（機械の字だけの完了）なら、
   完了の頭 40 字と件名の頭 40 字の両方が本文に有る時だけ「もう出た」（件名が無ければ完了の頭 200 字）。watch-notify.ps1 の Get-DoneSentKeys と同じ字を返す。戻し方：job-sync.js.bak-20261223-w983-103b */
function doneSentKeys(done, subj) { const d = String(done || '').replace(/\s+/g, ' ').trim(), s = doneKeyBody(d); if (s.length >= 12) { return [s.slice(0, 40)]; } const j = String(subj || '').replace(/\s+/g, ' ').trim(); return j ? [d.slice(0, 40), j.slice(0, 40)] : [d.slice(0, 200)]; }
function noteUnsent(noteTxt) {
  const n = parseNote(noteTxt), done = noteGet(n, '完了'); if (!done || !done.trim()) { return false; }
  const keys = doneSentKeys(done, noteGet(n, '件名'));   // 枠 983（棚 #103）：頭 40 字のままだと別の枠の札と頭（司令塔：…）が同じで「もう出た」と見誤る（枠 945 の札が 949 の札と合って出なかった）
  const sent = rd(F.sent) || ''; const ls = sent.split(/\r?\n/).filter(Boolean).slice(-100);
  for (const l of ls) { const c = l.split('\t'); if (c[2]) { try { const body = Buffer.from(c[2], 'base64').toString('utf8').replace(/\s+/g, ' '); if (keys.every(k => body.indexOf(k) >= 0)) { return false; } } catch (e) { } } }
  return true;
}

// ---- 行ごとの当て（台帳・受信箱：見張りが同じ間に足した行を壊さない） ----
function linePatch(origTxt, newTxt, curTxt) {
  if (curTxt === origTxt) { return newTxt; }
  const a = origTxt.split('\n'), b = newTxt.split('\n');
  if (a.length !== b.length) { return null; }   // 行を足す・消す当ては作らない（この台本は行を足さない）
  let c = curTxt.split('\n');
  for (let i = 0; i < a.length; i++) { if (a[i] !== b[i]) { const j = c.indexOf(a[i]); if (j < 0) { return null; } c[j] = b[i]; } }
  return c.join('\n');
}

// ---- 既存の道を一時の置き場で回す ----
function tmpDir() { const d = path.join(os.tmpdir(), 'koushu-jobsync-' + process.pid + '-' + Date.now()); fs.mkdirSync(d, { recursive: true }); return d; }
function rmDir(d) { try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { } }
function bridgeRename(ordersTxt, at, head) {   // bridge-ledger.js <刻> <頭の一行> を写しに対して
  // 枠 973（裏取り 1 回目の直し）：bridge-ledger.js は「刻が at・項目に 頭：橋」の行がちょうど一つの時だけ書き、ほかは何も書かずに 1 で終わる。
  //   その行が一つでない時は、1MB の写しを一時の置き場に書いて子を起こす（窓の手で 2〜3 秒・書いたばかりの写しの読みが遅い）のをやめ、同じ「書かずに 1」を返す
  const hit = String(ordersTxt || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => { const c = l.split('\t'); return c.length >= 4 && c[0] === at && /頭：橋/.test(c[2]); }).length;
  if (hit !== 1) { return { txt: ordersTxt, msg: '該当の行が ' + hit + ' 件（橋の行は一件のはず）', code: 1 }; }
  const d = tmpDir(); const f = path.join(d, 'orders-open.tsv');
  try {
    fs.writeFileSync(f, ordersTxt);
    // 枠 983（棚 #123）：台帳は写し（f）に書くが、門（枠 960）が見る読みの控え・受領の印は本物の置き場（HERE）で判ずる。前は BL_LEDGER だけを渡し、門が空の一時の置き場を読んで毎回「30分以内の読みが無い」で止まり、名替えが書かれなかった
    const r = cp.spawnSync(process.execPath, [HERE + '/bridge-ledger.js', at, head], { env: Object.assign({}, process.env, { BL_LEDGER: f, BL_STATE: process.env.JS_BL_STATE || HERE }, DRY ? { BL_BELL: path.join(d, 'bell-noframe.json') } : {}), encoding: 'utf8', timeout: 30000 });
    return { txt: fs.readFileSync(f, 'utf8'), msg: String(r.stdout || '').trim(), code: r.status };
  } finally { rmDir(d); }
}
function ledgerClose(ordersTxt, noteTxt, frames, title) {   // ledger-close.js <札の題> を写しに対して（frames-in.jsonl は今の仕事の枠の行だけ写す）
  const d = tmpDir();
  try {
    fs.writeFileSync(path.join(d, 'orders-open.tsv'), ordersTxt);
    fs.writeFileSync(path.join(d, 'work-note.txt'), noteTxt);
    const fr = []; const all = rd(F.frames) || '';
    frames.forEach(at => { const key = '"at":"' + at + '"'; const i = all.indexOf(key); fr.push(i >= 0 ? '{' + key + '}' : '{"at":"(無し)' + at + '"}'); });
    fs.writeFileSync(path.join(d, 'frames-in.jsonl'), fr.join('\n') + '\n');
    const r = cp.spawnSync(process.execPath, [HERE + '/ledger-close.js', title], { env: Object.assign({}, process.env, { LC_ROOT: d.replace(/\\/g, '/'), LC_NOTE: '' }), encoding: 'utf8', timeout: 30000 });
    return { txt: fs.readFileSync(path.join(d, 'orders-open.tsv'), 'utf8'), log: rd(path.join(d, 'ledger-close.log')) || '', code: r.status };
  } finally { rmDir(d); }
}
// 枠 百三十五（2026-11-22）：引き継ぎ先。後の枠が前の行（「〇〇の②」等）を引き継ぐ時、前の行の状態を「未了：引き継ぎ先 <後の枠の刻>」にし、
//   後の枠が閉じた時（card-out）に前の行も一緒に済にする。引き継ぎ先のある行は順番待ちに数えない（orders-count.js の waitRows が外す）。
function handoverMark(ordersTxt, fromAts, at) {
  let n = 0; const set = new Set(fromAts);
  const out = String(ordersTxt || '').split('\n').map(l => { const c = l.replace(/\r$/, '').split('\t'); if (c.length >= 4 && set.has(c[0]) && /^未了/.test(c[3]) && c[0] !== at) { c[3] = '未了：引き継ぎ先 ' + at; n++; return c.join('\t') + (l.endsWith('\r') ? '\r' : ''); } return l; }).join('\n');
  return { txt: out, n };
}
function handoverClose(ordersTxt, frames) {
  let n = 0; const set = new Set(frames);
  const out = String(ordersTxt || '').split('\n').map(l => { const c = l.replace(/\r$/, '').split('\t'); const m = c.length >= 4 && /^未了：引き継ぎ先 (20[0-9]{2}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2})/.exec(c[3]); if (m && set.has(m[1])) { c[3] = '済（引き継ぎ先 ' + m[1] + ' の札で）'; n++; return c.join('\t') + (l.endsWith('\r') ? '\r' : ''); } return l; }).join('\n');
  return { txt: out, n };
}
// 枠 百三十五の二（2026-11-22）：見込みを直近の実測の中央値から出す。実測＝job-sync.log の「frame-in」から次の「card-out」までの分（仕事ごと）。
//   frame-in が見込みを書く時に、直近の中央値と並べて、長過ぎれば知らせる。中央値は 5分きざみに丸める。
function recentActuals(max) {
  const lg = rd(F.log) || ''; const rows = lg.split('\n').map(l => l.split('\t')).filter(c => c.length >= 3 && /^20[0-9]{2}-/.test(c[0]));
  const out = []; let open = null;
  rows.forEach(c => {
    const t = Date.parse(c[0].replace(' ', 'T')); if (!(t > 0)) { return; }
    if (c[1] === 'frame-in') { if (!open) { open = t; } }
    else if (c[1] === 'card-out' && open) { const m = (t - open) / 60000; if (m > 0 && m < 600) { out.push(m); } open = null; }
  });
  return out.slice(-(max || 10));
}
function medianMin(a) { if (!a.length) { return 0; } const b = a.slice().sort((x, y) => x - y); const m = b.length % 2 ? b[(b.length - 1) / 2] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2; return m; }
function round5(m) { return Math.max(5, Math.round(m / 5) * 5); }
function inboxMark(txt, ats, why) {   // 刻が ats に入る [ ] の行を [x] に
  let n = 0; const set = new Set(ats);
  const out = String(txt || '').split('\n').map(l => { const m = /^(\uFEFF?)\[[ 　]\][ ]+(20[0-9]{2}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2})/.exec(l); if (m && set.has(m[2])) { n++; return l.replace(/^(\uFEFF?)\[[ 　]\]/, '$1[x]'); } return l; }).join('\n');
  return { txt: out, n };
}

// ---- 順番待ち（数え手は orders-count.js 一つ。読むだけ） ----
function waitNow(ordersTxt, noteTxt) {
  try { const OC = require(REPO + '/orders-count.js'); const now = Math.floor(Date.parse(NOW.replace(' ', 'T')) / 1000); const r = OC.waitRows(ordersTxt, noteTxt, { ev: 'PostToolUse' }, now); return r === null ? null : r.map(x => x.at); } catch (e) { return null; }
}

// ---- 枠 734 段5・段6：受け取りの振り分けの判じ（判じて台帳と出力に出すだけ。働き手も雲も起こさない） ----
//   一、cloud-route.js（枠の文）が cloud の枠を回せる候補にする（紙 2054：「読むだけ」「reports/」の字がある枠だけにする縛り・センコ・枠 718 は外した）。
//   二、回せる候補：走っている働き手（ura-out.json の sub.running）が3本以上 → 「雲へ」（段6・order-in.yml はまだ無い。案は reports/w734-order-in.md。今は窓の列に残す）。
//       空きメモリが 1.5GB 未満 → 「待つ」。それ以外 → 「働き手へ回せる」＝窓が既存の道（Agent の hataraki-N・isolation: worktree）で出す。claude -p の口は作らない。
//   作り値：JS_BUSY（走っている本数）・JS_FREE（空きのバイト）・JS_URA（ura-out.json の道）。
const MEM_MIN = 1.5 * 1024 * 1024 * 1024, SLOTS = 3;
// 枠 760 の inbox-batch の当て（枠の文に出るファイル名・「本体」「パネル」「job-sync」の語）。枠 983（棚 #91）：frame-in の --files の見当にも使うので、ここへ持ち上げた（字は前と同じ）
const FILE_RE = /[A-Za-z0-9_.~\/-]*[A-Za-z0-9_-]\.(?:js|ps1|html|md|txt|json|jsonl|tsv|yml|yaml|part|vbs|cmd|sh|css)(?![A-Za-z0-9])/g;
function filesInText(s) { const set = new Set(); s = String(s || ''); (s.match(FILE_RE) || []).forEach(f => set.add(f.split('/').pop().toLowerCase())); if (/本体/.test(s)) { set.add('koushu-handan.html'); } if (/パネル/.test(s)) { set.add('panel.html'); } if (/job-sync(?!\.js)/.test(s)) { set.add('job-sync.js'); } return set; }
function frameText(at, head) {
  let tx = String(head || '');
  try { if (opt['body-file']) { tx += '\n' + fs.readFileSync(opt['body-file'], 'utf8'); } } catch (e) { }
  try { String(rdOnce(ROOT + '/orders-full.jsonl') || '').split(/\r?\n/).forEach(l => { if (l.indexOf('"' + at + '"') < 0) { return; } try { const o = JSON.parse(l); if (o.at === at) { tx += '\n' + String(o.text || ''); } } catch (e) { } }); } catch (e) { }
  return tx.slice(0, 8000);
}
function routeFrame(at, head) {
  const tx = frameText(at, head);
  const crp = fs.existsSync(ROOT + '/cloud-route.js') ? ROOT + '/cloud-route.js' : HERE + '/cloud-route.js';
  let cr = ['', ''];
  // 枠 973（裏取り 1 回目の直し）：cloud-route.js（引数の字を判じて二行を console.log するだけの台本）は、子を起こさずこの手の中で回す（窓の手で子の起こしに 0.3〜5.6 秒かかった）。
  //   同じ字を argv に渡し、console.log の二行を受ける。こけた・二行が出ない時は前と同じく子で回す
  try { const out = [], src = fs.readFileSync(crp, 'utf8'); new Function('process', 'console', 'require', src)({ argv: [process.execPath, crp, tx], env: process.env }, { log: function () { out.push(Array.prototype.join.call(arguments, ' ')); } }, require); const ln = out.join('\n').trim().split(/\r?\n/); if (ln[0] === 'cloud' || ln[0] === 'window') { cr = ln; } } catch (e) { }
  if (cr[0] !== 'cloud' && cr[0] !== 'window') { try { const r = cp.spawnSync(process.execPath, [crp, tx], { encoding: 'utf8', timeout: 8000, windowsHide: true }); if (r.status === 0) { cr = String(r.stdout || '').trim().split(/\r?\n/); } } catch (e) { } }
  if (cr[0] !== 'cloud' && cr[0] !== 'window') { return { kind: '窓', why: 'cloud-route.js が読めない・判じられない（窓に残す）' }; }
  if (cr[0] === 'window') { return { kind: '窓', why: 'cloud-route：' + (cr[1] || '') }; }
  let busy = NaN, names = [];
  if (process.env.JS_BUSY !== undefined && process.env.JS_BUSY !== '') { busy = Number(process.env.JS_BUSY); }
  else { try { const u = JSON.parse(String(rd(process.env.JS_URA || (ROOT + '/ura-out.json')) || '{}').replace(/^﻿/, '')); const s = u.sub || {}; names = (s.items || []).map(x => String(x.type || '')); busy = Number(s.running); if (isNaN(busy)) { busy = names.length; } } catch (e) { busy = NaN; } }
  if (isNaN(busy)) { busy = 0; }
  const free = (process.env.JS_FREE !== undefined && process.env.JS_FREE !== '') ? Number(process.env.JS_FREE) : os.freemem();
  const mb = Math.round(free / 1048576);
  // 枠 1255（1-1 本人「自分の言ってないことを勝手に決めるみたいなやつは…消していっちゃって」）：3 本で雲へ・空き 1.5GB 未満で待つ、の二つの止めを外した（作法48・枠 950/991/994 の「本数の上限なし・空きメモリの床も無し」と食い違っていた）
  const freeName = ['hataraki-1', 'hataraki-2', 'hataraki-3'].find(n => names.indexOf(n) < 0) || 'hataraki-1';
  return { kind: '働き手へ回せる', why: '枠（' + busy + '/' + SLOTS + ' 本・空き ' + mb + 'MB）。窓が Agent の ' + freeName + ' を isolation: worktree で出し、job-sync hataraki ' + freeName + ' start …・hand-off --to 下請け' };
}

// ---- 本体 ----
// 枠 728：書く出来事は、読む前に写しの錠（job-steps.txt.lock）を取り、書き終えるまで持つ（二人が同時に読んで後の方が前の書き替えを消すのを塞ぐ）
const MUT = ['frame-in', 'yoshi', 'step-done', 'card-out', 'resume', 'park', 'inbox-done', 'inbox-sweep', 'split', 'shirei', 'hataraki', 'drop', 'step-hand', 'hand-end', 'step-kumo'];   // 枠 1002：step-hand・hand-end   // 枠 760：drop を足した（inbox-batch は読むだけなので入れない）
// 枠 1002：hand-end は鉤から切り離して起こされ、出力を見る人がいない。錠は 3 回まで取り直し（10秒×3）、それでも落ちた時・途中で終了 0 と 7 以外で終わった時は job-sync.log へ一行残す
if (ev === 'hand-end' && !DRY) { process.on('exit', c => { if (c !== 0 && c !== 7) { try { fs.appendFileSync(F.log, NOW + '\thand-end\t' + (pos[0] || '') + '\t落ちた（終了 ' + c + '）・段は [下] のまま。窓が step-done か step-hand で次へ\n'); } catch (e) { } } }); }
if (!DRY && MUT.indexOf(ev) >= 0) { let le = null; for (let t = 0; t < (ev === 'hand-end' ? 3 : 1); t++) { try { lockTake(F.steps); le = null; break; } catch (e) { le = e; } } if (le) { die(5, le.message + '（何も書いていない。もう一度呼ぶ）'); } }
const ledgerQ = new Map();   // 枠の台帳の道 → { orig, obj }（書くのは下の書き込みでまとめて）
function queueLedger(at, obj, job) { const p = frameFile(at, job === undefined ? obj.job : job); if (!p) { return; } const prev = ledgerQ.get(p); ledgerQ.set(p, { orig: prev ? prev.orig : rd(p), obj: obj }); }
const snapSteps = o => { const c = parseSteps(fmtSteps(o)); if (!o.job) { c.job = ''; } return c; };
const orig = { steps: rd(F.steps) || '', note: rd(F.note) || '', orders: rd(F.orders), inbox: rd(F.inbox), stack: rd(F.stack) };
const st = parseSteps(orig.steps), note = parseNote(orig.note);
const origAt0 = st.frames[0] || '', origJob0 = st.job; let swapped = false;   // 枠 728：写しの一枠の台帳を引く鍵（読んだ時の刻と仕事名）
let stack = []; try { stack = JSON.parse(orig.stack || '[]'); } catch (e) { stack = []; }
let orders = orig.orders, inbox = orig.inbox, msgs = [], lcLog = '';
let stackChanged = false;
let clearWantJob = '';   // 枠 949：card-out で段が全部済んだ時だけ枠の名が入る

// ---- 枠 760：取り消し・言い直しで、まだ始まっていない段を落とす（drop・frame-in --cancels） ----
//   落とした段は「[x] 【やらない HH:MM｜訳】元の字」。始まった段（字に「走り中」・走っている働き手の「何を」と頭が合う・預けの where）と、済んだ段・[決]・[雲] は触らない。
const dropLog = [];   // 書き込みが通った後に job-sync.log へ足す行
function startedWhy(o, r, where) {
  const t = String(r.t || '');
  if (/走り中/.test(t)) { return '字に「走り中」'; }
  if (where && t.slice(0, 20) === String(where).slice(0, 20)) { return '預けの「どこまで」の段'; }
  const h8 = t.slice(0, 8);
  for (const h of (o.hataraki || [])) { const f = String(h).split('｜'); if (f[5] !== '走') { continue; } const what = String(f[2] || ''); if (h8.length >= 4 && (what.indexOf(h8) >= 0 || (what.length >= 4 && t.indexOf(what.slice(0, 8)) >= 0))) { return '働き手 ' + f[0] + ' が走っている（' + what.slice(0, 20) + '）'; } }
  return '';
}
function dropRowsIn(o, nums, why, where, keep) {
  const res = { n: 0, idx: [], skip: [] };
  o.rows.forEach((r, i) => {
    if (nums.length && nums.indexOf(i + 1) < 0) { return; }
    if (r.k !== ' ') { if (nums.length || r.k === '決' || r.k === '雲') { res.skip.push((i + 1) + '（' + (isDropped(r) ? 'もうやらない' : r.k === 'x' ? '済んだ段' : '[' + r.k + '] の段は触らない') + '）'); } return; }
    if (keep.indexOf(i + 1) >= 0) { res.skip.push((i + 1) + '（--keep）'); return; }
    const s = startedWhy(o, r, where); if (s) { res.skip.push((i + 1) + '（始まった段：' + s + '）'); return; }
    r.k = 'x'; r.t = '【やらない ' + HM + '｜' + why + '】' + r.t; res.n++; res.idx.push(i + 1);
  });
  return res;
}
//   at＝落とす枠の印（'' なら今の仕事）。返り { label, n, idx, skip, removed, err }
function dropFrame(at, nums, why, keep) {
  const multi = o => o.frames.length > 1 && !nums.length;
  if (!at || st.frames.indexOf(at) >= 0) {
    if (!st.job && !st.rows.length) { return { err: '今の仕事が無い' }; }
    if (at && multi(st)) { return { err: '今の仕事は束ねた仕事（枠 ' + st.frames.length + ' 本）なので、どの段かを番号で渡す（drop --from "' + at + '" 3 4）' }; }
    const r = dropRowsIn(st, nums, why, '', keep); return Object.assign({ label: '今の仕事「' + String(st.job).slice(0, 40) + '」', removed: false }, r);
  }
  const i = stack.findIndex(j => (j.frames || parseSteps(j.steps).frames || []).indexOf(at) >= 0);
  if (i < 0) { return { err: '枠 ' + at + ' は今の仕事にも預けにも無い' }; }
  const j = stack[i], js0 = parseSteps(j.steps), p = frameFile((j.frames || [])[0] || js0.frames[0] || at, js0.job || j.job), lt = p ? rd(p) : null;
  const o = parseSteps(lt && parseSteps(lt).rows.length ? lt : j.steps);
  if (multi(o)) { return { err: '預けの「' + String(o.job || j.job).slice(0, 40) + '」は束ねた仕事（枠 ' + o.frames.length + ' 本）なので、どの段かを番号で渡す' }; }
  const r = dropRowsIn(o, nums, why, j.where || '', keep);
  if (r.n) {
    j.steps = fmtSteps(o); stackChanged = true;
    queueLedger(o.frames[0] || at, o, o.job || j.job);   // 枠 728：resume は枠の台帳から戻すので、台帳も同じ姿に
    if (!pending(o).length) { stack.splice(i, 1); r.removed = true; }
  }
  return Object.assign({ label: '預けの「' + String(o.job || j.job).slice(0, 40) + '」', removed: false }, r);
}
function dropSay(at, r) {
  const s = r.label + (at ? '（枠 ' + at + '）' : '') + '：' + (r.n ? '段 ' + r.idx.join('・') + ' を「やらない」にした' : '落とせる段は無かった') + (r.skip.length ? '・触らない ' + r.skip.join('・') : '') + (r.removed ? '・段が全部落ちたので預けから外した' : '');
  if (r.n) { dropLog.push(NOW + '\tdrop\t' + (at || '今の仕事') + '\t' + r.n + ' 段（' + r.idx.join('・') + '）' + (r.removed ? '・預けから外した' : '')); }
  return s;
}

// ---- shirushi（枠 1123）：待ちの枠に「印：速さ」（--dan で「印：すぐ直す」「印：最優先」）を付ける・外す。書くのは印の台帳 narabi-shirushi.tsv の一行と job-sync.log の一行だけ（段の台帳・受信箱は触らない）。
//   使い方：shirushi <枠の番号> [--ugoku N] [--why "訳"] [--dan すぐ直す|最優先] [--off]。付けた後に並べ直す（新しい頼みが入った時と同じ：irai）
//   すぐ直す・最優先を窓が付けるのは受領の時だけ（受領に一行）。並べ方はこの印・枠の頭 3 行の印の行・tanomi.tsv の強さだけで上げ、本文の字では上げない
if (ev === 'shirushi') {
  const NR = nrModule(), no = String(pos[0] || '').replace(/[^0-9]/g, '');
  if (!NR) { die(2, 'narabi.js が無い（' + ROOT + ' にも ' + HERE + ' にも）'); }
  if (!no) { die(2, '使い方：shirushi <枠の番号> [--ugoku N] [--why "訳"] [--dan すぐ直す|最優先] [--off]'); }
  if (opt.dan !== undefined && opt.dan !== 'すぐ直す' && opt.dan !== '最優先') { die(2, '--dan は すぐ直す か 最優先'); }
  const o = { ugoku: /^[0-9]+$/.test(String(opt.ugoku || '')) ? Number(opt.ugoku) : null, why: typeof opt.why === 'string' ? opt.why : '', dan: typeof opt.dan === 'string' ? opt.dan : '' };
  const line = opt.off !== undefined ? [NOW, no, '印：外す', '窓', o.why].join('\t') : null;
  if (!DRY) { if (line) { fs.appendFileSync(ROOT + '/narabi-shirushi.tsv', line + '\n'); } else { NR.keepShirushi(ROOT, no, o, '窓（受領で付けた）', NOW); } fs.appendFileSync(F.log, NOW + '\tshirushi\t枠 ' + no + '\t' + (line ? '印を外した' : NR.shirushiLine(o)) + '\n'); }
  let r = null; if (!DRY) { try { r = NR.kumi('irai', { root: ROOT }); } catch (e) { } }
  process.stdout.write((DRY ? '（--dry：書いていない）\n' : '') + 'job-sync: 枠 ' + no + (line ? ' の印を外した' : ' に「' + NR.shirushiLine(o) + '」を付けた（受領に一行：印を窓が付けた・訳 ' + (o.why || '—') + '）') + (r ? '\n並べ直し：' + r.line.split('\t').slice(2).join('｜') : '') + '\n');
  process.exit(0);
}
// ---- inbox-batch（枠 760）：読むだけ。受信箱の未処理の合図を刻の順に並べ、束ね・並べ・取り消しの候補を一行ずつ出す。機械は決めない（窓が確定する） ----
if (ev === 'inbox-batch') {
  const bells = [];
  String(orig.inbox || '').split(/\r?\n/).forEach(l => { const m = /^﻿?\[[ 　]\][ ]+(20[0-9]{2}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2})[ ]+(.*)$/.exec(l); if (m && m[2].indexOf('橋（合図') >= 0) { bells.push({ at: m[1], line: m[2] }); } });
  bells.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  let picks = [];
  if (opt.pick) { try { const j = JSON.parse(String(rd(opt.pick) || '[]').replace(/^﻿/, '')); picks = Array.isArray(j) ? j : (j.open || []); } catch (e) { die(2, '--pick が JSON として読めない：' + opt.pick); } }
  const ordHead = at => { let h = ''; String(orig.orders || '').split(/\r?\n/).forEach(l => { const c = l.split('\t'); const t = String(c[2] || '').replace(/^（橋）[ 　]*/, ''); if (c[0] === at && t && !/^(頭：)?橋（/.test(t)) { h = t; } }); return h; };
  const numsIn = s => { const out = []; const re = /枠[ 　]*([0-9]{3,4}(?:[・、,と～〜][0-9]{3,4})*)/g; let m; while ((m = re.exec(String(s || '')))) { m[1].split(/[・、,と～〜]/).forEach(x => { const n = Number(x); if (n && out.indexOf(n) < 0) { out.push(n); } }); } return out; };
  const filesIn = filesInText;   // 枠 983：frame-in の見当と同じ当てを使うため、上（filesInText）へ持ち上げた
  const owners = {}; String(rd(process.env.FRAME_OWNER_TSV || (ROOT + '/frame-owner.tsv')) || '').replace(/^﻿/, '').split(/\r?\n/).forEach(l => { const c = l.split('\t'); if (c[0] && c[5] && c[5] !== '書き物未記入' && c[5] !== '読むだけ' && c[11] !== '見当') { splitFrames(c[0]).concat([c[0]]).forEach(a => { owners[a] = (owners[a] ? owners[a] + ',' : '') + c[5]; }); } });
  const jobInfo = (o, label) => { const f = filesIn([o.job, o.split, o.shirei].concat(o.rows.filter(r => r.k !== 'x').map(r => r.t)).join('\n')); o.frames.forEach(a => String(owners[a] || '').split(',').filter(Boolean).forEach(x => f.add(x.split('/').pop().toLowerCase()))); const nums = numsIn(o.job); return { label, open: pending(o).length, job: o.job, frames: o.frames, files: f, nums, frameOf: n => { const k = nums.indexOf(n); return nums.length === o.frames.length && k >= 0 ? o.frames[k] : (o.frames[0] || ''); } }; };
  const jobs = []; if (st.job) { jobs.push(jobInfo(st, '今の仕事')); }
  stack.forEach(j => { const js0 = parseSteps(j.steps); const p = frameFile((j.frames || [])[0] || js0.frames[0] || '', js0.job || j.job), lt = p ? rd(p) : null; const o = parseSteps(lt && parseSteps(lt).rows.length ? lt : j.steps); if (!o.frames.length) { o.frames = j.frames || []; } if (!o.job) { o.job = j.job; } jobs.push(jobInfo(o, '預け')); });
  const items = [];
  if (picks.length) { const pair = picks.length === bells.length; picks.forEach((p, i) => { const head = String(p.head || ''); items.push({ at: pair ? bells[i].at : (bells.length ? bells[bells.length - 1].at : ''), guess: !pair, head, text: head + '\n' + (Array.isArray(p.lines) ? p.lines.join('\n') : String(p.lines || '')), no: Number(p.no) || jobNumJ(head) }); }); }
  else { bells.forEach(b => { const h = ordHead(b.at); items.push({ at: b.at, guess: false, head: h, text: frameText(b.at, h), no: jobNumJ(h), unread: !h }); }); }
  const inter = (a, b) => [...a].filter(x => b.has(x));
  const plans = items.map(it => {
    const fs1 = filesIn(it.text), plan = [];
    if (it.unread) { plan.push('枠の文が読めない：橋を読み、bridge-pick.js の出力を --pick で渡し直す'); }
    if (/【(型：)?急ぎ】|今すぐ|急げ/.test(it.head)) { plan.push('急ぎ：段の切れ目で先に（本人の言葉なら --urgent）'); }
    const cw = /(取り消|取消|要らない|いらない|戻す|戻して|やめ)/.exec(it.text);
    const cancels = [];
    if (cw) {
      const refs = numsIn(it.text).concat((it.text.match(/(?<![0-9])[0-9]{3,4}(?![0-9])/g) || []).map(Number)).filter((n, i, a) => a.indexOf(n) === i && n !== it.no);
      const doneRefs = [];
      refs.forEach(n => { jobs.forEach(j => { if (j.nums.indexOf(n) >= 0) { if (j.open) { cancels.push({ n, at: j.frameOf(n), where: j.label }); } else { doneRefs.push(n); } } }); items.forEach(o => { if (o !== it && o.no === n) { cancels.push({ n, at: o.at, where: '同じ束' }); } }); });
      if (cancels.length) { cancels.forEach(c => plan.push('取り消しの候補：--cancels "' + c.at + '"（枠 ' + c.n + '・' + c.where + '・語「' + cw[1] + '」）')); }
      else if (doneRefs.length) { plan.push('取り消しの語「' + cw[1] + '」：枠 ' + doneRefs.join('・') + ' は段が残っていない（済んだ）。落とせる段は無いので、戻す枠として受ける'); }
      else { plan.push('取り消しの語「' + cw[1] + '」はあるが、当たる枠が今の仕事・預け・同じ束に無い（窓が読む）'); }
    }
    const merges = [];
    jobs.forEach(j => { const ov = inter(fs1, j.files); if (ov.length) { merges.push(j.label === '今の仕事' ? '束ねる：frame-in "' + it.at + '" … --merge（今の仕事と重なる：' + ov.slice(0, 4).join(',') + '）' : '預けの「' + String(j.job).slice(0, 24) + '」と重なる（' + ov.slice(0, 4).join(',') + '）：resume してから --merge か、順に'); } });
    const mates = items.filter(o => o !== it && inter(fs1, filesIn(o.text)).length).map(o => '枠 ' + (o.no || '?'));
    if (mates.length) { merges.push('同じ書き物の束：' + mates.join('・') + ' と一つの frame-in に印を「・」で並べる'); }
    merges.forEach(x => plan.push(x));
    if (!merges.length && !cancels.length) { plan.push(fs1.size ? '働き手へ並べる：今の仕事・預け・ほかの枠と書き物が重ならない（' + [...fs1].slice(0, 4).join(',') + '）' : '書き物が読めない：窓が決める（読むだけなら下請け）'); }
    if (it.guess) { plan.push('印は見当（鈴 ' + bells.length + '・枠 ' + picks.length + ' で数が違う）'); }
    return { at: it.at, no: it.no || null, head: it.head.slice(0, 60), files: [...fs1], cancels, plan };
  });
  if (opt.json) { process.stdout.write(JSON.stringify({ bells: bells.length, now: st.job || '', stack: stack.length, plans }) + '\n'); process.exit(0); }
  const L = ['job-sync inbox-batch（読むだけ・機械は決めない：窓が確かめて frame-in（--merge／--cancels）・drop・hataraki で書く）', '受信箱の未処理の合図 ' + bells.length + ' 件・枠 ' + items.length + '／今の仕事「' + String(st.job || '—').slice(0, 40) + '」・預け ' + stack.length];
  plans.forEach(p => L.push(p.at.slice(11) + '  枠 ' + (p.no || '?') + '「' + p.head.slice(0, 40) + '」→ ' + p.plan.join('／')));
  if (!plans.length) { L.push('（未処理の合図は無い）'); }
  try { const NR = nrModule(); if (NR) { const r = NR.ima({ root: ROOT }); if (!r.kiri) L.push('待ちの並び（narabi.js・読むだけ）：' + (r.order.slice(0, 8).map(x => x.no + '［' + x.dan + '］').join('→') || '無し') + (r.warikomi ? '｜すぐ直す物が来た' : '')); } } catch (e) { }   // 枠 1123
  process.stdout.write(L.join('\n') + '\n'); process.exit(0);
}

// ---- hand-off：下請けや雲に渡した枠（2026-11-27 枠 四百一）。書くのは台帳の状態の字だけ。字の決まりは orders-count.js（markHanded）一つ ----
if (ev === 'hand-off') {
  if (!pos.length || (!opt.undo && opt.to !== '下請け' && opt.to !== '雲')) { die(2, '使い方：hand-off <枠の番号|刻>… --to 下請け|雲（戻すのは --undo）'); }
  let r = null;
  try { r = require(REPO + '/orders-count.js').markHandedFile(F.orders, pos, { by: opt.to, hm: HM, undo: !!opt.undo, dry: DRY, now: Math.floor(Date.parse(NOW.replace(' ', 'T')) / 1000) }); } catch (e) { die(1, '台帳を書けなかった：' + e.message); }
  const what = r.hit.map(h => (h.no ? '枠 ' + h.no : h.at)).join('・');
  if (!DRY && r.hit.length) { try { fs.appendFileSync(F.log, NOW + '\thand-off\t' + pos.join(' ').slice(0, 80) + '\t' + (opt.undo ? '順番待ちへ戻した ' : '手を付けた（' + opt.to + '） ') + what + '\n'); } catch (e) { } }
  process.stdout.write((DRY ? '（--dry：書いていない）\n' : '') + 'job-sync: ' + (r.hit.length ? (opt.undo ? '順番待ちへ戻した：' : '手を付けた（' + opt.to + '）にして順番待ちから外した：') + what : '替えた行は無い') + (r.miss.length ? '\n当たる未了の行が無い：' + r.miss.join('・') + '（番号で当たらない時は台帳の受領の刻で）' : '') + '\n');
  process.exit(r.miss.length ? 2 : 0);
}

// ---- 札の無い問いを拾って出し直す（2026-12-01 橋の枠 四百四十三）。印は立っているのに、問いの札（🙋）が一覧（notices.json）に無い物。 ----
//   ＊askCardless()：yoshi-open.tsv の印のうち、立てて5分を過ぎ、一覧に「印: <印>」を持つ🙋の札が無い物を返す。
//   ＊askResend(印)：控え（card-outbox.jsonl）に残っているその印の問いの札を、同じ印・同じ本文でもう一度控えへ足す（見張りが出す）。印は替えない・yoshi-open は触らない。
//   ＊job-sync のどの出来事でも、始めに一度見回る（同じ印の出し直しは30分に一度まで・記録 ask-resent.tsv）。手で出すのは ask-resend <印>。
function askCardless() {
  const out = []; let nt = []; try { const j = JSON.parse(String(rd(REPO + '/notices.json') || '[]').replace(/^\uFEFF/, '')); nt = Array.isArray(j) ? j : (j.items || j.notices || []); } catch (e) { return out; }
  const nowMs = Date.parse(NOW.replace(' ', 'T'));
  String(rd(ROOT + '/yoshi-open.tsv') || '').split(/\r?\n/).forEach(l => { const c = l.replace(/^\uFEFF/, '').split('\t'); const mk = (c[0] || '').trim(); if (!/^y[0-9]{4}-/.test(mk)) { return; }
    const at = Date.parse(String(c[1] || '').replace(' ', 'T')); if (at && nowMs - at < 5 * 60000) { return; }
    const has = nt.some(x => /ヨシしてください/.test(String(x.title || '')) && (String(x.message || '') + '\n').indexOf('印: ' + mk + '\n') >= 0);
    if (!has) { out.push(mk); } });
  return out;
}
function askResend(mk) {
  const dec = b => Buffer.from(String(b || ''), 'base64').toString('utf8');
  let hit = null; String(rd(ROOT + '/card-outbox.jsonl') || '').split('\n').forEach(l => { try { const j = JSON.parse(l); if (j.t === 'add' && j.state === 'ask' && (dec(j.body) + '\n').indexOf('印: ' + mk + '\n') >= 0) { hit = j; } } catch (e) { } });
  if (!hit) { return { ok: false, why: '控えにその印の問いの札が無い' }; }
  const cid = 'c' + Math.floor(Date.now() / 1000) + '-r' + Math.floor(Math.random() * 99999);
  const r = cp.spawnSync(process.execPath, [ROOT + '/card-outbox.js', 'add', cid, hit.title, hit.body, 'ask'], { env: Object.assign({}, process.env, process.env.CO_FILE ? {} : { CO_FILE: ROOT + '/card-outbox.jsonl' }), timeout: 15000, windowsHide: true, encoding: 'utf8' });
  try { fs.appendFileSync(ROOT + '/ask-resent.tsv', NOW + String.fromCharCode(9) + mk + String.fromCharCode(9) + cid + String.fromCharCode(10)); } catch (e) { }
  return { ok: r.status === 0, id: cid };
}
if (ev === 'ask-resend') { const mk = pos[0] || ''; if (!mk) { die(2, '使い方：ask-resend <印>'); } const r = askResend(mk); process.stdout.write('job-sync: ' + (r.ok ? '問いの札を同じ印で出し直した：' + mk + '（控え ' + r.id + '）' : '出し直せなかった：' + mk + '（' + (r.why || '控えへ足せなかった') + '）') + '\n'); process.exit(r.ok ? 0 : 6); }
if (!DRY && ev && ev !== 'count' && ev !== 'show') { try {
  const nowMs2 = Date.parse(NOW.replace(' ', 'T')); const last = {}; String(rd(ROOT + '/ask-resent.tsv') || '').split('\n').forEach(l => { const c = l.split('\t'); if (c[1]) { last[c[1]] = Date.parse(String(c[0]).replace(' ', 'T')) || 0; } });
  askCardless().forEach(mk => { if (last[mk] && nowMs2 - last[mk] < 30 * 60000) { return; } const r = askResend(mk); process.stdout.write('見回り：問いの札が一覧に無い印 ' + mk + (r.ok ? ' を同じ印で出し直した' : ' は出し直せなかった（' + (r.why || '') + '）') + '\n'); });
} catch (e) { } }

// ---- ask-remake：窓が自分の立てた問いを作り直す（2026-12-01 橋の枠 四百四十一）。古い印を一覧から外し、同じ件名で新しい印の問いの札を出す。 ----
//   使い方：ask-remake <古い印> --ask-file <問いの本文のファイル>。問いの形の確かめ（card-gate.js の askMissing）を通らなければ何も書かない。
//   古い印は yoshi-stopped.tsv に「作り直した → 新しい印（窓）」と残し、答え済み（yoshi-btn-answered.tsv）に足す（古い印への遅い返事は「済んでいます」になる）。本人のヨシの記録（yoshi-granted.log）には書かない。
if (ev === 'ask-remake') {
  const old = pos[0] || ''; let ask = ''; try { ask = fs.readFileSync(opt['ask-file'], 'utf8').replace(/^\uFEFF/, ''); } catch (e) { die(2, '使い方：ask-remake <古い印> --ask-file <問いの本文のファイル>'); }
  const op = ROOT + '/yoshi-open.tsv'; const cur = rd(op) || ''; const el = cur.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
  const ls = cur.split(/\r?\n/); const hit = ls.find(l => l.replace(/^\uFEFF/, '').split('\t')[0].trim() === old);
  if (!hit) { die(6, '開いている印に無い：' + old); }
  const miss = askMissing(ask); if (miss.length) { die(3, '問いの形が足りない（何も書いていない）：' + miss.join('／')); }
  const subj = hit.split('\t')[2] || ''; const mk = newAskMark(NOW);
  if (DRY) { process.stdout.write('（--dry：書いていない）' + old + ' → ' + mk + '\n'); process.exit(0); }
  fs.writeFileSync(op, ls.filter(l => l !== hit).join(el));
  const pa = pushAsk(mk, subj, ask);
  const T = String.fromCharCode(9), N = String.fromCharCode(10);
  try { fs.appendFileSync(ROOT + '/yoshi-stopped.tsv', NOW + T + old + T + '作り直した → ' + mk + '（窓が問いを選べる形に立て直した）' + N); } catch (e) { }
  try { fs.appendFileSync(ROOT + '/yoshi-btn-answered.tsv', NOW + T + old + N); } catch (e) { }
  try { fs.appendFileSync(F.log, NOW + T + 'ask-remake' + T + old + T + mk + N); } catch (e) { }
  process.stdout.write('job-sync: 問いを作り直した：' + old + ' → ' + mk + '（控え ' + pa.id + (pa.ok ? '' : '＝控えへ足せなかった') + '）\n');
  process.exit(0);
}

// ---- count：止まりの見張り（stop-steps.js）が「残り」を数える一つの関数（2026-11-22 枠 百二十四）。読むだけ・何も書かない。 ----
//   steps＝最初の待ち（雲・決）より前の [ ] の段／waitFirst＝その最初の待ち（'決'・'雲'・''）／
//   waits＝順番待ち（orders-count.js の waitList・止まる所なので手番は閉じた扱い。合図だけの行と「決め待ち・ヨシ待ち・人手待ち」の行は数えない）／
//   inbox＝受信箱の未処理（合図の行は数えない）。止めてよいかの門（雲・使用量・再起動の帯…）は呼ぶ側が持つ。
// ---- 枠 761：段の見込みの自動（w761-stage/w761.md §5 の 1・sim.js の tag() と同じ当て）----
//   組の分＝frame-flow.tsv の段の分（直前の出来事からその step-done／card-out まで・一つの出来事で k 段済めば k で割る）を、
//   job-steps/ と job-steps/done/ の台帳の段の字で組に当て、組ごとに上側 3/4（段の数が 5 未満の組は一番大きい値）。
//   枠の見込み＝窓:頭＋（組ごとの和を手 EST_HANDS に LPT で並べた一番遅い手）＋取り込み EST_MERGE×働き手（手 0＝窓の外）に渡した組の数＋窓:尾。雲の組は手に積まない。
const EST_HANDS = 3, EST_MERGE = 0.5;
function estTag(text) {
  if (/司令塔/.test(text)) { return '窓:頭'; }
  if (/(^|[ 　])札($|[ 　（(])|札を/.test(text)) { return '窓:尾'; }
  if (/作法[0-9]+ に|CLAUDE\.md/.test(text)) { return '窓:尾'; }
  if (/雲|check\.yml|job\.yml|走り|公開|deploy|配信/.test(text)) { return '雲'; }
  if (/声|voice|m4a/.test(text)) { return '声'; }
  if (/本体|koushu-handan\.html|v1[0-9]{3}|parts\/koushu/.test(text)) { return '本体'; }
  if (/パネル|panel/.test(text)) { return 'パネル'; }
  if (/調べ|imozuru|読む|読み|表|reports\/|元|訳|突き止め|案を比べ|一覧|実測|w[0-9]{3}\.md/.test(text)) { return '読み'; }
  if (/job-sync|台本|\.js|\.ps1|見張り|inbox|hook/.test(text)) { return '台本'; }
  return '他';
}
function estTagStep(text, head) {   // sim.js と同じ：「他」は頭の一行（「：」の後）の組へ、それも窓・雲・他なら台本
  let g = estTag(String(text || ''));
  if (g === '他') { const gj = estTag(String(head || '').replace(/^.*?：/, '')); if (!/^窓|雲/.test(gj)) { g = gj === '他' ? '台本' : gj; } }
  return g;
}
let EST_HIST = null;
const EST_HIST_CACHE = ROOT + '/job-steps-hist-cache.json';   // 枠 973：estHistory の台帳の控え（消えても壊れても全部読み直すだけ）
function estHistory() {
  if (EST_HIST) { return EST_HIST; }
  const ledg = {};   // 「枠の印#番号」→段の字（段の行の多い台帳を採る）
  // 枠 973：台帳ごとの中身（鍵と段の字）を控え EST_HIST_CACHE に名前・mtime・大きさごとに残し、変わった物だけ読み直す（全部を毎回開くと 47 秒かかった）。
  //   控えが壊れている・読めない時は空から（＝今までどおり全部読む）。並びと採り方は前と同じなので答えは変わらない。
  let cache = {}; try { const c = JSON.parse(rd(EST_HIST_CACHE) || ''); if (c && c.v === 1 && c.files && typeof c.files === 'object') { cache = c.files; } } catch (e) { cache = {}; }
  const next = {}; let dirty = false;
  [LD, LD + '/done'].forEach(dir => { let names = []; try { names = fs.readdirSync(dir).filter(n => /\.txt$/.test(n)); } catch (e) { } names.forEach(n => {
    const p = dir + '/' + n, ck = p.slice(LD.length); let st = null; try { st = fs.statSync(p); } catch (e) { }
    let ent = st && cache[ck]; if (!(ent && ent.m === st.mtimeMs && ent.s === st.size && (ent.k === null || (typeof ent.k === 'string' && Array.isArray(ent.r))))) { ent = null; }
    if (!ent) { const o = parseSteps(rd(p) || ''); ent = (!o.frames.length || !o.rows.length) ? { k: null } : { k: o.frames[0] + '#' + jobNumJ(o.job), r: o.rows.map(r => r.t) }; if (st) { ent.m = st.mtimeMs; ent.s = st.size; dirty = true; } }
    if (st) { next[ck] = ent; }
    if (ent.k === null) { return; } const k = ent.k; if (!ledg[k] || ledg[k].length < ent.r.length) { ledg[k] = ent.r; }
  }); });
  if (dirty || Object.keys(cache).length !== Object.keys(next).length) { try { const tmp = EST_HIST_CACHE + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, JSON.stringify({ v: 1, files: next })); fs.renameSync(tmp, EST_HIST_CACHE); } catch (e) { } }
  const tms = s => Date.parse(String(s || '').replace(' ', 'T') + '+09:00');
  const rows = String(rd(FLOW) || '').split(/\r?\n/).slice(1).filter(Boolean).map(l => { const c = l.split('\t'); return { t: tms(c[0]), ev: c[1], no: Number(c[2]) || 0, mark: String(c[3] || '').split('・')[0], step: c[5] || '0/0', job: c[7] || '' }; }).filter(e => e.t > 0).sort((a, b) => a.t - b.t);
  const per = {}, fr = {}; let prevT = null;
  rows.forEach(e => {
    const key = e.mark + '#' + e.no, Fq = fr[key] || (fr[key] = { done: 0, segs: [], card: false });
    const sp = e.step.split('/').map(Number), n = sp[0] || 0;
    if (e.ev === 'frame-in' || e.ev === 'resume') { Fq.done = n; prevT = e.t; return; }
    if (e.ev !== 'step-done' && e.ev !== 'card-out') { return; }
    const dt = prevT == null ? 0 : (e.t - prevT) / 60000; prevT = e.t;
    const k = Math.max(1, n - Fq.done), texts = ledg[key] || [];
    for (let i = 0; i < k; i++) { const text = texts[Fq.done + i] || (e.ev === 'card-out' ? '札' : '段' + (Fq.done + i + 1)); Fq.segs.push({ g: estTagStep(text, e.job), dur: dt / k }); }
    if (e.ev === 'card-out') { Fq.card = true; }
    Fq.done = n;
  });
  Object.keys(fr).forEach(k => { if (!fr[k].card) { return; } fr[k].segs.forEach(s => { if (s.dur > 0.05) { (per[s.g] = per[s.g] || []).push(s.dur); } }); });   // sim.js と同じ：札まで済んだ枠だけ・0.05分以下の段（一度に済んだ段の割り）は数えない
  const q = {}; Object.keys(per).forEach(g => { const b = per[g].slice().sort((x, y) => x - y); q[g] = { n: b.length, min: b.length < 5 ? b[b.length - 1] : b[Math.floor(b.length * 0.75)] }; });
  EST_HIST = q; return q;
}
const r1e = x => Math.round(x * 10) / 10;
// steps：{ k, t } の並び（[x] は数えない）。返し：{ ok, why, steps:[{t,g,min}], groups:[{g,min,hand}], hands:[分], head, tail, merges, total, mikomi, line }
function estimateFrame(steps, head, hands) {
  const q = estHistory(), H = Math.max(1, hands || EST_HANDS);
  const list = steps.filter(r => r.k !== 'x').map(r => { const g = r.k === '雲' ? '雲' : estTagStep(r.t, head); return { t: r.t, g, min: q[g] ? q[g].min : null }; });
  const miss = Array.from(new Set(list.filter(s => s.min == null && !/^窓:|^雲$/.test(s.g)).map(s => s.g)));
  const headMin = q['窓:頭'] ? q['窓:頭'].min : 0, tailMin = q['窓:尾'] ? q['窓:尾'].min : 0;
  const sum = {}; list.forEach(s => { if (/^窓:|^雲$/.test(s.g) || s.min == null) { return; } sum[s.g] = (sum[s.g] || 0) + s.min; });
  const groups = Object.keys(sum).map(g => ({ g, min: sum[g], hand: -1 })).sort((a, b) => b.min - a.min || (a.g < b.g ? -1 : 1));
  const load = new Array(H).fill(0);
  groups.forEach(x => { let h = 0; for (let i = 1; i < H; i++) { if (load[i] < load[h]) { h = i; } } x.hand = h; load[h] += x.min; });   // LPT：長い組から、一番空いた手へ（同じなら手 0＝窓）
  const merges = groups.filter(x => x.hand > 0).length, span = Math.max(0, ...load);
  const total = headMin + span + EST_MERGE * merges + tailMin, mikomi = Math.max(1, Math.ceil(total));
  const kumo = list.filter(s => s.g === '雲').length;
  const line = '窓:頭 ' + r1e(headMin) + '＋手' + H + ' の一番遅い手 ' + r1e(span) + '（' + (groups.map(x => x.g + ' ' + r1e(x.min) + '→手' + x.hand).join('・') || '組なし') + '）＋取り込み ' + EST_MERGE + '×' + merges + '＋窓:尾 ' + r1e(tailMin) + '＝' + r1e(total) + '分' + (kumo ? '（雲 ' + kumo + '段は手に積まない）' : '');
  return { ok: !miss.length, why: miss.length ? '過去の分の無い組：' + miss.join('・') : '', steps: list, groups, hands: load.map(r1e), head: r1e(headMin), tail: r1e(tailMin), merges, total: r1e(total), mikomi, line, hist: q };
}
// 枠 761：hataraki done の時の「次に渡す組」。今の仕事の [ ] の段を組に分け、窓:頭・窓:尾・雲と、走っている働き手（状「走」）の「何を」の組を除いて、分の和が一番大きい組。
//   出すだけ（渡すのは窓）。段の番号は step-done と同じ数え（段の行だけ・1から）。
function nextGroupLine(o) {
  const q = estHistory(), busy = new Set();
  (o.hataraki || []).forEach(h => { const f = String(h).split('｜'); if (f[5] === '走') { busy.add(estTagStep(f[2] || '', o.job)); } });
  const by = {};
  o.rows.forEach((r, i) => {
    if (r.k !== ' ') { return; }
    const g = estTagStep(r.t, o.job); if (/^窓:|^雲$/.test(g) || busy.has(g)) { return; }
    const x = by[g] || (by[g] = { g, min: 0, nums: [], unknown: 0 }); x.nums.push(i + 1); if (q[g]) { x.min += q[g].min; } else { x.unknown++; }
  });
  const c = Object.values(by).sort((a, b) => b.min - a.min || b.nums.length - a.nums.length || (a.g < b.g ? -1 : 1));
  if (!c.length) { return '次に渡す組：無し（[ ] の段に、走っていない書き物の組が無い' + (busy.size ? '・走り中：' + Array.from(busy).join('・') : '') + '）'; }
  const t = c[0];
  return '次に渡す組：' + t.g + '（段 ' + t.nums.join('・') + '／約 ' + r1e(t.min) + '分' + (t.unknown ? '・過去の分の無い段 ' + t.unknown : '') + '）' + (busy.size ? '・走り中で外した組：' + Array.from(busy).join('・') : '') + '（渡すのは窓）';
}
if (ev === 'estimate') {   // 枠 761：読むだけ（何も書かない）
  const rowsE = stepsFromOpt(pos.join(' '), ''); if (!rowsE.length) { die(2, '使い方：estimate "<段1|段2|雲:段3|…>" [--head 頭の一行] [--hands N] [--json]'); }
  const e = estimateFrame(rowsE, opt.head || '', Number(opt.hands) || EST_HANDS);
  if (opt.json !== undefined) { process.stdout.write(JSON.stringify({ ok: e.ok, why: e.why, mikomi: e.ok ? e.mikomi : null, total: e.total, steps: e.steps, groups: e.groups, hands: e.hands, head: e.head, tail: e.tail, merges: e.merges, line: e.line }) + '\n'); process.exit(0); }
  const L = e.steps.map((s, i) => '段 ' + (i + 1) + '\t' + s.g + '\t' + (s.min == null ? '—' : r1e(s.min) + '分') + '\t' + String(s.t).slice(0, 50));
  L.push('組の分の元：' + Object.keys(e.hist).sort().map(g => g + ' ' + r1e(e.hist[g].min) + '（' + e.hist[g].n + '段' + (e.hist[g].n < 5 ? '・最大' : '・上側3/4') + '）').join('・'));
  L.push(e.ok ? '見込み ' + e.mikomi + '分：' + e.line : '見込み 出せない（' + e.why + '）：' + e.line);
  process.stdout.write(L.join('\n') + '\n'); process.exit(0);
}
if (ev === 'mikomi-hint') {   // 枠 百三十五の二：直近の実測（分）と中央値・目安の見込みを出すだけ
  const act = recentActuals(Number(pos[0]) || 10), med = medianMin(act);
  process.stdout.write(JSON.stringify({ n: act.length, actualMin: act.map(x => Math.round(x)), medianMin: Math.round(med), hint: act.length >= 3 ? round5(med) + '分' : '不明（実測が3件に満たない）' }) + '\n'); process.exit(0);
}
if (ev === 'count' && opt.all) {   // 枠 728（決め 5）：全部の枠の台帳を数える一行の JSON。読むだけ。こけたら「残りあり」に倒す
  const rdHard = p => { for (let i = 0; i < 5; i++) { try { return fs.readFileSync(p, 'utf8'); } catch (e) { if (e.code === 'ENOENT') { return null; } sleepMs(20 * (i + 1)); } } throw new Error('読めない：' + p); };
  try {
    const owners = {}; String(rdHard(process.env.FRAME_OWNER_TSV || (ROOT + '/frame-owner.tsv')) || '').replace(/^﻿/, '').split(/\r?\n/).forEach(l => { const c = l.split('\t'); if (c[0]) { const v = { owner: c[2] || '', state: c[3] || '' }, n = jobNumJ(c[1] || ''); if (n) { owners[c[0] + '#' + n] = v; } owners[c[0] + '#cnt'] = (owners[c[0] + '#cnt'] || 0) + 1; owners[c[0]] = v; } });   // 枠 728：同じ刻の枠は「刻#番号」で引く（frame-owner の鍵と揃える）
    const frames = []; const tot = { open: 0, kime: 0, kumo: 0 };
    const add = (o, fallbackIn) => {
      const k = { open: 0, kime: 0, kumo: 0 }, toki = []; o.rows.forEach(r => { if (r.k === ' ' || (r.k === '刻' && tokiDue(r))) { k.open++; } else if (r.k === '決') { k.kime++; } else if (r.k === '雲' || r.k === '下') { k.kumo++; } else if (r.k === '刻') { const t = String(r.t || ''); toki.push({ at: t.slice(0, 16).trim(), t: t.replace(/^[0-9-]{10}(?:[ T][0-9:]{4,5})?[ 　]*[｜|]?[ 　]*/, '').slice(0, 60) }); } });
      // 枠 746・747：済んだ枠（残りの段も刻待ちも無い）は frames に入れない（パネルの枠ごとの行と state.json から外れる）。
      if (k.open + k.kime + k.kumo === 0 && !toki.length) { return; }
      const at = o.frames[0] || fallbackIn || '', on = jobNumJ(o.job), ow = (on && owners[at + '#' + on]) || ((owners[at + '#cnt'] || 0) === 1 ? owners[at] : null) || { owner: '', state: '' };
      const nx = o.rows.find(r => r.k === ' ' || (r.k === '刻' && tokiDue(r))) || null, human = !!(nx && /本人の/.test(nx.t) && !o.rows.some(r => r.k === ' ' && !/本人の/.test(r.t)));   // 枠 746：残りが本人の手の段だけ（未分けの start-gate-setup など）
      const fr = { in: at, name: o.job, owner: ow.owner, state: ow.state, open: k.open, kime: k.kime, kumo: k.kumo, total: o.rows.length };
      if (o.urgent) { fr.urgent = o.urgent; }
      if (toki.length) { fr.toki = toki; } if (human) { fr.human = String(nx.t).replace(/^【[^】]*】[ 　]*/, '').slice(0, 60); }
      frames.push(fr);
      tot.open += k.open; tot.kime += k.kime; tot.kumo += k.kumo;
    };
    let names = []; try { names = fs.readdirSync(LD).filter(n => /\.txt$/.test(n)).sort(); } catch (e) { if (e.code !== 'ENOENT') { throw e; } }
    const seen = new Set();
    // 枠 822（2026-12-17）：台帳 orders-open.tsv でその枠の印の行が全部閉じている（未了・受領が一つも無い）枠の台帳は数えない。閉じる手（806 の預けの片付けなど）が job-steps/ の台帳を動かし忘れても、くわしくの箱に閉じた枠が段の途中・雲待ちで出続けない
    const closedMark = (() => { const st = {}; String(rdHard(F.orders) || '').split(/\r?\n/).forEach(l => { const c = l.split('\t'); if (c.length < 4 || !/^20[0-9]{2}-/.test(c[0])) { return; } const k = c[0].trim(); st[k] = st[k] || { open: 0, all: 0 }; st[k].all++; if (/^(未了|受領)/.test(String(c[3]).trim())) { st[k].open++; } }); return m => !!(m && st[m] && st[m].all > 0 && st[m].open === 0); })();
    names.forEach(n => { const t = rdHard(LD + '/' + n); if (t === null) { return; } const o = parseSteps(t); if (closedMark(o.frames[0])) { return; } add(o, ''); if (o.frames[0]) { seen.add(o.frames[0]); } });
    const cp0 = parseSteps(rdHard(F.steps) || '');   // 写しの枠に台帳がまだ無い（移しの前）なら写しも数える（安全側）
    if ((cp0.rows.length || cp0.job) && !(cp0.frames[0] && seen.has(cp0.frames[0]))) { add(cp0, ''); }
    frames.sort((a, b) => (a.in < b.in ? -1 : a.in > b.in ? 1 : 0));
    // 枠 748：最後に済んだ枠（job-steps/done/ の一番新しい台帳）を一つだけ「済」の印つきで足す（数には入れない・パネルは「最後に済んだ：枠 N（刻）」）
    try {
      let best = null; fs.readdirSync(LD + '/done').filter(n => /\.txt$/.test(n)).forEach(n => { const st = fs.statSync(LD + '/done/' + n); if (!best || st.mtimeMs > best.ms) { best = { n: n, ms: st.mtimeMs }; } });
      if (best) { const o = parseSteps(rdHard(LD + '/done/' + best.n) || ''), d = new Date(best.ms + 9 * 3600000), p2 = x => String(x).padStart(2, '0');
        frames.push({ in: o.frames[0] || '', name: o.job, owner: '', state: '済', lastDone: true, at: d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()) + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()), open: 0, kime: 0, kumo: 0, total: o.rows.length }); }
    } catch (e) { if (e.code !== 'ENOENT') { throw e; } }
    process.stdout.write(JSON.stringify({ open: tot.open, kime: tot.kime, kumo: tot.kumo, frames: frames }) + '\n'); process.exit(0);
  } catch (e) { process.stdout.write(JSON.stringify({ open: 1, kime: 0, kumo: 0, frames: [], err: String(e.message || e) }) + '\n'); process.exit(1); }
}
if (ev === 'count') {
  const NOWS = Math.floor(Date.parse(NOW.replace(' ', 'T')) / 1000);
  const steps = []; let waitFirst = '';
  // 2026-11-23 枠 二百十七（大元の直し）：未着手の段（[ ]）は、待ち（[雲]・[決]）より後ろのものも全部数える。前は最初の待ちで数えるのをやめていたので、雲待ちの段が前にあると後ろの未着手の段が見えず、窓が止まって眠った（18:48・19:50・21:37）。待ちの段そのもの（[雲]・[決]）は『残り』に数えない（止まってよい）。waitFirst は最初の待ちのまま。
  for (const r of st.rows) { if ((r.k === '雲' || r.k === '決' || r.k === '下') && !waitFirst) { waitFirst = r.k; } if (r.k === ' ') { steps.push(r.t); } }
  let waits = [], err = '';
  // 決め待ち・ヨシ待ち・人手待ちの行は、数える前に写しから除く（waitList の刻は「分」までなので、刻で外すと同じ分の別の行を巻き込む）
  //   枠 996（v378・裏取り 3）：除き方は job-order.js の waitsOf 一つ（「先に」の読みと詰まり番 ⑧ も同じ物を使う・中身は前のこの二行と同じ）
  try { const OC = require(REPO + '/orders-count.js'); waits = JO.waitsOf(OC, orig.orders, orig.note, NOWS); } catch (e) { err = 'orders-count.js：' + e.message; }
  const inbox = String(orig.inbox || '').split(/\r?\n/).filter(l => /^﻿?\[[ 　]\] /.test(l) && l.indexOf('橋（合図') < 0).map(l => l.replace(/^﻿?\[[ 　]\] /, '').slice(0, 60));
  process.stdout.write(JSON.stringify({ steps: steps, waitFirst: waitFirst, waits: waits, inbox: inbox, err: err }) + '\n'); process.exit(0);
}

if (ev === 'frame-in') {
  const at = pos[0], head = pos.slice(1).join(' ').trim().replace(/^（橋）[ 　]*/, '');   // bridge-ledger.js が「（橋）」を頭に付けるので落として渡す
  if (!splitFrames(at).length || !head) { die(2, '使い方：frame-in <枠の印 YYYY-MM-DD HH:mm:ss> <頭の一行> [--subj …] [--steps "a|決:b"] [--mikomi N] [--mark 印] [--kind 種類] [--merge]'); }
  // 枠 728（窓の決め）：同じ刻で受けた別の枠（729・730・731）は別の仕事。今の一枠と同じとみなすのは、刻が同じで頭の番号も同じ（どちらかに番号が無い）時だけ
  const isCur = st.frames.indexOf(at) >= 0 && (!jobNumJ(head) || !jobNumJ(st.job) || jobNumJ(head) === jobNumJ(st.job));
  if (!opt.merge && !opt.force && noteUnsent(orig.note) && !isCur) { const ob = outboxUnsent(note); if (ob.ok) { msgs.push('札がまだ出ていない完了があったので、札を控え（card-outbox・' + ob.id + '）へ移して先へ進む。見張りが4分たてば出す（窓は待たない）'); } else { die(4, '札を控え（card-outbox）へ移せなかった。先に止まって札を出すか、--force'); } }   // 枠 百四十八：断らず、控えへ移して進む
  /* 枠 二百六十二：前の仕事が札を書かずに終わっていたら（frame-in の後に card-out が無く、段が一つでも済んでいる）、走りの記録から『控えから起こした札』を控え（card-outbox）へ足す。同じ枠の受け直し・--merge は除く。 */
  try {
    if (!DRY && !opt.merge && st.job && !isCur && st.rows.some(r => r.k === 'x')) {   // 枠 973：--dry では控えへ足さない（19:3x の --dry の試しが本物の card-outbox に枠 972 の札を足した）
      const TB = String.fromCharCode(9), lg2 = (rd(F.log) || '').split(String.fromCharCode(10)).map(l => l.split(TB)).filter(c => c.length >= 3 && /^20[0-9]{2}-/.test(c[0]));
      const key = st.job.slice(0, 12); let lastIn = null;
      lg2.forEach(c => { if (c[1] === 'frame-in' && String(c[2] || '').indexOf(key) >= 0) { lastIn = c[0]; } });
      const carded = lastIn !== null && lg2.some(c => c[1] === 'card-out' && c[0] >= lastIn && String(c[3] || c[2] || '').indexOf(key) >= 0);
      if (lastIn !== null && !carded) {
        const CR = require(ROOT + '/card-rescue.js'), r = CR.build(st.job, Date.parse(lastIn.replace(' ', 'T'))), e = CR.emit(r);
        msgs.push('前の仕事「' + st.job.slice(0, 30) + '」は札なしで終わっていたので、控えから起こした札を控えへ足した（' + (e.ok ? e.id : '足せなかった') + '・触ったファイル ' + r.d.files.length + '・sha ' + r.d.shas.length + '）');
      }
    }
  } catch (e) { }
  /* 枠 761：--mikomi が無い新しい枠は、段から見込みを出して書く（estimate と同じ式）。過去の分の無い組があれば今までどおり「不明」。
     自動の見込みは 20分超の割りの門（終了 7）に掛けない（門は窓が書いた --mikomi にだけ・今までと同じ）。--merge・受け直しは前の見込みのまま */
  let estAuto = null;
  if (opt.mikomi === undefined && !opt.merge && !isCur) {
    try {
      const e = estimateFrame(stepsFromOpt(opt.steps, head), head, EST_HANDS);
      if (e.ok) { estAuto = e; opt.mikomi = String(e.mikomi); msgs.push('見込み 自動：' + e.mikomi + '分＝' + e.line); }
      else { msgs.push('見込み 自動：出せない（' + e.why + '）'); }
    } catch (e) { msgs.push('見込み 自動：こけた（' + String(e.message || e).slice(0, 60) + '）'); }
  }
  let mk = mikomiOf(opt.mikomi);
  /* 枠 551（2026-12-08）：見込みが20分を超える枠は、受けた時に割る形を決めてから着手する。--split「N本：どこで割ったか／順：順に回す段と訳」か --nosplit「割らない訳」。どちらも無ければ何も書かずに止まる（終了 7）。 */
  /* 枠 553：--shirei「モデル｜割り方の一行」（司令塔の返し）を渡せば、割り方の一行を split に使う */
  /* 枠 559：--noshirei「訳」＝司令塔を呼ばない。割り方が無ければ「割らない：訳」にもなる */
  const shireiTxt = opt.shirei ? String(opt.shirei).trim() : (opt.noshirei ? '呼ばない｜' + String(opt.noshirei).trim() : '');
  const splitTxt = opt.split ? String(opt.split).trim() : (opt.nosplit ? '割らない：' + String(opt.nosplit).trim() : (opt.noshirei ? '割らない：' + String(opt.noshirei).trim() : (shireiTxt ? shireiTxt.replace(/^[^｜]*｜/, '').trim() : '')));
  { const wm0 = mk && !estAuto && /^([0-9]+)分/.exec(mk); if (wm0 && Number(wm0[1]) > 20 && !splitTxt && !isCur) { die(7, '見込み ' + wm0[1] + '分（20分超）の枠は' + (opt.merge ? '、束ねる時（--merge）も' : '') + '割る形を決めてから着手する：--split "N本：どこで割ったか／順：順に回す段と訳" か --nosplit "割らない訳"（作法48・枠 551）か --shirei／--noshirei。何も書いていない（枠 876：--merge の素通しを外した）'); } }
  /* 枠 876（869 の推し・案A の門）：見込みが出せない（不明）新しい枠は、機械の振り分けでは決まらないので司令塔を呼ぶ（--shirei "fable｜割り"）か、呼ばない訳（--noshirei "訳"）を書く。無ければ終了 7 */
  if ((!mk || mk === '不明') && !opt.merge && !isCur && !shireiTxt && !splitTxt) { die(7, '見込みが出せない枠は、機械では割り方が決まらない：司令塔を呼んで --shirei "fable｜<割り>" か、--noshirei "呼ばない訳" か --mikomi N（作法53 四・枠 876）'); }
  /* 枠 925（2026-12-20）：控えに書く見込みは機械が出す（段から出した式×実績の比と、直近の枠の真ん中を混ぜる・frame-measure.js の mix）。窓が書いた --mikomi は見当として出力に残し、上の20分の門にだけ使う。
     声づくりのように記録に無い長さの仕事だけ、--mikomi N --mikomi-why "訳" で窓の数を使う。束ねる時（--merge）は、今の仕事の残りの分＋足した段の分。受けた時の値は frame-est.json に控え、後で書き替えても替えない */
  if (!isCur && opt.steps) {
    try {
      const FM = require(HERE + '/frame-measure.js'), hand = /^([0-9]+)分/.exec(mk || ''), no9 = jobNumJ(head);
      const e9 = estimateFrame(stepsFromOpt(opt.steps, opt.merge ? '' : head), head, EST_HANDS), raw9 = e9.ok ? e9.mikomi : 0, txt9 = head + String(opt.steps), m9 = FM.mix(raw9, ROOT, sec9(NOW), txt9, stepsFromOpt(opt.steps, '').map(r => (r.k === '雲' ? '雲：' : '') + r.t)), why9 = String(opt['mikomi-why'] || '').trim();
      const own = why9 && hand ? Number(hand[1]) : m9.min, done9 = no9 ? FM.hands(FM.spans(ROOT, sec9(NOW)), no9).min : 0;
      if (own > 0) {
        if (!DRY && no9) { FM.keepEst(ROOT, no9, { at: sec9(NOW), min: own, hand: why9 && hand ? own : m9.hand, kumo: why9 && hand ? 0 : m9.kumo, pick: Math.max(0, Math.round((sec9(NOW) - sec9(at)) / 6) / 10), kg: m9.kg, raw: raw9, kind: FM.kindOf(txt9), guess: hand && !estAuto ? Number(hand[1]) : 0, rest: done9 >= 1 }); }
        const cur9 = opt.merge ? restMin9(note, st) : 0; mk = (cur9 + own) + '分'; if (estAuto) { estAuto.mikomi = own; }
        msgs.push('見込み ' + mk + '：' + (why9 && hand ? '窓の数（訳：' + why9 + '）' : m9.why) + (cur9 ? '＋今の仕事の残り ' + cur9 + '分' : '') + (hand && !estAuto && !why9 ? '（窓の見当 ' + hand[1] + '分は使わない・使うなら --mikomi-why）' : ''));
      }
    } catch (e) { msgs.push('見込みの直し：こけた（' + String(e.message || e).slice(0, 60) + '・書いた数のまま）'); }
  }
  /* 枠 760：--cancels <枠の印>（「・」で複数）＝この枠が前の枠を取り消す・言い直す。同じ書き込みで、その枠のまだ始まっていない [ ] の段を drop し（今の仕事なら預けずに済む）、
     台帳の行を「未了：引き継ぎ先 <この枠>」に（この枠の札で一緒に済）、その枠の合図の行を [x]。--merge より先に落とす（束ねる前の今の仕事の枠で引く） */
  if (opt.cancels !== undefined) {
    const cats = splitFrames(opt.cancels).filter(x => x !== at); if (!cats.length) { die(2, '--cancels は取り消す枠の印（YYYY-MM-DD HH:mm:ss・「・」で複数・自分の枠は除く）'); }
    cats.forEach(ca => { const r = dropFrame(ca, [], '取り消し：枠 ' + (jobNumJ(head) || at.slice(11, 16)), []); msgs.push('取り消し：' + (r.err ? r.err + '（段は落としていない）' : dropSay(ca, r))); });
    if (orders !== null) { const h = handoverMark(orders, cats, at); if (h.n) { orders = h.txt; msgs.push('台帳：取り消した枠の行 ' + h.n + ' 件を「未了：引き継ぎ先 ' + at + '」にした（この枠の札で一緒に済・順番待ちには数えない）'); } }
    if (inbox !== null) { const r = inboxMark(inbox, cats); if (r.n) { inbox = r.txt; msgs.push('受信箱：取り消した枠の合図の行 ' + r.n + ' 件を [x]'); } }
  }
  if (opt.merge) {
    if (st.frames.indexOf(at) < 0) { st.frames.push(at); }
    stepsFromOpt(opt.steps, '').forEach(r => st.rows.push(r));
    // 2026-11-23 枠 二百四（棚 #15）：枠を含めた時は、件名を最新の枠の頭へ替える（前は件名が前の枠のまま替わらず、延びの見張りが古い件名の見込みで数えた：19:56）。見込みは --mikomi で書き直す（書かなければ前のまま・注意を出す）。
    st.job = opt.subj ? opt.subj.slice(0, 120) : mergeTitle(st, head);   // 枠 856
    if (!mk) { msgs.push('件名は含めた枠の番号と今の段にしたが、見込みは前のまま（--mikomi N で書き直すと、書いた刻から数え直す）'); }
    msgs.push('今の仕事「' + st.job + '」に枠 ' + at + ' を含めた（本人が含めると言った枠）');
  } else if (isCur) {
    /* 枠 946（2026-12-22）：T4 の本物（12-09〜12-11：同じ受領の刻の別の枠が「同じ枠の受け直し」になり、前の枠の名のまま段だけ替わった）を書く前に止める。
       同じ刻でも、頭か今の仕事名のどちらかに枠の番号が無く、頭が違い、残りの段があるのに段を書き替えようとする時は、書かずに終了 11。 */
    const sameHead = String(st.job || '').slice(0, 30) === String(opt.subj || head).slice(0, 30);
    const placeholder = /^(橋|頭：橋)|合図/.test(String(st.job || ''));   // 鈴の行の仮の名（橋（文書の枠を読む）など）は、枠の頭で受け直すのがふつう
    if (opt.steps && !opt.force && !placeholder && pending(st).length && !sameHead && (!jobNumJ(head) || !jobNumJ(st.job))) {
      die(11, '同じ受領の刻で頭の違う枠を「受け直し」として段を書き替えようとした（今の仕事「' + String(st.job).slice(0, 40) + '」の残り ' + pending(st).length + ' 段が消える）。別の枠なら頭に「枠 N」を入れて frame-in、含めるなら --merge、受け直しなら --force（作法45・枠 946）');
    }
    if (opt.subj) { st.job = opt.subj; } if (opt.steps) { st.rows = stepsFromOpt(opt.steps, head); }
    msgs.push('同じ枠の受け直し（仕事は替えない）');
  } else {
    /* 枠 754（2026-12-15 本人「だからそれも直せ」）：急ぎの枠（頭に【急ぎ】【型：急ぎ】、または --urgent＝本人の言葉に「今すぐ」「先に」「急げ」）は、今の仕事を段の区切りで預けて先に取る。
       預けには「どこまで」（次の段）と割り込んだ枠を残し、急ぎの札の後の resume はその仕事を一番先に戻す。書きかけ（本体・パネル・部品の未 commit）があれば断る（区切りまで書いて commit してから移る）。 */
    const urgent = !!opt.urgent || /【(型：)?急ぎ】|今すぐ|急げ/.test(head);
    if (urgent && st.job && pending(st).length && !opt.force) {
      const dirty = (() => { try { const r = cp.spawnSync('git', ['-C', REPO, 'status', '--porcelain', '--', 'koushu-handan.html', 'panel.html', 'parts', 'ver.txt', 'panel-ver.txt'], { encoding: 'utf8', timeout: 60000 }); return String(r.stdout || '').trim(); } catch (e) { return ''; } })();
      if (dirty) { die(8, '急ぎに移る前に、書きかけを区切りまで書いて commit する（未 commit：' + dirty.split('\n').map(l => l.slice(3)).join('・').slice(0, 160) + '）。--force で通す'); }
    }
    // 枠 967（2026-12-22 15:00 の足し・本人「今やってるやつより先だろ」）：急ぎで取った仕事に札が出る前に、急ぎでない枠を frame-in で上に積まない。
    //   前は 963・958 の frame-in が急ぎの 967 を預けに回し、急ぎが後ろへ回った。急ぎでない枠の取り込みは働き手に任せ、札は急ぎの札の後にする。--force で通す。
    if (!urgent && st.job && st.urgent && pending(st).length && !opt.force && !DRY) { die(8, '今の仕事「' + st.job.slice(0, 40) + '」は急ぎ（' + String(st.urgent).slice(0, 30) + '）で、札がまだ。急ぎでない枠を上に積まない（急ぎの札の後に frame-in・枠 967）。--force で通す'); }
    if (st.job && pending(st).length) {
      const where = urgent ? String((pending(st)[0] || {}).t || '').slice(0, 60) : '';
      stack.push(Object.assign({ at: NOW, job: st.job, frames: st.frames, steps: fmtSteps(st), mikomi: noteGet(note, '見込み') || '', mark: noteGet(note, '印') || '', kind: noteGet(note, '種類') || '' }, urgent ? { where: where, interruptedBy: at } : {}));
      if (urgent) { msgs.push('急ぎで割り込んだ：前の仕事「' + st.job.slice(0, 40) + '」をどこまで＝「' + where + '」で預けた。急ぎの札の後 resume でここから戻る'); }
      stackChanged = true; msgs.push('前の仕事「' + st.job + '」は段が ' + pending(st).length + ' 残っているので預けた（job-stack.json・resume で戻す）。前の仕事に段は足さない');
    } else if (st.job) { msgs.push('前の仕事「' + st.job + '」は段が全部済み'); }
    if (st.frames.length) { queueLedger(st.frames[0], snapSteps(st)); }   // 枠 728：前の仕事の台帳は job-steps/ に今の姿で残す（預けても済でも）
    const prevJob = st.job, prevWhere = st.job && pending(st).length ? String((pending(st)[0] || {}).t || '').slice(0, 60) : '';
    const nst = { job: (opt.subj || head).slice(0, 120), frames: [at], rows: stepsFromOpt(opt.steps, head), other: [], split: splitTxt, shirei: shireiTxt, hataraki: [], route: '', urgent: '', tsunagari: '', est: estAuto ? estAuto.mikomi + '分（' + HM + '）＝' + estAuto.line : '' };   // 枠 761：自動の見込みは台帳にも一行
    if (urgent) { nst.urgent = '急ぎで割り込んだ ' + HM + (prevWhere ? '（預けた：' + String(prevJob).slice(0, 40) + '・どこまで：' + prevWhere + '）' : '（預けた仕事は無い）'); }
    Object.assign(st, nst); swapped = true;
    // 枠 734 段5・段6：振り分けの判じを台帳（回し:）と出力に出す。起こすのは窓（既存の Agent の道）
    try { const rt = routeFrame(at, head); st.route = rt.kind + '｜' + rt.why + '｜' + HM; msgs.push('回し：' + rt.kind + '（' + rt.why + '）'); if (!st.shirei) { st.shirei = '機械｜' + rt.kind + '：' + String(rt.why).slice(0, 50) + (estAuto ? '・見込み ' + estAuto.mikomi + '分' : (mk ? '・見込み ' + mk : '')); } }   /* 枠 876（869 の推し・案B）：振り分けは機械（routeFrame・estimate）が決め、司令塔は機械で決まらない時だけ。札の頭は「司令塔：呼ばない（機械が振り分け）」 */ catch (e) { st.route = '窓｜判じでこけた（' + String(e.message || e).slice(0, 40) + '）｜' + HM; }
    // 控えは新しい仕事の形に：前の本文（完了・ファイル・実測・実機・そのまま）は work-note-prev.txt へ退ける
    const drop = note.blocks.filter(b => /^(完了|ファイル|実測|実機|そのまま)$/.test(b.k));
    if (drop.length) { const t = '---- ' + NOW + '  job-sync frame-in で退けた（前の件名: ' + (noteGet(note, '件名') || '') + '）\n' + drop.map(b => b.k + ': ' + [b.v].concat(b.more).join('\n')).join('\n') + '\n'; if (!DRY) { try { fs.appendFileSync(F.prev, t); } catch (e) { } } msgs.push('前の本文 ' + drop.length + '欄を work-note-prev.txt へ退けた'); }
    note.blocks = note.blocks.filter(b => !/^(完了|ファイル|実測|実機|そのまま|印|種類|見込み)$/.test(b.k));
    noteSet(note, '待ち', 'なし');
  }
  if (opt.mark !== undefined) { noteSet(note, '印', opt.mark || null); }
  if (opt.kind !== undefined) { noteSet(note, '種類', opt.kind || null); }
  if (splitTxt && (opt.merge || isCur)) { st.split = splitTxt; }
  if (st.split) { msgs.push('割った形：' + st.split); }
  /* 枠 983（棚 #91・案1）：受けた時に、どの枠と同じ所を触るか・どの枠の後でないとできないかを段の台帳の「つながり:」に一行書く。
     判じに効くのは窓が書いた --files だけ。--files が無い時の枠の文の字面からの見当は、この行に見せるだけで frame-owner.tsv の files には書かない（未記入＝全部とぶつかる安全側のまま・裏取り 1 回目 条件 4）。
     判じは frame-owner.js の judge（add と同じ判じを書かずに返す）。frame-owner.js に judge が無い（前の版）時は、この塊を飛ばして前と同じ動き（条件 2）。書くのは下の ownerCall の add */
  try {
    const hasF = typeof opt.files === 'string' && opt.files.trim();
    const fl = hasF ? opt.files.trim() : '', guess = hasF ? [] : [...filesInText(frameText(at, head))];
    const af = typeof opt.after === 'string' ? opt.after.trim() : '';
    fiOwner = { files: fl, fsrc: hasF ? '窓' : '', after: af };
    const FOJ = foModule();
    if (!FOJ) { throw new Error('frame-owner.js に judge が無い（前の版）'); }
    const j = FOJ.judge(at, head, { files: fl, fsrc: fiOwner.fsrc, after: af }, null, NOW);
    const parts = [];
    if (j.readOnly) { parts.push('読むだけ＝並べる'); }
    j.rel.filter(x => x.kind === 'same').forEach(x => parts.push('同じ所＝枠 ' + x.no + '（' + x.files.slice(0, 3).join(',') + '）・順に'));
    j.rel.filter(x => x.kind === 'after').forEach(x => parts.push('後＝枠 ' + x.no + (x.state === '済' ? '（済）' : !x.state ? '（台帳に無い）' : '')));
    if (!j.files.length && !j.readOnly) { parts.push('書き物未記入＝窓が決める（--files）'); }
    else if (!parts.length) { parts.push('無し＝並べる'); }
    const line = parts.join('／') + '｜' + (j.state === '並び' ? '並び：' + j.why : j.state) + '｜書き物：' + (j.files.length ? j.files.slice(0, 6).join(',') : (j.readOnly ? '読むだけ' : '未記入' + (guess.length ? '（見当：' + guess.slice(0, 6).join(',') + '・判じに使わない）' : ''))) + '｜' + HM;
    const no = jobNumJ(head);
    if (opt.merge) { st.tsunagari = (st.tsunagari ? st.tsunagari + ' ＋ ' : '') + (no ? '枠 ' + no + '：' : '') + line; } else { st.tsunagari = line; }
    msgs.push('つながり：' + line);
  } catch (e) { msgs.push('つながり：書いていない（' + String(e.message || e).slice(0, 60) + '）。frame-owner への add は前のまま'); }
  /* 枠 1123：枠の頭の一行「印：速さ」（動く=N・分=N・訳=… を足してよい）を受けた時に読み、印の台帳 narabi-shirushi.tsv に残す。
     枠に印が抜けていて中身が当てはまる時は、窓が --shirushi "動く=N 訳=…"（または job-sync.js shirushi <枠> …）で付ける（受領に一行）。
     物差し：済んだ後に、ほかの枠が速く済むか、止まらなくなる物。画面・言葉・調べ物には付けない。印は順だけを変え、門・許し・裏取りは飛ばさない */
  try {
    const NR = nrModule(), no1123 = jobNumJ(head);
    if (NR && no1123 && !opt.merge && !isCur) {
      const byWin = typeof opt.shirushi === 'string' && opt.shirushi.trim();
      const sh = byWin ? NR.fromText('印：速さ ' + opt.shirushi.trim()) : NR.fromText(frameText(at, head).split(/\r?\n/).slice(0, 3).join('\n'));
      if (sh && !DRY) { NR.keepShirushi(ROOT, no1123, sh, byWin ? '窓（受領で付けた）' : '枠の頭', NOW); }
      if (sh) { msgs.push(NR.shirushiLine(sh) + (byWin ? '（窓が付けた：受領に一行）' : '（枠の頭の一行）') + '＝並べ方（narabi.js）で印の段へ'); }
    }
  } catch (e) { msgs.push('印：読めなかった（' + String(e.message || e).slice(0, 60) + '）'); }
  if (mk) { noteSet(note, '見込み', mk); }   // 紙 2054：見込みが無い時に「不明」を必ず書く決め（センコ・枠 15）は外した
  if (orders !== null) { const r = bridgeRename(orders, at, head); if (r.txt !== orders) { orders = r.txt; msgs.push('台帳：' + r.msg); } }
  if (opt.from && orders !== null) { const r = handoverMark(orders, splitFrames(opt.from), at); if (r.n) { orders = r.txt; msgs.push('台帳：前の行 ' + r.n + ' 件を「未了：引き継ぎ先 ' + at + '」にした（この枠の札で一緒に済になる・順番待ちには数えない）'); } else { msgs.push('台帳：--from の行が見つからない（未了の行の刻を「・」で）'); } }
  else if (!opt.from && /の[①②③④⑤]|の続き|引き継/.test(head)) { msgs.push('注意：頭の一行が前の枠の続きに見える。前の行を引き継ぐなら --from <前の行の刻> を付ける（付けないと前の行が順番待ちに残る）'); }
  if (inbox !== null) { const r = inboxMark(inbox, [at]); if (r.n) { inbox = r.txt; msgs.push('受信箱：合図の行 ' + r.n + ' 件を [x]'); } }
  { const no = jobNumJ(head) || jobNumJ(st.job); const s0 = flowFirstStart(at, no) || NOW; flowQ.push(flowRow('frame-in', at, no, s0, st, opt.merge || isCur ? '' : String(st.route || '').split('｜')[0])); }   // 枠 734 段1
} else if (ev === 'yoshi') {
  const only = opt.only ? Number(opt.only) : 0; let n = 0;
  // 2026-11-22 枠 九十三（見直しの中2）：今の仕事に [決] が無ければ何も書かずに止まる（関わりの無い今の仕事の見込み・印を替えない）
  if (!st.rows.some((r, i) => r.k === '決' && (!only || only === i + 1))) {
    const inStack = stack.some(j => parseSteps(j.steps).rows.some(r => r.k === '決'));
    die(6, '今の仕事に [決] の行が無い（何も書いていない）' + (inStack ? '。預けた仕事に [決] がある：先に resume --swap で戻してから yoshi' : ''));
  }
  const mk = mikomiOf(opt.mikomi); if (!mk) { die(2, 'yoshi は --mikomi N|不明 が要る（許可の後は見込みを書き直す）'); }
  st.rows.forEach((r, i) => { if (r.k === '決' && (!only || only === i + 1)) { r.k = ' '; r.t = (opt.text && (only || st.rows.filter(x => x.k === '決').length <= 1)) ? opt.text : unWait(r.t); n++; } });
  msgs.push('[決] の行 ' + n + ' 件を [ ] にした');
  st.job = opt.subj ? opt.subj : unWait(st.job);
  noteSet(note, '見込み', mk); noteSet(note, '待ち', 'なし'); noteSet(note, '印', null);
  if (inbox !== null) { const r = inboxMark(inbox, st.frames); if (r.n) { inbox = r.txt; msgs.push('受信箱：今の仕事の合図の行 ' + r.n + ' 件を [x]'); } }
} else if (ev === 'step-done') {
  const w = pos[0] || 'next'; let idx = -1;
  // 枠 734 段3：next は [決]・[雲] を飛ばして最初の [ ] へ（[決]・[雲] は残す）。[ ] が無く待ちの段だけなら止まる
  if (w === 'next') { idx = st.rows.findIndex(r => r.k === ' '); if (idx < 0 && pending(st).length) { die(2, '[ ] の段が無い。残りは ' + waitTally(st) + '（[決] は yoshi の後、[雲] は雲の戻りの後に step-done <番号>）'); } } else if (/^[0-9]+$/.test(w)) { idx = Number(w) - 1; }
  if (idx < 0 || idx >= st.rows.length) { die(2, '段 ' + w + ' が無い（段は ' + st.rows.length + '）'); }
  if (st.rows[idx].k === '決') { die(2, '段 ' + (idx + 1) + ' は [決]（許可待ち）。許可を受けたなら yoshi を先に'); }
  if (isDropped(st.rows[idx])) { die(2, '段 ' + (idx + 1) + ' は取り消しで「やらない」にした段（済にしない・何も書いていない）'); }   // 枠 760
  const skipped = w === 'next' ? st.rows.slice(0, idx).filter(r => r.k === '決' || r.k === '雲').length : 0;
  st.rows[idx].k = 'x'; if (st.frames.length > 1 && /^枠 [0-9・]+：今：/.test(st.job)) { st.job = mergeTitle(st, ''); }   // 枠 856：まとめた仕事は段が進むたびに件名の「今：」を次の段へ
  msgs.push('段 ' + (idx + 1) + '「' + st.rows[idx].t.slice(0, 30) + '」を [x]' + (skipped ? '（前の待ちの段 ' + skipped + ' は飛ばして残した）' : ''));
  const mk = mikomiOf(opt.mikomi); if (mk) { noteSet(note, '見込み', mk); }
  { const at0 = st.frames[0] || '', no = jobNumJ(st.job); flowQ.push(flowRow('step-done', at0, no, flowFirstStart(at0, no), st, '')); }   // 枠 734 段1（取りかかりは frame-in の行から引く）
} else if (ev === 'card-out') {
  if (!opt.done) { die(2, 'card-out は --done 文 が要る'); }
  const left = pending(st);
  if (left.length && !opt.force) { die(3, '段が ' + left.length + ' 残っている（step-done で済にするか --force）'); }
  /* 枠 947（棚 #87）：枠の札は、書き換えの道具を持たない裏取り係（.claude/agents/uradori.md・Read/Grep/Glob だけ）の返しを --ura <ファイル> で渡してから出す。
     返しに「判定：不合格」があれば札を出さず何も書かずに止まる（終了 9・残りの段へ戻る）。渡さない時は --noura "訳"（訳は札に出る）。記録は ura-log.tsv。 */
  let uraHead = '', uraStop = null;   // 枠 951：uraStop＝3 回続けて不合格で止めた時の中身
  if (st.frames.length && !opt.dry) {
    const jno = jobNumJ(st.job) || '';
    /* 枠 983（棚 #130・枠 957 の続き）：種（ura-pick.js の kindOf）を 5 列目に足す。抜き取りの種かを ura-pick.js が ura-log.tsv から決める。戻し方：job-sync.js.bak-20261223-w983-130 */
    let UP = null; try { UP = require(HERE + '/ura-pick.js'); } catch (e) { }
    const uraKind = UP ? UP.kindPair({ job: st.job, files: opt.files || '', urgent: st.urgent, split: st.split, rows: st.rows }) : '';   // 枠 983 案 A：割り・段の字も読む。裏取り 2 回目の直し：件名と --files の種と違えば「前・後」の二つを書く（:974 の足した段の字で種が移っても、やり直しの合格が別の種の続きに付かない）
    const uraTag = (((UP && UP.jobTag) ? String(UP.jobTag(st.job) || '') : '').replace(/[\t\r\n]+/g, ' ').trim()) || '（件名なし）', uraId = jno ? '枠 ' + jno : String(st.job || '').replace(/[\t\r\n]+/g, ' ').slice(0, 30);   // 9 回目：（a）「（件名なし）」の補いは UP の有無の外（UP が null でも 6 列目を書く）・（c）番号の無い枠の 2 列目も TAB と改行を空白に   // 裏取り 5 回目の直し：6 列目＝件名の頭（棚 N か件名の頭 20 字）。uraId＝2 列目。8 回目：件名の頭が空（件名が「枠 N」だけ）の時は「（件名なし）」を書き、6 列目を空にしない（空の 6 列目は 5 回目より前の古い行だけになる）
    const uraLog = (verdict, why, kd) => { kd = kd || uraKind; try { fs.appendFileSync(ROOT + '/ura-log.tsv', NOW.toLocaleString('sv-SE') + '\t' + uraId + '\t' + verdict + '\t' + String(why || '').replace(/[\t\r\n]+/g, ' ').slice(0, 300) + (kd ? '\t' + kd : (uraTag ? '\t' : '')) + (uraTag ? '\t' + uraTag : '') + '\n'); } catch (e) { } };   // 裏取り 3 回目の直し：kd で種を替えて書ける・5 回目：6 列目に件名の頭
    if (typeof opt.ura === 'string' && opt.ura) {
      const ut = String(rd(opt.ura) || '').replace(/^\uFEFF/, '');
      if (!/^裏取り：/m.test(ut) || !/^判定：(合格|不合格)/m.test(ut)) { die(9, '--ura のファイルに裏取り係の返しの形（「裏取り：枠 N」と「判定：合格／不合格」の行）が無い：' + opt.ura + '（何も書いていない）'); }
      const hd = /^裏取り：[ 　]*枠[ 　]*([0-9]+)/m.exec(ut);
      if (jno && hd && hd[1] !== String(jno)) { die(9, '--ura の返しは枠 ' + hd[1] + ' の物で、今の仕事は枠 ' + jno + '（何も書いていない）'); }
      const ng = ut.split(/\r?\n/).filter(l => /｜不合格[^｜]*｜/.test(l));   // 枠 951：「不合格（一部）」も拾う
      if (/^判定：不合格/m.test(ut)) {
        uraLog('不合格', ng.join('／'));
        /* 枠 951（2026-12-22）：続けての不合格を ura-log.tsv（会話を切っても残る）から数える。3 回未満は「直す」「裏取りし直す」の段を足して戻る（止まりの関門が段の残りで窓を続けさせる）。
           3 回目は止める：札は「止めた」で出し、済みにしない（台帳の行と受信箱の合図はそのまま）。訳は三回分と通らない条件と直した所。戻し方：job-sync.js.bak-20261222-w951。 */
        const runs = []; try { String(rd(ROOT + '/ura-log.tsv') || '').split(/\r?\n/).map(l => l.split('\t')).filter(c => c.length >= 3 && c[1] === '枠 ' + jno).forEach(c => { if (c[2] === '不合格') { runs.push(c[3] || ''); } else { runs.length = 0; } }); } catch (e) { }
        const nNg = runs.length;
        if (nNg < 3 || !jno) {
          const fixAt = st.rows.findIndex(r => r.k === ' ' && /^札/.test(r.t));
          const add = [{ k: ' ', t: '裏取りの不合格を直す（' + nNg + ' 回目・3 回で止める）：' + ng.map(x => x.split('｜')[0]).join('／').slice(0, 120) }, { k: ' ', t: '裏取りをし直す（二回目から：不合格だった条件・直しで触った所・前に合格した条件を壊していないかを頼み書きに書く）' }];
          if (fixAt >= 0) { st.rows.splice(fixAt, 0, ...add); } else { st.rows.push(...add, { k: ' ', t: '札' }); }
          /* 枠 975・950 の詰まり番（2026-12-22 20:55・22:03）：段を足しても控えの見込みが元の残り（5〜15分）のままで、詰まり番（mikomiAt＋見込み）が「見込み超え」を立てた。
             足した二段の見込みを、ura-log.tsv の「不合格の行 → 同じ枠の次の裏取りの行」の分（直し＋裏取りし直し）の上側 3/4 で書き直す（90分超は預けの間と見て除く・3 件未満は 30分）。
             控えを今書くので、inbox-watch が mikomiAt を今の刻で打ち直す（同じ字だと打ち直さないので、前と同じなら 1分足す）。戻し方：job-sync.js.bak-20261222-mikomi */
          const uf = uraFixMin(); let addMk = uf.min; const addWhy = uf.why;
          const oldMk = noteGet(note, '見込み'); if (oldMk === addMk + '分') { addMk += 1; }
          noteSet(note, '見込み', addMk + '分');
          if (!DRY) { try { fs.writeFileSync(F.steps, fmtSteps(st)); } catch (e) { } try { const nt = fmtNote(note); fs.writeFileSync(F.note, String(orig.note).indexOf('\r\n') >= 0 ? nt.replace(/\r?\n/g, '\r\n') : nt); } catch (e) { } }   /* 写しと同じく直に書く（withEol は下で const なのでここでは使えない） */
          die(9, '裏取り係が不合格を出した（続けて ' + nNg + ' 回目・3 回で止める）。札は出さず、直す段と裏取りし直す段を足した。見込みを ' + (oldMk || '無し') + '→' + addMk + '分に書き直した（' + addWhy + '）：' + ng.join('／').slice(0, 400));
        }
        uraStop = { n: nNg, runs: runs.slice(-3), ng: ng };
        uraHead = '裏取り：3 回続けて不合格で止めた（済みにしない・本人の一言が要る＝知らせの題は 🙋 本人の一言が要る止まり・watch-notify の枠 818）。通らない条件：' + ng.map(x => x.split('｜')[0]).join('／') + '。1 回目：' + runs[runs.length - 3] + '。2 回目：' + runs[runs.length - 2] + '。3 回目：' + runs[runs.length - 1] + '。直した所：' + (opt.files || '（--files に無い）');
        opt.title = '⛔ 裏取りが 3 回通らないので止めた（枠 ' + jno + '）';
      } else {
      const nOk = ut.split(/\r?\n/).filter(l => /｜合格｜/.test(l)).length, nTe = ut.split(/\r?\n/).filter(l => /｜本人の手｜/.test(l)).length;
      uraHead = '裏取り：合格（書き換えの道具を持たない裏取り係・条件 ' + nOk + ' 合格' + (nTe ? '・本人の手 ' + nTe : '') + '）';
      /* 裏取り 3 回目の直し：同じ枠で続いた不合格の行（:970 と同じ拾い方）の種が今の種に無ければ「・」で繋いで書く（--files が替わって種が移ったやり直しの合格は、揺れた合格になり続きに数えない） */
      let okKind = uraKind; try { if (okKind && UP && UP.readLog && UP.sameTag) { const ref = jno ? String(jno) : '件 ' + uraId.trim(); let open = []; UP.readLog(String(rd(ROOT + '/ura-log.tsv') || '')).filter(r => r.ref === ref).forEach(r => { const t = String(r.tag || '').trim(); if (r.verdict === '不合格') { open.push({ t: t, kinds: r.kinds }); } else if (r.verdict === '合格') { open = t === '（件名なし）' ? open : (t ? open.filter(x => x.t !== t) : []);   /* 9 回目（b）：6 列目が「（件名なし）」の合格は何も切らない */ } });   /* 裏取り 7 回目の直し：ura-pick.js の ngStep と同じ形。拾いは広く（sameTag）、切りは狭く（6 列目が字の通り同じ合格だけ・6 列目の無い古い合格は全部）。4 回目（ロ）：合格の行でだけ切る（:970 の 951 の 3 回の数えは今のまま） */ const have = okKind.split('・'); open.filter(x => UP.sameTag(x.t, uraTag)).forEach(x => (x.kinds || []).forEach(k => { if (have.indexOf(k) < 0) { have.push(k); } })); okKind = have.join('・'); } } catch (e) { }
      uraLog('合格', '条件 ' + nOk + (nTe ? '・本人の手 ' + nTe : '') + '・' + opt.ura, okKind);
      }
    } else if (typeof opt.noura === 'string' && opt.noura.trim()) {
      uraHead = '裏取り：通していない（' + opt.noura.trim() + '）'; uraLog('通さない', opt.noura);
    } else {
      /* 枠 983：--ura も --noura も無い時、抜き取りの種で当たりの外なら裏取りなしで札を出す（必ずの種・前に不合格が出た種・当たりの枠は今までどおり断る） */
      let pk = null; try { pk = UP ? UP.decide({ jno: jno, job: st.job, files: opt.files || '', urgent: st.urgent, split: st.split, rows: st.rows, nframes: (st.frames || []).length, logText: rd(ROOT + '/ura-log.tsv') }) : null; } catch (e) { pk = null; }
      if (pk && !pk.call) { uraHead = '裏取り：抜き取りの外（' + pk.why + '）'; uraLog('抜き取りの外', pk.why); }
      else { die(9, '枠の札は裏取り係（uradori・書き換えの道具なし）の返しを --ura <ファイル> で渡す。通さない時は --noura "訳"（何も書いていない・枠 947）' + (pk ? '。裏取りを呼ぶ訳：' + pk.why + '（枠 983）' : '')); }
    }
    if (uraHead) { opt.done = uraHead + '。' + opt.done; }
  }
  // 枠 949（棚 #90）：段が全部済んだ札（--force で残りを潰した札・枠の無い札は除く）だけ、会話を切ってよい印 clear-want.txt を後で書く
  if (!left.length && st.frames.length && st.rows.length) { clearWantJob = jobNumJ(st.job) ? '枠 ' + jobNumJ(st.job) : String(st.job || '').slice(0, 40); }
  if (left.length) { st.rows.forEach(r => { r.k = 'x'; }); msgs.push('--force：残りの段 ' + left.length + ' を [x]'); }
  /* 枠 二百七十四：この仕事の間に許しを断られた操作があれば、札の完了欄に出し、問いが無ければ『許しを足すか』をヨシ待ちに立てる（黙って終わらせない・広い許しは使わない） */
  try {
    const lg = (rd(F.log) || '').split(String.fromCharCode(10)).map(l => l.split(String.fromCharCode(9))).filter(c => c.length >= 3 && /^20[0-9]{2}-/.test(c[0]) && c[1] === 'frame-in');
    const since = lg.length ? Date.parse(lg[lg.length - 1][0].replace(' ', 'T')) : (Date.now() - 3 * 3600000);
    const DS = require(ROOT + '/denial-scan.js'), den = DS.scanAll ? DS.scanAll(since) : DS.scan(since);   /* 枠 745：働き手の断りも */
    if (den.length) {
      opt.done = opt.done + '　【許しが断られた操作 ' + den.length + '件（やり直さず・許しは足していない・枠 541）：' + den.slice(0, 5).map(DS.line).join('／') + '】';
      msgs.push('許しが断られた操作 ' + den.length + ' 件を札に一行で出した（問いは立てない・枠 541）');
    }
  } catch (e) { }
  var askMark = '';
  if (opt.ask !== undefined) {   // 枠 三百八十六：何も書く前に断る
    const miss = askMissing(opt.ask);
    if (miss.length) { die(7, '--ask の問いの札の形が揃っていないので、印は立てない（何も書いていない）。足りない物：' + miss.join('／') + '。例 --ask $\'問い：この形で進めてよいですか。\\n推し：直して\\n直しの案：色を薄くする\''); }
  }
  if (opt.ask && String(opt.ask).trim()) { askMark = newAskMark(NOW); }
  else if (/本人に訊く/.test(String(opt.done))) { msgs.push('注意：--done に「本人に訊く」がある。問いは --ask で終わりの札から切り出し、別の🙋の札にする（枠 百四十五）'); }
  /* 枠 559：札の頭に「司令塔：呼んだ／呼ばない」と訳を一行。枠ごとの見込み・実測・呼んだか・使った分を shirei-calls.tsv に残す（一週間ぶんで線20分の見直し用） */
  let shireiHead = '';
  try {
    const sh = String(st.shirei || ''), who = sh.split('｜')[0], why = sh.replace(/^[^｜]*｜/, '').trim();
    shireiHead = !sh ? '司令塔：記録なし' : (who === '呼ばない' ? '司令塔：呼ばない（' + why + '）' : (who === '機械' ? '司令塔：呼ばない（機械が振り分け：' + why + '）' : who === '窓' ? '司令塔：返しが2分を過ぎたので窓が割った' : '司令塔：呼んだ（' + who + '）'));
    const t0 = st.frames.length ? Date.parse(String(st.frames[0]).replace(' ', 'T')) : NaN;
    const realMin = isNaN(t0) ? '' : String(Math.round((Date.parse(NOW.replace(' ', 'T')) - t0) / 60000));
    let used = '';
    try { const fu = JSON.parse(fs.readFileSync(path.join(HERE, 'frame-use-live.json'), 'utf8')); if (fu && fu.rec && typeof fu.rec.lastPct === 'number' && typeof fu.rec.startPct === 'number') { used = ''; } } catch (e) { }
    let est9 = String(noteGet(note, '見込み') || '').replace(/分.*$/, ''), act9 = realMin;   // 枠 925：見込み・実測・使った分は frame-measure.js の一つの数え方（手を付けていた分で比べる）。この刻より前の行の「実測」は受けてから札までの分
    try { const r9 = require(HERE + '/frame-measure.js').report(String(jobNumJ(st.job)), sec9(NOW), ROOT); if (r9.all > 0) { act9 = String(Math.round(r9.act)); if (r9.est) { est9 = String(r9.est); } used = r9.used ? String(Math.round(r9.used.pct * 10) / 10) : ''; } } catch (e) { }
    const cp = path.join(HERE, 'shirei-calls.tsv');
    const ln = [NOW, st.job, who || '記録なし', est9, act9, why, used].map(x => String(x).replace(/[\t\r\n]/g, ' ')).join(String.fromCharCode(9)) + String.fromCharCode(10);
    if (!DRY) { if (!fs.existsSync(cp)) { fs.writeFileSync(cp, ['刻', '仕事', '司令塔', '見込み分', '実測分', '割り方', '使った分%'].join(String.fromCharCode(9)) + String.fromCharCode(10)); } fs.appendFileSync(cp, ln); }
  } catch (e) { }
  if (shireiHead && String(opt.done).indexOf('司令塔：') >= 0) { shireiHead = ''; }
  /* 枠 569 一：札の頭に「刻：」の一行（着手・最初の書き込み・最初と最後の commit・札）。考え＝着手→最初の書き込み、書き込み＝最初の書き込み→最後の commit。
     書き込みの刻は edit-times.tsv（直し袋のフックが Edit・Write のたびに書く）、commit は koushu-handan の git log（着手より後）。job-times.tsv にも一行残す。 */
  let timesHead = '';
  try {
    const T = String.fromCharCode(9), N = String.fromCharCode(10), p2 = n => String(n).padStart(2, '0'), hm = t => { const d = new Date(t * 1000); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
    let t0 = 0; try { const m = /at=([0-9]+)/.exec(fs.readFileSync(path.join(HERE, 'work-started.txt'), 'utf8')); if (m) { t0 = Number(m[1]); } } catch (e2) {}
    if (t0) {
      const nowS = Math.floor(Date.now() / 1000);
      let w1 = 0; try { fs.readFileSync(path.join(HERE, 'edit-times.tsv'), 'utf8').split(N).forEach(l => { const t = Number(l.split(T)[0]); if (t >= t0 && (!w1 || t < w1)) { w1 = t; } }); } catch (e2) {}
      let cs = []; try { cs = cp.execFileSync('git', ['-C', 'C:/Users/user/Desktop/mahjong/koushu-handan', 'log', '--since=@' + t0, '--format=%ct'], { encoding: 'utf8', timeout: 15000 }).split(N).map(Number).filter(Boolean).sort(); } catch (e2) {}
      const c1 = cs[0] || 0, c2 = cs[cs.length - 1] || 0, mins = (a1, b1) => Math.max(0, Math.round((b1 - a1) / 60));
      timesHead = '刻：着手 ' + hm(t0) + (w1 ? '／最初の書き込み ' + hm(w1) + '（考え ' + mins(t0, w1) + '分）' : '') + (c1 ? '／commit ' + hm(c1) + (c2 > c1 ? '〜' + hm(c2) : '') + (w1 ? '（書き込み ' + mins(w1, c2) + '分）' : '') : '') + '／札 ' + hm(nowS);
      try { fs.appendFileSync(path.join(HERE, 'job-times.tsv'), [hm(nowS), String(st.job || ''), t0, w1, c1, c2, nowS].join(T) + N); } catch (e2) {}
    }
  } catch (e) { timesHead = ''; }
  if (shireiHead && timesHead) { shireiHead += '。' + timesHead; }
  /* 枠 572・573：枠の終わりに使用量の台帳を一度 tick（誤りで札を止めない） */
  if (!DRY) { try { cp.execFileSync(process.execPath, [path.join(HERE, 'usage-ledger.js'), 'tick'], { timeout: 30000, stdio: 'ignore', killSignal: 'SIGKILL' }); } catch (e) {} }
  /* 枠 569 四：札の本文に「残りは N の後」等があれば later-wait.js add で待ちの行を作る（N が済めば詰まり番が受信箱へ積む） */
  try { const fr = (/枠[ ]*([0-9]+)/.exec(String(st.job || '')) || [])[1] || ''; if (/の後|が済んだら/.test(String(opt.done || ''))) { cp.execFileSync(process.execPath, [path.join(HERE, 'later-wait.js'), 'add', '--text', String(opt.done), '--from', fr], { timeout: 15000, stdio: 'ignore' }); } } catch (e) {}
  /* 枠 776：調べの報告 reports/w<枠>.md の「## 残り」の節の「直す」行を台帳の未了に積む（zan-pick.js・節が無ければ何もしない・誤りで札を止めない） */
  if (!DRY) { try { const fz = (/枠[ ]*([0-9]+)/.exec(String(st.job || '')) || [])[1] || ''; if (fz) { const oz = cp.execFileSync(process.execPath, [path.join(HERE, 'zan-pick.js'), fz], { timeout: 15000, encoding: 'utf8', killSignal: 'SIGKILL' }); if (/積んだ/.test(oz)) { process.stdout.write(oz); } } } catch (e) {} }
  /* 枠 567 三：札の頭に「袋：N件読んだ」（直し袋の差し込み naoshi-bag-log.tsv のうち、この仕事を始めた刻より後の分） */
  try { const T = String.fromCharCode(9); let since = ''; try { const m = /at=([0-9]+)/.exec(fs.readFileSync(path.join(HERE, 'work-started.txt'), 'utf8')); if (m) { const d = new Date(Number(m[1]) * 1000), p = n => String(n).padStart(2, '0'); since = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); } } catch (e2) {} const rows = fs.readFileSync(path.join(HERE, 'naoshi-bag-log.tsv'), 'utf8').split(String.fromCharCode(10)).filter(Boolean).map(l => l.split(T)).filter(c => !since || c[0] >= since.replace('T', ' ').slice(0, 19)); const files = rows.map(c => String(c[1] || '').split('/').pop()); if (shireiHead) { shireiHead += '。袋：' + rows.length + '件読んだ' + (files.length ? '（' + Array.from(new Set(files)).slice(0, 4).join('・') + '）' : ''); } } catch (e) { if (shireiHead) { shireiHead += '。袋：0件読んだ'; } }
  const KAN570 = (t) => { try { return require(require('path').join(require('os').homedir(), '.claude', 'kansuji.js')).toArabic(String(t)).text; } catch (e) { return t; } };   // 枠 570・571：数は算用数字に
  ['done', 'measure', 'jikki'].forEach(k => { if (typeof opt[k] === 'string') { opt[k] = KAN570(opt[k]); } }); if (shireiHead) { shireiHead = KAN570(shireiHead); }
  noteSet(note, '完了', (shireiHead ? shireiHead + '。' : '') + (st.split && String(opt.done).indexOf('割った形') < 0 && String(opt.done).indexOf('割らない') < 0 ? '割った形：' + st.split + '。' : '') + opt.done + (askMark ? '　問いは 印 ' + askMark + ' へ（🙋ヨシしてください）' : ''));
  if (opt.files !== undefined) { noteSet(note, 'ファイル', opt.files || null); }
  if (opt.measure !== undefined) { noteSet(note, '実測', opt.measure || null); }
  if (opt.jikki !== undefined) { noteSet(note, '実機', opt.jikki || null); }
  if (opt.kind !== undefined) { noteSet(note, '種類', opt.kind || null); }
  noteSet(note, '待ち', 'なし'); noteSet(note, '印', null);
  alignNote(note, st, false);
  const title = opt.title || '✅ 終わりました';
  if (uraStop) { msgs.push('裏取りが 3 回続けて不合格：札は「止めた」で出す。台帳の行と受信箱の合図は済みにしない（枠 951）。次の枠へ進む（resume か frame-in）'); }
  if (orders !== null && st.frames.length && !uraStop) { const r = ledgerClose(orders, fmtNote(note), st.frames, title); if (r.txt !== orders) { orders = r.txt; } lcLog = r.log; msgs.push('台帳：' + (r.log.trim().split('\n').pop() || '').split('\t').pop()); const hc = handoverClose(orders, st.frames); if (hc.n) { orders = hc.txt; msgs.push('台帳：引き継いだ前の行 ' + hc.n + ' 件も一緒に済にした'); } }
  if (inbox !== null && !uraStop) { const r = inboxMark(inbox, st.frames); if (r.n) { inbox = r.txt; msgs.push('受信箱：この仕事の合図の行 ' + r.n + ' 件を [x]'); } }
  if (orders !== null && st.frames.length && !uraStop) { const openAt = new Set(); String(orders).split(/\r?\n/).forEach(l => { const c = l.split('\t'); if (c.length >= 4 && /^未了/.test(c[3])) { openAt.add(c[0]); } }); foAlso = st.frames.slice(1).filter(a => !openAt.has(a)); }   // 枠 983（裏取り 2・3 回目）：上で orders を閉じた後、束ねた枠のうち orders に未了の行が一つも残っていない枠だけを frame-owner でも閉じる（ownerCall の done --also）。止めた札・orders が読めない時は閉じない（orders と食い違わせない）
  if (stack.length) { msgs.push('預けた仕事が ' + stack.length + ' 件（次は resume か frame-in）'); const nS996 = Math.floor(Date.now() / 1000), fr996 = sakiniFront(nS996), ad = JO.advise(stack, nS996, flowRows(), fr996); if (fr996 && !ad.first) { msgs.push(frontLine(fr996)); } if (ad.line) { msgs.push(ad.line); } }   // 枠 794：待ちの長い預けを先に戻すかを一行
  { const at0 = st.frames[0] || '', no = jobNumJ(st.job); flowQ.push(flowRow('card-out', at0, no, flowFirstStart(at0, no), st, '')); }   // 枠 734 段1：札の刻（取りかかり→札を測る）
} else if (ev === 'resume' || ev === 'park') {
  if (ev === 'park') { opt.swap = true; opt.force = true; if (!stack.filter(x => !JO.parkBack(x, Math.floor(Date.now() / 1000), flowRows()).parked).length) { die(2, '脇へ置くと戻す預けが無い（脇へ置かない）'); } }
  if (!stack.length) { die(2, '預けた仕事が無い'); }
  // 2026-11-22 枠 九十三（見直しの大2）：card-out の後、札になる前に resume すると「完了:」が消える（枠 十四の形）。札が出るまで断る（frame-in の守りと同じ見方）
  if (!opt.force && noteUnsent(orig.note)) { const ob = outboxUnsent(note); if (ob.ok) { msgs.push('札がまだ出ていない完了があったので、札を控え（card-outbox・' + ob.id + '）へ移して戻す。見張りが4分たてば出す（窓は待たない）'); } else { die(4, '札を控え（card-outbox）へ移せなかった。先に止まって札を出してから resume（--force で通す）'); } }   // 枠 百四十八
  // 枠 967（裏取り 1 回目）：急ぎで取った仕事に札が出る前は、resume --swap でも預けに回さない（frame-in の断りと同じ・--force で通す）。戻す仕事の急ぎの印は持ち越さない（下の Object.assign で urgent を空に）
  if (pending(st).length && opt.swap && st.urgent && !opt.force) { die(8, '今の仕事「' + st.job.slice(0, 40) + '」は急ぎで、札がまだ。resume --swap で預けに回さない（枠 967）。--force で通す'); }
  if (pending(st).length && !opt.swap) { die(3, '今の仕事に段が ' + pending(st).length + ' 残っている（--swap で入れ替え）'); }
  // 枠 794：急ぎで預けた物 → 待ちの長い順（枠を受けた刻から）。脇へ置いた物は戻す時が来るまで選ばない（job-order.js）
  let ui = JO.pick(stack, Math.floor(Date.now() / 1000), flowRows());
  if (ui < 0 && !opt.job) { die(2, '戻せる預けが無い（全部脇・戻す刻を待つ）'); }
  // 枠 789（2026-12-16）：--job <枠の番号か枠の印> で戻す仕事を名指す。前は一番後ろ（か急ぎで預けた物）しか戻せず、窓が預けを手で並べ替えて resume を何度も回し、その間パネルに関わりの無い古い仕事（段なし・47/47）が出た
  if (opt.job) { const q = String(opt.job).trim(), qn = q.replace(/^枠[ ]*/, ''); ui = stack.findIndex(x => (x.frames || []).includes(q) || (/^[0-9]+$/.test(qn) && new RegExp('枠[ ]*' + qn + '(?![0-9])').test(String(x.job || '')))); if (ui < 0) { die(5, '預けに「' + q + '」の仕事が無い（何も書いていない）'); } }   // 枠 754：急ぎで預けた仕事を先に戻す（--swap の入れ替えで後ろへ回っていても）
  const top = ui >= 0 ? stack.splice(ui, 1)[0] : stack.pop(); stackChanged = true; swapped = true;
  if (top.interruptedBy) { msgs.push('急ぎで預けた仕事を戻す（どこまで：' + (top.where || '') + '）'); }
  if (pending(st).length) { stack.unshift({ at: NOW, job: st.job, frames: st.frames, steps: fmtSteps(st), mikomi: noteGet(note, '見込み') || '', mark: noteGet(note, '印') || '', kind: noteGet(note, '種類') || '' }); msgs.push('今の仕事「' + st.job + '」と入れ替えた');
    // 枠 794：park は今の仕事を脇へ置く。回数は job-park.json（枠の印ごと）に数え、戻す刻を 60→120→240 分と延ばす。--fix <直しの枠の印> の札が出たら刻を待たずに戻す
    if (ev === 'park') { const pf = ROOT + '/job-park.json'; let pj = {}; try { pj = JSON.parse(fs.readFileSync(pf, 'utf8')); } catch (e) { } const k0 = st.frames[0] || st.job; const n = (pj[k0] || 0) + 1; pj[k0] = n; try { fs.writeFileSync(pf, JSON.stringify(pj)); } catch (e) { } const nowS = Math.floor(Date.now() / 1000); stack[0].parked = { at: NOW, until: JO.parkUntil(nowS, n), why: String(opt.why || '何度もしくじる'), n: n, fixMark: opt.fix ? String(opt.fix) : '' }; msgs.push('脇へ置いた（' + n + ' 回目・戻す刻 ' + stack[0].parked.until.slice(11, 16) + (opt.fix ? '・直しの枠 ' + opt.fix + ' の札が出たらすぐ' : '') + '）：' + stack[0].parked.why); }
  }
  if (st.frames.length) { queueLedger(st.frames[0], snapSteps(st)); }   // 枠 728：入れ替えて手放す仕事の台帳も今の姿で残す
  // 枠 728：戻す仕事は job-steps/ の台帳から写しを作り直す（台帳が無い・段が無い時だけ預けの steps）。前の仕事の司令・働きを持ち越さない
  const topAt = (top.frames || [])[0] || (parseSteps(top.steps).frames[0] || ''); const topP = topAt ? frameFile(topAt, parseSteps(top.steps).job || top.job) : null; const topLt = topP ? rd(topP) : null;
  const fromLedger = !!(topLt && parseSteps(topLt).rows.length);
  Object.assign(st, { split: '', shirei: '', hataraki: [], route: '', urgent: '' }, parseSteps(fromLedger ? topLt : top.steps));
  msgs.push('戻す仕事の段は ' + (fromLedger ? '枠の台帳（job-steps/' + topP.split('/').pop() + '）' : '預けの写し（台帳が無い）') + 'から');
  note.blocks = note.blocks.filter(b => !/^(完了|ファイル|実測|実機|そのまま)$/.test(b.k));
  { let mr = mikomiOf(opt.mikomi) || top.mikomi || '不明';   // 枠 925：戻した時の見込みは、受けた時の見込みの残りの段の分（窓の手書きは使わない・使うなら --mikomi-why）
    try { const e0 = JSON.parse(rd(ROOT + '/frame-est.json') || '{}')[jobNumJ(st.job)], left = pending(st).length; if (e0 && e0.min > 0 && left && !opt['mikomi-why']) { const FM9 = require(HERE + '/frame-measure.js'), n9 = sec9(NOW), split9 = e0.hand > 0 && e0.pick !== undefined, kw = split9 && left > 1 ? Math.max(0, e0.kumo - FM9.waited(FM9.spans(ROOT, n9), jobNumJ(st.job), FM9.waits(ROOT, n9))) : 0; mr = Math.max(1, Math.round((split9 ? e0.hand : e0.min) * left / st.rows.length + kw)) + '分'; msgs.push('見込み ' + mr + '：受けた時の手 ' + (split9 ? e0.hand : e0.min) + '分の、残り ' + left + '/' + st.rows.length + ' 段の分' + (kw ? '＋雲の待ちの残り ' + Math.round(kw) + '分' : '')); }   /* 枠 927：雲の待ちは、もう待った分を引いた残り（札の段だけなら 0） */ } catch (e) { }
    /* 枠 950 の詰まり番（22:03）：残りに裏取りの不合格で足した段があれば、その段は段の割り（受けた時の手×残り/全段）でなく実測（uraFixMin）で数える。二段で uraFixMin、一段なら半分。 */
    try { const lf = pending(st), u = lf.filter(isUraRow).length, b = Number((/^([0-9]+)分$/.exec(String(mr)) || [])[1]) || 0; if (u && b > 0) { const uf = uraFixMin(), um = Math.ceil(uf.min * Math.min(u, 2) / 2), m2 = Math.round(b * (lf.length - u) / lf.length) + um; if (m2 > b) { msgs.push('見込み ' + mr + '→' + m2 + '分：残りの裏取りの直しの段 ' + u + ' を実測で（' + uf.why + '）'); mr = m2 + '分'; } } } catch (e) { }
    noteSet(note, '見込み', mr); }
  noteSet(note, '印', top.mark || null); noteSet(note, '種類', top.kind || null);
  { const nx = nextOf(st); noteSet(note, '待ち', nx && nx.k === '決' ? '本人の許可（' + nx.t.slice(0, 40) + '）' : 'なし'); }   // 枠 734 段3：[ ] が残る間は [決] で待たない
  msgs.push('預けた仕事「' + st.job + '」を戻した（段 ' + (st.rows.length - pending(st).length) + '/' + st.rows.length + '）');
  { const at0 = st.frames[0] || '', no = jobNumJ(st.job); flowQ.push(flowRow('resume', at0, no, flowFirstStart(at0, no) || NOW, st, '')); }   // 枠 734 段1：預けから戻した時が初めての取りかかりならこの刻
} else if (ev === 'inbox-done') {   // 枠 四百五十八：窓が受信箱の行の続きを済ませた時に、その刻の行を [x] にする（node job-sync.js inbox-done "刻" ["刻"…]）
  if (inbox === null) { die(1, '受信箱が読めない'); }
  const ats = new Set(process.argv.slice(3).filter(x => /^20[0-9]{2}-/.test(x)));
  let k = 0; inbox = inbox.split(String.fromCharCode(10)).map(l => { const m = /^(﻿?)\[[ 　]\][ ]+(20[0-9]{2}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2})/.exec(l); if (m && ats.has(m[2])) { k++; return l.replace(/^(﻿?)\[[ 　]\]/, '$1[x]'); } return l; }).join(String.fromCharCode(10));
  msgs.push('受信箱：' + k + ' 行を [x] にした');
  /* 枠 1006（2026-12-23）：見張りが拾った急ぎ（台帳の頭「【型：急ぎ】おかしい動き…：枠 N」）を片づけて inbox-done した時、元の枠 N が今の仕事に入っていれば、
     台帳の行も「未了：引き継ぎ先 <今の仕事の枠>」にして今の仕事に結ぶ（済にはしない・今の仕事の札で一緒に済＝handoverClose）。前は受信箱の [x] だけで台帳の行が「未了：受領」のまま残り、
     uketori.js の received／settled が frame-in の印も元の枠の札も見つけられず、パネルの赤「急ぎの着手待ち」と順番待ちに残り続けた（14:58 の急ぎ・枠 1000）。 */
  if (orders !== null && st.frames.length) {
    const cur = st.frames[0], jobTxt = String(st.job || ''), tie = [];
    const jobNumsOf = t => { const s = []; (String(t).match(/枠[ 　]*[0-9]{3,4}(?:[ 　]*[・、,][ 　]*[0-9]{3,4})*/g) || []).forEach(x => (x.match(/[0-9]{3,4}/g) || []).forEach(n => s.push(n))); return s; };
    String(orders).split('\n').forEach(l => { const c = l.replace(/\r$/, '').split('\t'); if (c.length < 4 || !ats.has(c[0]) || c[0] === cur || !/^未了：受領/.test(c[3])) { return; } const m = /^【型：急ぎ】おかしい動き[^\t]*?枠 ?([0-9]{3,4})/.exec(c[1]); if (!m) { return; } if (jobNumsOf(jobTxt).indexOf(m[1]) < 0) { return; } tie.push(c[0]); });
    if (tie.length) { const h = handoverMark(orders, tie, cur); if (h.n) { orders = h.txt; msgs.push('台帳：見張りの急ぎ ' + h.n + ' 件（' + tie.join('・') + '）を「未了：引き継ぎ先 ' + cur + '」にした（元の枠が今の仕事・この仕事の札で一緒に済・枠 1006）'); } }
  }
} else if (ev === 'inbox-sweep') {
  if (inbox === null || orders === null) { die(1, '受信箱か台帳が読めない'); }
  const marksIn = (f, re) => { const s = new Set(); String(rd(ROOT + '/' + f) || '').split(/\r?\n/).forEach(l => { const mm = re.exec(l); if (mm) { s.add(mm[1]); } }); return s; };
  let _ans = null, _open = null;
  const answeredYoshi = () => _ans || (_ans = new Set([...marksIn('yoshi-granted.log', /\t(y[0-9]{4}-[0-9]{4}(?:-[0-9]+)?)\t/), ...marksIn('yoshi-btn-answered.tsv', /(y[0-9]{4}-[0-9]{4}(?:-[0-9]+)?)/)]));
  const openYoshi = () => _open || (_open = marksIn('yoshi-open.tsv', /^(y[0-9]{4}-[0-9]{4}(?:-[0-9]+)?)\t/));
  const keep = new Set(splitFrames(opt.keep || ''));
  st.frames.forEach(x => keep.add(x)); splitFrames(noteGet(note, '枠') || '').forEach(x => keep.add(x));
  const snap = rd(F.snap) || ''; const sm = /^枠:[ 　]*(.+)$/m.exec(snap); if (sm) { splitFrames(sm[1]).forEach(x => keep.add(x)); }
  const rowsBy = new Map(); const closedAts = [];
  orders.replace(/^\uFEFF/, '').split(/\r?\n/).forEach(l => { const c = l.split('\t'); if (c.length < 4 || !/^20/.test(c[0])) { return; } const a = rowsBy.get(c[0]) || []; a.push(c[3]); rowsBy.set(c[0], a); if (/^済/.test(c[3])) { closedAts.push(c[0]); } });
  closedAts.sort();
  const report = { closed: [], kept: [] };
  inbox = inbox.split('\n').map(l => {
    const m = /^(\uFEFF?)\[[ 　]\][ ]+(20[0-9]{2}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2})[ ]+(.*)/.exec(l); if (!m) { return l; }   // 受信箱は CRLF の行がある（. は CR で止まる）
    const at = m[2], what = m[3].slice(0, 24), st2 = rowsBy.get(at);
    if (keep.has(at)) { report.kept.push(at + '\t' + what + '\t今の仕事の枠（job-sync の card-out で閉じる）'); return l; }
    if (st2 && st2.some(s => /^未了/.test(s))) { report.kept.push(at + '\t' + what + '\t台帳の行が未了'); return l; }
    if (st2 && st2.length) { report.closed.push(at + '\t' + what + '\t台帳の行が閉じている：' + st2[st2.length - 1].slice(0, 40)); return l.replace(/^(\uFEFF?)\[[ 　]\]/, '$1[x]'); }
    const later = closedAts.find(t => t > at);
    if (/使用量の枠のリセット/.test(m[3]) && later) { report.closed.push(at + '\t' + what + '\t台帳の行は無い。後に受けた枠 ' + later + ' が済＝窓は動き出していた'); return l.replace(/^(\uFEFF?)\[[ 　]\]/, '$1[x]'); }
    // 2026-12-01（17:32 の枠）：パネルの釦のヨシ（「<印> にヨシ（パネルの釦から）」）は台帳に行が無い。印がヨシの記録（yoshi-granted.log・yoshi-btn-answered.tsv）にあり、開いている待ち（yoshi-open.tsv）に無ければ済んだ行。
    const ym = /^(y[0-9]{4}-[0-9]{4}(?:-[0-9]+)?)[ 　]*にヨシ/.exec(m[3]);
    if (ym && answeredYoshi().has(ym[1]) && !openYoshi().has(ym[1]) && (Date.now() - Date.parse(at.replace(' ', 'T'))) > 24 * 3600 * 1000) {   /* 枠 四百五十八：受けたヨシの続きは窓が inbox-done で閉じる。ここで閉じるのは24時間を越えた古い行だけ（20:17 の y1201-1959 を 20:25 の片付けが閉じて続きが飛んだ） */ report.closed.push(at + '\t' + what + '\tヨシは受けた（記録にある・開いている待ちに無い）'); return l.replace(/^(\uFEFF?)\[[ 　]\]/, '$1[x]'); }
    // 見張りの起こしの行（未着手の段…・見張りの起こし・待ちが終わりました）は、後に受けた枠が済なら窓は動き出していた
    if (/見張りの起こし|未着手の段：|待ちが終わりました|待ち（印/.test(m[3]) && (later || !pending(st).length)) { report.closed.push(at + '\t' + what + '\t見張りの起こしの行。後に受けた枠 ' + later + ' が済＝窓は動き出していた'); return l.replace(/^(\uFEFF?)\[[ 　]\]/, '$1[x]'); }
    report.kept.push(at + '\t' + what + '\t台帳に行が無く、閉じてよい印が無い'); return l;
  }).join('\n');
  msgs.push('受信箱：閉じる ' + report.closed.length + '・残す ' + report.kept.length);
  report.closed.forEach(x => msgs.push('  閉じる\t' + x)); report.kept.forEach(x => msgs.push('  残す\t' + x));
} else if (ev === 'split') {
  // 枠 551：割った形を書く・書き直す（走り始めてから一つの段が10分を超えた時の割り直しも、ここで書く）。split "N本：…" か split --nosplit "訳"
  const tx = pos.join(' ').trim() || (opt.nosplit ? '割らない：' + String(opt.nosplit).trim() : '');
  if (!tx) { die(2, '使い方：split "N本：どこで割ったか／順：順に回す段と訳" か split --nosplit "割らない訳"'); }
  st.split = (st.split ? tx + '（割り直し ' + NOW.slice(11, 16) + '・前は ' + st.split.replace(/（割り直し.*$/, '').slice(0, 40) + '）' : tx);
  msgs.push('割った形：' + st.split);
} else if (ev === 'shirei') {
  // 枠 553：司令塔の返しを書く。shirei "モデル｜割り方の一行"。割り方の一行は割り:（split）にも入る（前があれば割り直しとして残す）
  const tx = pos.join(' ').trim();
  if (!tx || tx.indexOf('｜') < 0) { die(2, '使い方：shirei "fable｜N本：どこで割ったか／順：…"（モデル｜割り方の一行）・窓が自分で割った時は "窓｜…"・呼ばない時は "呼ばない｜訳"'); }
  st.shirei = tx; const sp = (/^呼ばない｜/.test(tx) ? '割らない：' : '') + tx.replace(/^[^｜]*｜/, '').trim();
  st.split = (st.split && st.split !== sp ? sp + '（割り直し ' + NOW.slice(11, 16) + '・前は ' + st.split.replace(/（割り直し.*$/, '').slice(0, 40) + '）' : sp);
  msgs.push('司令塔：' + st.shirei);
} else if (ev === 'hataraki') {
  // 枠 553：働き手の行。hataraki <名> start "何を" [--model opus] [--est 分]／hataraki <名> done|fail [--n 数]。済み・落ちは shirei-ledger.tsv に見込みと実測を残す（次の振り分けの元）
  const nm = String(pos[0] || '').trim(), act = String(pos[1] || '').trim();
  if (!nm || !/^(start|done|fail)$/.test(act)) { die(2, '使い方：hataraki <名> start "何を" [--model opus] [--est 分]／hataraki <名> done|fail [--n 数]'); }
  st.hataraki = st.hataraki || [];
  const ix = st.hataraki.findIndex(h => h.split('｜')[0] === nm);
  if (act === 'start') {
    const what = pos.slice(2).join(' ').trim().replace(/｜/g, '|') || '（何をか未記入）';
    const model = String(opt.model || 'opus').trim() + (opt.effort ? '・' + String(opt.effort).trim() : '');   // 枠 560・561：モデルと深さは司令塔が仕事ごとに選ぶ（既定 sonnet）
    if (!/^(haiku|sonnet|opus)/i.test(model)) { msgs.push('注意：働き手のモデルが haiku／sonnet／opus のどれでもない（' + model + '）・枠 560'); }
    const row = [nm, model, what, NOW.slice(11, 16), '', '走', opt.est ? String(opt.est) : '', NOW].join('｜');   // 枠 993：8 つ目に始めの刻（日付つき）。詰まり番 ⑧ が前の日の「走」を数えないため
    if (ix >= 0) { st.hataraki[ix] = row; } else { st.hataraki.push(row); }
    msgs.push('働き手 ' + nm + '（' + model + '）：' + what);
  } else {
    if (ix < 0) { die(2, '働き手 ' + nm + ' の行が無い（先に start）'); }
    const f = st.hataraki[ix].split('｜'); while (f.length < 7) { f.push(''); }
    const [hh, mm] = f[3].split(':').map(Number); const nowM = Number(NOW.slice(11, 13)) * 60 + Number(NOW.slice(14, 16));
    let min = nowM - (hh * 60 + mm); if (min < 0) { min += 1440; }
    f[4] = String(min); f[5] = act === 'done' ? '済' : '落';
    st.hataraki[ix] = f.join('｜');
    const lp = path.join(HERE, 'shirei-ledger.tsv');
    const head = ['刻', '仕事', '名', 'モデル', '何を', '見込み分', '実測分', '状', '数'].join(String.fromCharCode(9)) + String.fromCharCode(10);
    const line = [NOW, st.job, nm, f[1], f[2], f[6], String(min), f[5], opt.n ? String(opt.n) : ''].map(x => String(x).replace(/[\t\r\n]/g, ' ')).join(String.fromCharCode(9)) + String.fromCharCode(10);
    if (!DRY) { if (!fs.existsSync(lp)) { fs.writeFileSync(lp, head); } fs.appendFileSync(lp, line); }
    msgs.push('働き手 ' + nm + '：' + f[5] + '・' + min + '分（見込み ' + (f[6] || '—') + '分）→ shirei-ledger.tsv');
    if (act === 'done') { try { msgs.push(nextGroupLine(st)); } catch (e) { msgs.push('次に渡す組：出せない（' + String(e.message || e).slice(0, 60) + '）'); } }   // 枠 761：出すだけ（渡すのは窓）
  }
} else if (ev === 'drop') {
  // 枠 760：drop <N…>（今の仕事の段の番号）／drop --from <枠の印> [N…]（今の仕事か預けのその枠）。--why 訳・--keep N,…（落とさない段）
  const nums = pos.filter(x => /^[0-9]+$/.test(x)).map(Number), keep = String(opt.keep || '').split(/[,、・]/).filter(x => /^[0-9]+$/.test(x)).map(Number);
  const fr = opt.from !== undefined ? splitFrames(opt.from)[0] : '';
  if (opt.from !== undefined && !fr) { die(2, '--from は枠の印（YYYY-MM-DD HH:mm:ss）'); }
  if (!fr && !nums.length) { die(2, '使い方：drop <段の番号…>（今の仕事）か drop --from <枠の印> [段の番号…] [--why 訳] [--keep N,…]'); }
  const why = String(opt.why || ('取り消し' + (fr ? '：' + fr.slice(11, 16) + ' の枠' : ''))).replace(/[｜|\r\n]/g, ' ').trim().slice(0, 60);
  const r = dropFrame(fr, nums, why, keep);
  if (r.err) { die(2, r.err + '（何も書いていない）'); }
  if (!r.n) { die(2, dropSay(fr, r) + '（何も書いていない）'); }
  msgs.push(dropSay(fr, r));
} else if (ev === 'step-hand') {
  // 枠 1002：step-hand <段の番号|next> <手の鍵>（下請けの agent_id か Agent の description）。[ ]（か [雲]）の段を [下] にし「〔手：<鍵>・渡し MM-DD HH:MM〕」を付ける
  const w = pos[0] || '', key = handKeyOk(pos.slice(1).join(' '));
  if (!w || !key) { die(2, '使い方：step-hand <段の番号|next> <手の鍵（下請けの agent_id か description）>'); }
  const idx = w === 'next' ? st.rows.findIndex(r => r.k === ' ') : (/^[0-9]+$/.test(w) ? Number(w) - 1 : -1);
  if (idx < 0 || idx >= st.rows.length) { die(2, '段 ' + w + ' が無い（段は ' + st.rows.length + '・何も書いていない）'); }
  const r = st.rows[idx];
  if (r.k !== ' ' && r.k !== '雲' && r.k !== '下') { die(2, '段 ' + (idx + 1) + ' は [' + r.k + ']（[ ]・[雲]・[下] の段だけ渡せる・何も書いていない）'); }
  if (isDropped(r)) { die(2, '段 ' + (idx + 1) + ' は「やらない」にした段（何も書いていない）'); }
  // 前の機械の印（〔手：…〕）だけ外す。窓が字に書いた「（手：…）」の注は残す
  r.t = String(r.t || '').replace(HAND_END_G, '').replace(HAND_MARK_G, '').replace(/（下請けが作っている）/g, '').trim() + '〔手：' + key + '・渡し ' + NOW.slice(5, 16) + '〕'; r.k = '下';
  msgs.push('段 ' + (idx + 1) + ' を [下]〔手：' + key + '〕にした。終われば鉤（ura-sub.js stop）が [ ] と「終わった・次は裏取り」に戻す');
} else if (ev === 'step-kumo') {
  // 枠 1236 の詰まり番（12-31 04:37）：step-kumo <段の番号|next> [--undo]。走りの途中で雲待ちになった [ ] の段を [雲] にする（--undo で [雲]→[ ]）。
  //   これが無く窓が台帳を直に書いていた（作法25 外れ）。[雲]＋雲待ち（kumo-wait.txt が waiting）の間は tsumari-ban.js 325 行が⑦を鳴らさない
  const w = pos[0] || '';
  const idx = w === 'next' ? st.rows.findIndex(r => r.k === (opt.undo ? '雲' : ' ')) : (/^[0-9]+$/.test(w) ? Number(w) - 1 : -1);
  if (!w) { die(2, '使い方：step-kumo <段の番号|next> [--undo] [--mikomi N]'); }
  if (idx < 0 || idx >= st.rows.length) { die(2, '段 ' + w + ' が無い（段は ' + st.rows.length + '・何も書いていない）'); }
  const r = st.rows[idx], from = opt.undo ? '雲' : ' ', to = opt.undo ? ' ' : '雲';
  // 異変 12-31 12:15（枠 1246）：もう [雲] の段にも --mikomi N で見込みだけ書き直せる（掘りの鎖のように雲の段が長い時）
  const mkK = mikomiOf(opt.mikomi);
  if (r.k === to && !opt.undo && mkK) { noteSet(note, '見込み', mkK); msgs.push('段 ' + (idx + 1) + ' は [雲] のまま・見込みを ' + mkK + ' に書き直した'); }
  else {
  if (r.k !== from) { die(2, '段 ' + (idx + 1) + ' は [' + r.k + ']（[' + from + '] の段だけ替える・何も書いていない）'); }
  if (isDropped(r)) { die(2, '段 ' + (idx + 1) + ' は「やらない」にした段（何も書いていない）'); }
  r.k = to; if (mkK) { noteSet(note, '見込み', mkK); }
  msgs.push('段 ' + (idx + 1) + ' を [' + to + '] にした' + (opt.undo ? '' : '（雲待ちを kumo-set.ps1 で立てておく）') + (mkK ? '・見込み ' + mkK : ''));
  }
} else if (ev === 'hand-end') {
  // 枠 1002：hand-end <agent_id> [--desc 説明] [--at Unix秒]。ura-sub.js（SubagentStop の鉤）だけが呼ぶ。
  //   まず agent_id で当て、当たらない時だけ description で当てる。二段以上に当たる時は書かずに job-sync.log へ一行。[x] にはしない
  const id = handKeyOk(pos[0] || ''), desc = String(opt.desc || '').trim();
  if (!id && !desc) { die(2, '使い方：hand-end <agent_id> [--desc 説明] [--at Unix秒]'); }
  const stamp = Number(opt.at) > 0 ? stampOf(Number(opt.at)) : NOW.slice(5, 16);
  const curP = st.frames.length ? frameFile(st.frames[0], st.job) : '';
  const books = [{ o: st, where: '今の仕事', p: '' }];   // 預けた枠・ほかの枠の台帳（job-steps/*.txt・done/ は見ない）。今の仕事の台帳は下の queueLedger が写しの中身で書く
  try { fs.readdirSync(LD).filter(x => /\.txt$/.test(x)).forEach(x => { const p = LD + '/' + x; if (p === curP) { return; } const t0 = rd(p); if (t0 === null || t0.indexOf('〔手：') < 0) { return; } books.push({ o: parseSteps(t0), where: x.replace(/\.txt$/, ''), p, orig: t0 }); }); } catch (e) { }
  const find = test => { const hits = []; books.forEach(b => b.o.rows.forEach((r, i) => { const m = handMark(r), how = m && test(m[1].trim()); if (how) { hits.push({ b, r, i, m, how }); } })); return hits; };
  let hits = id ? find(k => k === id) : [], by = 'agent_id';
  if (!hits.length && desc) { hits = find(k => descHit(k, desc)); by = 'description'; }
  const logLine = s => { try { fs.appendFileSync(F.log, NOW + '\thand-end\t' + (id || '') + '\t' + s + '\n'); } catch (e) { } };
  if (!hits.length) { process.stdout.write('job-sync: 手 ' + (id || desc) + ' の印の付いた [下] の段は無い（何も書いていない）\n'); process.exit(0); }
  if (hits.length > 1) { const s = hits.map(h => h.b.where + ' 段 ' + (h.i + 1)).join('・'); logLine(by + ' で ' + hits.length + ' 段に当たった（' + s + '）・書いていない'); process.stdout.write('job-sync: 手 ' + (id || desc) + ' が ' + hits.length + ' 段に当たった（' + s + '）。書かずに job-sync.log へ残した\n'); process.exit(7); }
  // 枠 1002 6 回目（窓の決め）：ura-sub は渡していない下請けにも --desc で呼ぶので、切れた字の当たり（頭・漢数字の範囲）は一段だけでも書かない。ぴったり一致と agent_id の当たりだけ書く（60 分の【黄】が拾う）
  if (by === 'description' && hits[0].how !== 'exact') { const h0 = hits[0]; logLine('切れた字の当たり・書かない（【黄】へ）：' + h0.b.where + ' 段 ' + (h0.i + 1) + '（' + desc.slice(-20) + '）'); process.stdout.write('job-sync: 手 ' + desc + ' は切れた字で ' + h0.b.where + ' 段 ' + (h0.i + 1) + ' に当たっただけ。書かずに job-sync.log へ残した（【黄】へ）\n'); process.exit(0); }
  const h = hits[0], m = h.m;
  h.r.t = h.r.t.slice(0, m.index) + '〔手：' + m[1] + ' 終わった ' + stamp + '・次は裏取り〕' + h.r.t.slice(m.index + m[0].length); h.r.k = ' ';
  if (h.b.p) { ledgerQ.set(h.b.p, { orig: h.b.orig, obj: h.b.o }); }
  msgs.push(h.b.where + ' 段 ' + (h.i + 1) + '：終わった ' + stamp + '・次は裏取り（' + by + ' で当てた・[ ] に戻した）');
} else if (ev === 'next') {
  // 枠 794：読むだけ。次に戻す預け・脇の物を出す（書き替えない）
  // 枠 1002：【黄】終わった後 10 分次の手が無い段／[下] のまま 60 分の段／ura-ended.json（ura.js が書く・ここは読むだけ）に終わりが載った手の [下] の段（今の仕事と job-steps/ の台帳）
  { let ended = {}; try { ended = JSON.parse(String(rd(process.env.JS_URA_ENDED || (ROOT + '/ura-ended.json')) || '{}').replace(/^\uFEFF/, '')) || {}; } catch (e) { ended = {}; }
    const seen = new Set(), say = (o, where) => handStale(o, NOW, ended).forEach(s => { const k = where + '#' + s.i + '#' + s.key; if (seen.has(k)) { return; } seen.add(k);
      const head = where + ' 段 ' + s.i + '「' + s.t.slice(0, 40) + '」';
      msgs.push(s.kind === 'end' ? '【黄】止まったまま ' + s.min + ' 分：' + head + '（手：' + s.key + ' は ' + s.hm + ' に終わった・次の手＝裏取りが起きていない）'
        : s.kind === 'long' ? '【黄】[下] のまま ' + s.min + ' 分：' + head + '（手：' + s.key + ' に ' + s.hm + ' に渡した・終わりの鉤が来ていない）'
        : '【黄】手は終わったのに [下] のまま：' + head + '（手：' + s.key + ' は ura-ended.json に「' + s.word + '」・Stop の鉤が来ていない。窓が step-done か step-hand で次へ）'); });
    say(st, '今の仕事'); const curP = st.frames.length ? frameFile(st.frames[0], st.job) : '';
    try { fs.readdirSync(LD).filter(x => /\.txt$/.test(x)).forEach(x => { const p = LD + '/' + x; if (p === curP) { return; } const t0 = rd(p); if (t0 && t0.indexOf('〔手：') >= 0) { say(parseSteps(t0), x.replace(/\.txt$/, '')); } }); } catch (e) { } }
  const nowS = Math.floor(Date.now() / 1000), fr = flowRows();
  const front = sakiniFront(nowS), ad = JO.advise(stack, nowS, fr, front);   // 枠 996（v378）：「先に」の順番待ちの枠を預けより先に
  if (front && !ad.first) { msgs.push(frontLine(front)); }   // 裏取り 3：預けが勝った時（本当の急ぎ・後で押した預けの先に）は「先に」の一行を出さない
  msgs.push(ad.line || '預けは無い');
  try { const NR = nrModule(); if (NR) { const r = NR.ima({ root: ROOT }); if (r.order.length) { msgs.push('次の待ち（narabi.js）：枠 ' + r.order[0].no + '［' + r.order[0].dan + '］' + r.order[0].why + (r.order[1] ? '／その次 枠 ' + r.order[1].no + '［' + r.order[1].dan + '］' : '') + (r.warikomi ? '／すぐ直す物が来た：走っている物を区切りで止めて先に' : '')); } } } catch (e) { }   // 枠 1123
  let subsT = ''; try { subsT = require('fs').readFileSync(require('path').join(HERE, 'subagents.jsonl'), 'utf8').slice(-400000); } catch (e) { }   // 枠 993：脇を直す手が動いているかを添える（読むだけ）
  stack.forEach(x => { const pb = JO.parkBack(x, nowS, fr); if (x.parked) { const on = pb.parked ? null : JO.handOn(x, nowS, subsT, st.hataraki || [], require('fs'), (() => { try { return JSON.parse(require('fs').readFileSync(require('path').join(HERE, 'ura-ended.json'), 'utf8')) || {}; } catch (e) { return {}; } })()); msgs.push('脇：' + String(x.job || '').slice(0, 40) + '（' + (pb.parked ? '戻す刻 ' + String(pb.until).slice(11, 16) : (pb.fixed ? '直しの札が出た＝戻せる' : '戻す刻が来た')) + '・' + (x.parked.n || 1) + ' 回目・' + x.parked.why + '）' + (on ? '→直す手が動いている（' + on.by + '・赤に数えない）' : '')); } });
} else if (ev === 'show') {
  // 下でまとめて出す
} else if (ev === 'ledger-sweep') {
  // 枠 746：済んだ台帳を job-steps/done/ へ移す（下の sweepDoneLedgers・card-out の後と同じ手）
} else {
  die(2, '出来事は frame-in／yoshi／step-done／card-out／resume／park／next／inbox-sweep／drop／inbox-batch／show／step-hand／hand-end／step-kumo のどれか');
}

if (ev !== 'inbox-sweep' && ev !== 'inbox-done' && ev !== 'show' && ev !== 'card-out' && ev !== 'hand-end') { alignNote(note, st, true); }   // 枠 1002：鉤の hand-end は控えに触らない
const eolOf = t => (String(t || '').indexOf('\r\n') >= 0 ? '\r\n' : '\n'), withEol = (t, e) => (e === '\n' ? t : t.replace(/\r?\n/g, e));   // 元の改行（PowerShell の Set-Content は CRLF）を保つ
const out = { steps: ev === 'inbox-sweep' || ev === 'inbox-done' || ev === 'show' ? orig.steps : withEol(fmtSteps(st), eolOf(orig.steps)), note: ev === 'inbox-sweep' || ev === 'inbox-done' || ev === 'show' || ev === 'hand-end' ? orig.note : withEol(fmtNote(note), eolOf(orig.note)), orders, inbox, stack: stackChanged ? JSON.stringify(stack, null, 1) + '\n' : orig.stack };
// 枠 728：今の仕事（写しの一枠）の台帳。写しと同じ中身を job-steps/<枠の名>.txt へ（段を書き替える出来事だけ）
if (ev !== 'inbox-sweep' && ev !== 'inbox-done' && ev !== 'show' && st.frames.length) { queueLedger(st.frames[0], st, st.frames[0] === origAt0 && !swapped ? origJob0 : st.job); }   /* 同じ一枠のままなら読んだ時の仕事名で台帳を引く（--merge・件名の書き替えで別の一枚にしない） */
const ledgerOut = []; ledgerQ.forEach((v, p) => { const txt = withEol(fmtSteps(v.obj), eolOf(v.orig !== null ? v.orig : orig.steps));   /* 新しい台帳は写しと同じ改行に */ if (txt !== v.orig) { ledgerOut.push({ p: p, orig: v.orig, txt: txt }); } });
const cardAt = ev === 'card-out' ? (st.frames[0] || '') : '';   // 枠 728（決め 4）：札で閉じるのは写しの一枠だけ

// ---- 差分と書き込み ----
function diff(name, a, b) {
  if (a === b || b === null) { return ''; }
  const x = String(a || '').split('\n'), y = String(b).split('\n'); const res = [];
  if (x.length === y.length) { for (let i = 0; i < x.length; i++) { if (x[i] !== y[i]) { res.push('- ' + x[i].slice(0, 200)); res.push('+ ' + y[i].slice(0, 200)); } } }
  else { x.forEach(l => { if (y.indexOf(l) < 0) { res.push('- ' + l.slice(0, 200)); } }); y.forEach(l => { if (x.indexOf(l) < 0) { res.push('+ ' + l.slice(0, 200)); } }); }
  return res.length ? ('=== ' + name + '\n' + res.join('\n') + '\n') : '';
}
let d = '';
ledgerOut.forEach(x => { d += diff('job-steps/' + x.p.split('/').pop(), x.orig || '', x.txt); });
d += diff('job-steps.txt', orig.steps, out.steps); d += diff('work-note.txt', orig.note, out.note); d += diff('orders-open.tsv', orig.orders, out.orders); d += diff('inbox.txt', orig.inbox, out.inbox); d += diff('job-stack.json', orig.stack, out.stack);
const w = waitNow(out.orders || '', out.note);
const sum = parseSteps(out.steps);
const summary = '仕事「' + sum.job + '」段 ' + (sum.rows.length - pending(sum).length) + '/' + sum.rows.length + (nextOf(sum) ? '・次 [' + nextOf(sum).k + '] ' + nextOf(sum).t.slice(0, 30) : '') + (nextOpen(sum) && waitTally(sum) ? '（待ちの段 ' + waitTally(sum) + ' は飛ばす）' : '') + '／枠 ' + sum.frames.map(x => x.slice(11, 16)).join('・') + '／順番待ち ' + (w === null ? '数えられない' : w.length + '件') + '／受信箱の未処理 ' + ((out.inbox || '').match(/^\uFEFF?\[[ 　]\]/gm) || []).length + '／預け ' + (JSON.parse(out.stack || '[]') || []).length;
// 枠 728（決め 1・2）：書く前に <ファイル>.lock、rename は EPERM／EBUSY／EACCES で 5 回まで出し直し、書いた後に読み直して違えば一度書き直す
function writeAtomic(p, txt) {
  lockTake(p);
  try {
    // 枠 973（裏取り 1 回目の直し）：読み直しは、書いた同じ開き口で読み、rename の後は stat で「同じファイル（ino）・同じ大きさ」を見る。
    //   前は rename の後に道で開き直して読んだ。窓の手では書いたばかりのファイルを開き直すと一つ 0.5〜2.5 秒待たされ、frame-in の書き込み 5〜7 本の分で切れた。
    //   ino が取れない時（0）は前と同じく道で開き直して読む。違えば一度書き直し、それでも違えば止まる（前と同じ）。
    const want = Buffer.from(String(txt), 'utf8');
    const put = () => {
      const t = p + '.job-sync.tmp'; let ino = 0n;
      const fd = fs.openSync(t, 'w+');
      try {
        let w = 0; while (w < want.length) { w += fs.writeSync(fd, want, w, want.length - w, w); }
        const got = Buffer.alloc(want.length); let n = 0; while (n < want.length) { const k = fs.readSync(fd, got, n, want.length - n, n); if (k <= 0) { break; } n += k; }
        if (n !== want.length || !got.equals(want)) { return false; }
        ino = fs.fstatSync(fd, { bigint: true }).ino;
      } finally { fs.closeSync(fd); }
      renameRetry(t, p);
      if (!ino) { return rd(p) === txt; }
      try { const s = fs.statSync(p, { bigint: true }); return s.ino === ino && Number(s.size) === want.length; } catch (e) { return false; }
    };
    if (!put()) { if (!put()) { throw new Error('書いた後に読み直すと中身が違う：' + p); } }
  } finally { lockFree(p); }
}
// 枠 715・728：受け取りの振り分けの台帳（frame-owner.tsv）。frame-in で add（--files があれば渡す・鈴は frames-in.jsonl の同じ印の刻）、card-out は札の枠（写しの一枠）だけ done。こけても止めない・出力は替えない
function ownerCall() {
  if (DRY || process.env.JS_NO_OWNER === '1' || (ev !== 'frame-in' && ev !== 'card-out')) { return; }
  try {
    const FO = ROOT + '/frame-owner.js';
    if (ev === 'frame-in') {
      const a0 = pos[0], h0 = pos.slice(1).join(' ').trim().replace(/^（橋）[ 　]*/, '');
      let bell = ''; try { const fr = rd(F.frames) || ''; if (fr.indexOf('"at":"' + a0 + '"') >= 0) { fr.split(/\r?\n/).forEach(l => { if (bell || l.indexOf('"' + a0 + '"') < 0) { return; } try { if (JSON.parse(l).at === a0) { bell = a0; } } catch (e) { } }); } } catch (e) { }
      const fo = fiOwner || { files: typeof opt.files === 'string' ? opt.files.trim() : '', fsrc: '', after: typeof opt.after === 'string' ? opt.after.trim() : '' };   // 枠 983：--after も渡す（見当は渡さない・files は窓の --files だけ）
      const ar = [FO, 'add', a0, h0].concat(fo.files ? ['--files', fo.files] : []).concat(fo.files && fo.fsrc ? ['--fsrc', fo.fsrc] : []).concat(fo.after ? ['--after', fo.after] : []).concat(bell ? ['--bell', bell] : []);
      cp.spawnSync(process.execPath, ar, { encoding: 'utf8', timeout: 8000, windowsHide: true });
    } else if (cardAt) {
      // 枠 983（裏取り 2 回目 条件 8）：--merge で束ねた枠（foAlso）も --also で同じ一回の done に渡す。前の frame-owner.js は --also を知らず読み飛ばす（札の枠だけ閉じる前の動き）
      const also = foAlso.filter(a => a && a !== cardAt);
      const dr = cp.spawnSync(process.execPath, [FO, 'done', cardAt, '--name', String(st.job || '')].concat(also.length ? ['--also', also.join('|')] : []), { encoding: 'utf8', timeout: 8000, windowsHide: true });   // 枠 728：同じ刻の枠が二つ以上でも札の枠だけ閉じる（--name の番号で引く）
      if (st.frames.length > 1) { const nd = (String(dr && dr.stdout || '').match(/^束ねた枠も済：/gm) || []).length; msgs.push('frame-owner：札の枠 ' + cardAt + (also.length ? ' と束ねた枠 ' + also.length + '（済にした ' + nd + '）を閉じた' : ' だけ閉じた（束ねた枠 ' + (st.frames.length - 1) + ' は orders に未了が残る・止めた札・orders が読めない、のどれかなので閉じない）')); }
    }
  } catch (e) { }
}
if (!DRY && ev !== 'show') {
  try {
    // 先に全部を確かめる（読んだ後に替わっていたら、何も書かずに終了 5）。錠を持っているので job-sync どうしはぶつからない。見張るのは外の書き手
    const conflict = what => die(5, what + ' が読んだ後に替わり、当てられなかった（何も書いていない。もう一度呼ぶ）');
    const ledW = ledgerOut.map(x => { const cur = rd(x.p); if (cur === x.orig) { return { p: x.p, txt: x.txt }; } const t = (x.orig !== null && cur !== null) ? linePatch(x.orig, x.txt, cur) : null; if (t === null) { conflict('job-steps/' + x.p.split('/').pop()); } return { p: x.p, txt: t }; });
    let stepsW = null;
    if (out.steps !== orig.steps) { const cur = rd(F.steps) || ''; stepsW = cur === orig.steps ? out.steps : linePatch(orig.steps, out.steps, cur); if (stepsW === null) { conflict('job-steps.txt'); } }
    let noteW = null;
    if (out.note !== orig.note) {   // 読んだ後に「開始:」だけが替わっていれば、その行を引き継ぐ（note-baseline.ps1 が刻む）。ほかの欄が替わっていたら書かない
      const cur = rd(F.note) || ''; noteW = out.note;
      if (cur !== orig.note) {
        const cs = parseNote(cur), ca = noteGet(cs, '開始'), os0 = parseNote(orig.note); noteSet(cs, '開始', null); noteSet(os0, '開始', null);
        if (fmtNote(cs) !== fmtNote(os0)) { conflict('work-note.txt'); }
        const nn = parseNote(out.note); if (ca !== null) { noteSet(nn, '開始', ca); } noteW = fmtNote(nn);
      }
    }
    const lpW = {};
    for (const k of ['orders', 'inbox']) {
      if (out[k] === null || out[k] === orig[k]) { continue; }
      const cur = rd(F[k]); const txt = cur === null ? null : linePatch(orig[k], out[k], cur);
      if (txt === null) { conflict(k); }
      lpW[k] = txt;
    }
    if (out.stack !== orig.stack && (rd(F.stack) || '') !== (orig.stack || '')) { conflict('job-stack.json'); }
    // 書く順：枠の台帳 → frame-owner → 写し → 控え → orders → inbox → 預け
    if (ledW.length) { fs.mkdirSync(LD, { recursive: true }); }
    ledW.forEach(x => writeAtomic(x.p, x.txt));
    ownerCall();
    if (stepsW !== null) { writeAtomic(F.steps, stepsW); }
    if (noteW !== null) { writeAtomic(F.note, noteW); }
    // 枠 983（棚 #124・裏取り 2 回目）：前は上で読んだ今の中身に当てた字を、控え・frame-owner などを書いた後に書いた。その間に錠を取らない外の手
    //   （frame-work.ps1 の AppendAllText）が足した行を、置き換えで消した（12-23 09:42:37 に足した 09:42:09 の鈴の行＝枠 991 を、09:42:16 の card-out が消した）。
    //   書く直前に錠を取ってから読み直し、その中身へ当て直して書く（当てられない時だけ前の字のまま書き、出力に一行出す）
    for (const k of ['orders', 'inbox']) {
      if (lpW[k] === undefined) { continue; }
      lockTake(F[k]);
      try {
        const cur2 = rd(F[k]); let t2 = cur2 === null ? null : linePatch(orig[k], out[k], cur2);
        if (t2 === null) { t2 = lpW[k]; msgs.push(k + '：書く直前の読み直しに当てられず、先に当てた字で書いた（読んだ後に外の手が足した行が消えたかもしれない）'); }
        writeAtomic(F[k], t2);
      } finally { lockFree(F[k]); }
    }
    if (out.stack !== orig.stack) { writeAtomic(F.stack, out.stack); }
    if (lcLog) { fs.appendFileSync(F.lclog, lcLog.split('\n').filter(Boolean).map(l => l + '\t（job-sync card-out から）').join('\n') + '\n'); }
    fs.appendFileSync(F.log, NOW + '\t' + ev + '\t' + pos.join(' ').slice(0, 80) + '\t' + summary + (RETRY ? '\t（rename の出し直し ' + RETRY + '）' : '') + '\n');
    if (dropLog.length && ev !== 'drop') { fs.appendFileSync(F.log, dropLog.join('\n') + '\n'); }   // 枠 760：frame-in --cancels で落とした段（drop の出来事そのものは上の一行）
    // 枠 769：段の区切りは常駐に「今押して」の印を置く（押すのは常駐一人のまま・前の押しから20秒あいていれば先頭ですぐ押す）
    if (/^(frame-in|step-done|card-out|yoshi|resume)/.test(ev)) { try { const pn = ROOT + '/push-now.txt', tmp = pn + '.' + process.pid; fs.writeFileSync(tmp, 'job-sync ' + ev + '\t' + NOW + '\n'); fs.renameSync(tmp, pn); } catch (e) { } }
    if (flowQ.length) { try { require(HERE + '/frame-measure.js').sample(ROOT, JSON.parse(String(rd(ROOT + '/usage.json') || '{}').replace(/^\uFEFF/, ''))); } catch (e) { } try { if (!fs.existsSync(FLOW)) { fs.writeFileSync(FLOW, FLOW_HEAD + '\n'); } fs.appendFileSync(FLOW, flowQ.join('\n') + '\n'); } catch (e) { } }   // 枠 734 段1：書き込みが通った後だけ
  } catch (e) { die(1, '書けなかった：' + e.message); }
  lockFree(F.steps);   // 後の子（inbox-sweep 等）が錠を取れるように、ここで放す
}
// 枠 百四十七（2026-11-22）：札を出したら、待ちの台帳が「resumed」（起こされて続きをやった印）で残っていれば畳む。
//   穴：窓が kumo-set -State resumed を呼んだまま clear を忘れると、見張りが「雲の結果待ち」と見て終わりの札を置き続けた（19:55〜20:21 の約27分）。札が出た＝その続きは終わり。
if (ev === 'card-out' && !DRY && askMark) {
  try {
    const pa = pushAsk(askMark, noteGet(note, '件名') || '', opt.ask);
    msgs.push('問いを別の🙋の札にした（印 ' + askMark + '・yoshi-open に足した・控え ' + pa.id + (pa.ok ? '' : '＝控えへ足せなかった') + '）');
  } catch (e) { msgs.push('問いの札を作れなかった：' + e.message); }
}
if (ev === 'frame-in' && !DRY) {   // 枠 515（棚 45）：受け取り時の5時間枠（usage.json の five_hour）の%と resets_at を frame-use.json に控える（同じ枠の受け直しは書き替えない・新しい40件だけ残す）。パネルは panel-view.js の frameUseUpdate がここを読む
  try { const fp = ROOT + '/frame-use.json'; let fu = {}; try { fu = JSON.parse(fs.readFileSync(fp, 'utf8').replace(/^﻿/, '')); } catch (e) { fu = {}; } if (!fu || typeof fu !== 'object') { fu = {}; } fu.frames = (fu.frames && typeof fu.frames === 'object') ? fu.frames : {};
    const at0 = pos[0]; if (at0 && !fu.frames[at0]) { let pct = null, rs = null; try { const u = JSON.parse(fs.readFileSync(ROOT + '/usage.json', 'utf8').replace(/^﻿/, '')), fh = u.rate_limits && u.rate_limits.five_hour, ua = Date.parse(u.at || ''); if (fh && typeof fh.used_percentage === 'number' && ua > 0 && Date.now() - ua < 30 * 60 * 1000) { pct = fh.used_percentage; rs = Number(fh.resets_at) || null; } } catch (e) { }
      fu.frames[at0] = { head: pos.slice(1).join(' ').trim().slice(0, 60), recAt: NOW, startPct: pct, startReset: rs }; const ks = Object.keys(fu.frames).sort(); ks.slice(0, Math.max(0, ks.length - 40)).forEach(k => { delete fu.frames[k]; }); fs.writeFileSync(fp, JSON.stringify(fu));
      msgs.push('5時間枠の始まりを控えた：' + (pct === null ? '読めない（パネルは後で見た値から数える）' : pct + '%') ); } } catch (e) { }
}
if (ev === 'frame-in' && !DRY) {   // 枠 四百六十二：頭の一行に「棚 #N」「棚N」「棚 N」があれば、その棚の件に印「棚-着手」を付ける（棚の釦の数と合計から外す・閉じる決めはそのまま）
  try {   // 枠 710：頭の一行だけでなく、枠の文（--body-file と orders-full.jsonl のその印の文）の「棚N」「#N」も拾い、開いている棚の課題にだけ付ける（shelf-tag.js が棚かを確かめる）
    let tx = pos.slice(1).join(' '); try { if (opt['body-file']) { tx += '\n' + fs.readFileSync(opt['body-file'], 'utf8'); } } catch (e) { }
    try { String(rdOnce(path.join(__dirname, 'orders-full.jsonl')) || '').split(/\r?\n/).forEach(l => { if (l.indexOf('"' + pos[0] + '"') < 0) { return; } try { const o = JSON.parse(l); if (o.at === pos[0]) { tx += '\n' + String(o.text || ''); } } catch (e) { } }); } catch (e) { }
    const ns = require('./shelf-tag.js').nums(tx), sp = ns.length ? null : require('./shelf-tag.js').allSpec(tx);   // 枠 986：「棚は #N のほか全部」の形も
    if (ns.length || sp) { const tf = path.join(__dirname, 'shelf-tag-in.txt'); fs.writeFileSync(tf, tx); const r = cp.spawn(process.execPath, [path.join(__dirname, 'shelf-tag.js'), pos[0] || '', '--text-file', tf], { detached: true, stdio: 'ignore', windowsHide: true }); r.unref(); msgs.push(ns.length ? '棚の番号を拾った（開いている棚にだけ印「棚-着手」）：#' + ns.join('・#') : '棚の全部をこの枠で受けた（開いている棚に印「棚-着手」・除く ' + (sp.except.length ? '#' + sp.except.join('・#') : 'なし') + '・枠 986）'); } } catch (e) { }
}
// 枠 728：frame-owner を呼ぶ所は上の書き込みの中（ownerCall・枠の台帳の後、写しの前）へ移した
if ((ev === 'frame-in' || ev === 'card-out' || ev === 'yoshi') && !DRY) {   // 枠 二百五十一：ヨシ待ちの一覧の掃除（答えが来た・仕事が済んだ印を落とす）
  try { const sw = require(ROOT + '/yoshi-sweep.js').sweep(); if (sw.length) { msgs.push('ヨシ待ちの一覧から落とした：' + sw.map(d => d.r.c[0]).join('・')); } } catch (e) { }
}
if (ev === 'card-out' && !DRY) {   // 枠 二百五十二：札に『棚 #N の済みの条件を満たした』と出たら、その課題に札の要点を書いて閉じる（shelf-close.js）
  try { const sc = require(ROOT + '/shelf-close.js').fromCard(String(opt.done || '')); sc.forEach(x => msgs.push('棚：' + x)); } catch (e) { }
}
if ((ev === 'frame-in' || ev === 'card-out') && !DRY) {   // 枠 二百四十七：窓の仕事の始め・終わりの使用量とトークンを window-history.tsv へ（usage-frac.js snap）
  try {
    const jn = ev === 'frame-in' ? pos.slice(1).join(' ').trim() : ((/^仕事:[ ]*(.*)$/m.exec(rd(ROOT + '/job-steps.txt') || '') || [])[1] || '');
    // 枠 973（裏取り 1 回目の直し）：frame-in は台帳を書き終えた後の子（usage-frac snap・budget-watch start）を切り離して回す。
    //   窓の手（前面 30 秒）で、書いたばかりのファイルの読みが一つ 0.5〜7 秒待たされ、台帳を書いた後の子の分で切れた（枠 974・18:27・budget-watch start 5.2 秒）。
    //   書き先と中身は前と同じ（window-history.tsv・frame-budget.json）。出力の「財布：」の一行は、立てた値を待たずに切り離した事を書く。
    const detach = a => { try { cp.spawn(process.execPath, a, { detached: true, stdio: 'ignore', windowsHide: true }).unref(); return true; } catch (e) { return false; } };
    if (ev === 'frame-in') { if (!detach([ROOT + '/usage-frac.js', 'snap', jn.slice(0, 60), 'start'])) { msgs.push('使用量の記録ができなかった'); } }
    else { const r = cp.spawnSync(process.execPath, [ROOT + '/usage-frac.js', 'snap', jn.slice(0, 60), 'end'], { encoding: 'utf8', timeout: 8000 }); if (r.status !== 0) { msgs.push('使用量の記録ができなかった'); } }
    // 枠 三百四十九：札や枠が動くたび、センコの引き継ぎの一枚（senko/handover.md）を切り離して作り直す（20秒以内の二度目・中身が同じ時は handover-make.js が見送る）
    try { cp.spawn(process.execPath, [ROOT + '/handover-make.js'], { detached: true, stdio: 'ignore', windowsHide: true, env: Object.assign({}, process.env, { HM_DELAY: '6' }) }).unref(); } catch (e) { }
    if (ev === 'card-out') { cp.spawnSync(process.execPath, [ROOT + '/budget-watch.js', 'clear'], { encoding: 'utf8', timeout: 5000 }); }   // 枠 三百四十四：札が出たら財布を畳む（次の枠の frame-in で立て直す）
    // 枠 三百四十四①：枠ごとの財布（見込みの使用量と、その2.5倍の上限）を立てる。枠を含める（--merge）時は上限を足す。
    if (ev === 'frame-in') {
      const mm = /^([0-9]+)分$/.exec(String(mikomiOf(opt.mikomi) || ''));
      if (mm) {
        if (detach([ROOT + '/budget-watch.js', 'start', jn.slice(0, 60), mm[1]].concat(opt.merge ? ['--add'] : []))) { msgs.push('財布：見込み ' + mm[1] + '分で切り離して立てた（見込みの使用量と上限は frame-budget.json・越えたら手を止めて札で待つ・枠 973）'); }   /* 枠 四百四十六の「どの組の実測から出たか」も frame-budget.json の basis に入る */
        else { msgs.push('財布を立てられなかった（budget-watch.js を起こせない）'); }
      } else { msgs.push('見込みが分で無いので、財布は立てていない（--mikomi N）'); }
    }
  } catch (e) { }
}
if (ev === 'card-out' && !DRY) {
  try {
    const kwt = rd(ROOT + '/kumo-wait.txt') || '';
    if (/^(\uFEFF)?state=resumed/m.test(kwt) && process.env.JS_NO_CLEAR !== '1') {
      cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ROOT + '/kumo-set.ps1', '-State', 'clear'], { timeout: 20000, windowsHide: true });
      msgs.push('待ちの台帳が resumed のまま残っていたので畳んだ（札が出た＝その続きは終わり）');
    }
  } catch (e) { }
}
// 2026-12-01（17:32 の枠）：札を出した後に一度、受信箱の済んだ行（台帳の行が閉じた枠・受けたヨシ・見張りの起こし）を [x] にする。この手が書き終えた後に別の手で回すので、書き込みはぶつからない
if (ev === 'card-out' && !DRY && process.env.JS_NO_SWEEP !== '1') {
  try { const r = cp.spawnSync(process.execPath, [__filename, 'inbox-sweep'], { encoding: 'utf8', timeout: 30000, windowsHide: true, env: Object.assign({}, process.env, { JS_NO_SWEEP: '1' }) }); const ln = String(r.stdout || '').split(/\r?\n/).filter(x => /^受信箱：閉じる/.test(x))[0]; if (ln) { msgs.push(ln + '（札の後の片付け）'); } } catch (e) { }
}
// 枠 746・747（2026-12-15 本人の決め「終わったなら返事パネルの表示を片付けて」「そういう設定にして」）：札を出したら毎回、
//   段が全部 [x] の台帳（残りも刻待ちも無い）を job-steps/done/ へ移す（消さない）。count --all・パネルの枠ごとの行・state.json の frames から外れる。
function sweepDoneLedgers() {
  let n = 0; const dd = LD + '/done';
  let names = []; try { names = fs.readdirSync(LD).filter(x => /\.txt$/.test(x)); } catch (e) { return 0; }
  names.forEach(x => {
    try {
      const o = parseSteps(fs.readFileSync(LD + '/' + x, 'utf8'));
      if (!o.rows.length || o.rows.some(r => r.k !== 'x')) { return; }
      if (!fs.existsSync(dd)) { fs.mkdirSync(dd); }
      let to = dd + '/' + x; if (fs.existsSync(to)) { to = dd + '/' + x.replace(/\.txt$/, '') + '-' + Date.now() + '.txt'; }
      fs.renameSync(LD + '/' + x, to); n++;
    } catch (e) { }
  });
  return n;
}
if (ev === 'card-out' && !DRY && process.env.JS_NO_LEDGER_SWEEP !== '1') {
  const n = sweepDoneLedgers(); if (n) { msgs.push('済んだ台帳 ' + n + ' 本を job-steps/done/ へ移した（パネルの枠ごとの行から外れる・枠 747）'); }
}
// 枠 949（棚 #90）：一枠済んだ印。Stop の鉤はこれがある間（15分）止まりを差し戻さず、inbox-watch.ps1 の Check-ClearWant が手すきで /clear と next を打つ
if (ev === 'card-out' && !DRY && clearWantJob && process.env.JS_NO_CLEARWANT !== '1') {
  try { fs.writeFileSync(ROOT + '/clear-want.txt', NOW + String.fromCharCode(9) + clearWantJob.replace(/[\t\r\n]/g, ' ') + String.fromCharCode(10)); msgs.push('会話を切る印 clear-want.txt を書いた（' + clearWantJob + '・手すきで常駐が /clear と next を打つ）'); } catch (e) { }
}
if (ev === 'ledger-sweep' && !DRY) { const n = sweepDoneLedgers(); msgs.push('済んだ台帳 ' + n + ' 本を job-steps/done/ へ移した'); }
// 枠 1123：並べ直す刻＝一つ済んだ時（card-out＝sumi）・新しい頼みが入った時（frame-in＝irai）。止まった時は tomari.js add が呼ぶ。時計では回さない
if ((ev === 'frame-in' || ev === 'card-out') && !DRY && process.env.JS_NO_NARABI !== '1') {
  try { const NR = nrModule(); if (NR) { const r = NR.kumi(ev === 'card-out' ? 'sumi' : 'irai', { root: ROOT }); msgs.push('並べ直し：' + r.line.split('\t').slice(2).join('｜').slice(0, 300) + (r.ihen.length ? '（漏れの守り：異変 ' + r.ihen.length + ' 件）' : '')); } } catch (e) { msgs.push('並べ直し：こけた（' + String(e.message || e).slice(0, 60) + '）'); }
}
process.stdout.write((DRY ?'（--dry：書いていない）\n' : '') + msgs.join('\n') + (msgs.length ? '\n' : '') + (DRY || ev === 'show' ? d : '') + '→ ' + summary + '\n');
