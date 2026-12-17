import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  SquareKanban,
  Trash2,
  X,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';
import { Menu, MenuItem, MenuSeparator } from '@/components/ui/Menu';
import { TextArea, TextInput } from '@/components/ui/Field';
import { KanbanBoard } from '@/features/projects/KanbanBoard';
import { TaskDialog } from '@/features/projects/TaskDialog';
import { projectsRepo, tasksRepo } from '@/database/repositories';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { useToast } from '@/hooks/useToast';
import { formatDate, formatDueDate, isOverdue } from '@/utils/date';
import { cn } from '@/utils/cn';
import { PRIORITIES, PRIORITY_LABELS, type Priority, type Project, type Task, type TaskStatus } from '@/types/models';

export function ProjectDetailPage() {
  const { workspaceId, projectId } = useParams<{ workspaceId: string; projectId: string }>();
  const { snapshot, loading, error, reload } = useWorkspaceData(workspaceId);
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const navigate = useNavigate();

  const [taskDialog, setTaskDialog] = useState<{ open: boolean; task: Task | null; status: TaskStatus }>({
    open: false,
    task: null,
    status: 'todo',
  });
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);
  const [deleteTask, setDeleteTask] = useState<Task | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all');
  const [showOverdueOnly, setShowOverdueOnly] = useState(false);
  const [showDone, setShowDone] = useState(true);

  const project = snapshot?.projects.find((candidate) => candidate.id === projectId) ?? null;
  const tasks = useMemo(
    () => (snapshot?.tasks ?? []).filter((task) => task.projectId === projectId),
    [snapshot?.tasks, projectId],
  );

  // Board-level filters: priority, overdue-only and hiding the Done column.
  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (showOverdueOnly && !(task.status !== 'done' && isOverdue(task.dueDate))) return false;
      if (!showDone && task.status === 'done') return false;
      return true;
    });
  }, [tasks, priorityFilter, showOverdueOnly, showDone]);

  // Deep link from search: open the requested task.
  useEffect(() => {
    const taskId = searchParams.get('task');
    if (!taskId || !snapshot) return;
    const target = snapshot.tasks.find((task) => task.id === taskId);
    if (target) {
      setTaskDialog({ open: true, task: target, status: target.status });
      const next = new URLSearchParams(searchParams);
      next.delete('task');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, snapshot, setSearchParams]);

  const stats = useMemo(() => {
    const done = tasks.filter((task) => task.status === 'done').length;
    return {
      total: tasks.length,
      done,
      percent: tasks.length === 0 ? 0 : Math.round((done / tasks.length) * 100),
      overdue: tasks.filter((task) => task.status !== 'done' && isOverdue(task.dueDate)).length,
    };
  }, [tasks]);

  const moveTask = useCallback(
    async (task: Task, status: TaskStatus, beforeTaskId?: string) => {
      const columnTasks = tasks
        .filter((candidate) => candidate.status === status && candidate.id !== task.id)
        .sort((a, b) => a.position - b.position);
      const ordered = columnTasks.map((candidate) => candidate.id);
      let index = beforeTaskId ? ordered.indexOf(beforeTaskId) : -1;
      if (index < 0) index = ordered.length;
      ordered.splice(index, 0, task.id);
      try {
        await tasksRepo.reorder(task.projectId, task.id, status, ordered);
        await reload();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Could not move the task.');
      }
    },
    [tasks, reload, toast],
  );

  if (loading && !snapshot) {
    return <div className="h-72 animate-pulse rounded-xl bg-raised" aria-busy="true" />;
  }
  if (error) return <ErrorState message={error.message} onRetry={() => void reload()} />;
  if (!project) {
    return (
      <div className="space-y-4">
        <ErrorState title="Project not found" message="It may have been deleted from another tab." />
        <Button variant="secondary" onClick={() => navigate(`/w/${workspaceId}/projects`)}>
          Back to projects
        </Button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1 text-[12px] text-faint">
        <Link to={`/w/${workspaceId}/projects`} className="transition-colors hover:text-ink">
          Projects
        </Link>
        <ChevronRight size={12} />
        <span className="truncate text-muted">{project.name}</span>
      </nav>

      <PageHeader
        eyebrow="Project board"
        title={project.name}
        subtitle={
          <span className="flex flex-col gap-1.5">
            {project.description ? <span className="max-w-2xl">{project.description}</span> : null}
            <span className="flex flex-wrap items-center gap-2 text-[12px]">
              <span className="inline-flex items-center gap-1 text-faint">
                <CalendarDays size={12} />
                {project.dueDate ? `Target ${formatDate(project.dueDate)}` : 'No target date'}
              </span>
              {stats.overdue > 0 && !isOverdue(project.dueDate) ? (
                <Badge tone="danger">{stats.overdue} overdue task{stats.overdue === 1 ? '' : 's'}</Badge>
              ) : null}
              {stats.total > 0 && stats.done === stats.total ? <Badge tone="success">All tasks complete</Badge> : null}
            </span>
          </span>
        }
        actions={
          <>
            <Button variant="primary" icon={<Plus size={15} />} onClick={() => setTaskDialog({ open: true, task: null, status: 'todo' })}>
              Add task
            </Button>
            <Menu
              label="Project actions"
              trigger={
                <button type="button" className="icon-btn h-9 w-9 border border-line bg-raised" aria-label="Project actions">
                  <MoreHorizontal size={16} />
                </button>
              }
            >
              {(close) => (
                <>
                  <MenuItem
                    icon={<Pencil size={13} />}
                    onSelect={() => {
                      close();
                      setEditOpen(true);
                    }}
                  >
                    Edit project
                  </MenuItem>
                  <MenuSeparator />
                  <MenuItem
                    icon={<Trash2 size={13} />}
                    danger
                    onSelect={() => {
                      close();
                      setDeleteProjectOpen(true);
                    }}
                  >
                    Delete project
                  </MenuItem>
                </>
              )}
            </Menu>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5">
        <div className="min-w-[120px] flex-1">
          <div className="mb-1 flex items-center justify-between text-[11.5px]">
            <span className="text-muted">Progress</span>
            <span className="tabular-nums text-faint">
              {stats.done}/{stats.total} tasks · {stats.percent}%
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-raised">
            <div
              className={cn('h-full rounded-full transition-[width] duration-300', stats.percent === 100 ? 'bg-success' : 'bg-accent')}
              style={{ width: `${stats.percent}%` }}
            />
          </div>
        </div>
        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:flex-none">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
            <input
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Filter tasks…"
              aria-label="Filter tasks on this board"
              className="field field-sm w-full pl-7 pr-7 sm:w-[170px]"
            />
            {searchTerm ? (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-faint hover:text-ink"
                aria-label="Clear task filter"
              >
                <X size={12} />
              </button>
            ) : null}
          </div>

          <select
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value as 'all' | Priority)}
            aria-label="Filter by priority"
            className="field field-sm w-auto pr-6"
          >
            <option value="all">All priorities</option>
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowOverdueOnly((prev) => !prev)}
            aria-pressed={showOverdueOnly}
            className={cn(
              'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[12px] transition-colors',
              showOverdueOnly
                ? 'border-danger/50 bg-danger/10 text-danger'
                : 'border-line text-muted hover:border-line-strong hover:text-ink',
            )}
            title="Show only overdue tasks"
          >
            <Clock size={12} /> Overdue
          </button>

          <button
            type="button"
            onClick={() => setShowDone((prev) => !prev)}
            aria-pressed={!showDone}
            className={cn(
              'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[12px] transition-colors',
              !showDone
                ? 'border-accent/50 bg-accent/10 text-ink'
                : 'border-line text-muted hover:border-line-strong hover:text-ink',
            )}
            title={showDone ? 'Hide completed tasks' : 'Show completed tasks'}
          >
            <CheckCircle2 size={12} /> {showDone ? 'Hide done' : 'Show done'}
          </button>
        </div>
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          icon={<SquareKanban size={18} />}
          title="This board is empty"
          description="Add your first task to the To Do column and start moving work forward."
          action={
            <Button variant="primary" icon={<Plus size={15} />} onClick={() => setTaskDialog({ open: true, task: null, status: 'todo' })}>
              Add first task
            </Button>
          }
        />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          icon={<Search size={18} />}
          title="No tasks match these filters"
          description="Try a different search or clear the board filters to see everything again."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setSearchTerm('');
                setPriorityFilter('all');
                setShowOverdueOnly(false);
                setShowDone(true);
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <KanbanBoard
          tasks={filteredTasks}
          searchTerm=""
          onOpenTask={(task) => setTaskDialog({ open: true, task, status: task.status })}
          onCreateTask={(status) => setTaskDialog({ open: true, task: null, status })}
          onMoveTask={(task, status, beforeTaskId) => void moveTask(task, status, beforeTaskId)}
        />
      )}

      <TaskDialog
        open={taskDialog.open}
        onClose={() => setTaskDialog({ open: false, task: null, status: 'todo' })}
        workspaceId={workspaceId ?? ''}
        projectId={project.id}
        task={taskDialog.task}
        defaultStatus={taskDialog.status}
        onSaved={reload}
        onRequestDelete={(task) => {
          setTaskDialog({ open: false, task: null, status: 'todo' });
          setDeleteTask(task);
        }}
      />

      <ConfirmDialog
        open={deleteTask !== null}
        onClose={() => setDeleteTask(null)}
        title="Delete task?"
        description={
          <p>
            <span className="font-medium text-ink">“{deleteTask?.title}”</span> will be permanently removed from this
            board.
          </p>
        }
        confirmLabel="Delete task"
        onConfirm={async () => {
          if (!deleteTask) return;
          await tasksRepo.remove(deleteTask.id);
          toast.success('Task deleted.');
          await reload();
        }}
      />

      <ConfirmDialog
        open={deleteProjectOpen}
        onClose={() => setDeleteProjectOpen(false)}
        title="Delete project?"
        description={
          <>
            <p>
              <span className="font-medium text-ink">“{project.name}”</span> and its {tasks.length} task
              {tasks.length === 1 ? '' : 's'} will be permanently deleted.
            </p>
            <p>This cannot be undone.</p>
          </>
        }
        confirmLabel="Delete project"
        onConfirm={async () => {
          await projectsRepo.remove(project.id);
          toast.success('Project deleted.');
          navigate(`/w/${workspaceId}/projects`);
        }}
      />

      <EditProjectDialog
        open={editOpen}
        project={project}
        onClose={() => setEditOpen(false)}
        onSaved={reload}
      />

      {stats.overdue > 0 ? (
        <p className="mt-3 text-center text-[11.5px] text-faint">
          {stats.overdue} task{stats.overdue === 1 ? '' : 's'} past due ·{' '}
          {tasks
            .filter((task) => task.status !== 'done' && isOverdue(task.dueDate))
            .slice(0, 3)
            .map((task) => `${task.title} (${formatDueDate(task.dueDate)})`)
            .join(', ')}
        </p>
      ) : null}
    </div>
  );
}

function EditProjectDialog({
  open,
  project,
  onClose,
  onSaved,
}: {
  open: boolean;
  project: Project;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const [dueDate, setDueDate] = useState(project.dueDate ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    setName(project.name);
    setDescription(project.description);
    setDueDate(project.dueDate ?? '');
    setError(null);
    setBusy(false);
  }, [open, project]);

  const submit = async () => {
    if (!name.trim()) {
      setError('Project name is required.');
      return;
    }
    setBusy(true);
    try {
      await projectsRepo.update(project.id, {
        name: name.trim(),
        description: description.trim(),
        dueDate: dueDate || null,
      });
      await onSaved();
      toast.success('Project updated.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the project.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit project"
      locked={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void submit()} loading={busy}>
            Save changes
          </Button>
        </>
      }
    >
      <form
        className="space-y-3.5"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextInput
          label="Name"
          autoFocus
          value={name}
          maxLength={120}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
          error={error}
        />
        <TextArea
          label="Description"
          rows={3}
          value={description}
          maxLength={800}
          onChange={(event) => setDescription(event.target.value)}
        />
        <TextInput
          label="Target date"
          type="date"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
        />
      </form>
    </Modal>
  );
}
