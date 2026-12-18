'use client';
// Home page sections (design/Nine Acre Design Site v7.dc.html, route "home").
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { colors, site } from '@nineacre/ui/tokens';
import type { SectionProps } from '@nineacre/site';
import { EASE, Img, PAD, Rich, SiteLink, clamp01, display, hover, label, lerp, serif, useScrollTick, viewportH, viewportW } from '../kit';

/** Flips to true shortly after mount: the prototype's load-in. */
function useLoaded(delay = 120) {
  const [on, set] = useState(false);
  useEffect(() => { const t = setTimeout(() => set(true), delay); return () => clearTimeout(t); }, [delay]);
  return on;
}

const rise = (on: boolean, y: number, d: string, ease = 'cubic-bezier(.2,.7,.2,1)'): CSSProperties => ({
  opacity: on ? 1 : 0, transform: `translateY(${on ? 0 : y}px)`, transition: `opacity 1.1s ${ease} ${d}, transform 1.1s ${ease} ${d}`,
});

export function Hero({ props: p }: { props: SectionProps<'hero'> }) {
  const on = useLoaded();
  const primary = hover({ fontSize: 15, fontWeight: 400, padding: '15px 26px', borderRadius: 999, background: colors.ink, color: colors.white, transition: 'background .25s' }, { bg: colors.primary.DEFAULT, fg: colors.white });
  const secondary = hover({ fontSize: 15, fontWeight: 400, padding: '15px 22px', borderRadius: 999, background: colors.wash[2], color: colors.ink, transition: 'background .25s' }, { bg: site.hover, fg: colors.ink });
  return (
    <section data-screen-label="Hero" style={{ position: 'relative', background: colors.white, padding: `clamp(130px,22svh,220px) ${PAD} clamp(56px,9svh,96px)`, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
      <h1 style={{ margin: 0, maxWidth: '16ch', ...display, fontSize: 'clamp(44px,7.4vw,138px)', lineHeight: 1, letterSpacing: '-.03em', color: colors.ink }}>
        {p.lines.map((l, i) => (
          <span key={i} style={{ display: 'flow-root' }}>
            <span style={{ display: 'block', width: 'fit-content', maxWidth: '100%', margin: '-.14em auto -.24em', padding: '.14em .06em .24em', textWrap: 'balance', color: colors.ink, ...rise(on, 40, `${(0.1 + i * 0.12).toFixed(2)}s`) }}>{l}</span>
          </span>
        ))}
      </h1>
      <p style={{ margin: 'clamp(22px,3.6svh,36px) 0 0', maxWidth: '46ch', fontSize: 'clamp(16px,1.35vw,20px)', lineHeight: 1.6, color: site.slate, textWrap: 'balance', ...rise(on, 40, '.38s') }}>{p.body}</p>
      <div style={{ marginTop: 'clamp(28px,4.4svh,44px)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, flexWrap: 'wrap', ...rise(on, 40, '.5s') }}>
        {p.primary.label && <SiteLink href={p.primary.href} {...primary}>{p.primary.label}</SiteLink>}
        {p.secondary.label && <SiteLink href={p.secondary.href} {...secondary}>{p.secondary.label}</SiteLink>}
      </div>
      {p.tagline && <span style={{ marginTop: 18, fontSize: 13, color: colors.fg.subtle, opacity: on ? 1 : 0, transition: 'opacity 1.2s .65s' }}>{p.tagline}</span>}
    </section>
  );
}

export function SectionHeader({ props: p }: { props: SectionProps<'section-header'> }) {
  const a = hover({ fontSize: 14.5, color: colors.ink, borderBottom: `1px solid ${colors.ink}`, paddingBottom: 2 }, { fg: colors.primary.DEFAULT });
  return (
    <div data-screen-label={p.kicker || 'Section header'} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 24, flexWrap: 'wrap', padding: `clamp(96px,11vw,168px) ${PAD} clamp(32px,4vw,56px)` }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {p.kicker && <span style={label(11, '.28em')}>{p.kicker}</span>}
        <h2 style={{ margin: 0, ...display, fontSize: 'clamp(36px,4.4vw,76px)', lineHeight: 1.06, letterSpacing: '-.03em', textWrap: 'balance', color: colors.ink, maxWidth: '18ch' }}><Rich text={p.title} /></h2>
      </div>
      {p.link.label && <SiteLink href={p.link.href} {...a}>{p.link.label}</SiteLink>}
    </div>
  );
}

/** Full-screen product: screens rotate every 5 seconds with progress bars under the name. */
export function ProductShowcase({ props: p }: { props: SectionProps<'product-showcase'> }) {
  const live = useScrollTick();
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState({ i: 0, fill: false });
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const n = Math.max(1, p.chapters.length);
  const start = (from: number) => {
    clearInterval(timer.current);
    setState({ i: from, fill: false });
    requestAnimationFrame(() => requestAnimationFrame(() => setState((s) => ({ ...s, fill: true }))));
    timer.current = setInterval(() => {
      setState((s) => ({ i: (s.i + 1) % n, fill: false }));
      requestAnimationFrame(() => requestAnimationFrame(() => setState((s) => ({ ...s, fill: true }))));
    }, 5000);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { start(0); return () => clearInterval(timer.current); }, [n]);

  const vh = viewportH(live);
  const b = live ? ref.current?.getBoundingClientRect() : undefined;
  const zin = b ? clamp01((vh - b.top) / vh) : 0;
  const ch = p.chapters[state.i] ?? { desktop: 0, phone: 0 };
  const z = site.zap;
  const cta = hover({ alignSelf: 'flex-start', fontSize: 14, fontWeight: 400, padding: 'clamp(10px,1.8svh,13px) 20px', borderRadius: 999, background: z.amber, color: z.bg }, { bg: colors.white, fg: z.bg });
  const shot = (on: boolean, t: string, pos = 'top left'): CSSProperties => ({ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, display: 'block', opacity: on ? 1 : 0, transition: `opacity ${t}` });
  return (
    <section ref={ref} data-screen-label={`Product: ${p.name}`} style={{ height: '100svh', minHeight: 560, position: 'relative', background: colors.white }}>
      <div style={{ position: 'relative', height: '100%', overflow: 'hidden', background: z.bg, color: colors.white, boxSizing: 'border-box', padding: `clamp(70px,10svh,110px) ${PAD} clamp(16px,3svh,40px)`, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,380px),1fr))', gap: 'clamp(24px,4vw,72px)', alignItems: 'center' }}>
        <div style={{ position: 'absolute', right: '-10vw', top: '-20svh', width: '70vw', height: '70vw', borderRadius: '50%', background: 'radial-gradient(closest-side,rgba(242,163,58,.16),rgba(242,163,58,0))', pointerEvents: 'none' }} />
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 'clamp(18px,4svh,40px)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'clamp(14px,1.6vw,22px)' }}>
            {p.icon.src && <Img image={p.icon} sizes="112px" style={{ width: 'clamp(64px,min(7vw,11svh),112px)', height: 'auto', display: 'block', borderRadius: '22%', boxShadow: '0 0 0 1px rgba(207,198,230,.18), 0 20px 50px rgba(0,0,0,.45)' }} />}
            <span style={label(11, '.26em', z.lilac)}>{p.kicker}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'clamp(8px,1.4svh,14px)' }}>
            <span style={{ display: 'block', overflow: 'hidden', fontSize: 'clamp(48px,min(9vw,13svh),190px)', padding: '.16em .24em .32em', margin: '-.16em -.24em -.32em' }}>
              <span style={{ display: 'block', textWrap: 'balance', ...display, fontSize: 'clamp(48px,min(9vw,13svh),190px)', lineHeight: 0.92, letterSpacing: '-.055em', color: colors.white, transform: `translateY(${zin > 0.35 ? 0 : 110}%)`, transition: `transform 1.1s ${EASE}` }}>{p.name}</span>
            </span>
            <p style={{ margin: 0, ...serif, fontSize: 'clamp(19px,min(2.4vw,3.8svh),38px)', lineHeight: 1.15, letterSpacing: '-.02em', color: colors.white }}><Rich text={p.tagline} accent={z.amber} /></p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${n},minmax(0,1fr))`, gap: 12, maxWidth: 560 }}>
            {p.chapters.map((c, i) => {
              const on = i === state.i;
              return (
                <button key={i} type="button" onClick={() => start(i)} aria-label={c.label} style={{ border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left', padding: '10px 0', display: 'flex', flexDirection: 'column', gap: 6, position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 2, borderRadius: 2, background: 'rgba(207,198,230,.2)' }} />
                  <span style={{ position: 'absolute', left: 0, top: 0, height: 2, borderRadius: 2, width: `${on && state.fill ? 100 : 0}%`, background: z.amber, transition: on && state.fill ? 'width 4.9s linear' : 'none' }} />
                </button>
              );
            })}
          </div>
          {p.cta.label && <SiteLink href={p.cta.href} {...cta}>{p.cta.label}</SiteLink>}
        </div>
        <div style={{ position: 'relative', height: '100%', minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `translateY(${(0.5 - zin) * 30}px)` }}>
          <div style={{ position: 'relative', width: 'min(100%,calc(66svh * 1.55),900px)', marginRight: '8%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ width: '86%', aspectRatio: '2380/1540', boxSizing: 'content-box', padding: '1.4%', borderRadius: '14px 14px 0 0', background: z.bezel, boxShadow: '0 0 0 1px rgba(207,198,230,.16), 0 40px 110px rgba(0,0,0,.55)', position: 'relative' }}>
              <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 3, overflow: 'hidden', background: z.screen }}>
                {p.desktop.map((im, i) => <Img key={i} image={im} sizes="(min-width: 900px) 50vw, 90vw" style={shot(ch.desktop === i, '.7s')} />)}
              </div>
            </div>
            <div style={{ width: '100%', height: 'clamp(8px,1.6svh,16px)', borderRadius: '2px 2px 14px 14px', background: `linear-gradient(180deg,${z.base[0]} 0%,${z.base[1]} 60%,${z.base[2]} 100%)`, position: 'relative', boxShadow: '0 18px 40px rgba(0,0,0,.45)' }}>
              <span style={{ position: 'absolute', top: 0, left: '50%', width: '14%', height: '40%', marginLeft: '-7%', borderRadius: '0 0 8px 8px', background: z.notch }} />
            </div>
            <div style={{ position: 'absolute', right: '-9%', bottom: '-6%', height: '82%', aspectRatio: '1170/2532', boxSizing: 'border-box', padding: 'min(1.1svh,.55vw)', borderRadius: 'min(4.6svh,2.3vw)', background: z.bezel, boxShadow: '0 0 0 1px rgba(207,198,230,.2), 0 30px 80px rgba(0,0,0,.6)' }}>
              <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 'min(3.6svh,1.8vw)', overflow: 'hidden', background: z.bg }}>
                {p.phone.map((im, i) => <Img key={i} image={im} sizes="240px" style={shot(ch.phone === i, '.6s', 'top')} />)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** A full-bleed project image: parallax on the image, the name slides up into view. */
export function Feature({ props: p }: { props: SectionProps<'feature'> }) {
  const live = useScrollTick();
  const ref = useRef<HTMLElement>(null);
  const vh = viewportH(live), vw = viewportW(live);
  const b = live ? ref.current?.getBoundingClientRect() : undefined;
  const prog = b ? clamp01((vh - b.top) / (vh + b.height)) : 0;
  const ent = b ? clamp01((vh - b.top) / (vh * 0.6)) : 0;
  const sc = lerp(1.18, 1.02, prog), ty = lerp(-30, 30, prog), ny = ent > 0.5 ? 0 : 105;
  const devices = p.variant === 'devices';
  const d = site.devices;
  const box: CSSProperties = { position: 'relative', display: 'block', height: 'clamp(460px,92svh,1100px)', overflow: 'hidden', color: colors.white, background: colors.ink };
  const inner = (
    <>
      {devices && <div style={{ position: 'absolute', inset: 0, background: d.bg }} />}
      <Img image={devices ? { ...p.image, alt: '' } : { ...p.image, alt: p.image.alt || p.title }} aria-hidden={devices || undefined}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: devices ? '28% 40%' : undefined, display: 'block', transform: `scale(${sc}) translateY(${ty}px)`, pointerEvents: 'none' }} />
      {devices ? (
        <>
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg,rgba(6,32,61,.18) 0%,rgba(6,32,61,.28) 45%,rgba(6,32,61,.48) 100%)', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', left: PAD, right: PAD, top: 'clamp(70px,10svh,110px)', bottom: 'clamp(150px,30svh,320px)', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 'clamp(0px,4vw,80px)', transform: `translateY(${ty}px)` }}>
            <div style={{ height: 'min(100%,44vw)', aspectRatio: 1.55, flexShrink: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{ width: '84%', flex: 1, minHeight: 0, boxSizing: 'border-box', padding: '1.6% 1.6% 2.4%', borderRadius: '16px 16px 0 0', background: d.bezel, boxShadow: `0 0 0 1px ${d.edge}, 0 40px 100px rgba(0,0,0,.5)`, position: 'relative' }}>
                <span style={{ position: 'absolute', top: '.7%', left: '50%', width: 5, height: 5, marginLeft: -2.5, borderRadius: '50%', background: d.edge }} />
                <div style={{ width: '100%', height: '100%', borderRadius: 3, overflow: 'hidden', background: d.screen }}>
                  <Img image={p.laptop} sizes="(min-width: 900px) 45vw, 80vw" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top', display: 'block' }} />
                </div>
              </div>
              <div style={{ width: '100%', height: '4.5%', minHeight: 8, borderRadius: '2px 2px 14px 14px', background: `linear-gradient(180deg,${d.base[0]} 0%,${d.base[1]} 60%,${d.base[2]} 100%)`, position: 'relative', boxShadow: '0 18px 40px rgba(0,0,0,.4)' }}>
                <span style={{ position: 'absolute', top: 0, left: '50%', width: '14%', height: '40%', marginLeft: '-7%', borderRadius: '0 0 8px 8px', background: d.notch }} />
              </div>
            </div>
            <div style={{ position: 'relative', zIndex: 3, height: 'min(74%,30vw)', aspectRatio: '9/19.1', flexShrink: 0, marginLeft: 'calc(min(74%,30vw) * -0.2)', alignSelf: 'flex-end', marginBottom: '-2%', boxSizing: 'border-box', padding: 'min(1.4svh,0.6vw)', borderRadius: 'min(5svh,2.4vw)', background: d.bezel, boxShadow: `0 0 0 1px ${d.edge}, 0 30px 80px rgba(0,0,0,.55)` }}>
              <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 'min(3.8svh,1.9vw)', overflow: 'hidden', background: d.screen }}>
                <Img image={p.phone} sizes="240px" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top', display: 'block' }} />
                <span style={{ position: 'absolute', top: '2.2%', left: '50%', width: '30%', height: '3.2%', transform: 'translateX(-50%)', borderRadius: 999, background: d.bezel }} />
              </div>
            </div>
          </div>
          <div style={{ position: 'absolute', inset: 'auto 0 0 0', height: '32%', background: `linear-gradient(180deg,rgba(6,32,61,0) 0%,${d.bg} 70%)`, pointerEvents: 'none' }} />
        </>
      ) : (
        <div style={{ position: 'absolute', inset: 'auto 0 0 0', height: '60%', background: 'linear-gradient(180deg,rgba(20,30,38,0) 0%,rgba(20,30,38,.55) 100%)', pointerEvents: 'none' }} />
      )}
      <div style={{ position: 'absolute', left: PAD, right: PAD, bottom: 'clamp(24px,4svh,48px)', display: 'flex', flexWrap: vw < 640 ? 'wrap' : 'nowrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '8px clamp(24px,3vw,48px)', pointerEvents: 'none' }}>
        <span style={{ display: 'block', overflow: 'hidden', minWidth: 0, flex: '0 1 auto', fontSize: 'clamp(40px,min(9vw,14svh),200px)', padding: '.16em .24em .32em', margin: '-.16em -.24em -.32em' }}>
          <span style={{ display: 'block', textWrap: 'balance', ...display, fontSize: 'clamp(40px,min(9vw,14svh),200px)', lineHeight: 0.98, letterSpacing: '-.05em', color: colors.white, transform: `translateY(${ny}%)`, transition: `transform 1.1s ${EASE}` }}>{p.title}</span>
        </span>
        <div style={{ display: 'flex', gap: 'clamp(16px,2vw,32px)', alignItems: 'baseline', flexShrink: 0, whiteSpace: 'nowrap', paddingBottom: 'clamp(6px,1.2svh,14px)', ...label(11, '.26em', colors.white) }}><span style={{ textAlign: 'right' }}>{p.tags}</span></div>
      </div>
    </>
  );
  return p.href
    ? <SiteLink ref={ref as React.RefObject<HTMLAnchorElement>} href={p.href} style={box}>{inner}</SiteLink>
    : <div ref={ref as React.RefObject<HTMLDivElement>} data-screen-label={p.title} style={box}>{inner}</div>;
}

export function IndexLink({ props: p }: { props: SectionProps<'index-link'> }) {
  const a = hover({ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 24, padding: `clamp(36px,5vw,64px) ${PAD}`, borderBottom: `1px solid ${site.rule}`, color: colors.ink }, { fg: colors.primary.DEFAULT });
  return (
    <SiteLink href={p.href} {...a}>
      <span style={label(11, '.28em')}>{p.kicker}</span>
      <span style={{ ...display, fontSize: 'clamp(44px,7vw,140px)', lineHeight: 0.95, letterSpacing: '-.045em' }}>{p.label}</span>
    </SiteLink>
  );
}

export function Marquee({ props: p }: { props: SectionProps<'marquee'> }) {
  const words = [...p.words, ...p.words];
  return (
    <section data-screen-label="Disciplines" aria-label={p.words.join(', ')} style={{ padding: 'clamp(28px,4vw,48px) 0', overflow: 'hidden' }}>
      <div aria-hidden style={{ display: 'flex', width: 'max-content', whiteSpace: 'nowrap', ...serif, fontSize: 'clamp(34px,5vw,84px)', letterSpacing: '-.03em', color: colors.ink, animation: 'naMarq 38s linear infinite' }}>
        {words.map((w, i) => (
          <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 'clamp(28px,4vw,64px)', paddingRight: 'clamp(28px,4vw,64px)' }}>
            {w}<span style={{ width: 10, height: 10, borderRadius: '50%', background: colors.primary.DEFAULT, display: 'inline-block' }} />
          </span>
        ))}
      </div>
    </section>
  );
}

export function Principles({ props: p }: { props: SectionProps<'principles'> }) {
  return (
    <section id={p.anchor || undefined} data-screen-label={p.kicker || 'Principles'} className="na-split" style={{ padding: `clamp(96px,11vw,168px) ${PAD}`, display: 'grid', gridTemplateColumns: 'repeat(12,minmax(0,1fr))', gap: '40px clamp(14px,1.6vw,24px)', borderTop: `1px solid ${site.rule}`, scrollMarginTop: 70 }}>
      <div className="na-side" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span style={label(11, '.28em')}>{p.kicker}</span>
        <span style={{ fontSize: 14, color: colors.fg.muted, lineHeight: 1.6 }}>{p.side}</span>
      </div>
      <div className="na-main" style={{ display: 'flex', flexDirection: 'column', gap: 'clamp(48px,6vw,88px)' }}>
        <h2 style={{ margin: 0, ...display, fontSize: 'clamp(36px,4.4vw,76px)', lineHeight: 1.06, letterSpacing: '-.03em', textWrap: 'balance', color: colors.ink, maxWidth: '20ch' }}><Rich text={p.title} /></h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,240px),1fr))', gap: '32px clamp(14px,1.6vw,24px)' }}>
          {p.items.map((it, i) => (
            <div key={i} style={{ borderTop: `1px solid ${colors.ink}`, paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <span style={label(11, '.2em')}>{String(i + 1).padStart(2, '0')}</span>
              <span style={{ fontSize: 19, fontWeight: 400 }}>{it.title}</span>
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.7, color: colors.fg[3] }}>{it.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
