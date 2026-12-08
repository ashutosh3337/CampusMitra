import type { ReactNode } from 'react';
import { describe, it, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { AuthProvider, useAuth } from './useAuth';

function wrapper({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}

describe('useAuth hook in local demo mode', () => {
  it('starts as Student persona, switches cleanly across Staff and Admin roles, and resets on logout', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.user.role).toBe('student');
    expect(result.current.isAuthenticated).toBe(true);

    act(() => {
      result.current.switchRole('staff');
    });
    expect(result.current.user.role).toBe('staff');
    expect(result.current.user.departmentId).toBe('dept-it');

    act(() => {
      result.current.loginAsDemo('admin');
    });
    expect(result.current.user.role).toBe('admin');

    await act(async () => {
      await result.current.logout();
    });
    expect(result.current.user.role).toBe('student');
  });
});
