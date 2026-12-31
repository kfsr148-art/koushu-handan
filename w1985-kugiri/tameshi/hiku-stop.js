// hiku-stop.js — 紙 1985：12-30 の Stop の止め（#150・#151）を会話の記録から抜き、止めた時の Stop の入力を作り直す（読むだけ・書くのは --out の下だけ）
//   node hiku-stop.js <out の所>
//   見るのは紙 1905・1907・1920 の記録だけ。「証の見張り」「検査の見張り」の止めの字が入った user の行を探し、その行の前までを写しの記録にする。
//   last_assistant_message は、その前の assistant の字（text）。会話の番号・命令の字は倉に置かない（out は %TEMP% の下）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const OUT = process.argv[2] || path.join(os.tmpdir(), 'w1985', 'stop');
const P = path.join(os.homedir(), '.claude', 'projects');
const KAMI = ['1905-sagyouba', '1907-sagyouba-tameshi', '1920-uradori-fugoukaku-kimari'];
fs.mkdirSync(OUT, { recursive: true });
const ichiran = [];
for (const k of KAMI) {
  const d = path.join(P, 'C--Users-kokoa--claude-nidaime-jobs-' + k);
  let fs_ = []; try { fs_ = fs.readdirSync(d).filter(n => n.endsWith('.jsonl')); } catch (e) { continue; }
  for (const n of fs_) {
    const lines = fs.readFileSync(path.join(d, n), 'utf8').split('\n');
    let kaeshi = '';
    for (let i = 0; i < lines.length; i++) {
      let j; try { j = JSON.parse(lines[i]); } catch (e) { continue; }
      const m = j.message || {};
      const txt = typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map(b => (b && (b.text || (typeof b.content === 'string' ? b.content : ''))) || '').join('\n') : '';
      if (m.role === 'assistant' && Array.isArray(m.content)) { const t = m.content.filter(b => b && b.type === 'text').map(b => b.text).join('\n'); if (t.trim()) kaeshi = t; }
      const s = JSON.stringify(j);
      const kind = /証の見張り（紙 1809/.test(s) ? 'kai' : /検査の見張り（#151/.test(s) ? 'completion' : '';
      if (!kind || !(j.type === 'attachment' && j.attachment && j.attachment.type === 'hook_blocking_error')) continue;   // 止め一つにつき一行（user・system・api の写しは数えない）
      const id = k.slice(0, 4) + '-' + ichiran.length;
      const tp = path.join(OUT, id + '.jsonl');
      fs.writeFileSync(tp, lines.slice(0, i).join('\n') + '\n');
      const inp = { session_id: 'w1985-' + id, transcript_path: tp, stop_hook_active: false, last_assistant_message: kaeshi, w1809_tameshi: true, cwd: path.join(os.homedir(), '.claude', 'nidaime-jobs', k) };
      fs.writeFileSync(path.join(OUT, id + '.json'), JSON.stringify(inp));
      ichiran.push({ id, kind, kami: k, toki: j.timestamp || '', gyou: i });
    }
  }
}
fs.writeFileSync(path.join(OUT, 'ichiran.json'), JSON.stringify(ichiran, null, 1));
console.log(JSON.stringify(ichiran));
