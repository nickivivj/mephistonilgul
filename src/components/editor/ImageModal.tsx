import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, X } from 'lucide-react';

interface ImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (src: string, alt: string) => void;
}

export function ImageModal({ isOpen, onClose, onConfirm }: ImageModalProps) {
  const [src, setSrc] = useState('');
  const [alt, setAlt] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSrc('');
      setAlt('');
      const timer = setTimeout(() => inputRef.current?.focus(), 20);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = src.trim();
    if (!trimmed) return;
    onConfirm(trimmed, alt.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <ImageIcon className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Chèn hình ảnh
              </h3>
              <p className="text-xs text-slate-500">
                Dán đường dẫn ảnh (URL) để chèn vào bài viết
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label
              htmlFor="editor-img-url"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              URL hình ảnh <span className="text-red-500">*</span>
            </label>
            <input
              id="editor-img-url"
              ref={inputRef}
              type="url"
              required
              value={src}
              onChange={(e) => setSrc(e.target.value)}
              placeholder="https://example.com/photo.jpg"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          <div>
            <label
              htmlFor="editor-img-alt"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Mô tả ảnh (Alt text — tùy chọn)
            </label>
            <input
              id="editor-img-alt"
              type="text"
              value={alt}
              onChange={(e) => setAlt(e.target.value)}
              placeholder="Chú thích ngắn cho ảnh..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          {src.trim() && (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
              <img
                src={src.trim()}
                alt={alt || 'Xem trước'}
                className="max-h-44 w-full object-contain"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={!src.trim()}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
            >
              Chèn ảnh
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
