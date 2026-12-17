import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Database, MoreHorizontal, Pencil, Plus, Table2, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { CreateDatabaseDialog } from '@/features/databases/CreateDatabaseDialog';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { useToast } from '@/hooks/useToast';
import { databasesRepo } from '@/database/repositories';
import { formatRelative } from '@/utils/date';
import type { DatabaseDef } from '@/types/models';

export function DatabasesPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const { snapshot, loading, error, reload } = useWorkspaceData(workspaceId);
  const [createOpen, setCreateOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<DatabaseDef | null>(null);
  const toast = useToast();
  const navigate = useNavigate();

  const databases = snapshot?.databases ?? [];

  if (loading && !snapshot) return <PageSkeleton />;
  if (error) return <ErrorState message={error.message} onRetry={() => void reload()} />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Structured data"
        title="Databases"
        subtitle={`${databases.length} database${databases.length === 1 ? '' : 's'} with custom fields, sorting and filtering`}
        actions={
          <Button variant="primary" icon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>
            New database
          </Button>
        }
      />

      {databases.length === 0 ? (
        <EmptyState
          icon={<Database size={18} />}
          title="No databases yet"
          description="Build a table with exactly the fields you need — text, numbers, dates, checkboxes or select options."
          action={
            <Button variant="primary" icon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>
              Create your first database
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {databases.map((def) => {
            const fields = snapshot?.fields.filter((field) => field.databaseId === def.id) ?? [];
            const recordCount = snapshot?.records.filter((record) => record.databaseId === def.id).length ?? 0;
            return (
              <li key={def.id} className="group relative">
                <Link
                  to={`/w/${workspaceId}/databases/${def.id}`}
                  className="flex h-full flex-col rounded-xl border border-line bg-surface p-3.5 transition-colors hover:border-line-strong hover:bg-raised/40"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-raised text-warn">
                      <Table2 size={15} />
                    </span>
                    <div className="min-w-0 flex-1 pr-7">
                      <h3 className="truncate text-[13.5px] font-medium text-ink">{def.name}</h3>
                      <p className="mt-0.5 line-clamp-2 min-h-[1.2em] text-[12px] leading-relaxed text-muted">
                        {def.description || 'Custom database'}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1">
                    {fields.slice(0, 4).map((field) => (
                      <span
                        key={field.id}
                        className="rounded border border-line bg-canvas px-1.5 py-0.5 text-[10.5px] text-muted"
                      >
                        {field.name}
                      </span>
                    ))}
                    {fields.length > 4 ? (
                      <span className="rounded border border-line bg-canvas px-1.5 py-0.5 text-[10.5px] text-faint">
                        +{fields.length - 4}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-auto flex items-center justify-between pt-3 text-[11px] text-faint">
                    <span>
                      {recordCount} record{recordCount === 1 ? '' : 's'} · {fields.length} fields
                    </span>
                    <span>{formatRelative(def.updatedAt)}</span>
                  </div>
                </Link>
                <div className="absolute right-1.5 top-2">
                  <Menu
                    label={`Actions for ${def.name}`}
                    trigger={
                      <button
                        type="button"
                        className="icon-btn h-7 w-7 opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
                        aria-label={`Actions for ${def.name}`}
                      >
                        <MoreHorizontal size={15} />
                      </button>
                    }
                  >
                    {(close) => (
                      <>
                        <MenuItem
                          icon={<Pencil size={13} />}
                          onSelect={() => {
                            close();
                            navigate(`/w/${workspaceId}/databases/${def.id}`);
                          }}
                        >
                          Open database
                        </MenuItem>
                        <MenuItem
                          icon={<Trash2 size={13} />}
                          danger
                          onSelect={() => {
                            close();
                            setPendingDelete(def);
                          }}
                        >
                          Delete database
                        </MenuItem>
                      </>
                    )}
                  </Menu>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <CreateDatabaseDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        workspaceId={workspaceId ?? ''}
        onCreated={() => void reload()}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title="Delete database?"
        description={
          <p>
            <span className="font-medium text-ink">“{pendingDelete?.name}”</span> and all of its records will be
            permanently deleted. This cannot be undone.
          </p>
        }
        confirmLabel="Delete database"
        onConfirm={async () => {
          if (!pendingDelete) return;
          await databasesRepo.remove(pendingDelete.id);
          toast.success('Database deleted.');
          await reload();
        }}
      />
    </div>
  );
}
