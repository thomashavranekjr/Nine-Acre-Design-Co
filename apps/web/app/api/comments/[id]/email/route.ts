// Emails the project's Nine Acre team when a client comments or replies (decided 2026-12-05:
// the studio gets email; clients see replies in the portal). Called by the portal right after
// the comment is saved. Runs as the signed-in person, so row-level security decides what it can
// read; only the comment's author may send it, once it's fresh, and studio authors send nothing.
// Sends through Resend; needs RESEND_API_KEY (server-only) and a verified sending domain.
import { NextResponse, type NextRequest } from 'next/server';
import { commentEmail } from '@/lib/email/comment';
import { supabaseServer } from '@/lib/supabase/server';

const FROM = process.env.EMAIL_FROM || 'Nine Acre Design Co. <portal@nineacredesign.com>';
const WINDOW_MS = 10 * 60 * 1000;

type Anchor = { kind: string; item?: string; quote?: { exact: string } } | null;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

  const sb = await supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return fail('not signed in', 401);

  const { data: c } = await sb.from('comments').select('project_id, page_id, author_id, body, visibility, thread_id, anchor, created_at').eq('id', id).maybeSingle();
  if (!c) return fail('comment not found', 404);
  if (c.author_id !== auth.user.id) return fail('only the author can send this', 403);
  if (c.visibility !== 'client') return fail('team notes aren’t emailed', 409);
  if (Date.now() - new Date(c.created_at).getTime() > WINDOW_MS) return fail('this comment is too old to email', 409);

  const { data: staff } = await sb.from('studio_members').select('user_id');
  const studio = new Set((staff ?? []).map((s) => s.user_id as string));
  if (studio.has(auth.user.id)) return NextResponse.json({ sent: 0 });
  if (!process.env.RESEND_API_KEY) return fail('email isn’t set up yet', 503);

  const [{ data: project }, { data: page }, { data: author }, { data: root }] = await Promise.all([
    sb.from('projects').select('name, team').eq('id', c.project_id).single(),
    sb.from('pages').select('slug, label').eq('id', c.page_id).single(),
    sb.from('profiles').select('name').eq('id', auth.user.id).single(),
    c.thread_id ? sb.from('comments').select('anchor').eq('id', c.thread_id).maybeSingle() : Promise.resolve({ data: { anchor: c.anchor } }),
  ]);
  // The project's Nine Acre team ("Your team" in the portal); everyone in the studio if it has none.
  const team = ((project?.team as { userId: string }[] | null) ?? []).map((t) => t.userId).filter((u) => studio.has(u));
  const ids = team.length ? team : [...studio];
  const { data: people } = await sb.from('profiles').select('email').in('id', ids);
  const to = (people ?? []).map((p) => p.email as string).filter(Boolean);
  if (!to.length) return NextResponse.json({ sent: 0 });

  const anchor = (root?.anchor ?? null) as Anchor;
  const thread = c.thread_id ?? id;
  const origin = process.env.SITE_URL || request.nextUrl.origin;
  const url = `${origin}/studio/${c.project_id}?page=${encodeURIComponent(page?.slug ?? '')}&mode=preview&thread=${encodeURIComponent(thread)}`;
  const mail = commentEmail({
    author: author?.name ?? 'A client',
    project: project?.name ?? 'a project',
    page: page?.label ?? 'a page',
    body: c.body,
    reply: !!c.thread_id,
    quote: anchor?.kind === 'text' ? anchor.quote?.exact.slice(0, 280) : undefined,
    on: anchor?.item,
    url,
  });

  const res = await fetch('https://api.resend.com/emails/batch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(to.map((email) => ({ from: FROM, to: [email], subject: mail.subject, html: mail.html, text: mail.text }))),
  });
  if (!res.ok) {
    console.error('Resend', res.status, await res.text());
    return fail('the email service refused it', 502);
  }
  return NextResponse.json({ sent: to.length });
}
