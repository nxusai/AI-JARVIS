const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const [h,o,w,hh]=process.argv.slice(2);const p=await b.newPage({viewport:{width:+w,height:+hh}});
await p.goto('http://127.0.0.1:8770/redes/fuente/'+h);await p.waitForTimeout(700);await p.evaluate(()=>document.fonts.ready);
await p.locator('#shot').screenshot({path:o});await b.close()})();
