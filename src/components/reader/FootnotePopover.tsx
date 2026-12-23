import { useEffect, useRef } from 'react';
import { BookMarked, X } from 'lucide-react';
import type { Footnote } from '../../types/library';
import { READER_THEMES, type PaperTheme } from './readerTheme';

export interface AnchorRect {
  top: number;
  bottom: number;
  left: number;
  width: number;
}

interface FootnotePopoverProps {
  footnote: Footnote;
  anchorRect: AnchorRect;
  theme: PaperTheme;
  onClose: () => void;
}

export function FootnotePopover({
  footnote,
  anchorRect,
  theme,
  onClose,
}: FootnotePopoverProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const palette = READER_THEMES[theme];

  useEffect(() => {
    const handlePointerDown = (e: Event) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        const target = e.target as HTMLElement | null;
        if (!target?.closest?.('sup[data-footnote-ref]')) {
          onClose();
        }
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const cardWidth = Math.min(340, window.innerWidth - 28);
  const anchorCenterX = anchorRect.left + anchorRect.width / 2;
  const clampedLeft = Math.max(
    14,
    Math.min(anchorCenterX - cardWidth / 2, window.innerWidth - cardWidth - 14)
  );

  // Place above marker if there's more room above or close to bottom edge
  const spaceBelow = window.innerHeight - anchorRect.bottom;
  const placeAbove = spaceBelow < 185 && anchorRect.top > 180;

  const positionStyle: React.CSSProperties = placeAbove
    ? {
        left: `${clampedLeft}px`,
        bottom: `${window.innerHeight - anchorRect.top + 10}px`,
        width: `${cardWidth}px`,
      }
    : {
        left: `${clampedLeft}px`,
        top: `${anchorRect.bottom + 10}px`,
        width: `${cardWidth}px`,
      };

  return (
    <div
      ref={cardRef}
      style={{
        ...positionStyle,
        backgroundColor: palette.popoverBg,
        borderColor: palette.popoverBorder,
        color: palette.paperText,
      }}
      className="animate-popover-in fixed z-50 rounded-2xl border p-4 shadow-2xl"
      role="dialog"
      aria-label={`Chú thích ${footnote.number}`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            style={{
              backgroundColor: palette.footnoteBg,
              borderColor: palette.footnoteBorder,
              color: palette.footnoteText,
            }}
            className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold"
          >
            <BookMarked className="h-3 w-3" />
            Chú thích [{footnote.number}]
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          style={{ color: palette.mutedText }}
          className="rounded-lg p-1 transition hover:opacity-75"
          aria-label="Đóng chú thích"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed opacity-95">
        {footnote.content}
      </p>
    </div>
  );
}
