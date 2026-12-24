import { action, el } from '../ui/dom.js';
import { lang, t } from '../core/locale.js';
import { dayKey } from '../core/utils.js';
import { xpOn } from '../core/study.js';
import { progressState } from '../core/session.js';

function recentDays(end, count) {
  const format = new Intl.DateTimeFormat(lang(), { day: 'numeric', month: 'short' });
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(end);
    date.setDate(date.getDate() - count + index + 1);
    const key = dayKey(date);
    const xp = xpOn(key);
    const active = !!progressState.days[key] || xp > 0;
    const label =
      format.format(date) + ' · ' + (xp ? xp + ' XP' : active ? t('activityLesson') : '0 XP');
    return { date, xp, active, label };
  });
}

function weekChart(days, caption) {
  const chart = el('div', 'xp-week');
  const weekday = new Intl.DateTimeFormat(lang(), { weekday: 'short' });
  const peak = Math.max(...days.map((day) => day.xp));
  const points = days.map(({ xp }, i) => [i * 2 + 1, peak ? 54 - (46 * xp) / peak : 8]);
  if (peak) {
    const line = points.map(([x, y]) => x + ',' + y).join(' ');
    chart.innerHTML = `<svg viewBox="0 0 14 62" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="weekFade" x1="0" x2="0" y1="0" y2="1">
        <stop stop-color="currentColor" stop-opacity=".2"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/>
      </linearGradient></defs>
      <polygon points="1,62 ${line} 13,62" fill="url(#weekFade)"/>
      <polyline points="${line}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    </svg>`;
  } else chart.classList.add('empty');
  let selected;
  function select(button) {
    selected?.setAttribute('aria-pressed', 'false');
    selected = button;
    button.setAttribute('aria-pressed', 'true');
    caption.textContent = button.title;
  }
  for (const [i, day] of days.entries()) {
    const button = action(weekday.format(day.date), () => select(button), 'xp-day');
    button.title = day.label;
    button.setAttribute('aria-label', day.label);
    button.setAttribute('aria-pressed', 'false');
    button.classList.toggle('studied', day.active);
    button.style.setProperty('--point-y', points[i][1] + 'px');
    chart.append(button);
    if (i === days.length - 1) select(button);
  }
  return chart;
}

function calendar(end, caption) {
  const grid = el('div', 'activity');
  grid.id = 'activityCalendar';
  grid.hidden = true;
  const toggle = action(
    t('activityRange'),
    () => {
      if (!grid.childElementCount) {
        const offset = 7 * 19 + ((end.getDay() + 6) % 7);
        grid.onclick = (event) => {
          const cell = event.target.closest('.day');
          if (cell) caption.textContent = cell.title;
        };
        for (const { xp, active, label } of recentDays(end, offset + 1)) {
          const cell = el('button', 'day');
          cell.type = 'button';
          cell.title = label;
          cell.setAttribute('aria-label', label);
          cell.dataset.level = xp >= 100 ? 4 : xp >= 50 ? 3 : xp ? 2 : active ? 1 : 0;
          grid.append(cell);
        }
      }
      if (!grid.hidden)
        caption.textContent = caption
          .closest('.history')
          .querySelector('.xp-day[aria-pressed=true]').title;
      grid.hidden = !grid.hidden;
      toggle.setAttribute('aria-expanded', String(!grid.hidden));
    },
    'activity-toggle'
  );
  toggle.setAttribute('aria-controls', grid.id);
  toggle.setAttribute('aria-expanded', 'false');
  return { toggle, grid };
}

export function activityPanel() {
  const panel = el('section', 'panel history');
  const end = new Date();
  const days = recentDays(end, 7);
  const total = days.reduce((sum, day) => sum + day.xp, 0);
  const heading = el('div', 'activity-heading');
  heading.append(el('strong', '', t('activityWeek')), el('b', '', total + ' XP'));
  const caption = el('small');
  caption.setAttribute('aria-live', 'polite');
  const { toggle, grid } = calendar(end, caption);
  const footer = el('div', 'activity-footer');
  footer.append(caption, toggle);
  panel.append(heading, weekChart(days, caption), footer, grid);
  return panel;
}
