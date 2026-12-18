// Refreshes the public site right after the studio publishes it (publish_site / restore_site).
// Pages are cached under the `site` tag (lib/site.ts); this expires them, so the next visit reads
// the new release. Only studio owners and editors may call it, though all it can do is refresh.
import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { SITE_TAG } from '@/lib/site';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseConfigured } from '@/lib/supabase/config';

export async function POST() {
  if (!supabaseConfigured) return NextResponse.json({ error: 'not configured' }, { status: 503 });
  const sb = await supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: 'not signed in' }, { status: 401 });
  const { data: staff } = await sb.from('studio_members').select('role').eq('user_id', auth.user.id).maybeSingle();
  if (!staff) return NextResponse.json({ error: 'only the studio can refresh the site' }, { status: 403 });
  revalidateTag(SITE_TAG, { expire: 0 });
  return NextResponse.json({ ok: true });
}
