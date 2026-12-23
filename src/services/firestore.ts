import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
  type UpdateData,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type {
  AmbienceSettings,
  Book,
  BookInput,
  Chapter,
  ChapterInput,
  CharacterOC,
  CharacterOCInput,
  DraftProject,
  DraftProjectInput,
  DraftStage,
  Footnote,
  LetterInput,
  MusicRecord,
  MusicRecordInput,
  NoteDocument,
  Shelf,
  ShelfInput,
  VinylBgmSettings,
} from '../types/library';

export const SHELVES_COLLECTION = 'shelves';
export const BOOKS_COLLECTION = 'books';
export const CHAPTERS_SUBCOLLECTION = 'chapters';
export const LETTERS_COLLECTION = 'letters';
export const SITE_CONTENT_COLLECTION = 'site_content';
export const RECORDS_COLLECTION = 'records';
export const SETTINGS_COLLECTION = 'settings';
export const CHARACTERS_COLLECTION = 'characters';
export const DRAFTS_COLLECTION = 'drafts';

function requireDb() {
  if (!db) {
    throw new Error(
      'Firebase chưa được cấu hình. Hãy tạo tệp .env với các biến VITE_FIREBASE_...'
    );
  }
  return db;
}

function mapFootnotes(raw: unknown): Footnote[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((fn, idx) => ({
    id: String(fn?.id ?? `fn-${idx + 1}`),
    number: typeof fn?.number === 'number' ? fn.number : idx + 1,
    content: String(fn?.content ?? ''),
  }));
}

function mapBookDoc(item: QueryDocumentSnapshot<DocumentData>): Book {
  const data = item.data();
  const rawChapterCount =
    typeof data.chapterCount === 'number' && data.chapterCount > 0
      ? data.chapterCount
      : 1;
  const bookType =
    data.type === 'long' || data.type === 'short'
      ? data.type
      : rawChapterCount > 1
        ? 'long'
        : 'short';

  return {
    id: item.id,
    title: String(data.title ?? ''),
    subtitle: String(data.subtitle ?? ''),
    slug: String(data.slug ?? ''),
    shelfId: String(data.shelfId ?? ''),
    type: bookType,
    chapterCount: bookType === 'short' ? 1 : rawChapterCount,
    spineColor: String(data.spineColor ?? '#2c3e50'),
    spineTextColor: String(data.spineTextColor ?? '#f8fafc'),
    coverImage: String(data.coverImage ?? ''),
    content: String(data.content ?? ''),
    footnotes: mapFootnotes(data.footnotes),
    status: data.status === 'published' ? 'published' : 'draft',
    createdAt: data.createdAt ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}

function mapChapterDoc(item: QueryDocumentSnapshot<DocumentData>): Chapter {
  const data = item.data();
  return {
    id: item.id,
    title: String(data.title ?? ''),
    order: typeof data.order === 'number' ? data.order : 1,
    content: String(data.content ?? ''),
    footnotes: mapFootnotes(data.footnotes),
    status: data.status === 'published' ? 'published' : 'draft',
    createdAt: data.createdAt ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}

function getTimestampMillis(
  val: { toMillis?: () => number } | Date | null | undefined
): number {
  if (!val) return 0;
  if (val instanceof Date) return val.getTime();
  if (typeof val.toMillis === 'function') return val.toMillis();
  return 0;
}

// ==================== SHELVES ====================

export function subscribeShelves(
  onData: (shelves: Shelf[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  const shelvesQuery = query(
    collection(firestore, SHELVES_COLLECTION),
    orderBy('order', 'asc')
  );

  return onSnapshot(
    shelvesQuery,
    (snapshot) => {
      const shelves: Shelf[] = snapshot.docs.map((item) => {
        const data = item.data();
        return {
          id: item.id,
          name: String(data.name ?? ''),
          order: typeof data.order === 'number' ? data.order : 0,
          createdAt: data.createdAt ?? null,
        };
      });
      onData(shelves);
    },
    (error) => onError?.(error)
  );
}

export async function createShelf(input: ShelfInput): Promise<string> {
  const firestore = requireDb();
  const docRef = await addDoc(collection(firestore, SHELVES_COLLECTION), {
    name: input.name.trim(),
    order: Number(input.order) || 0,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateShelf(
  id: string,
  input: Partial<ShelfInput>
): Promise<void> {
  const firestore = requireDb();
  const payload: UpdateData<DocumentData> = {};
  if (input.name !== undefined) payload.name = input.name.trim();
  if (input.order !== undefined) payload.order = Number(input.order) || 0;
  await updateDoc(doc(firestore, SHELVES_COLLECTION, id), payload);
}

export async function deleteShelf(id: string): Promise<void> {
  const firestore = requireDb();
  await deleteDoc(doc(firestore, SHELVES_COLLECTION, id));
}

// ==================== BOOKS ====================

export function subscribeBooks(
  onData: (books: Book[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  const booksQuery = query(
    collection(firestore, BOOKS_COLLECTION),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(
    booksQuery,
    (snapshot) => onData(snapshot.docs.map(mapBookDoc)),
    (error) => onError?.(error)
  );
}

export function subscribePublishedBooks(
  onData: (books: Book[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  const publishedQuery = query(
    collection(firestore, BOOKS_COLLECTION),
    where('status', '==', 'published')
  );

  return onSnapshot(
    publishedQuery,
    (snapshot) => {
      const books = snapshot.docs
        .map(mapBookDoc)
        .sort(
          (a, b) =>
            getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
        );
      onData(books);
    },
    (error) => onError?.(error)
  );
}

export async function getPublishedBookBySlug(
  slug: string
): Promise<Book | null> {
  const firestore = requireDb();
  const q = query(
    collection(firestore, BOOKS_COLLECTION),
    where('slug', '==', slug),
    where('status', '==', 'published'),
    limit(1)
  );
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;
  return mapBookDoc(snapshot.docs[0]);
}

export async function createBook(input: BookInput): Promise<string> {
  const firestore = requireDb();
  const docRef = await addDoc(collection(firestore, BOOKS_COLLECTION), {
    title: input.title.trim(),
    subtitle: input.subtitle.trim(),
    slug: input.slug.trim(),
    shelfId: input.shelfId,
    type: input.type,
    chapterCount:
      input.type === 'short' ? 1 : Math.max(1, Number(input.chapterCount) || 1),
    spineColor: input.spineColor,
    spineTextColor: input.spineTextColor,
    coverImage: input.coverImage.trim(),
    content: input.content,
    footnotes: input.footnotes,
    status: input.status,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateBook(
  id: string,
  input: Partial<BookInput>
): Promise<void> {
  const firestore = requireDb();
  const payload: UpdateData<DocumentData> = {
    updatedAt: serverTimestamp(),
  };

  if (input.title !== undefined) payload.title = input.title.trim();
  if (input.subtitle !== undefined) payload.subtitle = input.subtitle.trim();
  if (input.slug !== undefined) payload.slug = input.slug.trim();
  if (input.shelfId !== undefined) payload.shelfId = input.shelfId;
  if (input.type !== undefined) payload.type = input.type;
  if (input.chapterCount !== undefined) {
    payload.chapterCount = Math.max(1, Number(input.chapterCount) || 1);
  }
  if (input.spineColor !== undefined) payload.spineColor = input.spineColor;
  if (input.spineTextColor !== undefined)
    payload.spineTextColor = input.spineTextColor;
  if (input.coverImage !== undefined) payload.coverImage = input.coverImage.trim();
  if (input.content !== undefined) payload.content = input.content;
  if (input.footnotes !== undefined) payload.footnotes = input.footnotes;
  if (input.status !== undefined) payload.status = input.status;

  await updateDoc(doc(firestore, BOOKS_COLLECTION, id), payload);
}

export async function deleteBook(id: string): Promise<void> {
  const firestore = requireDb();
  const chaptersRef = collection(
    firestore,
    BOOKS_COLLECTION,
    id,
    CHAPTERS_SUBCOLLECTION
  );
  const chapterSnap = await getDocs(chaptersRef);
  if (!chapterSnap.empty) {
    const batch = writeBatch(firestore);
    chapterSnap.docs.forEach((chapterDoc) => {
      batch.delete(chapterDoc.ref);
    });
    await batch.commit();
  }
  await deleteDoc(doc(firestore, BOOKS_COLLECTION, id));
}

// ==================== CHAPTERS (books/{bookId}/chapters) ====================

export function subscribeChapters(
  bookId: string,
  onData: (chapters: Chapter[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  const chaptersQuery = query(
    collection(firestore, BOOKS_COLLECTION, bookId, CHAPTERS_SUBCOLLECTION),
    orderBy('order', 'asc')
  );

  return onSnapshot(
    chaptersQuery,
    (snapshot) => onData(snapshot.docs.map(mapChapterDoc)),
    (error) => onError?.(error)
  );
}

export async function getBookChapters(bookId: string): Promise<Chapter[]> {
  const firestore = requireDb();
  const chaptersQuery = query(
    collection(firestore, BOOKS_COLLECTION, bookId, CHAPTERS_SUBCOLLECTION),
    orderBy('order', 'asc')
  );
  const snapshot = await getDocs(chaptersQuery);
  return snapshot.docs.map(mapChapterDoc);
}

export async function getPublishedChapters(bookId: string): Promise<Chapter[]> {
  const firestore = requireDb();
  const publishedChaptersQuery = query(
    collection(firestore, BOOKS_COLLECTION, bookId, CHAPTERS_SUBCOLLECTION),
    where('status', '==', 'published')
  );
  const snapshot = await getDocs(publishedChaptersQuery);
  return snapshot.docs
    .map(mapChapterDoc)
    .sort((a, b) => a.order - b.order);
}

export async function createChapter(
  bookId: string,
  input: ChapterInput
): Promise<string> {
  const firestore = requireDb();
  const docRef = await addDoc(
    collection(firestore, BOOKS_COLLECTION, bookId, CHAPTERS_SUBCOLLECTION),
    {
      title: input.title.trim() || `Chương ${input.order}`,
      order: Number(input.order) || 1,
      content: input.content,
      footnotes: input.footnotes,
      status: input.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }
  );
  return docRef.id;
}

export async function updateChapter(
  bookId: string,
  chapterId: string,
  input: Partial<ChapterInput>
): Promise<void> {
  const firestore = requireDb();
  const payload: UpdateData<DocumentData> = {
    updatedAt: serverTimestamp(),
  };

  if (input.title !== undefined) payload.title = input.title.trim();
  if (input.order !== undefined) payload.order = Number(input.order) || 1;
  if (input.content !== undefined) payload.content = input.content;
  if (input.footnotes !== undefined) payload.footnotes = input.footnotes;
  if (input.status !== undefined) payload.status = input.status;

  await updateDoc(
    doc(
      firestore,
      BOOKS_COLLECTION,
      bookId,
      CHAPTERS_SUBCOLLECTION,
      chapterId
    ),
    payload
  );
}

export async function deleteChapter(
  bookId: string,
  chapterId: string
): Promise<void> {
  const firestore = requireDb();
  await deleteDoc(
    doc(
      firestore,
      BOOKS_COLLECTION,
      bookId,
      CHAPTERS_SUBCOLLECTION,
      chapterId
    )
  );
}

export async function reorderChapters(
  bookId: string,
  orderedIds: string[]
): Promise<void> {
  const firestore = requireDb();
  const batch = writeBatch(firestore);
  orderedIds.forEach((chapterId, index) => {
    const ref = doc(
      firestore,
      BOOKS_COLLECTION,
      bookId,
      CHAPTERS_SUBCOLLECTION,
      chapterId
    );
    batch.update(ref, {
      order: index + 1,
      updatedAt: serverTimestamp(),
    });
  });
  await batch.commit();
}

// ==================== LETTERS (Hòm thư) ====================

export async function createLetter(input: LetterInput): Promise<string> {
  const firestore = requireDb();
  const docRef = await addDoc(collection(firestore, LETTERS_COLLECTION), {
    senderName: input.senderName.trim() || 'Khách ẩn danh',
    message: input.message.trim(),
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

// ==================== CMS: NHẮN NHỦ (site_content/notes) ====================

export function subscribeSiteNotes(
  onData: (items: NoteDocument[] | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  const notesRef = doc(firestore, SITE_CONTENT_COLLECTION, 'notes');
  return onSnapshot(
    notesRef,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      if (Array.isArray(data.items) && data.items.length > 0) {
        const mapped: NoteDocument[] = data.items.slice(0, 3).map((n, idx) => ({
          id: String(n?.id ?? `note-${idx + 1}`),
          title: String(n?.title ?? `Văn bản ${idx + 1}`),
          content: String(n?.content ?? ''),
        }));
        onData(mapped);
      } else {
        onData(null);
      }
    },
    (error) => onError?.(error)
  );
}

export async function saveSiteNotes(items: NoteDocument[]): Promise<void> {
  const firestore = requireDb();
  await setDoc(
    doc(firestore, SITE_CONTENT_COLLECTION, 'notes'),
    {
      items: items.slice(0, 3).map((item, idx) => ({
        id: item.id || `note-${idx + 1}`,
        title: item.title.trim() || `Văn bản ${idx + 1}`,
        content: item.content,
      })),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

// ==================== CMS: KỆ ĐĨA (records) & NHẠC NỀN (settings/vinyl_bgm) ====================

export function subscribeRecords(
  onData: (records: MusicRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  const q = query(
    collection(firestore, RECORDS_COLLECTION),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: MusicRecord[] = snap.docs.map((item) => {
        const d = item.data();
        return {
          id: item.id,
          title: String(d.title ?? ''),
          artist: String(d.artist ?? ''),
          coverImage: String(d.coverImage ?? ''),
          audioUrl: String(d.audioUrl ?? ''),
          lyricsOriginal: String(d.lyricsOriginal ?? ''),
          lyricsTranslated: String(d.lyricsTranslated ?? ''),
          sleeveColor: String(d.sleeveColor ?? '#5C4435'),
          createdAt: d.createdAt ?? null,
          updatedAt: d.updatedAt ?? null,
        };
      });
      onData(list);
    },
    (error) => onError?.(error)
  );
}

export async function createRecord(input: MusicRecordInput): Promise<string> {
  const firestore = requireDb();
  const docRef = await addDoc(collection(firestore, RECORDS_COLLECTION), {
    title: input.title.trim(),
    artist: input.artist.trim(),
    coverImage: input.coverImage.trim(),
    audioUrl: input.audioUrl.trim(),
    lyricsOriginal: input.lyricsOriginal,
    lyricsTranslated: input.lyricsTranslated,
    sleeveColor: input.sleeveColor || '#5C4435',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateRecord(
  id: string,
  input: Partial<MusicRecordInput>
): Promise<void> {
  const firestore = requireDb();
  const payload: UpdateData<DocumentData> = { updatedAt: serverTimestamp() };
  if (input.title !== undefined) payload.title = input.title.trim();
  if (input.artist !== undefined) payload.artist = input.artist.trim();
  if (input.coverImage !== undefined) payload.coverImage = input.coverImage.trim();
  if (input.audioUrl !== undefined) payload.audioUrl = input.audioUrl.trim();
  if (input.lyricsOriginal !== undefined)
    payload.lyricsOriginal = input.lyricsOriginal;
  if (input.lyricsTranslated !== undefined)
    payload.lyricsTranslated = input.lyricsTranslated;
  if (input.sleeveColor !== undefined) payload.sleeveColor = input.sleeveColor;
  await updateDoc(doc(firestore, RECORDS_COLLECTION, id), payload);
}

export async function deleteRecord(id: string): Promise<void> {
  const firestore = requireDb();
  await deleteDoc(doc(firestore, RECORDS_COLLECTION, id));
}

export function subscribeVinylBgm(
  onData: (bgm: VinylBgmSettings | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  return onSnapshot(
    doc(firestore, SETTINGS_COLLECTION, 'vinyl_bgm'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        title: String(d.title ?? ''),
        artist: String(d.artist ?? ''),
        audioUrl: String(d.audioUrl ?? ''),
        updatedAt: d.updatedAt ?? null,
      });
    },
    (error) => onError?.(error)
  );
}

export async function saveVinylBgm(settings: {
  title: string;
  artist: string;
  audioUrl: string;
}): Promise<void> {
  const firestore = requireDb();
  await setDoc(
    doc(firestore, SETTINGS_COLLECTION, 'vinyl_bgm'),
    {
      title: settings.title.trim(),
      artist: settings.artist.trim(),
      audioUrl: settings.audioUrl.trim(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

// ==================== CMS: KHÁCH QUEN / OC (characters) ====================

export function subscribeCharacters(
  onData: (characters: CharacterOC[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  const q = query(
    collection(firestore, CHARACTERS_COLLECTION),
    orderBy('order', 'asc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: CharacterOC[] = snap.docs.map((item, idx) => {
        const d = item.data();
        return {
          id: item.id,
          name: String(d.name ?? ''),
          epithet: String(d.epithet ?? ''),
          avatarUrl: String(d.avatarUrl ?? ''),
          shortSummary: String(d.shortSummary ?? ''),
          age: String(d.age ?? ''),
          role: String(d.role ?? ''),
          quote: String(d.quote ?? ''),
          profileHtml: String(d.profileHtml ?? ''),
          order: typeof d.order === 'number' ? d.order : idx + 1,
          createdAt: d.createdAt ?? null,
          updatedAt: d.updatedAt ?? null,
        };
      });
      onData(list);
    },
    (error) => onError?.(error)
  );
}

export async function createCharacter(
  input: CharacterOCInput
): Promise<string> {
  const firestore = requireDb();
  const docRef = await addDoc(collection(firestore, CHARACTERS_COLLECTION), {
    name: input.name.trim(),
    epithet: input.epithet.trim(),
    avatarUrl: input.avatarUrl.trim(),
    shortSummary: input.shortSummary.trim(),
    age: input.age.trim(),
    role: input.role.trim(),
    quote: input.quote.trim(),
    profileHtml: input.profileHtml,
    order: Number(input.order) || 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateCharacter(
  id: string,
  input: Partial<CharacterOCInput>
): Promise<void> {
  const firestore = requireDb();
  const payload: UpdateData<DocumentData> = { updatedAt: serverTimestamp() };
  if (input.name !== undefined) payload.name = input.name.trim();
  if (input.epithet !== undefined) payload.epithet = input.epithet.trim();
  if (input.avatarUrl !== undefined) payload.avatarUrl = input.avatarUrl.trim();
  if (input.shortSummary !== undefined)
    payload.shortSummary = input.shortSummary.trim();
  if (input.age !== undefined) payload.age = input.age.trim();
  if (input.role !== undefined) payload.role = input.role.trim();
  if (input.quote !== undefined) payload.quote = input.quote.trim();
  if (input.profileHtml !== undefined) payload.profileHtml = input.profileHtml;
  if (input.order !== undefined) payload.order = Number(input.order) || 1;
  await updateDoc(doc(firestore, CHARACTERS_COLLECTION, id), payload);
}

export async function deleteCharacter(id: string): Promise<void> {
  const firestore = requireDb();
  await deleteDoc(doc(firestore, CHARACTERS_COLLECTION, id));
}

// ==================== CMS: HÀNG ĐỢI / BẢN THẢO (drafts) ====================

export function subscribeDrafts(
  onData: (drafts: DraftProject[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  const q = query(
    collection(firestore, DRAFTS_COLLECTION),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: DraftProject[] = snap.docs.map((item) => {
        const d = item.data();
        const rawStage = String(d.stage ?? 'Đang viết');
        const stage: DraftStage =
          rawStage === 'Lên ý tưởng' ||
          rawStage === 'Đang viết' ||
          rawStage === 'Đang biên tập'
            ? rawStage
            : 'Đang viết';
        return {
          id: item.id,
          title: String(d.title ?? ''),
          genre: String(d.genre ?? ''),
          progress: Math.max(0, Math.min(100, Number(d.progress) || 0)),
          stage,
          contentHtml: String(d.contentHtml ?? ''),
          createdAt: d.createdAt ?? null,
          updatedAt: d.updatedAt ?? null,
        };
      });
      onData(list);
    },
    (error) => onError?.(error)
  );
}

export async function createDraftProject(
  input: DraftProjectInput
): Promise<string> {
  const firestore = requireDb();
  const docRef = await addDoc(collection(firestore, DRAFTS_COLLECTION), {
    title: input.title.trim(),
    genre: input.genre.trim(),
    progress: Math.max(0, Math.min(100, Number(input.progress) || 0)),
    stage: input.stage,
    contentHtml: input.contentHtml,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateDraftProject(
  id: string,
  input: Partial<DraftProjectInput>
): Promise<void> {
  const firestore = requireDb();
  const payload: UpdateData<DocumentData> = { updatedAt: serverTimestamp() };
  if (input.title !== undefined) payload.title = input.title.trim();
  if (input.genre !== undefined) payload.genre = input.genre.trim();
  if (input.progress !== undefined) {
    payload.progress = Math.max(0, Math.min(100, Number(input.progress) || 0));
  }
  if (input.stage !== undefined) payload.stage = input.stage;
  if (input.contentHtml !== undefined) payload.contentHtml = input.contentHtml;
  await updateDoc(doc(firestore, DRAFTS_COLLECTION, id), payload);
}

export async function deleteDraftProject(id: string): Promise<void> {
  const firestore = requireDb();
  await deleteDoc(doc(firestore, DRAFTS_COLLECTION, id));
}

// ==================== ONE-SHOT FETCHERS (getDocs / getDoc) ====================
// Prefer one-shot fetches where real-time WatchStreams are not strictly required
// to prevent Firestore 11.x WatchStream assertion crashes under Vite HMR.

export async function fetchShelves(): Promise<Shelf[]> {
  const firestore = requireDb();
  const q = query(
    collection(firestore, SHELVES_COLLECTION),
    orderBy('order', 'asc')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => {
    const data = item.data();
    return {
      id: item.id,
      name: String(data.name ?? ''),
      order: typeof data.order === 'number' ? data.order : 0,
      createdAt: data.createdAt ?? null,
    };
  });
}

export async function fetchPublishedBooks(): Promise<Book[]> {
  const firestore = requireDb();
  const q = query(
    collection(firestore, BOOKS_COLLECTION),
    where('status', '==', 'published')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs
    .map(mapBookDoc)
    .sort(
      (a, b) =>
        getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
    );
}

export async function fetchSiteNotes(): Promise<NoteDocument[] | null> {
  const firestore = requireDb();
  const snap = await getDoc(doc(firestore, SITE_CONTENT_COLLECTION, 'notes'));
  if (!snap.exists()) return null;
  const data = snap.data();
  if (!Array.isArray(data?.items) || data.items.length === 0) return null;
  return data.items.slice(0, 3).map((n, idx) => ({
    id: String(n?.id ?? `note-${idx + 1}`),
    title: String(n?.title ?? `Văn bản ${idx + 1}`),
    content: String(n?.content ?? ''),
  }));
}

export async function fetchRecords(): Promise<MusicRecord[]> {
  const firestore = requireDb();
  const snap = await getDocs(collection(firestore, RECORDS_COLLECTION));
  return snap.docs
    .map((item) => {
      const d = item.data();
      return {
        id: item.id,
        title: String(d?.title ?? ''),
        artist: String(d?.artist ?? ''),
        coverImage: String(d?.coverImage ?? ''),
        audioUrl: String(d?.audioUrl ?? ''),
        lyricsOriginal: String(d?.lyricsOriginal ?? ''),
        lyricsTranslated: String(d?.lyricsTranslated ?? ''),
        sleeveColor: String(d?.sleeveColor ?? '#5C4435'),
        createdAt: d?.createdAt ?? null,
        updatedAt: d?.updatedAt ?? null,
      };
    })
    .sort(
      (a, b) =>
        getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
    );
}

export async function fetchVinylBgm(): Promise<VinylBgmSettings | null> {
  const firestore = requireDb();
  const snap = await getDoc(doc(firestore, SETTINGS_COLLECTION, 'vinyl_bgm'));
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    title: String(d?.title ?? ''),
    artist: String(d?.artist ?? ''),
    audioUrl: String(d?.audioUrl ?? ''),
    updatedAt: d?.updatedAt ?? null,
  };
}

export async function fetchAmbienceSettings(): Promise<AmbienceSettings | null> {
  const firestore = requireDb();
  const snap = await getDoc(doc(firestore, SETTINGS_COLLECTION, 'ambience'));
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    title: String(d?.title ?? 'Mưa London'),
    youtubeUrl: String(d?.youtubeUrl ?? ''),
    videoId: String(d?.videoId ?? ''),
    updatedAt: d?.updatedAt ?? null,
  };
}

export async function saveAmbienceSettings(settings: {
  title?: string;
  youtubeUrl: string;
  videoId: string;
}): Promise<void> {
  const firestore = requireDb();
  await setDoc(
    doc(firestore, SETTINGS_COLLECTION, 'ambience'),
    {
      title: (settings.title ?? 'Mưa London').trim() || 'Mưa London',
      youtubeUrl: settings.youtubeUrl.trim(),
      videoId: settings.videoId.trim(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function fetchCharacters(): Promise<CharacterOC[]> {
  const firestore = requireDb();
  const snap = await getDocs(collection(firestore, CHARACTERS_COLLECTION));
  return snap.docs
    .map((item, idx) => {
      const d = item.data();
      return {
        id: item.id,
        name: String(d?.name ?? ''),
        epithet: String(d?.epithet ?? ''),
        avatarUrl: String(d?.avatarUrl ?? ''),
        shortSummary: String(d?.shortSummary ?? ''),
        age: String(d?.age ?? ''),
        role: String(d?.role ?? ''),
        quote: String(d?.quote ?? ''),
        profileHtml: String(d?.profileHtml ?? ''),
        order: typeof d?.order === 'number' ? d.order : idx + 1,
        createdAt: d?.createdAt ?? null,
        updatedAt: d?.updatedAt ?? null,
      };
    })
    .sort((a, b) => a.order - b.order);
}

export async function fetchDrafts(): Promise<DraftProject[]> {
  const firestore = requireDb();
  const snap = await getDocs(collection(firestore, DRAFTS_COLLECTION));
  return snap.docs
    .map((item) => {
      const d = item.data();
      const rawStage = String(d?.stage ?? 'Đang viết');
      const stage: DraftStage =
        rawStage === 'Lên ý tưởng' ||
        rawStage === 'Đang viết' ||
        rawStage === 'Đang biên tập'
          ? rawStage
          : 'Đang viết';
      return {
        id: item.id,
        title: String(d?.title ?? ''),
        genre: String(d?.genre ?? ''),
        progress: Math.max(0, Math.min(100, Number(d?.progress) || 0)),
        stage,
        contentHtml: String(d?.contentHtml ?? ''),
        createdAt: d?.createdAt ?? null,
        updatedAt: d?.updatedAt ?? null,
      };
    })
    .sort(
      (a, b) =>
        getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)
    );
}
