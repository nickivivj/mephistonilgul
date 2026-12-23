import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ClipboardList,
  Pencil,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { SimpleTiptapEditor } from '../../components/editor/SimpleTiptapEditor';
import { isFirebaseConfigured } from '../../lib/firebase';
import {
  createDraftProject,
  deleteDraftProject,
  fetchDrafts,
  updateDraftProject,
} from '../../services/firestore';
import type { DraftProject, DraftStage } from '../../types/library';

interface DraftsManagerProps {
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

const STAGES: DraftStage[] = ['Lên ý tưởng', 'Đang viết', 'Đang biên tập'];

export function DraftsManager({ onNotify }: DraftsManagerProps) {
  const [drafts, setDrafts] = useState<DraftProject[]>([]);
  const [editing, setEditing] = useState<DraftProject | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('');
  const [progress, setProgress] = useState(30);
  const [stage, setStage] = useState<DraftStage>('Đang viết');
  const [contentHtml, setContentHtml] = useState('');
  const [saving, setSaving] = useState(false);

  const loadDrafts = useCallback(async () => {
    if (!isFirebaseConfigured) return;
    try {
      const list = await fetchDrafts();
      setDrafts(Array.isArray(list) ? list : []);
    } catch {
      // keep existing state on transient error
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (!isFirebaseConfigured) return;
    fetchDrafts()
      .then((list) => {
        if (active) setDrafts(Array.isArray(list) ? list : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const openCreate = () => {
    setEditing(null);
    setIsCreating(true);
    setTitle('');
    setGenre('');
    setProgress(20);
    setStage('Lên ý tưởng');
    setContentHtml('');
  };

  const openEdit = (item: DraftProject) => {
    setEditing(item);
    setIsCreating(false);
    setTitle(item.title);
    setGenre(item.genre);
    setProgress(item.progress);
    setStage(item.stage);
    setContentHtml(item.contentHtml);
  };

  const closeEditor = () => {
    setEditing(null);
    setIsCreating(false);
  };

  const handleSave = async () => {
    if (!title.trim()) {
      onNotify('Vui lòng nhập tên dự án / bản thảo.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title,
        genre,
        progress,
        stage,
        contentHtml,
      };
      if (editing) {
        await updateDraftProject(editing.id, payload);
        onNotify(`Đã cập nhật bản thảo "${title.trim()}".`);
      } else {
        await createDraftProject(payload);
        onNotify(`Đã thêm bản thảo "${title.trim()}" vào Hàng đợi.`);
      }
      closeEditor();
      await loadDrafts();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể lưu bản thảo.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: DraftProject) => {
    if (!window.confirm(`Xóa dự án "${item.title}" khỏi Hàng đợi?`)) return;
    try {
      await deleteDraftProject(item.id);
      setDrafts((prev) => prev.filter((d) => d.id !== item.id));
      onNotify(`Đã xóa "${item.title}".`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể xóa bản thảo.',
        'error'
      );
    }
  };

  // Full-Page Draft / Excerpt Editor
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
              Danh sách Hàng đợi
            </button>
            <h2 className="text-sm font-semibold text-slate-900">
              {editing ? `Bản thảo: ${editing.title}` : 'Thêm dự án / bản thảo mới'}
            </h2>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2271b1] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#135e96] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Đang lưu...' : 'Lưu bản thảo'}</span>
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
          <div className="min-w-0 flex-1 bg-white lg:overflow-y-auto">
            <SimpleTiptapEditor
              key={editing?.id ?? 'new-draft'}
              content={contentHtml}
              onChange={setContentHtml}
              headerSlot={
                <div className="mb-8 border-b border-slate-100 pb-5">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                    Hàng đợi · Ghi chú, tóm tắt cốt truyện hoặc trích đoạn nháp
                  </p>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Tên dự án / truyện đang viết..."
                    className="w-full border-0 bg-transparent font-serif text-3xl font-semibold text-slate-950 placeholder:text-slate-300 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    placeholder="Thể loại (VD: Truyện dài · Hoài niệm, Tản văn...)"
                    className="mt-2 w-full border-0 bg-transparent text-base text-slate-500 placeholder:text-slate-300 focus:outline-none"
                  />
                </div>
              }
            />
          </div>

          {/* Right Progress & Stage Sidebar (stacks cleanly on mobile/tablet) */}
          <aside className="w-full shrink-0 border-t border-slate-200/80 bg-slate-50/50 p-4 lg:w-72 lg:overflow-y-auto lg:border-l lg:border-t-0">
            <div className="space-y-5">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Trạng thái
                </label>
                <select
                  value={stage}
                  onChange={(e) => setStage(e.target.value as DraftStage)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#2271b1] focus:outline-none"
                >
                  {STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label className="font-semibold text-slate-700">
                    Tiến độ hoàn thiện
                  </label>
                  <span className="font-mono font-semibold text-[#2271b1]">
                    {progress}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={progress}
                  onChange={(e) => setProgress(Number(e.target.value))}
                  className="w-full cursor-pointer accent-[#2271b1]"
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
            Hàng đợi / Bản thảo
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Quản lý các dự án đang viết kèm tóm tắt cốt truyện hoặc trích đoạn
            nháp trong collection <code>drafts</code>.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#2271b1] px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-[#135e96]"
        >
          <Plus className="h-4 w-4" />
          Thêm bản thảo mới
        </button>
      </div>

      {drafts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-14 text-center">
          <ClipboardList className="mx-auto mb-3 h-9 w-9 text-slate-300" />
          <p className="text-sm font-medium text-slate-700">
            Chưa có dự án nào trong Hàng đợi
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Bấm &ldquo;Thêm bản thảo mới&rdquo; để chia sẻ tiến độ và trích đoạn
            đang viết trên bàn làm việc 3D.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {drafts.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="font-serif text-lg font-semibold text-[#2271b1] hover:underline"
                  >
                    {item.title}
                  </button>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                    {item.stage}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {item.genre || 'Chưa phân thể loại'}
                </p>
                <div className="mt-2.5 flex max-w-xs items-center gap-2.5">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#2271b1]"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs text-slate-500">
                    {item.progress}%
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  className="inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Sửa nội dung
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item)}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title="Xóa bản thảo"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
