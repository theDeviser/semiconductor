import {open} from './launch.mjs'; import fs from 'fs';
const {b,p}=await open(300,200); const which=process.argv[2]; await p.goto('http://127.0.0.1:5189/sound.html'); await p.waitForFunction('window.ready');
const r=await p.evaluate(w=>window[w](),which); const out=new URL('../../out/',import.meta.url).pathname; fs.mkdirSync(out,{recursive:true});
for(const c of ['l','r']) fs.writeFileSync(`${out}${which}.${c}.f32`,Buffer.from(r[c],'base64')); fs.writeFileSync(`${out}${which}.json`,JSON.stringify(r.ev)); console.log(which,'notes',r.ev.length,r.ev.slice(0,3)); await b.close();
