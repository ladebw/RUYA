/**
 * Generates the Home exploration artwork.
 *
 * Why generated rather than photographed
 * --------------------------------------
 * The card art has to be tonally consistent across all eight categories, dark
 * enough for a text panel beneath it, and safe to bundle commercially. The
 * free photographic pools could not supply that: the CC0/public-domain pool is
 * mostly snapshots (a dog in a living room for "Fortune telling", a dead bird
 * for "Clairvoyance"), Wikimedia returns clinical ophthalmology macros and CC
 * BY-SA material that carries attribution and share-alike obligations, and the
 * Unsplash and Pexels APIs reject unauthenticated requests.
 *
 * So the artwork is drawn here instead: one shared recipe — midnight gradient,
 * a warm gold light source, a seeded star field, gold line art for the motif,
 * vignette, film grain — with a distinct motif per category. That guarantees a
 * coherent set, keeps the palette on brand, holds each file to a few tens of
 * kilobytes, and carries no third-party licence at all.
 *
 * Swapping in photography later
 * -----------------------------
 * The card component reads from `features/reading/explore-images.ts`. Point an
 * entry's `src` at a real photograph and nothing else has to change.
 *
 * Run: node scripts/generate-explore-art.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import sharp from 'sharp';

const W = 1200;
const H = 750;
const OUT = path.join(process.cwd(), 'public', 'images', 'explore');

const GOLD = '#e6d3a0';
const GOLD_BRIGHT = '#f6e9c6';

/** Deterministic PRNG, so re-running the script reproduces the same artwork. */
function mulberry32(seed) {
  return function next() {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A field of stars, thinning towards the bottom where the panel sits. */
function stars(rng, count, maxY = H * 0.86) {
  let out = '';
  for (let i = 0; i < count; i++) {
    const x = rng() * W;
    // Bias upwards: a star low in the frame reads as noise next to the panel.
    const y = Math.pow(rng(), 1.5) * maxY;
    const r = 0.6 + rng() * 1.5;
    const o = 0.18 + rng() * 0.62;
    out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${GOLD_BRIGHT}" opacity="${o.toFixed(2)}"/>`;
    // A few stars get a soft halo so the field is not uniform.
    if (rng() > 0.9) {
      out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * 4).toFixed(1)}" fill="${GOLD}" opacity="0.10" filter="url(#soft)"/>`;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ motifs */

/** Crescent moon behind soft cloud banks. */
function dream(rng) {
  const cloud = (cx, cy, rx, ry, o) =>
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#dfe6f5" opacity="${o}" filter="url(#soft)"/>`;

  return `
    <g mask="url(#moonCut)">
      <circle cx="600" cy="286" r="126" fill="url(#goldFill)"/>
    </g>
    <circle cx="600" cy="286" r="126" fill="none" stroke="${GOLD}" stroke-width="1.6" opacity="0.30" mask="url(#moonCut)"/>
    <g>
      ${cloud(300, 470, 118, 40, 0.10)}
      ${cloud(430, 452, 152, 54, 0.13)}
      ${cloud(600, 468, 168, 58, 0.15)}
      ${cloud(760, 450, 146, 50, 0.12)}
      ${cloud(900, 472, 112, 38, 0.09)}
      ${cloud(360, 540, 150, 42, 0.07)}
      ${cloud(650, 552, 176, 48, 0.08)}
      ${cloud(880, 538, 130, 40, 0.06)}
    </g>
    <g fill="none" stroke="${GOLD}" stroke-width="1.4" opacity="0.22" stroke-linecap="round">
      <path d="M 190 508 C 300 492, 420 512, 520 500"/>
      <path d="M 700 520 C 800 506, 900 524, 1010 508"/>
    </g>
    ${stars(rng, 120, H * 0.72)}
  `;
}

/** An open eye: the classic seeing-intuitively mark, drawn calm rather than occult. */
function clairvoyance(rng) {
  let iris = '';
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    const r0 = 44;
    const r1 = 80;
    iris += `<line x1="${(600 + Math.cos(a) * r0).toFixed(1)}" y1="${(350 + Math.sin(a) * r0).toFixed(1)}" x2="${(600 + Math.cos(a) * r1).toFixed(1)}" y2="${(350 + Math.sin(a) * r1).toFixed(1)}" stroke="${GOLD}" stroke-width="1.5" opacity="${(0.16 + (i % 3) * 0.09).toFixed(2)}"/>`;
  }

  // Short lashes along the upper lid. Kept sparse and low-contrast: a dense
  // fan reads as a cartoon sun rather than a calm, seeing eye.
  let lashes = '';
  for (let i = 1; i <= 11; i++) {
    const t = i / 12;
    const x = 306 + t * 588;
    const y = 350 - Math.sin(t * Math.PI) * 128;
    const len = 10 + Math.sin(t * Math.PI) * 14;
    const a = -Math.PI / 2 - (t - 0.5) * 2.2;
    lashes += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x + Math.cos(a) * len).toFixed(1)}" y2="${(y + Math.sin(a) * len).toFixed(1)}" stroke="${GOLD}" stroke-width="1.7" opacity="0.3" stroke-linecap="round"/>`;
  }

  return `
    <path d="M 300 350 C 420 218, 780 218, 900 350 C 780 482, 420 482, 300 350 Z"
          fill="url(#eyeFill)" stroke="${GOLD}" stroke-width="3" opacity="0.95"/>
    <path d="M 300 350 C 420 218, 780 218, 900 350"
          fill="none" stroke="${GOLD_BRIGHT}" stroke-width="1.4" opacity="0.45"/>
    ${lashes}
    <circle cx="600" cy="350" r="104" fill="none" stroke="${GOLD}" stroke-width="1.2" opacity="0.20"/>
    <circle cx="600" cy="350" r="82" fill="url(#irisFill)" stroke="${GOLD}" stroke-width="2" opacity="0.9"/>
    ${iris}
    <circle cx="600" cy="350" r="32" fill="#05060c"/>
    <circle cx="600" cy="350" r="32" fill="none" stroke="${GOLD}" stroke-width="1.4" opacity="0.5"/>
    <ellipse cx="576" cy="322" rx="16" ry="11" fill="#ffffff" opacity="0.42"/>
    <ellipse cx="626" cy="380" rx="9" ry="6" fill="#ffffff" opacity="0.18"/>
    ${stars(rng, 70, H * 0.6)}
  `;
}

/** Crystal ball on a stand, with a candle beside it. */
function fortune(rng) {
  return `
    <ellipse cx="560" cy="486" rx="96" ry="20" fill="#0a0d16" stroke="${GOLD}" stroke-width="2.4" opacity="0.85"/>
    <path d="M 700 356 C 700 268, 660 214, 560 214 C 460 214, 420 268, 420 356 C 420 434, 480 482, 560 482 C 640 482, 700 434, 700 356 Z"
          fill="url(#ballFill)" stroke="${GOLD}" stroke-width="2.6" opacity="0.95"/>
    <ellipse cx="560" cy="386" rx="104" ry="70" fill="${GOLD}" opacity="0.16" filter="url(#soft)"/>
    <path d="M 470 268 C 496 232, 540 214, 578 214" fill="none" stroke="#ffffff" stroke-width="7" opacity="0.30" stroke-linecap="round" filter="url(#soft)"/>
    <ellipse cx="500" cy="268" rx="26" ry="17" fill="#ffffff" opacity="0.34" transform="rotate(-32 500 268)"/>
    <path d="M 452 404 C 500 440, 620 440, 668 404" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="1.6" opacity="0.30"/>
    <circle cx="560" cy="356" r="96" fill="none" stroke="${GOLD}" stroke-width="1" opacity="0.22"/>

    <g>
      <ellipse cx="846" cy="352" rx="40" ry="52" fill="${GOLD}" opacity="0.20" filter="url(#soft)"/>
      <rect x="824" y="392" width="44" height="104" rx="10" fill="#12162a" stroke="${GOLD}" stroke-width="2.2" opacity="0.9"/>
      <path d="M 832 392 C 832 378, 840 372, 840 372" fill="none" stroke="${GOLD}" stroke-width="2" opacity="0.5"/>
      <line x1="846" y1="392" x2="846" y2="360" stroke="${GOLD_BRIGHT}" stroke-width="2.4" opacity="0.8"/>
      <path d="M 846 300 C 866 330, 872 344, 872 358 C 872 376, 860 388, 846 388 C 832 388, 820 376, 820 358 C 820 344, 826 330, 846 300 Z"
            fill="url(#flameFill)" opacity="0.95"/>
      <path d="M 846 330 C 856 346, 858 354, 858 362 C 858 372, 852 378, 846 378 C 840 378, 834 372, 834 362 C 834 354, 836 346, 846 330 Z"
            fill="#fff6dd" opacity="0.7"/>
    </g>
    ${stars(rng, 80, H * 0.62)}
  `;
}

/** A zodiac wheel with tick marks and a few celestial accents. */
function astrology(rng) {
  let spokes = '';
  let ticks = '';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    spokes += `<line x1="${(600 + c * 150).toFixed(1)}" y1="${(350 + s * 150).toFixed(1)}" x2="${(600 + c * 212).toFixed(1)}" y2="${(350 + s * 212).toFixed(1)}" stroke="${GOLD}" stroke-width="1.8" opacity="0.62"/>`;
    ticks += `<circle cx="${(600 + c * 181).toFixed(1)}" cy="${(350 + s * 181).toFixed(1)}" r="5" fill="none" stroke="${GOLD}" stroke-width="1.6" opacity="0.6"/>`;
  }

  let glints = '';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const x = 600 + Math.cos(a) * 268;
    const y = 350 + Math.sin(a) * 268;
    glints += `<path d="M ${x} ${y - 13} L ${x + 3.4} ${y - 3.4} L ${x + 13} ${y} L ${x + 3.4} ${y + 3.4} L ${x} ${y + 13} L ${x - 3.4} ${y + 3.4} L ${x - 13} ${y} L ${x - 3.4} ${y - 3.4} Z" fill="${GOLD_BRIGHT}" opacity="${(0.35 + (i % 3) * 0.18).toFixed(2)}"/>`;
  }

  return `
    <circle cx="600" cy="350" r="212" fill="none" stroke="${GOLD}" stroke-width="2.6" opacity="0.9"/>
    <circle cx="600" cy="350" r="196" fill="none" stroke="${GOLD}" stroke-width="1" opacity="0.34"/>
    <circle cx="600" cy="350" r="150" fill="url(#wheelFill)" stroke="${GOLD}" stroke-width="2" opacity="0.8"/>
    <circle cx="600" cy="350" r="96" fill="none" stroke="${GOLD}" stroke-width="1.2" opacity="0.34"/>
    <circle cx="600" cy="350" r="46" fill="none" stroke="${GOLD}" stroke-width="2" opacity="0.72"/>
    ${spokes}
    ${ticks}
    <path d="M 600 322 A 28 28 0 1 0 600 378 A 22 22 0 1 1 600 322 Z" fill="${GOLD_BRIGHT}" opacity="0.82"/>
    <circle cx="664" cy="300" r="9" fill="${GOLD}" opacity="0.72"/>
    <circle cx="676" cy="300" r="17" fill="none" stroke="${GOLD}" stroke-width="1.2" opacity="0.36"/>
    ${glints}
    ${stars(rng, 60, H * 0.5)}
  `;
}

/** Floating numerals, largest and brightest in the middle. */
function numerology(rng) {
  const layout = [
    { n: '3', x: 176, y: 236, s: 104, o: 0.30 },
    { n: '8', x: 316, y: 566, s: 128, o: 0.34 },
    { n: '1', x: 300, y: 168, s: 132, o: 0.44 },
    { n: '6', x: 448, y: 396, s: 196, o: 0.72 },
    { n: '7', x: 620, y: 214, s: 168, o: 0.62 },
    { n: '2', x: 624, y: 566, s: 150, o: 0.5 },
    { n: '9', x: 806, y: 400, s: 186, o: 0.66 },
    { n: '4', x: 880, y: 168, s: 118, o: 0.38 },
    { n: '5', x: 1004, y: 552, s: 136, o: 0.42 },
  ];

  let out = '';
  for (const item of layout) {
    out += `<text x="${item.x}" y="${item.y}" font-family="Georgia, 'Times New Roman', serif" font-size="${item.s}" fill="url(#goldFill)" opacity="${item.o}">${item.n}</text>`;
  }

  return `
    <circle cx="600" cy="368" r="292" fill="none" stroke="${GOLD}" stroke-width="1.1" opacity="0.16"/>
    <circle cx="600" cy="368" r="236" fill="${GOLD}" opacity="0.07" filter="url(#soft)"/>
    <text x="470" y="640" font-family="Georgia, 'Times New Roman', serif" font-size="330" fill="${GOLD}" opacity="0.055">7</text>
    ${out}
    <path d="M 300 452 C 460 500, 760 500, 916 430" fill="none" stroke="${GOLD}" stroke-width="1.2" opacity="0.2"/>
    ${stars(rng, 55, H * 0.55)}
  `;
}

/** A single white feather, barbs tapering towards both ends. */
function synchronicity(rng) {
  const A = { x: 352, y: 574 };
  const B = { x: 892, y: 206 };
  const C = { x: 656, y: 430 };

  const at = (t) => ({
    x: (1 - t) ** 2 * A.x + 2 * (1 - t) * t * C.x + t ** 2 * B.x,
    y: (1 - t) ** 2 * A.y + 2 * (1 - t) * t * C.y + t ** 2 * B.y,
  });
  const tangent = (t) => {
    const dx = 2 * (1 - t) * (C.x - A.x) + 2 * t * (B.x - C.x);
    const dy = 2 * (1 - t) * (C.y - A.y) + 2 * t * (B.y - C.y);
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  };

  let barbs = '';
  const steps = 54;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = at(t);
    const tg = tangent(t);
    const nx = -tg.y;
    const ny = tg.x;
    // Widest around a third of the way up, vanishing at both ends.
    const len = 152 * Math.sin(Math.PI * Math.pow(t, 0.78));

    for (const side of [-1, 1]) {
      const dx = nx * side + tg.x * 0.62;
      const dy = ny * side + tg.y * 0.62;
      const d = Math.hypot(dx, dy) || 1;
      const ex = p.x + (dx / d) * len;
      const ey = p.y + (dy / d) * len;
      const o = 0.20 + 0.34 * Math.sin(Math.PI * t);
      barbs += `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${GOLD_BRIGHT}" stroke-width="1.5" opacity="${o.toFixed(2)}" stroke-linecap="round"/>`;
    }
  }

  return `
    <ellipse cx="620" cy="392" rx="250" ry="170" fill="${GOLD}" opacity="0.13" filter="url(#soft)"/>
    ${barbs}
    <path d="M ${A.x} ${A.y} Q ${C.x} ${C.y} ${B.x} ${B.y}" fill="none" stroke="${GOLD_BRIGHT}" stroke-width="3.4" opacity="0.9" stroke-linecap="round"/>
    ${stars(rng, 46, H * 0.62)}
  `;
}

/** A watchful owl — the omen reader, drawn heraldic rather than spooky. */
function omens(rng) {
  let chest = '';
  for (let row = 0; row < 4; row++) {
    const y = 424 + row * 40;
    const count = 5 - row;
    for (let i = 0; i < count; i++) {
      const x = 600 + (i - (count - 1) / 2) * 52;
      chest += `<path d="M ${x - 17} ${y} Q ${x} ${y + 20} ${x + 17} ${y}" fill="none" stroke="${GOLD}" stroke-width="1.6" opacity="0.26"/>`;
    }
  }

  let speckle = '';
  for (let i = 0; i < 10; i++) {
    const x = 506 + rng() * 188;
    const y = 400 + rng() * 170;
    speckle += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1.4 + rng() * 1.6).toFixed(1)}" fill="${GOLD}" opacity="0.18"/>`;
  }

  return `
    <ellipse cx="600" cy="300" rx="230" ry="200" fill="${GOLD}" opacity="0.10" filter="url(#soft)"/>
    <path d="M 470 206 L 500 118 L 540 190 Z" fill="#12162a" stroke="${GOLD}" stroke-width="2.2" opacity="0.9"/>
    <path d="M 730 206 L 700 118 L 660 190 Z" fill="#12162a" stroke="${GOLD}" stroke-width="2.2" opacity="0.9"/>
    <path d="M 600 612 C 452 612, 434 502, 452 396 C 462 314, 500 232, 600 232 C 700 232, 738 314, 748 396 C 766 502, 748 612, 600 612 Z"
          fill="url(#bodyFill)" stroke="${GOLD}" stroke-width="2.6" opacity="0.95"/>
    <circle cx="540" cy="322" r="80" fill="none" stroke="${GOLD}" stroke-width="1.6" opacity="0.4"/>
    <circle cx="660" cy="322" r="80" fill="none" stroke="${GOLD}" stroke-width="1.6" opacity="0.4"/>
    <circle cx="540" cy="322" r="50" fill="#070912" stroke="${GOLD}" stroke-width="2.4" opacity="0.95"/>
    <circle cx="660" cy="322" r="50" fill="#070912" stroke="${GOLD}" stroke-width="2.4" opacity="0.95"/>
    <circle cx="540" cy="322" r="30" fill="url(#irisFill)"/>
    <circle cx="660" cy="322" r="30" fill="url(#irisFill)"/>
    <circle cx="540" cy="322" r="12" fill="#05060c"/>
    <circle cx="660" cy="322" r="12" fill="#05060c"/>
    <circle cx="530" cy="312" r="6" fill="#ffffff" opacity="0.55"/>
    <circle cx="650" cy="312" r="6" fill="#ffffff" opacity="0.55"/>
    <path d="M 582 366 L 618 366 L 600 402 Z" fill="${GOLD}" opacity="0.78"/>
    ${chest}
    ${speckle}
    <path d="M 508 452 C 486 508, 492 560, 540 592" fill="none" stroke="${GOLD}" stroke-width="1.8" opacity="0.3"/>
    <path d="M 692 452 C 714 508, 708 560, 660 592" fill="none" stroke="${GOLD}" stroke-width="1.8" opacity="0.3"/>
    <path d="M 350 646 C 500 626, 700 626, 850 646" fill="none" stroke="${GOLD}" stroke-width="3.2" opacity="0.55" stroke-linecap="round"/>
    ${stars(rng, 60, H * 0.42)}
  `;
}

/** Three cards fanned out, the front one carrying a sun mark. */
function tarot(rng) {
  const card = (angle, cx, cy, front) => {
    const cw = 214;
    const chh = 336;
    let inner = '';
    if (front) {
      let rays = '';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        rays += `<line x1="${(Math.cos(a) * 34).toFixed(1)}" y1="${(Math.sin(a) * 34).toFixed(1)}" x2="${(Math.cos(a) * 56).toFixed(1)}" y2="${(Math.sin(a) * 56).toFixed(1)}" stroke="${GOLD}" stroke-width="2.2" opacity="0.7"/>`;
      }
      inner = `
        <g transform="translate(0,-26)">
          ${rays}
          <circle r="24" fill="url(#irisFill)" stroke="${GOLD}" stroke-width="1.8"/>
          <circle r="10" fill="#05060c"/>
        </g>
        <path d="M -46 72 Q 0 96 46 72" fill="none" stroke="${GOLD}" stroke-width="1.8" opacity="0.5"/>
        <circle cx="-34" cy="104" r="4" fill="${GOLD}" opacity="0.5"/>
        <circle cx="0" cy="112" r="5" fill="${GOLD}" opacity="0.6"/>
        <circle cx="34" cy="104" r="4" fill="${GOLD}" opacity="0.5"/>`;
    } else {
      inner = `
        <circle r="30" fill="none" stroke="${GOLD}" stroke-width="1.6" opacity="0.4"/>
        <path d="M 0 -16 L 4 -4 L 16 0 L 4 4 L 0 16 L -4 4 L -16 0 L -4 -4 Z" fill="${GOLD}" opacity="0.5"/>
        <path d="M -30 52 L 30 52" stroke="${GOLD}" stroke-width="1.4" opacity="0.3"/>
        <path d="M -30 68 L 30 68" stroke="${GOLD}" stroke-width="1.4" opacity="0.3"/>
        <circle cx="-17" cy="92" r="2.6" fill="${GOLD}" opacity="0.45"/>
        <circle cx="0" cy="98" r="3.4" fill="${GOLD}" opacity="0.55"/>
        <circle cx="17" cy="92" r="2.6" fill="${GOLD}" opacity="0.45"/>`;
    }

    return `
      <g transform="translate(${cx},${cy}) rotate(${angle})">
        <rect x="${-cw / 2}" y="${-chh / 2}" width="${cw}" height="${chh}" rx="18"
              fill="#0d1020" stroke="${GOLD}" stroke-width="2.6" opacity="0.97"/>
        <rect x="${-cw / 2 + 14}" y="${-chh / 2 + 14}" width="${cw - 28}" height="${chh - 28}" rx="10"
              fill="none" stroke="${GOLD}" stroke-width="1.2" opacity="0.45"/>
        <g opacity="0.95">${inner}</g>
      </g>`;
  };

  return `
    <ellipse cx="600" cy="386" rx="330" ry="220" fill="${GOLD}" opacity="0.12" filter="url(#soft)"/>
    ${card(-15, 472, 372, false)}
    ${card(15, 728, 372, false)}
    ${card(0, 600, 356, true)}
    ${stars(rng, 70, H * 0.4)}
  `;
}

/* ------------------------------------------------------------------ recipes */

const RECIPES = [
  { slug: 'dream', seed: 101, tint: '#3b4a8f', glow: [0.5, 0.34, 430, 320], motif: dream },
  { slug: 'clairvoyance', seed: 202, tint: '#1f5a5e', glow: [0.5, 0.46, 420, 300], motif: clairvoyance },
  { slug: 'fortune', seed: 303, tint: '#8a5a20', glow: [0.44, 0.4, 420, 310], motif: fortune },
  { slug: 'astrology', seed: 404, tint: '#2c3a7a', glow: [0.5, 0.46, 450, 330], motif: astrology },
  { slug: 'numerology', seed: 505, tint: '#7a5a24', glow: [0.56, 0.44, 440, 320], motif: numerology },
  { slug: 'synchronicity', seed: 606, tint: '#47506b', glow: [0.54, 0.44, 400, 300], motif: synchronicity },
  { slug: 'omens', seed: 707, tint: '#4a2f52', glow: [0.5, 0.42, 420, 320], motif: omens },
  { slug: 'tarot', seed: 808, tint: '#5a2f3f', glow: [0.5, 0.46, 440, 320], motif: tarot },
];

function svg({ slug, tint, glow, motif, seed }) {
  const rng = mulberry32(seed);
  const [gx, gy, grx, gry] = glow;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="base" x1="0" y1="0" x2="0.25" y2="1">
      <stop offset="0" stop-color="#0c1020"/>
      <stop offset="0.55" stop-color="#080a14"/>
      <stop offset="1" stop-color="#04050a"/>
    </linearGradient>
    <radialGradient id="warmGlow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#c9a961" stop-opacity="0.46"/>
      <stop offset="0.45" stop-color="#a8873f" stop-opacity="0.16"/>
      <stop offset="1" stop-color="#6b5423" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="tintGlow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${tint}" stop-opacity="0.52"/>
      <stop offset="1" stop-color="${tint}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bottomFade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.6" stop-color="#04050a" stop-opacity="0"/>
      <stop offset="1" stop-color="#04050a" stop-opacity="0.72"/>
    </linearGradient>
    <radialGradient id="vignette" cx="0.5" cy="0.45" r="0.78">
      <stop offset="0.5" stop-color="#000000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000000" stop-opacity="0.62"/>
    </radialGradient>
    <linearGradient id="goldFill" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#f7ecd0"/>
      <stop offset="0.5" stop-color="#e2cd9a"/>
      <stop offset="1" stop-color="#b99b5c"/>
    </linearGradient>
    <radialGradient id="irisFill" cx="0.42" cy="0.38" r="0.66">
      <stop offset="0" stop-color="#fdf3d4"/>
      <stop offset="0.45" stop-color="#dcbe7d"/>
      <stop offset="1" stop-color="#7d5f28"/>
    </radialGradient>
    <radialGradient id="eyeFill" cx="0.5" cy="0.5" r="0.6">
      <stop offset="0" stop-color="#c9a961" stop-opacity="0.12"/>
      <stop offset="1" stop-color="#c9a961" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="ballFill" cx="0.34" cy="0.28" r="0.78">
      <stop offset="0" stop-color="#28325c"/>
      <stop offset="0.5" stop-color="#141a34"/>
      <stop offset="1" stop-color="#080a14"/>
    </radialGradient>
    <radialGradient id="wheelFill" cx="0.5" cy="0.5" r="0.6">
      <stop offset="0" stop-color="#c9a961" stop-opacity="0.10"/>
      <stop offset="1" stop-color="#c9a961" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="bodyFill" cx="0.42" cy="0.3" r="0.75">
      <stop offset="0" stop-color="#1b1f38"/>
      <stop offset="1" stop-color="#0a0c18"/>
    </radialGradient>
    <linearGradient id="flameFill" x1="0.5" y1="1" x2="0.5" y2="0">
      <stop offset="0" stop-color="#e8a13c"/>
      <stop offset="0.55" stop-color="#f6d488"/>
      <stop offset="1" stop-color="#fff3d0"/>
    </linearGradient>
    <filter id="soft" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="22"/>
    </filter>
    <mask id="moonCut">
      <circle cx="600" cy="286" r="126" fill="#ffffff"/>
      <circle cx="672" cy="228" r="112" fill="#000000"/>
    </mask>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#base)"/>
  <ellipse cx="${gx * W}" cy="${gy * H}" rx="${grx}" ry="${gry}" fill="url(#warmGlow)"/>
  <ellipse cx="${W * 0.16}" cy="${H * 0.86}" rx="360" ry="250" fill="url(#tintGlow)"/>
  <ellipse cx="${W * 0.88}" cy="${H * 0.1}" rx="320" ry="230" fill="url(#tintGlow)" opacity="0.7"/>
  <g data-motif="${slug}">${motif(rng)}</g>
  <rect width="${W}" height="${H}" fill="url(#bottomFade)"/>
  <rect width="${W}" height="${H}" fill="url(#vignette)"/>
</svg>`;
}

/** Fine monochrome grain, composited because librsvg ignores feTurbulence. */
function grainBuffer(seed) {
  const rng = mulberry32(seed);
  const buf = Buffer.alloc(W * H * 2);
  for (let i = 0; i < W * H; i++) {
    buf[i * 2] = 104 + Math.floor(rng() * 72);
    buf[i * 2 + 1] = 30;
  }
  return buf;
}

await mkdir(OUT, { recursive: true });

const grain = await sharp(grainBuffer(9001), {
  raw: { width: W, height: H, channels: 2 },
}).png().toBuffer();

const report = [];

for (const recipe of RECIPES) {
  const base = await sharp(Buffer.from(svg(recipe))).png().toBuffer();
  const out = await sharp(base)
    .composite([{ input: grain, blend: 'overlay' }])
    .webp({ quality: 82, effort: 6 })
    .toBuffer();

  const dest = path.join(OUT, `${recipe.slug}.webp`);
  await writeFile(dest, out);
  report.push({ slug: recipe.slug, bytes: out.length });
  // eslint-config allows info/warn/error for scripts, not log.
  console.info(`${recipe.slug.padEnd(15)} ${(out.length / 1024).toFixed(1)} KB`);
}

const total = report.reduce((sum, r) => sum + r.bytes, 0);
console.info(`\n${report.length} files, ${(total / 1024).toFixed(1)} KB total → ${OUT}`);
