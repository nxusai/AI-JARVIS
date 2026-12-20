const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const [v,a,b,dir]=process.argv.slice(2);fs.mkdirSync(dir,{recursive:true});
const br=await chromium.launch();const p=await br.newPage({viewport:{width:1080,height:1920}});
await p.goto('http://127.0.0.1:8791/k.html?v='+v);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(700);
for(let i=Number(a);i<Number(b);i++){await p.evaluate(t=>seek(t),i/30);
 await p.screenshot({path:`${dir}/o${String(i).padStart(5,'0')}.jpg`,type:'jpeg',quality:90})}
await br.close()})();
