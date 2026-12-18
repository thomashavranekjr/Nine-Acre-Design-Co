'use client';
// Work index and case-study sections (v7 routes "work" and "case").
import { useRef, useState, type CSSProperties } from 'react';
import { colors, site } from '@nineacre/ui/tokens';
import type { SectionProps } from '@nineacre/site';
import { EASE, Img, PAD, SiteLink, clamp01, display, hover, label, serif, useScrollTick, viewportH, viewportW } from '../kit';

export function PageTitle({ props: p }: { props: SectionProps<'page-title'> }) {
  return (
    <section data-screen-label={`${p.title} title`} style={{ padding: `clamp(120px,16svh,170px) ${PAD} clamp(28px,4vw,56px)` }}>
      <h1 style={{ margin: 0, ...display, fontSize: 'clamp(80px,17vw,330px)', lineHeight: 0.92, letterSpacing: '-.055em', color: colors.ink }}>{p.title}</h1>
    </section>
  );
}

const tileImg: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block', transition: `transform 1.1s ${EASE}` };

/** Project tiles in a 12-column grid; filters narrow them, each tile rises in as it enters. */
export function WorkGrid({ props: p }: { props: SectionProps<'work-grid'> }) {
  const live = useScrollTick();
  const [filter, setFilter] = useState(p.filters[0]?.key ?? 'all');
  const refs = useRef<(HTMLElement | null)[]>([]);
  const vh = viewportH(live), vw = viewportW(live);
  const isAll = filter === (p.filters[0]?.key ?? 'all');
  const shown = p.items.filter((t) => isAll || t.cats.includes(filter)).length;
  return (
    <section data-screen-label="Work" style={{ padding: `0 ${PAD} clamp(80px,10vw,150px)`, display: 'flex', flexDirection: 'column', gap: 'clamp(20px,2.4vw,32px)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', borderTop: `1px solid ${colors.ink}`, paddingTop: 14 }}>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {p.filters.map((f, i) => {
            const on = filter === f.key;
            const count = i === 0 ? p.items.length : p.items.filter((t) => t.cats.includes(f.key)).length;
            const b = hover({ border: 'none', cursor: 'pointer', padding: '8px 14px', borderRadius: 999, background: on ? colors.primary.DEFAULT : 'transparent', color: on ? colors.white : colors.ink, fontSize: 13.5, fontWeight: 400, transition: 'background .25s, color .25s', display: 'flex', gap: 6, alignItems: 'baseline' }, { bg: site.chipHover, fg: colors.ink });
            return <button key={f.key} type="button" aria-pressed={on} onClick={() => setFilter(f.key)} {...b}>{f.label}<span style={{ fontSize: 11, opacity: 0.65 }}>{count}</span></button>;
          })}
        </div>
        <span style={{ fontSize: 13, color: colors.fg.muted }}>{shown} projects</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12,minmax(0,1fr))', gap: 'clamp(28px,3.4vw,56px) clamp(14px,1.6vw,24px)', alignItems: 'start' }}>
        {p.items.map((t, i) => {
          const on = isAll || t.cats.includes(filter);
          const b = live ? refs.current[i]?.getBoundingClientRect() : undefined;
          const e = b ? clamp01((vh - b.top) / (vh * 0.35)) : 0;
          const span = vw < 700 ? 12 : isAll ? t.span : 6;
          const ratio = isAll || vw < 700 ? t.ratio : '4/3';
          const style: CSSProperties = { gridColumn: `span ${span}`, display: on ? 'flex' : 'none', flexDirection: 'column', gap: 14, color: colors.ink, opacity: e > 0.05 ? 1 : 0, transform: `translateY(${e > 0.05 ? 0 : 40}px)`, transition: `opacity 1s, transform 1.1s ${EASE}` };
          const inner = (
            <>
              <div style={{ position: 'relative', borderRadius: 16, aspectRatio: ratio, overflow: 'hidden', background: colors.line.DEFAULT }}>
                <Img image={t.image} className={t.image.src ? 'na-tile-img' : undefined} sizes={`(min-width: 700px) ${Math.round((span / 12) * 100)}vw, 100vw`} style={tileImg} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 14.5, lineHeight: 1.5 }}>
                <span><span style={{ fontWeight: 500 }}>{t.title}</span> <span style={{ color: colors.fg.muted }}>{t.blurb}</span></span>
                <span style={{ fontSize: 12.5, color: colors.primary.DEFAULT }}>{t.tags}</span>
              </div>
            </>
          );
          const ref = (el: HTMLElement | null) => { refs.current[i] = el; };
          return t.href
            ? <SiteLink key={i} ref={ref} href={t.href} style={style}>{inner}</SiteLink>
            : <div key={i} ref={ref} style={style}>{inner}</div>;
        })}
      </div>
    </section>
  );
}

const nextLinkStyle: CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 16, borderTop: `1px solid ${colors.ink}`, paddingTop: 18, color: colors.ink };
const slotBox = (ratio: string): CSSProperties => ({ position: 'relative', aspectRatio: ratio, background: colors.line.DEFAULT, borderRadius: 16, overflow: 'hidden' });
const fill: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' };

/** Product case study (Groundwork, Fieldnote, Tallyhouse, Ledgerline). */
export function CaseStudy({ props: p }: { props: SectionProps<'case-study'> }) {
  return (
    <section data-screen-label={`Case: ${p.title}`} style={{ padding: `clamp(120px,15svh,170px) ${PAD} clamp(80px,10vw,140px)`, display: 'flex', flexDirection: 'column', gap: 'clamp(40px,5vw,72px)' }}>
      {p.back.label && <SiteLink href={p.back.href} style={{ fontSize: 14, color: colors.fg.muted }}>{p.back.label}</SiteLink>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12,minmax(0,1fr))', gap: '32px clamp(14px,1.6vw,24px)' }}>
        <h1 className="na-main" style={{ margin: 0, ...display, fontSize: 'clamp(48px,7vw,128px)', lineHeight: 0.96, letterSpacing: '-.045em', color: colors.ink }}>{p.title}</h1>
        <span className="na-side" style={{ alignSelf: 'end', fontSize: 13, color: colors.primary.DEFAULT, fontWeight: 500 }}>{p.meta}</span>
      </div>
      <p style={{ margin: 0, ...serif, fontSize: 'clamp(24px,2.6vw,42px)', lineHeight: 1.2, letterSpacing: '-.02em', maxWidth: '30ch' }}>{p.lede}</p>
      <div style={slotBox('21/9')}><Img image={p.hero} eager style={fill} /></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,260px),1fr))', gap: '32px clamp(14px,1.6vw,24px)', borderTop: `1px solid ${colors.ink}`, paddingTop: 18, fontSize: 14.5, lineHeight: 1.7 }}>
        {p.facts.map((f, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ fontWeight: 500 }}>{f.label}</span><span style={{ color: colors.fg[3] }}>{f.value}</span></div>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,380px),1fr))', gap: 'clamp(14px,1.6vw,24px)' }}>
        {p.images.map((im, i) => <div key={i} style={slotBox('4/5')}><Img image={im} sizes="(min-width: 800px) 50vw, 100vw" style={fill} /></div>)}
      </div>
      {p.next.href && (
        <SiteLink href={p.next.href} style={nextLinkStyle}>
          <span style={{ fontSize: 14, color: colors.fg.muted }}>{p.next.label}</span>
          <span style={{ ...display, fontSize: 'clamp(32px,4vw,64px)', letterSpacing: '-.03em' }}>{p.next.title}</span>
        </SiteLink>
      )}
    </section>
  );
}

/** Brand case study (First Baptist Christian School, Holy Trinity). */
export function CaseGallery({ props: p }: { props: SectionProps<'case-gallery'> }) {
  return (
    <section data-screen-label="Case study" style={{ padding: '160px clamp(24px,6vw,120px) clamp(80px,10vw,140px)', display: 'flex', flexDirection: 'column', gap: 'clamp(40px,5vw,72px)' }}>
      {p.back.label && <SiteLink href={p.back.href} style={{ alignSelf: 'flex-start', ...label(11, '.22em') }}>{p.back.label}</SiteLink>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,400px),1fr))', gap: 32, alignItems: 'end' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <span style={label(12, '.26em')}>{p.kicker}</span>
          <h1 style={{ margin: 0, ...display, fontSize: 'clamp(44px,6vw,104px)', lineHeight: 1.02, letterSpacing: '-.02em', color: colors.ink }}>{p.title}</h1>
        </div>
        <p style={{ margin: 0, fontSize: 'clamp(16px,1.3vw,19px)', lineHeight: 1.65, maxWidth: '44ch' }}>{p.lede}</p>
      </div>
      <Img image={p.hero} eager style={{ width: '100%', display: 'block', borderRadius: 6 }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 'clamp(16px,2vw,28px)' }}>
        {p.images.map((im, i) => <Img key={i} image={im} sizes="(min-width: 900px) 50vw, 100vw" style={{ width: '100%', display: 'block', boxShadow: '0 12px 40px rgba(57,72,86,.10)' }} />)}
      </div>
      {p.next.href && (
        <SiteLink href={p.next.href} style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: `2px solid ${site.slateInk}`, paddingTop: 28, color: colors.ink }}>
          <span style={label(11, '.24em')}>{p.next.label}</span>
          <span style={{ ...display, fontSize: 'clamp(32px,4vw,64px)', lineHeight: 1.05 }}>{p.next.title}</span>
        </SiteLink>
      )}
    </section>
  );
}
