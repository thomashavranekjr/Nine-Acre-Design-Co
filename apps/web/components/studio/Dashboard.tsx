'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Plus, SignOut } from '@phosphor-icons/react';
import { dirtyPages, openReviews, pageStatus, pagesOf, userById, type DB, type Project, type User } from '@nineacre/db';
import { Avatar, Eyebrow, StatusDot, cx } from '@/components/ui';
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
  ['all', 'All', () => true],
  ['client', 'Client work', (p) => p.kind === 'Client' && p.phase < p.phases.length],
  ['product', 'Our products', (p) => p.kind !== 'Client'],
  ['delivered', 'Delivered', (p) => p.phase >= p.phases.length],
];

export function Dashboard({ db, user, wide, onSignOut }: { db: DB; user: User; wide: boolean; onSignOut: () => void }) {
  const [filt, setFilt] = useState('all');
  const [creating, setCreating] = useState(false);
  const hour = new Date().getHours();
  const weekAgo = Date.now() - 7 * 86400e3;
  const publishedThisWeek = db.pages.reduce((t, p) => t + p.versions.filter((v) => Date.parse(v.publishedAt) >= weekAgo).length, 0);
  const kpis: [number, string][] = [
    [db.projects.length, 'Active projects'],
    [db.projects.reduce((t, p) => t + dirtyPages(db, p.id).length, 0), 'Pages with unpublished work'],
    [db.projects.reduce((t, p) => t + openReviews(db, p.id).length, 0), 'Open client reviews'],
    [publishedThisWeek, 'Published this week'],
  ];
  const ready = db.projects.flatMap((p) => dirtyPages(db, p.id).map((pg) => ({ p, pg }))).sort((a, b) => b.pg.draft.updatedAt.localeCompare(a.pg.draft.updatedAt)).slice(0, 5);
  const clientAct = db.activity.filter((a) => userById(db, a.actorId)?.kind === 'client').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const rowCols = wide ? 'minmax(0,2.4fr) 1.4fr 1fr 1fr 1.1fr 92px' : 'minmax(0,1fr)';

  return (
    <section className="flex flex-col gap-[26px]">
      {!wide && (
        <>
          <div className="flex items-center justify-between gap-3">
            <Image src="/logo-nineacre-blue.svg" alt="Nine Acre Design Co." width={96} height={24} className="h-6 w-auto" />
            <span className="flex items-center gap-2">
              <span className="label rounded-pill bg-ink px-[9px] pb-[3px] pt-1 text-[9px] tracking-[.2em] text-mist">Studio</span>
              <button type="button" onClick={onSignOut} aria-label="Sign out" title="Sign out" className="flex items-center gap-1.5 rounded-pill py-1 pl-1 pr-2.5 text-xs text-fg-muted shadow-ring"><Avatar user={user} size={24} /><SignOut size={13} /></button>
            </span>
          </div>
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 py-0.5 [scrollbar-width:none]">
            {db.projects.map((p) => (
              <Link key={p.id} href={`/studio/${p.id}`} className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-pill bg-white py-1.5 pl-1.5 pr-3 text-[12.5px] font-medium text-ink shadow-ring">
                <Mono p={p} size={22} radius={11} />{p.short}{dirtyPages(db, p.id).length > 0 && <span className="size-1.5 rounded-full bg-status-changes" />}
              </Link>
            ))}
          </div>
        </>
      )}
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="flex flex-col gap-2.5">
          <Eyebrow>Studio · Internal</Eyebrow>
          <h1 className="font-display-72 text-[clamp(34px,3.6vw,48px)] leading-[1.05] tracking-[-.025em]">Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, {firstName(user.name)}.</h1>
          <span className="text-[14.5px] text-fg-muted">Build in private. Publish when it’s ready. Clients only ever see published work.</span>
        </div>
        <button type="button" onClick={() => setCreating(true)} className="flex items-center gap-1.5 rounded-pill bg-primary px-5 py-3 text-sm font-medium text-white shadow-cta hover:bg-primary-hover"><Plus size={15} weight="bold" />New project</button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:[grid-template-columns:repeat(auto-fit,minmax(170px,1fr))]">
        {kpis.map(([n, l]) => <div key={l} className="flex flex-col gap-1.5 rounded-[16px] bg-white px-5 py-[18px] shadow-soft"><span className="font-display-72 text-4xl leading-none tracking-[-.03em] tabular-nums">{n}</span><span className="text-[13px] text-fg-muted">{l}</span></div>)}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map(([k, l, f]) => (
          <button key={k} type="button" aria-pressed={filt === k} onClick={() => setFilt(k)} className={cx('whitespace-nowrap rounded-pill px-3.5 py-2 text-[13px] font-medium', filt === k ? 'bg-ink text-white' : 'bg-white text-ink shadow-ring')}>
            {l} <span className="tabular-nums opacity-60">{db.projects.filter(f).length}</span>
          </button>
        ))}
      </div>
      <div className="overflow-hidden rounded-lg bg-white shadow-card">
        {wide && <div className="label grid gap-4 border-b border-line px-[22px] py-3.5 text-[9.5px] tracking-[.18em] text-fg-subtle" style={{ gridTemplateColumns: rowCols }}><span>Project</span><span>Phase</span><span>Unpublished</span><span>Client reviews</span><span>Last published</span><span>Team</span></div>}
        {db.projects.filter(FILTERS.find((f) => f[0] === filt)![2]).map((p) => {
          const n = dirtyPages(db, p.id).length, rev = openReviews(db, p.id).length;
          const last = pagesOf(db, p.id).flatMap((pg) => pg.versions.map((v) => v.publishedAt)).sort().at(-1);
          return (
            <Link key={p.id} href={`/studio/${p.id}`} className="grid items-center gap-x-4 gap-y-3 border-t border-line-soft px-[22px] py-4 text-ink transition-colors hover:bg-[#F8FAFB]" style={{ gridTemplateColumns: rowCols }}>
              <span className="flex min-w-0 items-center gap-3"><Mono p={p} size={38} radius={11} /><span className="flex min-w-0 flex-col gap-0.5"><span className="truncate text-[14.5px] font-semibold">{p.name}</span><span className="text-[12.5px] text-fg-muted">{p.engagement} · {p.kind}</span></span></span>
              <span className="flex flex-col gap-1.5"><span className="text-[13px]">{phaseLabel(p)}</span><PhaseBars p={p} /></span>
              <span className="flex items-center gap-2 text-[13px]"><span className={cx('rounded-pill px-[9px] py-[3px] font-semibold tabular-nums', n ? 'bg-tint-amber text-tint-amber-fg' : 'bg-tint-gray text-fg-muted')}>{n}</span>{n === 1 ? 'page' : 'pages'}</span>
              <span className="text-[13px] text-fg-3">{!wide && <span className="text-fg-subtle">Client reviews · </span>}{rev ? `${rev} open` : 'None open'}</span>
              <span className="text-[13px] text-fg-3">{!wide && <span className="text-fg-subtle">Last published · </span>}{last ? shortDate(last) : '—'}</span>
              <span className="flex pl-1.5">{p.members.slice(0, 4).map((m) => { const u = userById(db, m.userId); return u ? <span key={u.id} className="-ml-1.5"><Avatar user={u} size={26} ring="0 0 0 2px #FFFFFF" /></span> : null; })}</span>
            </Link>
          );
        })}
      </div>
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))]">
        <div className="flex flex-col gap-1 rounded-lg bg-white px-6 py-[22px] shadow-soft">
          <span className="pb-2 text-sm font-semibold">Ready to publish</span>
          {ready.map(({ p, pg }) => (
            <Link key={pg.id} href={`/studio/${p.id}?page=${pg.slug}`} className="flex items-center gap-3 border-t border-line-soft py-[11px] text-ink hover:text-primary">
              <StatusDot status={pageStatus(pg)} /><span className="flex-1 text-[13.5px]">{pg.label} <span className="text-fg-subtle">· {p.short}</span></span><span className="text-xs text-fg-subtle">{when(pg.draft.updatedAt)}</span>
            </Link>
          ))}
          {!ready.length && <span className="border-t border-line-soft py-3 text-[13px] text-fg-muted">Everything client-visible is published.</span>}
        </div>
        <div className="flex flex-col gap-1 rounded-lg bg-white px-6 py-[22px] shadow-soft">
          <span className="pb-2 text-sm font-semibold">Client activity</span>
          {clientAct.map((a) => {
            const u = userById(db, a.actorId)!, p = db.projects.find((x) => x.id === a.projectId)!;
            return (
              <Link key={a.id} href={`/studio/${p.id}`} className="flex items-start gap-3 border-t border-line-soft py-[11px] text-ink hover:text-primary">
                <Avatar user={u} size={26} /><span className="flex flex-1 flex-col gap-0.5"><span className="text-[13.5px]">{a.text}</span><span className="text-xs text-fg-subtle">{p.short} · {when(a.createdAt)}</span></span>
              </Link>
            );
          })}
        </div>
      </div>
      {creating && <NewProjectModal db={db} user={user} onClose={() => setCreating(false)} />}
    </section>
  );
}
