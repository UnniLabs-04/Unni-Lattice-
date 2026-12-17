import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import type { DatabaseField, FieldValue, SelectOption } from '@/types/models';
import { formatDate } from '@/utils/date';
import { cn } from '@/utils/cn';
import { OPTION_COLOR_DOTS } from './fieldTypes';

interface CellProps {
  field: DatabaseField;
  value: FieldValue;
  onCommit: (value: FieldValue) => void;
  autoFocus?: boolean;
}

/** Renders a read/edit pair appropriate to the field type with local draft state. */
export function CellEditor({ field, value, onCommit, autoFocus = false }: CellProps) {
  switch (field.type) {
    case 'number':
      return <NumberCell field={field} value={value} onCommit={onCommit} autoFocus={autoFocus} />;
    case 'date':
      return <DateCell field={field} value={value} onCommit={onCommit} />;
    case 'checkbox':
      return <CheckboxCell field={field} value={value} onCommit={onCommit} />;
    case 'select':
      return <SelectCell field={field} value={value} onCommit={onCommit} />;
    case 'text':
    default:
      return <TextCell field={field} value={value} onCommit={onCommit} autoFocus={autoFocus} />;
  }
}

function useDraftValue(value: FieldValue, onCommit: (next: FieldValue) => void) {
  const [draft, setDraft] = useState(value === null || value === undefined ? '' : String(value));
  const committed = useRef(value);
  useEffect(() => {
    committed.current = value;
    setDraft(value === null || value === undefined ? '' : String(value));
  }, [value]);

  const commit = () => {
    if (draft === (committed.current === null || committed.current === undefined ? '' : String(committed.current))) {
      return;
    }
    onCommit(draft === '' ? null : draft);
  };

  return { draft, setDraft, commit };
}

function TextCell({ field, value, onCommit, autoFocus }: CellProps) {
  const { draft, setDraft, commit } = useDraftValue(value, onCommit);
  return (
    <input
      value={draft}
      autoFocus={autoFocus}
      placeholder="—"
      aria-label={field.name}
      maxLength={2000}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          commit();
          (event.currentTarget as HTMLInputElement).blur();
        }
        if (event.key === 'Escape') {
          setDraft(value === null || value === undefined ? '' : String(value));
          (event.currentTarget as HTMLInputElement).blur();
        }
      }}
      className="w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 text-[13px] text-ink placeholder:text-faint hover:border-line focus:border-accent/60 focus:bg-canvas focus:outline-none focus:ring-2 focus:ring-accent/20"
    />
  );
}

function NumberCell({ field, value, onCommit, autoFocus }: CellProps) {
  const { draft, setDraft } = useDraftValue(value, onCommit);
  const [invalid, setInvalid] = useState(false);

  const commitNumber = () => {
    if (draft.trim() === '') {
      onCommit(null);
      setInvalid(false);
      return;
    }
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onCommit(parsed);
  };

  return (
    <div className="relative">
      <input
        value={draft}
        autoFocus={autoFocus}
        inputMode="decimal"
        placeholder="—"
        aria-label={field.name}
        aria-invalid={invalid || undefined}
        onChange={(event) => {
          setDraft(event.target.value);
          setInvalid(false);
        }}
        onBlur={commitNumber}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            commitNumber();
            (event.currentTarget as HTMLInputElement).blur();
          }
          if (event.key === 'Escape') {
            setDraft(value === null || value === undefined ? '' : String(value));
            setInvalid(false);
          }
        }}
        className={cn(
          'w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 text-right font-mono text-[12.5px] tabular-nums text-ink placeholder:text-faint hover:border-line focus:border-accent/60 focus:bg-canvas focus:outline-none focus:ring-2 focus:ring-accent/20',
          invalid && 'border-danger/60 bg-danger/5',
        )}
        title={invalid ? 'Enter a valid number' : undefined}
      />
    </div>
  );
}

function DateCell({ field, value, onCommit }: CellProps) {
  const [editing, setEditing] = useState(false);
  const dateValue = typeof value === 'string' ? value.slice(0, 10) : '';

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label={`${field.name}: ${dateValue ? formatDate(dateValue) : 'empty'}. Click to edit.`}
        className="w-full rounded-md border border-transparent px-1.5 py-1 text-left text-[12.5px] transition-colors hover:border-line hover:bg-raised/60 focus:border-accent/60 focus:outline-none"
      >
        {dateValue ? <span className="text-ink">{formatDate(dateValue)}</span> : <span className="text-faint">—</span>}
      </button>
    );
  }

  return (
    <input
      type="date"
      autoFocus
      value={dateValue}
      aria-label={field.name}
      onChange={(event) => onCommit(event.target.value || null)}
      onBlur={() => setEditing(false)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === 'Escape') setEditing(false);
      }}
      className="w-full rounded-md border border-accent/60 bg-canvas px-1 py-1 text-[12.5px] text-ink focus:outline-none focus:ring-2 focus:ring-accent/20"
    />
  );
}

function CheckboxCell({ field, value, onCommit }: CellProps) {
  const checked = value === true;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={field.name}
      onClick={() => onCommit(!checked)}
      className={cn(
        'flex h-6 w-6 items-center justify-center rounded-md border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40',
        checked
          ? 'border-accent bg-accent text-white hover:bg-accent/90'
          : 'border-line-strong bg-canvas text-transparent hover:border-accent/50',
      )}
    >
      <Check size={13} strokeWidth={3} aria-hidden />
    </button>
  );
}

function SelectCell({ field, value, onCommit }: CellProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = field.options.find((option) => option.id === value) ?? null;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${field.name}: ${selected?.label ?? 'empty'}`}
        className="flex w-full items-center gap-1.5 rounded-md border border-transparent px-1.5 py-1 text-left text-[12.5px] hover:border-line hover:bg-raised/60 focus:border-accent/60 focus:outline-none"
      >
        {selected ? (
          <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
            <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', OPTION_COLOR_DOTS[selected.color])} />
            <span className="truncate text-ink">{selected.label}</span>
          </span>
        ) : (
          <span className="text-faint">—</span>
        )}
        <ChevronDown size={12} className="ml-auto shrink-0 text-faint" />
      </button>
      {open ? (
        <div
          role="listbox"
          aria-label={field.name}
          className="absolute left-0 top-full z-30 mt-1 max-h-56 w-[190px] animate-pop-in overflow-y-auto rounded-lg border border-line bg-overlay p-1 shadow-float"
        >
          {field.options.length === 0 ? (
            <p className="px-2 py-1.5 text-[12px] text-faint">No options — edit the field.</p>
          ) : (
            field.options.map((option: SelectOption) => (
              <button
                key={option.id}
                type="button"
                role="option"
                aria-selected={selected?.id === option.id}
                onClick={() => {
                  onCommit(option.id);
                  setOpen(false);
                }}
                className={cn(
                  'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px] transition-colors hover:bg-raised',
                  selected?.id === option.id ? 'text-ink' : 'text-muted',
                )}
              >
                <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', OPTION_COLOR_DOTS[option.color])} />
                <span className="flex-1 truncate">{option.label}</span>
                {selected?.id === option.id ? <Check size={12} className="text-accent" /> : null}
              </button>
            ))
          )}
          {selected ? (
            <button
              type="button"
              onClick={() => {
                onCommit(null);
                setOpen(false);
              }}
              className="mt-0.5 flex w-full items-center gap-2 rounded-md border-t border-line px-2 py-1.5 text-left text-[12px] text-faint transition-colors hover:bg-raised hover:text-ink"
            >
              <X size={12} /> Clear selection
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
