const shuffle = (a) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const dayKey = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5); // local day number
const SMALL = 'ゃゅょャュョぁぃぅぇぉァィゥェォー';
const graphemes = (s) => {
  const o = [];
  for (const ch of s.replace(/\s/g, '')) {
    if (SMALL.includes(ch) && o.length) o[o.length - 1] += ch;
    else o.push(ch);
  }
  return o;
};

export { clamp, today, dayKey, shuffle, graphemes };
