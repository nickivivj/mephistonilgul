import { useEffect, useRef, useState } from 'react';
import { PageFlip } from 'page-flip';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Book } from '../../types/library';
import { formatReadingTime } from '../../utils/format';
import { sanitizeSingleWord } from '../../services/dictionary';
import type { AnchorRect } from './FootnotePopover';
import {
  FONT_FAMILY_CONFIG,
  FONT_SIZE_CONFIG,
  READER_THEMES,
  type ReaderSettings,
} from './readerTheme';

export interface TocEntry {
  chapterId: string;
  order: number;
  title: string;
  pageIndex: number;
  displayPageNumber: number;
}

export interface BookSpreadPage {
  kind: 'cover' | 'toc' | 'content' | 'end';
  html?: string;
  pageNumber?: number;
  chapterTitle?: string;
  tocEntries?: TocEntry[];
}

interface FlipBookViewProps {
  book: Book;
  shelfName?: string;
  showCoverSpread: boolean;
  pages: BookSpreadPage[];
  pageWidth: number;
  pageHeight: number;
  isMobile: boolean;
  currentPageIndex: number;
  settings: ReaderSettings;
  onPageChange: (index: number) => void;
  onFootnoteClick: (
    footnoteId: string | null,
    footnoteNumber: number,
    rect: AnchorRect
  ) => void;
  onWordSelect: (word: string, rect: AnchorRect) => void;
  onImageClick?: (src: string, alt: string) => void;
  onPageFlipSound?: () => void;
}

function escapeHtml(text?: string | null): string {
  return (text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function FlipBookView({
  book,
  shelfName,
  showCoverSpread,
  pages,
  pageWidth,
  pageHeight,
  isMobile,
  currentPageIndex,
  settings,
  onPageChange,
  onFootnoteClick,
  onWordSelect,
  onImageClick,
  onPageFlipSound,
}: FlipBookViewProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const pageFlipRef = useRef<PageFlip | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [swipeOffset, setSwipeOffset] = useState(0);

  const palette = READER_THEMES[settings.theme];
  const fontCfg = FONT_SIZE_CONFIG[settings.fontSize];
  const famCfg = FONT_FAMILY_CONFIG[settings.fontFamily];

  const onPageChangeRef = useRef(onPageChange);
  onPageChangeRef.current = onPageChange;

  const onPageFlipSoundRef = useRef(onPageFlipSound);
  onPageFlipSoundRef.current = onPageFlipSound;

  const initialStartPageRef = useRef(currentPageIndex);
  initialStartPageRef.current = currentPageIndex;

  // Mount / re-mount desktop StPageFlip instance whenever pagination or dimensions change
  useEffect(() => {
    if (isMobile || !hostRef.current || pages.length === 0) return;

    const host = hostRef.current;
    host.innerHTML = '';

    const stage = document.createElement('div');
    stage.className = 'flipbook-stage';
    host.appendChild(stage);

    const pageNodes: HTMLElement[] = pages.map((p, idx) => {
      const el = document.createElement('div');
      el.className = 'book-page-sheet';

      const isLeftSide = showCoverSpread ? idx > 0 && idx % 2 === 1 : idx % 2 === 0;
      const pageShadow =
        p.kind === 'cover'
          ? 'inset 12px 0 20px -10px rgba(0,0,0,0.28)'
          : isLeftSide
            ? palette.gutterShadowLeft
            : palette.gutterShadowRight;

      if (p.kind === 'cover') {
        el.setAttribute('data-density', 'hard');
        const coverBg = book.spineColor || '#2c221b';
        const coverFg = book.spineTextColor || '#f7efe2';
        const chapterMeta =
          book.type === 'long'
            ? `Truyện dài · ${book.chapterCount || 1} chương`
            : 'Truyện ngắn';

        el.innerHTML = `
          <div style="display:flex;flex-direction:column;justify-content:space-between;width:100%;height:100%;padding:40px 36px;position:relative;box-sizing:border-box;overflow:hidden;background-color:${coverBg};color:${coverFg};box-shadow:${pageShadow};">
            ${
              book.coverImage
                ? `<div style="position:absolute;inset:0;background-image:url('${book.coverImage.replace(/'/g, "\\'")}');background-size:cover;background-position:center;opacity:0.24;"></div>`
                : ''
            }
            <div style="position:relative;z-index:1;display:flex;justify-content:space-between;align-items:center;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;opacity:0.75;">
              <span>mephistonilgul</span>
              <span>${escapeHtml(shelfName || chapterMeta)}</span>
            </div>
            <div style="position:relative;z-index:1;margin:auto 0;padding:24px 0;border-top:1px solid currentColor;border-bottom:1px solid currentColor;border-color:color-mix(in srgb, currentColor 25%, transparent);">
              <p style="margin:0 0 10px;font-size:10px;letter-spacing:0.2em;text-transform:uppercase;opacity:0.72;font-family:'Inter',sans-serif;">
                ${escapeHtml(chapterMeta)}
              </p>
              <h1 style="font-family:'Newsreader',Georgia,serif;font-size:32px;line-height:1.22;font-weight:600;margin:0;">
                ${escapeHtml(book.title)}
              </h1>
              ${
                book.subtitle
                  ? `<p style="margin:14px 0 0;font-size:14px;line-height:1.6;opacity:0.84;font-family:'Inter',sans-serif;">${escapeHtml(book.subtitle)}</p>`
                  : ''
              }
            </div>
            <div style="position:relative;z-index:1;display:flex;justify-content:space-between;align-items:center;font-size:11px;opacity:0.75;">
              <span>${escapeHtml(formatReadingTime(book.content))}</span>
              <span>Nhấn mũi tên để mở sách →</span>
            </div>
          </div>
        `;
      } else if (p.kind === 'toc') {
        const rowsHtml = (p.tocEntries ?? [])
          .map(
            (entry) => `
            <button
              type="button"
              data-jump-page="${entry.pageIndex}"
              style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;width:100%;padding:9px 6px;border:0;border-bottom:1px solid ${palette.borderColor};background:transparent;color:${palette.paperText};text-align:left;cursor:pointer;font-family:${famCfg.css};"
            >
              <span style="display:flex;align-items:baseline;gap:10px;min-width:0;">
                <span style="font-family:'Inter',sans-serif;font-size:10px;letter-spacing:0.14em;text-transform:uppercase;color:${palette.mutedText};flex-shrink:0;">
                  Ch. ${String(entry.order).padStart(2, '0')}
                </span>
                <span style="font-size:15px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                  ${escapeHtml(entry.title)}
                </span>
              </span>
              <span style="font-family:'Inter',sans-serif;font-size:11px;color:${palette.mutedText};flex-shrink:0;">
                tr. ${entry.displayPageNumber}
              </span>
            </button>
          `
          )
          .join('');

        el.innerHTML = `
          <div style="display:flex;flex-direction:column;width:100%;height:100%;padding:32px 34px 24px;box-sizing:border-box;overflow:hidden;background-color:${palette.paperBg};color:${palette.paperText};box-shadow:${pageShadow};border:1px solid ${palette.borderColor};">
            <div style="padding-bottom:14px;border-bottom:1px solid ${palette.borderColor};margin-bottom:14px;">
              <p style="margin:0;font-family:'Inter',sans-serif;font-size:10px;letter-spacing:0.2em;text-transform:uppercase;color:${palette.mutedText};">
                ${escapeHtml(book.title)}
              </p>
              <h2 style="margin:6px 0 0;font-family:'Newsreader',Georgia,serif;font-size:24px;font-weight:600;">
                Mục lục chương
              </h2>
            </div>
            <div style="flex:1;overflow-y:auto;padding-right:4px;">
              ${rowsHtml}
            </div>
            <div style="padding-top:10px;text-align:center;font-size:11px;color:${palette.mutedText};user-select:none;">
              Bấm tên chương để chuyển nhanh
            </div>
          </div>
        `;
      } else if (p.kind === 'end') {
        el.innerHTML = `
          <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;height:100%;padding:40px;box-sizing:border-box;overflow:hidden;text-align:center;background-color:${palette.paperBg};color:${palette.paperText};box-shadow:${pageShadow};font-family:'Newsreader',Georgia,serif;">
            <div style="width:40px;height:1px;background:currentColor;margin-bottom:16px;opacity:0.35;"></div>
            <p style="font-size:16px;font-style:italic;margin:0;opacity:0.65;">Hết</p>
            <p style="font-size:12px;margin-top:8px;letter-spacing:0.12em;text-transform:uppercase;opacity:0.5;">mephistonilgul</p>
          </div>
        `;
      } else {
        const runningTitle = p.chapterTitle || book.title;
        el.innerHTML = `
          <div style="display:flex;flex-direction:column;width:100%;height:100%;padding:36px 46px 28px;box-sizing:border-box;overflow:hidden;background-color:${palette.paperBg};color:${palette.paperText};box-shadow:${pageShadow};border:1px solid ${palette.borderColor};">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;letter-spacing:0.06em;color:${palette.mutedText};padding-bottom:12px;margin-bottom:16px;border-bottom:1px solid ${palette.borderColor};user-select:none;">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:75%;">${escapeHtml(runningTitle)}</span>
              <span>${p.pageNumber ?? idx + 1}</span>
            </div>
            <div class="reader-prose" style="flex:1;overflow:hidden;font-size:${fontCfg.px}px;line-height:${fontCfg.lineHeight};font-family:${famCfg.css};user-select:text;-webkit-user-select:text;cursor:text;">
              ${p.html ?? ''}
            </div>
            <div style="display:flex;justify-content:center;padding-top:12px;font-size:11px;color:${palette.mutedText};user-select:none;">
              <span>— ${p.pageNumber ?? idx + 1} —</span>
            </div>
          </div>
        `;
      }

      stage.appendChild(el);
      return el;
    });

    const startPage = Math.max(
      0,
      Math.min(initialStartPageRef.current, pages.length - 1)
    );

    const flip = new PageFlip(stage, {
      width: pageWidth,
      height: pageHeight,
      size: 'fixed',
      startPage,
      drawShadow: true,
      maxShadowOpacity: settings.theme === 'night' ? 0.55 : 0.32,
      flippingTime: 650,
      showCover: showCoverSpread,
      usePortrait: false,
      autoSize: true,
      useMouseEvents: false,
      disableFlipByClick: false,
      clickEventForward: true,
      showPageCorners: true,
    });

    flip.loadFromHTML(pageNodes);

    flip.on('flip', (e) => {
      const nextIdx = typeof e.data === 'number' ? e.data : 0;
      onPageChangeRef.current(nextIdx);
    });

    pageFlipRef.current = flip;

    return () => {
      try {
        flip.destroy();
      } catch {
        // Ignore cleanup errors on rapid unmount
      }
      pageFlipRef.current = null;
      host.innerHTML = '';
    };
  }, [
    isMobile,
    showCoverSpread,
    pages,
    pageWidth,
    pageHeight,
    book.title,
    book.subtitle,
    book.coverImage,
    book.spineColor,
    book.spineTextColor,
    book.content,
    book.type,
    book.chapterCount,
    shelfName,
    palette.paperBg,
    palette.paperText,
    palette.mutedText,
    palette.borderColor,
    palette.gutterShadowLeft,
    palette.gutterShadowRight,
    fontCfg.px,
    fontCfg.lineHeight,
    famCfg.css,
    settings.theme,
  ]);

  const goToNext = () => {
    if (isMobile) {
      if (currentPageIndex < pages.length - 1) {
        onPageFlipSoundRef.current?.();
        onPageChange(currentPageIndex + 1);
      }
      return;
    }
    if (pageFlipRef.current) {
      onPageFlipSoundRef.current?.();
      pageFlipRef.current.flipNext('bottom');
    }
  };

  const goToPrev = () => {
    if (isMobile) {
      if (currentPageIndex > 0) {
        onPageFlipSoundRef.current?.();
        onPageChange(currentPageIndex - 1);
      }
      return;
    }
    if (pageFlipRef.current) {
      onPageFlipSoundRef.current?.();
      pageFlipRef.current.flipPrev('bottom');
    }
  };

  // Keyboard ArrowLeft / ArrowRight flipping
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        goToNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goToPrev();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  // Sync when progress scrubber or TOC jumps directly to a target page on desktop
  useEffect(() => {
    if (isMobile || !pageFlipRef.current) return;
    const currentFlipIdx = pageFlipRef.current.getCurrentPageIndex();
    if (currentFlipIdx !== currentPageIndex) {
      const sameSpread = showCoverSpread
        ? currentFlipIdx > 0 &&
          currentPageIndex > 0 &&
          Math.floor((currentFlipIdx - 1) / 2) ===
            Math.floor((currentPageIndex - 1) / 2)
        : Math.floor(currentFlipIdx / 2) === Math.floor(currentPageIndex / 2);

      if (!sameSpread) {
        pageFlipRef.current.turnToPage(currentPageIndex);
      }
    }
  }, [currentPageIndex, isMobile, showCoverSpread]);

  // Delegated click handler for Images (Lightbox), Footnotes AND TOC chapter jump buttons
  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;

    // Handle Image click -> Lightbox
    if (target?.tagName === 'IMG' && target.closest('.reader-prose')) {
      const img = target as HTMLImageElement;
      if (img.src && onImageClick) {
        e.stopPropagation();
        onImageClick(img.src, img.alt || '');
        return;
      }
    }

    // Handle TOC chapter jump
    const jumpBtn = target?.closest?.('[data-jump-page]');
    if (jumpBtn) {
      e.stopPropagation();
      const rawIdx = jumpBtn.getAttribute('data-jump-page');
      const idx = rawIdx ? Number.parseInt(rawIdx, 10) : NaN;
      if (!Number.isNaN(idx) && idx >= 0 && idx < pages.length) {
        onPageChange(idx);
      }
      return;
    }

    // Handle Footnote marker click
    const supEl = target?.closest?.('sup[data-footnote-ref]');
    if (supEl) {
      e.stopPropagation();
      const fnId = supEl.getAttribute('data-footnote-id');
      const rawNum = supEl.getAttribute('data-footnote-number');
      const parsedNum = rawNum ? Number.parseInt(rawNum, 10) : 1;
      const rect = supEl.getBoundingClientRect();
      onFootnoteClick(fnId, Number.isNaN(parsedNum) ? 1 : parsedNum, {
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        width: rect.width,
      });
      return;
    }

    // Mobile Kindle-like edge tap to flip page (left 16% = prev, right 16% = next)
    if (isMobile && !target?.closest?.('button, a')) {
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return;
      const box = e.currentTarget.getBoundingClientRect();
      const relX = (e.clientX - box.left) / Math.max(1, box.width);
      if (relX < 0.16) {
        goToPrev();
      } else if (relX > 0.84) {
        goToNext();
      }
    }
  };

  // Text selection listener for single-word Dictionary Lookup
  const handleSelectionCheck = () => {
    window.setTimeout(() => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;

      const selectedText = sel.toString();
      const singleWord = sanitizeSingleWord(selectedText);
      if (!singleWord) return;

      const range = sel.getRangeAt(0);
      const ancestor =
        range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
          ? (range.commonAncestorContainer as HTMLElement)
          : range.commonAncestorContainer.parentElement;

      if (!ancestor?.closest?.('.reader-prose')) return;

      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;

      onWordSelect(singleWord, {
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        width: rect.width,
      });
    }, 10);
  };

  // Mobile smooth swipe view
  if (isMobile) {
    const current = pages[currentPageIndex] ?? pages[0];
    return (
      <div
        className="relative flex h-full w-full flex-1 items-center justify-center overflow-hidden"
        onClick={handleContainerClick}
        onMouseUp={handleSelectionCheck}
        onTouchEnd={(e) => {
          handleSelectionCheck();
          const start = touchStartRef.current;
          touchStartRef.current = null;
          setSwipeOffset(0);
          if (!start || e.changedTouches.length === 0) return;

          const sel = window.getSelection();
          if (sel && !sel.isCollapsed) return;

          const touch = e.changedTouches[0];
          const dx = touch.clientX - start.x;
          const dy = touch.clientY - start.y;

          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
            if (dx < 0) goToNext();
            else goToPrev();
          }
        }}
        onTouchStart={(e) => {
          if (e.touches.length !== 1) return;
          touchStartRef.current = {
            x: e.touches[0].clientX,
            y: e.touches[0].clientY,
          };
        }}
        onTouchMove={(e) => {
          const start = touchStartRef.current;
          if (!start || e.touches.length !== 1) return;
          const sel = window.getSelection();
          if (sel && !sel.isCollapsed) return;
          const dx = e.touches[0].clientX - start.x;
          const dy = e.touches[0].clientY - start.y;
          if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 12) {
            setSwipeOffset(Math.max(-90, Math.min(90, dx * 0.45)));
          }
        }}
      >
        <div
          key={currentPageIndex}
          style={{
            width: `${pageWidth}px`,
            height: `${pageHeight}px`,
            backgroundColor:
              current?.kind === 'cover'
                ? book.spineColor || '#2c221b'
                : palette.paperBg,
            color:
              current?.kind === 'cover'
                ? book.spineTextColor || '#f7efe2'
                : palette.paperText,
            borderColor: palette.borderColor,
            transform: `translateX(${swipeOffset}px)`,
            transition:
              swipeOffset === 0
                ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)'
                : 'none',
          }}
          className="animate-page-fade relative flex flex-col overflow-hidden rounded-xl border shadow-xl"
        >
          {current?.kind === 'cover' ? (
            <div className="relative flex h-full flex-col justify-between p-7">
              {book.coverImage && (
                <div
                  className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-25"
                  style={{ backgroundImage: `url(${book.coverImage})` }}
                />
              )}
              <div className="relative z-10 flex items-center justify-between text-[10px] uppercase tracking-[0.16em] opacity-75">
                <span>mephistonilgul</span>
                <span>{shelfName || `Truyện dài · ${book.chapterCount} chương`}</span>
              </div>
              <div className="relative z-10 my-auto border-y border-current/25 py-6">
                <h1 className="font-serif text-3xl font-semibold leading-tight">
                  {book.title}
                </h1>
                {book.subtitle && (
                  <p className="mt-3 text-sm leading-relaxed opacity-85">
                    {book.subtitle}
                  </p>
                )}
              </div>
              <div className="relative z-10 flex items-center justify-between text-xs opacity-75">
                <span>{formatReadingTime(book.content)}</span>
                <span>Vuốt sang trái để đọc →</span>
              </div>
            </div>
          ) : current?.kind === 'toc' ? (
            <div className="flex h-full flex-col px-6 py-6">
              <div
                style={{ borderColor: palette.borderColor }}
                className="mb-3 border-b pb-3"
              >
                <p
                  style={{ color: palette.mutedText }}
                  className="text-[10px] uppercase tracking-[0.18em]"
                >
                  {book.title}
                </p>
                <h2 className="mt-1 font-serif text-2xl font-semibold">
                  Mục lục chương
                </h2>
              </div>
              <div className="flex-1 space-y-1 overflow-y-auto">
                {(current.tocEntries ?? []).map((entry) => (
                  <button
                    key={entry.chapterId}
                    type="button"
                    data-jump-page={entry.pageIndex}
                    style={{ borderColor: palette.borderColor }}
                    className="flex w-full items-baseline justify-between gap-3 border-b py-2.5 text-left transition hover:opacity-75"
                  >
                    <span className="flex min-w-0 items-baseline gap-2.5">
                      <span
                        style={{ color: palette.mutedText }}
                        className="shrink-0 text-[10px] uppercase tracking-widest"
                      >
                        Ch. {String(entry.order).padStart(2, '0')}
                      </span>
                      <span className="truncate font-serif text-[15px] font-medium">
                        {entry.title}
                      </span>
                    </span>
                    <span
                      style={{ color: palette.mutedText }}
                      className="shrink-0 text-[11px]"
                    >
                      tr. {entry.displayPageNumber}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : current?.kind === 'end' ? (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center font-serif opacity-60">
              <div className="mb-3 h-px w-10 bg-current opacity-50" />
              <p className="italic">Hết</p>
              <p className="mt-2 text-xs uppercase tracking-widest">
                mephistonilgul
              </p>
            </div>
          ) : (
            <div className="flex h-full flex-col px-6 py-5">
              <div
                style={{
                  color: palette.mutedText,
                  borderColor: palette.borderColor,
                }}
                className="mb-3 flex items-center justify-between border-b pb-2.5 text-[11px]"
              >
                <span className="max-w-[78%] truncate">
                  {current?.chapterTitle || book.title}
                </span>
                <span>{current?.pageNumber ?? currentPageIndex + 1}</span>
              </div>
              <div
                className="reader-prose flex-1 overflow-hidden"
                style={{
                  fontSize: `${fontCfg.px}px`,
                  lineHeight: fontCfg.lineHeight,
                  fontFamily: famCfg.css,
                }}
                dangerouslySetInnerHTML={{ __html: current?.html ?? '' }}
              />
              <div
                style={{ color: palette.mutedText }}
                className="pt-2 text-center text-[11px]"
              >
                — {current?.pageNumber ?? currentPageIndex + 1} —
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Desktop 3D PageFlip Spread View
  const canGoPrev = currentPageIndex > 0;
  const canGoNext = showCoverSpread
    ? currentPageIndex < pages.length - 1
    : currentPageIndex + 2 < pages.length;

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden px-12">
      <button
        type="button"
        disabled={!canGoPrev}
        onClick={goToPrev}
        style={{
          color: palette.paperText,
          borderColor: palette.borderColor,
          backgroundColor: palette.chromeBg,
        }}
        className="absolute left-0 z-20 flex h-11 w-11 items-center justify-center rounded-full border shadow-md backdrop-blur transition hover:scale-105 disabled:pointer-events-none disabled:opacity-25"
        aria-label="Trang trước"
        title="Trang trước (←)"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>

      <div
        className="relative flex h-full items-center justify-center overflow-hidden rounded-md"
        style={{
          filter:
            settings.theme === 'night'
              ? 'drop-shadow(0 24px 48px rgba(0,0,0,0.65))'
              : 'drop-shadow(0 22px 42px rgba(24, 18, 12, 0.2))',
        }}
        onClick={handleContainerClick}
        onMouseUp={handleSelectionCheck}
      >
        <div ref={hostRef} />
      </div>

      <button
        type="button"
        disabled={!canGoNext}
        onClick={goToNext}
        style={{
          color: palette.paperText,
          borderColor: palette.borderColor,
          backgroundColor: palette.chromeBg,
        }}
        className="absolute right-0 z-20 flex h-11 w-11 items-center justify-center rounded-full border shadow-md backdrop-blur transition hover:scale-105 disabled:pointer-events-none disabled:opacity-25"
        aria-label="Trang sau"
        title="Trang sau (→)"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}
