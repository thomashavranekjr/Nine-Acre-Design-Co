'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** The v7 prototype used hash routes (#/work/htaz, #/approach). Old links land on the home
 *  page; send them to the real path or anchor. */
const ANCHORS: Record<string, string> = { approach: 'approach', services: 'services', capabilities: 'services', contact: 'contact' };

export function HashRoutes() {
  const router = useRouter();
  useEffect(() => {
    const go = () => {
      if (!location.hash.startsWith('#/')) return;
      const h = location.hash.slice(2);
      const [a = '', b] = h.split('/');
      if (ANCHORS[a] && !b) { history.replaceState(null, '', '/#' + ANCHORS[a]); document.getElementById(ANCHORS[a])?.scrollIntoView(); return; }
      router.replace(a === 'work' || a === 'brand' || a === 'login' ? '/' + h : '/');
    };
    go();
    window.addEventListener('hashchange', go);
    return () => window.removeEventListener('hashchange', go);
  }, [router]);
  return null;
}
