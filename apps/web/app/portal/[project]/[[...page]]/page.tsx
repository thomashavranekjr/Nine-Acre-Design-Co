'use client';
import Link from 'next/link';
import { use } from 'react';
import { useRouter } from 'next/navigation';
import { canOpenProject } from '@nineacre/db';
import { RequireUser } from '@/components/auth';
import { PortalView } from '@/components/portal/PortalView';
import { Toast } from '@/components/ui';
import { signOut, useDB } from '@/lib/store';

export default function PortalPage({ params }: { params: Promise<{ project: string; page?: string[] }> }) {
  const { project, page } = use(params);
  const db = useDB();
  const router = useRouter();
  return (
    <RequireUser kind="client">
      {(user) =>
        canOpenProject(db, user, project) ? (
          <>
            <PortalView
              viewer={user} projectId={project} slug={page?.[0] ?? 'overview'}
              navigate={(s) => router.push(`/portal/${project}${s === 'overview' ? '' : '/' + s}`)}
              switchProject={(id) => router.push(`/portal/${id}`)}
              onSignOut={() => { signOut(); router.push('/login'); }}
            />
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
