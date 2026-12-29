// 九枚の返り（out.txt）の表から「落ちる」の行の印を拾う（紙 1825）
const fs=require('fs');const ds=process.argv.slice(2);const all=[];
for(const d of ds){const t=fs.readFileSync(d+'/out.txt','utf8');const dia=d.split('-').pop();const ids=new Set();
for(const line of t.split(/\r?\n/)){if(/^\|/.test(line)&&/落ちる\s*\|\s*$/.test(line)){const m=line.match(/(?:[a-z]+-)?([アイウエオカ])-([a-z]+)-(\d)/);if(m)ids.add(dia+'-'+m[1]+'-'+m[2]+'-'+m[3]);}}
const said=(t.match(/(\d+)\s*行が落ち|落ちた(?:行は|のは)\s*\**\s*(\d+)\s*行|(\d+)\s*行が落ち/)||[]).slice(1).find(Boolean);
console.log(dia,'表の落ちる',ids.size,'文の数',said);all.push(...ids);}
fs.writeFileSync(__dirname+'/ochi-ids.txt',all.join('\n')+'\n');console.log('計',all.length);
