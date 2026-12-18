'use client';
import { useRef } from 'react';
import { colors } from '@nineacre/ui/tokens';
import type { SiteSettings } from '@nineacre/site';
import { Lines, PAD, SiteLink, clamp01, display, hover, label, lerp, smooth, useScrollTick, viewportH } from './kit';

/** The contact band every page ends with. */
export function Contact({ contact }: { contact: SiteSettings['contact'] }) {
  const mail = hover(
    { display: 'flex', alignItems: 'center', gap: 14, fontSize: 'clamp(16px,1.4vw,20px)', fontWeight: 400, color: colors.white, background: colors.primary.DEFAULT, padding: '20px 30px', borderRadius: 999, transition: 'background .25s, transform .25s' },
    { bg: colors.primary.hover, fg: colors.white, tf: 'translateY(-2px)' },
  );
  return (
    <section id="contact" data-screen-label="Contact" style={{ padding: `clamp(90px,11vw,170px) ${PAD}`, borderTop: `1px solid ${colors.ink}`, display: 'flex', flexDirection: 'column', gap: 36, scrollMarginTop: 70 }}>
      <h2 style={{ margin: 0, ...display, fontSize: 'clamp(60px,11.4vw,230px)', lineHeight: 0.9, letterSpacing: '-.05em', color: colors.ink, maxWidth: '11ch' }}>{contact.title}</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px 48px', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <p style={{ margin: 0, fontSize: 'clamp(15px,1.2vw,17px)', lineHeight: 1.7, maxWidth: '46ch', color: colors.fg[3] }}>{contact.body}</p>
        {contact.email && <a href={`mailto:${contact.email}`} {...mail}>{contact.email} <span>→</span></a>}
      </div>
    </section>
  );
}

/** The blue footer; the wordmark rises into place as the footer scrolls in. */
export function Footer({ footer }: { footer: SiteSettings['footer'] }) {
  const live = useScrollTick();
  const ref = useRef<HTMLElement>(null);
  const b = live ? ref.current?.getBoundingClientRect() : undefined;
  const vh = viewportH(live);
  const y = b ? lerp(40, 0, smooth(clamp01((vh - b.top) / b.height))) : 40;
  const linkStyle = { color: colors.white };
  return (
    <footer ref={ref} data-screen-label="Footer" data-print-hide style={{ background: colors.primary.DEFAULT, color: colors.white, padding: `clamp(56px,7vw,96px) ${PAD} 28px`, display: 'flex', flexDirection: 'column', gap: 'clamp(40px,6vw,80px)', overflow: 'hidden' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,200px),1fr))', gap: 32, fontSize: 14, lineHeight: 1.8, color: colors.wash[4] }}>
        {footer.columns.map((c) => (
          <div key={c.title} style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ ...label(10, '.24em', colors.frost), marginBottom: 10 }}>{c.title}</span>
            {c.items.map((it, i) => it.href
              ? <SiteLink key={i} href={it.href} style={linkStyle}><Lines text={it.label} /></SiteLink>
              : <span key={i}><Lines text={it.label} /></span>)}
          </div>
        ))}
      </div>
      <div style={{ ...display, fontSize: 116, lineHeight: 0.92, letterSpacing: '-.055em', color: colors.white, whiteSpace: 'nowrap', transform: `translateY(${y}%)`, transition: 'transform .1s linear' }}>{footer.wordmark}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', borderTop: '1px solid rgba(255,255,255,.3)', paddingTop: 20, fontSize: 12, color: colors.wash[4] }}>
        <span>
          {footer.copyright}
          {footer.legal.map((l) => (
            <span key={l.href}> · <SiteLink href={l.href} style={{ color: 'inherit', textDecoration: 'underline', textUnderlineOffset: 3 }}>{l.label}</SiteLink></span>
          ))}
        </span>
        <span>{footer.tagline}</span>
      </div>
    </footer>
  );
}
