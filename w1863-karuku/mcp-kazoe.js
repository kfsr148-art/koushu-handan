// mcp-kazoe.js <dir> : 二代目の仕事の記録（7 日内）で呼ばれた mcp__ の道具を、刻・紙・名・入力の頭と並べる
const fs=require('fs'),path=require('path'),os=require('os'); const root=process.argv[2]; const PRE=os.homedir().replace(/[:\\/]/g,'-')+'--claude-nidaime-jobs-'; const since=Date.now()-7*864e5;
for (const d of fs.readdirSync(root).filter(n=>n.startsWith(PRE))) {
  const dd=path.join(root,d); let fl=[]; try{fl=fs.readdirSync(dd).filter(n=>n.endsWith('.jsonl'))}catch(e){continue}
  for (const f of fl) { const p=path.join(dd,f); if (fs.statSync(p).mtimeMs<since) continue;
    for (const s of fs.readFileSync(p,'utf8').split('\n')) { if (!s.includes('"mcp__')) continue; let o; try{o=JSON.parse(s)}catch(e){continue}
      if (o.type!=='assistant') continue; for (const c of (o.message&&o.message.content)||[]) if (c.type==='tool_use'&&c.name.startsWith('mcp__'))
        console.log([o.timestamp, d.replace(PRE,''), c.name, JSON.stringify(c.input).slice(0,140)].join('\t')); } } }
