'use client';
import { useRouter } from 'next/navigation';
import { RequireUser } from '@/components/auth';
import { useWidth } from '@/lib/hooks';
import { Dashboard } from '@/components/studio/Dashboard';
import { StudioShell } from '@/components/studio/Shell';
import { Toast } from '@/components/ui';
import { signOut, useDB } from '@/lib/store';

// Studio (internal). Design: design/Portal Studio - Internal.dc.html
export default function StudioHome() {
  const db = useDB();
  const router = useRouter();
  const wide = useWidth() >= 980;
  const out = () => { signOut(); router.push('/login'); };
  return (
    <RequireUser kind="studio">
      {(user) => (
        <>
          <StudioShell db={db} user={user} wide={wide} onSignOut={out}>
            <Dashboard db={db} user={user} wide={wide} onSignOut={out} />
          </StudioShell>
          <Toast />
        </>
      )}
    </RequireUser>
  );
}
