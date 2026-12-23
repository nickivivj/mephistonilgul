import { useState } from 'react';
import { CloudRain, Volume2, VolumeX } from 'lucide-react';
import type { AmbienceSettings } from '../../types/library';

interface LondonAmbienceControlProps {
  ambience: AmbienceSettings;
  isPlaying: boolean;
  volume: number; // 0..1 (default 0.35)
  onTogglePlay: () => void;
  onVolumeChange: (vol: number) => void;
}

/**
 * Pure Victorian smoked-glass UI control for the persistent London Rain YouTube ambience
 * managed by ShopAudioContext (independent from Gramophone BGM, survives page navigation).
 */
export function LondonAmbienceControl({
  ambience,
  isPlaying,
  volume,
  onTogglePlay,
  onVolumeChange,
}: LondonAmbienceControlProps) {
  const [sliderOpen, setSliderOpen] = useState(false);
  const label = ambience?.title?.trim() || 'Mưa London';

  return (
    <div
      className="fixed bottom-[calc(4.4rem+env(safe-area-inset-bottom))] left-3 z-30 md:bottom-4 md:left-5"
      onMouseEnter={() => setSliderOpen(true)}
      onMouseLeave={() => setSliderOpen(false)}
    >
      <div className="inline-flex items-center gap-2 rounded-full border border-[#C4A46B]/35 bg-[rgba(20,16,13,0.76)] px-2.5 py-1.5 font-sans text-[11px] text-[#EFE4CE] shadow-[0_10px_28px_rgba(0,0,0,0.45)] backdrop-blur-md transition hover:border-[#C4A46B]/60 sm:px-3">
        <button
          type="button"
          onClick={() => {
            onTogglePlay();
            setSliderOpen(true);
          }}
          className="inline-flex items-center gap-1.5 transition hover:text-white"
          title={
            isPlaying
              ? `Đang phát ${label} (${Math.round(volume * 100)}%) — Bấm để tắt`
              : `Bật âm thanh không gian: ${label}`
          }
        >
          <CloudRain
            className={`h-3.5 w-3.5 transition ${
              isPlaying ? 'text-[#9AC2E4]' : 'text-[#C9B38B]'
            }`}
          />
          <span className="hidden max-w-[108px] truncate font-normal tracking-wide sm:inline">
            {label}
          </span>
          <span
            className={`h-1.5 w-1.5 rounded-full transition ${
              isPlaying ? 'animate-pulse bg-[#9AC2E4]' : 'bg-[#C4A46B]/30'
            }`}
          />
        </button>

        {/* Expandable Compact Volume Slider (visible on hover or click) */}
        <div
          className={`flex items-center gap-1.5 overflow-hidden border-l border-[#C4A46B]/25 transition-all duration-200 ${
            sliderOpen
              ? 'ml-0.5 max-w-[110px] pl-2 opacity-100'
              : 'max-w-0 border-l-0 pl-0 opacity-0'
          }`}
        >
          <button
            type="button"
            onClick={() => onVolumeChange(volume > 0 ? 0 : 0.35)}
            className="text-[#C7B69B] transition hover:text-[#F4EBD6]"
            aria-label="Tắt/Bật âm lượng mưa London"
          >
            {volume === 0 ? (
              <VolumeX className="h-3 w-3" />
            ) : (
              <Volume2 className="h-3 w-3" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label="Âm lượng âm thanh nền Mưa London"
            className="h-[3px] w-14 cursor-pointer accent-[#9AC2E4]"
          />
        </div>
      </div>
    </div>
  );
}
