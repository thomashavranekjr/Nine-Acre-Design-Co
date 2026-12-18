// Writes the live site (the latest release published in the site editor) to
// supabase/site-live.json, so code changes to section types can be checked against the content
// people actually wrote. Read-only: it calls public.site_live() with the publishable key, the same
// read every visitor makes. Run: pnpm site:pull
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const env = Object.fromEntries(
  readFileSync(fileURLToPath(new URL('../.env.local', import.meta.url)), 'utf8')
    .split('\n').map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]),
);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and the publishable key in apps/web/.env.local');

const res = await fetch(`${url}/rest/v1/rpc/site_live`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
if (!res.ok) throw new Error(`site_live: ${res.status} ${await res.text()}`);
const live = await res.json();
if (!live) throw new Error('Nothing has been published yet');
const out = fileURLToPath(new URL('../../../supabase/site-live.json', import.meta.url));
writeFileSync(out, JSON.stringify(live, null, 2) + '\n');
console.log(`Release ${live.n} (${live.publishedAt}): ${live.pages.length} pages → supabase/site-live.json`);
