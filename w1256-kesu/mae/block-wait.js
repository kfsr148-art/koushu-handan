// block-wait.js — PreToolUse（Bash／PowerShell）：待つための命令を exit 2 で弾く（2026-11-18・作法38 を仕組みで守る）
//   ＊block-wait.ps1 と同じ決め。PowerShell の起動が重い時に10秒の上限へ当たり、関門が素通りになったので node に替えた（起動が速い）。
//   ＊stdin に hook の JSON（tool_name・tool_input.command）。当たれば stderr に訳を書いて exit 2。関門自身が壊れた時は通す（exit 0）。
const fs = require('fs'), path = require('path');
const D = __dirname;
function log(f, m) { try { fs.appendFileSync(path.join(D, f), m + '\n'); } catch (e) { } }
function hhmm(s) { const d = new Date(); const p = n => String(n).padStart(2, '0'); return (s ? p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' : '') + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); }
let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', c => raw += c);
process.stdin.on('end', () => {
  try {
    const j = JSON.parse(raw.replace(/^﻿/, ''));
    const tool = String(j.tool_name || '');
    const c = String((j.tool_input && j.tool_input.command) || '');
    log('block-wait-seen.log', hhmm(false) + ' ' + tool + ' ' + c.length + ' (js)');
    if (tool !== 'Bash' && tool !== 'PowerShell') process.exit(0);
    if (!c) process.exit(0);
    let why = '';
    if (/(^|[;&|(`\s])sleep[ ]+[0-9.]/.test(c)) why = 'sleep';
    else if (/\bStart-Sleep\b/i.test(c)) why = 'Start-Sleep';
    else if (/\bgh[ ]+run[ ]+watch\b/i.test(c)) why = 'gh run watch';
    else if (/\b(until|while)\b[^\n]*\b(gh[ ]+run|git[ ]+(fetch|ls-remote|push)|Test-Path|curl|Get-Process)\b/i.test(c)) why = '終わりを繰り返し見るループ';
    else if (/\b(until|while)\b[^\n]*;[ ]*do\b[^\n]*\bsleep\b/i.test(c)) why = '待つループ（until/while＋sleep）';
    else if (/(^|[;&|(\s])timeout[ ]+([0-9]{4,})\b/i.test(c)) why = '長い timeout（1000秒以上）';
    else if (/(^|[;&|(\s])timeout[ ]+[0-9]+[ ]+bash[ ]+-c[ ]+['"][^'"]*\b(until|while)\b/i.test(c)) why = 'timeout で包んだ待ちのループ';
    // 2026-11-19 本人の指示：窓が自分で起きる待ち（local-run・雲の走り）は、同じ命令で kumo-set.ps1 の台帳に載せる。載せない物は弾く
    // 枠 946（2026-12-22）：T4 の本物（控えの「枠:」と段の台帳の枠が食い違う・12-09〜12-15 の4件）は、段の台帳か控えを job-sync を通さずに書いた時に起きた。
    //   殻の命令で job-steps.txt／work-note.txt へ書く形（> >> tee sed -i Set-Content Out-File Add-Content）を、job-sync.js を通さない時は弾く。読むだけは通す。
    if (!why && !/job-sync\.js/.test(c) && /(job-steps|work-note)\.txt/.test(c)) {
      const W = /(>{1,2}[ ]*["']?[^ ;|&"']*(job-steps|work-note)\.txt)|(\btee\b[^;|&\n]*(job-steps|work-note)\.txt)|(\bsed[ ]+(-[a-zA-Z]*i|--in-place)[^;|&\n]*(job-steps|work-note)\.txt)|(\b(Set-Content|Add-Content|Out-File)\b[^;|&\n]*(job-steps|work-note)\.txt)|((job-steps|work-note)\.txt[^;&\n]*\|[ ]*(Set-Content|Add-Content|Out-File)\b)/i;
      if (W.test(c)) why = '段の台帳・控えを job-sync を通さずに書く（frame-in／step-done／card-out で書く・作法45・枠 946）';
    }
    if (!why && /local-run\.ps1/i.test(c) && !/kumo-set\.ps1/i.test(c)) why = '台帳に載せない手元の待ち（local-run は kumo-set と同じ命令で）';
    if (!why && /\bgh[ ]+workflow[ ]+run\b/i.test(c) && !/kumo-set\.ps1/i.test(c)) why = '台帳に載せない雲の走り（gh workflow run は kumo-set と同じ命令で）';
    // 枠 893（2026-12-18）：koushu-handan で「--hard でない reset」を origin/ へ打つと、手元の main だけが進み作業場は古いまま残る。
    //   12-15 04:18 から窓がこれで追い付き、音量合わせ（12-14）の前の古い声 35,662本が commit されないまま作業場に残った。koushu-state は外す（機械が書き直す置き場）。
    if (!why && /\bgit\b[^;&|\n]*\breset\b[^;&|\n]*\borigin\//i.test(c) && !/--hard\b/i.test(c) && !/koushu-state/i.test(c)) {
      process.stderr.write('弾きました（作業場を残す reset：git reset が --hard でなく origin/ を指している）。枠 893：手元の main だけが進み、作業場の古いファイル（声 35,662本など）が変更として残る。追い付くのは bash ~/.claude/git-heavy.sh -- pull --rebase --autostash origin main か、名指しの cherry-pick で。\n');
      log('block-wait.log', hhmm(true) + '  弾いた（作業場を残す reset・枠 893）' + c.slice(0, 120).replace(/[\r\n]+/g, ' ') + ' (js)');
      process.exitCode = 2; return;
    }
    // 枠 877（2026-12-17・861 の推し）：前面の一手は 30 秒まで。鈴は見張りが 30 秒おきに見て、窓には次の道具の切れ目で届く（turn-mark.js）ので、一手が 30 秒なら鈴は 1 分以内に届く。
    //   30 秒を超えると分かっている検査（panel-check --static は手元で 2 分を超えた・check-all・check.js・adv-check.js）と、道具に 60 秒を超える時間切れを頼む一手は前面で走らせない。
    //   手元で要る物は local-run.ps1 で切り離して kumo-set.ps1 に載せる（上の決め）。雲で回せる物は雲へ。
    if (!why && !/local-run\.ps1/i.test(c)) {
      const tl = Number((j.tool_input && j.tool_input.timeout) || 0);
      let lg = '';
      if (/\bnode[ ]+(?:[^ ;&|]*[\/])?panel-check\.js\b/i.test(c)) lg = 'panel-check（--static も手元で 2 分を超える）';
      else if (/\bcheck-all\b/i.test(c)) lg = 'check-all';
      else if (/\bnode[ ]+(?:[^ ]*[\/])?(?:adv-)?check\.js\b/i.test(c)) lg = 'check.js／adv-check.js';
      // 2026-12-20（詰まり番 06:22）：~/.claude を丸ごと探す grep -r は会話の記録まで読み、裏に回って 12 分残った（窓は止まっているのにパネルが作業中）。timeout を付けるか、ファイルを名指しすれば通る
      else if (c.split(/[;|&\n]+/).some(g => /(^|[ (])[ef]?grep[ ]/.test(g) && !/(^|[ (])timeout[ ]+[0-9]/.test(g) && /[ ](-[a-zA-Z]*[rR][a-zA-Z]*|--recursive)(?=[ ])/.test(g) && (/\.claude\/?["']?(?=[ ]|$)/.test(g) || (/\bcd[ ]+[^;|&\n]*\.claude\/?["']?[ ]*([;|&\n]|$)/.test(c) && /[ ]\.\/?(?=[ ]|$)/.test(g))))) lg = '~/.claude を丸ごと探す grep -r（12 分かかった。ファイルを名指しするか、前の事は omoide.js で探す）';
      else if (tl > 60000) lg = '道具の時間切れ ' + Math.round(tl / 1000) + ' 秒（60 秒まで）';
      if (lg) { process.stderr.write('弾きました（前面の長い一手：' + lg + '）。枠 877：前面の一手は 30 秒まで（鈴が 1 分以内に窓へ届くように）。手元で要る検査は local-run.ps1 で切り離して kumo-set.ps1 に載せ、手番を閉じる。雲で回せる物は雲へ（作法18・43）。\n'); log('block-wait.log', hhmm(true) + '  弾いた（前面の長い一手：' + lg + '）' + c.slice(0, 120).replace(/[\r\n]+/g, ' ') + ' (js)'); process.exitCode = 2; return; }
    }
    // 2026-11-27 橋の枠 三百七十八：5分を超える重い物（見本130局・ヘッドレスのブラウザの走りなど）を手元で起こす命令を弾き、雲で回す一行を返す（決めは heavy-local.js）
    if (!why) {
      let hit = null, adv = '';
      try { const H = require(path.join(D, 'heavy-local.js')); hit = H.heavyCommand(c); if (hit) adv = H.cloudAdvice(hit); } catch (e) { hit = null; log('block-wait.log', hhmm(true) + '  重い物の決めが読めない：' + e.message); }
      if (hit) {
        process.stderr.write('弾きました（手元の重い走り：' + hit.name + '）。作法40・41：5分を超える重い物は手元で回さず雲で回す。\n' + adv + '\n');
        log('block-wait.log', hhmm(true) + '  弾いた（手元の重い走り：' + hit.name + '）' + c.slice(0, 120).replace(/[\r\n]+/g, ' ') + ' (js)');
        process.exitCode = 2; return;
      }
    }
    if (why) {
      process.stderr.write('弾きました（待つための命令：' + why + '）。作法38：窓の中で待たない。待つなら ~/.claude/kumo-set.ps1 で雲待ちに登録して（-State waiting -Mark <印> -Subj <題> -Sha <commit> [-Workflow …（手元の長い仕事は local:<終わりの印のファイル>・local-run.ps1）] -Eta HH:mm -Next <続きの指示>）、手番を閉じる。常駐が終わりを見て起こしてくれる。run_in_background は使わない（作法40）。\n');
      log('block-wait.log', hhmm(true) + '  弾いた（' + why + '）' + c.slice(0, 120).replace(/[\r\n]+/g, ' ') + ' (js)');
      process.exit(2);
    }
    process.exit(0);
  } catch (e) { process.exit(0); }
});
