import { redirect } from 'next/navigation';
import { requireSettingsAdmin } from '@/features/settings/require-settings-admin';

export default async function DashboardSettingsRedirect() {
  await requireSettingsAdmin();
  redirect('/settings');
}
