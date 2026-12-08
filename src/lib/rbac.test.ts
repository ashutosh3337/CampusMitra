import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessRoute,
  canManageTicketStatus,
  canReportIssue,
  getVisibleTicketsForUser,
  MOBILE_NAV_BY_ROLE,
  SIDEBAR_NAV_BY_ROLE,
} from './rbac';
import { createSeedTickets, DEMO_USERS } from './seed-data';

test('only students can access /report or see Report Issue navigation links', () => {
  assert.equal(canReportIssue('student'), true);
  assert.equal(canReportIssue('staff'), false);
  assert.equal(canReportIssue('admin'), false);

  assert.equal(canAccessRoute('student', '/report'), true);
  assert.equal(canAccessRoute('staff', '/report'), false);
  assert.equal(canAccessRoute('admin', '/report'), false);

  assert.equal(
    SIDEBAR_NAV_BY_ROLE.student.some((item) => item.href === '/report'),
    true
  );
  assert.equal(
    SIDEBAR_NAV_BY_ROLE.staff.some((item) => item.href === '/report'),
    false
  );
  assert.equal(
    SIDEBAR_NAV_BY_ROLE.admin.some((item) => item.href === '/report'),
    false
  );
});

test('students cannot access admin, analytics, or department-tickets routes', () => {
  assert.equal(canAccessRoute('student', '/dashboard'), true);
  assert.equal(canAccessRoute('student', '/report'), true);
  assert.equal(canAccessRoute('student', '/my-tickets'), true);
  assert.equal(canAccessRoute('student', '/profile'), true);

  assert.equal(canAccessRoute('student', '/admin'), false);
  assert.equal(canAccessRoute('student', '/analytics'), false);
  assert.equal(canAccessRoute('student', '/department-tickets'), false);
});

test('student navigation menus never expose admin or analytics links', () => {
  const sidebarHrefs = SIDEBAR_NAV_BY_ROLE.student.map((item) => item.href);
  const mobileHrefs = MOBILE_NAV_BY_ROLE.student.map((item) => item.href);

  assert.deepEqual(sidebarHrefs, ['/dashboard', '/report', '/my-tickets', '/profile']);
  assert.equal(sidebarHrefs.includes('/admin'), false);
  assert.equal(sidebarHrefs.includes('/analytics'), false);
  assert.equal(mobileHrefs.includes('/admin'), false);
  assert.equal(mobileHrefs.includes('/analytics'), false);
});

test('staff sees department tickets and cannot access full admin or analytics routes', () => {
  assert.equal(canAccessRoute('staff', '/dashboard'), true);
  assert.equal(canAccessRoute('staff', '/department-tickets'), true);
  assert.equal(canAccessRoute('staff', '/profile'), true);
  assert.equal(canAccessRoute('staff', '/admin'), false);
  assert.equal(canAccessRoute('staff', '/analytics'), false);

  const tickets = createSeedTickets();
  const staffTickets = getVisibleTicketsForUser(tickets, DEMO_USERS.staff);
  assert.ok(staffTickets.length > 0);
  assert.equal(
    staffTickets.every((t) => t.departmentId === DEMO_USERS.staff.departmentId),
    true
  );

  const itTicket = tickets.find((t) => t.departmentId === 'dept-it')!;
  const plumbingTicket = tickets.find((t) => t.departmentId === 'dept-plumb')!;
  assert.equal(canManageTicketStatus(DEMO_USERS.staff, itTicket), true);
  assert.equal(canManageTicketStatus(DEMO_USERS.staff, plumbingTicket), false);
});

test('admins have full access to admin triage, analytics, and all tickets', () => {
  assert.equal(canAccessRoute('admin', '/dashboard'), true);
  assert.equal(canAccessRoute('admin', '/admin'), true);
  assert.equal(canAccessRoute('admin', '/analytics'), true);
  assert.equal(canAccessRoute('admin', '/profile'), true);

  const tickets = createSeedTickets();
  const adminTickets = getVisibleTicketsForUser(tickets, DEMO_USERS.admin);
  assert.equal(adminTickets.length, tickets.length);
  assert.equal(
    tickets.every((t) => canManageTicketStatus(DEMO_USERS.admin, t)),
    true
  );
});

test('students only see tickets they reported or upvoted and cannot manage ticket status', () => {
  const tickets = createSeedTickets();
  const visible = getVisibleTicketsForUser(tickets, DEMO_USERS.student);

  assert.ok(visible.length > 0 && visible.length < tickets.length);
  for (const ticket of visible) {
    const isMine =
      ticket.reporterId === DEMO_USERS.student.id ||
      ticket.reporterEmail.toLowerCase() === DEMO_USERS.student.email.toLowerCase() ||
      ticket.upvotedBy.includes(DEMO_USERS.student.id);
    assert.equal(isMine, true);
    assert.equal(canManageTicketStatus(DEMO_USERS.student, ticket), false);
  }
});

test('staff without departmentId falls back to case-insensitive department name matching', () => {
  const tickets = createSeedTickets();
  const staffByNameOnly = {
    ...DEMO_USERS.staff,
    departmentId: undefined,
    department: 'it & network operations',
  };

  const visible = getVisibleTicketsForUser(tickets, staffByNameOnly);
  assert.ok(visible.length > 0);
  assert.equal(
    visible.every((t) => t.departmentName.toLowerCase() === 'it & network operations'),
    true
  );
});

test('public routes are open to all roles while unknown routes are denied', () => {
  const roles = ['student', 'staff', 'admin'] as const;
  for (const role of roles) {
    assert.equal(canAccessRoute(role, '/'), true);
    assert.equal(canAccessRoute(role, '/login'), true);
    assert.equal(canAccessRoute(role, '/signup'), true);
    assert.equal(canAccessRoute(role, '/non-existent-admin-panel'), false);
  }
});

