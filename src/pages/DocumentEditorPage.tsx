import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CloudOff,
  FileText,
  Download,
  Loader2,
  Pin,
  PinOff,
  Printer,
  Save,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { RichTextEditor } from '@/features/documents/RichTextEditor';
import { documentsRepo } from '@/database/repositories';
import { useWorkspaces } from '@/hooks/useWorkspaces';
import { useToast } from '@/hooks/useToast';
import { useHotkey } from '@/hooks/useHotkey';
import { formatRelative } from '@/utils/date';
import { htmlToPlainText } from '@/utils/text';
import { htmlToMarkdown, toFileName } from '@/utils/markdown';
import type { Document } from '@/types/models';
import { cn } from '@/utils/cn';

type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

const AUTOSAVE_DELAY = 700;

export function DocumentEditorPage() {
  const { workspaceId, documentId } = useParams<{ workspaceId: string; documentId: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const { activeWorkspace } = useWorkspaces();

  const [doc, setDoc] = useState<Document | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<Error | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const pendingRef = useRef<{ title?: string; content?: string }>({});
  const timerRef = useRef<number | null>(null);
  const savingRef = useRef<Promise<void> | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<Document | null>(null);
  docRef.current = doc;

  // Load the document (route changes included).
  useEffect(() => {
    if (!documentId) return;
    let alive = true;
    setLoading(true);
    documentsRepo
      .get(documentId)
      .then((found) => {
        if (!alive) return;
        if (!found) {
          setDoc(null);
          setLoadError(new Error('This document does not exist or was deleted.'));
        } else {
          setDoc(found);
          setLastSaved(found.updatedAt);
          setLoadError(null);
          setSaveState('idle');
        }
      })
      .catch((err: unknown) => {
        if (alive) setLoadError(err instanceof Error ? err : new Error(String(err)));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [documentId]);

  const flush = useCallback(async (): Promise<void> => {
    const current = docRef.current;
    if (!current) return;
    if (savingRef.current) {
      await savingRef.current;
    }
    const patch = pendingRef.current;
    if (patch.title === undefined && patch.content === undefined) return;
    pendingRef.current = {};
    setSaveState('saving');
    const task = (async () => {
      try {
        const updated = await documentsRepo.update(current.id, patch);
        setDoc((prev) => (prev ? { ...prev, ...updated } : updated));
        setLastSaved(updated.updatedAt);
        setSaveState(pendingRef.current.title === undefined && pendingRef.current.content === undefined ? 'saved' : 'dirty');
        setSaveError(null);
      } catch (err) {
        setSaveState('error');
        const message = err instanceof Error ? err.message : 'Could not save changes.';
        setSaveError(message);
        // Re-queue the failed patch so the next attempt keeps the data.
        pendingRef.current = { ...patch, ...pendingRef.current };
        throw err;
      } finally {
        savingRef.current = null;
      }
    })();
    savingRef.current = task;
    await task;
  }, []);

  const scheduleSave = useCallback(
    (patch: { title?: string; content?: string }) => {
      pendingRef.current = { ...pendingRef.current, ...patch };
      setSaveState('dirty');
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        void flush().catch(() => undefined);
      }, AUTOSAVE_DELAY);
    },
    [flush],
  );

  // Flush pending edits on unmount and when the tab is hidden/closed.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') void flush().catch(() => undefined);
    };
    const onBeforeUnload = () => {
      if (Object.keys(pendingRef.current).length > 0 && docRef.current) {
        // Best-effort sync write: IndexedDB requests queued at unload usually commit.
        void documentsRepo.update(docRef.current.id, pendingRef.current).catch(() => undefined);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onBeforeUnload);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      void flush().catch(() => undefined);
    };
  }, [flush]);

  useHotkey('s', () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    void flush().then(() => toast.success('Saved to this device.')).catch(() => undefined);
  });

  useHotkey('e', () => {
    titleRef.current?.focus();
    titleRef.current?.select();
  });

  const onTitleChange = (title: string) => {
    setDoc((prev) => (prev ? { ...prev, title } : prev));
    scheduleSave({ title });
  };

  const onContentChange = (content: string) => {
    setDoc((prev) => (prev ? { ...prev, ...{ content, plainText: htmlToPlainText(content) } } : prev));
    scheduleSave({ content });
  };

  const deleteDocument = async () => {
    if (!doc) return;
    await flush().catch(() => undefined);
    await documentsRepo.remove(doc.id);
    toast.success('Document deleted.');
    navigate(`/w/${workspaceId}/documents`);
  };

  if (loading) {
    return (
      <div className="animate-pulse space-y-4" aria-busy="true">
        <div className="h-4 w-40 rounded bg-raised" />
        <div className="h-9 w-2/3 rounded bg-raised" />
        <div className="h-64 rounded-xl bg-raised" />
      </div>
    );
  }

  if (loadError || !doc) {
    return (
      <div className="space-y-4">
        <Breadcrumb workspaceId={workspaceId ?? ''} workspaceName={activeWorkspace?.name} />
        <ErrorState
          title={loadError ? 'Document unavailable' : 'Document not found'}
          message={loadError?.message ?? 'It may have been deleted.'}
        />
        <Button variant="secondary" icon={<ArrowLeft size={15} />} onClick={() => navigate(`/w/${workspaceId}/documents`)}>
          Back to documents
        </Button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <Breadcrumb workspaceId={workspaceId ?? ''} workspaceName={activeWorkspace?.name} title={doc.title} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-raised text-muted">
            <FileText size={15} />
          </span>
          <div className="min-w-0">
            <SaveIndicator state={saveState} lastSaved={lastSaved} />
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            icon={doc.pinned ? <PinOff size={14} /> : <Pin size={14} />}
            aria-pressed={doc.pinned}
            title={doc.pinned ? 'Unpin document' : 'Pin to top of library'}
            onClick={() => {
              void documentsRepo
                .setPinned(doc.id, !doc.pinned)
                .then(() => {
                  setDoc((prev) => (prev ? { ...prev, pinned: !prev.pinned } : prev));
                  toast.success(doc.pinned ? 'Unpinned.' : 'Pinned to the top of your library.');
                })
                .catch((err: unknown) =>
                  toast.error(err instanceof Error ? err.message : 'Could not update the document.'),
                );
            }}
          >
            <span className="hidden sm:inline">{doc.pinned ? 'Unpin' : 'Pin'}</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={<Download size={14} />}
            title="Export this document as Markdown"
            onClick={() => {
              const markdown = htmlToMarkdown(doc.content, {
                title: doc.title,
                subtitle: `Updated ${formatRelative(doc.updatedAt)} · ${activeWorkspace?.name ?? 'LATTICE'}`,
              });
              const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const anchor = document.createElement('a');
              anchor.href = url;
              anchor.download = toFileName(doc.title, 'md');
              document.body.appendChild(anchor);
              anchor.click();
              anchor.remove();
              window.setTimeout(() => URL.revokeObjectURL(url), 1500);
              toast.success('Markdown file downloaded.');
            }}
          >
            <span className="hidden sm:inline">Markdown</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={<Printer size={14} />}
            title="Print or save as PDF"
            onClick={() => {
              // Print only the article, not the app chrome.
              document.body.classList.add('printing-document');
              const cleanup = () => {
                document.body.classList.remove('printing-document');
                window.removeEventListener('afterprint', cleanup);
              };
              window.addEventListener('afterprint', cleanup);
              window.print();
              window.setTimeout(cleanup, 60_000);
            }}
          >
            <span className="hidden sm:inline">Print</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={<Save size={14} />}
            onClick={() => {
              if (timerRef.current) window.clearTimeout(timerRef.current);
              void flush().then(() => toast.success('Saved to this device.')).catch(() => undefined);
            }}
            disabled={saveState === 'saving'}
          >
            Save
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={<Trash2 size={14} />}
            aria-label="Delete document"
            onClick={() => setDeleteOpen(true)}
            className="hover:text-danger"
          >
            <span className="hidden sm:inline">Delete</span>
          </Button>
        </div>
      </div>

      {saveError ? (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12.5px] text-danger">
          <CloudOff size={14} />
          {saveError} Your latest edits are kept in memory — stay on this page and retry with Ctrl+S.
        </div>
      ) : null}

      <div className="rounded-xl border border-line bg-surface px-4 py-5 sm:px-8 sm:py-7">
        <div className="mx-auto w-full max-w-[760px]">
          <input
            ref={titleRef}
            value={doc.title}
            onChange={(event) => onTitleChange(event.target.value)}
            onBlur={() => {
              if (!doc.title.trim()) onTitleChange('Untitled document');
              void flush().catch(() => undefined);
            }}
            placeholder="Untitled document"
            aria-label="Document title"
            maxLength={200}
            className="w-full bg-transparent text-[27px] font-semibold leading-tight tracking-tight text-ink placeholder:text-faint focus:outline-none"
          />
          <div className="mb-5 mt-2 flex items-center gap-2 text-[11.5px] text-faint">
            <span>Created {formatRelative(doc.createdAt)}</span>
            <span>·</span>
            <span>{doc.plainText.split(/\s+/).filter(Boolean).length} words</span>
          </div>
          <RichTextEditor
            key={doc.id}
            documentId={doc.id}
            initialHtml={doc.content}
            onChange={onContentChange}
            placeholder="Start writing. Use the toolbar or Ctrl+B / Ctrl+I / Ctrl+K."
            onShortcut={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
                if (timerRef.current) window.clearTimeout(timerRef.current);
                void flush().then(() => toast.success('Saved to this device.')).catch(() => undefined);
                return true;
              }
              return false;
            }}
          />
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete document?"
        description={
          <>
            <p>
              <span className="font-medium text-ink">“{doc.title}”</span> will be permanently removed. This cannot be
              undone.
            </p>
          </>
        }
        confirmLabel="Delete document"
        onConfirm={deleteDocument}
      />
    </div>
  );
}

function SaveIndicator({ state, lastSaved }: { state: SaveState; lastSaved: string | null }) {
  if (state === 'saving') {
    return (
      <span className="flex items-center gap-1.5 text-[12px] text-muted">
        <Loader2 size={12} className="animate-spin" /> Saving…
      </span>
    );
  }
  if (state === 'dirty') {
    return (
      <span className="flex items-center gap-1.5 text-[12px] text-muted">
        <span className="h-1.5 w-1.5 rounded-full bg-warn" /> Unsaved changes
      </span>
    );
  }
  if (state === 'error') {
    return (
      <span className="flex items-center gap-1.5 text-[12px] text-danger">
        <CloudOff size={12} /> Save failed
      </span>
    );
  }
  return (
    <span className={cn('flex items-center gap-1.5 text-[12px] text-muted')}>
      <Check size={12} className="text-success" />
      Saved {lastSaved ? formatRelative(lastSaved) : ''}
      <span className="hidden text-faint sm:inline">· local</span>
    </span>
  );
}

function Breadcrumb({
  workspaceId,
  workspaceName,
  title,
}: {
  workspaceId: string;
  workspaceName?: string;
  title?: string;
}) {
  return (
    <nav aria-label="Breadcrumb" className="mb-3 flex min-w-0 items-center gap-1 text-[12px] text-faint">
      <Link to={`/w/${workspaceId}/documents`} className="shrink-0 transition-colors hover:text-ink">
        Documents
      </Link>
      <ChevronRight size={12} className="shrink-0" />
      <span className="truncate text-muted">{title ?? workspaceName ?? 'Document'}</span>
    </nav>
  );
}
