const { chromium } = require('playwright');const path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
for(const k of ['c1','c2','c3','c4','c5','end']){await p.goto('file://'+path.resolve(process.argv[2],'cap.html')+'#'+k);await p.reload();await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
await p.locator('#shot').screenshot({path:path.resolve(process.argv[2],k+'.png'),omitBackground:true});}await b.close()})();
