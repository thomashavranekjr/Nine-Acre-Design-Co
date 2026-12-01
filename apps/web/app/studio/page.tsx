'use client';
import { useRouter } from 'next/navigation';
import { RequireUser } from '@/components/auth';
import { useWidth } from '@/components/portal/PortalView';
import { Dashboard } from '@/components/studio/Dashboard';
import { StudioShell } from '@/components/studio/Shell';
import { Toast } from '@/components/ui';
import { signOut, useDB } from '@/lib/store';

// Studio (internal). Design: design/Portal Studio - Internal.dc.html
export default function StudioHome() {
  const db = useDB();
  const router = useRouter();
  const wide = useWidth() >= 980;
  return (
    <RequireUser kind="studio">
      {(user) => (
        <>
          <StudioShell db={db} user={user} wide={wide} onSignOut={() => { signOut(); router.push('/login'); }}>
            <Dashboard db={db} user={user} wide={wide} />
          </StudioShell>
          <Toast />
        </>
      )}
    </RequireUser>
  );
}
