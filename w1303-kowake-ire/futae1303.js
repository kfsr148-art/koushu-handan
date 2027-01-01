const fs=require('fs'),path=require('path');const L=path.join(process.argv[2],'logs');const ev=[];
for(const f of fs.readdirSync(L))if(f.endsWith('.log'))for(const l of fs.readFileSync(path.join(L,f),'utf8').split('\n'))if(l.trim())ev.push(Object.assign(JSON.parse(l),{wk:f}));
const lg=fs.readFileSync(path.join(L,'letgo.txt'),'utf8').trim().split(' '),lgAt=Number(lg[2]);console.log('letgo',lg);
const takes=ev.filter(e=>e.ev==='take'),ends=ev.filter(e=>e.ev==='end');const key=e=>e.waku+'/'+(e.kami||'*');
for(const a of takes){const endA=ends.find(e=>e.wk===a.wk&&key(e)===key(a)&&e.t>=a.t);const closeA=endA?endA.t:(a.who===lg[0]&&a.t<=lgAt?lgAt:Infinity);
for(const b of takes)if(b!==a&&key(b)===key(a)&&b.t>a.t&&b.t<closeA){console.log('A',JSON.stringify(a),'\nEND',JSON.stringify(endA),'\nB',JSON.stringify(b));
console.log(ev.filter(e=>key(e)===key(a)||e.waku===a.waku).sort((x,y)=>x.t-y.t).map(e=>e.t+' '+e.wk+' '+e.ev+' '+(e.kami||'')+' '+(e.how||'')+' '+(e.ok??'')).join('\n'));}}
