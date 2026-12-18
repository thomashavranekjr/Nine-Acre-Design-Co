// Test harness: the real migrations in an in-process Postgres (PGlite), with the small piece of
// Supabase they rely on (anon/authenticated roles, auth.users, auth.uid(), default grants).
// Lets the RLS policies be tested without Docker or a Supabase project.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { seed } from '../seed';
import { seedSql } from '../remote';
import { siteSql } from '../site';
import { SEED } from '@nineacre/site';

const MIGRATIONS = join(import.meta.dirname, '../../../../supabase/migrations');

const SUPABASE_SHIM = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
create table auth.users (
  instance_id uuid, id uuid primary key, aud text, role text, email text, email_confirmed_at timestamptz,
  raw_app_meta_data jsonb, raw_user_meta_data jsonb, created_at timestamptz, updated_at timestamptz,
  confirmation_token text, recovery_token text, email_change_token_new text, email_change text
);
-- Same definition as Supabase's.
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
                  (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid
$$;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
-- Supabase's default privileges: everything in public is granted to the API roles.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
-- Supabase Storage's two tables, as far as the migrations use them. RLS is on for objects there.
create schema storage;
grant usage on schema storage to anon, authenticated, service_role;
create table storage.buckets (
  id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text,
  owner uuid default auth.uid(), metadata jsonb, created_at timestamptz default now(), unique (bucket_id, name)
);
alter table storage.objects enable row level security;
grant all on storage.objects to anon, authenticated, service_role;
grant select on storage.buckets to anon, authenticated, service_role;
`;

export type Q = Transaction;

export async function createTestDb() {
  const pg = await PGlite.create();
  await pg.exec(SUPABASE_SHIM);
  for (const f of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
    await pg.exec(readFileSync(join(MIGRATIONS, f), 'utf8'));
  }
  await pg.exec(seedSql(seed()));
  await pg.exec(siteSql(SEED));

  /**
   * Run a scenario in a transaction that is always rolled back. `as(uuid | null)` switches the
   * session to that signed-in person (null = anonymous), the way PostgREST does per request;
   * `as('postgres')` goes back to the superuser for setup.
   */
  async function scenario<T>(fn: (as: (who: string | null) => Promise<void>, tx: Q) => Promise<T>): Promise<T> {
    let out!: T;
    let failure: unknown;
    await pg.transaction(async (tx) => {
      const as = async (who: string | null) => {
        await tx.exec('reset role');
        if (who === 'postgres') return;
        await tx.query(`select set_config('request.jwt.claims', $1, true)`, [who ? JSON.stringify({ sub: who, role: 'authenticated' }) : '']);
        await tx.exec(`set local role ${who ? 'authenticated' : 'anon'}`);
      };
      try {
        out = await fn(as, tx);
      } catch (e) {
        failure = e;
      }
      await tx.rollback();
    }).catch(() => {});
    if (failure) throw failure;
    return out;
  }

  return { pg, scenario };
}

/** Runs a statement that should be refused; returns the error message (or null if it ran). */
export async function refused(tx: Q, sql: string, params: unknown[] = []): Promise<string | null> {
  await tx.exec('savepoint attempt');
  try {
    await tx.query(sql, params);
    await tx.exec('release savepoint attempt');
    return null;
  } catch (e) {
    await tx.exec('rollback to savepoint attempt');
    return e instanceof Error ? e.message : String(e);
  }
}

export const rows = async <T = Record<string, unknown>>(tx: Q, sql: string, params: unknown[] = []) =>
  (await tx.query<T>(sql, params)).rows;
