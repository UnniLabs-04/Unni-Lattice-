import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Database, FileText, LayoutTemplate, SquareKanban } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/utils/cn';
import type { ID } from '@/types/models';
import { TEMPLATES, type Template } from './templates';
import { applyTemplate } from './applyTemplate';

type Tab = 'all' | Template['kind'];

const TABS: Array<{ key: Tab; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'document', label: 'Documents' },
  { key: 'database', label: 'Databases' },
  { key: 'project', label: 'Projects' },
];

const ICONS = {
  document: FileText,
  database: Database,
  project: SquareKanban,
} as const;

const KIND_LABELS = {
  document: 'Document',
  database: 'Database',
  project: 'Project',
} as const;

export function TemplatesDialog({
  open,
  onClose,
  workspaceId,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: ID;
  onCreated: () => void | Promise<void>;
}) {
  const [tab, setTab] = useState<Tab>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const toast = useToast();
  const navigate = useNavigate();

  const visible = useMemo(
    () => (tab === 'all' ? TEMPLATES : TEMPLATES.filter((template) => template.kind === tab)),
    [tab],
  );

  const use = async (template: Template) => {
    setBusyId(template.id);
    try {
      const applied = await applyTemplate(template, workspaceId);
      await onCreated();
      toast.success(`“${applied.label}” created from a template.`);
      onClose();
      const segment =
        applied.kind === 'document' ? 'documents' : applied.kind === 'database' ? 'databases' : 'projects';
      navigate(`/w/${workspaceId}/${segment}/${applied.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not create that template.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Templates"
      description="Start from a structure instead of a blank page."
      size="lg"
      footer={
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Template types">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={cn(
              'rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors',
              tab === item.key
                ? 'border-accent/50 bg-accent/10 text-ink'
                : 'border-line text-muted hover:border-line-strong hover:text-ink',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="py-8 text-center text-[13px] text-muted">No templates in this category yet.</p>
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {visible.map((template) => {
            const Icon = ICONS[template.kind];
            const busy = busyId === template.id;
            return (
              <li
                key={template.id}
                className="flex flex-col rounded-lg border border-line bg-canvas p-3.5 transition-colors hover:border-line-strong"
              >
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-raised text-muted">
                    <Icon size={13} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium leading-snug text-ink">{template.name}</p>
                    <p className="mt-0.5 text-[10.5px] uppercase tracking-wider text-faint">
                      {KIND_LABELS[template.kind]}
                    </p>
                  </div>
                </div>
                <p className="mt-2 flex-1 text-[12px] leading-relaxed text-muted">{template.description}</p>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1">
                    {template.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded border border-line px-1.5 py-0.5 text-[10.5px] text-faint"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={busy}
                    onClick={() => void use(template)}
                    aria-label={`Use the ${template.name} template`}
                  >
                    Use
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-4 flex items-center gap-1.5 text-[11.5px] text-faint">
        <LayoutTemplate size={12} />
        Templates are copied into this workspace — editing one never changes the original.
      </p>
    </Modal>
  );
}