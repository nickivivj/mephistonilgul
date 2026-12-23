import { useRef, useState, type RefObject } from 'react';
import { BookmarkCheck } from 'lucide-react';
import { READER_THEMES, type PaperTheme } from './readerTheme';

export interface BookmarkRecord {
  mode: 'flipbook' | 'scroll';
  page: number;
  displayLabel: string;
  scrollY: number;
  percent: number;
  chapterId?: string;
  chapterIndex?: number;
  timestamp: number;
  pinned?: boolean;
}

interface RibbonBookmarkProps {
  theme: PaperTheme;
  bookmark: BookmarkRecord | null;
  isPinnedHere: boolean;
  dropZoneRef: RefObject<HTMLElement>;
  onPinHere: () => void;
  onUnpin: () => void;
  onJumpToBookmark: () => void;
}

export function RibbonBookmark({
  theme,
  bookmark,
  isPinnedHere,
  dropZoneRef,
  onPinHere,
  onUnpin,
  onJumpToBookmark,
}: RibbonBookmarkProps) {
  const palette = READER_THEMES[theme];
  const isDark = theme === 'night';

  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isOverBook, setIsOverBook] = useState(false);
  const [justPinnedAnim, setJustPinnedAnim] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number; moved: boolean } | null>(
    null
  );

  const hasSavedBookmark = Boolean(bookmark?.pinned);

  const checkPointerOverBook = (clientX: number, clientY: number): boolean => {
    const zone = dropZoneRef.current;
    if (!zone) return true;
    const rect = zone.getBoundingClientRect();
    return (
      clientX >= rect.left - 12 &&
      clientX <= rect.right + 12 &&
      clientY >= rect.top + 20 &&
      clientY <= rect.bottom + 12
    );
  };

  const triggerClipAnimation = () => {
    setJustPinnedAnim(false);
    window.requestAnimationFrame(() => {
      setJustPinnedAnim(true);
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, y: e.clientY, moved: false };
    setDragOffset({ x: 0, y: 0 });
    setIsDragging(true);
    setIsOverBook(false);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    e.stopPropagation();

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.hypot(dx, dy) >= 8) {
      start.moved = true;
    }

    // Clamp drag range comfortably so ribbon stays visible
    setDragOffset({
      x: Math.max(-280, Math.min(120, dx)),
      y: Math.max(-90, Math.min(240, dy)),
    });

    if (start.moved) {
      setIsOverBook(checkPointerOverBook(e.clientX, e.clientY));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const wasDrag = start.moved;
    const droppedInside = checkPointerOverBook(e.clientX, e.clientY);

    dragStartRef.current = null;
    setIsDragging(false);
    setDragOffset({ x: 0, y: 0 });
    setIsOverBook(false);

    if (!wasDrag) {
      // Click / Tap fallback (super convenient on mobile & trackpad)
      if (isPinnedHere) {
        onUnpin();
      } else if (hasSavedBookmark) {
        onJumpToBookmark();
      } else {
        triggerClipAnimation();
        onPinHere();
      }
      return;
    }

    // Drag-and-drop gesture
    if (isPinnedHere) {
      // Pulling ribbon upward/outward off the page removes the bookmark
      if (!droppedInside || dy < -32 || dx > 55) {
        onUnpin();
      }
      return;
    }

    // Dragged onto the open book page -> clip bookmark onto current page!
    if (droppedInside || dy > 26 || dx < -24) {
      triggerClipAnimation();
      onPinHere();
    }
  };

  const handlePointerCancel = () => {
    dragStartRef.current = null;
    setIsDragging(false);
    setDragOffset({ x: 0, y: 0 });
    setIsOverBook(false);
  };

  const ribbonHeightClass = isPinnedHere
    ? 'h-[104px] sm:h-[118px]'
    : 'h-[62px] sm:h-[70px]';

  const dragTilt = isDragging
    ? Math.max(-14, Math.min(14, -dragOffset.x * 0.08))
    : 0;

  return (
    <div
      className="pointer-events-none absolute right-3 top-0 z-30 flex items-start gap-2 sm:right-6"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Subtle Hint Caption OR Saved Bookmark Jump Pill */}
      {!isPinnedHere && !hasSavedBookmark && (
        <span
          style={{
            color: palette.mutedText,
            backgroundColor: isDark
              ? 'rgba(20, 23, 29, 0.72)'
              : 'rgba(250, 244, 232, 0.78)',
            borderColor: palette.borderColor,
          }}
          className={`pointer-events-none mt-2.5 hidden rounded-full border px-2.5 py-0.5 font-sans text-[10px] tracking-wide backdrop-blur-sm transition-opacity duration-200 sm:inline-block ${
            isDragging ? 'opacity-95' : 'opacity-55 group-hover:opacity-90'
          }`}
        >
          {isOverBook
            ? 'Thả để kẹp dấu trang này'
            : 'Kéo vào trang để kẹp dấu'}
        </span>
      )}

      {!isPinnedHere && hasSavedBookmark && bookmark && (
        <div
          style={{
            backgroundColor: palette.popoverBg,
            borderColor: '#B8924F',
            color: palette.paperText,
          }}
          className="pointer-events-auto mt-2 flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] shadow-md backdrop-blur-sm sm:text-[11px]"
        >
          <button
            type="button"
            onClick={onJumpToBookmark}
            className="inline-flex items-center gap-1 font-medium transition hover:opacity-80"
            title="Bấm để nhảy thẳng đến vị trí đã kẹp dấu"
          >
            <BookmarkCheck className="h-3 w-3 text-[#9B2935]" />
            <span>Đang kẹp: {bookmark.displayLabel}</span>
          </button>
          <span className="opacity-30">|</span>
          <button
            type="button"
            onClick={() => {
              triggerClipAnimation();
              onPinHere();
            }}
            style={{ color: palette.mutedText }}
            className="px-0.5 font-sans text-[10px] underline-offset-2 transition hover:underline"
            title="Chuyển bookmark sang trang hiện tại"
          >
            Kẹp ở đây
          </button>
        </div>
      )}

      {/* Interactive Victorian Burgundy Silk Ribbon with Swallowtail V-Cut */}
      <div
        role="button"
        tabIndex={0}
        aria-label={
          isPinnedHere
            ? 'Đã kẹp bookmark ở trang này — bấm hoặc kéo ra để gỡ'
            : hasSavedBookmark
              ? `Đang kẹp bookmark tại ${bookmark?.displayLabel} — bấm để nhảy tới hoặc kéo vào trang để đổi chỗ`
              : 'Kéo vào trang hoặc bấm để kẹp bookmark'
        }
        title={
          isPinnedHere
            ? 'Bấm hoặc kéo ra ngoài để gỡ bookmark'
            : hasSavedBookmark
              ? `Bấm để quay về ${bookmark?.displayLabel} · Kéo vào trang để kẹp ở đây`
              : 'Kéo vào trang hoặc bấm để kẹp dấu trang này'
        }
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (isPinnedHere) onUnpin();
            else if (hasSavedBookmark) onJumpToBookmark();
            else {
              triggerClipAnimation();
              onPinHere();
            }
          }
        }}
        style={{
          transform: isDragging
            ? `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${dragTilt}deg) scale(1.05)`
            : undefined,
          transition: isDragging
            ? 'none'
            : 'height 320ms cubic-bezier(0.22, 1, 0.36, 1), transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease',
          filter: isDragging
            ? 'drop-shadow(0 14px 18px rgba(15, 6, 8, 0.45))'
            : isPinnedHere
              ? 'drop-shadow(0 8px 12px rgba(24, 10, 12, 0.34))'
              : 'drop-shadow(0 4px 8px rgba(20, 8, 10, 0.25))',
        }}
        className={`group pointer-events-auto relative w-[30px] shrink-0 touch-none select-none sm:w-[34px] ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        } ${ribbonHeightClass} ${
          justPinnedAnim && isPinnedHere ? 'animate-bookmark-clip' : ''
        } ${
          isPinnedHere || isDragging
            ? 'opacity-100'
            : 'opacity-85 hover:opacity-100'
        }`}
      >
        {/* Top Brass Clasp Bar */}
        <div
          className="absolute inset-x-0 top-0 z-10 h-[4px]"
          style={{
            background:
              'linear-gradient(90deg, #8E6E3B 0%, #DFC082 50%, #8E6E3B 100%)',
          }}
        />

        {/* Burgundy Silk Ribbon Body with Swallowtail Inverted-V Tail */}
        <div
          className="relative h-full w-full overflow-hidden"
          style={{
            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%)',
            background: isPinnedHere
              ? 'linear-gradient(180deg, #851F2B 0%, #65141F 55%, #4B0D15 100%)'
              : 'linear-gradient(180deg, #74222C 0%, #581720 60%, #421017 100%)',
          }}
        >
          {/* Subtle Vertical Silk Sheen */}
          <div
            className="pointer-events-none absolute inset-y-0 left-[22%] w-[26%]"
            style={{
              background:
                'linear-gradient(90deg, transparent, rgba(255, 224, 210, 0.16), transparent)',
            }}
          />

          {/* Fine Victorian Stitched Gold Edge Borders */}
          <div className="pointer-events-none absolute inset-y-1 left-[3px] w-px border-l border-dashed border-[#D7B776]/65" />
          <div className="pointer-events-none absolute inset-y-1 right-[3px] w-px border-r border-dashed border-[#D7B776]/65" />

          {/* Tiny Gold Victorian Ornament */}
          <div className="flex h-full flex-col items-center justify-start pt-3 text-[#E6CB93]">
            <span className="font-display text-xs leading-none opacity-90">
              ❦
            </span>
            {isPinnedHere && (
              <span className="mt-2 font-mono text-[8px] font-semibold tracking-wider text-[#F2DCAD]/90">
                ★
              </span>
            )}
          </div>
        </div>

        {/* Subtle Drop-Ready Halo while dragging onto book */}
        {isDragging && isOverBook && (
          <div className="pointer-events-none absolute -inset-1.5 rounded-sm border border-dashed border-[#D7B776]/80" />
        )}
      </div>
    </div>
  );
}
