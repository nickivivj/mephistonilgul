import { Disc3, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { VinylBgmSettings } from '../../types/library';

interface VinylBgmControlProps {
  bgm: VinylBgmSettings;
  isPlaying: boolean;
  volume: number;
  onTogglePlay: () => void;
  onVolumeChange: (vol: number) => void;
}

/**
 * Pure Victorian smoked-glass UI control for the persistent Gramophone/Vinyl BGM engine
 * managed by ShopAudioContext (so music continues seamlessly between / and /book/:slug).
 */
export function VinylBgmControl({
  bgm,
  isPlaying,
  volume,
  onTogglePlay,
  onVolumeChange,
}: VinylBgmControlProps) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-[#C4A46B]/35 bg-[rgba(20,16,13,0.72)] px-3 py-1.5 font-sans text-[11px] text-[#EFE4CE] shadow-sm backdrop-blur-md">
      <button
        type="button"
        onClick={onTogglePlay}
        className="inline-flex items-center gap-1.5 transition hover:text-white"
        title={
          isPlaying
            ? `Đang phát Gramophone BGM: ${bgm.title} (Bấm để dừng)`
            : `Bật nhạc nền Gramophone: ${bgm.title}`
        }
      >
        <Disc3
          className={`h-3.5 w-3.5 text-[#D2B47C] ${isPlaying ? 'animate-spin' : ''}`}
          style={{ animationDuration: '5s' }}
        />
        {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
        <span className="hidden max-w-[124px] truncate font-normal tracking-wide md:inline">
          {bgm.title || 'Gramophone BGM'}
        </span>
      </button>

      <div className="hidden items-center gap-1.5 border-l border-[#C4A46B]/25 pl-2 sm:flex">
        <button
          type="button"
          onClick={() => onVolumeChange(volume > 0 ? 0 : 0.45)}
          className="text-[#C7B69B] transition hover:text-[#F4EBD6]"
          aria-label="Tắt/Bật tiếng"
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
          aria-label="Âm lượng nhạc nền Gramophone"
          className="h-[3px] w-14 cursor-pointer accent-[#D2B47C]"
        />
      </div>
    </div>
  );
}
