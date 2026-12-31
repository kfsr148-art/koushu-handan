// shadow-run.js — 影の走り手（枠 百五十二・百四十九の段1）。課題（非公開 koushu-ops）の「shadow」ラベルの開いた一件を、claude -p の一走りで回す。
//   本物の台帳（orders-open.tsv・job-steps.txt・work-note.txt・inbox.txt）・橋・札には一切書かない。書くのは課題のコメントと shadow-last.json だけ。
//   読むだけの枠：--allowedTools Read Grep Glob・--add-dir（報告の置き場）・--setting-sources project・一時の作業 dir（本物の hooks を読まない）。
//   済みの条件（課題の本文の「済みの条件: 含む:<字>」）＝確かめ役が機械で○×。条件が無ければ本人のヨシで閉じる（閉じずに印だけ）。
//   使い方：node shadow-run.js [--issue N] [--dry]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const HOME = process.env.SHADOW_HOME || path.join(os.homedir(), '.claude');
const REPO = 'kfsr148-art/koushu-ops', WORK = 'C:/Users/kokoa/Desktop/mahjong/koushu-handan';
const LAST = path.join(HOME, 'shadow-last.json');
const args = process.argv.slice(2), dry = args.indexOf('--dry') >= 0;
const ia = args.indexOf('--issue'), want = ia >= 0 ? args[ia + 1] : '';
const TIMEOUT = Number(process.env.RUN_TIMEOUT_SEC || 420) * 1000, BUDGET = process.env.RUN_BUDGET_USD || '0.5';
function now() { const d = new Date(); const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); }
function save(o) { try { fs.writeFileSync(LAST, JSON.stringify(Object.assign({ at: now() }, o))); } catch (e) { } }
// 今日の課題の数（パネルの影の仕事の箱のゲージ N/M）：total＝今日取った課題・done＝今日終えた課題
const DAY = path.join(HOME, 'shadow-day.json');
function dayTick(key) { try { const d = new Date(), p = n => String(n).padStart(2, '0'), today = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); let o = {}; try { o = JSON.parse(fs.readFileSync(DAY, 'utf8')); } catch (e) { } if (o.date !== today) { o = { date: today, total: 0, done: 0 }; } o[key] = (o[key] || 0) + 1; fs.writeFileSync(DAY, JSON.stringify(o)); } catch (e) { } }
function gh(a, input) { const r = cp.spawnSync('gh', a, { encoding: 'utf8', input, timeout: 60000 }); return { ok: r.status === 0, out: String(r.stdout || '').trim(), err: String(r.stderr || '').trim() }; }
// APIキーが環境にあると Max でなく従量課金になる。あれば止める（値は出さない）
if (process.env.ANTHROPIC_API_KEY) { save({ state: '止', why: 'ANTHROPIC_API_KEY が環境にある（従量課金になる）ので走らせない' }); console.log('止：ANTHROPIC_API_KEY'); process.exit(3); }
// 棚（枠 百六十一・百六十二）：koushu-ops の印『棚』の開いた課題を shelf.json に控える（パネルの棚の釦が読む）。見積もりは本文の『見積もり：週の約N%』、型は『型：…』の行。
// 枠 二百五十四：棚は『棚-採用』（回す物）と『棚-案』（寝かせる物・回さない）に分かれる。shelf.json の items は採用だけ、ideas は案の件数。
// 枠 965：案は件数だけでなく一覧（何の物か・今はやらない訳）も控える。件数は開いている案の全部（印「棚-着手」の付いた物も数える・パネルの「案 N件」と合わせる）
function ideasList() { try { const ri = cp.spawnSync('gh', ['issue', 'list', '--repo', REPO, '--label', '棚-案', '--state', 'open', '--json', 'number,title,body,labels', '--limit', '100'], { encoding: 'utf8', timeout: 60000 }); return ri.status === 0 ? JSON.parse(ri.stdout || '[]') : null; } catch (e) { return null; } }
// 枠 986 裏取り 1 回目の直し（指摘 1）：開いている「棚」の課題の全部（採用・案でない物は buildShelf が「棚」だけとして数える）。落ちたら null
function othersList() { try { const ro = cp.spawnSync('gh', ['issue', 'list', '--repo', REPO, '--label', '棚', '--state', 'open', '--json', 'number,title,labels', '--limit', '300'], { encoding: 'utf8', timeout: 60000 }); return ro.status === 0 ? JSON.parse(ro.stdout || '[]') : null; } catch (e) { return null; } }
function ideasN() { try { const ri = cp.spawnSync('gh', ['issue', 'list', '--repo', REPO, '--label', '棚-案', '--state', 'open', '--json', 'number,labels', '--limit', '100'], { encoding: 'utf8', timeout: 60000 }); return ri.status === 0 ? JSON.parse(ri.stdout || '[]').filter(x => !(x.labels || []).some(l => ['棚-走行中', '棚-着手'].indexOf(l && l.name || l) >= 0)).length : 0;   /* 枠 710：案も枠に出した物（棚-着手・棚-走行中）は数えない */ } catch (e) { return 0; } }
// 枠 四百五十二：各件の本文の「組：<モデル>・<エフォート>・<窓|下請け|雲>」「大きさ：N分」から、その組の実測（use-rate.js・四百四十六の台帳）で週％と Fable％を出す。
//   組が「雲（Claude を使わない）」なら 0（Claude の使用量を食わない）。組か大きさが無ければ pct は null・basis は「未見積もり」（合計に入れない）。
function kumiEst(b) {
  const k = /^組[：:][ ]*([^\r\n]+)/m.exec(b), z = /^大きさ[：:][ ]*([0-9]+)[ ]*分/m.exec(b);
  if (k && /Claude を使わない/.test(k[1])) { return { kumi: k[1].trim(), mins: z ? Number(z[1]) : 0, pct: 0, fpct: 0, basis: 'Claude を使わない' }; }
  if (!k || !z) { return { kumi: k ? k[1].trim() : '', pct: null, fpct: null, basis: '未見積もり' }; }
  const p = k[1].trim().split(/[・]/), model = p[0], effort = p[1] || '', mins = Number(z[1]);
  try { const r = require(path.join(HOME, 'use-rate.js')).rate({ combo: { model: model, effort: effort } }); return { kumi: k[1].trim(), mins: mins, pct: Math.round(r.perMin * mins * 10) / 10, fpct: Math.round((r.fPerMin || 0) * mins * 10) / 10, basis: r.basis }; } catch (e) { return { kumi: k[1].trim(), mins: mins, pct: null, fpct: null, basis: '未見積もり' }; }
}
function refreshShelf() {
  try {
    const r = cp.spawnSync('gh', ['issue', 'list', '--repo', REPO, '--label', '棚-採用', '--state', 'open', '--json', 'number,title,body,labels', '--limit', '50'], { encoding: 'utf8', timeout: 60000 });
    if (r.status !== 0) { return; }
    const L = JSON.parse(r.stdout || '[]');
    const items = L.filter(x => !(x.labels || []).some(l => ['棚-走行中', '棚-着手'].indexOf(l && l.name || l) >= 0)).map(x => { const b = String(x.body || ''); const m = /見積もり[：:][^0-9\n]*([0-9]+(?:[.][0-9]+)?)[ ]*%/.exec(b), t = /型[：:]([^\n]+)/.exec(b); return Object.assign({ no: x.number, title: String(x.title || '').replace(/^棚[：:][ ]*/, ''), pct: m ? Number(m[1]) : 0, type: t ? t[1].trim() : '', labels: (x.labels || []).map(l => l.name) }, kumiEst(b)); }).sort((a, b) => a.no - b.no);
    // 枠 965：棚の釦は採用でまだ済んでいない物を全部（all・一件ずつ 今している／枠になって待っている／まだ何もしていない）。items は今まで通り回せる物だけ（棚の割り振り係が読む）。
    //   取り下げた枠で付いた印「棚-着手」は、ここで見つけて shelf-tag.js --remove で外す（切り離して走らせる）。
    // 枠 986 裏取り 1 回目の直し（指摘 1・2）：「棚」だけの課題（OL）も読んで数える。案（IL）か「棚」だけ（OL）の取り出しが落ちた回は、その分を前の回の shelf.json の数で保ち、印 stale に残す（数が gh の成否で揺れない）。
    let SB = null, IL = ideasList(), OL = othersList(), PV = {}; try { PV = JSON.parse(fs.readFileSync(path.join(HOME, 'shelf.json'), 'utf8')); } catch (e) { PV = {}; }
    try { SB = require(path.join(HOME, 'shelf-tag.js')).buildShelf(L, IL || [], require(path.join(HOME, 'shelf-tag.js')).ctx(HOME), OL || []); } catch (e) { SB = null; }
    const stale = []; if (!IL) { stale.push('案'); } if (!OL) { stale.push('棚だけ'); }
    if (SB) {
      const addTo = (m, p) => { Object.keys(p || {}).forEach(k => { m[k] = (m[k] || 0) + p[k]; }); return m; };
      if (!IL) { SB.ideasLeft = PV.ideasLeft; SB.ideaList = PV.ideaList; SB.takenIdeas = PV.takenIdeas; addTo(SB.taken, PV.takenIdeas); }
      if (!OL) { SB.othersLeft = PV.othersLeft; SB.others = PV.others; SB.takenOthers = PV.takenOthers; addTo(SB.taken, PV.takenOthers); }
    }
    if (SB && SB.withdrawn.length && !process.env.SHELF_NO_SWEEP) { try { const c2 = cp.spawn(process.execPath, [path.join(HOME, 'shelf-tag.js'), '見回り', '--remove', '--nums', SB.withdrawn.join(','), '--why', '取り下げた枠で付いた印'], { detached: true, stdio: 'ignore', windowsHide: true }); c2.unref(); } catch (e) { } }
    fs.writeFileSync(path.join(HOME, 'shelf.json'), JSON.stringify({ at: now(), ideas: IL ? IL.length : (typeof PV.ideas === 'number' ? PV.ideas : ideasN()), nAll: SB ? SB.all.length : L.length, nLeft: SB ? SB.left + (Number(SB.othersLeft) || 0) : undefined,   /* 枠 986 の裏取り 2 回目（09:4x）：「棚」の印だけでまだ枠に渡していない物（#122 など）も棚の数に入れる。パネルの棚＋案＋枠の残り＝開いている課題の数になる */ ideasLeft: SB ? SB.ideasLeft : undefined, othersLeft: SB ? SB.othersLeft : undefined, taken: SB ? SB.taken : undefined, takenIdeas: SB ? SB.takenIdeas : undefined, takenOthers: SB ? SB.takenOthers : undefined, stale: stale.length ? now() + ' 取り出しが落ちた（' + stale.join('・') + '）・前の回の数を保つ' : undefined, all: SB ? SB.all : undefined, ideaList: SB ? SB.ideaList : undefined, others: SB ? SB.others : undefined, n: items.length, pct: Math.round(items.reduce((x, y) => x + (typeof y.pct === 'number' ? y.pct : 0), 0) * 10) / 10, fpct: Math.round(items.reduce((x, y) => x + (typeof y.fpct === 'number' ? y.fpct : 0), 0) * 10) / 10, unest: items.filter(y => y.pct === null).length, items: items }));
  } catch (e) { }
}
refreshShelf();
try { require(path.join(HOME, 'shelf-run.js')); } catch (e) { }   /* 棚の割り振り係（今は素振り＝shelf-run.json に出すだけ・枠 百六十一） */
// 二重起動を防ぐ（常駐が数分おきに呼ぶ）：錠が6分以内なら何もしない。再起動の帯（05:25〜06:15（枠 892：再起動が 05:30 に移ったので合わせた・前は 02:55〜04:45））も走らせない
const LOCK = path.join(HOME, 'shadow-run.lock');
try { if (!dry && fs.existsSync(LOCK) && Date.now() - fs.statSync(LOCK).mtimeMs < 9 * 60 * 1000) { process.exit(0); } } catch (e) { }
// 紙 1983：朝の再起動は無い（枠 1227）ので刻の帯を外した（前は 05:25〜06:15 に走らせなかった）
const list0 = want ? [{ number: Number(want) }] : (() => { try { return JSON.parse(gh(['issue', 'list', '--repo', REPO, '--label', 'shadow', '--state', 'open', '--json', 'number', '--limit', '1']).out || '[]'); } catch (e) { return []; } })();
let list = []; try { list = list0; } catch (e) { }
if (!list.length) { console.log('開いた影の課題なし'); process.exit(0); }   // 空の時は shadow-last.json を書かない（最後の結果の一行を消さない）
try { fs.writeFileSync(LOCK, String(process.pid)); } catch (e) { }
process.on('exit', () => { try { fs.unlinkSync(LOCK); } catch (e) { } });
const n = list[0].number;
const iss = JSON.parse(gh(['issue', 'view', String(n), '--repo', REPO, '--json', 'number,title,body']).out);
const mCond = /済みの条件[:：][ ]*含む[:：]([^\r\n]+)/.exec(iss.body || '');
const cond = mCond ? mCond[1].trim() : '';
const frame = String(iss.body || '').replace(/済みの条件[:：][^\r\n]*/g, '').trim();
if (dry) { console.log(JSON.stringify({ n, title: iss.title, cond, frameHead: frame.slice(0, 80) })); process.exit(0); }
let est = 40; try { const pv = JSON.parse(fs.readFileSync(LAST, 'utf8')); if (pv && pv.sec > 0) { est = Math.max(30, Math.min(180, pv.sec + 10)); } } catch (e) { }
dayTick('total');
const startSec = Math.floor(Date.now() / 1000);
save({ state: '走行中', issue: n, title: iss.title, startSec: startSec, endSec: startSec + est });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-shadow-'));
const t0 = Date.now();
const prompt = '次の枠を実行せよ（読むだけ。書き込み・コマンド実行は禁止）。読める場所：報告の置き場（reports/）と、台帳・台本の抜粋の置き場（shadow-view/：orders-open-excerpt.tsv＝台帳の抜粋・frames-in-1647.jsonl・job-sync.js・frame-work.ps1・ledger-expire.js・job-stack.json・job-steps.txt・bridge-ledger.js）。終わったら答えを、枠が求める形で報告せよ（返事はそのまま札の本文になる）。\n\n' + frame;
const a = ['-p', '--output-format', 'json', '--setting-sources', 'project', '--allowedTools', 'Read', 'Grep', 'Glob', '--add-dir', WORK + '/reports', '--add-dir', HOME.split(String.fromCharCode(92)).join('/') + '/shadow-view', '--max-budget-usd', BUDGET];
const r = cp.spawnSync('claude', a, { cwd: tmp, input: prompt, encoding: 'utf8', timeout: TIMEOUT, killSignal: 'SIGKILL', shell: process.platform === 'win32', maxBuffer: 1 << 26 });
const sec = Math.round((Date.now() - t0) / 1000);
let o = null; try { o = JSON.parse(String(r.stdout || '').trim().split('\n').pop()); } catch (e) { }
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
dayTick('done');
if (!o || o.is_error) { const why = !o ? (r.error ? '走りが落ちた（' + r.error.code + '）' : '結果の json が読めない') : '走りがエラー：' + String(o.result || '').slice(0, 80); save({ state: '落', issue: n, why, sec }); gh(['issue', 'comment', String(n), '--repo', REPO, '--body', '🪟 影の走りが落ちました：' + why + '（再び走らせる時は shadow-failed を外して shadow を付ける）'], null);
  gh(['issue', 'edit', String(n), '--repo', REPO, '--remove-label', 'shadow', '--add-label', 'shadow-failed']);   /* 落ちた課題は拾い直さない（三分おきに同じ課題で落ち続けない） */ console.log(why); process.exit(2); }
const body = String(o.result || '').trim();
let verdict = '本人のヨシ待ち（機械の条件なし）', ok = null;
if (cond) { ok = body.indexOf(cond) >= 0; verdict = (ok ? '○' : '×') + ' 返事に「' + cond + '」' + (ok ? 'が入っている' : 'が無い'); }
const cost = o.total_cost_usd ? o.total_cost_usd.toFixed(3) : '?';
const comment = '✅ 影の走り（' + sec + '秒・' + o.num_turns + 'ターン・$' + cost + '・session ' + String(o.session_id).slice(0, 8) + '）\n\n' + body + '\n\n**確かめ役：' + verdict + '**';
gh(['issue', 'comment', String(n), '--repo', REPO, '--body-file', '-'], comment);
if (ok === true) { gh(['issue', 'close', String(n), '--repo', REPO, '--reason', 'completed']); }
save({ state: ok === true ? '済' : ok === false ? '差し戻し' : 'ヨシ待ち', issue: n, title: iss.title, sec, cost: Number(cost) || 0, verdict });
console.log(JSON.stringify({ n, sec, cost, verdict }));
