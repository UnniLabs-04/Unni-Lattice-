/**
 * Behavioural tests for the pure logic that ships in the app bundle. These run
 * against the real modules (bundled by `scripts/build-test-logic.mjs`), not
 * copies, so a change in behaviour fails here.
 *
 * IndexedDB repositories are excluded on purpose: node has no IndexedDB, and the
 * persistence path is exercised in the browser instead (see README → Testing).
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  validateBundle,
  validateWorkspaceName,
  validateTitle,
  isRecordObject,
  applyFilters,
  applySorts,
  recordLabel,
  sanitizeHtml,
  htmlToPlainText,
  isValidDateString,
  daysFromToday,
  formatDueDate,
  isOverdue,
  EXPORT_FORMAT,
  EXPORT_VERSION,
} from './.build/logic.mjs';

const ts = '2026-01-01T00:00:00.000Z';

/* -------------------------------------------------------------------------- */
/* Fixtures                                                                   */
/* -------------------------------------------------------------------------- */

function validBundle() {
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: ts,
    workspace: { id: 'w1', name: 'Studio', description: '', icon: '◈', createdAt: ts, updatedAt: ts },
    documents: [
      { id: 'd1', title: 'Brief', content: '<p>Hello</p>', plainText: 'Hello', createdAt: ts, updatedAt: ts },
    ],
    databases: [{ id: 'db1', name: 'Assets', description: '', createdAt: ts, updatedAt: ts }],
    fields: [
      { id: 'f1', databaseId: 'db1', name: 'Name', type: 'text', options: [], position: 0, createdAt: ts, updatedAt: ts },
    ],
    records: [{ id: 'r1', databaseId: 'db1', values: { f1: 'Logo' }, createdAt: ts, updatedAt: ts }],
    projects: [{ id: 'p1', name: 'Launch', description: '', dueDate: null, createdAt: ts, updatedAt: ts }],
    tasks: [
      {
        id: 't1',
        projectId: 'p1',
        title: 'Ship',
        description: '',
        status: 'todo',
        priority: 'high',
        dueDate: null,
        position: 0,
        createdAt: ts,
        updatedAt: ts,
      },
    ],
  };
}

function fieldSet() {
  return [
    { id: 'name', name: 'Name', type: 'text', options: [], position: 0, databaseId: 'db', workspaceId: 'w', createdAt: ts, updatedAt: ts },
    { id: 'qty', name: 'Qty', type: 'number', options: [], position: 1, databaseId: 'db', workspaceId: 'w', createdAt: ts, updatedAt: ts },
    {
      id: 'status',
      name: 'Status',
      type: 'select',
      options: [
        { id: 'o1', label: 'Active', color: 'success' },
        { id: 'o2', label: 'Paused', color: 'warn' },
      ],
      position: 2,
      databaseId: 'db',
      workspaceId: 'w',
      createdAt: ts,
      updatedAt: ts,
    },
    { id: 'done', name: 'Done', type: 'checkbox', options: [], position: 3, databaseId: 'db', workspaceId: 'w', createdAt: ts, updatedAt: ts },
  ];
}

function recordSet() {
  return [
    { id: 'a', databaseId: 'db', workspaceId: 'w', values: { name: 'Alpha', qty: 3, status: 'o1', done: true }, createdAt: ts, updatedAt: ts },
    { id: 'b', databaseId: 'db', workspaceId: 'w', values: { name: 'beta', qty: 10, status: 'o2', done: false }, createdAt: ts, updatedAt: ts },
    { id: 'c', databaseId: 'db', workspaceId: 'w', values: { name: 'Gamma', qty: 7, status: 'o1', done: false }, createdAt: ts, updatedAt: ts },
  ];
}

/* -------------------------------------------------------------------------- */
/* Import validation                                                          */
/* -------------------------------------------------------------------------- */

describe('validateBundle — acceptance', () => {
  test('accepts a well-formed export and keeps every child', () => {
    const result = validateBundle(validBundle());
    assert.equal(result.ok, true);
    assert.equal(result.value.workspace.name, 'Studio');
    assert.equal(result.value.documents.length, 1);
    assert.equal(result.value.records.length, 1);
  });

  test('stamps children with the workspace id from the bundle', () => {
    const result = validateBundle(validBundle());
    assert.equal(result.ok, true);
    assert.equal(result.value.documents[0].workspaceId, 'w1');
    assert.equal(result.value.tasks[0].workspaceId, 'w1');
    assert.equal(result.value.fields[0].workspaceId, 'w1');
  });

  test('treats missing collections as empty rather than failing', () => {
    const bundle = validBundle();
    delete bundle.tasks;
    delete bundle.records;
    const result = validateBundle(bundle);
    assert.equal(result.ok, true);
    assert.deepEqual(result.value.tasks, []);
    assert.deepEqual(result.value.records, []);
  });
});

describe('validateBundle — rejection', () => {
  test('rejects non-object payloads without throwing', () => {
    for (const bad of [null, undefined, 42, 'text', []]) {
      const result = validateBundle(bad);
      assert.equal(result.ok, false, `expected ${JSON.stringify(bad)} to be rejected`);
    }
  });

  test('rejects a file that is not a LATTICE export', () => {
    const result = validateBundle({ ...validBundle(), format: 'other.product' });
    assert.equal(result.ok, false);
    assert.match(result.errors[0], /Not a LATTICE export/);
  });

  test('rejects a newer export version this build cannot read', () => {
    const result = validateBundle({ ...validBundle(), version: EXPORT_VERSION + 5 });
    assert.equal(result.ok, false);
    assert.match(result.errors[0], /Unsupported export version/);
  });

  test('rejects a workspace missing an id', () => {
    const bundle = validBundle();
    bundle.workspace.id = '';
    assert.equal(validateBundle(bundle).ok, false);
  });

  test('rejects a workspace whose name is only whitespace', () => {
    const bundle = validBundle();
    bundle.workspace.name = '   ';
    assert.equal(validateBundle(bundle).ok, false);
  });

  test('rejects fields pointing at a database absent from the file', () => {
    const bundle = validBundle();
    bundle.fields[0].databaseId = 'missing';
    const result = validateBundle(bundle);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((e) => /not in the file/.test(e)));
  });

  test('rejects tasks pointing at a project absent from the file', () => {
    const bundle = validBundle();
    bundle.tasks[0].projectId = 'ghost';
    assert.equal(validateBundle(bundle).ok, false);
  });
});

describe('validateBundle — hardening', () => {
  test('drops record values that belong to unknown fields', () => {
    const bundle = validBundle();
    bundle.records[0].values = { f1: 'Logo', injected: 'payload' };
    const result = validateBundle(bundle);
    assert.equal(result.ok, true);
    assert.deepEqual(Object.keys(result.value.records[0].values), ['f1']);
  });

  test('coerces an unknown field type to text instead of crashing', () => {
    const bundle = validBundle();
    bundle.fields[0].type = 'video-from-the-future';
    const result = validateBundle(bundle);
    assert.equal(result.ok, true);
    assert.equal(result.value.fields[0].type, 'text');
  });

  test('scrubs scripts and handlers out of imported document HTML', () => {
    const bundle = validBundle();
    bundle.documents[0].content = '<p>Hi</p><script>alert(1)</script><img src=x onerror=alert(2)>';
    const result = validateBundle(bundle);
    assert.equal(result.ok, true);
    assert.ok(!result.value.documents[0].content.includes('<script'));
    assert.ok(!result.value.documents[0].content.includes('onerror'));
  });

  test('bounds the number of reported errors to keep messages readable', () => {
    const bundle = validBundle();
    bundle.documents = Array.from({ length: 20 }, () => ({ title: 'no id' }));
    const result = validateBundle(bundle);
    assert.equal(result.ok, false);
    assert.ok(result.errors.length <= 8);
  });
});

/* -------------------------------------------------------------------------- */
/* Sanitisation                                                               */
/* -------------------------------------------------------------------------- */

describe('sanitizeHtml', () => {
  test('keeps the structural tags the editor produces', () => {
    const html = '<h2>Title</h2><p><strong>Bold</strong> and <em>italic</em></p><ul><li>item</li></ul>';
    assert.equal(sanitizeHtml(html), html);
  });

  test('removes script and style blocks with their content', () => {
    assert.equal(sanitizeHtml('<p>ok</p><script>bad()</script><style>p{}</style>'), '<p>ok</p>');
  });

  test('neutralises javascript: href', () => {
    const out = sanitizeHtml('<a href="javascript:alert(1)">x</a>');
    assert.ok(!out.includes('javascript:'));
    assert.ok(out.includes('href="#"'));
  });

  test('keeps https links and adds rel hardening', () => {
    const out = sanitizeHtml('<a href="https://example.com">x</a>');
    assert.ok(out.includes('https://example.com'));
    assert.ok(out.includes('rel="noopener noreferrer"'));
  });

  test('strips event handler attributes from allowed tags', () => {
    assert.equal(sanitizeHtml('<p onclick="steal()">text</p>'), '<p>text</p>');
  });
});

describe('htmlToPlainText', () => {
  test('flattens markup and decodes entities for search', () => {
    assert.equal(htmlToPlainText('<h1>Hello</h1><p>World &amp; more</p>'), 'Hello World & more');
  });

  test('returns empty string for empty input', () => {
    assert.equal(htmlToPlainText(''), '');
  });
});

/* -------------------------------------------------------------------------- */
/* Database view: filters and sorts                                           */
/* -------------------------------------------------------------------------- */

describe('applyFilters', () => {
  const fields = fieldSet();

  test('returns all records when no rules are active', () => {
    assert.equal(applyFilters(recordSet(), fields, []).length, 3);
  });

  test('contains is case-insensitive', () => {
    const out = applyFilters(recordSet(), fields, [{ id: '1', fieldId: 'name', operator: 'contains', value: 'ET' }]);
    assert.deepEqual(out.map((r) => r.id), ['b']);
  });

  test('numeric greaterThan compares by value, not lexically', () => {
    const out = applyFilters(recordSet(), fields, [{ id: '1', fieldId: 'qty', operator: 'greaterThan', value: '5' }]);
    assert.deepEqual(out.map((r) => r.id), ['b', 'c']);
  });

  test('select equals matches the stored option id', () => {
    const out = applyFilters(recordSet(), fields, [{ id: '1', fieldId: 'status', operator: 'equals', value: 'o2' }]);
    assert.deepEqual(out.map((r) => r.id), ['b']);
  });

  test('checkbox operators distinguish checked from unchecked', () => {
    const checked = applyFilters(recordSet(), fields, [{ id: '1', fieldId: 'done', operator: 'isChecked', value: '' }]);
    const unchecked = applyFilters(recordSet(), fields, [{ id: '1', fieldId: 'done', operator: 'isUnchecked', value: '' }]);
    assert.deepEqual(checked.map((r) => r.id), ['a']);
    assert.deepEqual(unchecked.map((r) => r.id), ['b', 'c']);
  });

  test('multiple rules are ANDed together', () => {
    const out = applyFilters(recordSet(), fields, [
      { id: '1', fieldId: 'qty', operator: 'greaterThan', value: '5' },
      { id: '2', fieldId: 'status', operator: 'equals', value: 'o1' },
    ]);
    assert.deepEqual(out.map((r) => r.id), ['c']);
  });

  test('ignores rules whose field was deleted', () => {
    const out = applyFilters(recordSet(), fields, [{ id: '1', fieldId: 'removed', operator: 'contains', value: 'x' }]);
    assert.equal(out.length, 3);
  });
});

describe('applySorts', () => {
  const fields = fieldSet();

  test('orders numbers ascending and descending', () => {
    const asc = applySorts(recordSet(), fields, [{ fieldId: 'qty', direction: 'asc' }]);
    const desc = applySorts(recordSet(), fields, [{ fieldId: 'qty', direction: 'desc' }]);
    assert.deepEqual(asc.map((r) => r.values.qty), [3, 7, 10]);
    assert.deepEqual(desc.map((r) => r.values.qty), [10, 7, 3]);
  });

  test('orders text case-insensitively', () => {
    const out = applySorts(recordSet(), fields, [{ fieldId: 'name', direction: 'asc' }]);
    assert.deepEqual(out.map((r) => r.values.name), ['Alpha', 'beta', 'Gamma']);
  });

  test('does not mutate the caller array', () => {
    const input = recordSet();
    const before = input.map((r) => r.id);
    applySorts(input, fields, [{ fieldId: 'qty', direction: 'desc' }]);
    assert.deepEqual(input.map((r) => r.id), before);
  });

  test('pushes empty values last when ascending', () => {
    const records = [
      { id: 'x', databaseId: 'db', workspaceId: 'w', values: { name: 'z' }, createdAt: ts, updatedAt: ts },
      { id: 'y', databaseId: 'db', workspaceId: 'w', values: { name: '' }, createdAt: ts, updatedAt: ts },
    ];
    const out = applySorts(records, fields, [{ fieldId: 'name', direction: 'asc' }]);
    assert.deepEqual(out.map((r) => r.id), ['x', 'y']);
  });
});

describe('recordLabel', () => {
  test('uses the first meaningful value', () => {
    assert.equal(recordLabel(recordSet()[0], fieldSet()), 'Alpha');
  });

  test('resolves a select option to its label', () => {
    const record = { id: 's', databaseId: 'db', workspaceId: 'w', values: { status: 'o2' }, createdAt: ts, updatedAt: ts };
    assert.equal(recordLabel(record, fieldSet()), 'Paused');
  });

  test('falls back to a placeholder for empty records', () => {
    const empty = { id: 'e', databaseId: 'db', workspaceId: 'w', values: {}, createdAt: ts, updatedAt: ts };
    assert.equal(recordLabel(empty, fieldSet()), 'Untitled record');
  });
});

/* -------------------------------------------------------------------------- */
/* Dates                                                                      */
/* -------------------------------------------------------------------------- */

describe('date helpers', () => {
  test('accepts only real calendar dates', () => {
    assert.equal(isValidDateString('2026-11-15'), true);
    assert.equal(isValidDateString('2026-02-30'), false);
    assert.equal(isValidDateString('15/11/2026'), false);
    assert.equal(isValidDateString('2026-1-5'), false);
  });

  test('daysFromToday is zero for today', () => {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    assert.equal(daysFromToday(today), 0);
  });

  test('daysFromToday is negative for past dates', () => {
    assert.equal(daysFromToday('2000-01-01') < 0, true);
  });

  test('isOverdue only flags real past dates', () => {
    assert.equal(isOverdue('2000-01-01'), true);
    assert.equal(isOverdue(null), false);
    assert.equal(isOverdue('garbage'), false);
  });

  test('formats tomorrow relativistically', () => {
    const now = new Date();
    const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const iso = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    assert.equal(formatDueDate(iso), 'Tomorrow');
  });
});

/* -------------------------------------------------------------------------- */
/* Form validation                                                            */
/* -------------------------------------------------------------------------- */

describe('form validation', () => {
  test('workspace names must be present and bounded', () => {
    assert.equal(validateWorkspaceName(''), 'Workspace name is required.');
    assert.equal(validateWorkspaceName('   '), 'Workspace name is required.');
    assert.equal(validateWorkspaceName('x'.repeat(81)), 'Keep the name under 80 characters.');
    assert.equal(validateWorkspaceName('Studio'), null);
  });

  test('title validation echoes the caller-provided label', () => {
    assert.match(validateTitle('', 'Project name'), /Project name is required/);
    assert.equal(validateTitle('Launch'), null);
  });

  test('isRecordObject guards against arrays and null', () => {
    assert.equal(isRecordObject({}), true);
    assert.equal(isRecordObject([]), false);
    assert.equal(isRecordObject(null), false);
    assert.equal(isRecordObject('x'), false);
  });
});