const { chromium } = require('playwright');
(async()=>{const [h,o,...ts]=process.argv.slice(2);const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080}});
await p.goto('http://127.0.0.1:8771/pantallas/fuente/'+h);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(1000);
for(const t of ts){await p.evaluate(t=>window.seek(t),+t);await p.screenshot({path:`${o}-${t}.jpg`,type:'jpeg',quality:85})}await b.close()})();
