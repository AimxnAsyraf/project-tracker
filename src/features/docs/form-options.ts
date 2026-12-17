import type { Db } from '@/db';
import { listClients } from '@/features/clients/service';
import { listProjectOptions } from '@/features/projects/service';

export async function getDocOwnerOptions(db: Db) {
  const [clients, projects] = await Promise.all([listClients(db), listProjectOptions(db)]);
  return { clients: clients.map((c) => ({ id: c.id, name: c.name })), projects };
}
