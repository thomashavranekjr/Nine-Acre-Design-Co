'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Archive, ArrowDown, ArrowLeft, ArrowUp, ArrowCounterClockwise, Check, LockSimple, DotsSixVertical, Eye, Minus, Palette, Plus, Trash, UsersThree, X, DownloadSimple, PaperPlaneTilt, UploadSimple,
} from '@phosphor-icons/react';
import {
  BLOCK_LABELS, addBlock, addComment, blockChange, changeSummary, clientMembers, clientPages, deleteTime, dirtyPages, hiddenPageCount,
  deleteProject, editBlock, invite, latestVersion, logTime, moveBlock, pageStatus, pagesOf, publish, removeBlock, renamePage, republish, setBlockFile, setProjectArchived, setRequestApproval, studioStaff,
  setVisibility, setWelcome, canDecideReviews, userById, WELCOME_NOTE_MAX, type Block, type BlockType, type ClientRole, type DB, type Page, type Project, type TimeEntry, type User,
} from '@nineacre/db';
import { addableBlocks } from '@nineacre/blocks';
import { BLOCK_ICON, BLOCK_TONE } from '@/components/icons';
import { PortalView } from '@/components/portal/PortalView';
import { WelcomeDialog } from '@/components/portal/Welcome';
import { ActivityBlock, BlockView, Card, Ed, HeroBlock, ReviewCards, TeamBlock, type BlockCtx } from '@/components/blocks/blocks';
import { BrandElementsModal } from './BrandElements';
import { Avatar, Eyebrow, Modal, ModalHead, STATUS, SectionLabel, Segmented, StatusDot, Switch, cx, field, ghostBtn, primaryBtn, quietBtn, secondaryBtn } from '@/components/ui';
import { Mono } from './Shell';
import { act, now, say } from '@/lib/store';
import { FILE_ACCEPT, discardPageFile, uploadPageFile } from '@/lib/files';
import * as ops from '@/lib/ops';
import { useActiveInView, useElementWidth } from '@/lib/hooks';
import { firstName, plural, shortDate, when } from '@/lib/format';

export type Mode = 'edit' | 'preview' | 'time';

export function ProjectEditor({ db, user, project, page, mode, setMode, goPage, wide, xl, thread, openThread }: {
  db: DB; user: User; project: Project; page: Page; mode: Mode; setMode: (m: Mode) => void; goPage: (slug: string) => void; wide: boolean; xl: boolean;
  /** A client comment thread to open in Client preview (from the studio's comment email). */
  thread?: string;
  openThread: (id: string) => void;
}) {
  const [pubOpen, setPubOpen] = useState(false);
  const [accOpen, setAccOpen] = useState(false);
  const [brandOpen, setBrandOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);
  const archived = !!project.archivedAt, owner = studioStaff(db).get(user.id) === 'Owner';
  const archive = (on: boolean) => {
    if (on && !confirm(`Archive ${project.name}? It becomes read-only for everyone until it’s unarchived. Clients can still open its published pages.`)) return;
    act((d) => setProjectArchived(d, project.id, on, user.id, now()), on ? `${project.short} archived` : `${project.short} unarchived`, ops.setProjectArchived(project.id, on));
  };
  const dirty = dirtyPages(db, project.id);
  const pages = pagesOf(db, project.id);
  const pillRow = useActiveInView<HTMLDivElement>(page.id);
  const brandCount = db.elements.filter((e) => e.projectId === project.id && e.status !== 'superseded').length;
  const modes = <Segmented label="View" value={mode} onChange={setMode} className={wide ? undefined : 'w-full'}
    options={[['edit', 'Edit'], ['preview', 'Client preview'], ['time', 'Time']] as const} />;

  return (
    <div className="flex flex-col gap-8">
      <div className={cx('sticky top-0 z-20 flex flex-col gap-3 border-b border-line bg-white/92 py-3 backdrop-blur-md', wide ? '-mx-[clamp(28px,3.4vw,56px)] px-[clamp(28px,3.4vw,56px)]' : '-mx-4 px-4')}>
        <div className="flex items-center justify-between gap-3">
          {wide ? (
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[12.5px] text-fg-subtle">
              <a href="/studio" className="hover:text-ink">Projects</a><span className="text-line-off">/</span><span className="truncate">{project.short}</span><span className="text-line-off">/</span>
              <span className="truncate font-medium text-ink">{mode === 'time' ? 'Time' : page.label}</span>
            </nav>
          ) : (
            <a href="/studio" aria-label="All projects" className="-ml-1 flex min-w-0 items-center gap-2 rounded-pill py-1 pl-1 pr-2 text-[13.5px] font-semibold">
              <ArrowLeft size={15} className="shrink-0 text-fg-muted" /><Mono p={project} size={24} radius={7} /><span className="hidden truncate min-[480px]:inline">{project.short}</span>
            </a>
          )}
          <div className="flex shrink-0 items-center gap-1">
            {wide && <span className="mr-2">{modes}</span>}
            <button type="button" onClick={() => setBrandOpen(true)} aria-label={`Brand elements, ${brandCount}`} className={quietBtn}><Palette size={15} />{wide && 'Brand'}<Count n={brandCount} /></button>
            <button type="button" onClick={() => setAccOpen(true)} aria-label={`Access, ${project.members.length} people`} className={quietBtn}><UsersThree size={15} />{wide && 'Access'}<Count n={project.members.length} /></button>
            {owner && !archived && <button type="button" onClick={() => archive(true)} aria-label="Archive project" title="Archive project" className={quietBtn}><Archive size={15} />{wide && 'Archive'}</button>}
            {archived ? null : dirty.length ? (
              <button type="button" onClick={() => setPubOpen(true)} className={cx(primaryBtn, 'ml-1')}>
                Publish<span className="min-w-[18px] rounded-pill bg-white/22 px-1.5 text-center text-[11.5px] tabular-nums">{dirty.length}</span>
              </button>
            ) : (
              <button type="button" onClick={() => setPubOpen(true)} className={cx(ghostBtn, 'ml-1 text-fg-3')}><Check size={13} weight="bold" className="text-status-published" />Published</button>
            )}
          </div>
        </div>
        {!wide && modes}
      </div>

      {archived && (
        <div role="status" className="-mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-md bg-ink px-4 py-2.5 text-[13px] text-frost">
          <span className="flex items-center gap-2"><Archive size={15} className="shrink-0 text-mist" />Archived {shortDate(project.archivedAt!)}. Read-only for everyone; clients can still open its published pages.</span>
          {owner ? (
            <span className="flex items-center gap-1">
              <button type="button" onClick={() => archive(false)} className="rounded-pill px-3 py-1.5 font-semibold text-white hover:bg-white/10">Unarchive</button>
              <button type="button" onClick={() => setDelOpen(true)} className="rounded-pill px-3 py-1.5 font-medium text-[#F2B8AE] hover:bg-white/10">Delete project…</button>
            </span>
          ) : <span className="text-mist">An Owner can unarchive it.</span>}
        </div>
      )}

      {!wide && mode !== 'time' && (
        <div ref={pillRow} aria-label="Project pages" className="-mx-4 -mt-4 flex gap-1.5 overflow-x-auto overscroll-x-contain px-4 pb-1 [scrollbar-width:none]">
          {pages.map((p) => (
            <button key={p.id} type="button" aria-current={p.id === page.id ? 'page' : undefined} onClick={() => goPage(p.slug)} className={cx('flex shrink-0 items-center gap-2 whitespace-nowrap rounded-pill px-[13px] py-[7px] text-[12.5px] font-medium', p.id === page.id ? 'bg-ink text-white' : 'bg-white text-ink shadow-ring')}>
              <StatusDot status={pageStatus(p)} />{p.label}
            </button>
          ))}
        </div>
      )}

      {mode === 'edit' && <EditView db={db} user={user} project={project} page={page} xl={xl} preview={() => setMode('preview')} goPage={goPage} openThread={openThread} />}
      {mode === 'preview' && <PreviewView db={db} user={user} project={project} page={page} goPage={goPage} thread={thread} />}
      {mode === 'time' && <TimeView db={db} user={user} project={project} xl={xl} />}

      {pubOpen && <PublishModal db={db} user={user} project={project} onClose={() => setPubOpen(false)} />}
      {brandOpen && <BrandElementsModal db={db} user={user} project={project} page={page} onClose={() => setBrandOpen(false)} />}
      {delOpen && <DeleteProjectModal db={db} user={user} project={project} onClose={() => setDelOpen(false)} />}
      {accOpen && <AccessModal db={db} user={user} project={project} onClose={() => setAccOpen(false)} />}
    </div>
  );
}

const Count = ({ n }: { n: number }) => <span className="text-[11.5px] tabular-nums text-fg-subtle">{n}</span>;

// ---- Edit ----------------------------------------------------------------------------------

const BANNER: Partial<Record<ReturnType<typeof pageStatus>, [string, string]>> = {
  changes: ['', 'bg-tint-amber/70 text-tint-amber-fg'],
  draft: ['Never published. The client can’t see this page yet.', 'bg-wash-2 text-fg-2'],
  internal: ['Internal only. This page is never shown to client accounts, even after publishing.', 'bg-ink text-frost'],
};

/** A draft block in Edit. The Overview pieces have no generic renderer (the portal lays them
 *  out around the page), so they're drawn here with the same components. */
function DraftBlock({ b, ctx }: { b: Block; ctx: BlockCtx }) {
  if (b.type === 'hero') return <HeroBlock ctx={ctx} />;
  if (b.type === 'activity') return <ActivityBlock ctx={ctx} />;
  if (b.type === 'team') return <TeamBlock ctx={ctx} />;
  if (b.type === 'review') return <Card className="p-0"><ReviewCards ctx={ctx} items={ctx.reviews} cols="repeat(auto-fill,minmax(min(100%,300px),1fr))" /></Card>;
  return <BlockView b={b} ctx={ctx} />;
}

function EditView({ db, user, project, page, xl, preview, goPage, openThread }: { db: DB; user: User; project: Project; page: Page; xl: boolean; preview: () => void; goPage: (slug: string) => void; openThread: (id: string) => void }) {
  const [addOpen, setAddOpen] = useState(false);
  const [canvasRef, canvasW] = useElementWidth<HTMLDivElement>();
  // What the client will see once published, plus `edit` for the text the renderers mark editable.
  const ctx: BlockCtx = {
    project, viewer: user, people: (id) => userById(db, id), canDecide: false, decide: () => {}, goto: goPage,
    reviews: db.reviews.filter((r) => r.projectId === project.id),
    activity: db.activity.filter((a) => a.projectId === project.id && a.audience === 'client').sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    elements: db.elements.filter((e) => e.projectId === project.id && e.status === 'confirmed'),
    wide: (canvasW ?? 0) >= 820,
    // Archived projects are read-only: the draft renders as is, with nothing to click or type into.
    edit: project.archivedAt ? undefined : { save: (blockId, change) => act((d) => editBlock(d, page.id, blockId, change, user.id, now()), undefined, ops.saveDraft(page.id)) },
  };
  const [note, setNote] = useState('');
  const addRef = useRef<HTMLDivElement>(null);
  const s = pageStatus(page), v = latestVersion(page);
  const editor = userById(db, page.draft.updatedBy);
  const banner = BANNER[s];
  const notes = db.comments.filter((c) => c.pageId === page.id && c.visibility === 'team');
  // Client comment threads: the open ones, newest activity first. Replies count toward their thread.
  const clientRoots = db.comments.filter((c) => c.pageId === page.id && c.visibility === 'client' && !c.threadId);
  const repliesTo = (id: string) => db.comments.filter((c) => c.threadId === id);
  const lastAt = (id: string) => [db.comments.find((c) => c.id === id)!, ...repliesTo(id)].map((c) => c.createdAt).sort().at(-1)!;
  const openThreads = clientRoots.filter((c) => !c.resolvedAt).sort((a, b) => lastAt(b.id).localeCompare(lastAt(a.id)));
  const resolvedThreads = clientRoots.length - openThreads.length;
  const t = now();
  useEffect(() => {
    if (!addOpen) return;
    const off = (e: MouseEvent) => !addRef.current?.contains(e.target as Node) && setAddOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAddOpen(false);
    document.addEventListener('mousedown', off);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
  }, [addOpen]);

  return (
    <div inert={!!project.archivedAt} className={cx('grid items-start gap-x-10 gap-y-10', xl ? 'grid-cols-[minmax(0,1fr)_300px]' : 'grid-cols-1')}>
      <section aria-label="Page editor" className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <Eyebrow>{page.group}</Eyebrow>
            <span className={cx('flex items-center gap-[7px] rounded-pill px-2.5 py-[3px] text-[11.5px] font-semibold', STATUS[s].chip)}><StatusDot status={s} size={6} />{STATUS[s].label}</span>
          </div>
          <input
            key={page.id} defaultValue={page.label} aria-label="Page title"
            onBlur={(e) => e.target.value !== page.label && act((d) => renamePage(d, page.id, e.target.value, user.id, now()), 'Page renamed', ops.savePage(page.id))}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            className="-mx-2 rounded-md bg-transparent px-2 font-display-72 text-[clamp(32px,3.4vw,46px)] leading-[1.1] tracking-[-.025em] outline-none transition-colors hover:bg-wash focus:bg-wash"
          />
          <span className="text-[13px] text-fg-subtle">{v ? `v${v.n} published · ` : ''}Last edited {when(page.draft.updatedAt)} by {editor ? firstName(editor.name) : '—'}</span>
        </div>
        {banner && (
          <div className={cx('flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-md px-4 py-2.5 text-[13px]', banner[1])}>
            <span>{s === 'changes' ? `The client is seeing v${v!.n}. Your edits stay private until you publish.` : banner[0]}</span>
            <button type="button" onClick={preview} className="flex items-center gap-1.5 font-semibold underline-offset-[3px] hover:underline"><Eye size={14} />See what the client sees</button>
          </div>
        )}

        <div className="flex flex-col">
          <SectionLabel aside={plural(page.draft.blocks.length, 'block')}>Blocks</SectionLabel>
          {/* The draft, rendered with the portal's own renderers; text marked editable saves in place. */}
          <div ref={canvasRef} className="mt-2 flex flex-col gap-7 rounded-xl bg-surface p-[clamp(14px,2.2vw,28px)]">
            {page.draft.blocks.map((b, i) => {
              const ch = blockChange(page, b), Ic = BLOCK_ICON[b.type];
              // File viewer blocks take a dropped file; the rest render as they are.
              const wrap = (body: (slot: React.ReactNode) => React.ReactNode) => b.type === 'viewer' && !project.archivedAt
                ? <ViewerDrop user={user} project={project} page={page} b={b}>{body}</ViewerDrop> : body(null);
              return (
                <div key={b.id} className="group flex min-w-0 flex-col gap-2.5">
                  {wrap((slot) => (
                    <>
                  <div className="flex min-h-7 items-center gap-2 px-1">
                    <span className={cx('flex size-6 shrink-0 items-center justify-center rounded-md', BLOCK_TONE[b.type])}><Ic size={13} /></span>
                    <span className="shrink-0 text-[12px] text-fg-subtle">{BLOCK_LABELS[b.type]}</span>
                    <span className="text-line-off" aria-hidden>·</span>
                    <Ed on className="min-w-0 truncate text-[12.5px] font-semibold text-ink" value={b.title} placeholder="Block title"
                      save={(v) => v && ctx.edit!.save(b.id, { title: v })} />
                    {ch === 'edited' && <span className="whitespace-nowrap rounded-pill bg-tint-amber px-2 py-[3px] text-[10.5px] font-semibold text-tint-amber-fg">Edited</span>}
                    {ch === 'new' && <span className="whitespace-nowrap rounded-pill bg-tint-blue px-2 py-[3px] text-[10.5px] font-semibold text-tint-blue-fg">New</span>}
                    <span className="ml-auto flex items-center gap-2">
                      {slot}
                      <span className="flex gap-0.5 transition-opacity [@media(hover:hover)]:opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
                        <IconBtn label="Move up" disabled={i === 0} onClick={() => act((d) => moveBlock(d, page.id, b.id, -1, user.id, t), undefined, ops.saveDraft(page.id))}><ArrowUp size={14} /></IconBtn>
                        <IconBtn label="Move down" disabled={i === page.draft.blocks.length - 1} onClick={() => act((d) => moveBlock(d, page.id, b.id, 1, user.id, t), undefined, ops.saveDraft(page.id))}><ArrowDown size={14} /></IconBtn>
                        <IconBtn label={`Remove ${b.title}`} danger onClick={() => act((d) => removeBlock(d, page.id, b.id, user.id, t), 'Block removed from the draft', ops.saveDraft(page.id))}><Trash size={14} /></IconBtn>
                      </span>
                    </span>
                  </div>
                  <div className="grid grid-cols-12 items-start gap-4"><DraftBlock b={b} ctx={ctx} /></div>
                    </>
                  ))}
                </div>
              );
            })}
            {!page.draft.blocks.length && <span className="py-6 text-[13px] text-fg-muted">This page is empty. Add a block to start.</span>}
          </div>
          <div ref={addRef} className="relative mt-3">
            <button type="button" onClick={() => setAddOpen((o) => !o)} aria-expanded={addOpen} aria-haspopup="menu" className={cx(quietBtn, '-ml-3 text-primary hover:text-primary-hover', addOpen && 'bg-wash-2')}><Plus size={14} weight="bold" />Add block</button>
            {addOpen && (
              <div role="menu" className="absolute left-0 top-full z-30 mt-2 grid w-[min(520px,calc(100vw-32px))] gap-1 rounded-lg bg-white p-2 shadow-pop [grid-template-columns:repeat(auto-fill,minmax(200px,1fr))]">
                {addableBlocks(project.id).map(({ type: tp, blurb: d }) => {
                  const type = tp as BlockType, Ic = BLOCK_ICON[type];
                  return (
                    <button key={type} type="button" role="menuitem" onClick={() => { act((x) => addBlock(x, page.id, type, user.id, now()), `${BLOCK_LABELS[type]} block added as a draft`, ops.saveDraft(page.id)); setAddOpen(false); }}
                      className="flex items-center gap-2.5 rounded-[10px] p-2 text-left text-[13px] transition-colors hover:bg-wash">
                      <span className={cx('flex size-[30px] shrink-0 items-center justify-center rounded-lg', BLOCK_TONE[type])}><Ic size={15} /></span>
                      <span className="flex flex-col gap-px"><span className="font-medium">{BLOCK_LABELS[type]}</span><span className="text-[11px] text-fg-subtle">{d}</span></span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      <aside aria-label="Page settings" className={cx('flex flex-col gap-7', xl ? 'sticky top-[84px] border-l border-line pl-8' : 'border-t border-line pt-8')}>
        <Section title="Visibility">
          <Segmented label="Visibility" value={page.visibility} onChange={(k) => act((x) => setVisibility(x, page.id, k, user.id), undefined, ops.savePage(page.id))}
            options={[['client', 'Client-visible'], ['internal', <><LockSimple size={12} />Internal</>]] as const} />
          <span className="text-xs leading-normal text-fg-muted">{page.visibility === 'client' ? 'Shown to client roles once published.' : 'Studio team and collaborators only.'}</span>
          {page.visibility === 'client' && (
            <div className="pt-2"><Switch on={page.requestApproval} onChange={(on) => act((x) => setRequestApproval(x, page.id, on, user.id), undefined, ops.savePage(page.id))} label="Request client approval" hint="Adds this page to the client’s Reviews when published." /></div>
          )}
        </Section>

        <Section title="Versions">
          <div className="flex flex-col">
            {s !== 'published' && <VersionRow dot="bg-status-changes" label={s === 'internal' ? 'Working copy · internal' : 'Working draft'} meta={`Edited ${when(page.draft.updatedAt)}`} strong />}
            {[...page.versions].reverse().slice(0, 4).map((ver, i) => (
              <VersionRow key={ver.n} dot={i === 0 ? 'bg-status-published' : 'bg-line-off'} strong={i === 0}
                label={`v${ver.n}${i === 0 ? ' · Live for client' : ''}`}
                meta={i === 0 ? `Published ${when(ver.publishedAt)} by ${firstName(userById(db, ver.publishedBy)?.name ?? '')}${ver.note ? ` · ${ver.note}` : ''}` : 'Superseded'}
                action={i > 0 && page.visibility === 'client' ? <button type="button" onClick={() => act((x) => republish(x, page.id, ver.n, user.id, now()), `Restored v${ver.n} as v${latestVersion(page)!.n + 1}`, ops.republish(page.id, ver.n))} className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-primary hover:bg-wash hover:text-primary-hover"><ArrowCounterClockwise size={12} />Restore</button> : undefined} />
            ))}
            {!page.versions.length && <span className="py-1 text-xs text-fg-subtle">Not published yet.</span>}
          </div>
        </Section>

        {clientRoots.length > 0 && (
          <Section title="Client comments" aside={`${openThreads.length} open`}>
            {openThreads.map((c) => {
              const n = repliesTo(c.id).length, a = c.anchor;
              const on = !a ? 'Whole page' : a.kind === 'text' ? `“${a.quote.exact}”` : a.kind === 'pin' ? `Pin on ${a.item}` : a.kind === 'item' ? a.item : 'A section';
              return (
                <button key={c.id} type="button" onClick={() => openThread(c.id)} className="-mx-2 flex flex-col gap-1 rounded-md px-2 py-2 text-left transition-colors hover:bg-wash">
                  <span className="truncate text-[11.5px] text-fg-subtle">{on}</span>
                  <NoteRow user={userById(db, c.authorId)} body={c.body} at={lastAt(c.id)} />
                  {n > 0 && <span className="pl-[34px] text-[11.5px] font-medium text-primary">{plural(n, 'reply')}</span>}
                </button>
              );
            })}
            {!openThreads.length && <span className="py-1 text-xs text-fg-subtle">All caught up.</span>}
            {resolvedThreads > 0 && <span className="pt-1 text-xs text-fg-subtle">{plural(resolvedThreads, 'resolved thread')} · see them in Client preview</span>}
          </Section>
        )}

        <Section title="Team notes" aside="Never visible to clients">
          {notes.map((c) => <NoteRow key={c.id} user={userById(db, c.authorId)} body={c.body} at={c.createdAt} />)}
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note for the team…" className={field}
            onKeyDown={(e) => { if (e.key === 'Enter' && note.trim() && act((x) => addComment(x, { projectId: project.id, pageId: page.id, authorId: user.id, body: note, visibility: 'team', now: now() }), undefined, ops.addComment)) setNote(''); }} />
        </Section>
      </aside>
    </div>
  );
}

const IconBtn = ({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) => (
  <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick}
    className={cx('flex size-7 items-center justify-center rounded-lg text-fg-faint transition-colors disabled:opacity-30', danger ? 'hover:bg-tint-red hover:text-tint-red-fg' : 'hover:bg-wash-3 hover:text-ink')}>{children}</button>
);

/** Upload (or replace) the file a File viewer block shows: from the button or a drop. The draft
 *  keeps the new file; the client gets it when the page is published. */
function useBlockFile(user: User, project: Project, page: Page, blockId: string) {
  const [busy, setBusy] = useState(false);
  const upload = async (f: File | undefined) => {
    if (!f || busy) return;
    setBusy(true);
    try {
      const file = await uploadPageFile(project.id, page.id, f);
      const saved = act((d) => setBlockFile(d, page.id, blockId, file, user.id, now()), `${f.name} added to the draft`, async (sb, next, prev) => {
        try { await ops.saveDraft(page.id)(sb, next, prev); } catch (e) { void discardPageFile(file.path); throw e; }
      });
      if (!saved) void discardPageFile(file.path);
    } catch (e) {
      say(e instanceof Error ? e.message : 'Couldn’t upload that file');
    } finally {
      setBusy(false);
    }
  };
  return { busy, upload };
}

function FileSlot({ has, busy, upload }: { has: boolean; busy: boolean; upload: (f: File | undefined) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={input} type="file" accept={FILE_ACCEPT} hidden aria-label="Choose a PDF, HTML or PNG file"
        onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className={cx(quietBtn, 'whitespace-nowrap px-2.5 text-primary hover:text-primary-hover disabled:opacity-60')}>
        <UploadSimple size={14} />{busy ? 'Uploading…' : has ? 'Replace' : 'Upload file'}
      </button>
    </>
  );
}

const draggingFiles = (e: React.DragEvent) => e.dataTransfer.types.includes('Files');

/** A File viewer block in the draft: drop a file anywhere on it to upload (or replace) its file. */
function ViewerDrop({ user, project, page, b, children }: { user: User; project: Project; page: Page; b: Block; children: (slot: React.ReactNode) => React.ReactNode }) {
  const { busy, upload } = useBlockFile(user, project, page, b.id);
  const has = !!(b.props as { file?: unknown }).file;
  const depth = useRef(0);
  const [over, setOver] = useState(false);
  const leave = () => { depth.current = 0; setOver(false); };
  return (
    <div className="relative flex min-w-0 flex-col gap-2.5"
      onDragEnter={(e) => { if (!draggingFiles(e)) return; e.preventDefault(); depth.current++; setOver(true); }}
      onDragOver={(e) => { if (!draggingFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = busy ? 'none' : 'copy'; }}
      onDragLeave={(e) => { if (!draggingFiles(e)) return; if (--depth.current <= 0) leave(); }}
      onDrop={(e) => {
        if (!draggingFiles(e)) return;
        e.preventDefault();
        leave();
        const files = [...e.dataTransfer.files];
        if (files.length > 1) say('One file per File viewer: using the first');
        upload(files[0]);
      }}>
      {children(<FileSlot has={has} busy={busy} upload={upload} />)}
      {(over || busy) && (
        <div aria-hidden className={cx('pointer-events-none absolute -inset-2 z-10 flex items-center justify-center rounded-xl border-2 border-dashed border-primary bg-wash-4/90 backdrop-blur-[2px]', busy && !over && 'border-transparent')}>
          <span className="flex items-center gap-2 rounded-pill bg-white px-4 py-2 text-[13px] font-medium text-primary shadow-pop">
            <UploadSimple size={15} weight="bold" />{busy ? 'Uploading…' : has ? 'Drop to replace the file' : 'Drop to upload'}
          </span>
        </div>
      )}
    </div>
  );
}

function Section({ title, aside, children }: { title: string; aside?: string; children: React.ReactNode }) {
  return <div className="flex flex-col gap-3"><SectionLabel aside={aside}>{title}</SectionLabel>{children}</div>;
}

const VersionRow = ({ dot, label, meta, strong, action }: { dot: string; label: string; meta: string; strong?: boolean; action?: React.ReactNode }) => (
  <div className="grid grid-cols-[12px_minmax(0,1fr)_auto] items-start gap-2.5 py-2">
    <span className={cx('mt-[5px] size-2 rounded-full', dot)} />
    <span className="flex flex-col gap-0.5"><span className={cx('text-[13px]', strong && 'font-semibold')}>{label}</span><span className="text-xs text-fg-subtle">{meta}</span></span>
    {action}
  </div>
);

const NoteRow = ({ user, body, at }: { user?: User; body: string; at: string }) => (
  <div className="flex gap-2.5">
    {user && <Avatar user={user} size={24} />}
    <span className="flex flex-col gap-0.5"><span className="text-[13px] leading-[1.5]">{body}</span><span className="text-[11.5px] text-fg-subtle">{user ? firstName(user.name) + ' · ' : ''}{when(at)}</span></span>
  </div>
);

// ---- Client preview (spec §6) ------------------------------------------------------------

function PreviewView({ db, user, project, page, goPage, thread }: { db: DB; user: User; project: Project; page: Page; goPage: (slug: string) => void; thread?: string }) {
  const people = clientMembers(db, project.id).filter((x) => !x.m.pending).map((x) => x.u);
  const [asId, setAsId] = useState(people[0]?.id);
  const viewer = people.find((p) => p.id === asId) ?? people[0];
  if (!viewer) return <div className="border-y border-line py-10 text-center text-sm text-fg-muted">No client accounts on this project yet. Invite someone from Access.</div>;
  const visible = clientPages(db, viewer, project.id).some((p) => p.id === page.id);
  const hidden = hiddenPageCount(db, project.id);
  const s = pageStatus(page);
  return (
    <section aria-label="Client preview" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-ink px-4 py-2.5 text-[13px] text-frost">
        <span className="flex items-start gap-2.5"><span className="mt-[5px] size-2 shrink-0 rounded-full bg-[#7FC8A0]" /><span>Previewing as <strong className="font-semibold text-white">{viewer.name}</strong> · only published pages are visible{hidden ? ` · ${plural(hidden, 'page')} hidden` : ''}</span></span>
        <span className="flex items-center gap-1.5"><span className="text-mist">View as</span>
          <span className="flex rounded-pill bg-white/10 p-[3px]">{people.map((p) => <button key={p.id} type="button" aria-pressed={p.id === viewer.id} onClick={() => setAsId(p.id)} className={cx('rounded-pill px-2.5 py-1 text-xs transition-colors', p.id === viewer.id ? 'bg-white text-ink' : 'text-frost hover:text-white')}>{firstName(p.name)}</button>)}</span>
        </span>
      </div>
      {!visible && (
        <div className="flex flex-col gap-1 border-l-2 border-line-off py-1 pl-4">
          <span className="text-[14px] font-semibold">Not visible to the client</span>
          <span className="max-w-[62ch] text-[13px] text-fg-muted">“{page.label}” is {STATUS[s].label.toLowerCase()}. It will appear here once it’s published{s === 'internal' ? ' and switched to client-visible' : ''}. Below is the rest of what {firstName(viewer.name)} sees.</span>
        </div>
      )}
      <div className="overflow-hidden rounded-lg shadow-panel">
        <PortalView embedded viewer={viewer} actor={user} thread={thread} projectId={project.id} slug={visible ? page.slug : 'overview'} navigate={goPage} />
      </div>
    </section>
  );
}

// ---- Time --------------------------------------------------------------------------------

const CAT: Record<TimeEntry['category'], [string, string, string]> = {
  Discovery: ['#5E8FAE', '#EAF1F6', '#2F5F7E'], Strategy: ['#22313D', '#EEF1F3', '#22313D'], Design: ['#44799A', '#EAF1F6', '#2F5F7E'],
  Revisions: ['#E0B25A', '#FBEFD9', '#8A5A0B'], Meetings: ['#3F9B6E', '#E3F1EA', '#23704B'], Admin: ['#9AA4AD', '#EEF1F3', '#4A5763'],
};
// Two columns on phones, four in a row from md; hairlines between cells.
const STAT_CELL = ['', 'border-l pl-5', 'border-t md:border-t-0 md:border-l md:pl-5', 'border-l border-t pl-5 md:border-t-0'];
const fmtH = (h: number) => (h % 1 ? h.toFixed(1) : String(h)) + ' h';

function TimeView({ db, user, project, xl }: { db: DB; user: User; project: Project; xl: boolean }) {
  const today = new Date().toISOString().slice(0, 10);
  const [dur, setDur] = useState(1);
  const [cat, setCat] = useState<TimeEntry['category']>('Design');
  const [date, setDate] = useState(today);
  const [pg, setPg] = useState('');
  const [desc, setDesc] = useState('');
  const list = db.time.filter((e) => e.projectId === project.id);
  const pages = pagesOf(db, project.id);
  const total = list.reduce((t, e) => t + e.hours, 0);
  const weekStart = new Date(Date.now() - 6 * 86400e3).toISOString().slice(0, 10);
  const wk = list.filter((e) => e.date >= weekStart).reduce((t, e) => t + e.hours, 0);
  const days = [...new Set(list.map((e) => e.date))].sort().reverse();
  const log = () => { if (act((d) => logTime(d, { projectId: project.id, userId: user.id, date, hours: dur, category: cat, pageId: pg, desc: desc.trim() || cat }), `${fmtH(dur)} logged to ${project.short}`, ops.logTime)) setDesc(''); };
  const dayLabel = (d: string) => d === today ? 'Today' : d === new Date(Date.now() - 86400e3).toISOString().slice(0, 10) ? 'Yesterday' : new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const exportCsv = () => {
    const rows = [['Date', 'Hours', 'Category', 'Page', 'Description'], ...list.map((e) => [e.date, e.hours, e.category, pages.find((p) => p.id === e.pageId)?.label ?? 'Whole project', e.desc])];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' }));
    a.download = project.short.replace(/\s+/g, '-') + '-time.csv';
    a.click();
  };
  const lbl = 'label text-[9.5px] tracking-[.2em] text-fg-subtle';
  return (
    <section aria-label="Time tracking" className="flex flex-col gap-[18px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2.5"><Eyebrow>Studio · Internal only</Eyebrow><h1 className="font-display-72 text-[clamp(32px,3.4vw,46px)] leading-[1.05] tracking-[-.025em]">Time</h1><span className="text-[13px] text-fg-subtle">Logged in 30-minute increments. Never visible to clients.</span></div>
        <button type="button" onClick={exportCsv} className={ghostBtn}><DownloadSimple size={14} />Export CSV</button>
      </div>
      <dl className="grid grid-cols-2 border-y border-line md:grid-cols-4">
        {[[fmtH(wk), 'This week'], [fmtH(total), 'Total logged'], [String(list.length), 'Entries'], [list.length ? fmtH(Math.round((total / days.length) * 2) / 2) : '0 h', 'Avg. per working day']].map(([n, l], i) => (
          <div key={l} className={cx('flex flex-col gap-1.5 border-line py-5', STAT_CELL[i])}><dd className="font-display-72 text-[34px] leading-none tracking-[-.03em] tabular-nums">{n}</dd><dt className="text-[12.5px] text-fg-muted">{l}</dt></div>
        ))}
      </dl>
      <div className={cx('grid items-start gap-x-10 gap-y-10', xl ? 'grid-cols-[340px_minmax(0,1fr)]' : 'grid-cols-1')}>
        <div className={cx('flex flex-col gap-5', xl && 'sticky top-[84px]')}>
          <h2 className="text-[15px] font-semibold">Log time</h2>
          <div className="flex flex-col gap-2"><span className={lbl}>Duration</span>
            <div className="flex items-center gap-2.5">
              <button type="button" aria-label="Subtract 30 minutes" onClick={() => setDur(Math.max(0.5, dur - 0.5))} className="flex size-10 items-center justify-center rounded-pill bg-wash-2 transition-colors hover:bg-wash-3"><Minus size={16} /></button>
              <span aria-live="polite" className="min-w-24 text-center font-display-72 text-[34px] leading-none tracking-[-.03em] tabular-nums">{fmtH(dur)}</span>
              <button type="button" aria-label="Add 30 minutes" onClick={() => setDur(Math.min(12, dur + 0.5))} className="flex size-10 items-center justify-center rounded-pill bg-wash-2 transition-colors hover:bg-wash-3"><Plus size={16} /></button>
            </div>
            <div className="flex flex-wrap gap-1.5">{[0.5, 1, 1.5, 2, 3, 4].map((q) => <button key={q} type="button" aria-pressed={q === dur} onClick={() => setDur(q)} className={cx('rounded-pill px-[11px] py-1.5 text-xs font-medium tabular-nums', q === dur ? 'bg-ink text-white' : 'bg-white text-ink shadow-[inset_0_0_0_1px_#DDE3E8]')}>{fmtH(q)}</button>)}</div>
          </div>
          <div className="flex flex-col gap-2"><span className={lbl}>Category</span>
            <div className="flex flex-wrap gap-1.5">{(Object.keys(CAT) as TimeEntry['category'][]).map((k) => { const on = k === cat, [dot, bg, fg] = CAT[k]; return <button key={k} type="button" aria-pressed={on} onClick={() => setCat(k)} className="flex items-center gap-[7px] rounded-pill px-3 py-[7px] text-[12.5px] font-medium" style={{ background: on ? bg : '#FFFFFF', color: on ? fg : '#4A5763', boxShadow: `inset 0 0 0 1px ${on ? dot : '#DDE3E8'}` }}><span className="size-[7px] rounded-full" style={{ background: dot }} />{k}</button>; })}</div>
          </div>
          <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(140px,1fr))]">
            <label className="flex flex-col gap-2"><span className={lbl}>Date</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} /></label>
            <label className="flex flex-col gap-2"><span className={lbl}>Page (optional)</span><select value={pg} onChange={(e) => setPg(e.target.value)} className={field}><option value="">Whole project</option>{pages.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
          </div>
          <label className="flex flex-col gap-2"><span className={lbl}>What did you work on?</span><input value={desc} onChange={(e) => setDesc(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && log()} placeholder="e.g. Secondary lockups, round 1 refinements" className={field} /></label>
          <button type="button" onClick={log} className={cx(primaryBtn, 'py-3 text-[13.5px]')}>Log {fmtH(dur)}</button>
        </div>
        <div className="flex min-w-0 flex-col gap-10">
          <div className="flex flex-col gap-3.5">
            <div className="flex items-baseline justify-between gap-2.5"><h2 className="text-[15px] font-semibold">By category</h2><span className="text-[12.5px] tabular-nums text-fg-subtle">{fmtH(total)} total</span></div>
            <div className="flex h-3 gap-0.5 overflow-hidden rounded-pill bg-line">{(Object.keys(CAT) as TimeEntry['category'][]).map((k) => { const h = list.filter((e) => e.category === k).reduce((t, e) => t + e.hours, 0); return h ? <span key={k} title={`${k} · ${fmtH(h)}`} style={{ flex: h, background: CAT[k][0] }} /> : null; })}</div>
            <div className="grid gap-x-4 gap-y-2 [grid-template-columns:repeat(auto-fill,minmax(150px,1fr))]">{(Object.keys(CAT) as TimeEntry['category'][]).map((k) => { const h = list.filter((e) => e.category === k).reduce((t, e) => t + e.hours, 0); return h ? <span key={k} className="flex items-center gap-2 text-[12.5px] text-fg-3"><span className="size-2 rounded-full" style={{ background: CAT[k][0] }} /><span className="flex-1">{k}</span><span className="font-semibold tabular-nums text-ink">{fmtH(h)}</span></span> : null; })}</div>
          </div>
          <div className="flex flex-col">
            <h2 className="pb-1 text-[15px] font-semibold">Entries</h2>
            {days.map((d) => {
              const its = list.filter((e) => e.date === d);
              return (
                <div key={d} className="flex flex-col">
                  <div className="flex items-baseline justify-between border-b border-line pb-2 pt-5"><span className={lbl}>{dayLabel(d)}</span><span className="text-xs tabular-nums text-fg-subtle">{fmtH(its.reduce((t, e) => t + e.hours, 0))}</span></div>
                  {its.map((e) => { const [dot, bg, fg] = CAT[e.category]; return (
                    <div key={e.id} className="group grid grid-cols-[minmax(0,1fr)_auto_28px] items-center gap-3 border-b border-line-soft py-[11px]">
                      <span className="flex min-w-0 flex-col gap-1"><span className="text-[13.5px] leading-[1.4]">{e.desc}</span><span className="flex flex-wrap items-center gap-2 text-[11.5px] text-fg-subtle"><span className="flex items-center gap-1.5 rounded-pill px-2 py-0.5 font-semibold" style={{ background: bg, color: fg }}><span className="size-1.5 rounded-full" style={{ background: dot }} />{e.category}</span>· {pages.find((p) => p.id === e.pageId)?.label ?? 'Whole project'}</span></span>
                      <span className="text-sm font-semibold tabular-nums">{fmtH(e.hours)}</span>
                      <button type="button" aria-label={`Delete entry: ${e.desc}`} onClick={() => act((x) => deleteTime(x, e.id, user.id), 'Entry deleted', ops.deleteTime(e.id))} className="flex size-7 items-center justify-center rounded-lg text-fg-faint transition hover:bg-tint-red hover:text-tint-red-fg [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"><X size={14} /></button>
                    </div>
                  ); })}
                </div>
              );
            })}
            {!list.length && <span className="border-t border-line py-6 text-[13.5px] text-fg-muted">No time logged on this project yet.</span>}
          </div>
        </div>
      </div>
    </section>
  );
}

// ---- Publish (spec §5) ------------------------------------------------------------------

function PublishModal({ db, user, project, onClose }: { db: DB; user: User; project: Project; onClose: () => void }) {
  const list = dirtyPages(db, project.id);
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState('');
  const [notify, setNotify] = useState(true);
  const isSel = (id: string) => sel[id] ?? true;
  const chosen = list.filter((p) => isSel(p.id));
  const contacts = clientMembers(db, project.id).filter((x) => !x.m.pending).map((x) => x.u.name);
  const who = contacts.length > 2 ? `${contacts.slice(0, -1).join(', ')} and ${contacts.at(-1)}` : contacts.join(' and ');
  const go = () => {
    if (!chosen.length) return;
    if (act((d) => publish(d, { projectId: project.id, pageIds: chosen.map((p) => p.id), note, notify, by: user.id, now: now() }),
      `Published ${plural(chosen.length, 'page')}${notify && contacts.length ? ' · client notified' : ''}`,
      ops.publish(project.id, chosen.map((p) => p.id), note, notify))) onClose();
  };
  return (
    <Modal label="Publish to client" onClose={onClose}>
      <ModalHead eyebrow={`Publish to ${project.short}`} title="Make this work visible to the client." sub={`Each published page becomes a new version. The client sees it at ${project.domain}.`} />
      <div className="flex flex-col border-t border-line">
        {list.map((p) => {
          const on = isSel(p.id), s = pageStatus(p);
          return (
            <button key={p.id} type="button" role="checkbox" aria-checked={on} onClick={() => setSel((x) => ({ ...x, [p.id]: !on }))} className="flex items-center gap-3 border-b border-line px-0.5 py-3 text-left">
              <span className={cx('flex size-[18px] shrink-0 items-center justify-center rounded-[5px] text-white', on ? 'bg-primary' : 'bg-white shadow-[inset_0_0_0_1.5px_#B9C3CB]')}>{on && <Check size={12} weight="bold" />}</span>
              <span className="flex flex-1 flex-col gap-0.5"><span className="text-sm font-semibold">{p.label}</span><span className="text-xs text-fg-muted">{changeSummary(p)}{p.requestApproval ? ' · asks for approval' : ''}</span></span>
              <span className={cx('rounded-pill px-[9px] py-[3px] text-[11px] font-semibold', STATUS[s].chip)}>{STATUS[s].label}</span>
            </button>
          );
        })}
        {!list.length && <span className="px-0.5 py-[18px] text-[13.5px] text-fg-muted">Everything client-visible is already published.</span>}
      </div>
      <label className="flex flex-col gap-2"><span className="text-[13px] font-semibold">Note to the client <span className="font-normal text-fg-subtle">(optional)</span></span>
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What changed and what you’d like them to look at…" className={cx(field, 'resize-y px-3.5 py-3 leading-normal')} />
      </label>
      {contacts.length > 0 && <Switch on={notify} onChange={setNotify} label={<span className="text-[13.5px] font-normal">Email {who}</span>} />}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onClose} className={cx(secondaryBtn, 'px-[18px] py-[11px] text-[13.5px]')}>{list.length ? 'Cancel' : 'Close'}</button>
        <button type="button" onClick={go} disabled={!chosen.length} className={cx(primaryBtn, 'px-5 py-[11px] text-[13.5px]')}><PaperPlaneTilt size={14} />{chosen.length ? `Publish ${plural(chosen.length, 'page')}` : 'Nothing selected'}</button>
      </div>
    </Modal>
  );
}

// ---- Access ------------------------------------------------------------------------------

function AccessModal({ db, user, project, onClose }: { db: DB; user: User; project: Project; onClose: () => void }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<ClientRole>('Viewer');
  const people = project.members.map((m) => ({ m, u: userById(db, m.userId)! })).filter((x) => x.u);
  const send = () => { if (act((d) => invite(d, project.id, email, role, user.id), `Invite sent to ${email.trim()}`, ops.invite(project.id, email, role))) setEmail(''); };
  const groups = [
    { label: 'Studio', d: 'See everything: drafts, internal pages, notes', people: people.filter((x) => x.u.kind === 'studio') },
    { label: 'Client', d: 'Published pages for this project only', people: people.filter((x) => x.u.kind === 'client') },
  ];
  return (
    <Modal label="Project access" onClose={onClose}>
      <ModalHead eyebrow={`Access · ${project.short}`} title="Who can see what." />
      <div className="flex flex-wrap gap-2">
        <input value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="Invite by email" type="email" className={cx(field, 'min-w-[200px] flex-1 rounded-xl px-3.5 py-[11px]')} />
        <select value={role} onChange={(e) => setRole(e.target.value as ClientRole)} aria-label="Role" className={cx(field, 'rounded-xl px-3')}><option>Viewer</option><option>Approver</option><option>Client admin</option></select>
        <button type="button" onClick={send} className="rounded-xl bg-ink px-[18px] py-[11px] text-[13.5px] font-medium text-white">Invite</button>
      </div>
      {groups.map((g) => (
        <div key={g.label} className="flex flex-col gap-0.5">
          <div className="flex items-baseline justify-between gap-2.5 pb-1.5"><span className="text-[13.5px] font-semibold">{g.label}</span><span className="text-xs text-fg-subtle">{g.d}</span></div>
          {g.people.map(({ m, u }) => (
            <div key={u.id} className="flex items-center gap-3 border-t border-line-soft py-2.5">
              <Avatar user={u} size={32} />
              <span className="flex min-w-0 flex-1 flex-col gap-px"><span className="text-[13.5px] font-medium">{u.name}</span><span className="truncate text-xs text-fg-subtle">{u.email}</span></span>
              <span className={cx('whitespace-nowrap rounded-pill px-2.5 py-[5px] text-xs font-medium', m.pending ? 'bg-tint-amber text-tint-amber-fg' : 'bg-wash-2')}>{m.pending ? `Invited · ${m.role}` : m.role}</span>
            </div>
          ))}
        </div>
      ))}
      <WelcomeEditor db={db} user={user} project={project} />
      <div className="flex items-start gap-2 rounded-xl bg-[#F6F8FA] px-3.5 py-3 text-[12.5px] leading-[1.6] text-fg-3"><LockSimple size={15} className="mt-0.5 shrink-0" />Client roles can only see published pages for this project. Internal-only pages, drafts, unpublished edits, and team notes are never sent to client accounts.</div>
      <div className="flex justify-end"><button type="button" onClick={onClose} className={cx(secondaryBtn, 'px-[18px] py-[11px] text-[13.5px]')}>Done</button></div>
    </Modal>
  );
}

/** The portal welcome (migration 20261212…): an optional note from the team, signed by someone
 *  from Nine Acre on the project, shown once to each client the first time they open the portal.
 *  Blank uses the standard welcome. Owners and Editors change it; it goes live on save. */
function WelcomeEditor({ db, user, project }: { db: DB; user: User; project: Project }) {
  const canEdit = studioStaff(db).has(user.id) && !project.archivedAt;
  const signers = project.team.map((t) => userById(db, t.userId)).filter((u): u is User => u?.kind === 'studio');
  const [note, setNote] = useState(project.welcomeNote ?? '');
  const [by, setBy] = useState(project.welcomeBy ?? signers.find((u) => u.id === user.id)?.id ?? signers[0]?.id ?? '');
  const [preview, setPreview] = useState(false);
  const clients = clientMembers(db, project.id).filter((x) => !x.m.pending);
  const seen = clients.filter((x) => x.m.onboardedAt).length;
  const clean = note.trim();
  const signer = clean ? by || undefined : undefined;
  const dirty = clean !== (project.welcomeNote ?? '') || (clean && signer !== project.welcomeBy);
  const save = () => act((d) => setWelcome(d, project.id, clean, signer, user.id), clean ? 'Welcome note saved' : 'Using the standard welcome', ops.saveWelcome(project.id));
  const as = clients[0]?.u;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2.5"><span className="text-[13.5px] font-semibold">Portal welcome</span><span className="text-xs text-fg-subtle">{clients.length ? `${seen} of ${plural(clients.length, 'client')} welcomed` : 'No clients yet'}</span></div>
      <span className="-mt-1 text-xs leading-normal text-fg-subtle">Shown once, the first time each client opens the portal. Leave it blank for the standard welcome.</span>
      <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, WELCOME_NOTE_MAX))} disabled={!canEdit} rows={4} aria-label="Welcome note"
        placeholder="Optional: a short hello from the team, like what happens first and how to reach you."
        className={cx(field, 'resize-y rounded-xl px-3.5 py-[11px] leading-[1.55] disabled:opacity-60')} />
      <div className="flex flex-wrap items-center gap-2">
        {clean && signers.length > 0 && (
          <label className="flex items-center gap-2 text-xs text-fg-muted">Signed by
            <select value={by} onChange={(e) => setBy(e.target.value)} disabled={!canEdit} className={cx(field, 'rounded-pill bg-wash-2 px-2.5 py-[5px] text-xs font-medium sm:text-xs')}>
              {signers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </label>
        )}
        <span className="mr-auto" />
        {as && <button type="button" onClick={() => setPreview(true)} className={cx(quietBtn, 'py-1.5')}><Eye size={14} />Preview</button>}
        {canEdit && <button type="button" onClick={save} disabled={!dirty} className={cx(primaryBtn, 'py-1.5')}>Save</button>}
      </div>
      {preview && as && (
        <WelcomeDialog preview project={project} viewer={as} canDecide={canDecideReviews(db, as, project.id)} onClose={() => setPreview(false)}
          welcome={{ note: clean, from: signer ? userById(db, signer) : undefined, onboarded: false }} />
      )}
    </div>
  );
}

/** Delete an archived project, after typing its name. Its pages, versions, comments, reviews,
 *  time and uploaded files go with it; the audit log keeps a record. */
function DeleteProjectModal({ db, user, project, onClose }: { db: DB; user: User; project: Project; onClose: () => void }) {
  const router = useRouter();
  const [typed, setTyped] = useState('');
  const pages = pagesOf(db, project.id).length;
  const ok = typed.trim() === project.name;
  const del = () => {
    if (!ok) return;
    if (act((d) => deleteProject(d, project.id, user.id), `${project.name} was deleted`, ops.deleteProject(project.id))) router.push('/studio');
  };
  return (
    <Modal label="Delete project" onClose={onClose}>
      <ModalHead eyebrow="Delete project" title={`Delete ${project.name}?`} />
      <p className="text-[13.5px] leading-[1.6] text-fg-2">
        This permanently deletes its {plural(pages, 'page')} and every version, comment, review, time entry and uploaded file, and removes everyone’s access, clients included. It can’t be undone.
      </p>
      <label className="flex flex-col gap-1.5 text-[12.5px] text-fg-muted">
        <span>Type <strong className="font-semibold text-ink">{project.name}</strong> to confirm</span>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && del()} autoFocus aria-label="Project name" className={cx(field, 'rounded-xl px-3.5 py-[11px]')} />
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={cx(secondaryBtn, 'px-[18px] py-[11px] text-[13.5px]')}>Cancel</button>
        <button type="button" onClick={del} disabled={!ok} className="rounded-pill bg-[#B3402E] px-[18px] py-[11px] text-[13.5px] font-semibold text-white transition hover:bg-[#9A3626] disabled:bg-line-control">Delete project</button>
      </div>
    </Modal>
  );
}
