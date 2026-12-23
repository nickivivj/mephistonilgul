import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookMarked, Clock, Search } from 'lucide-react';
import { formatReadingTime } from '../../utils/format';
import type { ShelfGroup } from './BookshelfScene3D';

interface LibraryCatalog2DProps {
  groups: ShelfGroup[];
}

export function LibraryCatalog2D({ groups }: LibraryCatalog2DProps) {
  const [selectedShelfId, setSelectedShelfId] = useState<string>('all');
  const [query, setQuery] = useState('');

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groups
      .filter((g) => selectedShelfId === 'all' || g.shelf.id === selectedShelfId)
      .map((g) => ({
        ...g,
        books: g.books.filter((b) => {
          if (!q) return true;
          return `${b.title} ${b.subtitle}`.toLowerCase().includes(q);
        }),
      }))
      .filter((g) => g.books.length > 0 || (!q && selectedShelfId !== 'all'));
  }, [groups, selectedShelfId, query]);

  return (
    <div className="min-h-screen bg-[#f7f3eb] pb-20 pt-24 text-stone-900">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        {/* Editorial Intro & Filters */}
        <div className="flex flex-col gap-5 border-b border-stone-200/90 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-800/80">
              Danh mục thư viện
            </p>
            <h1 className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
              mephistonilgul
            </h1>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-stone-500">
              Chọn một cuốn sách để bước vào không gian đọc tĩnh lặng với chế độ
              lật trang, chú thích nổi và tra từ điển tức thì.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên sách hoặc mô tả..."
              className="w-full rounded-full border border-stone-300 bg-white py-2.5 pl-10 pr-4 text-sm text-stone-800 placeholder:text-stone-400 shadow-sm focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-700/15"
            />
          </div>
        </div>

        {/* Shelf Filter Pills */}
        {groups.length > 1 && (
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedShelfId('all')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                selectedShelfId === 'all'
                  ? 'bg-stone-900 text-amber-50 shadow-sm'
                  : 'border border-stone-300 bg-white text-stone-600 hover:border-stone-400'
              }`}
            >
              Tất cả kệ sách
            </button>
            {groups.map(({ shelf, books }) => (
              <button
                key={shelf.id}
                type="button"
                onClick={() => setSelectedShelfId(shelf.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  selectedShelfId === shelf.id
                    ? 'bg-stone-900 text-amber-50 shadow-sm'
                    : 'border border-stone-300 bg-white text-stone-600 hover:border-stone-400'
                }`}
              >
                {shelf.name}{' '}
                <span className="ml-1 opacity-60">({books.length})</span>
              </button>
            ))}
          </div>
        )}

        {/* Books Grouped by Shelf */}
        <div className="mt-10 space-y-12">
          {filteredGroups.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center">
              <p className="font-serif text-lg font-medium text-stone-700">
                Không tìm thấy cuốn sách phù hợp
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Thử đổi từ khóa tìm kiếm hoặc chọn kệ sách khác.
              </p>
            </div>
          ) : (
            filteredGroups.map(({ shelf, books }) => (
              <section key={shelf.id} className="space-y-5">
                <div className="flex items-baseline justify-between border-b border-stone-200/80 pb-2.5">
                  <h2 className="font-serif text-2xl font-semibold text-stone-800">
                    {shelf.name}
                  </h2>
                  <span className="text-xs font-medium text-stone-400">
                    {books.length} cuốn sách
                  </span>
                </div>

                {books.length === 0 ? (
                  <p className="text-sm italic text-stone-400">
                    Chưa có cuốn sách nào được xuất bản trên kệ này.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {books.map((book) => (
                      <Link
                        key={book.id}
                        to={`/book/${book.slug}`}
                        className="group flex overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-amber-700/30 hover:shadow-md"
                      >
                        {/* Tactile Spine / Cover Strip */}
                        <div
                          style={{
                            backgroundColor: book.spineColor || '#2c3e50',
                            color: book.spineTextColor || '#f8fafc',
                          }}
                          className="relative flex w-20 shrink-0 items-center justify-center overflow-hidden p-2"
                        >
                          {book.coverImage ? (
                            <img
                              src={book.coverImage}
                              alt={book.title}
                              className="h-full w-full rounded-sm object-cover opacity-90 transition duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <>
                              <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-white/15" />
                              <div className="pointer-events-none absolute inset-y-0 right-0 w-1 bg-black/15" />
                              <span className="writing-vertical max-h-36 truncate font-serif text-xs font-semibold tracking-wide">
                                {book.title}
                              </span>
                            </>
                          )}
                        </div>

                        {/* Book Metadata */}
                        <div className="flex min-w-0 flex-1 flex-col justify-between p-4">
                          <div>
                            <span className="mb-1.5 inline-block rounded border border-stone-200 bg-stone-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500">
                              {book.type === 'long'
                                ? `Truyện dài · ${book.chapterCount || 1} chương`
                                : 'Truyện ngắn'}
                            </span>
                            <h3 className="line-clamp-2 font-serif text-lg font-semibold leading-snug text-stone-900 transition group-hover:text-amber-900">
                              {book.title}
                            </h3>
                            {book.subtitle && (
                              <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-stone-500">
                                {book.subtitle}
                              </p>
                            )}
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3 text-[11px] text-stone-500">
                            <div className="flex items-center gap-3">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {formatReadingTime(book.content)}
                              </span>
                              {book.footnotes.length > 0 && (
                                <span className="inline-flex items-center gap-1">
                                  <BookMarked className="h-3 w-3" />
                                  {book.footnotes.length}
                                </span>
                              )}
                            </div>

                            <span className="inline-flex items-center gap-1 font-semibold text-amber-800 transition group-hover:translate-x-0.5">
                              Đọc
                              <ArrowRight className="h-3 w-3" />
                            </span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
