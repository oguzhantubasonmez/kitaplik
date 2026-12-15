import { create } from 'zustand';
import type { Book, BookNote, Bookmark, Bookshelf, Furniture, ReadingEvent, ReadingStatus, Room, Shelf, ThemeId, User, NoteType, ShelfModel, Ambience } from '../types';
import { dbAll, dbPut, dbPutMany, dbDel, dbDelMany, dbReplacePages, dbPagesOf, dbGetSetting, dbSetSetting, dbWipe } from '../db/db';
import { THEMES, SHELF_DEPTH } from '../data/themes';
import { hash, rng, uid, paginate } from '../lib/paginate';
import { ASSETS } from '../data/assets';

export const SHELF_SIDE = 0.03; // m
export const shelfInner = (widthM: number) => Math.floor(widthM * 100 - SHELF_SIDE * 200); // cm
const GAP_CM = 0.25;

const PALETTE = ['#a8382c', '#3f7a58', '#3c5a94', '#b88636', '#7a4a78', '#c0502c', '#5e5c54', '#8a5a30', '#2f6a68', '#a83a50', '#d0a24a', '#4e66a8', '#6f8a30', '#8c3f3f', '#4a4a52', '#d8c8a0'];
export function makeBookDims(seed: string, pages: number) {
  const r = rng(hash(seed)); const kind = r();
  let thickness: number, height: number, depth: number, coverStyle = Math.floor(r() * 6);
  if (kind < 0.17) { thickness = 1.2 + r() * 1.2 + pages * 0.0015; height = 17 + r() * 5; depth = 12 + r() * 3; coverStyle = 3 + Math.floor(r() * 3); } // ince / kâğıt kapak
  else if (kind < 0.9) { thickness = Math.min(5.8, Math.max(2, 1.8 + pages * 0.0042 * 10 + r() * 1.4)); height = 21 + r() * 8.5; depth = 14 + r() * 6; }
  else { thickness = 3.4 + r() * 2.6; height = 29 + r() * 3.5; depth = 21 + r() * 4; } // büyük boy ciltli
  const color = PALETTE[Math.floor(r() * PALETTE.length)];
  return { thickness: +thickness.toFixed(1), height: Math.round(height), depth: Math.round(depth), color, coverStyle };
}

export interface NewBookInput {
  title: string; author: string; isbn?: string; description?: string; coverImage?: string | null;
  readingStatus?: ReadingStatus; text?: string; fileName?: string | null; pageHint?: number;
}
export type Target = { roomId: string; bookshelfId: string; shelfId: string; index?: number };

interface LibState {
  ready: boolean;
  user: User;
  rooms: Room[]; furniture: Furniture[]; bookshelves: Bookshelf[]; shelves: Shelf[]; books: Book[];
  notes: BookNote[]; bookmarks: Bookmark[]; events: ReadingEvent[];
  heldBookId: string | null; currentRoomId: string | null;
  init: () => Promise<void>;
  initOnce: () => Promise<void>;
  // odalar
  createRoom: (theme: ThemeId, name: string, withTemplate?: boolean) => Room;
  updateRoom: (id: string, patch: Partial<Pick<Room, 'name'>>) => void;
  setAmbience: (roomId: string, patch: Partial<Ambience>) => void;
  deleteRoom: (id: string) => void;
  setCurrentRoom: (id: string) => void;
  // mobilya
  addFurniture: (roomId: string, model: string, x: number, z: number, rot?: number) => void;
  updateFurniture: (id: string, patch: Partial<Furniture>) => void;
  removeFurniture: (id: string) => void;
  // kitaplık
  addBookshelf: (roomId: string, p: { name: string; model: ShelfModel; x: number; z: number; rot: number; width: number; shelfCount: number }) => Bookshelf;
  updateBookshelf: (id: string, patch: Partial<Bookshelf>) => string | null;
  removeBookshelf: (id: string) => void;
  // kitaplar
  addBook: (input: NewBookInput, target?: Target | 'auto' | null, preferRoomId?: string | null) => Promise<Book>;
  updateBook: (id: string, patch: Partial<Book>) => void;
  setBookContent: (id: string, text: string, fileName?: string | null) => Promise<number>;
  deleteBook: (id: string) => void;
  moveBook: (bookId: string, t: Target) => string | null;
  unplaceBook: (bookId: string) => void;
  autoPlace: (bookId: string, preferRoomId?: string | null) => boolean;
  holdBook: (bookId: string | null) => void;
  // okuma / notlar
  setLastPage: (bookId: string, page: number) => void;
  setStatus: (bookId: string, s: ReadingStatus) => void;
  addNote: (bookId: string, pageNumber: number | null, noteType: NoteType, content: string) => BookNote;
  updateNote: (id: string, content: string, noteType?: NoteType) => void;
  deleteNote: (id: string) => void;
  addBookmark: (bookId: string, page: number, name: string) => void;
  deleteBookmark: (id: string) => void;
  logRead: (bookId: string, page: number) => void;
  resetAll: () => Promise<void>;
}

const bookText = (title: string) => title;

let initPromise: Promise<void> | null = null;
export const useLib = create<LibState>((set, get) => ({
  ready: false,
  user: { id: 'u1', name: 'Okur', email: 'okur@kitaplik.local' },
  rooms: [], furniture: [], bookshelves: [], shelves: [], books: [], notes: [], bookmarks: [], events: [],
  heldBookId: null, currentRoomId: null,

  init() { return (initPromise ??= get().initOnce()); },

  async initOnce() {
    const [users, rooms, furniture, bookshelves, shelves, books, notes, bookmarks, events] = await Promise.all([
      dbAll('users'), dbAll('rooms'), dbAll('furniture'), dbAll('bookshelves'), dbAll('shelves'), dbAll('books'), dbAll('notes'), dbAll('bookmarks'), dbAll('events')
    ]);
    const held = await dbGetSetting<string | null>('heldBookId', null);
    const cur = await dbGetSetting<string | null>('currentRoomId', null);
    if (users[0]) set({ user: users[0] }); else await dbPut('users', get().user);
    set({ rooms, furniture, bookshelves, shelves, books, notes, bookmarks, events, heldBookId: held, currentRoomId: cur });
    if (rooms.length === 0) await seedAll();
    const st = get();
    if (!st.currentRoomId || !st.rooms.find((r) => r.id === st.currentRoomId)) set({ currentRoomId: st.rooms[0]?.id ?? null });
    set({ ready: true });
  },

  createRoom(theme, name, withTemplate = true) {
    const T = THEMES[theme];
    const room: Room = { id: uid(), userId: get().user.id, name, theme, createdAt: Date.now(), sceneConfiguration: { width: T.width, depth: T.depth, height: T.height, ambience: { ...T.ambience } } };
    const tpl = T.template(T.width, T.depth);
    const furn: Furniture[] = withTemplate ? tpl.furniture.map((f) => ({
      id: uid(), roomId: room.id, type: f.type ?? (ASSETS[f.model]?.category ?? 'dekor'), model: f.model,
      positionX: f.x, positionY: f.y ?? 0, positionZ: f.z, rotation: f.rot ?? 0, scale: f.scale ?? 1, configuration: f.cfg ?? {}
    })) : [];
    const shelvesTpl = withTemplate ? tpl.shelves : [];
    const bs: Bookshelf[] = shelvesTpl.map((s) => ({ id: uid(), roomId: room.id, name: s.name, model: s.model, positionX: s.x, positionZ: s.z, rotation: s.rot, width: s.width, shelfCount: s.shelfCount, configuration: {} }));
    const sh: Shelf[] = bs.flatMap((b) => Array.from({ length: b.shelfCount }, (_, i) => ({ id: uid(), bookshelfId: b.id, index: i, capacity: shelfInner(b.width) })));
    set((s) => ({ rooms: [...s.rooms, room], furniture: [...s.furniture, ...furn], bookshelves: [...s.bookshelves, ...bs], shelves: [...s.shelves, ...sh] }));
    void dbPut('rooms', room); void dbPutMany('furniture', furn); void dbPutMany('bookshelves', bs); void dbPutMany('shelves', sh);
    return room;
  },
  updateRoom(id, patch) {
    set((s) => ({ rooms: s.rooms.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
    const r = get().rooms.find((x) => x.id === id); if (r) void dbPut('rooms', r);
  },
  setAmbience(roomId, patch) {
    set((s) => ({ rooms: s.rooms.map((r) => (r.id === roomId ? { ...r, sceneConfiguration: { ...r.sceneConfiguration, ambience: { ...r.sceneConfiguration.ambience, ...patch } } } : r)) }));
    const r = get().rooms.find((x) => x.id === roomId); if (r) void dbPut('rooms', r);
  },
  deleteRoom(id) {
    const s = get(); if (s.rooms.length <= 1) return;
    const shelfIds = s.bookshelves.filter((b) => b.roomId === id).map((b) => b.id);
    const shIds = s.shelves.filter((x) => shelfIds.includes(x.bookshelfId)).map((x) => x.id);
    const books = s.books.map((b) => (b.currentRoomId === id ? { ...b, currentRoomId: null, currentBookshelfId: null, currentShelfId: null, currentPosition: 0 } : b));
    const changed = books.filter((b, i) => b !== s.books[i]);
    const rooms = s.rooms.filter((r) => r.id !== id);
    set({ rooms, furniture: s.furniture.filter((f) => f.roomId !== id), bookshelves: s.bookshelves.filter((b) => b.roomId !== id), shelves: s.shelves.filter((x) => !shIds.includes(x.id)), books, currentRoomId: s.currentRoomId === id ? rooms[0].id : s.currentRoomId });
    void dbDel('rooms', id); void dbDelMany('furniture', s.furniture.filter((f) => f.roomId === id).map((f) => f.id)); void dbDelMany('bookshelves', shelfIds); void dbDelMany('shelves', shIds); void dbPutMany('books', changed);
  },
  setCurrentRoom(id) { set({ currentRoomId: id }); void dbSetSetting('currentRoomId', id); },

  addFurniture(roomId, model, x, z, rot = 0) {
    const f: Furniture = { id: uid(), roomId, type: ASSETS[model]?.category ?? 'dekor', model, positionX: x, positionY: 0, positionZ: z, rotation: rot, scale: 1, configuration: {} };
    set((s) => ({ furniture: [...s.furniture, f] })); void dbPut('furniture', f);
  },
  updateFurniture(id, patch) {
    set((s) => ({ furniture: s.furniture.map((f) => (f.id === id ? { ...f, ...patch } : f)) }));
    const f = get().furniture.find((x) => x.id === id); if (f) void dbPut('furniture', f);
  },
  removeFurniture(id) { set((s) => ({ furniture: s.furniture.filter((f) => f.id !== id) })); void dbDel('furniture', id); },

  addBookshelf(roomId, p) {
    const b: Bookshelf = { id: uid(), roomId, name: p.name, model: p.model, positionX: p.x, positionZ: p.z, rotation: p.rot, width: p.width, shelfCount: p.shelfCount, configuration: {} };
    const sh: Shelf[] = Array.from({ length: b.shelfCount }, (_, i) => ({ id: uid(), bookshelfId: b.id, index: i, capacity: shelfInner(b.width) }));
    set((s) => ({ bookshelves: [...s.bookshelves, b], shelves: [...s.shelves, ...sh] })); void dbPut('bookshelves', b); void dbPutMany('shelves', sh);
    return b;
  },
  updateBookshelf(id, patch) {
    const s = get(); const old = s.bookshelves.find((b) => b.id === id); if (!old) return 'Kitaplık bulunamadı';
    const nb: Bookshelf = { ...old, ...patch };
    let shelves = s.shelves; const newShelves: Shelf[] = []; let books = s.books; let removedIds: string[] = [];
    const mine = shelves.filter((x) => x.bookshelfId === id).sort((a, b) => a.index - b.index);
    // genişlik değiştiyse kapasiteyi doğrula
    const cap = shelfInner(nb.width);
    if (nb.width < old.width) {
      for (const sh of mine) {
        const used = s.books.filter((b) => b.currentShelfId === sh.id).reduce((a, b) => a + b.thickness + GAP_CM, 0);
        if (used > cap) return 'Bu raflarda kitap sığmaz; önce kitapları taşıyın.';
      }
    }
    // raf sayısı değişimi
    if (nb.shelfCount < mine.length) {
      const drop = mine.slice(nb.shelfCount); removedIds = drop.map((x) => x.id);
      const keep = mine.slice(0, nb.shelfCount);
      // düşen raftaki kitapları üst raflarda yer varsa oraya taşı, yoksa raftan çıkar
      books = books.map((b) => ({ ...b }));
      for (const d of drop) for (const bk of books.filter((x) => x.currentShelfId === d.id)) {
        let placed = false;
        for (const k of keep) {
          const used = books.filter((x) => x.currentShelfId === k.id).reduce((a, x) => a + x.thickness + GAP_CM, 0);
          if (used + bk.thickness + GAP_CM <= cap) { bk.currentShelfId = k.id; bk.currentPosition = 9999; placed = true; break; }
        }
        if (!placed) { bk.currentShelfId = null; bk.currentBookshelfId = null; bk.currentRoomId = null; }
      }
      shelves = shelves.filter((x) => !removedIds.includes(x.id));
    } else if (nb.shelfCount > mine.length) {
      for (let i = mine.length; i < nb.shelfCount; i++) newShelves.push({ id: uid(), bookshelfId: id, index: i, capacity: cap });
    }
    shelves = [...shelves.map((x) => (x.bookshelfId === id ? { ...x, capacity: cap } : x)), ...newShelves];
    set({ bookshelves: s.bookshelves.map((b) => (b.id === id ? nb : b)), shelves, books });
    void dbPut('bookshelves', nb); void dbPutMany('shelves', shelves.filter((x) => x.bookshelfId === id)); if (removedIds.length) void dbDelMany('shelves', removedIds);
    const changed = books.filter((b, i) => b !== s.books[i]); if (changed.length) void dbPutMany('books', changed);
    renumberAll(); return null;
  },
  removeBookshelf(id) {
    const s = get(); const shIds = s.shelves.filter((x) => x.bookshelfId === id).map((x) => x.id);
    const books = s.books.map((b) => (b.currentBookshelfId === id ? { ...b, currentRoomId: null, currentBookshelfId: null, currentShelfId: null, currentPosition: 0 } : b));
    const changed = books.filter((b, i) => b !== s.books[i]);
    set({ bookshelves: s.bookshelves.filter((b) => b.id !== id), shelves: s.shelves.filter((x) => !shIds.includes(x.id)), books });
    void dbDel('bookshelves', id); void dbDelMany('shelves', shIds); void dbPutMany('books', changed);
  },

  async addBook(input, target, preferRoomId) {
    const id = uid();
    const text = (input.text ?? '').trim();
    const pages = text ? paginate(text) : [];
    const dims = makeBookDims(id + input.title, pages.length || input.pageHint || 120);
    const book: Book = {
      id, userId: get().user.id, title: input.title.trim() || 'Adsız kitap', author: input.author.trim(), isbn: input.isbn ?? '', description: input.description ?? '',
      coverImage: input.coverImage ?? null, filePath: input.fileName ?? null, hasContent: pages.length > 0, pageCount: pages.length,
      currentRoomId: null, currentBookshelfId: null, currentShelfId: null, currentPosition: 0, readingStatus: input.readingStatus ?? 'okunacak', lastReadPage: 1, createdAt: Date.now(), ...dims
    };
    set((s) => ({ books: [...s.books, book] })); await dbPut('books', book);
    if (pages.length) await dbReplacePages(id, pages.map((c, i) => ({ id: id + ':' + (i + 1), bookId: id, pageNumber: i + 1, content: c })));
    if (target && target !== 'auto') get().moveBook(id, target); else if (target === 'auto') get().autoPlace(id, preferRoomId);
    return get().books.find((b) => b.id === id)!;
  },
  updateBook(id, patch) {
    set((s) => ({ books: s.books.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));
    const b = get().books.find((x) => x.id === id); if (b) void dbPut('books', b);
  },
  async setBookContent(id, text, fileName) {
    const pages = paginate(text);
    await dbReplacePages(id, pages.map((c, i) => ({ id: id + ':' + (i + 1), bookId: id, pageNumber: i + 1, content: c })));
    const b = get().books.find((x) => x.id === id)!; const dims = makeBookDims(id + b.title, pages.length);
    get().updateBook(id, { hasContent: true, pageCount: pages.length, filePath: fileName ?? b.filePath, thickness: dims.thickness });
    // kalınlık değişti: rafa sığmıyorsa raftan çıkar
    const nb = get().books.find((x) => x.id === id)!;
    if (nb.currentShelfId) { const sh = get().shelves.find((x) => x.id === nb.currentShelfId); if (sh && usedOnShelf(get().books, sh.id) > sh.capacity) get().unplaceBook(id); }
    return pages.length;
  },
  deleteBook(id) {
    set((s) => ({ books: s.books.filter((b) => b.id !== id), notes: s.notes.filter((n) => n.bookId !== id), bookmarks: s.bookmarks.filter((n) => n.bookId !== id), heldBookId: s.heldBookId === id ? null : s.heldBookId }));
    void dbDel('books', id); void dbReplacePages(id, []);
    void dbDelMany('notes', get().notes.filter((n) => n.bookId === id).map((n) => n.id));
  },
  moveBook(bookId, t) {
    const s = get(); const book = s.books.find((b) => b.id === bookId); const sh = s.shelves.find((x) => x.id === t.shelfId);
    if (!book || !sh) return 'Hedef raf bulunamadı';
    const others = s.books.filter((b) => b.currentShelfId === sh.id && b.id !== bookId).sort((a, b) => a.currentPosition - b.currentPosition);
    const used = others.reduce((a, b) => a + b.thickness + GAP_CM, 0);
    if (used + book.thickness + GAP_CM > sh.capacity) return 'Bu rafta yeterli yer yok';
    const idx = t.index === undefined ? others.length : Math.max(0, Math.min(others.length, t.index));
    const arr = [...others]; const nb: Book = { ...book, currentRoomId: t.roomId, currentBookshelfId: t.bookshelfId, currentShelfId: t.shelfId };
    arr.splice(idx, 0, nb);
    const updated = arr.map((b, i) => ({ ...b, currentPosition: i }));
    const map = new Map(updated.map((b) => [b.id, b]));
    // eski raftaki sıralamayı düzelt
    let books = s.books.map((b) => map.get(b.id) ?? b);
    set({ books, heldBookId: s.heldBookId === bookId ? null : s.heldBookId });
    if (s.heldBookId === bookId) void dbSetSetting('heldBookId', null);
    void dbPutMany('books', updated);
    renumberAll();
    return null;
  },
  unplaceBook(bookId) { get().updateBook(bookId, { currentRoomId: null, currentBookshelfId: null, currentShelfId: null, currentPosition: 0 }); renumberAll(); },
  autoPlace(bookId, preferRoomId) {
    const s = get(); const book = s.books.find((b) => b.id === bookId); if (!book) return false;
    const rooms = [...s.rooms].sort((a, b) => (a.id === preferRoomId ? -1 : b.id === preferRoomId ? 1 : 0));
    for (const r of rooms) for (const b of s.bookshelves.filter((x) => x.roomId === r.id)) for (const sh of s.shelves.filter((x) => x.bookshelfId === b.id).sort((a, b2) => a.index - b2.index)) {
      if (usedOnShelf(get().books, sh.id) + book.thickness + GAP_CM <= sh.capacity) { return get().moveBook(bookId, { roomId: r.id, bookshelfId: b.id, shelfId: sh.id }) === null; }
    }
    return false;
  },
  holdBook(bookId) {
    const s = get();
    if (bookId) {
      const b = s.books.find((x) => x.id === bookId); if (!b) return;
      if (s.heldBookId && s.heldBookId !== bookId) return; // zaten elde bir kitap var
      get().updateBook(bookId, { currentRoomId: null, currentBookshelfId: null, currentShelfId: null, currentPosition: 0 }); renumberAll();
    }
    set({ heldBookId: bookId }); void dbSetSetting('heldBookId', bookId);
  },

  setLastPage(bookId, page) { get().updateBook(bookId, { lastReadPage: page }); },
  setStatus(bookId, s2) { get().updateBook(bookId, { readingStatus: s2 }); },
  addNote(bookId, pageNumber, noteType, content) {
    const n: BookNote = { id: uid(), bookId, pageNumber, noteType, content, createdAt: Date.now(), updatedAt: Date.now() };
    set((s) => ({ notes: [...s.notes, n] })); void dbPut('notes', n); return n;
  },
  updateNote(id, content, noteType) {
    set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, content, noteType: noteType ?? n.noteType, updatedAt: Date.now() } : n)) }));
    const n = get().notes.find((x) => x.id === id); if (n) void dbPut('notes', n);
  },
  deleteNote(id) { set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })); void dbDel('notes', id); },
  addBookmark(bookId, page, name) {
    const exists = get().bookmarks.find((b) => b.bookId === bookId && b.pageNumber === page); if (exists) return;
    const m: Bookmark = { id: uid(), bookId, pageNumber: page, name: name || ('Sayfa ' + page) };
    set((s) => ({ bookmarks: [...s.bookmarks, m] })); void dbPut('bookmarks', m);
  },
  deleteBookmark(id) { set((s) => ({ bookmarks: s.bookmarks.filter((b) => b.id !== id) })); void dbDel('bookmarks', id); },
  logRead(bookId, page) {
    const ev: ReadingEvent = { id: uid(), bookId, page, at: Date.now() };
    set((s) => ({ events: [...s.events, ev].slice(-500) })); void dbPut('events', ev);
  },
  async resetAll() {
    await dbWipe(); location.reload();
  }
}));

export function usedOnShelf(books: Book[], shelfId: string) { return books.filter((b) => b.currentShelfId === shelfId).reduce((a, b) => a + b.thickness + GAP_CM, 0); }
export function booksOnShelf(books: Book[], shelfId: string) { return books.filter((b) => b.currentShelfId === shelfId).sort((a, b) => a.currentPosition - b.currentPosition); }
/** Sıra numaralarını 0..n-1 olarak yeniden yazar (kalıcı) */
function renumberAll() {
  const s = useLib.getState(); const changed: Book[] = [];
  const groups = new Map<string, Book[]>();
  for (const b of s.books) if (b.currentShelfId) { const a = groups.get(b.currentShelfId) ?? []; a.push(b); groups.set(b.currentShelfId, a); }
  const map = new Map<string, Book>();
  for (const arr of groups.values()) { arr.sort((a, b) => a.currentPosition - b.currentPosition).forEach((b, i) => { if (b.currentPosition !== i) { const nb = { ...b, currentPosition: i }; map.set(b.id, nb); changed.push(nb); } }); }
  if (changed.length) { useLib.setState({ books: s.books.map((b) => map.get(b.id) ?? b) }); void dbPutMany('books', changed); }
}
export const GAP = GAP_CM;
export { dbPagesOf, bookText, SHELF_DEPTH };

async function seedAll() {
  const st = useLib.getState();
  const kis = st.createRoom('kis', 'Kış Kütüphanesi');
  const kl = st.createRoom('klasik', 'Klasik Kütüphane'); const klasikId = kl.id;
  st.createRoom('modern', 'Modern Okuma Odası');
  useLib.setState({ currentRoomId: kis.id }); await dbSetSetting('currentRoomId', kis.id);
  const base = import.meta.env.BASE_URL + 'seed/';
  const seeds: { slug: string; title: string; author: string; isbn: string; desc: string; status: ReadingStatus }[] = [
    { slug: 'rehber', title: 'Kitaplık Evim: Hoş Geldin', author: 'Kitaplık Evim', isbn: '', desc: 'Uygulamanın kısa kullanım rehberi.', status: 'okunuyor' },
    { slug: 'alice', title: "Alice's Adventures in Wonderland", author: 'Lewis Carroll', isbn: '9781503222687', desc: 'Kamu malı metin (Project Gutenberg #11) — ilk bölümler.', status: 'okundu' },
    { slug: 'sherlock', title: 'The Adventures of Sherlock Holmes', author: 'Arthur Conan Doyle', isbn: '9781503222694', desc: 'Kamu malı metin (Project Gutenberg #1661) — ilk bölümler.', status: 'okunuyor' },
    { slug: 'gurur', title: 'Pride and Prejudice', author: 'Jane Austen', isbn: '9781503290563', desc: 'Kamu malı metin (Project Gutenberg #1342) — ilk bölümler.', status: 'okunacak' },
    { slug: 'frankenstein', title: 'Frankenstein', author: 'Mary Shelley', isbn: '9781503262256', desc: 'Kamu malı metin (Project Gutenberg #84) — ilk bölümler.', status: 'okunacak' },
    { slug: 'dracula', title: 'Dracula', author: 'Bram Stoker', isbn: '9781503261389', desc: 'Kamu malı metin (Project Gutenberg #345) — ilk bölümler.', status: 'okunacak' },
    { slug: 'dorian', title: 'The Picture of Dorian Gray', author: 'Oscar Wilde', isbn: '9781503289482', desc: 'Kamu malı metin (Project Gutenberg #174) — ilk bölümler.', status: 'okunacak' },
    { slug: 'donusum', title: 'The Metamorphosis', author: 'Franz Kafka', isbn: '9781503264991', desc: 'Kamu malı metin (Project Gutenberg #5200) — ilk bölümler.', status: 'okundu' },
    { slug: 'mobydick', title: 'Moby Dick; or, The Whale', author: 'Herman Melville', isbn: '9781503280786', desc: 'Kamu malı metin (Project Gutenberg #2701) — ilk bölümler.', status: 'okunacak' },
    { slug: 'zamanmakinesi', title: 'The Time Machine', author: 'H. G. Wells', isbn: '9781503261983', desc: 'Kamu malı metin (Project Gutenberg #35) — ilk bölümler.', status: 'okunuyor' }
  ];
  for (const sd of seeds) {
    let text = '';
    try { text = await (await fetch(base + sd.slug + '.txt')).text(); } catch { /* çevrimdışı */ }
    await useLib.getState().addBook({ title: sd.title, author: sd.author, isbn: sd.isbn, description: sd.desc, readingStatus: sd.status, text, fileName: sd.slug + '.txt' }, 'auto', kis.id);
  }

  const FILL: [string, string, number][] = [['Sefiller','Victor Hugo',900],['Suç ve Ceza','Fyodor Dostoyevski',560],['Anna Karenina','Lev Tolstoy',800],['Savaş ve Barış','Lev Tolstoy',1200],['Don Kişot','Miguel de Cervantes',950],['Karamazov Kardeşler','Fyodor Dostoyevski',840],['Madame Bovary','Gustave Flaubert',420],['Yabancı','Albert Camus',160],['Veba','Albert Camus',320],['1984','George Orwell',350],['Hayvan Çiftliği','George Orwell',140],['Dava','Franz Kafka',280],['Şato','Franz Kafka',400],['Simyacı','Paulo Coelho',180],['Küçük Prens','Antoine de Saint-Exupéry',96],['Martin Eden','Jack London',480],['Tutunamayanlar','Oğuz Atay',724],['Kürk Mantolu Madonna','Sabahattin Ali',160],['İçimizdeki Şeytan','Sabahattin Ali',250],['Huzur','Ahmet Hamdi Tanpınar',380],['Saatleri Ayarlama Enstitüsü','Ahmet Hamdi Tanpınar',420],['Çalıkuşu','Reşat Nuri Güntekin',520],['Sinekli Bakkal','Halide Edib Adıvar',400],['İnce Memed','Yaşar Kemal',440],['Aylak Adam','Yusuf Atılgan',200],['Bülbülü Öldürmek','Harper Lee',320],['Jane Eyre','Charlotte Brontë',500],['Uğultulu Tepeler','Emily Brontë',380],['Büyük Umutlar','Charles Dickens',560],['Oliver Twist','Charles Dickens',480],['Yüzyıllık Yalnızlık','Gabriel García Márquez',420],['Doğu Ekspresinde Cinayet','Agatha Christie',260],['Odysseia','Homeros',380],['İlyada','Homeros',520],['Hamlet','William Shakespeare',180],['Macbeth','William Shakespeare',140],['Romeo ve Juliet','William Shakespeare',160],['İnsan Ne ile Yaşar','Lev Tolstoy',90],['Beyaz Diş','Jack London',300],['Ulysses','James Joyce',900],['Ağlayan Kadın','Eric-Emmanuel Schmitt',200],['Gazi Mustafa Kemal','Şevket Süreyya Aydemir',400],['Safahat','Mehmet Akif Ersoy',500],['Nutuk','Mustafa Kemal Atatürk',680],['Kuyucaklı Yusuf','Sabahattin Ali',260],['Yaban','Yakup Kadri Karaosmanoğlu',230],['Ateşten Gömlek','Halide Edib Adıvar',200],['Mai ve Siyah','Halit Ziya Uşaklıgil',440],['Araba Sevdası','Recaizade Mahmud Ekrem',180],['Sergüzeşt','Samipaşazade Sezai',210]];
  const series: [string, string, number, number][] = [['Dünya Tarihi', 'Ansiklopedi Yayınları', 12, 420], ['Ansiklopedi', 'Genel Yayın', 12, 380], ['Klasik Eserler Dizisi', 'Kitaplık Evim', 10, 300], ['Türk Edebiyatı Antolojisi', 'Kitaplık Evim', 8, 340]];
  const extras: [string, string, number][] = [];
  for (const [t, a2, n, ph] of series) for (let i = 1; i <= n; i++) extras.push([t + ' · Cilt ' + i, a2, ph + (i % 3) * 40]);
  const all = [...FILL, ...extras];
  // satır satır doldur: odanın raf listesi sırasıyla, her satırda en çok perRow kitap
  const fillPlan = (roomId: string, count: number, perRow: number) => {
    const S = useLib.getState(); const plan: { bs: string; sh: string }[] = [];
    for (const bs of S.bookshelves.filter((x) => x.roomId === roomId)) for (const sh of S.shelves.filter((x) => x.bookshelfId === bs.id).sort((x, y) => x.index - y.index)) for (let k = 0; k < perRow; k++) plan.push({ bs: bs.id, sh: sh.id });
    return plan.slice(0, count * 3);
  };
  const planKis = fillPlan(kis.id, 400, 10); const planKl = fillPlan(klasikId, 200, 10); let pk = 0, pl = 0;
  for (let fi = 0; fi < all.length; fi++) {
    const [title, author, ph] = all[fi];
    const b = await useLib.getState().addBook({ title, author, description: 'Örnek kayıt — içerik eklenmedi. Kitabı düzenleyerek metin yükleyebilirsiniz.', pageHint: ph, readingStatus: 'okunacak' }, null);
    const useKl = fi % 4 === 3; const plan = useKl ? planKl : planKis; const room = useKl ? klasikId : kis.id; let ok = false;
    while ((useKl ? pl : pk) < plan.length && !ok) { const e = plan[useKl ? pl++ : pk++]; ok = useLib.getState().moveBook(b.id, { roomId: room, bookshelfId: e.bs, shelfId: e.sh }) === null; }
    if (!ok) useLib.getState().autoPlace(b.id, room);
  }
  for (const r of useLib.getState().rooms) await fillRoomSamples(r.id, r.theme === 'modern' ? 0.34 : 0.5);
  // örnek sayfa notu (rehber kitabı)
  const guide = useLib.getState().books.find((b) => b.title.startsWith('Kitaplık Evim'));
  if (guide) useLib.getState().addNote(guide.id, 2, 'sayfa', 'Örnek sayfa notu: bu not yalnızca 2. sayfaya bağlıdır. Düzenleyebilir veya silebilirsiniz.');
}

const W1 = ['Sessiz', 'Kayıp', 'Son', 'Gizli', 'Eski', 'Uzak', 'Mavi', 'Karanlık', 'Altın', 'Unutulmuş', 'Gece', 'Kış', 'Yarım', 'İlk', 'Büyük', 'Kırık', 'Beyaz', 'Derin'];
const W2 = ['Şehir', 'Bahçe', 'Yolculuk', 'Mektuplar', 'Defter', 'Ada', 'Orman', 'Sokak', 'Hikâyeler', 'Rüzgâr', 'Deniz', 'Kule', 'Hatıralar', 'Dağ', 'Ev', 'Nehir', 'Misafir', 'Gölge'];
const AU = ['A. Yılmaz', 'B. Demir', 'C. Kaya', 'D. Çelik', 'E. Arslan', 'F. Aydın', 'G. Şahin', 'H. Öztürk', 'I. Koç', 'J. Polat', 'M. Aksoy', 'N. Tekin', 'S. Kurt', 'T. Özkan', 'Z. Erdem'];
const SERIES = ['Seçme Eserler', 'Cep Klasikleri', 'Bilim Dizisi', 'Şiir Külliyatı', 'Gezi Yazıları', 'Düşünce Kitaplığı'];
/** Raf kapasitesinin ratio kadarını gerçekçi örnek kitaplarla (tekli ve ciltli seriler) doldurur. */
export async function fillRoomSamples(roomId: string, ratio = 0.45) {
  const S0 = useLib.getState(); const rnd = rng(hash(roomId + 'fill')); const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const shelves = S0.shelves.filter((sh) => S0.bookshelves.some((b) => b.id === sh.bookshelfId && b.roomId === roomId)).sort((a, b) => a.bookshelfId.localeCompare(b.bookshelfId) || a.index - b.index);
  for (const sh of shelves) {
    let guard = 0;
    while (usedOnShelf(useLib.getState().books, sh.id) < sh.capacity * ratio && guard++ < 80) {
      const series = rnd() < 0.22; const vols = series ? 3 + Math.floor(rnd() * 5) : 1; const sName = pick(SERIES) + ' ' + pick(W2); const author = pick(AU); let tpl: Partial<Book> | null = null;
      for (let v = 1; v <= vols; v++) {
        const title = series ? sName + ' · Cilt ' + v : pick(W1) + ' ' + pick(W2); const pages = 180 + Math.floor(rnd() * 500);
        const b = await useLib.getState().addBook({ title, author: series ? 'Kitaplık Evim' : author, description: 'Örnek kayıt — içerik eklenmedi. Kitabı düzenleyerek metin yükleyebilirsiniz.', pageHint: pages, readingStatus: 'okunacak' }, null);
        if (series) { if (!tpl) tpl = { color: b.color, coverStyle: b.coverStyle, height: b.height, depth: b.depth }; useLib.getState().updateBook(b.id, { ...tpl, thickness: +(b.thickness * (0.92 + rnd() * 0.16)).toFixed(1) }); }
        const err = useLib.getState().moveBook(b.id, { roomId, bookshelfId: sh.bookshelfId, shelfId: sh.id });
        if (err) { useLib.getState().deleteBook(b.id); guard = 999; break; }
      }
    }
  }
}
