import { db, withStorage } from '@/database/db';
import { loadWorkspaceSnapshot } from '@/database/repositories';
import { validateBundle } from '@/database/validation';
import type {
  DatabaseDef,
  DatabaseField,
  DatabaseRecord,
  Document,
  ID,
  Project,
  Task,
  Workspace,
} from '@/types/models';
import {
  EXPORT_FORMAT,
  EXPORT_VERSION,
  type ImportResult,
  type ImportSummary,
  type WorkspaceBundle,
} from '@/types/transfer';
import { createId, nowIso } from '@/utils/id';
import { sanitizeHtml } from '@/utils/text';

const MAX_FILE_BYTES = 25 * 1024 * 1024;

/** Builds a complete, self-contained bundle for one workspace. */
export async function buildWorkspaceBundle(workspaceId: ID): Promise<WorkspaceBundle> {
  const snapshot = await loadWorkspaceSnapshot(workspaceId);
  if (!snapshot) throw new Error('Workspace not found.');
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: nowIso(),
    workspace: snapshot.workspace,
    documents: snapshot.documents,
    databases: snapshot.databases,
    fields: snapshot.fields,
    records: snapshot.records,
    projects: snapshot.projects,
    tasks: snapshot.tasks,
  };
}

function safeFileName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'workspace';
}

/** Triggers a browser download of the workspace as JSON. */
export async function exportWorkspace(workspaceId: ID): Promise<{ fileName: string; bytes: number }> {
  const bundle = await buildWorkspaceBundle(workspaceId);
  const json = JSON.stringify(bundle, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const fileName = `${safeFileName(bundle.workspace.name)}-${new Date().toISOString().slice(0, 10)}.lattice.json`;
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Revoke on the next tick so Safari has time to start the download.
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return { fileName, bytes: blob.size };
}

export async function readBundleFile(file: File): Promise<unknown> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('That file is larger than 25 MB and was not imported.');
  }
  const text = await file.text();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error('The file is not valid JSON.');
  }
}

/**
 * Imports a bundle. Validation runs fully before the transaction starts, and
 * the whole write is atomic, so malformed files can never partially apply.
 * Imported workspaces are appended (existing data is untouched) and receive
 * fresh ids when their id would collide with something already stored.
 */
export async function importWorkspaceBundle(raw: unknown): Promise<ImportResult> {
  const validation = validateBundle(raw);
  if (!validation.ok) return { ok: false, errors: validation.errors };
  const bundle = validation.value;

  // Deterministic id maps: every entity and relation is rebuilt from scratch,
  // so a bundle can be imported repeatedly without collisions.
  const newWorkspaceId = createId();
  const databaseIdMap = new Map<string, string>();
  const fieldIdMap = new Map<string, string>();
  const projectIdMap = new Map<string, string>();
  bundle.databases.forEach((def) => databaseIdMap.set(def.id, createId()));
  bundle.fields.forEach((field) => fieldIdMap.set(field.id, createId()));
  bundle.projects.forEach((project) => projectIdMap.set(project.id, createId()));

  const workspace: Workspace = {
    ...bundle.workspace,
    id: newWorkspaceId,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };

  const documents: Document[] = bundle.documents.map((doc) => ({
    ...doc,
    id: createId(),
    workspaceId: newWorkspaceId,
    content: sanitizeHtml(doc.content),
  }));

  const databases: DatabaseDef[] = bundle.databases.map((def) => ({
    ...def,
    id: databaseIdMap.get(def.id) ?? createId(),
    workspaceId: newWorkspaceId,
  }));

  const fields: DatabaseField[] = bundle.fields.map((field) => ({
    ...field,
    id: fieldIdMap.get(field.id) ?? createId(),
    databaseId: databaseIdMap.get(field.databaseId) ?? field.databaseId,
    workspaceId: newWorkspaceId,
  }));

  const records: DatabaseRecord[] = bundle.records.map((record) => {
    const values: DatabaseRecord['values'] = {};
    for (const [oldFieldId, value] of Object.entries(record.values)) {
      const newFieldId = fieldIdMap.get(oldFieldId);
      if (newFieldId) values[newFieldId] = value;
    }
    return {
      ...record,
      id: createId(),
      databaseId: databaseIdMap.get(record.databaseId) ?? record.databaseId,
      workspaceId: newWorkspaceId,
      values,
    };
  });

  const projects: Project[] = bundle.projects.map((project) => ({
    ...project,
    id: projectIdMap.get(project.id) ?? createId(),
    workspaceId: newWorkspaceId,
  }));

  const tasks: Task[] = bundle.tasks.map((task) => ({
    ...task,
    id: createId(),
    projectId: projectIdMap.get(task.projectId) ?? task.projectId,
    workspaceId: newWorkspaceId,
  }));

  await withStorage('Importing workspace', () =>
    db.transaction(
      'rw',
      [db.workspaces, db.documents, db.databases, db.fields, db.records, db.projects, db.tasks],
      async () => {
        await db.workspaces.add(workspace);
        if (documents.length > 0) await db.documents.bulkAdd(documents);
        if (databases.length > 0) await db.databases.bulkAdd(databases);
        if (fields.length > 0) await db.fields.bulkAdd(fields);
        if (records.length > 0) await db.records.bulkAdd(records);
        if (projects.length > 0) await db.projects.bulkAdd(projects);
        if (tasks.length > 0) await db.tasks.bulkAdd(tasks);
      },
    ),
  );

  const summary: ImportSummary = {
    workspace,
    documents: documents.length,
    databases: databases.length,
    records: records.length,
    projects: projects.length,
    tasks: tasks.length,
  };

  return { ok: true, summary };
}
