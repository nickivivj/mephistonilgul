import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  List,
  Maximize2,
  Minimize2,
  ScrollText,
  X,
} from 'lucide-react';
import { useShopAudio } from '../contexts/ShopAudioContext';
import { DEMO_BOOKS, DEMO_CHAPTERS, DEMO_SHELVES } from '../data/demoLibrary';
import { isFirebaseConfigured } from '../lib/firebase';
import {
  fetchPublishedBooks,
  fetchShelves,
  getPublishedBookBySlug,
  getPublishedChapters,
} from '../services/firestore';
import { sanitizeSingleWord } from '../services/dictionary';
import type { Book, Chapter, Footnote, Shelf } from '../types/library';
import { formatReadingTime } from '../utils/format';
import { paginateHtml } from '../utils/paginateHtml';
import { DictionaryPopup } from '../components/reader/DictionaryPopup';
import {
  FlipBookView,
  type BookSpreadPage,
  type TocEntry,
} from '../components/reader/FlipBookView';
import {
  FootnotePopover,
  type AnchorRect,
} from '../components/reader/FootnotePopover';
import {
  ImageLightbox,
  type LightboxImage,
} from '../components/reader/ImageLightbox';
import {
  ReaderEndSection,
  type NavAction,
} from '../components/reader/ReaderEndSection';
import { ReaderAudioMixer } from '../components/reader/ReaderAudioMixer';
import { ReaderSettingsToolbar } from '../components/reader/ReaderSettingsToolbar';
import {
  RibbonBookmark,
  type BookmarkRecord,
} from '../components/reader/RibbonBookmark';
import {
  FONT_FAMILY_CONFIG,
  FONT_SIZE_CONFIG,
  loadReaderSettings,
  READER_THEMES,
  saveReaderSettings,
  type ReaderSettings,
} from '../components/reader/readerTheme';

type ReaderLayoutMode = 'scroll' | 'flipbook';

interface SavedReadingPosition {
  scrollY: number;
  percent: number;
  pageIndex?: number;
  updatedAt: number;
}

function escapeHtml(text?: string | null): string {
  return (text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function readSavedBookmark(slugKey: string): BookmarkRecord | null {
  try {
    const raw = window.localStorage.getItem(`reading_pos_${slugKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BookmarkRecord> & {
      pageIndex?: number;
      updatedAt?: number;
    };
    if (!parsed.pinned) return null;
    const page =
      typeof parsed.page === 'number'
        ? parsed.page
        : typeof parsed.pageIndex === 'number'
          ? parsed.pageIndex
          : 0;
    const scrollY = typeof parsed.scrollY === 'number' ? parsed.scrollY : 0;
    const percent = typeof parsed.percent === 'number' ? parsed.percent : 0;
    const mode: 'flipbook' | 'scroll' =
      parsed.mode === 'scroll' ? 'scroll' : 'flipbook';
    const displayLabel =
      typeof parsed.displayLabel === 'string' && parsed.displayLabel.trim()
        ? parsed.displayLabel
        : mode === 'flipbook'
          ? `Tr. ${page + 1}`
          : `${percent}%`;
    return {
      mode,
      page,
      displayLabel,
      scrollY,
      percent,
      chapterId: parsed.chapterId,
      chapterIndex:
        typeof parsed.chapterIndex === 'number'
          ? parsed.chapterIndex
          : undefined,
      timestamp: parsed.timestamp ?? parsed.updatedAt ?? Date.now(),
      pinned: true,
    };
  } catch {
    return null;
  }
}

function readSavedPosition(key: string): SavedReadingPosition | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedReadingPosition> & {
      pinned?: boolean;
    };
    if (parsed.pinned) return null;
    const scrollY = typeof parsed.scrollY === 'number' ? parsed.scrollY : 0;
    const percent = typeof parsed.percent === 'number' ? parsed.percent : 0;
    const pageIndex =
      typeof parsed.pageIndex === 'number' ? parsed.pageIndex : undefined;
    if (percent >= 95) {
      window.localStorage.removeItem(key);
      return null;
    }
    if (percent > 20 || scrollY > 300) {
      return {
        scrollY,
        percent,
        pageIndex,
        updatedAt: parsed.updatedAt ?? Date.now(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function BookReaderPage() {
  const { slug } = useParams<{ slug: string }>();
  const { playPageFlip } = useShopAudio();

  const [book, setBook] = useState<Book | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [allBooks, setAllBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);

  const [layoutMode, setLayoutMode] = useState<ReaderLayoutMode>('flipbook');
  const [zenMode, setZenMode] = useState(false);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);

  const [tocMenuOpen, setTocMenuOpen] = useState(false);
  const [relatedDrawerOpen, setRelatedDrawerOpen] = useState(false);
  const tocMenuRef = useRef<HTMLDivElement>(null);
  const stageContainerRef = useRef<HTMLDivElement>(null);
  const bookSurfaceRef = useRef<HTMLDivElement>(null);
  const scrollArticleRef = useRef<HTMLElement>(null);

  const [bookmark, setBookmark] = useState<BookmarkRecord | null>(null);
  const [bookmarkToast, setBookmarkToast] = useState<string | null>(null);
  const [currentScrollY, setCurrentScrollY] = useState(0);
  const bookmarkToastTimerRef = useRef<number | null>(null);

  const [settings, setSettings] = useState<ReaderSettings>(() =>
    loadReaderSettings()
  );
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>(
    () => ({
      width:
        typeof window !== 'undefined'
          ? Math.min(1280, Math.max(300, window.innerWidth - 48))
          : 1120,
      height:
        typeof window !== 'undefined'
          ? Math.min(820, Math.max(360, window.innerHeight - 160))
          : 640,
    })
  );
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [scrollProgressPct, setScrollProgressPct] = useState(0);

  const [resumePrompt, setResumePrompt] = useState<SavedReadingPosition | null>(
    null
  );
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null);

  const [activeFootnote, setActiveFootnote] = useState<{
    footnote: Footnote;
    rect: AnchorRect;
  } | null>(null);

  const [selectedWord, setSelectedWord] = useState<{
    word: string;
    rect: AnchorRect;
  } | null>(null);

  const palette = READER_THEMES[settings.theme];
  const fontCfg = FONT_SIZE_CONFIG[settings.fontSize];
  const famCfg = FONT_FAMILY_CONFIG[settings.fontFamily];

  // Close TOC dropdown on outside click
  useEffect(() => {
    if (!tocMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (tocMenuRef.current && !tocMenuRef.current.contains(e.target as Node)) {
        setTocMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [tocMenuOpen]);

  // Track viewport size cleanly
  useEffect(() => {
    let rafId = 0;
    const handleResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        setViewport({
          width: window.innerWidth,
          height: window.innerHeight,
        });
      });
    };
    window.addEventListener('resize', handleResize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Keyboard shortcuts for Zen Mode (Z to toggle, Esc to exit when Lightbox isn't open)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (lightboxImage) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape' && zenMode) {
        e.preventDefault();
        setZenMode(false);
      } else if (
        (e.key === 'z' || e.key === 'Z') &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        e.preventDefault();
        setZenMode((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [zenMode, lightboxImage]);

  // Load published book by slug + published chapters + shelves + all published books (for prev/next & related)
  useEffect(() => {
    let active = true;
    setLoading(true);
    setCurrentPageIndex(0);
    setActiveChapterIdx(0);
    setScrollProgressPct(0);
    setActiveFootnote(null);
    setSelectedWord(null);
    setLightboxImage(null);
    setTocMenuOpen(false);
    setResumePrompt(null);
    window.scrollTo({ top: 0 });

    if (!slug) {
      setBook(null);
      setChapters([]);
      setLoading(false);
      return;
    }

    if (!isFirebaseConfigured) {
      const publishedDemo = DEMO_BOOKS.filter((b) => b.status === 'published');
      const demoBook = publishedDemo.find((b) => b.slug === slug) ?? null;
      setBook(demoBook);
      setChapters(demoBook ? (DEMO_CHAPTERS[demoBook.id] ?? []) : []);
      setShelves(DEMO_SHELVES);
      setAllBooks(publishedDemo);
      setLoading(false);
      return;
    }

    fetchShelves()
      .then((items) => {
        if (active) setShelves(items);
      })
      .catch(() => {});

    fetchPublishedBooks()
      .then((items) => {
        if (active) setAllBooks(items);
      })
      .catch(() => {});

    getPublishedBookBySlug(slug)
      .then(async (found) => {
        if (!active) return;
        if (!found || found.status !== 'published') {
          setBook(null);
          setChapters([]);
          setLoading(false);
          return;
        }

        let loadedChapters: Chapter[] = [];
        try {
          loadedChapters = await getPublishedChapters(found.id);
        } catch {
          loadedChapters = [];
        }

        if (!active) return;
        setBook(found);
        setChapters(loadedChapters);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setBook(null);
        setChapters([]);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const handleSettingsChange = (next: ReaderSettings) => {
    setSettings(next);
    saveReaderSettings(next);
  };

  const isMobile = viewport.width < 860;
  const isLongBook = book?.type === 'long';

  // Normalized chapters list for Truyện dài
  const effectiveChapters = useMemo<Chapter[]>(() => {
    if (!book || book.type !== 'long') return [];
    if (chapters.length > 0) return chapters;
    return [
      {
        id: 'fallback-ch-1',
        title: 'Chương 1',
        order: 1,
        content: book.content ?? '',
        footnotes: book.footnotes ?? [],
        status: 'published',
        createdAt: book.createdAt,
      },
    ];
  }, [book, chapters]);

  const currentScrollChapter = isLongBook
    ? (effectiveChapters[activeChapterIdx] ?? effectiveChapters[0] ?? null)
    : null;

  // Content & Footnotes for Scroll / Zen Mode
  const { scrollBodyHtml, scrollFootnotes } = useMemo(() => {
    if (!book) return { scrollBodyHtml: '', scrollFootnotes: [] as Footnote[] };
    const safeBookContent = book.content ?? '';
    const safeBookFootnotes = book.footnotes ?? [];
    if (book.type !== 'long') {
      const ch0Content = chapters[0]?.content ?? '';
      const ch0Footnotes = chapters[0]?.footnotes ?? [];
      const bodySource =
        chapters.length === 1 && ch0Content.trim()
          ? ch0Content
          : safeBookContent;
      const storyFootnotes =
        chapters.length === 1 && ch0Footnotes.length > 0
          ? ch0Footnotes
          : safeBookFootnotes;
      return { scrollBodyHtml: bodySource, scrollFootnotes: storyFootnotes };
    }
    const ch = currentScrollChapter;
    return {
      scrollBodyHtml: ch?.content ?? safeBookContent,
      scrollFootnotes: ch?.footnotes ?? safeBookFootnotes,
    };
  }, [book, chapters, currentScrollChapter]);

  // Storage key for Resume Reading (`reading_pos_${slug}` or `reading_pos_${slug}_${chapterId}`)
  const readingStorageKey = useMemo(() => {
    if (!slug) return '';
    if (isLongBook && currentScrollChapter?.id && layoutMode === 'scroll') {
      return `reading_pos_${slug}_${currentScrollChapter.id}`;
    }
    return `reading_pos_${slug}`;
  }, [slug, isLongBook, currentScrollChapter?.id, layoutMode]);

  // Check for saved ribbon bookmark & resume position whenever slug/chapter/mode loads
  useEffect(() => {
    if (loading || !book || !slug) return;
    const pinnedRecord = readSavedBookmark(slug);
    setBookmark(pinnedRecord);
    if (pinnedRecord) {
      setResumePrompt(null);
      return;
    }
    if (readingStorageKey) {
      const saved = readSavedPosition(readingStorageKey);
      setResumePrompt(saved);
    }
  }, [loading, book, slug, readingStorageKey]);

  const showBookmarkToast = useCallback((msg: string) => {
    setBookmarkToast(msg);
    if (bookmarkToastTimerRef.current !== null) {
      window.clearTimeout(bookmarkToastTimerRef.current);
    }
    bookmarkToastTimerRef.current = window.setTimeout(() => {
      setBookmarkToast(null);
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (bookmarkToastTimerRef.current !== null) {
        window.clearTimeout(bookmarkToastTimerRef.current);
      }
    };
  }, []);

  // Debounced (300ms) scroll tracking & auto-clear at >= 95% (never overwrites a pinned Ribbon Bookmark)
  useEffect(() => {
    if (loading || !book || !readingStorageKey) return;
    if (layoutMode !== 'scroll' && !zenMode) return;

    let timerId: number | null = null;

    const persistScroll = () => {
      const docEl = document.documentElement;
      const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
      const y = Math.max(0, Math.round(window.scrollY));
      const pct = Math.min(100, Math.round((y / maxScroll) * 100));
      setCurrentScrollY(y);
      setScrollProgressPct(pct);

      // Do not overwrite user's explicitly pinned Ribbon Bookmark
      if (bookmark?.pinned) return;

      try {
        if (pct >= 95) {
          window.localStorage.removeItem(readingStorageKey);
          setResumePrompt(null);
        } else if (pct > 5 || y > 120) {
          const payload: SavedReadingPosition = {
            scrollY: y,
            percent: pct,
            updatedAt: Date.now(),
          };
          window.localStorage.setItem(
            readingStorageKey,
            JSON.stringify(payload)
          );
        }
      } catch {
        // Ignore storage quota errors
      }
    };

    const handleScroll = () => {
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(persistScroll, 300);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [loading, book, readingStorageKey, layoutMode, zenMode, bookmark?.pinned]);

  // Observe actual live dimensions of the 2-page spread container via ResizeObserver
  // so pagination re-calculates automatically & accurately on every window resize!
  useEffect(() => {
    if (layoutMode !== 'flipbook' || zenMode) return;
    const el = stageContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    let timerId: number | null = null;
    const applySize = (w: number, h: number) => {
      const nw = Math.floor(w);
      const nh = Math.floor(h);
      if (nw < 120 || nh < 120) return;
      setStageSize((prev) =>
        Math.abs(prev.width - nw) > 2 || Math.abs(prev.height - nh) > 2
          ? { width: nw, height: nh }
          : prev
      );
    };

    // Initial synchronous measure on mount/mode switch
    const rect = el.getBoundingClientRect();
    applySize(rect.width, rect.height);

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => applySize(width, height), 60);
    });

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [layoutMode, zenMode, loading, book]);

  // Calculate exact book page geometry directly from ResizeObserver-measured stage container
  const { pageWidth, pageHeight, proseWidth, proseHeight } = useMemo(() => {
    const availW = Math.max(280, stageSize.width);
    const availH = Math.max(300, stageSize.height);

    if (isMobile) {
      const w = Math.min(560, Math.max(260, availW - 4));
      const h = Math.max(300, availH - 4);
      return {
        pageWidth: Math.floor(w),
        pageHeight: Math.floor(h),
        proseWidth: Math.max(200, Math.floor(w - 48)),
        proseHeight: Math.max(180, Math.floor(h - 112)),
      };
    }

    // Desktop 2-page spread: subtract 104px for the left/right flip arrows so pages never clip
    const usableSpreadW = Math.max(560, availW - 104);
    const singleW = Math.floor(usableSpreadW / 2);
    const singleH = Math.floor(availH - 4);

    return {
      pageWidth: Math.max(280, singleW),
      pageHeight: Math.max(300, singleH),
      proseWidth: Math.max(196, singleW - 92), // 46px left + 46px right padding
      proseHeight: Math.max(180, singleH - 134), // header + running footer + vertical padding
    };
  }, [stageSize.width, stageSize.height, isMobile]);

  // Build paginated pages, TOC entries, and scoped footnotes map (used in FlipBook mode)
  const { pages, tocEntries, allFootnotes } = useMemo<{
    pages: BookSpreadPage[];
    tocEntries: TocEntry[];
    allFootnotes: Footnote[];
  }>(() => {
    if (!book || layoutMode !== 'flipbook') {
      return { pages: [], tocEntries: [], allFootnotes: scrollFootnotes };
    }

    // 1) TRUYỆN NGẮN (short): open directly into Page 1
    if (book.type !== 'long') {
      const storyHeader = `
        <h1>${escapeHtml(book.title)}</h1>
        ${
          book.subtitle
            ? `<p style="opacity:0.68;font-style:italic;margin-bottom:1.2em;">${escapeHtml(book.subtitle)}</p>`
            : ''
        }
        <hr />
      `;
      const htmlPages = paginateHtml(`${storyHeader}\n${scrollBodyHtml}`, {
        width: proseWidth,
        height: proseHeight,
        fontSizePx: fontCfg.px,
        lineHeight: fontCfg.lineHeight,
        fontFamily: famCfg.css,
      });

      const list: BookSpreadPage[] = htmlPages.map((html, i) => ({
        kind: 'content',
        html,
        pageNumber: i + 1,
        chapterTitle: book.title,
      }));

      if (!isMobile && list.length % 2 === 1) {
        list.push({ kind: 'end' });
      }

      return { pages: list, tocEntries: [], allFootnotes: scrollFootnotes };
    }

    // 2) TRUYỆN DÀI (long): Cover + Mục lục chương + chapter pagination
    const list: BookSpreadPage[] = [
      { kind: 'cover' },
      { kind: 'toc', tocEntries: [] },
    ];
    const entries: TocEntry[] = [];
    const mergedFootnotes: Footnote[] = [];
    let contentPageNumber = 1;

    effectiveChapters.forEach((ch, chIdx) => {
      const orderNum = ch.order || chIdx + 1;
      const startPageIndex = list.length;
      const startDisplayNum = contentPageNumber;

      entries.push({
        chapterId: ch.id,
        order: orderNum,
        title: ch.title || `Chương ${orderNum}`,
        pageIndex: startPageIndex,
        displayPageNumber: startDisplayNum,
      });

      const scopedBody = (ch?.content ?? '').replace(
        /data-footnote-id="([^"]+)"/g,
        `data-footnote-id="${ch.id}__$1"`
      );
      (ch?.footnotes ?? []).forEach((fn) => {
        mergedFootnotes.push({
          ...fn,
          id: `${ch.id}__${fn.id}`,
        });
      });

      const chapterBanner = `
        <p style="font-family:'Inter',sans-serif;font-size:0.68em;letter-spacing:0.2em;text-transform:uppercase;opacity:0.58;margin-bottom:0.35em;">
          Chương ${orderNum}
        </p>
        <h2>${escapeHtml(ch.title || `Chương ${orderNum}`)}</h2>
      `;

      const chPages = paginateHtml(`${chapterBanner}\n${scopedBody}`, {
        width: proseWidth,
        height: proseHeight,
        fontSizePx: fontCfg.px,
        lineHeight: fontCfg.lineHeight,
        fontFamily: famCfg.css,
      });

      chPages.forEach((html) => {
        list.push({
          kind: 'content',
          html,
          pageNumber: contentPageNumber,
          chapterTitle: `Chương ${orderNum} · ${ch.title || ''}`.trim(),
        });
        contentPageNumber += 1;
      });
    });

    list[1] = { kind: 'toc', tocEntries: entries };
    if (!isMobile && list.length % 2 === 0) {
      list.push({ kind: 'end' });
    }

    return {
      pages: list,
      tocEntries: entries,
      allFootnotes: mergedFootnotes,
    };
  }, [
    book,
    layoutMode,
    effectiveChapters,
    scrollBodyHtml,
    scrollFootnotes,
    proseWidth,
    proseHeight,
    fontCfg.px,
    fontCfg.lineHeight,
    famCfg.css,
    isMobile,
  ]);

  // Keep flipbook page index within bounds after re-pagination
  useEffect(() => {
    if (pages.length > 0 && currentPageIndex >= pages.length) {
      setCurrentPageIndex(pages.length - 1);
    }
  }, [pages.length, currentPageIndex]);

  // Save FlipBook reading progress too (only when no explicit Ribbon Bookmark is pinned)
  useEffect(() => {
    if (
      layoutMode !== 'flipbook' ||
      zenMode ||
      !readingStorageKey ||
      pages.length <= 1 ||
      bookmark?.pinned
    ) {
      return;
    }
    const pct = Math.round((currentPageIndex / (pages.length - 1)) * 100);
    try {
      if (pct >= 95) {
        window.localStorage.removeItem(readingStorageKey);
        setResumePrompt(null);
      } else if (pct > 10) {
        const payload: SavedReadingPosition = {
          scrollY: 0,
          percent: pct,
          pageIndex: currentPageIndex,
          updatedAt: Date.now(),
        };
        window.localStorage.setItem(readingStorageKey, JSON.stringify(payload));
      }
    } catch {
      // Ignore storage errors
    }
  }, [
    layoutMode,
    zenMode,
    readingStorageKey,
    currentPageIndex,
    pages.length,
    bookmark?.pinned,
  ]);

  const handlePageChange = (nextIndex: number, playSfx = false) => {
    if (playSfx && nextIndex !== currentPageIndex) {
      playPageFlip();
    }
    setCurrentPageIndex(nextIndex);
    setActiveFootnote(null);
    setSelectedWord(null);
  };

  const handleJumpToChapter = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= effectiveChapters.length) return;
      playPageFlip();
      setActiveChapterIdx(idx);
      setActiveFootnote(null);
      setSelectedWord(null);
      setTocMenuOpen(false);
      if (layoutMode === 'flipbook') {
        const entry = tocEntries[idx];
        if (entry) {
          setCurrentPageIndex(entry.pageIndex);
        }
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [effectiveChapters.length, layoutMode, tocEntries, playPageFlip]
  );

  const handleResumeReading = () => {
    if (!resumePrompt) return;
    if (layoutMode === 'flipbook' && !zenMode && typeof resumePrompt.pageIndex === 'number') {
      const clamped = Math.max(
        0,
        Math.min(resumePrompt.pageIndex, Math.max(0, pages.length - 1))
      );
      setCurrentPageIndex(clamped);
    } else {
      const docEl = document.documentElement;
      const maxScroll = Math.max(0, docEl.scrollHeight - window.innerHeight);
      const targetY =
        resumePrompt.scrollY > 0
          ? Math.min(resumePrompt.scrollY, maxScroll)
          : Math.round((resumePrompt.percent / 100) * maxScroll);
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    }
    setResumePrompt(null);
  };

  const handleFootnoteClick = useCallback(
    (
      footnoteId: string | null,
      footnoteNumber: number,
      rect: AnchorRect
    ) => {
      const list = layoutMode === 'flipbook' && !zenMode ? allFootnotes : scrollFootnotes;
      const found =
        (footnoteId ? list.find((fn) => fn.id === footnoteId) : undefined) ??
        list.find((fn) => fn.number === footnoteNumber);

      if (!found) return;
      setSelectedWord(null);
      setActiveFootnote({ footnote: found, rect });
    },
    [allFootnotes, scrollFootnotes, layoutMode, zenMode]
  );

  const handleWordSelect = useCallback((word: string, rect: AnchorRect) => {
    setActiveFootnote(null);
    setSelectedWord({ word, rect });
  }, []);

  const handleImageClick = useCallback((src: string, alt: string) => {
    setActiveFootnote(null);
    setSelectedWord(null);
    setLightboxImage({ src, alt });
  }, []);

  // Delegated click handler inside Scroll / Zen article container (Images + Footnotes)
  const handleArticleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;

    if (target?.tagName === 'IMG' && target.closest('.reader-prose')) {
      const img = target as HTMLImageElement;
      if (img.src) {
        e.stopPropagation();
        handleImageClick(img.src, img.alt || '');
        return;
      }
    }

    const supEl = target?.closest?.('sup[data-footnote-ref]');
    if (!supEl) return;
    e.stopPropagation();
    const fnId = supEl.getAttribute('data-footnote-id');
    const rawNum = supEl.getAttribute('data-footnote-number');
    const parsedNum = rawNum ? Number.parseInt(rawNum, 10) : 1;
    const rect = supEl.getBoundingClientRect();
    handleFootnoteClick(fnId, Number.isNaN(parsedNum) ? 1 : parsedNum, {
      top: rect.top,
      bottom: rect.bottom,
      left: rect.left,
      width: rect.width,
    });
  };

  // Text selection listener inside Scroll / Zen article container (Dictionary Lookup)
  const handleArticleSelection = () => {
    window.setTimeout(() => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;

      const singleWord = sanitizeSingleWord(sel.toString());
      if (!singleWord) return;

      const range = sel.getRangeAt(0);
      const ancestor =
        range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
          ? (range.commonAncestorContainer as HTMLElement)
          : range.commonAncestorContainer.parentElement;

      if (!ancestor?.closest?.('.reader-prose')) return;

      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;

      handleWordSelect(singleWord, {
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        width: rect.width,
      });
    }, 10);
  };

  const shelfName = useMemo(() => {
    if (!book?.shelfId) return undefined;
    return shelves.find((s) => s.id === book.shelfId)?.name;
  }, [book?.shelfId, shelves]);

  // Previous / Next book & Top 3 Related Books ("Có thể bạn cũng thích")
  const { prevBook, nextBook, relatedBooks } = useMemo(() => {
    if (!book || allBooks.length === 0) {
      return {
        prevBook: null as Book | null,
        nextBook: null as Book | null,
        relatedBooks: [] as Book[],
      };
    }

    const currentIdx = allBooks.findIndex((b) => b.id === book.id);
    const prev =
      currentIdx > 0 ? allBooks[currentIdx - 1] : null;
    const next =
      currentIdx >= 0 && currentIdx < allBooks.length - 1
        ? allBooks[currentIdx + 1]
        : null;

    const candidates = allBooks
      .filter((b) => b.id !== book.id && b.status === 'published')
      .map((b) => {
        let score = 0;
        if (book.shelfId && b.shelfId === book.shelfId) score += 3;
        if (b.type === book.type) score += 2;
        return { book: b, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((item) => item.book);

    return { prevBook: prev, nextBook: next, relatedBooks: candidates };
  }, [book, allBooks]);

  // Determine current chapter index for FlipBook mode too
  const activeFlipChapterIdx = useMemo(() => {
    if (tocEntries.length === 0) return 0;
    let foundIdx = 0;
    tocEntries.forEach((entry, i) => {
      if (currentPageIndex >= entry.pageIndex) {
        foundIdx = i;
      }
    });
    return foundIdx;
  }, [tocEntries, currentPageIndex]);

  const effectiveActiveChapterIdx =
    layoutMode === 'flipbook' && !zenMode ? activeFlipChapterIdx : activeChapterIdx;

  // Compute Prev / Next navigation actions (Chapters first for Truyện dài, then Books!)
  const { prevAction, nextAction } = useMemo<{
    prevAction: NavAction | null;
    nextAction: NavAction | null;
  }>(() => {
    let prev: NavAction | null = null;
    let next: NavAction | null = null;

    if (isLongBook && effectiveChapters.length > 1) {
      if (effectiveActiveChapterIdx > 0) {
        const ch = effectiveChapters[effectiveActiveChapterIdx - 1];
        prev = {
          label: 'Chương trước',
          sublabel: ch.title || `Chương ${ch.order || effectiveActiveChapterIdx}`,
          onClick: () => handleJumpToChapter(effectiveActiveChapterIdx - 1),
        };
      } else if (prevBook) {
        prev = {
          label: 'Bài trước',
          sublabel: prevBook.title,
          to: `/book/${prevBook.slug}`,
        };
      }

      if (effectiveActiveChapterIdx < effectiveChapters.length - 1) {
        const ch = effectiveChapters[effectiveActiveChapterIdx + 1];
        next = {
          label: 'Chương sau',
          sublabel:
            ch.title || `Chương ${ch.order || effectiveActiveChapterIdx + 2}`,
          onClick: () => handleJumpToChapter(effectiveActiveChapterIdx + 1),
        };
      } else if (nextBook) {
        next = {
          label: 'Bài tiếp theo',
          sublabel: nextBook.title,
          to: `/book/${nextBook.slug}`,
        };
      }
    } else {
      if (prevBook) {
        prev = {
          label: 'Bài trước',
          sublabel: prevBook.title,
          to: `/book/${prevBook.slug}`,
        };
      }
      if (nextBook) {
        next = {
          label: 'Bài tiếp theo',
          sublabel: nextBook.title,
          to: `/book/${nextBook.slug}`,
        };
      }
    }

    return { prevAction: prev, nextAction: next };
  }, [
    isLongBook,
    effectiveChapters,
    effectiveActiveChapterIdx,
    prevBook,
    nextBook,
    handleJumpToChapter,
  ]);

  useEffect(() => {
    if (book) {
      document.title = `${book.title} — mephistonilgul`;
    } else {
      document.title = 'mephistonilgul — Thư viện & Đọc sách';
    }
  }, [book]);

  // MUST stay above all early returns to satisfy React's Rules of Hooks
  const isBookmarkPinnedHere = useMemo(() => {
    if (!bookmark?.pinned) return false;
    if (layoutMode === 'flipbook') {
      if (bookmark.mode !== 'flipbook') return false;
      if (isMobile) {
        return bookmark.page === currentPageIndex;
      }
      // On desktop 2-page spread, consider pinned if bookmark falls on either visible page
      if (isLongBook) {
        if (bookmark.page === 0) return currentPageIndex === 0;
        if (currentPageIndex === 0) return false;
        return (
          Math.floor((bookmark.page - 1) / 2) ===
          Math.floor((currentPageIndex - 1) / 2)
        );
      }
      return Math.floor(bookmark.page / 2) === Math.floor(currentPageIndex / 2);
    }

    // Scroll mode: same chapter & close to bookmarked scrollY
    if (bookmark.mode !== 'scroll') return false;
    if (isLongBook && bookmark.chapterId !== currentScrollChapter?.id) {
      return false;
    }
    return Math.abs(currentScrollY - bookmark.scrollY) <= 180;
  }, [
    bookmark,
    layoutMode,
    isMobile,
    isLongBook,
    currentPageIndex,
    currentScrollChapter?.id,
    currentScrollY,
  ]);

  if (loading) {
    return (
      <div
        style={{ backgroundColor: palette.outerBg, color: palette.paperText }}
        className="flex min-h-screen items-center justify-center"
      >
        <div className="flex flex-col items-center gap-3 text-sm opacity-75">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-current/25 border-t-current" />
          <span>Đang mở sách...</span>
        </div>
      </div>
    );
  }

  if (!book) {
    return (
      <div
        style={{ backgroundColor: palette.outerBg, color: palette.paperText }}
        className="flex min-h-screen flex-col items-center justify-center px-6 text-center"
      >
        <div
          style={{
            backgroundColor: palette.paperBg,
            borderColor: palette.borderColor,
          }}
          className="max-w-md rounded-2xl border p-8 shadow-lg"
        >
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-600">
            <BookOpen className="h-6 w-6" />
          </div>
          <h1 className="font-display text-3xl font-semibold">
            Không tìm thấy cuốn sách
          </h1>
          <p
            style={{ color: palette.mutedText }}
            className="mt-2 text-sm leading-relaxed"
          >
            Cuốn sách này không tồn tại hoặc đang ở trạng thái Nháp chưa được
            xuất bản.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-stone-900 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-stone-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Quay về Thư viện
          </Link>
        </div>
      </div>
    );
  }

  const totalPages = pages.length;
  const flipProgressPct =
    totalPages <= 1
      ? 100
      : Math.round((currentPageIndex / (totalPages - 1)) * 100);

  const displayPageLabel = (() => {
    if (isLongBook && currentPageIndex === 0) {
      return `Bìa · 1 / ${totalPages}`;
    }
    if (!isMobile && currentPageIndex < totalPages - 1) {
      return `Trang ${currentPageIndex + 1}–${currentPageIndex + 2} / ${totalPages}`;
    }
    return `Trang ${currentPageIndex + 1} / ${totalPages}`;
  })();

  // ==================== ZEN / FOCUS MODE VIEW ====================
  if (zenMode) {
    return (
      <div
        style={{
          backgroundColor: palette.paperBg,
          color: palette.paperText,
          ['--reader-fn-bg' as string]: palette.footnoteBg,
          ['--reader-fn-border' as string]: palette.footnoteBorder,
          ['--reader-fn-text' as string]: palette.footnoteText,
        }}
        className="min-h-screen w-full transition-colors duration-300"
      >
        {/* Subtle Translucent Floating Exit Zen Mode Button */}
        <button
          type="button"
          onClick={() => setZenMode(false)}
          style={{
            backgroundColor: palette.chromeBg,
            borderColor: palette.borderColor,
            color: palette.paperText,
          }}
          className="fixed right-5 top-5 z-40 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-sans text-xs opacity-40 shadow-sm backdrop-blur-md transition duration-200 hover:opacity-100"
          title="Thoát Chế độ Tập trung (Esc hoặc Z)"
        >
          <Minimize2 className="h-3.5 w-3.5" />
          <span>Thoát Zen</span>
        </button>

        {/* Centered Pure Distraction-Free Article Canvas (max-width: 720px) */}
        <article
          onClick={handleArticleClick}
          onMouseUp={handleArticleSelection}
          onTouchEnd={handleArticleSelection}
          className="mx-auto w-full max-w-[720px] px-6 py-16 sm:px-10 sm:py-24"
        >
          <header className="mb-10 text-center">
            {isLongBook && currentScrollChapter && (
              <p
                style={{ color: palette.mutedText }}
                className="mb-2 font-sans text-[11px] uppercase tracking-[0.22em]"
              >
                {book.title} · Chương{' '}
                {currentScrollChapter.order || activeChapterIdx + 1}
              </p>
            )}
            <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">
              {isLongBook && currentScrollChapter
                ? currentScrollChapter.title ||
                  `Chương ${currentScrollChapter.order || activeChapterIdx + 1}`
                : book.title}
            </h1>
            {!isLongBook && book.subtitle && (
              <p
                style={{ color: palette.mutedText }}
                className="mt-3 font-serif text-base italic"
              >
                {book.subtitle}
              </p>
            )}
          </header>

          <div
            className="reader-prose"
            style={{
              fontSize: `${fontCfg.px}px`,
              lineHeight: fontCfg.lineHeight,
              fontFamily: famCfg.css,
            }}
            dangerouslySetInnerHTML={{ __html: scrollBodyHtml }}
          />
        </article>

        <ImageLightbox
          image={lightboxImage}
          onClose={() => setLightboxImage(null)}
        />

        {activeFootnote && (
          <FootnotePopover
            footnote={activeFootnote.footnote}
            anchorRect={activeFootnote.rect}
            theme={settings.theme}
            onClose={() => setActiveFootnote(null)}
          />
        )}

        {selectedWord && (
          <DictionaryPopup
            word={selectedWord.word}
            anchorRect={selectedWord.rect}
            theme={settings.theme}
            onClose={() => setSelectedWord(null)}
          />
        )}
      </div>
    );
  }

  const handlePinBookmarkHere = () => {
    if (!slug) return;
    const isFlip = layoutMode === 'flipbook';
    const currentY = isFlip ? 0 : Math.max(0, Math.round(window.scrollY));
    const docEl = document.documentElement;
    const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
    const liveScrollPct = Math.min(100, Math.round((currentY / maxScroll) * 100));
    const pct = isFlip ? flipProgressPct : liveScrollPct;
    const activeCh = isLongBook
      ? effectiveChapters[effectiveActiveChapterIdx] ?? null
      : null;

    const displayLabel = isFlip
      ? isLongBook && currentPageIndex === 0
        ? 'Bìa'
        : `Tr. ${currentPageIndex + 1}`
      : activeCh
        ? `Ch. ${activeCh.order || effectiveActiveChapterIdx + 1} · ${liveScrollPct}%`
        : `${liveScrollPct}%`;

    const record: BookmarkRecord = {
      mode: layoutMode,
      page: currentPageIndex,
      displayLabel,
      scrollY: currentY,
      percent: pct,
      chapterId: activeCh?.id,
      chapterIndex: activeCh ? effectiveActiveChapterIdx : undefined,
      timestamp: Date.now(),
      pinned: true,
    };

    try {
      window.localStorage.setItem(
        `reading_pos_${slug}`,
        JSON.stringify(record)
      );
    } catch {
      // Ignore storage quota errors
    }

    setBookmark(record);
    setResumePrompt(null);
    setCurrentScrollY(currentY);
    playPageFlip();
    showBookmarkToast(
      isFlip
        ? `Đã kẹp bookmark ở trang ${currentPageIndex + 1}`
        : `Đã kẹp bookmark (${displayLabel})`
    );
  };

  const handleUnpinBookmark = () => {
    if (!slug) return;
    try {
      window.localStorage.removeItem(`reading_pos_${slug}`);
    } catch {
      // Ignore storage errors
    }
    setBookmark(null);
    playPageFlip();
    showBookmarkToast('Đã gỡ bookmark');
  };

  const handleJumpToBookmark = () => {
    if (!bookmark) return;
    playPageFlip();
    if (bookmark.mode === 'flipbook') {
      if (layoutMode !== 'flipbook') {
        setLayoutMode('flipbook');
      }
      const targetPage = Math.max(
        0,
        Math.min(bookmark.page, Math.max(0, pages.length - 1))
      );
      // Delay slight tick if switching from scroll -> flipbook so pages mount first
      if (layoutMode !== 'flipbook') {
        window.setTimeout(() => setCurrentPageIndex(bookmark.page), 60);
      } else {
        setCurrentPageIndex(targetPage);
      }
    } else {
      if (layoutMode !== 'scroll') {
        setLayoutMode('scroll');
      }
      if (
        isLongBook &&
        typeof bookmark.chapterIndex === 'number' &&
        bookmark.chapterIndex >= 0 &&
        bookmark.chapterIndex < effectiveChapters.length
      ) {
        setActiveChapterIdx(bookmark.chapterIndex);
      }
      window.setTimeout(() => {
        window.scrollTo({ top: bookmark.scrollY, behavior: 'smooth' });
        setCurrentScrollY(bookmark.scrollY);
      }, layoutMode !== 'scroll' ? 90 : 20);
    }
  };

  const isFlipLayout = layoutMode === 'flipbook';

  return (
    <div
      style={{
        backgroundColor: palette.outerBg,
        color: palette.paperText,
        ['--reader-fn-bg' as string]: palette.footnoteBg,
        ['--reader-fn-border' as string]: palette.footnoteBorder,
        ['--reader-fn-text' as string]: palette.footnoteText,
      }}
      className={`reader-root flex w-full flex-col transition-colors duration-300 ${
        isFlipLayout ? 'h-[100dvh] overflow-hidden' : 'min-h-[100dvh]'
      }`}
    >
      {/* Top Reading Progress Hairline (Scroll Mode) */}
      {layoutMode === 'scroll' && (
        <div className="fixed inset-x-0 top-0 z-40 h-[2px] bg-transparent">
          <div
            className="h-full bg-[#B8924F] transition-[width] duration-150"
            style={{ width: `${scrollProgressPct}%` }}
          />
        </div>
      )}

      {/* Top Minimalist Victorian Reading Header (mobile-friendly compact controls) */}
      <header
        style={{
          backgroundColor: palette.chromeBg,
          borderColor: palette.borderColor,
        }}
        className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b px-2.5 backdrop-blur-md sm:px-6"
      >
        <Link
          to="/"
          style={{ color: palette.paperText }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-medium transition hover:opacity-75 sm:gap-2 sm:px-2.5"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Quay về Thư viện</span>
        </Link>

        <div className="min-w-0 flex-1 px-1 text-center sm:px-3">
          <p className="truncate font-display text-base font-semibold leading-tight sm:text-lg">
            {book.title}
          </p>
          <p
            style={{ color: palette.mutedText }}
            className="hidden text-[10px] uppercase tracking-[0.14em] sm:block"
          >
            mephistonilgul ·{' '}
            {isLongBook
              ? `Truyện dài (${effectiveChapters.length} chương)`
              : 'Truyện ngắn'}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {/* Reading Mode Toggle (Scroll Editorial vs 3D FlipBook) */}
          <button
            type="button"
            onClick={() =>
              setLayoutMode((prev) =>
                prev === 'scroll' ? 'flipbook' : 'scroll'
              )
            }
            style={{
              borderColor: palette.borderColor,
              color: palette.paperText,
            }}
            className="inline-flex items-center gap-1.5 rounded-full border px-2 py-1.5 text-xs font-medium transition hover:opacity-80 sm:px-3"
            title={
              layoutMode === 'scroll'
                ? 'Chuyển sang chế độ Lật trang 3D'
                : 'Chuyển sang chế độ Cuộn đọc'
            }
          >
            {layoutMode === 'scroll' ? (
              <>
                <BookOpenText className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Lật trang 3D</span>
              </>
            ) : (
              <>
                <ScrollText className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Cuộn đọc</span>
              </>
            )}
          </button>

          {/* Quick Chapter Jump Menu for Truyện dài */}
          {isLongBook && effectiveChapters.length > 0 && (
            <div ref={tocMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setTocMenuOpen((prev) => !prev)}
                style={{
                  borderColor: palette.borderColor,
                  color: palette.paperText,
                }}
                className="inline-flex items-center gap-1.5 rounded-full border px-2 py-1.5 text-xs font-medium transition hover:opacity-80 sm:px-3"
                aria-label="Mục lục chương"
              >
                <List className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Mục lục</span>
              </button>

              {tocMenuOpen && (
                <div
                  style={{
                    backgroundColor: palette.popoverBg,
                    borderColor: palette.popoverBorder,
                    color: palette.paperText,
                  }}
                  className="animate-popover-in fixed inset-x-3 top-16 z-50 mx-auto max-h-80 max-w-sm overflow-y-auto rounded-2xl border p-3 shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:mx-0 sm:w-72"
                >
                  <p
                    style={{ color: palette.mutedText }}
                    className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-[0.18em]"
                  >
                    Nhảy nhanh đến chương
                  </p>
                  <div className="space-y-0.5">
                    {effectiveChapters.map((ch, idx) => {
                      const isCurrent = effectiveActiveChapterIdx === idx;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => handleJumpToChapter(idx)}
                          className={`flex w-full items-baseline justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                            isCurrent
                              ? 'bg-amber-600/15 font-semibold'
                              : 'hover:bg-black/5'
                          }`}
                        >
                          <span className="truncate font-serif text-[13.5px]">
                            <span
                              style={{ color: palette.mutedText }}
                              className="mr-1.5 font-sans text-[10px]"
                            >
                              {String(ch.order || idx + 1).padStart(2, '0')}
                            </span>
                            {ch.title || `Chương ${ch.order || idx + 1}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Zen / Focus Mode Button */}
          <button
            type="button"
            onClick={() => setZenMode(true)}
            style={{
              borderColor: palette.borderColor,
              color: palette.paperText,
            }}
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition hover:opacity-80 sm:px-3"
            title="Chế độ Tập trung / Zen Mode (Phím Z)"
            aria-label="Bật chế độ Tập trung (Zen Mode)"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Tập trung</span>
          </button>

          {/* Reader Audio Mixer (Gramophone BGM + London Rain Ambience + Page Flip SFX) */}
          <ReaderAudioMixer theme={settings.theme} />

          <ReaderSettingsToolbar
            settings={settings}
            onChange={handleSettingsChange}
          />
        </div>
      </header>

      {/* ==================== MAIN READING STAGE ==================== */}
      {layoutMode === 'scroll' ? (
        <main className="flex-1 px-4 pb-6 pt-8 sm:px-6 sm:pt-12">
          <article
            ref={scrollArticleRef}
            style={{
              backgroundColor: palette.paperBg,
              borderColor: palette.borderColor,
              color: palette.paperText,
            }}
            className="relative mx-auto w-full max-w-[780px] rounded-sm border px-6 py-10 shadow-[0_14px_42px_rgba(18,12,8,0.1)] sm:px-14 sm:py-14"
            onClick={handleArticleClick}
            onMouseUp={handleArticleSelection}
            onTouchEnd={handleArticleSelection}
          >
            {/* Interactive Victorian Burgundy Ribbon Bookmark on Scroll Paper Edge */}
            <RibbonBookmark
              theme={settings.theme}
              bookmark={bookmark}
              isPinnedHere={isBookmarkPinnedHere}
              dropZoneRef={scrollArticleRef}
              onPinHere={handlePinBookmarkHere}
              onUnpin={handleUnpinBookmark}
              onJumpToBookmark={handleJumpToBookmark}
            />
            {/* Victorian Classic Book / Chapter Header */}
            <header
              style={{ borderColor: palette.borderColor }}
              className="mb-10 border-b pb-8 text-center"
            >
              <p
                style={{ color: palette.mutedText }}
                className="font-sans text-[10px] font-medium uppercase tracking-[0.22em]"
              >
                {shelfName ? `${shelfName} · ` : ''}
                {isLongBook
                  ? `Truyện dài · Chương ${currentScrollChapter?.order || activeChapterIdx + 1} / ${effectiveChapters.length}`
                  : 'Truyện ngắn'}
              </p>

              <h1 className="mt-3 font-display text-3xl font-semibold leading-tight sm:text-5xl">
                {book.title}
              </h1>

              {book.subtitle && (
                <p
                  style={{ color: palette.mutedText }}
                  className="mx-auto mt-3 max-w-xl font-serif text-base italic leading-relaxed"
                >
                  {book.subtitle}
                </p>
              )}

              {isLongBook && currentScrollChapter && (
                <div className="mt-5 inline-flex items-center gap-2 border-y border-current/20 px-4 py-1.5 font-display text-xl font-medium">
                  <span>
                    {currentScrollChapter.title ||
                      `Chương ${currentScrollChapter.order || activeChapterIdx + 1}`}
                  </span>
                </div>
              )}

              <div
                style={{ color: palette.mutedText }}
                className="mt-4 flex items-center justify-center gap-3 font-sans text-[11px]"
              >
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatReadingTime(scrollBodyHtml)}
                </span>
                <span>·</span>
                <span>Bôi đen 1 từ để tra từ điển · Bấm ảnh để phóng to</span>
              </div>

              {book.coverImage && (!isLongBook || activeChapterIdx === 0) && (
                <div className="mt-7 overflow-hidden rounded-sm">
                  <img
                    src={book.coverImage}
                    alt={book.title}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleImageClick(book.coverImage, book.title);
                    }}
                    className="mx-auto max-h-80 w-auto cursor-zoom-in rounded-sm border border-black/10 object-cover shadow-md transition hover:scale-[1.01]"
                  />
                </div>
              )}
            </header>

            {/* Long-form Formatted Content (preserves Tiptap text-align, footnotes, images) */}
            <div
              className="reader-prose"
              style={{
                fontSize: `${fontCfg.px}px`,
                lineHeight: fontCfg.lineHeight,
                fontFamily: famCfg.css,
              }}
              dangerouslySetInnerHTML={{ __html: scrollBodyHtml }}
            />
          </article>
        </main>
      ) : (
        /* Grand Open 2-Page 3D FlipBook Stage (locked 100dvh flex-1 + pinned shrink-0 footer) */
        <>
          <main className="flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden p-2 sm:p-4 md:p-6">
            <div
              ref={stageContainerRef}
              className="relative flex h-full max-h-[820px] w-full max-w-[1280px] items-center justify-center overflow-hidden"
            >
              <FlipBookView
                book={book}
                shelfName={shelfName}
                showCoverSpread={isLongBook}
                pages={pages}
                pageWidth={pageWidth}
                pageHeight={pageHeight}
                isMobile={isMobile}
                currentPageIndex={currentPageIndex}
                settings={settings}
                onPageChange={(idx) => handlePageChange(idx, false)}
                onFootnoteClick={handleFootnoteClick}
                onWordSelect={handleWordSelect}
                onImageClick={handleImageClick}
                onPageFlipSound={playPageFlip}
              />

              {/* Exact Book-Aligned Ribbon Bookmark Overlay (sits flush on top-right edge of open book) */}
              <div
                ref={bookSurfaceRef}
                style={{
                  width: `${isMobile ? pageWidth : pageWidth * 2}px`,
                  height: `${pageHeight}px`,
                }}
                className="pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2"
              >
                <RibbonBookmark
                  theme={settings.theme}
                  bookmark={bookmark}
                  isPinnedHere={isBookmarkPinnedHere}
                  dropZoneRef={bookSurfaceRef}
                  onPinHere={handlePinBookmarkHere}
                  onUnpin={handleUnpinBookmark}
                  onJumpToBookmark={handleJumpToBookmark}
                />
              </div>
            </div>
          </main>

          <footer
            style={{
              backgroundColor: palette.chromeBg,
              borderColor: palette.borderColor,
            }}
            className="z-20 mt-auto flex min-h-[3.5rem] shrink-0 items-center justify-between gap-2.5 border-t px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:gap-4 sm:px-6"
          >
            <div className="flex items-center gap-1.5 sm:gap-2">
              {isMobile && (
                <button
                  type="button"
                  disabled={currentPageIndex <= 0}
                  onClick={() =>
                    handlePageChange(Math.max(0, currentPageIndex - 1), true)
                  }
                  style={{ borderColor: palette.borderColor }}
                  className="rounded-full border p-1.5 disabled:opacity-30"
                  aria-label="Trang trước"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}
              <span
                style={{ color: palette.mutedText }}
                className="whitespace-nowrap text-[11px] font-medium tabular-nums sm:text-xs"
              >
                {displayPageLabel}
              </span>
            </div>

            <div className="flex max-w-md flex-1 items-center gap-2 sm:gap-3">
              <input
                type="range"
                min={0}
                max={Math.max(0, totalPages - 1)}
                value={currentPageIndex}
                onChange={(e) => handlePageChange(Number(e.target.value), true)}
                aria-label="Chuyển trang nhanh"
                className="h-1 w-full cursor-pointer accent-amber-600"
              />
              <span
                style={{ color: palette.mutedText }}
                className="hidden w-9 text-right text-[11px] tabular-nums sm:inline"
              >
                {flipProgressPct}%
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setRelatedDrawerOpen(true)}
                style={{
                  borderColor: palette.borderColor,
                  color: palette.paperText,
                }}
                className="inline-flex items-center gap-1.5 rounded-full border px-2 py-1.5 text-[11px] font-medium transition hover:opacity-80 sm:px-3 sm:py-1"
                title="Chuyển bài & Gợi ý sách liên quan"
                aria-label="Chuyển bài và Gợi ý sách liên quan"
              >
                <BookOpen className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                <span className="hidden sm:inline">Chuyển bài &amp; Gợi ý</span>
              </button>
              {isMobile && (
                <button
                  type="button"
                  disabled={currentPageIndex >= totalPages - 1}
                  onClick={() =>
                    handlePageChange(
                      Math.min(totalPages - 1, currentPageIndex + 1),
                      true
                    )
                  }
                  style={{ borderColor: palette.borderColor }}
                  className="rounded-full border p-1.5 disabled:opacity-30"
                  aria-label="Trang sau"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </footer>
        </>
      )}

      {/* End-of-Article Navigation & Related Books (inline in Scroll mode; sleek drawer in 100dvh FlipBook mode) */}
      {!isFlipLayout && (
        <ReaderEndSection
          theme={settings.theme}
          prevAction={prevAction}
          nextAction={nextAction}
          relatedBooks={relatedBooks}
          shelves={shelves}
        />
      )}

      {isFlipLayout && relatedDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setRelatedDrawerOpen(false)}
        >
          <div
            style={{
              backgroundColor: palette.outerBg,
              borderColor: palette.borderColor,
              color: palette.paperText,
            }}
            className="animate-popover-in thin-scroll relative max-h-[85dvh] w-full max-w-3xl overflow-y-auto rounded-xl border shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setRelatedDrawerOpen(false)}
              style={{
                borderColor: palette.borderColor,
                color: palette.paperText,
              }}
              className="absolute right-4 top-4 z-10 rounded-full border p-1.5 transition hover:opacity-75"
              aria-label="Đóng"
            >
              <X className="h-4 w-4" />
            </button>
            <div onClick={() => setRelatedDrawerOpen(false)}>
              <ReaderEndSection
                theme={settings.theme}
                prevAction={prevAction}
                nextAction={nextAction}
                relatedBooks={relatedBooks}
                shelves={shelves}
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== BOOKMARK CLIP / UNPIN TOAST ==================== */}
      {bookmarkToast && (
        <div
          style={{
            backgroundColor: palette.popoverBg,
            borderColor: '#9B2935',
            color: palette.paperText,
          }}
          className={`animate-popover-in fixed left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full border px-4 py-2 font-sans text-xs font-medium shadow-[0_12px_32px_rgba(0,0,0,0.28)] backdrop-blur-md ${
            isFlipLayout ? 'bottom-16' : 'bottom-6'
          }`}
          role="status"
          aria-live="polite"
        >
          <span className="mr-1.5 text-[#9B2935]">❦</span>
          {bookmarkToast}
        </div>
      )}

      {/* ==================== RESUME READING FLOATING PROMPT ==================== */}
      {resumePrompt && !bookmark?.pinned && (
        <div
          style={{
            backgroundColor: palette.popoverBg,
            borderColor: '#B8924F',
            color: palette.paperText,
          }}
          className={`animate-popover-in fixed right-5 z-40 flex items-center gap-2.5 rounded-full border px-4 py-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.28)] backdrop-blur-md ${
            isFlipLayout ? 'bottom-16' : 'bottom-5'
          }`}
        >
          <button
            type="button"
            onClick={handleResumeReading}
            className="inline-flex items-center gap-2 text-xs font-medium transition hover:opacity-80"
          >
            <History className="h-3.5 w-3.5 text-[#B8924F]" />
            <span>Đọc tiếp từ chỗ dừng</span>
            <span
              style={{ color: palette.mutedText }}
              className="font-mono text-[10px]"
            >
              ({resumePrompt.percent}%)
            </span>
          </button>
          <button
            type="button"
            onClick={() => setResumePrompt(null)}
            style={{ color: palette.mutedText }}
            className="ml-0.5 rounded-full p-0.5 transition hover:opacity-100"
            aria-label="Bỏ qua thông báo đọc tiếp"
            title="Bỏ qua"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* ==================== IMAGE LIGHTBOX ==================== */}
      <ImageLightbox
        image={lightboxImage}
        onClose={() => setLightboxImage(null)}
      />

      {/* ==================== FOOTNOTE POPOVER & DICTIONARY POPUP ==================== */}
      {activeFootnote && (
        <FootnotePopover
          footnote={activeFootnote.footnote}
          anchorRect={activeFootnote.rect}
          theme={settings.theme}
          onClose={() => setActiveFootnote(null)}
        />
      )}

      {selectedWord && (
        <DictionaryPopup
          word={selectedWord.word}
          anchorRect={selectedWord.rect}
          theme={settings.theme}
          onClose={() => setSelectedWord(null)}
        />
      )}
    </div>
  );
}
