import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Clock } from 'lucide-react';
import type { Book, Shelf } from '../../types/library';
import { formatReadingTime } from '../../utils/format';
import { READER_THEMES, type PaperTheme } from './readerTheme';

export interface NavAction {
  label: string;
  sublabel: string;
  to?: string;
  onClick?: () => void;
}

interface ReaderEndSectionProps {
  theme: PaperTheme;
  prevAction: NavAction | null;
  nextAction: NavAction | null;
  relatedBooks: Book[];
  shelves: Shelf[];
}

export function ReaderEndSection({
  theme,
  prevAction,
  nextAction,
  relatedBooks,
  shelves,
}: ReaderEndSectionProps) {
  const palette = READER_THEMES[theme];
  const shelfMap = new Map(shelves.map((s) => [s.id, s.name]));

  const renderNavCard = (
    action: NavAction | null,
    direction: 'prev' | 'next'
  ) => {
    if (!action) {
      return <div className="hidden sm:block" />;
    }

    const isPrev = direction === 'prev';
    const content = (
      <div
        style={{
          backgroundColor: palette.paperBg,
          borderColor: palette.borderColor,
          color: palette.paperText,
        }}
        className={`group flex h-full flex-col justify-between rounded-sm border px-5 py-4 transition hover:border-[#B69358] ${
          isPrev ? 'items-start text-left' : 'items-end text-right'
        }`}
      >
        <span
          style={{ color: palette.mutedText }}
          className="inline-flex items-center gap-1.5 font-sans text-[11px] font-medium uppercase tracking-[0.16em]"
        >
          {isPrev && <ArrowLeft className="h-3.5 w-3.5 transition group-hover:-translate-x-0.5" />}
          <span>{action.label}</span>
          {!isPrev && <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />}
        </span>
        <span className="mt-1.5 line-clamp-2 font-display text-xl font-semibold leading-snug group-hover:underline">
          {action.sublabel}
        </span>
      </div>
    );

    if (action.to) {
      return (
        <Link to={action.to} className="block h-full">
          {content}
        </Link>
      );
    }

    return (
      <button
        type="button"
        onClick={action.onClick}
        className="block h-full w-full"
      >
        {content}
      </button>
    );
  };

  return (
    <section className="mx-auto w-full max-w-[780px] px-5 pb-20 pt-10 sm:px-8">
      {/* Classic Victorian Ornamental Divider */}
      <div className="mb-8 flex items-center justify-center gap-3 opacity-55">
        <div
          style={{ backgroundColor: palette.borderColor }}
          className="h-px flex-1"
        />
        <span className="font-display text-lg italic tracking-widest">❦</span>
        <div
          style={{ backgroundColor: palette.borderColor }}
          className="h-px flex-1"
        />
      </div>

      {/* Previous / Next Chapter or Book Navigation */}
      {(prevAction || nextAction) && (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {renderNavCard(prevAction, 'prev')}
          {renderNavCard(nextAction, 'next')}
        </div>
      )}

      {/* Related Books ("Có thể bạn cũng thích") */}
      {relatedBooks.length > 0 && (
        <div className="mt-12">
          <div className="mb-5 flex items-baseline justify-between gap-2">
            <div>
              <p
                style={{ color: palette.mutedText }}
                className="font-sans text-[10px] font-medium uppercase tracking-[0.2em]"
              >
                THƯ VIỆN MEPHISTONILGUL
              </p>
              <h2 className="mt-0.5 font-display text-2xl font-semibold">
                Có thể bạn cũng thích
              </h2>
            </div>
            <Link
              to="/"
              style={{ color: palette.mutedText }}
              className="font-sans text-xs transition hover:underline"
            >
              Xem toàn bộ kệ →
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {relatedBooks.map((item) => {
              const itemShelf = item.shelfId
                ? shelfMap.get(item.shelfId)
                : undefined;
              return (
                <Link
                  key={item.id}
                  to={`/book/${item.slug}`}
                  style={{
                    backgroundColor: palette.paperBg,
                    borderColor: palette.borderColor,
                    color: palette.paperText,
                  }}
                  className="group flex flex-col justify-between overflow-hidden rounded-sm border transition hover:-translate-y-0.5 hover:border-[#B69358] hover:shadow-md"
                >
                  {/* Book Spine Color Accent Bar */}
                  <div
                    style={{ backgroundColor: item.spineColor || '#4A3525' }}
                    className="h-1.5 w-full"
                  />
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <p
                        style={{ color: palette.mutedText }}
                        className="font-sans text-[10px] uppercase tracking-[0.14em]"
                      >
                        {itemShelf ||
                          (item.type === 'long' ? 'Truyện dài' : 'Truyện ngắn')}
                      </p>
                      <h3 className="mt-1.5 line-clamp-2 font-display text-lg font-semibold leading-snug group-hover:underline">
                        {item.title}
                      </h3>
                      {item.subtitle && (
                        <p
                          style={{ color: palette.mutedText }}
                          className="mt-1.5 line-clamp-2 font-serif text-xs leading-relaxed"
                        >
                          {item.subtitle}
                        </p>
                      )}
                    </div>

                    <div
                      style={{
                        borderColor: palette.borderColor,
                        color: palette.mutedText,
                      }}
                      className="mt-4 flex items-center justify-between border-t pt-2.5 font-sans text-[10px]"
                    >
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="h-3 w-3" />
                        {item.type === 'long'
                          ? `${item.chapterCount || 1} chương`
                          : 'Oneshot'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatReadingTime(item.content)}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
