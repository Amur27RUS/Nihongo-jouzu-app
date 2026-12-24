// Run after tools/build.py with Chrome and playwright-core. No server or real account required.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const fallback of [false, true]) {
      const page = await browser.newPage({
        viewport: { width: 375, height: 812 },
        hasTouch: true,
        isMobile: true,
      });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.setDefaultTimeout(5000);
      if (fallback)
        await page.addInitScript(() => {
          window.OffscreenCanvas = undefined;
        });
      await page.route('**/*', (route) => {
        if (route.request().isNavigationRequest())
          return route.fulfill({ path: path.resolve(__dirname, '../index.html') });
        if (route.request().url().includes('/api/'))
          return route.fulfill({
            json: {
              user: { id: 1, login: 'LongProfileNameForTesting_123456' },
              progress: null,
            },
          });
        return route.abort();
      });
      await page.goto('http://127.0.0.1:8765/');
      await page.waitForSelector('#profileCard:not([hidden])', { state: 'attached' });
      const nav = page.locator('#tabs');
      assert.equal(await nav.locator('button').count(), 4);
      assert.equal(await nav.locator('[data-lg-canvas]').count(), 0);
      const initial = await nav.boundingBox();
      assert.ok(initial.height >= 44 && initial.y + initial.height === 804);
      async function drag(selector, from, to, cancel = false) {
        const bar = page.locator(selector);
        await bar.scrollIntoViewIfNeeded();
        const { x, y, width, height } = await bar.boundingBox();
        await page.mouse.move(x + width * from, y + height / 2);
        await page.mouse.down();
        await page.mouse.move(x + width * to, y + height / 2 - (cancel ? 120 : 0), { steps: 8 });
        await page.mouse.up();
      }
      await drag('#tabs', 0.125, 0.875, true);
      await page.waitForSelector('#home');
      assert.equal(await nav.evaluate((n) => n.style.getPropertyValue('--tab-preview')), '');
      for (const id of ['dict', 'kanjiCatalog', 'home']) {
        await page.tap('[data-tab=' + id + ']');
        await page.waitForSelector('[data-tab=' + id + '][aria-current=page]');
        await page.waitForTimeout(250);
        const area = await page.locator('#' + id + ' .scroll').evaluate((n) => {
          n.scrollTop = n.scrollHeight;
          return n.getBoundingClientRect().bottom;
        });
        assert.deepEqual(await nav.boundingBox(), initial);
        assert.ok(area <= initial.y, 'scroll region under tab bar');
        if (id === 'dict') {
          const button = await page.locator('#dTrain').boundingBox();
          assert.ok(button.y >= area && button.y + button.height <= initial.y);
        }
      }
      await drag('#tabs', 0.125, 0.875);
      await page.waitForSelector('#profile');
      await page.waitForTimeout(250); // finish tab entry
      await page.tap('#avatar');
      const reachable = await page.locator('#avatarPalette button').evaluateAll(
        (buttons) =>
          buttons.filter((button) => {
            const { x, y, width, height } = button.getBoundingClientRect();
            return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
          }).length
      );
      assert.equal(reachable, 24, 'all avatar and cover colors are above the activity chart');
      await page.tap('#avatarSwatches button:last-child');
      assert.ok(await page.isHidden('#avatarPalette'));
      await page.tap('#profileSettings');
      await page.waitForSelector('#profilePreferences[open] [data-lg-segmented]');
      assert.equal(await page.locator('#profilePreferences [data-lg-switch]').count(), 2);
      assert.ok(await page.locator('#profileOverview').isVisible());
      assert.equal(await page.locator('#profilePreferences [data-lg-canvas]').count(), 0);
      assert.equal(await page.locator('#profile [data-lg-canvas]').count(), 0);
      async function expectSound(enabled) {
        await page.waitForFunction((checked) => {
          const control = document.querySelector('#soundBtn');
          const track = control.getBoundingClientRect();
          const thumb = control.querySelector('[data-lg-switch-thumb]').getBoundingClientRect();
          const right = thumb.x + thumb.width / 2 > track.x + track.width / 2;
          return control.getAttribute('aria-checked') === String(checked) && right === checked;
        }, enabled);
      }
      await expectSound(true);
      await page.tap('#soundBtn');
      await expectSound(false);
      await page.tap('label[for=soundBtn] span:nth-child(2)');
      await expectSound(true);
      await drag('#soundBtn', 0.8, 0.2);
      await expectSound(false);
      await drag('#soundBtn', 0.8, 0.2);
      await expectSound(false);
      await drag('#soundBtn', 0.2, 0.8);
      await expectSound(true);
      await page.focus('#langList [aria-checked=true]');
      await page.keyboard.press('ArrowRight');
      await page.waitForSelector('[data-lang=en][aria-checked=true]');
      await page.keyboard.press('ArrowLeft');
      await page.waitForSelector('[data-lang=ru][aria-checked=true]');
      await drag('#langList', 0.16, 0.84, true);
      assert.equal(await page.locator('html').getAttribute('lang'), 'ru');
      await drag('#langList', 0.16, 0.84);
      assert.equal(await page.locator('html').getAttribute('lang'), 'ja');
      await page.waitForTimeout(250);
      await drag('#themeList', 0.25, 0.75);
      assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      for (const width of [320, 375, 430, 768]) {
        await page.setViewportSize({ width, height: 740 });
        for (const lang of ['en', 'ja', 'ru']) {
          await page.tap('[data-lang=' + lang + ']');
          await page.waitForSelector('[data-lang=' + lang + '][aria-checked=true]');
          assert.ok(
            await nav
              .locator('button')
              .evaluateAll((buttons) =>
                buttons.every(
                  (b) =>
                    b.title &&
                    b.title === b.getAttribute('aria-label') &&
                    b.offsetWidth >= 44 &&
                    b.offsetHeight >= 44
                )
              )
          );
          assert.equal(
            await page.locator('#profileContent').evaluate((e) => e.scrollWidth - e.clientWidth),
            0
          );
          await page.tap('#closeProfileSettings');
          for (const open of [true, false]) {
            await page.click('.awards summary');
            assert.equal(await page.locator('.awards').evaluate((n) => n.open), open);
            const overflow = await page.evaluate(() => {
              const scroller = document.querySelector('#profile .scroll');
              const nodes = [document.documentElement, scroller];
              const issues = nodes
                .filter((n) => n.scrollWidth > n.clientWidth + 1)
                .map((n) => [n.id || n.className, n.clientWidth, n.scrollWidth]);
              const area = scroller.getBoundingClientRect();
              for (const n of scroller.querySelectorAll(
                'button, summary, progress, .award-name, .h-body > *'
              )) {
                const r = n.getBoundingClientRect();
                if (r.width && (r.left < area.left - 1 || r.right > area.right + 1))
                  issues.push([n.id || n.className, r.left, r.right]);
              }
              return issues;
            });
            assert.deepEqual(overflow, [], width + ' ' + lang + ' ' + JSON.stringify(overflow));
          }
          await page.tap('#profileSettings');
        }
      }
      await page.keyboard.press('Escape');
      await page.waitForSelector('#profilePreferences', { state: 'hidden' });
      await page.focus('[data-tab=home]');
      await page.keyboard.press('Enter');
      await page.waitForSelector('#home');
      const sections = page.locator('#unitTabs');
      const selected = () => sections.locator('[aria-selected=true]').getAttribute('aria-controls');
      for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 700 });
        await page.tap('[data-lesson=l5]');
        await sections.waitFor();
        if (!fallback)
          await page.waitForSelector('#unitTabs[data-lg-entered],#unitTabs[data-lg-fallback]');
        assert.ok(await sections.evaluate((n) => n.matches('[data-lg-segmented][role=tablist]')));
        const bounds = await sections.boundingBox();
        assert.equal(await selected(), 'unitWords');
        await drag('#unitTabs', 0.16, 0.84, true);
        assert.equal(await selected(), 'unitWords');
        await drag('#unitTabs', 0.16, 0.84);
        await page.waitForSelector('#unitKanji .kanji-tile');
        assert.equal(await selected(), 'unitKanji');
        assert.deepEqual(await sections.boundingBox(), bounds);
        await page.tap('#unitTabs [aria-controls=unitGrammar]');
        await page.waitForSelector('#unitGrammar [data-drill]');
        assert.equal(await selected(), 'unitGrammar');
        assert.deepEqual(await sections.boundingBox(), bounds);
        const issues = await sections
          .locator('button')
          .evaluateAll((buttons) =>
            buttons
              .filter((b) => b.offsetHeight < 44 || b.scrollWidth > b.clientWidth + 1)
              .map((b) => [b.textContent, b.offsetHeight, b.scrollWidth, b.clientWidth])
          );
        assert.deepEqual(issues, [], `Unit tabs at ${width}px: ${JSON.stringify(issues)}`);
        assert.ok(
          await page.locator('#unit .scroll').evaluate((n) => n.scrollWidth <= n.clientWidth + 1)
        );
        if (
          await sections.evaluate(
            (n) => n.hasAttribute('data-lg-entered') && !n.hasAttribute('data-lg-fallback')
          )
        ) {
          assert.equal(await sections.locator('[data-lg-canvas]').count(), 1);
        }
        await page.focus('#unitTabs [aria-controls=unitWords]');
        await page.keyboard.press('Space');
        assert.equal(await selected(), 'unitWords');
        await page.tap('#uBack');
        await page.tap('[data-lesson=l0]');
        assert.ok(await sections.isHidden());
        await page.tap('#uBack');
      }
      assert.deepEqual(errors, []);
      console.log(fallback ? 'Fallback OK' : 'Default renderer OK');
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
