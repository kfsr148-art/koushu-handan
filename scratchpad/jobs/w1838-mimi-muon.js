#!/usr/bin/env node
/* w1838-mimi-muon.js — 紙 1838：耳打ちの声（voice-advice-mimi.js --names の 1,752 本）を ffmpeg で復号し、無音・長さの外れを数える（読むだけ・声に触らない）。
   一本ごとに：長さ（復号した秒）・一番大きい所（max_volume）・平均（mean_volume）・中ほどの無音（silencedetect -45dB・0.25 秒以上・頭と尻の物は除く）。
   無音＝max_volume が -40dB 未満。長さの外れ＝読みの字の数÷秒が全体の中の値の半分未満か倍超、または 0.15 秒未満。中の無音の外れ＝0.8 秒以上の切れ目がある。
   手元（VAIO）では回さない（ffmpeg が無い・作法35）。 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..');
const VP = require(path.join(ROOT, 'tools', 'voice-path.js'));
try { cp.execSync('ffmpeg -version', { stdio: 'ignore' }); } catch (e) { cp.execSync('sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg', { stdio: 'inherit' }); }
const names = cp.execFileSync(process.execPath, [path.join(ROOT, 'voice-advice-mimi.js'), '--names'], { encoding: 'utf8' }).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
const yomi = new Map();
fs.readFileSync(path.join(ROOT, 'voice-plan', 'dial.txt'), 'utf8').split(/\r?\n/).forEach(l => { const x = l.split('\t'); if (x.length >= 2) yomi.set(x[0].replace(/[.]wav[.]wav$/, ''), x[1]); });
const P = Math.max(1, os.cpus().length);
const rows = []; let next = 0, running = 0;
function one(n, done) {
  const rel = VP.voicePath(n + '.m4a'), f = rel && path.join(ROOT, rel);
  if (!f || !fs.existsSync(f)) { rows.push({ n, miss: 1 }); return done(); }
  const ch = cp.spawn('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'silencedetect=noise=-45dB:d=0.25,volumedetect', '-f', 'null', '-']);
  let err = ''; ch.stderr.on('data', d => { err += d; });
  ch.on('close', code => {
    const num = re => { const m = re.exec(err); return m ? Number(m[1]) : NaN; };
    const tm = /time=([0-9]+):([0-9]+):([0-9.]+)/g; let m, d = NaN; while ((m = tm.exec(err))) d = (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]);
    const dm = /Duration: ([0-9]+):([0-9]+):([0-9.]+)/.exec(err); const dur = dm ? (+dm[1]) * 3600 + (+dm[2]) * 60 + (+dm[3]) : d;
    const sil = []; const sre = /silence_start: ([-0-9.]+)[\s\S]*?silence_end: ([-0-9.]+)/g; while ((m = sre.exec(err))) sil.push([+m[1], +m[2]]);
    const inner = sil.filter(([a, b]) => a > 0.05 && b < dur - 0.05).map(([a, b]) => b - a);
    const y = (yomi.get(n) || '').replace(/[、。！？!?…ー〜・「」\s]/g, '');
    rows.push({ n, code, dur, max: num(/max_volume: ([-0-9.]+) dB/), mean: num(/mean_volume: ([-0-9.]+) dB/), innerMax: inner.length ? Math.max(...inner) : 0, chars: y.length, yomi: yomi.get(n) || '' });
    done();
  });
}
function pump() {
  while (running < P && next < names.length) { running++; one(names[next++], () => { running--; if (next >= names.length && running === 0) fin(); else pump(); }); }
}
function fin() {
  const ok = rows.filter(r => !r.miss && r.code === 0 && isFinite(r.dur));
  const cps = ok.map(r => r.chars / r.dur).sort((a, b) => a - b), med = cps[Math.floor(cps.length / 2)];
  const q = (a, f) => a[Math.floor((a.length - 1) * f)];
  const ds = ok.map(r => r.dur).sort((a, b) => a - b), mx = ok.map(r => r.max).sort((a, b) => a - b);
  const miss = rows.filter(r => r.miss), bad = rows.filter(r => !r.miss && (r.code !== 0 || !isFinite(r.dur)));
  const muon = ok.filter(r => !(r.max >= -40));
  const hazure = ok.filter(r => r.dur < 0.15 || r.chars / r.dur < med / 2 || r.chars / r.dur > med * 2);
  const kire = ok.filter(r => r.innerMax >= 0.8);
  console.log('本数 ' + names.length + '・声が無い ' + miss.length + '・復号できない ' + bad.length + '・無音 ' + muon.length + '・長さの外れ ' + hazure.length + '・中の無音 0.8 秒以上 ' + kire.length);
  console.log('秒 最小 ' + ds[0].toFixed(2) + ' 中 ' + q(ds, .5).toFixed(2) + ' 最大 ' + ds[ds.length - 1].toFixed(2) + '／字/秒 中 ' + med.toFixed(2) + '／max_volume 最小 ' + mx[0].toFixed(1) + ' 中 ' + q(mx, .5).toFixed(1) + ' 最大 ' + mx[mx.length - 1].toFixed(1));
  const show = (t, a) => { if (!a.length) return; console.log('── ' + t); a.slice(0, 60).forEach(r => console.log(r.n + ' ' + (isFinite(r.dur) ? r.dur.toFixed(2) + '秒 ' : '') + (r.chars != null ? r.chars + '字 ' : '') + (isFinite(r.max) ? 'max ' + r.max + ' mean ' + r.mean + ' ' : '') + (r.innerMax ? '中の無音 ' + r.innerMax.toFixed(2) + '秒 ' : '') + (r.yomi || ''))); };
  show('声が無い', miss); show('復号できない', bad); show('無音', muon); show('長さの外れ', hazure); show('中の無音 0.8 秒以上', kire);
  const short = ok.slice().sort((a, b) => a.dur - b.dur).slice(0, 5), lng = ok.slice().sort((a, b) => b.dur - a.dur).slice(0, 5);
  show('短い方の 5 本（見るだけ）', short); show('長い方の 5 本（見るだけ）', lng);
  process.exit(miss.length || bad.length || muon.length || hazure.length || kire.length ? 1 : 0);
}
console.log('耳打ちの声 ' + names.length + ' 本・同時 ' + P);
pump();
