'use client';
// The client portal (spec §1 "external view"). Everything it shows comes from the client*
// access functions in @nineacre/db, so it can only ever contain published Versions. Studio's
// "Client preview" renders this same component with `embedded`, viewing as a client user.
import Image from 'next/image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useActiveInView, useWidth } from '@/lib/hooks';
import { ArrowsLeftRight, CaretDown, Check, SidebarSimple, SignOut, ChatCircle } from '@phosphor-icons/react';
import {
  addComment, canDecideReviews, clientActivity, clientElements, clientComments, clientPages, clientReviews, decideReview, projectsFor, userById,
  type ClientPage, type ReviewStatus, type User,
} from '@nineacre/db';
import { pageIcon } from '@/components/icons';
import { Avatar, Eyebrow, cx, field } from '@/components/ui';
import { act, now, useDB } from '@/lib/store';
import * as ops from '@/lib/ops';
import { firstName, shortDate, when } from '@/lib/format';
import { BlockView, Card, HeroBlock, ActivityBlock, TeamBlock, ReviewCards, type BlockCtx } from '@/components/blocks/blocks';

export { useWidth } from '@/lib/hooks';

export interface PortalProps {
  viewer: User;
  projectId: string;
  slug: string;
  navigate: (slug: string) => void;
  switchProject?: (id: string) => void;
  onSignOut?: () => void;
  /** Rendered inside Studio's Client preview frame. */
  embedded?: boolean;
}

export function PortalView({ viewer, projectId, slug, navigate, switchProject, onSignOut, embedded }: PortalProps) {
  const db = useDB();
  const vw = useWidth();
  // Read the saved collapsed state on first render (client-only), so the sidebar never
  // opens and animates shut on load.
  const [navC, setNavC] = useState(() => !embedded && typeof window !== 'undefined' && localStorage.getItem('naPortalNavC') === '1');
  const [swOpen, setSwOpen] = useState(false);
  const pillRow = useActiveInView<HTMLDivElement>(slug);
  // New page → back to the top (not on first render, so a reload keeps its position).
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!embedded) window.scrollTo({ top: 0 });
  }, [slug, projectId, embedded]);

  const project = db.projects.find((p) => p.id === projectId)!;
  const pages = clientPages(db, viewer, projectId);
  const reviews = clientReviews(db, viewer, projectId).sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1));
  const pending = reviews.filter((r) => r.status === 'open').length;
  const cur: ClientPage | undefined = pages.find((p) => p.slug === slug) ?? pages[0];
  const wide = embedded ? vw >= 1240 : vw >= 960;
  const membership = project.members.find((m) => m.userId === viewer.id);

  const ctx: BlockCtx = {
    project, viewer, reviews, activity: clientActivity(db, viewer, projectId), people: (id) => userById(db, id),
    canDecide: canDecideReviews(db, viewer, projectId), wide: vw >= 1180 && !embedded, elements: clientElements(db, viewer, projectId),
    decide: (id: string, s: ReviewStatus) => act((d) => decideReview(d, id, s, viewer.id, now()), s === 'open' ? 'Moved back to open' : s === 'approved' ? 'Approved · the Nine Acre team has been notified' : 'Change request sent to the Nine Acre team', ops.decideReview(id, s)),
    goto: navigate,
  };

  const groups: { label: string; items: ClientPage[] }[] = [];
  pages.forEach((p) => { let g = groups.find((x) => x.label === p.group); if (!g) groups.push((g = { label: p.group, items: [] })); g.items.push(p); });
  const myProjects = projectsFor(db, viewer);
  const delivered = project.phase >= project.phases.length;

  const content = (() => {
    if (!cur) return <Card><span className="text-sm text-fg-muted">Nothing has been published here yet.</span></Card>;
    const has = (t: string) => cur.blocks.some((b) => b.type === t);
    if (cur.slug === 'overview' || has('hero')) {
      return (
        <>
          {has('hero') && <HeroBlock ctx={ctx} />}
          {reviews.length > 0 && (
            <Card span={8} title="Awaiting your review" aside={`${pending} open`}>
              <ReviewCards ctx={ctx} flat items={reviews.filter((r) => r.status === 'open').slice(0, 2)} cols={vw < 640 ? 'minmax(0,1fr)' : 'repeat(2,minmax(0,1fr))'} />
            </Card>
          )}
          {has('activity') && <ActivityBlock ctx={ctx} span={reviews.length ? 4 : 12} />}
          {has('team') && <TeamBlock ctx={ctx} />}
        </>
      );
    }
    if (has('review')) {
      return <Card className="p-0"><ReviewCards ctx={ctx} items={reviews} cols="repeat(auto-fill,minmax(min(100%,300px),1fr))" /></Card>;
    }
    return cur.blocks.map((b) => <BlockView key={b.id} b={b} ctx={ctx} />);
  })();

  const title = !cur ? project.name : cur.slug === 'overview' ? `Welcome back, ${firstName(viewer.name).replace('Dr. ', '')}.` : cur.blocks[0]?.type === 'readout' ? cur.blocks[0].title : cur.label;
  const meta = cur ? [...(cur.meta ?? []), `Updated ${shortDate(cur.publishedAt)}`] : [];

  const exp = !navC;
  const sidebar = (
    <aside aria-label="Portal navigation"
      className={cx('z-5 flex shrink-0 flex-col rounded-xl bg-white shadow-panel transition-[width] duration-300', embedded ? 'sticky top-0 my-3 ml-3 max-h-[calc(100%-24px)]' : 'sticky top-3 my-3 ml-3 h-[calc(100dvh-24px)]')}
      style={{ width: exp ? 276 : 76 }}>
      <div className={cx('flex min-h-[30px] items-center gap-2', exp ? 'justify-between py-5 pl-5 pr-3.5' : 'justify-center px-3 pb-3.5 pt-5')}>
        {exp && <Image src="/logo-nineacre-blue.svg" alt="Nine Acre Design Co." width={110} height={28} className="h-7 w-auto" />}
        <button type="button" onClick={() => { const v = !navC; setNavC(v); if (!embedded) localStorage.setItem('naPortalNavC', v ? '1' : '0'); }} aria-label={exp ? 'Collapse sidebar' : 'Expand sidebar'} aria-expanded={exp}
          className="flex size-8 items-center justify-center rounded-[9px] text-fg-muted transition hover:bg-surface hover:text-ink"><SidebarSimple size={18} /></button>
      </div>
      <div className="relative px-3 pb-3">
        <button type="button" onClick={() => myProjects.length > 1 && setSwOpen((o) => !o)} aria-expanded={swOpen} title={project.name}
          className={cx('flex w-full items-center gap-3 rounded-[14px] bg-surface text-left transition hover:bg-[#ECF0F3]', exp ? 'p-2.5' : 'justify-center p-1.5')}>
          <span className="label flex size-10 shrink-0 items-center justify-center rounded-[11px] bg-white text-[11px] tracking-[.06em] shadow-[0_0_0_1px_rgba(34,49,61,.08),0_2px_6px_rgba(34,49,61,.08)]" style={{ color: project.accent }}>{project.mono}</span>
          {exp && <span className="flex min-w-0 flex-1 flex-col gap-0.5"><span className="truncate text-[13.5px] font-semibold">{project.name}</span><span className="truncate text-[11.5px] text-fg-muted">{project.engagement}</span></span>}
          {exp && myProjects.length > 1 && <CaretDown size={12} className={cx('text-fg-subtle transition-transform', swOpen && 'rotate-180')} />}
        </button>
        {swOpen && (
          <div className="absolute left-3 top-[calc(100%-6px)] z-10 w-[252px] rounded-[14px] bg-white p-1.5 shadow-pop">
            <span className="label block px-2.5 pb-1.5 pt-2 text-[9px] tracking-[.22em] text-fg-subtle">Your projects</span>
            {myProjects.map((p) => (
              <button key={p.id} type="button" onClick={() => { setSwOpen(false); switchProject?.(p.id); }} className={cx('flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-[9px] text-left hover:bg-surface', p.id === projectId && 'bg-wash-4')}>
                <span className="label flex size-7 shrink-0 items-center justify-center rounded-lg bg-white text-[9px] shadow-[0_0_0_1px_rgba(34,49,61,.1)]" style={{ color: p.accent }}>{p.mono}</span>
                <span className="flex min-w-0 flex-1 flex-col"><span className="text-[13px] font-medium">{p.name}</span><span className="text-[11px] text-fg-muted">{p.engagement}</span></span>
                {p.id === projectId && <Check size={13} className="text-primary" />}
              </button>
            ))}
          </div>
        )}
      </div>
      <nav className={cx('flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-3 pb-3 pt-1', exp ? 'gap-[18px]' : 'gap-2.5')}>
        {groups.map((g) => (
          <div key={g.label} className="flex flex-col gap-0.5">
            {exp ? <span className="label whitespace-nowrap px-2.5 pb-1.5 text-[9px] tracking-[.22em] text-fg-faint">{g.label}</span> : <span className="mx-2.5 mb-2 h-px bg-line" />}
            {g.items.map((p) => {
              const on = p.id === cur?.id, badge = p.slug === 'reviews' ? pending : 0, Ic = pageIcon(p.slug, p.icon);
              return (
                <button key={p.id} type="button" onClick={() => navigate(p.slug)} aria-current={on ? 'page' : undefined} aria-label={p.label} title={p.label}
                  className={cx('flex items-center gap-[11px] rounded-[10px] px-2.5 py-2 text-left text-[13.5px] transition hover:bg-surface hover:text-ink', exp ? 'justify-start' : 'justify-center', on ? 'bg-wash-4 font-semibold text-ink shadow-[inset_0_0_0_1px_rgba(68,121,154,.12)]' : 'font-medium text-fg-3')}>
                  <span className={cx('relative flex size-6 shrink-0 items-center justify-center rounded-[7px] transition', on ? 'bg-primary text-white' : 'bg-wash-2 text-fg-muted')}>
                    <Ic size={14} weight={on ? 'bold' : 'regular'} />
                    {badge > 0 && !exp && <span className="absolute -right-[3px] -top-[3px] size-[9px] rounded-full bg-primary shadow-[0_0_0_2px_#FFFFFF]" />}
                  </span>
                  {exp && <span className="min-w-0 flex-1 truncate">{p.label}</span>}
                  {badge > 0 && exp && <span className="flex h-5 min-w-5 items-center justify-center rounded-pill bg-primary px-1.5 text-[11px] font-semibold text-white">{badge}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="flex flex-col gap-2.5 border-t border-line p-3">
        {exp && (
          <div className="flex flex-col gap-2 px-2 pb-1.5 pt-1">
            <div className="flex items-baseline justify-between text-xs"><span className="font-semibold">{delivered ? 'Delivered' : `${project.phases[project.phase]} · ${project.phaseState}`}</span><span className="text-fg-muted">Phase {Math.min(project.phase + 1, project.phases.length)} of {project.phases.length}</span></div>
            <div className="grid grid-cols-4 gap-1">{project.phases.map((n, i) => <div key={n} className="h-1 rounded-sm" style={{ background: i < project.phase ? '#44799A' : i === project.phase ? 'linear-gradient(90deg,#44799A 55%,#DDE3E8 55%)' : '#DDE3E8' }} />)}</div>
            <span className="text-[11.5px] text-fg-muted">{delivered ? `Live at ${project.domain}` : `Deploys to ${project.domain} at launch`}</span>
          </div>
        )}
        <div className={cx('flex items-center gap-2.5 px-1.5 py-1', !exp && 'justify-center')}>
          <Avatar user={viewer} size={32} />
          {exp && <span className="flex min-w-0 flex-1 flex-col"><span className="truncate text-[13px] font-medium">{viewer.name}</span><span className="text-[11px] text-fg-muted">{viewer.title ?? membership?.role}</span></span>}
          {exp && onSignOut && <button type="button" onClick={onSignOut} className="flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs text-fg-muted hover:bg-surface hover:text-ink"><SignOut size={13} />Sign out</button>}
        </div>
      </div>
    </aside>
  );

  const mobileBar = (
    <div className={cx('z-5 flex flex-col gap-2.5 bg-surface/90 px-4 pt-3 backdrop-blur-md', embedded ? '' : 'sticky top-0')}>
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={() => { if (myProjects.length > 1 && switchProject) { const i = myProjects.findIndex((p) => p.id === projectId); switchProject(myProjects[(i + 1) % myProjects.length]!.id); } }}
          className="flex min-w-0 items-center gap-2.5 rounded-xl bg-white py-1.5 pl-1.5 pr-3 shadow-[0_0_0_1px_rgba(34,49,61,.06),0_4px_14px_-6px_rgba(34,49,61,.2)]">
          <span className="label flex size-[30px] shrink-0 items-center justify-center rounded-lg bg-surface text-[9.5px]" style={{ color: project.accent }}>{project.mono}</span>
          <span className="truncate text-[13px] font-semibold">{project.short}</span>
          {myProjects.length > 1 && <ArrowsLeftRight size={12} className="text-fg-subtle" />}
        </button>
        {onSignOut && <button type="button" onClick={onSignOut} className="text-[12.5px] text-fg-muted">Sign out</button>}
      </div>
      <div ref={pillRow} className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-2.5 [scrollbar-width:none]">
        {pages.map((p) => {
          const on = p.id === cur?.id, badge = p.slug === 'reviews' ? pending : 0;
          return (
            <button key={p.id} type="button" aria-current={on ? 'page' : undefined} onClick={() => navigate(p.slug)} className={cx('flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill px-3 py-2 text-[13px] font-medium', on ? 'bg-ink text-white shadow-[0_6px_16px_-8px_rgba(34,49,61,.5)]' : 'bg-white text-ink shadow-[0_0_0_1px_rgba(34,49,61,.07)]')}>
              {p.label}
              {badge > 0 && <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-pill bg-primary px-[5px] text-[10.5px] text-white">{badge}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className={cx('flex items-start bg-surface text-ink', embedded ? 'min-h-[620px] rounded-[20px]' : 'min-h-dvh')} onPointerDown={(e) => { if (swOpen && !(e.target as HTMLElement).closest('aside')) setSwOpen(false); }}>
      {wide && sidebar}
      <main className={cx('flex min-w-0 flex-1 flex-col gap-[22px]', wide ? 'px-[clamp(24px,3vw,44px)] pb-16 pt-5' : 'pb-14')}>
        {!wide && mobileBar}
        <div className={cx('flex flex-wrap items-center justify-between gap-4', !wide && 'px-4')}>
          <div className="flex min-w-0 items-center gap-2 text-[12.5px] text-fg-subtle">
            <span>{project.short}</span><span className="text-[#C6CED5]">/</span><span>{cur?.group}</span><span className="text-[#C6CED5]">/</span><span className="font-medium text-ink">{cur?.label}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="flex items-center gap-2 rounded-pill bg-white px-3 py-[7px] text-xs text-fg-3 shadow-[0_0_0_1px_rgba(34,49,61,.06),0_2px_6px_-2px_rgba(34,49,61,.1)]">
              <span className={cx('size-[7px] rounded-full', delivered ? 'bg-status-published shadow-[0_0_0_3px_rgba(63,155,110,.18)]' : 'bg-[#E0A93B] shadow-[0_0_0_3px_rgba(224,169,59,.18)]')} />
              {delivered ? 'Delivered' : `${project.phases[project.phase]} · ${project.phaseState}`}
            </span>
            <div className="flex pl-2">{project.team.slice(0, 3).map((t) => { const u = userById(db, t.userId); return u ? <span key={u.id} className="-ml-2"><Avatar user={u} size={30} ring="0 0 0 2px #F4F6F7" /></span> : null; })}</div>
          </div>
        </div>
        <div key={cur?.id} className={cx('flex animate-[naFade_.4s_cubic-bezier(.2,.8,.2,1)] flex-col gap-[22px]', !wide && 'px-4')}>
          <header className="flex max-w-[760px] flex-col gap-2.5">
            <Eyebrow>{cur?.group}</Eyebrow>
            <h1 className="font-display-72 text-[clamp(34px,3.6vw,52px)] leading-[1.04] tracking-[-.03em] text-balance">{title}</h1>
            {cur?.intro && cur.slug !== 'overview' && <p className="max-w-[62ch] text-[15.5px] leading-[1.65] text-[#5A6873] text-pretty">{cur.intro}</p>}
            {cur && cur.slug !== 'overview' && <div className="flex flex-wrap gap-x-[18px] gap-y-1.5 pt-1 text-[12.5px] text-fg-subtle">{meta.map((m) => <span key={m}>{m}</span>)}</div>}
          </header>
          <div className="grid grid-cols-12 items-start gap-4 [grid-auto-flow:dense]">{content}</div>
          {cur && cur.slug !== 'overview' && <Comments db={db} viewer={viewer} projectId={projectId} page={cur} />}
        </div>
      </main>
    </div>
  );
}

function Comments({ db, viewer, projectId, page }: { db: ReturnType<typeof useDB>; viewer: User; projectId: string; page: ClientPage }): ReactNode {
  const [body, setBody] = useState('');
  const list = clientComments(db, viewer, projectId, page.id);
  const post = () => { if (act((d) => addComment(d, { projectId, pageId: page.id, authorId: viewer.id, body, visibility: 'client', now: now() }), 'Comment posted', ops.addComment)) setBody(''); };
  return (
    <section className="flex max-w-[760px] flex-col gap-3 rounded-lg bg-white p-5 shadow-soft md:px-6">
      <div className="flex items-baseline justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold"><ChatCircle size={16} />Comments</span>
        <span className="text-xs text-fg-subtle">Shared with your team and Nine Acre</span>
      </div>
      {list.map((c) => {
        const a = userById(db, c.authorId);
        return (
          <div key={c.id} className="flex gap-3 border-t border-line pt-3">
            {a && <Avatar user={a} size={28} />}
            <div className="flex min-w-0 flex-col gap-0.5"><span className="text-[12.5px]"><strong className="font-semibold">{a?.name}</strong> <span className="text-fg-subtle">· {when(c.createdAt)}</span></span><span className="text-[13.5px] leading-[1.55] text-fg-2">{c.body}</span></div>
          </div>
        );
      })}
      <div className="flex gap-2">
        <input value={body} onChange={(e) => setBody(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && post()} placeholder={`Comment on ${page.label}…`}
          className={cx(field, 'min-w-0 flex-1')} />
        <button type="button" onClick={post} disabled={!body.trim()} className="rounded-[10px] bg-ink px-4 text-[13px] font-medium text-white disabled:bg-line-control">Post</button>
      </div>
    </section>
  );
}
