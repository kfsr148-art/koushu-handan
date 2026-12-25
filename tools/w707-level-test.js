#!/usr/bin/env node
/* tools/w707-level-test.js — 枠 707：声の大きさの整え（tools/voice-m4a.js の levelFilter・toM4a・levelOne）の試し
   ＊ffmpeg は回さない。偽の ffmpeg（呼ばれた引数と渡された wav を控え、測りには作った loudnorm の JSON を返す）で、
     長さで道を分ける所（3 秒以上＝loudnorm の二度通し／3 秒未満＝繰り返して測り volume＋alimiter）と、
     整えない時（もう揃っている・測れない）に書かない事を確かめる。
   ＊使い方：node tools/w707-level-test.js   （終了 0＝全部 PASS・1＝FAIL あり） */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w707-level-'));
process.env.OUT_DIR = path.join(TMP, 'out');
const V = require(path.join(__dirname, 'voice-m4a.js'));
const RATE = V.RATE;
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) { pass++; console.log('PASS ' + msg); } else { fail++; console.log('FAIL ' + msg); } };

function json(i, tp) { return 'Input #0, wav ...\n[Parsed_loudnorm_0 @ 0x1]\n{\n\t"input_i" : "' + i + '",\n\t"input_tp" : "' + tp + '",\n\t"input_lra" : "1.20",\n\t"input_thresh" : "-37.80",\n\t"output_i" : "-16.0",\n\t"output_tp" : "-1.5",\n\t"output_lra" : "1.0",\n\t"output_thresh" : "-26.0",\n\t"normalization_type" : "dynamic",\n\t"target_offset" : "0.20"\n}\n'; }
function fake(i, tp, pcmForDecode) {   // 偽の ffmpeg
  const calls = [];
  const ff = (args, input) => {
    const af = args.includes('-af') ? args[args.indexOf('-af') + 1] : null;
    const wavSamples = input ? (input.length - 44) / 2 : 0;
    calls.push({ args, af, wavSamples });
    if (af && /print_format=json/.test(af)) { return { stdout: Buffer.alloc(0), stderr: json(i, tp) }; }
    if (args.includes('s16le')) { const b = Buffer.alloc(pcmForDecode.length * 2); for (let k = 0; k < pcmForDecode.length; k++) { b.writeInt16LE(pcmForDecode[k], k * 2); } return { stdout: b, stderr: '' }; }
    const out = args[args.length - 1]; fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, Buffer.alloc(100)); return { stdout: Buffer.alloc(0), stderr: '' };
  };
  return { ff, calls };
}
const pcmOf = sec => { const a = new Int16Array(Math.round(sec * RATE)); for (let k = 0; k < a.length; k++) { a[k] = Math.round(3000 * Math.sin(k / 7)); } return a; };
const enc = calls => calls.find(c => !(c.af && /print_format=json/.test(c.af)) && !c.args.includes('s16le'));
const meas = calls => calls.find(c => c.af && /print_format=json/.test(c.af));

(async () => {
  // 1 長い声（5 秒）→ loudnorm の二度通し
  { const { ff, calls } = fake(-27.6, -8.6); await V.toM4a(pcmOf(5), path.join(TMP, 'a.m4a'), ff);
    const m = meas(calls), e = enc(calls);
    ok(m.wavSamples === 5 * RATE, '5 秒：測りは繰り返さずそのまま（' + m.wavSamples + '）');
    ok(/^loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=-27.6:measured_TP=-8.6:measured_LRA=1.2:measured_thresh=-37.8:offset=0.2:linear=true$/.test(e.af), '5 秒：二度目は loudnorm（測った値・linear）' + ' ' + e.af);
    ok(e.wavSamples === 5 * RATE, '5 秒：焼くのは元の長さ'); }
  // 2 ちょうど 3 秒 → loudnorm／2.99 秒 → volume
  { const { ff, calls } = fake(-27, -9); await V.toM4a(pcmOf(3), path.join(TMP, 'b.m4a'), ff); ok(/^loudnorm=/.test(enc(calls).af), '3.00 秒：loudnorm の道'); }
  { const { ff, calls } = fake(-27, -9); await V.toM4a(pcmOf(2.99), path.join(TMP, 'c.m4a'), ff); ok(/^volume=11dB,aresample=96000,alimiter=limit=0.841:.*aresample=24000$/.test(enc(calls).af), '2.99 秒：volume＋alimiter の道 ' + enc(calls).af); }
  // 3 短い声（1 秒・0.2 秒）→ 繰り返して 6 秒以上で測り、volume＋alimiter。焼くのは元の長さ
  for (const sec of [1, 0.2]) {
    const { ff, calls } = fake(-27.6, -8.6); await V.toM4a(pcmOf(sec), path.join(TMP, 'd.m4a'), ff);
    const m = meas(calls), e = enc(calls);
    ok(m.wavSamples >= V.LOOP_SEC * RATE && m.wavSamples % Math.round(sec * RATE) === 0, sec + ' 秒：測りは繰り返して 6 秒以上（' + m.wavSamples + '）');
    ok(e.af === 'volume=11.6dB,aresample=96000,alimiter=limit=0.841:attack=1:release=50:level=false,aresample=24000', sec + ' 秒：volume＋alimiter ' + e.af);
    ok(e.wavSamples === Math.round(sec * RATE), sec + ' 秒：焼くのは元の長さ');
  }
  // 4 もう揃っている（-16.4・山 -2）→ 濾しを掛けない
  { const { ff, calls } = fake(-16.4, -2); await V.toM4a(pcmOf(5), path.join(TMP, 'e.m4a'), ff); ok(enc(calls).af === null && !enc(calls).args.includes('-af'), '-16.4 LUFS・-2 dBTP：濾しなし'); }
  // 5 大きさは揃っているが山が -1 を越える → 整える
  { const { ff, calls } = fake(-16.2, -0.5); await V.toM4a(pcmOf(5), path.join(TMP, 'f.m4a'), ff); ok(/^loudnorm=/.test(enc(calls).af), '-16.2 LUFS・-0.5 dBTP：山を下げに loudnorm'); }
  // 6 測れない（-inf）→ 濾しなし
  { const { ff, calls } = fake('-inf', '-inf'); await V.toM4a(pcmOf(0.1), path.join(TMP, 'g.m4a'), ff); ok(enc(calls).af === null, '-inf：濾しなし'); }
  // 7 焼きの引数（AAC・24kHz・mono・BITRATE）は今のまま
  { const a = V.encodeArgs('volume=1dB', 'x.m4a'); const at = k => a[a.indexOf(k) + 1];
    ok(at('-c:a') === 'aac' && at('-profile:a') === 'aac_low' && at('-ar') === '24000' && at('-ac') === '1' && at('-b:a') === (process.env.BITRATE || '24k') && a[a.length - 1] === 'x.m4a', '焼きの引数：aac_low・24000・mono・' + at('-b:a')); }
  // 8 levelOne：揃っている物は書かない／整える物は OUT/<根からの道> へ
  { const { ff, calls } = fake(-16.1, -3, pcmOf(1)); const r = await V.levelOne('voice/adva/x.m4a', ff);
    ok(!r.wrote && r.why === 'もう揃っている' && !fs.existsSync(path.join(process.env.OUT_DIR, 'voice/adva/x.m4a')), 'level：-16.1 は書かない');
    ok(calls[0].args.includes('s16le') && calls[0].args[calls[0].args.indexOf('-i') + 1] === path.join(__dirname, '..', 'voice/adva/x.m4a'), 'level：直下の声を s16le で読む'); }
  { const { ff } = fake(-27.6, -8.6, pcmOf(1)); const r = await V.levelOne('voice/adva/y.m4a', ff);
    ok(r.wrote && r.why === 'volume' && fs.existsSync(path.join(process.env.OUT_DIR, 'voice/adva/y.m4a')), 'level：-27.6 は volume で OUT/voice/adva/y.m4a へ'); }
  // 9 parseLoudnorm
  { const m = V.parseLoudnorm(json('-27.61', '-8.60')); ok(m.i === -27.61 && m.tp === -8.6 && m.offset === 0.2, 'parseLoudnorm：数を取る'); ok(V.parseLoudnorm('no json') === null, 'parseLoudnorm：JSON が無ければ null'); }
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log('\n' + pass + ' PASS／' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('試しが落ちた: ' + e.stack); try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (x) { /* */ } process.exit(1); });
