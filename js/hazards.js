// Area graphics for hazard pins: drawn as vector art (no image files), animated gently.
export const HAZARDS = {
  warp:      { label: 'Warp storm',      tip: 'a raging tear into the warp' },
  ion:       { label: 'Ion storm',       tip: 'crackling energy that scrambles ships' },
  asteroids: { label: 'Asteroid field',  tip: 'drifting rock, slow and dangerous to cross' },
  rift:      { label: 'Gravity rift',    tip: 'a dark well that drags ships in' },
};
export const DEFAULT_RADIUS = { sector: 130, system: 90 };

// Older pins without a hazard type: guess from the label.
export function hazardType(p) {
  if (HAZARDS[p.hazard]) return p.hazard;
  const l = String(p.label || '').toLowerCase();
  if (l.includes('ion')) return 'ion';
  if (l.includes('asteroid') || l.includes('rock')) return 'asteroids';
  if (l.includes('rift') || l.includes('hole') || l.includes('grav')) return 'rift';
  return 'warp';
}

export function hazardDefs() {
  return `
    <filter id="hz-cloud" x="-30%" y="-30%" width="160%" height="160%">
      <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="3" seed="7" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="38" xChannelSelector="R" yChannelSelector="G"/>
      <feGaussianBlur stdDeviation="3"/>
    </filter>
    <radialGradient id="hz-warp-g"><stop offset="0" stop-color="#ff5ad8" stop-opacity=".75"/><stop offset=".45" stop-color="#8a2be2" stop-opacity=".45"/><stop offset="1" stop-color="#3a0d6b" stop-opacity="0"/></radialGradient>
    <radialGradient id="hz-ion-g"><stop offset="0" stop-color="#9fe8ff" stop-opacity=".55"/><stop offset=".5" stop-color="#2f7bff" stop-opacity=".32"/><stop offset="1" stop-color="#0b2a6b" stop-opacity="0"/></radialGradient>
    <radialGradient id="hz-dust-g"><stop offset="0" stop-color="#b39a7a" stop-opacity=".28"/><stop offset="1" stop-color="#5a4a3a" stop-opacity="0"/></radialGradient>
    <radialGradient id="hz-rift-g"><stop offset="0" stop-color="#000" stop-opacity="1"/><stop offset=".28" stop-color="#05000f" stop-opacity="1"/><stop offset=".36" stop-color="#ffb35a" stop-opacity=".9"/><stop offset=".5" stop-color="#ff5a2a" stop-opacity=".35"/><stop offset="1" stop-color="#2a0a00" stop-opacity="0"/></radialGradient>`;
}

function rand(seedStr) {
  let h = 2166136261;
  for (const c of String(seedStr)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}

function spiralArm(R, a0) {
  const pts = [];
  for (let t = 0.08; t <= 1.0001; t += 0.06) {
    const a = a0 + t * 3.4, r = R * t;
    pts.push(`${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`);
  }
  return `M ${pts.join(' L ')}`;
}

function bolt(r, R) {
  let a = r() * Math.PI * 2, d = R * 0.15, x = Math.cos(a) * d, y = Math.sin(a) * d;
  const pts = [`${x.toFixed(1)} ${y.toFixed(1)}`];
  for (let i = 0; i < 5; i++) {
    a += (r() - 0.5) * 1.2; d += R * 0.15;
    x = Math.cos(a) * d; y = Math.sin(a) * d;
    pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return `M ${pts.join(' L ')}`;
}

/** The area graphic for a hazard pin. R = radius in map units. */
export function hazardSVG(p, R, motion = true) {
  const type = hazardType(p), r = rand(p.id);
  const spin = (dur, rev) => motion ? `<animateTransform attributeName="transform" type="rotate" from="0" to="${rev ? -360 : 360}" dur="${dur}s" repeatCount="indefinite"/>` : '';
  const flick = delay => motion ? `<animate attributeName="opacity" values="0;.9;0;.7;0;0" keyTimes="0;.02;.06;.09;.12;1" dur="4s" begin="${delay}s" repeatCount="indefinite"/>` : '';
  const at = `transform="translate(${p.x} ${p.y})"`;
  let inner = '';
  if (type === 'warp') {
    inner = `<circle r="${R}" fill="url(#hz-warp-g)" filter="url(#hz-cloud)"/>
      <g>${spin(60)}${[0, 2.1, 4.2].map(a => `<path d="${spiralArm(R * 0.95, a)}" fill="none" stroke="#ff8ae6" stroke-opacity=".55" stroke-width="${(R * 0.045).toFixed(1)}" stroke-linecap="round"/>`).join('')}</g>
      <g>${spin(90, true)}${[1, 3.1, 5.2].map(a => `<path d="${spiralArm(R * 0.7, a)}" fill="none" stroke="#c58bff" stroke-opacity=".45" stroke-width="${(R * 0.03).toFixed(1)}" stroke-linecap="round"/>`).join('')}</g>
      <circle r="${(R * 0.22).toFixed(1)}" fill="#ffd6f7" fill-opacity=".35">${motion ? `<animate attributeName="r" values="${(R * 0.2).toFixed(1)};${(R * 0.3).toFixed(1)};${(R * 0.2).toFixed(1)}" dur="5s" repeatCount="indefinite"/>` : ''}</circle>`;
  } else if (type === 'ion') {
    inner = `<circle r="${R}" fill="url(#hz-ion-g)" filter="url(#hz-cloud)"/>
      ${[0, 1.1, 2.3, 3.2].map(dl => `<path d="${bolt(r, R)}" opacity="${motion ? 0 : 0.5}" fill="none" stroke="#d9f6ff" stroke-width="${(R * 0.025).toFixed(1)}" stroke-linejoin="round" stroke-linecap="round">${flick(dl)}</path>`).join('')}`;
  } else if (type === 'asteroids') {
    let rocks = '';
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R * 0.95, s = R * (0.03 + r() * 0.06);
      const cx = Math.cos(a) * d, cy = Math.sin(a) * d;
      const poly = Array.from({ length: 7 }, (_, k) => {
        const aa = (k / 7) * Math.PI * 2, rr = s * (0.6 + r() * 0.5);
        return `${(cx + Math.cos(aa) * rr).toFixed(1)},${(cy + Math.sin(aa) * rr).toFixed(1)}`;
      }).join(' ');
      rocks += `<polygon points="${poly}" fill="${['#7d6b58', '#8f7d68', '#5f5245'][i % 3]}" stroke="#2a221a" stroke-width="1"/>`;
    }
    inner = `<circle r="${R}" fill="url(#hz-dust-g)"/><g>${spin(240)}${rocks}</g>`;
  } else {
    inner = `<circle r="${R}" fill="url(#hz-rift-g)"/>
      <g>${spin(25)}<circle r="${(R * 0.42).toFixed(1)}" fill="none" stroke="#ffcf8a" stroke-opacity=".6" stroke-width="${(R * 0.03).toFixed(1)}" stroke-dasharray="${(R * 0.18).toFixed(1)} ${(R * 0.12).toFixed(1)}"/></g>
      <g>${spin(60, true)}<circle r="${(R * 0.62).toFixed(1)}" fill="none" stroke="#ff8a4a" stroke-opacity=".3" stroke-width="${(R * 0.02).toFixed(1)}" stroke-dasharray="${(R * 0.3).toFixed(1)} ${(R * 0.2).toFixed(1)}"/></g>`;
  }
  return `<g class="hazard hz-${type}" ${at} aria-hidden="true">${inner}</g>`;
}
