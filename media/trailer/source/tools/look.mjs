import {open} from './launch.mjs';
const out=new URL('../../out/',import.meta.url).pathname;
const [,,w='1920',h='1080',places='wooden,golden,stone',tag='a']=process.argv;
const {b,p}=await open(+w,+h); await p.goto(`http://127.0.0.1:5189/look.html?w=${w}&h=${h}`); await p.waitForFunction('window.ready',{timeout:120000});
for(const pl of places.split(',')){ console.time(pl); await p.evaluate(x=>build(x,3),pl); console.timeEnd(pl);
 for(const [v,e] of [['podium','behind'],['podium','own'],['house'],['desk'],['wing'],['gallery'],['bow'],['curtain'],['setup']]){ await p.evaluate(([v,e])=>run(v,{eyes:e}),[v,e]); await p.screenshot({path:`${out}look/${tag}-${pl}-${v}${e==='own'?'-own':''}.jpg`,type:'jpeg',quality:85}); } }
await b.close();
