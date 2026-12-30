#!/usr/bin/env node
// kurabe-1926.js — 紙 1926：記録の一手（w1914-byou/atsume.js の出）を、三つの見張りの写しの block-wait.js に渡して並べる。命令は走らせない。
//   mae＝今の二代目・byou＝秒の直しだけ（w1914）・a＝秒＋案 A（oku.js が作る %TEMP%/w1926-mihari/<tag>）。
//   秒の試し（w1914-byou/kurabe.js と同じ見方）：mae→byou で変わるのは「時間切れの前置き」で弾く→足して通すだけか。
//   案 A の試し：byou→a で変わった一手は、全部「byou で待つ命令・local-run・gh workflow run・前面の長い一手（panel-check・check-all・check.js）に弾かれ、
//     a で通る（または秒を足して通す）」形で、しかも当てた後の字の hashiranai() が真（何も走らせない一手）か。秒の書き替えは byou と a で一字違わないか。
//   node kurabe-1926.js --kara N --max N   … 一部を流し、%TEMP%/w1926-kurabe.jsonl に足す（30 秒の内に収まる数で割る）
//   node kurabe-1926.js --matome           … 数だけを kurabe-kekka.md に書く（命令の字は書かない）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), vm = require('vm');
const HERE = __dirname, A = process.argv.slice(2), opt = k => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : null; };
const IN = opt('--in') || path.join(os.tmpdir(), 'w1926-kiroku.json'), OUT = path.join(os.tmpdir(), 'w1926-kurabe.jsonl');
const BA = path.join(os.tmpdir(), 'w1926-mihari'), WORK = path.join(os.tmpdir(), 'w1926-kurabe-ba');

// 当てた後の字から stripHeredoc と hashiranai だけを抜いて使う（見張りの字そのものの見分けで確かめる）
const SRCA = fs.readFileSync(path.join(BA, 'a', 'block-wait.js'), 'utf8');
const fn = n => { const m = new RegExp('\\nfunction ' + n + '\\(c\\) \\{[\\s\\S]*?\\n\\}\\n').exec(SRCA); if (!m) throw new Error('抜けない：' + n); return m[0]; };
const ctx = {}; vm.runInNewContext(fn('stripHeredoc') + fn('hashiranai') + 'this.h = hashiranai;', ctx);
const hashiranai = ctx.h;

function env() {
  const e = Object.assign({}, process.env, { W1806_KABE_DIR: path.join(WORK, 'kabe'), TOME_LOG: path.join(WORK, 'tome.log'), KNS_LOG: path.join(WORK, 'kns.log'), TM_HOME: path.join(WORK, 'home'), BUTSUKARI_DIR: path.join(WORK, 'bk-none'), BUTSUKARI_DIRTY: 'all' });
  for (const k of ['MT_WIDE', 'BUTSUKARI_NOW', 'BUTSUKARI_WAKU', 'BUTSUKARI_SID', 'BUTSUKARI_OTOSU']) delete e[k];
  return e;
}
let sid = 0;
function run(d, ti) {
  return new Promise(res => {
    const p = { session_id: 'w1926kurabe' + (sid++), transcript_path: path.join(WORK, 'nidaime-jobs', '1926-tameshi', 't.jsonl'), cwd: path.join(WORK, 'repo'), hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: ti };
    const ch = cp.spawn(process.execPath, [path.join(BA, d, 'block-wait.js')], { env: env(), windowsHide: true });
    let so = '', se = '', done = false;
    const tm = setTimeout(() => { if (!done) ch.kill(); }, 8500);
    ch.stdout.on('data', x => so += x); ch.stderr.on('data', x => se += x);
    ch.on('close', code => {
      done = true; clearTimeout(tm);
      let tome = code === 2, why = '', upd = null;
      if (code === 2) { const m = /^(?:弾きました|見張りが落ちた)（([^：）]*)/.exec(se); why = m ? m[1] : se.slice(0, 20); }
      const s = so.trim(); if (s) { try { const j = JSON.parse(s.split('\n').pop()); const h = j.hookSpecificOutput || {}; if (h.permissionDecision === 'deny') { tome = true; why = 'deny'; } if (h.updatedInput) upd = h.updatedInput; } catch (e) { } }
      res({ tome, why, upd, ochita: code !== 0 && code !== 2 });
    });
    ch.stdin.end(JSON.stringify(p));
  });
}
async function pool(xs, n, f) { const out = new Array(xs.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < xs.length) { const k = i++; out[k] = await f(xs[k], k); } })); return out; }
// w1914-byou/kurabe.js の imi() と同じ字（足した字だけを抜けば元に戻り、足した所はつなぎの直ぐ後の git・grep・ls の頭）
function imi(c, c2) {
  let i = 0, j = 0, k = 0;
  while (j < c2.length) {
    if (c[i] === c2[j]) { i++; j++; continue; }
    const m = /^timeout ([0-9]+) /.exec(c2.slice(j)); if (!m) return { ok: false, k };
    const before = c.slice(0, i).replace(/[ \t]+$/, ''); if (!(before === '' || /(;|&&|\|\||\||\n)$/.test(before))) return { ok: false, k };
    if (!/^(git|grep|ls)\s/.test(c.slice(i))) return { ok: false, k };
    j += m[0].length; k++;
  }
  return { ok: i === c.length && k > 0, k };
}
const sm = r => ({ tome: r.tome, why: r.why, ochita: r.ochita, kaeta: !!r.upd, cmd: r.upd ? String(r.upd.command) : null, to: r.upd ? r.upd.timeout : null, keys: r.upd ? Object.keys(r.upd).sort().join(',') : null });

async function nagasu() {
  for (const d of ['mae', 'byou', 'a']) if (!fs.existsSync(path.join(BA, d, 'block-wait.js'))) { console.error('先に node oku.js'); process.exit(1); }
  const D = JSON.parse(fs.readFileSync(IN, 'utf8'));
  const all = D.tomatta.map(x => Object.assign({ shu: 'tomatta' }, x)).concat(D.toosta.map(x => Object.assign({ shu: 'toosta' }, x)));
  const kara = Number(opt('--kara') || 0), max = Number(opt('--max') || all.length), xs = all.slice(kara, kara + max);
  const rs = await pool(xs, Number(opt('--heiretsu') || 12), async (x, k) => {
    const ti = { command: x.command }; if (x.timeout) ti.timeout = x.timeout;
    const [m, b, a] = await Promise.all([run('mae', ti), run('byou', ti), run('a', ti)]);
    const r = { n: kara + k, shu: x.shu, hashiranai: hashiranai(x.command), mae: sm(m), byou: sm(b), a: sm(a) };
    if (a.upd) {
      r.imi = imi(x.command, String(a.upd.command || ''));
      const again = await run('a', Object.assign({}, ti, { command: String(a.upd.command), timeout: a.upd.timeout }));
      r.again = { tome: again.tome, kaeta: !!again.upd, ochita: again.ochita };
    }
    r.kaeOnaji = (b.upd ? String(b.upd.command) + '|' + b.upd.timeout : '') === (a.upd ? String(a.upd.command) + '|' + a.upd.timeout : '');
    for (const s of ['mae', 'byou', 'a']) r[s].cmd = r[s].cmd ? 1 : 0;   // jsonl に命令の字を残さない
    return r;
  });
  fs.appendFileSync(OUT, rs.map(r => JSON.stringify(r)).join('\n') + '\n');
  console.log('流した ' + rs.length + '（' + kara + '〜' + (kara + rs.length - 1) + '）・秒＋A で書き替えた ' + rs.filter(r => r.a.kaeta).length + '・byou と a で変わった ' + rs.filter(r => r.byou.tome !== r.a.tome || !r.kaeOnaji).length);
}

const A_WHY = ['待つための命令', '台帳に載せない手元の待ち', '台帳に載せない雲の走り', '前面の長い一手'];
function matome() {
  const rs = new Map(); for (const l of fs.readFileSync(OUT, 'utf8').split('\n')) if (l.trim()) { const r = JSON.parse(l); rs.set(r.n, r); }
  const v = [...rs.values()], D = JSON.parse(fs.readFileSync(IN, 'utf8')), c = f => v.filter(f).length;
  const total = D.tomatta.length + D.toosta.length;
  // 秒の試し（mae → byou）
  const kawaB = v.filter(r => r.mae.tome !== r.byou.tome || r.mae.why !== r.byou.why || r.byou.kaeta);
  const yoiB = r => r.mae.tome && r.mae.why === '時間切れの前置き' && !r.byou.tome && r.byou.kaeta;
  // 案 A の試し（byou → a）
  const kawaA = v.filter(r => r.byou.tome !== r.a.tome || r.byou.why !== r.a.why || !r.kaeOnaji);
  const yoiA = r => r.byou.tome && A_WHY.includes(r.byou.why) && !r.a.tome && r.hashiranai && (!r.a.kaeta || (r.imi && r.imi.ok));
  const ngA = kawaA.filter(r => !yoiA(r));
  const aKaeta = v.filter(r => r.a.kaeta);
  const byWhy = {}; for (const r of kawaA.filter(yoiA)) byWhy[r.byou.why] = (byWhy[r.byou.why] || 0) + 1;
  let md = '# 紙 1926：記録の一手で、今・秒の直しだけ・秒＋案 A の判定を並べた数（kurabe-1926.js --matome）\n\n';
  md += '元：二代目の会話の記録 ' + D.files + ' 本（' + D.days + ' 日・' + D.at.slice(0, 16) + 'Z に集めた・' + (D.kire ? '20 秒で切った' : '全部読んだ') + '）。止まった一手（同じ字は一つ）' + D.tomatta.length + '・通った一手から等しい間で ' + D.toosta.length + '。命令の字はここに書かない。\n\n';
  md += '| 数える物 | 数 |\n|---|---|\n';
  md += '| 流した一手 | ' + v.length + '／' + total + ' |\n';
  md += '| 見張りが落ちた（今／秒／秒＋A／書き替えた字をもう一度） | ' + c(r => r.mae.ochita) + '／' + c(r => r.byou.ochita) + '／' + c(r => r.a.ochita) + '／' + c(r => r.again && r.again.ochita) + ' |\n';
  md += '| **秒の試し** 今→秒で変わった | ' + kawaB.length + '（うち「時間切れの前置き」で弾く→足して通す ' + c(yoiB) + '・それ以外の変わり方 ' + kawaB.filter(r => !yoiB(r)).length + '） |\n';
  md += '| 秒の試し：秒の書き替えが秒＋A でも一字違わず同じ（command と道具の時間切れ） | ' + c(r => r.byou.kaeta && r.kaeOnaji) + '／' + c(r => r.byou.kaeta) + ' |\n';
  md += '| 秒の試し：秒＋A で書き替えた一手で、意味が変わった（足した字を抜くと戻らない・足した所がつなぎの直ぐ後の git・grep・ls の頭でない） | ' + aKaeta.filter(r => !(r.imi && r.imi.ok)).length + '／' + aKaeta.length + ' |\n';
  md += '| 秒の試し：書き替えた字をもう一度渡すと弾く・また書き替える | ' + aKaeta.filter(r => !r.again || r.again.tome || r.again.kaeta).length + '／' + aKaeta.length + ' |\n';
  md += '| 秒の試し：書き替えで command・timeout のほかに欄が増えた | ' + aKaeta.filter(r => r.a.keys !== 'command,timeout').length + ' |\n';
  md += '| **案 A の試し** 秒→秒＋A で変わった | ' + kawaA.length + '（うち「何も走らせない一手」を名前の決めで弾いていた→通す ' + kawaA.filter(yoiA).length + '・それ以外 ' + ngA.length + '） |\n';
  md += '| 案 A：通すようになった訳の内訳（秒の写しで弾いた訳：数） | ' + (Object.entries(byWhy).map(([a, b]) => a + '：' + b).join('・') || '無し') + ' |\n';
  md += '| 案 A：秒＋A で新しく弾くようになった | ' + c(r => !r.byou.tome && r.a.tome) + ' |\n';
  md += '| 案 A：錠オ・台帳の書き込み・reset・道具の時間切れ・重い走り・前置きの訳で弾く一手が、秒＋A で通る | ' + c(r => r.byou.tome && !A_WHY.includes(r.byou.why) && !r.a.tome) + ' |\n';
  md += '| 案 A：hashiranai() が真の一手／そのうち秒の写しで A の訳に弾かれていた | ' + c(r => r.hashiranai) + '／' + c(r => r.hashiranai && r.byou.tome && A_WHY.includes(r.byou.why)) + ' |\n';
  md += '| 記録で止まっていた一手のうち、秒＋A で通る（書き替えて通すを含む） | ' + c(r => r.shu === 'tomatta' && !r.a.tome) + '／' + c(r => r.shu === 'tomatta') + '（秒だけでは ' + c(r => r.shu === 'tomatta' && !r.byou.tome) + '） |\n';
  fs.writeFileSync(path.join(HERE, 'kurabe-kekka.md'), md);
  console.log(md);
  if (ngA.length) console.log('それ以外の変わり方（n・byou の訳 → a）：' + ngA.map(r => r.n + ':' + r.byou.tome + '/' + r.byou.why + '→' + r.a.tome + '/' + r.a.why + '/h' + r.hashiranai).join(' '));
}
if (A.includes('--matome')) matome(); else nagasu().catch(e => { console.error(e); process.exit(1); });
