'use client';
import { useRouter } from 'next/navigation';
import { RequireUser } from '@/components/auth';
import { useWidth } from '@/lib/hooks';
import { StudioShell } from '@/components/studio/Shell';
import { Team } from '@/components/studio/Team';
import { Toast } from '@/components/ui';
import { signOut, useDB } from '@/lib/store';

// The studio team: Owners and Editors (migration 20261210…).
export default function StudioTeam() {
  const db = useDB();
  const router = useRouter();
  const wide = useWidth() >= 980;
  const out = () => { signOut(); router.push('/login'); };
  return (
    <RequireUser kind="studio">
      {(user) => (
        <>
          <StudioShell db={db} user={user} wide={wide} onSignOut={out} current="team">
            <Team db={db} user={user} wide={wide} />
          </StudioShell>
          <Toast />
        </>
      )}
    </RequireUser>
  );
}
