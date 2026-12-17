import type { WorkspaceSnapshot } from '@/database/repositories';
import type { SearchResult, SearchResultType } from '@/types/search';
import { TASK_STATUS_LABELS } from '@/types/models';

/**
 * In-memory search over a workspace snapshot. Snapshots are small (a personal
 * workspace is normally < 10k rows), so a scoring pass over them is faster and
 * simpler than maintaining a secondary index — and it keeps the data layer
 * free of search concerns. A future full-text index can be swapped in behind
 * this same function signature.
 */

const TYPE_WEIGHT: Record<SearchResultType, number> = {
  document: 1,
  project: 0.95,
  database: 0.9,
  task: 0.85,
  record: 0.8,
};

function normalize(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

function tokenScore(haystack: string, tokens: string[]): number {
  const text = normalize(haystack);
  if (!text) return 0;
  let score = 0;
  for (const token of tokens) {
    const index = text.indexOf(token);
    if (index === -1) return 0;
    // Reward prefix matches and frequent occurrences lightly.
    score += index === 0 || text[index - 1] === ' ' ? 3 : 1.5;
    const occurrences = text.split(token).length - 1;
    score += Math.min(occurrences - 1, 3) * 0.25;
  }
  return score / tokens.length;
}

function snippetFor(text: string, tokens: string[], length = 150): string {
  const normalized = normalize(text);
  if (!normalized) return '';
  let bestIndex = -1;
  for (const token of tokens) {
    const idx = normalized.indexOf(token);
    if (idx !== -1 && (bestIndex === -1 || idx < bestIndex)) bestIndex = idx;
  }
  if (bestIndex === -1) return text.slice(0, length).trim();
  const start = Math.max(0, bestIndex - 40);
  const slice = text.slice(start, start + length).trim();
  return `${start > 0 ? '…' : ''}${slice}${start + length < text.length ? '…' : ''}`;
}

function fieldCellToString(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'Checked' : 'Unchecked';
  if (typeof value === 'number') return String(value);
  return String(value);
}

export interface SearchOptions {
  limitPerType?: number;
  maxTotal?: number;
}

export function searchWorkspace(
  snapshot: WorkspaceSnapshot | null,
  query: string,
  options: SearchOptions = {},
): SearchResult[] {
  const trimmed = query.trim();
  if (!snapshot || trimmed.length === 0) return [];
  const tokens = normalize(trimmed).split(' ').filter(Boolean);
  if (tokens.length === 0) return [];

  const limitPerType = options.limitPerType ?? 6;
  const maxTotal = options.maxTotal ?? 30;
  const results: SearchResult[] = [];
  const ws = snapshot.workspace.id;

  const push = (result: Omit<SearchResult, 'score'>, titleText: string, bodyText: string) => {
    const titleScore = tokenScore(titleText, tokens);
    const bodyScore = tokenScore(bodyText, tokens);
    if (titleScore === 0 && bodyScore === 0) return;
    results.push({
      ...result,
      score: titleScore * 2 + bodyScore,
    });
  };

  for (const doc of snapshot.documents) {
    push(
      {
        key: `document:${doc.id}`,
        type: 'document',
        id: doc.id,
        title: doc.title,
        snippet: snippetFor(doc.plainText || doc.content, tokens),
        href: `/w/${ws}/documents/${doc.id}`,
        updatedAt: doc.updatedAt,
        context: 'Document',
      },
      doc.title,
      doc.plainText,
    );
  }

  for (const project of snapshot.projects) {
    push(
      {
        key: `project:${project.id}`,
        type: 'project',
        id: project.id,
        title: project.name,
        snippet: snippetFor(project.description, tokens) || 'Project board',
        href: `/w/${ws}/projects/${project.id}`,
        updatedAt: project.updatedAt,
        context: 'Project',
      },
      project.name,
      project.description,
    );
  }

  const projectsById = new Map(snapshot.projects.map((project) => [project.id, project]));

  for (const task of snapshot.tasks) {
    const project = projectsById.get(task.projectId);
    push(
      {
        key: `task:${task.id}`,
        type: 'task',
        id: task.id,
        title: task.title,
        snippet:
          snippetFor(task.description, tokens) ||
          `${TASK_STATUS_LABELS[task.status]}${project ? ` · ${project.name}` : ''}`,
        href: `/w/${ws}/projects/${task.projectId}?task=${task.id}`,
        updatedAt: task.updatedAt,
        context: project ? `Task · ${project.name}` : 'Task',
      },
      task.title,
      `${task.description} ${project?.name ?? ''}`,
    );
  }

  const databasesById = new Map(snapshot.databases.map((def) => [def.id, def]));

  for (const def of snapshot.databases) {
    push(
      {
        key: `database:${def.id}`,
        type: 'database',
        id: def.id,
        title: def.name,
        snippet: snippetFor(def.description, tokens) || 'Custom database',
        href: `/w/${ws}/databases/${def.id}`,
        updatedAt: def.updatedAt,
        context: 'Database',
      },
      def.name,
      def.description,
    );
  }

  const fieldsByDatabase = new Map<string, typeof snapshot.fields>();
  for (const field of snapshot.fields) {
    const list = fieldsByDatabase.get(field.databaseId);
    if (list) list.push(field);
    else fieldsByDatabase.set(field.databaseId, [field]);
  }

  for (const record of snapshot.records) {
    const def = databasesById.get(record.databaseId);
    if (!def) continue;
    const fields = fieldsByDatabase.get(def.id) ?? [];
    const cells = fields.map((field) => {
      const raw = record.values[field.id];
      if (field.type === 'select' && typeof raw === 'string') {
        return field.options.find((option) => option.id === raw)?.label ?? raw;
      }
      return fieldCellToString(raw);
    });
    const flat = cells.filter(Boolean).join(' · ');
    const primary = fields[0] ? fieldCellToString(record.values[fields[0].id]) : '';
    const title = primary || cells.find(Boolean) || 'Untitled record';
    push(
      {
        key: `record:${record.id}`,
        type: 'record',
        id: record.id,
        title,
        snippet: snippetFor(flat, tokens) || def.name,
        href: `/w/${ws}/databases/${def.id}?record=${record.id}`,
        updatedAt: record.updatedAt,
        context: `Record · ${def.name}`,
      },
      title,
      `${flat} ${def.name}`,
    );
  }

  const byType = new Map<SearchResultType, SearchResult[]>();
  for (const result of results) {
    const bucket = byType.get(result.type);
    if (bucket) bucket.push(result);
    else byType.set(result.type, [result]);
  }

  const capped: SearchResult[] = [];
  for (const [, bucket] of byType) {
    bucket.sort((a, b) => b.score - a.score || b.updatedAt.localeCompare(a.updatedAt));
    capped.push(...bucket.slice(0, limitPerType));
  }

  return capped
    .sort((a, b) => b.score * TYPE_WEIGHT[b.type] - a.score * TYPE_WEIGHT[a.type])
    .slice(0, maxTotal);
}
