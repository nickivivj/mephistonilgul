import { useEffect, useRef, useState } from 'react';
import { BookMarked, X } from 'lucide-react';

interface FootnoteModalProps {
  isOpen: boolean;
  footnoteNumber: number;
  initialContent?: string;
  mode: 'create' | 'edit';
  onClose: () => void;
  onConfirm: (content: string) => void;
}

export function FootnoteModal({
  isOpen,
  footnoteNumber,
  initialContent = '',
  mode,
  onClose,
  onConfirm,
}: FootnoteModalProps) {
  const [content, setContent] = useState(initialContent);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) {
      setContent(initialContent);
      const timer = setTimeout(() => {
        textareaRef.current?.focus();
      }, 20);
      return () => clearTimeout(timer);
    }
  }, [isOpen, initialContent]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;
    onConfirm(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <BookMarked className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {mode === 'create'
                  ? `Thêm chú thích [${footnoteNumber}]`
                  : `Chỉnh sửa chú thích [${footnoteNumber}]`}
              </h3>
              <p className="text-xs text-slate-500">
                {mode === 'create'
                  ? `Thẻ [${footnoteNumber}] sẽ được chèn vào đúng vị trí con trỏ trong bài viết.`
                  : 'Cập nhật nội dung chú thích này trong danh sách footnotes.'}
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

        <form onSubmit={handleSubmit} className="p-5">
          <label
            htmlFor="footnote-content-input"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-600"
          >
            Nội dung chú thích
          </label>
          <textarea
            id="footnote-content-input"
            ref={textareaRef}
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Nhập nguồn trích dẫn, giải thích thuật ngữ hoặc ghi chú bổ sung..."
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            required
          />

          <div className="mt-4 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={!content.trim()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {mode === 'create'
                ? `Chèn [${footnoteNumber}] & Lưu`
                : 'Lưu thay đổi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
