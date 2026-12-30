#!/usr/bin/env node
// oku.js — 紙 1926：試しの見張りの置き場を %TEMP%/w1926-mihari/<tag>/ に作る（本物の ~/.claude/hooks-w1166/ は読んで写すだけ）。
//   mae  ＝本物の *.js の写し
//   byou ＝mae に w1914-byou/ateru.js --dai 2 を当てた物（秒の直しだけ）
//   a    ＝byou の block-wait.js を、この紙の ato/block-wait.js（秒＋案 A）に替えた物
//   ab   ＝a の butsukari.js を ato-b/butsukari.js（案 B・入れない・記録だけ）に替えた物
//   どの置き場も、指紋が shimon.json と合わなければ止まる。使い方：node oku.js（置き場の道を一行ずつ出す）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), cp = require('child_process');
const HERE = __dirname, REPO = path.dirname(HERE);
const SRC = process.env.W1926_NI_DIR || path.join(os.homedir(), '.claude', 'hooks-w1166');
const S = JSON.parse(fs.readFileSync(path.join(HERE, 'shimon.json'), 'utf8'));
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const BASE = path.join(os.tmpdir(), 'w1926-mihari');
const die = m => { console.error('oku：' + m); process.exit(1); };
function kopi(from, to) { fs.mkdirSync(to, { recursive: true }); for (const n of fs.readdirSync(from)) if (/\.js$/.test(n)) fs.copyFileSync(path.join(from, n), path.join(to, n)); }
const D = t => path.join(BASE, t);
kopi(SRC, D('mae'));
if (sha(path.join(D('mae'), 'block-wait.js')) !== S.blockWait.mae) die('mae の block-wait.js の指紋が違う');
if (sha(path.join(D('mae'), 'butsukari.js')) !== S.butsukari.mae) die('mae の butsukari.js の指紋が違う');
kopi(D('mae'), D('byou'));
const r = cp.spawnSync(process.execPath, [path.join(REPO, 'w1914-byou', 'ateru.js'), D('byou'), '--dai', '2'], { encoding: 'utf8' });
if (r.status !== 0) die('秒の直しが当たらない：' + r.stderr);
if (sha(path.join(D('byou'), 'block-wait.js')) !== S.blockWait.byou) die('byou の block-wait.js の指紋が違う');
for (const n of fs.readdirSync(D('byou'))) if (/\.backup-w1914-/.test(n)) fs.unlinkSync(path.join(D('byou'), n));   // 一時の置き場の中の写しだけ
kopi(D('byou'), D('a'));
fs.writeFileSync(path.join(D('a'), 'block-wait.js'), fs.readFileSync(path.join(HERE, 'ato', 'block-wait.js'), 'utf8').replace(/\r\n/g, '\n'));
if (sha(path.join(D('a'), 'block-wait.js')) !== S.blockWait.ato) die('a の block-wait.js の指紋が違う');
kopi(D('a'), D('ab'));
fs.writeFileSync(path.join(D('ab'), 'butsukari.js'), fs.readFileSync(path.join(HERE, 'ato-b', 'butsukari.js'), 'utf8').replace(/\r\n/g, '\n'));
if (sha(path.join(D('ab'), 'butsukari.js')) !== S.butsukari.anB) die('ab の butsukari.js の指紋が違う');
for (const t of ['mae', 'byou', 'a', 'ab']) console.log(t + '\t' + D(t) + '\tblock-wait ' + sha(path.join(D(t), 'block-wait.js')).slice(0, 12) + '\tbutsukari ' + sha(path.join(D(t), 'butsukari.js')).slice(0, 12) + '\tbyou-tasu ' + (fs.existsSync(path.join(D(t), 'byou-tasu.js')) ? sha(path.join(D(t), 'byou-tasu.js')).slice(0, 12) : '無し'));
