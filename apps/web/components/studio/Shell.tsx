'use client';
// Studio chrome: dark sidebar (projects rail, or a project's page tree) + main column.
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { ArrowLeft, LockSimple, Plus, SignOut, UsersThree } from '@phosphor-icons/react';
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

/** A page's new place in the nav: its section, and the index within it to insert at. */
type Slot = { group: string; index: number };
export type Arrangement = { id: string; group: string }[];

export function StudioShell({ db, user, project, currentPageId, onPage, onAddPage, onArrange, onRenamePage, onRenameGroup, onSignOut, children, wide, current }: {
  db: DB; user: User; project?: Project; currentPageId?: string;
  /** A Studio-wide page that's open (highlights its link). */
  current?: 'team'; onPage?: (slug: string) => void; onAddPage?: (group: string) => void;
  /** Drag and drop (or Alt+↑/↓) in the page tree: every page of the project, in its new order. */
  onArrange?: (arrangement: Arrangement) => void;
  onRenamePage?: (pageId: string, label: string) => void;
  onRenameGroup?: (from: string, to: string) => void;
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
              {db.projects.filter((p) => !p.archivedAt).map((p) => (
                <Link key={p.id} href={`/studio/${p.id}`} className="flex items-center gap-2.5 rounded-[10px] px-2 py-[7px] text-[13px] text-frost transition-colors hover:bg-white/6 hover:text-white">
                  <Mono p={p} size={22} radius={6} /><span className="min-w-0 flex-1 truncate">{p.short}</span>
                  {dirtyPages(db, p.id).length > 0 && <span title="Unpublished changes" className="size-1.5 rounded-full bg-status-changes" />}
                </Link>
              ))}
              <Link href="/studio/team" aria-current={current === 'team' ? 'page' : undefined}
                className={cx('mt-3 flex items-center gap-2.5 rounded-[10px] px-2 py-[7px] text-[13px] transition-colors', current === 'team' ? 'bg-white/10 font-medium text-white' : 'text-frost hover:bg-white/6 hover:text-white')}>
                <span className="flex size-[22px] items-center justify-center"><UsersThree size={15} /></span>Team
              </Link>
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
              {/* Archived projects are read-only: the tree just navigates. */}
              {project.archivedAt ? <PageTree key={project.id} db={db} project={project} currentPageId={currentPageId} onPage={onPage} /> : (
                <PageTree key={project.id} db={db} project={project} currentPageId={currentPageId} onPage={onPage} onAddPage={onAddPage}
                  onArrange={onArrange} onRenamePage={onRenamePage} onRenameGroup={onRenameGroup} />
              )}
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

function PageTree({ db, project, currentPageId, onPage, onAddPage, onArrange, onRenamePage, onRenameGroup }: {
  db: DB; project: Project; currentPageId?: string; onPage?: (slug: string) => void; onAddPage?: (group: string) => void;
  onArrange?: (a: Arrangement) => void; onRenamePage?: (pageId: string, label: string) => void; onRenameGroup?: (from: string, to: string) => void;
}) {
  const real = groupPages(pagesOf(db, project.id));
  // A new section exists only here until a page is dropped or added into it: sections are the
  // pages' group label, so an empty one has nothing to save (and goes away on reload).
  const [pending, setPending] = useState<string[]>([]);
  const isNew = (label: string) => !real.some((g) => g.label === label);
  const groups = [...real, ...pending.filter(isNew).map((label) => ({ label, items: [] as Page[] }))];
  const [adding, setAdding] = useState(false);
  /** A section name that's free, or null (after saying why). */
  const freeName = (v: string, current?: string) => {
    const name = v.trim();
    if (!name || name === current) return null;
    if (groups.some((g) => g.label === name)) { say(`There’s already a section called “${name}”`); return null; }
    return name;
  };
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<Slot | null>(null);
  const [editing, setEditing] = useState<string | null>(null); // 'page:<id>' or 'group:<label>'
  const rows = useRef(new Map<string, HTMLButtonElement>());

  /** Move a page to a slot (index counted without the page itself) and save the new order. */
  const move = (id: string, to: Slot) => {
    const rest = groups.map((g) => ({ label: g.label, items: g.items.filter((p) => p.id !== id).map((p) => p.id) }));
    const g = rest.find((x) => x.label === to.group);
    if (!g || !onArrange) return;
    g.items.splice(Math.max(0, Math.min(to.index, g.items.length)), 0, id);
    const next = rest.flatMap((x) => x.items.map((pid) => ({ id: pid, group: x.label })));
    const before = groups.flatMap((x) => x.items.map((p) => ({ id: p.id, group: x.label })));
    if (next.some((a, i) => a.id !== before[i]!.id || a.group !== before[i]!.group)) onArrange(next);
  };

  /** Alt+↑/↓: one step, crossing into the neighbouring section at its edge. */
  const nudge = (id: string, dir: -1 | 1) => {
    const gi = groups.findIndex((g) => g.items.some((p) => p.id === id)), g = groups[gi]!;
    const i = g.items.findIndex((p) => p.id === id);
    const j = i + dir;
    if (j >= 0 && j < g.items.length) move(id, { group: g.label, index: j });
    else { const n = groups[gi + dir]; if (n) move(id, { group: n.label, index: dir < 0 ? n.items.length : 0 }); }
  };
  // Keep focus on the row that moved, so Alt+↑/↓ can be pressed repeatedly.
  const refocus = useRef<string | null>(null);
  useEffect(() => { if (refocus.current) { rows.current.get(refocus.current)?.focus(); refocus.current = null; } });

  const slotFor = (e: DragEvent, group: string, index: number) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { group, index: e.clientY > r.top + r.height / 2 ? index + 1 : index };
  };
  const end = () => { setDrag(null); setOver(null); };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    if (drag && over) {
      // Slots were counted with the dragged page still in place; drop it from the count.
      const g = groups.find((x) => x.label === over.group)!, from = g.items.findIndex((p) => p.id === drag);
      move(drag, { group: over.group, index: from >= 0 && from < over.index ? over.index - 1 : over.index });
    }
    end();
  };

  return (
    <nav aria-label="Project pages" className="flex flex-col gap-4" onDragEnd={end}>
      {groups.map((g) => (
        <div key={g.label} className="group/g flex flex-col gap-px">
          <div className="flex items-center justify-between pr-1"
            onDragOver={(e) => { if (!drag) return; e.preventDefault(); setOver({ group: g.label, index: 0 }); }} onDrop={drop}>
            {editing === 'group:' + g.label ? (
              <InlineName value={g.label} label="Section name" className="label mx-1 mb-1 text-[9px] tracking-[.22em]"
                onDone={(v) => {
                  setEditing(null);
                  if (!isNew(g.label)) { if (v !== g.label) onRenameGroup?.(g.label, v); return; }
                  const name = freeName(v, g.label);
                  if (name) setPending((ps) => ps.map((x) => (x === g.label ? name : x)));
                }} />
            ) : (
              <span onDoubleClick={() => onRenameGroup && setEditing('group:' + g.label)}><RailLabel>{g.label}</RailLabel></span>
            )}
            {onAddPage && <button type="button" onClick={() => onAddPage(g.label)} aria-label={`Add a page to ${g.label}`} title="Add page"
              className="-mt-1.5 rounded-md p-1 text-status-internal opacity-0 transition hover:bg-white/8 hover:text-white focus-visible:opacity-100 group-hover/g:opacity-100"><Plus size={12} /></button>}
          </div>
          {g.items.length === 0 && (
            <div onDragOver={(e) => { if (!drag) return; e.preventDefault(); setOver({ group: g.label, index: 0 }); }} onDrop={drop}
              className={cx('mx-2 rounded-[10px] border border-dashed px-2 py-[7px] text-[12px] transition-colors', drag && over?.group === g.label ? 'border-mist text-frost' : 'border-white/12 text-status-internal')}>
              Drag pages here
            </div>
          )}
          {g.items.map((p, i) => {
            const on = p.id === currentPageId, s = pageStatus(p), edit = editing === 'page:' + p.id;
            const line = over && drag && over.group === g.label && (over.index === i ? 'top' : over.index === i + 1 && i === g.items.length - 1 ? 'bottom' : null);
            return (
              <div key={p.id} className={cx('relative', drag === p.id && 'opacity-40')} draggable={!!onArrange && !edit}
                onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', p.label); setDrag(p.id); }}
                onDragOver={(e) => { if (!drag) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setOver(slotFor(e, g.label, i)); }} onDrop={drop}>
                {line && <span aria-hidden className={cx('pointer-events-none absolute inset-x-2 z-10 h-0.5 rounded-full bg-mist', line === 'top' ? '-top-px' : '-bottom-px')} />}
                {edit ? (
                  <div className="flex items-center gap-2.5 rounded-[10px] bg-white/10 px-2 py-[5px]">
                    <StatusDot status={s} />
                    <InlineName value={p.label} label="Page name" className="text-[13px] font-medium"
                      onDone={(v) => { setEditing(null); if (v !== p.label) onRenamePage?.(p.id, v); rows.current.get(p.id)?.focus(); }} />
                  </div>
                ) : (
                  <button ref={(el) => { if (el) rows.current.set(p.id, el); else rows.current.delete(p.id); }}
                    type="button" aria-current={on ? 'page' : undefined} onClick={() => onPage?.(p.slug)}
                    onDoubleClick={() => onRenamePage && setEditing('page:' + p.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'F2' && onRenamePage) { e.preventDefault(); setEditing('page:' + p.id); }
                      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && onArrange) { e.preventDefault(); refocus.current = p.id; nudge(p.id, e.key === 'ArrowUp' ? -1 : 1); }
                    }}
                    className={cx('flex w-full items-center gap-2.5 rounded-[10px] px-2 py-[7px] text-left text-[13px] transition-colors', on ? 'bg-white/10 font-medium text-white' : 'text-fg-rail hover:bg-white/6 hover:text-white')}>
                    <StatusDot status={s} /><span className="min-w-0 flex-1 truncate">{p.label}</span>
                    {s === 'internal' && <LockSimple size={11} className="text-status-internal" aria-label="Internal only" />}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ))}
      {onArrange && (adding ? (
        <InlineName value="" label="New section name" className="label mx-1 text-[9px] tracking-[.22em]"
          onDone={(v) => { setAdding(false); const name = v.trim() && freeName(v); if (name) setPending((ps) => [...ps, name]); }} />
      ) : (
        <button type="button" onClick={() => setAdding(true)}
          className="flex items-center gap-1.5 self-start rounded-md px-2 py-1 text-[12px] text-status-internal transition-colors hover:bg-white/6 hover:text-white">
          <Plus size={12} />New section
        </button>
      ))}
    </nav>
  );
}

/** Rename in place: Enter or leaving the field saves, Escape cancels. */
function InlineName({ value, label, className, onDone }: { value: string; label: string; className?: string; onDone: (v: string) => void }) {
  const [v, setV] = useState(value);
  const done = useRef(false);
  const finish = (x: string) => { if (done.current) return; done.current = true; onDone(x.trim() || value); };
  return (
    <input autoFocus aria-label={label} value={v} onChange={(e) => setV(e.target.value)} onFocus={(e) => e.target.select()}
      onBlur={() => finish(v)}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); finish(v); } if (e.key === 'Escape') { e.preventDefault(); finish(value); } }}
      className={cx('min-w-0 flex-1 rounded-md bg-transparent px-1 -mx-1 text-white outline-none ring-1 ring-mist/60 focus:ring-mist', className)} />
  );
}

const RailLabel = ({ children }: { children: ReactNode }) => <span className="label px-2 pb-1.5 text-[9px] tracking-[.22em] text-status-internal">{children}</span>;
