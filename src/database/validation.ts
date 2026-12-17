/**
 * Runtime validation for untrusted input (imports, form payloads).
 * Written by hand rather than with a schema library to keep the bundle small.
 */
import type {
  DatabaseDef,
  DatabaseField,
  DatabaseRecord,
  Document,
  FieldType,
  FieldValue,
  ID,
  OptionColor,
  Priority,
  Project,
  Task,
  TaskStatus,
  Workspace,
} from '@/types/models';
import { PRIORITIES, TASK_STATUSES } from '@/types/models';
import { EXPORT_FORMAT, EXPORT_VERSION, type WorkspaceBundle } from '@/types/transfer';
import { sanitizeHtml } from '@/utils/text';

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: string[] };

export function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidIso(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function readString(obj: Record<string, unknown>, key: string, fallback = ''): string {
  const value = obj[key];
  return typeof value === 'string' ? value : fallback;
}

function readId(obj: Record<string, unknown>, key: string): string | null {
  const value = obj[key];
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

const OPTION_COLORS: readonly OptionColor[] = ['accent', 'info', 'success', 'warn', 'danger'];
const FIELD_TYPES: readonly FieldType[] = ['text', 'number', 'date', 'checkbox', 'select'];

/** Validates a full exported bundle before a single row is written. */
export function validateBundle(input: unknown): ValidationResult<WorkspaceBundle> {
  const errors: string[] = [];
  if (!isRecordObject(input)) {
    return { ok: false, errors: ['The file does not contain a JSON object.'] };
  }
  if (input.format !== EXPORT_FORMAT) {
    return { ok: false, errors: [`Not a LATTICE export (expected format "${EXPORT_FORMAT}").`] };
  }
  if (typeof input.version !== 'number' || input.version > EXPORT_VERSION) {
    return {
      ok: false,
      errors: [`Unsupported export version. This build supports version ${EXPORT_VERSION}.`],
    };
  }

  const rawWorkspace = input.workspace;
  if (!isRecordObject(rawWorkspace)) {
    return { ok: false, errors: ['Missing "workspace" object.'] };
  }
  const workspaceId = readId(rawWorkspace, 'id');
  if (!workspaceId) errors.push('Workspace is missing a valid id.');
  const name = readString(rawWorkspace, 'name').trim();
  if (!name) errors.push('Workspace is missing a name.');

  const workspace: Workspace = {
    id: workspaceId ?? '',
    name: name.slice(0, 120),
    description: readString(rawWorkspace, 'description').slice(0, 600),
    icon: readString(rawWorkspace, 'icon', '◈').slice(0, 4) || '◈',
    createdAt: isValidIso(rawWorkspace.createdAt) ? (rawWorkspace.createdAt as string) : new Date().toISOString(),
    updatedAt: isValidIso(rawWorkspace.updatedAt) ? (rawWorkspace.updatedAt as string) : new Date().toISOString(),
  };

  const collection = (key: string, label: string): Record<string, unknown>[] => {
    const value = input[key];
    if (value === undefined) return [];
    if (!Array.isArray(value)) {
      errors.push(`"${key}" must be an array of ${label}s.`);
      return [];
    }
    return value.filter(isRecordObject);
  };

  const documents: Document[] = [];
  for (const raw of collection('documents', 'document')) {
    const id = readId(raw, 'id');
    if (!id) {
      errors.push('A document is missing its id.');
      continue;
    }
    const content = sanitizeHtml(readString(raw, 'content'));
    documents.push({
      id,
      workspaceId: workspaceId ?? '',
      title: readString(raw, 'title', 'Untitled document').slice(0, 200) || 'Untitled document',
      content,
      plainText: readString(raw, 'plainText').slice(0, 5000),
      pinned: raw.pinned === true,
      createdAt: isValidIso(raw.createdAt) ? (raw.createdAt as string) : new Date().toISOString(),
      updatedAt: isValidIso(raw.updatedAt) ? (raw.updatedAt as string) : new Date().toISOString(),
    });
  }

  const databases: DatabaseDef[] = [];
  for (const raw of collection('databases', 'database')) {
    const id = readId(raw, 'id');
    if (!id) {
      errors.push('A database is missing its id.');
      continue;
    }
    databases.push({
      id,
      workspaceId: workspaceId ?? '',
      name: readString(raw, 'name', 'Database').slice(0, 120) || 'Database',
      description: readString(raw, 'description').slice(0, 600),
      createdAt: isValidIso(raw.createdAt) ? (raw.createdAt as string) : new Date().toISOString(),
      updatedAt: isValidIso(raw.updatedAt) ? (raw.updatedAt as string) : new Date().toISOString(),
    });
  }
  const databaseIds = new Set(databases.map((d) => d.id));

  const fields: DatabaseField[] = [];
  for (const raw of collection('fields', 'field')) {
    const id = readId(raw, 'id');
    const databaseId = readId(raw, 'databaseId');
    if (!id || !databaseId) {
      errors.push('A field is missing its id or databaseId.');
      continue;
    }
    if (!databaseIds.has(databaseId)) {
      errors.push(`Field "${readString(raw, 'name', id)}" points to a database that is not in the file.`);
      continue;
    }
    const type = FIELD_TYPES.includes(raw.type as FieldType) ? (raw.type as FieldType) : 'text';
    const rawOptions = Array.isArray(raw.options) ? raw.options.filter(isRecordObject) : [];
    fields.push({
      id,
      databaseId,
      workspaceId: workspaceId ?? '',
      name: readString(raw, 'name', 'Field').slice(0, 80) || 'Field',
      type,
      options: rawOptions.map((opt) => ({
        id: readId(opt, 'id') ?? `opt-${Math.random().toString(36).slice(2, 8)}`,
        label: readString(opt, 'label', 'Option').slice(0, 60) || 'Option',
        color: OPTION_COLORS.includes(opt.color as OptionColor) ? (opt.color as OptionColor) : 'accent',
      })),
      position: typeof raw.position === 'number' && Number.isFinite(raw.position) ? raw.position : fields.length,
      createdAt: isValidIso(raw.createdAt) ? (raw.createdAt as string) : new Date().toISOString(),
      updatedAt: isValidIso(raw.updatedAt) ? (raw.updatedAt as string) : new Date().toISOString(),
    });
  }
  const fieldIds = new Set(fields.map((f) => f.id));

  const records: DatabaseRecord[] = [];
  for (const raw of collection('records', 'record')) {
    const id = readId(raw, 'id');
    const databaseId = readId(raw, 'databaseId');
    if (!id || !databaseId || !databaseIds.has(databaseId)) {
      errors.push('A record is missing its id or belongs to an unknown database.');
      continue;
    }
    const values: Record<ID, FieldValue> = {};
    if (isRecordObject(raw.values)) {
      for (const [key, value] of Object.entries(raw.values)) {
        if (!fieldIds.has(key)) continue;
        if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
          values[key] = value;
        }
      }
    }
    records.push({
      id,
      databaseId,
      workspaceId: workspaceId ?? '',
      values,
      createdAt: isValidIso(raw.createdAt) ? (raw.createdAt as string) : new Date().toISOString(),
      updatedAt: isValidIso(raw.updatedAt) ? (raw.updatedAt as string) : new Date().toISOString(),
    });
  }

  const projects: Project[] = [];
  for (const raw of collection('projects', 'project')) {
    const id = readId(raw, 'id');
    if (!id) {
      errors.push('A project is missing its id.');
      continue;
    }
    projects.push({
      id,
      workspaceId: workspaceId ?? '',
      name: readString(raw, 'name', 'Project').slice(0, 120) || 'Project',
      description: readString(raw, 'description').slice(0, 1000),
      dueDate: readString(raw, 'dueDate') || null,
      createdAt: isValidIso(raw.createdAt) ? (raw.createdAt as string) : new Date().toISOString(),
      updatedAt: isValidIso(raw.updatedAt) ? (raw.updatedAt as string) : new Date().toISOString(),
    });
  }
  const projectIds = new Set(projects.map((p) => p.id));

  const tasks: Task[] = [];
  for (const raw of collection('tasks', 'task')) {
    const id = readId(raw, 'id');
    const projectId = readId(raw, 'projectId');
    if (!id || !projectId || !projectIds.has(projectId)) {
      errors.push('A task is missing its id or belongs to an unknown project.');
      continue;
    }
    tasks.push({
      id,
      projectId,
      workspaceId: workspaceId ?? '',
      title: readString(raw, 'title', 'Untitled task').slice(0, 200) || 'Untitled task',
      description: readString(raw, 'description').slice(0, 4000),
      status: TASK_STATUSES.includes(raw.status as TaskStatus) ? (raw.status as TaskStatus) : 'todo',
      priority: PRIORITIES.includes(raw.priority as Priority) ? (raw.priority as Priority) : 'medium',
      dueDate: readString(raw, 'dueDate') || null,
      position: typeof raw.position === 'number' && Number.isFinite(raw.position) ? raw.position : 0,
      subtasks: Array.isArray(raw.subtasks)
        ? raw.subtasks
            .filter(isRecordObject)
            .map((item) => ({
              id: readId(item, 'id') ?? `sub-${Math.random().toString(36).slice(2, 10)}`,
              title: readString(item, 'title', 'Step').slice(0, 200) || 'Step',
              done: item.done === true,
            }))
        : [],
      createdAt: isValidIso(raw.createdAt) ? (raw.createdAt as string) : new Date().toISOString(),
      updatedAt: isValidIso(raw.updatedAt) ? (raw.updatedAt as string) : new Date().toISOString(),
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors: errors.slice(0, 8) };
  }

  return {
    ok: true,
    value: {
      format: EXPORT_FORMAT,
      version: Math.max(1, Math.round(input.version as number)),
      exportedAt: readString(input, 'exportedAt', new Date().toISOString()),
      workspace,
      documents,
      databases,
      fields,
      records,
      projects,
      tasks,
    },
  };
}

/** Form-level validation helpers reused by dialogs. */
export function validateWorkspaceName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Workspace name is required.';
  if (trimmed.length > 80) return 'Keep the name under 80 characters.';
  return null;
}

export function validateTitle(title: string, label = 'Name'): string | null {
  const trimmed = title.trim();
  if (!trimmed) return `${label} is required.`;
  if (trimmed.length > 200) return `${label} is too long (200 characters max).`;
  return null;
}
