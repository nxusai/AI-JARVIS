const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('http://127.0.0.1:8790/reel.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(800);
const T=process.argv.slice(2).map(Number);
for(const t of T){await p.evaluate(t=>seek(t),t);await p.waitForTimeout(250);await p.screenshot({path:`k-${t}.jpg`,type:'jpeg',quality:85})}
await b.close()})();
