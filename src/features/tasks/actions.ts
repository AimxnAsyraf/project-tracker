'use server';

import type { TaskStatus } from '@/db/schema';
import { mutate } from '@/lib/action';
import { createTask, deleteTask, moveTask, updateTask, type TaskInput } from './service';

const paths = (projectId: string) => [`/projects/${projectId}`, '/'];

export async function createTaskAction(projectId: string, input: TaskInput) {
  return mutate(paths(projectId), (db, actor) => createTask(db, actor, projectId, input));
}

export async function updateTaskAction(projectId: string, id: string, patch: Partial<TaskInput>) {
  return mutate(paths(projectId), (db, actor) => updateTask(db, actor, id, patch));
}

export async function moveTaskAction(projectId: string, id: string, toStatus: TaskStatus, toIndex: number) {
  return mutate(paths(projectId), (db, actor) => moveTask(db, actor, id, toStatus, toIndex));
}

export async function deleteTaskAction(projectId: string, id: string) {
  return mutate(paths(projectId), (db, actor) => deleteTask(db, actor, id));
}
