// w1339 wake-4: apply ireru.js to a copy of mae-ichidai.js, compare with ato.js, run twice
const fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process'),crypto=require('crypto');
const repo=process.argv[2];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const home=fs.mkdtempSync(path.join(os.tmpdir(),'hakaru1339-'));
fs.mkdirSync(path.join(home,'.claude'));
const k=path.join(home,'.claude','kakari.js');
fs.copyFileSync(path.join(repo,'w1337-shirushi','mae-ichidai.js'),k);
const ato=fs.readFileSync(path.join(repo,'w1339-shirushi','ato.js'));
const run=()=>{const r=cp.spawnSync(process.execPath,[path.join(repo,'w1339-shirushi','ireru.js'),'--home',home],{encoding:'utf8',timeout:20000});return {code:r.status,out:(r.stdout+r.stderr).trim()};};
const b0=fs.readFileSync(k);
console.log('mae sha '+sha(b0)+' bytes '+b0.length+' crlf '+/\r\n/.test(b0.toString()));
console.log('ato sha '+sha(ato)+' bytes '+ato.length+' crlf '+/\r\n/.test(ato.toString()));
const r1=run();console.log('1st exit '+r1.code+' : '+r1.out);
const b1=fs.readFileSync(k);
const lf=s=>s.toString().replace(/\r\n/g,'\n');
console.log('after1 sha '+sha(b1)+' bytes '+b1.length);
console.log('after1 == ato (bytes): '+b1.equals(ato));
console.log('after1 == ato (LF text): '+(lf(b1)===lf(ato)));
if(lf(b1)!==lf(ato)){const a=lf(b1).split('\n'),c=lf(ato).split('\n');let n=0;for(let i=0;i<Math.max(a.length,c.length)&&n<10;i++)if(a[i]!==c[i]){console.log('diff L'+(i+1)+'\n ireru: '+a[i]+'\n ato  : '+c[i]);n++;}}
const r2=run();console.log('2nd exit '+r2.code+' : '+r2.out);
const b2=fs.readFileSync(k);
console.log('after2 == after1 (bytes): '+b2.equals(b1));
console.log('files in home: '+fs.readdirSync(path.join(home,'.claude')).join(', '));
const bk=path.join(home,'.claude','kakari.js.w1339-mae');
if(fs.existsSync(bk))console.log('backup == mae (bytes): '+fs.readFileSync(bk).equals(b0));
