'use client';
// Shared pieces for the marketing-site sections (components/site). The sections port the v7
// prototype's inline styles closely; colors come from packages/ui tokens only.
import Link from 'next/link';
import { Fragment, useEffect, useState, type CSSProperties, type ReactNode, type Ref } from 'react';
import { colors } from '@nineacre/ui/tokens';
import type { Image } from '@nineacre/site';

/** Page gutter used by every section. */
export const PAD = 'clamp(20px,3.4vw,48px)';
export const EASE = 'cubic-bezier(.2,.8,.2,1)';

/** Fraunces Light at optical size 72 (headings). */
export const display: CSSProperties = { fontFamily: 'var(--font-fraunces), serif', fontWeight: 300, fontVariationSettings: "'opsz' 72" };
/** Fraunces Light without the optical-size setting (smaller serif lines in the design). */
export const serif: CSSProperties = { fontFamily: 'var(--font-fraunces), serif', fontWeight: 300 };
/** Josefin Sans small caps label. */
export const label = (size: number, tracking: string, color: string = colors.primary.DEFAULT): CSSProperties => ({
  fontFamily: 'var(--font-josefin), sans-serif', fontWeight: 700, fontSize: size, letterSpacing: tracking, textTransform: 'uppercase', color,
});
export const body = 'var(--font-instrument), sans-serif';

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const smooth = (t: number) => { t = clamp01(t); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** A steady viewport height: on phones the toolbar collapsing changes innerHeight on every
 *  scroll, which would make pinned sections jump. Measured as 100svh, again only when the
 *  width changes (rotation). */
let vhCache = { w: -1, h: 800 };
export function viewportH(live = true) {
  if (typeof window === 'undefined' || !live) return 800;
  if (window.innerWidth !== vhCache.w) {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none';
    document.documentElement.appendChild(d);
    vhCache = { w: window.innerWidth, h: d.offsetHeight || window.innerHeight };
    d.remove();
  }
  return vhCache.h;
}
export const viewportW = (live = true) => (typeof window === 'undefined' || !live ? 1200 : window.innerWidth);

/** Re-renders on scroll and resize (once per frame), for scroll-driven sections that read
 *  their own position during render, as the prototype does. Returns false for the server
 *  render and hydration (read no viewport sizes then: they'd mismatch), true after. */
export function useScrollTick() {
  const [tick, set] = useState(0);
  useEffect(() => {
    let raf = 0;
    const on = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; set((t) => t + 1); }); };
    window.addEventListener('scroll', on, { passive: true, capture: true });
    window.addEventListener('resize', on);
    on();
    return () => { window.removeEventListener('scroll', on, { capture: true }); window.removeEventListener('resize', on); cancelAnimationFrame(raf); };
  }, []);
  return tick > 0;
}

export const prefersReduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Hover/focus styles for an element whose resting styles are inline (the CSS in site.css
 *  reads these variables with !important, the only way to beat an inline style). */
export function hover(style: CSSProperties, h: { bg?: string; fg?: string; sh?: string; tf?: string; outline?: string }) {
  const v: Record<string, string> = {};
  const cls: string[] = [];
  if (h.bg) { v['--hbg'] = h.bg; cls.push('hv-bg'); }
  if (h.fg) { v['--hfg'] = h.fg; cls.push('hv-fg'); }
  if (h.sh) { v['--hsh'] = h.sh; cls.push('hv-sh'); }
  if (h.tf) { v['--htf'] = h.tf; cls.push('hv-tf'); }
  if (h.outline) { v['--fo'] = h.outline; cls.push('fv'); }
  return { style: { ...style, ...v } as CSSProperties, className: cls.join(' ') };
}

/** Text with the content marks: *words* in the accent color, \n as a line break. */
export function Rich({ text, accent = colors.primary.DEFAULT }: { text: string; accent?: string }) {
  return (
    <>
      {text.split('\n').map((line, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {line.split(/(\*[^*]+\*)/).map((part, j) =>
            part.startsWith('*') && part.endsWith('*') && part.length > 2
              ? <span key={j} style={{ color: accent }}>{part.slice(1, -1)}</span>
              : <Fragment key={j}>{part}</Fragment>)}
        </Fragment>
      ))}
    </>
  );
}

/** Lines of plain text joined by <br> (addresses). */
export const Lines = ({ text }: { text: string }) => <>{text.split('\n').map((l, i) => <Fragment key={i}>{i > 0 && <br />}{l}</Fragment>)}</>;

const RASTER = /^\/assets\/.+\.(png|jpe?g)$/i;

/** An image from the content. Local assets are served as the WebP copies made by
 *  scripts/copy-assets.mjs; an empty src shows the design's placeholder tile. */
export function Img({ image, style, sizes = '100vw', eager, ...rest }: {
  image: Pick<Image, 'src' | 'alt'> & { placeholder?: string };
  style?: CSSProperties; sizes?: string; eager?: boolean; 'aria-hidden'?: boolean; className?: string;
}) {
  if (!image.src) {
    return (
      <div aria-hidden style={{ ...style, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12, boxSizing: 'border-box', textAlign: 'center', fontSize: 13, fontWeight: 500, color: colors.fg.subtle }}>
        {image.placeholder}
      </div>
    );
  }
  const raster = RASTER.test(image.src);
  const base = image.src.replace(/\.(png|jpe?g)$/i, '');
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={raster ? base + '.webp' : image.src}
      srcSet={raster ? `${base}-1200.webp 1200w, ${base}.webp 2400w` : undefined}
      sizes={raster ? sizes : undefined}
      alt={image.alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      style={style}
      {...rest}
    />
  );
}

/** A content link: internal paths through next/link, mail and web links as plain anchors
 *  (web links open in a new tab, as in the design). */
export function SiteLink({ href, children, style, className, ...rest }: {
  href: string; children: ReactNode; style?: CSSProperties; className?: string; 'aria-label'?: string; ref?: Ref<HTMLAnchorElement>;
}) {
  if (/^https?:/.test(href)) return <a href={href} target="_blank" rel="noopener noreferrer" style={style} className={className} {...rest}>{children}</a>;
  if (href.startsWith('/') && !href.startsWith('//')) return <Link href={href} style={style} className={className} {...rest}>{children}</Link>;
  return <a href={href || undefined} style={style} className={className} {...rest}>{children}</a>;
}
