'use client';
// The portal lives in this layout (not the page) so it stays mounted while the client moves
// between pages: the sidebar, project switcher and pill row keep their state instead of
// re-rendering from scratch (which made the collapsed sidebar re-animate and phones flash).
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { canOpenProject } from '@nineacre/db';
import { RequireUser } from '@/components/auth';
import { PortalView } from '@/components/portal/PortalView';
import { Toast } from '@/components/ui';
import { signOut, useDB } from '@/lib/store';

export default function PortalLayout({ children }: { children: ReactNode }) {
  const { project, page } = useParams<{ project: string; page?: string[] }>();
  const db = useDB();
  const router = useRouter();
  return (
    <RequireUser kind="client">
      {(user) =>
        canOpenProject(db, user, project) ? (
          <>
            <PortalView
              viewer={user} projectId={project} slug={page?.[0] ?? 'overview'}
              navigate={(s) => router.push(`/portal/${project}${s === 'overview' ? '' : '/' + s}`, { scroll: false })}
              switchProject={(id) => router.push(`/portal/${id}`, { scroll: false })}
              onSignOut={() => { signOut(); router.push('/login'); }}
            />
            {children}
            <Toast />
          </>
        ) : (
          <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-surface p-8 text-center">
            <h1 className="font-display-72 text-3xl">You don’t have access to this project.</h1>
            <Link href="/portal" className="text-sm font-medium">Go to your portal</Link>
          </main>
        )
      }
    </RequireUser>
  );
}
