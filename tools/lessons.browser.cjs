// Run after tools/build.py with playwright-core and Chrome. All requests are intercepted.
const { chromium } = require('playwright-core');
const path = require('node:path');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 740 },
      reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (route) => {
      if (route.request().isNavigationRequest())
        return route.fulfill({ path: path.resolve(__dirname, '../index.html') });
      if (route.request().url().includes('/api/'))
        return route.fulfill({ json: { user: { id: 5, login: 'Tester' }, progress: null } });
      return route.abort();
    });
    await page.addInitScript(() => {
      // Keep course traversal silent and independent of graphics hardware.
      window.OffscreenCanvas = undefined;
      if (window.speechSynthesis) window.speechSynthesis.speak = () => {};
    });
    await page.goto('http://127.0.0.1:8765/#debug');
    await page.waitForSelector('#profileCard:not([hidden])', { state: 'attached' });
    const report = await page.evaluate(() => {
      const { L, DRILLS, state } = window.__tango;
      const one = (s) => document.querySelector(s);
      const all = (s) => [...document.querySelectorAll(s)];
      const ensure = (ok, message) => {
        if (!ok) throw Error(message + ' ' + L.title + ' #' + L.i);
      };
      const click = (s) => {
        const b = one(s);
        ensure(b && !b.disabled && !b.hidden, s);
        b.click();
      };
      const counts = { units: 0, topics: 0, grammar: 0, dialogues: 0, questions: 0 };
      for (const items of Object.values(DRILLS)) {
        const ids = new Set();
        for (const item of items) {
          ensure(!ids.has(item.id), 'duplicate ' + item.id);
          ids.add(item.id);
          if (item.tiles) continue;
          ensure(
            item.answer &&
              item.wrong.length &&
              new Set([item.answer, ...item.wrong]).size === item.wrong.length + 1,
            item.id
          );
        }
      }
      function checkLayoutAfter(action) {
        const body = one('.l-body'),
          act = one('#act');
        const checking = !act.hidden && L.action === 'check';
        const top = act.getBoundingClientRect().top;
        if (checking) {
          const gap = top - body.getBoundingClientRect().bottom;
          ensure(gap >= 0 && gap <= 16, 'empty feedback space above Check');
        }
        const layout = () =>
          all('#q > *, .opt, .pair')
            .map((el) => {
              const { x, y, width, height } = el.getBoundingClientRect();
              return [x, y, width, height].join(',');
            })
            .join('|');
        const before = layout();
        action();
        if (one('#lesson').hidden) return;
        ensure(layout() === before, 'feedback shifted the question');
        if (checking) {
          const button = act.getBoundingClientRect(),
            feedback = one('.l-feedback').getBoundingClientRect();
          ensure(Math.abs(button.top - top) < 1, 'feedback moved the action vertically');
          ensure(
            feedback.top >= body.getBoundingClientRect().bottom && feedback.right <= button.left,
            'feedback overlaps task or action'
          );
        }
      }
      function answer(q, wrong) {
        if (q.type === 'intro') return click('#act');
        if (q.type === 'match') {
          return checkLayoutAfter(() => {
            for (const a of all('.pair.jp')) {
              a.click();
              all('.pair:not(.jp)')
                .find((b) => b.dataset.k === a.dataset.k)
                .click();
            }
          });
        }
        if (q.target) {
          for (const tile of q.target)
            all('.bank .tile:not(.ghost)')
              .find((b) => b.textContent === tile)
              .click();
        } else {
          const opts = all('.opt');
          ensure(
            opts.length >= 2 && opts.filter((b) => b.dataset.v === q.answer).length === 1,
            'ambiguous ' + q.answer
          );
          opts.find((b) => (b.dataset.v !== q.answer) === wrong).click();
        }
        checkLayoutAfter(() => click('#act'));
      }
      function complete(missFirst = false) {
        const total = L.total;
        ensure(total > 0 && L.right === 0, 'initial progress');
        let missed;
        while (!one('#lesson').hidden) {
          const q = L.queue[L.i];
          ensure(q && L.i <= total + L.intros, 'queue bounds');
          const wrong = missFirst && !missed && q.type === 'jp2ru';
          if (wrong) missed = q.w;
          const previous = L.i;
          answer(q, wrong);
          if (q.type === 'intro') {
            ensure(L.i === previous + 1, 'intro');
            continue;
          }
          counts.questions++;
          if (wrong) ensure(L.wrong === 1 && L.hearts === 4 && L.queue.at(-1).again, 'retry');
          else ensure(one('#foot').classList.contains('ok'), 'expected correct ' + q.type);
          if (!one('#lesson').hidden) click('#act');
        }
        ensure(!one('#result').hidden && L.total === total && L.right === total, 'completion');
        ensure(L.xp > 0 && Object.keys(state().days).length === 1, 'xp and streak');
        if (missFirst)
          ensure(
            missed && state().words[missed.id].m && !state().passed[L.topicId],
            'failed word or topic'
          );
        click('#rDetails');
        click('dialog[open] .icon-btn');
        click('#rHome');
        one('#streakGo')?.click();
      }
      for (const row of all('#lessons [data-lesson]')) {
        // Home rows are rebuilt after each return.
        click('[data-lesson="' + row.dataset.lesson + '"]');
        counts.units++;
        const tabs = all('#unitTabs:not([hidden]) button:not([hidden])');
        const widths = tabs.map((b) => {
          b.click();
          return b.getBoundingClientRect().width;
        });
        ensure(
          widths.every((w) => Math.abs(w - widths[0]) < 1),
          'tab width changed'
        );
        tabs[0]?.click();
        if (one('#uDialogue')) {
          click('#uDialogue');
          complete();
          counts.dialogues++;
        }
        for (const topic of all('[data-topic]')) {
          const selector = '[data-topic="' + topic.dataset.topic + '"]';
          click(selector);
          complete(counts.topics === 0);
          if (!counts.topics) {
            click(selector);
            complete();
          }
          ensure(state().passed[topic.dataset.topic], 'clean topic missing');
          counts.topics++;
        }
        if (one('[data-drill]')) {
          click('#unitTabs [aria-controls=unitGrammar]');
          for (const row of all('[data-drill]')) {
            click('[data-drill="' + row.dataset.drill + '"]');
            complete();
            counts.grammar++;
          }
        }
        click('#uBack');
      }
      ensure(counts.grammar === Object.keys(DRILLS).length, 'missing grammar');
      // A failed attempt must end on the last heart, even with retries queued.
      click('[data-lesson=l5]');
      click('#uDialogue');
      for (let hearts = 4; hearts >= 0; hearts--) {
        answer(L.queue[L.i], true);
        ensure(L.hearts === hearts && L.wrong === 5 - hearts, 'heart count');
        click('#act');
      }
      ensure(!one('#result').hidden && L.right === 0, 'failure');
      click('#rHome');
      click('#uBack');
      function checkHeader() {
        const dialog = one('dialog[open]');
        const title = dialog.querySelector('h2').getBoundingClientRect();
        const close = dialog.querySelector('header button').getBoundingClientRect();
        ensure(
          close.left >= title.right &&
            Math.abs(close.top + close.height / 2 - title.top - title.height / 2) < 1,
          'misaligned dialog'
        );
        ensure(dialog.scrollWidth === dialog.clientWidth, 'dialog overflows');
      }
      click('#mistBtn');
      checkHeader();
      click('dialog[open] .icon-btn');
      click('[data-tab=dict]');
      click('#dFilters button:last-child');
      checkHeader();
      click('.pick [data-v=done]');
      click('#dFilters button:last-child');
      const selected = one('dialog[open] [aria-pressed=true]');
      ensure(selected.dataset.v === 'done', 'filter reset');
      ensure(
        getComputedStyle(selected).backgroundColor !==
          getComputedStyle(one('dialog[open] [aria-pressed=false]')).backgroundColor,
        'filter highlight'
      );
      click('dialog[open] .icon-btn');
      click('[data-tab=profile]');
      ensure(one('#profileAwards .unlocked'), 'earned coin');
      const week = all('.xp-day');
      ensure(week.length === 7 && one('.xp-week svg'), 'seven days and XP plot');
      const weeklyXp = Object.values(state().dev).reduce((sum, d) => sum + d.t, 0);
      ensure(one('.activity-heading b').textContent === weeklyXp + ' XP', 'XP earned in these lessons');
      week[2].click();
      ensure(one('.activity-footer small').textContent === week[2].title, 'selected day XP');
      ensure(!one('#activityCalendar .day'), 'lazy calendar');
      click('.activity-toggle');
      const today = one('#activityCalendar .day:last-child');
      ensure(
        all('#activityCalendar .day').length >= 134 && today.title === week[6].title,
        'twenty weeks ending today'
      );
      today.click();
      ensure(one('.activity-footer small').textContent === today.title, 'calendar day XP');
      click('.activity-toggle');
      ensure(one('#activityCalendar').hidden, 'close calendar');
      ensure(!one('#cardSwatches button'), 'defer avatar palette');
      click('#avatar');
      ensure(all('#cardSwatches button').length === 12, 'open palette');
      click('#cardSwatches button');
      ensure(one('#avatarPalette').hidden, 'close palette');
      ensure(!one('#profileAwards .award-icon:not(.unlocked)'), 'locked medal shown');
      const center = (selector) => {
        const rect = one(selector).getBoundingClientRect();
        return rect.left + rect.width / 2;
      };
      ensure(
        Math.abs(center('#avatar') - center('#profileLogin')) < 1,
        'nickname centered under avatar'
      );
      const badge = one('#profileAwards button');
      badge.click();
      ensure(one('#medalDialog').open && one('#awardTip').hidden, 'open medal viewer');
      ensure(one('#medalSign').textContent === badge.dataset.sign, 'correct medal');
      ensure(
        one('#medalTitle').textContent === badge.getAttribute('aria-label') &&
          one('#medalDescription').textContent,
        'medal details'
      );
      const coin = one('#medalSpin .medal'),
        before = coin.style.transform;
      click('#medalSpin');
      ensure(coin.style.transform !== before, 'tap rotates medal in reduced motion mode');
      click('#medalClose');
      ensure(!one('#medalDialog').open, 'close medal viewer');
      ensure(!one('.awards').open, 'medal should not scroll to the list');
      return counts;
    });
    console.log(report);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
