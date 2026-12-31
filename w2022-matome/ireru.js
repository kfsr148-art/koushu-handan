#!/usr/bin/env node
'use strict';
// w2022-matome/ireru.js — 紙 2022：困り事の上から六つ（2014〜2019）を二代目の家（~/.claude）に入れる・戻す・30 分目に数える。
//   ireru33.ps1 が GitHub から取って SHA256 を比べた後に呼ぶ。台本だけで打つ時も同じ。
//   node ireru.js miru   --root <家> [--tmp <取った場>]
//   node ireru.js ireru  --root <家> --tmp <取った場> [--commit <c>]
//   node ireru.js modosu --root <家>
//   node ireru.js kazoe  --root <家> [--kara <入れた刻 ms>] [--matsu <分>] [--put] [--handan <koushu-handan の倉>]
//   node ireru.js put <ファイル> <倉の道> [<題>]   … koushu-state の枝 nidaime へ一枚（W2022_FAKE_PUT=<dir> なら其処へ書くだけ）
//
//   入れる物（これだけ）：
//     差し替え五つ（kawari.json）：kensan.js（2015-b・2016・2017 を一本に）・nidaime-shigoto.ps1（2015-a と 2014 の紙の始めの一行）・
//       push-mine.ps1（2018）・job-sync.js（2019）・itsutsu/nokori.js（2014）。どれも「読んだ時の字（前）」か「入れた後の字（後）」の時だけ動く。
//     新しく置く物：okure.js（2015・nidaime-shigoto が呼ぶ）・atari.js（2016・kensan.js が横で呼ぶ）・rokutsu/jou.js（2014・家に別の jou.js が在るので
//       rokutsu の中）・rokutsu/kazoe-*.js（入れた後に数える読むだけの物・呼ぶ所は無い）。
//   決め：一つでも前でも後でもない字（字が違う）・置く所に違う字が在る、なら何も変えずに止まる（終わり 4）。前の字は rokutsu/mae/<名>.<前の頭 12 字> に
//     wx で控える。一つずつ写しに書いてから名を替える。途中で止まっても一つずつ前か後なので、打ち直せば続きから。
//     modosu は後の字の物だけを控えから戻す（後でも前でもない物が一つでも在れば何も戻さない）。置いた新しいファイルは残す（呼ぶ所が無くなるので動かない）。
//   消さない・錠を外さない・settings・hook・予定表・見張りには触らない。常駐は足さない（kazoe --matsu は一度数えて終わる子）。
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');

const SHIN = [   // 家の中の道・取った場の名・sha256（倉の字＝LF）
  ['okure.js', 'okure.js', '468742921ac6ac4ddd282d1e20948db264706fb928ffea4268a68443bce67bca'],               // w2015-okure/okure.js
  ['atari.js', 'atari.js', '7b2867e921b516bb542c343f8da3d841c181a54b803999d5e13c0d9f3e900649'],               // w2016-atari/atari.js
  ['rokutsu/jou.js', 'jou.js', '25cb9de913c39e0127109a65cecbb60f6524ce16e9c765838aadc43423f79c83'],           // w2014-jou/jou.js
  ['rokutsu/kazoe-okure.js', 'kazoe-okure.js', '6306576ea2c9488944e8f03e44e1ba637e11d30c2adac6203814dbe47044f836'],   // w2015-okure
  ['rokutsu/kazoe-ban.js', 'kazoe-ban.js', '9e1b6e1c56234e57e8c6d30be97b0471bbc02f4248e1bf27703cd36781402d5c'],       // w2017-shirushi
  ['rokutsu/kazoe-furui.js', 'kazoe-furui.js', '43bc894b62d3596749f44e35ae91083b0216894843161c286074742a32a1ec46'],   // w2019-furui
];

const a = process.argv.slice(2), cmd = a[0];
const opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
const ROOT = path.resolve(opt('--root') || path.join(os.homedir(), '.claude'));
const RK = path.join(ROOT, 'rokutsu'), MAE = path.join(RK, 'mae');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const shaF = f => { try { return sha(fs.readFileSync(f)); } catch (e) { return null; } };
const pad = n => String(n).padStart(2, '0');
const toki = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
const kakusu = s => String(s).split(os.homedir()).join('~').split(os.homedir().replace(/\\/g, '/')).join('~');
function kawariYomu(dir) { let f = path.join(dir || __dirname, 'kawari.json'); if (!fs.existsSync(f)) f = path.join(__dirname, 'kawari.json'); return JSON.parse(fs.readFileSync(f, 'utf8')).mato; }
function count(s, x) { let n = 0, i = 0; while ((i = s.indexOf(x, i)) >= 0) { n++; i += 1; } return n; }
function kaku(f, buf) {   // 写しに書いてから名を替える
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const t = f + '.w2022-' + process.pid + '.tmp';
  fs.writeFileSync(t, buf);
  try { fs.renameSync(t, f); } catch (e) { try { fs.unlinkSync(t); } catch (e2) { } throw e; }
}
let kaita = 0;
function ochiru() { kaita++; const n = +(process.env.W2022_OCHIRU || 0); if (n && kaita >= n) { console.log('（試し）' + kaita + ' 書いた所で落とす'); process.exit(9); } }

function miru(tmp) {
  const rows = [];
  for (const m of kawariYomu(tmp)) {
    const f = path.join(ROOT, m.michi), h = shaF(f);
    rows.push({ shu: 'kawari', michi: m.michi, kami: m.kami, jou: h === null ? 'nai' : h === m.mae ? 'mae' : h === m.ato ? 'ato' : 'chigau', ima: h, m });
  }
  for (const [michi, na, want] of SHIN) {
    const f = path.join(ROOT, michi), h = shaF(f);
    rows.push({ shu: 'oku', michi, na, want, jou: h === null ? 'nai' : h === want ? 'onaji' : 'chigau', ima: h });
  }
  return rows;
}
function hyou(rows) { return rows.map(r => r.shu + '\t' + r.michi + '\t' + r.jou + '\t' + (r.ima ? r.ima.slice(0, 12) : '-')).join('\n'); }

function ireru(tmp, commit) {
  const rows = miru(tmp);
  console.log(hyou(rows));
  const bad = rows.filter(r => r.jou === 'chigau' || (r.shu === 'kawari' && r.jou === 'nai'));
  if (bad.length) { console.log('止めた：字が違う ' + bad.map(r => r.michi + '（' + r.jou + '）').join('・') + '。何も変えていない'); return 4; }
  for (const r of rows) if (r.shu === 'oku' && r.jou === 'nai') { const b = fs.readFileSync(path.join(tmp, r.na)); if (sha(b) !== r.want) { console.log('止めた：取った ' + r.na + ' の sha256 が違う。何も変えていない'); return 5; } }
  // ここから書く（新しい物 → 差し替え）
  fs.mkdirSync(MAE, { recursive: true });
  for (const n of ['ireru.js', 'kawari.json']) { const f = path.join(tmp, n), d = path.join(RK, n); if (path.resolve(f) !== path.resolve(d) && shaF(f) !== shaF(d)) kaku(d, fs.readFileSync(f)); }   // 戻す・数える時に使う
  const ireta = path.join(RK, 'ireta.json');
  let mae = null; try { mae = JSON.parse(fs.readFileSync(ireta, 'utf8')); } catch (e) { }
  if (!mae) { mae = { kara: Date.now(), toki: toki(), commit: commit || '' }; kaku(ireta, JSON.stringify(mae) + '\n'); }
  let oita = 0, kae = 0, sude = 0;
  for (const r of rows.filter(x => x.shu === 'oku')) {
    if (r.jou === 'onaji') { sude++; continue; }
    kaku(path.join(ROOT, r.michi), fs.readFileSync(path.join(tmp, r.na))); oita++; console.log('置いた\t' + r.michi); ochiru();
  }
  for (const r of rows.filter(x => x.shu === 'kawari')) {
    if (r.jou === 'ato') { sude++; continue; }
    const f = path.join(ROOT, r.michi), buf = fs.readFileSync(f);
    if (sha(buf) !== r.m.mae) { console.log('止めた：' + r.michi + ' が読んだ後に替わった。ここから先は変えていない'); return 4; }
    const bk = path.join(MAE, path.basename(r.michi) + '.' + r.m.mae.slice(0, 12));
    if (shaF(bk) !== r.m.mae) { if (fs.existsSync(bk)) { console.log('止めた：控え ' + path.basename(bk) + ' の字が違う'); return 4; } fs.writeFileSync(bk, buf, { flag: 'wx' }); }
    let s = buf.toString('utf8');
    for (const e of r.m.kawari) { if (count(s, e.old) !== 1) { console.log('止めた：' + r.michi + ' の差し替えが一つに当たらない'); return 4; } s = s.replace(e.old, () => e.new); }
    const nb = Buffer.from(s, 'utf8');
    if (sha(nb) !== r.m.ato) { console.log('止めた：' + r.michi + ' の後の字が表と違う'); return 4; }
    if (sha(fs.readFileSync(f)) !== r.m.mae) { console.log('止めた：' + r.michi + ' が書く前に替わった'); return 4; }
    kaku(f, nb); kae++; console.log('差し替えた\t' + r.michi + '\t（紙 ' + r.m.kami + '）\t控え rokutsu/mae/' + path.basename(bk)); ochiru();
  }
  const ato = miru(tmp);
  const zen = ato.every(r => r.jou === 'ato' || r.jou === 'onaji');
  console.log((zen ? '入った' : '入っていない物が在る') + '：置いた ' + oita + '・差し替えた ' + kae + '・もう入っていた ' + sude + '・消した物 0' + (oita + kae === 0 && zen ? '（もう入っている）' : ''));
  return zen ? 0 : 1;
}

function modosu() {
  const rows = miru(RK).filter(r => r.shu === 'kawari');
  console.log(hyou(rows));
  const bad = rows.filter(r => r.jou !== 'mae' && r.jou !== 'ato');
  if (bad.length) { console.log('止めた：前でも後でもない ' + bad.map(r => r.michi).join('・') + '。何も戻していない'); return 4; }
  for (const r of rows.filter(x => x.jou === 'ato')) { const bk = path.join(MAE, path.basename(r.michi) + '.' + r.m.mae.slice(0, 12)); if (shaF(bk) !== r.m.mae) { console.log('止めた：控え ' + path.basename(bk) + ' が無いか字が違う。何も戻していない'); return 4; } }
  let n = 0;
  for (const r of rows.filter(x => x.jou === 'ato')) {
    const f = path.join(ROOT, r.michi);
    if (shaF(f) !== r.m.ato) { console.log('止めた：' + r.michi + ' が戻す前に替わった'); return 4; }
    kaku(f, fs.readFileSync(path.join(MAE, path.basename(r.michi) + '.' + r.m.mae.slice(0, 12)))); n++; console.log('戻した\t' + r.michi); ochiru();
  }
  console.log('戻った：戻した ' + n + '・もう前の字 ' + (rows.length - n) + '・置いた新しいファイルは残した（呼ぶ所が無いので動かない）・消した物 0');
  return 0;
}

// ---------------- 30 分目の数え（読むだけ・一度） ----------------
function lines(f) { try { return fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean); } catch (e) { return []; } }
function jl(f) { return lines(f).map(s => { try { return JSON.parse(s); } catch (e) { return { kowareta: 1 }; } }); }
function rowMs(r) { const t = Date.parse((r.hi || '') + 'T' + (r.toki || '')); return isNaN(t) ? 0 : t; }
function kazoe(kara, handan) {
  const L = [], ima = Date.now();
  const logT = s => { const m = s.match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d) /); return m ? Date.parse(m[1] + 'T' + m[2]) : 0; };
  const log = lines(path.join(ROOT, 'nidaime-shigoto.log')).filter(s => logT(s) >= kara);
  const kj = jl(path.join(ROOT, 'iki', 'kensan.jsonl')).filter(r => rowMs(r) >= kara);
  const kekkaOf = na => { const r = kj.filter(x => x.na && na && (x.na.startsWith(na) || na.startsWith(x.na.replace(/\.md$/, '')))); return r.length ? r[r.length - 1].kekka : null; };
  // 2014：紙の始めの古い錠の一行（空振り＝言った錠が今は無い＝持ち主が閉じたかもしれない・上の端）
  const jou = log.filter(s => / w2014 jou /.test(s) && /古い錠/.test(s));
  const dirOf = {}; for (const s of log) { const m = s.match(/ w1905: (\S+) works in (.+?) on /); if (m) dirOf[m[1]] = m[2]; }
  let jouKara = 0, jouMinai = 0;
  for (const s of jou) {
    const m = s.match(/ w2014 jou (\S+): 古い錠 \d+ 件（外していない）：(.*)$/), d = m && dirOf[m[1]];
    if (!d || !fs.existsSync(d)) { jouMinai++; continue; }
    const r = cp.spawnSync(process.execPath, [path.join(RK, 'jou.js'), '--hajime', d, '--json'], { encoding: 'utf8', windowsHide: true, timeout: 30000 });
    let now = []; try { now = JSON.parse(r.stdout).res.items; } catch (e) { jouMinai++; continue; }
    const iwareta = m[2].split('・').map(x => x.replace(/^共通 /, '').split(' ').slice(0, 2).join(' '));
    if (iwareta.some(k => !now.some(x => x.name + ' ' + x.at === k))) jouKara++;   // 言った錠のどれかが今は無い（閉じた）
  }
  const nok = lines(path.join(ROOT, 'itsutsu', 'kiroku.tsv')).filter(s => s.split('\t')[1] === 'nokori' && Date.parse(s.split('\t')[0]) >= kara && s.split('\t')[2] !== 'mita');
  // 2015：遅れの一行（空振り＝知らせた紙の確かめが「合う」だった）
  const ok = jl(path.join(ROOT, 'iki', 'okure.jsonl')).filter(r => rowMs(r) >= kara);
  const okS = ok.filter(r => r.shirase === 1), okKara = okS.filter(r => kekkaOf(r.na) === '合う').length;
  // 2016：日ごとの表に足した行（空振り＝今数え直すと同じでない行）
  const at = lines(path.join(ROOT, 'iki', 'atari-hi.tsv')).filter(s => /^\d{4}-\d\d-\d\d\t/.test(s));   // 見出しの行は数えない
  // 2017：前の版で確かめた（空振り＝訳が付いたが結果は「合う」）
  const mae = kj.filter(r => r.mae && r.mae.length), maeKara = mae.filter(r => r.kekka === '合う').length, ban = kj.filter(r => r.head !== undefined).length;
  // 2018：押す前の読み（返りの out.txt で数える・空振り＝ぶつかると言ったが終わりまで行った）
  let osS = 0, osKara = 0, osNashi = 0; const jobs = path.join(ROOT, 'nidaime-jobs');
  try { for (const d of fs.readdirSync(jobs)) { const f = path.join(jobs, d, 'out.txt'); let st; try { st = fs.statSync(f); } catch (e) { continue; } if (st.mtimeMs < kara) continue; const t = fs.readFileSync(f, 'utf8'); if (/押す前の読み（紙 2018）：origin\/main とぶつかるファイル/.test(t)) { osS++; if (/MARK: OWARI\s*$/.test(t)) osKara++; } else if (/押す前の読み（紙 2018）：origin\/main とのぶつかり無し/.test(t)) osNashi++; } } catch (e) { }
  // 2019：古い版の書き込みを断った（空振り＝読み直して同じ引数で通った＝断りすぎの見込み・上の端）
  const fk = jl(path.join(ROOT, 'furui-kaki.jsonl')).filter(r => Date.parse(String(r.t || '').replace(' ', 'T')) >= kara || (r.t && new Date(r.t).getTime() >= kara));
  const kot = fk.filter(r => r.kekka === '断った'), too = fk.filter(r => r.kekka === '通した');
  let sugi = 0; for (const r of kot) { const k = JSON.stringify(r.args); if (too.some(x => JSON.stringify(x.args) === k)) sugi++; }
  const kowa = [kj, ok, fk].reduce((s, x) => s + x.filter(r => r.kowareta).length, 0);
  L.push('# w2022 六つの 30 分目の数え');
  L.push('');
  L.push('- 入れた刻：' + toki(new Date(kara)) + '・数えた刻：' + toki(new Date(ima)) + '（' + Math.round((ima - kara) / 60000) + ' 分目）');
  L.push('- 読んだ物：nidaime-shigoto.log の ' + log.length + ' 行・iki/kensan.jsonl の ' + kj.length + ' 行・iki/okure.jsonl の ' + ok.length + ' 行・iki/atari-hi.tsv の ' + at.length + ' 行・furui-kaki.jsonl の ' + fk.length + ' 行・壊れた行 ' + kowa);
  L.push('');
  L.push('| 紙 | 知らせ | 空振り | 空振りの見方 | ほか |');
  L.push('|---|---|---|---|---|');
  L.push('| 2014 古い錠 | ' + jou.length + ' | ' + jouKara + ' | 言った錠のどれかが今は無い（持ち主が閉じたかもしれない・上の端）・見直せなかった ' + jouMinai + ' | itsutsu の残りの知らせ ' + nok.length + '（数え方は itsutsu の 30 分目） |');
  L.push('| 2015 遅れ | ' + okS.length + ' | ' + okKara + ' | 知らせた紙の確かめが「合う」だった | 遅れを見た回 ' + ok.length + ' |');
  L.push('| 2016 当たり | ' + at.length + '（表の行） | — | 知らせは出さない（日ごとの表に足すだけ・締まった日にだけ増える・今日の行は明日） | kensan の記録 ' + kj.length + ' |');
  L.push('| 2017 版の印 | ' + mae.length + ' | ' + maeKara + ' | 前の版と言ったが結果は「合う」 | 版を書いた行 ' + ban + ' |');
  L.push('| 2018 押す前の読み | ' + osS + ' | ' + osKara + ' | ぶつかると言ったが終わりまで行った（返りの out.txt で数える） | ぶつかり無しと書いた返り ' + osNashi + ' |');
  L.push('| 2019 古い版の断り | ' + kot.length + ' | ' + sugi + ' | 読み直して同じ引数で通った（断りすぎの見込み・上の端） | --ban で通した ' + too.length + ' |');
  L.push('');
  L.push('数えるだけで、人も紙も止めていない。');
  return L.join('\n') + '\n';
}

function put(file, dest, msg) {
  const text = fs.readFileSync(file);
  const fake = process.env.W2022_FAKE_PUT;
  if (fake) { const p = path.join(fake, dest); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); return { ok: true, fake: true }; }
  const repo = 'kfsr148-art/koushu-state', br = 'nidaime';
  const g = x => cp.spawnSync('gh', x, { encoding: 'utf8', windowsHide: true, timeout: 30000 });
  const s = g(['api', 'repos/' + repo + '/contents/' + dest + '?ref=' + br, '--jq', '.sha']);
  const body = { message: msg || ('w2022 ' + dest), branch: br, content: text.toString('base64') };
  if (s.status === 0 && s.stdout.trim()) body.sha = s.stdout.trim();
  fs.mkdirSync(RK, { recursive: true });
  const tmp = path.join(RK, 'put-' + process.pid + '.json'); fs.writeFileSync(tmp, JSON.stringify(body));
  let r; try { r = g(['api', '-X', 'PUT', 'repos/' + repo + '/contents/' + dest, '--input', tmp]); } finally { try { fs.unlinkSync(tmp); } catch (e) { } }
  return { ok: r.status === 0, err: r.status === 0 ? '' : kakusu(String(r.stderr || '').slice(0, 200)) };
}

function main() {
  if (cmd === 'miru') { const r = miru(opt('--tmp') || RK); console.log(hyou(r)); return 0; }
  if (cmd === 'ireru') { const t = opt('--tmp'); if (!t) { console.log('--tmp が要る'); return 2; } return ireru(path.resolve(t), opt('--commit')); }
  if (cmd === 'modosu') return modosu();
  if (cmd === 'put') { const r = put(a[1], a[2], a[3]); console.log(r.ok ? (r.fake ? '上げた（偽の送り手）' : '上げた') : '上げられない：' + r.err); return r.ok ? 0 : 1; }
  if (cmd === 'kazoe') {
    let kara = +(opt('--kara') || 0); if (!kara) { try { kara = JSON.parse(fs.readFileSync(path.join(RK, 'ireta.json'), 'utf8')).kara; } catch (e) { kara = Date.now() - 1800000; } }
    const matsu = +(opt('--matsu') || 0);
    const owari = () => {
      const md = kazoe(kara, opt('--handan'));
      fs.mkdirSync(RK, { recursive: true });
      const f = path.join(RK, '30fun.md'); fs.writeFileSync(f, md);
      const st = toki(new Date(kara)).replace(/[-: ]/g, '').slice(0, 12);
      if (a.includes('--put')) { const r = put(f, 'kekka/w2022-kazoe30-' + st + '.md', 'w2022 kazoe30'); console.log('kekka/w2022-kazoe30-' + st + '.md：' + (r.ok ? '上げた' : '上げられない ' + r.err)); }
      console.log(md);
    };
    if (matsu > 0) { const t = kara + matsu * 60000 - Date.now(); setTimeout(owari, Math.max(0, t)); return null; }
    owari(); return 0;
  }
  console.log('使い方：node ireru.js miru|ireru|modosu|kazoe|put --root <家>'); return 2;
}
const rc = main();
if (rc !== null) process.exitCode = rc;
