import { useEffect, useRef, useState } from 'react';
import { Check, Type } from 'lucide-react';
import {
  FONT_FAMILY_CONFIG,
  FONT_SIZE_CONFIG,
  READER_THEMES,
  type FontFamilyKey,
  type FontSizeKey,
  type PaperTheme,
  type ReaderSettings,
} from './readerTheme';

interface ReaderSettingsToolbarProps {
  settings: ReaderSettings;
  onChange: (next: ReaderSettings) => void;
}

export function ReaderSettingsToolbar({
  settings,
  onChange,
}: ReaderSettingsToolbarProps) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const palette = READER_THEMES[settings.theme];

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: Event) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const isDark = settings.theme === 'night';

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        style={{
          borderColor: palette.borderColor,
          color: palette.paperText,
          backgroundColor: open
            ? isDark
              ? 'rgba(255,255,255,0.12)'
              : 'rgba(0,0,0,0.06)'
            : 'transparent',
        }}
        className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-semibold tracking-wide transition hover:opacity-90 sm:gap-1.5 sm:px-3.5"
        aria-label="Cài đặt hiển thị đọc sách"
        aria-expanded={open}
      >
        <Type className="h-3.5 w-3.5" />
        <span>Aa</span>
      </button>

      {open && (
        <div
          style={{
            backgroundColor: palette.popoverBg,
            borderColor: palette.popoverBorder,
            color: palette.paperText,
          }}
          className="animate-popover-in fixed inset-x-3 top-16 z-50 mx-auto max-w-sm rounded-2xl border p-4 shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:mx-0 sm:w-72"
        >
          {/* Paper Theme */}
          <div>
            <p
              style={{ color: palette.mutedText }}
              className="mb-2 text-[11px] font-semibold uppercase tracking-wider"
            >
              Màu giấy
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(['white', 'cream', 'night'] as PaperTheme[]).map((themeKey) => {
                const item = READER_THEMES[themeKey];
                const active = settings.theme === themeKey;
                return (
                  <button
                    key={themeKey}
                    type="button"
                    onClick={() => onChange({ ...settings, theme: themeKey })}
                    style={{
                      backgroundColor: item.swatchBg,
                      color: item.swatchText,
                    }}
                    className={`relative flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-[11px] font-medium transition ${
                      active
                        ? 'border-amber-600 ring-2 ring-amber-500/35'
                        : 'border-black/15 hover:opacity-90'
                    }`}
                  >
                    {active && (
                      <span className="absolute right-1.5 top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-600 text-white">
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    )}
                    <span className="font-serif text-sm font-semibold">Aa</span>
                    <span className="mt-0.5 text-[10px] opacity-80">
                      {themeKey === 'white'
                        ? 'Trắng'
                        : themeKey === 'cream'
                          ? 'Vàng kem'
                          : 'Ban đêm'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font Size */}
          <div className="mt-4">
            <p
              style={{ color: palette.mutedText }}
              className="mb-2 text-[11px] font-semibold uppercase tracking-wider"
            >
              Cỡ chữ
            </p>
            <div
              style={{ borderColor: palette.borderColor }}
              className="grid grid-cols-3 rounded-xl border p-1"
            >
              {(['sm', 'md', 'lg'] as FontSizeKey[]).map((sizeKey) => {
                const active = settings.fontSize === sizeKey;
                return (
                  <button
                    key={sizeKey}
                    type="button"
                    onClick={() => onChange({ ...settings, fontSize: sizeKey })}
                    style={{
                      backgroundColor: active
                        ? isDark
                          ? '#2e3543'
                          : '#1c1917'
                        : 'transparent',
                      color: active ? '#ffffff' : palette.paperText,
                    }}
                    className="rounded-lg py-1.5 text-xs font-medium transition"
                  >
                    {FONT_SIZE_CONFIG[sizeKey].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font Family */}
          <div className="mt-4">
            <p
              style={{ color: palette.mutedText }}
              className="mb-2 text-[11px] font-semibold uppercase tracking-wider"
            >
              Kiểu chữ
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(['serif', 'sans'] as FontFamilyKey[]).map((famKey) => {
                const active = settings.fontFamily === famKey;
                return (
                  <button
                    key={famKey}
                    type="button"
                    onClick={() =>
                      onChange({ ...settings, fontFamily: famKey })
                    }
                    style={{
                      fontFamily: FONT_FAMILY_CONFIG[famKey].css,
                      borderColor: active ? '#d97706' : palette.borderColor,
                      backgroundColor: active
                        ? isDark
                          ? 'rgba(217, 119, 6, 0.16)'
                          : 'rgba(217, 119, 6, 0.09)'
                        : 'transparent',
                    }}
                    className="rounded-xl border px-3 py-2 text-left transition"
                  >
                    <div className="text-sm font-semibold">
                      {famKey === 'serif' ? 'Serif' : 'Sans-serif'}
                    </div>
                    <div
                      style={{ color: palette.mutedText }}
                      className="text-[10px]"
                    >
                      {famKey === 'serif' ? 'Cổ điển' : 'Hiện đại'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
