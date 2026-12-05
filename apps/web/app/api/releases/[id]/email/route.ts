// Emails a release's client contacts (spec §5: "Notify the client contacts"). Called by the
// Studio right after publish_pages, which records who to notify on the release.
// Runs as the signed-in person: releases are team-only under row-level security, and only the
// person who published may send, within a few minutes of publishing, so it can't be replayed.
// Sends through Resend; needs RESEND_API_KEY (server-only) and a verified sending domain.
import { NextResponse, type NextRequest } from 'next/server';
import { releaseEmail } from '@/lib/email/release';
import { supabaseServer } from '@/lib/supabase/server';

const FROM = process.env.EMAIL_FROM || 'Nine Acre Design Co. <portal@nineacredesign.com>';
const WINDOW_MS = 10 * 60 * 1000;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

  const sb = await supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return fail('not signed in', 401);

  const { data: rel } = await sb.from('releases').select('project_id, pages, note, notified_users, created_by, created_at').eq('id', id).maybeSingle();
  if (!rel) return fail('release not found', 404);
  if (rel.created_by !== auth.user.id) return fail('only the person who published can send this', 403);
  if (Date.now() - new Date(rel.created_at).getTime() > WINDOW_MS) return fail('this release is too old to email', 409);
  const userIds: string[] = rel.notified_users ?? [];
  if (!userIds.length) return fail('no client contacts to email', 409);
  if (!process.env.RESEND_API_KEY) return fail('email isn’t set up yet', 503);

  const pageIds = (rel.pages as { pageId: string }[]).map((p) => p.pageId);
  const [{ data: project }, { data: publisher }, { data: people }, { data: pages }] = await Promise.all([
    sb.from('projects').select('name').eq('id', rel.project_id).single(),
    sb.from('profiles').select('name, email').eq('id', auth.user.id).single(),
    sb.from('profiles').select('email').in('id', userIds),
    sb.from('pages').select('id, slug, label, ord').in('id', pageIds).order('ord'),
  ]);
  const to = (people ?? []).map((p) => p.email).filter(Boolean) as string[];
  if (!to.length) return fail('no client contacts to email', 409);

  const origin = process.env.SITE_URL || request.nextUrl.origin;
  const path = `/portal/${rel.project_id}` + (pages?.length === 1 ? `/${pages[0]!.slug}` : '');
  const url = `${origin}/login?next=${encodeURIComponent(path)}`;
  const mail = releaseEmail({
    publisher: publisher?.name ?? 'Nine Acre',
    project: project?.name ?? 'your project',
    pages: (pages ?? []).map((p) => p.label),
    note: rel.note ?? '',
    url,
  });

  // One email per person, so contacts don't see each other's addresses.
  const res = await fetch('https://api.resend.com/emails/batch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(to.map((email) => ({ from: FROM, to: [email], reply_to: publisher?.email, subject: mail.subject, html: mail.html, text: mail.text }))),
  });
  if (!res.ok) {
    console.error('Resend', res.status, await res.text());
    return fail('the email service refused it', 502);
  }
  return NextResponse.json({ sent: to.length });
}
