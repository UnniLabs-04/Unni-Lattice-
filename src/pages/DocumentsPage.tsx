import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FilePlus2, FileText, Pin, PinOff, Plus, Search, Trash2, X } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { CreateDocumentDialog } from '@/features/documents/CreateDocumentDialog';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { useToast } from '@/hooks/useToast';
import { documentsRepo } from '@/database/repositories';
import { formatRelative } from '@/utils/date';
import type { Document } from '@/types/models';

const PAGE_SIZE = 20;

export function DocumentsPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const { snapshot, loading, error, reload } = useWorkspaceData(workspaceId);
  const [createOpen, setCreateOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [pendingDelete, setPendingDelete] = useState<Document | null>(null);
  const toast = useToast();
  const navigate = useNavigate();

  const documents = snapshot?.documents ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter(
      (doc) => doc.title.toLowerCase().includes(q) || doc.plainText.toLowerCase().includes(q),
    );
  }, [documents, query]);

  const remove = async () => {
    if (!pendingDelete) return;
    await documentsRepo.remove(pendingDelete.id);
    toast.success(`“${pendingDelete.title}” deleted.`);
    await reload();
  };

  const togglePin = async (doc: Document) => {
    try {
      await documentsRepo.setPinned(doc.id, !doc.pinned);
      toast.success(doc.pinned ? `“${doc.title}” unpinned.` : `“${doc.title}” pinned.`);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update the document.');
    }
  };

  if (loading && !snapshot) return <PageSkeleton />;
  if (error) return <ErrorState message={error.message} onRetry={() => void reload()} />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Library"
        title="Documents"
        subtitle={`${documents.length} document${documents.length === 1 ? '' : 's'} in ${snapshot?.workspace.name ?? 'this workspace'}`}
        actions={
          <Button variant="primary" icon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>
            New document
          </Button>
        }
      />

      {documents.length > 0 ? (
        <div className="relative mb-4 max-w-md">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setVisible(PAGE_SIZE);
            }}
            placeholder="Filter documents…"
            aria-label="Filter documents"
            className="field pl-9 pr-9"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="icon-btn absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2"
              aria-label="Clear filter"
            >
              <X size={14} />
            </button>
          ) : null}
        </div>
      ) : null}

      {documents.length === 0 ? (
        <EmptyState
          icon={<FileText size={18} />}
          title="No documents yet"
          description="Documents are rich-text pages for notes, specs, meeting minutes — anything you need to write down."
          action={
            <Button variant="primary" icon={<FilePlus2 size={15} />} onClick={() => setCreateOpen(true)}>
              Create your first document
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          compact
          icon={<Search size={18} />}
          title={`No documents match “${query}”`}
          description="Try a different word, or clear the filter."
          action={
            <Button size="sm" variant="secondary" onClick={() => setQuery('')}>
              Clear filter
            </Button>
          }
        />
      ) : (
        <>
          <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.slice(0, visible).map((doc) => (
              <li key={doc.id} className="group relative">
                <Link
                  to={`/w/${workspaceId}/documents/${doc.id}`}
                  className="flex h-full flex-col rounded-xl border border-line bg-surface p-3.5 transition-colors hover:border-line-strong hover:bg-raised/40"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-raised text-muted">
                      <FileText size={13} />
                    </span>
                    <span className="min-w-0 flex-1 pr-14">
                      <span className="line-clamp-2 text-[13.5px] font-medium leading-snug text-ink">{doc.title}</span>
                      {doc.pinned ? (
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent">
                          <Pin size={9} /> Pinned
                        </span>
                      ) : null}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 min-h-[2.4em] text-[12px] leading-relaxed text-muted">
                    {doc.plainText || 'Empty document'}
                  </p>
                  <div className="mt-3 flex items-center justify-between text-[11px] text-faint">
                    <span>{formatRelative(doc.updatedAt)}</span>
                    <span>{doc.plainText.split(/\s+/).filter(Boolean).length} words</span>
                  </div>
                </Link>
                <div className="absolute right-2 top-2 flex items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => void togglePin(doc)}
                    className="icon-btn h-7 w-7"
                    aria-label={doc.pinned ? `Unpin ${doc.title}` : `Pin ${doc.title}`}
                    aria-pressed={doc.pinned}
                    title={doc.pinned ? 'Unpin' : 'Pin to top'}
                  >
                    {doc.pinned ? <PinOff size={13} /> : <Pin size={13} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(doc)}
                    className="icon-btn h-7 w-7"
                    aria-label={`Delete ${doc.title}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {filtered.length > visible ? (
            <div className="mt-4 flex justify-center">
              <Button variant="secondary" size="sm" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                Show more ({filtered.length - visible} remaining)
              </Button>
            </div>
          ) : null}
        </>
      )}

      <CreateDocumentDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        workspaceId={workspaceId ?? ''}
        onCreated={() => void reload()}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title="Delete document?"
        description={
          <>
            <p>
              <span className="font-medium text-ink">“{pendingDelete?.title}”</span> will be permanently removed from
              this workspace.
            </p>
            <p>This cannot be undone. Consider exporting the workspace first from Settings.</p>
          </>
        }
        confirmLabel="Delete document"
        onConfirm={async () => {
          await remove();
          if (pendingDelete) navigate(`/w/${workspaceId}/documents`);
        }}
      />
    </div>
  );
}
