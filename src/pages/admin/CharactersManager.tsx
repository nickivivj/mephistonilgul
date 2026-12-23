import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Pencil,
  Plus,
  Save,
  Trash2,
  UserRound,
} from 'lucide-react';
import { SimpleTiptapEditor } from '../../components/editor/SimpleTiptapEditor';
import { isFirebaseConfigured } from '../../lib/firebase';
import {
  createCharacter,
  deleteCharacter,
  fetchCharacters,
  updateCharacter,
} from '../../services/firestore';
import type { CharacterOC } from '../../types/library';

interface CharactersManagerProps {
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export function CharactersManager({ onNotify }: CharactersManagerProps) {
  const [characters, setCharacters] = useState<CharacterOC[]>([]);
  const [editing, setEditing] = useState<CharacterOC | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [epithet, setEpithet] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [shortSummary, setShortSummary] = useState('');
  const [age, setAge] = useState('');
  const [role, setRole] = useState('');
  const [quote, setQuote] = useState('');
  const [order, setOrder] = useState('1');
  const [profileHtml, setProfileHtml] = useState('');
  const [saving, setSaving] = useState(false);

  const loadCharacters = useCallback(async () => {
    if (!isFirebaseConfigured) return;
    try {
      const list = await fetchCharacters();
      setCharacters(Array.isArray(list) ? list : []);
    } catch {
      // keep existing state on transient error
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (!isFirebaseConfigured) return;
    fetchCharacters()
      .then((list) => {
        if (active) setCharacters(Array.isArray(list) ? list : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const openCreate = () => {
    setEditing(null);
    setIsCreating(true);
    setName('');
    setEpithet('');
    setAvatarUrl('');
    setShortSummary('');
    setAge('');
    setRole('');
    setQuote('');
    setOrder(String(characters.length + 1));
    setProfileHtml('');
  };

  const openEdit = (char: CharacterOC) => {
    setEditing(char);
    setIsCreating(false);
    setName(char.name);
    setEpithet(char.epithet);
    setAvatarUrl(char.avatarUrl);
    setShortSummary(char.shortSummary);
    setAge(char.age);
    setRole(char.role);
    setQuote(char.quote);
    setOrder(String(char.order));
    setProfileHtml(char.profileHtml);
  };

  const closeEditor = () => {
    setEditing(null);
    setIsCreating(false);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      onNotify('Vui lòng nhập tên nhân vật (OC).', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name,
        epithet,
        avatarUrl,
        shortSummary,
        age,
        role,
        quote,
        profileHtml,
        order: Number.parseInt(order, 10) || characters.length + 1,
      };
      if (editing) {
        await updateCharacter(editing.id, payload);
        onNotify(`Đã cập nhật hồ sơ OC "${name.trim()}".`);
      } else {
        await createCharacter(payload);
        onNotify(`Đã thêm OC "${name.trim()}" vào Khách quen.`);
      }
      closeEditor();
      await loadCharacters();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể lưu hồ sơ OC.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (char: CharacterOC) => {
    if (!window.confirm(`Xóa hồ sơ OC "${char.name}"?`)) return;
    try {
      await deleteCharacter(char.id);
      setCharacters((prev) => prev.filter((item) => item.id !== char.id));
      onNotify(`Đã xóa OC "${char.name}".`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể xóa OC.',
        'error'
      );
    }
  };

  // Full-Page OC Profile Editor
  if (isCreating || editing) {
    return (
      <div className="flex h-[calc(100vh-3.5rem)] flex-col bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={closeEditor}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
              Danh sách Khách quen
            </button>
            <h2 className="text-sm font-semibold text-slate-900">
              {editing ? `Hồ sơ OC: ${editing.name}` : 'Thêm Khách quen (OC) mới'}
            </h2>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2271b1] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#135e96] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Đang lưu...' : 'Lưu hồ sơ OC'}</span>
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
          {/* Center Full-Page Tiptap Editor for Full Profile / Biography */}
          <div className="min-w-0 flex-1 bg-white lg:overflow-y-auto">
            <SimpleTiptapEditor
              key={editing?.id ?? 'new-oc'}
              content={profileHtml}
              onChange={setProfileHtml}
              headerSlot={
                <div className="mb-8 border-b border-slate-100 pb-6">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                    Full Profile · Tiểu sử nhân vật (OC)
                  </p>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Tên nhân vật..."
                    className="w-full border-0 bg-transparent font-serif text-3xl font-semibold text-slate-950 placeholder:text-slate-300 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={epithet}
                    onChange={(e) => setEpithet(e.target.value)}
                    placeholder="Biệt danh / Danh xưng (VD: Chủ tiệm giữ chìa khóa)..."
                    className="mt-2 w-full border-0 bg-transparent text-base text-slate-500 placeholder:text-slate-300 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={quote}
                    onChange={(e) => setQuote(e.target.value)}
                    placeholder="Câu nói trích dẫn đặc trưng của nhân vật..."
                    className="mt-3 w-full border-0 bg-transparent font-serif text-sm italic text-slate-600 placeholder:text-slate-300 focus:outline-none"
                  />
                </div>
              }
            />
          </div>

          {/* Right Metadata Sidebar for Polaroid Info (stacks underneath on mobile/tablet) */}
          <aside className="w-full shrink-0 border-t border-slate-200/80 bg-slate-50/50 p-4 lg:w-80 lg:overflow-y-auto lg:border-l lg:border-t-0">
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Ảnh đại diện / Artwork (URL)
                </label>
                <input
                  type="url"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://example.com/oc-artwork.jpg"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#2271b1] focus:outline-none"
                />
                {avatarUrl.trim() && (
                  <div className="mt-2 overflow-hidden rounded-lg border border-slate-200 bg-white">
                    <img
                      src={avatarUrl}
                      alt={name}
                      className="max-h-52 w-full object-cover"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Tóm tắt ngắn (hiện trên thẻ Polaroid)
                </label>
                <textarea
                  rows={3}
                  value={shortSummary}
                  onChange={(e) => setShortSummary(e.target.value)}
                  placeholder="1-2 câu giới thiệu ngắn..."
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs leading-relaxed focus:border-[#2271b1] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Tuổi
                  </label>
                  <input
                    type="text"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="VD: 24"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#2271b1] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Thứ tự hiển thị
                  </label>
                  <input
                    type="number"
                    value={order}
                    onChange={(e) => setOrder(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#2271b1] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Vai trò trong tiệm / thế giới
                </label>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="VD: Người chọn nhạc của tiệm"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#2271b1] focus:outline-none"
                />
              </div>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Khách quen (Quản lý OC)
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Quản lý ảnh Polaroid và hồ sơ tiểu sử đầy đủ của các nhân vật trong
            collection <code>characters</code>.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#2271b1] px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-[#135e96]"
        >
          <Plus className="h-4 w-4" />
          Thêm OC mới
        </button>
      </div>

      {characters.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-14 text-center">
          <UserRound className="mx-auto mb-3 h-9 w-9 text-slate-300" />
          <p className="text-sm font-medium text-slate-700">
            Chưa có hồ sơ OC nào trên Firestore
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Bấm &ldquo;Thêm OC mới&rdquo; để treo tấm Polaroid đầu tiên lên
            tường gỗ.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {characters.map((char) => (
            <div
              key={char.id}
              className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="flex items-start gap-3.5 p-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                  {char.avatarUrl ? (
                    <img
                      src={char.avatarUrl}
                      alt={char.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="font-serif text-xl font-semibold text-slate-500">
                      {char.name.charAt(0)}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => openEdit(char)}
                    className="truncate text-left font-serif text-lg font-semibold text-[#2271b1] hover:underline"
                  >
                    {char.name}
                  </button>
                  <p className="truncate text-xs text-slate-500">
                    {char.epithet || char.role || 'Khách quen'}
                  </p>
                  {char.age && (
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Tuổi: {char.age}
                    </p>
                  )}
                </div>
              </div>
              {char.shortSummary && (
                <p className="line-clamp-2 px-4 pb-3 text-xs text-slate-600">
                  {char.shortSummary}
                </p>
              )}
              <div className="mt-auto flex items-center justify-end gap-1 border-t border-slate-100 bg-slate-50/70 px-3 py-2">
                <button
                  type="button"
                  onClick={() => openEdit(char)}
                  className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Sửa Profile
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(char)}
                  className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title="Xóa OC"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
