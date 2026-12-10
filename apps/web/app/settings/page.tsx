import { SettingsPage } from '@/features/settings/SettingsPage';
import { requireSettingsAdmin } from '@/features/settings/require-settings-admin';
import DashboardLayout from '@/components/DashboardLayout';

export async function generateMetadata() {
  await requireSettingsAdmin();
  return {
    title: 'Settings | Career Switch Assistant',
    description:
      'Admin AI model integration, Gemini API key validation, and Free/Premium user tier routing.',
  };
}

export default async function SettingsRoute() {
  await requireSettingsAdmin();
  return (
    <DashboardLayout>
      <SettingsPage />
    </DashboardLayout>
  );
}
