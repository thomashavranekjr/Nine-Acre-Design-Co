'use client';
import { useEffect, useRef, useState } from 'react';

/** Viewport width. Starts from the real width (these screens only render after hydration),
 *  so a page never flashes the desktop layout on a phone before snapping to mobile. */
export function useWidth() {
  const [w, setW] = useState(() => (typeof window === 'undefined' ? 1280 : window.innerWidth));
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    on();
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return w;
}

/** Ref for a horizontally scrolling pill row: keeps the active pill (aria-current or
 *  data-active) in view whenever `key` changes, without moving the page itself. */
export function useActiveInView<T extends HTMLElement>(key: unknown) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const row = ref.current;
    const el = row?.querySelector<HTMLElement>('[aria-current="page"],[data-active="true"]');
    if (!row || !el) return;
    const left = el.offsetLeft - (row.clientWidth - el.offsetWidth) / 2;
    row.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [key]);
  return ref;
}

/** Callback ref + content-box width of the element it's attached to (null until measured).
 *  For layouts that depend on the room a component actually has, not the viewport: the
 *  portal's comment rail, for one, takes width away from the page beside it. */
export function useElementWidth<T extends HTMLElement>() {
  const [el, ref] = useState<T | null>(null);
  const [w, setW] = useState<number | null>(null);
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [ref, w] as const;
}
