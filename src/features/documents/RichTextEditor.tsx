import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bold,
  Italic,
  Link2,
  List,
  ListOrdered,
  Pilcrow,
  Heading1,
  Heading2,
  Quote,
  Redo2,
  Strikethrough,
  Undo2,
  Unlink,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/Field';
import { cn } from '@/utils/cn';

interface RichTextEditorProps {
  /** Initial HTML. Only read on mount or when `documentId` changes. */
  initialHtml: string;
  documentId: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
  /** Extra keyboard shortcut handler, called before the editor's own. */
  onShortcut?: (event: KeyboardEvent) => boolean;
  contentRef?: (element: HTMLDivElement | null) => void;
}

interface ToolbarButton {
  label: string;
  icon: typeof Bold;
  command: string;
  value?: string;
  isActive?: (state: FormatState) => boolean;
}

interface FormatState {
  bold: boolean;
  italic: boolean;
  strike: boolean;
  ordered: boolean;
  unordered: boolean;
  h1: boolean;
  h2: boolean;
  quote: boolean;
  link: boolean;
}

const EMPTY_STATE: FormatState = {
  bold: false,
  italic: false,
  strike: false,
  ordered: false,
  unordered: false,
  h1: false,
  h2: false,
  quote: false,
  link: false,
};

const BLOCK_COMMANDS = new Set(['formatBlock', 'insertUnorderedList', 'insertOrderedList']);

export function RichTextEditor({
  initialHtml,
  documentId,
  onChange,
  placeholder = 'Start writing…',
  className,
  onShortcut,
  contentRef,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastHtml = useRef(initialHtml);
  const [format, setFormat] = useState<FormatState>(EMPTY_STATE);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkError, setLinkError] = useState<string | null>(null);
  const savedRange = useRef<Range | null>(null);

  // Load content only when the document changes (never on every keystroke).
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (editor.innerHTML !== initialHtml) {
      editor.innerHTML = initialHtml;
    }
    lastHtml.current = initialHtml;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

  const refreshFormat = useCallback(() => {
    if (typeof document.queryCommandState !== 'function') return;
    let block = '';
    try {
      block = String(document.queryCommandValue('formatBlock') ?? '').toLowerCase();
    } catch {
      block = '';
    }
    setFormat({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      strike: document.queryCommandState('strikeThrough'),
      ordered: document.queryCommandState('insertOrderedList'),
      unordered: document.queryCommandState('insertUnorderedList'),
      h1: block === 'h1',
      h2: block === 'h2',
      quote: block === 'blockquote',
      link: editorRef.current?.querySelector('a') !== null && !!window.getSelection()?.anchorNode?.parentElement?.closest('a'),
    });
  }, []);

  const emitChange = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const html = editor.innerHTML;
    if (html === lastHtml.current) return;
    lastHtml.current = html;
    onChange(html);
  }, [onChange]);

  const selectBlock = (tag: string) => {
    document.execCommand('formatBlock', false, tag);
    refreshFormat();
    emitChange();
  };

  const exec = (command: string, value?: string) => {
    document.execCommand(command, false, value);
    if (BLOCK_COMMANDS.has(command)) {
      // Browsers sometimes leave an empty <div>; normalise to a paragraph.
      const editor = editorRef.current;
      if (editor && !editor.textContent) editor.innerHTML = '';
    }
    refreshFormat();
    emitChange();
    editorRef.current?.focus();
  };

  const openLinkDialog = () => {
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      savedRange.current = selection.getRangeAt(0).cloneRange();
    }
    const selectedText = selection?.toString() ?? '';
    const existing = selection?.anchorNode?.parentElement?.closest('a')?.getAttribute('href');
    setLinkUrl(existing ?? (selectedText ? 'https://' : 'https://'));
    setLinkError(null);
    setLinkOpen(true);
  };

  const applyLink = () => {
    const raw = linkUrl.trim();
    const candidate = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
    let url: URL;
    try {
      url = new URL(candidate);
    } catch {
      setLinkError('Enter a valid URL.');
      return;
    }
    if (!['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) {
      setLinkError('Only web, email and phone links are supported.');
      return;
    }
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const selection = window.getSelection();
    if (savedRange.current && selection) {
      selection.removeAllRanges();
      selection.addRange(savedRange.current);
    }
    if (selection && selection.toString().trim().length > 0) {
      document.execCommand('createLink', false, url.toString());
    } else {
      document.execCommand(
        'insertHTML',
        false,
        `<a href="${url.toString().replace(/"/g, '&quot;')}" rel="noopener noreferrer" target="_blank">${url.hostname || url.pathname}</a>`,
      );
    }
    setLinkOpen(false);
    refreshFormat();
    emitChange();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (onShortcut?.(event.nativeEvent)) {
      event.preventDefault();
      return;
    }
    const mod = event.metaKey || event.ctrlKey;
    if (mod) {
      const key = event.key.toLowerCase();
      if (key === 'b' || key === 'i' || key === 'u') {
        event.preventDefault();
        exec(key === 'b' ? 'bold' : key === 'i' ? 'italic' : 'underline');
        return;
      }
      if (key === 'k') {
        event.preventDefault();
        openLinkDialog();
        return;
      }
    }
    if (event.key === 'Tab') {
      // Keep focus in the editor: Tab inserts a list indent instead of leaving.
      event.preventDefault();
      exec(event.shiftKey ? 'outdent' : 'indent');
    }
  };

  const onPaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    const html = event.clipboardData.getData('text/html');
    if (html) {
      event.preventDefault();
      const plain = event.clipboardData.getData('text/plain');
      document.execCommand('insertText', false, plain || html.replace(/<[^>]*>/g, ''));
    }
  };

  const toolbarGroups: ToolbarButton[][] = [
    [
      { label: 'Undo', icon: Undo2, command: 'undo' },
      { label: 'Redo', icon: Redo2, command: 'redo' },
    ],
    [
      { label: 'Heading 1', icon: Heading1, command: 'h1', isActive: (s) => s.h1 },
      { label: 'Heading 2', icon: Heading2, command: 'h2', isActive: (s) => s.h2 },
      { label: 'Paragraph', icon: Pilcrow, command: 'p', isActive: (s) => !s.h1 && !s.h2 && !s.quote },
    ],
    [
      { label: 'Bold', icon: Bold, command: 'bold', isActive: (s) => s.bold },
      { label: 'Italic', icon: Italic, command: 'italic', isActive: (s) => s.italic },
      { label: 'Strikethrough', icon: Strikethrough, command: 'strikeThrough', isActive: (s) => s.strike },
    ],
    [
      { label: 'Bulleted list', icon: List, command: 'insertUnorderedList', isActive: (s) => s.unordered },
      { label: 'Numbered list', icon: ListOrdered, command: 'insertOrderedList', isActive: (s) => s.ordered },
      { label: 'Quote', icon: Quote, command: 'blockquote', isActive: (s) => s.quote },
    ],
  ];

  return (
    <div className={className}>
      <div
        role="toolbar"
        aria-label="Formatting"
        className="sticky top-14 z-10 -mx-px mb-4 flex flex-wrap items-center gap-0.5 rounded-lg border border-line bg-surface/95 p-1 backdrop-blur"
      >
        {toolbarGroups.map((group, groupIndex) => (
          <div key={groupIndex} className="flex items-center gap-0.5">
            {group.map((button) => {
              const Icon = button.icon;
              const active = button.isActive?.(format) ?? false;
              return (
                <button
                  key={button.label}
                  type="button"
                  title={button.label}
                  aria-label={button.label}
                  aria-pressed={active}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    if (['h1', 'h2', 'p', 'blockquote'].includes(button.command)) {
                      selectBlock(button.command);
                    } else {
                      exec(button.command);
                    }
                  }}
                  className={cn(
                    'inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-ink',
                    active && 'bg-accent/15 text-accent hover:bg-accent/20 hover:text-accent',
                  )}
                >
                  <Icon size={15} />
                </button>
              );
            })}
            {groupIndex < toolbarGroups.length - 1 ? <span className="mx-1 h-4 w-px bg-line" aria-hidden /> : null}
          </div>
        ))}
        <div className="flex items-center gap-0.5">
          <span className="mx-1 h-4 w-px bg-line" aria-hidden />
          <button
            type="button"
            title="Add link"
            aria-label="Add link"
            onMouseDown={(event) => event.preventDefault()}
            onClick={openLinkDialog}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-ink"
          >
            <Link2 size={15} />
          </button>
          <button
            type="button"
            title="Remove link"
            aria-label="Remove link"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => exec('unlink')}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-ink"
          >
            <Unlink size={15} />
          </button>
        </div>
      </div>

      <div
        ref={(node) => {
          editorRef.current = node;
          contentRef?.(node);
        }}
        className="doc-editor min-h-[45vh] max-w-none pb-24 outline-none"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Document content"
        data-placeholder={placeholder}
        onInput={emitChange}
        onBlur={emitChange}
        onKeyUp={refreshFormat}
        onMouseUp={refreshFormat}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onFocus={() => setFormat((prev) => ({ ...prev }))}
      />

      <Modal
        open={linkOpen}
        onClose={() => setLinkOpen(false)}
        title="Add link"
        description="Select text first to link it, or insert a new link at the cursor."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setLinkOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={applyLink}>
              Apply link
            </Button>
          </>
        }
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            applyLink();
          }}
        >
          <TextInput
            label="URL"
            value={linkUrl}
            autoFocus
            data-autofocus
            placeholder="https://example.com"
            onChange={(event) => {
              setLinkUrl(event.target.value);
              setLinkError(null);
            }}
            error={linkError}
          />
        </form>
      </Modal>
    </div>
  );
}
