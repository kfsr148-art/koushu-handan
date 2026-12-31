// kiroku-kime-1996.js — 紙 1996：block-wait.log の「弾いた（訳）」のうち、名の決め（命令の名で止めた訳）に当たる物。kugiri を当てて判じが変わりうるのはこれだけ。
//   名の決め：sleep・Start-Sleep・gh run watch・見るループ・長い timeout・timeout で包んだループ・手元の待ち（local-run）・雲の走り（gh workflow run）・panel-check・check-all・check.js
//   入れない物：道具の時間切れ N 秒（字の名ではなく道具の値）・~/.claude を丸ごと探す grep -r・時間切れの前置き・錠
//   記録の古い行は訳が「sleep」「Start-Sleep」「gh run watch」だけ（頭の「待つための命令：」が無い）。
'use strict';
const NA_NO_KIME = /^(sleep|Start-Sleep|gh run watch|待つための命令：|終わりを繰り返し見るループ|長い timeout|timeout で包んだ待ちのループ|台帳に載せない手元の待ち|台帳に載せない雲の走り|前面の長い一手：(check-all|panel-check|check\.js))/;
module.exports = { NA_NO_KIME };
