# Supabase setup

The app switches to Supabase when `apps/web/.env.local` has `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (see `apps/web/.env.example`). Without them it runs on the
demo store.

## 1. Database
In the dashboard's **SQL Editor**, run each file in `migrations/` in name order (and any new one when it's added).

Then run `site-content.sql` once: it loads the marketing site's starting content (pages, sections,
footer) and publishes it as site release 1. It is real content, not demo data, so it belongs on
production too; it does nothing if the site already has pages. It is generated from
`packages/site/src/content.ts` by the same `seed-sql` command as `seed.sql`.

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

## 4. Email (Resend)
1. In Resend, add and verify the domain `nineacredesign.com` (it gives DNS records to add at GoDaddy).
2. Create an API key.
3. **Supabase → Authentication → Emails → SMTP Settings:** enable custom SMTP with host `smtp.resend.com`,
   port `465`, username `resend`, password = the API key, sender `portal@nineacredesign.com`. Then raise
   the email limit under **Authentication → Rate Limits**.
4. **Vercel → Environment Variables (Production):** `RESEND_API_KEY` (as a Secret) and
   `EMAIL_FROM=Nine Acre Design Co. <portal@nineacredesign.com>`, then redeploy. Studio invitations are
   emailed by `apps/web/app/api/invitations/[id]/email`.

## 5. Make yourself the owner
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
