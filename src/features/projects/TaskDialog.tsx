import { useEffect, useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormError, SelectInput, TextArea, TextInput } from '@/components/ui/Field';
import { tasksRepo } from '@/database/repositories';
import { PRIORITIES, PRIORITY_LABELS, TASK_STATUS_LABELS, TASK_STATUSES } from '@/types/models';
import type { ID, Priority, Subtask, Task, TaskStatus } from '@/types/models';
import { createId } from '@/utils/id';
import { cn } from '@/utils/cn';

export interface TaskDraft {
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  dueDate: string;
  subtasks: Subtask[];
}

export function TaskDialog({
  open,
  onClose,
  workspaceId,
  projectId,
  task,
  defaultStatus,
  onSaved,
  onRequestDelete,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: ID;
  projectId: ID;
  task: Task | null;
  defaultStatus: TaskStatus;
  onSaved: () => Promise<void> | void;
  onRequestDelete: (task: Task) => void;
}) {
  const [draft, setDraft] = useState<TaskDraft>({
    title: '',
    description: '',
    status: defaultStatus,
    priority: 'medium',
    dueDate: '',
    subtasks: [],
  });
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraft({
      title: task?.title ?? '',
      description: task?.description ?? '',
      status: task?.status ?? defaultStatus,
      priority: task?.priority ?? 'medium',
      dueDate: task?.dueDate ?? '',
      subtasks: task?.subtasks ?? [],
    });
    setSubtaskDraft('');
    setError(null);
    setBusy(false);
  }, [open, task, defaultStatus]);

  const addSubtask = () => {
    const title = subtaskDraft.trim();
    if (!title) return;
    setDraft((prev) => ({
      ...prev,
      subtasks: [...prev.subtasks, { id: createId(), title: title.slice(0, 200), done: false }],
    }));
    setSubtaskDraft('');
  };

  const toggleSubtask = (id: ID) => {
    setDraft((prev) => ({
      ...prev,
      subtasks: prev.subtasks.map((item) =>
        item.id === id ? { ...item, done: !item.done } : item,
      ),
    }));
  };

  const removeSubtask = (id: ID) => {
    setDraft((prev) => ({ ...prev, subtasks: prev.subtasks.filter((item) => item.id !== id) }));
  };

  const submit = async () => {
    const title = draft.title.trim();
    if (!title) {
      setError('A task needs a title.');
      return;
    }
    if (title.length > 200) {
      setError('Keep the title under 200 characters.');
      return;
    }
    setBusy(true);
    try {
      if (task) {
        await tasksRepo.update(task.id, {
          title,
          description: draft.description.trim(),
          status: draft.status,
          priority: draft.priority,
          dueDate: draft.dueDate || null,
          subtasks: draft.subtasks,
        });
      } else {
        await tasksRepo.create({
          projectId,
          workspaceId,
          title,
          description: draft.description,
          status: draft.status,
          priority: draft.priority,
          dueDate: draft.dueDate || null,
          subtasks: draft.subtasks,
        });
      }
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the task.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? 'Edit task' : 'New task'}
      size="md"
      locked={busy}
      footer={
        <>
          {task ? (
            <Button
              variant="ghost"
              icon={<Trash2 size={14} />}
              onClick={() => onRequestDelete(task)}
              className="mr-auto hover:text-danger"
              disabled={busy}
            >
              Delete
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void submit()} loading={busy}>
            {task ? 'Save task' : 'Add task'}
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
          label="Title"
          autoFocus
          value={draft.title}
          maxLength={200}
          placeholder="What needs to happen?"
          onChange={(event) => {
            setDraft((prev) => ({ ...prev, title: event.target.value }));
            setError(null);
          }}
          error={error}
        />
        <TextArea
          label="Description"
          rows={3}
          value={draft.description}
          maxLength={4000}
          placeholder="Add details, links or acceptance criteria…"
          onChange={(event) => setDraft((prev) => ({ ...prev, description: event.target.value }))}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <SelectInput
            label="Status"
            value={draft.status}
            onChange={(event) => setDraft((prev) => ({ ...prev, status: event.target.value as TaskStatus }))}
          >
            {TASK_STATUSES.map((status) => (
              <option key={status} value={status}>
                {TASK_STATUS_LABELS[status]}
              </option>
            ))}
          </SelectInput>
          <SelectInput
            label="Priority"
            value={draft.priority}
            onChange={(event) => setDraft((prev) => ({ ...prev, priority: event.target.value as Priority }))}
          >
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </option>
            ))}
          </SelectInput>
          <TextInput
            label="Due date"
            type="date"
            value={draft.dueDate}
            onChange={(event) => setDraft((prev) => ({ ...prev, dueDate: event.target.value }))}
          />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[12px] font-medium text-muted">
              Checklist
              {draft.subtasks.length > 0 ? (
                <span className="ml-1.5 text-faint">
                  {draft.subtasks.filter((s) => s.done).length}/{draft.subtasks.length}
                </span>
              ) : null}
            </span>
          </div>
          {draft.subtasks.length > 0 ? (
            <ul className="mb-2 space-y-1">
              {draft.subtasks.map((item) => (
                <li
                  key={item.id}
                  className="group flex items-center gap-2 rounded-md border border-line bg-canvas px-2 py-1.5"
                >
                  <button
                    type="button"
                    onClick={() => toggleSubtask(item.id)}
                    aria-pressed={item.done}
                    aria-label={item.done ? `Mark “${item.title}” not done` : `Mark “${item.title}” done`}
                    className={cn(
                      'flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                      item.done
                        ? 'border-accent bg-accent text-white'
                        : 'border-line-strong bg-surface text-transparent hover:border-accent/60',
                    )}
                  >
                    <Check size={10} />
                  </button>
                  <span
                    className={cn(
                      'min-w-0 flex-1 truncate text-[12.5px]',
                      item.done ? 'text-faint line-through' : 'text-ink',
                    )}
                  >
                    {item.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeSubtask(item.id)}
                    className="icon-btn h-6 w-6 opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
                    aria-label={`Remove “${item.title}”`}
                  >
                    <X size={12} />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex gap-1.5">
            <input
              value={subtaskDraft}
              maxLength={200}
              placeholder="Add a step…"
              aria-label="New checklist step"
              onChange={(event) => setSubtaskDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addSubtask();
                }
              }}
              className="field h-8 flex-1 text-[12.5px]"
            />
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus size={13} />}
              onClick={addSubtask}
              disabled={!subtaskDraft.trim()}
            >
              Add
            </Button>
          </div>
        </div>
        <FormError message={null} />
      </form>
    </Modal>
  );
}
