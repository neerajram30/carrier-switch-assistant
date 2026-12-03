import { SettingsPage } from '@/features/settings/SettingsPage';

export const metadata = {
  title: 'Settings | Career Switch Assistant',
  description:
    'Admin AI model integration, Gemini API key validation, and Free/Premium user tier routing.',
};

export default function SettingsRoute() {
  return <SettingsPage />;
}
