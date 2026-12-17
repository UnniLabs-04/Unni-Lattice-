import type { ID } from './models';

export type SearchResultType = 'document' | 'database' | 'record' | 'project' | 'task';

export interface SearchResult {
  /** Deterministic unique key, e.g. `document:abc`. */
  key: string;
  type: SearchResultType;
  id: ID;
  title: string;
  snippet: string;
  /** Route target for the result. */
  href: string;
  score: number;
  updatedAt: string;
  /** Extra context line (database name, project name …). */
  context: string;
}
