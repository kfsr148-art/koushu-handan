#!/usr/bin/env node
'use strict';
// w2022-matome/tameshi/tameshi.js — 紙 2022 の 7：写しの家で ireru33.ps1 を 入る・二度・戻る・途中で止まる・字が違う・SHA256 違い・戻す前に替わった・30 分目の数え で回す。
//   node tameshi.js tsukuru <札>        … %TEMP%\w2022-ie-<札>（写しの家：本物の五つの今の字を写す）と %TEMP%\w2022-src-<札>（倉の字＝LF の八つ）
//   node tameshi.js <手> <札>            … 手：hairu nido modosu tochuu jichigau shachigau kawatta kazoe
//   本物の ~/.claude は読むだけ（写すだけ）。上げる物は偽の送り手（W2022_FAKE_PUT）へ。結果は一行ずつ kekka-<札>.tsv に足す。
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const HERE = __dirname, MATOME = path.dirname(HERE), REPO = path.dirname(MATOME);
const REAL = path.join(os.homedir(), '.claude');
const GO = [['kensan.js', 'kensan.js'], ['nidaime-shigoto.ps1', 'nidaime-shigoto.ps1'], ['push-mine.ps1', 'push-mine.ps1'], ['job-sync.js', 'job-sync.js'], ['nokori.js', 'itsutsu/nokori.js']];
const SRC = ['w2022-matome/ireru.js', 'w2022-matome/kawari.json', 'w2015-okure/okure.js', 'w2016-atari/atari.js', 'w2014-jou/jou.js', 'w2015-okure/kazoe-okure.js', 'w2017-shirushi/kazoe-ban.js', 'w2019-furui/kazoe-furui.js'];
const [te, fuda] = process.argv.slice(2);
if (!te || !fuda) { console.log('使い方：node tameshi.js tsukuru|hairu|nido|modosu|tochuu|jichigau|shachigau|kawatta|kazoe <札>'); process.exit(2); }
const T = os.tmpdir(), IE = path.join(T, 'w2022-ie-' + fuda), SR = path.join(T, 'w2022-src-' + fuda), FAKE = path.join(T, 'w2022-put-' + fuda);
const KX = path.join(HERE, 'kekka-' + fuda + '.tsv');
const sha = f => { try { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch (e) { return null; } };
const kawari = JSON.parse(fs.readFileSync(path.join(MATOME, 'kawari.json'), 'utf8')).mato;
function shiki(dir) {   // 家の全部のファイルの sha（rokutsu/ を除く・写しの名替えの残りも数える）
  const o = {};
  const walk = (d, r) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const rel = r ? r + '/' + e.name : e.name; if (rel === 'rokutsu') continue; if (e.isDirectory()) walk(path.join(d, e.name), rel); else o[rel] = sha(path.join(d, e.name)); } };
  walk(dir, ''); return o;
}
function jou(dir) { return kawari.map(m => { const h = sha(path.join(dir, m.michi)); return h === m.mae ? 'mae' : h === m.ato ? 'ato' : h === null ? 'nai' : 'chigau'; }); }
function ireru33(args, env, dir) {
  const t0 = Date.now();
  const r = cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(MATOME, 'ireru33.ps1')].concat(args), { encoding: 'utf8', windowsHide: true, timeout: 25000, env: Object.assign({}, process.env, { W2022_UTSUSHI: dir || IE, W2022_FAKE_PUT: FAKE }, env || {}) });
  // 画面の字は窓の文字の型で崩れるので、日本語は家に書いた結果の md（UTF-8）から読む
  let md = ''; try { const rk = path.join(dir || IE, 'rokutsu'); const ns = fs.readdirSync(rk).filter(n => /^ireru-kekka-.*\.md$/.test(n)).sort(); if (ns.length) md = fs.readFileSync(path.join(rk, ns[ns.length - 1]), 'utf8'); } catch (e) { }
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') + '\n' + md, s: (Date.now() - t0) / 1000 };
}
function tsukuru(dir) {
  fs.mkdirSync(path.join(dir, 'itsutsu'), { recursive: true }); fs.mkdirSync(path.join(dir, 'iki'), { recursive: true });
  for (const [na, michi] of GO) fs.copyFileSync(path.join(REAL, michi), path.join(dir, michi));
}
function kaku(gou, sumi, naka) { const line = [new Date().toISOString(), te, gou ? '合格' : '不合格', naka].join('\t'); fs.appendFileSync(KX, line + '\n'); console.log(line); if (sumi) console.log(sumi); process.exitCode = gou ? 0 : 1; }
const realMae = () => GO.map(([na, michi]) => sha(path.join(REAL, michi))).join(',');
const real0 = realMae();
const realOk = () => realMae() === real0;
const SRCARG = ['-Src', SR];

if (te === 'tsukuru') {
  tsukuru(IE);
  for (const p of SRC) { const d = path.join(SR, p); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.writeFileSync(d, fs.readFileSync(path.join(REPO, p), 'utf8').replace(/\r/g, '')); }
  const j = jou(IE);
  kaku(j.every(x => x === 'mae'), '', '写しの家 ' + IE.replace(os.homedir(), '~') + '・五つ ' + j.join(','));
} else if (te === 'hairu') {
  const r = ireru33(SRCARG.concat(['-KazoeFun', '0']));
  const j = jou(IE), oku = ['okure.js', 'atari.js', 'rokutsu/jou.js'].every(f => fs.existsSync(path.join(IE, f)));
  const put = fs.existsSync(path.join(FAKE, 'kekka')) ? fs.readdirSync(path.join(FAKE, 'kekka')).filter(n => /^w2022-ireru33-/.test(n)).length : 0;
  const mae = fs.readdirSync(path.join(IE, 'rokutsu', 'mae')).length;
  kaku(r.code === 0 && j.every(x => x === 'ato') && oku && put >= 1 && mae === 5 && realOk(), r.out.split('\n').slice(-12).join('\n'), '終わり ' + r.code + '・五つ ' + j.join(',') + '・置いた物 ' + (oku ? '在る' : '無い') + '・控え ' + mae + '・上げた ' + put + '・本物 ' + (realOk() ? '変わらない' : '変わった') + '・' + r.s + ' 秒');
} else if (te === 'nido') {
  const s0 = JSON.stringify(shiki(IE)), r = ireru33(SRCARG.concat(['-KazoeFun', '0'])), s1 = JSON.stringify(shiki(IE));
  kaku(r.code === 0 && s0 === s1 && /もう入っている/.test(r.out) && realOk(), '', '終わり ' + r.code + '・家の字 ' + (s0 === s1 ? '同じ' : '変わった') + '・「もう入っている」' + (/もう入っている/.test(r.out) ? '在る' : '無い') + '・' + r.s + ' 秒');
} else if (te === 'modosu') {
  const r = ireru33(['-Modosu']), j = jou(IE);
  const same = GO.every(([na, michi]) => sha(path.join(IE, michi)) === sha(path.join(REAL, michi)));
  const r2 = ireru33(['-Modosu']);
  kaku(r.code === 0 && j.every(x => x === 'mae') && same && r2.code === 0 && realOk(), r.out.split('\n').slice(-8).join('\n'), '終わり ' + r.code + '・五つ ' + j.join(',') + '・本物の字と ' + (same ? '同じ' : '違う') + '・二度目の戻し 終わり ' + r2.code + '・' + r.s + ' 秒');
} else if (te === 'tochuu') {
  const d = IE + '-tochuu'; tsukuru(d);
  const r1 = ireru33(SRCARG.concat(['-KazoeFun', '0']), { W2022_OCHIRU: '7' }, d), j1 = jou(d);
  const r2 = ireru33(SRCARG.concat(['-KazoeFun', '0']), {}, d), j2 = jou(d);
  const tmpNokori = Object.keys(shiki(d)).filter(n => /\.w2022-\d+\.tmp$/.test(n)).length;
  kaku(r1.code !== 0 && j1.includes('mae') && j1.includes('ato') && r2.code === 0 && j2.every(x => x === 'ato') && tmpNokori === 0 && realOk(), '', '一回目 終わり ' + r1.code + '・五つ ' + j1.join(',') + '／打ち直し 終わり ' + r2.code + '・五つ ' + j2.join(',') + '・写しの残り ' + tmpNokori);
} else if (te === 'jichigau') {
  const d = IE + '-jichigau'; tsukuru(d);
  fs.appendFileSync(path.join(d, 'job-sync.js'), '// 誰かが足した一行\n');
  const s0 = JSON.stringify(shiki(d)), r = ireru33(SRCARG.concat(['-KazoeFun', '0']), {}, d), s1 = JSON.stringify(shiki(d));
  const mae = fs.existsSync(path.join(d, 'rokutsu', 'mae')) ? fs.readdirSync(path.join(d, 'rokutsu', 'mae')).length : 0;
  kaku(r.code === 4 && s0 === s1 && mae === 0 && realOk(), '', '終わり ' + r.code + '・家の字 ' + (s0 === s1 ? '同じ（何も変えていない）' : '変わった') + '・控え ' + mae + '・' + r.s + ' 秒');
} else if (te === 'shachigau') {
  const d = IE + '-shachigau', s2 = SR + '-shachigau'; tsukuru(d);
  for (const p of SRC) { const x = path.join(s2, p); fs.mkdirSync(path.dirname(x), { recursive: true }); fs.copyFileSync(path.join(SR, p), x); }
  fs.appendFileSync(path.join(s2, 'w2015-okure/okure.js'), '\n');
  const s0 = JSON.stringify(shiki(d)), r = ireru33(['-Src', s2, '-KazoeFun', '0'], {}, d), s1 = JSON.stringify(shiki(d));
  kaku(r.code === 5 && s0 === s1 && realOk(), '', '終わり ' + r.code + '・家の字 ' + (s0 === s1 ? '同じ（何も変えていない）' : '変わった') + '・' + r.s + ' 秒');
} else if (te === 'kawatta') {
  const d = IE + '-kawatta'; tsukuru(d);
  const r1 = ireru33(SRCARG.concat(['-KazoeFun', '0']), {}, d);
  fs.appendFileSync(path.join(d, 'push-mine.ps1'), '# 入れた後に誰かが足した一行\n');
  const s0 = JSON.stringify(shiki(d)), r = ireru33(['-Modosu'], {}, d), s1 = JSON.stringify(shiki(d));
  kaku(r1.code === 0 && r.code === 4 && s0 === s1 && realOk(), '', '入れた 終わり ' + r1.code + '・戻す 終わり ' + r.code + '・家の字 ' + (s0 === s1 ? '同じ（何も戻していない）' : '変わった'));
} else if (te === 'kazoe') {
  const d = IE + '-kazoe'; tsukuru(d);
  const r = ireru33(SRCARG.concat(['-KazoeFun', '0.1']), {}, d);
  const m = r.out.match(/started apart \(pid (\d+)\)/);
  kaku(r.code === 0 && !!m, '', '終わり ' + r.code + '・切り離した数え ' + (m ? 'pid ' + m[1] + '（6 秒後に ' + FAKE.replace(os.homedir(), '~') + '\\kekka\\w2022-kazoe30-*.md）' : '起きていない'));
} else { console.log('知らない手：' + te); process.exit(2); }
