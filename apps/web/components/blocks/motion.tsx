'use client';
// Scroll-driven motion for editorial read-outs. Everything respects prefers-reduced-motion:
// content is simply shown, with no movement.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cx } from '@/components/ui';

const EASE = 'ease-[cubic-bezier(.2,.8,.2,1)]';
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** True once the element has scrolled into view (stays true). */
function useInView<T extends Element>(margin = '0px 0px -12% 0px') {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced()) { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setOn(true); io.disconnect(); } }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return [ref, on] as const;
}

/** Fades, lifts and un-blurs its content as it enters the viewport. */
export function Reveal({ children, delay = 0, className, y = 24 }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  const [ref, on] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} data-motion className={cx('transition-[opacity,transform,filter] duration-[1000ms]', EASE, className)}
      style={{ transitionDelay: `${delay}ms`, opacity: on ? 1 : 0, transform: on ? 'none' : `translateY(${y}px)`, filter: on ? 'none' : 'blur(4px)' }}>
      {children}
    </div>
  );
}

/** 0 → 1 as the element travels through the viewport (rAF-throttled, passive). */
export function useScrollProgress<T extends HTMLElement>(start = 0.85, end = 0.35) {
  const ref = useRef<T>(null);
  const [p, setP] = useState(0);
  useEffect(() => {
    if (reduced()) { setP(1); return; }
    let raf = 0;
    const measure = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect(), vh = window.innerHeight;
      // Starts when the top passes `start` of the viewport, ends when the bottom passes `end`.
      const total = r.height + vh * (start - end);
      setP(Math.min(1, Math.max(0, (vh * start - r.top) / total)));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); cancelAnimationFrame(raf); };
  }, [start, end]);
  return [ref, p] as const;
}

/** Large statement whose words brighten one by one as you scroll through it. */
export function ScrubText({ text, className }: { text: string; className?: string }) {
  const [ref, p] = useScrollProgress<HTMLParagraphElement>(0.9, 0.55);
  const words = text.split(' ');
  const lit = Math.round(p * words.length);
  return (
    <p ref={ref} data-scrub className={className} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} aria-hidden className={cx('transition-colors duration-500', i < lit ? 'text-ink' : 'text-line-off')}>{w} </span>
      ))}
    </p>
  );
}

/** Progressive disclosure: a trigger and a panel that grows open (height animates). */
export function Disclosure({ label, openLabel, children, className }: { label: ReactNode; openLabel?: ReactNode; children: (open: boolean) => ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={className}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} data-export-skip
        className="group flex items-center gap-2.5 text-[13.5px] font-medium text-primary transition-colors hover:text-ink">
        <span className={cx('flex size-6 items-center justify-center rounded-full ring-1 ring-current transition-transform duration-500', EASE, open && 'rotate-45')}>
          <svg viewBox="0 0 12 12" className="size-2.5" aria-hidden><path d="M6 1v10M1 6h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </span>
        {open ? openLabel ?? label : label}
      </button>
      <div id={id} data-disclosure-panel className={cx('grid transition-[grid-template-rows] duration-700', EASE, open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
        <div className="min-h-0 overflow-hidden">{children(open)}</div>
      </div>
    </div>
  );
}

/** Children fade up one after another when `on` turns true (used inside disclosures). */
export function Stagger({ on, items, className, step = 70 }: { on: boolean; items: ReactNode[]; className?: string; step?: number }) {
  return (
    <div className={className}>
      {items.map((node, i) => (
        <div key={i} data-motion className={cx('break-inside-avoid transition-[opacity,transform] duration-700', EASE)}
          style={{ transitionDelay: on ? `${Math.min(i, 10) * step + 120}ms` : '0ms', opacity: on ? 1 : 0, transform: on ? 'none' : 'translateY(12px)' }}>
          {node}
        </div>
      ))}
    </div>
  );
}

/** A chapter: a pinned marker on the left (with a reading-progress rail), story on the right. */
export function Chapter({ id, n, title, children, wide }: { id: string; n: string; title: string; children: ReactNode; wide: boolean }) {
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

