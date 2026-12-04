'use client';
// PCS Brand language audit, told as an editorial read-out: a lede, the promise (mission and
// vision), the two ideas the language carries, the values that run through both, and a coda.
// Each theme leads with one voice from the source language; the rest open on request.
// Content comes from the portal design via @nineacre/db.
import { type ReactNode } from 'react';
import { languageReadout as R, type ReadoutCard } from '@nineacre/db';
import { cx } from '@/components/ui';
import { Disclosure, Reveal, ScrubText, Stagger, useScrollProgress } from './motion';

const items = (c: ReadoutCard) => c.groups.flatMap((g) => g.items);
const size = (c: ReadoutCard) => items(c).length;
const byWeight = (list: ReadoutCard[]) => [...list].sort((a, b) => size(b) - size(a));
const isQuote = (t: string) => /^["“]/.test(t) || /\b(I|I'm|I've|my|me)\b/.test(t);
const unquote = (t: string) => t.replace(/^["“]|["”]$/g, '');

/** The theme's lead voice: a first-person testimonial of readable length if there is one. */
function featured(c: ReadoutCard) {
  const all = items(c);
  const voice = all.filter((t) => isQuote(t) && t.length >= 50 && t.length <= 420).sort((a, b) => b.length - a.length)[0];
  return voice ?? all.find(isQuote) ?? all[0]!;
}

function Voice({ t, big }: { t: string; big?: boolean }) {
  if (!isQuote(t)) return <p className={cx('border-l-2 border-line-2 pl-4 text-fg-2 text-pretty', big ? 'text-lg leading-[1.6]' : 'mb-4 text-sm leading-[1.65]')}>{t}</p>;
  return (
    <blockquote className={cx('relative font-display-72 text-ink text-pretty', big ? 'pl-8 text-[clamp(19px,1.7vw,23px)] leading-[1.5]' : 'mb-5 pl-6 text-[16.5px] leading-[1.55]')}>
      <span aria-hidden className={cx('absolute left-0 top-0 font-display-72 leading-none text-mist', big ? 'text-[44px] -top-1.5' : 'text-[30px] -top-1')}>“</span>
      {unquote(t)}
    </blockquote>
  );
}

/** A chapter: a pinned marker on the left (with a reading-progress rail), story on the right. */
function Chapter({ id, n, title, children, wide }: { id: string; n: string; title: string; children: ReactNode; wide: boolean }) {
  const [ref, p] = useScrollProgress<HTMLElement>(0.6, 0.6);
  return (
    <section ref={ref} id={id} className={cx('scroll-mt-6 border-t border-line pt-12 md:pt-16', wide && 'grid grid-cols-[200px_minmax(0,1fr)] gap-14')}>
      <div className={cx(wide ? 'sticky top-8 flex h-fit gap-4' : 'mb-8')}>
        {wide && (
          <span className="relative w-px self-stretch bg-line" aria-hidden>
            <span className="absolute inset-x-0 top-0 origin-top bg-primary transition-transform duration-150" style={{ height: '100%', transform: `scaleY(${p})` }} />
          </span>
        )}
        <Reveal y={12}>
          <span className="label text-[10px] tracking-[.24em] text-primary">{n}</span>
          <h3 className="mt-2.5 font-display-72 text-[clamp(24px,2.2vw,30px)] leading-[1.12] tracking-[-.02em]">{title}</h3>
        </Reveal>
      </div>
      <div className="flex min-w-0 flex-col gap-16 md:gap-20">{children}</div>
    </section>
  );
}

/** One theme as a story beat: its idea, one voice, then the rest of the voices on request. */
function Beat({ c, i }: { c: ReadoutCard; i: number }) {
  const lead = featured(c);
  const rest = items(c).filter((t) => t !== lead);
  return (
    <article className="flex max-w-[720px] flex-col gap-6">
      <Reveal y={16}><span className="label text-[10px] tracking-[.22em] text-fg-subtle">{String(i + 1).padStart(2, '0')} · {c.name}</span></Reveal>
      <Reveal delay={80}><p className="font-display-72 text-[clamp(24px,2.4vw,32px)] leading-[1.25] tracking-[-.02em] text-balance">{c.summary}</p></Reveal>
      <Reveal delay={180}><Voice t={lead} big /></Reveal>
      {rest.length > 0 && (
        <Reveal delay={260}>
          <Disclosure label={`Hear more voices (${rest.length})`} openLabel="Fewer voices">
            {(open) => <Stagger on={open} className="columns-1 gap-8 pt-7 md:columns-2" items={rest.map((t) => <Voice key={t} t={t} />)} />}
          </Disclosure>
        </Reveal>
      )}
    </article>
  );
}

function ValueRow({ c, i }: { c: ReadoutCard; i: number }) {
  return (
    <Reveal delay={i * 60} y={16}>
      <div className="border-t border-line py-6">
        <div className="grid items-baseline gap-x-8 gap-y-2 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <h4 className="font-display-72 text-[clamp(26px,2.6vw,36px)] leading-[1.1] tracking-[-.02em]">{c.name.replace('/', ' / ')}</h4>
          <p className="text-[15px] leading-[1.6] text-fg-3">{c.summary}</p>
        </div>
        <Disclosure className="mt-4" label="Hear the voices" openLabel="Close">
          {(open) => (
            <div className="flex flex-col gap-6 pt-6">
              {c.groups.map((g, gi) => (
                <div key={gi} className="flex flex-col gap-4">
                  {g.label && <span className="label text-[9.5px] tracking-[.2em] text-fg-muted">{g.label}</span>}
                  <Stagger on={open} className="columns-1 gap-8 md:columns-2" items={g.items.map((t) => <Voice key={t} t={t} />)} />
                </div>
              ))}
            </div>
          )}
        </Disclosure>
      </div>
    </Reveal>
  );
}

export function LanguageReadout({ wide }: { wide: boolean }) {
  return (
    <section className="col-span-12 overflow-hidden rounded-lg bg-white px-5 py-10 shadow-card md:px-12 md:py-16">
      {/* Lede */}
      <div className={cx('pb-14 md:pb-20', wide && 'pl-[256px]')}>
        <Reveal><span className="label text-[10px] tracking-[.24em] text-primary">The read-out</span></Reveal>
        <Reveal delay={100}>
          <p className="mt-5 max-w-[24ch] font-display-72 text-[clamp(30px,3.6vw,48px)] leading-[1.12] tracking-[-.025em] text-balance">
            How Portersville Christian School talks about itself, in its own words.
          </p>
        </Reveal>
        <Reveal delay={220}>
          <p className="mt-6 max-w-[58ch] text-[16.5px] leading-[1.75] text-fg-2 text-pretty">
            We gathered the language PCS already uses, in its materials and in what families and alumni say, and read it closely. It comes back to two ideas: a school that is a harbor, and graduates who are prepared for life. Seven values run through both.
          </p>
        </Reveal>
      </div>

      <div className="flex flex-col gap-20 md:gap-28">
        <Chapter id="ra-1" n="Chapter 1" title="The promise" wide={wide}>
          <div className="flex flex-col gap-12 md:gap-16">
            <div className="flex flex-col gap-4">
              <Reveal y={10}><span className="label text-[10px] tracking-[.22em] text-ink">Mission</span></Reveal>
              <ScrubText className="max-w-[30ch] font-display-72 text-[clamp(24px,2.6vw,36px)] leading-[1.3] tracking-[-.015em]" text="“The mission of PCS is to glorify God by preparing students to serve Jesus Christ as Lord, partnering with family and church, and instilling high spiritual, academic, social, and physical standards.”" />
            </div>
            <div className="flex flex-col gap-4">
              <Reveal y={10}><span className="label text-[10px] tracking-[.22em] text-primary">Vision</span></Reveal>
              <ScrubText className="max-w-[30ch] font-display-72 text-[clamp(24px,2.6vw,36px)] leading-[1.3] tracking-[-.015em]" text="“To graduate students with a heart for God who are prepared to serve Him in every area of life.”" />
            </div>
          </div>
        </Chapter>

        <Chapter id="ra-2" n="Chapter 2" title="A Christian Harbor" wide={wide}>
          <Reveal><p className="max-w-[56ch] text-[17px] leading-[1.75] text-fg-2 text-pretty">Language describing PCS as a safe, Christ-centered place where students are nurtured in faith and where families find assurance.</p></Reveal>
          {byWeight(R.haven).map((c, i) => <Beat key={c.name} c={c} i={i} />)}
        </Chapter>

        <Chapter id="ra-3" n="Chapter 3" title="Prepared for life" wide={wide}>
          <Reveal><p className="max-w-[56ch] text-[17px] leading-[1.75] text-fg-2 text-pretty">Language describing graduates as whole people, spiritually, academically, emotionally and practically ready for what comes next.</p></Reveal>
          {byWeight(R.prepared).map((c, i) => <Beat key={c.name} c={c} i={i} />)}
        </Chapter>

        <Chapter id="ra-4" n="Chapter 4" title="What runs through it" wide={wide}>
          <Reveal><p className="max-w-[56ch] text-[17px] leading-[1.75] text-fg-2 text-pretty">Seven values emerged across the language, showing up in both ideas.</p></Reveal>
          <div className="border-b border-line">{byWeight(R.values).map((c, i) => <ValueRow key={c.name} c={c} i={i} />)}</div>
        </Chapter>
      </div>

      {/* Coda */}
      <div className={cx('pt-20 md:pt-28', wide && 'pl-[256px]')}>
        <Reveal>
          <p className="max-w-[26ch] font-display-72 text-[clamp(26px,3vw,40px)] leading-[1.2] tracking-[-.02em] text-balance">
            A harbor now, and readiness for what comes next.
          </p>
        </Reveal>
        <Reveal delay={150}><p className="mt-5 max-w-[56ch] text-[15px] leading-[1.7] text-fg-muted">This read-out describes the language as it stands today. It makes no recommendations; those come next, in the brand system.</p></Reveal>
      </div>
    </section>
  );
}
