'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { EnvelopeSimple, GoogleLogo, MicrosoftOutlookLogo } from '@phosphor-icons/react';
import { projectsFor } from '@nineacre/db';
import { Eyebrow, Toast, cx, field, primaryBtn } from '@/components/ui';
import { supabaseBrowser } from '@/lib/supabase/browser';
import { SUPABASE_KEY, SUPABASE_URL, safeNext } from '@/lib/supabase/config';
import { signOut, useAuthStatus, useDB, useHydrated, useSession } from '@/lib/store';

type Provider = 'google' | 'azure';
const PROVIDERS: { id: Provider; label: string; Icon: typeof GoogleLogo }[] = [
  { id: 'google', label: 'Continue with Google', Icon: GoogleLogo },
  { id: 'azure', label: 'Continue with Microsoft', Icon: MicrosoftOutlookLogo },
];
const ERRORS: Record<string, string> = {
  signin: 'That sign-in link didn’t work. Links expire, and only work in the browser that asked for them.',
  'no-access': 'You’re signed in, but no project has been shared with this address yet.',
};

export function SignIn() {
  return <Suspense><SignInForm /></Suspense>;
}

function SignInForm() {
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const error = ERRORS[params.get('error') ?? ''];
  const router = useRouter();
  const ready = useHydrated();
  const user = useSession();
  const auth = useAuthStatus();
  const db = useDB();
  const [enabled, setEnabled] = useState<Provider[]>([]);
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  // Already signed in: go straight to Studio or the portal.
  useEffect(() => {
    if (!ready || !user) return;
    const first = projectsFor(db, user)[0];
    if (next) router.replace(next);
    else if (user.kind === 'studio') router.replace('/studio');
    else if (first) router.replace(`/portal/${first.id}`);
  }, [ready, user, db, next, router]);

  // Only offer the providers switched on for this Supabase project.
  useEffect(() => {
    fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } })
      .then((r) => r.json())
      .then((s: { external?: Record<string, boolean> }) => setEnabled(PROVIDERS.map((p) => p.id).filter((id) => s.external?.[id])))
      .catch(() => setEnabled([]));
  }, []);

  // Read at click time: `location` doesn't exist while the page is prerendered.
  // Signed in, but nowhere to go: no projects yet, or their data didn't load.
  const noAccess = !!user && user.kind !== 'studio' && !projectsFor(db, user).length && !next;
  const stuck = ready && !!auth.email && (noAccess || !user);

  const redirectTo = () => `${location.origin}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ''}`;
  const oauth = async (provider: Provider) => {
    const { error } = await supabaseBrowser().auth.signInWithOAuth({ provider, options: { redirectTo: redirectTo(), scopes: provider === 'azure' ? 'email' : undefined } });
    if (error) setProblem(error.message);
  };
  const sendLink = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setProblem('');
    const { error } = await supabaseBrowser().auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo() } });
    setBusy(false);
    if (error) setProblem(error.message);
    else setSent(true);
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-surface p-5">
      <div className="flex w-[min(420px,100%)] flex-col gap-6 rounded-xl bg-white p-7 shadow-card">
        <Image src="/logo-nineacre-blue.svg" alt="Nine Acre Design Co." width={140} height={34} className="h-8 w-auto self-start" priority />
        <div className="flex flex-col gap-2">
          <Eyebrow>Sign in</Eyebrow>
          <h1 className="font-display-72 text-[32px] leading-[1.08] tracking-[-.02em]">{sent ? 'Check your email.' : 'Welcome back.'}</h1>
          <p className="text-[13px] leading-relaxed text-fg-muted">
            {sent ? <>We sent a sign-in link to <span className="font-medium text-ink">{email.trim()}</span>. Open it in this browser.</> : 'Use your work account, or get a sign-in link by email.'}
          </p>
        </div>
        {stuck && (
          <div className="flex flex-col gap-3">
            <p role="alert" className="rounded-[10px] bg-tint-red px-3.5 py-2.5 text-[13px] text-tint-red-fg">{auth.error ? `Couldn’t load your account: ${auth.error}` : user ? ERRORS['no-access'] : 'Couldn’t find your profile.'}</p>
            <p className="text-[13px] text-fg-muted">Signed in as <span className="font-medium text-ink">{auth.email}</span>.</p>
            <button type="button" onClick={() => signOut()} className="self-start text-xs font-medium text-primary hover:text-primary-hover">Sign out</button>
          </div>
        )}
        {!stuck && (problem || error) && <p role="alert" className="rounded-[10px] bg-tint-red px-3.5 py-2.5 text-[13px] text-tint-red-fg">{problem || error}</p>}
        {!sent && !stuck && (
          <>
            {enabled.length > 0 && (
              <div className="flex flex-col gap-2">
                {PROVIDERS.filter((p) => enabled.includes(p.id)).map(({ id, label, Icon }) => (
                  <button key={id} type="button" onClick={() => oauth(id)} className="flex items-center justify-center gap-2 rounded-pill px-4 py-[11px] text-[13.5px] font-medium text-ink shadow-ring hover:bg-wash-2">
                    <Icon size={16} />{label}
                  </button>
                ))}
              </div>
            )}
            <form onSubmit={sendLink} className="flex flex-col gap-2">
              <label htmlFor="email" className="text-[13px] font-semibold">Email</label>
              <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className={field} />
              <button type="submit" disabled={busy} className={cx(primaryBtn, 'mt-1 flex items-center justify-center gap-1.5 px-5 py-[11px] text-[13.5px]')}>
                <EnvelopeSimple size={15} />{busy ? 'Sending…' : 'Email me a sign-in link'}
              </button>
            </form>
          </>
        )}
        {sent && <button type="button" onClick={() => setSent(false)} className="self-start text-xs text-fg-subtle hover:text-ink">Use a different email</button>}
      </div>
      <nav aria-label="Legal" className="flex gap-4 text-xs text-fg-subtle">
        <Link href="/privacy" className="hover:text-ink">Privacy Policy</Link>
        <Link href="/terms" className="hover:text-ink">Terms of Service</Link>
      </nav>
      <Toast />
    </main>
  );
}
