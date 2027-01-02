#!/usr/bin/env node
// kakari.js — 枠 1163・1164：一代目と二代目が一つの列から枠を取り、書き物に札を掛ける（下書き・写しの中だけ）。
//   振り分けの係（seesaw-kou.js）は置かない。空いた機械が列の一番上を取って印を付ける。印の付いた枠は、もう一つの機械は決して取らない（先に来た方が取る・ほかの決めは無い）。
//   列の並び：二段。見出しが「印：速さ」で始まる枠（仕組みの枠）が上、ほかは下。段の中は着いた順。
//   書き物の札：直す前に札を掛ける。もう一つの機械の生きた札がある書き物は待つ。札は期限（既定 40 分）で切れる。働いている間は伸ばす。
//   二つとも koushu-state の枝 nidaime の narabi/ に置く（narabi.json＝列・kakari.json＝書き物の札）。
//   書く時は必ず中身の sha を添える（contents API の sha の前提）。ほかの機械が先に書いていれば断られ（409/422）、読み直して次へ進む。
//   列には枠の番号・見出しが仕組みかどうか・着いた順・印だけを書く（見出しや本文の字は書かない＝秘密が載らない）。
//   枠 1173（本人の四つの決まり・印：優先）：
//     ① 印を付けて持つのは今動かしている物だけ（動かしていない物は kaesu で印なしに戻す）。
//     ② toru・toru-na が新しく取るのは、この機械の空きメモリが 1.5GB 以上の時だけ（幾つでも取れる）。未満なら取らず、取りかけの続きを返す。
//     ③ 生きている印＝narabi.json の iki[台].at（toru・toru-na・ima・nobasu のたびにこの台の刻を今に）。
//        取る直前と ima で、もう一台の生きている刻が 一代目 60 分／二代目 30 分 より古ければ、その台の印を外して列に戻す（sha の前提・kiroku と kakari.log に一行）。
//     ④ oseru：押す前に、押す commit の枠に自分の印がまだ付いているかを列で見る。外れていれば終了 5（押さずに捨てて列に戻る）。
//   枠 1175（本人の決まり・印：優先）：
//     ① 紙：ireru・ireru-midashi は、その枠の紙（枝 nidaime の shigoto/ にある w<枠4桁>-….md＝回し手の Get-WakuOf と同じ読み方）が
//        一枚も無ければ入れずに終了 6。--kami <名> で紙を名指し（shigoto/ に無い名・枠の番号の違う名も終了 6）。
//        shigoto/ の一覧は回し手の Get-Names と同じく Git Trees（1000 の上限なし）で読み、読めなければ contents。一覧が読めない時は終了 2。
//        列の項目には紙の名だけを kami に書く（見出し・本文の字は書かない）。もう列に在る枠へ ireru すると、新しい紙の名と一代目だけの印だけを足す。
//     （一代目だけの印 ichidaiDake は枠 1261 ② で無くした）
//     ② 途中：tochuu <枠> --kami <残りの紙の道> [--moto <元の紙の名>]：自分が印を持つ枠について、残りの紙を shigoto/<元の名>-tsuzuki-<N>.md
//        （N は shigoto/・kekka/ に無い一番小さい数・既に在る名は上書きしない）に置き、印を外して列に戻す（kaesu と同じ）。
//        項目の tochuu.n に続けて途中で返った数（その枠が sumi になれば 0）。三回目は列に戻さず temachi（刻と訳）を付け、紙は temachi/ に置く。
//        toru・toru-na は temachi の項目を取らない（toru-na は {temachi} で断る）。jun・narabi に temachi・途中の数が出る。
//
//   枠 1261（本人：「取るときに考えられる仕組みを作りゃいいだけの話だろ。」「例外はダメ。」・印：優先）：
//     ① toru・toru-na は印を付ける前に、その枠の紙（shigoto/ の中身）を読み、紙に書かれた家の下の道（~/…・C:/Users/<名>/…・%USERPROFILE%\…・$HOME/…）が
//        この台に在るかを見る（yareruMiru）。無い道があれば、その台ではやれない仕事として印を付けずに残し、次の枠を見る（toru-na は {yarenai:[道…]} で断る）。
//        断った台は項目の yarenai[台] に {nai:[道…], at} を残す（道だけ・紙の字は書かない）。もう一台も同じ道が全部無いと残していれば、
//        どちらの台にも無い仕事も取らない（w1291：例外は無し・箱に移す）。紙が読めない時は取らない（次の回りで見直す）。
//     ② 台を名指しする印（ichidaiDake・dai）を無くした。ireru の --ichidai-dake・--dai と紙の頭の「一代目だけ」は見ない。列に前から在る印の字も見ない。
//     作り値：KAKARI_HOME＝家の道（無ければ os.homedir()）。
//   使い方（ME は machine-role.txt から：second→nidaime・ほか→ichidai。KAKARI_ME で上書き）
//     node kakari.js ireru <枠番号> [--sys]        … 列に足す（同じ番号は二度足さない）。--sys＝見出しが「印：速さ」で始まる
//     node kakari.js ireru <枠番号> [--sys|--yuusen|--saiyuusen] … 段を名指しして足す
//     node kakari.js ireru-midashi <枠番号>        … 見出しを標準入力で受け、「印：最優先」「印：優先」「印：速さ」で段を決める（ほかはふつう）
//       （ireru・ireru-midashi とも [--kami <紙の名>]。紙が無ければ終了 6・枠 1175）
//       （枠 1176：ireru --saigo／見出し「印：最後」＝ふつうの下の「最後」の段。台の名 --dai は枠 1261 ② で無くした）
//     node kakari.js tochuu <枠番号> --kami <道> [--moto <名>] … 途中で返す：残りの紙を shigoto/ に置いて列に戻す（三回目は temachi）（枠 1175）
//     node kakari.js wakeru <枠番号> --kami <道> --kami <道>… [--moto <名>] [--jun] … 仕事を取ったら必ず最初の一手で小さい紙に分けて列に戻す（枠 1300・1302）／30分持ったら残りを分ける（枠 1302）
//       （枠 1317：--jun＝並べた順にしかできない紙〔二枚目は一枚目が済んでから…〕。紙の字の「分け N が済んでから」も同じ。前の紙が済むまで、どの台も取らない〔toru-na は {maeMada}〕）
//     node kakari.js wakenai <枠番号> --kami <名> --wake <訳> … 分けられない訳を書いて続ける（訳を数える・枠 1302）
//     node kakari.js mite <枠番号> --kami <名>       … 見るだけ：今分けるか（suru: wakeru）・続けるか（suru: tsuzukeru・tsugiFun 分後にまた）（枠 1302）
//     node kakari.js ima                           … 回りが一手ごとに呼ぶ：{tomare, tetsudau, aki, jibun, tometa} か {tomare:false, tsuzuki}
//     node kakari.js saisaki <枠番号>              … 最優先の旗を立てる（列にある枠を最優先へ上げる）
//     node kakari.js bubun <枠番号> <部の名…>       … 最優先の枠の下に部を足す
//     node kakari.js toru-bubun <枠番号>           … 部を一つ取る（自分の取りかけがあればそれ）
//     node kakari.js bubun-sumi <枠番号> <部の名>   … 自分の部を済みに
//     node kakari.js saisaki-owari <枠番号>        … 最優先を済みにして旗を下ろす（止めた枠へ戻れる）
//     node kakari.js saiyusen-file                 … 旗を読み、この機械の ~/.claude/saiyusen.txt を揃える（立っていれば番号・下りていれば空）（枠 1166 足し 2）
//     node kakari.js toru                          … 列の一番上を取る（枠 1173：空きメモリ 1.5GB 以上なら取りかけがあっても取る・未満なら取らず取りかけを返す）。出力 JSON（mochi＝自分の取りかけ全部）
//     node kakari.js toru-na <枠番号>              … その枠だけを名指しで取る（二代目が紙を取る時）
//     node kakari.js ageru <枠番号> [--tier N]     … 列に在る枠の段を替える（既定 0＝ふつう・-1〜3・列に無ければ終了 6）（枠 1225）
//     node kakari.js kaesu <枠番号>                … 自分の取りかけの印を外して列に返す
//     node kakari.js jun                           … 済んでいない枠の番号を並びの順に JSON で出す
//     node kakari.js sumi <枠番号> [--commits a,b] [--answer-file f] [--since 秒] [--repo 道] … 自分の取った枠を済みに（枠 1168 錠ア：押した commit が main に無ければ終了 4 で断る）
//     node kakari.js oshita <枠番号> [同じ引数]     … 錠アだけを見る（列に触らない・断れば終了 4）
//     node kakari.js narabi                        … 列を並びの順に出す
//     node kakari.js fuda <枠番号> <道…>           … 書き物の札を掛ける（全部か無しか）。他の機械の生きた札があれば {matsu} で終了 3
//     node kakari.js fuda-matsu <秒> <枠番号> <道…> … 札が掛かるまで待つ（上限の秒。取れなければ終了 3）
//     node kakari.js nobasu                        … 自分の札の期限を伸ばす
//     node kakari.js hanasu [<道…>]                … 自分の札を外す（道を省けば全部）
//     node kakari.js dare <道…>                    … 札の持ち主を出す
//     node kakari.js mieru <repo>                  … 押す前の関門：押す commit で変わる書き物のうち、もう一つの機械の生きた札がある物（あれば終了 1）
//     node kakari.js oseru [<repo>] [--waku N…]    … 枠 1173 ④：押す枠（--waku・KAKARI_WAKU・押す commit の題の「枠 N」「wN」）に自分の印がまだあるか。外れていれば終了 5
//   試しの作り値：KAKARI_STORE=<置き場の道> で GitHub の代わりに手元の置き場（sha の前提つき）を使う。KAKARI_NOW=<秒> で今の刻。
//     KAKARI_FREE_MB=<MB> で空きメモリ（無ければ os.freemem()）。KAKARI_IKI_MAI_S=<秒> で自分の生きている刻を書き直す最短の間（既定 60）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
// 枠 1325：決まりの数は ~/.claude/kimari.json（一枚の紙）から読む。紙・読み口が無い／読めない時は右の今の値で動く
const kimari = (() => { try { return require(path.join(__dirname, 'kimari-yomu.js')); } catch (e) { return (k, ima) => ima; } })();

const REPO = 'kfsr148-art/koushu-state', BRANCH = 'nidaime';
const P_NARABI = 'narabi/narabi.json', P_KAKARI = 'narabi/kakari.json';
const TTL_MIN = Number(process.env.KAKARI_TTL_MIN) || kimari('kakari.TTL_MIN', 40);
const SYS_HEAD = /^\s*印：速さ/;
const nowS = () => Number(process.env.KAKARI_NOW) || Math.floor(Date.now() / 1000);
const sleepMs = ms => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (e) { const t = Date.now() + ms; while (Date.now() < t) { } } };

function me() {
  if (process.env.KAKARI_ME) return process.env.KAKARI_ME;
  try { const w = fs.readFileSync(path.join(__dirname, 'machine-role.txt'), 'utf8').trim().split(/\s+/)[0].toLowerCase(); return w === 'second' ? 'nidaime' : 'ichidai'; } catch (e) { return 'ichidai'; }
}

// ---- 置き場：get(p) → {text, sha} | null／put(p, text, sha) → 'ok' | 'butsukatta' | 'dame' ----
function ghStore() {
  const gh = (args, input) => cp.spawnSync('gh', args, { encoding: 'utf8', timeout: 25000, windowsHide: true, input });
  return {
    getMain(p) {   // w1271: a file of the branch main (state.json); null when it cannot be read
      const r = gh(['api', 'repos/' + REPO + '/contents/' + p + '?ref=main']);
      if (r.status !== 0) return null;
      try { const j = JSON.parse(r.stdout); return { text: Buffer.from(String(j.content || '').replace(/\s/g, ''), 'base64').toString('utf8') }; } catch (e) { return null; }
    },
    get(p) {
      const r = gh(['api', 'repos/' + REPO + '/contents/' + p + '?ref=' + BRANCH]);
      if (r.status !== 0) { if (/Not Found|HTTP 404/.test(r.stderr || '')) return null; throw new Error('gh get ' + p + ' 落ちた'); }
      const j = JSON.parse(r.stdout); return { text: Buffer.from(j.content.replace(/\s/g, ''), 'base64').toString('utf8'), sha: j.sha };
    },
    put(p, text, sha) {
      const body = { message: 'narabi ' + p + ' (' + me() + ')', branch: BRANCH, content: Buffer.from(text, 'utf8').toString('base64') };
      if (sha) body.sha = sha;
      const r = gh(['api', '-X', 'PUT', 'repos/' + REPO + '/contents/' + p, '--input', '-'], JSON.stringify(body));
      if (r.status === 0) return 'ok';
      if (/\b409\b|\b422\b|does not match|sha.*wasn't supplied|is at [0-9a-f]+ but expected/i.test((r.stderr || '') + (r.stdout || ''))) return 'butsukatta';
      return 'dame';
    },
    // 枠 1327（紙 w1327-juuroku-wake-wake-6）：何枚もの紙と列を一回の押し（一つの commit・枝の先を早送りだけで進める）で置く。
    //   build(<p の今の字 | null>, <dirs にある名の Set>) → [{p, text}…]（置く物）| null（置かない）。全部入るか、全部入らないか。
    //   返り：'ok' | 'kakanai' | { dame, why }。先が動いていたら読み直して作り直す（35 秒で切る）
    matome(p, dirs, build) {
      const end = Date.now() + 35000, js = r => { try { return JSON.parse(r.stdout); } catch (e) { return null; } };
      for (let i = 0; i < 8 && Date.now() < end; i++) {
        const rr = gh(['api', 'repos/' + REPO + '/git/ref/heads/' + BRANCH]), ref = rr.status === 0 && js(rr);
        if (!ref || !ref.object) return { dame: true, why: '枝の先が読めない' };
        const c = ref.object.sha, rt = gh(['api', 'repos/' + REPO + '/git/trees/' + c + '?recursive=1']), t = rt.status === 0 && js(rt);
        if (!t || !Array.isArray(t.tree)) return { dame: true, why: '木が読めない' };
        let ents = t.tree;
        if (t.truncated) {   // 大きすぎて一度に来ない時は、要る所（p の在る所と dirs）だけ読み直す
          ents = [];
          for (const dd of [path.posix.dirname(p)].concat(dirs)) {
            const e1 = t.tree.find(x => x.type === 'tree' && x.path === dd); if (!e1) continue;
            const r2 = gh(['api', 'repos/' + REPO + '/git/trees/' + e1.sha]), t2 = r2.status === 0 && js(r2);
            if (!t2 || !Array.isArray(t2.tree) || t2.truncated) return { dame: true, why: dd + ' が読めない' };
            ents = ents.concat(t2.tree.map(x => Object.assign({}, x, { path: dd + '/' + x.path })));
          }
        }
        const have = new Set(ents.filter(x => x.type === 'blob' && dirs.includes(path.posix.dirname(x.path))).map(x => path.posix.basename(x.path)));
        const eP = ents.find(x => x.type === 'blob' && x.path === p);
        let cur = null;
        if (eP) { const rb = gh(['api', 'repos/' + REPO + '/git/blobs/' + eP.sha]), b = rb.status === 0 && js(rb); if (!b) return { dame: true, why: p + ' が読めない' }; cur = Buffer.from(String(b.content || '').replace(/\s/g, ''), 'base64').toString('utf8'); }
        const oku = build(cur, have);
        if (!oku) return 'kakanai';
        const rn = gh(['api', '-X', 'POST', 'repos/' + REPO + '/git/trees', '--input', '-'], JSON.stringify({ base_tree: t.sha, tree: oku.map(o => ({ path: o.p, mode: '100644', type: 'blob', content: o.text })) })), nt = rn.status === 0 && js(rn);
        if (!nt || !nt.sha) return { dame: true, why: '木を作れない（何も置いていない）' };
        const rc = gh(['api', '-X', 'POST', 'repos/' + REPO + '/git/commits', '--input', '-'], JSON.stringify({ message: 'narabi ' + p + ' (' + me() + ')', tree: nt.sha, parents: [c] })), nc = rc.status === 0 && js(rc);
        if (!nc || !nc.sha) return { dame: true, why: 'commit を作れない（何も置いていない）' };
        const ru = gh(['api', '-X', 'PATCH', 'repos/' + REPO + '/git/refs/heads/' + BRANCH, '--input', '-'], JSON.stringify({ sha: nc.sha, force: false }));
        if (ru.status === 0) return 'ok';
        if (!/\b409\b|\b422\b|fast.forward/i.test((ru.stderr || '') + (ru.stdout || ''))) return { dame: true, why: '枝の先を進められない（何も置いていない）' };
        sleepMs(50 + Math.floor(Math.random() * 300));   // 先が動いた＝ぶつかった：読み直す
      }
      return { dame: true, why: '一度に置けなかった（ぶつかり続けた・何も置いていない）' };
    },
    // 枠 1175：枝の dir の中の名を並べる（無い所は []・読めなければ null）。回し手の Get-Names と同じく Git Trees（上限なし）、分からない時は contents（上限 1000）
    list(dir) {
      const r1 = gh(['api', 'repos/' + REPO + '/git/trees/' + BRANCH]);
      if (r1.status !== 0) return /Not Found|HTTP 404/.test(r1.stderr || '') ? [] : null;
      let t1; try { t1 = JSON.parse(r1.stdout); } catch (e) { t1 = null; }
      const byContents = () => {
        const r = gh(['api', 'repos/' + REPO + '/contents/' + dir + '?ref=' + BRANCH]);
        if (r.status !== 0) return /Not Found|HTTP 404/.test(r.stderr || '') ? [] : null;
        try { return JSON.parse(r.stdout).map(x => x.name).filter(Boolean); } catch (e) { return null; }
      };
      if (!t1 || !Array.isArray(t1.tree)) return byContents();
      const e1 = t1.tree.find(x => x.type === 'tree' && x.path === dir);
      if (!e1) return t1.truncated ? byContents() : [];
      const r2 = gh(['api', 'repos/' + REPO + '/git/trees/' + e1.sha]);
      if (r2.status !== 0) return null;
      let t2; try { t2 = JSON.parse(r2.stdout); } catch (e) { t2 = null; }
      if (!t2 || !Array.isArray(t2.tree) || t2.truncated) return byContents();
      return t2.tree.map(x => x.path).filter(Boolean);
    },
  };
}
// 手元の置き場（試し）：書き物ごとに中身の sha を取り、書く時は錠（mkdir）の中で sha を比べる＝contents API と同じ前提
function dirStore(root) {
  const f = p => path.join(root, p), sha = t => crypto.createHash('sha1').update(t).digest('hex');
  const lock = (p, fn) => {
    const l = f(p) + '.lock', end = Date.now() + 10000;
    fs.mkdirSync(path.dirname(l), { recursive: true });
    for (;;) { try { fs.mkdirSync(l); break; } catch (e) { if (Date.now() > end) return 'dame'; sleepMs(5); } }
    try { return fn(); } finally { try { fs.rmdirSync(l); } catch (e) { } }
  };
  return {
    get(p) { try { const t = fs.readFileSync(f(p), 'utf8'); return { text: t, sha: sha(t) }; } catch (e) { return null; } },
    getMain(p) { try { return { text: fs.readFileSync(f(path.join('_main', p)), 'utf8') }; } catch (e) { return null; } },   // w1271
    put(p, text, s) {
      return lock(p, () => {
        let cur = null; try { cur = fs.readFileSync(f(p), 'utf8'); } catch (e) { cur = null; }
        if (cur == null ? !!s : sha(cur) !== s) return 'butsukatta';
        if (process.env.KAKARI_SLOW_MS) sleepMs(Number(process.env.KAKARI_SLOW_MS));
        fs.writeFileSync(f(p), text); return 'ok';
      });
    },
    matome(p, dirs, build) {   // 枠 1327 分け 6：ghStore.matome と同じ口。p の錠の中で読み・作り・置く（-wake- の紙を作るのはこの錠の中だけ）・押し一回ぶん待つ
      return lock(p, () => {
        let cur = null; try { cur = fs.readFileSync(f(p), 'utf8'); } catch (e) { cur = null; }
        const have = new Set();
        for (const dd of dirs) { try { for (const e of fs.readdirSync(f(dd), { withFileTypes: true })) if (e.isFile()) have.add(e.name); } catch (e) { } }
        const oku = build(cur, have);
        if (!oku) return 'kakanai';
        if (oku.some(o => o.p !== p && fs.existsSync(f(o.p)))) return { dame: true, why: '置く名がもう在る（何も置いていない）' };
        if (process.env.KAKARI_SLOW_MS) sleepMs(Number(process.env.KAKARI_SLOW_MS));
        for (const o of oku) { fs.mkdirSync(path.dirname(f(o.p)), { recursive: true }); fs.writeFileSync(f(o.p), o.text); }
        return 'ok';
      });
    },
    list(dir) {   // 枠 1175：置き場の dir の中のファイルの名（錠の .lock は外す）。無い所は []・作り値 <dir>.fail が在れば null（読めない）
      if (fs.existsSync(f(dir) + '.fail')) return null;
      try { return fs.readdirSync(f(dir), { withFileTypes: true }).filter(e => e.isFile()).map(e => e.name); } catch (e) { return []; }
    },
  };
}
const store = () => process.env.KAKARI_STORE ? dirStore(process.env.KAKARI_STORE) : ghStore();

// 枠 1166 足し 2：最優先の錠の写し。旗（narabi.json の saisaki）を見るたびに、この機械の ~/.claude/saiyusen.txt を旗に揃える
//   （立っていれば一行目に枠の番号・下りていれば中身を空に。ファイルは消さない）。turn-mark.js（下請けを起こす門）がこれを読み、枠 N の名指しの無い下請けを断る。
//   断った物は saiyusen.log に「HH:mm:ss refused <枠> while 最優先 N」。作り値：KAKARI_SAIYUSEN_DIR（無ければ ~/.claude）。
const SAIYU_DIR = () => process.env.KAKARI_SAIYUSEN_DIR || path.join(os.homedir(), '.claude');
const hataOf = d => (d && d.saisaki && d.saisaki.waku != null) ? String(d.saisaki.waku) : null;   // ima と toru は同じこれだけで旗を見る
function hataUtsusu(d) {
  try {
    const f = path.join(SAIYU_DIR(), 'saiyusen.txt'), want = hataOf(d) ? hataOf(d) + '\n' : '';
    let cur = null; try { cur = fs.readFileSync(f, 'utf8'); } catch (e) { cur = null; }
    if (cur === want || (cur === null && want === '')) return;   // 同じなら書かない・無い所へ空は書かない
    fs.writeFileSync(f, want);
  } catch (e) { /* 写せなくても列の仕事は止めない */ }
}
function kotowariKaku(waku, n) {
  try { const d0 = new Date(), z = x => String(x).padStart(2, '0'); fs.appendFileSync(path.join(SAIYU_DIR(), 'saiyusen.log'), z(d0.getHours()) + ':' + z(d0.getMinutes()) + ':' + z(d0.getSeconds()) + ' refused ' + (waku || '-') + ' while 最優先 ' + n + '\n'); } catch (e) { }
}

// 読む→直す→sha を添えて書く。ぶつかったら読み直して直し直す（上限 12 回・間を少しずらす）。
function kawaru(st, p, empty, fn) {
  for (let i = 0; i < 12; i++) {
    const g = st.get(p), doc = g ? JSON.parse(g.text) : JSON.parse(JSON.stringify(empty));
    const res = fn(doc);
    if (!res || res.kakanai) { if (p === P_NARABI && !(res && res.dame)) hataUtsusu(doc); return res || {}; }
    const w = st.put(p, JSON.stringify(doc, null, 1) + '\n', g ? g.sha : null);
    if (w === 'ok') { if (p === P_NARABI) hataUtsusu(doc); return res; }
    if (w === 'dame') return { dame: true };
    sleepMs(50 + Math.floor(Math.random() * 300));
  }
  return { dame: true, why: '12 回ぶつかった' };
}
// 枠 1327 分け 6：kawaru と同じ読み→直すを、fn が返す res.oku（[{p, text}]）の紙と列を一回の押しで置く（st.matome・全部入るか全部入らないか）
function kawaruMatome(st, p, empty, dirs, fn) {
  if (typeof st.matome !== 'function') return { dame: true, why: '置き場に一度に置く口が無い（何も置いていない）' };
  let doc = null, res = null;
  const w = st.matome(p, dirs, (text, have) => {
    doc = text != null ? JSON.parse(text) : JSON.parse(JSON.stringify(empty));
    res = fn(doc, have);
    if (!res || res.kakanai) return null;
    const oku = res.oku || []; delete res.oku;
    return oku.concat([{ p, text: JSON.stringify(doc, null, 1) + '\n' }]);
  });
  if (w === 'ok') { if (p === P_NARABI) hataUtsusu(doc); return res; }
  if (w === 'kakanai') { if (p === P_NARABI && doc && !(res && res.dame)) hataUtsusu(doc); return res || {}; }
  return { dame: true, why: (w && w.why) || '一度に置けなかった（何も置いていない）' };
}

// ---- 列 ----
// 枠 1167：段は四つ。3＝最優先（印：最優先）＞ 2＝優先（印：優先）＞ 1＝仕組み（印：速さ）＞ 0＝ほか。段の中は着いた順。
//   優先：一番上に並ぶだけで、誰も止めない（空いた機械が次に取る）。
//   最優先：narabi.json の saisaki に番が立つ。両方の機械は今の一手が済んで commit か下書きで残した所（安全な所）で手を止め、
//     最優先の枠の部（bubun）を toru-bubun で一つずつ取って手分けする（同じ書き物は書き物の札で分ける）。
//     最優先の枠そのものはどちらの機械の印にもしない（toru では取らない）。saisaki-owari で済みにし、両方とも止めた枠（自分の取りかけ）へ戻る。
const EMPTY_N = { v: 1, seq: 0, saisaki: null, items: [] };
const tierOf = x => (x.tier != null ? Number(x.tier) : (x.sys ? 1 : 0));
const TIER_NA = ['ふつう', '仕組み', '優先', '最優先'];
// 枠 1176：「ふつう」の下に「最後」の段（tier -1）。最後でない仕事（temachi と済を除く・取りかけを含む）が一つでも残る間は、
//   最後の段は toru も toru-na も取らない（上の段へ自動で上がる作りは無い・足さない）。（項目の dai は枠 1261 ② で見なくなった）
const SAIGO = -1;
const danNa = t => t === SAIGO ? '最後' : TIER_NA[t];
const tierOfHead = h => /^\s*印：最優先/.test(h) ? 3 : /^\s*印：優先/.test(h) ? 2 : SYS_HEAD.test(h) ? 1 : /^\s*印：最後/.test(h) ? SAIGO : 0;
// 枠 1261 ②：台を名指しする印（ichidaiDake・dai）は見ない。最後の段より先に済ませる物は、台を問わず全部を数える（who・x は前の呼び方のまま受けて使わない）
const saigoMae = (d, who, x) => d.items.filter(y => tierOf(y) !== SAIGO && !y.sumi && !y.temachi).map(y => y.waku);   // 最後の段より先に済ませる物（残っている間は最後を取らない）
const juni = items => items.slice().sort((a, b) => (tierOf(b) - tierOf(a)) || (a.seq - b.seq));
const tsugiSaisaki = d => { const x = juni(d.items).find(y => tierOf(y) === 3 && !y.sumi); return x ? { waku: x.waku, at: nowS() } : null; };
// 枠 1175：extra＝{ kami: [紙の名…] }（kamiMiru の答え）。渡さなければ前と同じ（紙を見るのは呼び手の main・ireruKami）
function ireru(st, waku, tier, extra) {
  const t = tier === true ? 1 : (Number(tier) || 0), ex = extra || {}, km = (ex.kami || []).map(String);
  return kawaru(st, P_NARABI, EMPTY_N, d => {
    if (hakoNi(d, waku)) return { kakanai: true, hako: true, ireta: null, why: 'frame ' + waku + ' is in the box (hako): fix the paper and run kakari.js modosu ' + waku };   // w1270
    const x0 = d.items.find(x => x.waku === String(waku));
    if (x0) {
      // 枠 1175：もう列に在る枠には、新しい紙の名だけを足す（窓が今の列の紙の無い物に紙を付ける口）
      if (!extra) return { kakanai: true, ari: true };
      const nw = km.filter(k => !(x0.kami || []).includes(k));   // 枠 1261 ②：一代目だけの印は足さない
      if (x0.sumi && !nw.length) return { kakanai: true, ari: true, sumi: true };   // 枠 1182：済みの枠は、新しい紙が無ければ触らない
      if (!nw.length) return { kakanai: true, ari: true, kami: x0.kami || [] };
      x0.kami = (x0.kami || []).concat(nw);
      // 枠 1182（12-29 センコ「続きの紙がある枠を「済み」のままにしない」）：済みの枠に新しい紙を足したら、済みと取りの印を外して列に戻す（回し手は済みの枠の紙を取らないため）
      const okoshita = !!x0.sumi; if (okoshita) { x0.sumi = null; x0.taken = null; }
      return { ari: true, kamiTashita: nw, kami: x0.kami, okoshita };
    }
    d.seq += 1; const it = { waku: String(waku), tier: t, sys: t === 1 ? 1 : 0, seq: d.seq, at: nowS(), taken: null, sumi: null, bubun: [] };
    if (extra) it.kami = km;   // 枠 1261 ②：ichidaiDake・dai は書かない
    d.items.push(it);
    if (t === 3 && !d.saisaki) d.saisaki = { waku: String(waku), at: nowS() };   // 最優先は着いた時に旗も立てる（もう立っていれば済んだ後に次として立つ）
    const o = { ireta: String(waku), tier: t, dan: danNa(t), sys: t === 1 };
    if (extra) o.kami = km;
    return o;
  });
}
// ---- 枠 1175：紙（shigoto/）・一代目だけ・途中（tochuu）・手待ち（temachi） ----
const KAMI_DIR = 'shigoto', KEKKA_DIR = 'kekka', TEMACHI_DIR = 'temachi';
const TOCHUU_MAX = kimari('kakari.TOCHUU_MAX', 3);   // 三回続けて途中で返ったら列に戻さず temachi
const wakuOfKami = n => { const m = /^w([0-9]{4})-/.exec(String(n || '')); return m ? m[1] : ''; };   // 回し手の Get-WakuOf と同じ読み方
const isKami = n => /\.md$/i.test(String(n || ''));                                                   // 回し手の Get-PaperOrder（*.md）と同じ
const yWakuOfKami = n => { const m = /^y([0-9]{4})-/.exec(String(n || '')); return m ? m[1] : ''; };   // 枠 1226：kami-wake.js が出す y<枠>-… の紙。列に入れる（ireru）時だけ枠の紙として読む
// この台が取らない項目（枠 1175：temachi／枠 1176：最後の段は、ほかが残る間）。枠 1261 ②：台の名の印は見ない（やれるかは紙の中身で yareruMiru が見る）
const toraNai = (x, who, d, mi) => !!x.temachi   // w1265: mi = { st, cache } -> saigoMaeMiru (what this machine can do)
  || (!!x.tashikame && nowS() < Number(x.tashikame.miru))   // 枠 1324：確かめ待ちは見る刻まで取らない
  || (tierOf(x) === SAIGO && !!d && (mi ? saigoMaeMiru(mi.st, mi.cache, d, who) : saigoMae(d, who, x)).length > 0);
// ---- 枠 1261 ①：紙の中身を読み、その台でやれる仕事かを見る ----
//   紙に書かれた家の下の道を拾い、この台に在るかを見る。無い道が一つでもあれば、この台ではやれない（片方の台にしか無い台本の仕事）。
//   拾う形：~/…・~\…・C:/Users/<名>/…（名は台ごとに違ってよい・家の道に読み替える）・%USERPROFILE%\…・$HOME/…・$env:USERPROFILE\…。
//   道の字は英数字と . _ - / \ だけ（和文・空白・括弧・` で切れる）。* や < の入った道（形だけの道）と、家そのものは見ない。
const HOME_OF = () => process.env.KAKARI_HOME || os.homedir();
const YARENAI_MAI_S = kimari('kakari.YARENAI_MAI_S', 5 * 60);      // 同じ訳の控えを書き直す最短の間（一手ごとに commit を積まない）
const YARENAI_MIRU_S = kimari('kakari.YARENAI_MIRU_S', 15 * 60);    // 回り（Get-NoToru）が控えを「今はやれない」と数える間。過ぎたら一度取りに来て見直す
// w1310：これから作る道の見分け（korekara に足す）。道のすぐ後ろ（次の道・、・。・行の終わりまで）に「作る・書く・足す・置く」が在るか、
//   すぐ前（同じ句の 12 字まで）に「新しい・新たな・新しく」が在る道。親の入れ物がこの台に無い道は yareruOf で数え続ける。
const KOREKARA_ATO = /作[るりっ](?!値)|書[くきい]|足[すし]|置[くきい]/, KOREKARA_MAE = /新し[いく]|新たな?/;
const MICHI_HAJIME = /~|%USERPROFILE%|\$HOME|\$env:USERPROFILE|[A-Za-z]:[\\/]+Users[\\/]/i;
function michiOfText(text, korekara) {
  const s = String(text || '').replace(/^\uFEFF/, ''), out = new Set();
  const re = /(?:~|%USERPROFILE%|\$HOME|\$env:USERPROFILE|\b[A-Za-z]:[\\/]+Users[\\/]+[A-Za-z0-9._-]+)((?:[\\/]+[A-Za-z0-9._-]+)+)/gi;
  let m;
  while ((m = re.exec(s))) {
    const pre = s[m.index - 1];
    if (m[0][0] === '~' && pre && /[A-Za-z0-9_~-]/.test(pre)) continue;   // 語の途中の ~ は道ではない
    let j = m.index + m[0].length; while (s[j] === '/' || s[j] === '\\') j++;
    const nx = s[j];
    if (nx === '*' || nx === '<' || nx === '{' || nx === '$' || nx === '%') continue;   // 形だけの道（続きに * や <名> が付く）
    let rest = m[1].replace(/\\/g, '/').replace(/\/+/g, '/').replace(/[.]+$/, '').replace(/\/+$/, '');
    if (!rest || rest === '/' || /(^|\/)\.\.(\/|$)/.test(rest)) continue;
    out.add('~' + rest);
    if (korekara) {
      let ato = s.slice(j).split(/[、。\n]/)[0]; const k = ato.search(MICHI_HAJIME); if (k >= 0) ato = ato.slice(0, k);
      const mae = s.slice(Math.max(0, m.index - 12), m.index).split(/[、。\n]/).pop();
      if (KOREKARA_ATO.test(ato) || KOREKARA_MAE.test(mae)) korekara.add('~' + rest);
    }
  }
  return [...out].sort();
}
const michiAru = p => { try { return fs.existsSync(path.join(HOME_OF(), p.replace(/^~\/?/, ''))); } catch (e) { return false; } };
// w1310：これから作る道で、親の入れ物がこの台に在る物（無くてもやれない理由に数えない）
const korekaraYoshi = (p, korekara) => korekara.has(p) && michiAru(p.replace(/\/[^/]+$/, '') || '~');
// 紙の中身（名→字。読めない紙は null）からこの台の答え：{ ok:true } か { ok:false, nai:[道…] }。
//   もう一台の控え（x.yarenai[もう一台].nai）に、この台の無い道が全部入っていれば、どちらの台にも無いので取らず箱へ（hakoE・w1291）。
function yareruOf(x, who, texts) {
  const nai = new Set();
  for (const t of texts) { const kk = new Set(); for (const p of michiOfText(t, kk)) if (!michiAru(p) && !korekaraYoshi(p, kk)) nai.add(p); }
  if (!nai.size) return { ok: true };
  const o = hokaOf(who), h = o && x.yarenai && x.yarenai[o];
  const naiA = [...nai].sort();
  if (h && Array.isArray(h.nai) && naiA.every(p => h.nai.includes(p))) return { ok: false, nai: naiA, hakoE: true };   // w1291: neither machine has it -> not taken, into the box
  // w1270: the other machine left its note and the paper still names every path of that note -> neither machine can do it (hakoE)
  const naSet = new Set(); for (const t of texts) for (const p of michiOfText(t)) naSet.add(p);
  if (h && Array.isArray(h.nai) && h.nai.length && h.nai.every(p => naSet.has(p))) return { ok: false, nai: naiA, hakoE: true };
  return { ok: false, nai: naiA };
}
// 控えを書く（道と刻だけ）。訳が同じで YARENAI_MAI_S より新しければ書かない。書いたら true
function yarenaiKaku(d, x, who, nai) {
  x.yarenai = x.yarenai || {}; const c = x.yarenai[who], t = nowS();
  if (c && (c.nai || []).join('\n') === nai.join('\n') && t - Number(c.at) >= 0 && t - Number(c.at) < YARENAI_MAI_S) return false;
  x.yarenai[who] = { nai, at: t };
  kirokuKaku(d, { ji: 'yarenai', waku: x.waku, by: who, n: nai.length });
  return true;
}
// 回り（nidaime-shigoto.ps1 の Get-NoToru）が列だけから見る：この台の控えが YARENAI_MIRU_S より新しく、もう一台の控えで「どちらにも無い」と分からない間は true
function yarenaiIma(x, who, t) {
  const c = x && x.yarenai && x.yarenai[who]; if (!c || x.taken) return false;
  const now = Number(t) || nowS();
  if (now - Number(c.at) >= YARENAI_MIRU_S) return false;
  const h = x.yarenai[hokaOf(who)];
  // w1291: no exception when the other machine lacks the same paths (that frame goes into the box, it is not taken)
  return true;
}
// 紙を読む（呼び手ごとに一度だけ・kawaru のやり直しで読み直さない）。名→字。shigoto/ に無い紙は ''（道の書かれていない紙と同じ）。読めなければ null
function kamiYomi(st, cache, k) {
  if (cache.has(k)) return cache.get(k);
  let t; try { const g = st.get(KAMI_DIR + '/' + k); t = g ? g.text : false; } catch (e) { t = null; }   // w1264: not in shigoto/ -> false (not taken)
  cache.set(k, t); return t;
}
// その項目の見る紙：名指し（kami）があればそれだけ、無ければ x.kami のうち済んでいない物
function yareruMiru(st, cache, x, who, kami) {
  const ks = kami ? [kami] : (x.kami || []).filter(k => !(x.kamiSumi || []).includes(k));
  const texts = [];
  const kamiNai = [];   // w1264: papers of this frame that are not in shigoto/ (moved to shigoto-yasumi/ and so on)
  for (const k of ks) { const t = kamiYomi(st, cache, k); if (t == null) return { ok: false, yomenai: k }; if (t === false) { kamiNai.push(k); continue; } texts.push(t); }
  if (!texts.length) return { ok: false, kamiNai };   // w1264: no paper in shigoto/ -> left in the queue with no mark
  return yareruOf(x, who, texts);
}
// その枠の紙を見る。{ kami:[名…] } か { nai:true, why }（終了 6）か { dame:true, why }（一覧が読めない・終了 2）
// w1265 (paper w1265-zenbu-miru): look at the whole queue. The frames before the last tier that keep it waiting are only
//   those this machine could still do or is doing. Not counted: a frame this machine cannot do (yarenai), a frame
//   whose paper is not in shigoto/ (kamiNai), a frame taken by the other machine that this machine cannot do.
//   Counted: own work in progress, a frame this machine can do, a paper that cannot be read now (yomenai).
function saigoMaeMiru(st, cache, d, who) {
  const out = [];
  for (const y of d.items) {
    if (tierOf(y) === SAIGO || y.sumi || y.temachi) continue;
    if (y.taken && y.taken.by === who) { out.push(y.waku); continue; }   // own work in progress: the last tier waits (w1176)
    const v = yareruMiru(st, cache, y, who, '');
    if (!v.ok && v.nai) continue;                  // this machine cannot do it
    if (!v.ok && v.kamiNai) continue;              // its paper is not in shigoto/: not taken here
    out.push(y.waku);
  }
  return out;
}
// w1270 (paper w1270-hako): the box. A frame neither machine can do leaves items and goes into d.hako (the item as it was,
//   with hakoIri {at, by}). Nothing takes it from the box. modosu puts it back on the same tier (Senko, by hand).
const hakoHi = () => new Date((nowS() + 9 * 3600) * 1000).toISOString().slice(0, 10);   // the day in JST
function hakoKazu(d, k) {
  d.hakoKazu = d.hakoKazu || {}; const h = hakoHi(), c = d.hakoKazu[h] || { ochi: 0, modoshi: 0 };
  c[k] = (Number(c[k]) || 0) + 1; d.hakoKazu[h] = c;
  const ks = Object.keys(d.hakoKazu).sort(); while (ks.length > 14) delete d.hakoKazu[ks.shift()];
}
function hakoIreru(d, x, who) {
  d.hako = d.hako || [];
  d.items = d.items.filter(y => y !== x);
  x.taken = null; x.hakoIri = { at: nowS(), by: who };
  if (hataOf(d) === String(x.waku)) d.saisaki = tsugiSaisaki(d);   // w1291: the flag goes to the next top-tier frame (or down)
  d.hako.push(x);
  hakoKazu(d, 'ochi');
  kirokuKaku(d, { ji: 'hako', waku: x.waku, by: who });
}
const hakoNi = (d, w) => (d.hako || []).find(y => y.waku === String(w)) || null;
function hakoOf(d) {
  return (d.hako || []).map(x => ({ waku: x.waku, tier: tierOf(x), dan: danNa(tierOf(x)), kami: x.kami || [], nai: { ichidai: (x.yarenai && x.yarenai.ichidai && x.yarenai.ichidai.nai) || [], nidaime: (x.yarenai && x.yarenai.nidaime && x.yarenai.nidaime.nai) || [] }, at: x.hakoIri ? x.hakoIri.at : 0, by: x.hakoIri ? x.hakoIri.by : '' }));
}
// modosu <frame> [--kami <name>]: out of the box, back into items on the same tier (tier and seq kept). The papers are
//   looked at again in shigoto/ (kamiMiru); papers already done (kamiSumi) stay; the notes yarenai are cleared.
// w1271 (paper w1271-hako-narashi): the box of the panel also shows the stalled frames (main:state.json panelView.stall.rows).
//   A frame of the queue in that list leaves items into the box (hakoIri.tomari, tomariOchi); the machine holding it lets it go.
//   A frame the other machine holds is left to that machine. Every tier goes (w1291). A frame put back by modosu (tomariOchi) is not dropped again.
const tomariMemo = new WeakMap();
function tomariNo(st) {   // { frame: 1 } of the stalled frames, or null when state.json cannot be read (then nothing is dropped)
  if (tomariMemo.has(st)) return tomariMemo.get(st);
  let o = null;
  try {
    const g = st.getMain ? st.getMain('state.json') : null;
    const j = g ? JSON.parse(String(g.text).replace(/^\uFEFF/, '')) : null;
    const rows = (j && j.panelView && j.panelView.stall && Array.isArray(j.panelView.stall.rows)) ? j.panelView.stall.rows : null;
    if (rows) { o = {}; for (const r of rows) if (r && /^[0-9]{1,5}$/.test(String(r.no))) o[String(Number(r.no))] = 1; }
  } catch (e) { o = null; }
  tomariMemo.set(st, o); return o;
}
function tomariOtosu(d, who, st) {
  const tn = tomariNo(st), w = [];
  if (!tn) return w;
  for (const x of d.items.slice()) {
    if (x.sumi || x.tomariOchi || !tn[String(Number(x.waku))]) continue;   // w1291: every tier goes into the box (no tier kept out)
    if (x.taken && x.taken.by && x.taken.by !== who) continue;   // the machine holding it lets it go
    if (x.wake && (x.hashiru || []).some(h => h.by !== who)) continue;   // w1300: a split frame whose paper the other machine runs
    x.tomariOchi = 1; hakoIreru(d, x, who); x.hakoIri.tomari = 1; w.push(x.waku);
  }
  return w;
}
function modosu(st, who, waku, opt) {
  const w = String(waku), km = kamiMiru(st, w, opt || {});
  if (km.dame) return { dame: true, why: km.why };
  return kawaru(st, P_NARABI, EMPTY_N, d => {
    const h = hakoNi(d, w);
    if (!h) return { kakanai: true, nashi: true, why: 'frame ' + w + ' is not in the box (hako)' };
    if (km.nai) return { kakanai: true, nai: true, why: km.why };
    if (d.items.some(y => y.waku === w)) return { kakanai: true, dame: true, why: 'frame ' + w + ' is in the queue too' };
    d.hako = d.hako.filter(y => y !== h);
    const ks = h.kamiSumi || [];
    h.kami = [...new Set((h.kami || []).filter(k => ks.includes(k)).concat(km.kami))];
    delete h.hakoIri; delete h.yarenai; h.taken = null;
    d.items.push(h);
    if (tierOf(h) === 3 && !d.saisaki) d.saisaki = { waku: w, at: nowS() };   // w1291: the same as ireru
    hakoKazu(d, 'modoshi');
    kirokuKaku(d, { ji: 'modosu', waku: w, by: who });
    return { modoshita: w, tier: tierOf(h), dan: danNa(tierOf(h)), kami: h.kami, hako: d.hako.length };
  });
}
function kamiMiru(st, waku, opt) {
  const o = opt || {}, w = String(waku);
  if (!st.list) return { dame: true, why: '置き場に一覧が無い' };
  const names = st.list(KAMI_DIR);
  if (names == null) return { dame: true, why: 'shigoto/ の一覧が読めない' };
  let kami;
  if (o.kami) {
    const k = String(o.kami).replace(/^.*[\\/]/, '');
    if (!names.includes(k)) return { nai: true, why: '名指しの紙 shigoto/' + k + ' が無い' };
    if (!isKami(k) || wakuOfKami(k) !== w && yWakuOfKami(k) !== w) return { nai: true, why: '名指しの紙 ' + k + ' は枠 ' + w + ' の紙の名（w' + w + '-….md）ではない' };
    kami = [k];
  } else {
    kami = names.filter(n => isKami(n) && (wakuOfKami(n) === w || yWakuOfKami(n) === w)).sort();
    if (!kami.length) return { nai: true, why: '枠 ' + w + ' の紙（shigoto/w' + w + '-….md）が無い。紙を置いてから入れる' };
  }
  return { kami };   // 枠 1261 ②：「一代目だけ」の行と --ichidai-dake は見ない
}
function ireruKami(st, waku, tier, opt) {
  const km = kamiMiru(st, waku, opt);
  if (km.dame) return { dame: true, why: km.why };
  if (km.nai) return { kakanai: true, ireta: null, kamiNai: true, why: km.why };
  return ireru(st, waku, tier, km);   // 枠 1261 ②：台の名（--dai）は渡さない
}
// ② 途中で返す：残りの紙を新しい名で置き（上書きしない）、印を外して列に戻す。三回目は temachi（紙は temachi/）。
// w1294: a frame let go (tebanasu / the restart: no mark, nothing running) while a worker ran its paper --moto: that worker's
//   rest paper is still put and --moto goes into kamiSumi (the paper has its answer in kekka/ and is not taken again);
//   sumi <frame> --kami <paper> (MARK: OWARI) the same. The frame is done when all its papers are (w1226).
//   A frame taken since (by either machine) is not this worker's: refused as before.
const tochuuNushi0 = (x, who, moto) => { if (x.taken) return x.taken.by === who; const mt = String(moto || '').replace(/^.*[\\/]/, ''); return !!mt && (x.kami || []).includes(mt) && !(x.kamiSumi || []).includes(mt) && !(x.hashiru || []).length; };
// 枠 1300（紙 w1300-kowake）：分けた枠（x.wake）は枠の印（taken）を持たず、紙ごとに走りの控え（hashiru）で持つ。どちらの台も空いた紙を一枚ずつ取る。
//   その紙の持ち主＝hashiru にこの台の名がある。誰の hashiru にも無い紙（手放し・切れた印の後）は w1294 と同じく走っていた台が返せる。
const wakeNushi = (x, who, kami) => { const k = String(kami || '').replace(/^.*[\\/]/, ''); if (!k || !(x.kami || []).includes(k) || (x.kamiSumi || []).includes(k)) return false; const h = (x.hashiru || []).filter(y => y.kami === k); return h.length ? h.some(y => y.by === who) : true; };
// 枠 1317（紙 w1317-junban・本人 1-2「いや、こういうのやめてほしいんだよ。」「ニンニクで」）：順番にしかできない紙は、前の紙が済むまで、どの台も取らない。
//   x.ato＝{ <紙の名>: [<前の紙の名>…] }（wakeru が残す）。前の紙が全部 kamiSumi に入るまで、その紙は空いた紙に数えない（toru・toru-na とも）。
//   前の紙が途中で返って続きの紙に替わった時・分け直された時は、後の紙が替わった紙も待つ（atoKaeru）。手待ちになった前の紙は済んでいないので、後の紙は待つまま。
const maeMada = (x, k) => ((x.ato || {})[k] || []).filter(m => !(x.kamiSumi || []).includes(m));
const atoKaeru = (x, moto, neu) => { if (!x.ato) return; for (const k of Object.keys(x.ato)) if (x.ato[k].includes(moto)) x.ato[k] = x.ato[k].concat(neu.filter(n => n !== k && !x.ato[k].includes(n))); if (x.ato[moto]) for (const n of neu) x.ato[n] = x.ato[moto].slice(); };
const wakeAki = x => (x.kami || []).filter(k => !(x.kamiSumi || []).includes(k) && !(x.hashiru || []).some(h => h.kami === k) && !maeMada(x, k).length);   // 分けた枠の、誰も走らせていない済んでいない紙（枠 1317：前の紙が済んだ物だけ）
const tochuuNushi = (x, who, moto) => (x.wake && !x.taken) ? wakeNushi(x, who, moto) : tochuuNushi0(x, who, moto);
function tochuu(st, who, waku, kamiPath, moto) {
  const w = String(waku);
  const g0 = st.get(P_NARABI), d0 = g0 ? JSON.parse(g0.text) : EMPTY_N, x0 = d0.items.find(y => y.waku === w);
  if (!x0 || x0.sumi || !tochuuNushi(x0, who, moto)) return { dame: true, why: '自分の取りかけではない' };   // w1294
  let text; try { text = fs.readFileSync(kamiPath, 'utf8'); } catch (e) { return { dame: true, why: '残りの紙が読めない' }; }
  if (!text.trim()) return { dame: true, why: '残りの紙が空' };
  // 元の名：--moto（枠の合う紙の名）＞ 項目の kami の最後 ＞ 残りの紙の道の名（枠の合う物）＞ w<枠>-kami.md。-tsuzuki-N は外してから足す
  const cand = [moto, (x0.kami || []).slice(-1)[0], String(kamiPath).replace(/^.*[\\/]/, '')].map(s => String(s || '').replace(/^.*[\\/]/, ''));
  let base = cand.find(s => isKami(s) && wakuOfKami(s) === w) || ('w' + w + '-kami.md');
  base = base.replace(/\.md$/i, '').replace(/(-tsuzuki-[0-9]+)+$/, '');
  // 枠 1300：分けた枠は、分けた紙ごとに続けて途中で返った数を数える（ほかの紙の途中返りで枠ごと手待ちにしない）
  const nOf = x => x.wake ? (Number((x.wakeTochuu || {})[base]) || 0) : (x.tochuu && Number(x.tochuu.n) || 0);
  const n = nOf(x0) + 1, toTemachi = n >= TOCHUU_MAX;
  const dir = toTemachi ? TEMACHI_DIR : KAMI_DIR;
  const have = new Set([].concat(st.list(KAMI_DIR) || [], st.list(KEKKA_DIR) || [], st.list(TEMACHI_DIR) || []));
  let name = null;
  for (let k = 1; k <= 99 && !name; k++) {
    const nm = base + '-tsuzuki-' + k + '.md';
    if (have.has(nm)) continue;
    const r = st.put(dir + '/' + nm, text, null);   // sha 無し＝無い時だけ作る（在れば断られる＝上書きしない）
    if (r === 'ok') name = nm; else if (r === 'dame') return { dame: true, why: dir + '/' + nm + ' を置けない' };
  }
  if (!name) return { dame: true, why: '続きの紙の名が空かない' };
  const r = kawaru(st, P_NARABI, EMPTY_N, d => {
    const x = d.items.find(y => y.waku === w);
    if (!x || x.sumi || !tochuuNushi(x, who, moto)) return { kakanai: true, dame: true, why: '自分の取りかけではない（紙は ' + dir + '/' + name + ' に置いた）', kami: name };
    const m = nOf(x) + 1;
    if (x.wake) { x.wakeTochuu = x.wakeTochuu || {}; x.wakeTochuu[base] = m; }   // 枠 1300
    x.tochuu = { n: m, at: nowS(), by: who, kami: name };
    // w1277: the rest paper stands for the paper it continues (--moto, or the only not-done paper): that one goes into
    //   kamiSumi, so the frame is done when the rest paper is. The mark stays while another paper of the frame runs.
    const km0 = x.kami || [], ks0 = x.kamiSumi || [], mi = km0.filter(k => !ks0.includes(k));
    const mt = String(moto || '').replace(/^.*[\\/]/, '');
    const kawari = dir !== KAMI_DIR ? '' : (mt ? (mi.includes(mt) ? mt : '') : (mi.length === 1 ? mi[0] : ''));
    x.hashiru = (x.hashiru || []).filter(h => h.kami !== mt && h.kami !== kawari);
    if (!x.hashiru.length) x.taken = null;
    if (dir === KAMI_DIR) x.kami = km0.concat([name]);
    if (kawari) { x.kamiSumi = ks0.filter(k => k !== kawari).concat([kawari]); x.tochuu.kawari = kawari; atoKaeru(x, kawari, [name]); }   // 枠 1317：後の紙は続きの紙も待つ
    kirokuKaku(d, { ji: 'tochuu', waku: x.waku, by: who, n: m });
    if (m >= TOCHUU_MAX || toTemachi) {
      x.temachi = { at: nowS(), why: m + ' 回続けて途中で返った（列に戻さない・手待ちの一覧へ）', kami: dir + '/' + name };
      kirokuKaku(d, { ji: 'temachi', waku: x.waku, by: who, n: m });
      return { tochuu: x.waku, n: m, temachi: x.temachi, kami: name, dir };
    }
    return { tochuu: x.waku, n: m, kaeshita: x.waku, kami: name, dir };
  });
  return r;
}
// 枠 1300（紙 w1300-kowake・本人 1-2「大きい仕事を取った台が、最初の一手で小さい紙にわけて列に戻して、空いた人がそれぞれ取る形」「ニンニクで。」）：
//   wakeru <枠> --kami <小さい紙の道> --kami <道> … [--moto <元の紙の名>]：自分の持つ紙を、二枚以上の小さい紙に分けて shigoto/<元の名>-wake-<N>.md に置き
//   （N は shigoto/・kekka/・temachi/ に無い数・在る名は上書きしない）、元の紙（--moto、無ければ済んでいない紙の全部）を kamiSumi に、
//   小さい紙を kami に足し、枠の印を外して列に戻す（x.wake）。分けた後の紙は、どちらの台も toru・toru-na で一枚ずつ取る（走りの控え hashiru）。
//   紙が全部済むと枠が済む（枠 1226・1277 のまま）。どう分けるか（何枚・どの段）は取った台が決める。同じファイルを触る段は一枚にまとめる（紙の守る事）。
// 枠 1302（紙 w1302-kanarazu・本人 1-2「必ず分けるにした方がいいんじゃない？」「時間で30分以内とかそういうふうに決めらんない？」「ニンニクで、」）：
//   大きい仕事に限らず、仕事を取ったら必ず最初の一手で分ける。一人で30分持ったら、残りを分けて列に戻す（wakeru --moto <持っている紙>）。
//   分けた紙（名に -wake-N の在る紙・その続きの紙）は、取ってすぐは分け直さない（30分持った時だけ残りを分ける＝分け続けない）。
//   分けられない時は wakenai <枠> --kami <紙> --wake <訳> で訳を書いて続け（訳は x.wakenai に数える）、mite が30分ごとに残りを分けるかを訊く。
const WAKE_FUN = kimari('kakari.WAKE_FUN', 30);   // 一人で持ってよい分（過ぎたら残りを分ける・分けられなければ訳を書いて続け、また30分で見直す）
const kamiNa = s => String(s || '').replace(/^.*[\\/]/, '');
const isWakeMono = k => /-wake-[0-9]+(-tsuzuki-[0-9]+)*\.md$/i.test(String(k || ''));   // 分けてできた紙（とその続き）
// 枠 1327（紙 w1327-juuroku-wake-wake-1・分け 5：本人の言葉は公開の置き場なので伏せた〔必ず32枚に・量は均一に・余計な物は足さない〕）：
//   wakeru の --kami はちょうど WAKE_MAI 枚（取ってすぐも30分の残りも・小さい仕事も同じ）。紙にはそれぞれ一行「量：<分>分」。
//   量の行が無い・中身（量の行と空白を除く）が WAKE_NAKAMI_MIN 字より少ない・ほかの紙と中身が同じ（空白を除いて）・量の一番長いと一番短いの比が WAKE_HI を超える、が交じれば shigoto/ に置く前に断る。
//   30分の残りから分けた紙（wakeKai の shu 30 の紙とその続き）はもう分けない（二代まで＝紙が増え続けない）。
// 枠 1327（紙 w1327-juuroku-wake-wake-7・分け 7：本人の言葉は公開の置き場なので伏せた〔小さい仕事は中身で割れる所まで割り、埋め紙は作らない〕）：
//   割れる中身＝元の紙の「## する事」の頭の番号の行（1. 2. …・字下げの無い物）。その数を N（元の紙が読めないか する事 が無ければ N＝0）。
//   分けた紙にはそれぞれ一行「元：する事 <番号>[・<番号>…]」を書き、その番号の行の頭の字（空白と * ` を除いて WAKE_KEY 字）を紙に写す。
//   無い番号・頭の字の無い紙＝元の紙の する事 に無い仕事（埋め紙）として断る。どの番号も、どれかの紙に無ければ断る（中身を落とさない）。
//   小さい仕事＝N が 1〜31 で、量の合計が WAKE_MAI×WAKE_KO 分まで：ちょうど N 枚・一枚に番号一つ（番号ごとに一枚・まとめない＝割れるのに割らない逃げ道を無くす）。量の均一は見ない（中身で割った形）。
//   それ以外（N が32以上・N が 0・量の合計が WAKE_MAI×WAKE_KO 分を超える）：今まで通りちょうど WAKE_MAI 枚・量の比は WAKE_HI 倍まで。
const WAKE_MAI = 32, WAKE_HI = 3, WAKE_NAKAMI_MIN = 20;
const WAKE_KO = kimari('kakari.WAKE_KO_FUN', 10), WAKE_KEY = 12;
const RYOU_RE = /^[ \t]*量[ \t]*[：:][ \t]*([0-9０-９]+(?:[.．][0-9０-９]+)?)[ \t]*分/m;
const MOTO_SURU_RE = /^[ \t]*元[ \t]*[：:][ \t]*する事[ \t]*([0-9０-９][0-9０-９、,，・ \t]*)/m;
const hankaku = t => String(t).replace(/[０-９．]/g, c => c === '．' ? '.' : String(c.charCodeAt(0) - 0xff10));
const keyOf = s => String(s || '').replace(/[\s*`]/g, '');
// 元の紙の する事 の頭の番号の行（何枚も元があれば並べた順につなぐ）。[{ n, key }]
function suruOf(motoTexts) {
  const o = [];
  for (const t of motoTexts || []) {
    let inS = false;
    for (const ln of String(t || '').split(/\r?\n/)) {
      if (/^#{1,6}[ \t]/.test(ln)) { inS = /^#{1,6}[ \t]*する事/.test(ln); continue; }
      const m = inS && /^([0-9０-９]+)[.．)）、][ \t]*(\S.*)$/.exec(ln);
      if (m) o.push({ n: o.length + 1, key: keyOf(m[2]).slice(0, WAKE_KEY) });
    }
  }
  return o;
}
function kinitsuMiru(texts, names, suru) {
  const su = suru || [], N = su.length, ryou0 = texts.map(t => { const m = RYOU_RE.exec(t); return m ? Number(hankaku(m[1])) : 0; });
  const kei0 = ryou0.reduce((a, b) => a + (b > 0 ? b : 0), 0);
  const ko = N > 0 && N < WAKE_MAI && kei0 <= WAKE_MAI * WAKE_KO;
  const mai = ko ? N : WAKE_MAI;
  const kata = ko ? { shu: 'nakami', mai, nakami: N, wake: '小さい仕事：元の紙の する事 が' + N + '行・量の合計' + kei0 + '分（' + (WAKE_MAI * WAKE_KO) + '分まで）＝する事 一行に一枚' }
    : { shu: 'kinitsu', mai, nakami: N, wake: N === 0 ? '元の紙に する事 の番号の行が無い（読めない）＝今まで通り' + WAKE_MAI + '枚・均一' : N >= WAKE_MAI ? 'する事 が' + N + '行（' + WAKE_MAI + '行以上）＝' + WAKE_MAI + '枚・均一' : '量の合計' + kei0 + '分（' + (WAKE_MAI * WAKE_KO) + '分を超える）＝大きい仕事・' + WAKE_MAI + '枚・均一' };
  if (texts.length !== mai) return { dame: true, kata, why: '分ける紙が' + texts.length + '枚（' + kata.wake + '：ちょうど' + mai + '枚）' };
  const ryou = [], seen = {}, kaburi = {};
  for (let i = 0; i < texts.length; i++) {
    const t = texts[i], nm = names[i], m = RYOU_RE.exec(t);
    if (!m) return { dame: true, why: '量の行（「量：<分>分」）が無い紙：' + nm };
    const r = Number(hankaku(m[1]));
    if (!(r > 0)) return { dame: true, why: '量が0の紙：' + nm };
    const naka = t.replace(new RegExp(RYOU_RE.source, 'gm'), '').replace(/\s+/g, '');
    if (naka.length < WAKE_NAKAMI_MIN) return { dame: true, why: '中身がほぼ無い紙（量の行と空白を除いて' + naka.length + '字・' + WAKE_NAKAMI_MIN + '字より少ない）：' + nm };
    if (seen[naka]) return { dame: true, why: 'ほかの紙と同じ中身の紙：' + nm + '＝' + seen[naka] };
    seen[naka] = nm; ryou.push(r);
    if (N > 0) {   // 枠 1327 分け 7：する事 に無い仕事（埋め紙）を断る
      const mm = MOTO_SURU_RE.exec(t);
      if (!mm) return { dame: true, kata, why: '元の行（「元：する事 <番号>」）が無い紙：' + nm };
      const ns = (hankaku(mm[1]).match(/[0-9]+/g) || []).map(Number);
      const tk = keyOf(t);
      for (const n of ns) {
        if (!(n >= 1 && n <= N)) return { dame: true, kata, why: '元の紙の する事 に無い仕事（する事 ' + n + '・する事 は1〜' + N + '）：' + nm };
        if (!tk.includes(su[n - 1].key)) return { dame: true, kata, why: 'する事 ' + n + ' の字（頭の「' + su[n - 1].key + '」）が無い紙＝する事 に無い仕事：' + nm };
      }
      if (ko && ns.length !== 1) return { dame: true, kata, why: '小さい仕事は一枚に する事 一つ（' + ns.length + 'つ書いた紙：' + nm + '・割れるのに割らない形は断る）' };
      for (const n of ns) { if (ko && kaburi[n]) return { dame: true, kata, why: 'する事 ' + n + ' が二枚に在る（' + kaburi[n] + '・' + nm + '＝一枚に一つ）' }; kaburi[n] = kaburi[n] || nm; }
    }
  }
  if (N > 0) { const nokori = su.filter(s => !kaburi[s.n]).map(s => s.n); if (nokori.length) return { dame: true, kata, why: 'どの紙にも無い する事：' + nokori.join('・') }; }
  const mx = Math.max.apply(null, ryou), mn = Math.min.apply(null, ryou);
  if (!ko && mx / mn > WAKE_HI) return { dame: true, kata, why: '量がずれている（一番長い' + mx + '分・一番短い' + mn + '分・比は' + WAKE_HI + '倍まで）' };
  return { ok: true, kata, ryou: { kei: ryou.reduce((a, b) => a + b, 0), mx, mn } };
}
const sanjuUmare = (x, k) => { const b = kamiNa(k).replace(/(-tsuzuki-[0-9]+)+(\.md)$/i, '$2'); return (x.wakeKai || []).some(r => r.shu === '30' && (r.kami || []).includes(b)); };
// この台がその紙（kami を省けば枠）を持ち始めた刻。持っていなければ null
const motsuKara = (x, who, kami) => {
  const k = kamiNa(kami), h = k ? (x.hashiru || []).find(y => y.kami === k && y.by === who) : null;
  if (h) return Number(h.at) || 0;
  if (x.taken && x.taken.by === who && (!k || ((x.kami || []).includes(k) && !(x.kamiSumi || []).includes(k)))) return Number(x.taken.at) || 0;
  return null;
};
// 見直しの形：hajime＝取ってまだ分けても訳を書いてもいない（分けた紙は除く）／sanjuppun＝持ち始めか前の訳から30分
function miruOf(x, who, kami) {
  const k = kamiNa(kami), t0 = motsuKara(x, who, k);
  if (t0 == null) return null;
  const now = nowS(), nai = (x.wakenai || []).filter(r => r.by === who && (r.kami || '') === k && Number(r.at) >= t0);
  const last = nai.length ? Number(nai[nai.length - 1].at) : null, since = last == null ? t0 : last;
  const mouWakenu = sanjuUmare(x, k);   // 枠 1327：30分の残りから分けた紙はもう分けない
  const hajime = !isWakeMono(k) && last == null, sanjuppun = !hajime && !mouWakenu && now - since >= WAKE_FUN * 60;
  return { t0, now, hajime, sanjuppun, mouWakenu, motsuFun: Math.floor((now - t0) / 60), tsugiFun: Math.max(0, Math.ceil((since + WAKE_FUN * 60 - now) / 60)), naiKazu: nai.length };
}
// 枠 1317：どの紙がどの紙の後か。--jun＝並べた順（二枚目は一枚目の後…）。紙の字の「分け N が済んでから」「分け N（…）が済んで」「分け N の後」も同じに読む（N＝この wakeru で並べた N 枚目）
const JUN_RE = /分け\s*([0-9０-９]+)\s*(?:[（(][^）)\n]*[）)])?\s*(?:の紙)?\s*(?:が|を)?\s*(?:済ん|済み|済む|終わ|の後)/g;
function junOf(texts, names, jun) {
  const o = {};
  texts.forEach((t, i) => {
    const mae = [];
    if (jun && i > 0) mae.push(names[i - 1]);
    const re = new RegExp(JUN_RE.source, 'g'); let m;
    while ((m = re.exec(String(t || '')))) { const n = Number(m[1].replace(/[０-９]/g, c => String(c.charCodeAt(0) - 0xff10))); if (n >= 1 && n <= names.length && n !== i + 1 && !mae.includes(names[n - 1])) mae.push(names[n - 1]); }
    if (mae.length) o[names[i]] = mae;
  });
  return o;
}
function wakeru(st, who, waku, paths, moto, jun) {
  const w = String(waku), ps = (paths || []).map(String).filter(Boolean);
  const g0 = st.get(P_NARABI), d0 = g0 ? JSON.parse(g0.text) : EMPTY_N, x0 = d0.items.find(y => y.waku === w);
  if (!x0 || x0.sumi) return { dame: true, why: '列に無いか済んだ枠' };
  const mt = kamiNa(moto), mi0 = (x0.kami || []).filter(k => !(x0.kamiSumi || []).includes(k));
  if (x0.taken ? x0.taken.by !== who : !(x0.wake && mt && motsuKara(x0, who, mt) != null)) return x0.wake && !mt ? { dame: true, mouWaketa: true, why: 'もう分けた枠（分けた枠は --moto <持っている紙> で、30分持った残りだけを分ける）' } : { dame: true, why: '自分の取った枠ではない' };
  if (ps.length < 1 || ps.length > WAKE_MAI) return { dame: true, why: '分ける紙が' + ps.length + '枚（--kami は大きい仕事でちょうど' + WAKE_MAI + '枚・小さい仕事で する事 の行の数・枠 1327）' };
  if (mt && !mi0.includes(mt)) return { dame: true, why: '--moto ' + mt + ' はこの枠の済んでいない紙ではない' };
  const moto0 = mt ? [mt] : mi0, t00 = motsuKara(x0, who, mt);
  const sanju = t00 != null && nowS() - t00 >= WAKE_FUN * 60;
  if (moto0.some(k0 => sanjuUmare(x0, k0))) return { dame: true, mouWaketa: true, why: '30分の残りから分けた紙はもう分けない（紙が増え続けない・wakenai で訳を書いて続ける・枠 1327）' };
  if (moto0.some(isWakeMono) && !sanju) return { dame: true, mouWaketa: true, why: '分けた紙は取ってすぐ分け直さない（' + WAKE_FUN + '分持ったら残りを分ける）' };
  const texts = [];
  for (const p of ps) { let t; try { t = fs.readFileSync(p, 'utf8'); } catch (e) { return { dame: true, why: '小さい紙が読めない：' + p.replace(/^.*[\\/]/, '') }; } if (!t.trim()) return { dame: true, why: '小さい紙が空：' + p.replace(/^.*[\\/]/, '') }; texts.push(t); }
  const mc = new Map(), motoT = moto0.map(k0 => kamiYomi(st, mc, k0)).filter(t0 => typeof t0 === 'string');   // 枠 1327 分け 7：元の紙の する事
  const kn = kinitsuMiru(texts, ps.map(kamiNa), suruOf(motoT));   // 枠 1327：shigoto/ に置く前に
  if (kn.dame) return kn;
  const cand = [mt, mi0.slice(-1)[0]].map(s => String(s || ''));
  let base = cand.find(s => isKami(s) && wakuOfKami(s) === w) || ('w' + w + '-kami.md');
  base = base.replace(/\.md$/i, '').replace(/(-(tsuzuki|wake)-[0-9]+)+$/, '');   // 枠 1302：分けた紙の残りも同じ並びの名（<元>-wake-N）
  // 枠 1327 分け 6：紙を一枚ずつ押さず、紙の全部と列の書き換えを一回の押しで置く（途中で切れても紙だけ残らない）
  return kawaruMatome(st, P_NARABI, EMPTY_N, [KAMI_DIR, KEKKA_DIR, TEMACHI_DIR], (d, have) => {
    const x = d.items.find(y => y.waku === w);
    if (!x || x.sumi || (x.taken ? x.taken.by !== who : !(x.wake && mt && motsuKara(x, who, mt) != null))) return { kakanai: true, dame: true, why: '自分の持っている紙ではない（紙も置いていない）' };
    const names = []; let k = 1;
    for (let i = 0; i < texts.length; i++) {
      let name = null;
      for (; k <= 999 && !name; k++) { const nm = base + '-wake-' + k + '.md'; if (!have.has(nm)) name = nm; }
      if (!name) return { kakanai: true, dame: true, why: '分けた紙の名が空かない（紙も置いていない）' };
      names.push(name);
    }
    const ks0 = x.kamiSumi || [], mi = (x.kami || []).filter(k2 => !ks0.includes(k2));
    const moto2 = mt ? (mi.includes(mt) ? [mt] : []) : mi;
    const t1 = motsuKara(x, who, mt), shu = t1 != null && nowS() - t1 >= WAKE_FUN * 60 ? '30' : 'toru';
    x.kami = (x.kami || []).concat(names.filter(n => !(x.kami || []).includes(n)));
    x.kamiSumi = ks0.filter(k2 => !moto2.includes(k2)).concat(moto2);
    x.hashiru = (x.hashiru || []).filter(h => !moto2.includes(h.kami));
    for (const m0 of moto2) atoKaeru(x, m0, names);   // 枠 1317：分け直した紙を待っていた紙は、分けた紙の全部を待つ
    const ed = junOf(texts, names, jun);
    for (const n of Object.keys(ed)) { x.ato = x.ato || {}; x.ato[n] = (x.ato[n] || []).concat(ed[n].filter(m0 => !(x.ato[n] || []).includes(m0))); }
    if (!x.wake) x.wake = { by: who, at: nowS(), kami: names, moto: moto2 };
    x.wakeKai = (x.wakeKai || []).concat([{ by: who, at: nowS(), shu, kami: names, moto: moto2 }]);   // 枠 1302：分けた回（toru＝取ってすぐ・30＝30分持って残りを）
    x.taken = null;   // 分けた枠は枠の印を持たない（ほかの紙を走らせていれば、その紙は hashiru でこの台の物のまま）
    kirokuKaku(d, Object.assign({ ji: 'wakeru', waku: x.waku, by: who, n: names.length, shu }, Object.keys(ed).length ? { jun: Object.keys(ed).length } : {}));
    return Object.assign({ waketa: x.waku, kami: names, moto: moto2, aki: wakeAki(x).length, shu, kata: kn.kata, oku: names.map((n, i) => ({ p: KAMI_DIR + '/' + n, text: texts[i] })) }, Object.keys(ed).length ? { ato: ed } : {});
  });
}
// 枠 1302：分けられない時の訳（--wake <訳>）。持っている紙のままで続ける。訳は項目の wakenai に数え、mite は30分後にまた訊く
function wakenai(st, who, waku, kami, why) {
  const w = String(waku), k = kamiNa(kami), wy = String(why || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!wy) return { dame: true, why: '--wake <分けられない訳> が無い' };
  return kawaru(st, P_NARABI, EMPTY_N, d => {
    const x = d.items.find(y => y.waku === w);
    if (!x || x.sumi) return { kakanai: true, dame: true, why: '列に無いか済んだ枠' };
    const m = miruOf(x, who, k);
    if (!m) return { kakanai: true, dame: true, why: '自分の持っている紙ではない' };
    if (m.hajime) return { kakanai: true, dame: true, why: '取った時は wakenai を書けない（必ず分ける：大きい仕事は' + WAKE_MAI + '枚・小さい仕事は する事 の行の数・枠 1327）' };
    const shu = '30';
    x.wakenai = (x.wakenai || []).concat([{ at: nowS(), by: who, kami: k, shu, why: wy }]);
    kirokuKaku(d, { ji: 'wakenai', waku: x.waku, by: who, kami: k, shu });
    return { wakenai: x.waku, kami: k, shu, kazu: x.wakenai.length, tsugiFun: WAKE_FUN };
  });
}
// 枠 1302：見るだけ。持っている紙を今分けるか（hajime・sanjuppun）、続けるか（tsugiFun 分後にまた見る）
function mite(st, who, waku, kami) {
  const g = st.get(P_NARABI), d = g ? JSON.parse(g.text) : EMPTY_N, x = d.items.find(y => y.waku === String(waku));
  if (!x || x.sumi) return { nai: true, why: '列に無いか済んだ枠' };
  const m = miruOf(x, who, kami);
  if (!m) return { nai: true, why: '自分の持っている紙ではない' };
  const suru = m.hajime || m.sanjuppun ? 'wakeru' : 'tsuzukeru';
  return { waku: x.waku, kami: kamiNa(kami), motsuFun: m.motsuFun, suru, hajime: m.hajime, sanjuppun: m.sanjuppun, tsugiFun: suru === 'wakeru' ? 0 : m.tsugiFun, wakenaiKazu: m.naiKazu,
    kotoba: suru === 'tsuzukeru' ? (m.mouWakenu ? 'そのまま続ける（30分の残りから分けた紙：もう分けない）' : 'そのまま続ける（' + m.tsugiFun + '分後にまた mite）')
      : m.hajime ? '取ったら必ず分ける：wakeru <枠> --moto <紙> --kami <道>…（大きい仕事はちょうど' + WAKE_MAI + '枚・量は均一に〔一番長いと一番短いの比は' + WAKE_HI + '倍まで〕／小さい仕事〔する事 の番号の行が1〜' + (WAKE_MAI - 1) + '行で量の合計が' + (WAKE_MAI * WAKE_KO) + '分まで〕は する事 一行に一枚・ちょうど行の数。どの紙にも一行「量：<分>分」と一行「元：する事 <番号>」とその行の字・する事 に無い仕事の紙〔数をそろえる埋め紙〕・中身の無い紙・同じ中身の紙は断られる）。取った時は wakenai を書けない'
      : WAKE_FUN + '分持った：残りを分ける（wakeru <枠> --moto <紙> --kami <道>…・枚数と量の行と元の行は同じ決め）／残りがもう分けられなければ wakenai <枠> --kami <紙> --wake <訳> を書いて続ける' };
}
const WAKERU_KOTOBA = '仕事を取ったら必ず最初の一手で node ~/.claude/kakari.js wakeru <枠> --moto <紙> --kami <小さい紙の道> --kami <道>… で分けて列に戻す（大きい仕事はちょうど' + WAKE_MAI + '枚・仕事量は均一に〔一番長いと一番短いの比は' + WAKE_HI + '倍まで〕。小さい仕事〔元の紙の する事 の番号の行が1〜' + (WAKE_MAI - 1) + '行で量の合計が' + (WAKE_MAI * WAKE_KO) + '分まで〕は中身で割れる所まで＝する事 一行に一枚・ちょうど行の数〔まとめない〕。どの紙にも一行「量：<分>分」と一行「元：する事 <番号>」とその行の字・する事 に無い仕事の紙〔数をそろえる埋め紙〕・中身の無い紙・同じ中身の紙・量の無い紙・量のずれた紙は断られる・枠 1327。同じファイルを触る紙は「分け N が済んでから」で後に回す。前の紙が済まないとできない紙は --jun で並べた順にするか、紙に「分け N が済んでから」と書く：前の紙が済むまで、どの台も取らない・枠 1317）。取った時は wakenai を書けない。30分持った残りがもう分けられない時だけ wakenai <枠> --kami <紙> --wake <訳> を書いて続け、mite <枠> --kami <紙> が30分ごとに残りを分けるかを訊く（枠 1300・1302・1327）';
// ---- 枠 1173：空きメモリ（②）・生きている印（③）・記録 ----
const MEM_MIN = kimari('kakari.MEM_MIN_MB', 0) * 1048576;   // ② 枠 1255（1-1 本人）：1.5GB の床を外して 0 に（作法48「空きメモリの床も無し」）
const freeB = () => (process.env.KAKARI_FREE_MB !== undefined && process.env.KAKARI_FREE_MB !== '') ? Number(process.env.KAKARI_FREE_MB) * 1048576 : os.freemem();
const memOf = () => { const b = freeB(); return { ok: b >= MEM_MIN, akiMB: Math.round(b / 1048576), yukaMB: Math.round(MEM_MIN / 1048576) }; };
const IKI_KIRE = kimari('kakari.IKI_KIRE_S', { ichidai: 60 * 60, nidaime: 30 * 60 });   // ③ 一代目 60 分・二代目 30 分
const IKI_MAI_S = () => (process.env.KAKARI_IKI_MAI_S !== undefined && process.env.KAKARI_IKI_MAI_S !== '') ? Number(process.env.KAKARI_IKI_MAI_S) : kimari('kakari.IKI_MAI_S', 60);
const KIROKU_MAX = kimari('kakari.KIROKU_MAX', 200);
const hokaOf = who => who === 'ichidai' ? 'nidaime' : who === 'nidaime' ? 'ichidai' : null;
const mochiOf = (d, who) => juni(d.items).filter(x => x.taken && x.taken.by === who && !x.sumi && tierOf(x) < 3);
// 自分の生きている刻を今に（前に書いてから IKI_MAI_S 秒より短ければ書き直さない＝一手ごとに commit を積まない）。書き直したら true
function ikiTsukeru(d, who, tsuyoku) {
  d.iki = d.iki || {}; const t = nowS(), c = d.iki[who];
  if (!tsuyoku && c && t - Number(c.at) >= 0 && t - Number(c.at) < IKI_MAI_S()) return false;
  d.iki[who] = { at: t }; return true;
}
// その台の生きている刻：iki[台].at。前の kakari.js の台は iki を書かないので、その台の印の taken.at（取った刻）の新しい方も見る
function ikiOf(d, o) {
  let a = d.iki && d.iki[o] ? Number(d.iki[o].at) || 0 : 0;
  for (const x of d.items) if (x.taken && x.taken.by === o && Number(x.taken.at) > a) a = Number(x.taken.at);
  return a;
}
function kirokuKaku(d, x) {
  d.kiroku = d.kiroku || []; d.kiroku.push(Object.assign({ at: nowS() }, x));
  if (d.kiroku.length > KIROKU_MAX) d.kiroku.splice(0, d.kiroku.length - KIROKU_MAX);
}
// ③ もう一台の生きている刻が切れていれば、その台の印（済んでいない・最優先の段でない枠）を外して列に戻す。外した枠には hazushi を残す（④ がこれを見る）
function hazusu(d, who) {
  const o = hokaOf(who); if (!o) return [];
  const t = nowS(), its = d.items.filter(x => x.taken && x.taken.by === o && !x.sumi && tierOf(x) < 3);
  const wk = d.items.filter(x => x.wake && !x.taken && !x.sumi && (x.hashiru || []).some(h => h.by === o));   // 枠 1300：分けた枠でもう一台が走らせていた紙
  if (!its.length && !wk.length) return [];
  const last = ikiOf(d, o);
  if (t - last <= IKI_KIRE[o]) return [];
  const out = [];
  for (const x of wk) {
    const ks = x.hashiru.filter(h => h.by === o).map(h => h.kami);
    x.hashiru = x.hashiru.filter(h => h.by !== o);
    kirokuKaku(d, { ji: 'hazushita', waku: x.waku, kara: o, by: who, iki: last, kami: ks });
    out.push({ waku: x.waku, kara: o, ikiMae: Math.floor((t - last) / 60), kami: ks });
  }
  for (const x of its) {
    x.hazushi = { kara: o, by: who, at: t, iki: last }; x.taken = null;
    kirokuKaku(d, { ji: 'hazushita', waku: x.waku, kara: o, by: who, iki: last });
    out.push({ waku: x.waku, kara: o, ikiMae: Math.floor((t - last) / 60) });
  }
  return out;
}
// 外した事を手元の記録にも一行（書けた後だけ呼ぶ）。置き場は saiyusen.txt と同じ所の kakari.log
function hazushiLog(who, hz) {
  if (!hz || !hz.length) return;
  try {
    const d0 = new Date(nowS() * 1000), z = x => String(x).padStart(2, '0');
    const ts = d0.getFullYear() + '-' + z(d0.getMonth() + 1) + '-' + z(d0.getDate()) + ' ' + z(d0.getHours()) + ':' + z(d0.getMinutes()) + ':' + z(d0.getSeconds());
    fs.appendFileSync(path.join(SAIYU_DIR(), 'kakari.log'), hz.map(h => ts + ' hazushita ' + h.waku + ' kara ' + h.kara + ' by ' + who + '（生きている印は ' + h.ikiMae + ' 分前）\n').join(''));
  } catch (e) { }
}
function toru(st, who) {
  // 最優先の旗が立っている間は新しい枠を取らず、止まれと返す。
  // 枠 1173 ②：空きメモリが 1.5GB 以上なら、取りかけがあっても一番上の印の無い枠に印を付ける（幾つでも）。未満なら取らず、自分の取りかけ（一番上）を続きとして返す。
  // 枠 1173 ③：取る直前に自分の生きている刻を今にし、もう一台の切れた印を外す（同じ書き込みの中＝sha の前提）。
  const mem = memOf(), cache = new Map();   // 枠 1261 ①：紙の字は一度だけ読む（kawaru のやり直しでも読み直さない）
  const r = kawaru(st, P_NARABI, EMPTY_N, d => {
    let kaku = ikiTsukeru(d, who);
    const hz = hazusu(d, who); if (hz.length) kaku = true;
    const tw = tomariOtosu(d, who, st); if (tw.length) kaku = true;   // w1271
    const base = { hazushita: hz.length ? hz : undefined, akiMB: mem.akiMB, tomari: tw.length ? tw : undefined };
    // 枠 1166 足し 2：旗の間は取りかけも新しい枠も渡さない。渡すはずだった枠（取りかけ・一番上）を断りとして控える。
    const hata = hataOf(d);
    if (hata) {
      const would = mochiOf(d, who)[0] || juni(d.items).find(x => !x.taken && !x.sumi && tierOf(x) < 3 && !toraNai(x, who, d));
      if (would) kotowariKaku(would.waku, hata);
      return Object.assign({ kakanai: !kaku, tomare: true, saisaki: hata }, base);
    }
    const mochi = mochiOf(d, who), mine = mochi[0];
    if (!mem.ok) {
      if (mine) return Object.assign({ kakanai: !kaku, waku: mine.waku, tier: tierOf(mine), sys: tierOf(mine) === 1, tsuzuki: true, memTarinai: true, mochi: mochi.map(x => x.waku) }, base);
      return Object.assign({ kakanai: !kaku, nashi: true, memTarinai: true, mochi: [] }, base);
    }
    // 枠 1175：temachi を飛ばす／枠 1261 ①：上から順に紙を読み、この台でやれない物は印を付けずに残して次を見る（やれない訳は yarenai[台] に道だけ）
    let top = null, ikka = null, topKami = ''; const yarenai = [], yomenai = [], kamiNai = [], hakoW = [];   // w1264: kamiNai / w1270: hakoW
    const kita = y => (y.tashikame && nowS() >= Number(y.tashikame.miru)) ? 1 : 0;   // 枠 1324：見る刻が来た確かめ待ちを先に見る
    for (const x of juni(d.items).sort((a, b) => kita(b) - kita(a))) {
      if (x.wake && !x.taken) {   // 枠 1300：分けた枠は、誰も走らせていない紙を一枚だけ取る（この台でやれる紙）
        if (x.sumi || tierOf(x) >= 3 || toraNai(x, who, d, { st, cache })) continue;
        for (const k of wakeAki(x)) { const y = yareruMiru(st, cache, x, who, k); if (y.ok) { topKami = k; ikka = y.ikkaNai || null; break; } }
        if (topKami) { top = x; break; }
        continue;
      }
      if (x.taken || x.sumi || tierOf(x) >= 3 || toraNai(x, who, d, { st, cache })) continue;   // w1265
      const y = yareruMiru(st, cache, x, who, '');
      if (y.kamiNai) { kamiNai.push(x.waku); continue; }   // w1264: the paper is not in shigoto/: no mark, no note, next frame
      if (y.yomenai) { yomenai.push(x.waku); continue; }   // 紙が読めない：取らず、控えも書かない（次の回りで見直す）
      if (!y.ok) { if (yarenaiKaku(d, x, who, y.nai)) kaku = true; if (y.hakoE) { hakoIreru(d, x, who); kaku = true; hakoW.push(x.waku); continue; } yarenai.push({ waku: x.waku, nai: y.nai }); continue; }   // w1270: hakoE -> box
      top = x; ikka = y.ikkaNai || null; break;
    }
    if (yarenai.length) base.yarenai = yarenai;
    if (yomenai.length) base.yomenai = yomenai;
    if (kamiNai.length) base.kamiNai = kamiNai;   // w1264
    if (hakoW.length) base.hako = hakoW;   // w1270: the frames this call put into the box
    if (!top) return Object.assign({ kakanai: !kaku, nashi: true, mochi: mochi.map(x => x.waku) }, base);
    if (ikka) base.ikkaNai = ikka;   // どちらの台にも無い道だけ＝これから作る物
    if (top.yarenai) delete top.yarenai;
    if (top.nokori) base.nokori = top.nokori.kaketa;   // 枠 1324：前の台で証拠が欠けた事の番号
    if (top.tashikame) base.tashikame = top.tashikame.koto;   // 枠 1324：見る刻が来た確かめ待ちの事の番号
    if (topKami) {   // 枠 1300
      hashiruTasu(top, who, topKami); kirokuKaku(d, { ji: 'toru', waku: top.waku, by: who, kami: topKami });
      return Object.assign({ waku: top.waku, tier: tierOf(top), sys: tierOf(top) === 1, at: nowS(), kami: topKami, wake: true, mochi: mochi.map(x => x.waku) }, base);
    }
    top.taken = { by: who, at: nowS() };
    kirokuKaku(d, { ji: 'toru', waku: top.waku, by: who });
    return Object.assign({ waku: top.waku, tier: tierOf(top), sys: tierOf(top) === 1, at: top.taken.at, mochi: mochi.map(x => x.waku).concat([top.waku]), wakeru: WAKERU_KOTOBA }, base);
  });
  if (!r.dame) hazushiLog(who, r.hazushita);
  return r;
}
// ima：回りが一手ごとに呼ぶ。最優先の旗があれば tomare と手伝う番・空いている部の数・自分の止めた枠を返す。無ければ続ける枠（取りかけ）を返す。
//   枠 1173 ③：自分の生きている刻を今にし、もう一台の切れた印を外す（どちらも要る時だけ書く）。出力に mochi（自分の取りかけ全部）。
function ima(st, who) {
  const r = kawaru(st, P_NARABI, EMPTY_N, d => {
    let kaku = ikiTsukeru(d, who);
    const hz = hazusu(d, who); if (hz.length) kaku = true;
    const tw = tomariOtosu(d, who, st); if (tw.length) kaku = true;   // w1271
    const mochi = mochiOf(d, who), mine = mochi[0];
    const hata = hataOf(d);   // 枠 1166 足し 2：kawaru が錠の写しを旗に揃える（もう一つの機械が立てた・下ろした旗もここで追う）
    const base = { kakanai: !kaku, hazushita: hz.length ? hz : undefined, mochi: mochi.map(x => x.waku), tomari: tw.length ? tw : undefined };
    if (hata) {
      const x = d.items.find(y => y.waku === hata) || { bubun: [] };
      const bb = x.bubun || [];
      return Object.assign({ tomare: true, tetsudau: hata, aki: bb.filter(b => !b.taken && !b.sumi).length, jibun: bb.filter(b => b.taken && b.taken.by === who && !b.sumi).map(b => b.id), tometa: mine ? mine.waku : null }, base);
    }
    return Object.assign({ tomare: false, tsuzuki: mine ? mine.waku : null }, base);
  });
  if (!r.dame) hazushiLog(who, r.hazushita);
  if (r.dame) return r;
  delete r.kakanai; return r;
}
function saisaki(st, waku) {
  return kawaru(st, P_NARABI, EMPTY_N, d => {
    const x = d.items.find(y => y.waku === String(waku));
    if (!x) return { kakanai: true, dame: true, why: '列に無い番' };
    if (x.sumi) return { kakanai: true, dame: true, why: '済んだ枠' };
    if (d.saisaki && d.saisaki.waku === x.waku) return { kakanai: true, saisaki: x.waku, ari: true };
    x.tier = 3; x.sys = 0; x.bubun = x.bubun || [];
    if (x.taken) { x.motoTaken = x.taken; x.taken = null; }   // 片方の印だった枠を最優先にした時は、印を外して二人の物にする（元の印は残す）
    if (!d.saisaki) d.saisaki = { waku: x.waku, at: nowS() };
    return { saisaki: d.saisaki.waku, matsu: d.saisaki.waku !== x.waku ? d.saisaki.waku : undefined };
  });
}
// 部を足す（最優先の枠の下の小分け。名は英小文字・数字・-）
function bubunIreru(st, waku, ids) {
  return kawaru(st, P_NARABI, EMPTY_N, d => {
    const x = d.items.find(y => y.waku === String(waku));
    if (!x) return { kakanai: true, dame: true, why: '列に無い番' };
    x.bubun = x.bubun || []; const nw = ids.map(String).filter(i => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(i) && !x.bubun.some(b => b.id === i));
    if (!nw.length) return { kakanai: true, ireta: [] };
    for (const i of nw) x.bubun.push({ id: i, taken: null, sumi: null });
    return { ireta: nw };
  });
}
// 部を取る：自分の取りかけの部があればそれ。無ければ一番上の空いた部に印（sha の前提で、二台が同時でも別の部になる）。
function toruBubun(st, who, waku) {
  return kawaru(st, P_NARABI, EMPTY_N, d => {
    const x = d.items.find(y => y.waku === String(waku));
    if (!x) return { kakanai: true, dame: true, why: '列に無い番' };
    // 枠 1166 足し 2：旗の間は、旗の立っている枠の部だけ渡す（本人「他の枠が空いてても入れちゃダメ」）。
    //   枠 1295：「旗の無い時も渡さない」は本人の言葉に元が無いので外した（旗の無い時は、どの枠の部も渡す）。前の字は kakari.js.bak-w1295
    const hata = hataOf(d);
    if (hata && hata !== String(waku)) { if (hata) kotowariKaku(String(waku), hata); return { kakanai: true, dame: true, tomare: !!hata, saisaki: hata, why: hata ? '最優先は ' + hata : '旗の立っている枠ではない' }; }
    const bb = x.bubun || [], mine = bb.find(b => b.taken && b.taken.by === who && !b.sumi);
    if (mine) return { kakanai: true, bubun: mine.id, tsuzuki: true };
    const b = bb.find(y => !y.taken && !y.sumi);
    if (!b) return { kakanai: true, nashi: true };
    b.taken = { by: who, at: nowS() };
    return { bubun: b.id };
  });
}
function bubunSumi(st, who, waku, id) {
  return kawaru(st, P_NARABI, EMPTY_N, d => {
    const x = d.items.find(y => y.waku === String(waku)), b = x && (x.bubun || []).find(y => y.id === String(id));
    if (!b || !b.taken || b.taken.by !== who) return { kakanai: true, dame: true, why: '自分の取った部ではない' };
    if (b.sumi) return { kakanai: true, sumi: true };
    b.sumi = { at: nowS() }; return { sumi: true, nokori: x.bubun.filter(y => !y.sumi).length };
  });
}
// 最優先を閉じる：枠を済みにして旗を下ろす（次の最優先があればそれが立つ）。止めていた機械は toru で自分の取りかけへ戻る。
function saisakiOwari(st, waku) {
  return kawaru(st, P_NARABI, EMPTY_N, d => {
    if (!d.saisaki || d.saisaki.waku !== String(waku)) return { kakanai: true, dame: true, why: '旗の立っている番ではない' };
    const x = d.items.find(y => y.waku === String(waku));
    if (x) { const SA = saMod(), hj = akashiMiru(st, new Map(), x, '', null, SA, SA ? akashiCommitOk(SA) : null); if (hj && (hj.dame || hj.kekka !== 'sumi')) return { kakanai: true, dame: true, why: '枠 1324：証拠が揃っていないので最優先を閉じない（' + hj.why + '）', kaketa: hj.kaketa }; }
    if (x) x.sumi = { at: nowS() };
    d.saisaki = tsugiSaisaki(d);
    return { owari: String(waku), tsugi: d.saisaki ? d.saisaki.waku : null };
  });
}
// 枠 1166（ichi2）：名指しで取る。二代目の紙（shigoto/w<枠>-….md）の枠だけに印を付ける。中身の無い印が残らないように、列の一番上を黙って取る形はやめた。
//   枠 1173：取る直前に生きている刻を今にし、もう一台の切れた印を外す（③）。新しく印を付けるのは空きメモリが 1.5GB 以上の時だけ（②・未満なら tarinai）。
// 枠 1226：kami（紙の名）を渡すと、その枠で走っている紙を x.hashiru に控える（同じ台が同じ枠の紙を何枚も同時に取る時の数え）。
//   同じ台の印の在る枠は、前と同じく tsuzuki で通す（二枚目も取れる）。sumi・kaesu に同じ kami を渡すと、その紙だけを閉じる。
const hashiruTasu = (x, who, kami) => { if (!kami) return; x.hashiru = (x.hashiru || []).filter(h => h.kami !== kami); x.hashiru.push({ kami, by: who, at: nowS() }); };
function toruNa(st, who, waku, kami) {
  const mem = memOf(), cache = new Map(); kami = kami ? String(kami).replace(/^.*[\\/]/, '') : '';
  const r = kawaru(st, P_NARABI, EMPTY_N, d => {
    let kaku = ikiTsukeru(d, who);
    const hz = hazusu(d, who); if (hz.length) kaku = true;
    const tw = tomariOtosu(d, who, st); if (tw.length) kaku = true;   // w1271
    const base = { kakanai: !kaku, hazushita: hz.length ? hz : undefined, akiMB: mem.akiMB, tomari: tw.length ? tw : undefined };
    const hata = hataOf(d);
    if (hata) { kotowariKaku(String(waku), hata); return Object.assign({ tomare: true, saisaki: hata }, base); }
    const x = d.items.find(y => y.waku === String(waku));
    if (!x) { if (hakoNi(d, waku)) return Object.assign({ hako: true }, base); return Object.assign({ nashi: true }, base); }   // w1270: in the box -> not taken (not nashi: no paper mark either)
    if (x.sumi) return Object.assign({ sunda: true }, base);
    if (kami && /-(tsuzuki|wake)-[0-9]+\.md$/i.test(kami) && !(x.kami || []).includes(kami)) return Object.assign({ tsuzukiMada: kami }, base);   // w1277: tochuu has not put it in x.kami yet（w1300: wakeru も）
    if (x.wake && !x.taken) {   // 枠 1300：分けた枠は、どちらの台も紙を一枚ずつ取る（枠の印は付けない）
      if (x.temachi) return Object.assign({ temachi: x.temachi }, base);
      if (x.tashikame && nowS() < Number(x.tashikame.miru)) return Object.assign({ tashikameMatsu: x.tashikame.miru }, base);   // 枠 1324
      if (tierOf(x) === SAIGO) { const mae = saigoMaeMiru(st, cache, d, who); if (mae.length) return Object.assign({ saigoMatsu: true, nokori: mae.length }, base); }
      const k = kami || wakeAki(x).find(k2 => yareruMiru(st, cache, x, who, k2).ok) || '';
      if (!k) return Object.assign({ wakeAkiNashi: true }, base);
      if ((x.kamiSumi || []).includes(k)) return Object.assign({ kamiSunda: k }, base);
      if (!(x.kami || []).includes(k)) return Object.assign({ kamiNai: [k] }, base);
      const h = (x.hashiru || []).find(y => y.kami === k);
      if (h && h.by === who) return Object.assign({ waku: x.waku, tsuzuki: true, kami: k }, base);
      if (h) return Object.assign({ hoka: h.by, kami: k }, base);
      const mm = maeMada(x, k); if (mm.length) return Object.assign({ maeMada: mm, kami: k }, base);   // 枠 1317：前の紙が済むまで、どの台も取らない
      if (!mem.ok) return Object.assign({ tarinai: true, memTarinai: true }, base);
      const y = yareruMiru(st, cache, x, who, k);
      if (y.yomenai) return Object.assign({ yomenai: k }, base);
      if (y.kamiNai) return Object.assign({ kamiNai: y.kamiNai }, base);
      if (!y.ok) return Object.assign({ yarenai: y.nai }, base);
      hashiruTasu(x, who, k); kirokuKaku(d, { ji: 'toru', waku: x.waku, by: who, kami: k });
      return Object.assign({}, base, { kakanai: false, waku: x.waku, kami: k, wake: true, hashiru: x.hashiru.map(y2 => y2.kami) });
    }
    if (x.taken && x.taken.by !== who) return Object.assign({ hoka: x.taken.by }, base);
    if (x.taken) {
      if (!kami || (x.hashiru || []).some(h => h.kami === kami)) return Object.assign({ waku: x.waku, tsuzuki: true }, base);
      if ((x.kamiSumi || []).includes(kami)) return Object.assign({ kamiSunda: kami }, base);   // 枠 1226：その紙はもう済んだ
      const mm1 = maeMada(x, kami); if (mm1.length) return Object.assign({ maeMada: mm1, kami }, base);   // 枠 1317
      const y1 = yareruMiru(st, cache, x, who, kami);   // 枠 1261 ①：同じ枠の二枚目の紙も、中身を見てから取る
      if (y1.yomenai) return Object.assign({ yomenai: kami }, base);
      if (y1.kamiNai) return Object.assign({ kamiNai: y1.kamiNai }, base);   // w1264
      if (!y1.ok) return Object.assign({ yarenai: y1.nai }, base, { kakanai: !(yarenaiKaku(d, x, who, y1.nai) || kaku) });
      hashiruTasu(x, who, kami); kirokuKaku(d, { ji: 'toru', waku: x.waku, by: who, kami });
      return Object.assign({}, base, { kakanai: false, waku: x.waku, tsuzuki: true, kami, hashiru: x.hashiru.map(h => h.kami) });
    }
    if (x.temachi) return Object.assign({ temachi: x.temachi }, base);                       // 枠 1175：手待ちの項目は取らない
    if (x.tashikame && nowS() < Number(x.tashikame.miru)) return Object.assign({ tashikameMatsu: x.tashikame.miru }, base);   // 枠 1324：確かめ待ちは見る刻まで取らない
    if (tierOf(x) === SAIGO) { const mae = saigoMaeMiru(st, cache, d, who); if (mae.length) return Object.assign({ saigoMatsu: true, nokori: mae.length }, base); }   // 枠 1176：ほかが残る間は最後を取らない
    if (!mem.ok) return Object.assign({ tarinai: true, memTarinai: true }, base);
    if (kami && (x.kamiSumi || []).includes(kami)) return Object.assign({ kamiSunda: kami }, base);   // 枠 1226
    // 枠 1261 ①：印を付ける前に紙の中身を見る。この台でやれない物は印を付けずに残す（yarenai[台] に道だけ）
    const y = yareruMiru(st, cache, x, who, kami);
    if (y.yomenai) return Object.assign({ yomenai: y.yomenai }, base);
    if (y.kamiNai) return Object.assign({ kamiNai: y.kamiNai }, base);   // w1264: the paper is not in shigoto/: not taken
    if (!y.ok && y.hakoE) {   /* w1291: every tier */ yarenaiKaku(d, x, who, y.nai); hakoIreru(d, x, who); return Object.assign({ yarenai: y.nai, hako: true }, base, { kakanai: false }); }   // w1270
    if (!y.ok) return Object.assign({ yarenai: y.nai }, base, { kakanai: !(yarenaiKaku(d, x, who, y.nai) || kaku) });
    if (y.ikkaNai) base.ikkaNai = y.ikkaNai;
    if (x.yarenai) delete x.yarenai;
    x.taken = { by: who, at: nowS() };
    if (kami) { x.hashiru = []; hashiruTasu(x, who, kami); }
    kirokuKaku(d, kami ? { ji: 'toru', waku: x.waku, by: who, kami } : { ji: 'toru', waku: x.waku, by: who });
    return Object.assign({}, base, { kakanai: false, waku: x.waku, wakeru: WAKERU_KOTOBA }, kami ? { kami, hashiru: x.hashiru.map(h => h.kami) } : {});
  });
  if (!r.dame) hazushiLog(who, r.hazushita);
  return r;
}
// 仕上がらなかった枠の印を外して、列に返す（自分の印だけ）
// 枠 1226：kami を渡すと、その紙だけを走りの控え（hashiru）から外す。ほかの紙がまだ走っていれば印は外さない。
function kaesu(st, who, waku, kami) {
  kami = kami ? String(kami).replace(/^.*[\\/]/, '') : '';
  return kawaru(st, P_NARABI, EMPTY_N, d => {
    const x = d.items.find(y => y.waku === String(waku));
    if (x && !x.sumi && x.wake && !x.taken) {   // 枠 1300：分けた枠は、自分の走らせている紙（kami を省けば自分の紙の全部）を走りの控えから外す
      const mine = (x.hashiru || []).filter(h => h.by === who && (!kami || h.kami === kami));
      if (!mine.length) return { kakanai: true, dame: true, why: '自分の取りかけではない' };
      x.hashiru = x.hashiru.filter(h => !mine.includes(h));
      kirokuKaku(d, { ji: 'kaesu', waku: x.waku, by: who, kami: mine.map(h => h.kami).join(',') });
      return { kaeshita: x.waku, kami: mine.map(h => h.kami) };
    }
    if (!x || x.sumi || !x.taken || x.taken.by !== who) return { kakanai: true, dame: true, why: '自分の取りかけではない' };
    if (kami && x.hashiru) {
      x.hashiru = x.hashiru.filter(h => h.kami !== kami);
      if (x.hashiru.length) { kirokuKaku(d, { ji: 'kaesu', waku: x.waku, by: who, kami }); return { kaeshita: x.waku, kami, mada: x.hashiru.map(h => h.kami) }; }
    }
    x.taken = null; kirokuKaku(d, kami ? { ji: 'kaesu', waku: x.waku, by: who, kami } : { ji: 'kaesu', waku: x.waku, by: who }); return { kaeshita: x.waku };
  });
}
// 枠 1226：kami を渡すと、その紙を済みの控え（kamiSumi）に足す。枠の紙（x.kami）が全部済むまでは枠を済みにしない。
//   ほかの紙が走っていれば印はそのまま、走っている紙が無く残りがあれば印を外して列に戻す（どちらの台も残りを取れる）。
// w1284 (1): matsu-dake = an answer that ends MARK: TOCHUU, but whose rest is only to wait or to count later (the line
//   残りの種：待つだけ). Only when no word of a job still needing work is in the rest and the clone has nothing uncommitted.
const MATSU_GYOU = /^\s*(?:[-*]\s*)?残りの種[：:]\s*待つだけ\s*$/m;
const MATSU_NG = ['人手待ち', '人の手が要', '本人の手が要', '本人の手（', '直しがまだ', 'まだ入っていない', '未着手', '押していない', '押せなかった', 'sute/w', 'exit 5', '終了 5'];
function matsuDake(text, opt) {
  const t = String(text || ''), ls = t.split(/\r?\n/), ne = ls.filter(l => l.trim());
  if ((ne[ne.length - 1] || '').trim() !== 'MARK: TOCHUU') return { matsuDake: false, why: 'MARK: TOCHUU で終わっていない' };
  if (!MATSU_GYOU.test(t)) return { matsuDake: false, why: '「残りの種：待つだけ」の行が無い' };
  let k = ls.findIndex(l => !new RegExp(MATSU_GYOU.source).test(l) && /^\s*(#+\s*|[-*]\s*|\*\*)?(残り|次の手)/.test(l)); if (k < 0) k = 0;   // the rest, read as New-TsuzukiPaper does
  const nokori = ls.slice(k).join('\n'), ng = MATSU_NG.filter(w => nokori.includes(w));
  if (ng.length) return { matsuDake: false, gyou: true, why: 'まだ手の要る字が残りに在る：' + ng.join('・'), ng };
  const repo = (opt && opt.repo) || '';
  if (repo) {
    const g = cp.spawnSync('git', ['-C', repo, 'status', '--porcelain'], { encoding: 'utf8', timeout: 20000, windowsHide: true });
    if (g.status !== 0) return { matsuDake: false, gyou: true, why: 'git status が読めない' };
    if (g.stdout.trim()) return { matsuDake: false, gyou: true, why: '作業場に commit していない物が在る：' + g.stdout.trim().split(/\r?\n/).length + ' 件' };
  }
  return { matsuDake: true, gyou: true, why: '残りは待つ・後で数えるだけ' };
}
// w1284 (2): a paper names the frames whose rest it does with the line "- 元の枠：NNNN・NNNN". When its frame is done,
//   those frames (not done, not taken now; temachi too) are done as well: sumi { at, katazuke }.
const MOTO_GYOU = /^\s*(?:[-*]\s*)?元の枠[：:]\s*(.+)$/gm;
function motoWakuOf(text) { const o = []; const re = new RegExp(MOTO_GYOU.source, 'gm'); let m; while ((m = re.exec(String(text || '')))) for (const n of (m[1].match(/[0-9]{3,5}/g) || [])) if (!o.includes(n)) o.push(n); return o; }
function katazuke(st, cache, d, x, who) {
  const moto = [], done = [], mada = [];
  for (const k of (x.kami || [])) { const t = kamiYomi(st, cache, k); if (typeof t === 'string') for (const n of motoWakuOf(t)) if (!moto.includes(n)) moto.push(n); }
  for (const n of moto) {
    if (n === x.waku) continue;
    const y = d.items.find(z => z.waku === n);
    if (!y || y.sumi) continue;
    if (y.taken) { mada.push(n); continue; }   // running now: left to its own end
    { const SA = saMod(), hj = akashiMiru(st, cache, y, '', null, SA, SA ? akashiCommitOk(SA) : null); if (hj && (hj.dame || hj.kekka !== 'sumi')) { mada.push(n); continue; } }   // 枠 1324：元の枠も証拠が揃った時だけ済み
    y.sumi = { at: nowS(), katazuke: x.waku };
    if (y.tochuu && Number(y.tochuu.n)) y.tochuu.n = 0;
    kirokuKaku(d, { ji: 'sumi', waku: y.waku, by: who, katazuke: x.waku });
    done.push(n);
  }
  return { done, mada };
}
// 枠 1324（紙 w1324-sumi-akashi・本人「なんか残らないようにできないもんなの？」「ニンニクで、」）：
//   済みにする前に、頼んだ事（紙の「## する事」の「N. 」の行・紙が二枚以上なら x.kami の順に続けて数える・行の無い紙は 1 つ）の一つずつに
//   証拠（commit＝origin/main に入った物・kazu＝測った数・ji＝出た字）が付いているかを sumi-akashi.js で見る。
//   証拠の表は --akashi <JSON> か、置き場 AKASHI_DIR（既定 ~/.claude/akashi/）の <紙の名>.json → <枠>.json（push-mine の自動の済みも同じ道を通る）。
//   欠けた事が在れば済みにせず、印を外して残りとして列に戻す（nokori に欠けた番号・toru の返りにも出す）。次の朝にならないと分からない事は
//   確かめ待ち（tashikame.miru の刻までは誰も取らない・刻が過ぎたら toru が列の先に出して台が見る）。戻しと確かめ待ちが 3 回続けば temachi（列に戻し続けない）。
const AKASHI_DIR = () => process.env.AKASHI_DIR || path.join(__dirname, 'akashi');
const AKASHI_MAX = 3;
function saMod() { try { return require(path.join(__dirname, 'sumi-akashi.js')); } catch (e) { return null; } }
function akashiYomu(SA, kami, waku) {
  for (const n of [kami ? kami.replace(/\.md$/, '') : '', String(waku)].filter(Boolean)) { const a = SA.yomu(path.join(AKASHI_DIR(), n + '.json')); if (a) return a; }
  return null;
}
function akashiCommitOk(SA) {
  const h = os.homedir(), hd = process.env.KAKARI_REPO || path.join(h, 'Desktop', 'mahjong', 'koushu-handan'), ks = path.join(h, 'Desktop', 'mahjong', 'koushu-state');
  const fs1 = [SA.commitOkOf(hd), SA.commitOkOf(ks), SA.commitOkOf(ks, { ref: 'origin/nidaime' })];
  return sha => { let v = null; for (const f of fs1) { const r = f(sha); if (r === true) return true; if (r === false) v = false; } return v; };
}
function akashiModosu(d, x, who, kami, h) {
  const n = (Number(x.akashiModoshi) || 0) + 1; x.akashiModoshi = n;
  if (kami) x.hashiru = (x.hashiru || []).filter(y => y.kami !== kami);
  if (!x.hashiru || !x.hashiru.length) x.taken = null;
  if (h.kekka === 'matsu') {
    x.tashikame = { miru: h.miru, koto: h.matsu, at: nowS() }; if (kami) x.tashikame.kami = kami; delete x.nokori;
    kirokuKaku(d, { ji: 'tashikame', waku: x.waku, by: who, miru: h.miru });
  } else {
    x.nokori = { kaketa: h.kaketa, at: nowS() }; if (kami) x.nokori.kami = kami; delete x.tashikame;
    kirokuKaku(d, { ji: 'nokori', waku: x.waku, by: who, kaketa: h.kaketa });
  }
  if (n >= AKASHI_MAX) { x.temachi = { at: nowS(), why: n + ' 回続けて証拠が揃わないまま済みにしようとした（列に戻し続けない・手待ちの一覧へ）' }; x.taken = null; }
  return h.kekka === 'matsu' ? { sumi: false, tashikame: true, miru: h.miru, koto: h.matsu, n, temachi: n >= AKASHI_MAX, why: h.why } : { sumi: false, nokori: true, kaketa: h.kaketa, n, temachi: n >= AKASHI_MAX, why: h.why };
}
function akashiMiru(st, cache, x, kami, akashi, SA, ok) {   // 返り：null＝見なくてよい（紙は全部済んだ）／{dame}／hantei の返り
  const P = kami ? [kami] : (x.kami || []).filter(k => !(x.kamiSumi || []).includes(k));
  if ((x.kami || []).length && !P.length) return null;
  if (!SA) return { dame: true, why: 'sumi-akashi.js が無い（証拠を見られないので済みにしない）' };
  let kk = 0;
  for (const k of P) { const t = kamiYomi(st, cache, k); if (typeof t !== 'string') return { dame: true, why: '紙 ' + k + ' が読めない（頼んだ事の数が分からないので済みにしない）' }; kk += Math.max(1, SA.kotoKazuOf(t)); }
  return SA.hantei(akashi || akashiYomu(SA, kami, x.waku), { kotoKazu: kk || undefined, now: nowS(), commitOk: ok });
}
function sumi(st, who, waku, kami, akashi) {
  kami = kami ? String(kami).replace(/^.*[\\/]/, '') : '';
  const SA = saMod(), cache = new Map(), ok = SA ? akashiCommitOk(SA) : null;
  return kawaru(st, P_NARABI, EMPTY_N, d => {
    const x = d.items.find(y => y.waku === String(waku));
    if (!x || !(x.taken ? x.taken.by === who : kami && tochuuNushi(x, who, kami))) return { kakanai: true, dame: true, why: '自分の取った枠ではない' };   // w1294: also a paper of a frame let go while it ran（w1300: a split frame goes by the paper, wakeNushi）
    if (x.sumi) return { kakanai: true, sumi: true };
    const hj = akashiMiru(st, cache, x, kami, akashi, SA, ok);   // 枠 1324
    if (hj && hj.dame) return { kakanai: true, dame: true, why: hj.why };
    if (hj && hj.kekka !== 'sumi') return akashiModosu(d, x, who, kami, hj);
    if (hj) { delete x.nokori; delete x.tashikame; x.akashiModoshi = 0; }
    if (kami) {
      x.kamiSumi = (x.kamiSumi || []).filter(k => k !== kami).concat([kami]);
      x.hashiru = (x.hashiru || []).filter(h => h.kami !== kami);
      const nokori = (x.kami || []).filter(k => !x.kamiSumi.includes(k));
      if (nokori.length) {
        if (!x.hashiru.length) x.taken = null;
        kirokuKaku(d, { ji: 'kamiSumi', waku: x.waku, by: who, kami });
        return { kamiSumi: kami, nokori, hashiru: x.hashiru.map(h => h.kami), sumi: false };
      }
      x.hashiru = [];
    }
    x.sumi = { at: nowS() }; kirokuKaku(d, { ji: 'sumi', waku: x.waku, by: who });
    if (x.tochuu && Number(x.tochuu.n)) x.tochuu.n = 0;   // 枠 1175：済めば続けて途中で返った数は 0
    const kz = katazuke(st, new Map(), d, x, who);   // w1284 (2)
    return Object.assign({ sumi: true }, kz.done.length ? { katazuketa: kz.done } : {}, kz.mada.length ? { katazukeMada: kz.mada } : {});
  });
}

// ---- 書き物の札 ----
const EMPTY_K = { v: 1, files: {} };
const norm = p => String(p).replace(/\\/g, '/').replace(/^\.\//, '');
const ikiru = (h, t) => h && Number(h.until) > t;
function fuda(st, who, waku, files) {
  const fs2 = files.map(norm), t = nowS();
  return kawaru(st, P_KAKARI, EMPTY_K, d => {
    const matsu = fs2.filter(p => ikiru(d.files[p], t) && d.files[p].by !== who).map(p => ({ p, by: d.files[p].by, until: d.files[p].until }));
    if (matsu.length) return { kakanai: true, matsu };   // 全部か無し：一つでも人の生きた札があれば何も掛けない
    const furui = fs2.filter(p => d.files[p] && !ikiru(d.files[p], t) && d.files[p].by !== who);
    for (const p of fs2) d.files[p] = { by: who, waku: String(waku), at: t, until: t + TTL_MIN * 60 };
    return { kaketa: fs2, kireta: furui };
  });
}
// w1290 (paper w1290-shirushi, owner 1-1 22:16 "mark those too, with no exception"): every frame a machine is doing
//   carries its mark (taken {by: that machine}) on the queue, also after modosu / the box / a mark taken off while the
//   work goes on. (Frame 1281: modosu 21:35:03 put taken = null; the first machine went on at 21:35:38 with job-sync
//   resume, which never calls kakari -> no mark and no "1" on the panel until a hand-typed toru at 22:24:15.)
//   What this machine is doing (jibunNoShigoto, read only, in KAKARI_JIBUN_DIR or the folder of kakari.js):
//     job-steps.txt (the window of the first machine): the frame of the line "\u4ed5\u4e8b: \u67a0 N" while a step row not [x]
//       is left, and the frames ("\u67a0 N") of the helper rows "\u50cd\u304d: ...|\u8d70|..." started within 3 hours.
//     nidaime-run/<paper>.txt (the runs of the second machine): a paper whose pid is alive -> its frame (w<4>-) and the paper.
//   shirushiTsukeru marks those frames that are in the queue (items), not done, not on tier 3 (the tier of both machines)
//   and not taken by the other machine (never two marks; the sha of kawaru keeps two writers apart): one kiroku row
//   {ji: 'toru', tsuzuki: 1}. A paper of the second machine goes into hashiru. Nothing else changes.
//   Called by nobasu (both machines renew their alive stamp with it while they work) and by the command shirushi
//   (job-sync.js starts it cut loose after its events: resume, resume --swap, park, frame-in, hataraki, step-done ...).
const JIBUN_HASHIRU_S = kimari('kakari.JIBUN_HASHIRU_S', 3 * 3600);
function jibunNoShigoto(dir) {
  const D = dir || process.env.KAKARI_JIBUN_DIR || __dirname, o = [], t = nowS();
  let js = null; try { js = fs.readFileSync(path.join(D, 'job-steps.txt'), 'utf8'); } catch (e) { js = null; }
  if (js) {
    const ls = js.split(/\r?\n/), m = /^\uFEFF?\u4ed5\u4e8b:[ \t]*\u67a0[ \u3000]*([0-9]{1,5})(?![0-9])/.exec(ls[0] || '') || /^\u4ed5\u4e8b:[ \t]*\u67a0[ \u3000]*([0-9]{1,5})(?![0-9])/m.exec(js);
    if (m && ls.some(l => /^\[([^\]]*)\]/.test(l) && !/^\[x\]/.test(l))) o.push({ waku: String(Number(m[1])), from: 'job' });
    for (const l of ls) {
      if (!/^\u50cd\u304d:/.test(l)) continue;
      const f = l.replace(/^\u50cd\u304d:[ \t]*/, '').split('\uff5c');
      if (f[5] !== '\u8d70') continue;
      const s = Date.parse(String(f[7] || '').trim().replace(' ', 'T'));
      if (!(s > 0) || t - Math.floor(s / 1000) > JIBUN_HASHIRU_S) continue;
      const w = /\u67a0[ \u3000]*([0-9]{1,5})(?![0-9])/.exec(String(f[2] || ''));
      if (w) o.push({ waku: String(Number(w[1])), from: 'hataraki' });
    }
  }
  let rn = []; try { rn = fs.readdirSync(path.join(D, 'nidaime-run')).filter(n => /\.txt$/i.test(n)); } catch (e) { rn = []; }
  for (const n of rn) {
    const kami = n.replace(/\.txt$/i, ''), w = wakuOfKami(kami); if (!w) continue;
    let pid = 0; try { pid = Number(String(fs.readFileSync(path.join(D, 'nidaime-run', n), 'utf8')).replace(/\0/g, '').trim().split('|')[0]) || 0; } catch (e) { pid = 0; }
    if (!(pid > 0)) continue;
    let iki = false; try { process.kill(pid, 0); iki = true; } catch (e) { iki = e && e.code === 'EPERM'; }
    if (iki) o.push({ waku: String(Number(w)), kami, from: 'run' });
  }
  return o;
}
function shirushiTsukeru(d, who, list) {
  const tsuketa = [], hoka = [], nai = []; let kaku = false;
  for (const j of list || []) {
    const w = String((j && j.waku) || ''); if (!/^[0-9]{1,5}$/.test(w)) continue;
    const x = d.items.find(y => y.waku === w);
    if (!x) { if (!nai.includes(w)) nai.push(w); continue; }   // not in the queue (in the box, or never put in)
    if (x.sumi || tierOf(x) >= 3) continue;
    const kami = j.kami ? String(j.kami).replace(/^.*[\\/]/, '') : '';
    if (kami && (x.kamiSumi || []).includes(kami)) continue;
    if (kami && maeMada(x, kami).length) continue;   // 枠 1339：付け直しでも、前の紙が済んでいない紙には印を付けない（toru-na の maeMada と同じ決め・taken の有る無しどちらの枝も）
    if (x.taken && x.taken.by && x.taken.by !== who) { if (!hoka.some(h => h.waku === w)) hoka.push({ waku: w, by: x.taken.by }); continue; }
    if (x.wake && !x.taken) {   // w1339 13・15: a split frame gets no mark of a machine on the whole (taken stays null, hashiru is kept). Add only this machine's paper to hashiru; the other machine's papers stay
      if (!kami) continue;
      const h = (x.hashiru || []).find(y => y.kami === kami);
      if (h && h.by !== who) { if (!hoka.some(z => z.waku === w)) hoka.push({ waku: w, by: h.by, kami }); continue; }
      if (!h) { hashiruTasu(x, who, kami); kirokuKaku(d, { ji: 'toru', waku: w, by: who, tsuzuki: 1, kami }); tsuketa.push(w); kaku = true; }
      continue;
    }
    if (!x.taken) {
      x.taken = { by: who, at: nowS() };
      if (kami) { x.hashiru = []; hashiruTasu(x, who, kami); }
      kirokuKaku(d, Object.assign({ ji: 'toru', waku: w, by: who, tsuzuki: 1 }, kami ? { kami } : {}));
      tsuketa.push(w); kaku = true;
    } else if (kami && !(x.hashiru || []).some(h => h.kami === kami)) { hashiruTasu(x, who, kami); kaku = true; }
  }
  return { tsuketa, hoka, nai, kaku };
}
function shirushi(st, who, list) {
  const ls = list || jibunNoShigoto();
  return kawaru(st, P_NARABI, EMPTY_N, d => {
    const s = shirushiTsukeru(d, who, ls);   // nothing to mark -> nothing written (job-sync calls this on every event)
    if (s.kaku) ikiTsukeru(d, who, true);
    return { kakanai: !s.kaku, yatteru: ls.map(j => j.waku), tsuketa: s.tsuketa, hoka: s.hoka, nai: s.nai };
  });
}
function nobasu(st, who) {
  const t = nowS();
  const r = kawaru(st, P_KAKARI, EMPTY_K, d => {
    const ps = Object.keys(d.files).filter(p => d.files[p].by === who && ikiru(d.files[p], t));
    if (!ps.length) return { kakanai: true, nobashita: [] };
    for (const p of ps) d.files[p].until = t + TTL_MIN * 60;
    return { nobashita: ps };
  });
  // 枠 1173 ③：nobasu のたびに列の生きている刻も今に（二代目の回りが仕事中に一定の間隔で呼ぶ＝仕事中に黙らない）
  const k = kawaru(st, P_NARABI, EMPTY_N, d => { const ik = ikiTsukeru(d, who), s = shirushiTsukeru(d, who, jibunNoShigoto()); return { kakanai: !(ik || s.kaku), iki: d.iki[who].at, tsuketa: s.tsuketa, hoka: s.hoka }; });   // w1290: the frames this machine is doing get their mark
  return Object.assign({}, r, { kakanai: undefined, iki: k.dame ? null : k.iki }, k.tsuketa && k.tsuketa.length ? { tsuketa: k.tsuketa } : {}, k.hoka && k.hoka.length ? { hoka: k.hoka } : {});
}
function hanasu(st, who, files) {
  const want = files && files.length ? new Set(files.map(norm)) : null;
  return kawaru(st, P_KAKARI, EMPTY_K, d => {
    // 札は消さず、期限を今にして「外した」を残す（誰がいつ外したかが読める）
    const ps = Object.keys(d.files).filter(p => d.files[p].by === who && (!want || want.has(p)) && !d.files[p].hanashita);
    if (!ps.length) return { kakanai: true, hanashita: [] };
    const t = nowS(); for (const p of ps) { d.files[p].until = t; d.files[p].hanashita = t; }
    return { hanashita: ps };
  });
}
function dare(st, files) {
  const g = st.get(P_KAKARI), d = g ? JSON.parse(g.text) : EMPTY_K, t = nowS();
  return files.map(norm).map(p => ({ p, by: ikiru(d.files[p], t) ? d.files[p].by : null }));
}
// 押す前の関門：押す commit（HEAD --not --remotes）で変わる書き物に、もう一つの機械の生きた札があるか
function mieru(st, who, repo) {
  const r = cp.spawnSync('git', ['-C', repo, 'log', '--name-only', '--format=', 'HEAD', '--not', '--remotes'], { encoding: 'utf8', timeout: 25000 });
  if (r.status !== 0) return { dame: true, why: 'git log 落ちた' };
  const ch = [...new Set(r.stdout.split(/\r?\n/).map(s => s.trim()).filter(Boolean))];
  const hito = dare(st, ch).filter(x => x.by && x.by !== who);
  return { kawaru: ch.length, hito };
}
// 枠 1173 ④：押す前に列で自分の印を見る。見る枠＝--waku の番号・KAKARI_WAKU（二代目の回りが claude を起こす前に置く）・押す commit（HEAD --not --remotes）の題の「枠 N」「wN」。
//   列に無い枠は列の外の仕事なので見ない。印が自分なら通す。名指し（--waku・KAKARI_WAKU）の枠は、もう一台の印・もう一台が済ませた・自分の印が外された（hazushi.kara＝自分）の時に断る（終了 5）。
//   題から拾っただけの枠は、自分の印が外された跡がある時だけ断る。
//   印の無い枠で外された跡も無い物（取らずにした仕事）は通す（mita に shirushiNashi）。
const wakuOfText = s => { const o = []; const re = /(?:枠\s*|\bw)([0-9]{3,5})(?![0-9])/g; let m; while ((m = re.exec(String(s || '')))) o.push(m[1]); return o; };
function oseru(st, who, repo, na) {
  let ws = (na || []).map(String).filter(s => /^[0-9]{3,5}$/.test(s));
  if (process.env.KAKARI_WAKU && /^[0-9]{3,5}$/.test(process.env.KAKARI_WAKU)) ws.push(process.env.KAKARI_WAKU);
  if (repo) {
    const r = cp.spawnSync('git', ['-C', repo, 'log', '--format=%s', 'HEAD', '--not', '--remotes'], { encoding: 'utf8', timeout: 25000, windowsHide: true });
    if (r.status !== 0) return { dame: true, yomenai: true, why: 'git log 落ちた' };
    ws = ws.concat(wakuOfText(r.stdout).map(w => '~' + w));
  }
  // 題から拾っただけの枠（頭に ~）は、自分の印が外された跡（hazushi.kara＝自分）がある時だけ断る（題に別の台の枠の番号が出る commit＝控え・札を止めない）
  const meiji = new Set(ws.filter(w => w[0] !== '~'));
  ws = [...new Set(ws.map(w => w.replace(/^~/, '')))];
  const g = st.get(P_NARABI), d = g ? JSON.parse(g.text) : EMPTY_N;
  const tooru = [], kotowari = [];
  for (const w of ws) {
    const x = d.items.find(y => y.waku === w);
    const hx = x ? null : hakoNi(d, w);   // w1271
    if (hx && hx.hakoIri && hx.hakoIri.tomari && (meiji.has(w) || hx.hakoIri.by === who)) { kotowari.push({ waku: w, why: 'in the box (hako, stalled): let go, not taken' }); continue; }
    if (!x || tierOf(x) >= 3) continue;
    if (x.taken && x.taken.by === who) { tooru.push({ waku: w }); continue; }
    if (!meiji.has(w) && !(x.hazushi && x.hazushi.kara === who)) { tooru.push({ waku: w, daiDake: true }); continue; }
    if (x.taken && x.sumi) { kotowari.push({ waku: w, why: x.taken.by + ' が済ませた' }); continue; }
    if (x.taken) { kotowari.push({ waku: w, why: '印は ' + x.taken.by }); continue; }
    if (x.hazushi && x.hazushi.kara === who) { kotowari.push({ waku: w, why: '自分の印は ' + x.hazushi.by + ' が外した（生きている印が切れた）' }); continue; }
    tooru.push({ waku: w, shirushiNashi: true });
  }
  if (!kotowari.length) return { ok: true, mita: ws, tooru };
  const kotoba = '押す前の関門（枠 1173 ④）：枠 ' + kotowari.map(k => k.waku + '（' + k.why + '）').join('・') + ' に自分の印が無い。押さずに捨てて列に戻る（kakari.js toru で取り直す）';
  return { ok: false, oseru: false, mita: ws, tooru, kotowari, kotoba };
}

// 枠 1168 ア（12-28・29 の過ち：押した物を見ずに「済み」「OWARI」と書いた）：押した commit が main に無ければ済みにしない。
//   見る物：①名を挙げた commit（答えに出た 7〜40 字の16進のうち、倉で commit と読める物）が origin/main に入っているか
//           ②--since <秒> があれば、その刻より後に作った commit で origin/main に無い物（押していない commit）が手元の HEAD に無いか
//   倉は既定で ~/Desktop/mahjong/koushu-handan（KAKARI_REPO・--repo で替える）。先に git fetch origin main（25 秒で切る・KAKARI_NOFETCH=1 で飛ばす）。
//   止めたら jou.js の錠 a に一件（鍵＝枠）。二件で外れ、外れた後は見ずに通す（掛け直らない）。jou.js が無い時は止めるが数えない。
function jouMod() { try { return require(path.join(__dirname, 'jou.js')); } catch (e) { return null; } }
function oshitaMiru(opt) {
  const repo = opt.repo || process.env.KAKARI_REPO || path.join(os.homedir(), 'Desktop', 'mahjong', 'koushu-handan');
  const g = a => cp.spawnSync('git', ['-C', repo].concat(a), { encoding: 'utf8', timeout: 25000, windowsHide: true });
  let fetched = true;
  if (process.env.KAKARI_NOFETCH !== '1') { const f = g(['fetch', '-q', 'origin', 'main']); fetched = f.status === 0; }
  const om = g(['rev-parse', '--verify', '-q', 'origin/main']);
  if (om.status !== 0) return { yomenai: true, why: 'origin/main が読めない', fetched };
  const nai = [], mioshi = [];
  for (const c0 of [...new Set((opt.commits || []).map(s => String(s).toLowerCase()).filter(s => /^[0-9a-f]{7,40}$/.test(s)))]) {
    if (g(['cat-file', '-e', c0 + '^{commit}']).status !== 0) continue;          // 倉の commit でない16進（版の印・sha256 の頭など）は見ない
    const r = g(['merge-base', '--is-ancestor', c0, 'origin/main']);
    if (r.status === 1) nai.push(c0);
  }
  if (opt.since > 0) {
    const r = g(['log', '--format=%H %ct', 'origin/main..HEAD']);
    if (r.status === 0) for (const ln of r.stdout.split(/\r?\n/)) { const m = /^([0-9a-f]{40}) ([0-9]+)$/.exec(ln.trim()); if (m && Number(m[2]) >= opt.since) mioshi.push(m[1].slice(0, 10)); }
  }
  return { nai, mioshi, fetched };
}
function jouA(waku, opt) {
  const J = jouMod();
  if (J && !J.isOn('a')) return { ok: true, jouOff: true };
  const m = oshitaMiru(opt);
  if (m.yomenai) return { ok: true, yomenai: m.why };                               // 見られない時は今まで通り通す（記録だけ）
  if (!m.nai.length && !m.mioshi.length) return { ok: true, fetched: m.fetched };
  const why = (m.nai.length ? '名を挙げた commit が origin/main に無い：' + m.nai.map(s => s.slice(0, 10)).join(' ') : '') + (m.nai.length && m.mioshi.length ? '／' : '') + (m.mioshi.length ? '押していない commit が手元に在る：' + m.mioshi.join(' ') : '') + (m.fetched ? '' : '（fetch が落ちたので前に取った origin/main で見た）');
  const r = J ? J.tomete('a', 'waku' + waku, why) : null;
  const kotoba = '錠ア（枠 1168）：押した commit が main に無いので、枠 ' + waku + ' を済みにしない。' + why + '。push-mine.ps1 で押して origin/main に入ったのを見てから済みにする' + (J ? J.shiri('a', r) : '（jou.js が無いので数えていない）');
  return { dame: true, jou: 'a', kotoba, nai: m.nai, mioshi: m.mioshi };
}
const optOf = a => {
  const o = { commits: [], since: 0, repo: '' };
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--since') o.since = Number(a[++i]) || 0;
    else if (a[i] === '--repo') o.repo = a[++i] || '';
    else if (a[i] === '--commits') o.commits = o.commits.concat(String(a[++i] || '').split(/[,\s]+/).filter(Boolean));
    else if (a[i] === '--answer-file') { try { o.commits = o.commits.concat(fs.readFileSync(a[++i], 'utf8').match(/\b[0-9a-f]{7,40}\b/gi) || []); } catch (e) { } }
  }
  return o;
};

// 枠 1225：ageru <枠> [--tier N]：列に在る枠の段を替える（既定 0＝ふつう・N は -1〜3）。ireru は在る枠の段を替えないための口。
//   済んだ枠・取られている枠も段だけ替える（印・紙・台の名はそのまま）。同じ段なら書かない。3 にした時は旗が無ければ立てる（ireru と同じ）。
function ageru(st, waku, tier) {
  const t = Number(tier);
  if (!Number.isInteger(t) || t < SAIGO || t > 3) return { dame: true, why: '--tier は -1〜3' };
  return kawaru(st, P_NARABI, EMPTY_N, d => {
    const x = d.items.find(y => y.waku === String(waku));
    if (!x) return { kakanai: true, nashi: true };
    const mae = tierOf(x);
    if (mae === t) return { kakanai: true, waku: x.waku, tier: t, dan: danNa(t), onaji: true };
    x.tier = t; x.sys = t === 1 ? 1 : 0;
    if (t === 3 && !d.saisaki) d.saisaki = { waku: x.waku, at: nowS() };
    kirokuKaku(d, { ji: 'ageru', waku: x.waku, kara: mae, made: t });
    return { waku: x.waku, kara: danNa(mae), tier: t, dan: danNa(t) };
  });
}
// w1272 (paper w1272-retsu-botan): dan <frame> --tier N, from the panel's button (3 / 2 / 0 / -1 only). The tier changes like ageru,
//   but the top flag (saisaki) is raised only when the frame has an unfinished part (bubun): a flag over a frame with no part stops
//   both machines and nobody can take it (1268, 1-1 12:53-13:01). A tier-3 frame with no part just stays; the others go on.
//   When the flagged frame leaves tier 3, the flag goes to the next tier-3 frame that has an unfinished part, or is lowered.
function dan(st, waku, tier) {
  const t = Number(tier);
  if (String(tier == null ? '' : tier).trim() === '' || !(t === 3 || t === 2 || t === 0 || t === SAIGO)) return { dame: true, why: '--tier は 3・2・0・-1' };
  const aki = y => (y.bubun || []).some(b => b && !b.sumi);
  return kawaru(st, P_NARABI, EMPTY_N, d => {
    const x = d.items.find(y => y.waku === String(waku));
    if (!x) return { kakanai: true, nashi: true };
    const mae = tierOf(x), hata = hataOf(d);
    let ato = hata;
    if (t === 3 && !hata && !x.sumi && aki(x)) ato = x.waku;
    if (hata === x.waku && t !== 3) { const n = juni(d.items).find(y => y !== x && tierOf(y) === 3 && !y.sumi && aki(y)); ato = n ? n.waku : null; }
    if (mae === t && ato === hata) return { kakanai: true, waku: x.waku, tier: t, dan: danNa(t), onaji: true };
    if (mae !== t) { x.tier = t; x.sys = 0; }
    if (ato !== hata) d.saisaki = ato ? { waku: ato, at: nowS() } : null;
    kirokuKaku(d, { ji: 'dan', waku: x.waku, kara: mae, made: t });
    return { waku: x.waku, kara: danNa(mae), tier: t, dan: danNa(t), hata: ato };
  });
}
module.exports = { jibunNoShigoto, shirushiTsukeru, shirushi, matsuDake, motoWakuOf, katazuke, tomariNo, tomariOtosu, dan, ageru, saigoMae, saigoMaeMiru, modosu, hakoIreru, hakoOf, kamiMiru, ireruKami, tochuu, wakuOfKami, michiOfText, yareruOf, yareruMiru, yarenaiIma, TOCHUU_MAX, jouA, oshitaMiru, ireru, toru, toruNa, kaesu, sumi, ima, saisaki, bubunIreru, toruBubun, bubunSumi, saisakiOwari, tierOfHead, wakeru, wakeAki, wakeNushi, maeMada, junOf, wakenai, mite, WAKE_FUN, fuda, nobasu, hanasu, dare, mieru, oseru, wakuOfText, juni, dirStore, ghStore, SYS_HEAD, MEM_MIN, IKI_KIRE };

if (require.main === module) {
  const a = process.argv.slice(2), st = store(), who = me(), out = o => console.log(JSON.stringify(o));
  try {
    // 枠 1175 ①：紙が無ければ入れない（終了 6）。一覧が読めなければ終了 2
    const argOf = k => { const i = a.indexOf(k); return i >= 0 ? (a[i + 1] || '') : null; };
    const kamiOpt = () => ({ kami: argOf('--kami') || '' });   // 枠 1261 ②：--ichidai-dake・--dai は見ない
    const ireOut = r => { out(r); if (r.hako) { console.error('kakari: ' + r.why); process.exitCode = 7; return; } if (r.kamiNai) { console.error('kakari: ' + r.why); process.exitCode = 6; } else if (r.dame) process.exitCode = 2; };
    if (a[0] === 'ireru') ireOut(ireruKami(st, a[1], a.includes('--saiyuusen') ? 3 : a.includes('--yuusen') ? 2 : a.includes('--sys') ? 1 : a.includes('--saigo') ? SAIGO : 0, kamiOpt()));
    else if (a[0] === 'ireru-midashi') { let h = ''; try { h = fs.readFileSync(0, 'utf8'); } catch (e) { } ireOut(ireruKami(st, a[1], tierOfHead(h), kamiOpt())); }
    else if (a[0] === 'wakeru') { const ks = []; a.forEach((v, i) => { if (v === '--kami' && a[i + 1]) ks.push(a[i + 1]); }); const r = wakeru(st, who, a[1], ks, argOf('--moto') || '', a.includes('--jun')); out(r); if (r.dame) process.exitCode = 2; }   // 枠 1300
    else if (a[0] === 'wakenai') { const r = wakenai(st, who, a[1], argOf('--kami') || '', argOf('--wake') || ''); out(r); if (r.dame) process.exitCode = 2; }   // 枠 1302
    else if (a[0] === 'mite') { const r = mite(st, who, a[1], argOf('--kami') || ''); out(r); if (r.dame) process.exitCode = 2; }   // 枠 1302
    else if (a[0] === 'tochuu') { const k = argOf('--kami'); const r = k ? tochuu(st, who, a[1], k, argOf('--moto') || '') : { dame: true, why: '--kami <残りの紙の道> が無い' }; out(r); if (r.dame) process.exitCode = 2; }
    else if (a[0] === 'modosu') { const r = modosu(st, who, a[1], kamiOpt()); out(r); if (r.dame) process.exitCode = 2; else if (r.nashi || r.nai) { console.error('kakari: ' + r.why); process.exitCode = 6; } }   // w1270: out of the box, back to the queue
    else if (a[0] === 'hako') { const g = st.get(P_NARABI), d = g ? JSON.parse(g.text) : EMPTY_N; out({ hako: hakoOf(d), kazu: d.hakoKazu || {} }); }   // w1270: what is in the box
    else if (a[0] === 'dan') { const r = dan(st, a[1], argOf('--tier')); out(r); if (r.dame) process.exitCode = 2; else if (r.nashi) process.exitCode = 6; }   // w1272
    else if (a[0] === 'ageru') { const tv = argOf('--tier'); const r = ageru(st, a[1], tv == null ? 0 : tv); out(r); if (r.dame) process.exitCode = 2; else if (r.nashi) process.exitCode = 6; }   // 枠 1225
    else if (a[0] === 'toru') { const r = toru(st, who); out(r); if (r.dame) process.exitCode = 2; }
    else if (a[0] === 'toru-na') { const r = toruNa(st, who, a[1], argOf('--kami') || ''); out(r); if (r.dame) process.exitCode = 2; }   // 枠 1226：[--kami <紙の名>]
    else if (a[0] === 'kaesu') { const r = kaesu(st, who, a[1], argOf('--kami') || ''); out(r); if (r.dame) process.exitCode = 2; }
    else if (a[0] === 'jun') { const g = st.get(P_NARABI), its = juni(g ? JSON.parse(g.text).items : []).filter(x => !x.sumi); out({ jun: its.map(x => x.waku), temachi: its.filter(x => x.temachi).map(x => x.waku), saigo: its.filter(x => tierOf(x) === SAIGO).map(x => x.waku) }); }   // 枠 1175：jun はそのまま・temachi を足す／枠 1176：saigo／枠 1261 ②：ichidaiDake・台の分は出さない
    // 枠 1168 ア：sumi は先に錠アを見る（--commits a,b／--answer-file <答え>／--since <秒>／--repo <道>）。止めたら印は外さず済みにもしない（呼び手が kaesu する）
    else if (a[0] === 'sumi') { const ja = jouA(a[1], optOf(a.slice(2))); if (ja.dame) { out(ja); process.exitCode = 4; } else { const SA = saMod(), ak = argOf('--akashi') ? (SA ? SA.yomu(argOf('--akashi')) : null) : undefined; const r = ak === null ? { dame: true, why: '--akashi の証拠の表が読めない' } : sumi(st, who, a[1], argOf('--kami') || '', ak); out(r); if (r.dame) process.exitCode = 2; else if (r.nokori) process.exitCode = 8; else if (r.tashikame) process.exitCode = 9; } }   // 枠 1324：--akashi <証拠の表.json>・残りは終了 8・確かめ待ちは終了 9
    else if (a[0] === 'matsu-dake') { let t = null; try { t = fs.readFileSync(argOf('--answer-file') || '', 'utf8'); } catch (e) { t = null; } out(t == null ? { matsuDake: false, why: '答えが読めない' } : matsuDake(t, { repo: argOf('--repo') || '' })); }   // w1284 (1)
    else if (a[0] === 'oshita') { const ja = jouA(a[1], optOf(a.slice(2))); out(ja); if (ja.dame) process.exitCode = 4; }   // 枠 1168 ア：見るだけ（列に触らない）
    else if (a[0] === 'ima') out(ima(st, who));
    else if (a[0] === 'saiyusen-file') { const g = st.get(P_NARABI), d = g ? JSON.parse(g.text) : EMPTY_N; hataUtsusu(d); out({ saiyusen: hataOf(d) }); }
    else if (a[0] === 'saisaki') { const r = saisaki(st, a[1]); out(r); if (r.dame) process.exitCode = 2; }
    else if (a[0] === 'bubun') { const r = bubunIreru(st, a[1], a.slice(2)); out(r); if (r.dame) process.exitCode = 2; }
    else if (a[0] === 'toru-bubun') { const r = toruBubun(st, who, a[1]); out(r); if (r.dame) process.exitCode = 2; }
    else if (a[0] === 'bubun-sumi') { const r = bubunSumi(st, who, a[1], a[2]); out(r); if (r.dame) process.exitCode = 2; }
    else if (a[0] === 'saisaki-owari') { const r = saisakiOwari(st, a[1]); out(r); if (r.dame) process.exitCode = 2; }
    else if (a[0] === 'narabi') { const g = st.get(P_NARABI); for (const x of juni(g ? JSON.parse(g.text).items : [])) console.log([x.waku, danNa(tierOf(x)), x.seq, x.taken ? x.taken.by : '-', x.sumi ? '済み' : '', x.tochuu && Number(x.tochuu.n) ? '途中' + x.tochuu.n : '', x.temachi ? '手待ち' : '', x.yarenai && x.yarenai[who] ? 'やれない:' + x.yarenai[who].nai.length : ''].join('\t')); }   // 枠 1175：後ろに足した／枠 1176：段の名に「最後」／枠 1261：台の分を外し、この台でやれない控えの道の数
    else if (a[0] === 'fuda') { const r = fuda(st, who, a[1], a.slice(2)); out(r); if (r.matsu) process.exitCode = 3; else if (r.dame) process.exitCode = 2; }
    else if (a[0] === 'fuda-matsu') {
      const end = Date.now() + Number(a[1]) * 1000; let r;
      for (;;) { r = fuda(st, who, a[2], a.slice(3)); if (!r.matsu || Date.now() > end) break; sleepMs(Math.min(Number(process.env.KAKARI_POLL_MS) || 15000, Math.max(200, end - Date.now()))); }
      out(r); if (r.matsu) process.exitCode = 3; else if (r.dame) process.exitCode = 2;
    }
    else if (a[0] === 'nobasu') out(nobasu(st, who));
    else if (a[0] === 'shirushi') { const ls = a.slice(1).filter(x => !/^--/.test(x)); out(shirushi(st, who, ls.length ? ls.map(t => /^[0-9]{1,5}$/.test(t) ? { waku: t } : { waku: String(Number(wakuOfKami(t.replace(/^.*[\\/]/, ''))) || ''), kami: t.replace(/^.*[\\/]/, '') }) : null)); }   // w1290
    else if (a[0] === 'hanasu') out(hanasu(st, who, a.slice(1)));
    else if (a[0] === 'dare') out(dare(st, a.slice(1)));
    else if (a[0] === 'mieru') { const r = mieru(st, who, a[1] || process.cwd()); out(r); if (r.dame) process.exitCode = 2; else if (r.hito.length) process.exitCode = 1; }
    // 枠 1173 ④：oseru [<repo>] [--waku N]…。断れば終了 5 と「押さずに捨てて列に戻る」（標準エラーにも一行）。見られない時は終了 2
    else if (a[0] === 'oseru') {
      const na = [], rest = a.slice(1); let repo = '';
      for (let i = 0; i < rest.length; i++) { if (rest[i] === '--waku') na.push(...String(rest[++i] || '').split(/[,\s]+/).filter(Boolean)); else if (!repo) repo = rest[i]; }
      const r = oseru(st, who, repo, na); out(r);
      if (r.dame) process.exitCode = 2; else if (!r.ok) { console.error(r.kotoba); process.exitCode = 5; }
    }
    else { console.error('使い方は頭の注釈'); process.exitCode = 2; }
  } catch (e) { console.error('kakari: ' + String(e && e.message || e).split('\n')[0]); process.exitCode = 2; }
}
