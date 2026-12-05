// Emails an invitation the signed-in person can see. Runs as that person, so row-level
// security decides: only people allowed to invite on the project can read (and so send) it.
// Sends through Resend; needs RESEND_API_KEY (server-only) and a verified sending domain.
import { NextResponse, type NextRequest } from 'next/server';
import { inviteEmail } from '@/lib/email/invite';
import { supabaseServer } from '@/lib/supabase/server';

const FROM = process.env.EMAIL_FROM || 'Nine Acre Design Co. <portal@nineacredesign.com>';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

  const sb = await supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return fail('not signed in', 401);

  const { data: inv } = await sb.from('invitations').select('email, role, project_id, invited_by, accepted_at').eq('id', id).maybeSingle();
  if (!inv) return fail('invitation not found', 404);
  if (inv.accepted_at) return fail('already accepted', 409);
  if (!process.env.RESEND_API_KEY) return fail('email isn’t set up yet', 503);

  const [{ data: project }, { data: inviter }] = await Promise.all([
    sb.from('projects').select('name').eq('id', inv.project_id).single(),
    sb.from('profiles').select('name, email').eq('id', inv.invited_by).single(),
  ]);
  const origin = process.env.SITE_URL || request.nextUrl.origin;
  const url = `${origin}/login?next=${encodeURIComponent('/portal/' + inv.project_id)}`;
  const mail = inviteEmail({ inviter: inviter?.name ?? 'Nine Acre', project: project?.name ?? 'a project', email: inv.email, role: inv.role, url });

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [inv.email], reply_to: inviter?.email, subject: mail.subject, html: mail.html, text: mail.text }),
  });
  if (!res.ok) {
    console.error('Resend', res.status, await res.text());
    return fail('the email service refused it', 502);
  }
  return NextResponse.json({ sent: true });
}
