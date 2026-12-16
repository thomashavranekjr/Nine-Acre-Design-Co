'use client';
// The File viewer block: a PDF in the browser's own viewer, a self-contained web page (an
// interactive deck) in a sandboxed frame, or a PNG image, with a download. An image takes pinned
// comments, like a gallery image, and exports with the page. The web page runs with
// `sandbox="allow-scripts"` and no allow-same-origin, so it gets an opaque origin: its scripts can
// draw and animate but can't read the portal, its cookies or the signed-in session. For the same
// reason it is never opened as a page of the portal's own origin (no "open in new tab" for it).
import { useEffect, useRef, useState } from 'react';
import { ArrowSquareOut, ArrowsOut, DownloadSimple } from '@phosphor-icons/react';
import { cx } from '@/components/ui';
import { fileKind, fileSize, loadPageFile, type PageFile } from '@/lib/files';

type Loaded = { url: string; html?: string } | { error: string } | null;

export function FileViewer({ file, title }: { file: PageFile; title: string }) {
  const [state, setState] = useState<Loaded>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [canFull, setCanFull] = useState(false);
  const pdf = file.type === 'application/pdf', png = file.type === 'image/png', html = !pdf && !png;

  useEffect(() => {
    let url = '', live = true;
    setState(null);
    loadPageFile(file).then(
      async (blob) => {
        url = URL.createObjectURL(blob);
        const text = html ? await blob.text() : undefined;
        if (live) setState({ url, html: text });
      },
      (e: unknown) => live && setState({ error: e instanceof Error ? e.message : 'This file isn’t available' }),
    );
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [file, html]);
  useEffect(() => setCanFull(!!document.fullscreenEnabled), []);

  const ready = state && 'url' in state ? state : null;
  const action = 'flex items-center gap-1.5 rounded-[9px] bg-white px-3 py-[7px] text-xs font-medium shadow-ring transition-colors hover:bg-wash';

  return (
    <section className="col-span-12 flex min-w-0 flex-col overflow-hidden rounded-lg bg-white shadow-card">
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-3 md:px-5">
        <span className={cx('flex h-10 w-9 shrink-0 items-end justify-center rounded-lg pb-[7px] text-[9.5px] font-bold tracking-[.04em]', pdf ? 'bg-tint-red text-tint-red-fg' : png ? 'bg-tint-green text-tint-green-fg' : 'bg-tint-blue text-tint-blue-fg')}>{pdf ? 'PDF' : png ? 'PNG' : 'HTML'}</span>
        <div className="flex min-w-[min(100%,190px)] flex-1 flex-col gap-0.5"><span className="truncate text-[14px] font-semibold">{title}</span><span className="text-xs text-fg-subtle">{fileKind(file)} · {fileSize(file.size)}</span></div>
        <div data-export-skip className="ml-auto flex items-center gap-1.5">
          {ready && !html && <a href={ready.url} target="_blank" rel="noopener" className={action}><ArrowSquareOut size={14} />Open</a>}
          {ready && html && canFull && <button type="button" onClick={() => void frame.current?.requestFullscreen()} className={action}><ArrowsOut size={14} />Full screen</button>}
          {ready && <a href={ready.url} download={file.name} className={action}><DownloadSimple size={14} />Download</a>}
        </div>
      </div>
      {png ? (
        <div className="flex min-h-[240px] items-center justify-center border-t border-line bg-wash p-[clamp(12px,2vw,24px)]">
          {ready ? (
            <img src={ready.url} alt={title} data-comment-pin={file.name} className="block h-auto max-w-full rounded-[10px] shadow-ring" />
          ) : (
            <span className={cx('text-[13px]', state ? 'text-fg-muted' : 'animate-pulse text-fg-subtle')}>{state && 'error' in state ? state.error : 'Loading…'}</span>
          )}
        </div>
      ) : (
      <div ref={frame} data-export-frame={`${file.name} is attached to this page in the portal.`} className="relative h-[min(78vh,880px)] min-h-[420px] border-t border-line bg-wash">
        {ready ? (
          pdf ? <iframe src={ready.url} title={title} className="absolute inset-0 size-full" />
            : <iframe srcDoc={ready.html} title={title} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" allow="fullscreen" className="absolute inset-0 size-full bg-white" />
        ) : (
          <span className={cx('absolute inset-0 flex items-center justify-center text-[13px]', state ? 'text-fg-muted' : 'animate-pulse text-fg-subtle')}>
            {state && 'error' in state ? state.error : 'Loading…'}
          </span>
        )}
      </div>
      )}
    </section>
  );
}
