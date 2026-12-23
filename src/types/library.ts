import type { Timestamp } from 'firebase/firestore';

export interface Shelf {
  id: string;
  name: string;
  order: number;
  createdAt?: Timestamp | Date | null;
}

export interface ShelfInput {
  name: string;
  order: number;
}

export interface Footnote {
  id: string;
  number: number;
  content: string;
}

export type BookStatus = 'draft' | 'published';
export type BookType = 'short' | 'long';

export interface Chapter {
  id: string;
  title: string;
  order: number;
  content: string;
  footnotes: Footnote[];
  status: BookStatus;
  createdAt: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface ChapterInput {
  title: string;
  order: number;
  content: string;
  footnotes: Footnote[];
  status: BookStatus;
}

export interface Book {
  id: string;
  title: string;
  subtitle: string;
  slug: string;
  shelfId: string;
  type: BookType;
  chapterCount: number;
  spineColor: string;
  spineTextColor: string;
  coverImage: string;
  content: string;
  footnotes: Footnote[];
  status: BookStatus;
  createdAt: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface BookInput {
  title: string;
  subtitle: string;
  slug: string;
  shelfId: string;
  type: BookType;
  chapterCount?: number;
  spineColor: string;
  spineTextColor: string;
  coverImage: string;
  content: string;
  footnotes: Footnote[];
  status: BookStatus;
}

export interface Letter {
  id: string;
  senderName: string;
  message: string;
  createdAt: Timestamp | Date | null;
}

export interface LetterInput {
  senderName: string;
  message: string;
}

// ==================== CMS: NHẮN NHỦ (site_content/notes) ====================

export interface NoteDocument {
  id: string;
  title: string;
  content: string; // Tiptap HTML
}

export interface SiteNotesDoc {
  items: NoteDocument[];
  updatedAt?: Timestamp | Date | null;
}

// ==================== CMS: KỆ ĐĨA & NHẠC NỀN (records & settings/vinyl_bgm) ====================

export interface MusicRecord {
  id: string;
  title: string;
  artist: string;
  coverImage: string;
  audioUrl: string;
  lyricsOriginal: string;
  lyricsTranslated: string;
  sleeveColor: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface MusicRecordInput {
  title: string;
  artist: string;
  coverImage: string;
  audioUrl: string;
  lyricsOriginal: string;
  lyricsTranslated: string;
  sleeveColor?: string;
}

export interface VinylBgmSettings {
  title: string;
  artist: string;
  audioUrl: string;
  updatedAt?: Timestamp | Date | null;
}

export interface AmbienceSettings {
  title: string;
  youtubeUrl: string;
  videoId: string;
  updatedAt?: Timestamp | Date | null;
}

// ==================== CMS: KHÁCH QUEN / OC (characters) ====================

export interface CharacterOC {
  id: string;
  name: string;
  epithet: string;
  avatarUrl: string;
  shortSummary: string;
  age: string;
  role: string;
  quote: string;
  profileHtml: string; // Full Profile / Tiểu sử chi tiết (Tiptap HTML)
  order: number;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface CharacterOCInput {
  name: string;
  epithet: string;
  avatarUrl: string;
  shortSummary: string;
  age: string;
  role: string;
  quote: string;
  profileHtml: string;
  order?: number;
}

// ==================== CMS: HÀNG ĐỢI / BẢN THẢO (drafts) ====================

export type DraftStage = 'Lên ý tưởng' | 'Đang viết' | 'Đang biên tập';

export interface DraftProject {
  id: string;
  title: string;
  genre: string;
  progress: number;
  stage: DraftStage;
  contentHtml: string; // Ghi chú, cốt truyện, trích đoạn nháp (Tiptap HTML)
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface DraftProjectInput {
  title: string;
  genre: string;
  progress: number;
  stage: DraftStage;
  contentHtml: string;
}
