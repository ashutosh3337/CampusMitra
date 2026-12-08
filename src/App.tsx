/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MotionConfig } from 'motion/react';
import { ThemeProvider } from './hooks/useTheme';
import { RouterProvider, useRouter } from './hooks/useRouter';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { TicketsProvider } from './hooks/useTickets';
import { canAccessRoute } from './lib/rbac';
import { AccessRestricted } from './components/layout/AccessRestricted';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { LandingPage } from './app/landing/LandingPage';
import { DashboardPage } from './app/dashboard/DashboardPage';
import { ReportIssuePage } from './app/report/ReportIssuePage';
import { MyTicketsPage } from './app/my-tickets/MyTicketsPage';
import { DepartmentTicketsPage } from './app/department-tickets/DepartmentTicketsPage';
import { ProfilePage } from './app/profile/ProfilePage';
import { AdminPage } from './app/admin/AdminPage';
import { AnalyticsPage } from './app/analytics/AnalyticsPage';

function AppRoutes() {
  const { pathname } = useRouter();
  const { user } = useAuth();

  // Enforce strict role-based route protection before mounting any restricted view
  if (!canAccessRoute(user.role, pathname)) {
    return <AccessRestricted attemptedPath={pathname} />;
  }

  switch (pathname) {
    case '/login':
    case '/signup':
    case '/dashboard':
      return <DashboardPage />;
    case '/report':
      return <ReportIssuePage />;
    case '/my-tickets':
      return <MyTicketsPage />;
    case '/department-tickets':
      return <DepartmentTicketsPage />;
    case '/profile':
      return <ProfilePage />;
    case '/admin':
      return <AdminPage />;
    case '/analytics':
      return <AnalyticsPage />;
    case '/':
    default:
      return <LandingPage />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <RouterProvider>
            <AuthProvider>
              <TicketsProvider>
                <AppRoutes />
              </TicketsProvider>
            </AuthProvider>
          </RouterProvider>
        </ThemeProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
