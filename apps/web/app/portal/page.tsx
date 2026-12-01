'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { projectsFor } from '@nineacre/db';
import { RequireUser } from '@/components/auth';
import { useDB } from '@/lib/store';

/** /portal → the signed-in client's first project. */
export default function PortalHome() {
  const db = useDB();
  const router = useRouter();
  return <RequireUser kind="client">{(u) => <Go to={`/portal/${projectsFor(db, u)[0]?.id ?? ''}`} router={router} />}</RequireUser>;
}
function Go({ to, router }: { to: string; router: ReturnType<typeof useRouter> }) {
  useEffect(() => router.replace(to), [to, router]);
  return null;
}
