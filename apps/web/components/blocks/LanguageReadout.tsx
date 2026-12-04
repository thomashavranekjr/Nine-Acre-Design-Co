'use client';
// PCS Brand language audit (Readout). Content comes from the portal design via @nineacre/db.
// Layout: overview + distribution → observations → mission & vision → two pillars → values.
// Theme/value cards open in place to show their source language.
import { useState } from 'react';
import { CaretDown } from '@phosphor-icons/react';
import { languageReadout as R, type ReadoutCard } from '@nineacre/db';
import { cx } from '@/components/ui';
import { ReadoutFrame, Section } from './readout-parts';

type Kind = 'haven' | 'prepared' | 'values';
const KIND: Record<Kind, { label: string; bar: string; dot: string }> = {
  haven: { label: 'A Christian Harbor', bar: 'bg-primary', dot: 'bg-primary' },
  prepared: { label: 'Prepared for life', bar: 'bg-ink', dot: 'bg-ink' },
  values: { label: 'Values', bar: 'bg-mist', dot: 'bg-mist' },
};

const count = (c: ReadoutCard) => c.groups.reduce((t, g) => t + g.items.length, 0);
const slug = (s: string) => 'lr-' + s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const isQuote = (t: string) => /^["“]/.test(t) || /\b(I|I'm|I've|my|me)\b/.test(t);

const ALL = (['haven', 'prepared', 'values'] as Kind[]).flatMap((k) => R[k].map((c) => ({ c, k, n: count(c) })));
const TOTAL = ALL.reduce((t, x) => t + x.n, 0);
const MAX = Math.max(...ALL.map((x) => x.n));
const pillarCount = (k: Kind) => R[k].reduce((t, c) => t + count(c), 0);
// The observations that are about the language itself (the mapping ones are left out).
const OBSERVATIONS = R.obs.filter(([lead]) => !/mapped|connects to/i.test(lead));

function Stat({ n, l }: { n: number; l: string }) {
  return (
    <div className="flex flex-col gap-1.5 border-t border-line-3 pt-3.5">
      <span className="font-display-72 text-[40px] leading-none tracking-[-.03em] tabular-nums">{n}</span>
      <span className="text-[12.5px] leading-[1.4] text-fg-muted">{l}</span>
    </div>
  );
}

/** Ranked bars for every theme and value; each row jumps to (and opens) its card. */
function Distribution({ open }: { open: (id: string) => void }) {
  const rows = [...ALL].sort((a, b) => b.n - a.n);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <span className="label text-[10px] tracking-[.22em] text-fg-muted">Where the language concentrates</span>
        <span className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-fg-muted">
          {(Object.keys(KIND) as Kind[]).map((k) => <span key={k} className="flex items-center gap-1.5"><span className={cx('size-2 rounded-full', KIND[k].dot)} />{KIND[k].label}</span>)}
        </span>
      </div>
      <div className="flex flex-col">
        {rows.map(({ c, k, n }) => (
          <button key={c.name} type="button" onClick={() => open(slug(c.name))}
            className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 border-t border-line py-2 text-left sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_2rem]">
            <span className="truncate text-[13px] text-fg-2 group-hover:text-primary">{c.name}</span>
            <span className="order-last col-span-2 h-1.5 overflow-hidden rounded-sm bg-line sm:order-none sm:col-span-1">
              <span className={cx('block h-full rounded-sm', KIND[k].bar)} style={{ width: `${(n / MAX) * 100}%` }} />
            </span>
            <span className="text-right text-[13px] font-semibold tabular-nums">{n}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function SourceItem({ t }: { t: string }) {
  return isQuote(t) ? (
    <blockquote className="mb-3 break-inside-avoid rounded-r-[10px] border-l-2 border-mist bg-[#F5F8FA] px-4 py-3 font-display-72 text-[15.5px] leading-[1.55] text-ink text-pretty">{t}</blockquote>
  ) : (
    <p className="mb-3 break-inside-avoid border-l-2 border-line-2 px-3 py-0.5 text-[13.5px] leading-[1.6] text-fg-2 text-pretty">{t}</p>
  );
}

function ThemeCard({ c, kind, isOpen, toggle }: { c: ReadoutCard; kind: Kind; isOpen: boolean; toggle: () => void }) {
  const n = count(c), share = Math.round((n / TOTAL) * 100);
  return (
    <article id={slug(c.name)} className={cx('flex scroll-mt-24 flex-col gap-4 rounded-[14px] p-5 shadow-[inset_0_0_0_1px_#E6EAEE] transition-shadow', isOpen ? 'bg-white md:col-span-2' : 'bg-wash hover:shadow-[inset_0_0_0_1px_#C9D3DB]')}>
      <div className="flex items-start gap-4">
        <span className="flex w-12 shrink-0 flex-col items-start gap-1">
          <span className="font-display-72 text-[34px] leading-none tracking-[-.03em] tabular-nums">{n}</span>
          <span className="text-[11px] text-fg-subtle">{n === 1 ? 'item' : 'items'}</span>
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h4 className="text-[15.5px] font-semibold leading-[1.35]">{c.name}</h4>
          <p className="text-sm leading-[1.6] text-fg-3">{c.summary}</p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span className="h-1 flex-1 overflow-hidden rounded-sm bg-line"><span className={cx('block h-full rounded-sm', KIND[kind].bar)} style={{ width: `${(n / MAX) * 100}%` }} /></span>
        <span className="text-[11.5px] tabular-nums text-fg-subtle">{share}% of all language</span>
      </div>
      <button type="button" aria-expanded={isOpen} onClick={toggle} className="flex items-center gap-2 self-start text-[13px] font-medium text-primary transition-colors hover:text-ink">
        {isOpen ? 'Hide source language' : `Read the source language (${n})`}
        <CaretDown size={12} className={cx('transition-transform', isOpen && 'rotate-180')} />
      </button>
      {isOpen && (
        <div className="flex flex-col gap-4 border-t border-line pt-4">
          {c.groups.map((g, gi) => (
            <div key={gi} className="flex flex-col gap-2.5">
              {g.label && <span className="label text-[9.5px] tracking-[.2em] text-fg-muted">{g.label} · {g.items.length}</span>}
              <div className="columns-1 gap-6 md:columns-2">{g.items.map((t) => <SourceItem key={t} t={t} />)}</div>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

function Cards({ kind, open, toggle }: { kind: Kind; open: Record<string, boolean>; toggle: (id: string) => void }) {
  const list = [...R[kind]].sort((a, b) => count(b) - count(a));
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {list.map((c) => <ThemeCard key={c.name} c={c} kind={kind} isOpen={!!open[slug(c.name)]} toggle={() => toggle(slug(c.name))} />)}
    </div>
  );
}

function PillarIntro({ intro, kind }: { intro: string; kind: Kind }) {
  return (
    <>
      <p className="max-w-[68ch] text-[15px] leading-[1.75] text-fg-2 text-pretty">{intro}</p>
      <span className="text-[12.5px] text-fg-subtle">{pillarCount(kind)} items across {R[kind].length} {kind === 'values' ? 'values' : 'themes'}</span>
    </>
  );
}

export function LanguageReadout({ wide }: { wide: boolean }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const toggle = (id: string) => setOpen((o) => ({ ...o, [id]: !o[id] }));
  const jump = (id: string) => {
    setOpen((o) => ({ ...o, [id]: true }));
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  return (
    <ReadoutFrame wide={wide} prefix="ra" toc={['Overview', 'Key observations', 'Mission & vision', 'A Christian Harbor', 'Prepared for life', 'Values']}>
      <Section id="ra-1" n="01" title="Overview">
        <p className="max-w-[68ch] text-[15px] leading-[1.75] text-fg-2 text-pretty">Language from PCS&apos;s existing materials and testimonials was collected and affinity-mapped into two pillars, seven themes, and seven values.</p>
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          <Stat n={TOTAL} l="language items" /><Stat n={2} l="pillars" /><Stat n={R.haven.length + R.prepared.length} l="themes" /><Stat n={R.values.length} l="values" />
        </div>
        <Distribution open={jump} />
      </Section>

      <Section id="ra-2" n="02" title="Key observations">
        <ol className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {OBSERVATIONS.map(([lead, rest], i) => (
            <li key={lead} className="flex gap-4 rounded-[14px] bg-wash p-5">
              <span className="label pt-1 text-[10px] tracking-[.2em] text-primary">{String(i + 1).padStart(2, '0')}</span>
              <span className="flex flex-col gap-1.5"><strong className="text-[14.5px] font-semibold leading-[1.4]">{lead}</strong><span className="text-[13.5px] leading-[1.6] text-fg-3">{rest}</span></span>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="ra-3" n="03" title="Mission & vision">
        <div className="grid gap-x-10 gap-y-6 [grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))]">
          <div className="flex flex-col gap-3.5 border-t-2 border-ink pt-[18px]"><span className="label text-[10px] tracking-[.22em]">Mission</span><span className="font-display-72 text-[21px] leading-[1.42] tracking-[-.01em]">“The mission of PCS is to glorify God by preparing students to serve Jesus Christ as Lord, partnering with family and church, and instilling high spiritual, academic, social, and physical standards.”</span></div>
          <div className="flex flex-col gap-3.5 border-t-2 border-primary pt-[18px]"><span className="label text-[10px] tracking-[.22em] text-primary">Vision</span><span className="font-display-72 text-[21px] leading-[1.42] tracking-[-.01em]">“To graduate students with a heart for God who are prepared to serve Him in every area of life.”</span></div>
        </div>
      </Section>

      <Section id="ra-4" n="PILLAR 1" title="A Christian Harbor">
        <PillarIntro kind="haven" intro="Language describing PCS as a safe, Christ-centered place where students are nurtured in faith and where families find assurance." />
        <Cards kind="haven" open={open} toggle={toggle} />
      </Section>

      <Section id="ra-5" n="PILLAR 2" title="Preparing well-rounded students for life.">
        <PillarIntro kind="prepared" intro="Language describing graduates as whole people, spiritually, academically, emotionally and practically ready for what comes next." />
        <Cards kind="prepared" open={open} toggle={toggle} />
      </Section>

      <Section id="ra-6" title="Values">
        <PillarIntro kind="values" intro="Seven values emerged across the language." />
        <Cards kind="values" open={open} toggle={toggle} />
      </Section>
    </ReadoutFrame>
  );
}
