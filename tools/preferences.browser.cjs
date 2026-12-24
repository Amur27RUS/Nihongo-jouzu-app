const { chromium } = require('playwright-core');
const path = require('node:path');
const assert = require('node:assert/strict');

async function measure(browser, file) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ru-RU',
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => {
    if (route.request().isNavigationRequest()) return route.fulfill({ path: path.resolve(file) });
    if (route.request().url().includes('/api/'))
      return route.fulfill({ json: { user: { id: 'test', login: 'Amuru' }, progress: null } });
    return route.abort();
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto('http://127.0.0.1:8765/');
  await page.waitForSelector('#profileCard:not([hidden])', { state: 'attached' });
  await page.click('[data-tab=profile]');
  await page.waitForTimeout(1000);
  await cdp.send('Performance.enable');
  async function snapshot() {
    const { metrics } = await cdp.send('Performance.getMetrics');
    return Object.fromEntries(metrics.map(({ name, value }) => [name, value]));
  }
  const start = await snapshot();
  const metrics = await page.evaluate(async () => {
    const samples = {};
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    const panel = document.getElementById('profilePreferences');
    const glint = document.getElementById('avatar');
    let paints = 0;
    const observer = new MutationObserver((records) => {
      if (panel.open) paints += records.length;
    });
    observer.observe(glint, { attributes: true, attributeFilter: ['style'] });
    async function sample(name, trigger, target) {
      await frame();
      const start = performance.now();
      document.querySelector(trigger).click();
      await frame();
      while (!document.querySelector(target)?.getClientRects().length) {
        if (performance.now() - start > 3000) throw Error(target + ' did not open');
        await frame();
      }
      await frame();
      const time = Math.round(performance.now() - start);
      const points = (samples[name] ??= []);
      const tick = performance.now();
      let previous = tick,
        longFrames = 0;
      while (performance.now() - tick < 450) {
        await frame();
        const now = performance.now();
        if (now - previous > 34) longFrames++;
        previous = now;
      }
      points.push({ time, longFrames, canvases: panel.querySelectorAll('[data-lg-canvas]').length });
    }
    for (let i = 0; i < 3; i++) {
      await sample('panel', '#profileSettings', '#langList');
      await sample('lessons', '[role=combobox]', '[role=listbox]');
      panel.querySelector('[role=option][aria-selected=true]').click();
      await wait(400);
      await sample('progress', '[aria-haspopup=menu]', '[role=menu]');
      panel.querySelector('[aria-haspopup=menu]').click();
      await wait(400);
      panel.close();
      await wait(340);
    }
    observer.disconnect();
    return { samples, paints };
  });
  const end = await snapshot();
  assert.deepEqual(errors, []);
  console.log(file, '390×844, DPR 2, 4x CPU slowdown');
  for (const [name, points] of Object.entries(metrics.samples)) {
    const times = points.map((p) => p.time);
    console.log(
      name,
      'click to two animation frames (ms)',
      times,
      'median',
      times.slice().sort((a, b) => a - b)[1],
      'frames >34ms after opening',
      points.map((p) => p.longFrames),
      'canvases',
      Math.max(...points.map((p) => p.canvases))
    );
  }
  console.log(
    'Main thread busy (ms)',
    Math.round((end.TaskDuration - start.TaskDuration) * 1000),
    'layouts',
    end.LayoutCount - start.LayoutCount,
    'avatar style updates under menu',
    metrics.paints
  );
  await page.close();
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    for (const file of process.argv.length > 2 ? process.argv.slice(2) : ['index.html'])
      await measure(browser, file);
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
