// Small general helpers: DOM lookup, escaping, numbers, ids, browser storage and input cleaning.

export const $ = (s, r = document) => r.querySelector(s);
export const shorten = (t, n) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = p => `${p}-${Math.random().toString(36).slice(2, 8)}`;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const safeId = id => String(id).replace(/[^a-zA-Z0-9_-]/g, '');
export const slugify = s => String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').slice(0, 40) || 'campaign';
export const today = () => new Date().toISOString().slice(0, 10);

export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
};

export function mix(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
export const cleanId = v => (v == null || v === '' ? '' : String(v).replace(/[^\w.-]/g, '').slice(0, 64));
export const cleanColor = (v, fallback) => (/^#[0-9a-f]{3,8}$/i.test(String(v ?? '')) ? String(v) : fallback);
export const cleanNum = (v, fallback) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : fallback);
export const cleanText = v => (v == null ? '' : typeof v === 'string' ? v : String(v));
export const oneOf = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);
// Animations are on unless the visitor asked their system for reduced motion. Follows the setting if it changes while the page is open.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
export let MOTION = !reduceMotion.matches;
export function onMotionChange(fn) {
  reduceMotion.addEventListener('change', e => { MOTION = !e.matches; fn(); });
}
export const isPhone = () => matchMedia('(max-width: 860px)').matches;

// "12,7" → [12, 7]
export const hexKey = k => k.split(',').map(Number);

export const safeDecode = v => { try { return decodeURIComponent(v); } catch { return ''; } };

// Hand the browser a JSON file to save.
export function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
