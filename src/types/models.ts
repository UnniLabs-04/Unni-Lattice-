/**
 * LATTICE domain model.
 *
 * Every entity carries a stable string `id` (crypto.randomUUID) plus ISO-8601
 * `createdAt` / `updatedAt` timestamps. Child entities always reference their
 * workspace (`workspaceId`) so a workspace can be exported, deleted or
 * synchronised in isolation — which is also the seam a future sync engine
 * would hang off (see `services/sync.ts`).
 */

export type ID = string;
export type ISODateString = string;

export type ThemeMode = 'dark' | 'light';

export type Priority = 'low' | 'medium' | 'high';

export type TaskStatus = 'todo' | 'in-progress' | 'done';

export const TASK_STATUSES: readonly TaskStatus[] = ['todo', 'in-progress', 'done'];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To Do',
  'in-progress': 'In Progress',
  done: 'Done',
};

export const PRIORITIES: readonly Priority[] = ['low', 'medium', 'high'];

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

/* -------------------------------------------------------------------------- */
/* Core entities                                                              */
/* -------------------------------------------------------------------------- */

export interface Workspace {
  id: ID;
  name: string;
  /** Short description shown in the sidebar and settings. */
  description: string;
  /** Emoji used as the workspace avatar. */
  icon: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface Document {
  id: ID;
  workspaceId: ID;
  title: string;
  /** Sanitised HTML produced by the document editor. */
  content: string;
  /** Plain-text projection used by search and list previews. */
  plainText: string;
  /** Pinned documents are listed first and shown on the dashboard. */
  pinned: boolean;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface DatabaseDef {
  id: ID;
  workspaceId: ID;
  name: string;
  description: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export type FieldType = 'text' | 'number' | 'date' | 'checkbox' | 'select';

export interface SelectOption {
  id: ID;
  label: string;
  /** Tailwind-friendly token colour, e.g. "accent" | "success" | "warn" | "info" | "danger". */
  color: OptionColor;
}

export type OptionColor = 'accent' | 'info' | 'success' | 'warn' | 'danger';

export interface DatabaseField {
  id: ID;
  databaseId: ID;
  workspaceId: ID;
  name: string;
  type: FieldType;
  /** Options for `select` fields. */
  options: SelectOption[];
  /** Display order inside the table. */
  position: number;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/** A cell value. `null` means "empty". */
export type FieldValue = string | number | boolean | null;

export interface DatabaseRecord {
  id: ID;
  databaseId: ID;
  workspaceId: ID;
  /** Keyed by DatabaseField.id. */
  values: Record<ID, FieldValue>;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface Project {
  id: ID;
  workspaceId: ID;
  name: string;
  description: string;
  /** Optional target completion date (YYYY-MM-DD). */
  dueDate: string | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface Subtask {
  id: ID;
  title: string;
  done: boolean;
}

export interface Task {
  id: ID;
  projectId: ID;
  workspaceId: ID;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  /** YYYY-MM-DD or null. */
  dueDate: string | null;
  /** Manual ordering inside a Kanban column. */
  position: number;
  /** Optional checklist rendered on the card and in the task dialog. */
  subtasks: Subtask[];
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/* -------------------------------------------------------------------------- */
/* Preferences                                                                */
/* -------------------------------------------------------------------------- */

export interface UserPreferences {
  id: 'prefs';
  theme: ThemeMode;
  /** Id of the workspace opened on launch (null → most recent). */
  lastWorkspaceId: ID | null;
  /** Sidebar collapsed state on desktop. */
  sidebarCollapsed: boolean;
  /** Document editor default view. */
  editorFontSize: 'compact' | 'comfortable';
  updatedAt: ISODateString;
}

export const DEFAULT_PREFERENCES: Omit<UserPreferences, 'updatedAt'> = {
  id: 'prefs',
  theme: 'dark',
  lastWorkspaceId: null,
  sidebarCollapsed: false,
  editorFontSize: 'comfortable',
};
