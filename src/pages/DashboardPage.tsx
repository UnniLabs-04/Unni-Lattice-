import { useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  Database,
  FilePlus2,
  FileText,
  FolderKanban,
  FolderPlus,
  LayoutTemplate,
  Pin,
  Plus,
  Search,
  SquareKanban,
  Table2,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { StatCard } from '@/features/dashboard/StatCard';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { useWorkspaces } from '@/hooks/useWorkspaces';
import { useToast } from '@/hooks/useToast';
import { documentsRepo } from '@/database/repositories';
import { CreateDocumentDialog } from '@/features/documents/CreateDocumentDialog';
import { TemplatesDialog } from '@/features/templates/TemplatesDialog';
import { CreateDatabaseDialog } from '@/features/databases/CreateDatabaseDialog';
import { CreateProjectDialog } from '@/features/projects/CreateProjectDialog';
import { formatDate, formatDueDate, formatRelative, isOverdue } from '@/utils/date';
import { cn } from '@/utils/cn';
import type { AppOutletContext } from '@/layouts/AppLayout';

export function DashboardPage() {
  const { workspaceId: routeWorkspaceId } = useParams<{ workspaceId: string }>();
  const { activeWorkspaceId, activeWorkspace } = useWorkspaces();
  const workspaceId = routeWorkspaceId ?? activeWorkspaceId ?? undefined;
  const { snapshot, loading, error, reload } = useWorkspaceData(workspaceId);
  const toast = useToast();
  const navigate = useNavigate();
  const { openSearch } = useOutletContext<AppOutletContext>();

  const [docDialog, setDocDialog] = useState(false);
  const [dbDialog, setDbDialog] = useState(false);
  const [projectDialog, setProjectDialog] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);

  const stats = useMemo(() => {
    const tasks = snapshot?.tasks ?? [];
    const projects = snapshot?.projects ?? [];
    const activeProjects = projects.filter((project) => {
      const projectTasks = tasks.filter((task) => task.projectId === project.id);
      return projectTasks.length === 0 || projectTasks.some((task) => task.status !== 'done');
    });
    return {
      documents: snapshot?.documents.length ?? 0,
      activeProjects: activeProjects.length,
      pending: tasks.filter((task) => task.status !== 'done').length,
      completed: tasks.filter((task) => task.status === 'done').length,
      records: snapshot?.records.length ?? 0,
    };
  }, [snapshot]);

  const pinnedDocuments = useMemo(
    () => (snapshot?.documents ?? []).filter((doc) => doc.pinned).slice(0, 4),
    [snapshot],
  );

  const recentDocuments = (snapshot?.documents ?? []).slice(0, 5);

  const recentProjects = useMemo(() => {
    const tasks = snapshot?.tasks ?? [];
    return (snapshot?.projects ?? []).slice(0, 4).map((project) => {
      const projectTasks = tasks.filter((task) => task.projectId === project.id);
      const done = projectTasks.filter((task) => task.status === 'done').length;
      return {
        project,
        total: projectTasks.length,
        done,
        percent: projectTasks.length === 0 ? 0 : Math.round((done / projectTasks.length) * 100),
      };
    });
  }, [snapshot]);

  const upcoming = useMemo(() => {
    const tasks = snapshot?.tasks ?? [];
    return tasks
      .filter((task) => task.status !== 'done' && task.dueDate)
      .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''))
      .slice(0, 5);
  }, [snapshot]);

  const quickCreateDocument = async () => {
    if (!workspaceId) return;
    try {
      const doc = await documentsRepo.create({ workspaceId, title: 'Untitled document' });
      toast.success('Document created.');
      navigate(`/w/${workspaceId}/documents/${doc.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create a document.');
    }
  };

  if (!workspaceId) {
    return <EmptyState icon={<FolderPlus size={18} />} title="No workspace selected" description="Create a workspace to get started." />;
  }

  if (loading && !snapshot) return <PageSkeleton />;

  if (error) {
    return (
      <ErrorState
        title="Could not load this workspace"
        message={error.message}
        onRetry={() => void reload()}
      />
    );
  }

  const base = `/w/${workspaceId}`;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const displayName = snapshot?.workspace.name ?? activeWorkspace?.name ?? 'there';

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Overview"
        title={
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span>{greeting},</span>
            <span className="font-normal text-muted">{displayName}</span>
          </span>
        }
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-ink">
              <span className="text-accent">{activeWorkspace?.icon ?? '◈'}</span>
              <span className="font-medium">{snapshot?.workspace.name ?? activeWorkspace?.name}</span>
            </span>
            <span className="text-faint">·</span>
            <span>{stats.documents + (snapshot?.databases.length ?? 0) + (snapshot?.projects.length ?? 0)} items stored locally</span>
          </span>
        }
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Search size={15} />}
              onClick={openSearch}
              className="hidden sm:inline-flex"
            >
              Search
            </Button>
            <Button variant="primary" icon={<Plus size={15} />} onClick={quickCreateDocument}>
              New document
            </Button>
          </>
        }
      />

      <section aria-label="Workspace statistics" className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <StatCard
          label="Documents"
          value={stats.documents}
          icon={<FileText size={14} />}
          to={`${base}/documents`}
          hint={`${stats.records} records`}
        />
        <StatCard
          label="Active projects"
          value={stats.activeProjects}
          icon={<SquareKanban size={14} />}
          to={`${base}/projects`}
          accent
        />
        <StatCard
          label="Pending tasks"
          value={stats.pending}
          icon={<CircleDashed size={14} />}
          to={`${base}/projects`}
        />
        <StatCard
          label="Completed tasks"
          value={stats.completed}
          icon={<CheckCircle2 size={14} />}
          to={`${base}/projects`}
        />
      </section>

      <section aria-label="Quick actions" className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <QuickAction
          icon={<FilePlus2 size={16} />}
          title="Write a document"
          hint="Blank page, autosaved"
          onClick={() => setDocDialog(true)}
        />
        <QuickAction
          icon={<Table2 size={16} />}
          title="Build a database"
          hint="Custom fields and records"
          onClick={() => setDbDialog(true)}
        />
        <QuickAction
          icon={<FolderKanban size={16} />}
          title="Start a project"
          hint="Kanban board with tasks"
          onClick={() => setProjectDialog(true)}
        />
        <QuickAction
          icon={<LayoutTemplate size={16} />}
          title="Use a template"
          hint="Prebuilt docs and tables"
          onClick={() => setTemplatesOpen(true)}
        />
      </section>

      <div className="mt-7 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <section className="panel overflow-hidden" aria-labelledby="recent-documents">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 id="recent-documents" className="section-title">
              Recent documents
            </h2>
            <Link to={`${base}/documents`} className="inline-flex items-center gap-1 text-[12px] font-medium text-muted hover:text-ink">
              View all <ArrowRight size={12} />
            </Link>
          </div>
          {recentDocuments.length === 0 ? (
            <EmptyState
              compact
              className="border-0 bg-transparent"
              icon={<FileText size={17} />}
              title="No documents yet"
              description="Start with a page for notes, specs or meeting minutes."
              action={
                <Button size="sm" variant="primary" icon={<Plus size={14} />} onClick={() => setDocDialog(true)}>
                  Create document
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {recentDocuments.map((doc) => (
                <li key={doc.id}>
                  <Link
                    to={`${base}/documents/${doc.id}`}
                    className="row-hover flex items-center gap-3 px-4 py-2.5"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-raised text-muted">
                      <FileText size={13} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="block truncate text-[13.5px] font-medium text-ink">{doc.title}</span>
                        {doc.pinned ? <Pin size={11} className="shrink-0 text-accent" /> : null}
                      </span>
                      <span className="block truncate text-[11.5px] text-faint">
                        {doc.plainText ? doc.plainText.slice(0, 90) : 'Empty document'}
                      </span>
                    </span>
                    <span className="hidden shrink-0 text-[11.5px] text-faint sm:block">{formatRelative(doc.updatedAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-4">
          {pinnedDocuments.length > 0 ? (
            <div className="panel overflow-hidden" aria-labelledby="pinned-documents">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <h2 id="pinned-documents" className="section-title flex items-center gap-1.5">
                  <Pin size={12} className="text-accent" /> Pinned
                </h2>
                <span className="text-[11.5px] text-faint">{pinnedDocuments.length}</span>
              </div>
              <ul className="divide-y divide-line">
                {pinnedDocuments.map((doc) => (
                  <li key={doc.id}>
                    <Link
                      to={`${base}/documents/${doc.id}`}
                      className="row-hover flex items-center gap-2 px-4 py-2.5 text-[13px] text-ink"
                    >
                      <FileText size={12} className="shrink-0 text-faint" />
                      <span className="min-w-0 flex-1 truncate">{doc.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="panel overflow-hidden" aria-labelledby="recent-projects">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 id="recent-projects" className="section-title">
                Projects
              </h2>
              <Link to={`${base}/projects`} className="inline-flex items-center gap-1 text-[12px] font-medium text-muted hover:text-ink">
                All <ArrowRight size={12} />
              </Link>
            </div>
            {recentProjects.length === 0 ? (
              <EmptyState
                compact
                className="border-0 bg-transparent"
                icon={<SquareKanban size={17} />}
                title="No projects"
                description="Create a board to plan and track work."
                action={
                  <Button size="sm" variant="secondary" icon={<Plus size={14} />} onClick={() => setProjectDialog(true)}>
                    New project
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {recentProjects.map(({ project, total, done, percent }) => (
                  <li key={project.id}>
                    <Link to={`${base}/projects/${project.id}`} className="row-hover block px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13.5px] font-medium text-ink">{project.name}</span>
                        <span className="shrink-0 text-[11.5px] tabular-nums text-faint">
                          {done}/{total}
                        </span>
                      </div>
                      <div className="mt-2 h-1 overflow-hidden rounded-full bg-raised">
                        <div
                          className={cn('h-full rounded-full transition-[width] duration-300', percent === 100 ? 'bg-success' : 'bg-accent')}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="panel overflow-hidden" aria-labelledby="upcoming">
            <div className="border-b border-line px-4 py-3">
              <h2 id="upcoming" className="section-title">
                Upcoming deadlines
              </h2>
            </div>
            {upcoming.length === 0 ? (
              <p className="px-4 py-5 text-[12.5px] text-muted">No upcoming due dates. Enjoy the quiet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {upcoming.map((task) => (
                  <li key={task.id}>
                    <Link
                      to={`${base}/projects/${task.projectId}?task=${task.id}`}
                      className="row-hover flex items-center gap-3 px-4 py-2.5"
                    >
                      <span className="min-w-0 flex-1 truncate text-[13px] text-ink">{task.title}</span>
                      <Badge tone={isOverdue(task.dueDate) ? 'danger' : 'neutral'}>
                        {formatDueDate(task.dueDate)}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {(snapshot?.databases.length ?? 0) > 0 ? (
        <section className="mt-4 panel overflow-hidden" aria-labelledby="databases-overview">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 id="databases-overview" className="section-title">
              Databases
            </h2>
            <Link to={`${base}/databases`} className="inline-flex items-center gap-1 text-[12px] font-medium text-muted hover:text-ink">
              Manage <ArrowRight size={12} />
            </Link>
          </div>
          <ul className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
            {snapshot?.databases.slice(0, 6).map((def) => {
              const count = snapshot.records.filter((record) => record.databaseId === def.id).length;
              const fieldCount = snapshot.fields.filter((field) => field.databaseId === def.id).length;
              return (
                <li key={def.id}>
                  <Link to={`${base}/databases/${def.id}`} className="row-hover flex h-full items-center gap-3 bg-surface px-4 py-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-raised text-warn">
                      <Database size={13} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-ink">{def.name}</span>
                      <span className="block text-[11.5px] text-faint">
                        {fieldCount} fields · {count} records
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] text-faint">{formatDate(def.updatedAt)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {workspaceId ? (
        <TemplatesDialog
          open={templatesOpen}
          onClose={() => setTemplatesOpen(false)}
          workspaceId={workspaceId}
          onCreated={reload}
        />
      ) : null}

      <CreateDocumentDialog open={docDialog} onClose={() => setDocDialog(false)} workspaceId={workspaceId} onCreated={reload} />
      <CreateDatabaseDialog open={dbDialog} onClose={() => setDbDialog(false)} workspaceId={workspaceId} onCreated={reload} />
      <CreateProjectDialog open={projectDialog} onClose={() => setProjectDialog(false)} workspaceId={workspaceId} onCreated={reload} />
    </div>
  );
}

function QuickAction({
  icon,
  title,
  hint,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-left transition-colors hover:border-accent/35 hover:bg-accent-soft/40"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-raised text-accent transition-colors group-hover:border-accent/30">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium text-ink">{title}</span>
        <span className="block truncate text-[11.5px] text-faint">{hint}</span>
      </span>
      <Plus size={14} className="shrink-0 text-faint transition-colors group-hover:text-accent" />
    </button>
  );
}
