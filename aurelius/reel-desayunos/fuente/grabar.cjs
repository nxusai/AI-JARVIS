const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const [a,b,dir]=process.argv.slice(2).map((x,i)=>i<2?Number(x):x);fs.mkdirSync(dir,{recursive:true});
const br=await chromium.launch();const p=await br.newPage({viewport:{width:1080,height:1920}});
await p.goto('http://127.0.0.1:8790/reel.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(800);
for(let i=Math.round(a*30);i<Math.round(b*30);i++){await p.evaluate(t=>seek(t),i/30);
 await p.evaluate(()=>Promise.all([...document.images].filter(x=>!x.complete).map(x=>new Promise(r=>{x.onload=x.onerror=r}))));
 await p.screenshot({path:`${dir}/f${String(i).padStart(5,'0')}.jpg`,type:'jpeg',quality:92})}
await br.close()})();
