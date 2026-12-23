import { clamp } from './utils.js';

const fresh = (epoch = 0) => ({ v: 2, epoch, words: {}, dev: {}, days: {}, passed: {} });
function sanitize(o) {
  if (!o || typeof o !== 'object') return null;
  const s = fresh(+o.epoch || 0),
    obj = (x) => (x && typeof x === 'object' ? x : {});
  for (const [k, r] of Object.entries(obj(o.words)))
    if (r && typeof r === 'object') {
      s.words[k] = { b: clamp(Math.round(+r.b || 0), 0, 7), due: Math.round(+r.due || 0), t: +r.t || 0 };
      if (r.m) s.words[k].m = 1;
    }
  for (const [k, r] of Object.entries(obj(o.dev)))
    if (r && typeof r === 'object') {
      const d = {};
      for (const [dk, x] of Object.entries(obj(r.d))) if (+x > 0) d[dk] = +x;
      s.dev[k] = { t: Math.max(0, +r.t || 0), d };
    }
  for (const k of Object.keys(obj(o.days))) if (/^\d{4}-\d\d-\d\d$/.test(k)) s.days[k] = 1;
  for (const [k, v] of Object.entries(obj(o.passed))) if (typeof v === 'string') s.passed[k] = v;
  return s;
}
const canon = (o) =>
  JSON.stringify(o, (k, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.keys(v)
          .sort()
          .reduce((a, x) => ((a[x] = v[x]), a), {})
      : v
  );
// Two copies of the progress (this device and the cloud) merge field by field: the newer answer per word wins, XP adds up per device.
function merge(a, b) {
  if (a.epoch !== b.epoch) return sanitize(a.epoch > b.epoch ? a : b); // a reset on any device wins wholesale
  const o = fresh(a.epoch);
  for (const k of new Set([...Object.keys(a.words), ...Object.keys(b.words)])) {
    const x = a.words[k],
      y = b.words[k];
    o.words[k] = { ...(!y || (x && x.t >= y.t) ? x : y) };
  }
  for (const k of new Set([...Object.keys(a.dev), ...Object.keys(b.dev)])) {
    const x = a.dev[k],
      y = b.dev[k],
      w = !y || (x && x.t >= y.t) ? x : y,
      d = { ...w.d };
    if (x && y && x.t === y.t)
      for (const [dk, v] of Object.entries(y.d)) d[dk] = Math.max(d[dk] || 0, v);
    o.dev[k] = { t: w.t, d };
  }
  Object.assign(o.days, a.days, b.days);
  for (const k of new Set([...Object.keys(a.passed), ...Object.keys(b.passed)]))
    o.passed[k] = [a.passed[k], b.passed[k]].filter(Boolean).sort()[0];
  return o;
}

function creditXp(progress, writer, xp, date) {
  if (!xp) return;
  const current = progress.dev[writer] || { t: 0, d: {} };
  const days = { ...current.d, [date]: (current.d[date] || 0) + xp };
  Object.keys(days)
    .sort()
    .slice(0, -60)
    .forEach((key) => delete days[key]);
  progress.dev[writer] = { t: current.t + xp, d: days };
}

export { fresh, sanitize, merge, canon, creditXp };
