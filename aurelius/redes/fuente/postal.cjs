// Exporta la postal. El PDF se arma con imágenes a 300 dpi (no con texto vectorial),
// porque el visor de PDF del iPhone no dibuja bien las letras con degradado (background-clip:text).
const {chromium}=require('playwright');
(async()=>{const out=process.argv[2];const br=await chromium.launch();
const p=await br.newPage({viewport:{width:552,height:840},deviceScaleFactor:3.125});
await p.goto('http://127.0.0.1:8770/redes/fuente/postal.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(800);
for(const id of ['f','r']){await p.locator('#'+id).screenshot({path:`${out}/vista-${id}.png`})}
await br.close()})();
