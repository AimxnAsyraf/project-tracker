/** Encodes a doc's owner as "", "client:<id>" or "project:<id>" (used by selects and URLs). */
export function encodeOwner(o: { projectId?: string | null; clientId?: string | null }) {
  return o.projectId ? `project:${o.projectId}` : o.clientId ? `client:${o.clientId}` : '';
}

export function decodeOwner(v: string): { projectId: string | null; clientId: string | null } {
  if (v.startsWith('project:')) return { projectId: v.slice(8), clientId: null };
  if (v.startsWith('client:')) return { projectId: null, clientId: v.slice(7) };
  return { projectId: null, clientId: null };
}
