// panel-check.js の w1214Checks だけを抜き出して panel.html に回す（写しで・送りは偽）
const fs = require('fs'), path = require('path');
const repo = process.argv[2];
const src = fs.readFileSync(path.join(repo, 'panel-check.js'), 'utf8').replace(/\r\n/g, '\n');
const i = src.indexOf('function w1214Checks(H) {'), j = src.indexOf('\n}\n', i);
const fn = new Function('require', src.slice(i, j + 2) + '\nreturn w1214Checks;')(require);
const H = fs.readFileSync(process.argv[3] || path.join(repo, 'panel.html'), 'utf8');
const R = fn(H); let ng = 0;
R.forEach(x => { if (!x.ok) { ng++; } if (!x.ok || /1865|1221/.test(x.n)) console.log((x.ok ? 'ok ' : 'NG ') + x.n + (x.ok ? '' : '（期待 ' + x.want + '・出た ' + x.got + '）')); });
console.log('全 ' + R.length + '・NG ' + ng);
