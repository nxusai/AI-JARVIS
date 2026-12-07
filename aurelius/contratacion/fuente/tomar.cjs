const { chromium } = require('playwright');const path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:2000}});
const [h,o]=process.argv.slice(2);
await p.goto('file://'+path.resolve(__dirname,h));await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(400);
await p.locator('#shot').screenshot({path:o,type:'jpeg',quality:93});await b.close()})();
