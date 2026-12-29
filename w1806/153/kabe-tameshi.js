// kabe-tameshi.js — 紙 1806（案 #153）：block-wait.js の写しに足した「同じ所で 3 回止められた」の字を確かめる。読むだけ・表で出す。
//   使い方：node kabe-tameshi.js            … 作り値で数え方を見る（写しを tmp に移して走らせる・数のファイルも tmp）
//           node kabe-tameshi.js --kiroku [YYYY-MM-DD]  … その日の会話の記録で、block-wait.js の本物の断りを会話ごとに順に並べ、この字が何回出たはずかを数える
//   kabeKey はこの置き場の block-wait.js と同じ決め（字を変えたら両方を直す）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2);
const TE = '同じ所で 3 回止められた。';
function kabeKey(s) {
  const t = String(s); if (t.indexOf('弾きました（') !== 0) return '';
  let depth = 0, out = '';
  for (let i = '弾きました'.length; i < t.length; i++) { const ch = t[i]; if (ch === '（') { depth++; if (depth === 1) continue; } else if (ch === '）') { depth--; if (depth === 0) break; } out += ch; }
  return out.split('：').slice(0, 2).join('：').replace(/[0-9]+/g, 'N').slice(0, 160);
}

function sakuri() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w1806-153-'));
  try {
    const mk = (src, name) => { const d = path.join(tmp, name); fs.mkdirSync(d); for (const f of ['block-wait.js', 'mae-timeout.js', 'heavy-local.js']) fs.copyFileSync(path.join(src, f), path.join(d, f)); return d; };
    const moto = mk(path.join(__dirname, '..', '..', 'w1801-mihari'), 'moto'), naoshi = mk(__dirname, 'naoshi');
    const kabe = path.join(tmp, 'kabe');
    const run = (d, sid, command) => { const r = cp.spawnSync(process.execPath, [path.join(d, 'block-wait.js')], { input: JSON.stringify({ session_id: sid, hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command } }), encoding: 'utf8', timeout: 10000, windowsHide: true, env: Object.assign({}, process.env, { W1806_KABE_DIR: kabe }) }); return { code: r.status, err: (r.stderr || '').trim() }; };
    const A = 'git push origin main', B = 'sleep 5', OK = 'ls';
    const steps = [
      ['会話 s1：A で止まる（1 回目）', 's1', A, false], ['会話 s1：A（2 回目）', 's1', A, false], ['会話 s1：A（3 回目）', 's1', A, true],
      ['会話 s1：通る一手（数に触らない）', 's1', OK, false], ['会話 s1：A（4 回目・続いている）', 's1', A, true],
      ['会話 s1：B（違う訳・1 から）', 's1', B, false], ['会話 s1：A（B の後なので 1 から）', 's1', A, false],
      ['会話 s2：A（別の会話は別の数）', 's2', A, false],
      ['会話 s3：数のファイルが壊れている時の A', 's3', A, false], ['会話 s3：壊れの後の A（2 回目）', 's3', A, false], ['会話 s3：A（3 回目）', 's3', A, true],
      ['session_id が無い一手の A', '', A, false]
    ];
    console.log('| 一手 | 期待（字を足す） | 写しの番号 | 元の番号 | 字を足したか | 合う |'); console.log('|---|---|---|---|---|---|');
    let ng = 0;
    for (const [name, sid, c, want] of steps) {
      if (sid === 's3' && /壊れている/.test(name)) { fs.mkdirSync(kabe, { recursive: true }); fs.writeFileSync(path.join(kabe, 's3.json'), '{こわれ'); }
      const a = run(naoshi, sid, c), b = run(moto, sid, c), got = a.err.indexOf(TE) >= 0;
      const ok = got === want && a.code === b.code && a.err.replace(/同じ所で 3 回止められた。[^\n]*$/, '') === b.err.replace(/同じ所で 3 回止められた。[^\n]*$/, '');
      if (!ok) ng++;
      console.log(`| ${name} | ${want ? '足す' : '足さない'} | ${a.code} | ${b.code} | ${got ? '足した' : '足さない'} | ${ok ? '合う' : '違う'} |`);
    }
    console.log(`\n${steps.length} 手のうち違った物 ${ng}（番号は元と同じか・字は足した所のほか元と同じかも見ている）`);
  } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { } }
}

function kiroku() {
  const day = argv.find(a => /^\d{4}-\d{2}-\d{2}$/.test(a)) || (() => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); })();
  const localDay = ts => { const d = new Date(ts), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const root = path.join(os.homedir(), '.claude', 'projects'), t0 = new Date(day + 'T00:00:00').getTime();
  const files = []; const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.jsonl$/.test(e.name) && fs.statSync(p).mtimeMs >= t0) files.push(p); } }; walk(root);
  const RE = /block-wait\.js\]:\s*(弾きました（[^\n]*)/;
  let dan = 0, kai = 0, deta = 0, kaiwaDeta = 0; const byKey = {};
  for (const f of files) {
    const st = {}; let deTa = 0;   // 会話（sessionId）ごとの数
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      if (line.indexOf('block-wait.js]') < 0) continue;
      let j; try { j = JSON.parse(line); } catch (e) { continue; }
      if (!j.timestamp || localDay(j.timestamp) !== day || !j.message || !Array.isArray(j.message.content)) continue;
      for (const c of j.message.content) {
        if (c.type !== 'tool_result') continue;
        const txt = typeof c.content === 'string' ? c.content : (Array.isArray(c.content) ? c.content.map(x => x.text || '').join('\n') : '');
        const m = RE.exec(txt); if (!m) continue;
        const key = kabeKey(m[1]); if (!key) continue;
        dan++;
        const sid = j.sessionId || f; const s = st[sid] || { key: '', n: 0 };
        st[sid] = s.key === key ? { key, n: s.n + 1 } : { key, n: 1 };
        if (st[sid].n >= 3) { deta++; deTa++; byKey[key] = (byKey[key] || 0) + 1; }
      }
    }
    kai += Object.keys(st).length; if (deTa) kaiwaDeta++;
  }
  console.log(`日付 ${day}・読んだ記録 ${files.length} 本・block-wait.js の断り ${dan} 回（断りのあった会話 ${kai}）`);
  console.log(`「同じ所で 3 回止められた」が出たはずの回数：${deta} 回（${kaiwaDeta} 会話）`);
  console.log('| 訳（括弧の中・数は N） | 出たはずの回数 |'); console.log('|---|---|');
  for (const [k, n] of Object.entries(byKey).sort((a, b) => b[1] - a[1])) console.log(`| ${k.replace(/\|/g, '｜')} | ${n} |`);
}

if (argv.includes('--kiroku')) kiroku(); else sakuri();
