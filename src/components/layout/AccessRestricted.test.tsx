import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '../../hooks/useTheme';
import { RouterProvider } from '../../hooks/useRouter';
import { AuthProvider } from '../../hooks/useAuth';
import { TicketsProvider } from '../../hooks/useTickets';
import { AccessRestricted } from './AccessRestricted';

describe('AccessRestricted', () => {
  it('shows the attempted path and navigates back to the role dashboard on click', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/admin');

    render(
      <ThemeProvider>
        <RouterProvider>
          <AuthProvider>
            <TicketsProvider>
              <AccessRestricted attemptedPath="/admin" />
            </TicketsProvider>
          </AuthProvider>
        </RouterProvider>
      </ThemeProvider>
    );

    expect(
      screen.getByRole('heading', { name: /You don't have permission to view this page/i })
    ).toBeInTheDocument();
    expect(screen.getByText('/admin')).toBeInTheDocument();

    const returnBtn = screen.getByRole('button', { name: /Return to My Dashboard/i });
    await user.click(returnBtn);

    expect(window.location.pathname).toBe('/dashboard');
  });
});
