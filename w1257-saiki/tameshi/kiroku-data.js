// kiroku-data.js (w1257) -- makes kiroku-4.json. Run where hist-raw.txt is: git -C <koushu-state> log -p --reverse --format='@@C %ci' --since='2027-01-01 00:00' --until='2027-01-01 08:30' origin/main -- state.json > hist-raw.txt
const fs=require('fs'),path=require('path');
const J=s=>Math.floor(Date.parse(s.replace(' ','T')+'+09:00')/1000);
// first machine: every evAt / statAt seen in koushu-state state.json history (commits of 01-01 00:00-08:30)
const mv=new Set();
for(const l of fs.readFileSync('hist-raw.txt','utf8').split('\n')){if(!l.startsWith('+{'))continue;let j;try{j=JSON.parse(l.slice(1))}catch(e){continue}
 for(const k of ['evAt','statAt','sNowAt'])if(j[k]>1798700000)mv.add(j[k]);}
const ich=[...mv].sort((a,b)=>a-b);
const out=[];
for(const [n,at] of [['ichi-0051','2027-01-01 00:51:12'],['ichi-0414','2027-01-01 04:14:16'],['ichi-0733','2027-01-01 07:33:33']]){
 const e=J(at);out.push({na:n,dai:'ichi',at:e,moves:ich.filter(x=>x>=e-10800&&x<=e+900)});}
// second machine: line times of every .jsonl under ~/.claude/projects written since 01-01 03:00
const P=require('path').join(require('os').homedir(),'.claude','projects'),from=J('2027-01-01 03:00:00'),to=J('2027-01-01 05:40:00');const ni=new Set();let nf=0;
(function walk(d){for(const x of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,x.name);if(x.isDirectory())walk(p);else if(x.name.endsWith('.jsonl')){const st=fs.statSync(p);if(st.mtimeMs/1000<from)continue;nf++;
 const t=fs.readFileSync(p,'utf8');for(const m of t.matchAll(/"timestamp"\s*:\s*"([0-9T:.\-]+Z)"/g)){const e=Math.floor(Date.parse(m[1])/1000);if(e>=from&&e<=to)ni.add(e)}}}})(P);
const e2=J('2027-01-01 05:13:01');out.push({na:'ni-0513',dai:'ni',at:e2,moves:[...ni].sort((a,b)=>a-b).filter(x=>x>=e2-10800&&x<=e2+900)});
fs.writeFileSync(require('path').join(__dirname,'kiroku-4.json'),JSON.stringify(out,null,0));
for(const o of out){const b=o.moves.filter(x=>x<=o.at);console.log(o.na,o.moves.length,'last move before',(o.at-b[b.length-1]),'s')}console.log('files',nf);
