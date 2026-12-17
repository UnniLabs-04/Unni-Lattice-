import type {
  DatabaseDef,
  DatabaseField,
  DatabaseRecord,
  Document,
  Project,
  Task,
  Workspace,
} from './models';

/** File format version — bump when the shape changes in a breaking way. */
export const EXPORT_FORMAT = 'lattice.workspace';
export const EXPORT_VERSION = 1;

/** Payload written to (and accepted from) a `.lattice.json` file. */
export interface WorkspaceBundle {
  format: typeof EXPORT_FORMAT;
  version: number;
  exportedAt: string;
  workspace: Workspace;
  documents: Document[];
  databases: DatabaseDef[];
  fields: DatabaseField[];
  records: DatabaseRecord[];
  projects: Project[];
  tasks: Task[];
}

export interface ImportSummary {
  workspace: Workspace;
  documents: number;
  databases: number;
  records: number;
  projects: number;
  tasks: number;
}

export type ImportResult =
  | { ok: true; summary: ImportSummary }
  | { ok: false; errors: string[] };
