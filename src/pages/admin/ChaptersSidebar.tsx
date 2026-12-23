import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookMarked,
  Check,
  FileText,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { BookStatus, Footnote } from '../../types/library';

export interface EditableChapter {
  id: string;
  isNew?: boolean;
  title: string;
  order: number;
  content: string;
  footnotes: Footnote[];
  status: BookStatus;
}

interface ChaptersSidebarProps {
  chapters: EditableChapter[];
  activeChapterId: string;
  onSelectChapter: (id: string) => void;
  onAddChapter: () => void;
  onRenameChapter: (id: string, newTitle: string) => void;
  onMoveChapter: (id: string, direction: 'up' | 'down') => void;
  onDeleteChapter: (id: string) => void;
}

export function ChaptersSidebar({
  chapters,
  activeChapterId,
  onSelectChapter,
  onAddChapter,
  onRenameChapter,
  onMoveChapter,
  onDeleteChapter,
}: ChaptersSidebarProps) {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const startRename = (chapter: EditableChapter) => {
    setRenamingId(chapter.id);
    setRenameValue(chapter.title);
  };

  const commitRename = (id: string) => {
    const trimmed = renameValue.trim();
    if (trimmed) {
      onRenameChapter(id, trimmed);
    }
    setRenamingId(null);
  };

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-slate-200/80 bg-slate-50/60">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">
            Danh sách chương
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {chapters.length} chương
          </p>
        </div>
        <button
          type="button"
          onClick={onAddChapter}
          className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-slate-800"
          title="Thêm chương mới"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Thêm</span>
        </button>
      </div>

      {/* Chapter List */}
      <div className="flex-1 space-y-1 overflow-y-auto p-2.5">
        {chapters.map((chapter, index) => {
          const isActive = chapter.id === activeChapterId;
          const isRenaming = renamingId === chapter.id;
          const isFirst = index === 0;
          const isLast = index === chapters.length - 1;

          return (
            <div
              key={chapter.id}
              onClick={() => {
                if (!isRenaming) onSelectChapter(chapter.id);
              }}
              className={`group rounded-lg px-2.5 py-2 transition ${
                isActive
                  ? 'bg-white shadow-sm ring-1 ring-slate-200'
                  : 'cursor-pointer hover:bg-white/70'
              }`}
            >
              {isRenaming ? (
                <div
                  className="flex items-center gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="text"
                    autoFocus
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename(chapter.id);
                      if (e.key === 'Escape') setRenamingId(null);
                    }}
                    className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-slate-800 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => commitRename(chapter.id)}
                    className="rounded p-1 text-emerald-600 hover:bg-emerald-50"
                    title="Lưu tên"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenamingId(null)}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100"
                    title="Hủy"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2">
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-semibold ${
                          isActive
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-200/80 text-slate-600'
                        }`}
                      >
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`truncate text-xs font-medium ${
                            isActive ? 'text-slate-950' : 'text-slate-700'
                          }`}
                        >
                          {chapter.title || `Chương ${index + 1}`}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                chapter.status === 'published'
                                  ? 'bg-emerald-500'
                                  : 'bg-amber-400'
                              }`}
                            />
                            {chapter.status === 'published'
                              ? 'Xuất bản'
                              : 'Nháp'}
                          </span>
                          {chapter.footnotes.length > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-blue-600">
                              <BookMarked className="h-2.5 w-2.5" />
                              {chapter.footnotes.length}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Quick chapter actions */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className={`mt-2 flex items-center justify-end gap-0.5 border-t border-slate-100 pt-1.5 transition ${
                      isActive
                        ? 'opacity-100'
                        : 'opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={isFirst}
                      onClick={() => onMoveChapter(chapter.id, 'up')}
                      className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-25"
                      title="Đẩy lên trên"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={isLast}
                      onClick={() => onMoveChapter(chapter.id, 'down')}
                      className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-25"
                      title="Đẩy xuống dưới"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startRename(chapter)}
                      className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                      title="Đổi tên chương"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={chapters.length <= 1}
                      onClick={() => onDeleteChapter(chapter.id)}
                      className="rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-25"
                      title={
                        chapters.length <= 1
                          ? 'Cuốn sách cần ít nhất 1 chương'
                          : 'Xóa chương'
                      }
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer Add Button */}
      <div className="border-t border-slate-200/80 p-3">
        <button
          type="button"
          onClick={onAddChapter}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
        >
          <FileText className="h-3.5 w-3.5" />
          <span>+ Thêm chương mới</span>
        </button>
      </div>
    </aside>
  );
}
