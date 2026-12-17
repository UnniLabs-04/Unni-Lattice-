/**
 * Turns a template into real rows.
 *
 * Everything goes through the existing repositories, so templates inherit the
 * same sanitising, validation and workspace-cascade behaviour as manual work.
 */
import { databasesRepo, documentsRepo, projectsRepo, recordsRepo, tasksRepo } from '@/database/repositories';
import { createId } from '@/utils/id';
import type { DatabaseField, FieldValue, ID } from '@/types/models';
import type { DatabaseTemplate, DocumentTemplate, ProjectTemplate, Template } from './templates';

export interface AppliedTemplate {
  kind: Template['kind'];
  /** Entity id to navigate to once created. */
  id: ID;
  label: string;
}

async function applyDocument(template: DocumentTemplate, workspaceId: ID): Promise<AppliedTemplate> {
  const doc = await documentsRepo.create({
    workspaceId,
    title: template.title,
    content: template.content,
  });
  return { kind: 'document', id: doc.id, label: doc.title };
}

async function applyDatabase(template: DatabaseTemplate, workspaceId: ID): Promise<AppliedTemplate> {
  const database = await databasesRepo.create({
    workspaceId,
    name: template.name,
    description: template.description,
    fields: template.fields.map((field) => ({
      name: field.name,
      type: field.type,
      // Option ids must be unique per field; template ids are local labels.
      options: (field.options ?? []).map((option) => ({
        id: createId(),
        label: option.label,
        color: option.color,
      })),
    })),
  });

  if (template.rows.length > 0) {
    const fields = await databasesRepo.listFields(database.id);
    // Walk the created fields so select labels map onto the ids just generated.
    const byName = new Map(fields.map((field: DatabaseField) => [field.name, field]));

    for (const row of template.rows) {
      const values: Record<ID, FieldValue> = {};
      for (const [name, raw] of Object.entries(row)) {
        const field = byName.get(name);
        if (!field) continue;
        if (field.type === 'select' && typeof raw === 'string') {
          const option = field.options.find((candidate) => candidate.label === raw);
          values[field.id] = option?.id ?? null;
        } else {
          values[field.id] = raw as FieldValue;
        }
      }
      await recordsRepo.create({ databaseId: database.id, workspaceId, values });
    }
  }

  return { kind: 'database', id: database.id, label: database.name };
}

async function applyProject(template: ProjectTemplate, workspaceId: ID): Promise<AppliedTemplate> {
  const project = await projectsRepo.create({
    workspaceId,
    name: template.projectName,
    description: template.projectDescription,
  });

  for (const task of template.tasks) {
    await tasksRepo.create({
      projectId: project.id,
      workspaceId,
      title: task.title,
      description: task.description ?? '',
      status: task.status,
      priority: task.priority,
      subtasks: [],
    });
  }

  return { kind: 'project', id: project.id, label: project.name };
}

/** Creates the entities described by `template` inside `workspaceId`. */
export function applyTemplate(template: Template, workspaceId: ID): Promise<AppliedTemplate> {
  switch (template.kind) {
    case 'document':
      return applyDocument(template, workspaceId);
    case 'database':
      return applyDatabase(template, workspaceId);
    case 'project':
      return applyProject(template, workspaceId);
  }
}