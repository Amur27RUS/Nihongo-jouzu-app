const { chromium } = require('playwright-core');
const path = require('node:path');
const assert = require('node:assert/strict');

async function check(browser) {
  const page = await browser.newPage({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => {
    if (route.request().isNavigationRequest())
      return route.fulfill({ path: path.resolve(__dirname, '../index.html') });
    if (route.request().url().includes('/api/')) return route.fulfill({ json: { user: null } });
    return route.abort();
  });
  await page.goto('http://127.0.0.1:8765/#debug');
  const open = () => page.click('[data-tab="dict"]');
  await open();
  const words = page.locator('#dList .d-row');
  const count = await page.evaluate(() => window.__tango.WORDS.length);
  assert.equal(await words.count(), count);
  const first = await words.first().elementHandle();
  await page.click('[data-tab="home"]');
  await open();
  assert.ok(await first.evaluate((e) => e.isConnected));
  const kana = await words.first().locator('.k b').textContent();
  await page.fill('#dq', kana);
  assert.ok((await words.count()) > 0 && (await words.count()) < count);
  await page.fill('#dq', '');
  assert.equal(await words.count(), count);
  await words.last().click();
  await page.waitForSelector('dialog.detail[open]');
  await page.keyboard.press('Escape');
  await page.click('[data-tab="profile"]');
  await page.click('#profileSettings');
  const previous = await words.first().elementHandle();
  await page.click('[data-lang="en"]');
  await page.keyboard.press('Escape');
  await open();
  assert.equal(await previous.evaluate((e) => e.isConnected), false);
  assert.equal(await words.count(), count);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(errors, []);
  console.log('Dictionary passed: cache, search, last row, language, phone width');
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    await check(browser);
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
