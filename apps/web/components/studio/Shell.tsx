'use client';
// Studio chrome: dark sidebar (projects rail, or a project's page tree) + main column.
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft, Plus, SignOut } from '@phosphor-icons/react';
import { dirtyPages, pageStatus, pagesOf, type DB, type Page, type Project, type User } from '@nineacre/db';
import { Avatar, StatusDot, STATUS, cx } from '@/components/ui';
import { say } from '@/lib/store';

export const groupPages = (pages: Page[]) => {
  const groups: { label: string; items: Page[] }[] = [];
  pages.forEach((p) => { let g = groups.find((x) => x.label === p.group); if (!g) groups.push((g = { label: p.group, items: [] })); g.items.push(p); });
  return groups;
};

export function Mono({ p, size = 24, radius = 7 }: { p: Project; size?: number; radius?: number }) {
  return <span className="flex shrink-0 items-center justify-center font-semibold text-white" style={{ width: size, height: size, borderRadius: radius, background: p.accent, fontSize: Math.round(size * 0.33) }}>{p.mono}</span>;
}

const NAV = ['Projects', 'Activity', 'People', 'Page templates', 'Settings'];

export function StudioShell({ db, user, project, currentPageId, onPage, onAddPage, onSignOut, children, wide }: {
  db: DB; user: User; project?: Project; currentPageId?: string; onPage?: (slug: string) => void; onAddPage?: (group: string) => void;
  onSignOut: () => void; children: ReactNode; wide: boolean;
}) {
  return (
    <div className="flex min-h-dvh items-start bg-surface font-normal text-ink">
      {wide && (
        <aside aria-label="Studio navigation" className="sticky top-0 flex h-dvh w-[264px] shrink-0 flex-col gap-[22px] overflow-y-auto bg-deep px-3.5 py-5 text-fg-rail">
          <div className="flex items-center justify-between gap-2 px-1.5">
            <Link href="/studio" aria-label="All projects"><Image src="/assets/logo-cream.png" alt="Nine Acre Design Co." width={90} height={26} className="h-[26px] w-auto" /></Link>
            <span className="label rounded-pill bg-mist/15 px-[9px] pb-[3px] pt-1 text-[9px] tracking-[.2em] text-mist">Studio</span>
          </div>

          {!project && (
            <>
              <nav className="flex flex-col gap-0.5">
                {NAV.map((l, i) => (
                  <button key={l} type="button" aria-current={i === 0 ? 'page' : undefined} onClick={() => i && say(`${l} is part of the build spec`)}
                    className={cx('flex items-center gap-2.5 rounded-[10px] px-2.5 py-[9px] text-left text-[13.5px] font-medium hover:bg-white/5', i === 0 ? 'bg-white/8 text-white' : 'text-fg-rail')}>
                    <span className={cx('size-1.5 rounded-full', i === 0 ? 'bg-mist' : 'bg-transparent')} />{l}
                  </button>
                ))}
              </nav>
              <div className="flex flex-col gap-0.5">
                <span className="label px-2.5 pb-1.5 text-[9px] tracking-[.22em] text-status-internal">Active projects</span>
                {db.projects.map((p) => (
                  <Link key={p.id} href={`/studio/${p.id}`} className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-[7px] text-[13px] text-frost hover:bg-white/5 hover:text-white">
                    <Mono p={p} /><span className="min-w-0 flex-1 truncate">{p.short}</span>
                    {dirtyPages(db, p.id).length > 0 && <span title="Unpublished changes" className="size-1.5 rounded-full bg-status-changes" />}
                  </Link>
                ))}
              </div>
            </>
          )}

          {project && (
            <>
              <Link href="/studio" className="flex items-center gap-1.5 self-start px-1.5 text-[12.5px] text-mist hover:text-white"><ArrowLeft size={13} />All projects</Link>
              <div className="flex items-center gap-3 rounded-[14px] bg-white/5 p-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,.06)]">
                <Mono p={project} size={36} radius={10} />
                <div className="flex min-w-0 flex-col gap-0.5"><span className="truncate text-[13.5px] font-semibold text-white">{project.short}</span><span className="text-[11.5px] text-mist">{project.engagement}</span></div>
              </div>
              <nav aria-label="Project pages" className="flex flex-col gap-4">
                {groupPages(pagesOf(db, project.id)).map((g) => (
                  <div key={g.label} className="flex flex-col gap-0.5">
                    <span className="label px-2.5 pb-1.5 text-[9px] tracking-[.22em] text-status-internal">{g.label}</span>
                    {g.items.map((p) => {
                      const on = p.id === currentPageId, s = pageStatus(p);
                      return (
                        <button key={p.id} type="button" aria-current={on ? 'page' : undefined} onClick={() => onPage?.(p.slug)}
                          className={cx('flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13px] font-medium hover:bg-white/7', on ? 'bg-white/10 text-white' : 'text-fg-rail')}>
                          <StatusDot status={s} /><span className="min-w-0 flex-1 truncate">{p.label}</span>
                          {s === 'internal' && <span className="label text-[8px] tracking-[.16em] text-status-internal">INT</span>}
                        </button>
                      );
                    })}
                    <button type="button" onClick={() => onAddPage?.(g.label)} className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-[7px] text-left text-[12.5px] text-status-internal hover:bg-white/5 hover:text-white"><Plus size={11} />Add page</button>
                  </div>
                ))}
              </nav>
              <div className="mt-auto flex flex-col gap-2 rounded-xl bg-white/4 p-3">
                <span className="label text-[9px] tracking-[.2em] text-status-internal">Status key</span>
                {(['published', 'changes', 'draft', 'internal'] as const).map((k) => <span key={k} className="flex items-center gap-2 text-xs text-fg-rail"><StatusDot status={k} />{STATUS[k].label}</span>)}
              </div>
            </>
          )}

          <div className={cx('flex items-center gap-2.5 px-1.5', !project && 'mt-auto')}>
            <Avatar user={user} size={28} />
            <span className="min-w-0 flex-1 truncate text-[12.5px] text-frost">{user.name}</span>
            <button type="button" onClick={onSignOut} aria-label="Sign out" title="Sign out" className="rounded-lg p-1.5 text-mist hover:bg-white/5 hover:text-white"><SignOut size={15} /></button>
          </div>
        </aside>
      )}
      <main className={cx('flex min-w-0 flex-1 flex-col gap-[22px] pb-16', wide ? 'px-[clamp(24px,3vw,44px)]' : 'px-4', !project && 'pt-8')}>{children}</main>
    </div>
  );
}
