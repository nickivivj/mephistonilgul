import { useEffect, useRef, useState } from 'react';
import { BookA, Loader2, Volume2, X } from 'lucide-react';
import {
  lookupWord,
  type DictionaryResult,
} from '../../services/dictionary';
import type { AnchorRect } from './FootnotePopover';
import { READER_THEMES, type PaperTheme } from './readerTheme';

interface DictionaryPopupProps {
  word: string;
  anchorRect: AnchorRect;
  theme: PaperTheme;
  onClose: () => void;
}

export function DictionaryPopup({
  word,
  anchorRect,
  theme,
  onClose,
}: DictionaryPopupProps) {
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DictionaryResult | null>(null);
  const [notFound, setNotFound] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const palette = READER_THEMES[theme];

  // Reset when user selects a different word
  useEffect(() => {
    setExpanded(false);
    setLoading(false);
    setResult(null);
    setNotFound(false);
  }, [word, anchorRect.top, anchorRect.left]);

  useEffect(() => {
    const handleOutside = (e: Event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const handleLookup = async () => {
    setExpanded(true);
    setLoading(true);
    setNotFound(false);
    const data = await lookupWord(word);
    setResult(data);
    setNotFound(!data);
    setLoading(false);
  };

  const handlePlayAudio = () => {
    if (!result?.audioUrl) return;
    const audio = new Audio(result.audioUrl);
    audio.play().catch(() => {});
  };

  const anchorCenterX = anchorRect.left + anchorRect.width / 2;

  if (!expanded) {
    const pillWidth = Math.min(220, window.innerWidth - 24);
    const clampedLeft = Math.max(
      12,
      Math.min(anchorCenterX - pillWidth / 2, window.innerWidth - pillWidth - 12)
    );
    const placeBelow = anchorRect.top < 76;

    return (
      <div
        ref={containerRef}
        onMouseDown={(e) => e.preventDefault()}
        style={{
          left: `${clampedLeft}px`,
          ...(placeBelow
            ? { top: `${anchorRect.bottom + 8}px` }
            : { bottom: `${window.innerHeight - anchorRect.top + 8}px` }),
        }}
        className="animate-popover-in fixed z-50 flex items-center gap-1 rounded-full border border-stone-700/20 bg-[#1d1c1a] px-2 py-1 text-white shadow-xl"
      >
        <button
          type="button"
          onClick={handleLookup}
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-amber-200 transition hover:bg-white/10"
        >
          <BookA className="h-3.5 w-3.5" />
          <span>Tra từ</span>
          <span className="max-w-[100px] truncate font-normal text-stone-300">
            “{word}”
          </span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-1 text-stone-400 transition hover:bg-white/10 hover:text-white"
          aria-label="Đóng"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    );
  }

  const cardWidth = Math.min(360, window.innerWidth - 28);
  const clampedLeft = Math.max(
    14,
    Math.min(anchorCenterX - cardWidth / 2, window.innerWidth - cardWidth - 14)
  );
  const spaceBelow = window.innerHeight - anchorRect.bottom;
  const placeAbove = spaceBelow < 260 && anchorRect.top > 240;

  return (
    <div
      ref={containerRef}
      style={{
        left: `${clampedLeft}px`,
        width: `${cardWidth}px`,
        ...(placeAbove
          ? { bottom: `${window.innerHeight - anchorRect.top + 10}px` }
          : { top: `${anchorRect.bottom + 10}px` }),
        backgroundColor: palette.popoverBg,
        borderColor: palette.popoverBorder,
        color: palette.paperText,
      }}
      className="animate-popover-in fixed z-50 max-h-[340px] overflow-y-auto rounded-2xl border p-4 shadow-2xl"
      role="dialog"
      aria-label={`Từ điển: ${word}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-serif text-lg font-semibold leading-tight">
            {result?.word ?? word}
          </span>
          {result?.phonetic && (
            <span
              style={{ color: palette.mutedText }}
              className="font-mono text-xs"
            >
              {result.phonetic}
            </span>
          )}
          {result?.audioUrl && (
            <button
              type="button"
              onClick={handlePlayAudio}
              style={{ color: palette.footnoteText }}
              className="rounded-full p-1 transition hover:opacity-75"
              title="Nghe phát âm"
            >
              <Volume2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          style={{ color: palette.mutedText }}
          className="rounded-lg p-1 transition hover:opacity-75"
          aria-label="Đóng từ điển"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {loading ? (
        <div
          style={{ color: palette.mutedText }}
          className="flex items-center gap-2 py-6 text-xs"
        >
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Đang tra từ điển...</span>
        </div>
      ) : notFound || !result ? (
        <div className="py-4 text-xs leading-relaxed opacity-80">
          Không tìm thấy định nghĩa cho từ <strong>“{word}”</strong> trong từ
          điển trực tuyến. Thử chọn dạng nguyên thể hoặc một từ đơn khác.
        </div>
      ) : (
        <div className="mt-3 space-y-3 text-[13px]">
          {result.meanings.map((meaning, idx) => (
            <div key={`${meaning.partOfSpeech}-${idx}`} className="space-y-1">
              <span
                style={{
                  backgroundColor: palette.footnoteBg,
                  color: palette.footnoteText,
                }}
                className="inline-block rounded px-2 py-0.5 text-[11px] font-semibold italic"
              >
                {meaning.partOfSpeech}
              </span>
              <ul className="list-disc space-y-1 pl-4 leading-relaxed opacity-90">
                {meaning.definitions.map((def, dIdx) => (
                  <li key={dIdx}>{def}</li>
                ))}
              </ul>
              {meaning.example && (
                <p
                  style={{ color: palette.mutedText }}
                  className="pl-4 text-xs italic"
                >
                  “{meaning.example}”
                </p>
              )}
            </div>
          ))}
          <div
            style={{
              borderColor: palette.borderColor,
              color: palette.mutedText,
            }}
            className="border-t pt-2 text-[10px] uppercase tracking-wider"
          >
            Nguồn: {result.source}
          </div>
        </div>
      )}
    </div>
  );
}
