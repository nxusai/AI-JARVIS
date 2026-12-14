// node grabar-v.cjs <url> <carpeta> <desde s> <hasta s>   (1080x1920, 30 fps)
const { chromium } = require('playwright');const fs=require('fs');
(async()=>{const [u,dir,a,b]=process.argv.slice(2);fs.mkdirSync(dir,{recursive:true});const br=await chromium.launch();
const p=await br.newPage({viewport:{width:1080,height:1920}});await p.goto(u);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(800);
const el=await p.$('#shot');for(let i=Math.round(a*30);i<Math.round(b*30);i++){await p.evaluate(t=>window.seek(t),i/30);await el.screenshot({path:`${dir}/f${String(i).padStart(5,'0')}.jpg`,quality:94,type:'jpeg'})}
await br.close()})();
