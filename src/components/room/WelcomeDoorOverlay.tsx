import { useState } from 'react';
import { DoorOpen } from 'lucide-react';

const ENTERED_SESSION_KEY = 'mephistonilgul_entered_shop';

export function hasEnteredShopInSession(): boolean {
  try {
    return window.sessionStorage.getItem(ENTERED_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

interface WelcomeDoorOverlayProps {
  onEnter: () => void;
}

export function WelcomeDoorOverlay({ onEnter }: WelcomeDoorOverlayProps) {
  const [fading, setFading] = useState(false);
  const [dismissed, setDismissed] = useState(() => hasEnteredShopInSession());

  if (dismissed) return null;

  const handleOpenDoor = () => {
    if (fading) return;
    try {
      window.sessionStorage.setItem(ENTERED_SESSION_KEY, '1');
    } catch {
      // Ignore storage errors
    }

    // Trigger audio unlock + BGM + London Rain synchronously inside click gesture!
    onEnter();

    setFading(true);
    window.setTimeout(() => {
      setDismissed(true);
    }, 720);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mở cửa bước vào mephistonilgul"
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#120F0C]/86 px-6 backdrop-blur-md transition-opacity duration-700 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Subtle Warm Hearth Radial Vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(196, 164, 107, 0.09) 0%, rgba(18, 15, 12, 0.35) 55%, rgba(8, 6, 4, 0.72) 100%)',
        }}
      />

      {/* Minimal Centered Victorian Doorway Plaque */}
      <div className="relative z-10 flex max-w-md flex-col items-center text-center">
        <p className="font-sans text-[10px] font-normal uppercase tracking-[0.34em] text-[#C4A46B]/85">
          221B BAKER STREET
        </p>

        <h1 className="mt-3 font-display text-5xl font-medium tracking-wide text-[#F3E9D4] sm:text-6xl">
          mephistonilgul
        </h1>

        <div className="my-5 flex w-32 items-center justify-center gap-3 opacity-60">
          <div className="h-px flex-1 bg-[#C4A46B]/60" />
          <span className="font-display text-sm text-[#C4A46B]">❦</span>
          <div className="h-px flex-1 bg-[#C4A46B]/60" />
        </div>

        <p className="max-w-sm font-display text-lg font-light italic leading-relaxed text-[#DDD0B8]/85 sm:text-xl">
          Ngoài ô cửa đêm London đang mưa, bên trong lò sưởi vẫn ấm và những
          trang sách đang chờ bạn ghé đọc.
        </p>

        <button
          type="button"
          onClick={handleOpenDoor}
          className="group mt-9 inline-flex items-center gap-2.5 rounded-full border border-[#C4A46B]/65 bg-[#1C1611]/75 px-8 py-3 font-display text-lg font-medium tracking-[0.14em] text-[#F3E9D4] shadow-[0_12px_34px_rgba(0,0,0,0.45)] transition duration-300 hover:border-[#DFC086] hover:bg-[#C4A46B]/18 hover:text-white"
        >
          <DoorOpen className="h-4 w-4 text-[#D2B47C] transition-transform duration-300 group-hover:scale-110" />
          <span>Mở cửa</span>
        </button>

        <p className="mt-4 font-sans text-[10px] tracking-widest text-[#B5A388]/55">
          Âm thanh mưa London &amp; máy hát đĩa than sẽ tự động phát dịu nhẹ
        </p>
      </div>
    </div>
  );
}
