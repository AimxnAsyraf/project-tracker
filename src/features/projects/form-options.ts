import type { Db } from '@/db';
import { listClients } from '@/features/clients/service';
import { listUsers } from '@/features/users/service';
import { listProjectTypes } from './service';

/** Clients, active team members and project types for project forms. */
export async function getProjectFormOptions(db: Db) {
  const [clients, users, types] = await Promise.all([listClients(db), listUsers(db), listProjectTypes(db)]);
  return {
    clients: clients.map((c) => ({ id: c.id, name: c.name })),
    users: users.filter((u) => u.active).map((u) => ({ id: u.id, name: u.name })),
    types,
  };
}
