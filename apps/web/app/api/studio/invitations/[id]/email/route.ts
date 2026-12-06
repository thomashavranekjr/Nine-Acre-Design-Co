// Emails a studio invitation (migration 20261210…). Runs as the signed-in person, so row-level
// security decides what it can read; only the Owner who sent the invitation may email it, and
// only within 10 minutes of sending. Sends through Resend; needs RESEND_API_KEY (server-only).
import { NextResponse, type NextRequest } from 'next/server';
import { studioInviteEmail } from '@/lib/email/invite';
import { supabaseServer } from '@/lib/supabase/server';

const FROM = process.env.EMAIL_FROM || 'Nine Acre Design Co. <portal@nineacredesign.com>';
const WINDOW_MS = 10 * 60 * 1000;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

  const sb = await supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return fail('not signed in', 401);

  const { data: inv } = await sb.from('studio_invitations').select('email, role, invited_by, created_at, accepted_at').eq('id', id).maybeSingle();
  if (!inv) return fail('invitation not found', 404);
  if (inv.invited_by !== auth.user.id) return fail('only the person who invited can send this', 403);
  if (inv.accepted_at) return fail('already accepted', 409);
  if (Date.now() - new Date(inv.created_at).getTime() > WINDOW_MS) return fail('this invitation is too old to email', 409);
  if (!process.env.RESEND_API_KEY) return fail('email isn’t set up yet', 503);

  const { data: inviter } = await sb.from('profiles').select('name, email').eq('id', auth.user.id).single();
  const origin = process.env.SITE_URL || request.nextUrl.origin;
  const url = `${origin}/login?next=${encodeURIComponent('/studio')}`;
  const mail = studioInviteEmail({ inviter: inviter?.name ?? 'Nine Acre', email: inv.email, role: inv.role, url });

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
