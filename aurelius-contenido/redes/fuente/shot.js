const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1700,height:1200}});
for(const [h,o] of [['B','perfil-B-mirada'],['post','post-fecha'],['cover','portada-facebook'],['sheet','vista-previa']]){
 await p.goto('http://127.0.0.1:8765/'+h+'.html');await p.waitForTimeout(700);await p.evaluate(()=>document.fonts.ready);
 await p.locator('#shot').screenshot({path:o+'.png'});}
await b.close()})();
