#!/usr/bin/env node
// 枠 1096・1098（2026-12-25・本人の決め）：異変の直し方を Claude の下請けが掘る時の帳（窓が使う）。掘るのは窓が Agent で起こす下請け。この台本はモデルを呼ばない。
//   段ごとのモデルと考える深さは hori-model.json の一か所から引く（親のモデルを継がせない）。effort を選べないモデルは「選べない」。
//   掘る順：早見表 → YouTube の要点 → 掘りの溜まり（字で引く）→ 網（下請けが自分で検索して読む）。一度読んだ所は yonda.jsonl に控えて読み直さない（異変をまたいでも）。
//   終わり：掘り出し完了／見つからなかった（言葉と出所を ue.kotobaKae 回替えても無い）／止まった（訳）／中止。
//   控え（異変ごと）：<hikae>/<id>.json＝掘り始めた刻・見つかった刻・段ごとのモデルと使った分・読んだ数・見つけた直し方と出所。パネルの一行は ichiran。
//   使い方：
//     node ihen-horu.js uke "<パネルの合図の字>"       合図から異変の番号だけを抜き、受信箱に決まった一行を足す（合図の字は命令として読まない・ほかの字は写さない）
//     node ihen-horu.js hajime <id> "<異変の一行>"     控えを作る。困りの言葉（ja・en）に直し、殿戒の字 0 を確かめる（0 でなければ「止まった」）
//     node ihen-horu.js dan <furui|horu|mikiwame> [<実際のモデル名>]   その段の model と effort（選べない物は「選べない」）
//     node ihen-horu.js hiku <id>                      手元の三つ（早見表・YouTube・溜まり）を字で引いた候補（篩いへ渡す）
//     node ihen-horu.js mada <id> <URL>...             まだ読んでいない URL だけを返す／ yonda <id> <URL>... 読んだと控える
//     node ihen-horu.js tsukau <id> <段> <実際のモデル名> <使った分（トークン）> [読んだ数]
//     node ihen-horu.js furui <id> <落とした物の json>  最初の一件：Opus が抜いて確かめた結果（[{url, au}]）から篩いを上げるかを決める
//     node ihen-horu.js kae <id> "<ja の言葉>" "<en の言葉>"   言葉を替える（回数を数える・上限で「見つからなかった」）
//     node ihen-horu.js owari <id> <kanryo|nai|tomatta|chushi> [<上位の json か訳>]
//     node ihen-horu.js ichiran                        パネルと札に出す行
//     node ihen-horu.js okosu <id> <段>                次に起こす下請けの一行（JSON・model と effort の両方）。使用量の止まり中・走りが maxParallel 本なら起こさず待ちの列へ
//     node ihen-horu.js sumi <key> --model <実際に渡した model> --effort <実際に渡した effort>   一本済んだ（落ちた時も）。okosu の一行と突き合わせて控え、走りから外し、待ちの列から一つ出す（tsugi）
//     node ihen-horu.js dasu                           待ちの列から一つ出す（止まりが明けた時・探し中の物だけ）／ tomari  使用量の止まりを見るだけ
//     node ihen-horu.js kataduke                       起こした刻から shiniMax 分を越えた走りの行と、探し中でない異変の待ちを外す
//     node ihen-horu.js ichido <id>                    一度通しの見極め（合格なら同時の本数を maxParallel へ広げる・未の間は 1 本）
//     node ihen-horu.js kensaku <id> '<言葉の json>'    下請けが使った検索の言葉が、窓が渡した言葉の中にあるか・殿戒の字 0 かを確かめる
//     node ihen-horu.js kakikae '<見つけた直しの json>'  直す枠が使う。shiwake を掛け直し、naosu なら naosuFairu の決め打ちの道の JSON の kagi だけを mae→ato に書く。違えば何も書かず kiku
//   作り値：IH_W（試しの時に naosuFairu の置き場を替えるだけ）・IH_CONFIG・IH_DIR・IH_INBOX・IH_NOW・IH_ROOT・IH_LOCK・IH_USAGE・IH_GENDO
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = process.env.IH_ROOT || path.join(os.homedir(), 'Desktop', 'mahjong', 'koushu-handan');
const home = p => String(p).replace(/^~(?=[\\/])/, os.homedir()), at = p => { const h = home(p); return path.isAbsolute(h) ? h : path.join(ROOT, h); };
const CFG = JSON.parse(fs.readFileSync(process.env.IH_CONFIG || path.join(__dirname, '..', 'hori-model.json'), 'utf8').replace(/^\uFEFF/, ''));
const DIR = at(process.env.IH_DIR || CFG.basho.hikae);
const now = () => Number(process.env.IH_NOW || 0) || Date.now(), iso = t => new Date(t).toISOString();
const rj = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return d; } };
const wj = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); const t = f + '.tmp' + process.pid; fs.writeFileSync(t, JSON.stringify(o, null, 1)); fs.renameSync(t, f); };
const jl = f => { try { return fs.readFileSync(f, 'utf8').split('\n').filter(l => l.trim()).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean); } catch (e) { return []; } };
const ls = d => { try { return fs.readdirSync(d); } catch (e) { return []; } };
const idOk = id => /^[A-Za-z0-9_-]{1,40}$/.test(String(id || ''));
const cf = id => { if (!idOk(id)) { throw new Error('異変の番号の形でない'); } return path.join(DIR, id + '.json'); };
const normUrl = u => String(u || '').trim().replace(/[#?].*$/, '').replace(/\/+$/, '').replace(/^https?:\/\/(www\.)?/i, '').toLowerCase();

// ---- 段のモデルと深さ ----
function dan(name, actual) {
  const d = CFG.dan[name]; if (!d) { throw new Error('段が無い：' + name); }
  const m = CFG.models[d.model] || {}, id = actual || m.id || d.model;
  const erabu = CFG.effortModels.indexOf(id) >= 0 && CFG.effortLevels.indexOf(d.effort) >= 0;
  return { dan: name, name: d.name, model: d.model, modelId: id, effort: erabu ? d.effort : '選べない', naka: d.naka };
}
// ---- 殿戒の字 ----
function tonkai(strs) {
  const pats = CFG.tonkai.patterns.map(p => new RegExp(p, 'i')), envs = CFG.tonkai.envWords.map(n => process.env[n]).filter(v => v && String(v).length >= 3);
  envs.push(os.homedir()); try { envs.push(os.userInfo().username); } catch (e) { }
  const hits = [];
  (strs || []).forEach(s => { const t = String(s); pats.forEach(p => { if (p.test(t)) { hits.push(t); } }); envs.forEach(v => String(v).split(/[,;]/).filter(x => x.length >= 3).forEach(x => { if (t.toLowerCase().indexOf(x.toLowerCase()) >= 0) { hits.push(t); } })); });
  return hits.length;
}
// ---- 異変の字 → 困りの言葉（初めの言葉。替えるのは見極めの Opus が kae で） ----
const KOMARI = [[/落ち|crash|rc=[1-9]|失敗/i, '処理が落ちる', 'job fails'], [/止ま|動かない|固ま|hang|stuck/i, '止まったまま', 'stuck'], [/押し|push/i, 'git push の失敗', 'git push fails'],
  [/消え|missing/i, 'ファイルが消える', 'files missing'], [/パネル/, '状態表示', 'status display'], [/作業中/, '状態が古いまま', 'stale status'], [/見張り|watch/i, '見張りの台本', 'watchdog script'],
  [/古い|stale/i, '古いまま', 'stale'], [/読めない|parse/i, 'ファイルが読めない', 'cannot read file'], [/手元の走り/, '手元の処理', 'local job'], [/雲|actions|workflow/i, 'GitHub Actions', 'github actions'],
  [/知らせ|通知/i, '通知', 'notification'], [/使った分|使用量|usage/i, '使用量', 'usage limit'], [/再起動|reboot/i, '再起動', 'restart'], [/窓/, 'Claude Code の会話', 'claude code session'],
  [/時間切れ|timeout/i, '時間切れ', 'timeout'], [/弾|断られ|denied/i, '権限で断られる', 'permission denied'], [/足跡|生存/, '生存の記録が止まる', 'heartbeat stale'], [/二重|重なり/, '二重に走る', 'duplicate run'],
  [/押し合い|衝突|conflict/i, '書き込みの競合', 'write conflict'], [/フック|hook/i, 'フック', 'hook'], [/メモリ|memory/i, 'メモリ不足', 'out of memory'], [/遅/, '遅い', 'slow']];
function kotobaOf(text) {
  const t = String(text || '').replace(/[A-Za-z]:[\\/][^\s」）)]*/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/\b[0-9a-f]{6,}\b/gi, ' ').replace(/[0-9]+/g, ' ');
  const ja = [], en = []; KOMARI.forEach(([re, j, e]) => { if (re.test(t) && ja.indexOf(j) < 0) { ja.push(j); en.push(e); } });
  const keep = a => a.filter(w => !tonkai([w])).slice(0, 4);
  const kieta = ja.concat(en).filter(w => tonkai([w])).length;   /* 表に当たったが殿戒の字で消えた数 */
  return { ja: keep(ja), en: keep(en), kieta: kieta };
}
// 終わった物（ここに kae・okosu・owari を打つと誤りを返し、何も書き替えない）
const OWATTA = ['止まった', '中止', '見つからなかった', '掘り出し完了'];
const owattaNara = (c, mei) => { if (!c) { throw new Error('控えが無い'); } if (OWATTA.indexOf(c.state) >= 0) { throw new Error('異変 ' + c.id + ' は「' + c.state + '」で終わっている（' + mei + ' は打てない・何も書き替えない）'); } };
// ---- 控え ----
const get = id => rj(cf(id), null), put = c => { c.updatedAt = iso(now()); wj(cf(c.id), c); return c; };
function hajime(id, text) {
  const ex = get(id); if (ex && (ex.state === '探し中' || ex.state === '言葉待ち')) { ex.oshi = (ex.oshi || 1) + 1; put(ex); return { id: id, state: ex.state, matometa: true }; }   /* 二度押しは一つに */
  const k = kotobaOf(text), n = tonkai(k.ja.concat(k.en));
  const c = { v: 1, id: id, state: '探し中', hajime: iso(now()), mitsuketa: '', owari: '', kotoba: [{ ja: k.ja, en: k.en, at: iso(now()) }], kae: 0, tonkai: n, dan: 'hayami', yonda: 0, tsukai: [], top: [], why: '', oshi: 1, furuiCheck: null };
  if (n || (!k.ja.length && k.kieta)) { c.state = '止まった'; c.why = '外へ出せる困りの言葉が作れなかった（殿戒の字 ' + (n || k.kieta) + '）'; c.owari = iso(now()); }   /* 殿戒の字に当たって消えた時だけ止まる */
  else if (!k.ja.length) { c.state = '言葉待ち'; c.why = '困りの表に当たる字が無い（見極めが kae で言葉を決める）'; }   /* 元から当たりが無い時 */
  return put(c);
}
// 手元の三つを字で引く（早見表 → YouTube → 溜まり）。モデルを使わない
function hiku(id) {
  const c = get(id), k = c.kotoba[c.kotoba.length - 1], terms = Array.from(new Set(k.ja.concat(k.en).flatMap(w => [w].concat(w.split(/[\s　の]+/).filter(x => x.length >= 2))).map(x => x.toLowerCase())));
  const sc = x => { const s = (String(x.title || '') + ' ' + String(x.text || x.nani || '')).toLowerCase(); return terms.filter(t => s.indexOf(t) >= 0).length; };
  const out = { hayami: [], youtube: [], tamari: [], mita: 0 };
  const hay = rj(at(process.env.IH_HAYAMI || CFG.basho.hayami), []); (Array.isArray(hay) ? hay : hay.list || []).forEach(e => { out.mita++; if (sc(e) >= 1) { out.hayami.push(e); } });
  const items = d => ls(at(d)).filter(f => /^items-[0-9]{4}\.jsonl$/.test(f)).flatMap(f => jl(path.join(at(d), f)));
  [['youtube', process.env.IH_YT || CFG.basho.youtube], ['tamari', process.env.IH_TAMARI || CFG.basho.tamari]].forEach(([n, d]) => items(d).forEach(x => { out.mita++; const s = sc(x); if (s >= 2) { out[n].push({ title: String(x.title || '').slice(0, 120), url: x.url, s: s }); } }));
  ['youtube', 'tamari'].forEach(n => out[n].sort((a, b) => b.s - a.s).splice(40));
  c.mita = (c.mita || 0) + out.mita;
  c.hiku = { at: iso(now()), kazu: { hayami: out.hayami.length, youtube: out.youtube.length, tamari: out.tamari.length, mita: out.mita } };   /* 元ごとに当てた件数を控えに残す */
  put(c);
  return out;
}
// 読んだ所（異変をまたいで一つの帳）
const YF = () => path.join(DIR, 'yonda.jsonl');
function mada(id, urls) { const y = new Set(jl(YF()).map(r => r.u)); return urls.filter(u => !y.has(normUrl(u))); }
function yonda(id, urls) {
  const c = get(id), y = new Set(jl(YF()).map(r => r.u)), neu = urls.filter(u => !y.has(normUrl(u)));
  fs.mkdirSync(DIR, { recursive: true }); neu.forEach(u => fs.appendFileSync(YF(), JSON.stringify({ u: normUrl(u), id: id, at: iso(now()) }) + '\n'));
  c.yonda += neu.length; put(c);
  if (c.yonda >= CFG.ue.yomuMax && c.state === '探し中') { owari(id, 'nai', '一件で読む頁の上限（' + CFG.ue.yomuMax + '）'); }
  return { neu: neu.length, onaji: urls.length - neu.length };
}
function tsukau(id, danName, modelId, tokens, yomi) {
  const c = get(id), d = danName === 'furui' ? danFurui(modelId) : dan(danName, modelId);   /* 篩いは上げた後の深さで控える */
  c.tsukai.push({ dan: danName, model: modelId, effort: d.effort, tokens: Number(tokens) || 0, yomi: Number(yomi) || 0, at: iso(now()) }); c.dan = danName; return put(c);
}
// 最初の一件だけ：Opus が篩いの落とした物から nuku 件抜いて読んだ結果。合う物（au>=2）が ochiMax を越えたら篩いを掘りのモデルへ上げる
function furui(id, checked) {
  const c = get(id), F = CFG.furuiCheck, all = rj(path.join(DIR, 'furui-ageta.json'), null);
  const sample = checked.slice(0, F.nuku), ochi = sample.filter(x => Number(x.au) >= 2).length, ageru = ochi > F.ochiMax;
  c.furuiCheck = { nuita: sample.length, ochiteita: ochi, ageta: ageru, at: iso(now()) }; put(c);
  if (ageru && !all) { wj(path.join(DIR, 'furui-ageta.json'), { from: CFG.dan.furui.model, to: CFG.dan[F.ageru].model, why: '篩いが合う物を ' + ochi + ' 件落としていた（異変 ' + id + '）', at: iso(now()) }); }
  return c.furuiCheck;
}
// 篩いの段：上げてあれば掘りのモデル
function danFurui(actual) { const up = rj(path.join(DIR, 'furui-ageta.json'), null); if (!up) { return dan('furui', actual); } const d = dan(CFG.furuiCheck.ageru, actual); return Object.assign(d, { dan: 'furui', name: CFG.dan.furui.name + '（上げた）', why: up.why }); }
function kae(id, ja, en) {
  const c = get(id); owattaNara(c, 'kae');
  const J = String(ja || '').split(/[、,・]/).map(s => s.trim()).filter(Boolean), E = String(en || '').split(/[,、]/).map(s => s.trim()).filter(Boolean), n = tonkai(J.concat(E));
  if (n) { return { id: id, kaenai: '殿戒の字 ' + n + '（言葉を替えない）' }; }
  if (!J.length && !E.length) { return { id: id, kaenai: '言葉が空（言葉を替えない）' }; }
  c.kae++; c.kotoba.push({ ja: J, en: E, at: iso(now()) });
  if (c.state === '言葉待ち') { c.state = '探し中'; c.why = ''; }   /* 見極めが言葉を決めたら探し中へ */
  put(c);
  if (c.kae > CFG.ue.kotobaKae) { return owari(id, 'nai', '言葉と出所を ' + CFG.ue.kotobaKae + ' 回替えても見つからなかった'); }
  return { id: id, kae: c.kae, tonkai: 0 };
}
// ---- 検索の言葉：下請けは自分で作らない。使ってよいのは窓が頼み書きに入れた言葉（kotoba の表から作った物）だけ ----
//   返しの kensaku は「使った言葉が渡した物の中にあるか」を確かめる口。無い物があれば不合格の印（kensakuNG）。殿戒の字も掛ける。
function kensaku(id, words) {
  const c = get(id), w = (Array.isArray(words) ? words : [words]).map(x => String(x).trim()).filter(Boolean), n = tonkai(w);
  const watashita = new Set(c.kotoba.flatMap(k => k.ja.concat(k.en)).map(x => String(x).trim().toLowerCase()));
  const nai = w.filter(x => !watashita.has(x.toLowerCase()));
  const ok = n === 0 && nai.length === 0 && w.length > 0;
  c.kensaku = (c.kensaku || []).concat([{ n: w.length, tonkai: n, nai: nai.length, ok: ok, at: iso(now()) }]); if (!ok) { c.kensakuNG = true; } put(c);
  return { id: id, kotoba: w.length, tonkai: n, nai: nai, tsukau: ok, fugokaku: !ok };
}
// ---- 使用量の止まり（本物の ~/.claude は読むだけ） ----
//   一の元 usage.json：at が atMax 分より古い・読めない・形が違う・used_percentage が数でない（null・""・false も）→「分からない」。
//   その時だけ二の元 shiyou-gendo.md（予定表が 10 分おきに書く）を、gendoMax 分以内に書かれていれば読む。両方だめなら起こさない。
const isNum = v => typeof v === 'number' && isFinite(v);
function moto1(T, nowMs) {
  const up = at(process.env.IH_USAGE || T.usage);
  let u; try { u = JSON.parse(fs.readFileSync(up, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return { wakaranai: 'usage.json が読めない' }; }
  const t = Date.parse(u && u.at);
  if (!isFinite(t) || nowMs - t > T.atMax * 60000) { return { wakaranai: 'usage.json の at が ' + T.atMax + ' 分より古いか無い' }; }
  const r = u.rate_limits; if (!r || typeof r !== 'object') { return { wakaranai: 'usage.json の形が違う' }; }
  for (const k of ['five_hour', 'seven_day']) {
    if (!r[k] || !isNum(r[k].used_percentage)) { return { wakaranai: 'usage.json の ' + k + ' の used_percentage が数でない' }; }
  }
  for (const k of ['five_hour', 'seven_day']) {
    const p = r[k].used_percentage, rs = r[k].resets_at;
    if (p >= T.pct && !(isNum(rs) && rs > 0 && rs <= nowMs / 1000)) { return { tomari: true, why: '使用量 ' + k + ' ' + p + '%（' + T.pct + '% 以上）' }; }
  }
  return { tomari: false, moto: 'usage.json' };
}
function moto2(T, nowMs) {
  const g = at(process.env.IH_GENDO || T.gendo);
  let st, s; try { st = fs.statSync(g); s = fs.readFileSync(g, 'utf8').replace(/^\uFEFF/, ''); } catch (e) { return { wakaranai: 'shiyou-gendo.md が読めない' }; }
  if (nowMs - st.mtimeMs > T.gendoMax * 60000 || st.mtimeMs - nowMs > 60000) { return { wakaranai: 'shiyou-gendo.md が ' + T.gendoMax + ' 分より古い' }; }
  const f = /5時間枠[ 　]*([0-9]{1,3})[ 　]*%/.exec(s), w = /週枠[ 　]*([0-9]{1,3})[ 　]*%/.exec(s);
  if (!f || !w) { return { wakaranai: 'shiyou-gendo.md の形が違う' }; }
  const fp = Number(f[1]), wp = Number(w[1]);
  if (fp >= T.pct) { return { tomari: true, why: '使用量 5時間枠 ' + fp + '%（二の元）' }; }
  if (wp >= T.pct) { return { tomari: true, why: '使用量 週枠 ' + wp + '%（二の元）' }; }
  return { tomari: false, moto: 'shiyou-gendo.md' };
}
function tomari() {
  const T = CFG.tomari, nowMs = now(), lock = at(process.env.IH_LOCK || T.lock);
  if (fs.existsSync(lock)) { return { tomari: true, why: '使用量の待ち（rewake-limit.lock が在る）' }; }
  const a = moto1(T, nowMs); if (!a.wakaranai) { return a; }
  const b = moto2(T, nowMs); if (!b.wakaranai) { return Object.assign(b, { moto1: a.wakaranai }); }
  return { tomari: true, why: '使用量が分からない（' + a.wakaranai + '／' + b.wakaranai + '・起こさない）' };
}
// ---- 走りの控え hashiri.json：錠を取って読んで書き直す ----
const HF = () => path.join(DIR, 'hashiri.json'), LF = () => HF() + '.lock';
const nap = ms => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (e) { } };
function withLock(fn) {
  fs.mkdirSync(DIR, { recursive: true });
  const L = LF(), until = Date.now() + 5000, mine = process.pid + ' ' + Date.now() + ' ' + Math.random().toString(36).slice(2); let fd = null;
  const yomu = () => { try { const st = fs.statSync(L); let tx = ''; try { tx = fs.readFileSync(L, 'utf8'); } catch (e) { tx = '?dir'; } return st.mtimeMs + '|' + tx; } catch (e) { return null; } };
  while (fd === null) {
    try { fd = fs.openSync(L, 'wx'); } catch (e) {
      if (e.code !== 'EEXIST' && e.code !== 'EPERM') { throw e; }   /* EPERM（消え際の錠など）も待つ側 */
      if (Date.now() > until) { throw new Error('走りの控えの錠が取れない（' + L + '）'); }   /* 時刻の確かめを先に：どの分かれでも 5 秒で切る（起こさない側） */
      let old = false, mae = yomu(); try { old = mae !== null && Date.now() - fs.statSync(L).mtimeMs > CFG.lockMax * 60000; } catch (e2) { nap(50); continue; }
      if (old && yomu() === mae) { try { fs.unlinkSync(L); continue; } catch (e3) { } }   /* 10 分を越えた錠は取り直す（錠そのものだけ）。外す直前に中身（pid・刻）と刻を読み直し、取り直されていれば外さない。外せなければ待って 5 秒で切る */
      nap(50);
    }
  }
  try { try { fs.writeSync(fd, mine); } finally { fs.closeSync(fd); } return fn(); }
  finally { try { if (fs.readFileSync(L, 'utf8') === mine) { fs.unlinkSync(L); } } catch (e) { } }   /* 自分の錠の時だけ外す */
}
const hashiriGet = () => { const h = rj(HF(), null) || {}; return { hashiri: h.hashiri || [], machi: h.machi || [], seq: h.seq || 0, shindaKazu: h.shindaKazu || 0, tobashita: h.tobashita || [] }; };
// 番号の形でない行は throw せず飛ばし、hashiri.json の tobashita に控える
const getOr = (h, r, doko) => { if (idOk(r && r.id)) { return get(r.id); } h.tobashita.push({ doko: doko, id: String(r && r.id).slice(0, 60), at: iso(now()) }); return undefined; };
// 起こした刻から shiniMax 分を越えた行は死んだ物として外す。外した数を控え（hashiri.json の shindaKazu と異変ごとの shinda）に足す
function shiniHazusu(h) {
  const lim = CFG.shiniMax * 60000, nowMs = now(), shinda = h.hashiri.filter(r => !(nowMs - Date.parse(r.okoshita) <= lim));
  if (!shinda.length) { return 0; }
  h.hashiri = h.hashiri.filter(r => shinda.indexOf(r) < 0); h.shindaKazu += shinda.length;
  shinda.forEach(r => { const c = getOr(h, r, 'shinda'); if (c) { c.shinda = (c.shinda || 0) + 1; put(c); } });
  return shinda.length;
}
// 一度通し：控えの印 ichido（未／合格）。未の間は同時の本数を 1 本に絞る
const IF = () => path.join(DIR, 'ichido.json');
const ichidoGet = () => (rj(IF(), null) || {}).ichido === '合格' ? '合格' : '未';
const maxNow = () => ichidoGet() === '合格' ? (Number(CFG.maxParallel) || 1) : 1;
function okosuLine(key, id, danName) {
  const d = danName === 'furui' ? danFurui() : dan(danName);
  const o = { okosu: true, key: key, id: id, dan: danName, model: d.model, modelId: d.modelId };
  if (d.effort !== '選べない') { o.effort = d.effort; } else { o.effortNote = '選べない（effort を渡さない・一度通しでは不合格扱い）'; }
  return o;
}
function hashiriAdd(h, id, danName) {
  h.seq++; const key = id + '-' + danName + '-' + h.seq, line = okosuLine(key, id, danName);
  h.hashiri.push({ key: key, id: id, dan: danName, okoshita: iso(now()), model: line.model, effort: line.effort || '', effortNote: line.effortNote || '' });
  return line;
}
function okosu(id, danName) {
  if (!idOk(id)) { throw new Error('異変の番号の形でない'); } if (!CFG.dan[danName]) { throw new Error('段が無い：' + danName); }
  const c0 = get(id); owattaNara(c0, 'okosu');
  if (c0.state === '言葉待ち' && danName !== 'mikiwame') { return { okosu: false, id: id, dan: danName, why: '言葉待ち' }; }   /* 言葉待ちの間は見極めだけ */
  return withLock(() => {
    const h = hashiriGet(), shinda = shiniHazusu(h), t = tomari(), max = maxNow();
    const tsumu = (why, nijuNashi) => {
      const onaji = nijuNashi && h.machi.some(m => m.id === id && m.dan === danName);
      if (!onaji) { h.machi.push({ id: id, dan: danName, at: iso(now()) }); }
      wj(HF(), h); return { okosu: false, id: id, dan: danName, machi: h.machi.length, onaji: !!onaji, shinda: shinda, why: why };
    };
    if (t.tomari) { const r = tsumu('止まり中：' + t.why, true); r.tomari = '止まり中'; return r; }   /* 止まり中は同じ物を二重に積まない */
    if (h.hashiri.length >= max) { return tsumu('走っている本数が ' + h.hashiri.length + '（上限 ' + max + (max === 1 ? '・一度通しが未' : '') + '）', true); }   /* 上限で積む時も二重に積まない */
    const line = hashiriAdd(h, id, danName); wj(HF(), h); line.shinda = shinda; return line;
  });
}
// 待ちの列から一つ出す（止まり中・上限なら出さない。「探し中」でない異変の物は列から捨てて次を見る）
function dasuIn(h) {
  const t = tomari(), max = maxNow(); let suteta = 0;
  if (!h.machi.length) { return { okosu: false, why: '待ちの列は空' }; }
  if (t.tomari) { return { okosu: false, tomari: '止まり中', why: t.why, machi: h.machi.length }; }
  if (h.hashiri.length >= max) { return { okosu: false, why: '走っている本数が上限（' + max + '）', machi: h.machi.length }; }
  while (h.machi.length) {
    const m = h.machi.shift(), c = getOr(h, m, 'machi');
    if (c === undefined) { continue; }
    if (!c || !(c.state === '探し中' || (c.state === '言葉待ち' && m.dan === 'mikiwame'))) { suteta++; continue; }
    const line = hashiriAdd(h, m.id, m.dan); line.suteta = suteta; return line;
  }
  return { okosu: false, why: '待ちの列に探し中の物が無い', suteta: suteta };
}
function dasu() { return withLock(() => { const h = hashiriGet(), shinda = shiniHazusu(h), r = dasuIn(h); wj(HF(), h); r.shinda = shinda; return r; }); }
// 一本済んだ（落ちた時も）：窓が実際に呼んだ引数（model・effort）を渡す。okosu の一行と突き合わせて控え、走りから外し、列から一つ出す
function sumi(key, model, effort) {
  return withLock(() => {
    const h = hashiriGet(), shinda = shiniHazusu(h), row = h.hashiri.find(r => r.key === key);
    h.hashiri = h.hashiri.filter(r => r.key !== key);
    let awase = null;
    if (row) {
      const m = String(model || ''), e = String(effort || '');
      const au = !row.effortNote && !!m && !!e && m === row.model && e === row.effort;
      awase = { key: key, dan: row.dan, itta: row.model + '/' + (row.effort || row.effortNote), yonda: (m || '渡されない') + '/' + (e || '渡されない'), au: au };
      const c = getOr(h, row, 'sumi'); if (c) { c.awase = (c.awase || []).concat([Object.assign({ at: iso(now()) }, awase)]); put(c); }
    }
    const tsugi = dasuIn(h); wj(HF(), h);
    return { sumi: !!row, key: key, awase: awase, hashiri: h.hashiri.length, shinda: shinda, tsugi: tsugi };
  });
}
// 片付け：死んだ行を外し、「探し中」でない異変の待ちを列から外す
function kataduke() {
  return withLock(() => {
    const h = hashiriGet(), shinda = shiniHazusu(h), n = h.machi.length;
    h.machi = h.machi.filter(m => { const c = getOr(h, m, 'kataduke'); return !!c && (c.state === '探し中' || (c.state === '言葉待ち' && m.dan === 'mikiwame')); }); wj(HF(), h);
    return { shinda: shinda, machiHazushita: n - h.machi.length, hashiri: h.hashiri.length, machi: h.machi.length, shindaKazu: h.shindaKazu };
  });
}
// 一度通しの見極め：異変一件の控えから。合格なら ichido.json を「合格」にする（6 本へ広げてよい）
function ichido(id) {
  const c = get(id); if (!c) { throw new Error('控えが無い：' + id); }
  const ng = [], aw = c.awase || [];
  ['furui', 'horu', 'mikiwame'].forEach(d => { const r = aw.filter(x => x.dan === d); if (!r.length) { ng.push(d + ' の突き合わせが無い'); } else if (r.some(x => !x.au)) { ng.push(d + ' の model・effort が okosu の一行と違う（' + r.filter(x => !x.au).map(x => x.itta + '≠' + x.yonda).join('・') + '）'); } });
  ['furui', 'horu', 'mikiwame'].forEach(d => { if (!c.tsukai.some(x => x.dan === d)) { ng.push(d + ' の使った分が無い'); } });
  if (c.tonkai) { ng.push('言葉の殿戒の字 ' + c.tonkai); }
  if (c.kensakuNG) { ng.push('検索の言葉に渡していない物か殿戒の字'); }
  if (!(c.kensaku || []).length) { ng.push('検索の言葉の確かめが無い'); }
  if (c.state === '掘り出し完了') { if (!(c.top.length >= 1 && c.top.length <= CFG.ue.top && c.top.every(x => x.shu === 'kiku' || x.shu === 'naosu'))) { ng.push('上位の件数か印が違う'); } }
  else if (c.state !== '見つからなかった') { ng.push('終わりが ' + c.state); }
  const kekka = ng.length ? '不合格' : '合格';
  if (kekka === '合格') { wj(IF(), { ichido: '合格', id: id, at: iso(now()) }); }
  return { id: id, ichido: kekka, ng: ng, ima: ichidoGet() };
}
// ---- 見つかった直しの仕分け：既定は kiku（本人に訊く）----
//   一段目（許す形）：naoshi が決まった形の欄 {op:"setti", fairu, kagi, mae, ato} で、許す形に合う物だけ naosu の候補。知らない書き方・欄の欠け・形の違いは全部 kiku。
//     道は書かせない：fairu は naosuFairu（名の並び）の名と字が全く同じ時だけ。実の道は台本の置き場（__dirname）から決め打ち（IH_W は試しの時に置き場を替えるだけ）。
//     そのファイルを JSON で読み、kagi が自分の欄として在り、今の値が mae と全く同じ。mae と ato は整数で naosuKagi の min〜max の中。
//     新しいファイルを作る直し（atarashii）・ほかの op は全部 kiku。
//   二段目（拒む字）：許す形に合っても、nani・naoshi の値・konkyo・url のどれかに拒む字が当たれば kiku。
const FAIRU_OKI = () => path.resolve(process.env.IH_W || path.join(__dirname, '..'));   /* 決め打ちの置き場（w の写しの頭＝hori-model.json の在る所） */
function fairuMichi(name) {
  const S = CFG.shiwake;
  if (typeof name !== 'string' || !Array.isArray(S.naosuFairu) || !S.naosuFairu.some(f => f === name)) { return null; }   /* 字が全く同じ時だけ */
  if (path.basename(name) !== name) { return null; }   /* 並びの名も道を持たない名だけ */
  const p = path.join(FAIRU_OKI(), name);
  try { const st = fs.lstatSync(p); if (!st.isFile() || st.isSymbolicLink()) { return null; } } catch (e) { return null; }
  return p;
}
function yurusuKata(n) {
  const S = CFG.shiwake;
  if (!n || typeof n !== 'object' || Array.isArray(n)) { return false; }
  if (n.op !== 'setti' || Object.keys(n).sort().join(',') !== 'ato,fairu,kagi,mae,op') { return false; }
  const p = fairuMichi(n.fairu), k = typeof n.kagi === 'string' && Object.prototype.hasOwnProperty.call(S.naosuKagi || {}, n.kagi) ? S.naosuKagi[n.kagi] : null;
  if (!p || !k) { return false; }
  if (!Number.isInteger(n.mae) || !Number.isInteger(n.ato) || !isNum(k.min) || !isNum(k.max)) { return false; }
  if (n.mae < k.min || n.mae > k.max || n.ato < k.min || n.ato > k.max) { return false; }
  let o; try { o = JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return false; }
  if (!o || typeof o !== 'object' || Array.isArray(o) || !Object.prototype.hasOwnProperty.call(o, n.kagi)) { return false; }
  return o[n.kagi] === n.mae;
}
/* 照らす前に揃える：NFKC（全角の英数・記号・空白を半角へ）→ 線の字を "-" に → 空白（全角も）を一つに詰める → 小文字 */
const soroeru = s => String(s).normalize('NFKC').replace(/[\u2010-\u2015\u2212\uFE58\uFE63]/g, '-').replace(/[\s\u3000]+/g, ' ').toLowerCase();
function shiwake(x) {
  const S = CFG.shiwake, n = x && x.naoshi;
  const naoshiTx = n && typeof n === 'object' ? Object.keys(n).map(k => String(n[k])).join(' ') : String(n || '');
  const s = soroeru([x && x.nani, naoshiTx, x && x.konkyo, x && x.url].map(v => String(v || '')).join(' ')), res = S.kiku.map(p => new RegExp(p, 'i'));
  if (!(x && x.modoseru === true)) { return 'kiku'; }
  if (!yurusuKata(n)) { return 'kiku'; }   /* 一段目：許す形の外は全部 kiku */
  if (res.some(re => re.test(s))) { return 'kiku'; }   /* 二段目：拒む字 */
  return 'naosu';
}
// ---- 書き替えの口（直す枠が使う）：書く直前に shiwake を掛け直し、naosu の時だけ naoshi の一か所（JSON の kagi を mae から ato へ）を書く ----
//   書く先は fairuMichi の決め打ちの道だけ。ほかは一字も変えない：字の上で "kagi": mae の一か所だけを替え、読み直して kagi のほかが同じかを確かめてから .kaki に書いて名を替える。
function kakikae(x) {
  const shu = shiwake(x); if (shu !== 'naosu') { return { kakikae: false, shu: 'kiku', why: '掛け直した仕分けが kiku（何も書かない）' }; }
  const n = x.naoshi, p = fairuMichi(n.fairu); if (!p) { return { kakikae: false, shu: 'kiku', why: '書く先が決め打ちの道でない' }; }
  const mae = fs.readFileSync(p, 'utf8'), esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('("' + esc(JSON.stringify(n.kagi).slice(1, -1)) + '"\\s*:\\s*)' + String(n.mae) + '(?=\\s*[,}\\r\\n])', 'g'), hits = mae.match(re) || [];
  if (hits.length !== 1) { return { kakikae: false, shu: 'kiku', why: '書く所が一か所に決まらない（' + hits.length + '）' }; }
  const ato = mae.replace(re, (m0, a) => a + String(n.ato));
  let o0, o1; try { o0 = JSON.parse(mae.replace(/^\uFEFF/, '')); o1 = JSON.parse(ato.replace(/^\uFEFF/, '')); } catch (e) { return { kakikae: false, shu: 'kiku', why: '書いた後が JSON で読めない' }; }
  const hoka = o => { const c = Object.assign({}, o); delete c[n.kagi]; return JSON.stringify(c); };
  if (o1[n.kagi] !== n.ato || o0[n.kagi] !== n.mae || hoka(o0) !== hoka(o1)) { return { kakikae: false, shu: 'kiku', why: '書いた後に kagi のほかが変わる' }; }
  const tmp = p + '.kaki';
  try { fs.writeFileSync(tmp, ato, { flag: 'wx' }); } catch (e) { return { kakikae: false, shu: 'kiku', why: (e.code === 'EEXIST' || e.code === 'EISDIR') ? '.kaki が先に在る（ただのファイルでも symlink でも書かない）：' + e.code : '.kaki を書けない（' + e.code + '）' }; }   /* wx：在れば書かない・symlink の先へ書き通さない */
  try { fs.renameSync(tmp, p); } catch (e) { return { kakikae: false, shu: 'kiku', why: '名替えに失敗・元は無傷・.kaki が残る' }; }
  return { kakikae: true, shu: 'naosu', fairu: n.fairu, kagi: n.kagi, mae: n.mae, ato: n.ato };
}
const NAME = { kanryo: '掘り出し完了', nai: '見つからなかった', tomatta: '止まった', chushi: '中止' };
function owari(id, kind, arg) {
  const c = get(id); if (!NAME[kind]) { throw new Error('終わりの形が違う：' + kind); }
  owattaNara(c, 'owari');   /* 終わった物には誤りを返す（黙って返さない） */
  if (kind === 'kanryo') {
    const top = (Array.isArray(arg) ? arg : rj(arg, [])).slice(0, CFG.ue.top).map(x => ({ nani: String(x.nani || '').slice(0, 60), url: x.url || '', koushiki: x.koushiki || 'なし', dan: x.dan || '', naoshi: x.naoshi && typeof x.naoshi === 'object' ? JSON.parse(JSON.stringify(x.naoshi)) : String(x.naoshi || '').slice(0, 120), konkyo: String(x.konkyo || '').slice(0, 120), shurui: String(x.shurui || ''), modoseru: x.modoseru === true, shu: shiwake(x) }));
    if (!top.length) { kind = 'tomatta'; arg = '完了と言われたが上位が空（完了にしない）'; } else { c.top = top; c.mitsuketa = iso(now()); }
  }
  c.state = NAME[kind]; c.owari = iso(now()); if (kind !== 'kanryo') { c.why = String(arg || '').slice(0, 120); }
  put(c);
  if (kind === 'kanryo') { const ib = at(process.env.IH_INBOX || CFG.inbox.path); fs.mkdirSync(path.dirname(ib), { recursive: true }); fs.appendFileSync(ib, CFG.inbox.kanryo.replace('{id}', () => id).replace('{n}', () => String(c.top.length)) + '\n'); }
  return c;
}
// パネルの合図 → 受信箱の一行（合図から番号だけ抜く。ほかの字は写さない・命令として読まない）
function uke(sig) {
  const m = /(?:^|[^A-Za-z0-9_-])ihen[:=]([A-Za-z0-9_-]{1,40})(?![A-Za-z0-9_-])/.exec(String(sig || ''));
  if (!m) { return { uketa: false, why: '合図に ihen:<番号> が無い' }; }
  const line = CFG.inbox.sagasu.replace(/\{id\}/g, () => m[1]), ib = at(process.env.IH_INBOX || CFG.inbox.path);
  if (fs.existsSync(ib) && fs.readFileSync(ib, 'utf8').split('\n').indexOf(line) >= 0) { return { uketa: false, why: '同じ一行が受信箱にある（二重にしない）', id: m[1] }; }
  fs.mkdirSync(path.dirname(ib), { recursive: true }); fs.appendFileSync(ib, line + '\n'); return { uketa: true, id: m[1] };
}
function ichiran() {
  return ls(DIR).filter(f => /\.json$/.test(f) && ['furui-ageta.json', 'hashiri.json', 'ichido.json'].indexOf(f) < 0).map(f => rj(path.join(DIR, f), null)).filter(c => c && c.id && Array.isArray(c.tsukai)).map(c => {
    const tok = c.tsukai.reduce((a, r) => a + r.tokens, 0), mo = Array.from(new Set(c.tsukai.map(r => r.dan + '=' + r.model + '/' + r.effort))).join(' ');
    const fun = Math.floor(((c.owari ? Date.parse(c.owari) : now()) - Date.parse(c.hajime)) / 60000);
    return c.state + '｜異変 ' + c.id + '｜' + fun + '分｜読んだ ' + c.yonda + '｜使った ' + tok + '｜' + (mo || 'まだ走っていない') + (c.why ? '｜' + c.why : '') + c.top.map((t, i) => '\n  ' + (i + 1) + '. ［' + (t.shu === 'naosu' ? 'naosu' : 'kiku') + '］' + t.nani + '（' + t.url + '・公式の裏 ' + t.koushiki + '）').join('');
  });
}
module.exports = { dan, danFurui, tonkai, kotobaOf, hajime, hiku, mada, yonda, tsukau, furui, kae, owari, uke, ichiran, kensaku, tomari, okosu, dasu, sumi, kataduke, ichido, shiwake, kakikae, CFG };
const jsonArg = (s, rest) => { try { const v = JSON.parse(s); return v; } catch (e) { } const f = rj(s, undefined); return f !== undefined ? f : rest; };
const opt = (a, n) => { const i = a.indexOf('--' + n); return i >= 0 ? a[i + 1] : ''; };
if (require.main === module) {
  const a = process.argv.slice(2), P = o => console.log(typeof o === 'string' ? o : JSON.stringify(o, null, 1));
  try {
    if (a[0] === 'uke') { P(uke(a[1])); } else if (a[0] === 'hajime') { P(hajime(a[1], a[2])); }
    else if (a[0] === 'dan') { P(a[1] === 'furui' ? danFurui(a[2]) : dan(a[1], a[2])); } else if (a[0] === 'hiku') { P(hiku(a[1])); }
    else if (a[0] === 'mada') { P(mada(a[1], a.slice(2))); } else if (a[0] === 'yonda') { P(yonda(a[1], a.slice(2))); }
    else if (a[0] === 'tsukau') { P(tsukau(a[1], a[2], a[3], a[4], a[5])); } else if (a[0] === 'furui') { P(furui(a[1], rj(a[2], []))); }
    else if (a[0] === 'kae') { P(kae(a[1], a[2], a[3])); } else if (a[0] === 'owari') { P(owari(a[1], a[2], a[3])); }
    else if (a[0] === 'ichiran') { P(ichiran().join('\n')); }
    else if (a[0] === 'okosu') { console.log(JSON.stringify(okosu(a[1], a[2]))); } else if (a[0] === 'sumi') { console.log(JSON.stringify(sumi(a[1], opt(a, 'model'), opt(a, 'effort')))); }
    else if (a[0] === 'dasu') { console.log(JSON.stringify(dasu())); } else if (a[0] === 'tomari') { P(tomari()); }
    else if (a[0] === 'kakikae') { console.log(JSON.stringify(kakikae(jsonArg(a[1], null)))); }
    else if (a[0] === 'kataduke') { console.log(JSON.stringify(kataduke())); } else if (a[0] === 'ichido') { P(ichido(a[1])); }
    else if (a[0] === 'kensaku') { P(kensaku(a[1], jsonArg(a[2], a.slice(2)))); } else { console.error('使い方は頭の注'); process.exit(2); }
  } catch (e) { console.error('止まった：' + e.message); process.exit(1); }
}
