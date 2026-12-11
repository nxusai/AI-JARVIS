// Convierte carta.html y cometodo.html a PDF tamaño carta y saca una vista previa por página.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch();
  for (const [h, o] of [['carta', 'AURELIUS - Menu a la carta'], ['cometodo', 'AURELIUS - Menu come todo']]) {
    const p = await b.newPage({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 1 });
    await p.goto('http://127.0.0.1:8767/fuente/' + h + '.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
    await p.pdf({ path: '../' + o + '.pdf', width: '8.5in', height: '11in', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    const n = await p.locator('.p').count();
    for (let i = 0; i < n; i++) await p.locator('.p').nth(i).screenshot({ path: `/tmp/claude-0/s/658492208400/scratchpad/menu/${h}-${i + 1}.png` });
  } await b.close(); })();
