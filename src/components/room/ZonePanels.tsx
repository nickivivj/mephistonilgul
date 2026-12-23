import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Check,
  Clock,
  Disc3,
  Maximize2,
  Send,
  X,
} from 'lucide-react';
import { OC_FALLBACK_PALETTES } from '../../data/shopContent';
import { isFirebaseConfigured } from '../../lib/firebase';
import { createLetter } from '../../services/firestore';
import type {
  Book,
  CharacterOC,
  DraftProject,
  MusicRecord,
  NoteDocument,
} from '../../types/library';
import { parseAudioSource } from '../../utils/audioEmbed';
import { formatReadingTime } from '../../utils/format';
import type { ShelfTierFocus } from './MinimalShopRoom3D';
import type { RoomZoneId } from './roomZones';

interface ZonePanelsProps {
  activeZone: RoomZoneId;
  focusedShelfTier: ShelfTierFocus;
  books: Book[];
  notes: NoteDocument[];
  selectedNoticeIdx: number;
  records: MusicRecord[];
  characters: CharacterOC[];
  drafts: DraftProject[];
  selectedOcId: string | null;
  onFocusShelfTier: (tier: ShelfTierFocus) => void;
  onSelectNoticeIdx: (idx: number) => void;
  onPauseBgmForRecord: () => void;
  onSelectOc: (oc: CharacterOC) => void;
  onBackToOverview: () => void;
}

/* ============================================================================
 * 1. NHẮN NHỦ — Centered Victorian Parchment Reading Modal + 3 Quick-Switch Tabs
 * ============================================================================ */
function NoticesKraftPaper({
  notes,
  activeIdx,
  onSelectIdx,
  onClose,
}: {
  notes: NoteDocument[];
  activeIdx: number;
  onSelectIdx: (idx: number) => void;
  onClose: () => void;
}) {
  const safeIdx = Math.min(Math.max(0, activeIdx), Math.max(0, notes.length - 1));
  const current = notes[safeIdx] ?? notes[0];
  const visibleNotes = notes.slice(0, 3);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={current?.title || 'Nhắn nhủ của tiệm'}
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#120D09]/74 p-3 backdrop-blur-sm sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-popover-in kraft-paper-bg relative flex max-h-[86dvh] w-full max-w-[740px] flex-col border border-[#B89F74] text-[#2B2118] shadow-[0_28px_72px_rgba(6,4,2,0.75)]"
      >
        {/* Top Centered Victorian Brass Pushpin */}
        <div className="pointer-events-none absolute -top-3.5 left-1/2 z-10 -translate-x-1/2">
          <div className="h-7 w-7 rounded-full border border-[#6E5329] bg-gradient-to-br from-[#E7CB89] via-[#C6A058] to-[#8C6A2E] shadow-[0_5px_10px_rgba(0,0,0,0.5)]">
            <div className="mx-auto mt-1.5 h-2 w-2 rounded-full bg-[#FFF3D1]/80" />
          </div>
        </div>

        {/* Double Hairline Antique Parchment Inner Frame */}
        <div className="m-2.5 flex min-h-0 flex-1 flex-col border border-[#9E8967]/75 sm:m-3.5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-[#B5A07D]/65 px-5 pb-3.5 pt-5 sm:px-8 sm:pt-6">
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#6B5740]">
                221B · MEPHISTONILGUL · NHẮN NHỦ · 0{safeIdx + 1} / 0
                {Math.max(1, visibleNotes.length)}
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold leading-tight text-[#241A12] sm:text-[32px]">
                {current?.title || 'Nhắn nhủ của tiệm'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-sm border border-transparent p-1.5 text-[#6B5740] transition hover:border-[#B5A07D]/70 hover:bg-[#E7DAC0]/60 hover:text-[#231910]"
              aria-label="Đóng"
              title="Đóng (Esc)"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* 3 Quick-Switch Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-[#A69170]/65 bg-[#E9DEC5]/55 px-5 py-2.5 sm:px-8">
            {visibleNotes.map((item, idx) => {
              const active = idx === safeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectIdx(idx)}
                  className={`border px-3 py-1.5 text-left font-sans text-xs font-medium transition ${
                    active
                      ? 'border-[#3A2B1F] bg-[#3A2B1F] text-[#F5ECD8] shadow-sm'
                      : 'border-[#B5A07D]/80 bg-[#F3E9D4]/80 text-[#4E3E2E] hover:border-[#8C7453] hover:bg-[#FAF2E1]'
                  }`}
                >
                  <span className="mr-1.5 font-mono text-[10px] opacity-75">
                    0{idx + 1}.
                  </span>
                  {item.title}
                </button>
              );
            })}
          </div>

          {/* Spacious Book-like Parchment Reading Area */}
          <div
            className="thin-scroll namiya-prose flex-1 overflow-y-auto px-5 py-5 font-serif text-[16px] leading-[1.84] text-[#2F2318] sm:px-9 sm:py-7 sm:text-[17px]"
            dangerouslySetInnerHTML={{ __html: current?.content ?? '' }}
          />

          {/* Subtle Parchment Footer */}
          <div className="flex items-center justify-between border-t border-[#B5A07D]/55 bg-[#E9DEC5]/45 px-5 py-2.5 font-mono text-[10px] tracking-[0.14em] text-[#7A664D] sm:px-8">
            <span>MEPHISTONILGUL ARCHIVE</span>
            <span className="hidden sm:inline">
              Nhấn Esc hoặc bấm ra ngoài để đóng
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. KỆ SÁCH — Thẻ mục lục thư viện cũ (Library Catalog Card)
 * ============================================================================ */
function BookshelfCatalogCard({
  books,
  focusedShelfTier,
  onFocusShelfTier,
  onClose,
}: {
  books: Book[];
  focusedShelfTier: ShelfTierFocus;
  onFocusShelfTier: (tier: ShelfTierFocus) => void;
  onClose: () => void;
}) {
  const longBooks = books.filter((b) => b.type === 'long');
  const shortBooks = books.filter((b) => b.type !== 'long');

  const visibleBooks =
    focusedShelfTier === 'long'
      ? longBooks
      : focusedShelfTier === 'short'
        ? shortBooks
        : books;

  return (
    <aside className="animate-popover-in catalog-card-lines fixed bottom-[calc(4.6rem+env(safe-area-inset-bottom))] left-2.5 right-2.5 z-30 flex max-h-[68dvh] flex-col border border-[#B8A889] text-[#282018] shadow-[0_18px_42px_rgba(10,7,4,0.58)] sm:bottom-auto sm:left-auto sm:right-7 sm:top-20 sm:max-h-[calc(100dvh-7.5rem)] sm:w-[420px]">
      <div className="pointer-events-none absolute inset-y-0 left-9 w-px bg-[#B45248]/35" />

      <div className="border-b-2 border-double border-[#A9564C]/55 bg-[#EFE6D0]/90 px-4 py-3 pl-12">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#7D6A52]">
              CATALOG CARD · NO. {String(books.length).padStart(3, '0')}
            </p>
            <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#271E15]">
              Thẻ Mục Lục Kệ Sách
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#7D6A52] transition hover:text-[#271E15]"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onFocusShelfTier('all')}
            className={`border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] transition ${
              focusedShelfTier === 'all'
                ? 'border-[#33261B] bg-[#33261B] text-[#F4ECD9]'
                : 'border-[#8D7A5E]/60 text-[#5C4B38] hover:border-[#33261B]'
            }`}
          >
            TẤT CẢ ({books.length})
          </button>

          <button
            type="button"
            onClick={() =>
              onFocusShelfTier(focusedShelfTier === 'long' ? 'all' : 'long')
            }
            className={`-rotate-1 border-2 px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-[0.18em] transition ${
              focusedShelfTier === 'long'
                ? 'border-[#8F322B] bg-[#8F322B] text-[#F7EEDB]'
                : 'border-[#8F322B]/70 text-[#8F322B] hover:bg-[#8F322B]/10'
            }`}
          >
            TRUYỆN DÀI · {longBooks.length}
          </button>

          <button
            type="button"
            onClick={() =>
              onFocusShelfTier(focusedShelfTier === 'short' ? 'all' : 'short')
            }
            className={`rotate-1 border-2 px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-[0.18em] transition ${
              focusedShelfTier === 'short'
                ? 'border-[#335240] bg-[#335240] text-[#F7EEDB]'
                : 'border-[#335240]/70 text-[#335240] hover:bg-[#335240]/10'
            }`}
          >
            TRUYỆN NGẮN · {shortBooks.length}
          </button>
        </div>
      </div>

      <div className="thin-scroll flex-1 overflow-y-auto px-4 py-2 pl-12">
        {visibleBooks.length === 0 ? (
          <p className="py-6 font-serif text-sm italic text-[#7B6B56]">
            Chưa có đầu sách nào ở mục này.
          </p>
        ) : (
          <div>
            {visibleBooks.map((book, idx) => (
              <Link
                key={book.id}
                to={`/book/${book.slug}`}
                className="group flex items-center justify-between gap-2.5 py-2 transition hover:bg-[#E7DBC0]/55"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="font-mono text-[10px] text-[#8A775D]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span
                    className="h-7 shrink-0 border border-black/15"
                    style={{
                      width: book.type === 'long' ? '9px' : '5px',
                      backgroundColor: book.spineColor || '#4A3525',
                    }}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-serif text-[15px] font-semibold text-[#261D15] group-hover:underline">
                      {book.title}
                    </p>
                    <p className="flex items-center gap-1.5 font-mono text-[10px] text-[#75644E]">
                      <span
                        className={
                          book.type === 'long'
                            ? 'text-[#8F322B]'
                            : 'text-[#335240]'
                        }
                      >
                        {book.type === 'long'
                          ? `TRUYỆN DÀI · ${book.chapterCount || 1} CH.`
                          : 'TRUYỆN NGẮN'}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Clock className="h-2.5 w-2.5" />
                        {formatReadingTime(book.content)}
                      </span>
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#8A775D] transition group-hover:text-[#261D15]" />
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-center border-t border-[#C9BA9B]/70 bg-[#EFE6D0]/70 py-2.5">
        <div className="h-4 w-4 rounded-full border border-[#B09F7F] bg-[#2B241E]/80 shadow-inner" />
      </div>
    </aside>
  );
}

/* ============================================================================
 * 3. KỆ ĐĨA — Bìa đĩa + Trình phát nhạc + Khung đọc Lyrics dịch song ngữ
 * ============================================================================ */
function VinylRecordLyricsPanel({
  records,
  onPauseBgmForRecord,
  onClose,
}: {
  records: MusicRecord[];
  onPauseBgmForRecord: () => void;
  onClose: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(records[0]?.id ?? '');
  const [expandedLyrics, setExpandedLyrics] = useState(false);

  const activeRecord =
    records.find((r) => r.id === selectedId) ?? records[0] ?? null;

  if (!activeRecord) {
    return (
      <aside className="animate-popover-in fixed right-7 top-20 z-30 w-96 border border-[#5B4B3C] bg-[#231D18] p-6 text-[#EFE5D1] shadow-2xl">
        <div className="flex justify-between">
          <h2 className="font-serif text-xl">Kệ đĩa</h2>
          <button type="button" onClick={onClose}>
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-3 text-xs text-[#C7B89E]">
          Chưa có đĩa nhạc nào trong Kệ đĩa.
        </p>
      </aside>
    );
  }

  const audioSource = parseAudioSource(activeRecord.audioUrl);

  const renderPlayer = () => {
    if (audioSource.kind === 'spotify') {
      return (
        <iframe
          src={audioSource.embedUrl}
          width="100%"
          height="80"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
          title={activeRecord.title}
          className="border-0"
        />
      );
    }
    if (audioSource.kind === 'youtube') {
      return (
        <iframe
          src={audioSource.embedUrl}
          width="100%"
          height="140"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          loading="lazy"
          title={activeRecord.title}
          className="border-0"
        />
      );
    }
    if (audioSource.kind === 'direct') {
      return (
        <audio
          controls
          src={audioSource.url}
          onPlay={onPauseBgmForRecord}
          className="h-9 w-full"
        />
      );
    }
    if (audioSource.kind === 'iframe') {
      return (
        <iframe
          src={audioSource.embedUrl}
          width="100%"
          height="96"
          title={activeRecord.title}
          className="border-0"
        />
      );
    }
    return (
      <p className="text-xs italic text-[#A99A82]">
        Chưa gắn link nghe nhạc cho đĩa này.
      </p>
    );
  };

  // Expanded Bilingual Lyrics Reading Modal
  if (expandedLyrics) {
    return (
      <div
        className="fixed inset-0 z-40 flex items-center justify-center bg-[#18120D]/80 p-4 backdrop-blur-sm sm:p-8"
        onClick={() => setExpandedLyrics(false)}
      >
        <div
          className="animate-popover-in flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden border border-[#6E5B47] bg-[#211B16] text-[#F2E8D4] shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Top Jacket Header + Embedded Player */}
          <div className="border-b border-[#3F342A] bg-[#1A1511] px-6 py-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div
                  style={{ backgroundColor: activeRecord.sleeveColor || '#5B4C3B' }}
                  className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden border border-black/30"
                >
                  {activeRecord.coverImage ? (
                    <img
                      src={activeRecord.coverImage}
                      alt={activeRecord.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Disc3 className="h-7 w-7 text-white/70" />
                  )}
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#B5A184]">
                    GRAMOPHONE & KỆ ĐĨA · LYRICS SONG NGỮ
                  </p>
                  <h2 className="font-display text-3xl font-semibold text-[#F6EDD8]">
                    {activeRecord.title}
                  </h2>
                  <p className="text-xs text-[#C7B89E]">{activeRecord.artist}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setExpandedLyrics(false)}
                className="inline-flex items-center gap-1.5 border border-[#6E5B47] px-3 py-1.5 text-xs text-[#E4D6BD] transition hover:bg-[#302720]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Thu gọn
              </button>
            </div>

            <div className="mt-4">{renderPlayer()}</div>
          </div>

          {/* Spacious 2-Column Bilingual Lyrics Sheet */}
          <div className="thin-scroll flex-1 overflow-y-auto bg-[#F3EAD6] px-6 py-6 text-[#2B2017] sm:px-8">
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              <div>
                <h3 className="mb-3 border-b border-[#C8B899] pb-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#7D6950]">
                  Lời gốc
                </h3>
                <div className="whitespace-pre-wrap font-serif text-[16px] leading-[1.85] text-[#4A3B2C]">
                  {activeRecord.lyricsOriginal || 'Chưa có lời gốc.'}
                </div>
              </div>

              <div>
                <h3 className="mb-3 border-b border-[#C8B899] pb-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#7D6950]">
                  Bản dịch tiếng Việt
                </h3>
                <div className="whitespace-pre-wrap font-serif text-[16px] leading-[1.85] text-[#231911]">
                  {activeRecord.lyricsTranslated || 'Chưa có bản dịch tiếng Việt.'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <aside className="animate-popover-in fixed bottom-[calc(4.6rem+env(safe-area-inset-bottom))] left-2.5 right-2.5 z-30 flex max-h-[68dvh] flex-col border border-[#5B4B3C] bg-[#231D18] text-[#EFE5D1] shadow-[0_20px_48px_rgba(0,0,0,0.65)] sm:bottom-auto sm:left-auto sm:right-7 sm:top-20 sm:max-h-[calc(100dvh-7.5rem)] sm:w-[460px]">
      {/* Record Jacket Header + Spinning Vinyl Visual */}
      <div className="relative border-b border-[#44372C] bg-[#1C1713] px-4 py-4">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 p-1 text-[#A8977D] transition hover:text-[#F5EBD4]"
          aria-label="Đóng"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Record selector pills */}
        <div className="mb-3 flex flex-wrap gap-1.5 pr-6">
          {records.map((rec) => {
            const active = rec.id === activeRecord.id;
            return (
              <button
                key={rec.id}
                type="button"
                onClick={() => {
                  setSelectedId(rec.id);
                  onPauseBgmForRecord();
                }}
                className={`border px-2.5 py-0.5 text-[11px] transition ${
                  active
                    ? 'border-[#DFC69B] bg-[#DFC69B] font-semibold text-[#231B14]'
                    : 'border-[#544639] text-[#CBBBA2] hover:border-[#8C785E]'
                }`}
              >
                {rec.title}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-4">
          <div className="relative h-20 w-28 shrink-0">
            <div
              className="animate-spin absolute left-7 top-0.5 flex h-[74px] w-[74px] items-center justify-center rounded-full border border-[#3B3732] bg-[#121110]"
              style={{ animationDuration: '9s' }}
            >
              <div className="flex h-[56px] w-[56px] items-center justify-center rounded-full border border-white/10">
                <div
                  style={{ backgroundColor: activeRecord.sleeveColor || '#5B4C3B' }}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-black/30"
                >
                  <div className="h-2 w-2 rounded-full bg-[#1C1713]" />
                </div>
              </div>
            </div>

            <div
              style={{ backgroundColor: activeRecord.sleeveColor || '#5B4C3B' }}
              className="relative z-10 flex h-20 w-20 items-center justify-center overflow-hidden border border-black/30 shadow-md"
            >
              {activeRecord.coverImage ? (
                <img
                  src={activeRecord.coverImage}
                  alt={activeRecord.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="p-1.5 text-center font-serif text-[10px] font-semibold leading-tight text-[#F4EBD6]">
                  {activeRecord.title}
                </span>
              )}
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-2xl font-semibold text-[#F5EBD6]">
              {activeRecord.title}
            </h2>
            <p className="truncate text-xs text-[#C7B89E]">
              {activeRecord.artist}
            </p>
            <button
              type="button"
              onClick={() => setExpandedLyrics(true)}
              className="mt-2 inline-flex items-center gap-1 border border-[#75624D] px-2.5 py-1 text-[11px] text-[#E6D8BE] transition hover:bg-[#302720]"
            >
              <Maximize2 className="h-3 w-3" />
              Đọc Lyrics rộng toàn màn hình
            </button>
          </div>
        </div>

        {/* Embedded Music Player */}
        <div className="mt-3">{renderPlayer()}</div>
      </div>

      {/* Scrollable Bilingual Lyrics Sheet */}
      <div className="thin-scroll flex-1 overflow-y-auto bg-[#F2E9D5] px-4 py-4 text-[#2B2017]">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-2 border-b border-[#C9B99B] pb-1 font-mono text-[10px] uppercase tracking-[0.18em] text-[#7A674F]">
              Lời gốc
            </p>
            <div className="whitespace-pre-wrap font-serif text-[13.5px] leading-[1.78] text-[#4C3E2F]">
              {activeRecord.lyricsOriginal || 'Chưa có lời gốc.'}
            </div>
          </div>
          <div>
            <p className="mb-2 border-b border-[#C9B99B] pb-1 font-mono text-[10px] uppercase tracking-[0.18em] text-[#7A674F]">
              Bản dịch tiếng Việt
            </p>
            <div className="whitespace-pre-wrap font-serif text-[13.5px] leading-[1.78] text-[#241A12]">
              {activeRecord.lyricsTranslated || 'Chưa có bản dịch tiếng Việt.'}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}

/* ============================================================================
 * 4. KHÁCH QUEN (OC) — Tấm ảnh Polaroid -> Mở rộng Full Profile dài
 * ============================================================================ */
function RegularsPolaroidPanel({
  characters,
  selectedOcId,
  onSelectOc,
  onClose,
}: {
  characters: CharacterOC[];
  selectedOcId: string | null;
  onSelectOc: (oc: CharacterOC) => void;
  onClose: () => void;
}) {
  const [fullProfileOpen, setFullProfileOpen] = useState(false);

  const ocIndex = Math.max(
    0,
    characters.findIndex((o) => o.id === selectedOcId)
  );
  const oc = characters[ocIndex] ?? characters[0];

  if (!oc) return null;
  const pal = OC_FALLBACK_PALETTES[ocIndex % OC_FALLBACK_PALETTES.length];

  // Full Profile Modal View (Artwork on Left + Long-Form Tiptap Biography on Right)
  if (fullProfileOpen) {
    return (
      <div
        className="fixed inset-0 z-40 flex items-center justify-center bg-[#18120D]/80 p-4 backdrop-blur-sm sm:p-8"
        onClick={() => setFullProfileOpen(false)}
      >
        <div
          className="animate-popover-in flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden border border-[#C3B292] bg-[#F3EAD6] text-[#2B2017] shadow-2xl md:flex-row"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Left Artwork Column */}
          <div className="flex shrink-0 flex-col justify-between border-b border-[#D2C3A6] bg-[#EAE0C7] p-6 md:w-[340px] md:border-b-0 md:border-r">
            <div>
              <button
                type="button"
                onClick={() => setFullProfileOpen(false)}
                className="mb-4 inline-flex items-center gap-1.5 border border-[#B09E7E] bg-[#F5EEDC] px-3 py-1.5 text-xs font-medium text-[#3F3124] transition hover:bg-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Quay lại Polaroid
              </button>

              <div className="border border-[#C5B596] bg-[#FAF4E5] p-2.5 pb-6 shadow-md">
                {oc.avatarUrl ? (
                  <img
                    src={oc.avatarUrl}
                    alt={oc.name}
                    className="aspect-[4/5] w-full object-cover"
                  />
                ) : (
                  <div
                    style={{ backgroundColor: pal.bg }}
                    className="flex aspect-[4/5] w-full items-center justify-center"
                  >
                    <span
                      style={{ color: pal.accent }}
                      className="font-serif text-6xl font-semibold opacity-75"
                    >
                      {oc.name.charAt(0)}
                    </span>
                  </div>
                )}
                <p className="mt-3 text-center font-serif text-base italic text-[#3F3124]">
                  {oc.name}
                </p>
              </div>
            </div>

            <dl className="mt-5 space-y-2 border-t border-dashed border-[#BFA988] pt-4 text-xs">
              {oc.age && (
                <div className="flex justify-between gap-2">
                  <dt className="font-mono uppercase text-[#7B6952]">Tuổi</dt>
                  <dd className="font-semibold text-[#2B2017]">{oc.age}</dd>
                </div>
              )}
              {oc.role && (
                <div className="flex justify-between gap-2">
                  <dt className="font-mono uppercase text-[#7B6952]">Vai trò</dt>
                  <dd className="text-right font-semibold text-[#2B2017]">
                    {oc.role}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Right Long-Form Biography Column */}
          <div className="thin-scroll flex-1 overflow-y-auto p-6 sm:p-10">
            <div className="flex items-start justify-between gap-3 border-b border-[#D2C3A6] pb-5">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#7D6A52]">
                  CASE DOSSIER · HỒ SƠ KHÁCH QUEN
                </p>
                <h2 className="mt-1 font-display text-3xl font-semibold text-[#261D15] sm:text-4xl">
                  {oc.name}
                </h2>
                {oc.epithet && (
                  <p className="mt-1 text-sm text-[#6B5A46]">{oc.epithet}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setFullProfileOpen(false)}
                className="p-1.5 text-[#7D6A52] hover:text-[#261D15]"
                aria-label="Đóng"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {oc.quote && (
              <blockquote className="my-6 border-l-2 border-[#A68E6B] pl-4 font-serif text-lg italic leading-relaxed text-[#4D3D2E]">
                {oc.quote}
              </blockquote>
            )}

            <div
              className="namiya-prose font-serif text-[16.5px] leading-[1.82] text-[#32261B]"
              dangerouslySetInnerHTML={{
                __html:
                  oc.profileHtml ||
                  `<p>${oc.shortSummary || 'Chưa có tiểu sử chi tiết.'}</p>`,
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <aside className="animate-popover-in fixed bottom-[calc(4.6rem+env(safe-area-inset-bottom))] left-2.5 right-2.5 z-30 flex max-h-[68dvh] flex-col sm:bottom-auto sm:left-auto sm:right-7 sm:top-20 sm:max-h-[calc(100dvh-7.5rem)] sm:w-[385px]">
      <div className="relative flex min-h-0 flex-1 flex-col border border-[#C8B999] bg-[#EFE5CE] p-4 pb-5 text-[#2C2219] shadow-[0_20px_44px_rgba(10,7,4,0.62)]">
        {/* Metallic Paperclip */}
        <div className="pointer-events-none absolute -top-4 left-7 z-20 h-11 w-4 -rotate-6 rounded-full border-2 border-[#A79E8F] bg-transparent shadow-sm">
          <div className="mx-auto mt-1.5 h-7 w-2 rounded-full border border-[#8E8577]" />
        </div>

        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 p-1 text-[#7B6952] transition hover:text-[#2A2017]"
          aria-label="Đóng"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Polaroid OC Switcher */}
        <div className="mb-3 flex flex-wrap items-center gap-1.5 pr-6">
          {characters.map((item) => {
            const active = item.id === oc.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectOc(item)}
                className={`border px-2.5 py-0.5 font-serif text-xs transition ${
                  active
                    ? 'border-[#3B2E22] bg-[#3B2E22] text-[#F4EBD6]'
                    : 'border-[#C2B292] bg-[#F6EEDC] text-[#5C4B39] hover:border-[#6E5943]'
                }`}
              >
                {item.name}
              </button>
            );
          })}
        </div>

        <div className="thin-scroll flex-1 overflow-y-auto pr-0.5">
          {/* Polaroid Photo Window (clickable to open Full Profile) */}
          <button
            type="button"
            onClick={() => setFullProfileOpen(true)}
            style={{ backgroundColor: pal.bg }}
            className="group relative flex h-48 w-full items-end justify-between overflow-hidden border border-[#C8B898] text-left"
          >
            {oc.avatarUrl ? (
              <img
                src={oc.avatarUrl}
                alt={oc.name}
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
            ) : (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-90">
                <div className="relative h-36 w-36">
                  <div
                    style={{ backgroundColor: pal.hair }}
                    className="mx-auto mt-3 h-14 w-14 rounded-full"
                  />
                  <div className="mx-auto -mt-10 h-12 w-10 rounded-full bg-[#ECDAC1]" />
                  <div
                    style={{ backgroundColor: pal.accent }}
                    className="mx-auto mt-1 h-20 w-28 rounded-t-full"
                  />
                </div>
              </div>
            )}
            <span className="relative z-10 m-2.5 border border-[#C8B898] bg-[#F3EAD6]/92 px-2 py-0.5 font-mono text-[10px] text-[#4A3B2C]">
              Bấm xem Full Profile →
            </span>
          </button>

          <div className="mt-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-2xl font-semibold italic text-[#2B2017]">
                {oc.name}
              </h2>
              <span className="text-[11px] text-[#7A6750]">
                {oc.age ? `${oc.age} tuổi` : oc.epithet}
              </span>
            </div>
            {oc.epithet && (
              <p className="text-xs text-[#6B5A46]">{oc.epithet}</p>
            )}

            {oc.quote && (
              <blockquote className="mt-2.5 border-l-2 border-[#B39E7C] pl-3 font-serif text-[14px] italic leading-relaxed text-[#4B3C2E]">
                {oc.quote}
              </blockquote>
            )}

            {oc.shortSummary && (
              <p className="mt-2.5 text-xs leading-relaxed text-[#524334]">
                {oc.shortSummary}
              </p>
            )}

            <button
              type="button"
              onClick={() => setFullProfileOpen(true)}
              className="mt-4 flex w-full items-center justify-center gap-2 border border-[#3B2E22] bg-[#3B2E22] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F4EBD6] transition hover:bg-[#2A2017]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Mở Hồ sơ chi tiết (Full Profile)
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}

/* ============================================================================
 * 5. HÀNG ĐỢI — Sổ tay kẻ ô dán washi tape -> Mở đọc toàn bộ bản thảo/trích đoạn dài
 * ============================================================================ */
function QueueNotebookPanel({
  drafts,
  onClose,
}: {
  drafts: DraftProject[];
  onClose: () => void;
}) {
  const [openedDraft, setOpenedDraft] = useState<DraftProject | null>(null);

  // Full Long-Form Manuscript / Notes Reader Modal
  if (openedDraft) {
    return (
      <div
        className="fixed inset-0 z-40 flex items-center justify-center bg-[#18120D]/80 p-4 backdrop-blur-sm sm:p-8"
        onClick={() => setOpenedDraft(null)}
      >
        <div
          className="animate-popover-in notebook-grid-bg relative flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden border border-[#C3B394] text-[#2B2017] shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Top Bar */}
          <div className="flex items-start justify-between gap-4 border-b border-[#C5B597] bg-[#F2E9D4]/95 px-6 py-4">
            <div>
              <button
                type="button"
                onClick={() => setOpenedDraft(null)}
                className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#6B5A46] hover:text-[#2B2017]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Quay lại sổ tay Hàng đợi
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <span className="border border-[#8E7858] bg-[#EADDC0] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#4B3B2B]">
                  {openedDraft.stage} · {openedDraft.progress}%
                </span>
                {openedDraft.genre && (
                  <span className="text-xs text-[#7A6852]">
                    {openedDraft.genre}
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 font-display text-3xl font-semibold text-[#261D15] sm:text-4xl">
                {openedDraft.title}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setOpenedDraft(null)}
              className="p-1.5 text-[#7A6852] hover:text-[#261D15]"
              aria-label="Đóng"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Spacious Long-Form Reading Body (leading 1.75+) */}
          <div className="thin-scroll flex-1 overflow-y-auto px-6 py-7 sm:px-10">
            <div
              className="namiya-prose mx-auto max-w-[660px] font-serif text-[17px] leading-[1.78] text-[#2F241A]"
              dangerouslySetInnerHTML={{
                __html:
                  openedDraft.contentHtml ||
                  '<p class="italic opacity-65">Bản thảo chưa có ghi chú chi tiết.</p>',
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <aside className="animate-popover-in notebook-grid-bg fixed bottom-[calc(4.6rem+env(safe-area-inset-bottom))] left-2.5 right-2.5 z-30 flex max-h-[68dvh] flex-col border border-[#C3B394] p-4 text-[#2B2118] shadow-[0_18px_40px_rgba(12,8,4,0.58)] sm:bottom-auto sm:left-auto sm:right-7 sm:top-20 sm:max-h-[calc(100dvh-7.5rem)] sm:w-[420px] sm:p-5">
      <div className="pointer-events-none absolute -left-3 -top-2.5 h-6 w-20 -rotate-12 border border-[#BFA980]/50 bg-[#D9C8A2]/75 shadow-sm" />
      <div className="pointer-events-none absolute -right-3 -top-2.5 h-6 w-20 rotate-12 border border-[#9EAA96]/50 bg-[#C2CEB8]/70 shadow-sm" />

      <div className="flex items-start justify-between border-b border-[#B9A788] pb-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#7A6750]">
            221B DESK LEDGER · IN PROGRESS
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#2A1F16]">
            Hàng đợi bản thảo
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-[#7A6750] transition hover:text-[#2A1F16]"
          aria-label="Đóng"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="thin-scroll mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
        {drafts.length === 0 ? (
          <p className="py-6 text-center font-serif text-sm italic text-[#7A6750]">
            Sổ tay hàng đợi đang trống.
          </p>
        ) : (
          drafts.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setOpenedDraft(item)}
              className="group block w-full border border-[#C9B99B] bg-[#FAF4E4]/92 p-3.5 text-left shadow-sm transition hover:border-[#7B6448] hover:bg-[#FFFBF0]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-serif text-[16px] font-semibold text-[#291F16] group-hover:underline">
                    {item.title}
                  </h3>
                  <p className="font-mono text-[10px] text-[#7D6B54]">
                    {item.genre || 'Dự án đang viết'}
                  </p>
                </div>
                <span className="shrink-0 border border-[#8E7858] bg-[#EFE3C8] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#4B3B2B]">
                  {item.stage}
                </span>
              </div>

              <div className="mt-3 flex items-center gap-2.5">
                <div className="h-1.5 flex-1 border border-[#C3B293] bg-[#EFE6D2]">
                  <div
                    className="h-full bg-[#6E5239]"
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] font-semibold text-[#6B5844]">
                  {item.progress}%
                </span>
              </div>

              <p className="mt-2 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#7A5B3E]">
                Đọc ghi chú & trích đoạn →
              </p>
            </button>
          ))
        )}
      </div>
    </aside>
  );
}

/* ============================================================================
 * 6. HÒM THƯ — Bức thư giấy da Victorian đóng dấu sáp đỏ (Crimson Wax Seal)
 * ============================================================================ */
function MailboxPostcardPanel({ onClose }: { onClose: () => void }) {
  const [senderName, setSenderName] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (!trimmed) return;

    setSubmitting(true);
    setError(null);

    try {
      if (isFirebaseConfigured) {
        await createLetter({
          senderName: senderName.trim() || 'Khách ẩn danh',
          message: trimmed,
        });
      }
      setSent(true);
      setMessage('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Chưa thể gửi thư lúc này. Vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <aside className="animate-popover-in kraft-paper-bg fixed bottom-[calc(4.6rem+env(safe-area-inset-bottom))] left-2.5 right-2.5 z-30 flex max-h-[68dvh] flex-col border border-[#B89D72] p-4 text-[#2B2017] shadow-[0_22px_50px_rgba(8,5,3,0.7)] sm:bottom-auto sm:left-auto sm:right-7 sm:top-20 sm:max-h-[calc(100dvh-7.5rem)] sm:w-[425px] sm:p-5">
      <div className="relative flex items-start justify-between border-b border-double border-[#A98F67] pb-3.5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#7B6549]">
            221B · THƯ GIẤY DA · WAX SEAL
          </p>
          <h2 className="mt-1 font-display text-[26px] font-semibold leading-tight text-[#2B2017]">
            Gửi thư niêm phong sáp đỏ
          </h2>
        </div>

        <div className="flex items-start gap-2.5">
          {/* Embossed Crimson Wax Seal */}
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#5D1519] bg-gradient-to-br from-[#A12329] via-[#7D181D] to-[#561114] shadow-[0_4px_10px_rgba(64,12,15,0.45),inset_0_1px_2px_rgba(255,190,185,0.4)]">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D48A84]/40">
              <span className="font-display text-lg font-bold tracking-tight text-[#F3D7C8] drop-shadow">
                M
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#7D6951] transition hover:text-[#2B2017]"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="thin-scroll mt-4 flex-1 overflow-y-auto pr-0.5">
        {sent ? (
          <div className="space-y-4 py-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#5D1519] bg-[#8A1E24] text-[#F5DFD2] shadow-md">
              <Check className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#2B2017]">
                Bức thư đã được đóng dấu sáp đỏ
              </h3>
              <p className="mt-1.5 font-serif text-sm leading-relaxed text-[#5C4B39]">
                Lá thư của bạn đã đặt ngay ngắn trên khay gỗ của thư phòng
                mephistonilgul.
                {!isFirebaseConfigured &&
                  ' (Chế độ xem thử — cấu hình .env Firebase để lưu thật vào collection letters.)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSent(false)}
              className="border border-[#8F7A5B] bg-[#EDE2C9] px-4 py-1.5 font-mono text-xs uppercase tracking-wider text-[#2B2017] transition hover:bg-[#E4D5B5]"
            >
              Viết thêm lá thư khác
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {error && (
              <div className="border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="postcard-sender"
                className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-[#7A6750]"
              >
                Người gửi (để trống nếu ẩn danh)
              </label>
              <input
                id="postcard-sender"
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Bút danh hoặc tên gọi của bạn..."
                className="w-full border-0 border-b border-[#B7A484] bg-transparent py-1.5 font-serif text-[15px] text-[#2B2017] placeholder:italic placeholder:text-[#A39278] focus:border-[#4A3525] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="postcard-message"
                className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-[#7A6750]"
              >
                Nội dung bức thư *
              </label>
              <textarea
                id="postcard-message"
                rows={5}
                required
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Gửi thư phòng mephistonilgul bên ánh lửa 221B..."
                className="w-full resize-none border border-[#C6B596] bg-[#FAF4E6] p-3 font-serif text-[15px] leading-relaxed text-[#2B2017] placeholder:italic placeholder:text-[#A39278] focus:border-[#5C4033] focus:outline-none"
              />
              <div className="mt-1 flex justify-end font-mono text-[10px] text-[#8F7D63]">
                {message.length}/2000
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !message.trim()}
              className="flex w-full items-center justify-center gap-2 border border-[#5D1519] bg-[#7D1E23] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#F8EFE0] shadow-sm transition hover:bg-[#66171B] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" />
              <span>
                {submitting ? 'Đang niêm phong sáp...' : 'Đóng dấu sáp & Gửi thư'}
              </span>
            </button>
          </form>
        )}
      </div>
    </aside>
  );
}

export function ZonePanels({
  activeZone,
  focusedShelfTier,
  books,
  notes,
  selectedNoticeIdx,
  records,
  characters,
  drafts,
  selectedOcId,
  onFocusShelfTier,
  onSelectNoticeIdx,
  onPauseBgmForRecord,
  onSelectOc,
  onBackToOverview,
}: ZonePanelsProps) {
  if (activeZone === 'overview') return null;

  if (activeZone === 'notices') {
    return (
      <NoticesKraftPaper
        notes={notes}
        activeIdx={selectedNoticeIdx}
        onSelectIdx={onSelectNoticeIdx}
        onClose={onBackToOverview}
      />
    );
  }
  if (activeZone === 'bookshelf') {
    return (
      <BookshelfCatalogCard
        books={books}
        focusedShelfTier={focusedShelfTier}
        onFocusShelfTier={onFocusShelfTier}
        onClose={onBackToOverview}
      />
    );
  }
  if (activeZone === 'vinyl') {
    return (
      <VinylRecordLyricsPanel
        records={records}
        onPauseBgmForRecord={onPauseBgmForRecord}
        onClose={onBackToOverview}
      />
    );
  }
  if (activeZone === 'regulars') {
    return (
      <RegularsPolaroidPanel
        characters={characters}
        selectedOcId={selectedOcId}
        onSelectOc={onSelectOc}
        onClose={onBackToOverview}
      />
    );
  }
  if (activeZone === 'queue') {
    return <QueueNotebookPanel drafts={drafts} onClose={onBackToOverview} />;
  }
  if (activeZone === 'mailbox') {
    return <MailboxPostcardPanel onClose={onBackToOverview} />;
  }

  return null;
}
