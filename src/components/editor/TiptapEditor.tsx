import { useEffect, useRef, useState, type ReactNode } from 'react';
import TextAlign from '@tiptap/extension-text-align';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  BookMarked,
  CornerDownLeft,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  List,
  ListOrdered,
  Minus,
  Pencil,
  Plus,
  Quote,
  Redo2,
  Strikethrough,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { Footnote } from '../../types/library';
import { FootnoteMarker } from './FootnoteExtension';
import { FootnoteModal } from './FootnoteModal';
import { CustomImage } from './ImageExtension';
import { ImageModal } from './ImageModal';

interface TiptapEditorProps {
  content: string;
  footnotes: Footnote[];
  chapterLabel?: string;
  headerSlot?: ReactNode;
  onChange: (html: string) => void;
  onFootnotesChange: (footnotes: Footnote[]) => void;
}

export function TiptapEditor({
  content,
  footnotes,
  chapterLabel,
  headerSlot,
  onChange,
  onFootnotesChange,
}: TiptapEditorProps) {
  const [footnoteModalOpen, setFootnoteModalOpen] = useState(false);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [editingFootnote, setEditingFootnote] = useState<Footnote | null>(null);
  const savedCursorPosRef = useRef<number | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3],
        },
      }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      CustomImage,
      FootnoteMarker,
    ],
    content,
    editorProps: {
      attributes: {
        class:
          'prose prose-slate prose-lg max-w-none font-serif text-[18.5px] leading-[1.82] text-slate-800 focus:outline-none',
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      onChange(currentEditor.getHTML());
    },
  });

  // Sync external content when switching between books or chapters
  useEffect(() => {
    if (!editor) return;
    if (content !== editor.getHTML()) {
      editor.commands.setContent(content || '', false);
    }
  }, [content, editor]);

  const handleOpenCreateFootnote = () => {
    if (!editor) return;
    savedCursorPosRef.current = editor.state.selection.to;
    setEditingFootnote(null);
    setFootnoteModalOpen(true);
  };

  const handleOpenEditFootnote = (footnote: Footnote) => {
    setEditingFootnote(footnote);
    setFootnoteModalOpen(true);
  };

  const handleOpenImageModal = () => {
    if (!editor) return;
    savedCursorPosRef.current = editor.state.selection.to;
    setImageModalOpen(true);
  };

  const handleConfirmImage = (src: string, alt: string) => {
    if (!editor) return;
    const targetPos = savedCursorPosRef.current;
    const chain = editor.chain().focus();
    if (
      typeof targetPos === 'number' &&
      targetPos >= 0 &&
      targetPos <= editor.state.doc.content.size
    ) {
      chain.setTextSelection(targetPos);
    }
    chain.setImage({ src, alt }).run();
    onChange(editor.getHTML());
    setImageModalOpen(false);
    savedCursorPosRef.current = null;
  };

  const handleConfirmFootnote = (footnoteContent: string) => {
    if (!editor) return;

    if (editingFootnote) {
      const updated = footnotes.map((fn) =>
        fn.id === editingFootnote.id ? { ...fn, content: footnoteContent } : fn
      );
      onFootnotesChange(updated);
      setFootnoteModalOpen(false);
      setEditingFootnote(null);
      return;
    }

    const nextNumber = footnotes.length + 1;
    const newId = `fn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newFootnote: Footnote = {
      id: newId,
      number: nextNumber,
      content: footnoteContent,
    };

    const targetPos = savedCursorPosRef.current;
    const chain = editor.chain().focus();

    if (
      typeof targetPos === 'number' &&
      targetPos >= 0 &&
      targetPos <= editor.state.doc.content.size
    ) {
      chain.setTextSelection(targetPos);
    }

    chain
      .insertFootnoteMarker({ footnoteId: newId, number: nextNumber })
      .insertContent(' ')
      .run();

    onFootnotesChange([...footnotes, newFootnote]);
    onChange(editor.getHTML());
    setFootnoteModalOpen(false);
    savedCursorPosRef.current = null;
  };

  const handleDeleteFootnote = (idToDelete: string) => {
    if (!editor) return;

    const remaining = footnotes
      .filter((fn) => fn.id !== idToDelete)
      .map((fn, index) => ({
        ...fn,
        number: index + 1,
      }));

    const numberMap = new Map<string, number>(
      remaining.map((fn) => [fn.id, fn.number])
    );

    const { state, view } = editor;
    const tr = state.tr;
    const operations: Array<
      | { type: 'delete'; from: number; to: number }
      | { type: 'update'; pos: number; number: number }
    > = [];

    state.doc.descendants((node, pos) => {
      if (node.type.name === 'footnoteMarker') {
        const fnId = String(node.attrs.footnoteId ?? '');
        if (fnId === idToDelete) {
          operations.push({
            type: 'delete',
            from: pos,
            to: pos + node.nodeSize,
          });
        } else if (numberMap.has(fnId)) {
          const nextNum = numberMap.get(fnId)!;
          if (node.attrs.number !== nextNum) {
            operations.push({ type: 'update', pos, number: nextNum });
          }
        }
      }
    });

    for (let i = operations.length - 1; i >= 0; i -= 1) {
      const op = operations[i];
      if (op.type === 'delete') {
        tr.delete(op.from, op.to);
      } else {
        const node = tr.doc.nodeAt(op.pos);
        if (node) {
          tr.setNodeMarkup(op.pos, undefined, {
            ...node.attrs,
            number: op.number,
          });
        }
      }
    }

    if (tr.docChanged) {
      view.dispatch(tr);
    }

    onFootnotesChange(remaining);
    onChange(editor.getHTML());
  };

  const handleReinsertMarker = (footnote: Footnote) => {
    if (!editor) return;
    editor
      .chain()
      .focus()
      .insertFootnoteMarker({
        footnoteId: footnote.id,
        number: footnote.number,
      })
      .insertContent(' ')
      .run();
    onChange(editor.getHTML());
  };

  if (!editor) {
    return (
      <div className="mx-auto max-w-[780px] px-6 py-12 text-sm text-slate-400">
        Đang khởi tạo trình soạn thảo...
      </div>
    );
  }

  const currentHtml = editor.getHTML();

  const ToolbarButton = ({
    onClick,
    active = false,
    disabled = false,
    title,
    children,
  }: {
    onClick: () => void;
    active?: boolean;
    disabled?: boolean;
    title: string;
    children: ReactNode;
  }) => (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-md text-sm transition ${
        active
          ? 'bg-slate-900 text-white'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
      } disabled:cursor-not-allowed disabled:opacity-30`}
    >
      {children}
    </button>
  );

  return (
    <div className="tiptap-editor tiptap-fullpage flex min-h-full flex-col bg-white">
      {/* Compact Sticky Formatting Toolbar */}
      <div className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[820px] flex-wrap items-center justify-between gap-1.5 px-4 py-2 sm:px-6">
          <div className="flex flex-wrap items-center gap-0.5">
            <ToolbarButton
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 1 }).run()
              }
              active={editor.isActive('heading', { level: 1 })}
              title="Tiêu đề 1 (H1)"
            >
              <Heading1 className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 2 }).run()
              }
              active={editor.isActive('heading', { level: 2 })}
              title="Tiêu đề 2 (H2)"
            >
              <Heading2 className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 3 }).run()
              }
              active={editor.isActive('heading', { level: 3 })}
              title="Tiêu đề 3 (H3)"
            >
              <Heading3 className="h-4 w-4" />
            </ToolbarButton>

            <div className="mx-1.5 h-4 w-px bg-slate-200" />

            <ToolbarButton
              onClick={() => editor.chain().focus().toggleBold().run()}
              active={editor.isActive('bold')}
              title="In đậm (Ctrl+B)"
            >
              <Bold className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleItalic().run()}
              active={editor.isActive('italic')}
              title="In nghiêng (Ctrl+I)"
            >
              <Italic className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleStrike().run()}
              active={editor.isActive('strike')}
              title="Gạch ngang"
            >
              <Strikethrough className="h-4 w-4" />
            </ToolbarButton>

            <div className="mx-1.5 h-4 w-px bg-slate-200" />

            <ToolbarButton
              onClick={() => editor.chain().focus().setTextAlign('left').run()}
              active={editor.isActive({ textAlign: 'left' })}
              title="Căn trái"
            >
              <AlignLeft className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().setTextAlign('center').run()}
              active={editor.isActive({ textAlign: 'center' })}
              title="Căn giữa"
            >
              <AlignCenter className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().setTextAlign('right').run()}
              active={editor.isActive({ textAlign: 'right' })}
              title="Căn phải"
            >
              <AlignRight className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() =>
                editor.chain().focus().setTextAlign('justify').run()
              }
              active={editor.isActive({ textAlign: 'justify' })}
              title="Căn đều hai bên"
            >
              <AlignJustify className="h-4 w-4" />
            </ToolbarButton>

            <div className="mx-1.5 h-4 w-px bg-slate-200" />

            <ToolbarButton
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              active={editor.isActive('bulletList')}
              title="Danh sách chấm"
            >
              <List className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              active={editor.isActive('orderedList')}
              title="Danh sách đánh số"
            >
              <ListOrdered className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
              active={editor.isActive('blockquote')}
              title="Trích dẫn"
            >
              <Quote className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().setHorizontalRule().run()}
              title="Đường phân cách"
            >
              <Minus className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton onClick={handleOpenImageModal} title="Chèn hình ảnh">
              <ImageIcon className="h-4 w-4" />
            </ToolbarButton>

            <div className="mx-1.5 h-4 w-px bg-slate-200" />

            <ToolbarButton
              onClick={() => editor.chain().focus().undo().run()}
              disabled={!editor.can().undo()}
              title="Hoàn tác (Ctrl+Z)"
            >
              <Undo2 className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().redo().run()}
              disabled={!editor.can().redo()}
              title="Làm lại (Ctrl+Shift+Z)"
            >
              <Redo2 className="h-4 w-4" />
            </ToolbarButton>
          </div>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleOpenCreateFootnote}
            className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
            title="Chèn chú thích [1], [2]... vào vị trí con trỏ"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Footnote</span>
          </button>
        </div>
      </div>

      {/* Centered Spacious Frameless Writing Area (max-width: 780px) */}
      <div className="mx-auto w-full max-w-[780px] flex-1 px-6 pb-28 pt-10 sm:px-10">
        {headerSlot}

        {/* Seamless Rich Text Body (no outer card border) */}
        <div
          className="min-h-[460px] cursor-text"
          onClick={() => {
            if (!editor.isFocused) {
              editor.commands.focus();
            }
          }}
        >
          <EditorContent editor={editor} />
        </div>

        {/* Clean Minimalist Footnotes Section for Current Chapter */}
        <section className="mt-16 border-t border-slate-200/80 pt-8">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookMarked className="h-4 w-4 text-slate-400" />
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                Footnotes {chapterLabel ? `· ${chapterLabel}` : ''} (
                {footnotes.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={handleOpenCreateFootnote}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-blue-600 transition hover:bg-blue-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm chú thích
            </button>
          </div>

          {footnotes.length === 0 ? (
            <p className="text-xs leading-relaxed text-slate-400">
              Chưa có chú thích cho phần này. Đặt con trỏ trong văn bản rồi bấm{' '}
              <span className="font-medium text-blue-600">+ Footnote</span> trên
              thanh công cụ.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {footnotes.map((fn) => {
                const isInBody = currentHtml.includes(
                  `data-footnote-id="${fn.id}"`
                );
                return (
                  <li
                    key={fn.id}
                    className="group flex items-start justify-between gap-3 rounded-lg px-2 py-2 text-sm transition hover:bg-slate-50"
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 inline-flex shrink-0 items-center justify-center rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-xs font-semibold text-blue-700">
                        [{fn.number}]
                      </span>
                      <div className="space-y-1">
                        <p className="whitespace-pre-wrap leading-relaxed text-slate-700">
                          {fn.content}
                        </p>
                        {!isInBody && (
                          <div className="flex items-center gap-2 text-xs text-amber-700">
                            <span>Thẻ đánh dấu không còn trong nội dung.</span>
                            <button
                              type="button"
                              onClick={() => handleReinsertMarker(fn)}
                              className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
                            >
                              <CornerDownLeft className="h-3 w-3" />
                              Chèn lại [{fn.number}]
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 opacity-70 transition group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => handleOpenEditFootnote(fn)}
                        className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
                        title="Sửa chú thích"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteFootnote(fn.id)}
                        className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                        title="Xóa chú thích (tự đánh số lại)"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <FootnoteModal
        isOpen={footnoteModalOpen}
        mode={editingFootnote ? 'edit' : 'create'}
        footnoteNumber={
          editingFootnote ? editingFootnote.number : footnotes.length + 1
        }
        initialContent={editingFootnote?.content ?? ''}
        onClose={() => {
          setFootnoteModalOpen(false);
          setEditingFootnote(null);
        }}
        onConfirm={handleConfirmFootnote}
      />

      <ImageModal
        isOpen={imageModalOpen}
        onClose={() => setImageModalOpen(false)}
        onConfirm={handleConfirmImage}
      />
    </div>
  );
}
