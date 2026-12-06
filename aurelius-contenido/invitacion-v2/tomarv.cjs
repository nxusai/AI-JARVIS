const { chromium } = require('playwright');const fs=require('fs');
(async()=>{const out=process.argv[2]||'cuadros';const pr=process.argv[3]?process.argv[3].split(',').map(Number):null;fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('http://127.0.0.1:8766/invitacion-v2/video.html');await p.evaluate(()=>document.fonts.ready);await p.waitForLoadState('networkidle');await p.waitForTimeout(800);
const FPS=30,FIN=await p.evaluate(()=>window.T.fin),st=p.locator('#stage');
if(pr){for(const t of pr){await p.evaluate(t=>window.render(t),t);await st.screenshot({path:`${out}/p_${t.toFixed(2)}.jpg`,type:'jpeg',quality:80});}}
else{const n=Math.round(FIN*FPS);for(let i=0;i<n;i++){await p.evaluate(t=>window.render(t),i/FPS);await st.screenshot({path:`${out}/c_${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:95});if(i%150===0)console.log(i,'/',n);}}
await b.close();})();
