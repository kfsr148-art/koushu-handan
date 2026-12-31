// 紙 1999：一代目の今の字（w1988-ichi/moto）に、w1945-haru/ato の直しと作業場から押す道を足した四つを作る。
//   node tsukuru.js <moto の置き場> <二代目の push-mine.ps1（d783397e）> <w1945-haru/ato の置き場> <出す置き場>
//   当てる所はどれも「字がちょうど一つ当たる」時だけ当てる。一つでも外れたら何も書かずに 1 で終わる。
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const [MOTO, NIPM, HARU, OUT] = process.argv.slice(2);
const rd = f => fs.readFileSync(f, 'utf8');
const sha = s => crypto.createHash('sha256').update(s.replace(/\r/g, ''), 'utf8').digest('hex');
let ng = 0;
function ate(name, s, from, to) {
  const n = s.split(from).length - 1;
  if (n !== 1) { console.log('NG ' + name + '：当たる所が ' + n + ' 個：' + from.slice(0, 60)); ng++; return s; }
  return s.split(from).join(to);
}
const out = {};
const want = { 'push-mine.ps1': '7979bf37', 'omosa-kazoe.js': '86f69e61', 'kumo-set.ps1': 'f779c5c2', 'block-wait.js': '371ce025' };
const moto = {};
for (const f of Object.keys(want)) { moto[f] = rd(path.join(MOTO, f)); if (!sha(moto[f]).startsWith(want[f])) { console.log('NG 元の指紋が違う ' + f); ng++; } }
const haru = {}; for (const f of ['omosa-kazoe.js', 'kumo-set.ps1', 'block-wait.js']) haru[f] = rd(path.join(HARU, f));
const ni = rd(NIPM); if (!sha(ni).startsWith('d783397e')) { console.log('NG 二代目の push-mine.ps1 の指紋が違う'); ng++; }

// 1 push-mine.ps1：二代目の字（作業場から押す道・Invoke-FetchRetry を持つ）に、一代目だけの直し（枠 1229 の三行）を同じ所へ戻す
{
  const ml = moto['push-mine.ps1'].split('\n');
  const i = ml.findIndex(l => l.includes('枠 1229（12-31）'));
  const ichi3 = ml.slice(i, i + 3).join('\n') + '\n';
  if (i < 0 || !ml[i + 2].includes("Invalid revision range")) { console.log('NG push-mine の一代目の三行が見つからない'); ng++; }
  const anchor = "  if (-not $oikoshi) { return 'hoka' }\n";
  out['push-mine.ps1'] = ate('push-mine', ni, anchor, anchor + ichi3);
}
// 2 omosa-kazoe.js：紙 1914 の「足した」を数える三か所（w1912-haru → w1945-haru/ato の差分そのもの）
{
  let s = moto['omosa-kazoe.js'];
  s = ate('omosa1', s, "  弾いた（([^）]*)/.exec(l); if (!m) continue;", "  (弾いた|足した)（([^）]*)/.exec(l); if (!m) continue;   // 紙 1914：足した（秒の前置きを見張りが足して通した）は弾いたと別に数える");
  s = ate('omosa2', s, "ev.push({ na: naBW(m[6]), t, src: 'bw', shu: '' }); kiroku.bw++;", "ev.push({ na: m[6] === '足した' ? '秒を足した' : naBW(m[7]), t, src: 'bw', shu: '' }); kiroku.bw++;");
  s = ate('omosa3', s, "'重い物は雲へ', 'ほかの止め']), famOf", "'重い物は雲へ', 'ほかの止め', '秒を足した']), famOf");
  out['omosa-kazoe.js'] = s;
}
// 3 kumo-set.ps1：紙 1927 の Get-MailToken の一行（w1945-haru/ato の字から二行をそのまま取る）
{
  const hl = haru['kumo-set.ps1'].split('\n');
  const k = hl.findIndex(l => l.includes('# 紙 1927：kumo-run.ps1'));
  const two = hl.slice(k, k + 2).join('\n');
  const old = "  function Get-MailToken() { if ($env:GH_TOKEN) { return [string]$env:GH_TOKEN }; try {";
  const ml = moto['kumo-set.ps1'].split('\n');
  const j = ml.findIndex(l => l.startsWith(old));
  if (k < 0 || j < 0 || !hl[k + 1].includes("$ErrorActionPreference = 'Continue'")) { console.log('NG kumo-set の当てる所'); ng++; }
  else {
    const nl = hl[k + 1];
    if (nl.replace("$ErrorActionPreference = 'Continue'; ", '') !== ml[j]) { console.log('NG kumo-set：一代目の Get-MailToken が二代目の前の字と違う'); ng++; }
    ml.splice(j, 1, two); out['kumo-set.ps1'] = ml.join('\n');
  }
}
// 4 block-wait.js：紙 1926（紙 1910 の案 A・hashiranai）の七か所を一代目の字に当てる。一代目の置き場（家の頭・D=__dirname）はそのまま
{
  let s = moto['block-wait.js'];
  const hl = haru['block-wait.js'].split('\n');
  const a = hl.findIndex(l => l.startsWith('// 紙 1910 案 A：何も走らせない一手か'));
  let b = a; while (b < hl.length && hl[b] !== '}') b++;
  const fn = hl.slice(a, b + 1).join('\n') + '\n';
  s = ate('bw1', s, 'function jouO(c) {\n', fn + 'function jouO(c) {\n');
  s = ate('bw2', s, "    let why = '';\n    if (/(^|[;&|(`\\s])sleep[ ]+[0-9.]/.test(c)) why = 'sleep';", "    let why = ''; const yomu = hashiranai(c);   // 紙 1910 案 A\n    if (yomu) why = '';\n    else if (/(^|[;&|(`\\s])sleep[ ]+[0-9.]/.test(c)) why = 'sleep';");
  s = ate('bw3', s, '    if (!why && /local-run\\.ps1/i.test(c) && !readsOnly(c)', '    if (!why && !yomu && /local-run\\.ps1/i.test(c) && !readsOnly(c)');
  s = ate('bw4', s, '    if (!why && /\\bgh[ ]+workflow[ ]+run\\b/i', '    if (!why && !yomu && /\\bgh[ ]+workflow[ ]+run\\b/i');
  s = ate('bw5', s, '      if (/\\bnode[ ]+(?:[^ ;&|]*[\\/])?panel-check\\.js\\b/i.test(c)) lg', '      if (!yomu && /\\bnode[ ]+(?:[^ ;&|]*[\\/])?panel-check\\.js\\b/i.test(c)) lg');
  s = ate('bw6', s, "      else if (/\\bcheck-all\\b/i.test(c)) lg", "      else if (!yomu && /\\bcheck-all\\b/i.test(c)) lg");
  s = ate('bw7', s, "      else if (/\\bnode[ ]+(?:[^ ]*[\\/])?(?:adv-)?check\\.js\\b/i.test(c)) lg", "      else if (!yomu && /\\bnode[ ]+(?:[^ ]*[\\/])?(?:adv-)?check\\.js\\b/i.test(c)) lg");
  out['block-wait.js'] = s;
}
if (ng) { console.log('当てられない所 ' + ng + '・何も書いていない'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
for (const f of Object.keys(out)) { fs.writeFileSync(path.join(OUT, f), out[f], 'utf8'); console.log(f + '  前 ' + sha(moto[f]) + '  後 ' + sha(out[f]) + '  ' + Buffer.byteLength(out[f])); }
