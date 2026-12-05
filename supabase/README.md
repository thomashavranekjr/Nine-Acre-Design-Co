# Supabase setup

The app switches to Supabase when `apps/web/.env.local` has `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (see `apps/web/.env.example`). Without them it runs on the
demo store.

## 1. Database
In the dashboard's **SQL Editor**, run each file in `migrations/` in name order.

Optional, for a development project only: run `seed.sql` to load the demo projects (Portersville,
Holy Trinity, Zaptitude, Carbon Cargo, Optima). It creates sign-in accounts for the demo people,
so **never run it against production**. It is generated; after changing `packages/db/src/seed.ts`,
run `pnpm --filter @nineacre/db seed-sql`.

## 2. Auth → URL Configuration
- **Site URL:** `http://localhost:3000` (production URL later).
- **Redirect URLs:** `http://localhost:3000/auth/callback`, plus each deployed origin's `/auth/callback`.

## 3. Auth → Sign In / Providers
- **Email:** on by default. Sign-in links must be opened in the browser that asked for them.
- **Google** and **Azure** (Microsoft): add a client ID and secret from Google Cloud and Microsoft
  Entra. The sign-in page shows only the providers that are switched on.

## 4. Make yourself the owner
Sign in once (this creates your profile), then in the SQL Editor:

```sql
insert into public.studio_members (user_id, role)
select id, 'owner' from auth.users where email = 'you@example.com'
on conflict (user_id) do update set role = 'owner';
```

The app treats studio owners/editors and project collaborators as Studio users; `profiles.kind` is not used.

Everyone else gets access by invitation (Studio → Access). Invitations turn into memberships when
the invited address first signs in.

## Tests
`packages/db/src/rls.test.ts` runs the migrations in PGlite (in-process Postgres) and checks the
row-level security as each kind of person. Any schema or policy change needs a test there.
