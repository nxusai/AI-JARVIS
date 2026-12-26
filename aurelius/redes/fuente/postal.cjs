const {chromium}=require('playwright');
(async()=>{const out=process.argv[2];const br=await chromium.launch();
const p=await br.newPage({viewport:{width:552,height:840},deviceScaleFactor:3.125});
await p.goto('http://127.0.0.1:8770/redes/fuente/postal.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(800);
await p.pdf({path:out+'/Aurelius-postal-media-carta-con-sangrado.pdf',width:'5.75in',height:'8.75in',printBackground:true,preferCSSPageSize:true});
for(const id of ['f','r']){await p.locator('#'+id).screenshot({path:`${out}/vista-${id}.png`})}
await br.close()})();
