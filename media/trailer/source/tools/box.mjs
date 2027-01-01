import {open} from './launch.mjs'; import fs from 'fs';
const {b,p}=await open(1100,240); await p.goto('http://127.0.0.1:5189/box.html'); await p.waitForFunction('window.ready'); const d=await p.evaluate(()=>document.getElementById('c').toDataURL().split(',')[1]); fs.writeFileSync(process.argv[2],Buffer.from(d,'base64')); console.log('box',await p.evaluate(()=>window.box)); await b.close();
