'use client';
import { useState } from 'react';
import {
  ArrowDown, ArrowUp, ArrowCounterClockwise, Check, LockSimple, DotsSixVertical, Eye, Minus, Plus, Trash, X, DownloadSimple, PaperPlaneTilt,
} from '@phosphor-icons/react';
import {
  BLOCK_LABELS, addBlock, addComment, blockChange, changeSummary, clientMembers, clientPages, deleteTime, dirtyPages, hiddenPageCount,
  invite, latestVersion, logTime, moveBlock, pageStatus, pagesOf, publish, removeBlock, renamePage, republish, setRequestApproval,
  setVisibility, userById, type BlockType, type ClientRole, type DB, type Page, type Project, type TimeEntry, type User,
} from '@nineacre/db';
import { addableBlocks } from '@nineacre/blocks';
import { BLOCK_ICON, BLOCK_TONE } from '@/components/icons';
import { PortalView } from '@/components/portal/PortalView';
import { BrandElementsModal } from './BrandElements';
import { Avatar, Eyebrow, Modal, STATUS, StatusDot, Switch, cx, field, ghostBtn, primaryBtn } from '@/components/ui';
import { act, now } from '@/lib/store';
import * as ops from '@/lib/ops';
import { useActiveInView } from '@/lib/hooks';
import { firstName, plural, when } from '@/lib/format';

export type Mode = 'edit' | 'preview' | 'time';

export function ProjectEditor({ db, user, project, page, mode, setMode, goPage, wide, xl }: {
  db: DB; user: User; project: Project; page: Page; mode: Mode; setMode: (m: Mode) => void; goPage: (slug: string) => void; wide: boolean; xl: boolean;
}) {
  const [pubOpen, setPubOpen] = useState(false);
  const [accOpen, setAccOpen] = useState(false);
  const [brandOpen, setBrandOpen] = useState(false);
  const dirty = dirtyPages(db, project.id);
  const pages = pagesOf(db, project.id);
  const pillRow = useActiveInView<HTMLDivElement>(page.id);

  return (
    <>
      <div className={cx('sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-ink/6 bg-surface/85 py-3 backdrop-blur-md', wide ? '-mx-[clamp(24px,3vw,44px)] px-[clamp(24px,3vw,44px)]' : '-mx-4 px-4')}>
        <div className="flex min-w-0 items-center gap-2 text-[12.5px] text-fg-subtle">
          <a href="/studio" className="text-fg-subtle hover:text-ink">Projects</a><span className="text-[#C6CED5]">/</span><span>{project.short}</span><span className="text-[#C6CED5]">/</span>
          <span className="font-medium text-ink">{mode === 'time' ? 'Time' : page.label}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="View" className="flex gap-0.5 rounded-xl bg-wash-3 p-[3px]">
            {(['edit', 'preview', 'time'] as Mode[]).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={cx('whitespace-nowrap rounded-[9px] px-[13px] py-[7px] text-[12.5px] font-medium', mode === m ? 'bg-white text-ink shadow-[0_1px_2px_rgba(34,49,61,.12),0_0_0_1px_rgba(34,49,61,.05)]' : 'text-fg-muted')}>
                {m === 'edit' ? 'Edit' : m === 'preview' ? 'Client preview' : 'Time'}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setBrandOpen(true)} className={ghostBtn}>Brand · {db.elements.filter((e) => e.projectId === project.id && e.status !== 'superseded').length}</button>
          <button type="button" onClick={() => setAccOpen(true)} className={ghostBtn}>Access · {project.members.length}</button>
          <button type="button" onClick={() => setPubOpen(true)} className={cx(primaryBtn, 'flex items-center gap-2', !dirty.length && 'bg-[#8FB0C6]')}>
            Publish<span className="rounded-pill bg-white/22 px-[7px] py-px tabular-nums">{dirty.length}</span>
          </button>
        </div>
      </div>

      {!wide && (
        <div ref={pillRow} aria-label="Project pages" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 pt-0.5 [scrollbar-width:none]">
          {pages.map((p) => (
            <button key={p.id} type="button" aria-current={p.id === page.id ? 'page' : undefined} onClick={() => goPage(p.slug)} className={cx('flex shrink-0 items-center gap-2 whitespace-nowrap rounded-pill px-[13px] py-2 text-[12.5px] font-medium', p.id === page.id ? 'bg-ink text-white' : 'bg-white text-ink shadow-ring')}>
              <StatusDot status={pageStatus(p)} />{p.label}
            </button>
          ))}
        </div>
      )}

      {mode === 'edit' && <EditView db={db} user={user} project={project} page={page} xl={xl} preview={() => setMode('preview')} />}
      {mode === 'preview' && <PreviewView db={db} project={project} page={page} goPage={goPage} />}
      {mode === 'time' && <TimeView db={db} user={user} project={project} xl={xl} />}

      {pubOpen && <PublishModal db={db} user={user} project={project} onClose={() => setPubOpen(false)} />}
      {brandOpen && <BrandElementsModal db={db} user={user} project={project} page={page} onClose={() => setBrandOpen(false)} />}
      {accOpen && <AccessModal db={db} user={user} project={project} onClose={() => setAccOpen(false)} />}
    </>
  );
}

// ---- Edit ----------------------------------------------------------------------------------

const BANNER: Partial<Record<ReturnType<typeof pageStatus>, [string, string]>> = {
  changes: ['', 'bg-tint-amber text-[#6E4708]'],
  draft: ['Never published. The client can’t see this page yet.', 'bg-tint-gray text-[#3E4C58]'],
  internal: ['Internal only. This page is never shown to client accounts, even after publishing.', 'bg-ink text-frost'],
};

function EditView({ db, user, project, page, xl, preview }: { db: DB; user: User; project: Project; page: Page; xl: boolean; preview: () => void }) {
  const [addOpen, setAddOpen] = useState(false);
  const [note, setNote] = useState('');
  const s = pageStatus(page), v = latestVersion(page);
  const editor = userById(db, page.draft.updatedBy);
  const banner = BANNER[s];
  const notes = db.comments.filter((c) => c.pageId === page.id && c.visibility === 'team');
  const clientThread = db.comments.filter((c) => c.pageId === page.id && c.visibility === 'client');
  const t = now();

  return (
    <div className={cx('grid items-start gap-[22px]', xl ? 'grid-cols-[minmax(0,1fr)_320px]' : 'grid-cols-1')}>
      <section aria-label="Page editor" className="flex min-w-0 flex-col gap-[18px]">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Eyebrow>{page.group}</Eyebrow>
            <span className={cx('flex items-center gap-[7px] rounded-pill px-2.5 py-1 text-[11.5px] font-semibold', STATUS[s].chip)}><StatusDot status={s} size={6} />{STATUS[s].label}</span>
          </div>
          <input
            key={page.id} defaultValue={page.label} aria-label="Page title"
            onBlur={(e) => e.target.value !== page.label && act((d) => renamePage(d, page.id, e.target.value, user.id, now()), 'Page renamed', ops.savePage(page.id))}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            className="-mx-1 rounded-lg bg-transparent px-1 font-display-72 text-[clamp(32px,3.4vw,46px)] leading-[1.05] tracking-[-.025em] outline-none hover:bg-white/60 focus:bg-white"
          />
          <span className="text-[13px] text-fg-subtle">{v ? `v${v.n} published · ` : ''}Last edited {when(page.draft.updatedAt)} by {editor ? firstName(editor.name) : '—'}</span>
        </div>
        {banner && (
          <div className={cx('flex flex-wrap items-center justify-between gap-3.5 rounded-[14px] px-4 py-3 text-[13px]', banner[1])}>
            <span>{s === 'changes' ? `The client is seeing v${v!.n}. Your edits stay private until you publish.` : banner[0]}</span>
            <button type="button" onClick={preview} className="flex items-center gap-1.5 text-[13px] font-semibold underline underline-offset-[3px]"><Eye size={14} />See what the client sees</button>
          </div>
        )}
        <div className="flex flex-col gap-0.5 rounded-lg bg-white p-2 shadow-card">
          {page.draft.blocks.map((b, i) => {
            const ch = blockChange(page, b), Ic = BLOCK_ICON[b.type];
            return (
              <div key={b.id} className="group grid grid-cols-[22px_46px_minmax(0,1fr)_auto] items-center gap-3.5 rounded-xl p-3 transition-colors hover:bg-wash">
                <DotsSixVertical size={18} className="cursor-grab text-[#C2CAD1]" aria-hidden />
                <span className={cx('flex size-[46px] items-center justify-center rounded-[11px]', BLOCK_TONE[b.type])}><Ic size={20} /></span>
                <span className="flex min-w-0 flex-col gap-[3px]"><span className="truncate text-sm font-semibold">{b.title}</span><span className="truncate text-[12.5px] text-fg-muted">{BLOCK_LABELS[b.type]} · {b.sub}</span></span>
                <span className="flex items-center gap-2">
                  {ch === 'edited' && <span className="whitespace-nowrap rounded-pill bg-tint-amber px-2 py-[3px] text-[10.5px] font-semibold text-tint-amber-fg">Edited</span>}
                  {ch === 'new' && <span className="whitespace-nowrap rounded-pill bg-tint-blue px-2 py-[3px] text-[10.5px] font-semibold text-tint-blue-fg">New</span>}
                  <span className="flex gap-0.5 transition-opacity [@media(hover:hover)]:opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
                    <IconBtn label="Move up" disabled={i === 0} onClick={() => act((d) => moveBlock(d, page.id, b.id, -1, user.id, t), undefined, ops.saveDraft(page.id))}><ArrowUp size={14} /></IconBtn>
                    <IconBtn label="Move down" disabled={i === page.draft.blocks.length - 1} onClick={() => act((d) => moveBlock(d, page.id, b.id, 1, user.id, t), undefined, ops.saveDraft(page.id))}><ArrowDown size={14} /></IconBtn>
                    <IconBtn label={`Remove ${b.title}`} danger onClick={() => act((d) => removeBlock(d, page.id, b.id, user.id, t), 'Block removed from the draft', ops.saveDraft(page.id))}><Trash size={14} /></IconBtn>
                  </span>
                </span>
              </div>
            );
          })}
          <div className="relative px-2 pb-2 pt-1.5">
            <button type="button" onClick={() => setAddOpen((o) => !o)} aria-expanded={addOpen} className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line-off p-[13px] text-[13px] font-medium text-fg-3 hover:border-primary hover:bg-[#F7FAFC] hover:text-primary"><Plus size={14} />Add block</button>
            {addOpen && (
              <div role="menu" className="mt-2 grid gap-1.5 rounded-[14px] bg-white p-2 shadow-pop [grid-template-columns:repeat(auto-fill,minmax(150px,1fr))]">
                {addableBlocks(project.id).map(({ type: t, blurb: d }) => {
                  const type = t as BlockType, Ic = BLOCK_ICON[type];
                  return (
                    <button key={type} type="button" role="menuitem" onClick={() => { act((x) => addBlock(x, page.id, type, user.id, now()), `${BLOCK_LABELS[type]} block added as a draft`, ops.saveDraft(page.id)); setAddOpen(false); }}
                      className="flex items-center gap-2.5 rounded-[10px] p-2.5 text-left text-[13px] hover:bg-surface">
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

      <aside aria-label="Page settings" className={cx('flex flex-col gap-3.5', xl && 'sticky top-[76px]')}>
        <Panel title="Visibility">
          <div role="radiogroup" aria-label="Visibility" className="flex flex-col gap-1.5">
            {([['client', 'Client-visible', 'Shown to client roles once published.'], ['internal', 'Internal only', 'Studio team and collaborators only.']] as const).map(([k, l, d]) => {
              const on = page.visibility === k;
              return (
                <button key={k} type="button" role="radio" aria-checked={on} onClick={() => act((x) => setVisibility(x, page.id, k, user.id), undefined, ops.savePage(page.id))}
                  className={cx('flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-left', on ? 'bg-[#F4F8FB] shadow-[inset_0_0_0_1px_rgba(68,121,154,.35)]' : 'shadow-[inset_0_0_0_1px_#E6EAEE]')}>
                  <span className={cx('mt-0.5 size-3.5 shrink-0 rounded-full', on ? 'border-[4.5px] border-primary' : 'border-[1.5px] border-line-control')} />
                  <span className="flex flex-col gap-0.5"><span className="text-[13px] font-semibold">{l}</span><span className="text-xs leading-[1.45] text-fg-muted">{d}</span></span>
                </button>
              );
            })}
          </div>
          <Switch on={page.requestApproval} onChange={(v) => act((x) => setRequestApproval(x, page.id, v, user.id), undefined, ops.savePage(page.id))} label="Request client approval" hint="Adds this page to the client’s Reviews when published." />
        </Panel>

        <Panel title="Versions">
          <div className="flex flex-col">
            {s !== 'published' && <VersionRow dot="bg-status-changes" label={s === 'internal' ? 'Working copy · internal' : 'Working draft'} meta={`Edited ${when(page.draft.updatedAt)}`} strong />}
            {[...page.versions].reverse().slice(0, 4).map((ver, i) => (
              <VersionRow key={ver.n} dot={i === 0 ? 'bg-status-published' : 'bg-line-off'} strong={i === 0}
                label={`v${ver.n}${i === 0 ? ' · Live for client' : ''}`}
                meta={i === 0 ? `Published ${when(ver.publishedAt)} by ${firstName(userById(db, ver.publishedBy)?.name ?? '')}${ver.note ? ` · ${ver.note}` : ''}` : 'Superseded'}
                action={i > 0 && page.visibility === 'client' ? <button type="button" onClick={() => act((x) => republish(x, page.id, ver.n, user.id, now()), `Restored v${ver.n} as v${latestVersion(page)!.n + 1}`, ops.republish(page.id, ver.n))} className="flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-hover"><ArrowCounterClockwise size={12} />Restore</button> : undefined} />
            ))}
            {!page.versions.length && <span className="py-1 text-xs text-fg-subtle">Not published yet.</span>}
          </div>
        </Panel>

        {clientThread.length > 0 && (
          <Panel title="Client comments" aside="From the portal">
            {clientThread.map((c) => { const a = userById(db, c.authorId); return <NoteRow key={c.id} user={a} body={c.body} at={c.createdAt} />; })}
          </Panel>
        )}

        <Panel title="Team notes" aside="Never visible to clients">
          {notes.map((c) => <NoteRow key={c.id} user={userById(db, c.authorId)} body={c.body} at={c.createdAt} />)}
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note for the team…" className={field}
            onKeyDown={(e) => { if (e.key === 'Enter' && note.trim() && act((x) => addComment(x, { projectId: project.id, pageId: page.id, authorId: user.id, body: note, visibility: 'team', now: now() }), undefined, ops.addComment)) setNote(''); }} />
        </Panel>
      </aside>
    </div>
  );
}

const IconBtn = ({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) => (
  <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick}
    className={cx('flex size-7 items-center justify-center rounded-lg text-fg-faint disabled:opacity-30', danger ? 'hover:bg-tint-red hover:text-tint-red-fg' : 'hover:bg-wash-2 hover:text-ink')}>{children}</button>
);

function Panel({ title, aside, children }: { title: string; aside?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-white px-5 py-[18px] shadow-soft">
      <div className="flex items-center justify-between"><span className="label text-[9.5px] tracking-[.2em] text-fg-subtle">{title}</span>{aside && <span className="text-[11px] text-fg-subtle">{aside}</span>}</div>
      {children}
    </div>
  );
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

function PreviewView({ db, project, page, goPage }: { db: DB; project: Project; page: Page; goPage: (slug: string) => void }) {
  const people = clientMembers(db, project.id).filter((x) => !x.m.pending).map((x) => x.u);
  const [asId, setAsId] = useState(people[0]?.id);
  const viewer = people.find((p) => p.id === asId) ?? people[0];
  if (!viewer) return <div className="rounded-lg bg-white p-8 text-sm text-fg-muted shadow-card">No client accounts on this project yet. Invite someone from Access.</div>;
  const visible = clientPages(db, viewer, project.id).some((p) => p.id === page.id);
  const hidden = hiddenPageCount(db, project.id);
  const s = pageStatus(page);
  return (
    <section aria-label="Client preview" className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-ink px-4 py-3 text-[13px] text-frost">
        <span className="flex items-start gap-2.5"><span className="mt-[5px] size-2 shrink-0 rounded-full bg-[#7FC8A0]" /><span>Previewing as <strong className="font-semibold text-white">{viewer.name}</strong> · only published pages are visible{hidden ? ` · ${plural(hidden, 'page')} hidden` : ''}</span></span>
        <span className="flex items-center gap-1.5"><span className="text-mist">View as</span>
          {people.map((p) => <button key={p.id} type="button" onClick={() => setAsId(p.id)} className={cx('rounded-pill px-2.5 py-[5px] text-xs', p.id === viewer.id ? 'bg-white text-ink' : 'bg-white/10 text-frost')}>{firstName(p.name)}</button>)}
        </span>
      </div>
      {!visible && (
        <div className="flex flex-col items-center gap-2.5 rounded-[14px] bg-white px-6 py-8 text-center shadow-soft">
          <span className="font-display-72 text-[28px] tracking-[-.02em]">Not visible to the client</span>
          <span className="max-w-[44ch] text-sm text-fg-muted">“{page.label}” is {STATUS[s].label.toLowerCase()}. It will appear here once it’s published{s === 'internal' ? ' and switched to client-visible' : ''}. Below is the rest of what {firstName(viewer.name)} sees.</span>
        </div>
      )}
      <div className="overflow-hidden rounded-[20px] shadow-[0_0_0_1px_rgba(34,49,61,.08),0_30px_60px_-30px_rgba(34,49,61,.4)]">
        <PortalView embedded viewer={viewer} projectId={project.id} slug={visible ? page.slug : 'overview'} navigate={goPage} />
      </div>
    </section>
  );
}

// ---- Time --------------------------------------------------------------------------------

const CAT: Record<TimeEntry['category'], [string, string, string]> = {
  Discovery: ['#5E8FAE', '#EAF1F6', '#2F5F7E'], Strategy: ['#22313D', '#EEF1F3', '#22313D'], Design: ['#44799A', '#EAF1F6', '#2F5F7E'],
  Revisions: ['#E0B25A', '#FBEFD9', '#8A5A0B'], Meetings: ['#3F9B6E', '#E3F1EA', '#23704B'], Admin: ['#9AA4AD', '#EEF1F3', '#4A5763'],
};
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
        <button type="button" onClick={exportCsv} className={cx(ghostBtn, 'flex items-center gap-1.5')}><DownloadSimple size={14} />Export CSV</button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:[grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]">
        {[[fmtH(wk), 'This week'], [fmtH(total), 'Total logged'], [String(list.length), 'Entries'], [list.length ? fmtH(Math.round((total / days.length) * 2) / 2) : '0 h', 'Avg. per working day']].map(([n, l]) => (
          <div key={l} className="flex flex-col gap-1.5 rounded-lg bg-white px-[18px] py-4 shadow-card"><span className="font-display-72 text-[34px] leading-none tracking-[-.03em] tabular-nums">{n}</span><span className="text-[12.5px] text-fg-muted">{l}</span></div>
        ))}
      </div>
      <div className={cx('grid items-start gap-[18px]', xl ? 'grid-cols-[380px_minmax(0,1fr)]' : 'grid-cols-1')}>
        <div className="flex flex-col gap-4 rounded-lg bg-white px-[22px] py-5 shadow-card">
          <span className="text-sm font-semibold">Log time</span>
          <div className="flex flex-col gap-2"><span className={lbl}>Duration</span>
            <div className="flex items-center gap-2.5">
              <button type="button" aria-label="Subtract 30 minutes" onClick={() => setDur(Math.max(0.5, dur - 0.5))} className="flex size-10 items-center justify-center rounded-xl bg-wash-2"><Minus size={16} /></button>
              <span aria-live="polite" className="min-w-24 text-center font-display-72 text-[34px] leading-none tracking-[-.03em] tabular-nums">{fmtH(dur)}</span>
              <button type="button" aria-label="Add 30 minutes" onClick={() => setDur(Math.min(12, dur + 0.5))} className="flex size-10 items-center justify-center rounded-xl bg-wash-2"><Plus size={16} /></button>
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
        <div className="flex min-w-0 flex-col gap-[18px]">
          <div className="flex flex-col gap-3.5 rounded-lg bg-white px-[22px] py-5 shadow-card">
            <div className="flex items-baseline justify-between gap-2.5"><span className="text-sm font-semibold">By category</span><span className="text-[12.5px] tabular-nums text-fg-subtle">{fmtH(total)} total</span></div>
            <div className="flex h-3 gap-0.5 overflow-hidden rounded-pill bg-line">{(Object.keys(CAT) as TimeEntry['category'][]).map((k) => { const h = list.filter((e) => e.category === k).reduce((t, e) => t + e.hours, 0); return h ? <span key={k} title={`${k} · ${fmtH(h)}`} style={{ flex: h, background: CAT[k][0] }} /> : null; })}</div>
            <div className="grid gap-x-4 gap-y-2 [grid-template-columns:repeat(auto-fill,minmax(150px,1fr))]">{(Object.keys(CAT) as TimeEntry['category'][]).map((k) => { const h = list.filter((e) => e.category === k).reduce((t, e) => t + e.hours, 0); return h ? <span key={k} className="flex items-center gap-2 text-[12.5px] text-fg-3"><span className="size-2 rounded-full" style={{ background: CAT[k][0] }} /><span className="flex-1">{k}</span><span className="font-semibold tabular-nums text-ink">{fmtH(h)}</span></span> : null; })}</div>
          </div>
          <div className="flex flex-col rounded-lg bg-white px-[22px] pb-3.5 pt-2 shadow-card">
            {days.map((d) => {
              const its = list.filter((e) => e.date === d);
              return (
                <div key={d} className="flex flex-col">
                  <div className="flex items-baseline justify-between pb-2 pt-3.5"><span className={lbl}>{dayLabel(d)}</span><span className="text-xs tabular-nums text-fg-subtle">{fmtH(its.reduce((t, e) => t + e.hours, 0))}</span></div>
                  {its.map((e) => { const [dot, bg, fg] = CAT[e.category]; return (
                    <div key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto_28px] items-center gap-3 border-t border-line-soft py-[11px]">
                      <span className="flex min-w-0 flex-col gap-1"><span className="text-[13.5px] leading-[1.4]">{e.desc}</span><span className="flex flex-wrap items-center gap-2 text-[11.5px] text-fg-subtle"><span className="flex items-center gap-1.5 rounded-pill px-2 py-0.5 font-semibold" style={{ background: bg, color: fg }}><span className="size-1.5 rounded-full" style={{ background: dot }} />{e.category}</span>· {pages.find((p) => p.id === e.pageId)?.label ?? 'Whole project'}</span></span>
                      <span className="text-sm font-semibold tabular-nums">{fmtH(e.hours)}</span>
                      <button type="button" aria-label={`Delete entry: ${e.desc}`} onClick={() => act((x) => deleteTime(x, e.id, user.id), 'Entry deleted', ops.deleteTime(e.id))} className="flex size-7 items-center justify-center rounded-lg text-fg-faint hover:bg-tint-red hover:text-tint-red-fg"><X size={14} /></button>
                    </div>
                  ); })}
                </div>
              );
            })}
            {!list.length && <span className="pb-2.5 pt-[22px] text-[13.5px] text-fg-muted">No time logged on this project yet.</span>}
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
      <div className="flex flex-col gap-1.5">
        <Eyebrow>Publish to {project.short}</Eyebrow>
        <span className="font-display-72 text-[30px] leading-[1.1] tracking-[-.02em]">Make this work visible to the client.</span>
        <span className="text-[13.5px] text-fg-muted">Each published page becomes a new version. The client sees it at {project.domain}.</span>
      </div>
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
        <button type="button" onClick={onClose} className="rounded-pill bg-wash-2 px-[18px] py-[11px] text-[13.5px] font-medium">Cancel</button>
        <button type="button" onClick={go} disabled={!chosen.length} className={cx(primaryBtn, 'flex items-center gap-1.5 px-5 py-[11px] text-[13.5px]')}><PaperPlaneTilt size={14} />{chosen.length ? `Publish ${plural(chosen.length, 'page')}` : 'Nothing selected'}</button>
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
      <div className="flex flex-col gap-1.5"><Eyebrow>Access · {project.short}</Eyebrow><span className="font-display-72 text-[30px] leading-[1.1] tracking-[-.02em]">Who can see what.</span></div>
      <div className="flex gap-2">
        <input value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="Invite by email" type="email" className={cx(field, 'min-w-0 flex-1 rounded-xl px-3.5 py-[11px]')} />
        <select value={role} onChange={(e) => setRole(e.target.value as ClientRole)} aria-label="Role" className={cx(field, 'rounded-xl')}><option>Viewer</option><option>Approver</option><option>Client admin</option></select>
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
      <div className="flex items-start gap-2 rounded-xl bg-[#F6F8FA] px-3.5 py-3 text-[12.5px] leading-[1.6] text-fg-3"><LockSimple size={15} className="mt-0.5 shrink-0" />Client roles can only see published pages for this project. Internal-only pages, drafts, unpublished edits, and team notes are never sent to client accounts.</div>
      <div className="flex justify-end"><button type="button" onClick={onClose} className="rounded-pill bg-wash-2 px-[18px] py-[11px] text-[13.5px] font-medium">Done</button></div>
    </Modal>
  );
}
