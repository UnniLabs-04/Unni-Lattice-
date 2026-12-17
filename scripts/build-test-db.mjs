/**
 * Bundles the IndexedDB data access layer for Node. The test file installs
 * `fake-indexeddb` before importing this, so the real Dexie schema and the real
 * repository code run — no mock of our own persistence logic.
 */
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const outfile = resolve('tests/.build/db.mjs');
mkdirSync(dirname(outfile), { recursive: true });

const src = (path) => resolve(path).replace(/\\/g, '/');

const result = await build({
  stdin: {
    contents: `
      export { db } from '${src('src/database/db.ts')}';
      export { workspacesRepo, documentsRepo, databasesRepo, fieldsRepo, recordsRepo, projectsRepo, tasksRepo, preferencesRepo } from '${src('src/database/repositories.ts')}';
      export { buildWorkspaceBundle, importWorkspaceBundle } from '${src('src/services/transferService.ts')}';
      export { TEMPLATES, templatesFor } from '${src('src/features/templates/templates.ts')}';
      export { applyTemplate } from '${src('src/features/templates/applyTemplate.ts')}';
    `,
    resolveDir: resolve('.'),
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node18',
  write: false,
  logLevel: 'silent',
  alias: { '@': resolve('src') },
});

writeFileSync(outfile, result.outputFiles[0].text);
console.log(`Bundled persistence layer → ${outfile}`);