// 枠 918（2026-12-19・本人「直せよ。それと他に問題があったら直せよ」）：落ちた走りを一か所に控え、パネルの異変（panel-view.js）と様子の「③ 落ちた走り」（vaio-look.js）へ同じ物を出す。
//   元：手元の検査（local-run）は雲の一覧（gh run list）に載らないので、落ちても ③ は「落ちた走り無し」のまま、異変にも出す道が無かった（22:01 の枠 914）。
//   書き手：kumo-wait.ps1（落ちた＝add・成功＝ok）・kumo-set.ps1（走りの番号が拾えない＝add bango・拾えた＝ok bango）。雲の走りは ura.js が2分ごとに作る ura-cloud.json も読む（登録していない走りも出る）。
//   消え方：同じ種類（手元／同じ workflow）が後で成功した時・24時間たった時。
//   使い方：node ochita.js add <種類> <走りの番号> <題> <訳> ／ ok <種類> ／ list
const fs = require('fs'), path = require('path');
const KEEP = 86400;
const now0 = () => Number(process.env.OCHITA_NOW) || Math.floor(Date.now() / 1000);
const readJ = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return d; } };
const one = s => String(s || '').replace(/[\r\n\t]+/g, ' ').trim();
const hm = t => { const d = new Date((t + 9 * 3600) * 1000); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); };
const file = home => path.join(home, 'ochita.json');
function add(home, key, run, subj, why, now, extra) {   // 枠 972 の 2：extra＝{wf, sha, repo, since}（番号が拾えない行を見張りが後で引き直すための手がかり）。無ければ今まで通り
  const a = readJ(file(home), []).filter(x => now - x.at < KEEP && !(x.key === key && x.run === run));
  const r = { at: now, key: one(key), run: one(run), subj: one(subj).slice(0, 80), why: one(why).slice(0, 150) };
  Object.keys(extra || {}).forEach(k => { if (extra[k]) { r[k] = one(extra[k]).slice(0, 80); } });
  a.push(r);
  fs.writeFileSync(file(home), JSON.stringify(a.slice(-20)));
}
function ok(home, key, run) { const a = readJ(file(home), []), b = a.filter(x => !(x.key === key && (!run || x.run === one(run)))); if (b.length !== a.length) { fs.writeFileSync(file(home), JSON.stringify(b)); } }   // 枠 972：run（雲待ちの印）を渡すと、その印の分だけ消す
// 今も落ちたままの走り（古い順）。{at, kind: '手元'|'雲'|'番号', name, run, why}
function rows(home, now) {
  const BAD = ['failure', 'timed_out', 'startup_failure'], c = readJ(path.join(home, 'ura-cloud.json'), {}), list = (c.list || []).filter(r => r.status === 'completed'), o = [], ids = {};
  list.forEach(r => { ids[String(r.databaseId)] = 1; });
  const seen = {};
  list.slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).forEach(r => {   // workflow ごとに一番新しい走りだけを見る。取り消し・飛ばしは結果に数えない
    const w = r.workflowName || r.name; if (seen[w] || (BAD.indexOf(r.conclusion) < 0 && r.conclusion !== 'success')) { return; } seen[w] = 1;
    const at = Math.floor(Date.parse(r.updatedAt || r.createdAt) / 1000);
    if (BAD.indexOf(r.conclusion) >= 0 && now - at < KEEP) { const st = (c.fail || {})[r.databaseId]; o.push({ at, kind: '雲', name: one(w), run: String(r.databaseId), why: (st ? st + 'で落ちた' : '落ちた') + ((c.why || {})[r.databaseId] ? '：' + c.why[r.databaseId] : '') }); }
  });
  readJ(file(home), []).forEach(x => {
    if (!(now - x.at < KEEP) || (x.run && ids[x.run])) { return; }   // 雲の一覧に載っている走りは上で見た
    o.push({ at: x.at, kind: x.key === 'bango' ? '番号' : x.key === 'todoke' ? '届け' : x.key === 'heiretsu' ? '並べ' : /^local/.test(x.key) ? '手元' : '雲', name: x.subj, run: x.run, why: x.why });
  });
  return o.sort((a, b) => a.at - b.at);
}
const line = x => (x.kind === '番号' ? '雲待ちの番号が拾えない' : x.kind === '届け' ? '届いていない' : x.kind === '並べ' ? '同時に回していない' : x.kind + 'の走りが落ちた') + '：' + hm(x.at) + ' ' + x.name + (x.why ? '（' + x.why + '）' : '');
// 様子の ③ 用。手元の走りは、その走りの記録の終わりの20行も付ける
function text(home, now, noCloud) {   // noCloud＝雲の分は呼び手が gh から別に出す
  return rows(home, now).filter(x => !noCloud || x.kind !== '雲').map(x => {
    let t = ''; const m = /^local:(.+)$/.exec(x.run);
    if (m) { try { t = '\n' + fs.readFileSync(path.join(home, 'local-run-' + path.basename(m[1]) + '.log'), 'utf8').split(/\r?\n/).filter(Boolean).slice(-20).map(s => s.slice(0, 260)).join('\n'); } catch (e) { t = '\n（記録が読めなかった）'; } }
    return '【' + line(x) + (x.run ? '・番号 ' + x.run : '') + '】' + t;
  }).join('\n\n');
}
module.exports = { add, ok, rows, line, text };
if (require.main === module) {
  const a0 = process.argv.slice(2), home = process.env.OCHITA_HOME || __dirname, now = now0();
  // 枠 972 の 2：add の後ろに sha=… repo=… since=… wf=… を付けられる（名つきなので、PowerShell 5.1 が空の引数を落としても位置がずれない）
  const extra = {}, a = a0.filter((s, i) => { const m = i >= 3 && /^(wf|sha|repo|since)=(\S*)$/.exec(s); if (m) { extra[m[1]] = m[2]; } return !m; });
  if (a[0] === 'add' && a[1]) { add(home, a[1], a[2], a[3], a[4], now, extra); }
  else if (a[0] === 'list' && a[1] === '--json') { console.log(JSON.stringify(readJ(file(home), []).filter(x => now - x.at < KEEP && (!a[2] || x.key === a[2])))); }   // 枠 972 の 2：生きている行を JSON で（種類で絞れる）
  else if (a[0] === 'ok' && a[1]) { ok(home, a[1], a[2]); }
  else { console.log(text(home, now) || '落ちた走り無し'); }
}
