const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:2000}});
const [h,o]=process.argv.slice(2);
await p.goto('http://127.0.0.1:8766/fuente/'+h);await p.waitForTimeout(500);await p.evaluate(()=>document.fonts.ready);
await p.locator('#shot').screenshot({path:o,omitBackground:true});await b.close()})();
