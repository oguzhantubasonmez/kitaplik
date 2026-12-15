import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { User, Room, Furniture, Bookshelf, Shelf, Book, BookNote, Bookmark, BookContentPage, ReadingEvent } from '../types';

/**
 * Yerel kalıcılık: IndexedDB (idb). Spec'teki ASP.NET Core + PostgreSQL yerine, barındırılan backend
 * gerektirmeden PWA/APK içinde çalışan aynı veri modeli (User, Room, Furniture, Bookshelf, Shelf,
 * Book, BookNote, Bookmark, BookContentPage) tablo (object store) olarak tutulur.
 */
interface KitaplikDB extends DBSchema {
  users: { key: string; value: User };
  rooms: { key: string; value: Room };
  furniture: { key: string; value: Furniture; indexes: { byRoom: string } };
  bookshelves: { key: string; value: Bookshelf; indexes: { byRoom: string } };
  shelves: { key: string; value: Shelf; indexes: { byShelf: string } };
  books: { key: string; value: Book };
  notes: { key: string; value: BookNote; indexes: { byBook: string } };
  bookmarks: { key: string; value: Bookmark; indexes: { byBook: string } };
  pages: { key: string; value: BookContentPage; indexes: { byBook: string } };
  events: { key: string; value: ReadingEvent };
  settings: { key: string; value: { key: string; value: unknown } };
}
export type StoreName = 'users' | 'rooms' | 'furniture' | 'bookshelves' | 'shelves' | 'books' | 'notes' | 'bookmarks' | 'pages' | 'events' | 'settings';
let dbp: Promise<IDBPDatabase<KitaplikDB>> | null = null;
export function db() {
  if (!dbp) {
    dbp = openDB<KitaplikDB>('kitaplik-evim', 1, {
      upgrade(d) {
        d.createObjectStore('users', { keyPath: 'id' });
        d.createObjectStore('rooms', { keyPath: 'id' });
        d.createObjectStore('furniture', { keyPath: 'id' }).createIndex('byRoom', 'roomId');
        d.createObjectStore('bookshelves', { keyPath: 'id' }).createIndex('byRoom', 'roomId');
        d.createObjectStore('shelves', { keyPath: 'id' }).createIndex('byShelf', 'bookshelfId');
        d.createObjectStore('books', { keyPath: 'id' });
        d.createObjectStore('notes', { keyPath: 'id' }).createIndex('byBook', 'bookId');
        d.createObjectStore('bookmarks', { keyPath: 'id' }).createIndex('byBook', 'bookId');
        d.createObjectStore('pages', { keyPath: 'id' }).createIndex('byBook', 'bookId');
        d.createObjectStore('events', { keyPath: 'id' });
        d.createObjectStore('settings', { keyPath: 'key' });
      }
    });
  }
  return dbp;
}
export async function dbAll<T extends StoreName>(s: T): Promise<KitaplikDB[T]['value'][]> { return (await db()).getAll(s) as never; }
export async function dbPut<T extends StoreName>(s: T, v: KitaplikDB[T]['value']) { await (await db()).put(s, v as never); }
export async function dbPutMany<T extends StoreName>(s: T, vs: KitaplikDB[T]['value'][]) {
  const d = await db(); const tx = d.transaction(s, 'readwrite'); for (const v of vs) tx.store.put(v as never); await tx.done;
}
export async function dbDel(s: StoreName, key: string) { await (await db()).delete(s, key); }
export async function dbDelMany(s: StoreName, keys: string[]) {
  const d = await db(); const tx = d.transaction(s, 'readwrite'); for (const k of keys) tx.store.delete(k); await tx.done;
}
export async function dbPagesOf(bookId: string): Promise<BookContentPage[]> {
  const d = await db(); const rows = await d.getAllFromIndex('pages', 'byBook', bookId); return rows.sort((a, b) => a.pageNumber - b.pageNumber);
}
export async function dbReplacePages(bookId: string, pages: BookContentPage[]) {
  const d = await db(); const tx = d.transaction('pages', 'readwrite');
  const old = await tx.store.index('byBook').getAllKeys(bookId); for (const k of old) tx.store.delete(k);
  for (const p of pages) tx.store.put(p); await tx.done;
}
export async function dbGetSetting<T>(key: string, fallback: T): Promise<T> {
  const r = await (await db()).get('settings', key); return r ? (r.value as T) : fallback;
}
export async function dbSetSetting(key: string, value: unknown) { await (await db()).put('settings', { key, value }); }
export async function dbExportAll() {
  const d = await db(); const out: Record<string, unknown[]> = {};
  for (const s of ['users', 'rooms', 'furniture', 'bookshelves', 'shelves', 'books', 'notes', 'bookmarks', 'pages', 'events', 'settings'] as const) out[s] = await d.getAll(s);
  return out;
}
export async function dbImportAll(data: Record<string, unknown[]>) {
  const d = await db();
  for (const s of ['users', 'rooms', 'furniture', 'bookshelves', 'shelves', 'books', 'notes', 'bookmarks', 'pages', 'events', 'settings'] as const) {
    const tx = d.transaction(s, 'readwrite'); await tx.store.clear(); for (const v of data[s] ?? []) tx.store.put(v as never); await tx.done;
  }
}
export async function dbWipe() {
  const d = await db();
  for (const s of ['users', 'rooms', 'furniture', 'bookshelves', 'shelves', 'books', 'notes', 'bookmarks', 'pages', 'events', 'settings'] as const) await d.clear(s);
}
