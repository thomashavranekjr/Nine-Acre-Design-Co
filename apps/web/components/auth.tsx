'use client';
// ILLUSTRATIVE auth gate. Reads the demo session picked on /login. Real auth (magic links
// for clients, Google for the studio) replaces this; the role checks stay the same.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import type { User } from '@nineacre/db';
import { useHydrated, useSession } from '@/lib/store';

export function RequireUser({ kind, children }: { kind: User['kind']; children: (user: User) => ReactNode }) {
  const ready = useHydrated();
  const user = useSession();
  const router = useRouter();
  useEffect(() => {
    if (ready && !user) router.replace('/login');
  }, [ready, user, router]);
  if (!ready || !user) return null;
  if (user.kind !== kind) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-surface p-8 text-center">
        <h1 className="font-display-72 text-3xl">{kind === 'studio' ? 'Studio is for the Nine Acre team.' : 'The portal is for client accounts.'}</h1>
        <p className="text-sm text-fg-muted">You’re signed in as {user.name}.</p>
        <Link href="/login" className="text-sm font-medium">Switch account</Link>
      </main>
    );
  }
  return <>{children(user)}</>;
}
