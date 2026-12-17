import Link from 'next/link';
import { StatusBadge } from '@/components/status-badge';
import { formatDate } from '@/lib/labels';
import { loadProject } from './load';
import { ProjectTabs } from './tabs';

export default async function ProjectLayout({ children, params }: LayoutProps<'/projects/[id]'>) {
  const { id } = await params;
  const project = await loadProject(id);
  return (
    <>
      <div className="mb-4 space-y-2">
        <Link href={`/clients/${project.client.id}`} className="text-sm text-muted-foreground hover:underline">
          {project.client.name}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{project.name}</h1>
          <StatusBadge status={project.status} />
          {project.type && <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">{project.type.name}</span>}
        </div>
        <p className="text-sm text-muted-foreground">
          {project.lead ? `Lead: ${project.lead.name}` : 'No lead'} · Due {formatDate(project.deadline)}
        </p>
      </div>
      <ProjectTabs id={project.id} />
      <div className="pt-6">{children}</div>
    </>
  );
}
