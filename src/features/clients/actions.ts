'use server';

import { mutate, runAction } from '@/lib/action';
import {
  addContact, createClient, deleteClient, deleteContact, updateClient, updateContact,
  type ClientInput, type ContactInput,
} from './service';

export async function createClientAction(input: ClientInput) {
  const { revalidatePath } = await import('next/cache');
  const res = await runAction(async (db, actor) => (await createClient(db, actor, input)).id);
  if (res.ok) revalidatePath('/clients');
  return res;
}

export async function updateClientAction(id: string, patch: Partial<ClientInput>) {
  return mutate(['/clients', '/'], (db, actor) => updateClient(db, actor, id, patch));
}

export async function deleteClientAction(id: string) {
  return mutate(['/clients'], (db, actor) => deleteClient(db, actor, id));
}

export async function addContactAction(clientId: string, input: ContactInput) {
  return mutate([`/clients/${clientId}`], (db, actor) => addContact(db, actor, clientId, input));
}

export async function updateContactAction(clientId: string, id: string, patch: Partial<ContactInput>) {
  return mutate([`/clients/${clientId}`], (db, actor) => updateContact(db, actor, id, patch));
}

export async function deleteContactAction(clientId: string, id: string) {
  return mutate([`/clients/${clientId}`], (db, actor) => deleteContact(db, actor, id));
}
