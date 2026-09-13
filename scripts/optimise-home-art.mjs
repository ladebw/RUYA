/**
 * Optimises the Home discovery artwork for delivery.
 *
 * The source files are 1024×1536 PNGs at roughly 2 MB each (~17.7 MB for the
 * set). Nothing needs to download that: the cards render at ~360 px wide on a
 * phone, so a 1024 px-wide WebP is already more than enough for a 3× display,
 * and it is a fraction of the size.
 *
 * The PNGs are left untouched as the masters. Only the WebP derivatives are
 * served, and `features/reading/examples.ts` points at them.
 *
 * Run: node scripts/optimise-home-art.mjs
 */
import { readdir, stat, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

import sharp from 'sharp';

const SOURCE_DIR = path.join(process.cwd(), 'public', 'images');
const OUTPUT_DIR = path.join(SOURCE_DIR, 'cards');

/** Card artwork is portrait 2:3, so a 1024-wide master is plenty. */
const TARGET_WIDTH = 1024;
const QUALITY = 84;

/** Kebab-case slug for the output file, derived from the artwork's own name. */
function slugify(name) {
  return name
    .replace(/\.png$/i, '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

await mkdir(OUTPUT_DIR, { recursive: true });

const files = (await readdir(SOURCE_DIR)).filter((file) => file.endsWith('.png')).sort();

let totalBefore = 0;
let totalAfter = 0;
const rows = [];

for (const file of files) {
  const source = path.join(SOURCE_DIR, file);
  const slug = slugify(file);
  const destination = path.join(OUTPUT_DIR, `${slug}.webp`);

  const before = (await stat(source)).size;

  const buffer = await sharp(source)
    // No upscaling: the master is already the widest this set will ever be.
    .resize({ width: TARGET_WIDTH, withoutEnlargement: true })
    .webp({ quality: QUALITY, effort: 6 })
    .toBuffer();

  await writeFile(destination, buffer);

  totalBefore += before;
  totalAfter += buffer.length;
  rows.push({ file, slug, before, after: buffer.length });
}

console.info(['artwork'.padEnd(50), 'before'.padStart(10), 'after'.padStart(10), 'saved'].join('  '));
console.info('-'.repeat(84));
for (const row of rows) {
  console.info(
    [
      row.file.replace('.png', '').padEnd(50),
      `${(row.before / 1024).toFixed(0)} KB`.padStart(10),
      `${(row.after / 1024).toFixed(0)} KB`.padStart(10),
      `${(100 - (row.after / row.before) * 100).toFixed(0)}%`.padStart(6),
    ].join('  '),
  );
}
console.info('-'.repeat(84));
console.info(
  [
    `${rows.length} files`.padEnd(50),
    `${(totalBefore / 1024 / 1024).toFixed(1)} MB`.padStart(10),
    `${(totalAfter / 1024).toFixed(0)} KB`.padStart(10),
    `${(100 - (totalAfter / totalBefore) * 100).toFixed(0)}%`.padStart(6),
  ].join('  '),
);
console.info(`\n→ ${OUTPUT_DIR}`);

/** Slug map, so the mappings in examples.ts can be written from real output. */
console.info('\nsrc paths:');
for (const row of rows) {
  console.info(`  /images/cards/${row.slug}.webp`);
}
