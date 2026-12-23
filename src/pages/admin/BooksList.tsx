import { useMemo, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  CheckCircle2,
  FileEdit,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { deleteBook, updateBook } from '../../services/firestore';
import type { Book, BookStatus, Shelf } from '../../types/library';
import { formatDate } from '../../utils/format';

interface BooksListProps {
  books: Book[];
  shelves: Shelf[];
  onCreateNew: () => void;
  onEditBook: (book: Book) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

type StatusFilter = 'all' | BookStatus;

export function BooksList({
  books,
  shelves,
  onCreateNew,
  onEditBook,
  onNotify,
}: BooksListProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [shelfFilter, setShelfFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const shelfMap = useMemo(() => {
    const map = new Map<string, Shelf>();
    shelves.forEach((s) => map.set(s.id, s));
    return map;
  }, [shelves]);

  const counts = useMemo(() => {
    let draft = 0;
    let published = 0;
    for (const book of books) {
      if (book.status === 'published') published += 1;
      else draft += 1;
    }
    return { all: books.length, draft, published };
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((book) => {
      if (statusFilter !== 'all' && book.status !== statusFilter) return false;
      if (shelfFilter !== 'all' && book.shelfId !== shelfFilter) return false;
      if (q) {
        const hay = `${book.title} ${book.subtitle} ${book.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [books, statusFilter, shelfFilter, searchQuery]);

  const handleToggleStatus = async (book: Book) => {
    const nextStatus: BookStatus =
      book.status === 'published' ? 'draft' : 'published';
    try {
      await updateBook(book.id, { status: nextStatus });
      onNotify(
        nextStatus === 'published'
          ? `Đã xuất bản "${book.title}".`
          : `Đã chuyển "${book.title}" về trạng thái Nháp.`
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể đổi trạng thái sách.',
        'error'
      );
    }
  };

  const handleDelete = async (book: Book) => {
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
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể xóa sách.',
        'error'
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Tất cả Sách</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Quản lý bài viết, trạng thái xuất bản và chú thích của từng cuốn
            sách.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#2271b1] px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-[#135e96]"
        >
          <Plus className="h-4 w-4" />
          <span>Viết sách mới</span>
        </button>
      </div>

      {/* WordPress Status Tabs + Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 text-sm">
          {(
            [
              { key: 'all', label: 'Tất cả', count: counts.all },
              { key: 'published', label: 'Đã xuất bản', count: counts.published },
              { key: 'draft', label: 'Nháp', count: counts.draft },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-[#1d2327] text-white'
                    : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                {tab.label}{' '}
                <span
                  className={`ml-1 ${
                    active ? 'text-slate-300' : 'text-slate-400'
                  }`}
                >
                  ({tab.count})
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={shelfFilter}
            onChange={(e) => setShelfFilter(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-[#2271b1] focus:outline-none"
          >
            <option value="all">Tất cả kệ sách</option>
            {shelves.map((shelf) => (
              <option key={shelf.id} value={shelf.id}>
                {shelf.name}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tiêu đề, slug..."
              className="w-52 rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#2271b1] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Books Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        {filteredBooks.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <BookOpen className="h-6 w-6" />
            </div>
            <p className="text-sm font-medium text-slate-700">
              {books.length === 0
                ? 'Thư viện chưa có cuốn sách nào'
                : 'Không tìm thấy cuốn sách phù hợp với bộ lọc'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {books.length === 0
                ? 'Bấm "Viết sách mới" để bắt đầu soạn bài viết đầu tiên.'
                : 'Thử đổi bộ lọc trạng thái hoặc từ khóa tìm kiếm.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Cuốn sách</th>
                  <th className="px-4 py-3">Kệ sách</th>
                  <th className="px-4 py-3">Chú thích</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Ngày tạo</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBooks.map((book) => {
                  const shelf = shelfMap.get(book.shelfId);
                  return (
                    <tr
                      key={book.id}
                      className="group transition hover:bg-slate-50/80"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-start gap-3">
                          {/* Mini book spine / cover preview */}
                          <div className="flex shrink-0 items-center gap-1">
                            <div
                              className="flex h-12 w-3.5 items-center justify-center rounded-sm border border-black/10 shadow-sm"
                              style={{
                                backgroundColor: book.spineColor || '#2c3e50',
                              }}
                              title={`Gáy sách: ${book.spineColor}`}
                            >
                              <span
                                className="h-6 w-0.5 rounded-full opacity-75"
                                style={{
                                  backgroundColor:
                                    book.spineTextColor || '#ffffff',
                                }}
                              />
                            </div>
                            {book.coverImage && (
                              <img
                                src={book.coverImage}
                                alt={book.title}
                                className="h-12 w-9 rounded-sm border border-slate-200 object-cover"
                              />
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onEditBook(book)}
                                className="text-left font-semibold text-[#2271b1] hover:underline"
                              >
                                {book.title || '(Chưa đặt tiêu đề)'}
                              </button>
                              <span
                                className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                                  book.type === 'long'
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {book.type === 'long'
                                  ? `Truyện dài · ${book.chapterCount} chương`
                                  : 'Truyện ngắn'}
                              </span>
                            </div>
                            {book.subtitle && (
                              <p className="truncate text-xs text-slate-500">
                                {book.subtitle}
                              </p>
                            )}
                            <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                              /{book.slug || 'chua-co-slug'}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        {shelf ? (
                          <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                            {shelf.name}
                          </span>
                        ) : (
                          <span className="text-slate-400">Chưa gắn kệ</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-1 font-medium text-blue-700">
                          <BookMarked className="h-3 w-3" />
                          {book.footnotes.length}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        {book.status === 'published' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Đã xuất bản
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                            <FileEdit className="h-3 w-3" />
                            Nháp
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500">
                        {formatDate(book.createdAt)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditBook(book)}
                            className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-200/70 hover:text-[#2271b1]"
                            title="Chỉnh sửa"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(book)}
                            className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200/70 hover:text-slate-900"
                            title={
                              book.status === 'published'
                                ? 'Chuyển về Nháp'
                                : 'Xuất bản ngay'
                            }
                          >
                            {book.status === 'published' ? 'Về nháp' : 'Xuất bản'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(book)}
                            className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                            title="Xóa sách"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
