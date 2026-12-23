import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  BookText,
  CheckCircle2,
  Image as ImageIcon,
  Library,
  Loader2,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import { TiptapEditor } from '../../components/editor/TiptapEditor';
import {
  createBook,
  createChapter,
  deleteBook,
  deleteChapter,
  getBookChapters,
  updateBook,
  updateChapter,
} from '../../services/firestore';
import type {
  Book,
  BookStatus,
  BookType,
  Footnote,
  Shelf,
} from '../../types/library';
import { formatDate, slugify } from '../../utils/format';
import { ChaptersSidebar, type EditableChapter } from './ChaptersSidebar';

interface BookEditorProps {
  book: Book | null;
  shelves: Shelf[];
  onBack: () => void;
  onSaved: (savedBookId: string) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

const SPINE_PRESETS = [
  { name: 'Xanh mực', bg: '#1e3a5f', text: '#f8fafc' },
  { name: 'Đỏ rượu', bg: '#6b1d2f', text: '#fdf6ec' },
  { name: 'Rêu cổ', bg: '#254437', text: '#f4ecd8' },
  { name: 'Than chì', bg: '#27272a', text: '#f4f4f5' },
  { name: 'Vàng đất', bg: '#b47b38', text: '#1c1917' },
  { name: 'Kem giấy', bg: '#ebe3d5', text: '#292524' },
];

function createDefaultChapter(
  order = 1,
  initialContent = '',
  initialFootnotes: Footnote[] = [],
  initialStatus: BookStatus = 'published'
): EditableChapter {
  return {
    id: `local_ch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    isNew: true,
    title: `Chương ${order}`,
    order,
    content: initialContent,
    footnotes: initialFootnotes,
    status: initialStatus,
  };
}

export function BookEditor({
  book,
  shelves,
  onBack,
  onSaved,
  onNotify,
}: BookEditorProps) {
  const isEditing = Boolean(book);

  // Book-level metadata
  const [bookType, setBookType] = useState<BookType>(book?.type ?? 'short');
  const [title, setTitle] = useState(book?.title ?? '');
  const [subtitle, setSubtitle] = useState(book?.subtitle ?? '');
  const [slug, setSlug] = useState(book?.slug ?? '');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(
    Boolean(book?.slug)
  );
  const [shelfId, setShelfId] = useState(
    book?.shelfId ?? shelves[0]?.id ?? ''
  );
  const [spineColor, setSpineColor] = useState(book?.spineColor ?? '#1e3a5f');
  const [spineTextColor, setSpineTextColor] = useState(
    book?.spineTextColor ?? '#f8fafc'
  );
  const [coverImage, setCoverImage] = useState(book?.coverImage ?? '');
  const [status, setStatus] = useState<BookStatus>(book?.status ?? 'draft');

  // Single-page content for Truyện ngắn (short)
  const [shortContent, setShortContent] = useState(book?.content ?? '');
  const [shortFootnotes, setShortFootnotes] = useState<Footnote[]>(
    book?.footnotes ?? []
  );

  // Chapters state for Truyện dài (long)
  const [chapters, setChapters] = useState<EditableChapter[]>(() => [
    createDefaultChapter(
      1,
      book?.content ?? '',
      book?.footnotes ?? [],
      book?.status ?? 'published'
    ),
  ]);
  const [activeChapterId, setActiveChapterId] = useState<string>('');
  const [deletedChapterIds, setDeletedChapterIds] = useState<string[]>([]);
  const [loadingChapters, setLoadingChapters] = useState<boolean>(
    Boolean(book && book.type === 'long')
  );

  // Collapsible sidebars (auto-collapsed on mobile/tablet < 1024px so full-width writing opens immediately)
  const [showChaptersSidebar, setShowChaptersSidebar] = useState<boolean>(
    () => typeof window === 'undefined' || window.innerWidth >= 1024
  );
  const [showSettingsSidebar, setShowSettingsSidebar] = useState<boolean>(
    () => typeof window === 'undefined' || window.innerWidth >= 1024
  );

  const [saving, setSaving] = useState(false);

  // Load existing book chapters from Firestore subcollection when editing
  useEffect(() => {
    let active = true;

    if (!book) {
      const initial = createDefaultChapter(1, '', [], 'published');
      setChapters([initial]);
      setActiveChapterId(initial.id);
      setDeletedChapterIds([]);
      setLoadingChapters(false);
      return;
    }

    setLoadingChapters(true);
    getBookChapters(book.id)
      .then((fetched) => {
        if (!active) return;
        if (fetched.length > 0) {
          const mapped: EditableChapter[] = fetched.map((ch, idx) => ({
            id: ch.id,
            isNew: false,
            title: ch.title || `Chương ${idx + 1}`,
            order: idx + 1,
            content: ch.content,
            footnotes: ch.footnotes,
            status: ch.status,
          }));
          setChapters(mapped);
          setActiveChapterId(mapped[0].id);
          if (book.type === 'short' && fetched.length === 1) {
            setShortContent(fetched[0].content || book.content);
            setShortFootnotes(
              fetched[0].footnotes.length > 0
                ? fetched[0].footnotes
                : book.footnotes
            );
          }
        } else {
          const fallback = createDefaultChapter(
            1,
            book.content,
            book.footnotes,
            book.status
          );
          setChapters([fallback]);
          setActiveChapterId(fallback.id);
        }
        setDeletedChapterIds([]);
        setLoadingChapters(false);
      })
      .catch(() => {
        if (!active) return;
        const fallback = createDefaultChapter(
          1,
          book.content,
          book.footnotes,
          book.status
        );
        setChapters([fallback]);
        setActiveChapterId(fallback.id);
        setLoadingChapters(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book?.id]);

  const activeChapter = useMemo(() => {
    return (
      chapters.find((ch) => ch.id === activeChapterId) ?? chapters[0] ?? null
    );
  }, [chapters, activeChapterId]);

  // Smooth switching between Truyện ngắn (1 bài) & Truyện dài (Nhiều chương)
  const handleSwitchType = (nextType: BookType) => {
    if (nextType === bookType) return;

    if (nextType === 'long') {
      // Carry single-article content into Chapter 1 if chapters only has empty default
      setChapters((prev) => {
        if (prev.length === 1 && !prev[0].content.trim() && shortContent.trim()) {
          return [
            {
              ...prev[0],
              content: shortContent,
              footnotes: shortFootnotes,
            },
          ];
        }
        return prev;
      });
      setShowChaptersSidebar(true);
    } else {
      // Switching to Truyện ngắn: keep current chapter content if shortContent is empty
      if (!shortContent.trim() && activeChapter?.content.trim()) {
        setShortContent(activeChapter.content);
        setShortFootnotes(activeChapter.footnotes);
      }
    }

    setBookType(nextType);
  };

  const handleTitleChange = (value: string) => {
    setTitle(value);
    if (!slugManuallyEdited) {
      setSlug(slugify(value));
    }
  };

  // Chapter mutations for Truyện dài
  const updateActiveChapter = (patch: Partial<EditableChapter>) => {
    if (!activeChapter) return;
    setChapters((prev) =>
      prev.map((ch) => (ch.id === activeChapter.id ? { ...ch, ...patch } : ch))
    );
  };

  const handleAddChapter = () => {
    const nextOrder = chapters.length + 1;
    const created = createDefaultChapter(nextOrder, '', [], 'published');
    setChapters((prev) => [...prev, created]);
    setActiveChapterId(created.id);
  };

  const handleRenameChapter = (id: string, newTitle: string) => {
    setChapters((prev) =>
      prev.map((ch) => (ch.id === id ? { ...ch, title: newTitle } : ch))
    );
  };

  const handleMoveChapter = (id: string, direction: 'up' | 'down') => {
    setChapters((prev) => {
      const idx = prev.findIndex((c) => c.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return next.map((c, i) => ({ ...c, order: i + 1 }));
    });
  };

  const handleDeleteChapter = (id: string) => {
    if (chapters.length <= 1) return;
    const target = chapters.find((c) => c.id === id);
    if (
      !window.confirm(
        `Bạn có chắc muốn xóa "${target?.title || 'chương này'}"?`
      )
    ) {
      return;
    }

    if (target && !target.isNew) {
      setDeletedChapterIds((prev) => [...prev, target.id]);
    }

    const remaining = chapters
      .filter((c) => c.id !== id)
      .map((c, idx) => ({ ...c, order: idx + 1 }));
    setChapters(remaining);

    if (activeChapter?.id === id && remaining.length > 0) {
      setActiveChapterId(remaining[0].id);
    }
  };

  // Save book (+ chapters subcollection if Truyện dài) to Firestore
  const handleSave = async (overrideStatus?: BookStatus) => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      onNotify('Vui lòng nhập tiêu đề cuốn sách.', 'error');
      return;
    }

    const finalSlug =
      slug.trim() || slugify(trimmedTitle) || `sach-${Date.now()}`;
    const finalStatus = overrideStatus ?? status;

    setSaving(true);
    try {
      if (bookType === 'short') {
        const bookPayload = {
          title: trimmedTitle,
          subtitle: subtitle.trim(),
          slug: finalSlug,
          shelfId,
          type: 'short' as const,
          chapterCount: 1,
          spineColor,
          spineTextColor,
          coverImage: coverImage.trim(),
          content: shortContent,
          footnotes: shortFootnotes,
          status: finalStatus,
        };

        let targetBookId = book?.id ?? '';
        if (book) {
          await updateBook(book.id, bookPayload);
        } else {
          targetBookId = await createBook(bookPayload);
        }

        setStatus(finalStatus);
        setSlug(finalSlug);
        onNotify(
          finalStatus === 'published'
            ? `Đã xuất bản truyện ngắn "${trimmedTitle}".`
            : `Đã lưu bản nháp truyện ngắn "${trimmedTitle}".`
        );
        onSaved(targetBookId);
        return;
      }

      // Truyện dài (Multi-chapter)
      const orderedChapters = chapters.map((ch, idx) => ({
        ...ch,
        order: idx + 1,
        title: ch.title.trim() || `Chương ${idx + 1}`,
      }));

      const publishedChapters = orderedChapters.filter(
        (c) => c.status === 'published'
      );
      const summarySource =
        publishedChapters.length > 0 ? publishedChapters : orderedChapters;
      const aggregateContent = summarySource
        .map((c) => `<h2>${c.title}</h2>\n${c.content}`)
        .join('\n');

      const bookPayload = {
        title: trimmedTitle,
        subtitle: subtitle.trim(),
        slug: finalSlug,
        shelfId,
        type: 'long' as const,
        chapterCount: summarySource.length,
        spineColor,
        spineTextColor,
        coverImage: coverImage.trim(),
        content: aggregateContent,
        footnotes:
          summarySource.length === 1 ? summarySource[0].footnotes : [],
        status: finalStatus,
      };

      let targetBookId = book?.id ?? '';
      if (book) {
        await updateBook(book.id, bookPayload);
      } else {
        targetBookId = await createBook(bookPayload);
      }

      for (const removedId of deletedChapterIds) {
        await deleteChapter(targetBookId, removedId);
      }

      const persistedChapters: EditableChapter[] = [];
      let nextActiveId = activeChapter?.id ?? '';

      for (const ch of orderedChapters) {
        const chInput = {
          title: ch.title,
          order: ch.order,
          content: ch.content,
          footnotes: ch.footnotes,
          status: ch.status,
        };

        if (ch.isNew || !book) {
          const newChId = await createChapter(targetBookId, chInput);
          persistedChapters.push({ ...ch, id: newChId, isNew: false });
          if (ch.id === activeChapter?.id) {
            nextActiveId = newChId;
          }
        } else {
          await updateChapter(targetBookId, ch.id, chInput);
          persistedChapters.push({ ...ch, isNew: false });
        }
      }

      setChapters(persistedChapters);
      if (nextActiveId) setActiveChapterId(nextActiveId);
      setDeletedChapterIds([]);
      setStatus(finalStatus);
      setSlug(finalSlug);

      onNotify(
        finalStatus === 'published'
          ? `Đã xuất bản truyện dài "${trimmedTitle}" (${persistedChapters.length} chương).`
          : `Đã lưu bản nháp truyện dài "${trimmedTitle}" (${persistedChapters.length} chương).`
      );
      onSaved(targetBookId);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể lưu cuốn sách.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBook = async () => {
    if (!book) return;
    if (
      !window.confirm(
        `Bạn có chắc muốn xóa vĩnh viễn cuốn sách "${book.title}"?`
      )
    ) {
      return;
    }

    try {
      await deleteBook(book.id);
      onNotify(`Đã xóa cuốn sách "${book.title}".`);
      onBack();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể xóa cuốn sách.',
        'error'
      );
    }
  };

  const isLongBook = bookType === 'long';

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-white text-slate-900">
      {/* Minimalist Full-Page Top Header */}
      <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-3 sm:px-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Danh sách sách</span>
          </button>

          {/* Show Chapters Drawer Toggle ONLY for Truyện dài */}
          {isLongBook && (
            <>
              <div className="h-4 w-px bg-slate-200" />
              <button
                type="button"
                onClick={() => setShowChaptersSidebar((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  showChaptersSidebar
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
                title={
                  showChaptersSidebar
                    ? 'Thu gọn mục lục chương'
                    : 'Mở mục lục chương'
                }
              >
                {showChaptersSidebar ? (
                  <PanelLeftClose className="h-4 w-4" />
                ) : (
                  <PanelLeftOpen className="h-4 w-4" />
                )}
                <span className="hidden md:inline">Mục lục</span>
                <span className="rounded-full bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                  {chapters.length}
                </span>
              </button>
            </>
          )}
        </div>

        {/* Center Clear Book Type Switcher: Truyện ngắn (1 bài) | Truyện dài (Nhiều chương) */}
        <div
          className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5"
          role="tablist"
          aria-label="Phân loại sách"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isLongBook}
            onClick={() => handleSwitchType('short')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              !isLongBook
                ? 'bg-white text-slate-950 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <BookText className="h-3.5 w-3.5" />
            <span>Truyện ngắn</span>
            <span className="hidden text-[10px] opacity-65 lg:inline">
              (1 bài)
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isLongBook}
            onClick={() => handleSwitchType('long')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              isLongBook
                ? 'bg-white text-slate-950 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Truyện dài</span>
            <span className="hidden text-[10px] opacity-65 lg:inline">
              (Nhiều chương)
            </span>
          </button>
        </div>

        {/* Right Actions + Collapsible Settings Toggle */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving || loadingChapters}
            onClick={() => handleSave('draft')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Lưu nháp</span>
          </button>

          <button
            type="button"
            disabled={saving || loadingChapters}
            onClick={() => handleSave('published')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2271b1] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#135e96] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>
              {saving
                ? 'Đang lưu...'
                : status === 'published' && isEditing
                  ? 'Cập nhật'
                  : 'Xuất bản'}
            </span>
          </button>

          <div className="h-4 w-px bg-slate-200" />

          <button
            type="button"
            onClick={() => setShowSettingsSidebar((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              showSettingsSidebar
                ? 'bg-slate-100 text-slate-900'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
            title={
              showSettingsSidebar
                ? 'Thu gọn cài đặt sách để viết toàn màn hình'
                : 'Mở cài đặt sách'
            }
          >
            {showSettingsSidebar ? (
              <PanelRightClose className="h-4 w-4" />
            ) : (
              <PanelRightOpen className="h-4 w-4" />
            )}
            <span className="hidden md:inline">Cài đặt</span>
          </button>
        </div>
      </header>

      {/* Main Writing Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left Collapsible Chapters Sidebar — Drawer overlay on < lg, docked on lg+ */}
        {isLongBook && showChaptersSidebar && (
          <>
            <div
              className="fixed inset-0 top-14 z-30 bg-slate-900/35 lg:hidden"
              onClick={() => setShowChaptersSidebar(false)}
            />
            <div className="fixed inset-y-0 left-0 top-14 z-40 flex shadow-2xl lg:static lg:z-auto lg:shadow-none">
              <ChaptersSidebar
                chapters={chapters}
                activeChapterId={activeChapter?.id ?? ''}
                onSelectChapter={(id) => {
                  setActiveChapterId(id);
                  if (window.innerWidth < 1024) setShowChaptersSidebar(false);
                }}
                onAddChapter={handleAddChapter}
                onRenameChapter={handleRenameChapter}
                onMoveChapter={handleMoveChapter}
                onDeleteChapter={handleDeleteChapter}
              />
            </div>
          </>
        )}

        {/* Center Full-Page Pure White Writing Canvas */}
        <main className="min-w-0 flex-1 overflow-y-auto bg-white">
          {loadingChapters || (isLongBook && !activeChapter) ? (
            <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Đang tải nội dung...</span>
            </div>
          ) : (
            <TiptapEditor
              key={isLongBook ? `ch-${activeChapter!.id}` : 'short-single'}
              content={isLongBook ? activeChapter!.content : shortContent}
              footnotes={isLongBook ? activeChapter!.footnotes : shortFootnotes}
              chapterLabel={isLongBook ? activeChapter!.title : undefined}
              onChange={(html) => {
                if (isLongBook) {
                  updateActiveChapter({ content: html });
                } else {
                  setShortContent(html);
                }
              }}
              onFootnotesChange={(nextFootnotes) => {
                if (isLongBook) {
                  updateActiveChapter({ footnotes: nextFootnotes });
                } else {
                  setShortFootnotes(nextFootnotes);
                }
              }}
              headerSlot={
                <div className="mb-8">
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                    {isLongBook
                      ? `Truyện dài · ${chapters.length} chương`
                      : 'Truyện ngắn · Oneshot'}
                  </div>

                  {/* Book Title & Subtitle (Frameless) */}
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="Tiêu đề cuốn sách..."
                    className="w-full border-0 bg-transparent font-serif text-3xl font-semibold tracking-tight text-slate-950 placeholder:text-slate-300 focus:outline-none sm:text-4xl"
                  />
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="Phụ đề hoặc mô tả ngắn..."
                    className="mt-2.5 w-full border-0 bg-transparent text-base text-slate-500 placeholder:text-slate-300 focus:outline-none"
                  />

                  {/* Subtle inline slug */}
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="font-mono">/book/</span>
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => {
                        setSlug(e.target.value);
                        setSlugManuallyEdited(true);
                      }}
                      placeholder="duong-dan-slug"
                      className="min-w-[160px] flex-1 border-0 bg-transparent font-mono text-xs text-slate-500 placeholder:text-slate-300 focus:text-slate-800 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSlug(slugify(title));
                        setSlugManuallyEdited(false);
                      }}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                      title="Tạo slug tự động từ tiêu đề"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Slug tự động
                    </button>
                  </div>

                  {/* Active Chapter Header Bar — ONLY shown when Truyện dài */}
                  {isLongBook && activeChapter && (
                    <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-y border-slate-100 py-3">
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Chương {activeChapter.order}
                        </span>
                        <input
                          type="text"
                          value={activeChapter.title}
                          onChange={(e) =>
                            updateActiveChapter({ title: e.target.value })
                          }
                          placeholder={`Tên chương ${activeChapter.order}...`}
                          className="min-w-0 flex-1 border-0 bg-transparent font-serif text-lg font-medium text-slate-800 placeholder:text-slate-300 focus:outline-none"
                        />
                      </div>

                      <select
                        value={activeChapter.status}
                        onChange={(e) =>
                          updateActiveChapter({
                            status: e.target.value as BookStatus,
                          })
                        }
                        className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 focus:border-slate-400 focus:outline-none"
                        title="Trạng thái riêng của chương này"
                      >
                        <option value="published">Chương: Xuất bản</option>
                        <option value="draft">Chương: Nháp</option>
                      </select>
                    </div>
                  )}
                </div>
              }
            />
          )}
        </main>

        {/* Right Collapsible Book Settings Sidebar — Drawer overlay on < lg, docked on lg+ */}
        {showSettingsSidebar && (
          <>
            <div
              className="fixed inset-0 top-14 z-30 bg-slate-900/35 lg:hidden"
              onClick={() => setShowSettingsSidebar(false)}
            />
            <aside className="fixed inset-y-0 right-0 top-14 z-40 h-[calc(100dvh-3.5rem)] w-80 max-w-[88vw] shrink-0 overflow-y-auto border-l border-slate-200/80 bg-slate-50 p-4 shadow-2xl lg:static lg:z-auto lg:h-full lg:bg-slate-50/50 lg:shadow-none">
            <div className="space-y-5">
              {/* Book Type & Status */}
              <section className="space-y-3 border-b border-slate-200/80 pb-5">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <CheckCircle2 className="h-3.5 w-3.5 text-slate-400" />
                  Phân loại & Xuất bản
                </h3>

                <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 bg-white p-1">
                  <button
                    type="button"
                    onClick={() => handleSwitchType('short')}
                    className={`rounded-md py-1.5 text-xs font-medium transition ${
                      !isLongBook
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Truyện ngắn
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchType('long')}
                    className={`rounded-md py-1.5 text-xs font-medium transition ${
                      isLongBook
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Truyện dài
                  </button>
                </div>

                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BookStatus)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#2271b1] focus:outline-none"
                >
                  <option value="draft">Nháp (Draft)</option>
                  <option value="published">Đã xuất bản (Published)</option>
                </select>

                {book && (
                  <div className="space-y-1 text-xs text-slate-500">
                    <div>
                      Ngày tạo:{' '}
                      <span className="font-medium text-slate-700">
                        {formatDate(book.createdAt)}
                      </span>
                    </div>
                    {book.updatedAt && (
                      <div>
                        Cập nhật:{' '}
                        <span className="font-medium text-slate-700">
                          {formatDate(book.updatedAt)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {isEditing && (
                  <button
                    type="button"
                    onClick={handleDeleteBook}
                    className="inline-flex items-center gap-1.5 pt-1 text-xs font-medium text-red-600 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa vĩnh viễn cuốn sách
                  </button>
                )}
              </section>

              {/* Shelf Section */}
              <section className="space-y-2.5 border-b border-slate-200/80 pb-5">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <Library className="h-3.5 w-3.5 text-slate-400" />
                  Kệ sách
                </h3>
                <select
                  value={shelfId}
                  onChange={(e) => setShelfId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#2271b1] focus:outline-none"
                >
                  <option value="">-- Chưa chọn kệ sách --</option>
                  {shelves.map((shelf) => (
                    <option key={shelf.id} value={shelf.id}>
                      {shelf.order}. {shelf.name}
                    </option>
                  ))}
                </select>
                {shelves.length === 0 && (
                  <p className="text-xs text-amber-600">
                    Chưa có kệ sách nào. Quay lại bảng điều khiển để tạo kệ.
                  </p>
                )}
              </section>

              {/* Book Spine Design Section */}
              <section className="space-y-3.5 border-b border-slate-200/80 pb-5">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <Palette className="h-3.5 w-3.5 text-slate-400" />
                  Thiết kế gáy sách
                </h3>

                <div className="flex items-start gap-3.5">
                  <div className="flex shrink-0 flex-col items-center">
                    <div
                      className="relative flex h-40 items-center justify-center overflow-hidden rounded-sm border border-black/15 px-1 py-3 shadow-md transition-all"
                      style={{
                        width: isLongBook ? '48px' : '28px',
                        backgroundColor: spineColor,
                        color: spineTextColor,
                      }}
                    >
                      <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-white/15" />
                      <div className="pointer-events-none absolute inset-y-0 right-0 w-1 bg-black/15" />
                      <span className="writing-vertical max-h-32 truncate font-serif text-xs font-semibold tracking-wide">
                        {title.trim() || 'Tên sách'}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 space-y-2.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        Màu gáy sách
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={spineColor}
                          onChange={(e) => setSpineColor(e.target.value)}
                          className="h-8 w-9 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                        />
                        <input
                          type="text"
                          value={spineColor}
                          onChange={(e) => setSpineColor(e.target.value)}
                          className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs text-slate-800 focus:border-[#2271b1] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        Màu chữ gáy
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={spineTextColor}
                          onChange={(e) => setSpineTextColor(e.target.value)}
                          className="h-8 w-9 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                        />
                        <input
                          type="text"
                          value={spineTextColor}
                          onChange={(e) => setSpineTextColor(e.target.value)}
                          className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs text-slate-800 focus:border-[#2271b1] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {SPINE_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        setSpineColor(preset.bg);
                        setSpineTextColor(preset.text);
                      }}
                      className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 transition hover:border-slate-400"
                    >
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.bg }}
                      />
                      <span className="truncate">{preset.name}</span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Cover Image Section */}
              <section className="space-y-2.5">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <ImageIcon className="h-3.5 w-3.5 text-slate-400" />
                  Ảnh bìa
                </h3>
                <input
                  type="url"
                  value={coverImage}
                  onChange={(e) => setCoverImage(e.target.value)}
                  placeholder="https://example.com/cover.jpg"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#2271b1] focus:outline-none"
                />
                {coverImage.trim() && (
                  <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-white">
                    <img
                      src={coverImage}
                      alt="Xem trước ảnh bìa"
                      className="max-h-52 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setCoverImage('')}
                      className="absolute right-2 top-2 rounded bg-slate-900/75 px-2 py-1 text-[11px] font-medium text-white hover:bg-slate-900"
                    >
                      Xóa ảnh
                    </button>
                  </div>
                )}
              </section>
            </div>
          </aside>
          </>
        )}
      </div>
    </div>
  );
}
