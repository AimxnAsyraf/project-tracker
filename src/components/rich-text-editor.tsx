'use client';

import { EditorContent, useEditor, useEditorState, type Editor, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { Bold, Heading2, Heading3, Italic, Link2, List, ListOrdered, Quote } from 'lucide-react';
import { cn } from '@/lib/utils';

const extensions = (placeholder?: string) => [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    link: { openOnClick: false, autolink: true, defaultProtocol: 'https', protocols: ['http', 'https', 'mailto'] },
  }),
  Placeholder.configure({ placeholder: placeholder ?? 'Write something…' }),
];

function ToolbarButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        'grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
        active && 'bg-muted text-foreground',
      )}
    >
      {children}
    </button>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      quote: e.isActive('blockquote'),
      link: e.isActive('link'),
    }),
  });
  const chain = () => editor.chain().focus();
  return (
    <div className="flex flex-wrap gap-0.5 border-b px-1.5 py-1" role="toolbar" aria-label="Formatting">
      <ToolbarButton label="Heading" active={state.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()}><Heading2 className="size-4" /></ToolbarButton>
      <ToolbarButton label="Subheading" active={state.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()}><Heading3 className="size-4" /></ToolbarButton>
      <ToolbarButton label="Bold" active={state.bold} onClick={() => chain().toggleBold().run()}><Bold className="size-4" /></ToolbarButton>
      <ToolbarButton label="Italic" active={state.italic} onClick={() => chain().toggleItalic().run()}><Italic className="size-4" /></ToolbarButton>
      <ToolbarButton label="Bulleted list" active={state.bullet} onClick={() => chain().toggleBulletList().run()}><List className="size-4" /></ToolbarButton>
      <ToolbarButton label="Numbered list" active={state.ordered} onClick={() => chain().toggleOrderedList().run()}><ListOrdered className="size-4" /></ToolbarButton>
      <ToolbarButton label="Quote" active={state.quote} onClick={() => chain().toggleBlockquote().run()}><Quote className="size-4" /></ToolbarButton>
      <ToolbarButton
        label={state.link ? 'Remove link' : 'Add link'}
        active={state.link}
        onClick={() => {
          if (state.link) return void chain().unsetLink().run();
          const url = window.prompt('Link URL', 'https://');
          if (url && /^(https?:\/\/|mailto:)/i.test(url)) chain().extendMarkRange('link').setLink({ href: url }).run();
        }}
      >
        <Link2 className="size-4" />
      </ToolbarButton>
    </div>
  );
}

/** Rich-text editor (Tiptap). Value and onChange use Tiptap JSON. */
export function RichTextEditor({
  value,
  onChange,
  placeholder,
  label,
  minHeight = 'min-h-40',
}: {
  value: JSONContent | null;
  onChange: (value: JSONContent) => void;
  placeholder?: string;
  label?: string;
  minHeight?: string;
}) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: extensions(placeholder),
    content: value ?? '',
    editorProps: {
      attributes: {
        class: cn('rich-text px-3 py-2.5 outline-none', minHeight),
        ...(label ? { 'aria-label': label } : {}),
        role: 'textbox',
        'aria-multiline': 'true',
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.getJSON()),
  });
  return (
    <div className="overflow-hidden rounded-lg border border-input focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
      {editor ? <Toolbar editor={editor} /> : <div className="h-[41px] border-b" />}
      <EditorContent editor={editor} />
    </div>
  );
}

/** Read-only rendering of Tiptap JSON. */
export function RichTextView({ value, empty = 'Nothing here yet.' }: { value: JSONContent | null; empty?: string }) {
  const editor = useEditor({
    immediatelyRender: false,
    editable: false,
    extensions: extensions(),
    content: value ?? '',
    editorProps: { attributes: { class: 'rich-text outline-none' } },
  });
  const isEmpty = !value?.content?.some((n) => n.content?.length || n.type !== 'paragraph');
  if (isEmpty) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return <EditorContent editor={editor} />;
}
