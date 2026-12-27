// phone-gate.js -- iPhone のショートカットから画面一枚を受けて、局の始まりの助言を（文か声で）返す受け口（公開版）
//   使い方：node phone-gate.js              … 受け口と cloudflared の使い捨ての抜け道を起こし、今の番地を ntfy.sh の「自分だけの長い乱数の題」に置く（前から gist を使っている人は gist にも書く）
//           node phone-gate.js --auto-setup … iPhone の設定がまだ（data/setup-done.txt が無い）なら控えの頁を自分で出し、黒い窓に QR を出す
//           node phone-gate.js --setup      … 上に加え、家の中の網だけに設定の控えの頁を30分出す（番地を拾う先と合言葉）
//           node phone-gate.js --no-tunnel  … 抜け道を起こさない（このパソコンの中だけの試し）
//           node phone-gate.js --ports=18729,18731,18732  … 口の番号（本体の写し・受け口・控えの頁）を替える
//   設定は config.json（見本は config.example.json）か環境変数。作った物（合言葉・gist の番号・記録・本体の写し）は data/ に置く。
//   本体（攻守判断）は公開の所から取り、手元で配る写しにだけ助言を拾う一片を足す（外への知らせ ntfy は止める）。
//   抜け道に出るのは合言葉つきの POST だけ。受けた画像は残さない（config の keepShots が true の時だけ data/shots に残す）。
//   Node 22 以上（WebSocket と fetch を使う）。判定は Edge か Chrome をヘッドレスで動かして行う。
const fs = require('fs'), path = require('path'), cp = require('child_process'), http = require('http'), crypto = require('crypto'), os = require('os');
const m4a = require('./lib/m4a.js'), pieces = require('./lib/pieces.js'), mascot = require('./lib/mascot.js');
const ntfyLib = require('./lib/addr-ntfy.js'), qrText = require('./lib/qr-text.js'), keepAwake = require('./lib/keepawake.js'), autostart = require('./lib/autostart.js');
const HERE = __dirname, DATA = path.join(HERE, 'data');
fs.mkdirSync(DATA, { recursive: true });
const has = n => process.argv.includes(n);
const argv = k => { const a = process.argv.find(x => x.indexOf(k + '=') === 0); return a ? a.slice(k.length + 1) : ''; };
// ---- 設定 ----
let CFG = {};
try { CFG = JSON.parse(fs.readFileSync(path.join(HERE, 'config.json'), 'utf8')); } catch (e) { if (fs.existsSync(path.join(HERE, 'config.json'))) { console.error('config.json が読めません：' + e.message); process.exit(1); } }
const env = process.env;
const SITE = String(env.PHONE_GATE_SITE || CFG.site || 'https://kfsr148-art.github.io/koushu-handan').replace(/\/+$/, '');
const PORTS = (argv('--ports') || env.PHONE_GATE_PORTS || '').split(',').map(Number);
const P_PAGE = PORTS[0] || (CFG.ports && CFG.ports.page) || 18729, P_API = PORTS[1] || (CFG.ports && CFG.ports.api) || 18731, P_SETUP = PORTS[2] || (CFG.ports && CFG.ports.setup) || 18732;
const TOKEN = env.PHONE_GATE_GITHUB_TOKEN || env.GITHUB_TOKEN || CFG.githubToken || '';
const GIST_FILE = 'mahjong-gate-addr.txt', MAX = 12 * 1024 * 1024, NTFY_BASE = String(env.PHONE_GATE_NTFY_BASE || ntfyLib.BASE).replace(/\/+$/, ''), GH_BASE = String(env.PHONE_GATE_API_BASE || 'https://api.github.com/').replace(/\/?$/, '/');
const LOG = path.join(DATA, 'gate.log'), KEYF = path.join(DATA, 'key.txt'), GISTF = path.join(DATA, 'gist.json'), CACHE = path.join(DATA, 'site-cache'), TOPICF = path.join(DATA, 'ntfy-topic.txt'), DONEF = path.join(DATA, 'setup-done.txt');
const MASCOT_DIR = path.join(HERE, 'mascot'), MODEF = path.join(DATA, 'mascot-mode.txt');   // 枠 625〜627：判定の後のマスコット（切れは一式の mascot/ に置く）
const log = m => { const line = new Date().toLocaleString('sv-SE') + ' ' + m; console.log(line); try { fs.appendFileSync(LOG, line + '\n'); } catch (e) { } };
const wait = ms => new Promise(r => setTimeout(r, ms));
// ---- 合言葉：設定か環境変数に無ければ、一度だけ作って data/key.txt に置く（紛らわしい字を除く20字） ----
let KEY = String(env.PHONE_GATE_KEY || CFG.key || '').trim();
if (!KEY) {
  if (!fs.existsSync(KEYF)) { const A = 'abcdefghjkmnpqrstuvwxyz23456789'; fs.writeFileSync(KEYF, Array.from({ length: 20 }, () => A[crypto.randomInt(A.length)]).join('')); }
  KEY = fs.readFileSync(KEYF, 'utf8').trim();
}
if (KEY.length < 16) { log('合言葉が短すぎるので起きない（16字以上にしてください）'); process.exit(1); }
// ---- 番地を置く先：ntfy.sh の題（推せない長さの乱数・初回に作って data/ に控える。人に見せない） ----
let TOPIC = ''; try { TOPIC = fs.readFileSync(TOPICF, 'utf8').trim(); } catch (e) { }
if (!ntfyLib.topicOk(TOPIC)) { TOPIC = ntfyLib.makeTopic(); fs.writeFileSync(TOPICF, TOPIC); }
const GIST_ON = () => !!(CFG.gistId || fs.existsSync(GISTF));   // 前から gist の人（設定か data/gist.json がある）だけ gist にも書く。新しい人は ntfy だけ
const PUB = new ntfyLib.Publisher({ topic: TOPIC, base: NTFY_BASE, log: m => log(m), verify: async () => (await fetch(ntfyLib.pickUrl(TOPIC, NTFY_BASE), { signal: AbortSignal.timeout(10000) })).text() });
const SETTING = ntfyLib.makeSetting(TOPIC, KEY);   // 設定の字（題と合言葉を一つにした物）
// 枠 655：絵だけ替える鍵（picKey）。合言葉から起動のたびに作る（ファイルには書かない）。/advice・知らせ方の切り替えには通らない
const PIC_KEY = crypto.createHmac('sha256', KEY).update('mascot-pic').digest('hex').slice(0, 32);
const APPF = path.join(DATA, 'app-setting.txt');
function appSetting() {   // 本体へ一度だけ貼る字：「麻雀助言の受け口:」＋ base64url(JSON {g?, n?, k})。合言葉そのものは入れない
  const o = {}; try { const g = JSON.parse(fs.readFileSync(GISTF, 'utf8')); if (g && typeof g.raw === 'string' && g.raw) o.g = g.raw; } catch (e) { }
  if (TOPIC) o.n = TOPIC;
  o.k = PIC_KEY;
  return '麻雀助言の受け口:' + Buffer.from(JSON.stringify(o), 'utf8').toString('base64url');
}
function writeAppSetting() { try { fs.writeFileSync(APPF, appSetting()); } catch (e) { log('本体へ貼る字を data/ に書けない：' + e.message); } }
writeAppSetting();
const H = s => crypto.createHash('sha256').update(String(s)).digest();
const keyOk = k => crypto.timingSafeEqual(H(k || ''), H(KEY));
// ---- 届いた画面を手元に取っておく（既定は取っておかない） ----
const SHOTS = path.join(DATA, 'shots'), SHOT_DAYS = 7, SHOT_MAX = 300;
function saveShot(b, type) {
  if (!CFG.keepShots) return;
  try {
    fs.mkdirSync(SHOTS, { recursive: true });
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const name = 'shot-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) + '-' + String(d.getMilliseconds()).padStart(3, '0') + (type === 'image/png' ? '.png' : '.jpg');
    fs.writeFileSync(path.join(SHOTS, name), b);
    const all = fs.readdirSync(SHOTS).filter(f => /^shot-/.test(f)).sort(), old = Date.now() - SHOT_DAYS * 86400000;
    all.forEach((f, i) => { try { if (i < all.length - SHOT_MAX || fs.statSync(path.join(SHOTS, f)).mtimeMs < old) fs.unlinkSync(path.join(SHOTS, f)); } catch (e) { } });
  } catch (e) { log('画面を取っておけなかった（' + (e && e.message) + '）'); }
}
// ---- 本体の写しを手元だけに配る（助言の文と声を拾う錨。本体の字面に合わせてある） ----
const BEEP = '(function(){var n=4800,b=new Int16Array(n);for(var i=0;i<n;i++)b[i]=Math.round(7000*Math.sin(2*Math.PI*880*i/24000)*Math.min(1,i/240,(n-i)/240));return b})()';
const PROBES = [
  ['window.setDialect = setDialect;', 'window.setDialect = setDialect; window.__setVoice = function(t, d, tn){ currentTone = t; currentDialect = d; currentTaunt = tn; }; window.__getVoice = function(){ return JSON.stringify({ t: currentTone, d: currentDialect, tn: currentTaunt }); }; window.__composeVoice = function(){ var c = window._advCtx; if(!c) return null; c.headPick = {}; c.wordPick = {}; c.omoPick = undefined; var r = advCompose(c, advTone()); return r ? r.audio : null; };'],
  ["return stop(nm0 + '/' + it.fb, e2); }", "it.skip = true; miss.push(nm0 + '(省)'); }"],
  ['return stop(nm0, e); }); })).then(function(){', "it.skip = true; miss.push(nm0 + '(省)'); }); })).then(function(){"],
  ['const nm0 = it.name; return load(nm0)', 'const nm0 = it.name; it.name0 = nm0; return load(nm0)'],
  ["return load(it.fb).then(function(){ miss.push(nm0 + '(予)'); }", "return load(it.fb).then(function(){ it.usedFb = true; miss.push(nm0 + '(予)'); }"],
  ['adv.audio.forEach(function(it){ if(it.skip) return; if(it.gap) parts.push(new Int16Array(Math.round(it.gap * 24000))); parts.push(_advPcm[it.name]); });', 'window.__ADVLACK = []; adv.audio.forEach(function(it){ if(it.skip || it.usedFb){ window.__ADVLACK.push({ name: it.name0 || it.name, tx: it.tx || "", how: it.skip ? "省" : "予" }); /* 枠 603：欠けた所に BEEP を挟まない（記録の __ADVLACK だけに残す） */ } if(it.skip) return; if(it.gap) parts.push(new Int16Array(Math.round(it.gap * 24000))); parts.push(_advPcm[it.name]); });'],
  ['const blob = _advBlob(parts);', 'const blob = _advBlob(parts); window.__ADVBLOB = blob;'],
  ['.catch(function(){ tellMiss(); if(seq === _advSeq){', '.catch(function(){ window.__ADVFAIL = miss.join(" ") || "不明"; tellMiss(); if(seq === _advSeq){'],
  ['audio.push({ name: advDialVoice(it.text), opt: true, ', 'audio.push({ tx: it.text, name: advDialVoice(it.text), opt: true, '],
  ['audio.push({ name: nm, fb: it.changed ? p.base : undefined, ', 'audio.push({ tx: it.text, name: nm, fb: it.changed ? p.base : undefined, '],
  ['return { key: key, text: r.text, audio: r.audio, scene: scene || undefined };', 'window.__ADV = r.text; return { key: key, text: r.text, audio: r.audio, scene: scene || undefined };'],
  ['if(!nm) return { key: sc.key, text: sc.text, audio: null };', 'if(!nm){ window.__ADV = sc.text; return { key: sc.key, text: sc.text, audio: null }; }'],
];
const T = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.txt': 'text/plain', '.css': 'text/css' };
// 本体と部品（声の m4a・絵）の取り方：SITE が http(s) なら公開の所から取って data/site-cache に溜める。手元のフォルダなら、そこから読む
const REMOTE = /^https?:\/\//.test(SITE);
let siteVer = null;
/* 枠 586：声は voice/… のフォルダへ分けた。キットが置き場の中にあれば tools/voice-path.js の voicePath を使い、外で使う時だけ同じ決めの控えで組む。
   取る時は、頼まれた道 → 無ければもう一方（声の道なら直下の名・直下の名なら voicePath の道）の順に探す（新しい公開でも古い公開でも見つかる） */
const voicePath = (() => { try { return require(path.join(HERE, '..', 'tools', 'voice-path.js')).voicePath; } catch (e) { return n => /^advy-/.test(n) ? 'voice/advy/' + n.charAt(5) + '/' + n : (/^advx-.*[.]m4a$/.test(n) ? 'voice/advx/' + n.split('-')[1] + '/' + n : (/[.]m4a$/.test(n) ? 'voice/' + n.replace(/[.]m4a$/, '').split('-')[0] + '/' + n : (/[.]wav[.]wav$/.test(n) ? 'voice/wav/' + n : n))); } })();
const isVoice = u => /[.](m4a|wav)$/.test(u);
async function getFile(u) {
  const b = await getFile1(u);
  if (b || !isVoice(u)) return b;
  const base = u.split('/').pop(), alt = u.indexOf('/') >= 0 ? base : String(voicePath(base)).split(path.sep).join('/');
  return alt && alt !== u ? getFile1(alt) : null;
}
async function getFile1(u) {
  if (!REMOTE) {
    const f = path.resolve(SITE, u);
    if (!f.startsWith(path.resolve(SITE) + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return null;
    return fs.readFileSync(f);
  }
  const f = path.join(CACHE, u), fresh = /\.(html|txt|json)$/.test(u);   // 本体・版・台帳は毎回取り直す。声や絵は一度取ったら溜めた物を使う
  if (!fresh && fs.existsSync(f)) return fs.readFileSync(f);
  try {
    const r = await fetch(SITE + '/' + u.split('/').map(encodeURIComponent).join('/'), { signal: AbortSignal.timeout(20000), cache: 'no-store' });
    if (!r.ok) return fresh && fs.existsSync(f) ? fs.readFileSync(f) : null;
    const b = Buffer.from(await r.arrayBuffer());
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b);
    return b;
  } catch (e) { return fs.existsSync(f) ? fs.readFileSync(f) : null; }   // 網が切れている時は溜めた物で動く
}
const page = http.createServer(async (q, res) => {
  let u = ''; try { u = decodeURIComponent(q.url.split('?')[0]).replace(/^\//, '') || 'koushu-handan.html'; } catch (e) { }
  if (!u || /(^|[\\/])\./.test(u) || /\\/.test(u) || !T[path.extname(u)]) { res.writeHead(404); return res.end(); }
  let b = await getFile(u);
  if (!b) { res.writeHead(404); return res.end(); }
  if (u === 'koushu-handan.html') {
    let s = b.toString('utf8').split('ntfy.sh').join('ntfy.invalid');
    const v = (s.match(/data-ver="([^"]+)"/) || [])[1] || '';
    if (v && v !== siteVer) {
      siteVer = v; log('本体の版：' + v);
      const vf = path.join(CACHE, '.ver');   // 本体の版が変わったら、溜めた声や絵を取り直す
      if (REMOTE) { let old = ''; try { old = fs.readFileSync(vf, 'utf8'); } catch (e) { } if (old && old !== v) { for (const x of fs.readdirSync(CACHE)) if (x !== 'koushu-handan.html') fs.rmSync(path.join(CACHE, x), { recursive: true, force: true }); } fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(vf, v); }
    }
    for (const [a, to] of PROBES) { if (s.split(a).length === 2) s = s.replace(a, () => to); else log('助言を拾う錨が本体に見つからない（本体の版が合っていないかもしれない）：' + a.slice(0, 40)); }
    b = Buffer.from(s);
  }
  res.writeHead(200, { 'Content-Type': T[path.extname(u)], 'Content-Length': b.length, 'Cache-Control': 'no-store' });
  res.end(q.method === 'HEAD' ? undefined : b);
});
// ---- 組（どのゲームの画面を読むか）：config の set（既定 jantama）。data/sets/<組名>（使う人が作った物）を先に、無ければ sets/<組名> を読む ----
const SET_NAME = String(env.PHONE_GATE_SET || CFG.set || 'jantama').trim();
function loadSet(name) {
  if (!/^[A-Za-z0-9_-]+$/.test(name)) throw new Error('組の名は英数字と - _ だけにしてください：' + name);
  const dir = [path.join(DATA, 'sets', name), path.join(HERE, 'sets', name)].find(d => fs.existsSync(path.join(d, 'kumi.json')));
  if (!dir) throw new Error('組 ' + name + ' が無い（data/sets/' + name + '/kumi.json か sets/' + name + '/kumi.json を置いてください）');
  const k = JSON.parse(fs.readFileSync(path.join(dir, 'kumi.json'), 'utf8'));
  const rect = (r, what) => { if (!r || !['x1', 'y1', 'x2', 'y2'].every(q => typeof r[q] === 'number' && r[q] >= 0 && r[q] <= 1) || r.x2 <= r.x1 || r.y2 <= r.y1) throw new Error('組 ' + name + ' の ' + what + ' の割合が読めない（0〜1 で x1<x2・y1<y2）'); return r; };
  rect(k.hand, 'hand'); rect(k.dora, 'dora');
  if ((k.hand.n || 13) !== 13) throw new Error('組 ' + name + ' の hand.n は 13 だけ（本体の読みが13枚に決まっている）');
  const file = (f, what) => { const p = path.resolve(dir, String(f || '')); if (!f || !p.startsWith(path.resolve(dir) + path.sep)) throw new Error('組 ' + name + ' の ' + what + ' は組のフォルダの中のファイル名にしてください'); return p; };
  const fr = k.frame || {}, ck = k.check || {};
  const K = { hand: k.hand, dora: k.dora, aspect: fr.aspect > 0 ? fr.aspect : 2.167, width: fr.width > 0 ? fr.width : 1760,
    white: ck.white ? Object.assign({ w: 104, h: 16, lum: 165, min: 0.6 }, rect(ck.white, 'check.white')) : { x1: k.hand.x1, y1: k.hand.y1, x2: k.hand.x2, y2: k.hand.y2, w: 104, h: 16, lum: 165, min: 0.3 },
    last: ck.last ? Object.assign({ w: 8, h: 12, lum: 175, chroma: 40, min: 0.45 }, rect(ck.last, 'check.last')) : null };
  return { name, title: k.name || name, dir, K, tiles: file(k.tiles, 'tiles'), dora: k.dora_tiles ? file(k.dora_tiles, 'dora_tiles') : null };
}
let SET = null;
try { SET = loadSet(SET_NAME); } catch (e) { log('組が読めないので起きない：' + e.message); process.exit(1); }
// 画面一枚から、手牌13枚とドラ表示牌を切り抜く（横幅を組の frame.width に揃える。雀魂は 1760）。切る割合は組の kumi.json（K）
const CROP = `window.__aacPhone = async function(ab, dither){ var ctx = new OfflineAudioContext(1,1,48000), buf = await ctx.decodeAudioData(ab.slice(0)), x = buf.getChannelData(0).slice(), out = [], fail = null, src = 0; for (var i = 0; i < x.length; i++) { src = Math.max(src, Math.abs(x[i])); x[i] += (Math.random() - 0.5) * dither; }
  var enc = new AudioEncoder({ output: function(c){ var u = new Uint8Array(c.byteLength); c.copyTo(u); var s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); out.push(btoa(s)) }, error: function(e){ fail = e } }); enc.configure({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 1, bitrate: 96000, aac: { format: 'adts' } });
  for (var p = 0; p < x.length; p += 1024) { var part = new Float32Array(1024); part.set(x.subarray(p, Math.min(p + 1024, x.length))); var d = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: 1024, numberOfChannels: 1, timestamp: Math.round(p / 48000 * 1e6), data: part }); enc.encode(d); d.close() } await enc.flush(); enc.close(); if (fail) throw fail; return { frames: out, src: src } };
window.__peak = async function(b64){ var s = atob(b64), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); var b = await new OfflineAudioContext(1,1,48000).decodeAudioData(u.buffer), x = b.getChannelData(0), m = 0; for (var j = 0; j < x.length; j++) m = Math.max(m, Math.abs(x[j])); return m };
window.__norm = function(ab, gainOn){ var v = new DataView(ab), u8 = new Uint8Array(ab), p = 12, fmt = null, d0 = -1, dn = 0; while (p + 8 <= ab.byteLength) { var id = String.fromCharCode(u8[p], u8[p+1], u8[p+2], u8[p+3]), sz = v.getUint32(p + 4, true); if (id === 'fmt ') fmt = { af: v.getUint16(p + 8, true), ch: v.getUint16(p + 10, true), sr: v.getUint32(p + 12, true), bits: v.getUint16(p + 22, true) }; if (id === 'data') { d0 = p + 8; dn = Math.min(sz, ab.byteLength - d0); break; } p += 8 + sz + (sz & 1); } if (!fmt || fmt.af !== 1 || fmt.bits !== 16 || d0 < 0) return { skip: 'PCM16 でない' }; var n = Math.floor(dn / 2), pk = 0, sq = 0, i, x; for (i = 0; i < n; i++) { x = v.getInt16(d0 + 2 * i, true); var a = x < 0 ? -x : x; if (a > pk) pk = a; sq += x * x; } var rms = Math.sqrt(sq / Math.max(1, n)), db = function(q){ return q > 0 ? Math.round(200 * Math.log10(q / 32768)) / 10 : -99; }, edge = function(i0, i1){ var m = 0, zc = 0, prev = 0, s2 = 0; for (var k = i0; k < i1; k++) { var y = v.getInt16(d0 + 2 * k, true); if ((y > 0) !== (prev > 0) && Math.abs(y) > 200) zc++; prev = y; m = Math.max(m, Math.abs(y)); s2 += y * y; } var sec = (i1 - i0) / fmt.sr / fmt.ch; return { peak: db(m), rms: db(Math.sqrt(s2 / Math.max(1, i1 - i0))), hz: Math.round(zc / 2 / Math.max(1e-6, sec)) }; }, w = Math.min(n, Math.round(fmt.sr * fmt.ch * 0.3)); var st = { sr: fmt.sr, sec: Math.round(n / fmt.sr / fmt.ch * 10) / 10, peak: db(pk), rms: db(rms), head: edge(0, w), tail: edge(n - w, n) }; var target = 32768 * Math.pow(10, -1 / 20), g = pk > 0 ? Math.min(target / pk, 12) : 1; st.gain = Math.round(200 * Math.log10(g)) / 10; if (gainOn && g > 1.01) { for (i = 0; i < n; i++) { x = Math.round(v.getInt16(d0 + 2 * i, true) * g); v.setInt16(d0 + 2 * i, x > 32767 ? 32767 : x < -32768 ? -32768 : x, true); } st.after = { peak: db(Math.min(32767, pk * g)), rms: db(rms * g) }; } return st; };
window.__clipWav = async function(url){ var r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('声が無い ' + r.status); var ab = await r.arrayBuffer(), R = 24000, buf = await new OfflineAudioContext(1, 1, R).decodeAudioData(ab), x = buf.getChannelData(0), lead = Math.round(R * 0.25), n = lead + x.length + Math.round(R * 0.3), b = new ArrayBuffer(44 + n * 2), v = new DataView(b), W = function(o, t){ for (var i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); }; W(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); W(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, R, true); v.setUint32(28, R * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); W(36, 'data'); v.setUint32(40, n * 2, true); for (var i = 0; i < x.length; i++) { var y = Math.max(-1, Math.min(1, x[i])); v.setInt16(44 + 2 * (lead + i), Math.round(y * 32767), true); } return b; };
window.__errWav = function(){ var R = 24000, one = R * 0.35, n = Math.round(R * 1.6), b = window.__silenceWav(n / R), v = new DataView(b); for (var k = 0; k < 3; k++) for (var i = 0; i < one * 0.7; i++) v.setInt16(44 + 2 * Math.round(k * one + i + R * 0.2), Math.round(9000 * Math.sin(2 * Math.PI * 220 * i / R) * Math.min(1, i / 240)), true); return b; };
window.__box = async function(url){ const im = new Image(); await new Promise((r, j) => { im.onload = r; im.onerror = () => j(new Error('画像を開けない')); im.src = url; }); const W = im.naturalWidth, H = im.naturalHeight, k = Math.min(1, 480 / Math.max(W, H)), sw = Math.max(1, Math.round(W * k)), sh = Math.max(1, Math.round(H * k)), c = document.createElement('canvas'); c.width = sw; c.height = sh; const g = c.getContext('2d'); g.drawImage(im, 0, 0, sw, sh); const d = g.getImageData(0, 0, sw, sh).data, L = (x, y) => { const i = 4 * (y * sw + x); return (d[i] + d[i + 1] + d[i + 2]) / 3; }, plain = (n, at) => { let lo = 255, hi = 0; for (let i = 0; i < n; i++) { const v = at(i); if (v < lo) lo = v; if (v > hi) hi = v; } return hi - lo < 28 && (hi < 45 || lo > 210); }; let y0 = 0, y1 = sh - 1, x0 = 0, x1 = sw - 1; while (y0 < y1 && plain(sw, i => L(i, y0))) y0++; while (y1 > y0 && plain(sw, i => L(i, y1))) y1--; while (x0 < x1 && plain(sh, i => L(x0, i))) x0++; while (x1 > x0 && plain(sh, i => L(x1, i))) x1--; const off = (a, b) => Math.abs(Math.log(Math.max(a, b) / Math.min(a, b) / 2.167)); const cand = [[x0, x1, y0, y1], [0, sw - 1, y0, y1], [x0, x1, 0, sh - 1]].sort((p, q) => off(p[1] - p[0] + 1, p[3] - p[2] + 1) - off(q[1] - q[0] + 1, q[3] - q[2] + 1))[0]; x0 = cand[0]; x1 = cand[1]; y0 = cand[2]; y1 = cand[3]; const bw = x1 - x0 + 1, bh = y1 - y0 + 1; if (bw > sw * 0.95 && bh > sh * 0.95) return null; if (bw < sw * 0.2 || bh < sh * 0.1) return null; return JSON.stringify({ x: Math.round(x0 / k), y: Math.round(y0 / k), w: Math.round(bw / k), h: Math.round(bh / k) }); };
window.__crop = async function(url, turn, K, box){
  const im = new Image(); await new Promise((r, j) => { im.onload = r; im.onerror = () => j(new Error('画像を開けない')); im.src = url; });
  let w = im.naturalWidth, h = im.naturalHeight, src = im; if (box) { const b = document.createElement('canvas'); b.width = box.w; b.height = box.h; b.getContext('2d').drawImage(im, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h); src = b; w = box.w; h = box.h; }
  if (h > w) { const c = document.createElement('canvas'); c.width = h; c.height = w; const g = c.getContext('2d'); if (turn > 0) { g.translate(h, 0); g.rotate(Math.PI / 2); } else { g.translate(0, w); g.rotate(-Math.PI / 2); } g.drawImage(src, 0, 0); src = c; const t = w; w = h; h = t; }
  const cw = Math.min(w, h * K.aspect), ch = cw / K.aspect, ox = (w - cw) / 2, oy = (h - ch) / 2, W = K.width, H = W / K.aspect;
  const part = (x0, y0, x1, y1) => { const c = document.createElement('canvas'); c.width = Math.round(W * (x1 - x0)); c.height = Math.round(H * (y1 - y0)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, ox + cw * x0, oy + ch * y0, cw * (x1 - x0), ch * (y1 - y0), 0, 0, c.width, c.height); return c; };
  const rate = (c, sw, sh, ok) => { const s = document.createElement('canvas'); s.width = sw; s.height = sh; const g = s.getContext('2d'); g.drawImage(c, 0, 0, sw, sh); const d = g.getImageData(0, 0, sw, sh).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (ok(d[i], d[i+1], d[i+2])) n++; return n / (sw * sh); };
  const A = K.white, B = K.last, R = z => part(z.x1, z.y1, z.x2, z.y2);
  const white = rate(R(A), A.w, A.h, (r, g, b) => (r + g + b) / 3 > A.lum);
  const pale = B ? rate(R(B), B.w, B.h, (r, g, b) => (r + g + b) / 3 > B.lum && Math.max(r, g, b) - Math.min(r, g, b) < B.chroma) : null;
  const above = rate(part(0.184, 0.790, 0.713, 0.835), 104, 8, (r, g, b) => (r + g + b) / 3 > 150);   // 枠 597：手牌の上（卓）の明るい所の割合。雀魂の卓は暗い（実測 0.01・雀魂でない画面は 0.46〜0.99）
  return JSON.stringify({ above: Math.round(above * 100) / 100, size: im.naturalWidth + 'x' + im.naturalHeight, white: Math.round(white * 100) / 100, pale: pale === null ? null : Math.round(pale * 100) / 100, hand: white >= A.min && (!B || pale >= B.min), strip: R(K.hand).toDataURL('image/png'), dora: R(K.dora).toDataURL('image/png') });
};`;
// ---- 判定の窓（Edge か Chrome をヘッドレスで） ----
function findBrowser() {
  const L = env.LOCALAPPDATA || '', PF = env.ProgramFiles || '', PF86 = env['ProgramFiles(x86)'] || '';
  const list = [CFG.browser, env.PHONE_GATE_BROWSER,
    PF86 + '/Microsoft/Edge/Application/msedge.exe', PF + '/Microsoft/Edge/Application/msedge.exe',
    PF + '/Google/Chrome/Application/chrome.exe', PF86 + '/Google/Chrome/Application/chrome.exe', L + '/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'];
  return list.find(x => x && fs.existsSync(x));
}
let edge = null, tunnel = null, ev = null, busy = false, closing = false, devPort = '';
async function closeBrowser() {
  if (!devPort) return;
  try {
    const v = await (await fetch('http://127.0.0.1:' + devPort + '/json/version', { signal: AbortSignal.timeout(3000) })).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await Promise.race([new Promise(r => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: 'Browser.close' })); }; ws.onclose = r; ws.onerror = r; }), wait(5000)]);
  } catch (e) { }
}
async function openJudge() {
  const tpl = fs.readFileSync(SET.tiles, 'utf8');
  const prof = path.join(DATA, 'judge-profile'), portFile = path.join(prof, 'DevToolsActivePort');
  fs.rmSync(portFile, { force: true });
  const br = findBrowser();
  if (!br) throw new Error('Edge か Chrome が見つからない（config.json の browser に道を書いてください）');
  edge = cp.spawn(br, ['--headless=new', '--user-data-dir=' + prof, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--window-size=900,420', 'about:blank'], { stdio: 'ignore' });
  let port = ''; for (let k = 0; k < 160 && !port; k++) { await wait(250); try { port = fs.readFileSync(portFile, 'utf8').split('\n')[0]; } catch (e) { } }
  let pg = null; for (let k = 0; k < 60 && !pg; k++) { try { pg = (await (await fetch('http://127.0.0.1:' + port + '/json')).json()).find(x => x.type === 'page'); } catch (e) { } await wait(250); }
  if (!pg) throw new Error('判定の窓が開けない');
  devPort = port;
  const ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const pend = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); const r = pend.get(d.id); if (r) { pend.delete(d.id); r(d.result); } };
  const send = (method, params) => new Promise(r => { const n = ++id; pend.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r && r.result ? r.result.value : undefined; };
  await send('Page.enable', {});
  await send('Page.addScriptToEvaluateOnNewDocument', { source: CROP + pieces.SILENCE + "try{localStorage.setItem('ssTemplates'," + JSON.stringify(tpl) + ");localStorage.removeItem('ssTplMode')}catch(e){}" });
  await send('Page.navigate', { url: 'http://127.0.0.1:' + P_PAGE + '/koushu-handan.html' });
  let ready = false; for (let k = 0; k < 120 && !ready; k++) { await wait(500); ready = await ev("document.readyState==='complete' && typeof window.ssTakeHandoff==='function'"); }
  if (!ready) throw new Error('本体が開けない（網につながっているか、config.json の site を見てください）');
  try { if (!SET.dora) throw new Error('組に dora_tiles が無い'); const dt = fs.readFileSync(SET.dora, 'utf8'); await ev(require('./lib/dora-reader.js') + ';window.__wrapDora(' + dt + ')'); } catch (e) { log('ドラの見本は使わない：' + e.message); }
  errSound = await encode('window.__errWav()');
  for (const k of ['key', 'hand', 'notgame']) { try { if (!(await ev("fetch('voice/gate/gate-err-" + k + ".m4a', { cache: 'no-store' }).then(function(r){ return r.ok })"))) throw new Error('無い'); errVoice[k] = await encode("window.__clipWav('voice/gate/gate-err-" + k + ".m4a')"); } catch (e) { log('断りの声が無い（' + k + '）：ブッ三回で代える'); } }   // 枠 597：断りは訳を言葉の声で返す（合言葉の中身は言わない）
  log('判定の窓の用意ができた（組：' + SET.title + '・' + SET.name + '）');
}
// 声が作れない時に返す音（低い三回のブッ）。ショートカットの「サウンドを再生」は字を鳴らせないので、音で分かる形にする
let errSound = null;
const errVoice = {};   // 枠 597：断りの言葉の声（key＝合言葉が違う・hand＝牌が読めない・notgame＝雀魂の画面でない）
// ブラウザの中の AAC への変換は、混じり物の無い無音があると振り切れた雑音を出す事がある。ごく小さい雑音を混ぜて変換し、戻して確かめる
async function encode(wavExpr) {
  const wavB64 = await ev('(async function(){ var x = await ' + wavExpr + '; window.__encSrc = x instanceof ArrayBuffer ? x : await x.arrayBuffer(); try { window.__encStat = window.__norm(window.__encSrc, true); } catch (e) { window.__encStat = { skip: String(e) }; } var u = new Uint8Array(window.__encSrc), s = ""; for (var i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s) })()');
  if (!wavB64) throw new Error('元の音を取れない');
  try { const st = JSON.parse(await ev('JSON.stringify(window.__encStat||{})')); if (st.skip) log('声の大きさ：測れない（' + st.skip + '）'); else log('声の大きさ（枠 598）：' + st.sec + '秒・最大 ' + st.peak + 'dB・平均 ' + st.rms + 'dB → 上げ ' + st.gain + 'dB' + (st.after ? '（最大 ' + st.after.peak + 'dB・平均 ' + st.after.rms + 'dB）' : '') + '／頭0.3秒 最大 ' + st.head.peak + 'dB・' + st.head.hz + 'Hz／尻0.3秒 最大 ' + st.tail.peak + 'dB・' + st.tail.hz + 'Hz'); } catch (e) { }
  for (const dither of [0.0006, 0.003]) {
    let r = null; try { r = await ev('window.__aacPhone(window.__encSrc, ' + dither + ')'); } catch (e) { }
    if (!r || !r.frames || !r.frames.length) continue;
    const out = m4a(r.frames.map(f => Buffer.from(f, 'base64')));
    const peak = await ev('window.__peak("' + out.toString('base64') + '")');
    if (typeof peak === 'number' && peak <= Math.min(1.05, r.src * 1.8 + 0.05)) return out;
    log('作った音が壊れていた（元の最大 ' + Math.round(r.src * 100) / 100 + '・できた音 ' + Math.round((peak || 0) * 100) / 100 + '）');
  }
  log('m4a が作れないので WAV のまま返す');
  return Buffer.from(wavB64, 'base64');
}
// 声の人柄と方言：何も足さなければ本体の「ランダム」を両方点けた時と同じ抽選。見出し X-Tone・X-Dialect・X-Taunt で固定もできる。文の道は執事・方言なし
const TONES = { butler: '執事', strategist: '軍師', blunt: 'ずんだ', lady: 'お嬢様', french: 'マダム', ichihime: '一姫', sensei: '先生' };
const DIALS = { miyazaki: '宮崎', hakata: '博多', osaka: '大阪', kyoto: '京都', aomori: '青森', okinawa: '沖縄', bushi: '武士', yoji: '幼児' };
const TAUNTS = { normal: 'ノーマル', dere: 'デレデレ', tsun: 'ツンツン' };
function headerWord(v) { let t = Buffer.from(String(v || ''), 'latin1').toString('utf8').trim(); try { t = decodeURIComponent(t); } catch (e) { } return t; }
function pickKey(word, table) { if (!word) return null; const w = word.toLowerCase(); for (const k of Object.keys(table)) if (w === k || word === table[k] || word.indexOf(table[k]) === 0) return k; return undefined; }
function voiceChoice(h) {
  const out = { tone: 'random', dial: 'random', taunt: 'normal', simple: false, bad: [] };
  for (const [head, key, table] of [['x-tone', 'tone', TONES], ['x-dialect', 'dial', DIALS], ['x-taunt', 'taunt', TAUNTS]]) {
    const w = headerWord(h[head]); if (!w) continue;
    if (key === 'tone' && /^(simple|シンプル)$/i.test(w)) { out.simple = true; out.tone = 'butler'; continue; }   // 枠 983（棚63）：シンプル（本体の人格の一番右と同じ一言・字と声。ランダムには入れない）
    if (key !== 'taunt' && /^(random|ランダム)$/i.test(w)) { out[key] = 'random'; continue; }
    if (key === 'dial' && /^(none|なし|無し)$/i.test(w)) { out.dial = ''; continue; }
    const k = pickKey(w, table); if (k) out[key] = k; else out.bad.push(head + '=' + w.slice(0, 20));
  }
  return out;
}
const comboName = v => (TONES[v.t] || v.t || 'なし') + '・' + (v.d ? DIALS[v.d] || v.d : '方言なし') + (v.tn && v.tn !== 'normal' ? '・' + TAUNTS[v.tn] : '');
async function setVoice(choice, simple) {
  const c = choice || { tone: 'butler', dial: '', taunt: 'normal' };
  await ev('(function(){ localStorage.setItem("koushu_simple", "' + (simple ? 1 : 0) + '"); localStorage.setItem("koushu_rand_tone", "' + (c.tone === 'random' ? 1 : 0) + '"); localStorage.setItem("koushu_rand_dial", "' + (c.dial === 'random' ? 1 : 0) + '"); window.__setVoice(' + JSON.stringify(c.tone === 'random' ? 'butler' : c.tone) + ', ' + JSON.stringify(c.dial === 'random' ? '' : c.dial) + ', ' + JSON.stringify(c.taunt) + '); return 1 })()');
}
async function advise(buf, type, wantVoice, choice, silent, noState, simple) {
  const t0 = Date.now();
  const url = 'data:' + type + ';base64,' + buf.toString('base64');
  let c = JSON.parse(await ev('window.__crop(' + JSON.stringify(url) + ',1,' + JSON.stringify(SET.K) + ')'));
  if (!c.hand) { const d = JSON.parse(await ev('window.__crop(' + JSON.stringify(url) + ',-1,' + JSON.stringify(SET.K) + ')')); if (d.hand) c = d; }
  if (!c.hand) { const bx = await ev('window.__box(' + JSON.stringify(url) + ')'); if (bx) { for (const t of [1, -1]) { const d = JSON.parse(await ev('window.__crop(' + JSON.stringify(url) + ',' + t + ',' + JSON.stringify(SET.K) + ',' + bx + ')')); if (d.hand) { c = d; log('写真の帯を落として読んだ（' + bx + '）'); break; } } } }   // 枠 593：写真アプリで開いた画面（上下・左右の帯）は、帯を落とした四角で読み直す。前の読みは変えない
  if (!c.hand) { log('手牌の列が見えない（' + c.size + '・白 ' + c.white + '・13枚目 ' + c.pale + '）'); return { ok: false, text: '手牌が見つかりません。局の始まりの画面でもう一度叩いてください。' }; }
  if (c.above >= 0.4) { log('麻雀の局の画面でない（手牌の上の明るさ ' + c.above + '・' + c.size + '）'); return { ok: false, text: '麻雀の局の画面ではないようです。局の画面で押してください。' }; }   // 枠 597
  await setVoice(wantVoice && !silent ? choice : null, !!simple);   // 枠 625：マスコットだけの時は声を作らない。枠 983：シンプルかどうかは毎回 koushu_simple に書く（窓の記憶は頼みをまたいで残る）
  await ev('window.__ADVBLOB=null; window.__ADVFAIL=null; window.__ADVLACK=[]; window.__ADV=null; window._lastA=null; window._ssLastDora=null; var p=document.getElementById("ssDoraPick"); if(p) p.style.display="none"; window.ssTakeHandoff(' + JSON.stringify(c.strip) + ',' + JSON.stringify(c.dora) + '); 1');
  let judged = false, noDora = false;
  for (let k = 0; k < 48 && !judged; k++) {
    await wait(250);
    const o = JSON.parse(await ev('(function(){var p=document.getElementById("ssDoraPick");return JSON.stringify({j:!!window._lastA,pick:!!(p&&getComputedStyle(p).display!=="none")})})()') || '{}');
    if (o.j) judged = true;
    else if (o.pick && !noDora) { noDora = true; await wait(800); await ev('(function(){var p=document.getElementById("ssDoraPick");if(p)p._guard=false;window._ssAutoVoice=true;try{window.ssDoraPicked(null)}finally{window._ssAutoVoice=false}return 1})()'); }
  }
  let adv = ''; for (let k = 0; judged && k < 20 && !adv; k++) { await wait(150); adv = await ev('window.__ADV||""'); }
  if (simple && judged) { const sl = await ev('window._simpleLine||""'); if (sl) adv = sl; }   // 枠 983（棚63）：シンプルの字は本体の _simpleLine をそのまま返す
  const info = JSON.parse(await ev('JSON.stringify({v:window._lastA?window._lastA.verdict:null,tiles:(window.ssRecog||[]).map(function(r){return r.key}).join(" ")})') || '{}');
  if (judged && info.v && !noState) mascotLive.setState(mascot.verdictToState(info.v));   // 判定が出たら次の切れから替わる
  let voice = null, voiceMs = 0, combo = '';
  if (wantVoice && judged && !silent) {
    try { combo = simple ? 'シンプル' : comboName(JSON.parse(await ev('window.__getVoice()'))); } catch (e) { }
    log('声の組：' + combo + (choice.bad.length ? '（読めない指定 ' + choice.bad.join(' ') + '）' : ''));
    const v0 = Date.now(); let st = '';
    for (let k = 0; k < 100 && !st; k++) { st = await ev('window.__ADVBLOB ? "ok" : window.__ADVFAIL ? "fail " + window.__ADVFAIL : ""'); if (!st) await wait(100); }
    if (st === 'ok') { try { voice = await encode('Promise.resolve(window.__ADVBLOB)'); } catch (e) { log('声を m4a にできない：' + e.message); } }
    else log('本体の声をつなげない：' + (st || '時間切れ'));
    voiceMs = Date.now() - v0;
  }
  await ev('(function(){try{window.ssStopVoices()}catch(e){}return 1})()');
  log('画像 ' + c.size + '・' + buf.length + 'B／読み：' + info.tiles + '／判定：' + info.v + (noDora ? '／ドラなし' : '') + '／' + (Date.now() - t0) + 'ms' + (voice ? '／声 ' + voice.length + 'B・' + voiceMs + 'ms' : ''));
  if (!judged || !info.v) return { ok: false, text: '手牌が読めませんでした。' };
  const head = info.v === 'attack' ? '攻め。' : info.v === 'defend' ? '守り。' : '';
  return { ok: true, text: adv || head, voice, combo, silent: !!silent };
}
// ---- 受け口（抜け道に出るのはここだけ） ----
const mascotLive = new mascot.Live();
const mascotRoute = mascot.makeRoute({ live: mascotLive, dir: MASCOT_DIR, modeFile: MODEF, picKey: PIC_KEY, log: m => log(m) });
// 枠 709：受付の合図を知らせ方ごとに（小窓のある時は絵を「判定中」へ・声だけ／文だけは自分の知らせの題へ短い一通。返す物は変えない）
const ackSignal = require('./lib/ack-signal.js').makeAck({ live: mascotLive, topicFile: path.join(DATA, 'notify-topic.txt'), base: NTFY_BASE, log: m => log(m) });
const SILENT_M4A = mascot.silentM4a();
// 枠 638：知らせ方の三択を本体の設定から受ける（ntfy の題 <TOPIC>-mode。20秒おき・落ちても受け口は止めない）
const modeWatch = new ntfyLib.ModeWatcher({ topic: TOPIC, key: KEY, base: NTFY_BASE, getMode: () => mascotRoute.mode(), setMode: m => mascotRoute.setMode(m, '（本体の設定から）'), tFile: path.join(DATA, 'mascot-mode-t.txt'), log: m => log(m), pollMs: Number(env.PHONE_GATE_MODE_POLL_MS) || 20000 });
const api = http.createServer((q, res) => {
  const say = (code, text) => { if (res.writableEnded) return; res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Gate': '1' }); res.end(text); };
  const from = q.headers['cf-connecting-ip'] ? '外' : 'このパソコンの中';
  let p = q.url.split('?')[0]; try { p = decodeURIComponent(p); } catch (e) { }
  p = '/' + p.split('').filter(c => c.charCodeAt(0) > 32).join('').split('/').filter(Boolean).join('/');   // 番地の後ろの空白・改行・余分な / は通す
  if (q.url === '/ping') { q.resume(); return say(200, 'ok'); }
  if (mascotRoute(q, res, p)) return;   // 枠 625：/mascot 以下（頁・知らせ方・生の目録・切れ）。合言葉は要らないが、判定の中身は出さない
  if (p === '/' && q.method === 'POST') p = '/advice';   // iPhone のショートカットは番地だけへ POST しても通す
  const xv = String(q.headers['x-voice'] || '').trim().toLowerCase();
  // 枠 642：ショートカットが付ける X-Notify-Mode（both／voice／mascot／none）。合言葉が通った頼みだけ、noneMode・wantVoice を決めるより前に替える（無い・外の値は前のまま）
  if (p === '/advice' || p === '/advice-voice') {
    const xm = String(q.headers['x-notify-mode'] || '').trim().toLowerCase();
    if (['both', 'voice', 'mascot', 'none'].includes(xm) && q.method === 'POST' && keyOk(String(q.headers['x-key'] || '').trim()) && mascotRoute.mode() !== xm) mascotRoute.setMode(xm, '（ショートカットから）');
  }
  const noneMode = mascotRoute.mode() === 'none';   // 枠 641：声もマスコットも無し（文だけ）。声は作らず、文を 200 で返す（断りも文）。目録は替えない
  const wantVoice = !noneMode && (p === '/advice-voice' || (p === '/advice' && xv !== '0' && xv !== 'no' && xv !== 'text')); // 枠 593：X-Voice が無ければ声で返す（文は X-Voice: 0 の時だけ。配るショートカットは音を鳴らすので、文だと短い音で終わる）
  if (p === '/advice-voice') p = '/advice';
  let combo = '';
  const sound = b => { if (res.writableEnded) return; if (combo) res.setHeader('X-Voice-Combo', encodeURIComponent(combo)); const wav = b.slice(0, 4).toString() === 'RIFF'; res.writeHead(200, { 'Content-Type': wav ? 'audio/wav' : 'audio/mp4', 'Content-Disposition': 'inline; filename="advice.' + (wav ? 'wav' : 'm4a') + '"', 'Content-Length': b.length, 'Cache-Control': 'no-store', 'X-Gate': '1' }); res.end(b); };
  const fail = (code, text) => { const kind = /合言葉/.test(text) ? 'key' : /局の画面ではない/.test(text) ? 'notgame' : /手牌|牌が/.test(text) ? 'hand' : ''; const snd = (kind && errVoice[kind]) || errSound; if (wantVoice && snd) { log('声の道の失敗（' + (kind && errVoice[kind] ? '断りの声 ' + kind : 'ブッ三回') + 'を返した）：' + text); return sound(snd); } say(code, text); };
  if (p !== '/advice') { q.resume(); log('道の違う頼み（' + q.method + '・' + from + '）'); return say(404, 'パソコンには届きましたが、番地の後ろが違います。番地だけか、番地のすぐ後に /advice と打ってください。'); }
  if (q.method !== 'POST') { q.resume(); log('送り方の違う頼み（' + q.method + '・' + from + '）'); return say(405, 'パソコンには届きましたが、送り方が違います。URL の内容を取得の方法を POST にしてください。'); }
  if (!keyOk(String(q.headers['x-key'] || '').trim())) { q.resume(); log('合言葉の無い／違う頼みを断った（' + from + '）'); return fail(403, q.headers['x-key'] ? '合言葉が違います。控えの頁の合言葉を貼り直してください。' : '合言葉がありません。ヘッダに、キー X-Key、値に合言葉を足してください。'); }
  // 枠 703：合言葉が通った直後、判定を待たずに小窓の絵を「判定中」へ先に閉める（音なし）。小窓のある知らせ方（声＋マスコット・マスコットだけ）の時だけ。判定が来なければ絵の側が 20 秒で準備中へ戻す
  //   枠 709：声だけ・文だけの時も、使う人自身の知らせ（notify-topic.txt の題）へ短い一通を待たずに投げる（ショートカットが受け取る物は変えない）
  ackSignal(mascotRoute.mode());
  const parts = []; let n = 0, over = false;
  q.on('data', d => { n += d.length; if (n > MAX) { over = true; say(413, '画像が大きすぎます。'); q.destroy(); } else parts.push(d); });
  q.on('end', async () => {
    if (over) return;
    let b = Buffer.concat(parts);
    if (String(q.headers['content-type'] || '').indexOf('multipart/') === 0) { const i = [b.indexOf(Buffer.from([0x89, 0x50, 0x4e, 0x47])), b.indexOf(Buffer.from([0xff, 0xd8, 0xff]))].filter(x => x >= 0); if (i.length) b = b.subarray(Math.min(...i)); }
    const type = b[0] === 0x89 && b[1] === 0x50 ? 'image/png' : b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : '';
    if (!type) { log('画像でない頼み（' + b.length + 'B・' + from + '）'); return fail(415, b.length ? '画像が届いていません。本文を要求はファイルにして、変換されたイメージを選んでください。' : '中身が空で届きました。本文を要求はファイルにして、変換されたイメージを選んでください。'); }
    saveShot(b, type);
    try { if (!fs.existsSync(DONEF)) { fs.writeFileSync(DONEF, new Date().toISOString()); log('iPhone からの最初の頼みが届いた（設定済みにした）'); } } catch (e) { }
    if (busy) return fail(429, '前の判定の最中です。');
    busy = true;
    try { log('受けた（' + from + '）'); const vc = voiceChoice(q.headers); const r = await Promise.race([advise(b, type, wantVoice, wantVoice ? vc : null, wantVoice && mascotRoute.mode() === 'mascot', noneMode, vc.simple), wait(25000).then(() => ({ ok: false, text: '時間がかかりすぎました。' }))]); if (wantVoice) { combo = r.combo || ''; if (!r.ok) mascotLive.setState('matsu'); if (r.voice) sound(r.voice); else if (r.ok && r.silent) { log('マスコットだけ：無音の m4a を返した'); sound(SILENT_M4A); } else fail(500, r.text || '声が作れませんでした。'); } else say(200, r.text || '助言の文が作れませんでした。局の始まりの画面でもう一度叩いてください。'); }
    catch (e) { log('判定で誤り ' + (e && e.message)); fail(500, 'パソコンで誤りが出ました。'); }
    busy = false;
  });
});
api.requestTimeout = 60000;
// ---- 今の番地を「使う人自身の」秘密の gist に置く（番地は起こすたびに変わる） ----
//   書く手：トークン（config の githubToken か環境変数 GITHUB_TOKEN・gist の権限だけ）があれば GitHub の API、無ければ gh CLI。
//   gist の番号は data/gist.json に控える。config の gistId を書けば、その gist を使う（別のパソコンへ移した時など）。
async function ghApi(method, url, body) {
  if (TOKEN) {
    const r = await fetch(GH_BASE + url, { method, headers: { Authorization: 'Bearer ' + TOKEN, Accept: 'application/vnd.github+json', 'User-Agent': 'mahjong-phone-gate', 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error('GitHub が ' + r.status + ' を返した');
    return r.json();
  }
  return JSON.parse(cp.execFileSync('gh', ['api', '-X', method, url, '--input', '-'], { input: JSON.stringify(body), encoding: 'utf8', timeout: 60000, windowsHide: true }));
}
async function putAddress(text) {
  let g = null; try { g = JSON.parse(fs.readFileSync(GISTF, 'utf8')); } catch (e) { }
  const gname = (g && typeof g.raw === 'string' && /\/raw\/([^/?#]+)$/.exec(g.raw) || [])[1] || GIST_FILE;   // 枠 629：前からの gist は控えの raw の名（addr.txt 等）へ書く（ショートカットが読む名を替えない）
  const files = { [gname]: { content: text } };
  if (!g && CFG.gistId) { const r = await ghApi('GET', 'gists/' + CFG.gistId); g = { id: r.id, raw: 'https://gist.githubusercontent.com/' + r.owner.login + '/' + r.id + '/raw/' + GIST_FILE }; fs.writeFileSync(GISTF, JSON.stringify(g)); writeAppSetting(); notifyAppSetting(); }
  if (!g) {
    const r = await ghApi('POST', 'gists', { public: false, description: 'mahjong phone gate address', files });
    g = { id: r.id, raw: 'https://gist.githubusercontent.com/' + r.owner.login + '/' + r.id + '/raw/' + GIST_FILE };
    fs.writeFileSync(GISTF, JSON.stringify(g)); writeAppSetting(); notifyAppSetting();   // 枠 655：gist ができたら本体へ貼る字にも g を足す
    log('番地を置く秘密の gist を新しく作った（拾う先は控えの頁か data/gist.json の raw）');
  } else await ghApi('PATCH', 'gists/' + g.id, { files });
  return g;
}
function findCloudflared() {
  const list = [CFG.cloudflared, env.PHONE_GATE_CLOUDFLARED, path.join(HERE, 'cloudflared.exe'), path.join(HERE, 'cloudflared'), '/opt/homebrew/bin/cloudflared', '/usr/local/bin/cloudflared'];
  return list.find(x => x && fs.existsSync(x)) || 'cloudflared';   // 無ければ PATH の cloudflared
}
let addr = '', bad = 0;
async function checkTunnel() {   // 3分おき。外からの道が3回続けて通じなければ抜け道を開き直す（番地は変わる）
  if (!addr || closing) return;
  let ok = false; try { const r = await fetch(addr + '/ping', { signal: AbortSignal.timeout(20000) }); ok = r.headers.get('x-gate') === '1'; } catch (e) { }
  if (ok) { if (bad) log('抜け道がまた通じた'); bad = 0; return; }
  bad++; log('抜け道が外から通じない（' + bad + '回目）');
  if (bad >= 3) { bad = 0; addr = ''; try { tunnel.kill(); } catch (e) { } }
}
// ---- 枠 630：番地が替わるたび、使う人自身の知らせ（data/notify-topic.txt の ntfy の題）へ /mascot の URL を送る。題は記録に出さない・無ければ何もしない ----
const NOTIFYF = path.join(DATA, 'notify-topic.txt');
let notifiedAddr = '';
async function notifyMascot(a) {
  let t = ''; try { t = fs.readFileSync(NOTIFYF, 'utf8').replace(/^﻿/, '').trim(); } catch (e) { return; }
  if (!t || a === notifiedAddr) return;
  const url = a + '/mascot';
  for (let i = 0; i < 3 && !closing; i++) {
    try {
      const r = await fetch(NTFY_BASE + '/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: t, title: 'マスコットの頁（番地が替わった）', message: url, click: url, tags: ['cat'] }), signal: AbortSignal.timeout(15000) });
      if (r.ok) { notifiedAddr = a; log('マスコットの頁の URL を知らせへ送った'); return; }
    } catch (e) { }
    await wait(5000);
  }
  log('マスコットの頁の URL を知らせへ送れなかった');
}
// ---- 枠 658：本体へ一度だけ貼る字を、使う人自身の知らせ（notify-topic.txt の題）へ一通送る。押す先の URL は付けない（ntfy の iOS は押すと本文が写る）。
//   字が替わった時（作り直し・入れ直し）にも送り、同じ字は二度送らない（送った字の sha256 を data/app-setting-sent.txt に控える。字そのものは記録に書かない） ----
const APPSENTF = path.join(DATA, 'app-setting-sent.txt');
let appSending = false;
async function notifyAppSetting() {
  if (appSending) return;
  let t = ''; try { t = fs.readFileSync(NOTIFYF, 'utf8').replace(/^\uFEFF/, '').trim(); } catch (e) { return; }
  if (!t) return;
  const a = appSetting(), h = crypto.createHash('sha256').update(a).digest('hex');
  let sent = ''; try { sent = fs.readFileSync(APPSENTF, 'utf8').trim(); } catch (e) { }
  if (sent === h) return;
  appSending = true;
  try {
    for (let i = 0; i < 3 && !closing; i++) {
      try {
        const r = await fetch(NTFY_BASE + '/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: t, title: '配牌攻守判定のマスコットに貼る字', message: a }), signal: AbortSignal.timeout(15000) });
        if (r.ok) { try { fs.writeFileSync(APPSENTF, h); } catch (e) { } log('本体へ貼る字を知らせへ送った（' + r.status + '）'); return; }
      } catch (e) { }
      await wait(5000);
    }
    log('本体へ貼る字を知らせへ送れなかった');
  } finally { appSending = false; }
}
function openTunnel() {
  if (env.PHONE_GATE_FAKE_TUNNEL) { const fk = new (require('events'))(); tunnel = { stdout: fk, stderr: new (require('events'))(), on() { }, kill() { } }; setTimeout(() => fk.emit('data', env.PHONE_GATE_FAKE_TUNNEL), 500); }   // 試し用：本物の抜け道を起こさず、決めた番地が開いた事にする
  else {
  tunnel = cp.spawn(findCloudflared(), ['tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:' + P_API], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  tunnel.on('error', e => log('cloudflared を起こせない（' + e.message + '）。README の「cloudflared」を見てください'));
  }
  let got = false;
  const see = d => { const m = String(d).match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/); if (m && !got) { got = true; log('抜け道が開いた'); PUB.set(m[0]); PUB.tick(); notifyMascot(m[0]); notifyAppSetting(); if (GIST_ON()) { const put = async () => { if (closing) return; try { await putAddress(m[0]); log('今の番地を自分の秘密の gist にも置いた'); } catch (e) { log('番地を gist に置けない（60秒後にやり直す）：' + String(e.message).split('\n')[0].slice(0, 120)); setTimeout(put, 60000); } }; put(); } addr = m[0]; bad = 0; } };
  tunnel.stdout.on('data', see); tunnel.stderr.on('data', see);
  if (tunnel.on) tunnel.on('exit', c => { if (closing) return; log('抜け道が閉じた（' + c + '）。20秒後に開き直す'); setTimeout(openTunnel, 20000); });
}
// ---- 設定の控えの頁（家の中の網だけ・30分で閉じる） ----
const LOOP = !!env.PHONE_GATE_SETUP_LOOPBACK;   // 試し用：控えの頁を 127.0.0.1 に出す
const PRIVATE = a => /^(::ffff:)?(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(a || '') || (LOOP && /^(::ffff:)?127\./.test(a || ''));
let setupOpen = false;
function openSetup() {
  if (setupOpen) return log('控えの頁はもう開いている');
  const lan = Object.values(os.networkInterfaces()).flat().filter(a => a && a.family === 'IPv4' && !a.internal && PRIVATE(a.address)).map(a => a.address)[0] || (LOOP ? '127.0.0.1' : '');
  if (!lan) return log('家の中の網の番号が無いので、控えの頁は出さない');
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const srv = http.createServer((q, res) => {
    if (!PRIVATE(q.socket.remoteAddress) || q.headers['cf-connecting-ip']) { res.writeHead(403); return res.end(); }
    let g = {}; try { g = JSON.parse(fs.readFileSync(GISTF, 'utf8')); } catch (e) { }
    const copyBtn = require('./lib/copy-btn.js'), copy = (v, n) => copyBtn.html(v, n);   // 枠 659：写せた時だけ「写した」・http では入力欄を選んで execCommand
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ショートカットの控え</title><body style="font-family:sans-serif;padding:12px">'
      + '<h3>設定の字（これ一つだけ）</h3><p id="setting" style="word-break:break-all;font:16px monospace">' + esc(SETTING) + '</p>' + copy(SETTING, 'setting')
      + '<p>ショートカットの一つ目に「テキスト」を置いてこの字を貼る。<br>・題＝「:」で分けた前の方（「テキストを分割」の1つ目）<br>・合言葉＝先頭の「題:」を取り除いた残り（X-Key に入れる）<br>・番地を拾う先＝ https://ntfy.sh/（題）/raw?poll=1&amp;since=latest</p>'
      + (() => { const a = appSetting(); return '<h3>本体へ一度だけ貼る字</h3><p id="app-setting" style="word-break:break-all;font:16px monospace">' + esc(a) + '</p>' + copy(a, 'app-setting') + '<p>本体の「マスコット」を押すと開く欄にこの字を貼る（判定のたびに絵が替わる）。</p>'; })()
      + (GIST_ON() ? '<h3>前からの gist の道（今まで通りも動く）</h3><p style="word-break:break-all;font:14px monospace">' + esc((() => { try { return JSON.parse(fs.readFileSync(GISTF, 'utf8')).raw || ''; } catch (e) { return '（まだ無い）'; } })()) + '</p>' : '')
      + '<p>この字は人に見せないでください。</p>' + copyBtn.script());
  });
  setupOpen = true; srv.on('error', e => { setupOpen = false; log('控えの頁を開けない：' + e.message); });
  srv.listen(P_SETUP, lan, () => { const url = 'http://' + lan + ':' + P_SETUP + '/'; log('設定の控えの頁（家の中だけ・30分）：' + url); try { fs.writeFileSync(path.join(DATA, 'setup-url.txt'), url); } catch (e) { } try { console.log('\niPhone のカメラでこの QR を読むと控えの頁が開きます（家の Wi-Fi の中だけ）：\n\n' + qrText.render(url) + '\n\n' + url + '\n'); log('黒い窓に QR を出した'); } catch (e) { log('QR を出せなかった：' + e.message); } });
  setTimeout(() => { srv.close(); setupOpen = false; try { fs.rmSync(path.join(DATA, 'setup-url.txt'), { force: true }); } catch (e) { } log('設定の控えの頁を閉じた（受け口はそのまま動く）'); }, 30 * 60000);
}
async function bye() {
  if (closing) return; closing = true;
  try { tunnel && tunnel.kill(); } catch (e) { }
  try { modeWatch.stop(); } catch (e) { }
  keepAwake.stop();
  await closeBrowser();   // 判定の窓を子まで閉じる（親だけ止めると子が残る）
  try { edge && edge.kill(); } catch (e) { }
  if (!has('--no-tunnel') && !has('--local')) { try { await Promise.race([PUB.off(), wait(45000)]); } catch (e) { } }
  if (!has('--no-tunnel') && !has('--local') && GIST_ON() && fs.existsSync(GISTF)) { try { await Promise.race([putAddress('off'), wait(15000)]); } catch (e) { } }
  process.exit(0);
}
process.on('SIGINT', bye); process.on('SIGTERM', bye); process.on('SIGHUP', bye);
const STOPF = path.join(DATA, 'stop.txt'), SETUPF = path.join(DATA, 'setup-on.txt');
// ---- 枠 660：受け口がもう動いている（このパソコンの口 P_API が答える）時は二つ目を立てない。--setup なら動いている受け口へ控えの頁を頼み（setup-on.txt）、
//   その URL（setup-url.txt）の QR をこの窓に出して終了コード 3 で終わる（start-gate.cmd／.command は 3 で起こし直さない）。動いている受け口は止めない ----
function gateRunning() { return new Promise(r => { const q = http.get({ host: '127.0.0.1', port: P_API, path: '/', timeout: 2000 }, x => { x.resume(); r(true); }); q.on('timeout', () => { q.destroy(); r(false); }); q.on('error', () => r(false)); }); }
async function handSetup() {
  const UF = path.join(DATA, 'setup-url.txt');
  if (has('--setup')) {
    const before = (() => { try { return fs.statSync(UF).mtimeMs; } catch (e) { return 0; } })();
    fs.writeFileSync(SETUPF, String(Date.now()));
    let url = '';
    for (let i = 0; i < 20 && !url; i++) { await wait(500); try { const st = fs.statSync(UF); if (st.mtimeMs > before || (!fs.existsSync(SETUPF) && st.mtimeMs)) url = fs.readFileSync(UF, 'utf8').trim(); } catch (e) { } }
    if (url) { console.log('\n受け口はもう動いています（止めていません）。動いている受け口が控えの頁を開きました。\niPhone のカメラでこの QR を読むと控えの頁が開きます（家の Wi-Fi の中だけ・30分）：\n\n' + qrText.render(url) + '\n\n' + url + '\n'); log('受け口はもう動いていたので、控えの頁を頼んで QR を窓に出した'); }
    else { console.log('\n受け口はもう動いています（止めていません）。控えの頁の URL を受け取れませんでした。家の Wi-Fi に繋がっているか確かめて、もう一度開いてください。\n'); log('受け口はもう動いていた。控えの頁の URL を受け取れなかった'); }
  } else { console.log('\n受け口はもう動いています。二つ目は立てません。\n'); log('受け口はもう動いていたので、二つ目は立てずに終わる'); }
  process.exit(3);
}
(async () => {
  if (await gateRunning()) return handSetup();
  fs.rmSync(STOPF, { force: true });
  await new Promise((r, j) => { page.once('error', j); page.listen(P_PAGE, '127.0.0.1', r); });
  await openJudge();
  await new Promise((r, j) => { api.once('error', j); api.listen(P_API, '127.0.0.1', r); });
  log('受け口を開けた（このパソコンの中 ' + P_API + '）');
  keepAwake.start(log);
  try { await autostart.once(HERE, DATA, log); } catch (e) { log('自動の始まりの問いで誤り：' + e.message); }
  if (!has('--no-tunnel') && !has('--local')) { openTunnel(); setInterval(checkTunnel, 180000); setInterval(() => PUB.tick(), 15000); modeWatch.start(); }
  setInterval(() => { if (fs.existsSync(SETUPF)) { fs.rmSync(SETUPF, { force: true }); openSetup(); } }, 2000);
  if (has('--setup') || (has('--auto-setup') && !fs.existsSync(DONEF))) openSetup();
  edge.on('exit', () => { if (!closing) { log('判定の窓が閉じたので終わる'); bye(); } });
  setInterval(() => { if (fs.existsSync(STOPF)) { fs.rmSync(STOPF, { force: true }); log('止める札があったので終わる'); bye(); } }, 2000);
})().catch(async e => { log('誤り ' + (e && e.message || e)); closing = true; await closeBrowser(); try { edge && edge.kill(); } catch (x) { } process.exit(1); });
