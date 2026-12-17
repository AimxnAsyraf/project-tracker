import { describe, expect, test } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(p) ? [p] : [];
  });
}

describe('signed-in pages', () => {
  // Next can skip rendering a shared layout, so every page/loader must check the team list itself.
  test('never read the database without the team check (use getAuthedDb, not getDb)', () => {
    const offenders = files('src/app/(app)').filter((f) => /\bgetDb\b/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
