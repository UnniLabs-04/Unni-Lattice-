/**
 * Built-in starter templates.
 *
 * These are plain data — no seeded ids and no side effects — so the gallery can
 * render instantly and the creation service stays the only thing that writes.
 */
import type { FieldType, Priority, SelectOption, TaskStatus } from '@/types/models';

export interface TemplateField {
  name: string;
  type: FieldType;
  options?: SelectOption[];
}

export interface TemplateRow {
  /** Field name → display value. Select values are matched by label. */
  [fieldName: string]: string | number | boolean;
}

export interface DatabaseTemplate {
  kind: 'database';
  id: string;
  name: string;
  description: string;
  tags: string[];
  fields: TemplateField[];
  rows: TemplateRow[];
}

export interface DocumentTemplate {
  kind: 'document';
  id: string;
  name: string;
  description: string;
  tags: string[];
  title: string;
  content: string;
}

export interface ProjectTemplate {
  kind: 'project';
  id: string;
  name: string;
  description: string;
  tags: string[];
  projectName: string;
  projectDescription: string;
  tasks: Array<{
    title: string;
    description?: string;
    status: TaskStatus;
    priority: Priority;
  }>;
}

export type Template = DocumentTemplate | DatabaseTemplate | ProjectTemplate;

export const TEMPLATES: Template[] = [
  /* ---------------------------------------------------------------- Documents */
  {
    kind: 'document',
    id: 'doc-meeting-notes',
    name: 'Meeting notes',
    description: 'Agenda, decisions and action items in a repeatable structure.',
    tags: ['Writing'],
    title: 'Meeting notes',
    content: [
      '<h1>Meeting notes</h1>',
      '<p><strong>Date:</strong> &nbsp; <strong>Attendees:</strong></p>',
      '<h2>Agenda</h2>',
      '<ul><li>Item one</li><li>Item two</li></ul>',
      '<h2>Decisions</h2>',
      '<ul><li>What we agreed, and why.</li></ul>',
      '<h2>Action items</h2>',
      '<ul><li><strong>Owner</strong> — task, due date</li></ul>',
      '<h2>Notes</h2>',
      '<p></p>',
    ].join(''),
  },
  {
    kind: 'document',
    id: 'doc-project-brief',
    name: 'Project brief',
    description: 'Problem, scope and success criteria on one page.',
    tags: ['Writing', 'Planning'],
    title: 'Project brief',
    content: [
      '<h1>Project brief</h1>',
      '<h2>Problem</h2>',
      '<p>What is broken or missing today?</p>',
      '<h2>Approach</h2>',
      '<p>How will we address it?</p>',
      '<h2>Scope</h2>',
      '<ul><li><strong>In scope</strong></li><li><strong>Out of scope</strong></li></ul>',
      '<h2>Success criteria</h2>',
      '<ol><li>A measurable outcome.</li></ol>',
      '<h2>Risks</h2>',
      '<p></p>',
    ].join(''),
  },
  {
    kind: 'document',
    id: 'doc-weekly-review',
    name: 'Weekly review',
    description: 'Reflect on the week and set the next one.',
    tags: ['Writing', 'Habits'],
    title: 'Weekly review',
    content: [
      '<h1>Weekly review</h1>',
      '<h2>What went well</h2><ul><li></li></ul>',
      '<h2>What stalled</h2><ul><li></li></ul>',
      '<h2>Lessons</h2><p></p>',
      '<h2>Next week’s focus</h2><ol><li></li></ol>',
    ].join(''),
  },

  /* ---------------------------------------------------------------- Databases */
  {
    kind: 'database',
    id: 'db-tasks',
    name: 'Task tracker',
    description: 'A lightweight table for work items with owners and due dates.',
    tags: ['Planning'],
    fields: [
      { name: 'Task', type: 'text' },
      { name: 'Owner', type: 'text' },
      {
        name: 'Status',
        type: 'select',
        options: [
          { id: 'open', label: 'Open', color: 'info' },
          { id: 'doing', label: 'In progress', color: 'warn' },
          { id: 'done', label: 'Done', color: 'success' },
        ],
      },
      { name: 'Due', type: 'date' },
      { name: 'Blocked', type: 'checkbox' },
    ],
    rows: [
      { Task: 'Draft the release notes', Owner: 'Alan', Status: 'In progress', Blocked: false },
      { Task: 'Review pricing copy', Owner: 'Alan', Status: 'Open', Blocked: true },
    ],
  },
  {
    kind: 'database',
    id: 'db-crm',
    name: 'Contacts',
    description: 'People and companies you work with.',
    tags: ['Business'],
    fields: [
      { name: 'Name', type: 'text' },
      { name: 'Company', type: 'text' },
      {
        name: 'Relationship',
        type: 'select',
        options: [
          { id: 'customer', label: 'Customer', color: 'success' },
          { id: 'prospect', label: 'Prospect', color: 'info' },
          { id: 'partner', label: 'Partner', color: 'accent' },
        ],
      },
      { name: 'Last contact', type: 'date' },
      { name: 'Follow up', type: 'checkbox' },
    ],
    rows: [
      { Name: 'Example contact', Company: 'Example Ltd', Relationship: 'Prospect', 'Follow up': true },
    ],
  },
  {
    kind: 'database',
    id: 'db-inventory',
    name: 'Inventory',
    description: 'Track quantities and reorder points.',
    tags: ['Business', 'Operations'],
    fields: [
      { name: 'Item', type: 'text' },
      { name: 'Quantity', type: 'number' },
      { name: 'Reorder at', type: 'number' },
      { name: 'Restocked', type: 'date' },
      { name: 'Discontinued', type: 'checkbox' },
    ],
    rows: [{ Item: 'Sample item', Quantity: 12, 'Reorder at': 5, Discontinued: false }],
  },

  /* ----------------------------------------------------------------- Projects */
  {
    kind: 'project',
    id: 'proj-sprint',
    name: 'Two-week sprint',
    description: 'A committable set of tasks across the three board columns.',
    tags: ['Planning'],
    projectName: 'Sprint',
    projectDescription: 'Two-week delivery cycle.',
    tasks: [
      { title: 'Agree sprint goal', status: 'done', priority: 'high' },
      { title: 'Break down the biggest risk', status: 'in-progress', priority: 'high' },
      { title: 'Schedule review with stakeholders', status: 'todo', priority: 'medium' },
      { title: 'Write the demo script', status: 'todo', priority: 'low' },
    ],
  },
  {
    kind: 'project',
    id: 'proj-launch',
    name: 'Product launch',
    description: 'Everything needed to ship and announce a release.',
    tags: ['Planning', 'Marketing'],
    projectName: 'Launch',
    projectDescription: 'Coordinate the release end to end.',
    tasks: [
      { title: 'Write launch checklist', status: 'todo', priority: 'high' },
      { title: 'Prepare support documentation', status: 'todo', priority: 'medium' },
      { title: 'Draft announcement post', status: 'in-progress', priority: 'medium' },
      { title: 'Finalise changelog', status: 'done', priority: 'low' },
    ],
  },
];

/** Templates filtered by tab; `all` returns everything. */
export function templatesFor(kind: Template['kind'] | 'all'): Template[] {
  return kind === 'all' ? TEMPLATES : TEMPLATES.filter((template) => template.kind === kind);
}