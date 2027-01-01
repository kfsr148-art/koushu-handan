#!/usr/bin/env node
// w2054-kesu/ireru.js — 紙 2054：センコが足した決め（表の「残す（壊れる）」と際どい）を ~/.claude の台本から消す直しを入れる。
// 使い方：node ireru.js [--root <~/.claude の場所>] [--dry] [--only <edits の名>]
//   edits/*.json の一件ずつ {file, item, old, new} を読み、old が台本に一度だけ在る時だけ new に替える。
//   替える前に <台本>.bak-w2054 へ写しを取る（在れば取らない）。替えた後に構文を見る（.js は node --check・.ps1 は PowerShell の字の検査）。
//   通らなければその台本を写しへ戻す。old が無い・二度以上在る物は入れずに「入れない」と出す（台本の字が違う機械では入らない）。
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const args = process.argv.slice(2);
function opt(name) { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; }
const root = opt('--root') || path.join(os.homedir(), '.claude');
const dry = args.includes('--dry');
const only = opt('--only');
const dir = path.join(__dirname, 'edits');

const edits = [];
for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.json')).sort()) {
  if (only && f !== only && f !== only + '.json') continue;
  for (const e of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) edits.push(Object.assign({ from: f }, e));
}

function count(hay, needle) { let n = 0, i = 0; while ((i = hay.indexOf(needle, i)) >= 0) { n++; i += needle.length; } return n; }
function syntaxOk(p) {
  try {
    if (p.endsWith('.js')) execFileSync(process.execPath, ['--check', p], { stdio: 'pipe', timeout: 20000 });
    else if (p.endsWith('.ps1')) {
      const cmd = "$e=$null;[void][System.Management.Automation.Language.Parser]::ParseFile('" + p.replace(/'/g, "''") + "',[ref]$null,[ref]$e);if($e.Count){$e|%{$_.Message};exit 1}";
      execFileSync('powershell', ['-NoProfile', '-Command', cmd], { stdio: 'pipe', timeout: 25000 });
    }
    return null;
  } catch (e) { return String((e.stdout || '') + (e.stderr || '') || e.message).slice(0, 300); }
}

const byFile = new Map();
for (const e of edits) { if (!byFile.has(e.file)) byFile.set(e.file, []); byFile.get(e.file).push(e); }

let done = 0, skipped = 0, undone = 0;
for (const [file, list] of byFile) {
  const p = path.join(root, file);
  if (!fs.existsSync(p)) { for (const e of list) console.log('入れない（台本が無い） ' + file + ' 件' + e.item); skipped += list.length; continue; }
  const orig = fs.readFileSync(p, 'utf8');
  let text = orig; const applied = [];
  for (const e of list) {
    const n = count(text, e.old);
    if (e.new && e.new.includes(e.old) && count(text, e.new) >= 1) { console.log('もう入っている ' + file + ' 件' + e.item); continue; }
    if (n === 0 && !e.new) { console.log('元の字が無い（消し済みか、字の違う台本） ' + file + ' 件' + e.item); continue; }
    if (n === 1) { const at = text.indexOf(e.old); text = text.slice(0, at) + e.new + text.slice(at + e.old.length); applied.push(e); }
    else if (n === 0 && count(text, e.new) >= 1) console.log('もう入っている ' + file + ' 件' + e.item);
    else { console.log('入れない（元の字が' + n + '回） ' + file + ' 件' + e.item); skipped++; }
  }
  if (!applied.length) continue;
  if (dry) { for (const e of applied) console.log('入れる（試し） ' + file + ' 件' + e.item); done += applied.length; continue; }
  const bak = p + '.bak-w2054';
  if (!fs.existsSync(bak)) fs.writeFileSync(bak, orig);
  fs.writeFileSync(p, text);
  const bad = syntaxOk(p);
  if (bad) { fs.writeFileSync(p, orig); console.log('戻した（構文が通らない） ' + file + '：' + bad.replace(/\s+/g, ' ')); undone += applied.length; continue; }
  for (const e of applied) console.log('入れた ' + file + ' 件' + e.item);
  done += applied.length;
}
console.log('計：入れた ' + done + '・入れない ' + skipped + '・戻した ' + undone);
process.exitCode = undone ? 1 : 0;
