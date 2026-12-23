import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { SimpleTiptapEditor } from '../../components/editor/SimpleTiptapEditor';
import { DEFAULT_SITE_NOTES } from '../../data/shopContent';
import { isFirebaseConfigured } from '../../lib/firebase';
import { fetchSiteNotes, saveSiteNotes } from '../../services/firestore';
import type { NoteDocument } from '../../types/library';

interface NotesManagerProps {
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export function NotesManager({ onNotify }: NotesManagerProps) {
  const [notes, setNotes] = useState<NoteDocument[]>(DEFAULT_SITE_NOTES);
  const [activeIndex, setActiveIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    let active = true;
    if (!isFirebaseConfigured) {
      setInitialized(true);
      return;
    }

    fetchSiteNotes()
      .then((fetched) => {
        if (!active) return;
        if (fetched && fetched.length > 0) {
          const padded: NoteDocument[] = [0, 1, 2].map((idx) => ({
            id: fetched[idx]?.id ?? DEFAULT_SITE_NOTES[idx].id,
            title: fetched[idx]?.title ?? DEFAULT_SITE_NOTES[idx].title,
            content: fetched[idx]?.content ?? DEFAULT_SITE_NOTES[idx].content,
          }));
          setNotes(padded);
        }
        setInitialized(true);
      })
      .catch(() => {
        if (active) setInitialized(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const currentNote = notes[activeIndex] ?? notes[0];

  const updateCurrent = (patch: Partial<NoteDocument>) => {
    setNotes((prev) =>
      prev.map((item, idx) =>
        idx === activeIndex ? { ...item, ...patch } : item
      )
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSiteNotes(notes);
      onNotify('Đã lưu cả 3 văn bản Nhắn nhủ lên Firestore (site_content/notes).');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể lưu mục Nhắn nhủ.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col bg-white">
      {/* Top Bar with 3 Document Tabs + Save */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {notes.map((docItem, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={docItem.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                <span className="mr-1.5 opacity-60">0{idx + 1}.</span>
                {docItem.title.trim() || `Văn bản ${idx + 1}`}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={saving || !initialized}
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2271b1] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#135e96] disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          <span>{saving ? 'Đang lưu...' : 'Lưu cả 3 văn bản'}</span>
        </button>
      </div>

      {/* Full-Page Tiptap Editor for Selected Note */}
      <div className="min-h-0 flex-1 overflow-y-auto bg-white">
        <SimpleTiptapEditor
          key={currentNote.id}
          content={currentNote.content}
          onChange={(html) => updateCurrent({ content: html })}
          headerSlot={
            <div className="mb-8 border-b border-slate-100 pb-5">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                Nhắn nhủ · Văn bản {activeIndex + 1} / 3
              </p>
              <input
                type="text"
                value={currentNote.title}
                onChange={(e) => updateCurrent({ title: e.target.value })}
                placeholder={`Tiêu đề văn bản ${activeIndex + 1}...`}
                className="w-full border-0 bg-transparent font-serif text-3xl font-semibold text-slate-950 placeholder:text-slate-300 focus:outline-none"
              />
            </div>
          }
        />
      </div>
    </div>
  );
}
