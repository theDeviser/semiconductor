// node shoot.mjs wide|tall scale outdir from to [mode]    or   list 1,2,3 [mode]
import {open} from './launch.mjs'; import fs from 'fs';
const [,,f,s,dir,a,b,mode='all']=process.argv; fs.mkdirSync(dir,{recursive:true});
const {b:br,p}=await open(400,300); p.setDefaultTimeout(0); await p.goto(`http://127.0.0.1:${process.env.PORT||5189}/film.html?f=${f}&s=${s}&mode=${mode}${process.env.REAL?"&real=1":""}${process.env.EXTRA||""}${process.env.BOX?"&box="+process.env.BOX:""}`); await p.waitForFunction('window.ready',{timeout:60000});
const list=a==='list'?b.split(',').map(Number):Array.from({length:+b-+a+1},(_,i)=>+a+i); const t0=Date.now(); let n=0;
for(const i of list){ const out=`${dir}/${String(i).padStart(4,'0')}.jpg`; if(process.env.SKIP&&fs.existsSync(out)) continue; if(mode==='plate'&&await p.evaluate(i=>flat(i),i)) continue; const d=await p.evaluate(i=>shoot(i),i); fs.writeFileSync(out+'.part',Buffer.from(d,'base64')); fs.renameSync(out+'.part',out); n++; }
console.log(f,mode,a,b,n,'frames, each',Math.round((Date.now()-t0)/Math.max(1,n)),'ms'); await br.close();
