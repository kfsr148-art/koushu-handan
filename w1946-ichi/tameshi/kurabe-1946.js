#!/usr/bin/env node
// kurabe.js — 紙 1914：集めた一手（atsume.js の出）を、今の見張り（前）と直した写し（後）に渡し、判定を並べる。命令は走らせない。
//   紙 1946 の写し：前＝一代目の今の block-wait.js（w1242-ichi・6d68c1fa7398）、後＝w1946-ichi/ato/block-wait.js ＋ byou-tasu.js。
//   ほかの見張り（mae-timeout.js・heavy-local.js・kan-no-shiri.js・butsukari.js など）は ~/.claude/hooks-w1166/*.js を一時の置き場へ写した物（読むだけ）。
//   変えたのは ba()（前と後の置き場の作り方）と、一時の置き場・出の名（w1946-）だけ。
//   block-wait は前と後の両方。書き替えた一手だけ、ほかの見張り（kan-no-shiri.js・butsukari.js pre）にも元の字と書き替えた字の両方を渡して見比べる。
//   node kurabe-1946.js --kara N --max N   … 一部を流し、%TEMP%/w1946-kurabe-<tag>.jsonl に足す（30 秒の内に収まる数で割って回す）
//   node kurabe-1946.js --matome           … 数だけを kurabe-kekka.md に書く（命令の字は書かない）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const HERE = __dirname, A = process.argv.slice(2), opt = k => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : null; };
const TAG = opt('--tag') || 'a', IN = opt('--in') || path.join(os.tmpdir(), 'w1946-kiroku.json'), OUT = path.join(os.tmpdir(), 'w1946-kurabe-' + TAG + '.jsonl');
const SRC = process.env.MIHARI_DIR || path.join(os.homedir(), '.claude', 'hooks-w1166');
const BA = path.join(os.tmpdir(), 'w1946-kurabe-ba-' + TAG);

function ba() {
  if (fs.existsSync(path.join(BA, 'ato', 'byou-tasu.js'))) return;
  const lf = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
  const sha = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 12);
  const mae = lf(path.join(HERE, '..', '..', 'w1242-ichi', 'block-wait.js'));
  if (sha(mae) !== '6d68c1fa7398') { console.error('前の指紋が違う：' + sha(mae)); process.exit(1); }
  for (const d of ['mae', 'ato']) { fs.mkdirSync(path.join(BA, d), { recursive: true }); for (const n of fs.readdirSync(SRC)) if (/\.js$/.test(n)) fs.copyFileSync(path.join(SRC, n), path.join(BA, d, n)); }
  fs.writeFileSync(path.join(BA, 'mae', 'block-wait.js'), mae);
  for (const n of ['block-wait.js', 'byou-tasu.js']) fs.writeFileSync(path.join(BA, 'ato', n), lf(path.join(HERE, '..', 'ato', n)));
}
function env() {
  const e = Object.assign({}, process.env, { W1806_KABE_DIR: path.join(BA, 'kabe'), TOME_LOG: path.join(BA, 'tome.log'), KNS_LOG: path.join(BA, 'kns.log'), TM_HOME: path.join(BA, 'home'), BUTSUKARI_DIR: path.join(BA, 'bk-none'), BUTSUKARI_DIRTY: 'all' });
  for (const k of ['MT_WIDE', 'BUTSUKARI_NOW', 'BUTSUKARI_WAKU', 'BUTSUKARI_SID', 'BUTSUKARI_OTOSU']) delete e[k];
  return e;
}
let sid = 0;
function run(d, script, args, ti) {
  return new Promise(res => {
    const p = { session_id: 'w1914kurabe' + (sid++), transcript_path: path.join(BA, 'nidaime-jobs', '1914-tameshi', 't.jsonl'), cwd: path.join(BA, 'repo'), hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: ti };
    const ch = cp.spawn(process.execPath, [path.join(BA, d, script)].concat(args), { env: env(), windowsHide: true });
    let so = '', se = '', done = false;
    const tm = setTimeout(() => { if (!done) { ch.kill(); } }, 8500);
    ch.stdout.on('data', x => so += x); ch.stderr.on('data', x => se += x);
    ch.on('close', code => {
      done = true; clearTimeout(tm);
      let tome = code === 2, why = '', upd = null;
      if (code === 2) { const m = /^(?:弾きました|見張りが落ちた)（([^：）]*)/.exec(se); why = m ? m[1] : se.slice(0, 20); }
      const s = so.trim(); if (s) { try { const j = JSON.parse(s.split('\n').pop()); const h = j.hookSpecificOutput || {}; if (h.permissionDecision === 'deny') { tome = true; why = 'deny'; } if (h.updatedInput) upd = h.updatedInput; } catch (e) { } }
      res({ code, tome, why, upd, ochita: code !== 0 && code !== 2 });
    });
    ch.stdin.end(JSON.stringify(p));
  });
}
async function pool(xs, n, f) { const out = new Array(xs.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < xs.length) { const k = i++; out[k] = await f(xs[k], k); } })); return out; }

// 意味が変わっていないか（足した字だけを抜けば元に戻り、足した所はつなぎの直ぐ後の git・grep・ls の頭）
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

async function nagasu() {
  ba();
  const D = JSON.parse(fs.readFileSync(IN, 'utf8'));
  const all = D.tomatta.map(x => Object.assign({ shu: 'tomatta' }, x)).concat(D.toosta.map(x => Object.assign({ shu: 'toosta' }, x)));
  const kara = Number(opt('--kara') || 0), max = Number(opt('--max') || all.length), xs = all.slice(kara, kara + max);
  const rs = await pool(xs, Number(opt("--heiretsu") || 12), async (x, k) => {
    const ti = { command: x.command }; if (x.timeout) ti.timeout = x.timeout;
    const [mae, ato] = await Promise.all([run('mae', 'block-wait.js', [], ti), run('ato', 'block-wait.js', [], ti)]);
    const r = { n: kara + k, shu: x.shu, rec_bw: !!x.bw, rec_mae: !!x.mae, mae: { tome: mae.tome, why: mae.why, ochita: mae.ochita }, ato: { tome: ato.tome, why: ato.why, ochita: ato.ochita, kaeta: !!ato.upd } };
    if (ato.upd) {
      const c2 = String(ato.upd.command || '');
      r.imi = imi(x.command, c2); r.toolTimeout = ato.upd.timeout; r.hokaKeys = Object.keys(ato.upd).filter(k2 => k2 !== 'command' && k2 !== 'timeout' && !(k2 in ti)).length;
      const ti2 = Object.assign({}, ti, { command: c2, timeout: ato.upd.timeout });
      const o = await Promise.all([run('mae', 'kan-no-shiri.js', [], ti), run('mae', 'kan-no-shiri.js', [], ti2), run('mae', 'butsukari.js', ['pre'], ti), run('mae', 'butsukari.js', ['pre'], ti2), run('ato', 'block-wait.js', [], ti2)]);
      r.hoka = { kns: [o[0].tome, o[1].tome], bk: [o[2].tome, o[3].tome], ochita: o.some(z => z.ochita) };
      r.ato2 = { tome: o[4].tome, kaeta: !!o[4].upd };   // 書き替えた字をもう一度渡しても弾かれず・書き替えられない
    }
    return r;
  });
  fs.appendFileSync(OUT, rs.map(r => JSON.stringify(r)).join('\n') + '\n');
  console.log('流した ' + rs.length + '（' + kara + '〜' + (kara + rs.length - 1) + '）・後で書き替えた ' + rs.filter(r => r.ato.kaeta).length);
}

function matome() {
  const rs = new Map(); for (const l of fs.readFileSync(OUT, 'utf8').split('\n')) if (l.trim()) { const r = JSON.parse(l); rs.set(r.n, r); }
  const v = [...rs.values()], D = JSON.parse(fs.readFileSync(IN, 'utf8'));
  const c = f => v.filter(f).length;
  const kawatta = v.filter(r => r.mae.tome !== r.ato.tome || r.mae.why !== r.ato.why || r.ato.kaeta);
  const yoi = r => r.mae.tome && r.mae.why === '時間切れの前置き' && !r.ato.tome && r.ato.kaeta;
  const hen = kawatta.filter(r => !yoi(r));
  const imiNg = c(r => r.ato.kaeta && !(r.imi && r.imi.ok));
  const hokaNuke = c(r => r.hoka && (r.hoka.kns[0] !== r.hoka.kns[1] || r.hoka.bk[0] !== r.hoka.bk[1]));
  const hokaTome = c(r => r.hoka && (r.hoka.kns[0] || r.hoka.bk[0]));
  const ato2Ng = c(r => r.ato2 && (r.ato2.tome || r.ato2.kaeta));
  const maeOnly = c(r => r.mae.tome && r.mae.why === '時間切れの前置き');
  const k = {}; for (const r of v.filter(r => r.ato.kaeta)) { const n = r.imi ? r.imi.k : 0; k[n] = (k[n] || 0) + 1; }
  const tt = {}; for (const r of v.filter(r => r.ato.kaeta)) tt[r.toolTimeout] = (tt[r.toolTimeout] || 0) + 1;
  const byWhy = {}; for (const r of v) { const w = r.mae.tome ? r.mae.why : '通る'; const x = byWhy[w] = byWhy[w] || { mae: 0, atoTome: 0, atoKaeta: 0, atoToosu: 0 }; x.mae++; if (r.ato.tome) x.atoTome++; else if (r.ato.kaeta) x.atoKaeta++; else x.atoToosu++; }
  let md = '# 紙 1946：記録の一手で一代目の前（w1242-ichi・6d68c1fa7398）と後（w1946-ichi/ato）の判定を並べた数（kurabe-1946.js --matome）\n\n';
  md += '元：二代目の会話の記録 ' + D.files + ' 本（' + D.days + ' 日・' + D.at.slice(0, 16) + 'Z に集めた・' + (D.kire ? '20 秒で切った' : '全部読んだ') + '）。命令の字はここに書かない（数と種類だけ）。\n\n';
  md += '| 数える物 | 数 |\n|---|---|\n';
  md += '| 流した一手 | ' + v.length + '（止まった ' + c(r => r.shu === 'tomatta') + '・通った ' + c(r => r.shu === 'toosta') + '） |\n';
  md += '| 前の見張りで「時間切れの前置き」に弾かれる | ' + maeOnly + ' |\n';
  md += '| 判定が変わった | ' + kawatta.length + ' |\n';
  md += '| うち「時間切れの前置き」で弾く → 足して通す（2 の一種） | ' + c(yoi) + ' |\n';
  md += '| うちそれ以外の変わり方 | ' + hen.length + ' |\n';
  md += '| 意味が変わった物（足した字を抜くと元に戻らない・足した所がつなぎの直ぐ後の git・grep・ls の頭でない） | ' + imiNg + ' |\n';
  md += '| ほかの止め（kan-no-shiri・butsukari）が元の字と書き替えた字で食い違った | ' + hokaNuke + '（どちらも元の字で止める物 ' + hokaTome + '） |\n';
  md += '| 書き替えた字をもう一度渡すと弾く・また書き替える | ' + ato2Ng + ' |\n';
  md += '| 見張りが落ちた（前／後） | ' + c(r => r.mae.ochita) + '／' + c(r => r.ato.ochita || (r.hoka && r.hoka.ochita)) + ' |\n';
  md += '| 記録で止まっていた一手のうち、後で通るようになった | ' + c(r => r.shu === 'tomatta' && !r.ato.tome) + '（うち書き替えて ' + c(r => r.shu === 'tomatta' && r.ato.kaeta) + '・記録で時間切れの前置きに止まっていた ' + c(r => r.rec_mae) + ' のうち書き替えて通る ' + c(r => r.rec_mae && r.ato.kaeta) + '） |\n';
  md += '| 足した数ごとの一手（足した所の数：一手の数） | ' + Object.entries(k).map(([a, b]) => a + '：' + b).join('・') + ' |\n';
  md += '| 書き替えた後の道具の時間切れ（ミリ秒：一手の数） | ' + Object.entries(tt).map(([a, b]) => a + '：' + b).join('・') + ' |\n';
  md += '| 書き替えで足した command・timeout 以外の欄 | ' + c(r => r.hokaKeys > 0) + ' |\n\n';
  md += '## 前の判定ごと（今の見張りで流した時の訳 → 後）\n\n| 前の訳 | 一手 | 後で弾く | 後で書き替えて通す | 後でそのまま通す |\n|---|---|---|---|---|\n';
  for (const [w, x] of Object.entries(byWhy).sort((a, b) => b[1].mae - a[1].mae)) md += '| ' + w + ' | ' + x.mae + ' | ' + x.atoTome + ' | ' + x.atoKaeta + ' | ' + x.atoToosu + ' |\n';
  md += '\n記録で止まっていたのに今の見張りで通る一手は、止めた見張りが前の版だった物か、block-wait 以外の hook（記録の刻の settings）に止められた物。\n';
  fs.writeFileSync(path.join(HERE, 'kurabe-kekka.md'), md);
  console.log(md);
}
if (A.includes('--matome')) matome(); else nagasu().catch(e => { console.error(e); process.exit(1); });
