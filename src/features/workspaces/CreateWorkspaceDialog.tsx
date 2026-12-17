import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormError, TextArea, TextInput } from '@/components/ui/Field';
import { validateWorkspaceName } from '@/database/validation';
import { useWorkspaces } from '@/hooks/useWorkspaces';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/utils/cn';

const ICONS = ['◈', '◆', '▣', '◐', '✶', '⬢', '▤', '◭', '⌁', '⌬'] as const;

export function CreateWorkspaceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { createWorkspace } = useWorkspaces();
  const toast = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState<string>(ICONS[0]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setDescription('');
      setIcon(ICONS[0]);
      setError(null);
      setBusy(false);
    }
  }, [open]);

  const submit = async () => {
    const nameError = validateWorkspaceName(name);
    if (nameError) {
      setError(nameError);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const workspace = await createWorkspace({ name, description, icon });
      toast.success(`Workspace “${workspace.name}” created.`);
      onClose();
      navigate(`/w/${workspace.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the workspace.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New workspace"
      description="Workspaces keep their documents, databases and projects fully separate."
      locked={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void submit()} loading={busy}>
            Create workspace
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextInput
          label="Name"
          value={name}
          autoFocus
          placeholder="e.g. Personal, Client work, Research"
          maxLength={80}
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError(null);
          }}
          error={error}
        />
        <TextArea
          label="Description (optional)"
          value={description}
          rows={2}
          maxLength={300}
          placeholder="What will this workspace hold?"
          onChange={(event) => setDescription(event.target.value)}
        />
        <div>
          <span className="label">Icon</span>
          <div className="flex flex-wrap gap-1.5">
            {ICONS.map((candidate) => (
              <button
                key={candidate}
                type="button"
                aria-label={`Use icon ${candidate}`}
                aria-pressed={icon === candidate}
                onClick={() => setIcon(candidate)}
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-lg border text-[14px] transition-colors',
                  icon === candidate
                    ? 'border-accent/60 bg-accent/15 text-accent'
                    : 'border-line bg-canvas text-muted hover:border-line-strong hover:text-ink',
                )}
              >
                {candidate}
              </button>
            ))}
          </div>
        </div>
        <FormError message={null} />
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
}
