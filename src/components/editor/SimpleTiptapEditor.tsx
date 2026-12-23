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
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Undo2,
} from 'lucide-react';
import { CustomImage } from './ImageExtension';
import { ImageModal } from './ImageModal';

interface SimpleTiptapEditorProps {
  content: string;
  onChange: (html: string) => void;
  headerSlot?: ReactNode;
  minHeight?: string;
}

export function SimpleTiptapEditor({
  content,
  onChange,
  headerSlot,
  minHeight = '360px',
}: SimpleTiptapEditorProps) {
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const savedCursorPosRef = useRef<number | null>(null);

  const safeContent = typeof content === 'string' ? content : '';

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      CustomImage,
    ],
    content: safeContent,
    editorProps: {
      attributes: {
        class:
          'prose prose-slate prose-lg max-w-none font-serif text-[18px] leading-[1.8] text-slate-800 focus:outline-none',
      },
    },
    onUpdate: ({ editor: curr }) => {
      onChange(curr.getHTML());
    },
  });

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    if (safeContent !== editor.getHTML()) {
      editor.commands.setContent(safeContent, false);
    }
  }, [safeContent, editor]);

  const handleConfirmImage = (src: string, alt: string) => {
    if (!editor) return;
    const pos = savedCursorPosRef.current;
    const chain = editor.chain().focus();
    if (typeof pos === 'number' && pos >= 0 && pos <= editor.state.doc.content.size) {
      chain.setTextSelection(pos);
    }
    chain.setImage({ src, alt }).run();
    onChange(editor.getHTML());
    setImageModalOpen(false);
    savedCursorPosRef.current = null;
  };

  if (!editor) {
    return (
      <div className="mx-auto max-w-[780px] px-6 py-10 text-sm text-slate-400">
        Đang khởi tạo trình soạn thảo...
      </div>
    );
  }

  const Btn = ({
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
      } disabled:opacity-30`}
    >
      {children}
    </button>
  );

  return (
    <div className="tiptap-editor flex min-h-full flex-col bg-white">
      <div className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[820px] flex-wrap items-center gap-0.5 px-4 py-2 sm:px-6">
          <Btn
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 1 }).run()
            }
            active={editor.isActive('heading', { level: 1 })}
            title="Tiêu đề 1 (H1)"
          >
            <Heading1 className="h-4 w-4" />
          </Btn>
          <Btn
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 2 }).run()
            }
            active={editor.isActive('heading', { level: 2 })}
            title="Tiêu đề 2 (H2)"
          >
            <Heading2 className="h-4 w-4" />
          </Btn>
          <Btn
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 3 }).run()
            }
            active={editor.isActive('heading', { level: 3 })}
            title="Tiêu đề 3 (H3)"
          >
            <Heading3 className="h-4 w-4" />
          </Btn>

          <div className="mx-1.5 h-4 w-px bg-slate-200" />

          <Btn
            onClick={() => editor.chain().focus().toggleBold().run()}
            active={editor.isActive('bold')}
            title="In đậm"
          >
            <Bold className="h-4 w-4" />
          </Btn>
          <Btn
            onClick={() => editor.chain().focus().toggleItalic().run()}
            active={editor.isActive('italic')}
            title="In nghiêng"
          >
            <Italic className="h-4 w-4" />
          </Btn>
          <Btn
            onClick={() => editor.chain().focus().toggleStrike().run()}
            active={editor.isActive('strike')}
            title="Gạch ngang"
          >
            <Strikethrough className="h-4 w-4" />
          </Btn>

          <div className="mx-1.5 h-4 w-px bg-slate-200" />

          <Btn
            onClick={() => editor.chain().focus().setTextAlign('left').run()}
            active={editor.isActive({ textAlign: 'left' })}
            title="Căn trái"
          >
            <AlignLeft className="h-4 w-4" />
          </Btn>
          <Btn
            onClick={() => editor.chain().focus().setTextAlign('center').run()}
            active={editor.isActive({ textAlign: 'center' })}
            title="Căn giữa"
          >
            <AlignCenter className="h-4 w-4" />
          </Btn>
          <Btn
            onClick={() => editor.chain().focus().setTextAlign('right').run()}
            active={editor.isActive({ textAlign: 'right' })}
            title="Căn phải"
          >
            <AlignRight className="h-4 w-4" />
          </Btn>
          <Btn
            onClick={() => editor.chain().focus().setTextAlign('justify').run()}
            active={editor.isActive({ textAlign: 'justify' })}
            title="Căn đều hai bên"
          >
            <AlignJustify className="h-4 w-4" />
          </Btn>

          <div className="mx-1.5 h-4 w-px bg-slate-200" />

          <Btn
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            active={editor.isActive('bulletList')}
            title="Danh sách dấu chấm"
          >
            <List className="h-4 w-4" />
          </Btn>
          <Btn
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            active={editor.isActive('orderedList')}
            title="Danh sách đánh số"
          >
            <ListOrdered className="h-4 w-4" />
          </Btn>
          <Btn
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            active={editor.isActive('blockquote')}
            title="Trích dẫn"
          >
            <Quote className="h-4 w-4" />
          </Btn>
          <Btn
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
            title="Đường phân cách"
          >
            <Minus className="h-4 w-4" />
          </Btn>
          <Btn
            onClick={() => {
              savedCursorPosRef.current = editor.state.selection.to;
              setImageModalOpen(true);
            }}
            title="Chèn hình ảnh"
          >
            <ImageIcon className="h-4 w-4" />
          </Btn>

          <div className="mx-1.5 h-4 w-px bg-slate-200" />

          <Btn
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            title="Hoàn tác"
          >
            <Undo2 className="h-4 w-4" />
          </Btn>
          <Btn
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            title="Làm lại"
          >
            <Redo2 className="h-4 w-4" />
          </Btn>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[780px] flex-1 px-6 pb-24 pt-8 sm:px-10">
        {headerSlot}
        <div
          style={{ minHeight }}
          className="cursor-text"
          onClick={() => {
            if (!editor.isFocused) editor.commands.focus();
          }}
        >
          <EditorContent editor={editor} />
        </div>
      </div>

      <ImageModal
        isOpen={imageModalOpen}
        onClose={() => setImageModalOpen(false)}
        onConfirm={handleConfirmImage}
      />
    </div>
  );
}
