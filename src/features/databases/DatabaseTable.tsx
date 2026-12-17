import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown, GripVertical, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { CellEditor } from './CellEditors';
import { FIELD_TYPE_ICONS, FIELD_TYPE_LABELS } from './fieldTypes';
import { recordLabel } from './recordView';
import type { DatabaseField, DatabaseRecord, FieldValue, ID } from '@/types/models';
import { cn } from '@/utils/cn';

export interface DatabaseTableProps {
  fields: DatabaseField[];
  records: DatabaseRecord[];
  sorts: Array<{ fieldId: ID; direction: 'asc' | 'desc' }>;
  onToggleSort: (fieldId: ID) => void;
  onEditField: (field: DatabaseField) => void;
  onDeleteField: (field: DatabaseField) => void;
  onMoveField: (fieldId: ID, direction: -1 | 1) => void;
  onAddField: () => void;
  onAddRecord: () => void;
  onDeleteRecord: (record: DatabaseRecord) => void;
  onUpdateRecord: (record: DatabaseRecord, fieldId: ID, value: FieldValue) => void;
  newRecordId: ID | null;
  onNewRecordHandled: () => void;
  emptyState: React.ReactNode;
}

export function DatabaseTable({
  fields,
  records,
  sorts,
  onToggleSort,
  onEditField,
  onDeleteField,
  onMoveField,
  onAddField,
  onAddRecord,
  onDeleteRecord,
  onUpdateRecord,
  newRecordId,
  onNewRecordHandled,
  emptyState,
}: DatabaseTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [menuFieldId, setMenuFieldId] = useState<ID | null>(null);

  useEffect(() => {
    if (!newRecordId) return;
    // Wait one frame so the new row has actually been painted before focusing.
    const frame = requestAnimationFrame(() => {
      const cell = scrollRef.current?.querySelector<HTMLElement>(
        `[data-record-id="${newRecordId}"] [data-autofocus-cell]`,
      );
      // The attribute sits on the table cell; focus the editor inside it.
      const target = cell?.querySelector<HTMLElement>('input, textarea, select, button') ?? cell;
      target?.focus();
      onNewRecordHandled();
    });
    return () => cancelAnimationFrame(frame);
  }, [newRecordId, onNewRecordHandled]);

  return (
    <div className="panel overflow-hidden">
      <div ref={scrollRef} className="max-h-[calc(100dvh-260px)] min-h-[180px] overflow-auto">
        <table className="w-full border-collapse text-left">
          <thead className="sticky top-0 z-10">
            <tr>
              <th
                scope="col"
                className="w-9 border-b border-line bg-raised px-2 py-0 text-[11px] font-medium text-faint"
                aria-label="Row number"
              >
                #
              </th>
              {fields.map((field, index) => {
                const Icon = FIELD_TYPE_ICONS[field.type];
                const sort = sorts.find((s) => s.fieldId === field.id);
                return (
                  <th
                    key={field.id}
                    scope="col"
                    style={{ minWidth: field.type === 'text' ? 190 : 130 }}
                    className="group border-b border-l border-line bg-raised px-1 py-0"
                  >
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleSort(field.id)}
                        className="flex min-w-0 flex-1 items-center gap-1.5 px-1.5 py-2 text-[11.5px] font-medium text-muted transition-colors hover:text-ink"
                        title={`Sort by ${field.name}`}
                      >
                        <Icon size={12} className="shrink-0 text-faint" />
                        <span className="truncate">{field.name}</span>
                        {sort ? (
                          sort.direction === 'asc' ? (
                            <ArrowUp size={11} className="shrink-0 text-accent" />
                          ) : (
                            <ArrowDown size={11} className="shrink-0 text-accent" />
                          )
                        ) : (
                          <ChevronsUpDown size={11} className="shrink-0 text-faint opacity-0 group-hover:opacity-100" />
                        )}
                      </button>
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setMenuFieldId(menuFieldId === field.id ? null : field.id)}
                          className="flex h-6 w-6 items-center justify-center rounded text-faint opacity-0 transition-opacity hover:bg-overlay hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
                          aria-label={`Field options for ${field.name}`}
                          aria-expanded={menuFieldId === field.id}
                        >
                          <MoreHorizontal size={14} />
                        </button>
                        {menuFieldId === field.id ? (
                          <FieldMenu
                            field={field}
                            isFirst={index === 0}
                            isLast={index === fields.length - 1}
                            onClose={() => setMenuFieldId(null)}
                            onEdit={() => {
                              setMenuFieldId(null);
                              onEditField(field);
                            }}
                            onDelete={() => {
                              setMenuFieldId(null);
                              onDeleteField(field);
                            }}
                            onMove={(direction) => {
                              setMenuFieldId(null);
                              onMoveField(field.id, direction);
                            }}
                          />
                        ) : null}
                      </div>
                    </div>
                  </th>
                );
              })}
              <th
                scope="col"
                className="sticky right-0 w-[78px] border-b border-l border-line bg-raised px-1 py-0 text-center align-middle"
              >
                <button
                  type="button"
                  onClick={onAddField}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-[11.5px] font-medium text-muted transition-colors hover:bg-overlay hover:text-ink"
                  title="Add field"
                >
                  <Plus size={12} /> Field
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {records.map((record, rowIndex) => (
              <tr
                key={record.id}
                data-record-id={record.id}
                className="group/row border-b border-line last:border-b-0 hover:bg-raised/40"
              >
                <td className="px-2 py-0 align-middle text-[11px] tabular-nums text-faint">
                  <div className="flex h-8 items-center gap-1">
                    <span className="w-3 text-right">{rowIndex + 1}</span>
                    <button
                      type="button"
                      onClick={() => onDeleteRecord(record)}
                      className="flex h-5 w-5 items-center justify-center rounded text-faint opacity-0 transition-opacity hover:bg-danger/10 hover:text-danger focus-visible:opacity-100 group-hover/row:opacity-100"
                      aria-label={`Delete record ${recordLabel(record, fields)}`}
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </td>
                {fields.map((field, fieldIndex) => (
                  <td
                    key={field.id}
                    className="border-l border-line px-1 py-0.5 align-middle"
                    data-autofocus-cell={
                      newRecordId === record.id && fieldIndex === 0 ? '' : undefined
                    }
                  >
                    <div>
                      <CellEditor
                        field={field}
                        value={record.values[field.id] ?? null}
                        autoFocus={newRecordId === record.id && fieldIndex === 0}
                        onCommit={(value) => onUpdateRecord(record, field.id, value)}
                      />
                    </div>
                  </td>
                ))}
                <td className="sticky right-0 w-[78px] border-l border-line bg-surface px-1 group-hover/row:bg-raised/40" />
              </tr>
            ))}
          </tbody>
        </table>
        {records.length === 0 ? emptyState : null}
      </div>
      <button
        type="button"
        onClick={onAddRecord}
        className="flex w-full items-center gap-2 border-t border-line px-3 py-2 text-[12.5px] font-medium text-muted transition-colors hover:bg-raised hover:text-ink"
      >
        <Plus size={14} /> New record
      </button>
    </div>
  );
}

function FieldMenu({
  field,
  isFirst,
  isLast,
  onClose,
  onEdit,
  onDelete,
  onMove,
}: {
  field: DatabaseField;
  isFirst: boolean;
  isLast: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onMove: (direction: -1 | 1) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const item =
    'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px] text-ink transition-colors hover:bg-raised disabled:opacity-40 disabled:hover:bg-transparent';

  return (
    <div
      ref={ref}
      role="menu"
      className="absolute right-0 top-full z-30 mt-1 w-[190px] animate-pop-in rounded-lg border border-line bg-overlay p-1 shadow-float"
    >
      <div className="px-2 pb-1.5 pt-1 text-[11px] text-faint">{FIELD_TYPE_LABELS[field.type]} field</div>
      <button type="button" role="menuitem" className={item} onClick={onEdit}>
        <Pencil size={13} className="text-muted" /> Edit field
      </button>
      <button type="button" role="menuitem" className={item} disabled={isFirst} onClick={() => onMove(-1)}>
        <GripVertical size={13} className="text-muted" /> Move left
      </button>
      <button type="button" role="menuitem" className={item} disabled={isLast} onClick={() => onMove(1)}>
        <GripVertical size={13} className="text-muted" /> Move right
      </button>
      <div className="my-1 h-px bg-line" />
      <button
        type="button"
        role="menuitem"
        className={cn(item, 'text-danger hover:bg-danger/10')}
        onClick={onDelete}
      >
        <Trash2 size={13} /> Delete field
      </button>
    </div>
  );
}
