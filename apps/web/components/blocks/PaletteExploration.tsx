'use client';
// Round 2 core-palette exploration: several blue + yellow directions, each with its palette
// in proportion, a live brand application, accents, live-computed checks, and the full
// rationale behind a disclosure. All contrast, ΔE and simulation numbers come from
// @nineacre/color at render time.
import type { ReactNode } from 'react';
import { auditedPalette, contrast, deltaE2000, oklch, simulate, wcag, type CvdMode } from '@nineacre/color';
import type { Block, PaletteTheme } from '@nineacre/db';
import { cx } from '@/components/ui';
import { say } from '@/lib/store';
import { Disclosure, Reveal, Stagger } from './motion';

const f1 = (v: number) => v.toFixed(1), f2 = (v: number) => v.toFixed(2);
const todayBlues = auditedPalette.find((f) => f.family === 'Blue')!.hexes;
const todayYellows = auditedPalette.find((f) => f.family === 'Yellow')!.hexes;
const nearest = (h: string, pool: string[]) => pool.map((c) => ({ c, d: deltaE2000(h, c) })).sort((a, b) => a.d - b.d)[0]!;
const shift = (d: number) => (d < 2 ? 'Same as today' : d < 5 ? 'A small step' : d < 10 ? 'A noticeable shift' : 'A new color');
const LV: Record<string, [string, string]> = { AAA: ['#E3F1EA', '#23704B'], AA: ['#EAF1F6', '#2F5F7E'], 'AA Large / UI': ['#FBEFD9', '#8A5A0B'], Fail: ['#F7E3E1', '#A23B2C'] };
const Badge = ({ r }: { r: number }) => { const k = wcag(r), [bg, fg] = LV[k]!; return <span className="whitespace-nowrap rounded-pill px-[7px] py-0.5 text-[10.5px] font-semibold" style={{ background: bg, color: fg }}>{k === 'AA Large / UI' ? 'Large / UI' : k}</span>; };
const copy = (h: string) => { navigator.clipboard?.writeText(h).catch(() => {}); say(h + ' copied'); };
const onColor = (h: string) => (contrast(h, '#FFFFFF') >= contrast(h, '#1C2430') ? '#FFFFFF' : '#1C2430');

/** Resolves a theme key (core color) or accent name to a hex. */
const resolve = (t: PaletteTheme, k: string) => t.colors.find((c) => c.key === k)?.hex ?? t.accents.find((a) => a.name === k)?.hex ?? '#000000';
const label = (t: PaletteTheme, k: string) => t.colors.find((c) => c.key === k)?.name ?? k;

// ---- pieces ---------------------------------------------------------------------------------

/** The palette in proportion. `tall` = the full, interactive band (click to copy); the
 *  small version inside the overview cards is static (the card itself is the button). */
function ProportionBand({ t, tall }: { t: PaletteTheme; tall?: boolean }) {
  return (
    <div className={cx('flex overflow-hidden rounded-[12px] ring-1 ring-ink/10', tall ? 'h-[clamp(96px,11vw,140px)]' : 'h-14')}>
      {t.colors.map((c) => {
        const style = { flexGrow: c.share ?? 5, flexBasis: 0, background: c.hex };
        return tall ? (
          <button key={c.key} type="button" data-comment-item={`${t.name} · ${c.name}`} onClick={() => copy(c.hex)} title={`${c.name} ${c.hex} · ${c.role} · click to copy`} aria-label={`Copy ${c.name} ${c.hex}`}
            className="group relative flex items-end p-2" style={style}>
            <span className="hidden truncate text-[10px] font-semibold opacity-0 transition-opacity group-hover:opacity-100 sm:block" style={{ color: onColor(c.hex) }}>{c.hex}</span>
          </button>
        ) : <span key={c.key} aria-hidden style={style} />;
      })}
    </div>
  );
}

function Swatches({ t }: { t: PaletteTheme }) {
  return (
    <div className="grid gap-x-4 gap-y-3 [grid-template-columns:repeat(auto-fill,minmax(150px,1fr))]">
      {t.colors.map((c) => (
        <button key={c.key} type="button" onClick={() => copy(c.hex)} className="flex items-center gap-3 rounded-lg text-left transition hover:bg-wash">
          <span className="size-9 shrink-0 rounded-lg shadow-[inset_0_0_0_1px_rgba(34,49,61,.1)]" style={{ background: c.hex }} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[13px] font-semibold">{c.name}</span>
            <span className="text-[11.5px] tabular-nums text-fg-muted">{c.hex} · {c.role}{c.share ? ` · ${c.share}%` : ''}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

/** A small brand application drawn entirely from the theme's colors. */
function Application({ t }: { t: PaletteTheme }) {
  const p = t.preview, c = (k: string) => resolve(t, k);
  return (
    <div role="img" aria-label={`${t.name} applied to a sample admissions page`} className="overflow-hidden rounded-[14px] shadow-[0_0_0_1px_rgba(34,49,61,.08),0_20px_40px_-24px_rgba(34,49,61,.45)]" style={{ background: c(p.bg) }}>
      <div className="flex items-center justify-between gap-3 px-5 py-3.5" style={{ background: c(p.header) }}>
        <span className="font-display-72 text-[15px] tracking-[-.01em]" style={{ color: c(p.headerText) }}>Portersville Christian School</span>
        <span className="hidden gap-3 text-[11px] sm:flex" style={{ color: c(p.headerText), opacity: 0.8 }}><span>About</span><span>Admissions</span><span>Athletics</span></span>
      </div>
      <div className="h-1" style={{ background: c(p.rule) }} />
      <div className="flex flex-col gap-3 px-5 pb-6 pt-5">
        <span className="self-start rounded-pill px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[.12em]" style={{ background: c(p.tag), color: c(p.tagText) }}>Admissions</span>
        <span className="font-display-72 text-[clamp(24px,2.4vw,32px)] leading-[1.08] tracking-[-.02em]" style={{ color: c(p.text) }}>Known, loved, prepared.</span>
        <span className="text-[13px] leading-[1.6]" style={{ color: c(p.muted) }}>Every student is known. Admissions open now.</span>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <span className="rounded-pill px-4 py-2 text-[12.5px] font-semibold" style={{ background: c(p.button), color: c(p.buttonText) }}>Apply now</span>
          {t.accents.map((a) => <span key={a.name} className="size-6 rounded-full" title={a.name} style={{ background: a.hex }} />)}
        </div>
      </div>
    </div>
  );
}

function Metric({ k, v, note }: { k: string; v: ReactNode; note?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-t border-line-3 pt-3">
      <span className="text-[12px] text-fg-muted">{k}</span>
      <span className="flex flex-wrap items-center gap-2 font-display-72 text-[22px] leading-tight tracking-[-.01em] tabular-nums">{v}</span>
      {note && <span className="text-[11.5px] text-fg-subtle">{note}</span>}
    </div>
  );
}

function Checks({ t }: { t: PaletteTheme }) {
  const blue = resolve(t, t.core.blue), gold = resolve(t, t.core.gold);
  const ob = oklch(blue), og = oklch(gold);
  let hue = Math.abs(ob.h! - og.h!); if (hue > 180) hue = 360 - hue;
  const r = contrast(gold, blue), nb = nearest(blue, todayBlues), ny = nearest(gold, todayYellows);
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-4">
      <Metric k={`${label(t, t.core.gold)} on ${label(t, t.core.blue)}`} v={<>{f2(r)}:1 <Badge r={r} /></>} note="The signature pairing" />
      <Metric k="Hue separation" v={`${Math.round(hue)}°`} note={hue >= 150 ? 'Near-complementary' : 'Split-complementary'} />
      <Metric k="Blue vs today" v={`ΔE ${f1(nb.d)}`} note={`${shift(nb.d)} · nearest ${nb.c}`} />
      <Metric k="Gold vs today" v={`ΔE ${f1(ny.d)}`} note={`${shift(ny.d)} · nearest ${ny.c}`} />
    </div>
  );
}

function Accents({ t }: { t: PaletteTheme }) {
  return (
    <div className="flex flex-col gap-3">
      <span className="label text-[10px] tracking-[.22em] text-fg-muted">Accent exploration</span>
      {t.accents.map((a) => (
        <div key={a.name} className="flex items-start gap-3">
          <button type="button" onClick={() => copy(a.hex)} aria-label={`Copy ${a.name} ${a.hex}`} className="size-9 shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgba(34,49,61,.1)]" style={{ background: a.hex }} />
          <span className="flex flex-col gap-0.5"><span className="text-[13px] font-semibold">{a.name} <span className="font-normal tabular-nums text-fg-subtle">{a.hex}</span></span><span className="text-[13px] leading-[1.55] text-fg-3">{a.use}</span></span>
        </div>
      ))}
    </div>
  );
}

const SIMS: [CvdMode, string][] = [['grayscale', 'Grayscale'], ['deuteranopia', 'Deuteranopia'], ['tritanopia', 'Tritanopia']];

function Rationale({ t }: { t: PaletteTheme }) {
  const sections: [string, string[]][] = [
    ['Color theory', t.rationale.theory], ['Builds on today', t.rationale.equity], ['How to use it', t.rationale.usage], ['Trade-offs', t.rationale.tradeoffs],
  ];
  return (
    <div className="flex flex-col gap-10 pt-8">
      <div className="grid gap-x-12 gap-y-8 md:grid-cols-2">
        {sections.map(([h, ps]) => (
          <div key={h} className="flex flex-col gap-3">
            <span className="label text-[10px] tracking-[.22em] text-primary">{h}</span>
            {ps.map((p) => <p key={p} className="text-[14.5px] leading-[1.7] text-fg-2 text-pretty">{p}</p>)}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        <span className="label text-[10px] tracking-[.22em] text-primary">Accessibility</span>
        <div className="flex flex-col">
          {t.pairs.map(([fg, bg, use]) => {
            const a = resolve(t, fg), b = resolve(t, bg), r = contrast(a, b);
            return (
              <div key={fg + bg} className="grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-3 border-t border-line py-2.5 sm:grid-cols-[52px_minmax(0,1fr)_minmax(0,1fr)_auto]">
                <span className="flex h-9 items-center justify-center rounded-lg font-display-72 text-[18px] shadow-[inset_0_0_0_1px_rgba(34,49,61,.08)]" style={{ background: b, color: a }}>Aa</span>
                <span className="text-[13px] font-medium">{use}</span>
                <span className="hidden text-[12px] text-fg-subtle sm:block">{label(t, fg)} on {label(t, bg)}</span>
                <span className="flex items-center gap-2 text-[13px] font-semibold tabular-nums">{f2(r)}:1 <Badge r={r} /></span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <span className="label text-[10px] tracking-[.22em] text-primary">How it holds up</span>
        <div className="grid gap-4 sm:grid-cols-3">
          {SIMS.map(([m, l]) => (
            <div key={m} className="flex flex-col gap-2">
              <div className="flex h-12 overflow-hidden rounded-lg ring-1 ring-ink/10">
                {t.colors.map((c) => <span key={c.key} style={{ flexGrow: c.share ?? 5, flexBasis: 0, background: simulate(c.hex, m) }} />)}
              </div>
              <span className="text-[12px] text-fg-muted">{l} · blue vs gold ΔE {f1(deltaE2000(simulate(resolve(t, t.core.blue), m), simulate(resolve(t, t.core.gold), m)))}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Theme({ t, i, wide }: { t: PaletteTheme; i: number; wide: boolean }) {
  return (
    <section id={`pt-${t.id}`} data-comment-item={t.name} className="flex scroll-mt-6 flex-col gap-8 border-t border-line pt-12 md:pt-16">
      <div className={cx('grid gap-x-12 gap-y-5', wide && 'grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-end')}>
        <div className="flex flex-col gap-3">
          <Reveal y={12}><span className="label text-[10px] tracking-[.24em] text-primary">Direction {String(i + 1).padStart(2, '0')} · {t.approach}</span></Reveal>
          <Reveal delay={80}><h3 className="font-display-72 text-[clamp(30px,3.4vw,46px)] leading-[1.05] tracking-[-.025em]">{t.name}</h3></Reveal>
        </div>
        <Reveal delay={160}>
          <div className="flex flex-col gap-3">
            <p className="text-[16px] leading-[1.7] text-fg-2 text-pretty">{t.summary}</p>
            <div className="flex flex-wrap gap-1.5">{t.tags.map((g) => <span key={g} className="rounded-pill bg-wash-2 px-2.5 py-1 text-[11.5px] font-medium text-fg-3">{g}</span>)}</div>
          </div>
        </Reveal>
      </div>

      <Reveal delay={120}><ProportionBand t={t} tall /></Reveal>
      <Reveal><Swatches t={t} /></Reveal>

      <div className={cx('grid gap-x-12 gap-y-8', wide && 'grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]')}>
        <Reveal><Application t={t} /></Reveal>
        <Reveal delay={120}>
          <div className="flex flex-col gap-8">
            <Checks t={t} />
            <Accents t={t} />
          </div>
        </Reveal>
      </div>

      <Reveal>
        <Disclosure label="Read the rationale" openLabel="Close the rationale">{() => <Rationale t={t} />}</Disclosure>
      </Reveal>
    </section>
  );
}

export function PaletteExploration({ b, themes, intro, wide }: { b: Block; themes: PaletteTheme[]; intro?: string; wide: boolean }) {
  const jump = (id: string) => document.getElementById(`pt-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <section className="col-span-12 overflow-hidden rounded-lg bg-white px-5 py-10 shadow-card md:px-12 md:py-16">
      <div className="flex flex-col gap-5 pb-12 md:pb-16">
        <Reveal><span className="label text-[10px] tracking-[.24em] text-primary">{b.sub}</span></Reveal>
        <Reveal delay={100}><h2 className="max-w-[22ch] font-display-72 text-[clamp(30px,3.6vw,48px)] leading-[1.1] tracking-[-.025em] text-balance">{b.title.replace('Exploration: ', '').replace(/^./, (c) => c.toUpperCase())}, in {themes.length} directions.</h2></Reveal>
        {intro && <Reveal delay={200}><p className="max-w-[62ch] text-[16.5px] leading-[1.75] text-fg-2 text-pretty">{intro}</p></Reveal>}
      </div>

      {/* Side-by-side overview; each card jumps to its direction. */}
      <Stagger on step={80} className="grid grid-cols-2 gap-3 pb-14 sm:[grid-template-columns:repeat(auto-fit,minmax(180px,1fr))] md:pb-20" items={themes.map((t, i) => (
        <button key={t.id} type="button" onClick={() => jump(t.id)} className="group flex h-full flex-col gap-3 rounded-[14px] bg-wash p-3 text-left transition hover:-translate-y-0.5 hover:bg-wash-2">
          <ProportionBand t={t} />
          <span className="flex flex-col gap-0.5 px-1 pb-1">
            <span className="label text-[9.5px] tracking-[.2em] text-fg-subtle">{String(i + 1).padStart(2, '0')}</span>
            <span className="text-[14px] font-semibold leading-snug group-hover:text-primary">{t.name}</span>
            <span className="text-[12px] leading-snug text-fg-muted">{t.approach}</span>
          </span>
        </button>
      ))} />

      <div className="flex flex-col gap-20 md:gap-24">
        {themes.map((t, i) => <Theme key={t.id} t={t} i={i} wide={wide} />)}
      </div>

      <Reveal>
        <p className="max-w-[60ch] pt-16 text-[14px] leading-[1.7] text-fg-muted md:pt-20">
          Every direction keeps navy-or-blue as the dominant color and gold-or-yellow as the signal, so any of them can move forward without losing what families already recognize. Contrast, ΔE and simulations on this page are calculated live from the hex values.
        </p>
      </Reveal>
    </section>
  );
}

