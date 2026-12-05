// supabase/seed.sql is generated from seed(). This fails when it is stale;
// `pnpm --filter @nineacre/db seed-sql` rewrites it.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { seedSql } from './remote';
import { seed } from './seed';

const FILE = join(import.meta.dirname, '../../../supabase/seed.sql');

it('supabase/seed.sql matches the demo seed', () => {
  const sql = seedSql(seed());
  if (process.env.UPDATE_SEED) writeFileSync(FILE, sql);
  expect(readFileSync(FILE, 'utf8')).toBe(sql);
});
