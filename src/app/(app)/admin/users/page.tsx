import type { Metadata } from 'next';
import { getAuthedDb } from '@/lib/auth/authed-db';
import { listUsers } from '@/features/users/service';
import { PageHeader } from '@/components/page-header';
import { requireAdminPage } from '@/lib/require-admin';
import { InviteUserForm, UserRow } from './user-forms';

export const metadata: Metadata = { title: 'Team' };

export default async function UsersPage() {
  const actor = await requireAdminPage();
  const users = await listUsers(await getAuthedDb());
  return (
    <>
      <PageHeader title="Team" description="Only people listed here can sign in with Google." />
      <InviteUserForm />
      <div className="mt-6 overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">Name</th>
              <th className="px-4 py-2.5 font-medium">Email</th>
              <th className="px-4 py-2.5 font-medium">Role</th>
              <th className="px-4 py-2.5 font-medium">Access</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {users.map((u) => (
              <UserRow
                key={u.id}
                user={{ id: u.id, name: u.name, email: u.email, role: u.role, active: u.active }}
                isSelf={u.id === actor.id}
              />
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
