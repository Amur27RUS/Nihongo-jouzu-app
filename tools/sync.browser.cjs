const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const origin = process.env.NIHONGO_TEST_URL;
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const headers = { 'X-Nihongo-Request': '1', Origin: origin };
const blank = (epoch) => ({ v: 2, epoch, dev: {}, words: {}, days: {}, passed: {} });
const xp = (s) => Object.values(s.dev).reduce((total, device) => total + device.t, 0);
const synced = (p) => p.waitForFunction(() => document.querySelector('#sync').classList.contains('ok'));

async function account(ctx, name) {
  const signup = await ctx.request.post(origin + '/api/register', {
    headers,
    data: { login: 'test_' + name, code: '0123' },
  });
  assert.equal(signup.status(), 201);
  const { user } = await signup.json();
  async function get() {
    return (await ctx.request.get(origin + '/api/session')).json();
  }
  async function reset(epoch) {
    const { revision } = await get();
    const response = await ctx.request.put(origin + '/api/progress', {
      headers: { ...headers, 'X-Nihongo-User': user.id },
      data: { progress: blank(epoch), revision },
    });
    assert.equal(response.status(), 200);
  }
  await reset(0);
  return { user, get, reset };
}

async function start(page, lesson) {
  if (lesson) {
    await page.click('[data-lesson=' + lesson + ']');
    await page.click('#uGo');
  } else {
    await page.click('#smartBtn');
  }
  await page.waitForSelector('#lesson');
}

async function complete(page) {
  return page.evaluate(() => {
    const { L } = window.__tango;
    const one = (selector) => document.querySelector(selector);
    const all = (selector) => [...document.querySelectorAll(selector)];
    for (let steps = 0; !one('#lesson').hidden; steps++) {
      if (steps > 45) throw Error('Lesson did not end');
      const q = L.queue[L.i];
      if (!L.answered && q.type === 'jp2ru') {
        all('#q .opt')
          .find((b) => b.dataset.v === q.answer)
          .click();
      } else if (!L.answered && q.type === 'match') {
        for (const left of all('.pair.jp')) {
          left.click();
          all('.pair:not(.jp)')
            .find((right) => right.dataset.k === left.dataset.k)
            .click();
        }
      } else if (!L.answered) throw Error('Unexpected question ' + q.type);
      if (!one('#lesson').hidden) one('#act').click();
    }
    return L.xp;
  });
}

async function scenario(ctx, name) {
  const auth = name === 'quota' ? null : await account(ctx, name);
  let release;
  const gate = new Promise((done) => {
    release = done;
  });
  await ctx.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (name === 'late' && url.pathname === '/api/session') await gate;
    return route.continue();
  });
  await ctx.addInitScript(
    ({ name, user }) => {
      window.OffscreenCanvas = undefined;
      if (window.speechSynthesis) window.speechSynthesis.speak = () => {};
      if (name === 'late') localStorage.setItem('tango-account', JSON.stringify(user));
      if (name === 'quota')
        Storage.prototype.setItem = () => {
          throw new DOMException('Storage full', 'QuotaExceededError');
        };
    },
    { name, user: auth?.user }
  );

  async function open() {
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    await page.goto(origin + '/#debug');
    if (name !== 'late' && auth) await synced(page);
    return page;
  }
  const first = await open();
  await start(first);
  if (name === 'late') {
    release();
    await synced(first);
    assert.equal('lesson', await first.locator('.screen:visible').getAttribute('id'));
  } else if (name === 'tabs') {
    const second = await open();
    await start(second, 'l5');
    const before = await second.evaluate(() => {
      const { L } = window.__tango;
      while (L.queue[L.i].type === 'intro') document.querySelector('#act').click();
      const answer = [...document.querySelectorAll('#q .opt')].find(
        (b) => b.dataset.v === L.queue[L.i].answer
      );
      answer.click();
      return { i: L.i, selected: L.sel };
    });
    const a = await complete(first);
    await synced(first);
    assert.deepEqual(
      await second.evaluate(() => ({ i: window.__tango.L.i, selected: window.__tango.L.sel })),
      before
    );
    const b = await complete(second);
    await synced(second);
    assert.ok(a > 0 && b > 0);
    assert.equal(xp((await auth.get()).progress), a + b);
  } else if (name === 'reset') {
    await auth.reset(123456);
    await first.evaluate(() => window.dispatchEvent(new Event('online')));
    await first.waitForFunction(() => window.__tango.state().epoch === 123456);
    assert.ok(await first.isVisible('#home'));
    await synced(first);
    const { progress } = await auth.get();
    assert.deepEqual(progress, blank(123456));
  } else {
    const earned = await complete(first);
    assert.ok(earned > 0);
    assert.ok(await first.isVisible('#storageWarning'));
    assert.ok((await first.locator('#saveCopy').boundingBox()).height >= 44);
    const download = first.waitForEvent('download');
    await first.click('#saveCopy');
    const backup = JSON.parse(
      await require('node:fs/promises').readFile(await (await download).path(), 'utf8')
    );
    assert.equal(xp(backup.progress), earned);
    await first.click('#rHome');
    await first.click('#streakGo');
    await first.click('[data-tab="profile"]');
    await first.click('#registerOpen');
    await first.fill('#authLogin', 'test_guest_quota');
    await first.click('#authSubmit');
    await first.fill('#authCode', '0123');
    await synced(first);
    const session = await (await ctx.request.get(origin + '/api/session')).json();
    assert.equal(xp(session.progress), earned);
  }
  console.log('Sync passed', name);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const name of ['tabs', 'reset', 'late', 'quota']) {
      const ctx = await browser.newContext({ reducedMotion: 'reduce' });
      try {
        await scenario(ctx, name);
      } finally {
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
