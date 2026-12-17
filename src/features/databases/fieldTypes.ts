import { Calendar, CheckSquare, Hash, ListFilter, Type } from 'lucide-react';
import type { FieldType, OptionColor } from '@/types/models';

export const FIELD_TYPES: readonly FieldType[] = ['text', 'number', 'date', 'checkbox', 'select'];

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: 'Text',
  number: 'Number',
  date: 'Date',
  checkbox: 'Checkbox',
  select: 'Select',
};

export const FIELD_TYPE_ICONS = {
  text: Type,
  number: Hash,
  date: Calendar,
  checkbox: CheckSquare,
  select: ListFilter,
} as const;

export const OPTION_COLORS: readonly OptionColor[] = ['accent', 'info', 'success', 'warn', 'danger'];

export const OPTION_COLOR_LABELS: Record<OptionColor, string> = {
  accent: 'Violet',
  info: 'Blue',
  success: 'Green',
  warn: 'Amber',
  danger: 'Red',
};

export const OPTION_COLOR_DOTS: Record<OptionColor, string> = {
  accent: 'bg-accent',
  info: 'bg-info',
  success: 'bg-success',
  warn: 'bg-warn',
  danger: 'bg-danger',
};
