#!/usr/bin/env node
// secret-gate.js — 押す前に、GitHub が見分けない形の秘密を手元で止める（枠 954・2026-12-22）。
//
// 何を見るか
//   ＊これから押す commit（まだどの遠くの枝にも無い commit）の「足した行」だけ。
//   ＊秘密の字そのもの：下の SOURCES のファイルから走るたびに読む（字はこの台本にも記録にも書かない）。
//     ntfy の話題名・受け口の合言葉と番地・番地の gist・手で足した秘密（secret-words.txt・一行一つ・# は注釈）。
//   ＊形：抜け道の番地（trycloudflare）・再生リストのリンク・ntfy の話題つきの道・鍵の形（ghp_・github_pat_・sk-ant-・AKIA・PRIVATE KEY）。
//
// 出す物：見つけた所の「ファイル・行・種類」だけ。秘密の字は画面にも記録（secret-gate.log）にも出さない。
//
// 使い方
//   node secret-gate.js --hook <repo>            … pre-push から。標準入力の「<local ref> <sha> <remote ref> <sha>」で範囲を決める
//   node secret-gate.js --unpushed <repo>        … まだ遠くに無い commit（HEAD --not --remotes）を見る。自動の押しの道から呼ぶ
//   node secret-gate.js --history <repo>         … 全部の枝の履歴を一度走査する（重い。前面では回さず local-run.ps1 で）
//   node secret-gate.js --tree <repo>            … 今の作業場で git が追っているファイルを見る
//   試しの作り値：SECRET_GATE_EXTRA=<ファイル> で秘密の一覧を一つ足せる（偽の鍵の試し用）。
// 終わりの数：0＝無し／1＝見つけた（押しを止める）／2＝見られなかった（呼ぶ側は止めずに一行言う）
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');

const HOME = 'C:/Users/user/.claude';
const LAD = (process.env.LOCALAPPDATA || 'C:/Users/user/AppData/Local').replace(/\\/g, '/');
const LOG = process.env.SECRET_GATE_LOG || path.join(HOME, 'secret-gate.log');

const SOURCES = [
  { kind: 'ntfy の話題名', glob: [HOME, /^(rc-ntfy-.*topic.*\.txt.*|yoshi-btn-topic\.txt.*|client-err-topic\.txt.*|state-topic\.txt.*)$/] },
  { kind: '受け口の合言葉', file: LAD + '/uxplay-extra/phone-key.txt' },
  { kind: '受け口の番地', file: LAD + '/uxplay-extra/phone-addr.txt' },
  { kind: '番地の gist', file: LAD + '/uxplay-extra/phone-gist.json', json: true },
  { kind: '手で足した秘密', file: HOME + '/secret-words.txt' },
];
if (process.env.SECRET_GATE_EXTRA) SOURCES.push({ kind: '試しの秘密', file: process.env.SECRET_GATE_EXTRA });

const SHAPES = [
  { kind: '抜け道の番地の形', re: /https?:\/\/[a-z0-9-]+\.trycloudflare\.com/i },
  { kind: '再生リストのリンクの形', re: /[?&]list=(PL|OL|UU|FL|RD)[A-Za-z0-9_-]{10,}/ },
  { kind: 'ntfy の話題つきの道の形', re: /ntfy\.sh\/[A-Za-z0-9_-]{6,}/ },
  { kind: '鍵の形', re: /(gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{40,}|sk-ant-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/ },
];

function readWords() {
  const out = []; // {kind, v}
  const add = (kind, v) => { v = String(v).replace(/^\uFEFF/, '').trim(); if (v.length >= 6 && !/^#/.test(v)) out.push({ kind, v }); };
  for (const s of SOURCES) {
    let files = [];
    if (s.glob) { try { files = fs.readdirSync(s.glob[0]).filter(n => s.glob[1].test(n)).map(n => path.join(s.glob[0], n)); } catch (e) { } }
    else if (fs.existsSync(s.file)) files = [s.file];
    for (const f of files) {
      let t = ''; try { t = fs.readFileSync(f, 'utf8'); } catch (e) { continue; }
      if (s.json) {
        const walk = x => { if (typeof x === 'string') { if (x.length >= 12 && !/\s/.test(x)) add(s.kind, x); } else if (x && typeof x === 'object') Object.values(x).forEach(walk); };
        try { walk(JSON.parse(t.replace(/^\uFEFF/, ''))); } catch (e) { }
      } else t.split(/\r?\n/).forEach(l => add(s.kind, l));
    }
  }
  // 同じ字は一つに
  const seen = new Set(); return out.filter(w => (seen.has(w.v) ? false : (seen.add(w.v), true)));
}

function checkLine(line, words) {
  const kinds = [];
  for (const w of words) if (line.includes(w.v)) kinds.push(w.kind);
  for (const s of SHAPES) if (s.re.test(line)) kinds.push(s.kind);
  return [...new Set(kinds)];
}

// git log -p の出力を一行ずつ読み、足した行だけを見る。hits へ {c, f, n, kinds}
function patchReader(words, hits) {
  let c = '', f = '', n = 0;
  return line => {
    if (line.startsWith('\u0001C ')) { c = line.slice(3).trim(); return; }
    if (line.startsWith('+++ ')) { f = line.startsWith('+++ b/') ? line.slice(6) : line.slice(4); return; }
    if (line.startsWith('--- ') || line.startsWith('diff --git')) return;
    const m = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line); if (m) { n = parseInt(m[1], 10); return; }
    if (line.startsWith('+')) { const k = checkLine(line.slice(1), words); if (k.length) hits.push({ c, f, n, kinds: k }); n++; }
  };
}
function scanPatch(text, words, hits) {
  const r = patchReader(words, hits);
  for (const line of text.split('\n')) r(line);
}

// 枠 954（裏取り 1 回目の足し2）：--history は git log -p --all を一本の字に受けると大きな置き場で落ちる
//   （Cannot create a string longer than 0x1fffffe8）。spawn して流れで一行ずつ読む。
//   一行が極端に長い時（16MB 超）は、その行の頭 16MB だけを見る（字の塊を作り過ぎない）。
function scanPatchStream(repo, args, words, hits) {
  return new Promise((resolve, reject) => {
    const r = patchReader(words, hits);
    const ch = cp.spawn('git', ['-C', repo].concat(args), { windowsHide: true, env: Object.assign({}, process.env, { GIT_OPTIONAL_LOCKS: '0' }) });
    const MAXLINE = 16 << 20;
    let parts = [], size = 0, lines = 0, errTail = '';
    const flush = () => { const buf = parts.length === 1 ? parts[0] : Buffer.concat(parts); parts = []; size = 0; let s = buf.toString('utf8'); if (s.endsWith('\r')) s = s.slice(0, -1); r(s); lines++; };
    ch.stdout.on('data', chunk => {
      let i = 0;
      while (i < chunk.length) {
        const j = chunk.indexOf(10, i);
        const end = j < 0 ? chunk.length : j;
        if (size < MAXLINE) { const piece = chunk.subarray(i, Math.min(end, i + (MAXLINE - size))); parts.push(piece); size += piece.length; }
        if (j < 0) break;
        flush(); i = j + 1;
      }
    });
    ch.stderr.on('data', d => { errTail = (errTail + d.toString('utf8')).slice(-400); });
    ch.on('error', reject);
    ch.on('close', code => {
      if (size || parts.length) flush();
      if (code !== 0) return reject(new Error('git log が終わりの数 ' + code + '：' + errTail.split('\n')[0]));
      resolve(lines);
    });
  });
}

function git(repo, args, opt) {
  return cp.execFileSync('git', ['-C', repo].concat(args), Object.assign({ encoding: 'utf8', maxBuffer: 1 << 30, windowsHide: true, env: Object.assign({}, process.env, { GIT_OPTIONAL_LOCKS: '0' }) }, opt || {}));
}
const LOGFMT = ['log', '-p', '-U0', '--no-color', '--no-ext-diff', '--no-renames', '--format=%x01C %h'];

function log(line) { try { fs.appendFileSync(LOG, new Date().toISOString() + '\t' + line + '\n'); } catch (e) { } }

function report(mode, repo, hits, extra) {
  const name = path.basename(repo.replace(/[\\/]+$/, ''));
  const where = hits.map(h => (h.c ? h.c + ' ' : '') + h.f + ':' + h.n + '（' + h.kinds.join('・') + '）');
  log(mode + '\t' + name + '\t' + (extra || '') + '\t見つけた ' + hits.length + '件' + (where.length ? '\t' + where.slice(0, 50).join(' ／ ') : ''));
  if (hits.length) {
    console.error('secret-gate: 秘密の字か形が ' + hits.length + '件ある（' + name + '）。字は出さない。場所だけ：');
    where.slice(0, 50).forEach(w => console.error('  ' + w));
    if (where.length > 50) console.error('  …ほか ' + (where.length - 50) + '件（' + LOG + '）');
  } else console.log('secret-gate: ' + name + ' … 秘密の字と形は見つからない（' + (extra || mode) + '）');
}

function main() {
  const [mode, repoArg] = process.argv.slice(2);
  const repo = (repoArg || process.cwd()).replace(/\\/g, '/');
  const words = readWords();
  const hits = [];
  if (mode === '--hook' || mode === '--unpushed') {
    let ranges = [];
    if (mode === '--hook') {
      let input = ''; try { input = fs.readFileSync(0, 'utf8'); } catch (e) { }
      for (const l of input.split(/\r?\n/)) {
        const p = l.trim().split(/\s+/); if (p.length < 4) continue;
        const [, lsha, , rsha] = p;
        if (/^0+$/.test(lsha)) continue; // 枝を消す押し
        ranges.push(/^0+$/.test(rsha) ? [lsha, '--not', '--remotes'] : [rsha + '..' + lsha]);
      }
    } else ranges.push(['HEAD', '--not', '--remotes']);
    for (const r of ranges) scanPatch(git(repo, LOGFMT.concat(r)), words, hits);
    report(mode, repo, hits, '秘密の字 ' + words.length + '個・範囲 ' + ranges.length);
  } else if (mode === '--history') {
    return scanPatchStream(repo, LOGFMT.concat(['--all']), words, hits).then(lines => {
      report(mode, repo, hits, '秘密の字 ' + words.length + '個・全部の枝の履歴（流れで ' + lines + '行）');
      process.exit(hits.length ? 1 : 0);
    });
  } else if (mode === '--tree') {
    const files = git(repo, ['ls-files', '-z']).split('\0').filter(Boolean);
    // 枠 983 棚128 案1：声・絵は読む前に飛ばす／5MB 超は stat で読む前に飛ばす／1000 本ごとに何本目かを log へ／飛ばした数を終わりの行へ
    const MEDIA = /\.(m4a|mp3|wav|ogg|png|jpe?g|webp|gif)$/i;
    const skip = { media: 0, big: 0, bin: 0, unread: 0 };
    const tname = path.basename(repo.replace(/[\\/]+$/, '')), t0 = Date.now();
    for (let fi = 0; fi < files.length; fi++) {
      const f = files[fi];
      if ((fi + 1) % 1000 === 0) log('--tree-progress\t' + tname + '\t' + (fi + 1) + '/' + files.length + '本・' + Math.round((Date.now() - t0) / 1000) + '秒');
      if (MEDIA.test(f)) { skip.media++; continue; }
      const p = path.join(repo, f);
      let t; try { if (fs.statSync(p).size > 5e6) { skip.big++; continue; } const b = fs.readFileSync(p); if (b.length > 5e6) { skip.big++; continue; } if (b.includes(0)) { skip.bin++; continue; } t = b.toString('utf8'); } catch (e) { skip.unread++; continue; }
      t.split(/\r?\n/).forEach((l, i) => { const k = checkLine(l, words); if (k.length) hits.push({ c: '', f, n: i + 1, kinds: k }); });
    }
    report(mode, repo, hits, '秘密の字 ' + words.length + '個・今の作業場 ' + files.length + '本・飛ばした 声絵 ' + skip.media + '本・5MB超 ' + skip.big + '本・0の字 ' + skip.bin + '本・読めない ' + skip.unread + '本・' + Math.round((Date.now() - t0) / 1000) + '秒');
  } else { console.error('使い方：node secret-gate.js --hook|--unpushed|--history|--tree <repo>'); process.exit(2); }
  process.exit(hits.length ? 1 : 0);
}
function fail(e) { log('err\t' + (e && e.message ? String(e.message).split('\n')[0] : e)); console.error('secret-gate: 見られなかった（' + (e && e.message ? String(e.message).split('\n')[0] : e) + '）'); process.exit(2); }
try { const p = main(); if (p && p.catch) p.catch(fail); } catch (e) { fail(e); }
