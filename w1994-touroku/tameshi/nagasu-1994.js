#!/usr/bin/env node
// nagasu-1994.js — 紙 1994：見張りの写しの「前」（紙 1992 の block-wait.js・今の kan-no-shiri.js）と「後」（この紙の字）に、同じ hook の JSON を流して並べる試し。
//   命令は走らせない（見張りの台本に stdin で JSON を渡すだけ・jikkou の所だけ、害の無い printf・false・yes の管を bash で走らせて $? を見る）。
//   本物の ~/.claude/hooks-w1166 は読むだけ（一時の置き場へ写し、写しを走らせる）。block-wait.log・kabe なども一時の置き場に書かれる。
//   使い方：
//     node nagasu-1994.js kumi [組の名…]  … kumi-1994（既定）・41（w1985-kugiri/tameshi/kumi-41.json）・1992（同 kumi-1992.json）・1828（w1828/tsukurine.json）
//     node nagasu-1994.js jikkou          … 足す形と足さない形を bash で走らせ、足す前と後の $? を並べる
//     node nagasu-1994.js onaji [人数] [回] … 登録を足す組を、人数分の別の印で同時に流す。回ごとに足した字・控えの行が失われない・二重にならないかを見る
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const HERE = __dirname, TOP = path.join(HERE, '..'), REPO = path.join(TOP, '..');
const SRC = path.join(os.homedir(), '.claude', 'hooks-w1166');
const mode = process.argv[2] || 'kumi';
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'w1994-'));
const BA = {};
for (const k of ['mae', 'ato']) {
  const M = path.join(TMP, k); fs.mkdirSync(M);
  for (const n of fs.readdirSync(SRC)) if (/\.js$/.test(n)) fs.copyFileSync(path.join(SRC, n), path.join(M, n));
  fs.copyFileSync(path.join(REPO, 'w1985-kugiri', 'ato', 'kugiri.js'), path.join(M, 'kugiri.js'));   // 紙 1997：紙 1996 が main に置いた一番新しい区切り（前も後も同じ・mae/kugiri.js はその写し）
  for (const n of ['block-wait.js', 'kan-no-shiri.js']) fs.copyFileSync(path.join(TOP, k, n), path.join(M, n));
  BA[k] = M;
}
const HOME = path.join(TMP, 'home'); fs.mkdirSync(path.join(HOME, '.claude', 'skills'), { recursive: true });
function env() {
  const e = Object.assign({}, process.env, { W1806_KABE_DIR: path.join(TMP, 'kabe'), KNS_LOG: path.join(TMP, 'kns.log'), TM_HOME: HOME });
  delete e.MT_WIDE; return e;
}
function run1(M, script, payload) {
  return new Promise(res => {
    const ch = cp.spawn(process.execPath, [path.join(M, script)], { env: env(), windowsHide: true });
    let so = '', se = ''; ch.stdout.on('data', d => so += d); ch.stderr.on('data', d => se += d);
    const tm = setTimeout(() => { try { ch.kill(); } catch (e) { } }, 9000);
    ch.on('close', code => {
      clearTimeout(tm);
      let ui = null; const s = so.trim();
      if (code === 0 && s) { try { const h = JSON.parse(s).hookSpecificOutput; if (h && h.updatedInput) ui = h.updatedInput; } catch (e) { } }
      res({ tome: code === 2, ochita: code !== 0 && code !== 2, ui, ji: se.replace(/\s+/g, ' ').slice(0, 140) });
    });
    ch.stdin.on('error', () => { }); ch.stdin.end(JSON.stringify(payload));
  });
}
async function pool(items, n, f) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await f(items[k], k); } })); return out; }
const pay = (k, sid) => ({ session_id: sid || 'w1994-tameshi', tool_name: k.tool || 'Bash', tool_input: Object.assign({ command: k.command }, k.timeout ? { timeout: k.timeout } : {}) });
// 二つの組（block-wait と kan-no-shiri）を同時に起こし、合わせた答えを出す
async function hantei(side, k) {
  const p = pay(k);
  const [bw, kn] = await Promise.all([run1(BA[side], 'block-wait.js', p), run1(BA[side], 'kan-no-shiri.js', p)]);
  let kekka = (bw.tome || kn.tome) ? 'tomeru' : (bw.ui ? 'naosu' : 'toosu');
  const r = { side, bw: bw.tome ? 'tome' : (bw.ui ? 'naosu' : 'toosu'), kn: kn.tome ? 'tome' : 'toosu', kekka, ochita: bw.ochita || kn.ochita, cmd: bw.ui ? bw.ui.command : null, ji: bw.tome ? bw.ji : (kn.tome ? kn.ji : '') };
  // 食い違い：kan-no-shiri が通したのに、元の決め（kenmi）は当たり・block-wait は足していない＝見逃し。block-wait が pipefail を足したのに kan-no-shiri が止めた＝無駄な止め
  if (side === 'ato') {
    const K = require(path.join(BA.ato, 'kan-no-shiri.js'));
    const hit = K.kenmi(k.command, k.tool || 'Bash', false);
    if (hit && !kn.tome && !(bw.ui && /^set -o pipefail; /.test(bw.ui.command || '')) && !bw.tome) r.kuichigai = '見逃し（kan-no-shiri が通し block-wait が足さない）';
    if (kn.tome && bw.ui && /^set -o pipefail; /.test(bw.ui.command || '')) r.kuichigai = '足したのに kan-no-shiri が止めた';
    // 足した後の字を、残りの見張りに全部もう一度流す（足した後は字を変えずに通る筈）
    if (bw.ui && !kn.tome) {
      const p2 = { session_id: 'w1994-tameshi', tool_name: k.tool || 'Bash', tool_input: bw.ui };
      const [b2, k2] = await Promise.all([run1(BA.ato, 'block-wait.js', p2), run1(BA.ato, 'kan-no-shiri.js', p2)]);
      r.nidome = b2.tome || k2.tome ? 'tome：' + (b2.ji || k2.ji) : (b2.ui && b2.ui.command !== bw.ui.command ? 'まだ足す：' + b2.ui.command.slice(0, 80) : 'toosu');
    }
  }
  return r;
}
function yomiKumi(na) {
  if (na === 'kumi-1994') return JSON.parse(fs.readFileSync(path.join(HERE, 'kumi-1994.json'), 'utf8')).kumi;
  if (na === '41') return JSON.parse(fs.readFileSync(path.join(REPO, 'w1985-kugiri', 'tameshi', 'kumi-41.json'), 'utf8')).kumi;
  if (na === '1996') return JSON.parse(fs.readFileSync(path.join(REPO, 'w1985-kugiri', 'tameshi', 'kumi-1996.json'), 'utf8')).kumi;   // 紙 1997：紙 1996 の頭の代入の 6 組
  if (na === '1992') return JSON.parse(fs.readFileSync(path.join(REPO, 'w1985-kugiri', 'tameshi', 'kumi-1992.json'), 'utf8')).kumi;
  if (na === '1828') return JSON.parse(fs.readFileSync(path.join(REPO, 'w1828', 'tsukurine.json'), 'utf8')).cases.map(c => ({ id: c.id, tool: c.tool, command: c.cmd, expect: c.stop ? 'tomeru' : 'toosu' }));
  throw new Error('組の名が分からない：' + na);
}
async function kumi(names) {
  const out = [];
  for (const na of names) {
    const ks = yomiKumi(na).filter(k => k.command && !k.fuda && !k.tool_name_other);
    const rs = await pool(ks, 6, async k => ({ k, mae: await hantei('mae', k), ato: await hantei('ato', k) }));
    let au = 0, sugi = 0, nogashi = 0, kawari = 0, kui = 0, imi = 0, ni = 0, ochi = 0;
    const gyou = [];
    for (const { k, mae, ato } of rs) {
      const ex = k.expect;
      const exAto = (na === 'kumi-1994') ? ex : null;   // 41・1992・1828 は前と後の違いだけを見る（期待の字はその紙の物）
      if (mae.kekka !== ato.kekka || mae.bw !== ato.bw || mae.kn !== ato.kn) kawari++;
      if (ato.kuichigai) kui++;
      if (ato.ochita || mae.ochita) ochi++;
      if (ato.nidome && ato.nidome !== 'toosu') ni++;
      if (k.imi && ato.kekka === 'naosu') imi++;
      let hyou = '';
      if (exAto) {
        const okMust = ex !== 'naosu' || !k.must || (ato.cmd && ato.cmd.includes(k.must)) || (k.timeout && ato.kekka === 'naosu');
        if (ato.kekka === ex && okMust) { au++; hyou = '合う'; }
        else if (ex === 'tomeru') { nogashi++; hyou = '見逃し'; }
        else { sugi++; hyou = ato.kekka === 'tomeru' ? '止めすぎ' : '違う形'; }
      } else hyou = (mae.kekka === ato.kekka) ? '同じ' : '替わった';
      gyou.push('| ' + k.id + ' | ' + (ex || '') + ' | ' + mae.kekka + '（bw ' + mae.bw + '・kn ' + mae.kn + '） | ' + ato.kekka + '（bw ' + ato.bw + '・kn ' + ato.kn + '） | ' + hyou + (ato.kuichigai ? '・' + ato.kuichigai : '') + (ato.nidome ? '・二度目 ' + ato.nidome : '') + ' | ' + (ato.cmd ? '`' + ato.cmd.replace(/\n/g, '⏎').replace(/\|/g, '\\|').slice(0, 150) + '`' : '') + ' |');
    }
    out.push('## ' + na + '（' + ks.length + ' 組）\n');
    out.push((na === 'kumi-1994' ? '合う ' + au + '・止めすぎ ' + sugi + '・見逃し ' + nogashi + '・' : '') + '前と後で判じが替わった ' + kawari + '・二つの組の食い違い ' + kui + '・足した後の二度目に止まる／まだ足す ' + ni + '・足すと意味が変わる作り値を足した数 ' + imi + '・見張りが落ちた ' + ochi + '\n');
    out.push('| 組 | 期待 | 前 | 後 | 見 | 後の字（足した時） |\n|---|---|---|---|---|---|\n' + gyou.join('\n') + '\n');
    console.log(na + '：' + ks.length + ' 組・' + (na === 'kumi-1994' ? '合う ' + au + '・止めすぎ ' + sugi + '・見逃し ' + nogashi + '・' : '') + '替わった ' + kawari + '・食い違い ' + kui + '・二度目 ' + ni + '・意味が変わる足し ' + imi + '・落ちた ' + ochi);
  }
  const f = path.join(HERE, 'kekka-kumi-' + names.join('-') + '.md');
  fs.writeFileSync(f, '# 紙 1994 の組を前と後に流した結果（' + new Date().toISOString() + '）\n\n' + out.join('\n'));
  console.log('書いた：' + path.relative(REPO, f));
}
// 足す前と後で $? が何を持つかを bash で走らせて見る（害の無い物だけ）
function jikkou() {
  const K = require(path.join(BA.ato, 'kan-no-shiri.js'));
  const bash = fs.existsSync('C:/Program Files/Git/bin/bash.exe') ? 'C:/Program Files/Git/bin/bash.exe' : 'bash';
  const rei = [
    { id: 'J1', naosu: true, c: 'false | tail -1; echo $?', omoi: '量りたい false の 1 を持つ' },
    { id: 'J2', naosu: true, c: 'true | tail -1 >/dev/null; echo $?', omoi: '落ちない時は 0 のまま（紙 1997：頭の printf は見るだけの手で当たりにならないので true に替えた）' },
    { id: 'J3', naosu: true, c: 'false | head -n -1; echo $?', omoi: '読み切る head でも量りたい 1 を持つ' },
    { id: 'J4', naosu: false, c: 'printf "a\\n" | grep z | tail -1; echo $?', omoi: '足すと grep の当たり無し 1 に替わる（足さない）' },
    { id: 'J5', naosu: false, c: 'yes | head -1 >/dev/null; echo $?', omoi: '足すと 141 に替わる（足さない）' },
    { id: 'J6', naosu: false, c: 'seq 1 200000 | head -n 3 | tail -1 >/dev/null; echo $?', omoi: '足すと前の手の 141 に替わる（足さない）' },
    { id: 'J7', naosu: false, c: 'true | tail -1; echo $?; printf "a\\n" | grep -q z | cat; echo $?', omoi: '足すと別の管の番号も替わる（足さない）' }
  ];
  const gy = [];
  for (const r of rei) {
    const t = K.pipefailTasu(r.c, 'Bash');
    const go = s => { const o = cp.spawnSync(bash, ['-c', s], { encoding: 'utf8', timeout: 8000 }); return (o.stdout || '').trim().split(/\s+/).join(','); };
    const mae = go(r.c), ato = go('set -o pipefail; ' + r.c);
    const ok = r.naosu ? !!t.command : !t.command;
    gy.push('| ' + r.id + ' | `' + r.c.replace(/\|/g, '\\|') + '` | ' + mae + ' | ' + ato + ' | ' + (t.command ? '足す' : '足さない（' + t.naze + '）') + ' | ' + r.omoi + ' | ' + (ok ? '合う' : '違う') + ' |');
  }
  const s = '# 紙 1994：pipefail を足す前と後の $?（bash で走らせた）\n\n| 例 | 命令 | 前の $? | 足した後の $? | 見張り | 見込み | 見 |\n|---|---|---|---|---|---|---|\n' + gy.join('\n') + '\n';
  fs.writeFileSync(path.join(HERE, 'kekka-jikkou.md'), s); console.log(s);
}
async function onaji(nin, kai) {
  const K0 = yomiKumi('kumi-1994').find(k => k.id === 'T1');
  const gy = [];
  for (let r = 1; r <= kai; r++) {
    const logf = path.join(BA.ato, 'block-wait.log');
    const mae = fs.existsSync(logf) ? fs.readFileSync(logf, 'utf8').split('\n').filter(l => /足した（待ちの登録/.test(l)).length : 0;
    const ks = Array.from({ length: nin }, (_, i) => Object.assign({}, K0, { command: K0.command.replace(/w1994a/g, 'w1994r' + r + 'n' + (i + 1)) }));
    const rs = await Promise.all(ks.map((k, i) => run1(BA.ato, 'block-wait.js', pay(k, 'sid-r' + r + '-' + i))));
    const marks = rs.map(x => { const m = x.ui && /kumo-set\.ps1 -State waiting -Mark '([^']+)'/.exec(x.ui.command); return m ? m[1] : null; });
    const nibai = rs.filter(x => x.ui && (x.ui.command.match(/kumo-set\.ps1/g) || []).length !== 1).length;
    const jibun = marks.filter((m, i) => m === 'w1994r' + r + 'n' + (i + 1)).length;
    const logs = fs.readFileSync(logf, 'utf8').split('\n').filter(l => /足した（待ちの登録/.test(l));
    const atarashii = logs.slice(mae);
    const lm = atarashii.map(l => (/-Mark ([A-Za-z0-9._:-]+)/.exec(l) || [])[1]);
    const nakama = new Set(lm).size;
    gy.push('| ' + r + ' | ' + nin + ' | ' + rs.filter(x => x.ui).length + ' | ' + jibun + ' | ' + nibai + ' | ' + atarashii.length + ' | ' + nakama + ' |');
  }
  const s = '# 紙 1994：' + nin + ' 人同時 × ' + kai + ' 回（登録を足す組 T1 を、人ごとに別の印で）\n\n| 回 | 人 | 足して返した | 返した字の印が自分の物 | kumo-set が一つでない | 控え（block-wait.log）に増えた「足した」 | その中の別の印 |\n|---|---|---|---|---|---|---|\n' + gy.join('\n') + '\n';
  fs.writeFileSync(path.join(HERE, 'kekka-onaji.md'), s); console.log(s);
}
(async () => {
  if (mode === 'kumi') await kumi(process.argv.length > 3 ? process.argv.slice(3) : ['kumi-1994']);
  else if (mode === 'jikkou') jikkou();
  else if (mode === 'onaji') await onaji(Number(process.argv[3] || 12), Number(process.argv[4] || 2));
  else throw new Error('使い方：kumi|jikkou|onaji');
})().catch(e => { console.error(e); process.exit(1); });
