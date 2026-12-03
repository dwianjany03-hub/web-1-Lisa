// Menjalankan tests/test-auto.js di Chrome headless (butuh playwright).
// Pakai: node tests/run-headless.js   (server harus jalan di http://localhost:8000)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(process.env.URL || 'http://localhost:8000');
  await page.waitForTimeout(800);
  const src = fs.readFileSync(path.join(__dirname, 'test-auto.js'), 'utf8');
  const results = await page.evaluate(src);
  const failed = results.filter(r => !r.ok);
  results.forEach(r => console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.detail ? ' — ' + r.detail : '')));
  console.log(`\n${results.length - failed.length}/${results.length} lulus; error halaman: ${errors.length}`);
  errors.forEach(e => console.log('PAGEERROR', e));
  await browser.close();
  process.exit(failed.length || errors.length ? 1 : 0);
})();
