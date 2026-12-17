import { db, withStorage } from './db';
import type {
  DatabaseDef,
  DatabaseField,
  DatabaseRecord,
  Document,
  ID,
  Project,
  Task,
  TaskStatus,
  UserPreferences,
  Workspace,
} from '@/types/models';
import { DEFAULT_PREFERENCES } from '@/types/models';
import { createId, nowIso } from '@/utils/id';
import { htmlToPlainText, sanitizeHtml } from '@/utils/text';

/* -------------------------------------------------------------------------- */
/* Workspaces                                                                 */
/* -------------------------------------------------------------------------- */

export const workspacesRepo = {
  async list(): Promise<Workspace[]> {
    return withStorage('Loading workspaces', () =>
      db.workspaces.orderBy('updatedAt').reverse().toArray(),
    );
  },

  async get(id: ID): Promise<Workspace | undefined> {
    return withStorage('Loading workspace', () => db.workspaces.get(id));
  },

  async create(input: { name: string; description?: string; icon?: string }): Promise<Workspace> {
    const ts = nowIso();
    const workspace: Workspace = {
      id: createId(),
      name: input.name.trim(),
      description: input.description?.trim() ?? '',
      icon: input.icon ?? '◈',
      createdAt: ts,
      updatedAt: ts,
    };
    return withStorage('Creating workspace', async () => {
      await db.workspaces.add(workspace);
      return workspace;
    });
  },

  async update(id: ID, patch: Partial<Pick<Workspace, 'name' | 'description' | 'icon'>>): Promise<Workspace> {
    return withStorage('Updating workspace', async () => {
      const updatedAt = nowIso();
      await db.workspaces.update(id, { ...patch, updatedAt });
      const fresh = await db.workspaces.get(id);
      if (!fresh) throw new Error('Workspace no longer exists');
      return fresh;
    });
  },

  async touch(id: ID): Promise<void> {
    await withStorage('Updating workspace', () => db.workspaces.update(id, { updatedAt: nowIso() }));
  },

  /** Deletes a workspace and every child entity inside one transaction. */
  async remove(id: ID): Promise<void> {
    await withStorage('Deleting workspace', () =>
      db.transaction(
        'rw',
        [db.workspaces, db.documents, db.databases, db.fields, db.records, db.projects, db.tasks],
        async () => {
          await db.documents.where('workspaceId').equals(id).delete();
          await db.fields.where('workspaceId').equals(id).delete();
          await db.records.where('workspaceId').equals(id).delete();
          await db.databases.where('workspaceId').equals(id).delete();
          // Tasks are normally reachable by workspaceId, but deleting by their
          // owning projects too guarantees no orphan survives the cascade.
          const projectIds = (await db.projects.where('workspaceId').equals(id).toArray()).map((p) => p.id);
          await db.tasks.where('workspaceId').equals(id).delete();
          if (projectIds.length > 0) {
            await db.tasks.where('projectId').anyOf(projectIds).delete();
          }
          await db.projects.where('workspaceId').equals(id).delete();
          await db.workspaces.delete(id);
        },
      ),
    );
  },

  async countAll(): Promise<number> {
    return withStorage('Counting workspaces', () => db.workspaces.count());
  },
};

/* -------------------------------------------------------------------------- */
/* Documents                                                                  */
/* -------------------------------------------------------------------------- */

export const documentsRepo = {
  async listByWorkspace(workspaceId: ID): Promise<Document[]> {
    return withStorage('Loading documents', async () => {
      const docs = await db.documents.where('workspaceId').equals(workspaceId).toArray();
      // Pinned documents float to the top, then most-recently-edited first.
      return docs.sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
    });
  },

  async get(id: ID): Promise<Document | undefined> {
    return withStorage('Loading document', () => db.documents.get(id));
  },

  async countByWorkspace(workspaceId: ID): Promise<number> {
    return withStorage('Counting documents', () =>
      db.documents.where('workspaceId').equals(workspaceId).count(),
    );
  },

  async create(input: {
    workspaceId: ID;
    title?: string;
    content?: string;
    pinned?: boolean;
  }): Promise<Document> {
    const ts = nowIso();
    const content = sanitizeHtml(input.content ?? '');
    const doc: Document = {
      id: createId(),
      workspaceId: input.workspaceId,
      title: input.title?.trim() || 'Untitled document',
      content,
      plainText: htmlToPlainText(content),
      pinned: input.pinned ?? false,
      createdAt: ts,
      updatedAt: ts,
    };
    await withStorage('Creating document', async () => {
      await db.documents.add(doc);
      await db.workspaces.update(input.workspaceId, { updatedAt: ts });
    });
    return doc;
  },

  async update(
    id: ID,
    patch: Partial<Pick<Document, 'title' | 'content' | 'pinned'>>,
  ): Promise<Document> {
    return withStorage('Saving document', async () => {
      const existing = await db.documents.get(id);
      if (!existing) throw new Error('Document no longer exists');
      const ts = nowIso();
      const next: Partial<Document> = { updatedAt: ts };
      if (patch.title !== undefined) next.title = patch.title.trim().slice(0, 200) || 'Untitled document';
      if (patch.pinned !== undefined) next.pinned = patch.pinned;
      if (patch.content !== undefined) {
        const clean = sanitizeHtml(patch.content);
        next.content = clean;
        next.plainText = htmlToPlainText(clean);
      }
      await db.documents.update(id, next);
      await db.workspaces.update(existing.workspaceId, { updatedAt: ts });
      const fresh = await db.documents.get(id);
      if (!fresh) throw new Error('Document no longer exists');
      return fresh;
    });
  },

  /** Toggles the pinned flag without marking the document as edited. */
  async setPinned(id: ID, pinned: boolean): Promise<void> {
    await withStorage('Updating document', () => db.documents.update(id, { pinned }));
  },

  async remove(id: ID): Promise<void> {
    await withStorage('Deleting document', () => db.documents.delete(id));
  },

  async exportAll(workspaceId: ID): Promise<Document[]> {
    return withStorage('Reading documents', () =>
      db.documents.where('workspaceId').equals(workspaceId).toArray(),
    );
  },
};

/* -------------------------------------------------------------------------- */
/* Databases, fields and records                                              */
/* -------------------------------------------------------------------------- */

export const databasesRepo = {
  async listByWorkspace(workspaceId: ID): Promise<DatabaseDef[]> {
    return withStorage('Loading databases', async () => {
      const list = await db.databases.where('workspaceId').equals(workspaceId).toArray();
      return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
  },

  async get(id: ID): Promise<DatabaseDef | undefined> {
    return withStorage('Loading database', () => db.databases.get(id));
  },

  async create(input: {
    workspaceId: ID;
    name: string;
    description?: string;
    fields?: Array<Pick<DatabaseField, 'name' | 'type' | 'options'>>;
  }): Promise<DatabaseDef> {
    const ts = nowIso();
    const def: DatabaseDef = {
      id: createId(),
      workspaceId: input.workspaceId,
      name: input.name.trim(),
      description: input.description?.trim() ?? '',
      createdAt: ts,
      updatedAt: ts,
    };
    const fieldInputs: Array<Pick<DatabaseField, 'name' | 'type' | 'options'>> =
      input.fields ?? [{ name: 'Name', type: 'text', options: [] }];
    await withStorage('Creating database', () =>
      db.transaction('rw', [db.databases, db.fields, db.workspaces], async () => {
        await db.databases.add(def);
        for (const [index, field] of fieldInputs.entries()) {
          await db.fields.add({
            id: createId(),
            databaseId: def.id,
            workspaceId: def.workspaceId,
            name: field.name.trim(),
            type: field.type,
            options: field.options ?? [],
            position: index,
            createdAt: ts,
            updatedAt: ts,
          });
        }
        await db.workspaces.update(def.workspaceId, { updatedAt: ts });
      }),
    );
    return def;
  },

  async update(id: ID, patch: Partial<Pick<DatabaseDef, 'name' | 'description'>>): Promise<void> {
    await withStorage('Updating database', async () => {
      const ts = nowIso();
      await db.databases.update(id, {
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
        ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
        updatedAt: ts,
      });
    });
  },

  async touch(id: ID): Promise<void> {
    await db.databases.update(id, { updatedAt: nowIso() });
  },

  async remove(id: ID): Promise<void> {
    await withStorage('Deleting database', () =>
      db.transaction('rw', [db.databases, db.fields, db.records], async () => {
        await db.fields.where('databaseId').equals(id).delete();
        await db.records.where('databaseId').equals(id).delete();
        await db.databases.delete(id);
      }),
    );
  },

  async listFields(databaseId: ID): Promise<DatabaseField[]> {
    return withStorage('Loading fields', async () => {
      const fields = await db.fields.where('databaseId').equals(databaseId).toArray();
      return fields.sort((a, b) => a.position - b.position);
    });
  },
};

export const fieldsRepo = {
  async create(input: Omit<DatabaseField, 'id' | 'createdAt' | 'updatedAt' | 'position'> & { position?: number }): Promise<DatabaseField> {
    const ts = nowIso();
    return withStorage('Adding field', async () => {
      const siblings = await db.fields.where('databaseId').equals(input.databaseId).toArray();
      const field: DatabaseField = {
        id: createId(),
        databaseId: input.databaseId,
        workspaceId: input.workspaceId,
        name: input.name.trim(),
        type: input.type,
        options: input.options,
        position: input.position ?? siblings.length,
        createdAt: ts,
        updatedAt: ts,
      };
      await db.fields.add(field);
      return field;
    });
  },

  async update(id: ID, patch: Partial<Pick<DatabaseField, 'name' | 'type' | 'options' | 'position'>>): Promise<void> {
    await withStorage('Updating field', async () => {
      const field = await db.fields.get(id);
      if (!field) throw new Error('Field no longer exists');
      const typeChanged = patch.type !== undefined && patch.type !== field.type;
      await db.fields.update(id, {
        ...(patch.name !== undefined ? { name: patch.name.trim().slice(0, 80) || 'Field' } : {}),
        ...(patch.type !== undefined ? { type: patch.type } : {}),
        ...(patch.options !== undefined ? { options: patch.options } : {}),
        updatedAt: nowIso(),
      });
      if (typeChanged) {
        // Type coercion across every record so stale values don't leak through.
        const records = await db.records.where('databaseId').equals(field.databaseId).toArray();
        for (const record of records) {
          const current = record.values[id];
          const next = coerceValue(patch.type ?? field.type, current);
          const values = { ...record.values, [id]: next };
          await db.records.update(record.id, { values, updatedAt: nowIso() });
        }
      }
    });
  },

  /** Deletes a field and strips its values from all records atomically. */
  async remove(id: ID): Promise<void> {
    await withStorage('Deleting field', async () => {
      const field = await db.fields.get(id);
      if (!field) return;
      await db.transaction('rw', [db.fields, db.records], async () => {
        const records = await db.records.where('databaseId').equals(field.databaseId).toArray();
        for (const record of records) {
          if (!(id in record.values)) continue;
          const values = { ...record.values };
          delete values[id];
          await db.records.update(record.id, { values, updatedAt: nowIso() });
        }
        await db.fields.delete(id);
      });
    });
  },

  async reorder(databaseId: ID, orderedIds: ID[]): Promise<void> {
    await withStorage('Reordering fields', () =>
      db.transaction('rw', db.fields, async () => {
        for (const [position, fieldId] of orderedIds.entries()) {
          await db.fields.update(fieldId, { position, updatedAt: nowIso() });
        }
        await db.databases.update(databaseId, { updatedAt: nowIso() });
      }),
    );
  },
};

/** Best-effort conversion when a field changes type. */
export function coerceValue(type: DatabaseField['type'], value: unknown): DatabaseRecord['values'][string] {
  if (value === null || value === undefined || value === '') {
    return type === 'checkbox' ? false : null;
  }
  switch (type) {
    case 'text':
      return typeof value === 'string' ? value : String(value);
    case 'number': {
      const n = typeof value === 'number' ? value : Number(value);
      return Number.isFinite(n) ? n : null;
    }
    case 'date': {
      if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
      const parsed = new Date(String(value));
      return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
    }
    case 'checkbox':
      return value === true || value === 'true' || value === 1 || value === '1';
    case 'select':
      return typeof value === 'string' ? value : null;
    default:
      return null;
  }
}

export const recordsRepo = {
  async listByDatabase(databaseId: ID): Promise<DatabaseRecord[]> {
    return withStorage('Loading records', async () => {
      const list = await db.records.where('databaseId').equals(databaseId).toArray();
      return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    });
  },

  async create(input: { databaseId: ID; workspaceId: ID; values?: DatabaseRecord['values'] }): Promise<DatabaseRecord> {
    const ts = nowIso();
    const record: DatabaseRecord = {
      id: createId(),
      databaseId: input.databaseId,
      workspaceId: input.workspaceId,
      values: input.values ?? {},
      createdAt: ts,
      updatedAt: ts,
    };
    await withStorage('Adding record', async () => {
      await db.records.add(record);
      await db.databases.update(input.databaseId, { updatedAt: ts });
    });
    return record;
  },

  async update(id: ID, values: DatabaseRecord['values']): Promise<void> {
    await withStorage('Saving record', () => db.records.update(id, { values, updatedAt: nowIso() }));
  },

  async remove(id: ID): Promise<void> {
    await withStorage('Deleting record', () => db.records.delete(id));
  },

  async countByDatabase(databaseId: ID): Promise<number> {
    return withStorage('Counting records', () => db.records.where('databaseId').equals(databaseId).count());
  },

  async listByWorkspace(workspaceId: ID): Promise<DatabaseRecord[]> {
    return withStorage('Loading records', () => db.records.where('workspaceId').equals(workspaceId).toArray());
  },
};

/* -------------------------------------------------------------------------- */
/* Projects and tasks                                                        */
/* -------------------------------------------------------------------------- */

export const projectsRepo = {
  async listByWorkspace(workspaceId: ID): Promise<Project[]> {
    return withStorage('Loading projects', async () => {
      const list = await db.projects.where('workspaceId').equals(workspaceId).toArray();
      return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
  },

  async get(id: ID): Promise<Project | undefined> {
    return withStorage('Loading project', () => db.projects.get(id));
  },

  async create(input: {
    workspaceId: ID;
    name: string;
    description?: string;
    dueDate?: string | null;
  }): Promise<Project> {
    const ts = nowIso();
    const project: Project = {
      id: createId(),
      workspaceId: input.workspaceId,
      name: input.name.trim(),
      description: input.description?.trim() ?? '',
      dueDate: input.dueDate ?? null,
      createdAt: ts,
      updatedAt: ts,
    };
    await withStorage('Creating project', async () => {
      await db.projects.add(project);
      await db.workspaces.update(input.workspaceId, { updatedAt: ts });
    });
    return project;
  },

  async update(
    id: ID,
    patch: Partial<Pick<Project, 'name' | 'description' | 'dueDate'>>,
  ): Promise<void> {
    await withStorage('Updating project', () =>
      db.projects.update(id, { ...patch, updatedAt: nowIso() }),
    );
  },

  async touch(id: ID): Promise<void> {
    await db.projects.update(id, { updatedAt: nowIso() });
  },

  async remove(id: ID): Promise<void> {
    await withStorage('Deleting project', () =>
      db.transaction('rw', [db.projects, db.tasks], async () => {
        await db.tasks.where('projectId').equals(id).delete();
        await db.projects.delete(id);
      }),
    );
  },
};

export const tasksRepo = {
  async listByProject(projectId: ID): Promise<Task[]> {
    return withStorage('Loading tasks', async () => {
      const list = await db.tasks.where('projectId').equals(projectId).toArray();
      return list.sort((a, b) => a.position - b.position);
    });
  },

  async listByWorkspace(workspaceId: ID): Promise<Task[]> {
    return withStorage('Loading tasks', () => db.tasks.where('workspaceId').equals(workspaceId).toArray());
  },

  async create(input: {
    projectId: ID;
    workspaceId: ID;
    title: string;
    description?: string;
    status?: TaskStatus;
    priority?: Task['priority'];
    dueDate?: string | null;
    position?: number;
    subtasks?: Task['subtasks'];
  }): Promise<Task> {
    const ts = nowIso();
    return withStorage('Adding task', async () => {
      const siblings = await db.tasks.where('projectId').equals(input.projectId).toArray();
      const column = input.status ?? 'todo';
      const maxPosition = siblings.reduce(
        (max, task) => (task.status === column ? Math.max(max, task.position) : max),
        -1,
      );
      const task: Task = {
        id: createId(),
        projectId: input.projectId,
        workspaceId: input.workspaceId,
        title: input.title.trim().slice(0, 200),
        description: input.description?.trim() ?? '',
        status: column,
        priority: input.priority ?? 'medium',
        dueDate: input.dueDate ?? null,
        position: input.position ?? maxPosition + 1,
        subtasks: input.subtasks ?? [],
        createdAt: ts,
        updatedAt: ts,
      };
      await db.tasks.add(task);
      await db.projects.update(input.projectId, { updatedAt: ts });
      return task;
    });
  },

  async update(id: ID, patch: Partial<Omit<Task, 'id' | 'projectId' | 'workspaceId' | 'createdAt'>>): Promise<void> {
    await withStorage('Updating task', async () => {
      const next: Partial<Task> = { ...patch, updatedAt: nowIso() };
      if (patch.title !== undefined) next.title = patch.title.trim().slice(0, 200);
      await db.tasks.update(id, next);
    });
  },

  /** Persists a whole column ordering after a drag/keyboard move. */
  async reorder(projectId: ID, movedTaskId: ID, status: TaskStatus, orderedIds: ID[]): Promise<void> {
    await withStorage('Moving task', () =>
      db.transaction('rw', [db.tasks, db.projects], async () => {
        const ts = nowIso();
        for (const [position, taskId] of orderedIds.entries()) {
          if (taskId === movedTaskId) {
            await db.tasks.update(taskId, { status, position, updatedAt: ts });
          } else {
            await db.tasks.update(taskId, { position });
          }
        }
        await db.projects.update(projectId, { updatedAt: ts });
      }),
    );
  },

  async remove(id: ID): Promise<void> {
    await withStorage('Deleting task', () => db.tasks.delete(id));
  },
};

/* -------------------------------------------------------------------------- */
/* Preferences                                                                */
/* -------------------------------------------------------------------------- */

export const preferencesRepo = {
  async get(): Promise<UserPreferences> {
    const existing = await withStorage('Loading preferences', () => db.preferences.get('prefs'));
    return existing ?? { ...DEFAULT_PREFERENCES, updatedAt: nowIso() };
  },

  async save(patch: Partial<Omit<UserPreferences, 'id' | 'updatedAt'>>): Promise<UserPreferences> {
    return withStorage('Saving preferences', async () => {
      const current = (await db.preferences.get('prefs')) ?? { ...DEFAULT_PREFERENCES, updatedAt: nowIso() };
      const next: UserPreferences = { ...current, ...patch, id: 'prefs', updatedAt: nowIso() };
      await db.preferences.put(next);
      return next;
    });
  },
};

/* -------------------------------------------------------------------------- */
/* Composite reads used by search / dashboard / export                        */
/* -------------------------------------------------------------------------- */

export interface WorkspaceSnapshot {
  workspace: Workspace;
  documents: Document[];
  databases: DatabaseDef[];
  fields: DatabaseField[];
  records: DatabaseRecord[];
  projects: Project[];
  tasks: Task[];
}

export async function loadWorkspaceSnapshot(workspaceId: ID): Promise<WorkspaceSnapshot | null> {
  return withStorage('Loading workspace data', async () => {
    const workspace = await db.workspaces.get(workspaceId);
    if (!workspace) return null;
    const [documents, databases, fields, records, projects, tasks] = await Promise.all([
      db.documents.where('workspaceId').equals(workspaceId).toArray(),
      db.databases.where('workspaceId').equals(workspaceId).toArray(),
      db.fields.where('workspaceId').equals(workspaceId).toArray(),
      db.records.where('workspaceId').equals(workspaceId).toArray(),
      db.projects.where('workspaceId').equals(workspaceId).toArray(),
      db.tasks.where('workspaceId').equals(workspaceId).toArray(),
    ]);
    documents.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    databases.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    fields.sort((a, b) => a.position - b.position);
    tasks.sort((a, b) => a.position - b.position);
    return { workspace, documents, databases, fields, records, projects, tasks };
  });
}

/** Wipes every table — used by the "reset workspace data" action in Settings. */
export async function clearAllData(): Promise<void> {
  await withStorage('Clearing data', () =>
    db.transaction(
      'rw',
      [db.workspaces, db.documents, db.databases, db.fields, db.records, db.projects, db.tasks, db.preferences],
      async () => {
        await Promise.all([
          db.workspaces.clear(),
          db.documents.clear(),
          db.databases.clear(),
          db.fields.clear(),
          db.records.clear(),
          db.projects.clear(),
          db.tasks.clear(),
          db.preferences.clear(),
        ]);
      },
    ),
  );
}
