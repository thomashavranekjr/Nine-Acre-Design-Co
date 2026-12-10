'use client';
// Export the current page (lib/export.ts): PDF through the print layout, a single HTML file,
// or Markdown. Every client role may export (spec §2: clients read and download).
import { useEffect, useRef, useState, type RefObject } from 'react';
import { CaretDown, Export, FileHtml, FileMd, FilePdf } from '@phosphor-icons/react';
import { cx } from '@/components/ui';
import { say } from '@/lib/store';
import { exportHtml, exportMarkdown, exportPdf, type ExportFormat, type ExportMeta } from '@/lib/export';

const OPTIONS: [ExportFormat, string, string, typeof FilePdf][] = [
  ['pdf', 'PDF', 'Print it, or save it as a PDF', FilePdf],
  ['html', 'HTML', 'One file that opens offline', FileHtml],
  ['md', 'Markdown', 'The text, for docs and notes', FileMd],
];

export function ExportMenu({ root, meta }: { root: RefObject<HTMLElement | null>; meta: ExportMeta }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(false); // open rightwards when there's no room to the left (phones)
  const box = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); box.current?.querySelector<HTMLButtonElement>('button')?.focus(); } };
    addEventListener('pointerdown', away);
    addEventListener('keydown', key);
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', key); };
  }, [open]);

  const run = async (f: ExportFormat) => {
    setOpen(false);
    const el = root.current;
    if (!el) return;
    setBusy(true);
    try {
      if (f === 'pdf') await exportPdf(el, meta);
      else if (f === 'html') { await exportHtml(el, meta); say('HTML file downloaded'); }
      else { exportMarkdown(el, meta); say('Markdown file downloaded'); }
    } catch {
      say('Couldn’t export this page. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={(e) => { setLeft(e.currentTarget.getBoundingClientRect().right < 248 + 16); setOpen((o) => !o); }} disabled={busy} aria-haspopup="menu" aria-expanded={open}
        className="flex items-center gap-1.5 rounded-pill bg-white px-3 py-[7px] text-xs font-medium text-fg-3 shadow-[0_0_0_1px_rgba(34,49,61,.06),0_2px_6px_-2px_rgba(34,49,61,.1)] transition hover:text-ink disabled:opacity-60">
        <Export size={14} />{busy ? 'Exporting…' : 'Export'}<CaretDown size={11} className={cx('transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div role="menu" aria-label="Export this page" className={cx('absolute top-[calc(100%+6px)]', left ? 'left-0' : 'right-0', 'z-30 w-[248px] rounded-[14px] bg-white p-1.5 shadow-pop')}>
          <span className="label block px-2.5 pb-1.5 pt-2 text-[9px] tracking-[.22em] text-fg-subtle">Export this page</span>
          {OPTIONS.map(([f, label, d, Ic], i) => (
            <button key={f} ref={i === 0 ? first : undefined} type="button" role="menuitem" onClick={() => void run(f)}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
                e.preventDefault();
                const items = [...(box.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
                items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
              }}
              className="flex w-full items-center gap-3 rounded-[10px] px-2.5 py-2 text-left outline-none hover:bg-surface focus-visible:bg-surface">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-wash-4 text-primary"><Ic size={16} /></span>
              <span className="flex flex-col"><span className="text-[13px] font-medium">{label}</span><span className="text-[11.5px] text-fg-muted">{d}</span></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
