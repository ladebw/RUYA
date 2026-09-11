import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Minimal `.env` reader.
 *
 * Global setup runs in its own process, before Vitest's `test.env` is applied,
 * so it has to resolve the test database itself. A three-line parser avoids
 * adding a dependency just for this.
 */
function readEnvFile(path: string): Record<string, string> {
  try {
    const contents = readFileSync(path, 'utf8');
    const output: Record<string, string> = {};

    for (const rawLine of contents.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (line.length === 0 || line.startsWith('#')) continue;

      const separator = line.indexOf('=');
      if (separator === -1) continue;

      const key = line.slice(0, separator).trim();
      let value = line.slice(separator + 1).trim();

      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }

      output[key] = value;
    }

    return output;
  } catch {
    return {};
  }
}

/** Applies migrations to the test database before the suite runs. */
export default async function globalSetup(): Promise<void> {
  const fileEnv = readEnvFile(join(process.cwd(), '.env'));
  const testUrl = process.env.TEST_DATABASE_URL ?? fileEnv.TEST_DATABASE_URL ?? '';

  if (!testUrl || testUrl.trim().length === 0) {
    throw new Error(
      'TEST_DATABASE_URL is not set. The integration suite needs its own PostgreSQL database — see .env.example.',
    );
  }

  const { execSync } = await import('node:child_process');

  execSync('npx prisma migrate deploy', {
    stdio: 'pipe',
    env: { ...process.env, DATABASE_URL: testUrl },
  });
}
