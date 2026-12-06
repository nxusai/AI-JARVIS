// Saca los cuadros del teaser con Playwright.
//   node tomar.cjs <carpeta de salida> [t1,t2,...]   (con tiempos: solo fotos de prueba)
// Antes hay que servir la carpeta aurelius-contenido:  python3 -m http.server 8766 --bind 127.0.0.1
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const out = process.argv[2] || 'cuadros';
  const prueba = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto('http://127.0.0.1:8766/video-teaser/escena.html');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForLoadState('networkidle');
  await p.waitForTimeout(800);
  const FPS = 30, FIN = await p.evaluate(() => window.T.fin);
  const stage = p.locator('#stage');
  if (prueba) {
    for (const t of prueba) { await p.evaluate((t) => window.render(t), t); await stage.screenshot({ path: `${out}/p_${t.toFixed(2)}.png` }); }
  } else {
    const n = Math.round(FIN * FPS);
    for (let i = 0; i < n; i++) {
      await p.evaluate((t) => window.render(t), i / FPS);
      await stage.screenshot({ path: `${out}/c_${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 96 });
      if (i % 60 === 0) console.log(i, '/', n);
    }
  }
  await b.close();
})();
