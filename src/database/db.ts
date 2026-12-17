import Dexie, { type Table } from 'dexie';
import type {
  DatabaseDef,
  DatabaseField,
  DatabaseRecord,
  Document,
  Project,
  Task,
  UserPreferences,
  Workspace,
} from '@/types/models';

/**
 * Single IndexedDB database for LATTICE. Dexie gives us typed tables and
 * transactions; nothing in the UI talks to Dexie directly — everything goes
 * through the repositories in `database/repositories.ts`.
 */
export class LatticeDB extends Dexie {
  workspaces!: Table<Workspace, string>;
  documents!: Table<Document, string>;
  databases!: Table<DatabaseDef, string>;
  fields!: Table<DatabaseField, string>;
  records!: Table<DatabaseRecord, string>;
  projects!: Table<Project, string>;
  tasks!: Table<Task, string>;
  preferences!: Table<UserPreferences, string>;

  constructor() {
    super('lattice');
    this.version(1).stores({
      workspaces: 'id, name, updatedAt',
      documents: 'id, workspaceId, updatedAt',
      databases: 'id, workspaceId, updatedAt',
      fields: 'id, databaseId, workspaceId, position',
      records: 'id, databaseId, workspaceId, updatedAt',
      projects: 'id, workspaceId, updatedAt',
      tasks: 'id, projectId, workspaceId, status, position',
      preferences: 'id',
    });

    // v2 — document pinning and task checklists. Existing rows are backfilled
    // so a database created by an earlier build keeps working untouched.
    this.version(2)
      .stores({
        documents: 'id, workspaceId, updatedAt, pinned',
        tasks: 'id, projectId, workspaceId, status, position',
      })
      .upgrade((tx) =>
        Promise.all([
          tx
            .table('documents')
            .toCollection()
            .modify((doc: { pinned?: boolean }) => {
              if (typeof doc.pinned !== 'boolean') doc.pinned = false;
            }),
          tx
            .table('tasks')
            .toCollection()
            .modify((task: { subtasks?: unknown }) => {
              if (!Array.isArray(task.subtasks)) task.subtasks = [];
            }),
        ]).then(() => undefined),
      );
  }
}

export const db = new LatticeDB();

export class StorageError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = 'StorageError';
  }
}

/** Wrap a storage operation so callers always get a friendly error message. */
export async function withStorage<T>(label: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    if (error instanceof Error && error.name === 'QuotaExceededError') {
      throw new StorageError('Local storage is full. Export your data and remove unused workspaces.', error);
    }
    throw new StorageError(`${label} failed: ${detail}`, error);
  }
}

/** Verifies IndexedDB is usable (private modes / hardened browsers may block it). */
export async function isStorageAvailable(): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return false;
  try {
    await db.table('preferences').count();
    return true;
  } catch {
    return false;
  }
}
