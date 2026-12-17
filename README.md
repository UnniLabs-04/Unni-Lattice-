# LATTICE

A local-first workspace for documents, custom databases and project boards.
Everything lives in your browser's IndexedDB — no account, no server, no network
calls. Close the tab and your work is still there when you come back.

![LATTICE](docs/screenshot.png)

**Website: [unnilattice.site.je](https://unnilattice.site.je)** — built by **[UnniLabs](https://unnilabs.site.je)**, founded by **Alan**.

---

## Quick start

```bash
npm install
npm run dev      # http://localhost:5173
```

The first launch seeds a sample workspace ("Northwind Studio") with documents, a
content-pipeline database and a product-launch board, so the app is explorable
immediately.

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Type-check (`tsc -b`) then production build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | TypeScript project build, **no emit** (never writes into `src/`) |
| `npm test` | Bundles the pure logic, then runs all tests via `node --test` |

Requirements: Node 18+, and a browser with IndexedDB (every current browser).

---

## What it does

### Workspaces
Create, rename and delete workspaces from the workspace switcher or Settings →
Workspaces. Each workspace owns its own documents, databases and projects, and
deleting one cascades to every child row in a single IndexedDB transaction.
Destructive actions always go through a confirmation dialog.

### Documents
A rich-text editor over `contenteditable` with headings, paragraphs, bold,
italic, strikethrough, bullet and numbered lists, quotes, inline code and links.
Changes autosave (debounced) and the header shows a live *Saving → Saved* state.
Content is sanitised on the way **into** storage, so an imported or pasted
`<script>` can never execute.

**Pinning.** Any document can be pinned from its card or the editor header.
Pinned documents sort above everything else in the library, carry a badge, gain a
dedicated *Pinned* panel on the dashboard, and are marked in Recent documents.
Pin toggles are kept out of the `updatedAt` timestamp, so pinning never reorders
your "recently edited" list.

### Databases
A table builder with five field types — text, number, date, checkbox and select
(with coloured options). Add and rename fields, reorder them, add/delete rows,
sort by one or more fields, and filter with type-aware operators
(contains / is / is after / is checked …). Cells commit on blur or `Enter`.

### Projects
A Kanban board with **To Do / In Progress / Done**. Tasks carry a title,
description, due date and priority, and can be moved between columns from a
per-card menu (or created directly into a column). Each project shows completion
progress.

**Checklists.** Every task can hold an ordered checklist. Steps are added,
ticked and removed inside the task dialog with a live `done/total` counter; the
Kanban card then shows a `2/3` badge plus a progress bar, and turns green when
the last step is ticked.

### Global search
`⌘K` / `Ctrl+K` from anywhere. Searches document content, project names, task
titles/descriptions and database records, groups results by type, and opens the
matching record with the row highlighted. Arrow keys + `Enter` to navigate.

### Import & export
Export a workspace to a single JSON file and import it back later. Imports are
validated **in full before any write**, and the write is one atomic transaction,
so a malformed file can never partially apply. Every import gets fresh ids and is
appended — it never overwrites existing data.

### Settings
Workspace details, theme (dark/light), per-workspace data export, a JSON import,
and an About panel crediting UnniLabs and its founder, Alan.

### Templates
A gallery of starter structures, reachable from the sidebar or the dashboard:
meeting notes, a project brief, a weekly review, a task tracker, a contacts
table, an inventory table, a sprint and a product-launch board. Templates are
copied into the workspace through the normal repositories — they inherit the
same sanitising and validation as hand-made content, and editing a copy never
touches the original.

### Document export
Any document can be exported as **Markdown** (headings, lists, links, quotes,
code and emphasis all convert; `•` markers become real `-` / `1.` lists) or sent
to **print / Save as PDF** with a print stylesheet that drops the app chrome and
keeps headings with their content.

### Board filters
A project board can be filtered by free text, by priority, by *overdue only*,
and completed tasks can be hidden. Filters compose, and an empty result offers a
single click to clear them all.

### Keyboard shortcuts
A complete shortcut sheet is available from the sidebar or with `Ctrl` + `/`.
`Ctrl` + `K` opens search from anywhere.

---

## Architecture

```
src/
├── components/
│   ├── brand/          Logo + wordmark (inline SVG, no image assets)
│   └── ui/             Button, Modal, Field, Badge, EmptyState, Spinner…
├── database/
│   ├── db.ts           Dexie schema, `withStorage` error wrapper
│   ├── repositories.ts The only place that touches Dexie
│   ├── validation.ts   Runtime validation for every untrusted payload
│   └── seed.ts         First-launch sample content
├── features/           Feature UI + feature-local logic
│   ├── dashboard/  documents/  databases/  projects/  search/  workspaces/
├── hooks/              Preferences, workspaces, workspace data, toast, dialogs
├── layouts/            AppLayout — sidebar, top bar, mobile nav
├── pages/              One file per route
├── services/           transfer (import/export), search, sync extension point
├── types/              Data models + the export bundle format
└── utils/              dates, text/sanitising, ids, classnames
```

**The rule that keeps it maintainable:** UI components never import Dexie. They
call a repository in `database/repositories.ts`, which is the single boundary for
persistence. That is what makes storage changes (or a future remote backend) a
one-file change instead of a codebase-wide one.

### Data models

`Workspace`, `Document`, `DatabaseDef`, `DatabaseField`, `DatabaseRecord`,
`Project`, `Task` and `UserPreferences` are all defined in `src/types/models.ts`.
Every entity carries a stable `crypto.randomUUID()` id, `createdAt` / `updatedAt`
ISO timestamps, and a `workspaceId` for scoping. Records store field values in a
`values` map keyed by field id, so renaming a field never rewrites rows.

### Extension points (deliberately out of scope for this MVP)

- `services/sync.ts` — the seam for realtime collaboration / CRDT sync. Local
  writes already funnel through one place, so a sync adapter can observe them.
- Export bundles are versioned (`EXPORT_VERSION`) and validated, which is also
  the migration path for data moving between devices.
- There is no automation engine, plugin marketplace or cloud storage, and none is
  claimed. Those are designs, not features.

---

## Data & error handling

- All persistence goes through `withStorage()`, which converts DOM exceptions
  into `StorageError`s with human messages. A full quota is reported as
  "Local storage is full — export your data and remove unused workspaces."
- If IndexedDB is unavailable (hardened/private browser), the app still loads and
  reports the failure rather than showing a blank screen.
- Imported JSON is validated structurally *and* referentially (a field pointing at
  a missing database, a task pointing at a missing project) before any write.
- Editor HTML and imported HTML are sanitised with an allow-list that drops
  `<script>`/`<style>` bodies and rewrites `javascript:` links.

---

## Tests

`npm test` runs 88 assertions via Node's built-in runner, in two layers:

1. **`tests/logic.test.mjs`** — pure logic: bundle validation and referential
   integrity, HTML sanitising, text/date helpers, filter and sort behaviour.
2. **`tests/persistence.test.mjs`** — the *real* Dexie schema and repositories,
   running against an IndexedDB implementation in Node (`fake-indexeddb`):
   workspace CRUD, cascade deletes, cross-reload persistence, field/value
   integrity, task status moves, and a full export → import round-trip proving
   the source workspace is untouched.

Both layers import the actual application modules (bundled with esbuild into
`tests/.build/`), so the tests cannot drift from the shipped code. The two bugs
this suite caught — select seed values stored as labels instead of option ids,
and sanitising that stripped `<script>` tags but left their code as visible text
— are covered by regression tests.

---

## Design notes

Dark-first charcoal UI (`#0d0e11`), one restrained violet accent, hairline
borders and generous spacing. Fonts are system stacks, icons are inline SVG via
`lucide-react`, and there are no web fonts, image assets or animation libraries —
the whole thing is a fraction of a megabyte and runs comfortably on integrated
graphics. Transitions are limited to colour/opacity at ~120 ms.

Accessibility: dialog focus trapping and `Esc` to close, visible focus rings,
`aria-pressed` on toggles, labelled icon buttons, and a skip-free tab order.

---

## Hosting

LATTICE is a static site — no server, no database, no API. After `npm run build`
the `dist/` folder is the whole deployable artefact.

**The one requirement:** an SPA fallback, because routes like
`/w/<id>/documents` are real URLs. Two files already ship in `public/`, so Vite
copies them to the site root automatically:

- `public/_redirects` — Cloudflare Pages, Netlify
- `public/.htaccess` — Apache / cPanel / InfinityFree

| Host | Setup |
| --- | --- |
| **Cloudflare Pages** | Connect the repo → build `npm run build`, output `dist`. Unlimited bandwidth, no card. |
| **Netlify** | Same build settings, or drag `dist` onto app.netlify.com/drop. |
| **Vercel** | Framework preset Vite; add `vercel.json` with a rewrite to `/index.html`. |
| **InfinityFree / cPanel** | Upload the *contents* of `dist` into `htdocs`. `.htaccess` is included. |
| **GitHub Pages** | Needs `base: '/repo-name/'` in `vite.config.ts` and a copy of `index.html` as `404.html`. |

Verify the production build locally before deploying:

```bash
npm run build
npm run preview          # http://localhost:4173
```

Then open a deep link directly, e.g. `http://localhost:4173/w/test/documents` —
if the app mounts instead of 404ing, the fallback is configured correctly.

**Note on data:** IndexedDB is scoped per origin, so `localhost` and your deployed
domain have separate databases. Move data between them with **Settings → Export /
Import**. Each visitor gets their own private workspace — that is the local-first
design, not a missing feature.

---

## Credits

LATTICE was built by **UnniLabs** ([unnilabs.site.je](https://unnilabs.site.je)), founded by **Alan**.

- **Product site:** [unnilattice.site.je](https://unnilattice.site.je)
- **Company site:** [unnilabs.site.je](https://unnilabs.site.je)

© 2026 UnniLabs. All rights reserved.

---

## Version

`0.10.0` — see the About panel in Settings.
