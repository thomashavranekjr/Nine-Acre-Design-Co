'use client';
// Sign-in. With Supabase configured: Google, Microsoft (when switched on for the project) and
// an emailed sign-in link. Without it: the ILLUSTRATIVE demo picker (pick who to be).
// Studio people land in /studio, clients in their portal.
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ArrowRight, ArrowCounterClockwise } from '@phosphor-icons/react';
import { projectsFor, type User } from '@nineacre/db';
import { Avatar, Eyebrow, Toast } from '@/components/ui';
import { resetDemo, signIn, useDB, useHydrated } from '@/lib/store';
import { supabaseConfigured } from '@/lib/supabase/config';
import { SignIn } from './SignIn';

export default function Login() {
  return supabaseConfigured ? <SignIn /> : <DemoLogin />;
}

function DemoLogin() {
  const db = useDB();
  const ready = useHydrated();
  const router = useRouter();
  const go = (u: User) => {
    signIn(u.id);
    router.push(u.kind === 'studio' ? '/studio' : `/portal/${projectsFor(db, u)[0]?.id ?? ''}`);
  };
  const studio = db.users.filter((u) => u.kind === 'studio');
  const clients = db.users.filter((u) => u.kind === 'client' && projectsFor(db, u).length);

  const Person = ({ u }: { u: User }) => {
    const projects = projectsFor(db, u);
    const role = u.kind === 'studio' ? db.projects[0]?.members.find((m) => m.userId === u.id)?.role : projects[0]?.members.find((m) => m.userId === u.id)?.role;
    return (
      <button type="button" onClick={() => go(u)} className="group flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-wash-2">
        <Avatar user={u} size={34} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[13.5px] font-medium text-ink">{u.name}</span>
          <span className="truncate text-xs text-fg-muted">
            {u.kind === 'studio' ? `${role} · all projects` : `${role} · ${projects.map((p) => p.short).join(', ')}`}
          </span>
        </span>
        <ArrowRight size={16} className="text-fg-faint transition group-hover:translate-x-0.5 group-hover:text-primary" />
      </button>
    );
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface p-5">
      <div className="flex w-[min(460px,100%)] flex-col gap-6 rounded-xl bg-white p-7 shadow-card">
        <Image src="/logo-nineacre-blue.svg" alt="Nine Acre Design Co." width={140} height={34} className="h-8 w-auto self-start" priority />
        <div className="flex flex-col gap-2">
          <Eyebrow>Demo sign-in</Eyebrow>
          <h1 className="font-display-72 text-[32px] leading-[1.08] tracking-[-.02em]">Who are you signing in as?</h1>
          <p className="text-[13px] leading-relaxed text-fg-muted">
            Illustrative only: no passwords. Studio accounts open the internal Studio; client accounts open their portal and only ever see published work.
          </p>
        </div>
        {ready && (
          <>
            <section className="flex flex-col gap-1">
              <Eyebrow className="px-3 pb-1 text-fg-subtle">Nine Acre studio</Eyebrow>
              {studio.map((u) => <Person key={u.id} u={u} />)}
            </section>
            <section className="flex flex-col gap-1">
              <Eyebrow className="px-3 pb-1 text-fg-subtle">Clients</Eyebrow>
              {clients.map((u) => <Person key={u.id} u={u} />)}
            </section>
          </>
        )}
        <button type="button" onClick={resetDemo} className="flex items-center gap-1.5 self-start text-xs text-fg-subtle hover:text-ink">
          <ArrowCounterClockwise size={13} /> Reset demo data
        </button>
      </div>
      <Toast />
    </main>
  );
}
