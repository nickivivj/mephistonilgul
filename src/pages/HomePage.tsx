import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Box, LayoutGrid } from 'lucide-react';
import { DEMO_BOOKS, DEMO_SHELVES } from '../data/demoLibrary';
import {
  DEFAULT_CHARACTERS,
  DEFAULT_DRAFTS,
  DEFAULT_RECORDS,
  DEFAULT_SITE_NOTES,
} from '../data/shopContent';
import { useShopAudio } from '../contexts/ShopAudioContext';
import { isFirebaseConfigured } from '../lib/firebase';
import {
  fetchCharacters,
  fetchDrafts,
  fetchPublishedBooks,
  fetchRecords,
  fetchShelves,
  fetchSiteNotes,
} from '../services/firestore';
import type {
  Book,
  CharacterOC,
  DraftProject,
  MusicRecord,
  NoteDocument,
  Shelf,
} from '../types/library';
import type { ShelfGroup } from '../components/library/BookshelfScene3D';
import { LibraryCatalog2D } from '../components/library/LibraryCatalog2D';
import { LondonAmbienceControl } from '../components/room/LondonAmbienceControl';
import {
  MinimalShopRoom3D,
  type ShelfTierFocus,
} from '../components/room/MinimalShopRoom3D';
import { ROOM_ZONES, type RoomZoneId } from '../components/room/roomZones';
import { VinylBgmControl } from '../components/room/VinylBgmControl';
import { WelcomeDoorOverlay } from '../components/room/WelcomeDoorOverlay';
import { ZonePanels } from '../components/room/ZonePanels';

type DisplayMode = 'room3d' | 'catalog2d';

export function HomePage() {
  const navigate = useNavigate();

  const [displayMode, setDisplayMode] = useState<DisplayMode>('room3d');
  const [activeZone, setActiveZone] = useState<RoomZoneId>('overview');
  const [focusedShelfTier, setFocusedShelfTier] =
    useState<ShelfTierFocus>('all');

  // Persistent Global Audio Engine (shared seamlessly between / and /book/:slug)
  const {
    bgm: vinylBgm,
    isBgmPlaying,
    bgmVolume,
    toggleBgm,
    setBgmPlaying,
    setBgmVolume,
    ambience: ambienceSettings,
    isAmbiencePlaying,
    ambienceVolume,
    toggleAmbience,
    setAmbienceVolume,
    enterShopWithAudio,
  } = useShopAudio();

  // Live Firestore CMS state (gracefully defaults to shopContent when empty/unconfigured)
  const [shelves, setShelves] = useState<Shelf[]>(DEMO_SHELVES);
  const [books, setBooks] = useState<Book[]>(DEMO_BOOKS);
  const [notes, setNotes] = useState<NoteDocument[]>(DEFAULT_SITE_NOTES);
  const [records, setRecords] = useState<MusicRecord[]>(DEFAULT_RECORDS);
  const [characters, setCharacters] =
    useState<CharacterOC[]>(DEFAULT_CHARACTERS);
  const [drafts, setDrafts] = useState<DraftProject[]>(DEFAULT_DRAFTS);

  const [selectedOcId, setSelectedOcId] = useState<string | null>(
    DEFAULT_CHARACTERS[0]?.id ?? null
  );
  const [selectedNoticeIdx, setSelectedNoticeIdx] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);

  useEffect(() => {
    document.title = 'mephistonilgul — 221B Study & Library';
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadShopData = async () => {
      try {
        const [
          shelvesRes,
          booksRes,
          notesRes,
          recordsRes,
          charsRes,
          draftsRes,
        ] = await Promise.allSettled([
          fetchShelves(),
          fetchPublishedBooks(),
          fetchSiteNotes(),
          fetchRecords(),
          fetchCharacters(),
          fetchDrafts(),
        ]);

        if (cancelled) return;

        if (shelvesRes.status === 'fulfilled') {
          setShelves(shelvesRes.value);
        }
        if (booksRes.status === 'fulfilled') {
          setBooks(booksRes.value);
        }
        if (
          notesRes.status === 'fulfilled' &&
          notesRes.value &&
          notesRes.value.length > 0
        ) {
          setNotes(notesRes.value);
        }
        if (recordsRes.status === 'fulfilled' && recordsRes.value.length > 0) {
          setRecords(recordsRes.value);
        }
        if (charsRes.status === 'fulfilled' && charsRes.value.length > 0) {
          setCharacters(charsRes.value);
          setSelectedOcId((prev) =>
            prev && charsRes.value.some((c) => c.id === prev)
              ? prev
              : charsRes.value[0].id
          );
        }
        if (draftsRes.status === 'fulfilled' && draftsRes.value.length > 0) {
          setDrafts(draftsRes.value);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadShopData();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeZone !== 'overview') {
        setActiveZone('overview');
        setFocusedShelfTier('all');
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeZone]);

  const shelfGroups = useMemo<ShelfGroup[]>(() => {
    const groups: ShelfGroup[] = shelves.map((shelf) => ({
      shelf,
      books: books.filter((b) => b.shelfId === shelf.id),
    }));

    const uncategorized = books.filter(
      (b) => !b.shelfId || !shelves.some((s) => s.id === b.shelfId)
    );

    if (uncategorized.length > 0) {
      groups.push({
        shelf: { id: 'uncategorized', name: 'Sách khác', order: 9999 },
        books: uncategorized,
      });
    }

    return groups;
  }, [shelves, books]);

  const handleSelectZone = (zone: RoomZoneId) => {
    setActiveZone(zone);
    if (zone !== 'bookshelf') {
      setFocusedShelfTier('all');
    }
  };

  const handleSelectOc = (oc: CharacterOC) => {
    setSelectedOcId(oc.id);
    if (activeZone !== 'regulars') {
      setActiveZone('regulars');
    }
  };

  const handleSelectBook = (book: Book) => {
    if (!book?.slug) return;
    navigate(`/book/${book.slug}`);
  };

  const handleOpenNotice = (noteIndex: number) => {
    setSelectedNoticeIdx(noteIndex);
    setActiveZone('notices');
  };

  const isRoom = displayMode === 'room3d';

  return (
    <div
      className={`relative min-h-[100dvh] w-full ${
        isRoom ? 'bg-[#14100D] text-[#EFE6D2]' : 'bg-[#F4F3EF] text-[#1F1E1B]'
      }`}
    >
      {/* Victorian Modern Minimal Top Bar (No Admin Button exposed to visitors) */}
      <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between gap-2 px-3 pt-[env(safe-area-inset-top)] sm:h-16 sm:px-7">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              setDisplayMode('room3d');
              handleSelectZone('overview');
            }}
            className="shrink-0 text-left"
          >
            <span
              className={`font-display text-lg font-semibold tracking-wide sm:text-2xl ${
                isRoom ? 'text-[#F1E6CE] drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)]' : 'text-[#1F1E1B]'
              }`}
            >
              mephistonilgul
            </span>
          </button>

          {isRoom && activeZone !== 'overview' && (
            <button
              type="button"
              onClick={() => handleSelectZone('overview')}
              className="animate-popover-in inline-flex shrink-0 items-center gap-1 rounded-full border border-[#C4A46B]/35 bg-[rgba(20,16,13,0.78)] px-2.5 py-1.5 font-sans text-[11px] font-normal tracking-wide text-[#EFE4CE] shadow-sm backdrop-blur-md transition hover:border-[#C4A46B]/65 hover:bg-[rgba(32,25,20,0.86)] sm:gap-1.5 sm:px-3"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#D2B47C]" />
              <span className="hidden sm:inline">Quay lại toàn cảnh</span>
              <span className="sm:hidden">Toàn cảnh</span>
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Ultra-slim Global Gramophone BGM Mini Control */}
          <VinylBgmControl
            bgm={vinylBgm}
            isPlaying={isBgmPlaying}
            volume={bgmVolume}
            onTogglePlay={toggleBgm}
            onVolumeChange={setBgmVolume}
          />

          <button
            type="button"
            onClick={() => setDisplayMode(isRoom ? 'catalog2d' : 'room3d')}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 font-sans text-[11px] font-normal tracking-wide shadow-sm backdrop-blur-md transition sm:px-3.5 ${
              isRoom
                ? 'border border-[#C4A46B]/35 bg-[rgba(20,16,13,0.72)] text-[#EFE4CE] hover:border-[#C4A46B]/65 hover:bg-[rgba(32,25,20,0.86)]'
                : 'border border-[#DCD8CE] bg-[#FAF9F6]/92 text-[#3D3A34] hover:bg-white'
            }`}
          >
            {isRoom ? (
              <>
                <LayoutGrid className="h-3.5 w-3.5 text-[#D2B47C]" />
                <span className="hidden sm:inline">Xem dạng danh mục</span>
                <span className="sm:hidden">Danh mục</span>
              </>
            ) : (
              <>
                <Box className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Không gian 3D</span>
                <span className="sm:hidden">Phòng 3D</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      {loading ? (
        <div className="flex h-[100dvh] items-center justify-center bg-[#14100D] text-[#D7C8AF]">
          <div className="flex flex-col items-center gap-3 text-xs tracking-wide">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#6B5A48] border-t-[#D5B57B]" />
            <span className="font-display text-base tracking-wider">
              Đang thắp đèn phòng khách 221B...
            </span>
          </div>
        </div>
      ) : isRoom ? (
        <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#14100D]">
          <MinimalShopRoom3D
            activeZone={activeZone}
            focusedShelfTier={focusedShelfTier}
            books={books}
            notes={notes}
            records={records}
            characters={characters}
            isBgmPlaying={isBgmPlaying}
            selectedOcId={selectedOcId}
            onSelectZone={handleSelectZone}
            onFocusShelfTier={setFocusedShelfTier}
            onToggleBgm={toggleBgm}
            onOpenBook={handleSelectBook}
            onOpenNotice={handleOpenNotice}
            onSelectOc={handleSelectOc}
            onWebGLFallback={() => setDisplayMode('catalog2d')}
          />

          <ZonePanels
            activeZone={activeZone}
            focusedShelfTier={focusedShelfTier}
            books={books}
            notes={notes}
            selectedNoticeIdx={selectedNoticeIdx}
            records={records}
            characters={characters}
            drafts={drafts}
            selectedOcId={selectedOcId}
            onFocusShelfTier={setFocusedShelfTier}
            onSelectNoticeIdx={setSelectedNoticeIdx}
            onPauseBgmForRecord={() => setBgmPlaying(false)}
            onSelectOc={handleSelectOc}
            onBackToOverview={() => handleSelectZone('overview')}
          />

          {/* Independent London Rain & Carriage Ambience Control (hidden under mobile zone sheets) */}
          <div className={activeZone !== 'overview' ? 'hidden sm:block' : 'block'}>
            <LondonAmbienceControl
              ambience={ambienceSettings}
              isPlaying={isAmbiencePlaying}
              volume={ambienceVolume}
              onTogglePlay={toggleAmbience}
              onVolumeChange={setAmbienceVolume}
            />
          </div>

          {/* Ultra-Slim Victorian Smoked-Glass 7-Zone Navigation Bar (Safe-area + Touch Scroll) */}
          <nav
            aria-label="Điều hướng các khu vực trong thư phòng"
            className="fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex justify-center px-2.5 sm:bottom-4 sm:px-3"
          >
            <div className="no-scrollbar flex max-w-full snap-x items-center gap-0.5 overflow-x-auto rounded-full border border-[#C4A46B]/35 bg-[rgba(20,16,13,0.78)] p-1 shadow-[0_12px_36px_rgba(0,0,0,0.55)] backdrop-blur-md">
              {ROOM_ZONES.map((zone) => {
                const active = activeZone === zone.id;
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => {
                      if (zone.id === 'bookshelf') {
                        setFocusedShelfTier('all');
                      }
                      handleSelectZone(zone.id);
                    }}
                    className={`snap-center whitespace-nowrap rounded-full px-3 py-1.5 font-sans text-[11px] tracking-wide transition sm:px-3.5 ${
                      active
                        ? 'bg-[#C9AA72] font-medium text-[#1A130D] shadow-sm'
                        : 'font-normal text-[#DDD0B8] hover:bg-white/10 hover:text-[#F7EFE0]'
                    }`}
                  >
                    {zone.label}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Victorian "Mở cửa" Welcome Overlay (unlocks YouTube Ambience + Gramophone BGM, once per session) */}
          <WelcomeDoorOverlay onEnter={enterShopWithAudio} />
        </div>
      ) : (
        <LibraryCatalog2D groups={shelfGroups} />
      )}
    </div>
  );
}
