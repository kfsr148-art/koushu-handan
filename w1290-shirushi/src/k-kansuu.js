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
const JIBUN_HASHIRU_S = 3 * 3600;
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
    if (x.taken && x.taken.by && x.taken.by !== who) { if (!hoka.some(h => h.waku === w)) hoka.push({ waku: w, by: x.taken.by }); continue; }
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
