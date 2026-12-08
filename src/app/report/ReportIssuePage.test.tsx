import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'motion/react';
import { ThemeProvider } from '../../hooks/useTheme';
import { RouterProvider } from '../../hooks/useRouter';
import { AuthProvider } from '../../hooks/useAuth';
import { TicketsProvider } from '../../hooks/useTickets';
import { ReportIssuePage } from './ReportIssuePage';

function renderReportPage() {
  window.history.pushState({}, '', '/report');
  return render(
    <MotionConfig reducedMotion="always">
      <ThemeProvider>
        <RouterProvider>
          <AuthProvider>
            <TicketsProvider>
              <ReportIssuePage />
            </TicketsProvider>
          </AuthProvider>
        </RouterProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}

describe('ReportIssuePage', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ fallback: true, reason: 'api_key_unconfigured' }),
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('validates required step 1 fields, supports By Text / By Photo tabs, and completes 3-step submission', async () => {
    const user = userEvent.setup();
    renderReportPage();

    // Step 1 validation errors shown when advancing with empty fields
    await user.click(screen.getByRole('button', { name: /Continue to Location/i }));
    const alerts = screen.getAllByRole('alert');
    expect(alerts.length).toBeGreaterThanOrEqual(2);

    // Switch to By Photo tab and back to By Text
    const photoTab = screen.getByRole('tab', { name: /By Photo/i });
    await user.click(photoTab);
    expect(photoTab).toHaveAttribute('aria-selected', 'true');

    const textTab = screen.getByRole('tab', { name: /By Text/i });
    await user.click(textTab);
    expect(textTab).toHaveAttribute('aria-selected', 'true');

    // Fill valid issue summary & description
    fireEvent.change(screen.getByLabelText(/Issue Summary/i), {
      target: { value: 'AC compressor noisy in Lecture Hall 202' },
    });
    fireEvent.change(screen.getByLabelText(/Detailed Description/i), {
      target: { value: 'Loud rattling noise and tripped breaker near front row.' },
    });

    // Advance to Step 2 (Location)
    await user.click(screen.getByRole('button', { name: /Continue to Location/i }));
    expect(
      await screen.findByRole('heading', { name: /Pinpoint the campus location/i })
    ).toBeInTheDocument();

    // Validate room required on Step 2
    await user.click(screen.getByRole('button', { name: /Continue to Dispatch/i }));
    expect(screen.getByRole('alert')).toBeInTheDocument();

    // Fill room and advance to Step 3 (Review)
    fireEvent.change(screen.getByLabelText(/Room, Lab, or Specific Area/i), {
      target: { value: 'Room 202' },
    });
    await user.click(screen.getByRole('button', { name: /Continue to Dispatch/i }));
    expect(
      await screen.findByRole('heading', { name: /Confirm urgency & dispatch/i })
    ).toBeInTheDocument();

    // Submit ticket and navigate to /my-tickets
    await user.click(screen.getByRole('button', { name: /Submit & Auto-Route Ticket/i }));
    expect(window.location.pathname).toBe('/my-tickets');
  }, 15000);
});
