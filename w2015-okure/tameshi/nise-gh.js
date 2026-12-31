#!/usr/bin/env node
// 紙 2015 の試しだけ：gh api repos/x/x/compare/<A>...<B> --jq '<…>' の代わり。本物の GitHub は叩かない。
// env OKURE_TAMESHI_HONMONO（偽の本当の main の bare）で数え、okure.js が --jq で受け取る形（status ahead_by 一番古い刻）を出す。
'use strict';
const cp = require('child_process');
const bare = process.env.OKURE_TAMESHI_HONMONO;
const m = (process.argv[3] || '').match(/compare\/([0-9a-f]{40})\.\.\.([0-9a-f]{40})$/);
if (!bare || !m) process.exit(1);
const g = a => cp.spawnSync('git', ['-C', bare, ...a], { encoding: 'utf8', windowsHide: true }).stdout.trim();
const ahead = +g(['rev-list', '--count', m[1] + '..' + m[2]]);
const behind = +g(['rev-list', '--count', m[2] + '..' + m[1]]);
const first = ahead ? g(['rev-list', '--reverse', '--format=%cI', '--no-commit-header', m[1] + '..' + m[2]]).split('\n')[0] : '';
const status = ahead && behind ? 'diverged' : ahead ? 'ahead' : behind ? 'behind' : 'identical';
console.log([status, ahead, first].join('\t'));
