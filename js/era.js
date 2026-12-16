// Imperial dates for the timeline, written the way the 41st millennium does it: year fraction, year, millennium.
// "523.021.M42" is the 523rd thousandth of year 21 of the 42nd millennium. Stored as that string.
import { cleanText } from './util.js';

// "523.021.M42", "523 021 M42", "0.523.021.M42" (a leading check number is ignored) or "021.M42" → { f, y, m }, else null.
export function parseEra(v) {
  const s = cleanText(v).trim().toUpperCase().replace(/\s+/g, '.');
  let m = s.match(/^(?:\d\.)?(\d{1,3})\.(\d{1,3})\.?M(\d{1,2})$/);
  if (m) return +m[3] ? { f: +m[1], y: +m[2], m: +m[3] } : null;
  m = s.match(/^(\d{1,3})\.?M(\d{1,2})$/);
  return m && +m[2] ? { f: 0, y: +m[1], m: +m[2] } : null;
}

const pad = n => String(n).padStart(3, '0');
export const formatEra = e => (e ? `${pad(e.f)}.${pad(e.y)}.M${e.m}` : '');

// A stored date in its tidy form, or '' when it can't be read.
export const cleanEra = v => formatEra(parseEra(v));

// One number per date, so dates sort in order. null when there is no date.
export function eraKey(v) {
  const e = parseEra(v);
  return e ? e.m * 1e6 + e.y * 1e3 + e.f : null;
}

// The calendar stops at the end of the 99th millennium (999.999.M99).
const fromKey = k => { k = Math.min(Math.max(0, Math.round(k)), 99999999); return { m: Math.floor(k / 1e6), y: Math.floor(k / 1e3) % 1000, f: k % 1000 }; };

// The latest date already on the timeline (battles, pins, the end), or null.
export function latestEraKey(d) {
  const keys = [...d.battles.map(b => b.era), ...d.pins.map(p => p.era), d.meta?.ended?.era, d.meta?.start?.era].map(eraKey).filter(k => k != null);
  return keys.length ? Math.max(...keys) : null;
}

// A fresh date a little after everything already dated: a few days to a few months later.
// The very first date of a campaign lands somewhere early in the 42nd millennium.
export function nextEra(d) {
  const last = latestEraKey(d);
  const r = n => Math.floor(Math.random() * n);
  if (last == null) return formatEra({ m: 42, y: 1 + r(120), f: r(1000) });
  return formatEra(fromKey(last + 8 + r(240)));
}

// Dates for battles that have none, in the order given (the timeline's order): each a little after
// whatever came before it. A campaign with no dates at all starts early in the 42nd millennium.
export function fillEras(entries) {
  const r = n => Math.floor(Math.random() * n);
  const keys = entries.map(e => eraKey((e.b || e.p).era));
  for (let i = 0; i < entries.length; i++) {
    if (keys[i] != null || !entries[i].b) continue;
    // A run of undated battles, between the dated entry before it (if any) and the one after it (if any).
    let j = i;
    while (j < entries.length && keys[j] == null) j++;
    const run = entries.slice(i, j).filter(e => e.b), prev = i ? keys[i - 1] : null, next = j < entries.length ? keys[j] : null;
    let at;
    if (prev != null && next != null) {
      // Spread evenly between the two, so the order never changes.
      const gap = (next - prev) / (run.length + 1);
      at = n => Math.round(prev + gap * (n + 1));
    } else if (next != null) {
      // Before the first date: count back from it, a few days to a few weeks apart.
      const step = 8 + r(40);
      at = n => Math.max(0, next - step * (run.length - n));
    } else {
      const base = prev ?? 42e6 + (1 + r(120)) * 1e3 + r(1000), step = 8 + r(240);
      at = n => base + (prev == null ? 0 : step) + step * n;
    }
    run.forEach((e, n) => { e.b.era = formatEra(fromKey(at(n))); });
    for (let k = i; k < j; k++) keys[k] = eraKey((entries[k].b || entries[k].p).era);
    i = j;
  }
}
