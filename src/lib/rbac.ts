import type { Ticket, User, UserRole } from '../types';

export type NavIconKey =
  | 'dashboard'
  | 'report'
  | 'my-tickets'
  | 'department-tickets'
  | 'admin'
  | 'analytics'
  | 'profile';

export interface RoleNavItem {
  href: string;
  label: string;
  mobileLabel: string;
  icon: NavIconKey;
}

const PUBLIC_ROUTES = new Set<string>(['/', '/login', '/signup']);

const ROLE_ALLOWED_ROUTES: Record<UserRole, Set<string>> = {
  student: new Set(['/dashboard', '/report', '/my-tickets', '/profile']),
  staff: new Set(['/dashboard', '/department-tickets', '/profile']),
  admin: new Set([
    '/dashboard',
    '/admin',
    '/analytics',
    '/my-tickets',
    '/department-tickets',
    '/profile',
  ]),
};

export const SIDEBAR_NAV_BY_ROLE: Record<UserRole, RoleNavItem[]> = {
  student: [
    { href: '/dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: 'dashboard' },
    { href: '/report', label: 'Report Issue', mobileLabel: 'Report', icon: 'report' },
    { href: '/my-tickets', label: 'My Tickets', mobileLabel: 'Tickets', icon: 'my-tickets' },
    { href: '/profile', label: 'Profile', mobileLabel: 'Profile', icon: 'profile' },
  ],
  staff: [
    { href: '/dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: 'dashboard' },
    {
      href: '/department-tickets',
      label: 'Department Tickets',
      mobileLabel: 'Dept Queue',
      icon: 'department-tickets',
    },
    { href: '/profile', label: 'Profile', mobileLabel: 'Profile', icon: 'profile' },
  ],
  admin: [
    { href: '/dashboard', label: 'Admin Dashboard', mobileLabel: 'Overview', icon: 'dashboard' },
    { href: '/admin', label: 'All Tickets', mobileLabel: 'Tickets', icon: 'admin' },
    { href: '/analytics', label: 'SLA Analytics', mobileLabel: 'Analytics', icon: 'analytics' },
    { href: '/profile', label: 'Profile', mobileLabel: 'Profile', icon: 'profile' },
  ],
};

export const MOBILE_NAV_BY_ROLE: Record<UserRole, RoleNavItem[]> = {
  student: [
    { href: '/dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: 'dashboard' },
    { href: '/my-tickets', label: 'My Tickets', mobileLabel: 'Tickets', icon: 'my-tickets' },
    { href: '/profile', label: 'Profile', mobileLabel: 'Profile', icon: 'profile' },
  ],
  staff: [
    { href: '/dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: 'dashboard' },
    {
      href: '/department-tickets',
      label: 'Department Tickets',
      mobileLabel: 'Dept Queue',
      icon: 'department-tickets',
    },
    { href: '/profile', label: 'Profile', mobileLabel: 'Profile', icon: 'profile' },
  ],
  admin: [
    { href: '/dashboard', label: 'Admin Dashboard', mobileLabel: 'Overview', icon: 'dashboard' },
    { href: '/admin', label: 'All Tickets', mobileLabel: 'Tickets', icon: 'admin' },
    { href: '/analytics', label: 'SLA Analytics', mobileLabel: 'Analytics', icon: 'analytics' },
    { href: '/profile', label: 'Profile', mobileLabel: 'Profile', icon: 'profile' },
  ],
};

export const ROLE_LABELS: Record<UserRole, string> = {
  student: 'Student',
  staff: 'Department Staff',
  admin: 'Facilities Admin',
};

/** Returns `true` strictly for the `student` role; Staff and Admin cannot report issues. */
export function canReportIssue(role: UserRole): boolean {
  return role === 'student';
}

/** Checks whether the given role is permitted to visit `pathname` (public or scoped portal route). */
export function canAccessRoute(role: UserRole, pathname: string): boolean {
  if (PUBLIC_ROUTES.has(pathname)) return true;
  return ROLE_ALLOWED_ROUTES[role].has(pathname);
}

/** Returns the default landing route inside the portal after login or role switch. */
export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/dashboard';
    case 'staff':
      return '/dashboard';
    case 'student':
    default:
      return '/dashboard';
  }
}

/**
 * Filters campus tickets to the scope authorized for `user`:
 * - `admin`: all campus tickets
 * - `staff`: only tickets routed to the staff member's assigned department
 * - `student`: only tickets reported or upvoted by the student
 */
export function getVisibleTicketsForUser(tickets: Ticket[], user: User): Ticket[] {
  if (user.role === 'admin') {
    return tickets;
  }
  if (user.role === 'staff') {
    if (user.departmentId) {
      return tickets.filter((t) => t.departmentId === user.departmentId);
    }
    return tickets.filter(
      (t) =>
        user.department &&
        t.departmentName.toLowerCase() === user.department.toLowerCase()
    );
  }
  return tickets.filter(
    (t) =>
      t.reporterId === user.id ||
      t.reporterEmail.toLowerCase() === user.email.toLowerCase() ||
      t.upvotedBy.includes(user.id)
  );
}

/** Returns `true` if `user` is authorized to transition the status of `ticket`. */
export function canManageTicketStatus(user: User, ticket: Ticket): boolean {
  if (user.role === 'admin') return true;
  if (user.role === 'staff') {
    return Boolean(user.departmentId && ticket.departmentId === user.departmentId);
  }
  return false;
}
