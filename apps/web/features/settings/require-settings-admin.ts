import { cache } from 'react';
import { notFound } from 'next/navigation';
import { auth } from '@/auth';

export const requireSettingsAdmin = cache(async () => {
  const session = await auth();
  if (session?.user?.role !== 'admin') {
    notFound();
  }
});
