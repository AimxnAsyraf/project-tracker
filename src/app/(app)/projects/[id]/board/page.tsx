import type { Metadata } from 'next';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { listBoard } from '@/features/tasks/service';
import { listUsers } from '@/features/users/service';
import { getTaskSourceMeetings } from '@/features/meetings/service';
import { requireActor } from '@/lib/auth/session';
import { loadProject } from '../load';
import { Board } from './_components/board';

export async function generateMetadata({ params }: PageProps<'/projects/[id]/board'>): Promise<Metadata> {
  const { id } = await params;
  return { title: `${(await loadProject(id)).name} · Board` };
}

export default async function BoardPage({ params }: PageProps<'/projects/[id]/board'>) {
  const { id } = await params;
  const db = await getAuthedDb();
  const [actor, project, board, users, sources] = await Promise.all([
    requireActor(), loadProject(id), listBoard(db, id), listUsers(db), getTaskSourceMeetings(db, id),
  ]);
  return (
    <Board
      projectId={project.id}
      initial={board}
      users={users.filter((u) => u.active).map((u) => ({ id: u.id, name: u.name }))}
      isAdmin={actor.role === 'admin'}
      sourceMeetings={sources}
    />
  );
}
