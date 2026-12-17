import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

// The bundle is produced by scripts/build-test-logic.mjs (run by `npm test`).
const modulePath = new URL('./.build/logic.mjs', import.meta.url);
assert.ok(existsSync(modulePath), 'Run `npm test` (it builds the logic bundle first).');

const {
  validateBundle,
  validateWorkspaceName,
  validateTitle,
  isRecordObject,
  cleanText,
  htmlToPlainText,
  sanitizeHtml,
  escapeHtml,
  createId,
  nowIso,
} = await import(modulePath.href);

const EXPORT_FORMAT = 'lattice.workspace';
const EXPORT_VERSION = 1;

function minimalBundle(overrides = {}) {
  const ts = '2025-01-01T00:00:00.000Z';
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: ts,
    workspace: { id: 'ws-1', name: 'Studio', description: '', icon: '◈', createdAt: ts, updatedAt: ts },
    documents: [],
    databases: [],
    fields: [],
    records: [],
    projects: [],
    tasks: [],
    ...overrides,
  };
}

test('accepts a minimal well-formed workspace bundle', () => {
  const result = validateBundle(minimalBundle());
  assert.equal(result.ok, true);
  assert.equal(result.value.workspace.name, 'Studio');
  assert.deepEqual(result.value.documents, []);
});

test('rejects non-objects and wrong formats without throwing', () => {
  for (const input of [null, 42, 'text', [], undefined]) {
    const result = validateBundle(input);
    assert.equal(result.ok, false);
  }
  const wrongFormat = validateBundle({ ...minimalBundle(), format: 'other' });
  assert.equal(wrongFormat.ok, false);
  assert.match(wrongFormat.errors[0], /Not a LATTICE export/);
});

test('rejects a bundle from a newer, unsupported version', () => {
  const result = validateBundle(minimalBundle({ version: EXPORT_VERSION + 5 }));
  assert.equal(result.ok, false);
  assert.match(result.errors[0], /Unsupported export version/);
});

test('rejects a bundle whose workspace has no name', () => {
  const result = validateBundle(
    minimalBundle({ workspace: { id: 'ws-1', name: '   ', createdAt: 'x', updatedAt: 'x' } }),
  );
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => /name/.test(e)));
});

test('drops orphan records/fields/tasks that reference missing parents', () => {
  const ts = '2025-01-01T00:00:00.000Z';
  const result = validateBundle(
    minimalBundle({
      fields: [{ id: 'f-1', databaseId: 'missing-db', name: 'Rating', type: 'number', options: [] }],
      records: [{ id: 'r-1', databaseId: 'missing-db', values: { 'f-1': 3 } }],
      tasks: [{ id: 't-1', projectId: 'missing-project', title: 'Orphan', status: 'todo', priority: 'high' }],
    }),
  );
  assert.equal(result.ok, false);
  assert.ok(result.errors.length > 0);
});

test('keeps valid cross-references intact', () => {
  const ts = '2025-01-01T00:00:00.000Z';
  const result = validateBundle(
    minimalBundle({
      databases: [{ id: 'db-1', name: 'Reading list', createdAt: ts, updatedAt: ts }],
      fields: [{ id: 'f-1', databaseId: 'db-1', name: 'Title', type: 'text', options: [], position: 0 }],
      records: [{ id: 'r-1', databaseId: 'db-1', values: { 'f-1': 'Dune' } }],
      projects: [{ id: 'p-1', name: 'Launch', createdAt: ts, updatedAt: ts }],
      tasks: [{ id: 't-1', projectId: 'p-1', title: 'Ship it', status: 'done', priority: 'medium', position: 0 }],
    }),
  );
  assert.equal(result.ok, true);
  assert.equal(result.value.records[0].values['f-1'], 'Dune');
  assert.equal(result.value.tasks[0].status, 'done');
});

test('sanitises imported document HTML so scripts cannot be injected', () => {
  const malicious = '<p>Hi<script>alert(1)</script></p><img src=x onerror=alert(1)>';
  const result = validateBundle(
    minimalBundle({ documents: [{ id: 'd-1', title: 'Doc', content: malicious }] }),
  );
  assert.equal(result.ok, true);
  const stored = result.value.documents[0].content;
  assert.ok(!stored.includes('<script'), 'script tags must be stripped');
  assert.ok(!stored.includes('onerror'), 'event handlers must be stripped');
  assert.ok(stored.includes('Hi'));
});

test('coerces unknown enum values (status/priority/field type) to safe defaults', () => {
  const ts = '2025-01-01T00:00:00.000Z';
  const result = validateBundle(
    minimalBundle({
      databases: [{ id: 'db-1', name: 'Test', createdAt: ts, updatedAt: ts }],
      fields: [{ id: 'f-1', databaseId: 'db-1', name: 'X', type: 'malicious', options: [] }],
      projects: [{ id: 'p-1', name: 'P', createdAt: ts, updatedAt: ts }],
      tasks: [{ id: 't-1', projectId: 'p-1', title: 'T', status: 'nope', priority: 'urgent' }],
    }),
  );
  assert.equal(result.ok, true);
  assert.equal(result.value.fields[0].type, 'text');
  assert.equal(result.value.tasks[0].status, 'todo');
  assert.equal(result.value.tasks[0].priority, 'medium');
});

test('form validators enforce required and maximum lengths', () => {
  assert.equal(validateWorkspaceName('  '), 'Workspace name is required.');
  assert.equal(validateWorkspaceName('Team'), null);
  assert.ok(validateWorkspaceName('x'.repeat(81))?.includes('80'));
  assert.equal(validateTitle('  '), 'Name is required.');
  assert.ok(validateTitle('x'.repeat(201))?.includes('200'));
});

test('isRecordObject accepts plain objects only', () => {
  assert.equal(isRecordObject({}), true);
  assert.equal(isRecordObject([]), false);
  assert.equal(isRecordObject(null), false);
  assert.equal(isRecordObject('x'), false);
});

test('cleanText collapses whitespace and caps length', () => {
  assert.equal(cleanText('  hello   world  '), 'hello world');
  assert.equal(cleanText('abcdef', 3), 'abc');
});

test('htmlToPlainText strips markup for searchable projections', () => {
  assert.equal(htmlToPlainText('<h1>Title</h1><p>Body &amp; more</p>'), 'Title Body & more');
  assert.equal(htmlToPlainText(''), '');
});

test('escapeHtml neutralises angle brackets, quotes and ampersands', () => {
  assert.equal(
    escapeHtml(`<a href="x">'&'</a>`),
    '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
  );
});

test('sanitizeHtml rewrites dangerous links and keeps safe ones', () => {
  assert.match(sanitizeHtml('<a href="javascript:alert(1)">x</a>'), /href="#"/);
  assert.match(sanitizeHtml('<a href="https://example.com">x</a>'), /href="https:\/\/example.com"/);
  assert.equal(sanitizeHtml('<iframe src="x"></iframe>'), '');
});

test('createId produces unique, stable identifiers', () => {
  const ids = new Set(Array.from({ length: 500 }, () => createId()));
  assert.equal(ids.size, 500);
  assert.ok(nowIso().endsWith('Z'));
});
/* -------------------------------------------------------------------------- */
/* Markdown export                                                            */
/* -------------------------------------------------------------------------- */

const { htmlToMarkdown, toFileName } = await import(modulePath.href);

test('converts headings, paragraphs and inline emphasis', () => {
  const md = htmlToMarkdown('<h1>Title</h1><p>Some <strong>bold</strong> and <em>italic</em> text.</p>');
  assert.match(md, /^# Title/);
  assert.match(md, /\*\*bold\*\*/);
  assert.match(md, /\*italic\*/);
});

test('converts ordered and unordered lists with real markers', () => {
  const ul = htmlToMarkdown('<ul><li>One</li><li>Two</li></ul>');
  assert.equal(ul, '- One\n- Two');

  const ol = htmlToMarkdown('<ol><li>First</li><li>Second</li></ol>');
  assert.equal(ol, '1. First\n2. Second');
});

test('converts links to inline syntax and drops sanitised "#" targets', () => {
  assert.equal(
    htmlToMarkdown('<p>See <a href="https://example.com">the docs</a></p>'),
    'See [the docs](https://example.com)',
  );
  // The sanitiser rewrites javascript: URLs to "#"; those must not become links.
  assert.equal(htmlToMarkdown('<p><a href="#">x</a></p>'), 'x');
});

test('converts blockquotes, code and horizontal rules', () => {
  assert.equal(htmlToMarkdown('<blockquote><p>Quoted</p></blockquote>'), '> Quoted');
  assert.match(htmlToMarkdown('<pre>const a = 1;</pre>'), /^```\nconst a = 1;\n```$/);
  assert.equal(htmlToMarkdown('<p>a</p><hr><p>b</p>'), 'a\n\n---\n\nb');
});

test('prepends the title and subtitle when given', () => {
  const md = htmlToMarkdown('<p>Body</p>', { title: 'My Doc', subtitle: 'Updated today' });
  assert.match(md, /^# My Doc/);
  assert.match(md, /_Updated today_/);
  assert.match(md, /Body/);
});

test('decodes HTML entities instead of leaving them raw', () => {
  assert.equal(htmlToMarkdown('<p>Tom &amp; Jerry &lt;3</p>'), 'Tom & Jerry <3');
});

test('handles empty input without throwing', () => {
  assert.equal(htmlToMarkdown(''), '');
  assert.equal(htmlToMarkdown('   '), '');
  assert.equal(htmlToMarkdown('', { title: 'Only title' }), '# Only title');
});

test('collapses runs of blank lines', () => {
  assert.ok(!htmlToMarkdown('<p>a</p><p></p><p></p><p>b</p>').includes('\n\n\n'));
});

test('file names are slugged and bounded', () => {
  assert.equal(toFileName('My Q4 Plan!', 'md'), 'my-q4-plan.md');
  assert.equal(toFileName('   ', 'md'), 'document.md');
  assert.ok(toFileName('x'.repeat(200), 'md').length <= 63);
});
test('does not duplicate a heading the body already has', () => {
  const md = htmlToMarkdown('<h1>Report</h1><p>Body</p>', { title: 'Report' });
  const headings = md.split('\n').filter((line) => line.startsWith('# '));
  assert.equal(headings.length, 1, 'exactly one H1');
});

test('still adds the title when the body has none', () => {
  const md = htmlToMarkdown('<p>Body only</p>', { title: 'Report' });
  assert.ok(md.startsWith('# Report'));
});