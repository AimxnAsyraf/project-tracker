import type { Metadata } from 'next';
import { PageHeader } from '@/components/page-header';
import { NewClientForm } from './new-client-form';

export const metadata: Metadata = { title: 'New client' };

export default function NewClientPage() {
  return (
    <div className="max-w-xl">
      <PageHeader title="New client" />
      <NewClientForm />
    </div>
  );
}
