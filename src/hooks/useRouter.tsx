import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type AppRoute =
  | '/'
  | '/login'
  | '/signup'
  | '/dashboard'
  | '/report'
  | '/my-tickets'
  | '/department-tickets'
  | '/profile'
  | '/admin'
  | '/analytics';

/** Context contract for lightweight History-API client routing. */
export interface RouterContextValue {
  pathname: string;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

const VALID_ROUTES = new Set<string>([
  '/',
  '/login',
  '/signup',
  '/dashboard',
  '/report',
  '/my-tickets',
  '/department-tickets',
  '/profile',
  '/admin',
  '/analytics',
]);

function normalizePath(path: string): string {
  const clean = path.split('?')[0].split('#')[0] || '/';
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.slice(0, -1);
  }
  return VALID_ROUTES.has(clean) ? clean : '/';
}

/**
 * Provides History-API navigation across CampusMitra's public and role-guarded
 * routes, including `?autostart=1` deep-linking to `/dashboard`.
 */
export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [pathname, setPathname] = useState<string>(() => {
    if (typeof window === 'undefined') return '/';
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && window.location.pathname === '/') {
      window.history.replaceState({}, '', '/dashboard');
      return '/dashboard';
    }
    return normalizePath(window.location.pathname);
  });

  useEffect(() => {
    const handlePopState = () => {
      setPathname(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to.startsWith('#')) {
      const target = document.getElementById(to.slice(1));
      if (target) target.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    const [pathPart, hashPart] = to.split('#');
    const normalized = normalizePath(pathPart || '/');

    if (window.location.pathname !== normalized) {
      window.history.pushState({}, '', normalized + (hashPart ? `#${hashPart}` : ''));
      setPathname(normalized);
    }

    if (hashPart) {
      requestAnimationFrame(() => {
        const el = document.getElementById(hashPart);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  return (
    <RouterContext.Provider value={{ pathname, navigate }}>
      {children}
    </RouterContext.Provider>
  );
}

/** Returns the active route pathname and imperative `navigate` helper. */
export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('useRouter must be used within RouterProvider');
  }
  return ctx;
}

export interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
}

/** Accessible SPA anchor element that preserves modifier-key new-tab clicks. */
export function Link({ href, onClick, children, ...props }: LinkProps) {
  const { navigate } = useRouter();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      props.target === '_blank'
    ) {
      return;
    }
    e.preventDefault();
    navigate(href);
  };

  return (
    <a href={href} onClick={handleClick} {...props}>
      {children}
    </a>
  );
}
