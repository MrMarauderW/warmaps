// Three-way merge of campaign data, so two editors saving close together don't erase each other.
// Lists of things with an `id` merge item by item; other lists merge as sets; plain values
// that both sides changed differently are reported as conflicts (and keep "mine").
export const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const keyOf = a => (Array.isArray(a) && a.length && a.every(x => isObj(x) && x.id != null) ? 'id'
  : Array.isArray(a) && a.length && a.every(x => isObj(x) && x.slug != null) ? 'slug' : null);
const keyed = (a, k) => Array.isArray(a) && (a.length === 0 || keyOf(a) === k);

export function merge3(base, mine, theirs, path = '', conflicts = []) {
  if (eq(mine, theirs)) return mine;
  if (eq(base, mine)) return theirs;
  if (eq(base, theirs)) return mine;

  if (isObj(mine) && isObj(theirs)) {
    const b = isObj(base) ? base : {};
    const out = {};
    for (const k of new Set([...Object.keys(b), ...Object.keys(mine), ...Object.keys(theirs)])) {
      const inB = k in b, inM = k in mine, inT = k in theirs;
      const p = `${path}.${k}`;
      if (!inM && !inT) continue;
      if (!inM) {                       // I deleted it (or never had it)
        if (!inB) out[k] = theirs[k];   // they added it
        else if (!eq(b[k], theirs[k])) conflicts.push({ path: p, kind: 'iDeleted', theirs: theirs[k] }); // they edited what I deleted: deletion wins
        continue;
      }
      if (!inT) {
        if (!inB) out[k] = mine[k];
        else if (!eq(b[k], mine[k])) { conflicts.push({ path: p, kind: 'theyDeleted', mine: mine[k], base: b[k] }); out[k] = mine[k]; }
        continue;
      }
      out[k] = merge3(inB ? b[k] : undefined, mine[k], theirs[k], p, conflicts);
    }
    return out;
  }

  const K = keyOf(mine) || keyOf(theirs);
  if (K && keyed(mine, K) && keyed(theirs, K)) {
    const b = keyed(base, K) ? base : [];
    const map = a => Object.fromEntries(a.map(x => [x[K], x]));
    const merged = merge3(map(b), map(mine), map(theirs), path, conflicts);
    const order = [...new Set([...mine.map(x => x[K]), ...theirs.map(x => x[K])])];
    return order.filter(id => id in merged).map(id => merged[id]);
  }

  if (Array.isArray(mine) && Array.isArray(theirs)) {
    const set = a => new Set((Array.isArray(a) ? a : []).map(x => JSON.stringify(x)));
    const B = set(base), M = set(mine), T = set(theirs);
    const out = new Set([...M].filter(x => T.has(x) || !B.has(x)));
    for (const x of T) if (!B.has(x)) out.add(x);
    return [...out].map(x => JSON.parse(x));
  }

  conflicts.push({ path: path || '.', kind: 'both', mine, theirs });
  return mine;
}
