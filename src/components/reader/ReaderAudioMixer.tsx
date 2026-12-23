import { useEffect, useRef, useState } from 'react';
import { BookOpen, CloudRain, Disc3, Headphones } from 'lucide-react';
import { useShopAudio } from '../../contexts/ShopAudioContext';
import { playPaperFlipSfx } from '../../utils/pageFlipSound';
import { READER_THEMES, type PaperTheme } from './readerTheme';

interface ReaderAudioMixerProps {
  theme: PaperTheme;
}

export function ReaderAudioMixer({ theme }: ReaderAudioMixerProps) {
  const {
    bgm,
    isBgmPlaying,
    bgmVolume,
    toggleBgm,
    setBgmVolume,
    ambience,
    isAmbiencePlaying,
    ambienceVolume,
    toggleAmbience,
    setAmbienceVolume,
    sfxEnabled,
    sfxVolume,
    setSfxEnabled,
    setSfxVolume,
  } = useShopAudio();

  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const palette = READER_THEMES[theme];
  const isDark = theme === 'night';
  const anyAmbientActive = isBgmPlaying || isAmbiencePlaying;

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

  const TogglePill = ({
    checked,
    onToggle,
    ariaLabel,
  }: {
    checked: boolean;
    onToggle: () => void;
    ariaLabel: string;
  }) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onToggle}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked
          ? 'bg-amber-600'
          : isDark
            ? 'bg-white/15'
            : 'bg-black/15'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  );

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
        className="relative inline-flex items-center gap-1.5 rounded-full border px-2 py-1.5 text-xs font-medium transition hover:opacity-90 sm:px-3"
        aria-label="Chỉnh âm thanh đọc sách (Audio Mixer)"
        aria-expanded={open}
        title="Âm thanh & Nhạc nền (Audio Mixer)"
      >
        <Headphones className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Âm thanh</span>
        {anyAmbientActive && (
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
        )}
      </button>

      {open && (
        <div
          style={{
            backgroundColor: palette.popoverBg,
            borderColor: palette.popoverBorder,
            color: palette.paperText,
          }}
          className="animate-popover-in fixed inset-x-3 top-16 z-50 mx-auto max-w-sm rounded-2xl border p-4 shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:mx-0 sm:w-80"
        >
          <div className="mb-3.5 flex items-baseline justify-between">
            <p
              style={{ color: palette.mutedText }}
              className="text-[11px] font-semibold uppercase tracking-[0.16em]"
            >
              Audio Mixer
            </p>
            <span
              style={{ color: palette.mutedText }}
              className="text-[10px]"
            >
              Tự động lưu cài đặt
            </span>
          </div>

          <div className="space-y-4">
            {/* 1. Gramophone / Vinyl BGM */}
            <div
              style={{ borderColor: palette.borderColor }}
              className="border-b pb-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Disc3
                    className={`h-4 w-4 shrink-0 text-amber-600 ${
                      isBgmPlaying ? 'animate-spin' : ''
                    }`}
                    style={{ animationDuration: '5s' }}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">
                      Nhạc nền (Gramophone)
                    </p>
                    <p
                      style={{ color: palette.mutedText }}
                      className="truncate text-[10px]"
                    >
                      {bgm.title || 'Vinyl Ambient'}
                    </p>
                  </div>
                </div>
                <TogglePill
                  checked={isBgmPlaying}
                  onToggle={toggleBgm}
                  ariaLabel="Bật/Tắt nhạc nền Gramophone"
                />
              </div>
              <div className="mt-2.5 flex items-center gap-2.5">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={bgmVolume}
                  onChange={(e) => setBgmVolume(Number(e.target.value))}
                  aria-label="Âm lượng nhạc nền Gramophone"
                  className="h-1 flex-1 cursor-pointer accent-amber-600"
                />
                <span
                  style={{ color: palette.mutedText }}
                  className="w-8 text-right font-mono text-[10px] tabular-nums"
                >
                  {Math.round(bgmVolume * 100)}%
                </span>
              </div>
            </div>

            {/* 2. London Rain & Carriage Ambience (YouTube) */}
            <div
              style={{ borderColor: palette.borderColor }}
              className="border-b pb-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <CloudRain
                    className={`h-4 w-4 shrink-0 ${
                      isAmbiencePlaying ? 'text-sky-500' : 'opacity-65'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">
                      Không gian ({ambience.title || 'Mưa London'})
                    </p>
                    <p
                      style={{ color: palette.mutedText }}
                      className="truncate text-[10px]"
                    >
                      Mưa London &amp; Xe ngựa (YouTube)
                    </p>
                  </div>
                </div>
                <TogglePill
                  checked={isAmbiencePlaying}
                  onToggle={toggleAmbience}
                  ariaLabel="Bật/Tắt âm thanh không gian Mưa London"
                />
              </div>
              <div className="mt-2.5 flex items-center gap-2.5">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={ambienceVolume}
                  onChange={(e) => setAmbienceVolume(Number(e.target.value))}
                  aria-label="Âm lượng không gian Mưa London"
                  className="h-1 flex-1 cursor-pointer accent-sky-600"
                />
                <span
                  style={{ color: palette.mutedText }}
                  className="w-8 text-right font-mono text-[10px] tabular-nums"
                >
                  {Math.round(ambienceVolume * 100)}%
                </span>
              </div>
            </div>

            {/* 3. Page Flip SFX */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <BookOpen
                    className={`h-4 w-4 shrink-0 ${
                      sfxEnabled ? 'text-amber-600' : 'opacity-50'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">
                      Hiệu ứng lật sách (SFX)
                    </p>
                    <p
                      style={{ color: palette.mutedText }}
                      className="truncate text-[10px]"
                    >
                      Tiếng giấy sột soạt khi chuyển trang
                    </p>
                  </div>
                </div>
                <TogglePill
                  checked={sfxEnabled}
                  onToggle={() => {
                    const next = !sfxEnabled;
                    setSfxEnabled(next);
                    if (next) playPaperFlipSfx(sfxVolume);
                  }}
                  ariaLabel="Bật/Tắt hiệu ứng lật trang sách"
                />
              </div>
              <div className="mt-2.5 flex items-center gap-2.5">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={!sfxEnabled}
                  value={sfxVolume}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setSfxVolume(v);
                    if (sfxEnabled) playPaperFlipSfx(v);
                  }}
                  aria-label="Âm lượng hiệu ứng lật trang"
                  className="h-1 flex-1 cursor-pointer accent-amber-600 disabled:opacity-35"
                />
                <span
                  style={{ color: palette.mutedText }}
                  className="w-8 text-right font-mono text-[10px] tabular-nums"
                >
                  {Math.round(sfxVolume * 100)}%
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
