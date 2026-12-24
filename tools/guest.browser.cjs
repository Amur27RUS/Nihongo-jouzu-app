const { chromium } = require('playwright-core');
const path = require('node:path');
const assert = require('node:assert/strict');

async function guest(browser, width, height, colorScheme, reducedMotion) {
  const phone = width < 900;
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: phone,
    hasTouch: phone,
    colorScheme,
    reducedMotion,
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (r) => {
    if (r.request().isNavigationRequest())
      return r.fulfill({ path: path.resolve(__dirname, '../index.html') });
    if (r.request().url().includes('/api/')) return r.fulfill({ json: { user: null } });
    return r.abort();
  });
  if (width === 390) {
    await page.addInitScript(() => {
      const decode = HTMLImageElement.prototype.decode;
      const gate = new Promise((resolve) => {
        window.releaseSmile = resolve;
      });
      HTMLImageElement.prototype.decode = async function () {
        await decode.call(this);
        if (this.matches('.parcel-kitten img:last-child')) await gate;
      };
    });
  }
  await page.goto('http://127.0.0.1:8765/');
  const tab = page.locator('[data-tab=profile]');
  await tab.click();
  const panel = page.locator('#accountPanel');
  await panel.waitFor();
  const stage = page.locator('#parcelStage');
  const box = page.locator('#parcel');
  const pose = () => box.evaluate((el) => el.style.transform);
  if (width === 390) {
    await stage.click();
    await page.waitForSelector('.parcel-kitten.happy');
    const faces = page.locator('.parcel-kitten img');
    const alpha = () =>
      faces.evaluateAll((imgs) => imgs.map((img) => Number(getComputedStyle(img).opacity)));
    assert.deepEqual(await alpha(), [1, 0], 'keep the first face until the smile is decoded');
    await page.waitForSelector('.parcel-kitten:not(.happy)');
    await page.evaluate(() => window.releaseSmile());
    await page.waitForSelector('.parcel-kitten.faces-ready');
    await stage.press('ArrowRight');
    await page.waitForFunction(
      () => getComputedStyle(document.querySelector('.parcel-kitten img:last-child')).opacity === '1'
    );
    assert.deepEqual(await alpha(), [0, 1]);
    await stage.press('ArrowLeft');
    await page.waitForFunction(
      () => getComputedStyle(document.querySelector('.parcel-kitten img:first-child')).opacity === '1'
    );
  }
  const before = await pose();
  assert.ok(await page.locator('#profileContent').isHidden());
  assert.equal(await panel.evaluate((el) => el.scrollHeight - el.clientHeight), 0);
  assert.equal(await panel.evaluate((el) => el.scrollWidth - el.clientWidth), 0);
  assert.equal(await page.locator('.parcel-face').count(), 4);
  const bounds = await stage.boundingBox();
  const { x, y } = { x: bounds.x + bounds.width * 0.2, y: bounds.y + bounds.height * 0.45 };
  if (phone) {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    await touch('touchStart', [{ x, y }]);
    await touch('touchMove', [{ x: x + bounds.width * 0.58, y: y + 14 }]);
    await page.waitForFunction(
      (initial) => document.querySelector('#parcel').style.transform !== initial,
      before
    );
    await touch('touchEnd', []);
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + bounds.width * 0.58, y + 14, { steps: 10 });
    assert.notEqual(await pose(), before);
    await page.mouse.up();
  }
  if (reducedMotion === 'reduce') {
    assert.equal(await panel.evaluate((e) => e.getAnimations({ subtree: true }).length), 0);
    const old = await pose();
    await stage.press('ArrowLeft');
    assert.notEqual(await pose(), old);
  } else {
    await stage.click();
    await page.waitForFunction(() => document.querySelector('.parcel-kitten.happy'));
  }
  for (const [id, register] of [
    ['registerOpen', true],
    ['authOpen', false],
  ]) {
    await page.click('#' + id);
    assert.ok(await page.isVisible('#authDialog'));
    assert.equal(await page.isVisible('#authLoginHint'), register);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'authLogin');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), id);
  }
  const earlySelection = width === 1440;
  if (earlySelection) {
    await page.evaluate(() => {
      document.getElementById('profileSettings').click();
      const entry = document.querySelector('.preference-panel').getAnimations()[0];
      entry.currentTime = 90;
      document.querySelector('#profilePreferences [data-lg-select-trigger]').click();
    });
  } else await page.click('#profileSettings');
  assert.ok(await panel.isVisible());
  const settings = page.locator('#profilePreferences');
  assert.ok(await settings.evaluate((el) => el.matches(':modal')));
  for (const key of ['themeList', 'kanjiBtn', 'soundBtn', 'langList', 'reviewHelp'])
    assert.ok(await page.isVisible('#' + key), key);
  assert.ok(await page.isHidden('#authLogout'));
  if (reducedMotion === 'reduce') {
    assert.equal(
      await settings.locator('.preference-panel').evaluate((el) => el.getAnimations().length),
      0
    );
  }
  async function checkPopupExit(role) {
    const separated = await settings.evaluate(async (dialog, role) => {
      const popup = dialog.querySelector('[role=' + role + ']');
      if (!popup) return false;
      const content = popup.querySelector('[data-lg-menu-content]');
      const clip = popup.querySelector('[data-lg-menu-clip]');
      const style = getComputedStyle(popup);
      const start = performance.now();
      while (popup.isConnected && style.visibility !== 'hidden' && performance.now() - start < 500) {
        if (
          +style.opacity > 0 &&
          (getComputedStyle(content).opacity !== '1' || getComputedStyle(clip).clipPath !== 'none')
        )
          return true;
        await new Promise(requestAnimationFrame);
      }
      return false;
    }, role);
    assert.ok(!separated, role + ' text and surface leave together');
    await settings.getByRole(role).waitFor({ state: 'hidden' });
  }
  if (width === 390) {
    const theme = () => page.locator('html').getAttribute('data-theme');
    assert.equal(await theme(), colorScheme);
    await page.emulateMedia({ colorScheme: 'light' });
    await page.waitForSelector('html[data-theme=light]');
    await page.click('[data-choice=dark]');
    assert.equal(await theme(), 'dark');
  }
  const source = settings.locator('[data-lg-select-trigger]');
  if (!earlySelection) await source.click();
  const options = settings.getByRole('option');
  await options.first().waitFor();
  assert.equal(await options.count(), 5);
  assert.equal(await settings.locator('canvas').count(), 0);
  if (width === 390) {
    const glint = await page.locator('#registerOpen').getAttribute('style');
    await page.waitForTimeout(120);
    assert.equal(await page.locator('#registerOpen').getAttribute('style'), glint, 'pause guest dust');
    const moving = await panel.evaluate((n) =>
      n
        .getAnimations({ subtree: true })
        .filter((a) => a.playState === 'running')
        .map((a) => a.animationName || a.transitionProperty)
    );
    assert.deepEqual(moving, [], 'guest scene paused behind preferences');
  }
  const listTop = await settings.getByRole('listbox').evaluate((el) => el.offsetTop);
  if (earlySelection) {
    const bottom = await source.evaluate((el) => el.getBoundingClientRect().bottom);
    assert.ok(listTop >= bottom && listTop - bottom < 10, 'list opens below the settled button');
  }
  await options.last().click();
  const exitTop = await settings.evaluate((el) => el.querySelector('[role=listbox]')?.offsetTop);
  if (exitTop !== undefined) assert.equal(exitTop, listTop, 'select stays anchored on choice');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('tango-drill-pref')).cur === 'l5');
  await checkPopupExit('listbox');
  await settings.locator('[aria-haspopup=menu]').click();
  await page.waitForSelector('#resetBtn');
  assert.equal(await settings.locator('canvas').count(), 0);
  for (const id of ['exportBtn', 'importBtn', 'resetBtn']) assert.ok(await page.isVisible('#' + id));
  await page.keyboard.press('Escape');
  await checkPopupExit('menu');
  assert.ok(await settings.isVisible());
  if (width === 390) {
    await source.click();
    await settings.getByRole('listbox').waitFor();
    await page.touchscreen.tap(width - 16, height - 24);
    await settings.getByRole('listbox').waitFor({ state: 'hidden' });
    assert.equal(
      await settings.getAttribute('data-closing'),
      null,
      'first outside tap closes only the submenu'
    );
    assert.ok(await settings.isVisible());
    const actions = settings.locator('[aria-haspopup=menu]');
    await actions.click();
    await page.click('#resetBtn');
    const confirmation = page.locator('dialog.sheet-bg[open]');
    await confirmation.locator('.btn-main').click();
    assert.ok(await settings.isVisible());
    await actions.click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#exportBtn')]);
    assert.match(download.suggestedFilename(), /^nihongo-jouzu-.*[.]json$/);
    await download.delete();
    await settings.getByRole('menu').waitFor({ state: 'hidden' });
  }
  await page.click('#reviewHelp');
  await page.waitForSelector('dialog.detail[open]');
  await page.keyboard.press('Escape');
  assert.ok(await settings.isVisible());
  await page.click('[data-lang=ja]');
  await page.click('#soundBtn');
  assert.equal(await page.getAttribute('#soundBtn', 'aria-checked'), 'false');
  await page.click('#closeProfileSettings');
  await settings.waitFor({ state: 'hidden' });
  assert.equal(await page.textContent('#authOpen'), 'ログイン');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'profileSettings');
  await page.click('#profileSettings');
  assert.equal(await page.getAttribute('#soundBtn', 'aria-checked'), 'false');
  await page.keyboard.press('Escape');
  assert.ok(await panel.isVisible());
  await page.click('[data-tab=home]');
  assert.ok(await panel.isHidden());
  if (width === 390) {
    await page.click('#smartBtn');
    await page.click('#lessonSettings');
    const sound = page.locator('#lessonSound');
    assert.equal(await page.locator('#lessonSettingsDialog canvas').count(), 0);
    assert.equal(await sound.getAttribute('aria-checked'), 'false');
    await sound.click();
    await page.waitForSelector('#lessonSound[aria-checked=true]');
    await page.click('#lessonSettingsClose');
    assert.ok(await page.isVisible('#lesson'));
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.getItem('tango-drill-pref')).sound),
      true
    );
  }
  assert.deepEqual(errors, []);
  console.log('Guest profile passed', width, height, colorScheme, reducedMotion);
  await page.close();
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    for (const args of [
      [320, 568, 'light', 'reduce'],
      [390, 844, 'dark', 'no-preference'],
      [667, 320, 'dark', 'reduce'],
      [1440, 900, 'light', 'no-preference'],
    ])
      await guest(browser, ...args);
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
