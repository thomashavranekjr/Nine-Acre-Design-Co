'use client';
// Page files (the File viewer block). With Supabase they live in the private `page-files` bucket,
// where row-level security decides who may open them (migration 20261209…: the team always, a
// client once the page's published version shows the file). The demo keeps them in this
// browser's IndexedDB instead, since localStorage can't hold a few megabytes.
import type { PropsOf } from '@nineacre/blocks';
import { supabaseConfigured } from './supabase/config';
import { supabaseBrowser } from './supabase/browser';

export type PageFile = NonNullable<PropsOf<'viewer'>['file']>;

const BUCKET = 'page-files';
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const FILE_ACCEPT = '.pdf,.html,.htm,.png,application/pdf,text/html,image/png';

/** What the File viewer shows a file as, or null when it can't show it. */
export function typeOf(f: Pick<File, 'type' | 'name'>): PageFile['type'] | null {
  if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) return 'application/pdf';
  if (f.type === 'text/html' || /\.html?$/i.test(f.name)) return 'text/html';
  if (f.type === 'image/png' || /\.png$/i.test(f.name)) return 'image/png';
  return null;
}

/** Keeps the name readable but safe as a storage key. */
const safeName = (name: string) => name.normalize('NFKD').replace(/[^\w.\- ()&]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'file';

/** Uploads a file for a page. Throws a message fit for a toast. */
export async function uploadPageFile(projectId: string, pageId: string, f: File): Promise<PageFile> {
  const type = typeOf(f);
  if (!type) throw new Error('Choose a PDF, an HTML file or a PNG image');
  if (f.size > MAX_FILE_BYTES) throw new Error('Files can be up to 50 MB');
  const path = `${projectId}/${pageId}/${crypto.randomUUID().slice(0, 8)}/${safeName(f.name)}`;
  if (supabaseConfigured) {
    const { error } = await supabaseBrowser().storage.from(BUCKET).upload(path, f, { contentType: type, upsert: false });
    if (error) throw new Error(`Couldn’t upload ${f.name}: ${error.message}`);
  } else {
    await idb('readwrite', (s) => s.put(new Blob([f], { type }), path));
  }
  return { path, name: f.name, type, size: f.size };
}

/** The file's bytes, if this person may open it. */
export async function loadPageFile(file: PageFile): Promise<Blob> {
  if (supabaseConfigured) {
    const { data, error } = await supabaseBrowser().storage.from(BUCKET).download(file.path);
    if (error || !data) throw new Error('This file isn’t available');
    return data.type === file.type ? data : new Blob([data], { type: file.type });
  }
  const blob = await idb<Blob | undefined>('readonly', (s) => s.get(file.path));
  if (!blob) throw new Error('This file isn’t in this browser’s demo storage');
  return blob;
}

/** Removes an upload that never made it into a draft (a failed save). Best effort. */
export async function discardPageFile(path: string) {
  try {
    if (supabaseConfigured) await supabaseBrowser().storage.from(BUCKET).remove([path]);
    else await idb('readwrite', (s) => s.delete(path));
  } catch { /* left for cleanup */ }
}

export const fileSize = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
export const fileKind = (f: PageFile) => (f.type === 'application/pdf' ? 'PDF' : f.type === 'image/png' ? 'PNG image' : 'Web page');

function idb<T = unknown>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('na-demo-files', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('files');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('files', mode);
      const req = op(tx.objectStore('files'));
      tx.oncomplete = () => { open.result.close(); resolve(req.result as T); };
      tx.onerror = () => { open.result.close(); reject(tx.error); };
    };
  });
}
