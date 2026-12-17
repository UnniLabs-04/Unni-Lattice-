import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormError, TextInput } from '@/components/ui/Field';
import { databasesRepo } from '@/database/repositories';
import { validateTitle } from '@/database/validation';
import { useToast } from '@/hooks/useToast';
import { FIELD_TYPE_LABELS, FIELD_TYPES } from '@/features/databases/fieldTypes';
import { createId } from '@/utils/id';
import type { FieldType, ID } from '@/types/models';

interface DraftField {
  key: string;
  name: string;
  type: FieldType;
}

let draftKey = 0;
const nextKey = () => `draft-${++draftKey}`;

export function CreateDatabaseDialog({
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
  const [fields, setFields] = useState<DraftField[]>([
    { key: nextKey(), name: 'Name', type: 'text' },
    { key: nextKey(), name: 'Status', type: 'select' },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      setName('');
      setFields([
        { key: nextKey(), name: 'Name', type: 'text' },
        { key: nextKey(), name: 'Status', type: 'select' },
      ]);
      setError(null);
      setBusy(false);
    }
  }, [open]);

  const updateField = (key: string, patch: Partial<DraftField>) => {
    setFields((prev) => prev.map((field) => (field.key === key ? { ...field, ...patch } : field)));
  };

  const submit = async () => {
    const nameError = validateTitle(name, 'Database name');
    if (nameError) {
      setError(nameError);
      return;
    }
    const named = fields.filter((field) => field.name.trim().length > 0);
    if (named.length === 0) {
      setError('Add at least one field.');
      return;
    }
    const duplicates = new Set<string>();
    for (const field of named) {
      const key = field.name.trim().toLowerCase();
      if (duplicates.has(key)) {
        setError(`Duplicate field name “${field.name.trim()}”.`);
        return;
      }
      duplicates.add(key);
    }
    setBusy(true);
    setError(null);
    try {
      const def = await databasesRepo.create({
        workspaceId,
        name: name.trim(),
        fields: named.map((field) => ({
          name: field.name.trim(),
          type: field.type,
          options:
            field.type === 'select'
              ? [
                  { id: createId(), label: 'Option 1', color: 'accent' as const },
                  { id: createId(), label: 'Option 2', color: 'info' as const },
                ]
              : [],
        })),
      });
      toast.success(`Database “${def.name}” created.`);
      onCreated?.();
      onClose();
      navigate(`/w/${workspaceId}/databases/${def.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the database.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New database"
      description="Define the fields up front — you can add, rename or remove them later."
      locked={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void submit()} loading={busy}>
            Create database
          </Button>
        </>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className="space-y-4"
      >
        <TextInput
          label="Database name"
          autoFocus
          value={name}
          placeholder="e.g. Content pipeline, CRM, Inventory"
          maxLength={120}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
        />
        <div>
          <span className="label">Fields</span>
          <ul className="space-y-2">
            {fields.map((field, index) => (
              <li key={field.key} className="flex items-center gap-2">
                <span className="w-4 shrink-0 text-center text-[11px] tabular-nums text-faint">{index + 1}</span>
                <input
                  value={field.name}
                  maxLength={80}
                  aria-label={`Field ${index + 1} name`}
                  placeholder="Field name"
                  onChange={(event) => updateField(field.key, { name: event.target.value })}
                  className="field field-sm flex-1"
                />
                <select
                  value={field.type}
                  aria-label={`Field ${index + 1} type`}
                  onChange={(event) => updateField(field.key, { type: event.target.value as FieldType })}
                  className="field field-sm w-[118px] shrink-0 cursor-pointer"
                >
                  {FIELD_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {FIELD_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setFields((prev) => prev.filter((f) => f.key !== field.key))}
                  disabled={fields.length === 1}
                  className="icon-btn h-7 w-7 shrink-0 disabled:opacity-30"
                  aria-label={`Remove field ${index + 1}`}
                >
                  <Trash2 size={13} />
                </button>
              </li>
            ))}
          </ul>
          <Button
            size="sm"
            variant="ghost"
            icon={<Plus size={14} />}
            className="mt-2"
            onClick={() => setFields((prev) => [...prev, { key: nextKey(), name: '', type: 'text' }])}
          >
            Add field
          </Button>
        </div>
        <FormError message={error} />
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
}
