// Run after tools/build.py. Only the built page and a synthetic session are served.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createServer } = require('node:http');
const { gzipSync } = require('node:zlib');

const html = gzipSync(readFileSync(join(__dirname, '../index.html')));
const server = createServer((req, res) => {
  if (req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Encoding': 'gzip' });
    return res.end(html);
  }
  if (req.url === '/api/session') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ user: { id: 5, login: 'Tester' }, progress: null }));
  }
  res.writeHead(404);
  res.end();
});

async function check(browser, width, height, colorScheme) {
  const page = await browser.newPage({
    viewport: { width, height },
    colorScheme,
    hasTouch: width < 600,
    isMobile: width < 600,
  });
  const errors = [];
  if (process.env.DEBUG_LAYOUT)
    page.on('console', (m) => {
      if (m.text().startsWith('shift:')) console.log(m.text());
    });
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(15000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 563,
    downloadThroughput: 200000,
    uploadThroughput: 90000,
  });
  await page.addInitScript(() => {
    window.shifts = [];
    new PerformanceObserver((entries) => {
      for (const e of entries.getEntries())
        if (!e.hadRecentInput) {
          window.shifts.push(e.value);
          console.log(
            'shift:',
            Math.round(e.startTime),
            e.value,
            JSON.stringify(
              e.sources.map((s) => [
                s.node?.nodeName,
                s.node?.id || s.node?.className,
                s.node?.parentElement?.id || s.node?.parentElement?.className,
                s.previousRect.y,
                s.currentRect.y,
                s.previousRect.height,
                s.currentRect.height,
              ])
            )
          );
        }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  if (process.env.DEBUG_LAYOUT) {
    await cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 75,
      maxWidth: 440,
      maxHeight: 680,
    });
    let i = 0;
    cdp.on('Page.screencastFrame', async (e) => {
      if (i < 75)
        require('node:fs').writeFileSync(
          join(process.env.DEBUG_LAYOUT, width + '-' + String(i++).padStart(3, '0') + '.jpg'),
          Buffer.from(e.data, 'base64')
        );
      await cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {});
    });
  }
  await page.route('https://**', (route) => route.abort());
  await page.goto('http://127.0.0.1:' + server.address().port + '/#debug');
  await page.waitForSelector('#profileCard:not([hidden])', { state: 'attached' });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000); // capture late font, account and glass paints
  if (process.env.DEBUG_LAYOUT) {
    await cdp.send('Page.stopScreencast');
  }
  assert.equal(await page.locator('#tabs[data-lg-surface], #tabs [data-lg-canvas]').count(), 0);
  await page.evaluate(() => {
    const { passed } = window.__tango.state();
    for (let i = 1; i <= 6; i++) passed['kanji:本:' + i] = '2026-01-01';
    for (let i = 1; i <= 2; i++) passed['kanji:月:' + i] = '2026-01-01';
  });
  const tile = (c) => page.locator('#kanjiGroups .kanji-tile').filter({ hasText: c });
  const card = page.locator('#flashcard');
  const dialog = page.locator('#kanjiIntro');
  for (const [language, title] of [
    ['ru', 'Занятие 3 из 6'],
    ['en', 'Session 3 of 6'],
    ['ja', 'れんしゅう 3 / 6'],
  ]) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'no-preference' });
    await page.click('[data-tab=profile]');
    await page.click('#profileSettings');
    const glass = page.locator('#langList[data-lg-entered] > [data-lg-canvas]');
    if (await glass.count()) {
      const rect = await glass.boundingBox();
      assert.ok(rect && rect.width > 0 && rect.height > 0, 'empty glass surface');
    }
    await page.click('[data-lang=' + language + ']');
    await page.keyboard.press('Escape');
    await page.click('[data-tab=kanjiCatalog]');
    await page.waitForSelector('#kanjiGroups .kanji-tile');
    assert.equal(await tile('本').getAttribute('data-state'), 'mastered');
    assert.equal(await tile('月').getAttribute('data-state'), 'learning');
    assert.equal(await tile('日').getAttribute('data-state'), 'new');
    const trigger = tile('月');
    await trigger.focus();
    await page.keyboard.press('Enter');
    await dialog.waitFor();
    assert.equal(await dialog.locator('h2').innerText(), title);
    assert.ok(await card.evaluate((node) => node === document.activeElement));
    // During the entrance the 3D face projects past the stationary hit target.
    await page.waitForFunction(
      () =>
        new DOMMatrix(getComputedStyle(document.getElementById('flashcardBody')).transform).isIdentity
    );
    assert.ok(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
    const box = await dialog.boundingBox();
    assert.ok(
      box.x >= 0 && box.x + box.width <= width + 1 && box.y >= 0 && box.y + box.height <= height + 1
    );
    const bad = await dialog.evaluate((d) =>
      [...d.querySelectorAll('button')]
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return r.width < 44 || r.height < 44 || b.scrollWidth > b.clientWidth + 1;
        })
        .map((b) => b.id || b.className)
    );
    assert.deepEqual(bad, []);
    await page.keyboard.press('ArrowRight');
    assert.equal(await card.getAttribute('aria-pressed'), 'true');
    assert.equal(await card.getAttribute('aria-labelledby'), 'introMeaning flipLabel');
    assert.deepEqual(await dialog.boundingBox(), box);
    await page.keyboard.press('Escape');
    assert.ok(await trigger.evaluate((n) => document.activeElement === n));
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await tile('本').click();
    assert.equal(await dialog.locator('#flashMeter .done').count(), 6);
    assert.equal(await card.getAttribute('aria-pressed'), 'false');
    await page.keyboard.press('Space');
    assert.equal(await card.getAttribute('aria-pressed'), 'true');
    assert.equal(await dialog.evaluate((d) => d.getAnimations({ subtree: true }).length), 0);
    await page.keyboard.press('Escape');
  }
  await tile('月').click();
  await page.click('#introStart');
  await page.waitForSelector('.kanji-pad');
  const progress = page.getByRole('progressbar');
  assert.equal(await progress.getAttribute('aria-valuenow'), '0');
  assert.equal(await progress.getAttribute('aria-valuemax'), '12');
  assert.ok(await progress.getAttribute('aria-label'));
  assert.ok(await page.locator('#hearts').getAttribute('aria-label'));
  assert.deepEqual(errors, []);
  const shift = await page.evaluate(() => window.shifts.reduce((a, b) => a + b, 0));
  console.log(width, colorScheme, 'unexpected layout shift sum', shift);
  assert.ok(shift < 0.1);
  await page.close();
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    for (const [width, height, theme] of [
      [320, 568, 'dark'],
      [390, 844, 'light'],
      [1440, 900, 'dark'],
    ]) {
      await check(browser, width, height, theme);
    }
  } finally {
    server.close();
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
