import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Disc3,
  ExternalLink,
  FilePlus2,
  Library,
  LogOut,
  Menu,
  ScrollText,
  Users,
  X,
} from 'lucide-react';
import { AdminErrorBoundary } from '../../components/admin/AdminErrorBoundary';
import { useAuth } from '../../contexts/AuthContext';
import { isFirebaseConfigured } from '../../lib/firebase';
import { subscribeBooks, subscribeShelves } from '../../services/firestore';
import type { Book, Shelf } from '../../types/library';
import { BookEditor } from './BookEditor';
import { BooksList } from './BooksList';
import { CharactersManager } from './CharactersManager';
import { DraftsManager } from './DraftsManager';
import { NotesManager } from './NotesManager';
import { RecordsManager } from './RecordsManager';
import { ShelvesManager } from './ShelvesManager';

type AdminTab =
  | 'books'
  | 'editor'
  | 'shelves'
  | 'notes'
  | 'records'
  | 'characters'
  | 'drafts';

interface ToastState {
  message: string;
  type: 'success' | 'error';
}

export function AdminDashboard() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('books');
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback(
    (message: string, type: 'success' | 'error' = 'success') => {
      setToast({ message, type });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setDataLoading(false);
      return;
    }

    let shelvesLoaded = false;
    let booksLoaded = false;

    const markReady = () => {
      if (shelvesLoaded && booksLoaded) {
        setDataLoading(false);
      }
    };

    const unsubShelves = subscribeShelves(
      (items) => {
        setShelves(Array.isArray(items) ? items : []);
        setFirestoreError(null);
        shelvesLoaded = true;
        markReady();
      },
      (err) => {
        setFirestoreError(
          `Không thể đọc collection "shelves": ${err.message}`
        );
        setDataLoading(false);
      }
    );

    const unsubBooks = subscribeBooks(
      (items) => {
        setBooks(Array.isArray(items) ? items : []);
        setFirestoreError(null);
        booksLoaded = true;
        markReady();
      },
      (err) => {
        setFirestoreError(`Không thể đọc collection "books": ${err.message}`);
        setDataLoading(false);
      }
    );

    return () => {
      unsubShelves();
      unsubBooks();
    };
  }, []);

  const editingBook = useMemo(() => {
    if (!editingBookId) return null;
    return books.find((b) => b.id === editingBookId) ?? null;
  }, [books, editingBookId]);

  const handleOpenNewBook = () => {
    setEditingBookId(null);
    setActiveTab('editor');
    setMobileMenuOpen(false);
  };

  const handleEditBook = (book: Book) => {
    setEditingBookId(book.id);
    setActiveTab('editor');
    setMobileMenuOpen(false);
  };

  const switchTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const libraryNav = [
    {
      id: 'books' as const,
      label: 'Tất cả Sách',
      icon: BookOpen,
      badge: books.length,
      onClick: () => switchTab('books'),
    },
    {
      id: 'editor' as const,
      label: 'Viết sách mới',
      icon: FilePlus2,
      onClick: handleOpenNewBook,
    },
    {
      id: 'shelves' as const,
      label: 'Kệ sách',
      icon: Library,
      badge: shelves.length,
      onClick: () => switchTab('shelves'),
    },
  ];

  const shopCmsNav = [
    {
      id: 'notes' as const,
      label: 'Nhắn nhủ',
      icon: ScrollText,
      onClick: () => switchTab('notes'),
    },
    {
      id: 'records' as const,
      label: 'Kệ đĩa & Nhạc nền',
      icon: Disc3,
      onClick: () => switchTab('records'),
    },
    {
      id: 'characters' as const,
      label: 'Khách quen (OC)',
      icon: Users,
      onClick: () => switchTab('characters'),
    },
    {
      id: 'drafts' as const,
      label: 'Hàng đợi / Bản thảo',
      icon: ClipboardList,
      onClick: () => switchTab('drafts'),
    },
  ];

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-[#1d2327] text-slate-200">
      <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#2271b1] text-white">
            <BookOpen className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-white">
            mephistonilgul
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4">
        <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
          Thư viện Sách
        </p>
        <div className="space-y-1">
          {libraryNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-[#2271b1] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p className="mb-1.5 mt-6 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
          Nội dung Cửa tiệm
        </p>
        <div className="space-y-1">
          {shopCmsNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-[#2271b1] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      <div className="space-y-2 border-t border-white/10 p-3">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Xem Cửa tiệm 3D
        </Link>

        <div className="rounded-md bg-white/5 px-3 py-2">
          <p className="truncate text-xs font-medium text-white">
            {user?.email}
          </p>
          <p className="text-[11px] text-slate-400">Chủ tiệm</p>
        </div>

        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-red-500/20 hover:text-red-200"
        >
          <LogOut className="h-3.5 w-3.5" />
          Đăng xuất
        </button>
      </div>
    </div>
  );

  // Full-page distraction-free white editor mode for Books
  if (activeTab === 'editor') {
    return (
      <AdminErrorBoundary sectionName="Trình soạn thảo sách">
        <BookEditor
          key={editingBookId ?? 'new-book'}
          book={editingBook}
          shelves={shelves}
          onBack={() => setActiveTab('books')}
          onSaved={(savedId) => setEditingBookId(savedId)}
          onNotify={notify}
        />

        {toast && (
          <div className="fixed bottom-5 right-5 z-50">
            <div
              className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg ${
                toast.type === 'error'
                  ? 'border-red-200 bg-red-600 text-white'
                  : 'border-emerald-200 bg-[#1d2327] text-white'
              }`}
            >
              {toast.type === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              )}
              <span>{toast.message}</span>
            </div>
          </div>
        )}
      </AdminErrorBoundary>
    );
  }

  const headerTitle: Record<Exclude<AdminTab, 'editor'>, string> = {
    books: 'Quản lý Sách',
    shelves: 'Quản lý Kệ sách',
    notes: 'Nhắn nhủ (3 văn bản dài)',
    records: 'Kệ đĩa & Nhạc nền Vinyl',
    characters: 'Khách quen (OC)',
    drafts: 'Hàng đợi / Bản thảo',
  };

  // Full-bleed white layout for Notes (Tiptap full page)
  const isFullBleedTab = activeTab === 'notes';

  return (
    <div className="flex min-h-screen bg-[#f0f0f1]">
      <aside className="hidden w-60 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="fixed inset-0 bg-slate-900/50" />
          <div
            className="relative z-10 w-64 max-w-[80vw]"
            onClick={(e) => e.stopPropagation()}
          >
            <SidebarContent />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-sm font-semibold text-slate-800">
              {headerTitle[activeTab]}
            </h1>
          </div>

          <button
            type="button"
            onClick={handleOpenNewBook}
            className="hidden items-center gap-1.5 rounded-md bg-[#2271b1] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#135e96] sm:inline-flex"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            Viết sách mới
          </button>
        </header>

        <main
          className={
            isFullBleedTab
              ? 'flex-1 bg-white'
              : 'mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6'
          }
        >
          {firestoreError && !isFullBleedTab && (
            <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">Lỗi kết nối Firestore</p>
                <p className="mt-0.5 text-xs">{firestoreError}</p>
              </div>
            </div>
          )}

          {dataLoading && (activeTab === 'books' || activeTab === 'shelves') ? (
            <div className="flex items-center justify-center py-24 text-sm text-slate-500">
              Đang tải dữ liệu từ Firestore...
            </div>
          ) : (
            <AdminErrorBoundary
              key={activeTab}
              sectionName={headerTitle[activeTab]}
            >
              {activeTab === 'books' && (
                <BooksList
                  books={books}
                  shelves={shelves}
                  onCreateNew={handleOpenNewBook}
                  onEditBook={handleEditBook}
                  onNotify={notify}
                />
              )}
              {activeTab === 'shelves' && (
                <ShelvesManager
                  shelves={shelves}
                  books={books}
                  onNotify={notify}
                />
              )}
              {activeTab === 'notes' && <NotesManager onNotify={notify} />}
              {activeTab === 'records' && <RecordsManager onNotify={notify} />}
              {activeTab === 'characters' && (
                <CharactersManager onNotify={notify} />
              )}
              {activeTab === 'drafts' && <DraftsManager onNotify={notify} />}
            </AdminErrorBoundary>
          )}
        </main>
      </div>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50">
          <div
            className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg ${
              toast.type === 'error'
                ? 'border-red-200 bg-red-600 text-white'
                : 'border-emerald-200 bg-[#1d2327] text-white'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
