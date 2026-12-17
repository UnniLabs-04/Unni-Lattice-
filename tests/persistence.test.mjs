/**
 * Persistence integration tests.
 *
 * `fake-indexeddb` supplies a spec-compliant IndexedDB in Node, so the real
 * Dexie schema and the real repository code run unmodified — these tests prove
 * the guarantees the app relies on: writes survive a "reload", deletes cascade,
 * and the export → import round-trip preserves every entity.
 */
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';

// Must be installed before any Dexie code is evaluated.
await import('fake-indexeddb/auto');

const {
  db,
  workspacesRepo,
  documentsRepo,
  databasesRepo,
  fieldsRepo,
  recordsRepo,
  projectsRepo,
  tasksRepo,
  buildWorkspaceBundle,
  importWorkspaceBundle,
} = await import('./.build/db.mjs');

/** Simulates a browser restart: close the connection and reopen it. */
async function reopenDatabase() {
  db.close();
  await db.open();
}

before(async () => {
  await db.open();
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe('workspace CRUD', () => {
  test('create, rename and list', async () => {
    const ws = await workspacesRepo.create({ name: '  Alpha  ', description: 'desc' });
    assert.equal(ws.name, 'Alpha', 'name is trimmed on write');

    await workspacesRepo.update(ws.id, { name: 'Beta' });
    const reloaded = await workspacesRepo.get(ws.id);
    assert.equal(reloaded.name, 'Beta');

    const list = await workspacesRepo.list();
    assert.ok(list.some((w) => w.id === ws.id));
  });

  test('deleting a workspace cascades to every child collection', async () => {
    const ws = await workspacesRepo.create({ name: 'Doomed' });
    const doc = await documentsRepo.create({ workspaceId: ws.id, title: 'Doc' });
    const database = await databasesRepo.create({
      workspaceId: ws.id,
      name: 'Data',
      fields: [{ name: 'Name', type: 'text', options: [] }],
    });
    await recordsRepo.create({ databaseId: database.id, workspaceId: ws.id, values: {} });
    const project = await projectsRepo.create({ workspaceId: ws.id, name: 'Project' });
    const task = await tasksRepo.create({ projectId: project.id, workspaceId: ws.id, title: 'Task' });

    await workspacesRepo.remove(ws.id);

    assert.equal(await documentsRepo.get(doc.id), undefined, 'document removed');
    assert.equal(await databasesRepo.get(database.id), undefined, 'database removed');
    assert.equal((await databasesRepo.listFields(database.id)).length, 0, 'fields removed');
    assert.equal((await recordsRepo.listByDatabase(database.id)).length, 0, 'records removed');
    assert.equal(await projectsRepo.get(project.id), undefined, 'project removed');
    assert.deepEqual(await tasksRepo.listByProject(project.id), [], 'tasks removed');
  });
});

describe('documents', () => {
  test('content is sanitised on write and survives a reopen', async () => {
    const ws = await workspacesRepo.create({ name: 'Docs' });
    const doc = await documentsRepo.create({
      workspaceId: ws.id,
      title: '  Notes  ',
      content: '<h2>Hello</h2><script>alert(1)</script><p>Body</p>',
    });
    assert.equal(doc.title, 'Notes');
    assert.ok(!doc.content.includes('<script'), 'scripts stripped at the persistence boundary');
    assert.ok(doc.plainText.includes('Hello'), 'searchable projection is derived');

    await reopenDatabase();
    const afterReload = await documentsRepo.get(doc.id);
    assert.equal(afterReload.content, doc.content, 'autosaved content persists');
  });

  test('updating content refreshes the text projection and timestamp', async () => {
    const ws = await workspacesRepo.create({ name: 'Docs 2' });
    const doc = await documentsRepo.create({ workspaceId: ws.id, title: 'Draft', content: '<p>one</p>' });
    await new Promise((r) => setTimeout(r, 5));
    await documentsRepo.update(doc.id, { content: '<p>two &amp; three</p>' });
    const fresh = await documentsRepo.get(doc.id);
    assert.ok(fresh.plainText.includes('two & three'));
    assert.notEqual(fresh.updatedAt, doc.updatedAt);
  });
});

describe('database builder', () => {
  test('records persist typed values and survive a reopen', async () => {
    const ws = await workspacesRepo.create({ name: 'Data' });
    const database = await databasesRepo.create({
      workspaceId: ws.id,
      name: 'Tasks table',
      fields: [
        { name: 'Name', type: 'text', options: [] },
        { name: 'Estimate', type: 'number', options: [] },
        { name: 'Done', type: 'checkbox', options: [] },
      ],
    });
    const fields = await databasesRepo.listFields(database.id);
    assert.equal(fields.length, 3);
    assert.deepEqual(fields.map((f) => f.position), [0, 1, 2]);

    const [nameField, estimateField, doneField] = fields;
    const record = await recordsRepo.create({
      databaseId: database.id,
      workspaceId: ws.id,
      values: { [nameField.id]: 'Ship MVP', [estimateField.id]: 5, [doneField.id]: true },
    });

    await reopenDatabase();
    const reloaded = await recordsRepo.listByDatabase(database.id);
    const found = reloaded.find((r) => r.id === record.id);
    assert.equal(found.values[nameField.id], 'Ship MVP');
    assert.equal(found.values[estimateField.id], 5);
    assert.equal(found.values[doneField.id], true);
  });

  test('adding a field does not destroy existing values', async () => {
    const ws = await workspacesRepo.create({ name: 'Data 2' });
    const database = await databasesRepo.create({
      workspaceId: ws.id,
      name: 'Data 2',
      fields: [{ name: 'Name', type: 'text', options: [] }],
    });
    let fields = await databasesRepo.listFields(database.id);
    const record = await recordsRepo.create({
      databaseId: database.id,
      workspaceId: ws.id,
      values: { [fields[0].id]: 'Keep me' },
    });
    await fieldsRepo.create({
      databaseId: database.id,
      workspaceId: ws.id,
      name: 'Notes',
      type: 'text',
      options: [],
    });
    fields = await databasesRepo.listFields(database.id);
    assert.equal(fields.length, 2);
    const fresh = (await recordsRepo.listByDatabase(database.id)).find((r) => r.id === record.id);
    assert.equal(fresh.values[fields[0].id], 'Keep me');
  });
});

describe('projects and tasks', () => {
  test('moving a task between columns persists across a reopen', async () => {
    const ws = await workspacesRepo.create({ name: 'Projects' });
    const project = await projectsRepo.create({ workspaceId: ws.id, name: 'Release' });
    const task = await tasksRepo.create({ projectId: project.id, workspaceId: ws.id, title: 'Cut build', status: 'todo' });

    await tasksRepo.update(task.id, { status: 'in_progress' });
    await reopenDatabase();

    const fresh = (await tasksRepo.listByProject(project.id)).find((t) => t.id === task.id);
    assert.equal(fresh.status, 'in_progress');
  });

  test('deleting a task leaves the project intact', async () => {
    const ws = await workspacesRepo.create({ name: 'Projects 2' });
    const project = await projectsRepo.create({ workspaceId: ws.id, name: 'Keep' });
    const task = await tasksRepo.create({ projectId: project.id, workspaceId: ws.id, title: 'Temp' });
    await tasksRepo.remove(task.id);
    assert.deepEqual(await tasksRepo.listByProject(project.id), []);
    assert.ok(await projectsRepo.get(project.id));
  });
});

describe('export / import round-trip', () => {
  test('a full workspace survives export and re-import with fresh ids', async () => {
    const ws = await workspacesRepo.create({ name: 'Source' });
    const doc = await documentsRepo.create({
      workspaceId: ws.id,
      title: 'Spec',
      content: '<h1>Spec</h1><p>Body text</p>',
    });
    const database = await databasesRepo.create({
      workspaceId: ws.id,
      name: 'Board data',
      fields: [
        { name: 'Name', type: 'text', options: [] },
        { name: 'Status', type: 'select', options: [{ id: 'o1', label: 'Open', color: 'success' }] },
      ],
    });
    let fields = await databasesRepo.listFields(database.id);
    const record = await recordsRepo.create({
      databaseId: database.id,
      workspaceId: ws.id,
      values: { [fields[0].id]: 'Row one', [fields[1].id]: 'o1' },
    });
    const project = await projectsRepo.create({ workspaceId: ws.id, name: 'Milestones' });
    await tasksRepo.create({ projectId: project.id, workspaceId: ws.id, title: 'First', status: 'done' });

    const bundle = await buildWorkspaceBundle(ws.id);
    assert.equal(bundle.documents.length, 1);
    assert.equal(bundle.records.length, 1);

    const result = await importWorkspaceBundle(JSON.parse(JSON.stringify(bundle)));
    assert.equal(result.ok, true, 'import validates and writes');

    const nextId = result.summary.workspace.id;
    assert.notEqual(nextId, ws.id, 'imports never overwrite the source workspace');
    assert.equal(result.summary.documents, 1);
    assert.equal(result.summary.records, 1);

    const docs = await documentsRepo.listByWorkspace(nextId);
    const dbs = await databasesRepo.listByWorkspace(nextId);
    const projs = await projectsRepo.listByWorkspace(nextId);
    assert.equal(docs.length, 1);
    assert.equal(dbs.length, 1);
    assert.equal(projs.length, 1);

    const newFields = await databasesRepo.listFields(dbs[0].id);
    const newRecords = await recordsRepo.listByDatabase(dbs[0].id);
    assert.equal(newFields.length, 2);
    assert.equal(newRecords.length, 1);
    assert.equal(newRecords[0].values[newFields[0].id], 'Row one');
    assert.equal(newRecords[0].values[newFields[1].id], 'o1');

    // Source workspace must be untouched by the import.
    assert.ok(await documentsRepo.get(doc.id));
    const sourceRecords = await recordsRepo.listByDatabase(database.id);
    assert.ok(sourceRecords.some((r) => r.id === record.id));
  });

  test('a malformed bundle is rejected without writing anything', async () => {
    const before = await db.workspaces.count();
    const result = await importWorkspaceBundle({ format: 'nope' });
    assert.equal(result.ok, false);
    assert.ok(result.errors.length > 0);
    assert.equal(await db.workspaces.count(), before, 'no partial writes');
  });
});
describe('document pinning', () => {
  test('pinned documents sort above newer unpinned ones', async () => {
    const ws = await workspacesRepo.create({ name: 'Pins' });
    const old = await documentsRepo.create({ workspaceId: ws.id, title: 'Old doc' });
    await new Promise((r) => setTimeout(r, 5));
    const fresh = await documentsRepo.create({ workspaceId: ws.id, title: 'Fresh doc' });

    let list = await documentsRepo.listByWorkspace(ws.id);
    assert.equal(list[0].id, fresh.id, 'newest first by default');

    await documentsRepo.setPinned(old.id, true);
    list = await documentsRepo.listByWorkspace(ws.id);
    assert.equal(list[0].id, old.id, 'pinned floats to the top');
    assert.equal(list[0].pinned, true);
  });

  test('unpinning restores normal ordering and persists across reopen', async () => {
    const ws = await workspacesRepo.create({ name: 'Pins 2' });
    const doc = await documentsRepo.create({ workspaceId: ws.id, title: 'Toggle me' });
    assert.equal(doc.pinned, false, 'documents default to unpinned');

    await documentsRepo.setPinned(doc.id, true);
    await reopenDatabase();
    let reloaded = await documentsRepo.get(doc.id);
    assert.equal(reloaded.pinned, true);

    await documentsRepo.setPinned(doc.id, false);
    await reopenDatabase();
    reloaded = await documentsRepo.get(doc.id);
    assert.equal(reloaded.pinned, false);
  });

  test('pinning does not count as editing the document', async () => {
    const ws = await workspacesRepo.create({ name: 'Pins 3' });
    const doc = await documentsRepo.create({ workspaceId: ws.id, title: 'Stable' });
    await documentsRepo.setPinned(doc.id, true);
    const after = await documentsRepo.get(doc.id);
    assert.equal(after.updatedAt, doc.updatedAt, 'timestamp unchanged by a pin toggle');
  });
});

describe('task checklists', () => {
  test('subtasks round-trip and default to an empty list', async () => {
    const ws = await workspacesRepo.create({ name: 'Checklists' });
    const project = await projectsRepo.create({ workspaceId: ws.id, name: 'Board' });

    const plain = await tasksRepo.create({ projectId: project.id, workspaceId: ws.id, title: 'No steps' });
    assert.deepEqual(plain.subtasks, [], 'subtasks default to []');

    const withSteps = await tasksRepo.create({
      projectId: project.id,
      workspaceId: ws.id,
      title: 'Has steps',
      subtasks: [
        { id: 's1', title: 'First', done: true },
        { id: 's2', title: 'Second', done: false },
      ],
    });

    await reopenDatabase();
    const reloaded = (await tasksRepo.listByProject(project.id)).find((t) => t.id === withSteps.id);
    assert.equal(reloaded.subtasks.length, 2);
    assert.equal(reloaded.subtasks[0].done, true);
    assert.equal(reloaded.subtasks[1].title, 'Second');
  });

  test('updating subtasks replaces the list without touching other fields', async () => {
    const ws = await workspacesRepo.create({ name: 'Checklists 2' });
    const project = await projectsRepo.create({ workspaceId: ws.id, name: 'Board' });
    const task = await tasksRepo.create({
      projectId: project.id,
      workspaceId: ws.id,
      title: 'Scope',
      description: 'keep me',
      subtasks: [{ id: 's1', title: 'One', done: false }],
    });

    await tasksRepo.update(task.id, {
      subtasks: [{ id: 's1', title: 'One', done: true }],
    });

    const fresh = (await tasksRepo.listByProject(project.id)).find((t) => t.id === task.id);
    assert.equal(fresh.subtasks[0].done, true);
    assert.equal(fresh.description, 'keep me', 'unrelated fields survive');
    assert.equal(fresh.title, 'Scope');
  });
});

describe('templates', () => {
  test('a database template materialises fields and records with linked select values', async () => {
    const { TEMPLATES } = await import('./.build/db.mjs');
    const { applyTemplate } = await import('./.build/db.mjs');

    const ws = await workspacesRepo.create({ name: 'Templates' });
    const template = TEMPLATES.find((t) => t.id === 'db-tasks');
    assert.ok(template, 'task tracker template exists');

    const applied = await applyTemplate(template, ws.id);
    assert.equal(applied.kind, 'database');

    const fields = await databasesRepo.listFields(applied.id);
    assert.equal(fields.length, template.fields.length);

    const statusField = fields.find((f) => f.name === 'Status');
    assert.ok(statusField.options.length > 0, 'select options are generated');

    const records = await recordsRepo.listByDatabase(applied.id);
    assert.equal(records.length, template.rows.length);

    // The seeded row says "In progress"; it must be stored as an option id, not a label.
    const first = records[0];
    const statusValue = first.values[statusField.id];
    const optionIds = statusField.options.map((o) => o.id);
    assert.ok(optionIds.includes(statusValue), 'select cell stores an option id');
    assert.equal(
      statusField.options.find((o) => o.id === statusValue).label,
      'In progress',
    );
  });

  test('a project template creates one task per template row', async () => {
    const { TEMPLATES, applyTemplate } = await import('./.build/db.mjs');
    const ws = await workspacesRepo.create({ name: 'Templates 2' });
    const template = TEMPLATES.find((t) => t.id === 'proj-sprint');

    const applied = await applyTemplate(template, ws.id);
    const tasks = await tasksRepo.listByProject(applied.id);
    assert.equal(tasks.length, template.tasks.length);
    assert.ok(tasks.some((t) => t.status === 'done'));
    assert.ok(tasks.some((t) => t.status === 'in-progress'));
  });

  test('a document template is created with its title and content', async () => {
    const { TEMPLATES, applyTemplate } = await import('./.build/db.mjs');
    const ws = await workspacesRepo.create({ name: 'Templates 3' });
    const template = TEMPLATES.find((t) => t.id === 'doc-meeting-notes');

    const applied = await applyTemplate(template, ws.id);
    const doc = await documentsRepo.get(applied.id);
    assert.equal(doc.title, template.title);
    assert.ok(doc.plainText.includes('Meeting notes'));
    assert.ok(doc.content.includes('<h2>'), 'structure survives as HTML');
  });

  test('applying a template twice produces independent copies', async () => {
    const { TEMPLATES, applyTemplate } = await import('./.build/db.mjs');
    const ws = await workspacesRepo.create({ name: 'Templates 4' });
    const template = TEMPLATES.find((t) => t.id === 'doc-weekly-review');

    const first = await applyTemplate(template, ws.id);
    const second = await applyTemplate(template, ws.id);
    assert.notEqual(first.id, second.id);

    const docs = await documentsRepo.listByWorkspace(ws.id);
    assert.equal(docs.length, 2);
  });
});
