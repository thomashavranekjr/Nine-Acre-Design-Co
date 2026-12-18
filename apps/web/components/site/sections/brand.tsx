'use client';
// Brand page sections (v7 route "brand").
import { useRef, type CSSProperties } from 'react';
import { colors, site } from '@nineacre/ui/tokens';
import type { SectionProps } from '@nineacre/site';
import { Img, Rich, SiteLink, clamp01, display, hover, label, serif, useScrollTick, viewportH } from '../kit';

export function BrandHero({ props: p }: { props: SectionProps<'brand-hero'> }) {
  return (
    <section data-screen-label="Brand hero" style={{ minHeight: '92svh', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 40, padding: '150px clamp(24px,8vw,160px) 60px', boxSizing: 'border-box' }}>
      <span style={label(13, '.3em')}>{p.kicker}</span>
      <h1 style={{ margin: 0, ...display, fontSize: 'clamp(56px,9vw,164px)', lineHeight: 1, letterSpacing: '-.025em', color: colors.ink }}><Rich text={p.title} /></h1>
      <p style={{ margin: 0, fontSize: 'clamp(17px,1.5vw,21px)', lineHeight: 1.6, maxWidth: '44ch' }}>{p.body}</p>
    </section>
  );
}

const ring = (w: string, bw: string, a: number): CSSProperties => ({ position: 'absolute', width: w, aspectRatio: 1, borderRadius: '50%', border: `${bw} solid rgba(68,121,154,${a})` });
const dot = (w: string, bg: string, extra: CSSProperties = {}): CSSProperties => ({ width: w, aspectRatio: 1, borderRadius: '50%', background: bg, ...extra });

/** The drawn mark for each quality (shapes only, no images). */
function Art({ kind }: { kind: SectionProps<'qualities'>['items'][number]['art'] }) {
  const tile: CSSProperties = { aspectRatio: 1, borderRadius: 4, background: colors.white, display: 'flex', alignItems: 'center', justifyContent: 'center' };
  switch (kind) {
    case 'simple':
      return <div style={tile}><div style={dot('34%', site.slateInk)} /></div>;
    case 'memorable':
      return <div style={{ ...tile, position: 'relative' }}><div style={ring('72%', '1px', 0.25)} /><div style={ring('52%', '1.5px', 0.5)} /><div style={dot('30%', colors.primary.DEFAULT)} /></div>;
    case 'original':
      return (
        <div style={{ aspectRatio: 1, borderRadius: 4, background: colors.white, padding: '22%', boxSizing: 'border-box', display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '12%' }}>
          {Array.from({ length: 9 }, (_, i) => <div key={i} style={i === 4 ? { background: colors.primary.DEFAULT, borderRadius: '50%' } : { background: site.stone, borderRadius: 2 }} />)}
        </div>
      );
    case 'versatile':
      return (
        <div style={{ aspectRatio: 1, borderRadius: 4, overflow: 'hidden', display: 'grid', gridTemplateRows: 'repeat(3,1fr)' }}>
          {([[colors.white, site.slateInk], [colors.primary.DEFAULT, colors.white], [site.slateInk, colors.mist]] as const).map(([bg, fg], i) => (
            <div key={i} style={{ background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div style={{ height: '44%', aspectRatio: 1, borderRadius: '50%', background: fg }} /></div>
          ))}
        </div>
      );
    case 'scalable':
      return (
        <div style={{ ...tile, alignItems: 'flex-end', gap: '9%', paddingBottom: '22%', boxSizing: 'border-box' }}>
          {['9%', '20%', '38%'].map((w) => <div key={w} style={dot(w, site.slateInk)} />)}
        </div>
      );
  }
}

export function Qualities({ props: p }: { props: SectionProps<'qualities'> }) {
  return (
    <section data-screen-label="Qualities" style={{ background: site.cream, padding: 'clamp(80px,10vw,150px) clamp(24px,6vw,120px)', display: 'flex', flexDirection: 'column', gap: 'clamp(40px,5vw,72px)' }}>
      <h2 style={{ margin: 0, ...display, fontSize: 'clamp(40px,5vw,84px)', lineHeight: 1.04, letterSpacing: '-.02em', color: colors.ink, maxWidth: '18ch' }}><Rich text={p.title} /></h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,190px),1fr))', gap: 12 }}>
        {p.items.map((it, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Art kind={it.art} />
            <span style={{ ...serif, fontSize: 28, color: colors.ink }}>{it.title}</span>
            <span style={{ fontSize: 14, lineHeight: 1.55 }}>{it.body}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Pinned for 340svh: three steps, each changing the mock portal beside them. */
export function PortalStory({ props: p }: { props: SectionProps<'portal-story'> }) {
  const live = useScrollTick();
  const ref = useRef<HTMLElement>(null);
  const vh = viewportH(live);
  const b = live ? ref.current?.getBoundingClientRect() : undefined;
  const pr = b ? clamp01(-b.top / Math.max(1, b.height - vh)) : 0;
  const st = pr < 0.36 ? 0 : pr < 0.7 ? 1 : 2;
  const badge = (['Work in progress', 'In review', 'Live'] as const)[st];
  const badgeBg = [colors.primary.DEFAULT, site.review, colors.ink][st];
  const url = st === 2 ? 'brand.yourcompany.com' : 'portal.nineacredesign.com/first-baptist';
  const side = st === 2 ? site.fbcs.navy : site.slateInk;
  const k9 = label(9, '.2em');
  const mark = (bg: string, src: string): React.ReactNode => (
    <div style={{ aspectRatio: 1, borderRadius: 4, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Img image={{ src, alt: '' }} sizes="80px" style={{ width: '46%', display: 'block' }} />
    </div>
  );
  return (
    <section ref={ref} data-screen-label="Living brand portal" style={{ height: '340svh', position: 'relative' }}>
      <div style={{ position: 'sticky', top: 0, height: '100svh', boxSizing: 'border-box', padding: '96px clamp(24px,6vw,120px) 40px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,360px),1fr))', gap: 'clamp(32px,5vw,96px)', alignItems: 'center', overflow: 'hidden' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <span style={label(13, '.3em')}>{p.kicker}</span>
          <h2 style={{ margin: 0, ...display, fontSize: 'clamp(40px,4.8vw,84px)', lineHeight: 1.04, letterSpacing: '-.02em', color: colors.ink }}><Rich text={p.title} /></h2>
          <div style={{ display: 'grid' }}>
            {p.steps.map((s, i) => (
              <div key={i} style={{ gridArea: '1/1', display: 'flex', flexDirection: 'column', gap: 10, opacity: st === i ? 1 : 0, transform: `translateY(${st === i ? 0 : i < st ? -16 : 16}px)`, transition: 'opacity .5s, transform .5s' }}>
                <span style={{ ...serif, fontSize: 26, color: colors.ink }}>{s.title}</span>
                <p style={{ margin: 0, fontSize: 16, lineHeight: 1.65, maxWidth: '40ch' }}>{s.body}</p>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {p.steps.map((_, i) => <div key={i} style={{ height: 3, width: 56, borderRadius: 2, background: i <= st ? colors.primary.DEFAULT : site.stone, transition: 'background .4s' }} />)}
          </div>
        </div>
        <div style={{ position: 'relative' }} aria-hidden>
          <div style={{ borderRadius: 8, overflow: 'hidden', background: colors.white, boxShadow: `0 0 0 1px ${site.stone}, 0 30px 80px rgba(57,72,86,.14)`, display: 'flex', flexDirection: 'column' }}>
            <div style={{ background: site.cream, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 7 }}>
              {[0, 1, 2].map((i) => <span key={i} style={{ width: 9, height: 9, borderRadius: '50%', background: site.dot }} />)}
              <span style={{ marginLeft: 12, flex: 1, minWidth: 0, background: colors.white, borderRadius: 4, padding: '5px 12px', fontSize: 11, color: site.slate, fontWeight: 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{url}</span>
              <span style={{ padding: '5px 10px 3px', borderRadius: 999, background: badgeBg, ...label(9, '.18em', colors.white), whiteSpace: 'nowrap', transition: 'background .4s' }}>{badge}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(96px,26%) minmax(0,1fr)', minHeight: 'clamp(280px,40svh,420px)' }}>
              <div style={{ background: side, padding: '18px 16px', display: 'flex', flexDirection: 'column', gap: 12, ...label(9, '.2em', 'rgba(255,255,255,.72)'), transition: 'background .6s' }}>
                <span style={{ color: colors.white }}>Our story</span><span>Logo</span><span>Color</span><span>Typography</span><span>Voice</span><span>Templates</span><span>Downloads</span>
              </div>
              <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14, position: 'relative' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={k9}>Logo suite</span><span style={{ ...serif, fontSize: 22, color: colors.ink }}>Primary mark</span></div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 10 }}>
                  {mark(site.cream, '/assets/work/fbcs-mark-blue.png')}
                  {mark(site.fbcs.blue, '/assets/work/fbcs-mark-white.png')}
                  {mark(site.fbcs.navy, '/assets/work/fbcs-mark-white.png')}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>{[site.fbcs.blue, site.fbcs.navy, site.cream, site.fbcs.ink].map((c) => <div key={c} style={{ flex: 1, height: 26, borderRadius: 3, background: c }} />)}</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 10, fontWeight: 500, color: colors.primary.DEFAULT }}>
                  {['Download SVG', 'PNG', 'EPS'].map((t) => <span key={t} style={{ padding: '4px 10px', border: `1px solid ${colors.primary.DEFAULT}`, borderRadius: 999 }}>{t}</span>)}
                </div>
                <div style={{ position: 'absolute', right: 16, top: 58, width: 'min(62%,220px)', background: colors.white, borderRadius: 6, boxShadow: '0 12px 32px rgba(57,72,86,.18)', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6, opacity: st >= 1 ? 1 : 0, transform: `translateY(${st >= 1 ? 0 : 12}px)`, transition: 'opacity .5s, transform .5s' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 22, height: 22, borderRadius: '50%', background: colors.primary.DEFAULT, color: colors.white, fontSize: 9, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>AR</span>
                    <span style={{ fontSize: 11, fontWeight: 500 }}>Anna R.</span>
                  </div>
                  <span style={{ fontSize: 11, lineHeight: 1.5 }}>Love the reversed version. Approved for athletics.</span>
                  <span style={{ alignSelf: 'flex-start', padding: '3px 8px 2px', borderRadius: 999, background: colors.frost, ...label(8, '.16em', colors.ink) }}>Approved</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function CtaSplit({ props: p }: { props: SectionProps<'cta-split'> }) {
  const a = hover({ alignSelf: 'flex-start', ...label(12, '.22em', colors.white), padding: '16px 26px 14px', borderRadius: 999, background: colors.primary.DEFAULT }, { bg: colors.primary.DEFAULT, fg: colors.white });
  return (
    <section data-screen-label="Call to action" style={{ padding: 'clamp(90px,12vw,180px) clamp(24px,8vw,160px)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 'clamp(40px,6vw,120px)', alignItems: 'end' }}>
      <h2 style={{ margin: 0, ...display, fontSize: 'clamp(52px,7.4vw,132px)', lineHeight: 1, letterSpacing: '-.025em', color: colors.ink }}><Rich text={p.title} /></h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
        <p style={{ margin: 0, fontSize: 'clamp(17px,1.4vw,20px)', lineHeight: 1.65, maxWidth: '40ch' }}>{p.body}</p>
        {p.link.label && <SiteLink href={p.link.href} {...a}>{p.link.label}</SiteLink>}
      </div>
    </section>
  );
}
