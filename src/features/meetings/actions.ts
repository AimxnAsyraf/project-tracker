'use server';

import { mutate, runAction } from '@/lib/action';
import {
  addActionItem, convertActionItemToTask, createMeeting, deleteActionItem, deleteMeeting, updateMeeting,
  type ActionItemInput, type MeetingInput,
} from './service';

export async function createMeetingAction(input: MeetingInput) {
  const { revalidatePath } = await import('next/cache');
  const res = await runAction(async (db, actor) => (await createMeeting(db, actor, input)).id);
  if (res.ok) revalidatePath('/', 'layout');
  return res;
}

export async function updateMeetingAction(id: string, input: MeetingInput) {
  return mutate(['/'], (db, actor) => updateMeeting(db, actor, id, input));
}

export async function deleteMeetingAction(id: string) {
  return mutate(['/'], (db, actor) => deleteMeeting(db, actor, id));
}

export async function addActionItemAction(meetingId: string, input: ActionItemInput) {
  return mutate([`/meetings/${meetingId}`], (db, actor) => addActionItem(db, actor, meetingId, input));
}

export async function deleteActionItemAction(meetingId: string, id: string) {
  return mutate([`/meetings/${meetingId}`], (db, actor) => deleteActionItem(db, actor, id));
}

export async function convertActionItemAction(meetingId: string, id: string) {
  return mutate([`/meetings/${meetingId}`, '/'], (db, actor) => convertActionItemToTask(db, actor, id));
}
