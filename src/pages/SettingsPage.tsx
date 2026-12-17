import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  Download,
  Info,
  Keyboard,
  Monitor,
  Moon,
  Pencil,
  Plus,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextArea, TextInput } from '@/components/ui/Field';
import { LatticeMark } from '@/components/brand/Logo';
import { useWorkspaces } from '@/hooks/useWorkspaces';
import { usePreferences } from '@/hooks/usePreferences';
import { useToast } from '@/hooks/useToast';
import { exportWorkspace, importWorkspaceBundle, readBundleFile } from '@/services/transferService';
import {
  APP_AUTHOR,
  APP_COPYRIGHT_YEAR,
  APP_FOUNDER,
  APP_VERSION,
} from '@/config';
import { validateBundle, validateWorkspaceName } from '@/database/validation';
import type { ImportSummary, WorkspaceBundle } from '@/types/transfer';
import type { ThemeMode, Workspace } from '@/types/models';
import { formatRelative } from '@/utils/date';
import { cn } from '@/utils/cn';

type Section = 'workspace' | 'appearance' | 'data' | 'about';

const SECTIONS: Array<{ key: Section; label: string }> = [
  { key: 'workspace', label: 'Workspace' },
  { key: 'appearance', label: 'Appearance' },
  { key: 'data', label: 'Data' },
  { key: 'about', label: 'About' },
];

export function SettingsPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const {
    workspaces,
    activeWorkspace,
    createWorkspace,
    renameWorkspace,
    deleteWorkspace,
    setActiveWorkspace,
    refresh,
  } = useWorkspaces();
  const { preferences, update, setTheme } = usePreferences();
  const toast = useToast();
  const navigate = useNavigate();
  const [section, setSection] = useState<Section>('workspace');
  const [createOpen, setCreateOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<Workspace | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Workspace | null>(null);
  const [importPreview, setImportPreview] = useState<WorkspaceBundle | null>(null);
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const [importErrors, setImportErrors] = useState<string[] | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const current = workspaces.find((workspace) => workspace.id === workspaceId) ?? activeWorkspace;

  const handleExport = async () => {
    if (!current) return;
    setExportBusy(true);
    try {
      const result = await exportWorkspace(current.id);
      toast.success(`Exported ${result.fileName} (${Math.max(1, Math.round(result.bytes / 1024))} KB).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExportBusy(false);
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setImportErrors(null);
    setImportSummary(null);
    setImportPreview(null);
    try {
      const raw = await readBundleFile(file);
      const validation = validateBundle(raw);
      if (!validation.ok) {
        setImportErrors(validation.errors);
        return;
      }
      setImportPreview(validation.value);
    } catch (err) {
      setImportErrors([err instanceof Error ? err.message : 'Could not read that file.']);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const confirmImport = async () => {
    if (!importPreview) return;
    setImportBusy(true);
    const result = await importWorkspaceBundle(importPreview);
    setImportBusy(false);
    if (!result.ok) {
      setImportPreview(null);
      setImportErrors(result.errors);
      return;
    }
    setImportPreview(null);
    setImportSummary(result.summary);
    await refreshWorkspacesAfterImport(result.summary.workspace.id);
    toast.success(`Imported “${result.summary.workspace.name}”.`);
  };

  const refreshWorkspacesAfterImport = async (newId: string) => {
    await refresh();
    setActiveWorkspace(newId);
    navigate(`/w/${newId}`);
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Preferences"
        title="Settings"
        subtitle="Workspace details, appearance and local data — everything stored on this device."
      />

      <div className="grid gap-5 lg:grid-cols-[180px_1fr]">
        <nav aria-label="Settings sections" className="flex gap-1 overflow-x-auto no-scrollbar lg:flex-col">
          {SECTIONS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setSection(item.key)}
              aria-current={section === item.key ? 'page' : undefined}
              className={cn(
                'shrink-0 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors lg:w-full',
                section === item.key ? 'bg-raised text-ink' : 'text-muted hover:bg-raised/60 hover:text-ink',
              )}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="min-w-0 space-y-5">
          {section === 'workspace' ? (
            <>
              <Panel title="Workspaces" description="Each workspace keeps its own documents, databases and projects.">
                <ul className="divide-y divide-line">
                  {workspaces.map((workspace) => {
                    const isActive = workspace.id === current?.id;
                    return (
                      <li key={workspace.id} className="flex flex-wrap items-center gap-2 py-2.5 first:pt-0 last:pb-0">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-raised text-[14px] text-accent">
                          {workspace.icon}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-[13.5px] font-medium text-ink">{workspace.name}</p>
                            {isActive ? <Check size={13} className="shrink-0 text-accent" aria-label="current" /> : null}
                          </div>
                          <p className="truncate text-[11.5px] text-faint">
                            {workspace.description || 'No description'} · updated {formatRelative(workspace.updatedAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          {!isActive ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setActiveWorkspace(workspace.id);
                                navigate(`/w/${workspace.id}`);
                              }}
                            >
                              Switch
                            </Button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => setRenameTarget(workspace)}
                            className="icon-btn h-7 w-7"
                            aria-label={`Rename ${workspace.name}`}
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(workspace)}
                            className="icon-btn h-7 w-7 hover:text-danger"
                            aria-label={`Delete ${workspace.name}`}
                            disabled={workspaces.length <= 1}
                            title={workspaces.length <= 1 ? 'Keep at least one workspace' : 'Delete workspace'}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-3 border-t border-line pt-3">
                  <Button size="sm" variant="secondary" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
                    New workspace
                  </Button>
                </div>
              </Panel>

              {current ? (
                <Panel title="Current workspace" description="Edit the details shown in the sidebar and switcher.">
                  <WorkspaceDetailsForm
                    key={current.id}
                    workspace={current}
                    onSave={async (patch) => {
                      const error = patch.name !== undefined ? validateWorkspaceName(patch.name) : null;
                      if (error) return error;
                      await renameWorkspace(current.id, patch);
                      toast.success('Workspace updated.');
                      return null;
                    }}
                  />
                </Panel>
              ) : null}
            </>
          ) : null}

          {section === 'appearance' ? (
            <>
              <Panel title="Theme" description="Light and dark themes share the same layout and tokens.">
                <div className="grid max-w-md grid-cols-2 gap-2">
                  {(['dark', 'light'] as ThemeMode[]).map((mode) => {
                    const Icon = mode === 'dark' ? Moon : Sun;
                    const active = preferences.theme === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setTheme(mode)}
                        aria-pressed={active}
                        className={cn(
                          'flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors',
                          active
                            ? 'border-accent/55 bg-accent/10'
                            : 'border-line bg-canvas hover:border-line-strong',
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-8 w-8 items-center justify-center rounded-md border',
                            mode === 'dark' ? 'border-line bg-[#131418] text-[#c8c9d2]' : 'border-[#e4e4ea] bg-white text-[#3a3b45]',
                          )}
                        >
                          <Icon size={15} />
                        </span>
                        <span className="flex-1">
                          <span className="block text-[13px] font-medium capitalize text-ink">{mode}</span>
                          <span className="block text-[11px] text-faint">
                            {mode === 'dark' ? 'Deep charcoal' : 'Soft paper'}
                          </span>
                        </span>
                        {active ? <Check size={14} className="text-accent" /> : null}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-faint">
                  <Monitor size={12} /> Your choice is saved locally and restored on launch.
                </p>
              </Panel>

              <Panel title="Layout" description="Tune the sidebar and editor for your screen.">
                <div className="space-y-3">
                  <label className="flex items-center justify-between gap-3">
                    <span>
                      <span className="block text-[13px] font-medium text-ink">Collapsed sidebar</span>
                      <span className="block text-[11.5px] text-faint">Icon-only navigation on desktop screens.</span>
                    </span>
                    <ToggleSwitch
                      checked={preferences.sidebarCollapsed}
                      onChange={(checked) => void update({ sidebarCollapsed: checked })}
                      label="Collapsed sidebar"
                    />
                  </label>
                  <div className="divider" />
                  <div className="flex items-center justify-between gap-3">
                    <span>
                      <span className="block text-[13px] font-medium text-ink">Editor width</span>
                      <span className="block text-[11.5px] text-faint">Reading measure for documents.</span>
                    </span>
                    <div className="inline-flex rounded-lg border border-line bg-canvas p-0.5">
                      {(['compact', 'comfortable'] as const).map((size) => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => void update({ editorFontSize: size })}
                          aria-pressed={preferences.editorFontSize === size}
                          className={cn(
                            'rounded-md px-2.5 py-1 text-[12px] font-medium capitalize transition-colors',
                            preferences.editorFontSize === size ? 'bg-raised text-ink' : 'text-muted hover:text-ink',
                          )}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </Panel>

              <Panel title="Keyboard shortcuts" description="Available anywhere in LATTICE, except while typing.">
                <ul className="grid gap-2 sm:grid-cols-2">
                  {[
                    { keys: ['Ctrl', 'K'], label: 'Search workspace' },
                    { keys: ['Ctrl', 'S'], label: 'Save current document' },
                    { keys: ['Ctrl', 'B'], label: 'Bold (in editor)' },
                    { keys: ['Ctrl', 'I'], label: 'Italic (in editor)' },
                    { keys: ['Ctrl', 'K'], label: 'Insert link (in editor)' },
                    { keys: ['Esc'], label: 'Close dialogs' },
                  ].map((shortcut, index) => (
                    <li key={`${shortcut.label}-${index}`} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-canvas px-2.5 py-1.5">
                      <span className="flex items-center gap-1.5 text-[12px] text-muted">
                        <Keyboard size={12} className="text-faint" />
                        {shortcut.label}
                      </span>
                      <span className="flex shrink-0 gap-1">
                        {shortcut.keys.map((key) => (
                          <span key={key} className="kbd">
                            {key}
                          </span>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </Panel>
            </>
          ) : null}

          {section === 'data' ? (
            <>
              <Panel
                title="Export workspace"
                description="Download a complete JSON snapshot of the selected workspace, including every document, field and record."
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="primary"
                    icon={<Download size={15} />}
                    onClick={() => void handleExport()}
                    loading={exportBusy}
                    disabled={!current}
                  >
                    Export {current ? `“${current.name}”` : 'workspace'}
                  </Button>
                  <span className="text-[11.5px] text-faint">Saved as .lattice.json</span>
                </div>
              </Panel>

              <Panel
                title="Import workspace"
                description="Import a previously exported file. It is validated before anything is written, and is added as a new workspace."
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(event) => void handleFile(event.target.files?.[0])}
                />
                <div
                  onDragOver={(event) => {
                    event.preventDefault();
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    void handleFile(event.dataTransfer.files?.[0]);
                  }}
                  className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-6 text-center"
                >
                  <Upload size={18} className="text-faint" />
                  <p className="text-[12.5px] text-muted">Drop a .lattice.json file here, or</p>
                  <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
                    Choose file
                  </Button>
                </div>
                {importErrors ? (
                  <div role="alert" className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2">
                    <p className="text-[12.5px] font-medium text-danger">Import blocked — nothing was changed.</p>
                    <ul className="mt-1 list-inside list-disc space-y-0.5 text-[12px] text-danger/90">
                      {importErrors.map((error) => (
                        <li key={error}>{error}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {importSummary ? (
                  <div className="mt-3 rounded-lg border border-success/30 bg-success/[0.07] px-3 py-2 text-[12.5px] text-ink">
                    Imported <span className="font-medium">“{importSummary.workspace.name}”</span>:{' '}
                    {importSummary.documents} documents, {importSummary.databases} databases,{' '}
                    {importSummary.records} records, {importSummary.projects} projects, {importSummary.tasks} tasks.
                  </div>
                ) : null}
              </Panel>

              <Panel title="Storage" description="LATTICE stores everything in IndexedDB on this device. No account, no server.">
                <dl className="grid gap-2 text-[12.5px] sm:grid-cols-2">
                  <div className="rounded-lg border border-line bg-canvas px-3 py-2">
                    <dt className="text-[11px] uppercase tracking-wider text-faint">Workspaces</dt>
                    <dd className="mt-0.5 font-medium text-ink">{workspaces.length}</dd>
                  </div>
                  <div className="rounded-lg border border-line bg-canvas px-3 py-2">
                    <dt className="text-[11px] uppercase tracking-wider text-faint">Engine</dt>
                    <dd className="mt-0.5 font-medium text-ink">IndexedDB · Dexie</dd>
                  </div>
                </dl>
                <p className="mt-2 text-[11.5px] text-faint">
                  Clearing browser site data will remove your workspaces. Export regularly to keep a backup.
                </p>
              </Panel>
            </>
          ) : null}

          {section === 'about' ? (
            <Panel title="About LATTICE" description="A local-first workspace for documents, databases and projects.">
              <div className="flex items-start gap-3.5">
                <LatticeMark size={52} className="shrink-0" />
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold tracking-[0.1em] text-ink">LATTICE</p>
                  <p className="mt-0.5 text-[12px] text-muted">Version {APP_VERSION}</p>
                  <p className="mt-2 max-w-prose text-[12.5px] leading-relaxed text-muted">
                    LATTICE brings writing, structured data and delivery planning into one quiet interface. It runs
                    entirely in your browser and saves to IndexedDB — your data never leaves this device unless you
                    export it.
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-lg border border-line bg-canvas px-3.5 py-3">
                <p className="text-[11px] font-medium uppercase tracking-wider text-faint">Built by</p>
                <p className="mt-1.5 text-[13.5px] font-semibold text-ink">{APP_AUTHOR}</p>
                <p className="mt-0.5 text-[12px] text-muted">
                  Founder · <span className="text-ink">{APP_FOUNDER}</span>
                </p>
              </div>

              <dl className="mt-3 grid gap-2 text-[12.5px] sm:grid-cols-2">
                {[
                  ['Runtime', 'React 18 · TypeScript · Vite'],
                  ['Styling', 'Tailwind CSS · CSS variables'],
                  ['Persistence', 'IndexedDB via Dexie'],
                  ['Icons', 'Lucide'],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-line bg-canvas px-3 py-2">
                    <dt className="text-[11px] uppercase tracking-wider text-faint">{label}</dt>
                    <dd className="mt-0.5 text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-line bg-canvas px-3 py-2 text-[11.5px] leading-relaxed text-muted">
                <Info size={13} className="mt-0.5 shrink-0 text-faint" />
                <p>
                  Collaboration, cloud sync and automation are intentionally out of scope for this build. The data
                  layer exposes extension points for them (<code className="text-[11px] text-ink">services/sync.ts</code>).
                </p>
              </div>
              <p className="mt-4 text-center text-[11px] text-faint">
                © {APP_COPYRIGHT_YEAR} {APP_AUTHOR}. All rights reserved.
              </p>
            </Panel>
          ) : null}
        </div>
      </div>

      <SimpleCreateWorkspaceDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={async (input) => {
          const workspace = await createWorkspace(input);
          navigate(`/w/${workspace.id}`);
        }}
      />

      <RenameWorkspaceDialog
        workspace={renameTarget}
        onClose={() => setRenameTarget(null)}
        onSave={async (patch) => {
          if (!renameTarget) return;
          await renameWorkspace(renameTarget.id, patch);
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Delete workspace?"
        description={
          <>
            <p>
              <span className="font-medium text-ink">“{deleteTarget?.name}”</span> and every document, database,
              record, project and task inside it will be permanently deleted.
            </p>
            <p>Export it first from the Data tab if you want a backup.</p>
          </>
        }
        confirmLabel="Delete workspace"
        onConfirm={async () => {
          if (!deleteTarget) return;
          const wasActive = deleteTarget.id === current?.id;
          await deleteWorkspace(deleteTarget.id);
          toast.success('Workspace deleted.');
          if (wasActive) {
            const remaining = workspaces.find((workspace) => workspace.id !== deleteTarget.id);
            navigate(remaining ? `/w/${remaining.id}` : '/');
          }
        }}
      />

      <Modal
        open={importPreview !== null}
        onClose={() => setImportPreview(null)}
        title="Import workspace?"
        description="Review what will be added. Existing workspaces are not modified."
        locked={importBusy}
        footer={
          <>
            <Button variant="ghost" onClick={() => setImportPreview(null)} disabled={importBusy}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => void confirmImport()} loading={importBusy}>
              Import workspace
            </Button>
          </>
        }
      >
        {importPreview ? (
          <div className="space-y-3">
            <div className="rounded-lg border border-line bg-canvas px-3 py-2">
              <p className="text-[13px] font-medium text-ink">{importPreview.workspace.name}</p>
              <p className="text-[11.5px] text-faint">{importPreview.workspace.description || 'No description'}</p>
            </div>
            <ul className="grid grid-cols-2 gap-2 text-[12.5px]">
              {[
                ['Documents', importPreview.documents.length],
                ['Databases', importPreview.databases.length],
                ['Records', importPreview.records.length],
                ['Projects', importPreview.projects.length],
                ['Tasks', importPreview.tasks.length],
                ['Exported', importPreview.exportedAt.slice(0, 10)],
              ].map(([label, value]) => (
                <li key={String(label)} className="flex items-center justify-between rounded-lg border border-line bg-canvas px-2.5 py-1.5">
                  <span className="text-muted">{label}</span>
                  <span className="font-medium tabular-nums text-ink">{value}</span>
                </li>
              ))}
            </ul>
            <p className="text-[11.5px] text-faint">
              Imported content receives new identifiers so it can safely live alongside your existing data.
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="panel p-4 sm:p-5">
      <h2 className="text-[14px] font-semibold text-ink">{title}</h2>
      {description ? <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{description}</p> : null}
      <div className="mt-3.5">{children}</div>
    </section>
  );
}

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-5 w-9 shrink-0 rounded-full border transition-colors',
        checked ? 'border-accent bg-accent' : 'border-line-strong bg-raised',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-[18px]' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}

function WorkspaceDetailsForm({
  workspace,
  onSave,
}: {
  workspace: Workspace;
  onSave: (patch: { name?: string; description?: string; icon?: string }) => Promise<string | null>;
}) {
  const [name, setName] = useState(workspace.name);
  const [description, setDescription] = useState(workspace.description);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = name !== workspace.name || description !== workspace.description;

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        setBusy(true);
        void onSave({ name, description })
          .then((message) => setError(message))
          .finally(() => setBusy(false));
      }}
    >
      <TextInput label="Name" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
      <TextArea
        label="Description"
        rows={2}
        value={description}
        maxLength={400}
        onChange={(event) => setDescription(event.target.value)}
      />
      {error ? (
        <p role="alert" className="text-[12px] text-danger">
          {error}
        </p>
      ) : null}
      <Button type="submit" variant="primary" size="sm" loading={busy} disabled={!dirty || !name.trim()}>
        Save changes
      </Button>
    </form>
  );
}

function SimpleCreateWorkspaceDialog({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (input: { name: string; description: string; icon: string }) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New workspace"
      size="sm"
      locked={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={busy}
            onClick={async () => {
              const validation = validateWorkspaceName(name);
              if (validation) {
                setError(validation);
                return;
              }
              setBusy(true);
              try {
                await onCreate({ name, description, icon: '◈' });
                setName('');
                setDescription('');
                onClose();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Could not create the workspace.');
              } finally {
                setBusy(false);
              }
            }}
          >
            Create
          </Button>
        </>
      }
    >
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <TextInput
          label="Name"
          autoFocus
          value={name}
          maxLength={80}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
          error={error}
        />
        <TextArea label="Description" rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />
      </form>
    </Modal>
  );
}

function RenameWorkspaceDialog({
  workspace,
  onClose,
  onSave,
}: {
  workspace: Workspace | null;
  onClose: () => void;
  onSave: (patch: { name: string; description: string; icon: string }) => Promise<void>;
}) {
  const [name, setName] = useState(workspace?.name ?? '');
  const [description, setDescription] = useState(workspace?.description ?? '');
  const [icon, setIcon] = useState(workspace?.icon ?? '◈');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const icons = ['◈', '◆', '▣', '◐', '✶', '⬢', '▤', '◭'];

  return (
    <Modal
      open={workspace !== null}
      onClose={onClose}
      title="Edit workspace"
      size="sm"
      locked={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={busy}
            onClick={async () => {
              const validation = validateWorkspaceName(name);
              if (validation) {
                setError(validation);
                return;
              }
              setBusy(true);
              try {
                await onSave({ name, description, icon });
                onClose();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Could not update the workspace.');
              } finally {
                setBusy(false);
              }
            }}
          >
            Save
          </Button>
        </>
      }
    >
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <TextInput
          label="Name"
          autoFocus
          value={name}
          maxLength={80}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
          error={error}
        />
        <TextArea label="Description" rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />
        <div>
          <span className="label">Icon</span>
          <div className="flex flex-wrap gap-1.5">
            {icons.map((candidate) => (
              <button
                key={candidate}
                type="button"
                aria-label={`Use icon ${candidate}`}
                aria-pressed={icon === candidate}
                onClick={() => setIcon(candidate)}
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-lg border text-[14px] transition-colors',
                  icon === candidate
                    ? 'border-accent/60 bg-accent/15 text-accent'
                    : 'border-line bg-canvas text-muted hover:border-line-strong hover:text-ink',
                )}
              >
                {candidate}
              </button>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}
