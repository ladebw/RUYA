import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Guard: a `'use server'` module may only export async functions.
 *
 * This mistake has now shipped twice — once in `features/auth`, once in
 * `features/reading`, where a `EMPTY_*_STATE` constant sat in the same file as
 * the action. It is invisible to `next build`, which succeeds happily; it fails
 * only when the action is first invoked, as a 500 in the browser. That is a bad
 * combination, so it is checked statically here instead.
 *
 * Type-only exports are fine: TypeScript erases them, so nothing reaches the
 * runtime module.
 */

const ROOT = process.cwd();
const SCAN_DIRS = ['app', 'features', 'services', 'components', 'lib'];
const SKIP_DIRS = new Set(['node_modules', '.next', '.git', 'dist', 'coverage']);

function walk(dir: string): string[] {
  const out: string[] = [];
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
}

/** True when the file opens with the `'use server'` directive, comments aside. */
function hasUseServerDirective(source: string): boolean {
  const withoutComments = source
    .replace(/^\uFEFF/, '')
    .replace(/^(?:\s*\/\*[\s\S]*?\*\/|\s*\/\/[^\n]*\n|\s*\n)+/, '');
  return /^['"]use server['"]\s*;?/.test(withoutComments);
}

/** Every top-level `export ...` declaration in the file. */
function exportedDeclarations(source: string): string[] {
  const found: string[] = [];
  const lines = source.split('\n');
  for (const line of lines) {
    const match = /^export\s+(.+)$/.exec(line.trim());
    if (match?.[1]) found.push(match[1].trim());
  }
  return found;
}

function isAllowedExport(declaration: string): boolean {
  // Async functions are what the directive is for.
  if (/^async\s+function\b/.test(declaration)) return true;
  // Erased at compile time, so they never reach the runtime module.
  if (/^type\b/.test(declaration)) return true;
  if (/^interface\b/.test(declaration)) return true;
  return false;
}

const useServerFiles = SCAN_DIRS.flatMap((dir) => walk(path.join(ROOT, dir)))
  .map((file) => ({ file, source: readFileSync(file, 'utf8') }))
  .filter((entry) => hasUseServerDirective(entry.source));

describe("'use server' modules", () => {
  it('finds the action modules it is meant to be guarding', () => {
    // If this drops to zero the guard has silently stopped applying, which
    // would be worse than the bug it exists to catch.
    expect(useServerFiles.length).toBeGreaterThan(0);
  });

  it('exports only async functions and type-only declarations', () => {
    const offenders: string[] = [];

    for (const { file, source } of useServerFiles) {
      for (const declaration of exportedDeclarations(source)) {
        if (isAllowedExport(declaration)) continue;
        offenders.push(`${path.relative(ROOT, file)} → export ${declaration.slice(0, 70)}`);
      }
    }

    expect(
      offenders,
      `A 'use server' file may only export async functions. Move constants, types\n` +
        `and helper objects into a separate module and import them from both sides.\n` +
        `Offenders:\n  ${offenders.join('\n  ')}`,
    ).toEqual([]);
  });
});
