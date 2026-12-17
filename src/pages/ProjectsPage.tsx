import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, CalendarDays, FolderKanban, Plus, SquareKanban } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { CreateProjectDialog } from '@/features/projects/CreateProjectDialog';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { formatDate, formatDueDate, isOverdue } from '@/utils/date';
import { cn } from '@/utils/cn';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'done', label: 'Completed' },
] as const;

export function ProjectsPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const { snapshot, loading, error, reload } = useWorkspaceData(workspaceId);
  const [createOpen, setCreateOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'done'>('all');

  const projects = useMemo(() => {
    const tasks = snapshot?.tasks ?? [];
    return (snapshot?.projects ?? []).map((project) => {
      const projectTasks = tasks.filter((task) => task.projectId === project.id);
      const done = projectTasks.filter((task) => task.status === 'done').length;
      const inProgress = projectTasks.filter((task) => task.status === 'in-progress').length;
      const overdue = projectTasks.filter((task) => task.status !== 'done' && isOverdue(task.dueDate)).length;
      const percent = projectTasks.length === 0 ? 0 : Math.round((done / projectTasks.length) * 100);
      return {
        project,
        total: projectTasks.length,
        done,
        inProgress,
        overdue,
        percent,
        complete: projectTasks.length > 0 && done === projectTasks.length,
      };
    });
  }, [snapshot]);

  const visible = projects.filter(({ complete, total }) => {
    if (filter === 'active') return !complete || total === 0;
    if (filter === 'done') return complete;
    return true;
  });

  if (loading && !snapshot) return <PageSkeleton />;
  if (error) return <ErrorState message={error.message} onRetry={() => void reload()} />;

  const totalTasks = snapshot?.tasks.length ?? 0;
  const doneTasks = snapshot?.tasks.filter((task) => task.status === 'done').length ?? 0;

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Delivery"
        title="Projects"
        subtitle={`${projects.length} project${projects.length === 1 ? '' : 's'} · ${doneTasks}/${totalTasks} tasks complete across the workspace`}
        actions={
          <Button variant="primary" icon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>
            New project
          </Button>
        }
      />

      {projects.length > 0 ? (
        <div className="mb-4 inline-flex rounded-lg border border-line bg-surface p-0.5" role="tablist" aria-label="Filter projects">
          {FILTERS.map((option) => (
            <button
              key={option.key}
              type="button"
              role="tab"
              aria-selected={filter === option.key}
              onClick={() => setFilter(option.key)}
              className={cn(
                'rounded-md px-3 py-1 text-[12.5px] font-medium transition-colors',
                filter === option.key ? 'bg-raised text-ink' : 'text-muted hover:text-ink',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}

      {projects.length === 0 ? (
        <EmptyState
          icon={<SquareKanban size={18} />}
          title="No projects yet"
          description="Plan work on a Kanban board with To Do, In Progress and Done columns."
          action={
            <Button variant="primary" icon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>
              Create your first project
            </Button>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState
          compact
          icon={<FolderKanban size={18} />}
          title={`No ${filter} projects`}
          description="Switch the filter to see other projects."
          action={
            <Button size="sm" variant="secondary" onClick={() => setFilter('all')}>
              Show all
            </Button>
          }
        />
      ) : (
        <ul className="space-y-2.5">
          {visible.map(({ project, total, done, inProgress, overdue, percent, complete }) => (
            <li key={project.id}>
              <Link
                to={`/w/${workspaceId}/projects/${project.id}`}
                className="group flex flex-col gap-3 rounded-xl border border-line bg-surface p-3.5 transition-colors hover:border-line-strong hover:bg-raised/40 sm:flex-row sm:items-center sm:gap-5"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span
                    className={cn(
                      'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border',
                      complete ? 'border-success/30 bg-success/10 text-success' : 'border-line bg-raised text-info',
                    )}
                  >
                    <SquareKanban size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-[13.5px] font-medium text-ink">{project.name}</h3>
                      {complete ? <Badge tone="success">Completed</Badge> : null}
                      {overdue > 0 ? <Badge tone="danger">{overdue} overdue</Badge> : null}
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[12px] text-muted">
                      {project.description || 'No description'}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-faint">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays size={11} />
                        {project.dueDate ? `Target ${formatDate(project.dueDate)}` : 'No target date'}
                      </span>
                      <span>{inProgress} in progress</span>
                      <span>
                        {done}/{total} done
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex w-full items-center gap-3 sm:w-[190px] sm:shrink-0">
                  <div className="flex-1">
                    <div className="h-1.5 overflow-hidden rounded-full bg-raised">
                      <div
                        className={cn(
                          'h-full rounded-full transition-[width] duration-300',
                          complete ? 'bg-success' : 'bg-accent',
                        )}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10.5px] text-faint">
                      <span className="tabular-nums">{percent}%</span>
                      {project.dueDate ? <span>{formatDueDate(project.dueDate)}</span> : null}
                    </div>
                  </div>
                  <ArrowRight
                    size={15}
                    className="shrink-0 text-faint transition-colors group-hover:text-ink"
                    aria-hidden
                  />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <CreateProjectDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        workspaceId={workspaceId ?? ''}
        onCreated={() => void reload()}
      />
    </div>
  );
}
