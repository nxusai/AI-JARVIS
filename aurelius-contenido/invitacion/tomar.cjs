// Foto:   node tomar.cjs foto <salida.png>
// Prueba: node tomar.cjs prueba <carpeta> t1,t2,...
// Video:  node tomar.cjs video <carpeta de cuadros>
// Antes: servir aurelius-contenido con  python3 -m http.server 8766 --bind 127.0.0.1
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [modo, out, ts] = process.argv.slice(2);
  const h = modo === 'foto' ? 1350 : 1920;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: h }, deviceScaleFactor: modo === 'foto' ? 2 : 1 });
  await p.goto(`http://127.0.0.1:8766/invitacion/invitacion.html?h=${h}`);
  await p.waitForFunction(() => window.listo); await p.waitForLoadState('networkidle'); await p.waitForTimeout(600);
  const st = p.locator('#stage');
  if (modo === 'foto') { await p.evaluate(() => window.render(999)); await st.screenshot({ path: out }); }
  else if (modo === 'prueba') { fs.mkdirSync(out, { recursive: true }); for (const t of ts.split(',').map(Number)) { await p.evaluate((t) => window.render(t), t); await st.screenshot({ path: `${out}/p_${t.toFixed(2).padStart(5, '0')}.png` }); } }
  else { fs.mkdirSync(out, { recursive: true }); const n = Math.round((await p.evaluate(() => window.T.fin)) * 30);
    for (let i = 0; i < n; i++) { await p.evaluate((t) => window.render(t), i / 30); await st.screenshot({ path: `${out}/c_${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 96 }); } }
  await b.close();
})();
