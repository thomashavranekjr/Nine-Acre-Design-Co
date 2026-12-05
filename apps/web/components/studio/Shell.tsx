'use client';
// Studio chrome: dark sidebar (projects rail, or a project's page tree) + main column.
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft, LockSimple, Plus, SignOut } from '@phosphor-icons/react';
import { dirtyPages, pageStatus, pagesOf, type DB, type Page, type Project, type User } from '@nineacre/db';
import { Avatar, StatusDot, STATUS, cx } from '@/components/ui';

export const groupPages = (pages: Page[]) => {
  const groups: { label: string; items: Page[] }[] = [];
  pages.forEach((p) => { let g = groups.find((x) => x.label === p.group); if (!g) groups.push((g = { label: p.group, items: [] })); g.items.push(p); });
  return groups;
};

export function Mono({ p, size = 24, radius = 7 }: { p: Project; size?: number; radius?: number }) {
  return <span className="flex shrink-0 items-center justify-center font-semibold text-white" style={{ width: size, height: size, borderRadius: radius, background: p.accent, fontSize: Math.round(size * 0.33) }}>{p.mono}</span>;
}

export function StudioShell({ db, user, project, currentPageId, onPage, onAddPage, onSignOut, children, wide }: {
  db: DB; user: User; project?: Project; currentPageId?: string; onPage?: (slug: string) => void; onAddPage?: (group: string) => void;
  onSignOut: () => void; children: ReactNode; wide: boolean;
}) {
  return (
    <div className="flex min-h-dvh items-start bg-white font-normal text-ink">
      {wide && (
        <aside aria-label="Studio navigation" className="sticky top-0 flex h-dvh w-[248px] shrink-0 flex-col gap-6 overflow-y-auto overscroll-contain bg-deep px-3 py-5 text-fg-rail [scrollbar-width:thin]">
          <div className="flex items-center justify-between gap-2 px-2">
            <Link href="/studio" aria-label="All projects"><Image src="/assets/logo-cream.png" alt="Nine Acre Design Co." width={90} height={26} className="h-[24px] w-auto" /></Link>
            <span className="label rounded-pill bg-mist/15 px-[9px] pb-[3px] pt-1 text-[9px] tracking-[.2em] text-mist">Studio</span>
          </div>

          {!project && (
            <nav aria-label="Projects" className="flex flex-col gap-px">
              <RailLabel>Projects</RailLabel>
              {db.projects.map((p) => (
                <Link key={p.id} href={`/studio/${p.id}`} className="flex items-center gap-2.5 rounded-[10px] px-2 py-[7px] text-[13px] text-frost transition-colors hover:bg-white/6 hover:text-white">
                  <Mono p={p} size={22} radius={6} /><span className="min-w-0 flex-1 truncate">{p.short}</span>
                  {dirtyPages(db, p.id).length > 0 && <span title="Unpublished changes" className="size-1.5 rounded-full bg-status-changes" />}
                </Link>
              ))}
            </nav>
          )}

          {project && (
            <>
              <div className="flex flex-col gap-3 px-2">
                <Link href="/studio" className="flex items-center gap-1.5 self-start text-[12px] text-mist transition-colors hover:text-white"><ArrowLeft size={12} />All projects</Link>
                <div className="flex items-center gap-2.5">
                  <Mono p={project} size={32} radius={9} />
                  <div className="flex min-w-0 flex-col"><span className="truncate text-[13.5px] font-semibold text-white">{project.short}</span><span className="truncate text-[11.5px] text-mist">{project.engagement}</span></div>
                </div>
              </div>
              <nav aria-label="Project pages" className="flex flex-col gap-4">
                {groupPages(pagesOf(db, project.id)).map((g) => (
                  <div key={g.label} className="group/g flex flex-col gap-px">
                    <div className="flex items-center justify-between pr-1">
                      <RailLabel>{g.label}</RailLabel>
                      <button type="button" onClick={() => onAddPage?.(g.label)} aria-label={`Add a page to ${g.label}`} title="Add page"
                        className="-mt-1.5 rounded-md p-1 text-status-internal opacity-0 transition hover:bg-white/8 hover:text-white focus-visible:opacity-100 group-hover/g:opacity-100"><Plus size={12} /></button>
                    </div>
                    {g.items.map((p) => {
                      const on = p.id === currentPageId, s = pageStatus(p);
                      return (
                        <button key={p.id} type="button" aria-current={on ? 'page' : undefined} onClick={() => onPage?.(p.slug)}
                          className={cx('flex items-center gap-2.5 rounded-[10px] px-2 py-[7px] text-left text-[13px] transition-colors', on ? 'bg-white/10 font-medium text-white' : 'text-fg-rail hover:bg-white/6 hover:text-white')}>
                          <StatusDot status={s} /><span className="min-w-0 flex-1 truncate">{p.label}</span>
                          {s === 'internal' && <LockSimple size={11} className="text-status-internal" aria-label="Internal only" />}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </nav>
              <div className="mt-auto flex flex-wrap gap-x-3 gap-y-1.5 px-2">
                {(['published', 'changes', 'draft', 'internal'] as const).map((k) => <span key={k} className="flex items-center gap-1.5 text-[11px] text-status-internal"><StatusDot status={k} size={6} />{STATUS[k].label.replace('Unpublished changes', 'Changes').replace('Internal only', 'Internal')}</span>)}
              </div>
            </>
          )}

          <div className={cx('flex items-center gap-2.5 border-t border-white/8 px-2 pt-4', !project && 'mt-auto')}>
            <Avatar user={user} size={26} />
            <span className="min-w-0 flex-1 truncate text-[12.5px] text-frost">{user.name}</span>
            <button type="button" onClick={onSignOut} aria-label="Sign out" title="Sign out" className="rounded-lg p-1.5 text-mist transition-colors hover:bg-white/8 hover:text-white"><SignOut size={15} /></button>
          </div>
        </aside>
      )}
      <main className={cx('flex min-w-0 flex-1 flex-col pb-20', wide ? 'px-[clamp(28px,3.4vw,56px)]' : 'px-4', !project && (wide ? 'pt-10' : 'pt-4'))}>{children}</main>
    </div>
  );
}

const RailLabel = ({ children }: { children: ReactNode }) => <span className="label px-2 pb-1.5 text-[9px] tracking-[.22em] text-status-internal">{children}</span>;
