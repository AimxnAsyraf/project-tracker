import type { Metadata } from 'next';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { getProjectFormOptions } from '@/features/projects/form-options';
import { ProjectForm } from '@/features/projects/components/project-form';
import { deleteProjectAction } from '@/features/projects/actions';
import { ConfirmDelete } from '@/components/confirm-delete';
import { requireActor } from '@/lib/auth/session';
import { loadProject } from '../load';
import { LinksEditor } from './links-editor';

export async function generateMetadata({ params }: PageProps<'/projects/[id]/details'>): Promise<Metadata> {
  const { id } = await params;
  return { title: `${(await loadProject(id)).name} · Details` };
}

export default async function ProjectDetailsPage({ params }: PageProps<'/projects/[id]/details'>) {
  const { id } = await params;
  const [actor, project, options] = await Promise.all([requireActor(), loadProject(id), getAuthedDb().then(getProjectFormOptions)]);
  return (
    <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr]">
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Project details</h2>
        <ProjectForm
          key={project.updatedAt.toISOString()}
          projectId={project.id}
          {...options}
          initial={{
            name: project.name,
            clientId: project.clientId,
            leadId: project.leadId ?? '',
            typeId: project.typeId ?? '',
            startDate: project.startDate ?? '',
            deadline: project.deadline ?? '',
            status: project.status,
          }}
        />
      </section>
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Key links</h2>
        <LinksEditor projectId={project.id} initial={project.links.map(({ label, url }) => ({ label, url }))} />
        {actor.role === 'admin' && (
          <div className="mt-10 rounded-xl border border-destructive/30 p-4">
            <p className="mb-3 text-sm text-muted-foreground">
              Deleting a project removes its tasks and links. Its meetings and docs are kept, unlinked.
            </p>
            <ConfirmDelete
              label="Delete project"
              description={`Delete ${project.name} and all of its tasks? This can't be undone.`}
              action={deleteProjectAction.bind(null, project.id)}
              redirectTo="/"
            />
          </div>
        )}
      </section>
    </div>
  );
}
