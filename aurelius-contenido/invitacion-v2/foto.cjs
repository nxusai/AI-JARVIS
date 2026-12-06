const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:2});
for(const v of ['1','2']){await p.goto('http://127.0.0.1:8766/invitacion-v2/inv.html?v='+v);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(900);await p.locator('#stage').screenshot({path:`propuesta-${v}.jpg`,type:'jpeg',quality:92});}
await b.close();})();
