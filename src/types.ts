export type ThemeId = 'kis' | 'klasik' | 'modern' | 'manzara' | 'akademi' | 'tavan';
export type ReadingStatus = 'okunacak' | 'okunuyor' | 'okundu';
export type NoteType = 'genel' | 'sayfa' | 'alinti' | 'pasaj' | 'yorum';
export type ShelfModel = 'mese' | 'ceviz' | 'boyali' | 'eskitilmis';
export type Quality = 'dusuk' | 'orta' | 'yuksek';

export interface User { id: string; name: string; email: string }

export interface Ambience {
  fireplace: boolean;
  snow: number;        // 0..1 kar yoğunluğu
  rain: boolean;       // dışarıda yağmur (görsel+ses seviyesi rainVolume)
  light: number;       // 0.3..1.8 ışık parlaklığı
  timeOfDay: number;   // 0..24
  master: number;      // 0..1 ortam sesi seviyesi
  fireVolume: number;
  rainVolume: number;
  windVolume: number;
  fireSound: boolean;
  rainSound: boolean;
  windSound: boolean;
}
export interface RoomScene { width: number; depth: number; height: number; ambience: Ambience }
export interface Room { id: string; userId: string; name: string; theme: ThemeId; sceneConfiguration: RoomScene; createdAt: number }

export interface Furniture {
  id: string; roomId: string; type: string; model: string;
  positionX: number; positionY: number; positionZ: number;
  rotation: number; scale: number; configuration: Record<string, unknown>;
}
export interface Bookshelf {
  id: string; roomId: string; name: string; model: ShelfModel;
  positionX: number; positionZ: number; rotation: number;
  width: number; shelfCount: number; configuration: Record<string, unknown>;
}
export interface Shelf { id: string; bookshelfId: string; index: number; capacity: number }

export interface Book {
  id: string; userId: string; title: string; author: string; isbn: string; description: string;
  coverImage: string | null; filePath: string | null; hasContent: boolean; pageCount: number;
  currentRoomId: string | null; currentBookshelfId: string | null; currentShelfId: string | null; currentPosition: number;
  readingStatus: ReadingStatus; lastReadPage: number; createdAt: number;
  color: string; thickness: number; height: number; depth: number; // cm
  coverStyle: number;
}
export interface BookNote { id: string; bookId: string; pageNumber: number | null; noteType: NoteType; content: string; createdAt: number; updatedAt: number }
export interface Bookmark { id: string; bookId: string; pageNumber: number; name: string }
export interface BookContentPage { id: string; bookId: string; pageNumber: number; content: string }
export interface ReadingEvent { id: string; bookId: string; page: number; at: number }

export const STATUS_TR: Record<ReadingStatus, string> = { okunacak: 'Okunacak', okunuyor: 'Okunuyor', okundu: 'Okundu' };
export const NOTE_TR: Record<NoteType, string> = { genel: 'Genel not', sayfa: 'Sayfa notu', alinti: 'Alıntı', pasaj: 'Önemli pasaj', yorum: 'Okuma yorumu' };
