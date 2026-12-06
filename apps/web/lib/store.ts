'use client';
// The app's one data store. Two modes, same calls (useDB, useSession, act):
//
// • Supabase (when apps/web/.env.local has the project keys): the session is the real
//   signed-in person, and the DB is rebuilt by loadDB from whatever row-level security lets
//   them read. Writes go through act() with a Remote op (lib/ops.ts): the change shows at
//   once, is saved to Supabase, then the DB is reloaded from the server. If the server
//   refuses, the change is undone and the reason shown as a toast.
// • Demo (no keys): ILLUSTRATIVE. The whole database lives in this browser's localStorage,
//   seeded from @nineacre/db, and the "session" is the person picked on /login.
//
// Nothing in the UI reads the db except through here.
import { useSyncExternalStore } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadDB, seed, userById, type DB, type User } from '@nineacre/db';
import { supabaseBrowser } from './supabase/browser';
import { supabaseConfigured } from './supabase/config';

/**
 * How a change is saved to Supabase. `next` is the DB after the local change. It may return a
 * message to show instead of the usual one (e.g. saved, but the email couldn't be sent).
 */
export type Remote = (sb: SupabaseClient, next: DB, prev: DB) => Promise<void | string>;

// Bump with DB.version when the seed's shape or content changes, so browsers re-seed.
const DB_KEY = 'na-demo-db-v6';
const SESSION_KEY = 'na-demo-session';

interface State {
  db: DB; sessionId: string | null; ready: boolean; toast: { text: string; at: number } | null;
  /** Supabase mode: the signed-in address, and why loading their data failed (if it did). */
  authEmail?: string | null; loadError?: string | null;
}

const EMPTY: DB = { version: 6, users: [], orgs: [], projects: [], pages: [], reviews: [], comments: [], releases: [], activity: [], time: [], elements: [], studioInvites: [] };
const server: State = { db: supabaseConfigured ? EMPTY : seed(), sessionId: null, ready: false, toast: null };
let state: State | null = null;
const listeners = new Set<() => void>();

function load(): State {
  if (state) return state;
  if (supabaseConfigured) {
    state = { db: EMPTY, sessionId: null, ready: false, toast: null };
    void refresh();
    supabaseBrowser().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') void refresh();
    });
    return state;
  }
  let db: DB | null = null;
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) db = JSON.parse(raw) as DB;
  } catch {}
  state = { db: db && db.version === 6 ? db : seed(), sessionId: localStorage.getItem(SESSION_KEY), ready: true, toast: null };
  window.addEventListener('storage', (e) => {
    if (e.key === DB_KEY || e.key === SESSION_KEY) {
      state = null;
      load();
      emit();
    }
  });
  return state;
}

/** Supabase mode: reload the session and everything it may read. */
let loading: Promise<void> | null = null;
export function refresh(): Promise<void> {
  if (!supabaseConfigured) return Promise.resolve();
  return (loading ??= (async () => {
    const sb = supabaseBrowser();
    try {
      const { data } = await sb.auth.getSession();
      const uid = data.session?.user.id ?? null;
      set({ authEmail: data.session?.user.email ?? null });
      const db = uid ? await loadDB(readAll(sb)) : EMPTY;
      set({ db, sessionId: uid, ready: true, loadError: null });
    } catch (e) {
      set({ ready: true, loadError: e instanceof Error ? e.message : String(e) });
      say(e instanceof Error ? e.message : 'Couldn’t load your projects');
    } finally {
      loading = null;
    }
  })());
}

/** Every row of a table the session may read (PostgREST returns at most 1000 per request). */
const readAll = (sb: SupabaseClient) => async (table: string) => {
  const out: Record<string, unknown>[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from(table).select('*').range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...data);
    if (data.length < 1000) return out;
  }
};

function emit() { listeners.forEach((l) => l()); }
function set(next: Partial<State>) {
  state = { ...load(), ...next };
  if (!supabaseConfigured) {
    try {
      if (next.db) localStorage.setItem(DB_KEY, JSON.stringify(state.db));
      if ('sessionId' in next) {
        if (state.sessionId) localStorage.setItem(SESSION_KEY, state.sessionId);
        else localStorage.removeItem(SESSION_KEY);
      }
    } catch {}
  }
  emit();
}

const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
const useStore = () => useSyncExternalStore(subscribe, load, () => server);

export const useDB = () => useStore().db;
export const useSession = (): User | undefined => {
  const s = useStore();
  return s.sessionId ? userById(s.db, s.sessionId) : undefined;
};
/** False during server render, hydration and (Supabase) the first load, so guarded pages don't flash. */
export const useHydrated = () => useSyncExternalStore(subscribe, () => load().ready, () => false);
export const useToast = () => useStore().toast;
export const useAuthStatus = () => { const s = useStore(); return { email: s.authEmail ?? null, error: s.loadError ?? null }; };

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function say(text: string) {
  clearTimeout(toastTimer);
  set({ toast: { text, at: Date.now() } });
  toastTimer = setTimeout(() => set({ toast: null }), 2400);
}

/**
 * Apply a mutation from @nineacre/db. Its own access checks run first; access errors surface
 * as a toast. With Supabase, `remote` saves it and the server has the last word.
 */
export function act(fn: (db: DB) => DB, ok?: string, remote?: Remote) {
  const prev = load().db;
  let next: DB;
  try {
    next = fn(prev);
  } catch (e) {
    say(e instanceof Error ? e.message : 'Something went wrong');
    return false;
  }
  if (supabaseConfigured && next !== prev) {
    if (!remote) { say('This change can’t be saved yet'); return false; }
    set({ db: next });
    remote(supabaseBrowser(), next, prev).then(
      (msg) => { if (msg || ok) say(msg || ok!); return refresh(); },
      (e: unknown) => { set({ db: prev }); say(e instanceof Error ? e.message : 'Couldn’t save that change'); },
    );
    return true;
  }
  set({ db: next });
  if (ok) say(ok);
  return true;
}

export const now = () => new Date().toISOString();
export const signIn = (userId: string) => set({ sessionId: userId });
export function signOut() {
  if (supabaseConfigured) {
    set({ db: EMPTY, sessionId: null, authEmail: null, loadError: null });
    void supabaseBrowser().auth.signOut();
    return;
  }
  set({ sessionId: null });
}
export function resetDemo() {
  set({ db: seed() });
  say('Demo data reset');
}
