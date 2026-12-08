import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '../../hooks/useTheme';
import { ThemeToggle } from './ThemeToggle';

describe('ThemeToggle', () => {
  it('exposes an accessible name and toggles between light and dark theme states', async () => {
    const user = userEvent.setup();

    render(
      <ThemeProvider>
        <ThemeToggle showLabel />
      </ThemeProvider>
    );

    const button = screen.getByRole('button', { name: 'Switch to dark mode' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Dark mode')).toBeInTheDocument();

    await user.click(button);

    const lightButton = screen.getByRole('button', { name: 'Switch to light mode' });
    expect(lightButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Light mode')).toBeInTheDocument();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem('campusmitra-theme')).toBe('dark');
  });
});
