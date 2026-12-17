import { useEffect, useState } from 'react';
import { GripVertical, Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormError, TextInput } from '@/components/ui/Field';
import { fieldsRepo } from '@/database/repositories';
import { validateTitle } from '@/database/validation';
import { createId } from '@/utils/id';
import {
  FIELD_TYPE_ICONS,
  FIELD_TYPE_LABELS,
  FIELD_TYPES,
  OPTION_COLORS,
  OPTION_COLOR_DOTS,
  OPTION_COLOR_LABELS,
} from './fieldTypes';
import type { DatabaseField, FieldType, ID, SelectOption } from '@/types/models';
import { cn } from '@/utils/cn';

const TYPE_HINTS: Record<FieldType, string> = {
  text: 'Free-form short text.',
  number: 'Numeric values, useful for sorting.',
  date: 'Calendar date (YYYY-MM-DD).',
  checkbox: 'Done / not done toggle.',
  select: 'One option from a controlled list.',
};

export function FieldEditorDialog({
  open,
  onClose,
  workspaceId,
  databaseId,
  field,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: ID;
  databaseId: ID;
  /** When present the dialog edits an existing field. */
  field: DatabaseField | null;
  onSaved: () => Promise<void> | void;
}) {
  const [name, setName] = useState('');
  const [type, setType] = useState<FieldType>('text');
  const [options, setOptions] = useState<SelectOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [typeChangeWarning, setTypeChangeWarning] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(field?.name ?? '');
    setType(field?.type ?? 'text');
    setOptions(field?.options ?? []);
    setError(null);
    setBusy(false);
    setTypeChangeWarning(false);
  }, [open, field]);

  const changeType = (next: FieldType) => {
    setType(next);
    setTypeChangeWarning(field !== null && field.type !== next);
    if (next === 'select' && options.length < 2) {
      setOptions([
        { id: createId(), label: 'Option 1', color: 'accent' },
        { id: createId(), label: 'Option 2', color: 'info' },
      ]);
    }
  };

  const addOption = () => {
    const palette = OPTION_COLORS[options.length % OPTION_COLORS.length] ?? 'accent';
    setOptions((prev) => [...prev, { id: createId(), label: `Option ${prev.length + 1}`, color: palette }]);
  };

  const submit = async () => {
    const nameError = validateTitle(name, 'Field name');
    if (nameError) {
      setError(nameError);
      return;
    }
    if (type === 'select') {
      const cleaned = options.map((option) => ({ ...option, label: option.label.trim() })).filter((o) => o.label);
      if (cleaned.length < 1) {
        setError('A select field needs at least one option.');
        return;
      }
      const seen = new Set<string>();
      for (const option of cleaned) {
        const key = option.label.toLowerCase();
        if (seen.has(key)) {
          setError(`Duplicate option “${option.label}”.`);
          return;
        }
        seen.add(key);
      }
      setOptions(cleaned);
    }

    setBusy(true);
    setError(null);
    try {
      const normalizedOptions = type === 'select' ? options.filter((o) => o.label.trim()) : [];
      if (field) {
        await fieldsRepo.update(field.id, { name: name.trim(), type, options: normalizedOptions });
      } else {
        await fieldsRepo.create({
          databaseId,
          workspaceId,
          name: name.trim(),
          type,
          options: normalizedOptions,
        });
      }
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the field.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={field ? 'Edit field' : 'Add field'}
      description={
        field
          ? 'Renaming keeps every record value. Changing the type converts existing values where possible.'
          : 'Fields define the columns of this database.'
      }
      locked={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void submit()} loading={busy}>
            {field ? 'Save field' : 'Add field'}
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
          label="Field name"
          autoFocus
          value={name}
          maxLength={80}
          placeholder="e.g. Status, Due date, Amount"
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
        />
        <div>
          <span className="label">Type</span>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {FIELD_TYPES.map((candidate) => {
              const Icon = FIELD_TYPE_ICONS[candidate];
              return (
                <button
                  key={candidate}
                  type="button"
                  onClick={() => changeType(candidate)}
                  aria-pressed={type === candidate}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 text-[11.5px] font-medium transition-colors',
                    type === candidate
                      ? 'border-accent/55 bg-accent/12 text-accent'
                      : 'border-line bg-canvas text-muted hover:border-line-strong hover:text-ink',
                  )}
                >
                  <Icon size={15} />
                  {FIELD_TYPE_LABELS[candidate]}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-[11.5px] text-faint">{TYPE_HINTS[type]}</p>
          {typeChangeWarning ? (
            <p className="mt-1.5 rounded-md border border-warn/25 bg-warn/10 px-2 py-1.5 text-[11.5px] text-warn">
              Existing values will be converted to the new type. Values that cannot be converted become empty.
            </p>
          ) : null}
        </div>

        {type === 'select' ? (
          <div className="rounded-lg border border-line bg-canvas/60 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="label mb-0">Options</span>
              <Button size="sm" variant="ghost" icon={<Plus size={13} />} onClick={addOption}>
                Add
              </Button>
            </div>
            <ul className="space-y-1.5">
              {options.map((option, index) => (
                <li key={option.id} className="flex items-center gap-1.5">
                  <GripVertical size={13} className="shrink-0 text-faint" aria-hidden />
                  <span className={cn('h-2 w-2 shrink-0 rounded-full', OPTION_COLOR_DOTS[option.color])} aria-hidden />
                  <input
                    value={option.label}
                    maxLength={60}
                    aria-label={`Option ${index + 1} label`}
                    onChange={(event) =>
                      setOptions((prev) =>
                        prev.map((o) => (o.id === option.id ? { ...o, label: event.target.value } : o)),
                      )
                    }
                    className="field field-sm flex-1"
                  />
                  <select
                    value={option.color}
                    aria-label={`Option ${index + 1} colour`}
                    onChange={(event) =>
                      setOptions((prev) =>
                        prev.map((o) =>
                          o.id === option.id ? { ...o, color: event.target.value as SelectOption['color'] } : o,
                        ),
                      )
                    }
                    className="field field-sm w-[86px] shrink-0 cursor-pointer"
                  >
                    {OPTION_COLORS.map((color) => (
                      <option key={color} value={color}>
                        {OPTION_COLOR_LABELS[color]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setOptions((prev) => prev.filter((o) => o.id !== option.id))}
                    className="icon-btn h-7 w-7 shrink-0 hover:text-danger"
                    aria-label={`Remove option ${option.label || index + 1}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {field ? (
          <p className="text-[11.5px] text-faint">
            Currently stored as <span className="text-muted">{FIELD_TYPE_LABELS[field.type]}</span>.
          </p>
        ) : null}

        <FormError message={error} />
      </form>
    </Modal>
  );
}
