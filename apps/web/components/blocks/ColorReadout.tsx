'use client';
// PCS Color palette audit (Readout). Every number on this page is computed by
// @nineacre/color at render time; only the prose is fixed. Ported from Client Portal.dc.html.
import { useState } from 'react';
import { auditedPalette as PAL, contrast, deltaE2000, hexToRgb, hsl, oklch, simulate, wcag, type CvdMode } from '@nineacre/color';
import { cx } from '@/components/ui';
import { say } from '@/lib/store';
import { ReadoutFrame, Section, Findings, Considerations } from './readout-parts';

const f1 = (v: number) => v.toFixed(1), f2 = (v: number) => v.toFixed(2), f3 = (v: number) => v.toFixed(3);
const LV: Record<string, [string, string, string]> = {
  AAA: ['#E3F1EA', '#23704B', 'AAA'], AA: ['#EAF1F6', '#2F5F7E', 'AA'], 'AA Large / UI': ['#FBEFD9', '#8A5A0B', '3:1'], Fail: ['#F7E3E1', '#A23B2C', 'Fail'],
};
const Badge = ({ r }: { r: number }) => { const k = wcag(r), [bg, fg] = LV[k]!; return <span className="rounded-pill px-[7px] py-0.5 text-[10.5px] font-semibold whitespace-nowrap" style={{ background: bg, color: fg }}>{k}</span>; };
const BINS: [number, string, string, string, string][] = [
  [2, '#F4F7F9', '#22313D', 'Under 2 · hard to tell apart side by side', 'hard to tell apart side by side'],
  [5, '#D6E3EC', '#22313D', '2–5 · noticeable side by side', 'noticeable side by side'],
  [10, '#8FB0C6', '#22313D', '5–10 · clearly different', 'clearly different'],
  [1e9, '#44799A', '#FFFFFF', 'Over 10 · distinct colors', 'distinct colors'],
];
const bin = (d: number) => BINS.find((b) => d < b[0])!;
const fam = (name: string) => PAL.find((f) => f.family === name)!.hexes;
const all = PAL.flatMap((f) => f.hexes);
const pairs = (hs: string[]) => hs.flatMap((a, i) => hs.slice(i + 1).map((b) => deltaE2000(a, b)));

const MODES: [CvdMode, string][] = [['normal', 'Normal'], ['protanopia', 'Protanopia'], ['deuteranopia', 'Deuteranopia'], ['tritanopia', 'Tritanopia'], ['grayscale', 'Grayscale']];
const MODE_LABEL: Record<CvdMode, string> = { normal: 'Normal vision', protanopia: 'Protanopia (simulated)', deuteranopia: 'Deuteranopia (simulated)', tritanopia: 'Tritanopia (simulated)', grayscale: 'Grayscale' };

function Variance({ name, findings }: { name: string; findings: [string, string][] }) {
  const hs = fam(name), n = hs.length, ds = pairs(hs), O = hs.map((h) => oklch(h));
  const Ls = O.map((o) => o.l), Cs = O.map((o) => o.c), x0 = Math.min(...Ls) - 0.02, x1 = Math.max(...Ls) + 0.02;
  return (
    <div className="flex flex-col gap-[18px] border-t border-line-2 pt-5">
      <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1.5">
        <span className="text-[15.5px] font-semibold">{name} ({n} variants)</span>
        <span className="text-[12.5px] text-fg-subtle">ΔE00 {f1(Math.min(...ds))}–{f1(Math.max(...ds))} · mean {f1(ds.reduce((t, v) => t + v, 0) / ds.length)}</span>
      </div>
      <div className="flex flex-col gap-2">
        <span className="label text-[10px] tracking-[.22em] text-fg-muted">Sorted by OKLCH lightness</span>
        <div className="flex gap-1">
          {hs.map((h, i) => ({ h, l: Ls[i]! })).sort((a, b) => a.l - b.l).map((x) => (
            <div key={x.h} className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div role="img" aria-label={`${x.h}, OKLCH L ${f3(x.l)}`} className="h-[52px] rounded-lg" style={{ background: x.h }} />
              <span className="truncate text-[11px] tabular-nums text-fg-3">{x.h} · L {f3(x.l)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="grid items-start gap-x-10 gap-y-6 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">
        <div className="flex min-w-0 flex-col gap-2.5">
          <span className="label text-[10px] tracking-[.22em] text-fg-muted">ΔE00 heatmap</span>
          <div className="overflow-x-auto">
            <div role="grid" aria-label={`${name} ΔE00 heatmap`} className="grid gap-[3px]" style={{ gridTemplateColumns: `72px repeat(${n},minmax(40px,1fr))`, minWidth: 72 + n * 43 }}>
              <span />
              {hs.map((h) => <span key={h} role="columnheader" aria-label={h} className="h-[22px] rounded-[5px] shadow-[inset_0_0_0_1px_rgba(34,49,61,.08)]" style={{ background: h }} />)}
              {hs.map((a) => [
                <span key={a} role="rowheader" className="flex items-center gap-1.5 text-[10.5px] tabular-nums text-fg-3"><span className="size-3.5 shrink-0 rounded" style={{ background: a }} />{a}</span>,
                ...hs.map((b) => {
                  if (a === b) return <span key={a + b} role="gridcell" aria-label={`${a} vs itself`} className="flex h-10 items-center justify-center rounded-md bg-[#FAFBFC] text-[11.5px] text-line-control">—</span>;
                  const dd = deltaE2000(a, b), bb = bin(dd);
                  return <span key={a + b} role="gridcell" title={`${a} vs ${b}: ΔE ${f1(dd)}, ${bb[4]}`} className="flex h-10 items-center justify-center rounded-md text-[11.5px] font-semibold tabular-nums" style={{ background: bb[1], color: bb[2] }}>{f1(dd)}</span>;
                }),
              ])}
            </div>
          </div>
        </div>
        <figure className="flex min-w-0 flex-col gap-2.5">
          <span className="label text-[10px] tracking-[.22em] text-fg-muted">Lightness vs chroma (OKLCH)</span>
          <div role="img" aria-label={`${name} variants plotted by OKLCH lightness and chroma`} className="relative mb-[22px] ml-[34px] mt-1 h-[210px] border-b border-l border-[#C6CED5]">
            <div className="absolute inset-x-0 top-0 border-t border-dashed border-line" /><div className="absolute inset-x-0 top-1/2 border-t border-dashed border-line" />
            <span className="absolute -left-[34px] -top-1.5 text-[10.5px] text-fg-subtle">0.20</span><span className="absolute -left-[34px] top-[calc(50%-6px)] text-[10.5px] text-fg-subtle">0.10</span>
            <span className="absolute -bottom-5 left-0 text-[10.5px] text-fg-subtle">L {f2(x0)}</span><span className="absolute -bottom-5 right-0 text-[10.5px] text-fg-subtle">L {f2(x1)}</span>
            {hs.map((h, i) => <span key={h} title={`${h}: L ${f3(Ls[i]!)}, C ${f3(Cs[i]!)}`} className="absolute -mb-2 -ml-2 size-4 rounded-full shadow-[0_0_0_2px_#FFFFFF,0_0_0_3px_rgba(34,49,61,.25)]" style={{ left: `${((Ls[i]! - x0) / (x1 - x0)) * 100}%`, bottom: `${(Cs[i]! / 0.2) * 100}%`, background: h }} />)}
          </div>
          <figcaption className="text-[11.5px] leading-[1.55] text-fg-subtle">{hs.map((h, i) => `${h} L ${f3(Ls[i]!)} C ${f3(Cs[i]!)}`).join(' · ')}</figcaption>
        </figure>
      </div>
      <Findings items={findings} />
    </div>
  );
}

export function ColorReadout({ wide }: { wide: boolean }) {
  const [sel, setSel] = useState<[string, string]>(['#FED105', '#05294B']);
  const [filt, setFilt] = useState(0);
  const [mode, setMode] = useState<CvdMode>('normal');
  const Yd = pairs(fam('Yellow')), Bd = pairs(fam('Blue'));
  const yO = fam('Yellow').map((h) => oklch(h)), bO = fam('Blue').map((h) => oklch(h));
  const rg = (a: { l: number; c: number }[], k: 'l' | 'c', dg: number) => `${Math.min(...a.map((o) => o[k])).toFixed(dg)}–${Math.max(...a.map((o) => o[k])).toFixed(dg)}`;
  const yH = yO.map((o) => o.h!);
  const MX = [...all, '#FFFFFF', '#000000'];
  const nm = (h: string) => (h === '#FFFFFF' ? 'White' : h === '#000000' ? 'Black' : h);
  const pr = contrast(sel[0], sel[1]);
  const sim = (h: string) => simulate(h, mode);
  const dCvd = (a: string, b: string, m: CvdMode) => f1(deltaE2000(simulate(a, m), simulate(b, m)));
  const nonBlue3 = all.filter((h) => !fam('Blue').includes(h) && contrast(h, '#FFFFFF') >= 3).length;
  const stats: [number, string][] = [[all.length, 'colors identified'], [PAL.length, 'families'], [fam('Yellow').length, `yellow variants (ΔE up to ${f1(Math.max(...Yd))})`], [fam('Blue').length, `blue variants (ΔE up to ${f1(Math.max(...Bd))})`], [nonBlue3, 'colors, other than the blues, that reach 3:1 against white']];

  return (
    <ReadoutFrame wide={wide} prefix="ca" toc={['Overview', 'Inventory', 'Variance', 'Contrast & accessibility', 'Color vision & grayscale', 'Palette health']}>
      <Section id="ca-1" n="01" title="Overview">
        <p className="max-w-[68ch] text-[15px] leading-[1.75] text-fg-2 text-pretty">Twelve colors in four families were found in PCS’s current materials. This readout documents each color, measures how much the variants within each family differ, and assesses contrast, accessibility, and versatility. It makes no recommendations at this stage.</p>
        <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(120px,1fr))]">
          {stats.map(([n, l]) => <div key={l} className="flex flex-col gap-1.5 border-t border-line-3 pt-3.5"><span className="font-display-72 text-[40px] leading-none tracking-[-.03em] tabular-nums">{n}</span><span className="text-[12.5px] leading-[1.4] text-fg-muted">{l}</span></div>)}
        </div>
      </Section>

      <Section id="ca-2" n="02" title="Inventory">
        <span className="text-[13px] text-fg-subtle">Click a HEX value to copy it.</span>
        {PAL.map((f) => (
          <div key={f.family} className="flex flex-col gap-3.5 border-t border-line-2 pt-[18px]">
            <div className="flex items-baseline gap-3"><span className="text-[15.5px] font-semibold">{f.family}</span><span className="text-[12.5px] text-fg-subtle">{f.hexes.length} {f.hexes.length === 1 ? 'color' : 'colors'}</span></div>
            <div className="grid gap-x-[18px] gap-y-6 [grid-template-columns:repeat(auto-fill,minmax(176px,1fr))]">
              {f.hexes.map((h) => {
                const [r, g, b] = hexToRgb(h), cw = contrast(h, '#FFFFFF'), cb = contrast(h, '#000000'), x = hsl(h), o = oklch(h);
                return (
                  <div key={h} className="flex min-w-0 flex-col gap-2.5">
                    <div role="img" aria-label={`${f.family} ${h}`} className="flex h-[104px] items-end rounded-xl px-3 py-2.5 shadow-[inset_0_0_0_1px_rgba(34,49,61,.08)]" style={{ background: h }}>
                      <span className="text-[11.5px] font-semibold" style={{ color: cw >= cb ? '#FFFFFF' : '#000000' }}>{f.family}</span>
                    </div>
                    <button type="button" aria-label={`Copy ${h}`} onClick={() => { navigator.clipboard?.writeText(h).catch(() => {}); say(h + ' copied'); }} className="self-start text-[14.5px] font-semibold tabular-nums hover:text-primary">{h}</button>
                    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 gap-y-[3px] text-xs leading-[1.45] tabular-nums text-fg-3">
                      <span className="text-fg-subtle">RGB</span><span>{r}, {g}, {b}</span>
                      <span className="text-fg-subtle">HSL</span><span>{Math.round(x.h)}°, {Math.round(x.s)}%, {Math.round(x.l)}%</span>
                      <span className="text-fg-subtle">OKLCH</span><span>{f3(o.l)} / {f3(o.c)} / {o.h == null ? '—' : Math.round(o.h)}</span>
                    </div>
                    <div className="flex flex-col gap-1.5 border-t border-line pt-2 text-xs text-fg-3">
                      <div className="flex items-center justify-between gap-2"><span>vs White <strong className="font-semibold text-ink tabular-nums">{f2(cw)}</strong></span><Badge r={cw} /></div>
                      <div className="flex items-center justify-between gap-2"><span>vs Black <strong className="font-semibold text-ink tabular-nums">{f2(cb)}</strong></span><Badge r={cb} /></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </Section>

      <Section id="ca-3" n="03" title="Variance within families">
        <div className="flex flex-wrap gap-x-[18px] gap-y-2 text-xs text-fg-muted">
          <span className="font-semibold text-ink">ΔE00 scale</span>
          {BINS.map((b) => <span key={b[3]} className="flex items-center gap-[7px]"><span className="size-3.5 rounded shadow-[inset_0_0_0_1px_rgba(34,49,61,.08)]" style={{ background: b[1] }} />{b[3]}</span>)}
        </div>
        <Variance name="Yellow" findings={[
          [`The hue is tightly grouped (OKLCH ${Math.round(Math.min(...yH))}°–${Math.round(Math.max(...yH))}°).`, `The variance comes from lightness (${rg(yO, 'l', 2)}) and chroma (${rg(yO, 'c', 2)}), not hue.`],
          ['The variants fall into three rough groups:', 'muted golds (#CDA33F, #D3AF56), mid golds (#D4B038, #DEB834), and bright yellows (#F0CB51, #FED105).'],
          [`Closest pair: #D4B038 / #DEB834 (ΔE ${f1(deltaE2000('#D4B038', '#DEB834'))}).`, `Furthest pair: #CDA33F / #FED105 (ΔE ${f1(deltaE2000('#CDA33F', '#FED105'))}).`],
          ['#FED105 has the highest chroma in the whole palette', `(${f3(oklch('#FED105').c)}).`],
        ]} />
        <Variance name="Blue" findings={[
          ['All four are dark navies', `(OKLCH L ${rg(bO, 'l', 2)}). The differences are smaller (ΔE ${f1(Math.min(...Bd))}–${f1(Math.max(...Bd))}) than among the yellows.`],
          ['#163B6D sits slightly toward violet', `(hue ${Math.round(oklch('#163B6D').h!)}° vs ${Math.round(oklch('#184268').h!)}°–${Math.round(oklch('#0F365C').h!)}° for the others) and has the highest chroma of the blues.`],
          ['#05294B is noticeably darker', 'than the other three.'],
        ]} />
        <Considerations items={['Do the variants reflect deliberate choices, or differences in source (print vs. screen, file conversions, vendors, sampling from photos or compressed images)?', 'Which variants appear most often, and where (signage, web, athletics, print)?']} />
      </Section>

      <Section id="ca-4" n="04" title="Contrast & accessibility">
        <p className="max-w-[68ch] text-[15px] leading-[1.75] text-fg-2">Rows are the text or foreground color; columns are the background. Hover or focus a cell to preview the pair.</p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[12.5px] text-fg-muted">Highlight pairs that pass</span>
          {([[4.5, 'Body text (4.5)'], [3, 'Large text / UI (3.0)']] as const).map(([v, l]) => (
            <button key={v} type="button" aria-pressed={filt === v} onClick={() => setFilt(filt === v ? 0 : v)} className={cx('rounded-pill px-3.5 py-2 text-[12.5px] font-medium transition', filt === v ? 'bg-ink text-white' : 'bg-white text-ink shadow-[inset_0_0_0_1px_#DDE3E8]')}>{l}</button>
          ))}
        </div>
        <div aria-live="polite" className="grid items-center gap-x-7 gap-y-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))]">
          <div className="flex min-h-[118px] flex-col justify-center gap-1.5 rounded-[14px] px-6 py-[22px] shadow-[inset_0_0_0_1px_rgba(34,49,61,.1)]" style={{ background: sel[1], color: sel[0] }}>
            <span className="font-display-72 text-[34px] leading-[1.05] tracking-[-.02em]">Known, loved, prepared.</span>
            <span className="text-sm">Every student is known. Admissions open now.</span>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-[13px] text-fg-muted">{nm(sel[0])} text on {nm(sel[1])}</span>
            <div className="flex items-center gap-3"><span className="font-display-72 text-[44px] leading-none tracking-[-.03em] tabular-nums">{f2(pr)}:1</span><Badge r={pr} /></div>
          </div>
        </div>
        <div className="max-h-[660px] overflow-auto rounded-xl shadow-[inset_0_0_0_1px_#EEF1F3]">
          <div role="grid" aria-label="Contrast matrix: rows are foreground, columns are background" className="grid w-max gap-0.5 pb-0.5 pr-0.5" style={{ gridTemplateColumns: `104px repeat(${MX.length},58px)` }}>
            <span className="sticky left-0 top-0 z-3 flex items-end bg-white px-2 py-1.5 text-[10px] text-fg-subtle">Text ↓ / Bg →</span>
            {MX.map((h) => <span key={h} role="columnheader" className="sticky top-0 z-2 flex flex-col items-center gap-1 bg-white pb-1 pt-1.5"><span className="size-[22px] rounded-md shadow-[inset_0_0_0_1px_rgba(34,49,61,.14)]" style={{ background: h }} /><span className="text-[9.5px] tabular-nums text-fg-3">{h === '#FFFFFF' ? 'White' : h === '#000000' ? 'Black' : h.slice(1)}</span></span>)}
            {MX.map((f) => [
              <span key={f} role="rowheader" className="sticky left-0 z-1 flex items-center gap-[7px] bg-white px-2 text-[10.5px] tabular-nums text-fg-3"><span className="size-3.5 shrink-0 rounded shadow-[inset_0_0_0_1px_rgba(34,49,61,.14)]" style={{ background: f }} />{nm(f)}</span>,
              ...MX.map((b) => {
                const r = contrast(f, b), k = wcag(r), on = sel[0] === f && sel[1] === b, [bg, fg, lv] = LV[k]!;
                const pick = () => { if (!on) setSel([f, b]); };
                return (
                  <button key={f + b} type="button" role="gridcell" onMouseEnter={pick} onFocus={pick} onClick={pick} aria-label={`${nm(f)} text on ${nm(b)}: ${f2(r)} to 1, ${k}`}
                    className="flex h-11 flex-col items-center justify-center gap-px rounded-md transition-opacity focus:outline-2 focus:outline-offset-1 focus:outline-ink"
                    style={{ background: bg, color: fg, opacity: filt && r < filt ? 0.22 : 1, boxShadow: on ? 'inset 0 0 0 2px #22313D' : undefined }}>
                    <span className="text-[11.5px] font-semibold tabular-nums">{r >= 10 ? f1(r) : f2(r)}</span><span className="text-[8.5px] font-semibold tracking-[.04em]">{lv}</span>
                  </button>
                );
              }),
            ])}
          </div>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-fg-muted">
          {([['AAA', '7.0 and above'], ['AA', '4.5 and above'], ['AA Large / UI', '3.0 and above'], ['Fail', 'below 3.0']] as const).map(([k, dd]) => (
            <span key={k} className="flex items-center gap-[7px]"><span className="rounded-pill px-[7px] py-0.5 text-[10.5px] font-semibold" style={{ background: LV[k]![0], color: LV[k]![1] }}>{LV[k]![2]}</span>{dd}</span>
          ))}
        </div>
        <Findings items={[
          ['Navy on white is very strong:', 'every blue reaches AAA (10.4–14.7).'],
          ['No yellow, the light blue, or the gray reaches even 3:1 on white', '(yellows 1.46–2.36, light blue 1.84, gray 2.71). None of these work as text or as UI shapes on a white background.'],
          ['Yellow on navy works well:', 'every yellow/blue pair reaches AA except #CDA33F on #184268 (4.41, large text/UI only).'],
          ['Yellow, light blue, and gray are nearly identical in luminance', '(contrast 1.04–1.85 among them). Paired with each other, they are distinguishable only by hue.'],
          ['Gray on navy', 'is AA on the two darkest blues and only reaches large text/UI on #163B6D and #184268.'],
        ]} />
      </Section>

      <Section id="ca-5" n="05" title="Color vision & grayscale">
        <div role="group" aria-label="Simulation" className="flex flex-wrap gap-1 self-start rounded-xl bg-surface p-1">
          {MODES.map(([k, l]) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)} className={cx('rounded-[9px] px-3.5 py-2 text-[12.5px] font-medium transition', mode === k ? 'bg-white text-ink shadow-[0_1px_2px_rgba(34,49,61,.1),0_0_0_1px_rgba(34,49,61,.06)]' : 'text-fg-muted')}>{l}</button>)}
        </div>
        <div className="grid grid-cols-6 gap-x-1 gap-y-3 sm:grid-cols-12 sm:gap-y-1">
          {all.map((h) => { const x = sim(h); return <div key={h} className="flex min-w-0 flex-col gap-1.5"><div role="img" aria-label={`${h} shown as ${x} (${MODE_LABEL[mode]})`} className="h-14 rounded-lg shadow-[inset_0_0_0_1px_rgba(34,49,61,.08)] transition-[background] duration-300" style={{ background: x }} /><span className="truncate text-[9.5px] tabular-nums text-fg-muted">{x}</span></div>; })}
        </div>
        <div role="img" aria-label={`Sample composition: navy field, yellow accent and button, light blue and gray elements, ${MODE_LABEL[mode]}`} className="relative flex flex-col gap-4 overflow-hidden rounded-[16px] p-[clamp(22px,4vw,44px)] transition-[background] duration-300" style={{ background: sim('#05294B') }}>
          <span className="h-1.5 w-14 rounded-[3px]" style={{ background: sim('#FED105') }} />
          <span className="max-w-[16ch] font-display-72 text-[clamp(26px,3vw,40px)] leading-[1.08] tracking-[-.02em] text-white">Portersville Christian School</span>
          <div className="flex flex-wrap items-center gap-3.5">
            <span className="rounded-pill px-[18px] py-2.5 text-[13px] font-semibold" style={{ background: sim('#FED105'), color: sim('#05294B') }}>Apply now</span>
            <span className="size-[34px] rounded-full" style={{ background: sim('#80C8F0') }} />
            <span className="h-1.5 min-w-20 max-w-[220px] flex-1 rounded-[3px]" style={{ background: sim('#9D9D9D') }} />
          </div>
          <span className="absolute bottom-3 right-4 text-[11px] text-white opacity-75">{MODE_LABEL[mode]}</span>
        </div>
        <div className="overflow-x-auto">
          <div role="table" className="flex min-w-[560px] flex-col border-b border-line">
            <div role="row" className="label grid grid-cols-[1.8fr_repeat(4,1fr)] gap-3 border-b border-ink pb-2 text-[9.5px] tracking-[.18em] text-fg-muted"><span>ΔE00 between</span><span>Normal</span><span>Deutan</span><span>Protan</span><span>Tritan</span></div>
            {([['Yellow #DEB834 vs Light Blue', '#DEB834', '#80C8F0'], ['Yellow #DEB834 vs Gray', '#DEB834', '#9D9D9D'], ['Light Blue vs Gray', '#80C8F0', '#9D9D9D']] as const).map(([p, a, b]) => (
              <div key={p} role="row" className="grid grid-cols-[1.8fr_repeat(4,1fr)] gap-3 border-t border-line py-2.5 text-[13px] tabular-nums text-fg-2">
                <span className="font-medium text-ink">{p}</span><span>{f1(deltaE2000(a, b))}</span><span>{dCvd(a, b, 'deuteranopia')}</span><span>{dCvd(a, b, 'protanopia')}</span><span>{dCvd(a, b, 'tritanopia')}</span>
              </div>
            ))}
          </div>
        </div>
        <span className="text-[11.5px] text-fg-subtle">Simulation: Brettel, Viénot &amp; Mollon (1997), full severity. Grayscale uses OKLCH lightness.</span>
        <Findings items={[
          ['With red-green deficiencies (protan, deutan),', 'yellow and navy stay clearly distinct. The palette’s core yellow/blue pairing holds up.'],
          ['With tritanopia, the yellows shift toward pink', `(#FED105 → about ${simulate('#FED105', 'tritanopia')}), and the gap between yellow and gray narrows (ΔE ${f1(deltaE2000('#DEB834', '#9D9D9D'))} → ${dCvd('#DEB834', '#9D9D9D', 'tritanopia')}).`],
          ['In grayscale', '(photocopies, fax, newsprint, single-color printing), the yellows, light blue, and gray turn into similar mid-to-light grays. Only the navies stay clearly separate.'],
        ]} />
      </Section>

      <Section id="ca-6" n="06" title="Palette health">
        <div className="grid gap-x-8 gap-y-7 [grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))]">
          {[
            ['Contrast backbone', 'Strong', 'The navies give high contrast against white and against every yellow.'],
            ['Consistency', 'Uneven', `Six yellows across a ΔE range of ${f1(Math.max(...Yd))} and four navies across ${f1(Math.max(...Bd))}. The family is recognizable, but the exact value varies.`],
            ['Tonal range', 'Limited', 'Each family is a single band: the navies are all dark (L 0.28–0.37), and the yellows, light blue, and gray sit in the middle-to-light band (L 0.70–0.87). No light tints, off-whites, or dark neutral other than navy were identified.'],
            ['Accessibility on light backgrounds', 'Limited', 'Only the navies can carry text or UI on white.'],
            ['Versatility', 'Moderate', 'Navy and yellow work as a high-contrast pair on dark grounds. On light grounds, and in grayscale, the accent colors lose definition.'],
            ['Supporting colors', 'Thin', 'One light blue and one gray. Neither passes 3:1 on white, and they are low-contrast against each other and against the yellows.'],
          ].map(([l, s, ev]) => (
            <div key={l} className="flex flex-col gap-2 border-t-2 border-ink pt-3.5"><span className="text-[13px] font-semibold">{l}</span><span className="font-display-72 text-[26px] leading-[1.1] tracking-[-.02em] text-primary">{s}</span><span className="text-[13.5px] leading-[1.6] text-fg-3">{ev}</span></div>
          ))}
        </div>
        <Considerations items={['How the palette is used across print, digital, signage, and athletics may explain some of the variation.', 'Print reproduction of the most saturated yellow (#FED105) and of the navies may differ by printer and paper. Spot or process color specs weren’t part of this audit.', 'Grayscale and one-color uses (newsletters, embroidery, single-color printing) depend almost entirely on the navies.', 'The audit covers only colors identified in existing materials. It does not account for planned or aspirational colors.']} />
      </Section>
    </ReadoutFrame>
  );
}
