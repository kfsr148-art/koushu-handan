// yomu2.js <jsonl...> : 一回の走りの、各要求の読む量（in+cache_creation+cache_read）を要求ごとに並べる
const fs=require('fs');
for (const f of process.argv.slice(2)) {
  const L=fs.readFileSync(f,'utf8').split('\n').filter(Boolean).map(s=>{try{return JSON.parse(s)}catch(e){return null}}).filter(Boolean);
  const seen=new Map();
  for (const o of L) if (o.type==='assistant'&&o.message&&o.message.usage&&!seen.has(o.message.id)) { const u=o.message.usage; seen.set(o.message.id,(u.input_tokens||0)+(u.cache_creation_input_tokens||0)+(u.cache_read_input_tokens||0)); }
  const init=L.find(o=>o.subtype==='init')||{}; const res=L.find(o=>o.type==='result')||{};
  console.log([f, 'mcp='+(init.mcp_servers||[]).length, 'skills='+(init.skills||[]).length, 'ai='+(init.skills||[]).filter(s=>s.startsWith('anthropic-skills:')).length, 'req='+[...seen.values()].join('/'), 'cost='+(res.total_cost_usd||0).toFixed(4), 'res='+JSON.stringify(String(res.result||'').slice(0,40))].join('\t'));
}
