'use server';

import { mutate, runAction } from '@/lib/action';
import {
  createProject, createProjectType, deleteProject, deleteProjectType, setProjectLinks, updateProject,
  type ProjectInput,
} from './service';

export async function createProjectAction(input: ProjectInput) {
  const { revalidatePath } = await import('next/cache');
  const res = await runAction(async (db, actor) => (await createProject(db, actor, input)).id);
  if (res.ok) revalidatePath('/', 'layout');
  return res;
}

export async function updateProjectAction(id: string, patch: Partial<ProjectInput>) {
  return mutate(['/'], (db, actor) => updateProject(db, actor, id, patch));
}

export async function deleteProjectAction(id: string) {
  return mutate(['/'], (db, actor) => deleteProject(db, actor, id));
}

export async function setProjectLinksAction(id: string, links: { label: string; url: string }[]) {
  return mutate([`/projects/${id}`], (db, actor) => setProjectLinks(db, actor, id, links));
}

export async function createProjectTypeAction(name: string) {
  return mutate(['/'], (db, actor) => createProjectType(db, actor, name));
}

export async function deleteProjectTypeAction(id: string) {
  return mutate(['/'], (db, actor) => deleteProjectType(db, actor, id));
}
