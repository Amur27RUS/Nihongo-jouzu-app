const { chromium } = require('playwright-core');
const path = require('node:path');
const assert = require('node:assert/strict');

async function measure(browser, file) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  await page.route('**/*', (route) => {
    if (route.request().isNavigationRequest()) return route.fulfill({ path: file });
    if (route.request().url().includes('/api/')) return route.fulfill({ json: { user: null } });
    return route.abort();
  });
  await page.addInitScript(() => {
    if (window.speechSynthesis) window.speechSynthesis.speak = () => {};
    let seed = 41;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  });
  await page.goto('http://127.0.0.1:8765/#debug');
  await page.waitForFunction(() => !document.querySelector('#authFields').disabled);
  const metrics = await page.evaluate(async () => {
    const results = {};
    const frame = () => new Promise(requestAnimationFrame);
    const click = (s) => document.querySelector(s).click();
    async function sample(name, run) {
      await frame();
      const t = performance.now();
      run();
      document.querySelector('#app').getBoundingClientRect();
      (results[name] ??= []).push(performance.now() - t);
    }
    for (let i = 0; i < 16; i++) {
      for (const name of ['dict', 'kanjiCatalog', 'profile', 'home'])
        await sample(name, () => click('[data-tab=' + name + ']'));
      await sample('unit', () => click('[data-lesson=l5]'));
      click('#uBack');
    }
    click('#smartBtn');
    const { L } = window.__tango;
    for (let n = 0; n < 40 && !document.querySelector('#lesson').hidden; n++) {
      if (L.action === 'check') {
        const opts = [...document.querySelectorAll('#q .opt')];
        opts.find((b) => b.dataset.v === L.queue[L.i].answer).click();
        await sample('answer', () => click('#act'));
      } else if (L.action === 'next') await sample('advance', () => click('#act'));
      else break;
    }
    return results;
  });
  assert.ok(metrics.answer.length >= 4);
  await page.close();
  return Object.fromEntries(
    Object.entries(metrics).map(([name, samples]) => {
      const times = samples.slice(1).sort((a, b) => a - b);
      return [
        name,
        { median: +times[Math.floor(times.length / 2)].toFixed(2), max: +times.at(-1).toFixed(2) },
      ];
    })
  );
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    for (const file of process.argv.length > 2
      ? process.argv.slice(2)
      : [path.resolve(__dirname, '../index.html')]) {
      console.log(file, 'handler + layout, ms', await measure(browser, path.resolve(file)));
    }
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
