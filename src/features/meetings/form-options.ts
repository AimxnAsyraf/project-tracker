import type { Db } from '@/db';
import { listAllContacts, listClients } from '@/features/clients/service';
import { listProjectOptions } from '@/features/projects/service';
import { listUsers } from '@/features/users/service';

export async function getMeetingFormOptions(db: Db) {
  const [projects, clients, users, contacts] = await Promise.all([
    listProjectOptions(db),
    listClients(db),
    listUsers(db),
    listAllContacts(db),
  ]);
  return {
    projects,
    clients: clients.map((c) => ({ id: c.id, name: c.name })),
    users: users.filter((u) => u.active).map((u) => ({ id: u.id, name: u.name })),
    contacts,
  };
}
