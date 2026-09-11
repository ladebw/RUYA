/**
 * Generates RUYA's PWA icons.
 *
 * The brand's visible logo is always the full word "RUYA"; the compact "R"
 * monogram exists only where a square mark is required — favicon, app icon and
 * the installed-PWA splash.
 *
 * Written with no image dependencies: geometry is rasterised with an analytic
 * coverage estimate and encoded as PNG by hand (IHDR/IDAT/IEND + CRC32).
 *
 * Run with: node scripts/generate-icons.mjs
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, '..', 'public', 'icons');

const BACKGROUND = [0x17, 0x16, 0x0f]; // near-black, warm
const FOREGROUND = [0xc9, 0xa9, 0x61]; // muted gold
const BORDER = [0xc9, 0xa9, 0x61];

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/** Signed distance from a point to a line segment. */
function distanceToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const apx = px - ax;
  const apy = py - ay;
  const lengthSquared = abx * abx + aby * aby;
  const t = lengthSquared === 0 ? 0 : clamp((apx * abx + apy * aby) / lengthSquared, 0, 1);
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  return Math.hypot(px - cx, py - cy);
}

/** Signed distance to a rounded rectangle (negative inside). */
function roundedRectDistance(px, py, cx, cy, halfWidth, halfHeight, radius) {
  const dx = Math.abs(px - cx) - (halfWidth - radius);
  const dy = Math.abs(py - cy) - (halfHeight - radius);
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  return outside + Math.min(Math.max(dx, dy), 0) - radius;
}

/**
 * The monogram, expressed as stroked segments in a 32×32 design space.
 * Matches app/icon.svg so the raster and vector marks are identical.
 */
function monogramSegments() {
  const segments = [
    // Vertical stem
    [11, 23.2, 11, 9.4],
    // Top arm into the bowl
    [11, 9.4, 16.2, 9.4],
    // Bottom of the bowl back to the stem
    [16.2, 16.8, 11, 16.8],
    // Diagonal leg
    [15.4, 16.8, 20.8, 23.2],
  ];

  // Right half-circle bowl: centre (16.2, 13.1), radius 3.7, from -90° to +90°.
  const cx = 16.2;
  const cy = 13.1;
  const radius = 3.7;
  const steps = 24;
  for (let index = 0; index < steps; index += 1) {
    const a0 = -Math.PI / 2 + (Math.PI * index) / steps;
    const a1 = -Math.PI / 2 + (Math.PI * (index + 1)) / steps;
    segments.push([
      cx + radius * Math.cos(a0),
      cy + radius * Math.sin(a0),
      cx + radius * Math.cos(a1),
      cy + radius * Math.sin(a1),
    ]);
  }

  return segments;
}

// ---------------------------------------------------------------------------
// Rasteriser
// ---------------------------------------------------------------------------

/**
 * @param {number} size        Output edge length in pixels.
 * @param {number} padding     Padding around the tile, as a fraction of size.
 * @param {boolean} maskable   Full-bleed background for Android adaptive icons.
 * @param {boolean} drawBorder Draw the hairline gold frame.
 */
function renderIcon(size, { padding = 0, maskable = false, drawBorder = true } = {}) {
  const pixels = Buffer.alloc(size * size * 4);

  const outerInset = size * padding;
  const tileHalf = (size - outerInset * 2) / 2;
  const tileCenter = size / 2;
  const cornerRadius = maskable ? tileHalf : tileHalf * 0.235;

  // Map the 32-unit design space onto the tile.
  const monogramScale = (size - outerInset * 2) / 32;
  const strokeHalfWidth = (2.4 / 2) * monogramScale;
  const segments = monogramSegments().map((segment) =>
    segment.map((value) => outerInset + value * monogramScale),
  );

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;

      const tileDistance = roundedRectDistance(
        px,
        py,
        tileCenter,
        tileCenter,
        tileHalf,
        tileHalf,
        cornerRadius,
      );

      // Analytic coverage: 1 inside, 0 outside, feathered across one pixel.
      const tileAlpha = clamp(0.5 - tileDistance, 0, 1);
      if (tileAlpha <= 0) continue;

      let colour = BACKGROUND;

      // Hairline frame, inset from the tile edge.
      if (drawBorder && !maskable) {
        const frameHalf = tileHalf - strokeHalfWidth * 0.9;
        const frameDistance = Math.abs(
          roundedRectDistance(px, py, tileCenter, tileCenter, frameHalf, frameHalf, cornerRadius * 0.92),
        );
        const frameAlpha = clamp(strokeHalfWidth * 0.45 + 0.5 - frameDistance, 0, 1) * 0.35;
        if (frameAlpha > 0) {
          colour = mix(colour, BORDER, frameAlpha);
        }
      }

      // Monogram.
      let minDistance = Number.POSITIVE_INFINITY;
      for (const [ax, ay, bx, by] of segments) {
        const distance = distanceToSegment(px, py, ax, ay, bx, by);
        if (distance < minDistance) minDistance = distance;
      }

      const glyphAlpha = clamp(strokeHalfWidth + 0.5 - minDistance, 0, 1);
      if (glyphAlpha > 0) {
        colour = mix(colour, FOREGROUND, glyphAlpha);
      }

      const offset = (y * size + x) * 4;
      pixels[offset] = colour[0];
      pixels[offset + 1] = colour[1];
      pixels[offset + 2] = colour[2];
      pixels[offset + 3] = Math.round(tileAlpha * 255);
    }
  }

  return pixels;
}

function mix(base, overlay, amount) {
  return [
    Math.round(base[0] + (overlay[0] - base[0]) * amount),
    Math.round(base[1] + (overlay[1] - base[1]) * amount),
    Math.round(base[2] + (overlay[2] - base[2]) * amount),
  ];
}

// ---------------------------------------------------------------------------
// Minimal PNG encoder
// ---------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c;
  }
  return table;
})();

function crc32(buffer) {
  let crc = -1;
  for (let index = 0; index < buffer.length; index += 1) {
    crc = CRC_TABLE[(crc ^ buffer[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ -1) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);

  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);

  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(pixels, size) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  // Raw scanlines, each prefixed with filter type 0.
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    pixels.copy(raw, rowStart + 1, y * size * 4, (y + 1) * size * 4);
  }

  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Outputs
// ---------------------------------------------------------------------------

const TARGETS = [
  { file: 'icon-192.png', size: 192, options: { padding: 0.06 } },
  { file: 'icon-512.png', size: 512, options: { padding: 0.06 } },
  { file: 'maskable-192.png', size: 192, options: { padding: 0.14, maskable: true, drawBorder: false } },
  { file: 'maskable-512.png', size: 512, options: { padding: 0.14, maskable: true, drawBorder: false } },
  { file: 'apple-touch-icon.png', size: 180, options: { padding: 0, maskable: true, drawBorder: false } },
  { file: 'favicon-32.png', size: 32, options: { padding: 0, maskable: true, drawBorder: false } },
  { file: 'favicon-16.png', size: 16, options: { padding: 0, maskable: true, drawBorder: false } },
];

mkdirSync(publicDir, { recursive: true });

for (const target of TARGETS) {
  const pixels = renderIcon(target.size, target.options);
  const png = encodePng(pixels, target.size);
  const destination = join(publicDir, target.file);
  writeFileSync(destination, png);
  console.info(`wrote ${target.file} (${target.size}×${target.size}, ${png.length} bytes)`);
}
