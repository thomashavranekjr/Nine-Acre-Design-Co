'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Plus, SignOut, UsersThree } from '@phosphor-icons/react';
import { dirtyPages, openReviews, pageStatus, pagesOf, userById, type DB, type Project, type User } from '@nineacre/db';
import { Avatar, Eyebrow, Segmented, StatusDot, cx, primaryBtn } from '@/components/ui';
import { firstName, shortDate, when } from '@/lib/format';
import { NewProjectModal } from './NewProject';
import { Mono } from './Shell';

const phaseLabel = (p: Project) => (p.phase >= p.phases.length ? 'Delivered' : p.phases[p.phase]);
export const PhaseBars = ({ p }: { p: Project }) => (
  <span className="flex gap-[3px]">
    {p.phases.map((n, i) => <span key={n} className="h-1 flex-1 rounded-sm" style={{ background: i < p.phase ? '#44799A' : i === p.phase ? 'linear-gradient(90deg,#44799A 50%,#DDE3E8 50%)' : '#DDE3E8' }} />)}
  </span>
);

const FILTERS: [string, string, (p: Project) => boolean][] = [
  ['all', 'All', (p) => !p.archivedAt],
  ['client', 'Client work', (p) => !p.archivedAt && p.kind === 'Client' && p.phase < p.phases.length],
  ['product', 'Our products', (p) => !p.archivedAt && p.kind !== 'Client'],
  ['delivered', 'Delivered', (p) => !p.archivedAt && p.phase >= p.phases.length],
  ['archived', 'Archived', (p) => !!p.archivedAt],
];

// Two columns on phones, four in a row from md; hairlines between cells, no boxes.
const KPI_CELL = ['', 'border-l pl-5', 'border-t md:border-t-0 md:border-l md:pl-5', 'border-l border-t pl-5 md:border-t-0'];

export function Dashboard({ db, user, wide, onSignOut }: { db: DB; user: User; wide: boolean; onSignOut: () => void }) {
  const [filt, setFilt] = useState('all');
  const [creating, setCreating] = useState(false);
  const hour = new Date().getHours();
  const weekAgo = Date.now() - 7 * 86400e3;
  const publishedThisWeek = db.pages.reduce((t, p) => t + p.versions.filter((v) => Date.parse(v.publishedAt) >= weekAgo).length, 0);
  const active = db.projects.filter((p) => !p.archivedAt);
  const kpis: [number, string][] = [
    [active.length, 'Active projects'],
    [active.reduce((t, p) => t + dirtyPages(db, p.id).length, 0), 'Pages with unpublished work'],
    [active.reduce((t, p) => t + openReviews(db, p.id).length, 0), 'Open client reviews'],
    [publishedThisWeek, 'Published this week'],
  ];
  const ready = active.flatMap((p) => dirtyPages(db, p.id).map((pg) => ({ p, pg }))).sort((a, b) => b.pg.draft.updatedAt.localeCompare(a.pg.draft.updatedAt)).slice(0, 5);
  const clientAct = db.activity.filter((a) => userById(db, a.actorId)?.kind === 'client').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const rowCols = wide ? 'minmax(0,2.4fr) 1.3fr 1fr 1fr 1fr 96px' : 'minmax(0,1fr)';
  const shown = db.projects.filter(FILTERS.find((f) => f[0] === filt)![2]);

  return (
    <section className="flex flex-col gap-10">
      {!wide && (
        <div className="-mx-4 flex flex-col gap-4 border-b border-line px-4 pb-4">
          <div className="flex items-center justify-between gap-3">
            <Image src="/logo-nineacre-blue.svg" alt="Nine Acre Design Co." width={96} height={24} className="h-6 w-auto" />
            <span className="flex items-center gap-2">
              <span className="label rounded-pill bg-ink px-[9px] pb-[3px] pt-1 text-[9px] tracking-[.2em] text-mist">Studio</span>
              <Link href="/studio/team" aria-label="Studio team" title="Team" className="flex size-8 items-center justify-center rounded-pill text-fg-muted shadow-ring"><UsersThree size={15} /></Link>
              <button type="button" onClick={onSignOut} aria-label="Sign out" title="Sign out" className="flex items-center gap-1.5 rounded-pill py-1 pl-1 pr-2.5 text-xs text-fg-muted shadow-ring"><Avatar user={user} size={24} /><SignOut size={13} /></button>
            </span>
          </div>
          <div className="-mx-4 flex gap-1.5 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none]">
            {active.map((p) => (
              <Link key={p.id} href={`/studio/${p.id}`} className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-pill bg-white py-1.5 pl-1.5 pr-3 text-[12.5px] font-medium text-ink shadow-ring">
                <Mono p={p} size={22} radius={11} />{p.short}{dirtyPages(db, p.id).length > 0 && <span className="size-1.5 rounded-full bg-status-changes" />}
              </Link>
            ))}
          </div>
        </div>
      )}

      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="flex flex-col gap-2">
          <Eyebrow>Studio · Internal</Eyebrow>
          <h1 className="font-display-72 text-[clamp(32px,3.4vw,46px)] leading-[1.05] tracking-[-.025em]">Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, {firstName(user.name)}.</h1>
          <span className="text-[14px] text-fg-muted">Build in private. Publish when it’s ready. Clients only ever see published work.</span>
        </div>
        <button type="button" onClick={() => setCreating(true)} className={cx(primaryBtn, 'px-5 py-[11px] text-[13.5px]')}><Plus size={14} weight="bold" />New project</button>
      </header>

      <dl className="grid grid-cols-2 border-y border-line md:grid-cols-4">
        {kpis.map(([n, l], i) => (
          <div key={l} className={cx('flex flex-col gap-1.5 border-line py-5', KPI_CELL[i])}>
            <dd className="font-display-72 text-[38px] leading-none tracking-[-.03em] tabular-nums">{n}</dd>
            <dt className="text-[12.5px] text-fg-muted">{l}</dt>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold">Projects</h2>
          <div className="-mx-4 flex w-[calc(100%+2rem)] overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:w-auto sm:px-0">
            <Segmented className="shrink-0" label="Filter projects" value={filt} onChange={setFilt}
              options={FILTERS.map(([k, l, f]) => [k, <>{l}<span className="tabular-nums opacity-50">{db.projects.filter(f).length}</span></>] as const)} />
          </div>
        </div>
        <div className="flex flex-col">
          {wide && <div className="label grid gap-4 border-b border-line px-3 pb-2.5 text-[9.5px] tracking-[.18em] text-fg-subtle" style={{ gridTemplateColumns: rowCols }}><span>Project</span><span>Phase</span><span>Unpublished</span><span>Client reviews</span><span>Last published</span><span>Team</span></div>}
          {shown.map((p) => {
            const n = dirtyPages(db, p.id).length, rev = openReviews(db, p.id).length;
            const last = pagesOf(db, p.id).flatMap((pg) => pg.versions.map((v) => v.publishedAt)).sort().at(-1);
            return (
              <Link key={p.id} href={`/studio/${p.id}`} className="grid items-center gap-x-4 gap-y-2.5 border-b border-line-soft px-3 py-3.5 text-ink transition-colors last:border-b-0 hover:bg-wash" style={{ gridTemplateColumns: rowCols }}>
                <span className="flex min-w-0 items-center gap-3"><Mono p={p} size={34} radius={10} /><span className="flex min-w-0 flex-col gap-0.5"><span className="truncate text-[14px] font-semibold">{p.name}</span><span className="truncate text-[12.5px] text-fg-muted">{p.engagement}{p.kind !== 'Client' ? ' · Nine Acre product' : ''}</span></span></span>
                <span className="flex flex-col gap-1.5"><span className="text-[13px]">{phaseLabel(p)}</span><PhaseBars p={p} /></span>
                {wide ? (
                  <>
                    <span className={cx('text-[13px] tabular-nums', n ? 'font-medium text-tint-amber-fg' : 'text-fg-subtle')}>{n ? `${n} ${n === 1 ? 'page' : 'pages'}` : '—'}</span>
                    <span className={cx('text-[13px] tabular-nums', rev ? 'text-ink' : 'text-fg-subtle')}>{rev ? `${rev} open` : '—'}</span>
                    <span className="text-[13px] text-fg-3">{last ? shortDate(last) : '—'}</span>
                    <span className="flex pl-1.5">{p.members.slice(0, 4).map((m) => { const u = userById(db, m.userId); return u ? <span key={u.id} className="-ml-1.5"><Avatar user={u} size={24} ring="0 0 0 2px #FFFFFF" /></span> : null; })}</span>
                  </>
                ) : (
                  <span className="flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-fg-muted">
                    {n > 0 && <span className="font-medium text-tint-amber-fg">{n} unpublished</span>}
                    <span>{rev ? `${rev} open reviews` : 'No open reviews'}</span>
                    {last && <span>Published {shortDate(last)}</span>}
                  </span>
                )}
              </Link>
            );
          })}
          {!shown.length && <span className="px-3 py-6 text-[13px] text-fg-muted">No projects here.</span>}
        </div>
      </div>

      <div className="grid gap-x-12 gap-y-10 [grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))]">
        <div className="flex flex-col">
          <h2 className="border-b border-line pb-3 text-[15px] font-semibold">Ready to publish</h2>
          {ready.map(({ p, pg }) => (
            <Link key={pg.id} href={`/studio/${p.id}?page=${pg.slug}`} className="group flex items-center gap-3 border-b border-line-soft py-3 text-ink">
              <StatusDot status={pageStatus(pg)} /><span className="min-w-0 flex-1 truncate text-[13.5px] group-hover:text-primary">{pg.label} <span className="text-fg-subtle">· {p.short}</span></span><span className="text-xs text-fg-subtle">{when(pg.draft.updatedAt)}</span>
            </Link>
          ))}
          {!ready.length && <span className="py-3 text-[13px] text-fg-muted">Everything client-visible is published.</span>}
        </div>
        <div className="flex flex-col">
          <h2 className="border-b border-line pb-3 text-[15px] font-semibold">Client activity</h2>
          {clientAct.map((a) => {
            const u = userById(db, a.actorId)!, p = db.projects.find((x) => x.id === a.projectId)!;
            return (
              <Link key={a.id} href={`/studio/${p.id}`} className="group flex items-start gap-3 border-b border-line-soft py-3 text-ink">
                <Avatar user={u} size={24} /><span className="flex min-w-0 flex-1 flex-col gap-0.5"><span className="text-[13.5px] group-hover:text-primary">{a.text}</span><span className="text-xs text-fg-subtle">{p.short} · {when(a.createdAt)}</span></span>
              </Link>
            );
          })}
          {!clientAct.length && <span className="py-3 text-[13px] text-fg-muted">No client activity yet.</span>}
        </div>
      </div>
      {creating && <NewProjectModal db={db} user={user} onClose={() => setCreating(false)} />}
    </section>
  );
}
