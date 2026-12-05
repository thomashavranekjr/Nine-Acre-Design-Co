// Where Google / Microsoft sign-in and magic links land. Exchanges the code for a session,
// turns any waiting invitations into memberships, then opens Studio or the person's portal.
import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/supabase/config';
import { supabaseServer } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const fail = NextResponse.redirect(`${origin}/login?error=signin`);
  if (!code) return fail;

  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return fail;

  await supabase.rpc('claim_invitations');
  const next = safeNext(searchParams.get('next'));
  if (next) return NextResponse.redirect(origin + next);

  const { data: staff } = await supabase.from('studio_members').select('role').eq('user_id', data.user.id).maybeSingle();
  if (staff) return NextResponse.redirect(`${origin}/studio`);
  const { data: first } = await supabase.from('memberships').select('project_id, role').eq('user_id', data.user.id).limit(1).maybeSingle();
  if (first?.role === 'collaborator') return NextResponse.redirect(`${origin}/studio`);
  return NextResponse.redirect(first ? `${origin}/portal/${first.project_id}` : `${origin}/login?error=no-access`);
}
