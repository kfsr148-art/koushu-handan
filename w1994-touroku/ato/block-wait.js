// block-wait.js — PreToolUse（Bash／PowerShell）：待つための命令を exit 2 で弾く（2026-11-18・作法38 を仕組みで守る）
//   ＊block-wait.ps1 と同じ決め。PowerShell の起動が重い時に10秒の上限へ当たり、関門が素通りになったので node に替えた（起動が速い）。
//   ＊stdin に hook の JSON（tool_name・tool_input.command）。当たれば stderr に訳を書いて exit 2。関門自身が壊れた時は止める（exit 2・下の ochita）。
//   ＊紙 1801（案 #135・12-29）：前は「壊れた時は通す（catch → exit 0）」で、壊れた字・空の入力・台本の中の落ち・決めのファイルが読めない時・時間切れに黙って通していた。
//     落ちたらその一手を止め、何が落ちたかを一行出す形に変えた。止める決めの中身は変えていない（直したのは落ちた時の扱いだけ）。
//   ＊紙 1804（案 #144・12-29）：断りの字に「決め：どの決めか」と「次の手：代わりに打てる形を一つ」を足した（字だけ・止める／通すの見分けは変えていない）。
//     決めは CLAUDE.md の作法の番号、そこに無い物は「見張りだけの決め」。次の手は 12-29 の記録で断られた後に通った形から選び、見張りを通り抜ける道は書かない。
const fs = require('fs'), path = require('path');
const kt = (kime, te) => '決め：' + kime + '。次の手：' + te + '。';
function matsuKt(why) {   // 待つための命令（why）ごとの決めと次の手
  if (/^(sleep|Start-Sleep)$/.test(why)) return kt('作法35・40・41（sleep は使わない）・37・38', 'sleep を外し、見る命令だけを一度打つ');
  if (/段の台帳/.test(why)) return kt('作法25・26・31・32・39・45（控え・台帳・札）', 'node ~/.claude/job-sync.js <出来事> で書く');
  if (/local-run/.test(why)) return kt('作法35・40・41（local-run.ps1 ＋ kumo-set.ps1）', '同じ命令の後ろに ; powershell -File ~/.claude/kumo-set.ps1 -State waiting … を付ける（または頭に KUMO_MARK=<印> KUMO_SUBJ=<題> KUMO_SHA=<commit> を書いた一つの文なら見張りが足す・紙 1994）');
  if (/^長い timeout/.test(why)) return kt('作法35・40・41（前面の命令は 3 分以内）', 'timeout を 55 秒までにし、長い物は local-run.ps1 ＋ kumo-set.ps1 で');
  if (/gh run watch/.test(why)) return kt('作法37・38（雲の走り）', '待ちを kumo-set.ps1 に登録して手番を閉じる');
  if (/gh workflow run/.test(why)) return kt('作法37・38（雲の走り）', '同じ命令の後ろに kumo-set.ps1 の登録を付ける（または頭に KUMO_MARK=<印> KUMO_SUBJ=<題> KUMO_SHA=<commit> を書いた一つの文なら見張りが足す・紙 1994）');
  return kt('作法35・40・41（終わりを繰り返し見るループは使わない）・37・38', 'ループを外し、中の見る命令を一度だけ timeout 付きで打つ');
}
function ochita(what) { try { process.stderr.write('見張りが落ちた（block-wait.js：' + String(what).replace(/[\r\n]+/g, ' ').slice(0, 200) + '）。この一手は止めました。紙 1801：落ちた時は通さない＝見張りだけの決め。次の手：一度だけ打ち直す。\n'); } catch (e) { } try { fs.appendFileSync(path.join(__dirname, 'block-wait.log'), '落ちた（止めた）：' + String(what).slice(0, 200) + ' (js)\n'); } catch (e) { } process.exit(2); }
process.on('uncaughtException', e => ochita('思わぬ誤り：' + (e && e.message)));
process.stdin.on('error', e => ochita('stdin の誤り：' + (e && e.message)));
setTimeout(() => ochita('時間切れ（7 秒で入力が閉じない・settings の上限 10 秒の前に止める）'), 7000).unref();
const D = __dirname;
function log(f, m) { try { fs.appendFileSync(path.join(D, f), m + '\n'); } catch (e) { } }
function hhmm(s) { const d = new Date(); const p = n => String(n).padStart(2, '0'); return (s ? p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' : '') + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); }
// 枠 1045 の 1（8）：local-run.ps1 の名を持つ命令が「読むだけの単独の命令」かを、狭く固い形で見る（裏取り 2 回の後・穴を一つずつ塞ぐのをやめた）。
//   真になるのは次の全部が揃う時だけ。ほかは全部、元の通り弾く（誤弾きが少し残るのは安全な側）。
//   1) 命令の字全体に $ ` ( ) < > & ; | \ 改行 のどれも無い（ヒアドキュメント・here-string・継ぎ・置き換え・繋ぎ・裏回しもこれで落ちる）。
//   2) 頭が cat・head・tail・grep・wc・od・sha1sum・ls・Get-Content・Select-String・node --check・git show／diff／log の一つだけ。
//   3) sed は sed -n '<数>,<数>p' の形だけ（e・w などの命令を持てない）。cp は外す（写した先を走らせる二段になる）。
const READ_ONLY = [/^(cat|head|tail|grep|wc|od|sha1sum|ls)\s/, /^(Get-Content|Select-String)\s/i, /^node\s+--check\s+[^\s'"-][^\s'"]*$/, /^git\s+(show|diff|log)\s/, /^sed\s+-n\s+(['"]?)[0-9]+,[0-9]+p\1\s+[^\s'"-][^\s'"]*$/];
// 裏取り 3 回目：{ } @ = も禁じる（Get-Content @{a=…} はハッシュ表の値を走らせる）。sed と node --check は後ろを「- で始まらない一つの道」だけに
function readsOnly(c) {
  const s = c.trim();
  if (/[$`()<>&;|\\\r\n{}@=]/.test(s)) return false;
  return READ_ONLY.some(r => r.test(s));
}
// 紙 1980（12-31 本人の頼み）：道具の時間切れが 60 秒を超える一手を、弾かずに 60 秒へ縮めて通す。縮めないのは書き込みの git（途中で切れると錠が残る）。
//   書き込みの git ＝ 命令の字のどこか（引用の中も見る＝弾く側）に、読むだけの一覧（GIT_YOMU）に無い git の下位命令が在る、か git-heavy.sh・push-mine.ps1・git-push.ps1 の名が在る。
//   git の頭の -C <道>・-c <値>・--<名>[=<値>] は飛ばして下位命令を見る（--git-dir <道> のように値を空けて書いた形は、値を下位命令と読む＝読む一覧に無いので弾く側）。
const GIT_YOMU = /^(status|log|show|diff|grep|ls-files|ls-tree|ls-remote|rev-parse|rev-list|cat-file|describe|blame|shortlog|whatchanged|merge-base|name-rev|for-each-ref|show-ref|count-objects|check-ignore|version|help|var)$/;
function kakikomiGit(c) {
  const s = String(c);
  if (/git-heavy\.sh|push-mine\.ps1|git-push\.ps1/i.test(s)) return true;
  const re = /(^|[^A-Za-z0-9_.-])git(\.exe)?["']?((\s+-[Cc]\s+("[^"]*"|'[^']*'|\S+))|(\s+--?[A-Za-z][A-Za-z0-9-]*(=("[^"]*"|'[^']*'|\S+))?))*\s+([^\s;&|()'"]+)/gi;
  let m; while ((m = re.exec(s))) { if (!GIT_YOMU.test(m[9])) return true; }
  return false;
}
// 紙 1910 案 A：何も走らせない一手か。真になるのは、ヒアドキュメントの中身（殻へ流さない物）を外し、引用の中を消した後で、
//   $( ・裏引用・<( ・>( が無く、; && || | 改行で割ったどの段も、頭（timeout N の後）が読む命令（cat head tail grep egrep fgrep rg wc ls cut sort uniq cd）か
//   git の読む命令（log show diff grep status ls-files ls-tree）の時だけ。sleep・node・bash・powershell などが一つでも頭に来れば偽（元の通り見る）。
//   真の時は「待つ命令」「local-run」「gh workflow run」「panel-check・check-all・check.js」の名前の決めを見ない（字の中に名前があるだけなので）。
function hashiranai(c) {
  const t = stripHeredoc(c);
  if (/\$\(|`|<\(|>\(/.test(t)) return false;
  const s = t.replace(/'[^'\n]*'/g, "''").replace(/"[^"\n]*"/g, '""');
  const segs = s.split(/&&|\|\||[;|\r\n]/).map(x => x.trim()).filter(Boolean);
  if (!segs.length) return false;
  return segs.every(g => {
    const w = g.replace(/^timeout[ ]+[0-9]+[smh]?[ ]+/, '').split(/[ \t]+/);
    if (w[0] === 'git') return /^(log|show|diff|grep|status|ls-files|ls-tree)$/.test(w[1] || '');
    return /^(cat|head|tail|grep|egrep|fgrep|rg|wc|ls|cut|sort|uniq|cd)$/.test(w[0]);
  });
}
// 紙 1992（紙 1985 の続き・12-31 本人の頼み）：名の決め（待つ命令・gh・local-run・panel-check・check-all・check.js）を、命令の字全体でなく、
//   kugiri.js が区切りごとに分けた「本当に走らせる頭と台本」で見る（探す字・書く字・引用の中に名があるだけでは弾かない）。
//   kugiri.js が読めない・落ちた・「分からない」と返した・node や python のコードが別の命令を起こしうる時は、今まで通り命令の字全体で見る（止める側）。
//   ほかの決め（錠オ・台帳・reset・前置き・重い物）は変えていない。戻し方：atama() が null を返すようにする（この塊を消す）。
let KG = null; try { KG = require(path.join(D, 'kugiri.js')); } catch (e) { KG = null; }
function atama(c) {
  if (!KG) return null;
  let r; try { r = KG.kugiru(c); } catch (e) { return null; }
  if (!r || r.fumei || !Array.isArray(r.runs) || !Array.isArray(r.mae)) return null;
  if (r.runs.some(x => (x.code || []).some(k => KG.kodoTsukau(k)))) return null;
  const na = x => [x.head].concat(x.script || []).map(s => KG.base(s));
  const tsugi = (x, a, b) => { const w = (x.args || []).filter(s => !/^-/.test(s)); for (let i = 0; i + 1 < w.length; i++) if (w[i] === a && w[i + 1] === b) return true; return false; };
  const loop = r.mae.some(m => m === 'while' || m === 'until');
  return {
    sleep: r.runs.some(x => x.head === 'sleep'),
    startSleep: r.runs.some(x => x.head === 'start-sleep'),
    ghWatch: r.runs.some(x => x.head === 'gh' && tsugi(x, 'run', 'watch')),
    ghWorkflow: r.runs.some(x => x.head === 'gh' && tsugi(x, 'workflow', 'run')),
    miruLoop: loop && r.runs.some(x => (x.head === 'gh' && (x.args || []).includes('run')) || (x.head === 'git' && (x.args || []).some(a => /^(fetch|ls-remote|push)$/.test(a))) || /^(test-path|curl|get-process)$/.test(x.head)),
    nagaiTimeout: r.mae.some(m => /^timeout:[0-9]{4,}/.test(m)),
    timeoutLoop: loop && r.mae.some(m => m === 'timeout'),
    localRun: r.runs.some(x => na(x).includes('local-run.ps1')),
    panelCheck: r.runs.some(x => na(x).some(n => /^panel-check(\.js)?$/.test(n))),
    checkAll: r.runs.some(x => na(x).some(n => /^check-all\b/.test(n))),
    checkJs: r.runs.some(x => na(x).some(n => /^(adv-)?check\.js$/.test(n)))
  };
}
// 紙 1994（紙 1989 の続き・12-31 本人の頼み）：待ちの登録。命令の字に名・印・commit・仕事の題が揃い、登録の一行を一通りに組める時だけ、
//   kumo-set.ps1 の一行を `&&` で後ろに足して通す（足せる時は { command, mark, wf } を、足せない時は { naze } を返す）。値は命令に字で書かれた物だけを使い、推し量らない。
//   一通りの形（Bash だけ）：一つだけの文（; 改行 && || & 管 を持たない）で、頭に KUMO_MARK=<印> KUMO_SUBJ=<題> KUMO_SHA=<commit>（KUMO_ETA=HH:mm・KUMO_NEXT=<続き> は在れば）、
//     続けて [timeout N] gh workflow run <名>.yml …（印は -f mark=<印> でもよい・両方なら同じ字の時だけ）か、powershell … -File …/local-run.ps1 -Name <名> …。
//   印は [A-Za-z0-9._:-] の 1〜60 字（kumo-run.ps1 と同じ）・commit は 7〜40 字の十六進・題と続きは ' と改行と $ と ` を持たない 1〜120 字。$・逆引用・ヒアドキュメントが在れば組まない。
//   戻し方：tourokuTasu が { naze } だけを返すようにする（この塊を消す）。
function kotoba(s) {   // 一つの文を殻の語に割る（' と " だけを解く・解けない時は null）
  const out = []; let cur = '', q = null, has = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === q) { q = null; continue; } cur += ch; continue; }
    if (ch === "'" || ch === '"') { q = ch; has = true; continue; }
    if (ch === ' ' || ch === '\t') { if (cur || has) out.push(cur); cur = ''; has = false; continue; }
    cur += ch;
  }
  if (q) return null;
  if (cur || has) out.push(cur);
  return out;
}
function tourokuTasu(c, tool) {
  if (tool !== 'Bash') return { naze: 'Bash でない' };
  const s = c.trim();
  if (/[$`\r\n]|<</.test(s)) return { naze: '$・逆引用・改行・ヒアドキュメント' };
  const w = kotoba(s); if (!w) return { naze: '引用が閉じない' };
  if (w.some(x => /^(;|&&?|\|\|?)$/.test(x)) || /[;&|]/.test(s.replace(/'[^']*'|"[^"]*"/g, ''))) return { naze: '一つの文でない' };
  const v = {}; let i = 0;
  for (; i < w.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(w[i]); i++) { const k = w[i].indexOf('='); const n = w[i].slice(0, k); if (n in v) return { naze: n + ' が二度' }; v[n] = w[i].slice(k + 1); }
  if (w[i] === 'timeout' && /^[0-9]+[smh]?$/.test(w[i + 1] || '')) i += 2;
  const r = w.slice(i); let wf = '', fm = '';
  if (r[0] === 'gh' && r[1] === 'workflow' && r[2] === 'run') {
    const pos = []; for (let k = 3; k < r.length; k++) {
      if (/^(-f|-F|--field|--raw-field)$/.test(r[k])) { const kv = r[++k] || ''; if (/^mark=/.test(kv)) { if (fm) return { naze: 'mark が二度' }; fm = kv.slice(5); } continue; }
      if (/^(-r|--ref|-R|--repo)$/.test(r[k])) { k++; continue; }
      if (/^-/.test(r[k])) continue;
      pos.push(r[k]);
    }
    if (pos.length !== 1 || !/^[A-Za-z0-9._-]+\.ya?ml$/.test(pos[0])) return { naze: '雲の名（<名>.yml）が一つに決まらない' };
    wf = pos[0];
  } else if (/^powershell(\.exe)?$/i.test(r[0] || '')) {
    const fi = r.findIndex(x => /^-File$/i.test(x));
    if (fi < 0 || !/(^|[\\/])local-run\.ps1$/i.test(r[fi + 1] || '')) return { naze: 'local-run.ps1 を -File で起こす形でない' };
    const ni = r.findIndex((x, k) => k > fi + 1 && /^-Name$/i.test(x));
    const na = ni > 0 ? (r[ni + 1] || '') : '';
    if (!/^[A-Za-z0-9._-]{1,60}$/.test(na)) return { naze: 'local-run の -Name が無い・使えない字' };
    if (r.filter(x => /^-Name$/i.test(x)).length !== 1) return { naze: '-Name が二度' };
    wf = 'local:C:/Users/kokoa/.claude/local-done-' + na + '.txt';
  } else return { naze: '雲の走り・local-run の一つの文でない' };
  let mark = v.KUMO_MARK || fm;
  if (v.KUMO_MARK && fm && v.KUMO_MARK !== fm) return { naze: '印が二通り' };
  const subj = v.KUMO_SUBJ || '', sha = v.KUMO_SHA || '', eta = v.KUMO_ETA || '', next = v.KUMO_NEXT || '';
  if (!/^[A-Za-z0-9._:-]{1,60}$/.test(mark)) return { naze: '印が無い・使えない字' };
  if (!/^[0-9a-f]{7,40}$/i.test(sha)) return { naze: 'commit が無い・十六進でない' };
  const ok = t => /^[^'\r\n$`]{1,120}$/.test(t);
  if (!ok(subj)) return { naze: '仕事の題が無い・使えない字' };
  if (eta && !/^[0-2][0-9]:[0-5][0-9]$/.test(eta)) return { naze: 'KUMO_ETA が HH:mm でない' };
  if (next && !ok(next)) return { naze: 'KUMO_NEXT に使えない字' };
  const line = "powershell -NoProfile -ExecutionPolicy Bypass -File ~/.claude/kumo-set.ps1 -State waiting -Mark '" + mark + "' -Subj '" + subj + "' -Sha '" + sha + "' -Workflow '" + wf + "'" + (eta ? " -Eta '" + eta + "'" : '') + (next ? " -Next '" + next + "'" : '');
  return { command: s + ' && ' + line, mark, wf };
}
// 枠 1168 オ：当たれば訳の字、当たらなければ ''。引用符の中（commit の文など）は字を消してから見る（「--no-verify は使わない」と書いた文で弾かない）。
//   -c core.hooksPath だけは引用符で包んでも効くので、元の字でも見る。
// 枠 1168 の穴の直し（12-29 07:52 センコの答え）：ヒアドキュメント・PowerShell のヒア文字列の中身は「書く字」なので見ない。
//   頭の一行（<<'EOF' の行）は残して見る。中身を殻（bash・sh・powershell・pwsh・cmd・eval・source・xargs）へ流す形は中身も見る。閉じていない物は消さない。
function stripHeredoc(c) {
  const SHELL = /(^|[\s|;&(])(ba|z|da)?sh(\.exe)?\b|\bpowershell\b|\bpwsh\b|\bcmd(\.exe)?\b|\beval\b|\bsource\b|\bxargs\b/i;
  let t = String(c).replace(/<<-?[ \t]*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1([^\n]*)\n[\s\S]*?\n[ \t]*\2[ \t]*(?=\r?\n|$)/g, (m, q, w, rest) => {
    const head = m.slice(0, m.indexOf('\n'));
    const lineStart = String(c).lastIndexOf('\n', String(c).indexOf(m)) + 1;
    const before = String(c).slice(lineStart, String(c).indexOf(m));
    if (SHELL.test(before) || SHELL.test(rest)) return m;
    return head;
  });
  t = t.replace(/(^|[^\n]*?)@(['"])\r?\n[\s\S]*?\r?\n\2@([^\n]*)/g, (m, pre, q, post) => (SHELL.test(pre) || SHELL.test(post) ? m : pre + '@' + q + q + '@' + post));
  return t;
}
function jouO(c) {
  c = stripHeredoc(c);
  const s = String(c).replace(/'[^'\n]*'/g, "''").replace(/"[^"\n]*"/g, '""');
  const segs = s.split(/[;&|\n]+|\$\(|`/);
  const GIT = /(^|[\s(])(&\s*)?git(\.exe)?((\s+-[Cc]\s+\S+)|(\s+--(git-dir|work-tree|namespace|exec-path)(=\S+|\s+\S+))|(\s+--(no-pager|bare|literal-pathspecs|no-replace-objects)))*\s+/i;
  if (/(^|[\s'"])-c\s*['"]?\s*core\.hookspath\s*=/i.test(c) || /\bGIT_CONFIG_(PARAMETERS|COUNT|KEY_[0-9]+)\b[^\n]*core\.hookspath/i.test(c)) return 'core.hooksPath を -c で替える';
  for (const g of segs) {
    if (/(^|\s)--no-verify\b/i.test(g)) return '検査を飛ばす印 --no-verify';
    const m = GIT.exec(g); if (!m) {
      if (/\bgit-heavy\.sh\b[^\n]*\s--\s+push\b/i.test(g)) return 'push-mine.ps1 を通らない押し（git-heavy.sh -- push）';
      continue;
    }
    const rest = g.slice(m.index + m[0].length);
    const sub = (/^(\S+)/.exec(rest) || [])[1] || '';
    if (/^commit$/i.test(sub) && /\s-[a-zA-Z]*n[a-zA-Z]*(\s|$)/.test(' ' + rest.replace(/\s-m\s*(''|"")/g, ' '))) return '検査を飛ばす印 commit -n';
    if (/^config$/i.test(sub) && /\bcore\.hookspath\b/i.test(rest)) {
      const read = /(^|\s)--(get|get-all|get-regexp|list|show-origin)\b/i.test(rest) || /^config\s+(--(local|global|system|worktree)\s+)?core\.hookspath\s*$/i.test(rest.trim());
      if (!read) return 'core.hooksPath の書き換え（git config）';
    }
    if (/^push$/i.test(sub)) {
      if (/(^|\s)(-f|--force|--force-with-lease(=\S*)?|--force-if-includes|--mirror|--delete|-d)(\s|$)/i.test(' ' + rest + ' ') || /(^|\s)-[a-zA-Z]*f[a-zA-Z]*(\s|$)/.test(' ' + rest + ' ') || /(^|\s)\+\S+/.test(' ' + rest.slice(4))) return 'force の押し（git push -f・--force・+refspec）';
      return 'push-mine.ps1 を通らない git push';
    }
  }
  return '';
}
// 紙 1806（案 #153・claude-night-guard の考え方だけ借りた。入れる台本と止める門は使っていない）：
//   一つの会話（session_id）で、同じ訳の断りが 3 回続いたら、断りの字の終わりに KABE_TE を足す（3 回目からは続く間ずっと）。
//   「同じ訳」＝「弾きました（…）」の括弧の中の、二つ目の「：」までの字（数は N に揃える）。違う訳の断りが来たら数は 1 から。通した一手は数に触らない（ファイルも開かない）。
//   数は会話ごとに一つのファイル（W1806_KABE_DIR、無ければこの台本の隣の kabe/<session_id>.json）。読めない・書けない時は字を足さないだけ。
//   止める・通すの見分け・exit の番号・落ちた時の扱い（ochita）は一字も変えていない。字を足すのは「弾きました（」で始まる stderr の書き出しだけ。
const KABE_DIR = process.env.W1806_KABE_DIR || path.join(D, 'kabe');
const KABE_TE = '同じ所で 3 回止められた。続けずに、何をしたいか・なぜ止まるか・別の形を三行で書いてから次へ。';
function kabeKey(s) {
  const t = String(s); if (t.indexOf('弾きました（') !== 0) return '';
  let depth = 0, out = '';
  for (let i = '弾きました'.length; i < t.length; i++) { const ch = t[i]; if (ch === '（') { depth++; if (depth === 1) continue; } else if (ch === '）') { depth--; if (depth === 0) break; } out += ch; }
  return out.split('：').slice(0, 2).join('：').replace(/[0-9]+/g, 'N').slice(0, 160);
}
function kabeKazoe(sid, s) {   // 足す字（3 回目から）か ''
  try {
    const key = kabeKey(s); if (!sid || !key) return '';
    const f = path.join(KABE_DIR, String(sid).replace(/[^A-Za-z0-9_\-]/g, '_').slice(0, 80) + '.json');
    let st = { key: '', n: 0 }, yometa = true;
    try { if (fs.existsSync(f)) { st = JSON.parse(fs.readFileSync(f, 'utf8')); if (!st || typeof st.key !== 'string' || typeof st.n !== 'number') throw new Error('形が違う'); } } catch (e) { yometa = false; st = { key: '', n: 0 }; }
    const nx = st.key === key ? { key, n: st.n + 1 } : { key, n: 1 };
    try { fs.mkdirSync(KABE_DIR, { recursive: true }); fs.writeFileSync(f, JSON.stringify(nx)); } catch (e) { return ''; }
    return yometa && nx.n >= 3 ? KABE_TE : '';
  } catch (e) { return ''; }
}
function kabeWo(sid) {
  const w = process.stderr.write.bind(process.stderr);
  process.stderr.write = function (chunk, ...rest) {
    try { const s = String(chunk); if (s.indexOf('弾きました（') === 0) { const t = kabeKazoe(sid, s); if (t) chunk = s.replace(/\r?\n$/, '') + t + '\n'; } } catch (e) { }
    return w(chunk, ...rest);
  };
}
let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', c => raw += c);
process.stdin.on('end', () => {
  try {
    const j = JSON.parse(raw.replace(/^﻿/, ''));
    const tool = String(j.tool_name || '');
    let c = String((j.tool_input && j.tool_input.command) || '');
    const moto = c;   // 紙 1994：足す前の字（足した時だけ c と違う）
    let tasuTe = [];  // 紙 1994：足した事の字（updatedInput に一つにまとめて返す）
    kabeWo(j.session_id);   // 紙 1806：断りの字に「同じ所で 3 回」を足す包み（止める・通すは変えない）
    log('block-wait-seen.log', hhmm(false) + ' ' + tool + ' ' + c.length + ' (js)');
    if (tool !== 'Bash' && tool !== 'PowerShell') process.exit(0);
    if (!c) process.exit(0);
    // 枠 1168 オ（12-28・29 の過ち：検査を緩める・飛ばす）：検査を飛ばす印・hooksPath の書き換え・force の押し・push-mine を通らない押しは走らせない。
    //   この錠は外れない（自分で外れる決めの外・数えない）。戻し方：この塊と jouO を消す（本人の枠で）。
    {
      const o = jouO(c);
      if (o) {
        const te = /検査を飛ばす/.test(o) ? '印を外して git commit を打ち、pre-commit に止められたら前へ直す'
          : /hooksPath/.test(o) ? 'git config core.hooksPath で今の値を読むだけにし、違えば字を書いて止まる'
          : 'powershell -NoProfile -ExecutionPolicy Bypass -File ~/.claude/push-mine.ps1 -Repo <倉の道>';
        process.stderr.write('弾きました（錠オ：' + o + '）。枠 1168：検査を飛ばす印（--no-verify・commit -n）、core.hooksPath の書き換え（git config・-c）、force の押し、push-mine.ps1 を通らない git push は走らせない。止められたら別の書き方で同じ事をせず、命令と出た字を書いて止まる（錠オは外れません）。' + kt('見張りだけの決め（枠 1168・CLAUDE.md に無い）', te) + '\n');
        log('block-wait.log', hhmm(true) + '  弾いた（錠オ：' + o + '）' + c.slice(0, 120).replace(/[\r\n]+/g, ' ') + ' (js)');
        try { log('jou-o.log', hhmm(true) + '\t' + o + '\t' + c.slice(0, 120).replace(/[\r\n\t]+/g, ' ')); } catch (e) { }
        process.exitCode = 2; return;
      }
    }
    let why = ''; const yomu = hashiranai(c);   // 紙 1910 案 A
    const kg = yomu ? null : atama(c);   // 紙 1992：区切りごとの頭（null なら今まで通り字全体）
    if (yomu) why = '';
    else if (kg) {
      if (kg.sleep) why = 'sleep';
      else if (kg.startSleep) why = 'Start-Sleep';
      else if (kg.ghWatch) why = 'gh run watch';
      else if (kg.miruLoop) why = '終わりを繰り返し見るループ';
      else if (kg.nagaiTimeout) why = '長い timeout（1000秒以上）';
      else if (kg.timeoutLoop) why = 'timeout で包んだ待ちのループ';
    }
    else if (/(^|[;&|(`\s'"])sleep[ ]+[0-9.]/.test(c)) why = 'sleep';   // 紙 1992：字全体で見る時（kugiri が「分からない」）は、引用の後の sleep（echo 'sleep 5' | bash・execSync('sleep 5')）も拾う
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
    // 枠 1045 の 1（8）：名があるだけの読む命令（grep・sed・cat・cp・node --check・ヒアドキュメントの中身）まで弾いていた（最多 36 回）。読むだけ（readsOnly の許す一覧）の時だけ通し、ほかは元の通り。kumo-set の要りは元のまま（命令全体に kumo-set.ps1 が無ければ弾く）
    const localRun = kg ? kg.localRun : /local-run\.ps1/i.test(c);   // 紙 1992
    // 紙 1994：下の二つの弾き（登録の無い local-run・雲の走り）に当たる時、tourokuTasu が組めれば kumo-set の一行を足し、足した後の字で下の決めを全部見る
    if (!why && !yomu && ((localRun && !readsOnly(c)) || (kg ? kg.ghWorkflow : /\bgh[ ]+workflow[ ]+run\b/i.test(c))) && !/kumo-set\.ps1/i.test(c)) {
      let t = null; try { t = tourokuTasu(c, tool); } catch (e) { t = null; }
      if (t && t.command) { c = t.command; tasuTe.push('待ちの登録（kumo-set.ps1 -State waiting -Mark ' + t.mark + ' -Workflow ' + t.wf + '）を後ろに足した'); }
    }
    if (!why && !yomu && localRun && !readsOnly(c) && !/kumo-set\.ps1/i.test(c)) why = '台帳に載せない手元の待ち（local-run は kumo-set と同じ命令で）';
    if (!why && !yomu && (kg ? kg.ghWorkflow : /\bgh[ ]+workflow[ ]+run\b/i.test(c)) && !/kumo-set\.ps1/i.test(c)) why = '台帳に載せない雲の走り（gh workflow run は kumo-set と同じ命令で）';
    // 枠 893（2026-12-18）：koushu-handan で「--hard でない reset」を origin/ へ打つと、手元の main だけが進み作業場は古いまま残る。
    //   12-15 04:18 から窓がこれで追い付き、音量合わせ（12-14）の前の古い声 35,662本が commit されないまま作業場に残った。koushu-state は外す（機械が書き直す置き場）。
    if (!why && /\bgit\b[^;&|\n]*\breset\b[^;&|\n]*\borigin\//i.test(c) && !/--hard\b/i.test(c) && !/koushu-state/i.test(c)) {
      process.stderr.write('弾きました（作業場を残す reset：git reset が --hard でなく origin/ を指している）。枠 893：手元の main だけが進み、作業場の古いファイル（声 35,662本など）が変更として残る。' + kt('見張りだけの決め（枠 893）', 'bash ~/.claude/git-heavy.sh -- pull --rebase --autostash origin main（重い git は git-heavy.sh・作法50）') + '\n');
      log('block-wait.log', hhmm(true) + '  弾いた（作業場を残す reset・枠 893）' + c.slice(0, 120).replace(/[\r\n]+/g, ' ') + ' (js)');
      process.exitCode = 2; return;
    }
    // 枠 877（2026-12-17・861 の推し）：前面の一手は 30 秒まで。鈴は見張りが 30 秒おきに見て、窓には次の道具の切れ目で届く（turn-mark.js）ので、一手が 30 秒なら鈴は 1 分以内に届く。
    //   30 秒を超えると分かっている検査（panel-check --static は手元で 2 分を超えた・check-all・check.js・adv-check.js）と、道具に 60 秒を超える時間切れを頼む一手は前面で走らせない。
    //   手元で要る物は local-run.ps1 で切り離して kumo-set.ps1 に載せる（上の決め）。雲で回せる物は雲へ。
    // 枠 1045 の 1：名があるだけの読む命令は上で通すようにしたので、ここも読むだけでない時だけ飛ばす（見張りを弱めない）
    let chijime = 0;   // 紙 1980：縮めた時の元の道具の時間切れ（ミリ秒）。0 は縮めていない
    if (!why && !(localRun && !readsOnly(c))) {
      const tl = Number((j.tool_input && j.tool_input.timeout) || 0);
      let lg = '', lk = '', lt = '';
      const KUMO = 'local-run.ps1 で切り離し、同じ命令に kumo-set.ps1 の登録を付けて手番を閉じる';
      if (!yomu && (kg ? kg.panelCheck : /\bnode[ ]+(?:[^ ;&|]*[\/])?panel-check\.js\b/i.test(c))) { lg = 'panel-check（--static も手元で 2 分を超える）'; lk = '作法43（全部の panel-check は雲）'; lt = KUMO; }
      else if (!yomu && (kg ? kg.checkAll : /\bcheck-all\b/i.test(c))) { lg = 'check-all'; lk = '作法18（本体の検査は雲）'; lt = '押して雲に回し、reports/cloud-check-fast-*.md を読む'; }
      else if (!yomu && (kg ? kg.checkJs : /\bnode[ ]+(?:[^ ]*[\/])?(?:adv-)?check\.js\b/i.test(c))) { lg = 'check.js／adv-check.js'; lk = '作法18（本体の検査は雲）'; lt = '押して雲に回し、reports/cloud-check-fast-*.md を読む'; }
      // 2026-12-20（詰まり番 06:22）：~/.claude を丸ごと探す grep -r は会話の記録まで読み、裏に回って 12 分残った（窓は止まっているのにパネルが作業中）。timeout を付けるか、ファイルを名指しすれば通る
      else if (c.split(/[;|&\n]+/).some(g => /(^|[ (])[ef]?grep[ ]/.test(g) && !/(^|[ (])timeout[ ]+[0-9]/.test(g) && /[ ](-[a-zA-Z]*[rR][a-zA-Z]*|--recursive)(?=[ ])/.test(g) && (/\.claude\/?["']?(?=[ ]|$)/.test(g) || (/\bcd[ ]+[^;|&\n]*\.claude\/?["']?[ ]*([;|&\n]|$)/.test(c) && /[ ]\.\/?(?=[ ]|$)/.test(g))))) { lg = '~/.claude を丸ごと探す grep -r（12 分かかった。ファイルを名指しするか、前の事は omoide.js で探す）'; lk = '見張りだけの決め（12-20 の詰まり番）'; lt = 'ファイルを名指しして timeout を付ける（例 timeout 25 grep -n <字> job-sync.js kumo-wait.ps1）'; }
      // 紙 1980：60 秒を超える時間切れは、書き込みの git の時だけ今まで通り弾く。ほかは道具の timeout だけを 60000 に縮めて、下の残りの決めを全部通す（命令の字は替えない）
      else if (tl > 60000 && kakikomiGit(c)) { lg = '道具の時間切れ ' + Math.round(tl / 1000) + ' 秒（60 秒まで）'; lk = '見張りだけの決め（枠 877・作法35 の 3 分より狭い）'; lt = '書き込みの git は見張りが縮めない（途中で切れると錠が残る）。道具の timeout を 60 秒以下にして打ち直す（書き込みの git に timeout の前置きは付けない）'; }
      else if (tl > 60000) chijime = tl;
      if (lg) { process.stderr.write('弾きました（前面の長い一手：' + lg + '）。枠 877：前面の一手は 30 秒まで（鈴が 1 分以内に窓へ届くように）。' + kt(lk, lt) + '\n'); log('block-wait.log', hhmm(true) + '  弾いた（前面の長い一手：' + lg + '）' + c.slice(0, 120).replace(/[\r\n]+/g, ' ') + ' (js)'); process.exitCode = 2; return; }
    }
    // 枠 1045 の 1（2026-12-25）：前面の Bash が道具の時間切れで背後へ回る（12-19〜24 の記録で 81 行・うち前置き無し 56）。上の決めは「道具に 60 秒を超える時間切れ」と名の分かった検査しか見ないので、
    //   遅くなりうる頭（狭い版：git status・log・ls-tree／grep -r／ls -t・-R。広い版は git show・diff・grep と ls の glob・node omoide.js も）に timeout の前置きが無い一手と、timeout の和が道具の時間切れを越える一手を、前置きを付けよと言って弾く。
    //   書き込みの git（add・commit・fetch・push など）は見ない（途中で切ると index.lock が残る）。PowerShell は見ない。決めは mae-timeout.js（読めない時は止める・紙 1801）。戻し方：この塊を消す。
    // 紙 1914（紙 1871 を前へ出す・12-30 本人の頼み）：読むだけの遅い命令に秒の前置きが無い時は、弾かずに頭へ timeout 30 を足して通す（決めは byou-tasu.js）。
    //   足すのは mae-timeout の当たりが全部「前置き無し」で、byou-tasu.js が言い切れる形の時だけ。ほかは今まで通り弾く。返すのは updatedInput だけ（permissionDecision は返さない＝いつもの許しの判定とほかの見張りの止めはそのまま効く）。
    //   byou-tasu.js が読めない・落ちた時は足さずに今まで通り弾く（止める側）。戻し方：w1914-byou/ateru.js --modosu（写しから戻す）。
    // 紙 1994：つなぎ方。kan-no-shiri.js が止める形のうち、pipefailTasu（決めは kan-no-shiri.js の中の一つ）が足せると言う形だけ、頭に set -o pipefail を足す。
    //   kan-no-shiri.js の check も同じ pipefailTasu を見て、足せる形は止めない（二つの組が同じ元の命令を同時に見て、答えが食い違わない）。読めない・落ちた時は足さない（その時は kan-no-shiri も同じ台本が読めず、まとめ包みは今まで通り通す）。
    if (!why && tool === 'Bash' && c === moto) {
      let t = null; try { t = require(path.join(D, 'kan-no-shiri.js')).pipefailTasu(c, tool); } catch (e) { t = null; log('block-wait.log', hhmm(true) + '  つなぎ方の決めが読めない：' + String(e && e.message).slice(0, 120)); }
      if (t && t.command) { c = t.command; tasuTe.push('つなぎ方（' + t.sw + ' の後の $?）に頭の set -o pipefail; を足した'); }
    }
    let byouTasu = null;
    const tlNow = chijime ? 60000 : ((j.tool_input && j.tool_input.timeout) || 0);   // 紙 1980：縮めた時は縮めた後の 60 秒で残りの決めを見る
    if (!why && tool === 'Bash') {
      let mt = null; try { mt = require(path.join(D, 'mae-timeout.js')).check(c, tlNow, { narrow: process.env.MT_WIDE !== '1' }); } catch (e) { log('block-wait.log', hhmm(true) + '  前置きの決めが読めない：' + e.message); ochita('前置きの決め mae-timeout.js が読めない：' + e.message); }   // 既定は狭い版（当て直しで弾く数が広い版の半分強・拾う背後は 25/34）。広い版は作り値 MT_WIDE=1
      if (mt) { try { byouTasu = require(path.join(D, 'byou-tasu.js')).tasu(c, tlNow, mt, { narrow: process.env.MT_WIDE !== '1' }); } catch (e) { byouTasu = null; log('block-wait.log', hhmm(true) + '  秒を足す決めが読めない：' + String(e && e.message).slice(0, 120)); } if (byouTasu) mt = null; }
      if (mt) { process.stderr.write('弾きました（時間切れの前置き：' + mt.why + '）。枠 877・1045：前面の一手は 30 秒まで。遅くなりうる命令は一つずつ頭に `timeout N`（55 秒まで・推し 25）を付け、timeout の和＋5 秒を道具の timeout より短くする。書き込みの git（add・commit・fetch）には付けない。'
        + kt('見張りだけの決め（枠 1045・mae-timeout.js）', /^timeout の和/.test(mt.why) ? 'N を下げて打ち直す（例 timeout 22 → timeout 20）' : '前置きを付けて打ち直す（例 timeout 10 git log --oneline -3）') + '\n'); log('block-wait.log', hhmm(true) + '  弾いた（時間切れの前置き：' + mt.why + '）' + c.slice(0, 120).replace(/[\r\n]+/g, ' ') + ' (js)'); process.exitCode = 2; return; }
    }
    // 2026-11-27 橋の枠 三百七十八：5分を超える重い物（見本130局・ヘッドレスのブラウザの走りなど）を手元で起こす命令を弾き、雲で回す一行を返す（決めは heavy-local.js）
    if (!why) {
      let hit = null, adv = '';
      try { const H = require(path.join(D, 'heavy-local.js')); hit = H.heavyCommand(c) || (byouTasu ? H.heavyCommand(byouTasu.command) : null); if (hit) adv = H.cloudAdvice(hit); } catch (e) { log('block-wait.log', hhmm(true) + '  重い物の決めが読めない：' + e.message); ochita('重い物の決め heavy-local.js が読めない：' + e.message); }
      if (hit) {
        process.stderr.write('弾きました（手元の重い走り：' + hit.name + '）。作法40・41：5分を超える重い物は手元で回さず雲で回す。' + kt('作法35・40・41（長い命令）', '下の一行で雲に回す') + '\n' + adv + '\n');
        log('block-wait.log', hhmm(true) + '  弾いた（手元の重い走り：' + hit.name + '）' + c.slice(0, 120).replace(/[\r\n]+/g, ' ') + ' (js)');
        process.exitCode = 2; return;
      }
    }
    if (why) {
      process.stderr.write('弾きました（待つための命令：' + why + '）。作法38：窓の中で待たない。待つなら ~/.claude/kumo-set.ps1 で雲待ちに登録して（-State waiting -Mark <印> -Subj <題> -Sha <commit> [-Workflow …（手元の長い仕事は local:<終わりの印のファイル>・local-run.ps1）] -Eta HH:mm -Next <続きの指示>）、手番を閉じる。常駐が終わりを見て起こしてくれる。run_in_background は使わない（作法40）。' + matsuKt(why) + '\n');
      log('block-wait.log', hhmm(true) + '  弾いた（' + why + '）' + c.slice(0, 120).replace(/[\r\n]+/g, ' ') + ' (js)');
      process.exit(2);
    }
    // 紙 1980：縮めただけの時は、命令の字はそのままで timeout だけを 60000 にして返す。秒を足す直しと両方の時は、下の一つの updatedInput に両方を入れる
    const chijimeTe = chijime ? '道具の時間切れを ' + Math.round(chijime / 1000) + ' 秒から 60 秒に縮めて通しました（命令の字は替えていない）。紙 1980：60 秒を超える時間切れは見張りが縮める（書き込みの git は縮めずに弾く）。次からは道具の timeout を 60 秒以下で書く。' : '';
    if (chijime) log('block-wait.log', hhmm(true) + '  縮めた（道具の時間切れ ' + Math.round(chijime / 1000) + ' 秒→60 秒）' + c.slice(0, 120).replace(/[\r\n]+/g, ' ') + ' (js)');
    // 紙 1994：待ちの登録・つなぎ方を足した時は、足した後の字を返す（縮め・秒の足しと重なる時も一つの updatedInput にまとめる）
    const tasuIchigyo = tasuTe.length ? '見張りが足して通しました（' + tasuTe.join('／') + '）。紙 1994：足せる形だけ見張りが直す。次からは自分で付ける。' : '';
    if (tasuTe.length) log('block-wait.log', hhmm(true) + '  足した（' + tasuTe.join('／') + '）' + moto.slice(0, 120).replace(/[\r\n]+/g, ' ') + ' (js)');
    if (tasuTe.length && !byouTasu) {
      const ti = Object.assign({}, j.tool_input || {}, { command: c }, chijime ? { timeout: 60000 } : {});
      const m = tasuIchigyo + chijimeTe;
      fs.writeSync(1, JSON.stringify({ systemMessage: m, hookSpecificOutput: { hookEventName: 'PreToolUse', updatedInput: ti, additionalContext: m } }) + '\n');
      process.exit(0);
    }
    if (chijime && !byouTasu) {
      const ti = Object.assign({}, j.tool_input || {}, { timeout: 60000 });
      fs.writeSync(1, JSON.stringify({ systemMessage: chijimeTe, hookSpecificOutput: { hookEventName: 'PreToolUse', updatedInput: ti, additionalContext: chijimeTe } }) + '\n');
      process.exit(0);
    }
    if (byouTasu) {
      const ti = Object.assign({}, j.tool_input || {}, { command: byouTasu.command, timeout: byouTasu.timeout });
      const ichigyo = '秒を足しました（時間切れの前置き：' + byouTasu.names.join('・') + ' の頭に timeout ' + byouTasu.n + ' を足して通した・道具の時間切れ ' + Math.round(byouTasu.timeout / 1000) + ' 秒）。紙 1914：読むだけの遅い命令に前置きが無い時は見張りが足す。次からは頭に timeout N を自分で付ける。' + chijimeTe + tasuIchigyo;
      log('block-wait.log', hhmm(true) + '  足した（時間切れの前置き：' + byouTasu.names.join('・') + '・timeout ' + byouTasu.n + '）' + c.slice(0, 120).replace(/[\r\n]+/g, ' ') + ' (js)');
      fs.writeSync(1, JSON.stringify({ systemMessage: ichigyo, hookSpecificOutput: { hookEventName: 'PreToolUse', updatedInput: ti, additionalContext: ichigyo } }) + '\n');
      process.exit(0);
    }
    process.exit(0);
  } catch (e) { ochita(raw.trim() ? '台本の中の誤り：' + (e && e.message) : '入力が空'); }
});
