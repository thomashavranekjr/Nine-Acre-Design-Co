'use client';
// "What we do" (design/What We Do.dc.html): three engagements shown on a 3×3×3 cube. On wide,
// tall screens the section pins at the top of the viewport and the wheel, arrow keys and
// swipes step through the engagements before the page scrolls on (snap-to-state). Below that
// it scrolls normally and steps follow the scroll position; with reduced motion the
// engagement buttons switch it. "Explore the system" spreads the 13 services into an
// orbitable constellation. A close port of the prototype's logic; content comes from props.
import { Component, createRef, type CSSProperties, type PointerEvent as RPointerEvent } from 'react';
import { colors, site } from '@nineacre/ui/tokens';
import type { SectionProps } from '@nineacre/site';
import { PAD, SiteLink, body, clamp01, display, hover, label, lerp, smooth, viewportH } from '../kit';

type Props = { props: SectionProps<'what-we-do'> };
type State = {
  tick: number; step: number; eng: string; det: string | null; stack: boolean; noFit: string | null; fitKey?: string; fitZ?: number;
  cos: boolean; csel: string | null; crx: number; cry: number; drag: boolean;
};
type Act = { y?: number | null; step: number };
type Plan = { handle: boolean; act?: Act | null };
type Vec = { x: number; y: number; z: number };

const K = site.cube;
const ROUND = 'cubic-bezier(.2,.8,.2,1)';
const n2 = (i: number) => String(i).padStart(2, '0');
const btnReset: CSSProperties = { border: 'none', cursor: 'pointer', fontFamily: body };
const backBtn = (extra: CSSProperties = {}) => hover(
  { ...btnReset, alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 10, padding: '8px 16px 8px 10px', borderRadius: 999, background: 'rgba(255,255,255,.08)', color: colors.white, fontSize: 13, ...extra },
  { bg: 'rgba(255,255,255,.16)', outline: `2px solid ${colors.mist}` },
);
const dotIcon = (size: number, fs: number, bg: string = colors.primary.DEFAULT): CSSProperties =>
  ({ width: size, height: size, borderRadius: '50%', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: fs, color: colors.white });

export class WhatWeDo extends Component<Props, State> {
  state: State = { tick: 0, step: 0, eng: this.props.props.engagements[0]?.id ?? '', det: null, stack: false, noFit: null, cos: false, csel: null, crx: -14, cry: -30, drag: false };
  rSec = createRef<HTMLElement>(); rCube = createRef<HTMLDivElement>(); rIn = createRef<HTMLDivElement>(); rMain = createRef<HTMLDivElement>();
  private _raf = 0; private _cs?: ReturnType<typeof setTimeout>; private _drift?: ReturnType<typeof setInterval>;
  private _mq: MediaQueryList | null = null; private _acc = 0; private _lockT = 0; private _snapAt = 0; private _lastW = 0; private _lastAbs = 0;
  private _ty: number | null = null; private _tFired = false; private _side: 'above' | 'below' | 'at' | null = null; private _lastStep?: number;
  private _cpos: Record<string, Vec> = {}; private _dragged = false; private _stars?: { x: string; y: string; s: string; dur: string; dl: string }[];
  private _mounted = false;

  get D() { return this.props.props; }

  enterCos(sid: string | null) {
    this.setState({ cos: true, det: null, stack: false, csel: null, crx: -14, cry: -30 });
    if (sid) { clearTimeout(this._cs); this._cs = setTimeout(() => this.cSel(sid), 1100); }
  }
  exitCos() { clearTimeout(this._cs); this.setState({ cos: false, csel: null, drag: false }); }
  cSel(id: string) {
    const P = this._cpos[id]; if (!P) { this.setState({ csel: id }); return; }
    const d = 180 / Math.PI;
    let ry = Math.atan2(-P.x, P.z) * d;
    const zp = -P.x * Math.sin(ry / d) + P.z * Math.cos(ry / d);
    const rx = Math.max(-50, Math.min(50, Math.atan2(P.y, zp) * d));
    const cur = this.state.cry; while (ry - cur > 180) ry -= 360; while (ry - cur < -180) ry += 360;
    this.setState({ csel: id, crx: rx, cry: ry });
  }

  private on = () => { if (this._raf) return; this._raf = requestAnimationFrame(() => { this._raf = 0; if (this._mounted) this.setState((x) => ({ tick: x.tick + 1 })); }); };
  private onKeyEsc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    if (this.state.cos) { if (this.state.csel) this.setState({ csel: null }); else this.exitCos(); return; }
    if (this.state.det) this.setState({ det: null });
  };
  private onWheel = (e: WheelEvent) => {
    if (e.ctrlKey) return;
    const dy = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : 0; if (!dy) return;
    const pl = this.plan(dy > 0 ? 1 : -1, Math.abs(dy));
    if (!pl.handle) { this._acc = 0; return; }
    e.preventDefault();
    if (!pl.act) return;
    this._acc += dy; if (Math.abs(this._acc) < 18) return;
    this._acc = 0; this.doAct(pl.act);
  };
  private onKeys = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null, tag = t?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || t?.isContentEditable) return;
    const dn = ['ArrowDown', 'PageDown', ' ', 'Spacebar'].includes(e.key) && !e.shiftKey, up = ['ArrowUp', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey);
    if (!dn && !up) return;
    const pl = this.plan(dn ? 1 : -1, Infinity); if (!pl.handle) return;
    e.preventDefault(); if (pl.act) this.doAct(pl.act);
  };
  private onTs = (e: TouchEvent) => { this._ty = e.touches[0]!.clientY; this._tFired = false; };
  private onTm = (e: TouchEvent) => {
    if (this._ty == null) return;
    const dy = this._ty - e.touches[0]!.clientY; if (Math.abs(dy) < 4) return;
    const pl = this.plan(dy > 0 ? 1 : -1, this._tFired ? 0 : Infinity); if (!pl.handle) return;
    e.preventDefault();
    if (pl.act && !this._tFired && Math.abs(dy) > 36) { this._tFired = true; this.doAct(pl.act); }
  };
  private onTe = () => { this._ty = null; };
  /** Scrolling straight past the pinned section (a scrollbar drag, a fling) lands back on it. */
  private onIdle = () => {
    if (!this.isSticky()) { this._side = null; return; }
    const g = this.geo(); if (!g) return;
    const side = g.s < g.top - 4 ? 'above' : g.s > g.top + 4 ? 'below' : 'at';
    const prev = this._side; this._side = side;
    const vh = viewportH();
    if (prev === 'above' && side === 'below' && g.s < g.top + vh * 0.6) { window.scrollTo({ top: Math.round(g.top), behavior: 'auto' }); this.doAct({ step: 0 }); this._side = 'at'; }
    else if (prev === 'below' && side === 'above' && g.s > g.top - vh * 0.6) { window.scrollTo({ top: Math.round(g.top), behavior: 'auto' }); this.doAct({ step: 2 }); this._side = 'at'; }
  };

  componentDidMount() {
    this._mounted = true;
    window.addEventListener('scroll', this.on, { passive: true, capture: true });
    window.addEventListener('resize', this.on);
    window.addEventListener('keydown', this.onKeyEsc);
    this._drift = setInterval(() => { if (this.state.cos && !this.state.csel && !this.state.drag && !this.reduced()) this.setState((x) => ({ cry: x.cry - 9 })); }, 2600);
    this._mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    this._mq?.addEventListener?.('change', this.on);
    setTimeout(this.on, 60);
    window.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKeys);
    window.addEventListener('touchstart', this.onTs, { passive: true });
    window.addEventListener('touchmove', this.onTm, { passive: false });
    window.addEventListener('touchend', this.onTe, { passive: true });
    window.addEventListener('scroll', this.onIdle, { passive: true, capture: true });
  }
  componentWillUnmount() {
    this._mounted = false;
    window.removeEventListener('scroll', this.on, { capture: true });
    window.removeEventListener('resize', this.on);
    window.removeEventListener('keydown', this.onKeyEsc);
    clearInterval(this._drift); clearTimeout(this._cs); cancelAnimationFrame(this._raf);
    this._mq?.removeEventListener?.('change', this.on);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeys);
    window.removeEventListener('touchstart', this.onTs);
    window.removeEventListener('touchmove', this.onTm);
    window.removeEventListener('touchend', this.onTe);
    window.removeEventListener('scroll', this.onIdle, { capture: true });
  }
  geo() {
    const el = this.rSec.current; if (!el) return null;
    const se = document.scrollingElement || document.documentElement, vh = viewportH();
    const top = el.getBoundingClientRect().top + se.scrollTop, range = Math.max(1, el.offsetHeight - vh);
    return { top, range, s: se.scrollTop };
  }
  plan(dir: 1 | -1, abs: number): Plan {
    if (!this.isSticky()) return { handle: false };
    if (this.state.cos) return { handle: true, act: null };
    const g = this.geo(); if (!g) return { handle: false };
    const { top, s: y } = g, vh = viewportH();
    const near = Math.abs(y - top) <= 4;
    const approach = dir > 0 ? (y < top - 4 && top - y < vh * 0.3) : (y > top + 4 && y - top < vh * 0.3);
    const now = performance.now(), gap = now - this._lastW, prevAbs = this._lastAbs;
    this._lastW = now; this._lastAbs = abs === Infinity ? 0 : abs;
    if (!near && !approach) return { handle: false };
    if (now < this._lockT) return { handle: true, act: null };
    const inertia = abs !== Infinity && now < this._snapAt + 1500 && gap < 90 && abs <= prevAbs * 1.15 + 1;
    if (inertia) return { handle: true, act: null };
    if (approach) return { handle: true, act: { y: top, step: dir > 0 ? 0 : 2 } };
    const st = this.state.step;
    if (dir > 0 && st < 2) return { handle: true, act: { step: st + 1 } };
    if (dir < 0 && st > 0) return { handle: true, act: { step: st - 1 } };
    return { handle: false };
  }
  doAct(a: Act) {
    const n = performance.now(); this._snapAt = n; this._lockT = n + 650; this._acc = 0;
    if (a.y != null) window.scrollTo({ top: Math.round(a.y), behavior: 'smooth' });
    this.setState({ step: a.step, det: null, stack: false });
  }
  reduced() { return !!this._mq?.matches; }
  vpKey() { return window.innerWidth + 'x' + viewportH(); }
  isSticky() {
    if (!this._mounted) return false;
    const vw = window.innerWidth, vh = viewportH();
    return vw >= 700 && vh >= 600 && !this.reduced() && this.state.noFit !== this.vpKey();
  }
  fitZ() { return this.state.fitKey === this.vpKey() ? this.state.fitZ ?? 1 : 1; }
  /** Pinned, the section must fit one screen: zoom it down a step at a time, or give up and
   *  let it scroll normally at this viewport size. */
  componentDidUpdate() {
    if (!this.isSticky()) return;
    const inn = this.rIn.current, main = this.rMain.current;
    if (!inn || !main) return;
    const over = main.scrollHeight > main.clientHeight + 2 || inn.scrollHeight > inn.clientHeight + 2;
    if (!over) return;
    const z = this.fitZ();
    if (z > 0.89) this.setState({ fitKey: this.vpKey(), fitZ: Math.round(z * 0.94 * 100) / 100 });
    else this.setState({ noFit: this.vpKey() });
  }
  goStep(i: number) {
    const el = this.rSec.current, e = this.D.engagements[i]!;
    const vw0 = window.innerWidth;
    if (!this.isSticky() && el && vw0 >= 700 && !this.reduced()) {
      const se0 = document.scrollingElement || document.documentElement, vh0 = viewportH(), r0 = el.getBoundingClientRect();
      window.scrollTo({ top: r0.top + se0.scrollTop + ((i + 0.5) / 3) * r0.height - vh0 * 0.5, behavior: 'smooth' });
      this.setState({ det: null, stack: false }); return;
    }
    if (!this.isSticky() || !el) { this.setState({ eng: e.id, det: null, stack: false }); return; }
    const g = this.geo();
    if (g && Math.abs(g.s - g.top) <= 4) { this.setState({ step: i, det: null, stack: false }); return; }
    this.doAct({ y: g ? g.top : null, step: i });
  }
  goStack(on: boolean) { this.setState({ stack: on, det: null }); }
  cDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (!this.state.cos || e.button > 0) return;
    const t = e.target as HTMLElement; if (t.closest?.('button')) return;
    const x0 = e.clientX, y0 = e.clientY, bx = this.state.crx, by = this.state.cry; this._dragged = false;
    const mv = (ev: PointerEvent) => {
      const dx = ev.clientX - x0, dy = ev.clientY - y0; if (!this._dragged && Math.hypot(dx, dy) < 5) return;
      this._dragged = true; this.setState({ drag: true, cry: by + dx * 0.32, crx: Math.max(-70, Math.min(70, bx - dy * 0.32)) });
    };
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); this.setState({ drag: false }); setTimeout(() => { this._dragged = false; }, 0); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  };

  render() {
    const D = this.D;
    const mounted = this._mounted;
    const vh = viewportH(mounted), vw = mounted ? window.innerWidth : 1200;
    const sticky = this.isSticky(), reduced = mounted && this.reduced();
    const el = mounted ? this.rSec.current : null, b = el ? el.getBoundingClientRect() : null;
    const scrollFlow = !sticky && vw >= 700 && !reduced;
    const pf0 = scrollFlow && b ? clamp01((vh * 0.5 - b.top) / Math.max(1, b.height)) : 0;
    const engCount = Math.max(1, D.engagements.length);
    const step = Math.min(engCount - 1, sticky ? Math.max(0, Math.min(2, this.state.step)) : scrollFlow ? Math.min(2, Math.floor(pf0 * 3)) : Math.max(0, D.engagements.findIndex((e) => e.id === this.state.eng)));
    const stackOn = this.state.stack && step > 0;
    const eng = D.engagements[step] ?? { id: '', label: '', title: '', forWhom: '', line: '', cta: false, services: [] };
    if ((sticky || scrollFlow) && this._lastStep !== undefined && this._lastStep !== step && (this.state.det || this.state.stack)) setTimeout(() => this.setState({ det: null, stack: false }), 0);
    this._lastStep = step;
    const svc = (id: string) => D.services.find((s) => s.id === id) ?? { id, label: id, summary: '', gets: [], why: '' };
    const num = (id: string) => n2(D.services.findIndex((s) => s.id === id) + 1);
    const detId = this.state.det && eng.services.includes(this.state.det) ? this.state.det : null;
    const total = D.services.length;

    // Bloom: the dark panel grows from inset with rounded corners to full width as it arrives.
    const pad = Math.max(20, Math.min(48, vw * 0.034));
    const bt = b ? smooth(clamp01((vh * 0.85 - b.top) / (vh * 0.85))) : 0;
    const blS = lerp(1 - (2 * pad) / vw, 1, bt), blR = (24 * (1 - bt)) / Math.max(0.5, blS);

    const fz = sticky ? this.fitZ() : 1;
    const twoCol = sticky || vw >= 1000, cpt = sticky && vh < 780;
    let mainCols = twoCol ? (cpt ? 'minmax(0,1.3fr) minmax(0,.7fr)' : 'minmax(0,1.1fr) minmax(0,.9fr)') : 'minmax(0,1fr)';
    let inPadT = cpt ? '68px' : 'clamp(84px,11svh,112px)', inGap = cpt ? '14px' : 'clamp(16px,2.6svh,32px)';
    let ovFs = cpt ? 'clamp(28px,min(3.4vw,6svh),52px)' : 'clamp(40px,min(5vw,9svh),92px)';
    const fwFs = cpt ? '13px' : 'clamp(14px,1.2vw,17px)';
    const liPad = cpt ? '4px' : '7px', liFs = cpt ? '12px' : '13.5px', liWs = cpt ? 'nowrap' : 'normal';
    const cubeH = twoCol ? '100%' : vw < 700 ? 'min(260px,62vw)' : '320px', ovAlign = twoCol ? 'center' : 'start';
    if (!twoCol) { inPadT = 'clamp(72px,10svh,96px)'; inGap = 'clamp(14px,2.4svh,22px)'; ovFs = 'clamp(40px,11vw,60px)'; mainCols = 'minmax(0,1fr)'; }
    const listCols = vw >= 700 ? 'repeat(2,minmax(0,1fr))' : 'minmax(0,1fr)';

    const cos = this.state.cos, csel = cos ? this.state.csel : null;
    const narrow = !twoCol;
    const uiO = cos ? 0 : 1, uiPE = cos ? 'none' : 'auto';
    const canStack = step > 0 && !detId;
    const hdr = { o: canStack ? 1 : 0, vis: canStack ? 'visible' : 'hidden', y: canStack ? 0 : 10, label: stackOn ? 'Back to services' : 'See what it runs on', sub: stackOn ? 'Flip the cube back' : `${D.stack.length} layers · Flip the cube`, bg: stackOn ? colors.white : 'rgba(255,255,255,.08)', fg: stackOn ? colors.deep : colors.white, rot: stackOn ? -180 : 0 } as const;
    const exOn = !cos && !detId && !stackOn;

    // Cube geometry.
    const cb = mounted ? this.rCube.current : null;
    const aw = cb ? cb.clientWidth : 300, ah = cb ? cb.clientHeight - 30 : 300;
    const S = Math.round(Math.max(120, Math.min(aw / 1.6, ah / (twoCol ? 1.55 : 1.45), 340))), pitch = S / 3, c = pitch * 0.92, h = -c / 2, tz = c / 2;
    const ord9 = [4, 0, 2, 6, 8, 1, 3, 5, 7];
    const slots = ord9.map((i) => ({ x: Math.floor(i / 3) - 1, y: -1, z: (i % 3) - 1 })).concat([{ x: -1, y: 0, z: 1 }, { x: 0, y: 0, z: 1 }, { x: 1, y: 0, z: 1 }, { x: 1, y: 0, z: 0 }]);
    const slotOf: Record<string, string> = {}; D.services.forEach((s, i) => { const sl = slots[i]; if (sl) slotOf[sl.x + ',' + sl.y + ',' + sl.z] = s.id; });
    const TWS: [string, 'x' | 'y' | 'z', number, number][] = [['Y', 'y', -1, 90], ['X', 'x', 1, -90], ['Z', 'z', 1, 90]];
    const phase = reduced || detId || stackOn ? null : TWS[step] ?? null;
    let cbRx = -26, cbRy = (reduced ? -38 : [-22, -44, -62][step]!) - (stackOn ? 180 : 0);
    const FT: [string, number, number][] = [[`translateZ(${tz}px)`, 1, 1], [`rotateY(180deg) translateZ(${tz}px)`, 1, 0], [`rotateY(90deg) translateZ(${tz}px)`, 2, 1], [`rotateY(-90deg) translateZ(${tz}px)`, 2, 0], [`rotateX(90deg) translateZ(${tz}px)`, 0, 1], [`rotateX(-90deg) translateZ(${tz}px)`, 2, 0]];
    const cbSc = detId && !cos ? 0.8 : 1;
    const inn = mounted ? this.rIn.current : null, mainEl = mounted ? this.rMain.current : null;
    const W = inn ? inn.clientWidth : vw, H = inn ? inn.clientHeight : vh;
    const Rr = narrow ? Math.max(S * 0.7, Math.min(W * 0.36, H * 0.2)) : Math.max(S * 0.95, Math.min(W * 0.32, H * 0.34));
    const nk = 0.6;
    const cpos: Record<string, Vec> = {};
    D.services.forEach((sv, i) => { const yy = 1 - ((i + 0.5) / total) * 2, rr = Math.sqrt(1 - yy * yy), th = i * 2.39996 + 0.6; cpos[sv.id] = { x: Math.cos(th) * rr * Rr, y: yy * Rr * 0.86, z: Math.sin(th) * rr * Rr }; });
    this._cpos = cpos;
    const nbr: Record<string, string[]> = {};
    D.connections.forEach(([a, b2]) => { (nbr[a] ??= []).push(b2); (nbr[b2] ??= []).push(a); });
    if (cos) { cbRx = this.state.crx; cbRy = this.state.cry; }
    const cbTz = csel ? Math.round(Rr * (narrow ? 0.3 : 0.55)) : 0;
    const cbTr = cos ? (this.state.drag ? 'none' : csel ? `transform 1.5s ${ROUND}` : 'transform 2.6s linear') : `transform 1.4s ${ROUND}`;
    let cTx = 0, cTy = 0;
    if (cos && mainEl && cb) {
      cTx = Math.round(W / 2 - (mainEl.offsetLeft + cb.offsetLeft + cb.offsetWidth / 2));
      cTy = Math.round((narrow ? Math.max(Rr + 110, H * 0.3) : H / 2) - (mainEl.offsetTop + cb.offsetTop + cb.offsetHeight / 2));
    }
    if (!this._stars) {
      let sd = 7; const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
      this._stars = Array.from({ length: 90 }, () => ({ x: (rnd() * 100).toFixed(2), y: (rnd() * 100).toFixed(2), s: (rnd() < 0.85 ? 1 + rnd() * 1.2 : 2.4).toFixed(1), dur: (2.5 + rnd() * 4).toFixed(1), dl: (-rnd() * 6).toFixed(1) }));
    }
    const dg = 180 / Math.PI;
    const edges = D.connections.filter(([a, b2]) => cpos[a] && cpos[b2]).map(([a, b2]) => {
      const A = cpos[a]!, B = cpos[b2]!, dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, len = Math.hypot(dx, dy, dz), hz = Math.hypot(dx, dz);
      const hl = !!csel && (a === csel || b2 === csel);
      return {
        key: a + b2, w: Math.round(len), h: hl ? 2 : 1, mt: hl ? -1 : -0.5,
        tf: `translate3d(${A.x.toFixed(1)}px,${A.y.toFixed(1)}px,${A.z.toFixed(1)}px) rotateY(${(Math.atan2(-dz, dx) * dg).toFixed(2)}deg) rotateZ(${(Math.atan2(dy, hz) * dg).toFixed(2)}deg)`,
        bg: hl ? `linear-gradient(90deg,${colors.white},${colors.mist})` : 'linear-gradient(90deg,rgba(169,196,214,.65),rgba(127,170,196,.35))', sh: hl ? '0 0 12px rgba(169,196,214,.9)' : 'none',
        o: cos ? (csel ? (hl ? 1 : 0.18) : 0.6) : 0, d: cos ? '.7s' : '0s',
      };
    });
    const cs = csel ? svc(csel) : null;
    const cd = cs
      ? { kicker: 'Service ' + num(cs.id), title: cs.label, body: cs.summary, gets: cs.gets, links: (nbr[cs.id] ?? []).map((id) => ({ id, n: num(id), label: svc(id).label })), engs: D.engagements.filter((e) => e.services.includes(cs.id)).map((e) => e.title || e.label) }
      : { kicker: 'Explore', title: D.exploreTitle, body: D.exploreBody, gets: [], links: [], engs: [] };
    const showGets = !!cs && !narrow;

    const list: Vec[] = [];
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) list.push({ x, y, z });
    const cubies = list.map((q) => {
      const isSk = q.z === -1, skI = isSk ? (q.y + 1) * 3 + (1 - q.x) : -1;
      const sid = stackOn && !cos ? null : slotOf[q.x + ',' + q.y + ',' + q.z] ?? null;
      const on = stackOn ? isSk && skI < D.stack.length : !!sid && eng.services.includes(sid);
      const sel = on && !!detId && !!sid && sid === detId;
      const inT = phase && q[phase[1]] === phase[2];
      const ang = inT ? phase[3] : 0;
      const rx = inT && phase[0] === 'X' ? ang : 0, ry = inT && phase[0] === 'Y' ? ang : 0, rz = inT && phase[0] === 'Z' ? ang : 0;
      const pk = (1 / cbSc).toFixed(3);
      const pop = sel
        ? (q.y === -1 ? `translate3d(0,${-pitch * 1.05}px,0) scale3d(${pk},${pk},${pk})` : `translate3d(${q.x === 1 && q.z === 0 ? pitch * 0.95 : 0}px,0,${q.z === 1 ? pitch * 1.05 : 0}px) scale3d(${pk},${pk},${pk})`)
        : 'translate3d(0,0,0) scale3d(1,1,1)';
      const wht = sel || (stackOn && on);
      const faded = !!detId && !sel;
      let pal: readonly string[] = wht ? K.hot : faded ? (on ? K.fadedLit : K.fadedDim) : on ? K.lit : K.dim;
      let tf = `rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) translate3d(${q.x * pitch}px,${q.y * pitch}px,${q.z * pitch}px) ${pop}`;
      let cOn = false, cHot = false, cLbl = false, cNb = false;
      if (cos) {
        if (sid && cpos[sid]) {
          const P = cpos[sid]!; cOn = true; cHot = sid === csel; cNb = !!csel && (nbr[csel] ?? []).includes(sid); cLbl = true;
          const k = cHot ? nk * 1.35 : nk; tf = `translate3d(${P.x.toFixed(1)}px,${P.y.toFixed(1)}px,${P.z.toFixed(1)}px) scale3d(${k},${k},${k})`;
          pal = cHot ? K.hot : !csel || cNb ? K.lit : K.fadedLit;
        } else {
          const L = Math.hypot(q.x, q.y, q.z) || 1, ux = q.x ? q.x / L : 0.35, uy = q.y ? q.y / L : -0.8, uz = q.z ? q.z / L : 0.45, f = Rr * 1.75;
          tf = `translate3d(${(ux * f).toFixed(1)}px,${(uy * f).toFixed(1)}px,${(uz * f).toFixed(1)}px) scale3d(.16,.16,.16)`; pal = K.fadedDim;
        }
      }
      const cWht = cos && cHot;
      const delay = (reduced ? 0 : (q.x + q.y + q.z + 3) * 0.035).toFixed(2) + 's';
      const tr = 'transform ' + (cos ? `1.6s cubic-bezier(.16,1,.3,1) ` : '1.1s cubic-bezier(.65,0,.25,1) ') + (cos && !this.state.csel ? (reduced ? 0 : (Math.abs(q.x) + Math.abs(q.y) + Math.abs(q.z)) * 0.08).toFixed(2) + 's' : delay);
      const lk = cHot ? nk * 1.35 : nk;
      return {
        key: `${q.x}${q.y}${q.z}`, tf, tr, sid,
        label: cLbl && sid ? svc(sid).label : '', lo: cos && cLbl ? (csel ? (cHot || cNb ? 1 : narrow ? 0 : 0.35) : narrow ? 0.7 : 0.85) : 0, lc: cHot ? colors.white : colors.frost,
        lfs: Math.round((cHot ? (narrow ? 13 : 15) : narrow ? 10.5 : 12.5) / lk), lt: `rotateY(${(-cbRy).toFixed(1)}deg) rotateX(${(-cbRx).toFixed(1)}deg) translate3d(0,${Math.round(c * 0.78)}px,0)`,
        fs: Math.max(9, Math.round(c * 0.2)), d: delay,
        cur: cos ? (sid ? 'pointer' : 'default') : on && !stackOn ? 'pointer' : 'default',
        title: cos ? '' : on ? (stackOn ? D.stack[skI] ?? '' : sid ? svc(sid).label : '') : '',
        go: () => { if (this._dragged) return; if (this.state.cos) { if (sid) this.cSel(sid); return; } if (on && !stackOn && sid) this.setState((z) => ({ det: z.det === sid ? null : sid })); },
        faces: FT.map(([ftf, sh, show], fi) => cos
          ? { tf: ftf, bg: pal[sh]!, t: cOn && show && sid ? num(sid) : '', tc: cWht ? colors.deep : 'rgba(255,255,255,.92)', bd: cWht ? colors.white : cOn ? 'rgba(220,230,238,.55)' : 'rgba(169,196,214,.12)', sh: cWht ? '0 0 70px rgba(220,230,238,.85)' : cOn && (!csel || cNb) ? '0 0 34px rgba(127,170,196,.55)' : 'none' }
          : {
            tf: ftf, bg: pal[sh]!, t: on && (stackOn ? fi === 1 : show) ? (stackOn ? 'S' + (skI + 1) : sid ? num(sid) : '') : '',
            tc: wht ? colors.deep : faded ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.92)',
            bd: wht ? colors.white : faded ? 'rgba(169,196,214,.1)' : on ? 'rgba(220,230,238,.5)' : 'rgba(169,196,214,.14)',
            sh: wht ? '0 0 60px rgba(169,196,214,.7)' : faded ? 'none' : on && sh !== 2 ? 'inset 0 0 0 1px rgba(255,255,255,.14), 0 0 30px rgba(91,142,174,.4)' : 'inset 0 1px 0 rgba(255,255,255,.05)',
          }),
      };
    });

    const ds = detId ? svc(detId) : D.services[0] ?? svc('');
    const stVis = stackOn && !detId;
    const fade = (on: boolean, axis: 'X' | 'Y', off: number, t = '.55s', tt = '.7s'): CSSProperties => ({
      opacity: on ? 1 : 0, transform: `translate${axis}(${on ? 0 : off}px)`, pointerEvents: on ? 'auto' : 'none', visibility: on ? 'visible' : 'hidden',
      transition: `opacity ${t}, transform ${tt} ${ROUND}, visibility ${t}`,
    });
    const kicker = label(10.5, '.24em', colors.mist);
    const smallKicker = (c: string = colors.mist): CSSProperties => label(9.5, '.24em', c);
    const big: CSSProperties = { ...display, fontSize: 'clamp(36px,min(4.4vw,8svh),80px)', lineHeight: 0.98, letterSpacing: '-.04em', color: colors.white };
    const rowBtn = (extra: CSSProperties) => hover({ ...btnReset, background: 'transparent', textAlign: 'left', display: 'flex', alignItems: 'baseline', gap: 10, padding: `${liPad} 0`, borderBottom: '1px solid rgba(255,255,255,.1)', color: colors.white, fontSize: liFs, fontWeight: 400, transition: 'color .25s', ...extra }, { fg: colors.mist, outline: `2px solid ${colors.mist}` });
    const toggle = hover(
      { ...btnReset, display: twoCol ? 'flex' : 'none', justifySelf: 'center', alignItems: 'center', gap: 16, padding: '10px 10px 10px 22px', borderRadius: 999, background: hdr.bg, color: hdr.fg, boxShadow: '0 14px 40px rgba(0,0,0,.28), inset 0 0 0 1px rgba(169,196,214,.35)', textAlign: 'left', opacity: hdr.o, visibility: hdr.vis, transform: `translateY(${hdr.y}px)`, transition: `opacity .45s, transform .45s ${ROUND}, background .35s, color .35s, visibility .45s` },
      { sh: `0 18px 50px rgba(0,0,0,.35), inset 0 0 0 1px ${colors.mist}`, outline: `2px solid ${colors.mist}` },
    );
    const cta = hover({ alignSelf: 'flex-start', fontSize: 14, fontWeight: 500, padding: '12px 22px', borderRadius: 999, background: colors.primary.DEFAULT, color: colors.white, textDecoration: 'none' }, { bg: K.mid, fg: colors.white });
    const explore = hover(
      { ...btnReset, position: 'absolute', zIndex: 3, display: 'flex', alignItems: 'center', gap: 9, padding: '6px 14px 6px 6px', borderRadius: 999, background: 'rgba(255,255,255,.06)', boxShadow: 'inset 0 0 0 1px rgba(169,196,214,.3)', color: colors.frost, fontSize: 13, fontWeight: 500, whiteSpace: 'nowrap', opacity: exOn ? 1 : 0, visibility: exOn ? 'visible' : 'hidden', transition: 'opacity .45s, visibility .45s, background .25s', ...(twoCol ? { bottom: 0, left: '50%', transform: 'translateX(-50%)' } : { left: 0, top: 0 }) },
      { bg: 'rgba(255,255,255,.14)', fg: colors.white, outline: `2px solid ${colors.mist}` },
    );
    const glow = Math.round(S * 2.1);

    return (
      <section ref={this.rSec} id={D.anchor || undefined} data-screen-label="What we do" style={{ position: 'relative', height: sticky ? '100svh' : 'auto', background: colors.white, color: colors.white, fontFamily: body, fontWeight: 400, scrollMarginTop: 0 }}>
        <div ref={this.rIn} onPointerDown={this.cDown} style={{
          touchAction: cos ? 'none' : 'auto', position: sticky ? 'sticky' : 'relative', top: 0, height: sticky ? (100 / fz).toFixed(2) + 'svh' : 'auto', zoom: fz, background: colors.deep,
          transform: `scale(${blS})`, transformOrigin: '50% 0', borderRadius: blR, willChange: 'transform', boxSizing: 'border-box', overflow: 'hidden',
          padding: `${inPadT} ${PAD} clamp(16px,2.6svh,36px)`, display: 'flex', flexDirection: 'column', gap: inGap,
        }}>
          <div style={{ position: 'absolute', right: '-12vw', top: '-10svh', width: '64vw', height: '64vw', borderRadius: '50%', background: 'radial-gradient(closest-side,rgba(68,121,154,.3),rgba(68,121,154,0))', pointerEvents: 'none' }} />
          <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: cos ? 1 : 0, transition: 'opacity 1.2s', background: `radial-gradient(ellipse at 50% 46%,rgba(68,121,154,.38) 0%,rgba(36,56,72,.55) 38%,rgba(16,24,31,.96) 78%),${K.night}` }}>
            {cos && this._stars.map((st, i) => <span key={i} style={{ position: 'absolute', left: st.x + '%', top: st.y + '%', width: st.s + 'px', height: st.s + 'px', borderRadius: '50%', background: K.star, animation: `wwdTw ${st.dur}s ease-in-out ${st.dl}s infinite` }} />)}
          </div>

          <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: mainCols, opacity: uiO, pointerEvents: uiPE, transition: 'opacity .6s', gap: '16px clamp(20px,4vw,72px)', alignItems: 'center' }}>
            <div role="group" aria-label="Engagements" style={{ position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${engCount},minmax(0,1fr))`, gap: 'clamp(8px,1.2vw,18px)', minWidth: 0 }}>
              {D.engagements.map((e, i) => {
                const on = i === step;
                const r = hover({ ...btnReset, background: 'transparent', padding: 0, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 9, minWidth: 0, color: on ? colors.white : colors.status.internal, transition: 'color .3s', outline: 'none' }, { fg: colors.white });
                return (
                  <button key={e.id} type="button" onClick={() => this.goStep(i)} aria-pressed={on} {...r}>
                    <div style={{ height: 2, width: '100%', background: 'rgba(255,255,255,.14)', borderRadius: 2, overflow: 'hidden' }}><div style={{ height: '100%', width: on ? '100%' : '0%', background: colors.mist, transition: 'width .3s' }} /></div>
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                      <span style={{ fontSize: 'clamp(12px,1.1vw,15px)', fontWeight: 500, lineHeight: 1.3, textWrap: 'balance' }}>{e.title || e.label}</span>
                      <span style={{ ...label(9, '.18em', 'currentColor'), opacity: 0.7 }}>{e.services.length} services</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={() => this.goStack(!stackOn)} aria-pressed={stackOn} {...toggle}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 15, fontWeight: 500 }}>{hdr.label}</span><span style={{ ...label(9, '.2em', 'currentColor'), opacity: 0.7 }}>{hdr.sub}</span></span>
              <span style={{ ...dotIcon(40, 18), transform: `rotate(${hdr.rot}deg)`, transition: `transform .7s ${ROUND}` }}>↻</span>
            </button>
          </div>

          <div ref={this.rMain} style={{ position: 'relative', flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: mainCols, gap: 'clamp(20px,4vw,72px)', alignItems: 'center' }}>
            <div style={{ display: 'grid', alignItems: ovAlign, minHeight: 0, opacity: uiO, pointerEvents: uiPE, transition: 'opacity .6s' }}>
              {D.engagements.map((e, i) => {
                const on = i === step && !detId && !stackOn;
                const items = e.services.map((id) => ({ id, n: num(id), label: svc(id).label })).sort((a, z) => a.n.localeCompare(z.n));
                return (
                  <div key={e.id} style={{ gridArea: '1/1', display: twoCol || on ? 'flex' : 'none', flexDirection: 'column', gap: 'clamp(12px,2svh,22px)', ...fade(on, 'Y', i < step ? -24 : 24) }}>
                    <span style={kicker}>{n2(i + 1)} / {n2(engCount)} · {e.services.length} of {total} services</span>
                    <span style={{ ...display, fontSize: ovFs, lineHeight: 0.98, letterSpacing: '-.04em', color: colors.white, textWrap: 'balance' }}>{e.title || e.label}</span>
                    <p style={{ margin: 0, fontSize: fwFs, lineHeight: 1.55, color: colors.fg.rail, maxWidth: '46ch' }}>{e.forWhom}</p>
                    <div style={{ display: 'grid', gridTemplateColumns: listCols, gap: '4px 20px', maxWidth: 620 }}>
                      {items.map((it) => (
                        <button key={it.id} type="button" onClick={() => this.setState({ det: it.id })} {...rowBtn({})}>
                          <span style={{ ...label(9.5, '.14em', K.glow), textTransform: 'none', minWidth: 18, flexShrink: 0 }}>{it.n}</span>
                          <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: liWs }}>{it.label}</span>
                        </button>
                      ))}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 18px' }}>
                      {e.line && <span style={{ fontSize: 13.5, lineHeight: 1.55, color: colors.mist, maxWidth: '52ch' }}>{e.line}</span>}
                      {e.cta && D.cta.label && <SiteLink href={D.cta.href} {...cta}>{D.cta.label}</SiteLink>}
                    </div>
                  </div>
                );
              })}
              <div aria-live="polite" style={{ gridArea: '1/1', display: twoCol || stVis ? 'flex' : 'none', flexDirection: 'column', gap: 'clamp(12px,2svh,22px)', ...fade(stVis, 'X', 30) }}>
                <span style={big}>{D.stackTitle}</span>
                <p style={{ margin: 0, fontSize: 'clamp(14px,1.2vw,17px)', lineHeight: 1.6, color: colors.fg.rail, maxWidth: '44ch' }}>{D.stackBody}</p>
                <div style={{ display: 'grid', gridTemplateColumns: listCols, gap: '4px 20px', maxWidth: 620 }}>
                  {D.stack.map((t, i) => (
                    <div key={t} style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '7px 0', borderBottom: '1px solid rgba(255,255,255,.1)', fontSize: 13.5, color: colors.white }}>
                      <span style={{ ...label(9.5, '.14em', colors.mist), textTransform: 'none', minWidth: 18 }}>S{i + 1}</span>{t}
                    </div>
                  ))}
                </div>
                <button type="button" onClick={() => this.goStack(false)} {...backBtn()}><span style={dotIcon(22, 12)}>↺</span>Back to services</button>
              </div>
              <div role="dialog" aria-label={ds.label} style={{ gridArea: '1/1', display: twoCol || detId ? 'flex' : 'none', flexDirection: 'column', gap: 'clamp(12px,2svh,22px)', ...fade(!!detId, 'X', 30, '.5s', '.6s') }}>
                <button type="button" onClick={() => this.setState({ det: null })} {...backBtn()}><span style={dotIcon(22, 13)}>←</span>Back to {eng.label}</button>
                <span style={kicker}>Service {num(ds.id)}</span>
                <span style={big}>{ds.label}</span>
                <p style={{ margin: 0, fontSize: 'clamp(15px,1.3vw,19px)', lineHeight: 1.6, color: colors.frost, maxWidth: '40ch' }}>{ds.summary}</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 14, borderTop: '1px solid rgba(255,255,255,.12)', maxWidth: 560 }}>
                  <span style={smallKicker()}>What you get</span>
                  {ds.gets.map((g) => (
                    <div key={g} style={{ display: 'flex', gap: 12, alignItems: 'baseline', padding: `${liPad} 0`, borderBottom: '1px solid rgba(255,255,255,.08)', fontSize: liFs, lineHeight: 1.45, color: colors.white }}>
                      <span style={{ width: 6, height: 6, borderRadius: '50%', background: colors.mist, flexShrink: 0, transform: 'translateY(-2px)' }} />{g}
                    </div>
                  ))}
                </div>
                {ds.why && (
                  <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', maxWidth: 560, padding: '12px 16px', borderRadius: 14, background: 'rgba(68,121,154,.22)' }}>
                    <span style={{ ...label(9.5, '.22em', colors.mist), whiteSpace: 'nowrap', paddingTop: 2 }}>Why it matters</span>
                    <span style={{ fontSize: 13.5, lineHeight: 1.55, color: colors.white }}>{ds.why}</span>
                  </div>
                )}
              </div>
            </div>

            <div ref={this.rCube} style={{ position: 'relative', zIndex: cos ? 6 : 'auto', transform: `translate(${cTx}px,${cTy}px)`, transition: `transform 1.3s ${ROUND}`, order: twoCol ? 0 : -1, height: cubeH, display: 'flex', alignItems: 'center', justifyContent: 'center', perspective: 2200 }}>
              <button type="button" onClick={() => this.enterCos(null)} {...explore}>
                <span style={{ ...dotIcon(28, 13), background: `radial-gradient(circle at 35% 35%,${colors.mist},${colors.primary.DEFAULT} 70%)` }}>✦</span>Explore the system
              </button>
              {!twoCol && (
                <button type="button" onClick={() => this.goStack(!stackOn)} aria-pressed={stackOn} {...hover(
                  { ...btnReset, display: cos ? 'none' : 'flex', position: 'absolute', right: 0, bottom: 0, zIndex: 2, alignItems: 'center', gap: 8, padding: '6px 14px 6px 6px', borderRadius: 999, background: hdr.bg, color: hdr.fg, boxShadow: '0 8px 24px rgba(0,0,0,.3), inset 0 0 0 1px rgba(169,196,214,.35)', fontSize: 13, fontWeight: 500, opacity: hdr.o, visibility: hdr.vis, transition: 'opacity .4s, background .3s, color .3s, visibility .4s' },
                  { outline: `2px solid ${colors.mist}` },
                )}>
                  <span style={{ ...dotIcon(28, 14), transform: `rotate(${hdr.rot}deg)`, transition: `transform .7s ${ROUND}` }}>↻</span>{hdr.label}
                </button>
              )}
              <div style={{ position: 'absolute', left: '50%', top: '50%', width: glow, height: glow, margin: `${-glow / 2}px 0 0 ${-glow / 2}px`, borderRadius: '50%', background: 'radial-gradient(closest-side,rgba(68,121,154,.34),rgba(68,121,154,0))', pointerEvents: 'none', opacity: cos ? 0 : 1, transition: 'opacity .8s' }} />
              <div style={{ position: 'relative', width: S, height: S, transformStyle: 'preserve-3d' }}>
                <div style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `translate3d(0,0,${cbTz}px) scale3d(${cbSc},${cbSc},${cbSc}) rotateX(${cbRx}deg) rotateY(${cbRy}deg)`, transition: cbTr }}>
                  {edges.map((e) => (
                    <div key={e.key} style={{ position: 'absolute', left: '50%', top: '50%', width: e.w, height: e.h, marginTop: e.mt, transformOrigin: '0 50%', transform: e.tf, background: e.bg, boxShadow: e.sh, opacity: e.o, transition: `opacity .9s ${e.d}, background .5s, box-shadow .5s`, pointerEvents: 'none', borderRadius: 2 }} />
                  ))}
                  {cubies.map((q) => (
                    <div key={q.key} onClick={q.go} title={q.title || undefined} style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, transformStyle: 'preserve-3d', transform: q.tf, transition: q.tr, cursor: q.cur }}>
                      <div style={{ position: 'absolute', left: 0, top: 0, transform: q.lt, opacity: q.lo, transition: `opacity .6s ${q.d}`, pointerEvents: 'none' }}>
                        <span style={{ position: 'absolute', left: 0, top: 0, transform: 'translate(-50%,0)', whiteSpace: 'nowrap', fontFamily: body, fontSize: q.lfs, fontWeight: 500, color: q.lc, textShadow: '0 2px 12px rgba(0,0,0,.6)' }}>{q.label}</span>
                      </div>
                      {q.faces.map((fc, fi) => (
                        <div key={fi} style={{
                          position: 'absolute', left: h, top: h, width: c, height: c, boxSizing: 'border-box', borderRadius: Math.round(c * 0.12), background: fc.bg, border: `1px solid ${fc.bd}`, boxShadow: fc.sh,
                          transform: fc.tf, backfaceVisibility: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', ...label(q.fs, '.06em', fc.tc), textTransform: 'none',
                          transition: `background .7s ${q.d}, border-color .7s ${q.d}, box-shadow .7s ${q.d}, color .5s`,
                        }}>{fc.t}</div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div style={{ position: 'absolute', inset: 0, zIndex: 8, pointerEvents: 'none', opacity: cos ? 1 : 0, visibility: cos ? 'visible' : 'hidden', transition: 'opacity .8s, visibility .8s' }}>
            <div style={{ position: 'absolute', left: PAD, right: PAD, top: 'clamp(20px,4svh,40px)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={label(11, '.28em', colors.mist)}>The Nine Acre system</span>
                <span style={{ display: narrow ? 'none' : 'block', fontSize: 13, color: K.hint }}>{csel ? 'Follow a connection to travel there.' : 'Drag to orbit · Select a cube'}</span>
              </div>
              <button type="button" onClick={() => this.exitCos()} {...backBtn({ pointerEvents: 'auto', padding: '8px 16px 8px 8px', boxShadow: 'inset 0 0 0 1px rgba(169,196,214,.3)', fontWeight: 500 })}>
                <span style={dotIcon(26, 12)}>✕</span>{narrow ? 'Back' : 'Back to engagements'}
              </button>
            </div>
            <div aria-live="polite" style={{
              position: 'absolute', left: narrow ? 12 : PAD, bottom: narrow ? 12 : 'clamp(20px,4svh,40px)', width: narrow ? 'calc(100% - 24px)' : 'min(400px,calc(100% - 40px))', maxHeight: narrow ? '46%' : 'min(54%,520px)',
              overflow: 'auto', pointerEvents: 'auto', boxSizing: 'border-box', borderRadius: narrow ? 18 : 20, background: 'rgba(18,27,34,.66)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)',
              boxShadow: 'inset 0 0 0 1px rgba(169,196,214,.2), 0 30px 80px rgba(0,0,0,.4)', padding: narrow ? '16px 18px' : '20px 22px', display: 'flex', flexDirection: 'column', gap: narrow ? 9 : 12,
            }}>
              <span style={label(10, '.24em', colors.mist)}>{cd.kicker}</span>
              <span style={{ ...display, fontSize: 'clamp(26px,2.4vw,36px)', lineHeight: 1.02, letterSpacing: '-.03em', color: colors.white, textWrap: 'balance' }}>{cd.title}</span>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: colors.fg.rail }}>{cd.body}</p>
              {showGets && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {cd.gets.map((g) => (
                    <div key={g} style={{ display: 'flex', gap: 10, alignItems: 'baseline', padding: '5px 0', borderBottom: '1px solid rgba(255,255,255,.08)', fontSize: 13, lineHeight: 1.45, color: colors.white }}>
                      <span style={{ width: 5, height: 5, borderRadius: '50%', background: colors.mist, flexShrink: 0, transform: 'translateY(-2px)' }} />{g}
                    </div>
                  ))}
                </div>
              )}
              {cd.links.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <span style={label(9.5, '.22em', colors.mist)}>Connects to</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {cd.links.map((l) => (
                      <button key={l.id} type="button" onClick={() => this.cSel(l.id)} {...hover(
                        { ...btnReset, display: 'flex', alignItems: 'center', gap: 7, padding: '6px 12px 6px 8px', borderRadius: 999, background: 'rgba(68,121,154,.32)', boxShadow: 'inset 0 0 0 1px rgba(169,196,214,.3)', color: colors.white, fontSize: 12.5 },
                        { bg: colors.primary.DEFAULT, outline: `2px solid ${colors.mist}` },
                      )}>
                        <span style={{ ...label(9, '.12em', colors.mist), textTransform: 'none' }}>{l.n}</span>{l.label} →
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {cd.engs.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                  <span style={{ ...label(9.5, '.22em', colors.status.internal), marginRight: 4 }}>Part of</span>
                  {cd.engs.map((en) => <span key={en} style={{ padding: '4px 10px', borderRadius: 999, border: '1px solid rgba(169,196,214,.3)', fontSize: 11.5, color: colors.frost }}>{en}</span>)}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }
}


