import { db, withStorage } from './db';
import type { DatabaseField, DatabaseRecord, OptionColor, Task } from '@/types/models';
import { createId, nowIso } from '@/utils/id';
import { htmlToPlainText } from '@/utils/text';
import { toDateInputValue } from '@/utils/date';

function daysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toDateInputValue(d);
}

interface SeedFieldSpec {
  name: string;
  type: DatabaseField['type'];
  options?: Array<{ label: string; color: OptionColor }>;
}

interface SeedRow {
  [fieldName: string]: string | number | boolean | null;
}

/** Creates a demo workspace so the first launch is never an empty void. */
export async function seedFirstLaunch(): Promise<string> {
  const workspaceId = createId();
  const ts = nowIso();

  const docs: Array<{ title: string; content: string }> = [
    {
      title: 'Welcome to LATTICE',
      content: `<h1>Welcome to LATTICE</h1>
<p>LATTICE is a <strong>local-first</strong> workspace: documents, databases and projects live together and are saved straight to your browser's IndexedDB. No account, no server, no waiting.</p>
<h2>What's inside</h2>
<ul>
<li><strong>Documents</strong> — a focused rich-text editor with autosave.</li>
<li><strong>Databases</strong> — build custom tables with text, number, date, checkbox and select fields.</li>
<li><strong>Projects</strong> — a Kanban board with priorities and due dates.</li>
<li><strong>Search</strong> — press <code>Ctrl</code> + <code>K</code> from anywhere to search everything in the workspace.</li>
</ul>
<h2>Try this first</h2>
<ol>
<li>Open <em>Databases → Content Pipeline</em> and edit a few cells.</li>
<li>Drag a task on the <em>Website Refresh</em> board.</li>
<li>Come back after a reload — everything will still be here.</li>
</ol>
<blockquote>Tip: everything you can see is yours. Delete the sample data from Settings once you're settled.</blockquote>`,
    },
    {
      title: 'Product principles',
      content: `<h1>Product principles</h1>
<p>Three ideas keep LATTICE honest.</p>
<h2>1. Local first</h2>
<p>Your data is written locally first and immediately. The interface never waits on a network round-trip, and nothing is lost when the tab closes.</p>
<h2>2. Calm surfaces</h2>
<p>Dense information, quiet chrome. Borders are hairlines, accents are rare, and motion is limited to short, purposeful transitions.</p>
<h2>3. Structure over ceremony</h2>
<p>Fields, columns and statuses should be editable without a wizard. Power users get <a href="https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API" rel="noopener noreferrer" target="_blank">a real database</a>; everyone else gets a clean table.</p>`,
    },
    {
      title: 'Meeting notes — weekly sync',
      content: `<h1>Weekly sync</h1>
<p><strong>Attendees:</strong> product, design, engineering.</p>
<ul>
<li>Shipped the new onboarding flow.</li>
<li>Database filtering now supports <em>contains</em> and numeric comparison.</li>
<li>Next: workspace import validation before writing to disk.</li>
</ul>
<p>Action items live on the <strong>Website Refresh</strong> project board.</p>`,
    },
  ];

  const docIds = docs.map(() => createId());

  const databasesSeed: Array<{
    name: string;
    description: string;
    fields: SeedFieldSpec[];
    rows: SeedRow[];
  }> = [
    {
      name: 'Content Pipeline',
      description: 'Editorial backlog across formats and owners.',
      fields: [
        { name: 'Title', type: 'text' },
        {
          name: 'Status',
          type: 'select',
          options: [
            { label: 'Idea', color: 'info' },
            { label: 'Draft', color: 'warn' },
            { label: 'Review', color: 'accent' },
            { label: 'Published', color: 'success' },
          ],
        },
        {
          name: 'Owner',
          type: 'select',
          options: [
            { label: 'Priya', color: 'accent' },
            { label: 'Marco', color: 'info' },
            { label: 'Ada', color: 'success' },
          ],
        },
        { name: 'Word count', type: 'number' },
        { name: 'Due', type: 'date' },
        { name: 'Approved', type: 'checkbox' },
      ],
      rows: [
        { Title: 'Designing for dense data', Status: 'Draft', Owner: 'Priya', 'Word count': 1240, Due: daysFromNow(4), Approved: false },
        { Title: 'IndexedDB in practice', Status: 'Review', Owner: 'Marco', 'Word count': 2180, Due: daysFromNow(1), Approved: true },
        { Title: 'Keyboard-first interfaces', Status: 'Idea', Owner: 'Ada', 'Word count': 0, Due: daysFromNow(12), Approved: false },
        { Title: 'Release notes v0.9', Status: 'Published', Owner: 'Priya', 'Word count': 640, Due: daysFromNow(-3), Approved: true },
      ],
    },
    {
      name: 'Reading list',
      description: 'Books and papers worth returning to.',
      fields: [
        { name: 'Title', type: 'text' },
        { name: 'Author', type: 'text' },
        {
          name: 'Mode',
          type: 'select',
          options: [
            { label: 'Read', color: 'success' },
            { label: 'Reading', color: 'warn' },
            { label: 'Queued', color: 'info' },
          ],
        },
        { name: 'Pages', type: 'number' },
        { name: 'Finished', type: 'checkbox' },
      ],
      rows: [
        { Title: 'The Humane Interface', Author: 'Jef Raskin', Mode: 'Read', Pages: 256, Finished: true },
        { Title: 'Thinking in Systems', Author: 'Donella Meadows', Mode: 'Reading', Pages: 240, Finished: false },
        { Title: 'The Design of Everyday Things', Author: 'Don Norman', Mode: 'Queued', Pages: 368, Finished: false },
      ],
    },
  ];

  const databaseMeta = databasesSeed.map(() => ({
    id: createId(),
    fieldIds: [] as string[],
  }));

  const projectsSeed: Array<{
    name: string;
    description: string;
    dueDate: string;
    tasks: Array<
      Omit<Task, 'id' | 'projectId' | 'workspaceId' | 'createdAt' | 'updatedAt' | 'position' | 'subtasks'> &
        Partial<Pick<Task, 'subtasks'>>
    >;
  }> = [
    {
      name: 'Website Refresh',
      description: 'Rebuild the marketing site around the new product story.',
      dueDate: daysFromNow(21),
      tasks: [
        { title: 'Audit current page inventory', description: 'List every page, owner and traffic number.', status: 'todo', priority: 'medium', dueDate: daysFromNow(3) },
        {
          title: 'Draft homepage narrative',
          description: 'Three sections: promise, proof, product.',
          status: 'todo',
          priority: 'high',
          dueDate: daysFromNow(5),
          subtasks: [
            { id: createId(), title: 'Write the promise line', done: true },
            { id: createId(), title: 'Collect three proof points', done: false },
            { id: createId(), title: 'Outline the product section', done: false },
          ],
        },
        { title: 'Collect customer quotes', description: '', status: 'todo', priority: 'low', dueDate: daysFromNow(10) },
        {
          title: 'Design system tokens',
          description: 'Colour, spacing and type scale for the site.',
          status: 'in-progress',
          priority: 'high',
          dueDate: daysFromNow(1),
          subtasks: [
            { id: createId(), title: 'Colour ramp', done: true },
            { id: createId(), title: 'Spacing scale', done: true },
            { id: createId(), title: 'Type ramp', done: false },
          ],
        },
        { title: 'Build pricing page', description: 'Static page with plan comparison.', status: 'in-progress', priority: 'medium', dueDate: daysFromNow(7) },
        { title: 'Approve moodboard', description: 'Sign off on the dark editorial direction.', status: 'done', priority: 'medium', dueDate: daysFromNow(-6) },
        { title: 'Set up analytics events', description: '', status: 'done', priority: 'low', dueDate: daysFromNow(-2) },
      ],
    },
    {
      name: 'Q4 Product Launch',
      description: 'Coordinate the release of the database builder.',
      dueDate: daysFromNow(45),
      tasks: [
        { title: 'Write launch checklist', description: 'Rollout, comms, support docs.', status: 'todo', priority: 'high', dueDate: daysFromNow(6) },
        { title: 'Record product walkthrough', description: 'Five minute screen recording.', status: 'in-progress', priority: 'medium', dueDate: daysFromNow(9) },
        { title: 'Finalise changelog', description: '', status: 'done', priority: 'low', dueDate: daysFromNow(-1) },
      ],
    },
  ];

  await withStorage('Creating sample workspace', () =>
    db.transaction(
      'rw',
      [db.workspaces, db.documents, db.databases, db.fields, db.records, db.projects, db.tasks],
      async () => {
        await db.workspaces.add({
          id: workspaceId,
          name: 'Studio',
          description: 'Sample workspace — explore freely, then make it yours.',
          icon: '◈',
          createdAt: ts,
          updatedAt: ts,
        });

        for (const [index, doc] of docs.entries()) {
          const id = docIds[index] ?? createId();
          await db.documents.add({
            id,
            workspaceId,
            title: doc.title,
            content: doc.content,
            plainText: htmlToPlainText(doc.content),
            // The first sample document is pinned to demonstrate the feature.
            pinned: index === 0,
            createdAt: ts,
            updatedAt: new Date(Date.now() - index * 3_600_000).toISOString(),
          });
        }

        for (const [dbIndex, def] of databasesSeed.entries()) {
          const meta = databaseMeta[dbIndex];
          if (!meta) continue;
          await db.databases.add({
            id: meta.id,
            workspaceId,
            name: def.name,
            description: def.description,
            createdAt: ts,
            updatedAt: ts,
          });
          const fieldNameToId = new Map<string, string>();
          // Select cells store option *ids*, so seeded rows written with labels
          // must be translated or they render as empty cells.
          const optionLabelToId = new Map<string, Map<string, string>>();
          for (const [fieldIndex, field] of def.fields.entries()) {
            const fieldId = createId();
            fieldNameToId.set(field.name, fieldId);
            meta.fieldIds.push(fieldId);
            const options = (field.options ?? []).map((option) => ({ id: createId(), ...option }));
            if (field.type === 'select') {
              optionLabelToId.set(field.name, new Map(options.map((option) => [option.label, option.id])));
            }
            await db.fields.add({
              id: fieldId,
              databaseId: meta.id,
              workspaceId,
              name: field.name,
              type: field.type,
              options,
              position: fieldIndex,
              createdAt: ts,
              updatedAt: ts,
            });
          }
          for (const row of def.rows) {
            const values: DatabaseRecord['values'] = {};
            for (const [name, rawValue] of Object.entries(row)) {
              const fieldId = fieldNameToId.get(name);
              if (!fieldId) continue;
              const optionMap = optionLabelToId.get(name);
              values[fieldId] =
                optionMap && typeof rawValue === 'string' ? (optionMap.get(rawValue) ?? rawValue) : rawValue;
            }
            await db.records.add({
              id: createId(),
              databaseId: meta.id,
              workspaceId,
              values,
              createdAt: ts,
              updatedAt: ts,
            });
          }
        }

        for (const project of projectsSeed) {
          const projectId = createId();
          await db.projects.add({
            id: projectId,
            workspaceId,
            name: project.name,
            description: project.description,
            dueDate: project.dueDate,
            createdAt: ts,
            updatedAt: ts,
          });
          const counters: Record<string, number> = { todo: 0, 'in-progress': 0, done: 0 };
          for (const task of project.tasks) {
            const position = counters[task.status] ?? 0;
            counters[task.status] = position + 1;
            await db.tasks.add({
              ...task,
              id: createId(),
              projectId,
              workspaceId,
              position,
              subtasks: task.subtasks ?? [],
              createdAt: ts,
              updatedAt: ts,
            });
          }
        }
      },
    ),
  );

  return workspaceId;
}
