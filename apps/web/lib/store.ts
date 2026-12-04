'use client';
// ILLUSTRATIVE store: the whole content database lives in this browser's localStorage,
// seeded from @nineacre/db. Studio and portal read and write the same copy, so a publish
// in /studio shows up in /portal straight away (also across tabs). The demo "session" is
// just the id of the person picked on /login.
//
// Replace with Supabase: keep the same calls (useDB, act, useSession) but back them with
// server queries + RLS and real auth. Nothing in the UI reads the db except through here.
import { useSyncExternalStore } from 'react';
import { seed, userById, type DB, type User } from '@nineacre/db';

// Bump with DB.version when the seed's shape or content changes, so browsers re-seed.
const DB_KEY = 'na-demo-db-v2';
const SESSION_KEY = 'na-demo-session';

interface State { db: DB; sessionId: string | null; toast: { text: string; at: number } | null }

const server: State = { db: seed(), sessionId: null, toast: null };
let state: State | null = null;
const listeners = new Set<() => void>();

function load(): State {
  if (state) return state;
  let db: DB | null = null;
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) db = JSON.parse(raw) as DB;
  } catch {}
  state = { db: db && db.version === 2 ? db : seed(), sessionId: localStorage.getItem(SESSION_KEY), toast: null };
  window.addEventListener('storage', (e) => {
    if (e.key === DB_KEY || e.key === SESSION_KEY) {
      state = null;
      load();
      emit();
    }
  });
  return state;
}

function emit() { listeners.forEach((l) => l()); }
function set(next: Partial<State>) {
  state = { ...load(), ...next };
  try {
    if (next.db) localStorage.setItem(DB_KEY, JSON.stringify(state.db));
    if ('sessionId' in next) {
      if (state.sessionId) localStorage.setItem(SESSION_KEY, state.sessionId);
      else localStorage.removeItem(SESSION_KEY);
    }
  } catch {}
  emit();
}

const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
const useStore = () => useSyncExternalStore(subscribe, load, () => server);

export const useDB = () => useStore().db;
export const useSession = (): User | undefined => {
  const s = useStore();
  return s.sessionId ? userById(s.db, s.sessionId) : undefined;
};
/** False during server render / hydration, so guarded pages don't flash. */
export const useHydrated = () => useSyncExternalStore(subscribe, () => true, () => false);
export const useToast = () => useStore().toast;

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function say(text: string) {
  clearTimeout(toastTimer);
  set({ toast: { text, at: Date.now() } });
  toastTimer = setTimeout(() => set({ toast: null }), 2400);
}

/** Apply a mutation from @nineacre/db. Access errors surface as a toast. */
export function act(fn: (db: DB) => DB, ok?: string) {
  try {
    set({ db: fn(load().db) });
    if (ok) say(ok);
    return true;
  } catch (e) {
    say(e instanceof Error ? e.message : 'Something went wrong');
    return false;
  }
}

export const now = () => new Date().toISOString();
export const signIn = (userId: string) => set({ sessionId: userId });
export const signOut = () => set({ sessionId: null });
export function resetDemo() {
  set({ db: seed() });
  say('Demo data reset');
}
