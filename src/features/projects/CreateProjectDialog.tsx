import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormError, TextArea, TextInput } from '@/components/ui/Field';
import { projectsRepo } from '@/database/repositories';
import { validateTitle } from '@/database/validation';
import { useToast } from '@/hooks/useToast';
import type { ID } from '@/types/models';

export function CreateProjectDialog({
  open,
  onClose,
  workspaceId,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: ID;
  onCreated?: () => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      setName('');
      setDescription('');
      setDueDate('');
      setError(null);
      setBusy(false);
    }
  }, [open]);

  const submit = async () => {
    const nameError = validateTitle(name, 'Project name');
    if (nameError) {
      setError(nameError);
      return;
    }
    setBusy(true);
    try {
      const project = await projectsRepo.create({
        workspaceId,
        name,
        description,
        dueDate: dueDate || null,
      });
      toast.success(`Project “${project.name}” created.`);
      onCreated?.();
      onClose();
      navigate(`/w/${workspaceId}/projects/${project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the project.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New project"
      description="Projects hold a Kanban board of tasks with priorities and due dates."
      locked={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void submit()} loading={busy}>
            Create project
          </Button>
        </>
      }
    >
      <form
        className="space-y-3.5"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextInput
          label="Name"
          autoFocus
          value={name}
          maxLength={120}
          placeholder="e.g. Website refresh"
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
        />
        <TextArea
          label="Description (optional)"
          rows={2}
          value={description}
          maxLength={800}
          placeholder="What is this project about?"
          onChange={(event) => setDescription(event.target.value)}
        />
        <TextInput
          label="Target date (optional)"
          type="date"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
        />
        <FormError message={error} />
      </form>
    </Modal>
  );
}
