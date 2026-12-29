const { chromium } = require('playwright'); const fs = require('fs')
const base = 'data:image/jpeg;base64,' + fs.readFileSync(__dirname + '/base.jpg').toString('base64')
const T = {
  es: { a: 'SE BUSCA', b: 'MECÁNICO/A INDUSTRIAL', pago: 'Desde $25 por hora', sub: 'según experiencia', l1: 'Lunes a sábado', l2: 'Planta en Paterson, NJ', cta: 'Escribe <b>EMPLEO</b> por WhatsApp', bs: 39, ps: 58 },
  en: { a: 'NOW HIRING', b: 'INDUSTRIAL MECHANIC', pago: 'Starting at $25 per hour', sub: 'based on experience', l1: 'Monday to Saturday', l2: 'Plant in Paterson, NJ', cta: 'Text <b>JOB</b> on WhatsApp', bs: 43, ps: 47 },
}
const html = (t) => `<html><head><style>@import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800;900&display=swap');
*{margin:0;box-sizing:border-box}body{width:1080px;height:1350px;position:relative;font-family:Montserrat,sans-serif;overflow:hidden}
.bg{position:absolute;inset:0;background:url(${base}) 0 0/1080px 1350px}
.caja{position:absolute;left:486px;top:214px;width:594px;height:170px;background:linear-gradient(90deg,#0d3c7d,#132d5c);color:#fff;display:flex;flex-direction:column;justify-content:center;padding:0 0 0 30px}
.caja .a{font-weight:800;font-size:${'${A}'}px;line-height:1;letter-spacing:1px;white-space:nowrap}
.caja .b{font-weight:800;font-size:${t.bs}px;line-height:1.1;margin-top:8px;white-space:nowrap;letter-spacing:.5px}
.pie{position:absolute;left:0;right:0;bottom:0;height:268px;background:linear-gradient(180deg,rgba(6,26,56,0) 0,rgba(6,26,56,.93) 16%,#061a38 40%);padding:62px 50px 0;color:#fff}
.fila{display:flex;justify-content:space-between;align-items:flex-end;gap:20px}
.pago{font-weight:900;font-size:${t.ps}px;line-height:1;color:#e6c873;white-space:nowrap}
.sub{font-weight:600;font-size:27px;margin-top:8px;color:#fff}
.der{text-align:right;font-weight:700;font-size:27px;line-height:1.3;white-space:nowrap}
.cta{margin-top:20px;display:inline-block;background:linear-gradient(180deg,#e6c873,#c19a32);color:#061a38;font-weight:700;font-size:31px;padding:13px 30px;border-radius:999px}
.cta b{font-weight:900}
</style></head><body><div class="bg"></div>
<div class="caja"><div class="a">${t.a}</div><div class="b">${t.b}</div></div>
<div class="pie"><div class="fila"><div><div class="pago">${t.pago}</div><div class="sub">${t.sub}</div></div><div class="der">${t.l1}<br>${t.l2}</div></div><div class="cta">${t.cta}</div></div>
</body></html>`.replace('${A}', '80')
;(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1350 } })
  for (const k of ['es', 'en']) { await p.setContent(html(T[k]), { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `${__dirname}/mecanico-${k}.png` })
    console.log(k, await p.evaluate(() => { const c = document.querySelector('.caja'); return [...c.children].map((e) => e.scrollWidth) + ' de ' + (c.clientWidth - 30) + ' | fila ' + document.querySelector('.fila').scrollWidth }) ) }
  await b.close() })()
