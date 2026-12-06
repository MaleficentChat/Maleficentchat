const { chromium } = require('playwright');

const baseURL = process.env.MC_SMOKE_URL || 'https://www.malchat.dpdns.org';
const disableJavaScript = process.env.MC_SMOKE_DISABLE_JS === '1';
const failures = [];
const record = (message) => {
  failures.push(message);
  console.error('FAIL:', message);
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const viewport of [
      { name: 'desktop', width: 1365, height: 900 },
      { name: 'mobile', width: 390, height: 844 }
    ]) {
      const page = await browser.newPage({
        viewport: { width: viewport.width, height: viewport.height },
        javaScriptEnabled: !disableJavaScript
      });
      if (!disableJavaScript) {
        page.on('pageerror', error => record(`${viewport.name}: uncaught page error: ${error.message}`));
      }

      const response = await page.goto(baseURL, { waitUntil: 'networkidle', timeout: 60000 });
      if (!response || response.status() !== 200) {
        record(`${viewport.name}: homepage returned ${response ? response.status() : 'no response'}`);
      }

      const title = await page.title();
      if (!/Mal Chat|Maleficent Chat/i.test(title)) record(`${viewport.name}: unexpected page title "${title}"`);

      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      if (canonical !== 'https://www.malchat.dpdns.org/') record(`${viewport.name}: canonical URL mismatch (${canonical})`);

      const stylesheetResults = await page.locator('link[rel="stylesheet"]').evaluateAll(links =>
        links.map(link => ({ href: link.href, loaded: !!link.sheet }))
      );
      for (const item of stylesheetResults) {
        if (!item.loaded) record(`${viewport.name}: stylesheet did not load: ${item.href}`);
      }

      const horizontalOverflow = await page.evaluate(() =>
        document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
      );
      if (horizontalOverflow) record(`${viewport.name}: document has horizontal overflow`);

      console.log(`PASS: ${viewport.name} homepage, metadata, ${stylesheetResults.length} stylesheets${disableJavaScript ? ' (branch static mode; JS disabled)' : ''}`);
      await page.close();
    }
  } finally {
    await browser.close();
  }

  if (failures.length) {
    console.error(`Browser smoke test failed with ${failures.length} issue(s).`);
    process.exitCode = 1;
  } else {
    console.log('Browser smoke tests passed.');
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
