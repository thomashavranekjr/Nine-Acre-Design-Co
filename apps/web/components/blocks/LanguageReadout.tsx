'use client';
// PCS Brand language audit (Readout). Content comes from the portal design via @nineacre/db.
import { useState } from 'react';
import { CaretDown } from '@phosphor-icons/react';
import { languageReadout as R, type ReadoutCard } from '@nineacre/db';
import { cx } from '@/components/ui';
import { ReadoutFrame, Section } from './readout-parts';

const isQuote = (t: string) => /^["“]/.test(t) || /\b(I|I'm|I've|my|me)\b/.test(t);
const Link = ({ l }: { l: { l: string; c: 'b' | 'p' } }) => (
  <span className={cx('flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-[11.5px] font-medium', l.c === 'b' ? 'bg-[#E6EFF5] text-tint-blue-fg' : 'bg-[#F8E9F0] text-[#9C4570]')}>
    <span className={cx('size-1.5 rounded-full', l.c === 'b' ? 'bg-primary' : 'bg-[#C46A95]')} />{l.l}
  </span>
);

function Cards({ list, wide }: { list: ReadoutCard[]; wide: boolean }) {
  const [open, setOpen] = useState<Record<number, boolean>>({});
  return (
    <div className="flex flex-col border-b border-line-2">
      {list.map((c, i) => {
        const cnt = c.groups.reduce((t, g) => t + g.items.length, 0), on = !!open[i];
        return (
          <div key={c.name} className={cx('grid min-w-0 items-start gap-x-10 gap-y-3 border-t border-line-2 py-5', wide ? 'grid-cols-[minmax(180px,240px)_minmax(0,1fr)]' : 'grid-cols-1')}>
            <div className="flex min-w-0 flex-col gap-2.5">
              <span className="text-[15.5px] font-semibold leading-[1.35]">{c.name}</span>
              <div className="flex items-center gap-3">
                <span className="min-w-5 font-display-72 text-[26px] leading-none tabular-nums">{cnt}</span>
                <div className="h-1 max-w-40 flex-1 overflow-hidden rounded-sm bg-line"><div className="h-full rounded-sm bg-primary" style={{ width: `${Math.round((cnt / 11) * 100)}%` }} /></div>
              </div>
            </div>
            <div className="flex min-w-0 flex-col gap-3">
              <span className="text-sm leading-[1.6] text-fg-3">{c.summary}</span>
              {c.links.length ? <div className="flex flex-wrap gap-1.5">{c.links.map((l) => <Link key={l.l} l={l} />)}</div>
                : <span className="self-start rounded-pill px-2.5 py-1 text-[11.5px] text-fg-subtle shadow-[inset_0_0_0_1px_#DDE3E8]">No mapped relationships</span>}
              <button type="button" aria-expanded={on} onClick={() => setOpen((o) => ({ ...o, [i]: !o[i] }))} className="flex items-center gap-2 self-start py-1 text-[13px] font-medium text-primary transition-colors hover:text-ink">
                Source language ({cnt})<CaretDown size={12} className={cx('text-fg-muted transition-transform', on && 'rotate-180')} />
              </button>
            </div>
            {on && (
              <div className="col-span-full flex max-w-[72ch] flex-col gap-3.5 pt-1.5">
                {c.groups.map((g, gi) => (
                  <div key={gi} className="flex flex-col gap-2">
                    {g.label && <span className="label text-[9.5px] tracking-[.2em] text-fg-muted">{g.label} · {g.items.length}</span>}
                    {g.items.map((t) => {
                      const q = isQuote(t);
                      return <div key={t} className={cx('border-l-2 text-pretty', q ? 'rounded-r-[10px] border-mist bg-[#F5F8FA] px-3.5 py-3 font-display-72 text-[15.5px] leading-[1.55] text-ink' : 'border-[#E3E8EC] px-3 py-1.5 text-[13.5px] leading-[1.6] text-fg-2')}>{t}</div>;
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function LanguageReadout({ wide }: { wide: boolean }) {
  const valuesTotal = R.values.reduce((t, c) => t + c.groups.reduce((a, g) => a + g.items.length, 0), 0);
  return (
    <ReadoutFrame wide={wide} prefix="ra" toc={['Overview', 'Mission & vision', 'A Christian Harbor', 'Prepared for life', 'Values']}>
      <Section id="ra-1" n="01" title="Overview">
        <p className="max-w-[68ch] text-[15px] leading-[1.75] text-fg-2 text-pretty">Language from PCS&apos;s existing materials and testimonials was collected and affinity-mapped into two pillars, seven themes, and seven values, then linked back to the Mission and Vision.</p>
        <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(110px,1fr))]">
          {([[68, 'language items mapped'], [2, 'pillars'], [7, 'themes'], [7, 'values'], [11, 'mapped relationships']] as const).map(([n, l]) => (
            <div key={l} className="flex flex-col gap-1.5 border-t border-line-3 pt-3.5"><span className="font-display-72 text-[40px] leading-none tracking-[-.03em] tabular-nums">{n}</span><span className="text-[12.5px] leading-[1.4] text-fg-muted">{l}</span></div>
          ))}
        </div>
      </Section>
      <Section id="ra-2" n="02" title="Mission & vision">
        <div className="grid gap-x-10 gap-y-6 [grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))]">
          <div className="flex flex-col gap-3.5 border-t-2 border-ink pt-[18px]"><span className="label text-[10px] tracking-[.22em]">Mission</span><span className="font-display-72 text-[21px] leading-[1.42] tracking-[-.01em]">“The mission of PCS is to glorify God by preparing students to serve Jesus Christ as Lord, partnering with family and church, and instilling high spiritual, academic, social, and physical standards.”</span></div>
          <div className="flex flex-col gap-3.5 border-t-2 border-primary pt-[18px]"><span className="label text-[10px] tracking-[.22em] text-primary">Vision</span><span className="font-display-72 text-[21px] leading-[1.42] tracking-[-.01em]">“To graduate students with a heart for God who are prepared to serve Him in every area of life.”</span></div>
        </div>
      </Section>
      <Section id="ra-3" n="PILLAR 1" title="A Christian Harbor">
        <p className="max-w-[68ch] text-[15px] leading-[1.75] text-fg-2">Language describing PCS as a safe, Christ-centered place where students are nurtured in faith and where families find assurance.</p>
        <span className="text-[12.5px] text-fg-subtle">14 items across 3 themes</span>
        <Cards list={R.haven} wide={wide} />
      </Section>
      <Section id="ra-4" n="PILLAR 2" title="Preparing well-rounded students for life.">
        <p className="max-w-[68ch] text-[15px] leading-[1.75] text-fg-2">Language describing graduates as whole people, spiritually, academically, emotionally and practically ready for what comes next.</p>
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2"><span className="text-[12.5px] text-fg-subtle">19 items across 4 themes · Linked from</span><Link l={{ l: 'Vision', c: 'b' }} /></div>
        <Cards list={R.prepared} wide={wide} />
      </Section>
      <Section id="ra-5" title="Values">
        <p className="max-w-[68ch] text-[15px] leading-[1.75] text-fg-2">Seven values emerged across the language. {valuesTotal} items.</p>
        <div className="overflow-x-auto">
          <div role="table" className="flex min-w-[640px] flex-col border-b border-line">
            <div role="row" className="label grid grid-cols-[1.3fr_.9fr_1.4fr_2fr] gap-4 border-b border-ink pb-2.5 text-[9.5px] tracking-[.2em] text-fg-muted"><span>Value</span><span>Items</span><span>Linked from</span><span>What the language emphasizes</span></div>
            {R.values.map((v) => {
              const cnt = v.groups.reduce((t, g) => t + g.items.length, 0);
              return (
                <div key={v.name} role="row" className="grid grid-cols-[1.3fr_.9fr_1.4fr_2fr] items-center gap-4 border-t border-line py-3 text-[13px] text-fg-2">
                  <span className="font-semibold text-ink">{v.name}</span>
                  <span className="flex items-center gap-2.5"><span className="min-w-[18px] font-semibold tabular-nums text-ink">{cnt}</span><span className="h-1 max-w-[90px] flex-1 overflow-hidden rounded-sm bg-line"><span className="block h-full rounded-sm bg-primary" style={{ width: `${Math.round((cnt / 11) * 100)}%` }} /></span></span>
                  <span className={v.from === '—' ? 'text-fg-faint' : ''}>{v.from}</span>
                  <span>{v.summary}</span>
                </div>
              );
            })}
          </div>
        </div>
        <Cards list={R.values} wide={wide} />
      </Section>
    </ReadoutFrame>
  );
}
