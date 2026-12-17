import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormError, TextInput } from '@/components/ui/Field';
import { documentsRepo } from '@/database/repositories';
import { validateTitle } from '@/database/validation';
import { useToast } from '@/hooks/useToast';
import type { ID } from '@/types/models';

export function CreateDocumentDialog({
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
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      setTitle('');
      setError(null);
      setBusy(false);
    }
  }, [open]);

  const submit = async () => {
    const titleError = title.trim() ? validateTitle(title, 'Title') : null;
    if (titleError) {
      setError(titleError);
      return;
    }
    setBusy(true);
    try {
      const doc = await documentsRepo.create({
        workspaceId,
        title: title.trim() || 'Untitled document',
      });
      toast.success('Document created.');
      onCreated?.();
      onClose();
      navigate(`/w/${workspaceId}/documents/${doc.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the document.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New document"
      description="Give it a title — you can rename it any time."
      size="sm"
      locked={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void submit()} loading={busy}>
            Create
          </Button>
        </>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className="space-y-3"
      >
        <TextInput
          label="Title"
          autoFocus
          value={title}
          placeholder="Untitled document"
          maxLength={200}
          onChange={(event) => {
            setTitle(event.target.value);
            setError(null);
          }}
          error={error}
        />
        <FormError message={null} />
      </form>
    </Modal>
  );
}
