// w709-gate-test.js -- 枠 709：受付の合図（lib/ack-signal.js）を四つの知らせ方で試す。
//   受け口は起こさない。偽の送り手（fetch の代わり）と偽の時計で回し、本物の ntfy へは送らない。題は偽の値。
//   マスコットの道は w703 と同じく Live の目録（m3u8）に積まれた切れの名を集めて当てる。
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const KIT = path.join(__dirname, '..', 'phone-gate-kit');
const mascot = require(path.join(KIT, 'lib', 'mascot.js'));
const ackLib = require(path.join(KIT, 'lib', 'ack-signal.js'));

let fail = 0, pass = 0;
function check(name, ok, detail) { if (ok) pass++; else fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '\n  ' + detail : '')); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w709-'));
const topicFile = path.join(tmp, 'notify-topic.txt');
const FAKE_TOPIC = 'fake-topic-for-test-only';
fs.writeFileSync(topicFile, FAKE_TOPIC + '\n');

// 目録を集める（w703 に倣う）
const fold = a => { const o = []; for (const n of a) { const l = o[o.length - 1]; if (l && l[0] === n) l[1]++; else o.push([n, 1]); } return o.map(([n, c]) => c > 1 ? n + '×' + c : n).join(' '); };
async function runMode(mode, opts) {
  opts = opts || {};
  let t = 0; const live = new mascot.Live({ now: () => t });
  const calls = [];
  const fakeFetch = (u, init) => { calls.push({ u, body: JSON.parse(init.body) }); return opts.hang ? new Promise(() => { }) : Promise.resolve({ ok: true, status: 200 }); };
  const ack = ackLib.makeAck({ live, topicFile: opts.topicFile || topicFile, base: 'http://fake-ntfy.invalid', fetch: fakeFetch, now: () => t, log: () => { } });
  const seen = new Map(), results = [];
  const look = () => { const pl = live.playlist(t); for (const m of pl.matchAll(/^([a-z0-9-]+\.ts)\?n=(\d+)$/gm)) seen.set(Number(m[2]), m[1]); };
  const steps = opts.steps || [[10000, () => { const s = Date.now(); results.push(ack(mode)); results.ms = Date.now() - s; }], [13000, () => live.setState('seme')]];
  let si = 0;
  for (t = 0; t <= (opts.until || 40000); t += 500) { while (si < steps.length && steps[si][0] <= t) { steps[si][1](); si++; } look(); }
  await new Promise(r => setImmediate(r));   // 送りは待たずに投げる形なので、一拍おいてから数える
  return { results, calls, segs: fold([...seen.keys()].sort((a, b) => a - b).map(k => seen.get(k))) };
}
const WINDOW_SEGS = 'junbi.ts×16 shut-from-junbi.ts×3 open-seme.ts seme-0.ts seme-1.ts seme-2.ts seme-0.ts seme-1.ts seme-2.ts seme-0.ts seme-1.ts seme-2.ts rest-from-seme.ts junbi.ts×16';
const PLAIN_SEGS = 'junbi.ts×19 shut-from-junbi.ts open-seme.ts seme-0.ts seme-1.ts seme-2.ts seme-0.ts seme-1.ts seme-2.ts seme-0.ts seme-1.ts seme-2.ts rest-from-seme.ts junbi.ts×15';

(async () => {
  // 一〜四：四つの知らせ方それぞれで合図が出る
  for (const [mode, want] of [['both', 'window'], ['mascot', 'window'], ['voice', 'push'], ['none', 'push']]) {
    const r = await runMode(mode);
    const got = r.results[0];
    let ok = got === want, d = '合図：' + got;
    if (want === 'window') { ok = ok && r.calls.length === 0 && r.segs === WINDOW_SEGS; d += '／送り ' + r.calls.length + ' 通／目録：' + r.segs; }
    else {
      const c = r.calls[0] || {}, b = c.body || {};
      ok = ok && r.calls.length === 1 && c.u === 'http://fake-ntfy.invalid/' && b.topic === FAKE_TOPIC && b.title === ackLib.TITLE && !/https?:/.test(JSON.stringify(b).replace(c.u, ''));
      // 小窓の無い知らせ方では絵を先に閉めない（今までの道のまま）
      ok = ok && r.segs === PLAIN_SEGS;
      d += '／送り ' + r.calls.length + ' 通・題は偽の値と一致 ' + (b.topic === FAKE_TOPIC) + '・見出し「' + b.title + '」／目録：' + r.segs;
    }
    check('知らせ方 ' + mode + ' で合図が出る（' + want + '）', ok, d);
  }

  // 五：マスコットの道が止まらない（both で begin の後も切れが積まれ続け、判定の答えの子が出て準備中へ戻る）
  { const r = await runMode('both'); check('マスコットの道が止まらない（both）', /open-seme\.ts/.test(r.segs) && /rest-from-seme\.ts junbi\.ts×16$/.test(r.segs), r.segs); }

  // 六：送り手が返らなくても ack は待たない（判定を遅らせない）
  { const r = await runMode('voice', { hang: true }); check('送りが返らなくても待たない', r.results[0] === 'push' && r.results.ms < 50, '戻るまで ' + r.results.ms + 'ms'); }

  // 七：題の無い受け口では送らない（合図が出ない＝知らせの題が無い）
  { const r = await runMode('voice', { topicFile: path.join(tmp, 'none.txt') }); check('題が無ければ送らない', r.results[0] === 'no-topic' && r.calls.length === 0, '合図：' + r.results[0]); }

  // 八：続けて叩いた時（3 秒以内）は一通にまとめる・間を空ければまた出る
  { const res = []; const r = await runMode('none', { steps: [[10000, () => 0]] }); void r;
    let t = 0; const live = new mascot.Live({ now: () => t }); const calls = [];
    const ack = ackLib.makeAck({ live, topicFile, base: 'http://fake-ntfy.invalid', fetch: (u, i) => { calls.push(i); return Promise.resolve({ ok: true }); }, now: () => t, log: () => { } });
    t = 10000; res.push(ack('none')); t = 11000; res.push(ack('none')); t = 14000; res.push(ack('voice')); await new Promise(r => setImmediate(r));
    check('続けて叩けば一通・間を空ければまた', res.join(',') === 'push,skip-gap,push' && calls.length === 2, res.join(',') + '／' + calls.length + ' 通'); }

  // 九：知らない知らせ方では何もしない
  { const r = await runMode('xyz'); check('知らない知らせ方では何もしない', r.results[0] === '' && r.calls.length === 0 && r.segs === PLAIN_SEGS, '合図：「' + r.results[0] + '」'); }

  // 十：受け口が ack を合言葉の後・体を読む前に呼んでいる（字面）
  { const src = fs.readFileSync(path.join(KIT, 'phone-gate.js'), 'utf8');
    const iKey = src.indexOf("合言葉の無い／違う頼みを断った"), iAck = src.indexOf('ackSignal(mascotRoute.mode());'), iBody = src.indexOf("q.on('data', d => { n += d.length; if (n > MAX)");
    check('受け口の字面：合言葉の後・体を読む前に合図', iKey > 0 && iAck > iKey && iBody > iAck && !/if \(md === 'both' \|\| md === 'mascot'\) mascotLive\.begin\(\)/.test(src), 'key ' + iKey + ' < ack ' + iAck + ' < body ' + iBody); }

  await new Promise(r => setTimeout(r, 20));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(fail ? 'FAIL ' + fail + ' 件（PASS ' + pass + '）' : '全て PASS（' + pass + ' 件）');
  process.exit(fail ? 1 : 0);
})();
