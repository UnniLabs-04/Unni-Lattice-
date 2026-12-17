import { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Pencil, Plus } from 'lucide-react';
import { ListChecks } from 'lucide-react';
import { PriorityBadge } from '@/components/ui/Badge';
import { TASK_STATUS_LABELS, TASK_STATUSES } from '@/types/models';
import type { Task, TaskStatus } from '@/types/models';
import { formatDueDate, isOverdue } from '@/utils/date';
import { cn } from '@/utils/cn';

interface KanbanBoardProps {
  tasks: Task[];
  onOpenTask: (task: Task) => void;
  onCreateTask: (status: TaskStatus) => void;
  onMoveTask: (task: Task, status: TaskStatus, beforeTaskId?: string) => void;
  searchTerm?: string;
}

interface DragPayload {
  taskId: string;
  status: TaskStatus;
}

export function KanbanBoard({ tasks, onOpenTask, onCreateTask, onMoveTask, searchTerm = '' }: KanbanBoardProps) {
  const [dragging, setDragging] = useState<DragPayload | null>(null);
  const [dropTarget, setDropTarget] = useState<{ status: TaskStatus; beforeTaskId?: string } | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const filtered = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase();
    if (!needle) return tasks;
    return tasks.filter(
      (task) => task.title.toLowerCase().includes(needle) || task.description.toLowerCase().includes(needle),
    );
  }, [tasks, searchTerm]);

  const columns = useMemo(() => {
    const map = new Map<TaskStatus, Task[]>();
    for (const status of TASK_STATUSES) map.set(status, []);
    for (const task of filtered) {
      map.get(task.status)?.push(task);
    }
    for (const [, list] of map) list.sort((a, b) => a.position - b.position);
    return map;
  }, [filtered]);

  const move = (task: Task, status: TaskStatus, beforeTaskId?: string) => {
    if (task.status === status && beforeTaskId === undefined) return;
    onMoveTask(task, status, beforeTaskId);
    setAnnouncement(`Moved “${task.title}” to ${TASK_STATUS_LABELS[status]}.`);
  };

  const shiftTask = (task: Task, direction: -1 | 1) => {
    const index = TASK_STATUSES.indexOf(task.status);
    const next = TASK_STATUSES[index + direction];
    if (next) move(task, next);
  };

  return (
    <div>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
      <div className="grid gap-3 md:grid-cols-3">
        {TASK_STATUSES.map((status) => {
          const list = columns.get(status) ?? [];
          const isDropColumn = dropTarget?.status === status;
          return (
            <section
              key={status}
              aria-label={TASK_STATUS_LABELS[status]}
              className={cn(
                'flex min-h-[200px] flex-col rounded-xl border border-line bg-surface/60 transition-colors',
                isDropColumn && 'border-accent/60 bg-accent-soft/40',
              )}
              onDragOver={(event) => {
                if (!dragging) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
              }}
              onDragLeave={(event) => {
                if (event.currentTarget.contains(event.relatedTarget as Node)) return;
                setDropTarget((prev) => (prev?.status === status ? null : prev));
              }}
              onDrop={(event) => {
                event.preventDefault();
                const raw = event.dataTransfer.getData('application/x-lattice-task');
                if (!raw) return;
                let payload: DragPayload;
                try {
                  payload = JSON.parse(raw) as DragPayload;
                } catch {
                  return;
                }
                const task = tasks.find((candidate) => candidate.id === payload.taskId);
                setDragging(null);
                const beforeTaskId = dropTarget?.status === status ? dropTarget.beforeTaskId : undefined;
                setDropTarget(null);
                if (task) move(task, status, beforeTaskId);
              }}
            >
              <header className="flex items-center justify-between gap-2 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      status === 'todo' ? 'bg-faint' : status === 'in-progress' ? 'bg-info' : 'bg-success',
                    )}
                    aria-hidden
                  />
                  <h2 className="text-[12.5px] font-semibold text-ink">{TASK_STATUS_LABELS[status]}</h2>
                  <span className="rounded border border-line bg-raised px-1.5 text-[10.5px] tabular-nums text-muted">
                    {list.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onCreateTask(status)}
                  className="icon-btn h-6 w-6"
                  aria-label={`Add task to ${TASK_STATUS_LABELS[status]}`}
                >
                  <Plus size={14} />
                </button>
              </header>

              <div className="flex flex-1 flex-col gap-1.5 px-2 pb-2">
                {list.map((task, index) => (
                  <div key={task.id} className="relative">
                    {isDropColumn && dropTarget?.beforeTaskId === task.id ? (
                      <div className="mb-1.5 h-0.5 rounded-full bg-accent" aria-hidden />
                    ) : null}
                    <article
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.setData('text/plain', 'lattice-task');
                        event.dataTransfer.setData(
                          'application/x-lattice-task',
                          JSON.stringify({ taskId: task.id, status: task.status } satisfies DragPayload),
                        );
                        event.dataTransfer.effectAllowed = 'move';
                        setDragging({ taskId: task.id, status: task.status });
                      }}
                      onDragEnd={() => {
                        setDragging(null);
                        setDropTarget(null);
                      }}
                      onDragOver={(event) => {
                        if (!dragging) return;
                        event.preventDefault();
                        event.stopPropagation();
                        const rect = event.currentTarget.getBoundingClientRect();
                        const after = event.clientY > rect.top + rect.height / 2;
                        const nextTask = list[index + 1];
                        setDropTarget({
                          status,
                          beforeTaskId: after ? (nextTask ? nextTask.id : list[0]?.id) : task.id,
                        });
                      }}
                      onClick={() => onOpenTask(task)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          onOpenTask(task);
                        }
                      }}
                      tabIndex={0}
                      role="button"
                      aria-label={`${task.title}, ${TASK_STATUS_LABELS[task.status]}, ${task.priority} priority${
                        task.dueDate ? `, due ${formatDueDate(task.dueDate)}` : ''
                      }`}
                      className={cn(
                        'group cursor-grab rounded-lg border border-line bg-surface p-2.5 text-left transition-colors',
                        'hover:border-line-strong hover:bg-raised/60 active:cursor-grabbing',
                        dragging?.taskId === task.id && 'opacity-40',
                      )}
                    >
                      <p className="text-[13px] font-medium leading-snug text-ink">{task.title}</p>
                      {task.description ? (
                        <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-muted">{task.description}</p>
                      ) : null}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <PriorityBadge priority={task.priority} />
                        {task.dueDate ? (
                          <span
                            className={cn(
                              'text-[10.5px]',
                              isOverdue(task.dueDate) && task.status !== 'done' ? 'text-danger' : 'text-faint',
                            )}
                          >
                            {task.status === 'done' ? `Completed · ${formatDueDate(task.dueDate)}` : formatDueDate(task.dueDate)}
                          </span>
                        ) : null}
                        {task.subtasks.length > 0 ? (
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 text-[10.5px]',
                              task.subtasks.every((s) => s.done) ? 'text-success' : 'text-faint',
                            )}
                            title={`${task.subtasks.filter((s) => s.done).length} of ${task.subtasks.length} steps done`}
                          >
                            <ListChecks size={11} />
                            {task.subtasks.filter((s) => s.done).length}/{task.subtasks.length}
                          </span>
                        ) : null}
                      </div>
                      {task.subtasks.length > 0 ? (
                        <div className="mt-2 h-1 overflow-hidden rounded-full bg-raised" aria-hidden>
                          <div
                            className="h-full rounded-full bg-accent transition-[width] duration-200"
                            style={{
                              width: `${Math.round(
                                (task.subtasks.filter((s) => s.done).length / task.subtasks.length) * 100,
                              )}%`,
                            }}
                          />
                        </div>
                      ) : null}
                      <div className="mt-1.5 flex items-center justify-end gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            shiftTask(task, -1);
                          }}
                          disabled={status === 'todo'}
                          className="icon-btn h-6 w-6 disabled:opacity-25"
                          aria-label={`Move ${task.title} left`}
                          title="Move to previous column"
                        >
                          <ChevronLeft size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onOpenTask(task);
                          }}
                          className="icon-btn h-6 w-6"
                          aria-label={`Edit ${task.title}`}
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            shiftTask(task, 1);
                          }}
                          disabled={status === 'done'}
                          className="icon-btn h-6 w-6 disabled:opacity-25"
                          aria-label={`Move ${task.title} right`}
                          title={status === 'todo' ? 'Start task' : 'Mark done'}
                        >
                          {status === 'in-progress' ? <Check size={13} /> : <ChevronRight size={13} />}
                        </button>
                      </div>
                    </article>
                  </div>
                ))}

                {list.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => onCreateTask(status)}
                    className={cn(
                      'flex flex-1 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line px-3 py-6 text-[12px] text-faint transition-colors hover:border-line-strong hover:text-muted',
                      isDropColumn && 'border-accent/50',
                    )}
                  >
                    <Plus size={14} />
                    {dragging ? `Drop into ${TASK_STATUS_LABELS[status]}` : 'Nothing here — add a task'}
                  </button>
                ) : (
                  <div
                    className={cn('min-h-[24px] rounded-lg', isDropColumn && 'bg-accent/5')}
                    onDragOver={(event) => {
                      if (!dragging) return;
                      event.preventDefault();
                      setDropTarget({ status, beforeTaskId: list[0]?.id });
                    }}
                  />
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}