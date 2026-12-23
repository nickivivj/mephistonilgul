import { useEffect } from 'react';
import { X } from 'lucide-react';

export interface LightboxImage {
  src: string;
  alt?: string;
}

interface ImageLightboxProps {
  image: LightboxImage | null;
  onClose: () => void;
}

export function ImageLightbox({ image, onClose }: ImageLightboxProps) {
  useEffect(() => {
    if (!image) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [image, onClose]);

  if (!image) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={image.alt || 'Xem ảnh phóng to'}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4 backdrop-blur-sm sm:p-8"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="fixed right-5 top-5 z-50 flex h-10 w-10 items-center justify-center rounded-full border border-[#C4A46B]/40 bg-[#14100D]/80 text-[#F3E9D4] transition hover:border-[#C4A46B] hover:bg-[#231B14]"
        aria-label="Đóng ảnh phóng to"
        title="Đóng (Esc)"
      >
        <X className="h-5 w-5" />
      </button>

      <figure
        className="animate-popover-in flex max-h-[90vh] max-w-[92vw] flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={image.src}
          alt={image.alt || ''}
          className="max-h-[80vh] max-w-full rounded-sm border border-[#C4A46B]/30 object-contain shadow-[0_24px_64px_rgba(0,0,0,0.75)]"
        />
        {image.alt && image.alt.trim() && (
          <figcaption className="mt-4 max-w-2xl text-center font-serif text-sm italic leading-relaxed text-[#E9DEC8]/90">
            {image.alt}
          </figcaption>
        )}
      </figure>
    </div>
  );
}
