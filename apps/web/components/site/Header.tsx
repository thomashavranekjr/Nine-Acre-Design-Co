'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { colors, site } from '@nineacre/ui/tokens';
import type { SiteSettings } from '@nineacre/site';
import { EASE, PAD, hover } from './kit';

/** The fixed header: hides while scrolling down past 240px, returns on the way up. */
export function Header({ settings }: { settings: SiteSettings }) {
  const [y, setY] = useState(0);
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);
  useEffect(() => {
    const on = () => {
      const sy = window.scrollY;
      const d = sy - last.current;
      if (Math.abs(d) > 6) { setHidden(d > 0 && sy > 240); last.current = sy; }
      setY(sy);
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  const login = hover(
    { fontSize: 14, fontWeight: 500, padding: '12px 22px', borderRadius: 999, background: colors.primary.DEFAULT, color: colors.white, whiteSpace: 'nowrap', transition: 'background .25s' },
    { bg: colors.primary.hover, fg: colors.white, outline: `2px solid ${colors.ink}` },
  );
  return (
    <header
      data-print-hide
      style={{
        position: 'fixed', left: 0, right: 0, top: 0, zIndex: 60, background: 'rgba(255,255,255,.94)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)',
        transform: `translateY(${hidden ? -100 : 0}%)`, transition: `transform .45s ${EASE}`, borderBottom: `1px solid ${y > 10 ? site.rule : 'rgba(227,231,235,0)'}`,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24, padding: `18px ${PAD}` }}>
        <Link href="/" style={{ display: 'block', flexShrink: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-nineacre-blue.svg" alt={settings.name} style={{ height: 40, width: 'auto', display: 'block' }} />
        </Link>
        {settings.login.href && <Link href={settings.login.href} {...login}>{settings.login.label}</Link>}
      </div>
    </header>
  );
}
