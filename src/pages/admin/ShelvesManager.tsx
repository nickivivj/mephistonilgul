import { useState } from 'react';
import {
  Check,
  Library,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  createShelf,
  deleteShelf,
  updateShelf,
} from '../../services/firestore';
import type { Book, Shelf } from '../../types/library';

interface ShelvesManagerProps {
  shelves: Shelf[];
  books: Book[];
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export function ShelvesManager({
  shelves,
  books,
  onNotify,
}: ShelvesManagerProps) {
  const [name, setName] = useState('');
  const [order, setOrder] = useState<string>(String(shelves.length + 1));
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editOrder, setEditOrder] = useState('0');
  const [savingEdit, setSavingEdit] = useState(false);

  const bookCountByShelf = books.reduce<Record<string, number>>((acc, book) => {
    if (book.shelfId) {
      acc[book.shelfId] = (acc[book.shelfId] ?? 0) + 1;
    }
    return acc;
  }, {});

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    setCreating(true);
    try {
      const parsedOrder = Number.parseInt(order, 10);
      await createShelf({
        name: trimmed,
        order: Number.isNaN(parsedOrder) ? shelves.length + 1 : parsedOrder,
      });
      setName('');
      setOrder(String(shelves.length + 2));
      onNotify(`Đã thêm kệ sách "${trimmed}".`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể thêm kệ sách.',
        'error'
      );
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (shelf: Shelf) => {
    setEditingId(shelf.id);
    setEditName(shelf.name);
    setEditOrder(String(shelf.order));
  };

  const handleSaveEdit = async (id: string) => {
    const trimmed = editName.trim();
    if (!trimmed) return;
    setSavingEdit(true);
    try {
      const parsedOrder = Number.parseInt(editOrder, 10);
      await updateShelf(id, {
        name: trimmed,
        order: Number.isNaN(parsedOrder) ? 0 : parsedOrder,
      });
      setEditingId(null);
      onNotify('Đã cập nhật kệ sách.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể cập nhật kệ sách.',
        'error'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (shelf: Shelf) => {
    const linkedBooks = bookCountByShelf[shelf.id] ?? 0;
    const confirmMessage =
      linkedBooks > 0
        ? `Kệ "${shelf.name}" đang có ${linkedBooks} cuốn sách. Bạn vẫn muốn xóa kệ này? (Các cuốn sách sẽ không bị xóa, chỉ mất liên kết kệ.)`
        : `Bạn có chắc muốn xóa kệ sách "${shelf.name}"?`;

    if (!window.confirm(confirmMessage)) return;

    try {
      await deleteShelf(shelf.id);
      onNotify(`Đã xóa kệ sách "${shelf.name}".`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể xóa kệ sách.',
        'error'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Kệ sách</h2>
        <p className="mt-1 text-sm text-slate-500">
          Tổ chức thư viện theo các kệ sách và sắp xếp thứ tự hiển thị (số nhỏ
          hiển thị trước).
        </p>
      </div>

      {/* Classic WordPress Categories 2-column layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Add New Shelf Form */}
        <div className="lg:col-span-4">
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900">
              Thêm kệ sách mới
            </h3>
            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="shelf-name"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Tên kệ sách <span className="text-red-500">*</span>
                </label>
                <input
                  id="shelf-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Văn học cổ điển, Triết học..."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2271b1] focus:outline-none focus:ring-2 focus:ring-[#2271b1]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="shelf-order"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Thứ tự hiển thị
                </label>
                <input
                  id="shelf-order"
                  type="number"
                  value={order}
                  onChange={(e) => setOrder(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#2271b1] focus:outline-none focus:ring-2 focus:ring-[#2271b1]/20"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Kệ có thứ tự nhỏ hơn sẽ xuất hiện phía trên.
                </p>
              </div>

              <button
                type="submit"
                disabled={creating || !name.trim()}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#2271b1] px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-[#135e96] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>{creating ? 'Đang thêm...' : 'Thêm kệ sách'}</span>
              </button>
            </form>
          </div>
        </div>

        {/* Right: Shelves Table */}
        <div className="lg:col-span-8">
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
            {shelves.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <Library className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-slate-700">
                  Chưa có kệ sách nào
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Hãy tạo kệ sách đầu tiên ở biểu mẫu bên trái.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="w-24 px-4 py-3">Thứ tự</th>
                      <th className="px-4 py-3">Tên kệ sách</th>
                      <th className="w-28 px-4 py-3 text-center">Số sách</th>
                      <th className="w-28 px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {shelves.map((shelf) => {
                      const isEditing = editingId === shelf.id;
                      const count = bookCountByShelf[shelf.id] ?? 0;

                      return (
                        <tr
                          key={shelf.id}
                          className="transition hover:bg-slate-50/70"
                        >
                          <td className="px-4 py-3">
                            {isEditing ? (
                              <input
                                type="number"
                                value={editOrder}
                                onChange={(e) => setEditOrder(e.target.value)}
                                className="w-16 rounded border border-slate-300 px-2 py-1 text-sm focus:border-[#2271b1] focus:outline-none"
                              />
                            ) : (
                              <span className="inline-flex h-6 min-w-[2rem] items-center justify-center rounded bg-slate-100 px-2 text-xs font-semibold text-slate-700">
                                {shelf.order}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {isEditing ? (
                              <input
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="w-full rounded border border-slate-300 px-2.5 py-1 text-sm focus:border-[#2271b1] focus:outline-none"
                              />
                            ) : (
                              shelf.name
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                              {count}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={savingEdit}
                                  onClick={() => handleSaveEdit(shelf.id)}
                                  className="rounded p-1.5 text-emerald-600 transition hover:bg-emerald-50"
                                  title="Lưu"
                                >
                                  <Check className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                                  title="Hủy"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => startEdit(shelf)}
                                  className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#2271b1]"
                                  title="Sửa kệ sách"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(shelf)}
                                  className="rounded p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                                  title="Xóa kệ sách"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            )}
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
      </div>
    </div>
  );
}
