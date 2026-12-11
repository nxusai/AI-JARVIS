const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const [h,o,w,hh]=process.argv.slice(2);const p=await b.newPage({viewport:{width:+w||1080,height:+hh||1920}});
await p.goto('http://127.0.0.1:8768/apertura/fuente/'+h);await p.waitForTimeout(600);await p.evaluate(()=>document.fonts.ready);
await p.locator('#shot').screenshot({path:o,omitBackground:process.argv[6]==='t'});await b.close()})();
