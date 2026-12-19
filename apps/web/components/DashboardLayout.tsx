import { AppSidebar } from '@/features/navigation/AppSidebar';
import SessionProvider from '@/components/SessionProvider';
import { ThemeProvider } from '@/app/theme-provider';
import { SidebarProvider } from '@/features/navigation/SidebarContext';
import { PracticeSummary } from '@/features/track/PracticeSummary';
import { LearningCoach } from '@/features/coach/LearningCoach';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SessionProvider>
      <ThemeProvider>
        <SidebarProvider>
          <div
            style={{
              display: 'flex',
              height: '100vh',
              maxHeight: '100vh',
              width: '100%',
              background: 'var(--color-void-black, #0f101a)',
              overflow: 'hidden',
              position: 'relative',
            }}
          >
            <AppSidebar />
            <div
              style={{
                flex: 1,
                minWidth: 0,
                height: '100%',
                maxHeight: '100vh',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'stretch',
                justifyContent: 'flex-start',
                overflowY: 'auto',
                overflowX: 'hidden',
              }}
            >
              <PracticeSummary />
              {children}
              <LearningCoach />
            </div>
          </div>
        </SidebarProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
