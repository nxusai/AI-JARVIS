// node grabar.cjs <html> <carpeta de cuadros> [fps] [desde] [hasta]   (servidor en 8771 desde aurelius/)
const { chromium } = require('playwright');const fs=require('fs');
(async()=>{const [h,dir,fps='30',a,b]=process.argv.slice(2);fs.mkdirSync(dir,{recursive:true});const br=await chromium.launch();
const p=await br.newPage({viewport:{width:1920,height:1080}});await p.goto('http://127.0.0.1:8771/pantallas/fuente/'+h);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(1200);
const D=await p.evaluate(()=>window.DUR);const n=Math.round(D*fps);const i0=a?Math.round(a*fps):0,i1=b?Math.round(b*fps):n;
for(let i=i0;i<i1;i++){await p.evaluate(t=>window.seek(t),i/fps);await p.screenshot({path:`${dir}/f${String(i).padStart(5,'0')}.jpg`,quality:93,type:'jpeg'})}
await br.close()})();
