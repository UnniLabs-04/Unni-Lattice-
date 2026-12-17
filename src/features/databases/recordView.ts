import type { DatabaseField, DatabaseRecord, FieldValue } from '@/types/models';

export type FilterOperator =
  | 'contains'
  | 'notContains'
  | 'isEmpty'
  | 'isNotEmpty'
  | 'equals'
  | 'greaterThan'
  | 'lessThan'
  | 'isChecked'
  | 'isUnchecked';

export interface FilterRule {
  id: string;
  fieldId: string;
  operator: FilterOperator;
  value: string;
}

export interface SortRule {
  fieldId: string;
  direction: 'asc' | 'desc';
}

export const OPERATORS_BY_TYPE: Record<DatabaseField['type'], FilterOperator[]> = {
  text: ['contains', 'notContains', 'equals', 'isEmpty', 'isNotEmpty'],
  number: ['equals', 'greaterThan', 'lessThan', 'isEmpty', 'isNotEmpty'],
  date: ['equals', 'greaterThan', 'lessThan', 'isEmpty', 'isNotEmpty'],
  checkbox: ['isChecked', 'isUnchecked'],
  select: ['equals', 'notContains', 'isEmpty', 'isNotEmpty'],
};

export const OPERATOR_LABELS: Record<FilterOperator, string> = {
  contains: 'contains',
  notContains: 'does not contain',
  isEmpty: 'is empty',
  isNotEmpty: 'is not empty',
  equals: 'is',
  greaterThan: 'is after / greater than',
  lessThan: 'is before / less than',
  isChecked: 'is checked',
  isUnchecked: 'is unchecked',
};

export function valueToString(value: FieldValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'true' : '';
  return String(value);
}

function compareValues(a: FieldValue, b: FieldValue, type: DatabaseField['type']): number {
  const emptyA = a === null || a === undefined || a === '';
  const emptyB = b === null || b === undefined || b === '';
  if (emptyA && emptyB) return 0;
  if (emptyA) return 1;
  if (emptyB) return -1;
  if (type === 'number') {
    return Number(a) - Number(b);
  }
  if (type === 'checkbox') {
    return Number(a === true) - Number(b === true);
  }
  return valueToString(a).localeCompare(valueToString(b), undefined, { numeric: true, sensitivity: 'base' });
}

export function applyFilters(
  records: DatabaseRecord[],
  fields: DatabaseField[],
  filters: FilterRule[],
): DatabaseRecord[] {
  const byId = new Map(fields.map((field) => [field.id, field]));
  if (filters.length === 0) return records;

  return records.filter((record) =>
    filters.every((rule) => {
      const field = byId.get(rule.fieldId);
      if (!field) return true;
      const raw = record.values[rule.fieldId] ?? null;
      const needle = rule.value.trim().toLowerCase();
      switch (rule.operator) {
        case 'isEmpty':
          return raw === null || raw === '' || raw === undefined || (field.type === 'checkbox' && raw === false);
        case 'isNotEmpty':
          return !(raw === null || raw === '' || raw === undefined || (field.type === 'checkbox' && raw === false));
        case 'isChecked':
          return raw === true;
        case 'isUnchecked':
          return raw !== true;
        case 'contains':
          if (field.type === 'select') {
            return field.options.find((option) => option.id === raw)?.label.toLowerCase().includes(needle) ?? false;
          }
          return valueToString(raw).toLowerCase().includes(needle);
        case 'notContains':
          if (field.type === 'select') {
            return !(field.options.find((option) => option.id === raw)?.label.toLowerCase().includes(needle) ?? false);
          }
          return !valueToString(raw).toLowerCase().includes(needle);
        case 'equals': {
          if (field.type === 'select') return raw === rule.value;
          if (field.type === 'number') return Number(raw) === Number(rule.value);
          if (field.type === 'date') return valueToString(raw).slice(0, 10) === rule.value;
          return valueToString(raw).toLowerCase() === needle;
        }
        case 'greaterThan':
          return compareValues(raw, field.type === 'number' ? Number(rule.value) : rule.value, field.type) > 0;
        case 'lessThan':
          return compareValues(raw, field.type === 'number' ? Number(rule.value) : rule.value, field.type) < 0;
        default:
          return true;
      }
    }),
  );
}

export function applySorts(
  records: DatabaseRecord[],
  fields: DatabaseField[],
  sorts: SortRule[],
): DatabaseRecord[] {
  const byId = new Map(fields.map((field) => [field.id, field]));
  if (sorts.length === 0) return records;
  const copy = [...records];
  copy.sort((a, b) => {
    for (const sort of sorts) {
      const field = byId.get(sort.fieldId);
      if (!field) continue;
      const result = compareValues(a.values[sort.fieldId] ?? null, b.values[sort.fieldId] ?? null, field.type);
      if (result !== 0) return sort.direction === 'asc' ? result : -result;
    }
    return 0;
  });
  return copy;
}

/** Human readable primary label for a record (first field that has content). */
export function recordLabel(record: DatabaseRecord, fields: DatabaseField[]): string {
  for (const field of fields) {
    const value = record.values[field.id];
    if (value === undefined || value === null || value === '' || value === false) continue;
    if (field.type === 'select') {
      return field.options.find((option) => option.id === value)?.label ?? 'Untitled record';
    }
    if (field.type === 'checkbox') continue;
    return String(value);
  }
  return 'Untitled record';
}
