const { chromium } = require('playwright');const path=require('path');
(async()=>{const b=await chromium.launch();for(const n of ['formulario','gracias']){const p=await b.newPage({viewport:{width:390,height:800},deviceScaleFactor:2});
await p.goto('file://'+path.resolve(__dirname,n+'.html'));await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
await p.locator('#shot').screenshot({path:path.resolve(__dirname,'ejemplo-'+n+'.png')});}await b.close()})();
