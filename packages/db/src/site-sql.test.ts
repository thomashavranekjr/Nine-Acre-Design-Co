// supabase/site-content.sql is generated from the site seed. This fails when it is stale;
// `pnpm --filter @nineacre/db seed-sql` rewrites it.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SEED } from '@nineacre/site';
import { expect, it } from 'vitest';
import { siteSql } from './site';

const FILE = join(import.meta.dirname, '../../../supabase/site-content.sql');

it('supabase/site-content.sql matches the site seed', () => {
  const sql = siteSql(SEED);
  if (process.env.UPDATE_SEED) writeFileSync(FILE, sql);
  expect(readFileSync(FILE, 'utf8')).toBe(sql);
});
