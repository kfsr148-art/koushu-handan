// 枠 1318 分け 2：雲の試しだけで使う kakari.js の作り値（本物の ~/.claude/kakari.js は公開の倉に載せない）。
//   push-mine.ps1 が $PSScriptRoot の kakari.js として呼ぶ所（oseru・Set-PushedSumi の require）と、窓の手の sumi だけを持つ。
//   列は KAKARI_STORE の下の narabi/narabi.json（写しの列）だけ。本物の列（koushu-state）には触らない。
//   使い方（台 kumo1318.js が環境の変数 W1318_KAKARI でこの道を受け、写しの tool/kakari.js に置く）：
//     node kakari.js oseru <repo>                 … いつも 0（印は外れない作り値）
//     node kakari.js sumi <枠> --kami <紙>        … 窓の手。紙の commit が origin/main に無ければ 4 で断る（錠アの作り値）
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');

const nowS = () => Math.floor(Date.now() / 1000);
const nowMs = () => Date.now();
const nap = ms => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (e) { } };

function dirStore(root) {
  const p = n => path.join(root, n);
  const lockD = p('.lock');
  const lock = () => { for (let k = 0; k < 400; k++) { try { fs.mkdirSync(lockD); return; } catch (e) { nap(25); } } throw new Error('列の錠が取れない'); };
  const unlock = () => { try { fs.rmdirSync(lockD); } catch (e) { } };
  return {
    get(n) { try { return { text: fs.readFileSync(p(n), 'utf8') }; } catch (e) { return null; } },
    put(n, text) { fs.mkdirSync(path.dirname(p(n)), { recursive: true }); const t = p(n) + '.' + process.pid + '.tmp'; fs.writeFileSync(t, text); fs.renameSync(t, p(n)); },
    edit(n, f) { lock(); try { const g = this.get(n); const d = g ? JSON.parse(g.text) : { items: [] }; const r = f(d); this.put(n, JSON.stringify(d)); return r; } finally { unlock(); } }
  };
}
function ghStore() { throw new Error('作り値：本物の列（gh）は使わない。KAKARI_STORE を渡す'); }
const wakuOfKami = n => { const m = /^w([0-9]{4})-/.exec(String(n || '')); return m ? m[1] : ''; };

const git = (repo, args) => cp.spawnSync('git', ['-C', repo].concat(args), { encoding: 'utf8', timeout: 20000, windowsHide: true });
function jouA(w, o) {
  // 錠アの作り値：送った commit が全部 origin/main に在れば通す
  const repo = (o && o.repo) || process.env.KAKARI_REPO;
  for (const c of (o && o.commits) || []) {
    const r = git(repo, ['merge-base', '--is-ancestor', c, 'refs/remotes/origin/main']);
    if (r.status !== 0) return { dame: true, why: 'origin/main に無い ' + String(c).slice(0, 7) };
  }
  return { dame: false };
}
function sumi(st, who, w, k) {
  return st.edit('narabi/narabi.json', d => {
    const x = (d.items || []).find(y => y.waku === String(w));
    if (!x || x.sumi) return { dame: true, why: '列に無いか済んだ枠' };
    if (!(x.hashiru || []).some(h => h.by === who && h.kami === k)) return { dame: true, why: '自分の取りかけではない' };
    x.kamiSumi = x.kamiSumi || [];
    if (!x.kamiSumi.includes(k)) x.kamiSumi.push(k);
    if ((x.kami || []).every(n => x.kamiSumi.includes(n))) { x.sumi = { by: who, at: nowS() }; x.sumiMs = nowMs(); x.sumiTe = process.env.W1318_SUMI_TE || 'push-mine'; }
    return { ok: true, sumi: !!x.sumi };
  });
}

module.exports = { dirStore, ghStore, wakuOfKami, jouA, sumi };

if (require.main === module) {
  const [cmd, a1] = process.argv.slice(2);
  if (cmd === 'oseru') process.exit(0);
  if (cmd === 'sumi') {
    const i = process.argv.indexOf('--kami'), k = i > 0 ? process.argv[i + 1] : '';
    const repo = process.env.KAKARI_REPO;
    const lg = git(repo, ['log', '--format=%H%x09%s', 'refs/remotes/origin/main']);
    const row = (lg.stdout || '').split(/\r?\n/).find(l => l.indexOf(k.replace(/\.md$/, '')) >= 0);
    if (!row) { console.log('錠ア（作り値）：紙 ' + k + ' の commit が origin/main に無い'); process.exit(4); }
    process.env.W1318_SUMI_TE = 'mado';
    const r = sumi(dirStore(process.env.KAKARI_STORE), process.env.KAKARI_ME || 'ichidai', a1, k);
    console.log(JSON.stringify(r));
    process.exit(r.dame ? 4 : 0);
  }
  console.error('oseru|sumi');
  process.exit(2);
}
