/**
 * Bundles the pure, browser-independent modules (validation, record view logic,
 * text and date utilities) into ESM so the Node test runner can exercise the
 * exact code the app ships. IndexedDB-backed repositories are exercised in the
 * browser instead because they require a real IndexedDB implementation.
 */
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const outfile = resolve('tests/.build/logic.mjs');
mkdirSync(dirname(outfile), { recursive: true });

const src = (path) => resolve(path).replace(/\\/g, '/');

const result = await build({
  stdin: {
    contents: `
      export { validateBundle, validateWorkspaceName, validateTitle, isRecordObject } from '${src('src/database/validation.ts')}';
      export { applyFilters, applySorts, recordLabel } from '${src('src/features/databases/recordView.ts')}';
      export { cleanText, htmlToPlainText, sanitizeHtml, escapeHtml, decodeEntities } from '${src('src/utils/text.ts')}';
      export { htmlToMarkdown, toFileName } from '${src('src/utils/markdown.ts')}';
      export { isValidDateString, daysFromToday, formatDueDate, isOverdue } from '${src('src/utils/date.ts')}';
      export { createId, nowIso } from '${src('src/utils/id.ts')}';
      export { EXPORT_FORMAT, EXPORT_VERSION } from '${src('src/types/transfer.ts')}';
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
console.log(`Bundled logic → ${outfile}`);