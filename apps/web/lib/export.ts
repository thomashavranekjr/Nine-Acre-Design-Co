// Page export in the client portal: PDF (the print layout, through the browser's Save as PDF),
// one self-contained HTML file, or Markdown. All three are made from the page as rendered, so
// they hold exactly the published version the client is looking at, and read nothing new.
//
// Renderers help through data attributes:
//   data-export-skip      controls with no meaning outside the portal (approve, download, toggles)
//   data-export-frame     an embedded file: replaced by its note (the file itself stays in the portal)
//   data-export-brand     the print-only letterhead
//   data-motion / data-scrub / data-disclosure-panel   shown fully revealed
// The print rules in app/globals.css follow the same attributes.
import { downloadText } from './download';

export interface ExportMeta {
  project: string;
  page: string;
  version: number;
  publishedAt: string;
}

export type ExportFormat = 'pdf' | 'html' | 'md';

const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const exportName = (m: ExportMeta) => `${slug(m.project)}-${slug(m.page)}-v${m.version}`;
const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const footer = (m: ExportMeta) =>
  `${m.project} · ${m.page} · Version ${m.version}, published ${longDate(m.publishedAt)}. Exported ${longDate(new Date().toISOString())} from the Nine Acre client portal.`;

/** Every image on the page loaded (lazy ones too), so nothing prints or inlines blank. */
async function loadImages(root: HTMLElement) {
  const imgs = [...root.querySelectorAll('img')];
  imgs.forEach((i) => { i.loading = 'eager'; });
  const all = Promise.all(imgs.map((i) => (i.complete && i.naturalWidth ? null : i.decode().catch(() => null))));
  await Promise.race([all, new Promise((r) => setTimeout(r, 5000))]);
}

// ---- PDF ---------------------------------------------------------------------------------

/** Opens the print dialog on the print layout. The document title becomes the PDF's file name. */
export async function exportPdf(root: HTMLElement, meta: ExportMeta) {
  await loadImages(root);
  const prev = document.title;
  document.title = exportName(meta);
  const restore = () => { document.title = prev; removeEventListener('afterprint', restore); };
  addEventListener('afterprint', restore);
  print();
}

// ---- The page, cleaned for export --------------------------------------------------------

function cleanClone(root: HTMLElement): HTMLElement {
  const c = root.cloneNode(true) as HTMLElement;
  c.querySelectorAll('[data-comment-ui], [data-export-skip], script, noscript, template, input, textarea, select').forEach((e) => e.remove());
  // Buttons that carry content (a swatch's name, a disclosure's label) become text; pure controls go.
  c.querySelectorAll('button').forEach((b) => {
    if (b.hasAttribute('aria-pressed') || !b.textContent?.trim()) { b.remove(); return; }
    const s = document.createElement('span');
    for (const a of [...b.attributes]) if (a.name === 'class' || a.name === 'style' || a.name.startsWith('data-')) s.setAttribute(a.name, a.value);
    s.append(...b.childNodes);
    b.replaceWith(s);
  });
  c.querySelectorAll<HTMLElement>('[data-export-frame]').forEach((f) => {
    const p = document.createElement('p');
    p.className = 'px-5 py-4 text-[13px] text-fg-muted';
    p.textContent = f.dataset.exportFrame ?? '';
    f.replaceWith(p);
  });
  // Embeds and video: a link to what they showed.
  c.querySelectorAll('iframe, video').forEach((f) => {
    const src = (f as HTMLIFrameElement).src || (f as HTMLVideoElement).currentSrc || '';
    const p = document.createElement('p');
    p.className = 'px-5 py-4 text-[13px]';
    if (/^https?:/.test(src)) {
      const a = Object.assign(document.createElement('a'), { href: src, textContent: (f as HTMLIFrameElement).title || src });
      a.className = 'text-primary underline';
      p.append('Embedded: ', a);
    } else p.textContent = `${(f as HTMLIFrameElement).title || 'Embedded content'} (open it in the portal)`;
    f.replaceWith(p);
  });
  const orig = [...root.querySelectorAll('img')];
  c.querySelectorAll('img').forEach((img, n) => {
    img.src = orig[n]?.currentSrc || img.src; // the resolved, absolute URL
    img.removeAttribute('srcset'); img.removeAttribute('sizes'); img.removeAttribute('loading');
  });
  c.querySelectorAll('a[href]').forEach((a) => a.setAttribute('href', (a as HTMLAnchorElement).href));
  c.querySelectorAll<HTMLElement>('[data-motion]').forEach((e) => { e.style.opacity = '1'; e.style.transform = 'none'; e.style.filter = 'none'; });
  c.querySelectorAll<HTMLElement>('[data-scrub] span').forEach((e) => { e.style.color = 'inherit'; });
  c.querySelectorAll<HTMLElement>('[data-disclosure-panel]').forEach((e) => { e.style.gridTemplateRows = '1fr'; });
  c.querySelectorAll<HTMLElement>('.sticky').forEach((e) => { e.style.position = 'static'; });
  return c;
}

// ---- HTML --------------------------------------------------------------------------------

async function dataUrl(url: string): Promise<string> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  const blob = await r.blob();
  return new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result as string); f.onerror = rej; f.readAsDataURL(blob); });
}

/** The page's own styles (Tailwind, fonts), with every url() inlined so the file works offline. */
async function collectCss() {
  const parts: string[] = [];
  for (const sheet of [...document.styleSheets]) {
    let text: string;
    try { text = [...sheet.cssRules].map((r) => r.cssText).join('\n'); } catch { continue; } // cross-origin
    const base = sheet.href ?? location.href;
    const urls = [...new Set([...text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]!).filter((u) => !u.startsWith('data:') && !u.startsWith('#')))];
    const inlined = await Promise.all(urls.map(async (u) => [u, await dataUrl(new URL(u, base).href).catch(() => new URL(u, base).href)] as const));
    for (const [u, d] of inlined) text = text.split(u).join(d);
    parts.push(text);
  }
  return parts.join('\n');
}

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);

export async function exportHtml(root: HTMLElement, meta: ExportMeta) {
  await loadImages(root);
  const c = cleanClone(root);
  c.querySelectorAll<HTMLElement>('[data-export-brand]').forEach((e) => { e.classList.remove('hidden'); e.classList.add('flex'); });
  await Promise.all([...c.querySelectorAll('img')].map(async (img) => { img.src = await dataUrl(img.src).catch(() => img.src); }));
  const css = await collectCss();
  const html = `<!doctype html>
<html lang="en" class="${esc(document.documentElement.className)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(`${meta.page} · ${meta.project}`)}</title>
<style>${css}</style>
</head>
<body class="${esc(document.body.className)} bg-surface">
<main class="mx-auto flex max-w-[1080px] flex-col gap-[22px] px-[clamp(20px,4vw,48px)] py-12">
${c.outerHTML}
<p class="border-t border-line pt-4 text-[12px] text-fg-subtle">${esc(footer(meta))}</p>
</main>
</body>
</html>
`;
  downloadText(`${exportName(meta)}.html`, html, 'text/html');
}

// ---- Markdown ----------------------------------------------------------------------------

const BLOCK_TAGS = new Set(['ADDRESS', 'ARTICLE', 'ASIDE', 'DIV', 'DL', 'DD', 'DT', 'FIGURE', 'FIGCAPTION', 'FOOTER', 'HEADER', 'MAIN', 'NAV', 'SECTION', 'P', 'BLOCKQUOTE', 'PRE']);

function toMarkdown(root: HTMLElement): string {
  const out: string[] = [];
  let line = '';
  const flush = () => {
    const t = line.replace(/\s+/g, ' ').trim();
    line = '';
    if (t) out.push(t, '');
  };
  const text = (n: Element) => (n.textContent ?? '').replace(/\s+/g, ' ').trim();
  const cell = (n: Element) => text(n).replace(/\|/g, '\\|');
  const walk = (n: Node, depth = 0): void => {
    if (n.nodeType === Node.TEXT_NODE) { line += (n.textContent ?? '').replace(/([*_`[\]])/g, '\\$1'); return; }
    if (!(n instanceof HTMLElement)) return;
    const tag = n.tagName;
    if (/^H[1-6]$/.test(tag)) { flush(); const t = text(n); if (t) out.push(`${'#'.repeat(Number(tag[1]))} ${t}`, ''); return; }
    if (tag === 'UL' || tag === 'OL') {
      flush();
      [...n.children].filter((li) => li.tagName === 'LI').forEach((li, i) => {
        const t = text(li);
        if (t) out.push(`${'  '.repeat(depth)}${tag === 'OL' ? `${i + 1}.` : '-'} ${t}`);
      });
      out.push('');
      return;
    }
    if (tag === 'TABLE') {
      flush();
      const rows = [...n.querySelectorAll('tr')].map((r) => [...r.children].map(cell));
      if (rows.length) {
        const w = Math.max(...rows.map((r) => r.length));
        const pad = (r: string[]) => `| ${[...r, ...Array(w - r.length).fill('')].join(' | ')} |`;
        out.push(pad(rows[0]!), `|${' --- |'.repeat(w)}`, ...rows.slice(1).map(pad), '');
      }
      return;
    }
    if (tag === 'IMG') { const img = n as HTMLImageElement; if (img.alt || /^https?:/.test(img.src)) line += ` ![${img.alt}](${img.src}) `; return; }
    if (tag === 'A') { const t = text(n); line += t ? `[${t}](${(n as HTMLAnchorElement).href})` : ''; return; }
    if (tag === 'STRONG' || tag === 'B') { const t = text(n); if (t) line += `**${t}**`; return; }
    if (tag === 'EM' || tag === 'I') { const t = text(n); if (t) line += `_${t}_`; return; }
    if (tag === 'BR') { flush(); return; }
    if (tag === 'HR') { flush(); out.push('---', ''); return; }
    const block = BLOCK_TAGS.has(tag);
    if (block) flush();
    if (tag === 'BLOCKQUOTE') { const t = text(n); if (t) out.push(`> ${t}`, ''); return; }
    n.childNodes.forEach((ch) => walk(ch, depth));
    if (block) flush(); else line += ' ';
  };
  walk(root);
  flush();
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function exportMarkdown(root: HTMLElement, meta: ExportMeta) {
  const c = cleanClone(root);
  // Scroll-lit text is word spans (hidden from screen readers) under a labelled paragraph.
  c.querySelectorAll<HTMLElement>('[data-scrub]').forEach((p) => { p.textContent = p.getAttribute('aria-label') ?? p.textContent; });
  c.querySelectorAll('svg, [aria-hidden="true"], [data-export-brand]').forEach((e) => e.remove());
  const md = `${toMarkdown(c)}\n\n---\n\n_${footer(meta)}_\n`;
  downloadText(`${exportName(meta)}.md`, md, 'text/markdown');
}
